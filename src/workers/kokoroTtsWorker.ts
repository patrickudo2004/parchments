/**
 * kokoroTtsWorker.ts
 * Dedicated lazy-loaded Web Worker running Kokoro-82M-v1.0-ONNX (Apache 2.0) completely offline
 * after opt-in download.
 *
 * Upgraded architecture:
 * - Strictly runs on crisp `device: 'wasm'` (multi-threaded 4T under COOP/COEP) + PCM sanity guard.
 * - Priority + Cancellable Serialized Synthesis Queue: active playhead (`high`) always jumps ahead
 *   of background prefetches (`low`), and `cancel-prefetches` instantly drops stale prefetches!
 * - Sentence-level chunking for inputs > 280 chars: prevents Kokoro's silent 510-phoneme truncation!
 * - Skips redundant Cache Storage scans once `ttsInstance` is warm in RAM.
 */

import {
    installTransformersFetchGuard,
    purgePoisonedTransformersCache,
    setAllowRemoteNetwork,
} from '@/lib/ai/transformersCacheGuard';

if (typeof self !== 'undefined') {
    (self as any).window = self;
    (self as any).global = self;
}

installTransformersFetchGuard();

const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const CURATED_VOICE_IDS = ['bm_george', 'am_michael', 'am_fenrir', 'af_heart', 'bf_emma', 'af_bella'];
const VOICE_BASE_URL = `https://huggingface.co/${KOKORO_MODEL_ID}/resolve/main/voices/`;

let ttsInstance: any = null;
let loadedDtype: 'q8' | 'fp16' = 'q8';
let activeThreads = 1;
let initPromise: Promise<any> | null = null;

interface KokoroSynthJob {
    id: number;
    text: string;
    voice: string;
    speed: number;
    dtype?: 'q8' | 'fp16';
    priority: 'high' | 'low';
    generation: number;
}

const highQueue: KokoroSynthJob[] = [];
const lowQueue: KokoroSynthJob[] = [];
let isProcessingQueue = false;
let activeGeneration = 0;

async function probeOrtMultiThreadSafe(wasmDir: string): Promise<boolean> {
    if (
        typeof self === 'undefined' ||
        !(self as any).crossOriginIsolated ||
        typeof SharedArrayBuffer === 'undefined'
    ) {
        return false;
    }
    try {
        const res = await fetch(`${wasmDir}ort-wasm-simd-threaded.mjs`, { method: 'HEAD' });
        if (!res.ok) return false;
        const coep = (res.headers.get('cross-origin-embedder-policy') || '').toLowerCase();
        return coep.includes('credentialless') || coep.includes('require-corp');
    } catch {
        return false;
    }
}

async function configureTransformersEnv(allowNetwork: boolean) {
    const { env } = await import('@huggingface/transformers');
    const origin =
        typeof self !== 'undefined' &&
        self.location?.origin &&
        !self.location.origin.startsWith('blob:') &&
        self.location.origin !== 'null'
            ? self.location.origin
            : '';

    // CRITICAL: Keep allowLocalModels=false AND allowRemoteModels=true so transformers.js v3
    // NEVER crashes with "both local and remote models are disabled" when loading cached models offline!
    // Actual network egress is safely controlled by `setAllowRemoteNetwork(allowNetwork)`.
    env.allowLocalModels = false;
    env.allowRemoteModels = true;
    env.useBrowserCache = true;
    setAllowRemoteNetwork(allowNetwork);

    if (env.backends?.onnx?.wasm) {
        const wasmDir = origin ? `${origin}/ort/` : '/ort/';
        env.backends.onnx.wasm.wasmPaths = wasmDir;
        env.backends.onnx.wasm.proxy = false;
        const canMultiThread = await probeOrtMultiThreadSafe(wasmDir);
        activeThreads = canMultiThread ? Math.min(4, Math.max(2, navigator.hardwareConcurrency || 4)) : 1;
        env.backends.onnx.wasm.numThreads = activeThreads;
    }
}

/**
 * Mandatory acoustic sanity gate: catches silent WebGPU/ONNX NaN, boundary spikes, or dead waveforms.
 */
