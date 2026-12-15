/**
 * piperTtsWorker.ts
 * Pure offline Piper VITS ONNX Web Worker (~60 MB/voice, MIT / open voices).
 *
 * Upgraded architecture:
 * - 2-Voice LRU Session Pool + `inflightLoads` mutex: prevents cold-boot triple loading
 *   AND eliminates 60 MB session thrashing when alternating Narrator <-> Scripture Quote voices!
 * - Priority + Cancellable Serialized Synthesis Queue: active playhead (`high`) always jumps ahead
 *   of background prefetches (`low`), and `cancel-prefetches` instantly drops stale prefetches on stop/skip!
 * - Valid `espeak-ng` voice IDs (`en-gb-x-rp` for British Alan, `en-us` for Lessac/Ryan) + full clause
 *   punctuation preservation (`,`, `;`, `:`, `.`, `!`, `?`) + calm 220 ms inter-sentence breath pauses.
 */

if (typeof self !== 'undefined') {
    (self as any).window = self;
    (self as any).global = self;
}

export interface PiperVoiceSpec {
    id: string;
    modelUrl: string;
    configUrl: string;
    espeakLang: string;
    approxMb: number;
}

const PIPER_BASE = 'https://huggingface.co/rhasspy/piper-voices/resolve/main';

const PIPER_VOICE_REGISTRY: Record<string, PiperVoiceSpec> = {
    'en_US-lessac-medium': {
        id: 'en_US-lessac-medium',
        modelUrl: `${PIPER_BASE}/en/en_US/lessac/medium/en_US-lessac-medium.onnx`,
        configUrl: `${PIPER_BASE}/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json`,
        espeakLang: 'en-us',
        approxMb: 60,
    },
    'en_GB-alan-medium': {
        id: 'en_GB-alan-medium',
        modelUrl: `${PIPER_BASE}/en/en_GB/alan/medium/en_GB-alan-medium.onnx`,
        configUrl: `${PIPER_BASE}/en/en_GB/alan/medium/en_GB-alan-medium.onnx.json`,
        espeakLang: 'en-gb-x-rp',
        approxMb: 60,
    },
    'en_US-ryan-medium': {
        id: 'en_US-ryan-medium',
        modelUrl: `${PIPER_BASE}/en/en_US/ryan/medium/en_US-ryan-medium.onnx`,
        configUrl: `${PIPER_BASE}/en/en_US/ryan/medium/en_US-ryan-medium.onnx.json`,
        espeakLang: 'en-us',
        approxMb: 60,
    },
};

const PIPER_CACHE_NAME = 'parchments-piper-voices-v1';
const MAX_CACHED_SESSIONS = 2;

interface LoadedPiperSession {
    voiceId: string;
    session: any;
    config: any;
    ort: any;
}

interface SynthJob {
    id: number;
    voiceId: string;
    text: string;
    speed: number;
    priority: 'high' | 'low';
    generation: number;
}

// 2-Voice LRU cache & in-flight mutex (prevents cold triple-load & quote voice thrashing!)
const loadedSessions = new Map<string, LoadedPiperSession>();
const inflightLoads = new Map<string, Promise<LoadedPiperSession>>();
let ortModule: any = null;

// Priority + cancellable synthesis queue
const highQueue: SynthJob[] = [];
const lowQueue: SynthJob[] = [];
let isProcessingQueue = false;
let activeGeneration = 0;

async function getOrt() {
    if (ortModule) return ortModule;
    // @ts-expect-error — Vite aliases onnxruntime-web to @huggingface/transformers' v1.22 ort.wasm.min.mjs
    const ort = await import('onnxruntime-web');
    const origin =
        typeof self !== 'undefined' &&
        self.location?.origin &&
        !self.location.origin.startsWith('blob:') &&
        self.location.origin !== 'null'
            ? self.location.origin
            : '';
    if (ort.env?.wasm) {
        ort.env.wasm.wasmPaths = origin ? `${origin}/ort/` : '/ort/';
        ort.env.wasm.proxy = false;
        // Piper VITS (~17M params) runs at 8-14x real-time on 1 SIMD WASM thread — keeping numThreads = 1
        // avoids spawning nested Emscripten pthread workers (preventing ERR_BLOCKED_BY_RESPONSE deadlocks
        // and cutting RAM overhead by ~4x across WebView2, Safari, Firefox, and Android!).
        ort.env.wasm.numThreads = 1;
    }
    ortModule = ort;
    return ort;
}

async function inspectPiperCache(): Promise<{ installedVoices: string[]; totalBytes: number }> {
    if (typeof caches === 'undefined') return { installedVoices: [], totalBytes: 0 };
    const installedVoices: string[] = [];
    let totalBytes = 0;

    try {
        const cache = await caches.open(PIPER_CACHE_NAME);
        for (const spec of Object.values(PIPER_VOICE_REGISTRY)) {
            const [mRes, cRes] = await Promise.all([cache.match(spec.modelUrl), cache.match(spec.configUrl)]);
            if (mRes && cRes) {
                installedVoices.push(spec.id);
                const len = Number(mRes.headers.get('content-length') || spec.approxMb * 1024 * 1024);
                totalBytes += len;
            }
        }
    } catch {}

    return { installedVoices, totalBytes };
}