function validatePcmSanity(pcm: Float32Array): { ok: boolean; reason?: string } {
    if (!pcm || pcm.length < 400) return { ok: false, reason: 'Empty waveform' };
    let maxAbs = 0;
    let headMax = 0;
    let sumSq = 0;
    for (let i = 0; i < pcm.length; i++) {
        const v = pcm[i];
        if (!Number.isFinite(v)) return { ok: false, reason: 'NaN/Inf samples detected' };
        const a = Math.abs(v);
        if (a > maxAbs) maxAbs = a;
        if (i < 24 && a > headMax) headMax = a;
        sumSq += v * v;
    }
    if (maxAbs > 2.5) return { ok: false, reason: `Extreme peak corruption (${maxAbs.toFixed(2)})` };
    if (headMax > 0.35 && headMax >= maxAbs * 0.9) {
        return { ok: false, reason: `ConvTranspose boundary spike (${headMax.toFixed(2)})` };
    }
    const rms = Math.sqrt(sumSq / pcm.length);
    if (rms < 0.0005) return { ok: false, reason: 'Silent output' };
    return { ok: true };
}

/**
 * Splits long text into <=260-char sentence chunks so Kokoro's 510-phoneme token window NEVER truncates!
 */
function splitKokoroSafeChunks(text: string): string[] {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    if (clean.length <= 260) return [clean];

    const sentences = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
    const out: string[] = [];
    let buf = '';

    for (const sent of sentences) {
        if (sent.length > 260) {
            if (buf) {
                out.push(buf);
                buf = '';
            }
            // Sub-split very long sentence on ; : ,
            const clauses = sent.split(/(?<=[;:,])\s+/).filter(Boolean);
            let cBuf = '';
            for (const c of clauses) {
                if (cBuf && cBuf.length + c.length + 1 > 240) {
                    out.push(cBuf);
                    cBuf = c;
                } else {
                    cBuf = cBuf ? `${cBuf} ${c}` : c;
                }
            }
            if (cBuf) out.push(cBuf);
            continue;
        }
        if (buf && buf.length + sent.length + 1 > 260) {
            out.push(buf);
            buf = sent;
        } else {
            buf = buf ? `${buf} ${sent}` : sent;
        }
    }
    if (buf) out.push(buf);
    return out;
}

async function inspectKokoroCache(): Promise<{
    installed: boolean;
    cachedBytes: number;
    voiceCount: number;
    installedDtype: 'q8' | 'fp16' | null;
}> {
    if (typeof caches === 'undefined') {
        return { installed: false, cachedBytes: 0, voiceCount: 0, installedDtype: null };
    }
    await purgePoisonedTransformersCache(['Kokoro-82M']);

    let hasQ8 = false;
    let hasFp16 = false;
    let hasConfig = false;
    let cachedBytes = 0;
    let voiceCount = 0;

    try {
        const modelCache = await caches.open('transformers-cache');
        const keys = await modelCache.keys();
        for (const req of keys) {
            if (req.url.startsWith('https://') && req.url.includes('Kokoro-82M')) {
                const res = await modelCache.match(req);
                if (!res?.ok) continue;
                const ct = (res.headers.get('content-type') || '').toLowerCase();
                if (ct.includes('text/html')) continue;
                const len = Number(res.headers.get('content-length') || 0);
                cachedBytes += len;
                if (req.url.includes('model_quantized.onnx')) hasQ8 = true;
                if (req.url.includes('model_fp16.onnx')) hasFp16 = true;
                if (req.url.endsWith('/config.json')) hasConfig = true;
            }
        }
    } catch {}

    try {
        const voiceCache = await caches.open('kokoro-voices');
        const vKeys = await voiceCache.keys();
        for (const req of vKeys) {
            if (req.url.includes('Kokoro-82M')) {
                voiceCount += 1;
                const res = await voiceCache.match(req);
                cachedBytes += Number(res?.headers?.get('content-length') || 512000);
            }
        }
    } catch {}

    const installedDtype: 'q8' | 'fp16' | null = hasConfig ? (hasFp16 ? 'fp16' : hasQ8 ? 'q8' : null) : null;
    return {
        installed: Boolean(installedDtype),
        cachedBytes,
        voiceCount,
        installedDtype,
    };
}