async function fetchWithProgress(
    url: string,
    onProgress?: (loaded: number, total: number) => void
): Promise<ArrayBuffer> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url.split('/').pop()}`);

    const total = Number(res.headers.get('content-length') || 0);
    if (!res.body) {
        const buf = await res.arrayBuffer();
        onProgress?.(buf.byteLength, buf.byteLength);
        return buf;
    }

    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
            chunks.push(value);
            loaded += value.byteLength;
            onProgress?.(loaded, total || loaded);
        }
    }

    const merged = new Uint8Array(loaded);
    let offset = 0;
    for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
    }
    return merged.buffer;
}

async function downloadPiperVoice(
    voiceId: string,
    onProgress?: (pct: number, label: string) => void
): Promise<number> {
    const spec = PIPER_VOICE_REGISTRY[voiceId];
    if (!spec) throw new Error(`Unknown Piper voice: ${voiceId}`);

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new Error('You are currently offline. Connect to the internet to download this Piper voice.');
    }

    const cache = await caches.open(PIPER_CACHE_NAME);

    onProgress?.(2, `Downloading ${voiceId} config...`);
    const cfgRes = await fetch(spec.configUrl);
    if (!cfgRes.ok) throw new Error(`Failed to download ${voiceId} config (HTTP ${cfgRes.status})`);
    const cfgText = await cfgRes.text();
    // Validate JSON integrity before caching so corrupt/HTML error pages are never stored
    JSON.parse(cfgText);
    await cache.put(
        spec.configUrl,
        new Response(cfgText, { headers: { 'content-type': 'application/json' } })
    );

    onProgress?.(5, `Downloading ${voiceId}.onnx (~${spec.approxMb} MB)...`);
    const modelBuf = await fetchWithProgress(spec.modelUrl, (loaded, total) => {
        const pct = Math.min(96, 5 + Math.round((loaded / Math.max(1, total)) * 91));
        const mb = (loaded / (1024 * 1024)).toFixed(1);
        onProgress?.(pct, `Downloading ${voiceId} (${mb} MB)...`);
    });
    if (modelBuf.byteLength < 1024 * 1024) {
        throw new Error(`Downloaded ${voiceId} voice file was incomplete (${modelBuf.byteLength} bytes).`);
    }

    await cache.put(
        spec.modelUrl,
        new Response(modelBuf, {
            headers: {
                'content-type': 'application/octet-stream',
                'content-length': String(modelBuf.byteLength),
            },
        })
    );

    onProgress?.(100, 'Offline Ready');
    return modelBuf.byteLength;
}

async function deletePiperVoice(voiceId: string) {
    const existing = loadedSessions.get(voiceId);
    if (existing) {
        try {
            await existing.session?.release?.();
        } catch {}
        loadedSessions.delete(voiceId);
    }
    if (typeof caches === 'undefined') return;
    const spec = PIPER_VOICE_REGISTRY[voiceId];
    if (!spec) return;
    try {
        const cache = await caches.open(PIPER_CACHE_NAME);
        await cache.delete(spec.modelUrl);
        await cache.delete(spec.configUrl);
    } catch {}
}

async function loadPiperSession(voiceId: string): Promise<LoadedPiperSession> {
    const cached = loadedSessions.get(voiceId);
    if (cached) {
        // Touch LRU order
        loadedSessions.delete(voiceId);
        loadedSessions.set(voiceId, cached);
        return cached;
    }

    const inflight = inflightLoads.get(voiceId);
    if (inflight) return inflight;

    const spec = PIPER_VOICE_REGISTRY[voiceId];
    if (!spec) throw new Error(`Unknown Piper voice: ${voiceId}`);

    const loadPromise = (async (): Promise<LoadedPiperSession> => {
        const cache = await caches.open(PIPER_CACHE_NAME);
        const [mRes, cRes] = await Promise.all([cache.match(spec.modelUrl), cache.match(spec.configUrl)]);
        if (!mRes || !cRes) {
            throw new Error(`Piper voice ${voiceId} is not downloaded yet.`);
        }

        const [modelBytes, config] = await Promise.all([mRes.arrayBuffer(), cRes.json()]);
        const ort = await getOrt();
        const session = await ort.InferenceSession.create(new Uint8Array(modelBytes), {
            executionProviders: ['wasm'],
        });

        // Evict least-recently-used session if exceeding 2-voice pool cap
        if (loadedSessions.size >= MAX_CACHED_SESSIONS) {
            const oldestKey = loadedSessions.keys().next().value;
            if (oldestKey && oldestKey !== voiceId) {
                const oldest = loadedSessions.get(oldestKey);
                loadedSessions.delete(oldestKey);
                try {
                    await oldest?.session?.release?.();
                } catch {}
            }
        }

        const loaded: LoadedPiperSession = { voiceId, session, config, ort };
        loadedSessions.set(voiceId, loaded);
        return loaded;
    })().finally(() => {
        inflightLoads.delete(voiceId);
    });

    inflightLoads.set(voiceId, loadPromise);
    return loadPromise;
}

/**
 * Converts text into per-sentence Piper VITS phoneme ID sequences using espeak-ng WASM (`phonemizer`)
 * while explicitly preserving clause punctuation (`,`, `;`, `:`, `.`, `!`, `?`) from Piper's `phoneme_id_map`.
 */
async function textToPiperSentencePhonemeChunks(
    text: string,
    config: any,
    espeakLang: string
): Promise<bigint[][]> {
    const { phonemize } = await import('phonemizer');
    const phonemeMap: Record<string, number[]> = config.phoneme_id_map || {};

    const BOS = BigInt((phonemeMap['^']?.[0]) ?? 1);
    const EOS = BigInt((phonemeMap['$']?.[0]) ?? 2);
    const PAD = BigInt((phonemeMap['_']?.[0]) ?? 0);
    const spaceIds = phonemeMap[' '] || [3];

    const sentences = text
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter(Boolean);

    const chunks: bigint[][] = [];

    for (const sentence of sentences.length ? sentences : [text]) {
        const ids: bigint[] = [BOS, PAD];
        const parts = sentence.matchAll(/([^,;:.!?—–]+)|([,;:.!?—–]+)/g);
        let emittedAnyClause = false;

        for (const m of parts) {
            const clause = m[1]?.trim();
            const punct = m[2];
            if (clause) {
                if (emittedAnyClause) {
                    for (const idNum of spaceIds) ids.push(BigInt(idNum), PAD);
                }
                const ipaLines = await phonemize(clause, espeakLang);
                const ipa = (Array.isArray(ipaLines) ? ipaLines.join(' ') : String(ipaLines || '')).normalize('NFD');
                for (const ch of Array.from(ipa)) {
                    const mapped = phonemeMap[ch];
                    if (mapped && mapped.length > 0) {
                        for (const idNum of mapped) {
                            ids.push(BigInt(idNum), PAD);
                        }
                    }
                }
                emittedAnyClause = true;
            } else if (punct) {
                for (const rawCh of Array.from(punct)) {
                    const ch = (rawCh === '—' || rawCh === '–') && !phonemeMap[rawCh] ? ',' : rawCh;
                    const mapped = phonemeMap[ch];
                    if (mapped && mapped.length > 0) {
                        for (const idNum of mapped) {
                            ids.push(BigInt(idNum), PAD);
                        }
                    }
                }
            }
        }

        ids.push(EOS);
        if (ids.length >= 4) {
            chunks.push(ids);
        }
    }

    return chunks;
}

function cancelLowPriorityJobs() {
    activeGeneration += 1;
    while (lowQueue.length > 0) {
        const dropped = lowQueue.shift();
        if (dropped) {
            self.postMessage({ id: dropped.id, type: 'cancelled' });
        }
    }
}

async function runSynthesisJob(job: SynthJob) {
    if (job.priority === 'low' && job.generation !== activeGeneration) {
        self.postMessage({ id: job.id, type: 'cancelled' });
        return;
    }

    const spec = PIPER_VOICE_REGISTRY[job.voiceId];
    if (!spec) throw new Error(`Unknown Piper voice: ${job.voiceId}`);

    const loaded = await loadPiperSession(job.voiceId);
    if (job.priority === 'low' && job.generation !== activeGeneration) {
        self.postMessage({ id: job.id, type: 'cancelled' });
        return;
    }

    // Use config.espeak.voice (e.g. "en-gb-x-rp") when valid; fall back to validated spec.espeakLang
    const rawVoice = String(loaded.config?.espeak?.voice || '').trim();
    const espeakVoice = rawVoice && rawVoice !== 'en-gb' ? rawVoice : spec.espeakLang;
    const sentenceChunks = await textToPiperSentencePhonemeChunks(job.text, loaded.config, espeakVoice);
    if (sentenceChunks.length === 0) {
        throw new Error('No synthesizable phonemes');
    }

    const inf = loaded.config.inference || {};
    const noiseScale = typeof inf.noise_scale === 'number' ? inf.noise_scale : 0.667;
    const baseLengthScale = typeof inf.length_scale === 'number' ? inf.length_scale : 1.0;
    const noiseW = typeof inf.noise_w === 'number' ? inf.noise_w : 0.8;
    const lengthScale = baseLengthScale / job.speed;
    const sampleRate = loaded.config?.audio?.sample_rate || 22050;
    const interSentenceGapSamples = Math.round(sampleRate * 0.22);

    const pcmSegments: Float32Array[] = [];
    let totalSamples = 0;

    for (let i = 0; i < sentenceChunks.length; i++) {
        if (job.priority === 'low' && job.generation !== activeGeneration) {
            self.postMessage({ id: job.id, type: 'cancelled' });
            return;
        }
        const phonemeIds = sentenceChunks[i];
        const feeds: Record<string, any> = {
            input: new loaded.ort.Tensor('int64', BigInt64Array.from(phonemeIds), [1, phonemeIds.length]),
            input_lengths: new loaded.ort.Tensor('int64', BigInt64Array.from([BigInt(phonemeIds.length)]), [1]),
            scales: new loaded.ort.Tensor('float32', Float32Array.from([noiseScale, lengthScale, noiseW]), [3]),
        };

        if ((loaded.config.num_speakers || 1) > 1) {
            feeds.sid = new loaded.ort.Tensor('int64', BigInt64Array.from([0n]), [1]);
        }

        const outputs = await loaded.session.run(feeds);
        const outTensor = outputs.output || Object.values(outputs)[0];
        const rawData = outTensor?.data;
        const seg = rawData instanceof Float32Array ? new Float32Array(rawData) : new Float32Array(rawData || []);
        pcmSegments.push(seg);
        totalSamples += seg.length;
        if (i < sentenceChunks.length - 1) {
            totalSamples += interSentenceGapSamples;
        }
    }

    const pcm = new Float32Array(totalSamples);
    let writeOffset = 0;
    for (let i = 0; i < pcmSegments.length; i++) {
        pcm.set(pcmSegments[i], writeOffset);
        writeOffset += pcmSegments[i].length;
        if (i < pcmSegments.length - 1) {
            writeOffset += interSentenceGapSamples;
        }
    }

    (self as any).postMessage(
        {
            id: job.id,
            type: 'synthesize-result',
            pcm: pcm.buffer,
            sampleRate,
        },
        [pcm.buffer]
    );
}

async function pumpQueue() {
    if (isProcessingQueue) return;
    isProcessingQueue = true;
    try {
        while (highQueue.length > 0 || lowQueue.length > 0) {
            const job = highQueue.length > 0 ? highQueue.shift()! : lowQueue.shift()!;
            try {
                await runSynthesisJob(job);
            } catch (err: any) {
                self.postMessage({
                    id: job.id,
                    type: 'error',
                    error: err?.message || String(err),
                });
            }
        }
    } finally {
        isProcessingQueue = false;
    }
}

self.addEventListener('message', async (event: MessageEvent) => {
    const msg = event.data || {};
    const { id, type } = msg;

    try {
        if (type === 'cancel-prefetches') {
            cancelLowPriorityJobs();
            return;
        }

        if (type === 'check-cache') {
            const info = await inspectPiperCache();
            self.postMessage({ id, type: 'check-cache-result', ...info });
            return;
        }

        if (type === 'prewarm') {
            const voiceId = String(msg.voiceId || '');
            if (voiceId && PIPER_VOICE_REGISTRY[voiceId]) {
                await loadPiperSession(voiceId);
            }
            self.postMessage({ id, type: 'prewarm-complete', voiceId });
            return;
        }

        if (type === 'download-voice') {
            const voiceId = String(msg.voiceId || 'en_US-lessac-medium');
            const bytes = await downloadPiperVoice(voiceId, (progress, label) => {
                self.postMessage({ id, type: 'progress', progress, label, voiceId });
            });
            const info = await inspectPiperCache();
            self.postMessage({ id, type: 'download-complete', voiceId, bytes, ...info });
            return;
        }

        if (type === 'delete-voice') {
            const voiceId = String(msg.voiceId || '');
            await deletePiperVoice(voiceId);
            const info = await inspectPiperCache();
            self.postMessage({ id, type: 'delete-complete', voiceId, ...info });
            return;
        }

        if (type === 'synthesize') {
            const priority: 'high' | 'low' = msg.priority === 'low' ? 'low' : 'high';
            const job: SynthJob = {
                id,
                voiceId: String(msg.voiceId || 'en_US-lessac-medium'),
                text: String(msg.text || '').trim(),
                speed: typeof msg.speed === 'number' ? Math.max(0.65, Math.min(1.8, msg.speed)) : 0.95,
                priority,
                generation: activeGeneration,
            };
            if (priority === 'high') {
                highQueue.push(job);
            } else {
                lowQueue.push(job);
            }
            void pumpQueue();
            return;
        }
    } catch (err: any) {
        self.postMessage({
            id,
            type: 'error',
            error: err?.message || String(err),
        });
    }
});