async function prefetchCuratedVoices(onProgress?: (pct: number, label: string) => void) {
    if (typeof caches === 'undefined') return;
    const voiceCache = await caches.open('kokoro-voices');
    for (let i = 0; i < CURATED_VOICE_IDS.length; i++) {
        const vid = CURATED_VOICE_IDS[i];
        const url = `${VOICE_BASE_URL}${vid}.bin`;
        const hit = await voiceCache.match(url);
        if (!hit) {
            onProgress?.(88 + Math.round(((i + 1) / CURATED_VOICE_IDS.length) * 11), `Caching narrator: ${vid}...`);
            const res = await fetch(url);
            if (!res.ok) {
                throw new Error(`Failed to cache Kokoro narrator ${vid} (HTTP ${res.status})`);
            }
            await voiceCache.put(url, res.clone());
        }
    }
}

async function ensureKokoroLoaded(
    dtype: 'q8' | 'fp16',
    allowRemote: boolean,
    progressCb?: (pct: number, label: string) => void
) {
    if (ttsInstance && loadedDtype === dtype) return ttsInstance;
    if (initPromise && loadedDtype === dtype) return initPromise;

    ttsInstance = null;
    loadedDtype = dtype;

    initPromise = (async () => {
        await purgePoisonedTransformersCache(['Kokoro-82M']);
        await configureTransformersEnv(allowRemote);
        const { KokoroTTS } = await import('kokoro-js');

        const expectedMinBytes = (dtype === 'fp16' ? 156 : 88) * 1024 * 1024;
        const fileProgress = new Map<string, { loaded: number; total: number }>();
        let maxPct = 2;
        const onProgress = (info: any) => {
            if (!progressCb || !info) return;
            if (info.file && typeof info.loaded === 'number' && typeof info.total === 'number' && info.total > 0) {
                fileProgress.set(info.file, { loaded: info.loaded, total: info.total });
                let sumLoaded = 0;
                let sumTotal = 0;
                for (const fp of fileProgress.values()) {
                    sumLoaded += fp.loaded;
                    sumTotal += fp.total;
                }
                const denom = Math.max(expectedMinBytes, sumTotal);
                const rawPct = Math.min(88, Math.round((sumLoaded / Math.max(1, denom)) * 88));
                maxPct = Math.max(maxPct, rawPct);
                progressCb(maxPct, `Downloading ${info.file.split('/').pop()}...`);
            } else if (info.status === 'initiate' && info.file) {
                progressCb(maxPct, `Preparing ${info.file.split('/').pop()}...`);
            }
        };

        ttsInstance = await KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
            dtype,
            device: 'wasm',
            progress_callback: onProgress,
        });
        return ttsInstance;
    })().finally(() => {
        initPromise = null;
    });

    return initPromise;
}

async function deleteKokoroCache() {
    ttsInstance = null;
    initPromise = null;
    if (typeof caches === 'undefined') return;
    try {
        const modelCache = await caches.open('transformers-cache');
        const keys = await modelCache.keys();
        for (const req of keys) {
            if (req.url.includes('Kokoro-82M')) {
                await modelCache.delete(req);
            }
        }
    } catch {}
    try {
        await caches.delete('kokoro-voices');
    } catch {}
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

async function runKokoroJob(job: KokoroSynthJob) {
    if (job.priority === 'low' && job.generation !== activeGeneration) {
        self.postMessage({ id: job.id, type: 'cancelled' });
        return;
    }

    // Skip redundant Cache Storage scan when model is already warm in memory!
    let targetDtype: 'q8' | 'fp16';
    if (job.dtype) {
        targetDtype = job.dtype;
    } else if (ttsInstance) {
        targetDtype = loadedDtype;
    } else {
        const cacheInfo = await inspectKokoroCache();
        targetDtype = cacheInfo.installedDtype || 'q8';
    }

    const canGoOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const tts = await ensureKokoroLoaded(targetDtype, canGoOnline);

    if (job.priority === 'low' && job.generation !== activeGeneration) {
        self.postMessage({ id: job.id, type: 'cancelled' });
        return;
    }

    const chunks = splitKokoroSafeChunks(job.text);
    if (chunks.length === 0) {
        throw new Error('Empty synthesis input');
    }

    const segments: Float32Array[] = [];
    let sampleRate = 24000;
    let totalSamples = 0;
    const gapSamples = Math.round(sampleRate * 0.18);

    for (let i = 0; i < chunks.length; i++) {
        if (job.priority === 'low' && job.generation !== activeGeneration) {
            self.postMessage({ id: job.id, type: 'cancelled' });
            return;
        }
        const rawAudio = await tts.generate(chunks[i], {
            voice: job.voice || 'bm_george',
            speed: typeof job.speed === 'number' ? job.speed : 0.95,
        });
        const seg: Float32Array = rawAudio.audio instanceof Float32Array
            ? rawAudio.audio
            : new Float32Array(rawAudio.audio);
        const sanity = validatePcmSanity(seg);
        if (!sanity.ok) {
            throw new Error(`Kokoro PCM sanity check failed: ${sanity.reason}`);
        }
        sampleRate = rawAudio.sampling_rate || 24000;
        segments.push(seg);
        totalSamples += seg.length;
        if (i < chunks.length - 1) totalSamples += gapSamples;
    }

    let pcm: Float32Array;
    if (segments.length === 1) {
        pcm = new Float32Array(segments[0]);
    } else {
        pcm = new Float32Array(totalSamples);
        let offset = 0;
        for (let i = 0; i < segments.length; i++) {
            pcm.set(segments[i], offset);
            offset += segments[i].length;
            if (i < segments.length - 1) offset += gapSamples;
        }
    }

    (self as any).postMessage(
        {
            id: job.id,
            type: 'synthesize-result',
            pcm: pcm.buffer,
            sampleRate,
            device: activeThreads > 1 ? `wasm-${activeThreads}t` : 'wasm',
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
                await runKokoroJob(job);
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
            const info = await inspectKokoroCache();
            self.postMessage({
                id,
                type: 'check-cache-result',
                ...info,
                device: activeThreads > 1 ? `wasm-${activeThreads}t` : 'wasm',
            });
            return;
        }

        if (type === 'download-pack') {
            if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                throw new Error('You are currently offline. Connect to the internet to download Kokoro-82M.');
            }
            const dtype: 'q8' | 'fp16' = msg.dtype === 'fp16' ? 'fp16' : 'q8';
            self.postMessage({ id, type: 'progress', progress: 1, label: `Initializing Kokoro-82M (${dtype.toUpperCase()} WASM)...` });
            await ensureKokoroLoaded(dtype, true, (progress, label) => {
                self.postMessage({ id, type: 'progress', progress, label });
            });
            await prefetchCuratedVoices((progress, label) => {
                self.postMessage({ id, type: 'progress', progress, label });
            });
            const info = await inspectKokoroCache();
            if (!info.installed) {
                throw new Error('Kokoro pack files did not finish caching cleanly. Please retry.');
            }
            self.postMessage({
                id,
                type: 'download-complete',
                dtype,
                device: activeThreads > 1 ? `wasm-${activeThreads}t` : 'wasm',
                cachedBytes: info.cachedBytes || (dtype === 'fp16' ? 156 : 88) * 1024 * 1024,
            });
            return;
        }

        if (type === 'delete-pack') {
            await deleteKokoroCache();
            self.postMessage({ id, type: 'delete-complete' });
            return;
        }

        if (type === 'synthesize') {
            const priority: 'high' | 'low' = msg.priority === 'low' ? 'low' : 'high';
            const job: KokoroSynthJob = {
                id,
                text: String(msg.text || ''),
                voice: String(msg.voice || 'bm_george'),
                speed: typeof msg.speed === 'number' ? msg.speed : 0.95,
                dtype: msg.dtype === 'fp16' ? 'fp16' : msg.dtype === 'q8' ? 'q8' : undefined,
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
