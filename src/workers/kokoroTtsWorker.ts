/**
 * kokoroTtsWorker.ts
 * Dedicated lazy-loaded Web Worker running Kokoro-82M-v1.0-ONNX (Apache 2.0) completely offline
 * after opt-in download.
 *
 * CRITICAL QUALITY GUARD:
 * - Always runs on crisp `device: 'wasm'` (NEVER unguarded WebGPU, which silently corrupts
 *   Kokoro's ConvTranspose ISTFTNet vocoder into muffled groaning on AMD RDNA-3 GPUs!).
 * - Automatically enables Multi-Threaded WASM (up to 4 threads) whenever crossOriginIsolated
 *   (COOP: same-origin + COEP: credentialless) for near-real-time / faster-than-real-time synthesis.
 * - Supports both `q8` (~88 MB compact) and `fp16` (~156 MB studio, 0.71 dB LSD vs fp32).
 * - Validates every generated PCM buffer for NaNs, clipping spikes, or silent corruption.
 */

if (typeof self !== 'undefined') {
    (self as any).window = self;
    (self as any).global = self;
}

const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const CURATED_VOICE_IDS = ['bm_george', 'am_michael', 'am_fenrir', 'af_heart', 'bf_emma', 'af_bella'];
const VOICE_BASE_URL = `https://huggingface.co/${KOKORO_MODEL_ID}/resolve/main/voices/`;

let ttsInstance: any = null;
let loadedDtype: 'q8' | 'fp16' = 'q8';
let activeThreads = 1;
let initPromise: Promise<any> | null = null;

async function configureTransformersEnv(allowRemote: boolean) {
    const { env } = await import('@huggingface/transformers');
    const origin =
        typeof self !== 'undefined' &&
        self.location?.origin &&
        !self.location.origin.startsWith('blob:') &&
        self.location.origin !== 'null'
            ? self.location.origin
            : '';

    env.allowLocalModels = false;
    env.allowRemoteModels = allowRemote;
    env.useBrowserCache = true;

    if (env.backends?.onnx?.wasm) {
        const wasmDir = origin ? `${origin}/ort/` : '/ort/';
        env.backends.onnx.wasm.wasmPaths = wasmDir;
        env.backends.onnx.wasm.proxy = false;
        const canMultiThread =
            typeof self !== 'undefined' &&
            Boolean((self as any).crossOriginIsolated) &&
            typeof SharedArrayBuffer !== 'undefined';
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

async function inspectKokoroCache(): Promise<{
    installed: boolean;
    cachedBytes: number;
    voiceCount: number;
    installedDtype: 'q8' | 'fp16' | null;
}> {
    if (typeof caches === 'undefined') {
        return { installed: false, cachedBytes: 0, voiceCount: 0, installedDtype: null };
    }
    let hasQ8 = false;
    let hasFp16 = false;
    let cachedBytes = 0;
    let voiceCount = 0;

    try {
        const modelCache = await caches.open('transformers-cache');
        const keys = await modelCache.keys();
        for (const req of keys) {
            if (req.url.includes('Kokoro-82M')) {
                const res = await modelCache.match(req);
                const len = Number(res?.headers?.get('content-length') || 0);
                cachedBytes += len;
                if (req.url.includes('model_quantized.onnx')) hasQ8 = true;
                if (req.url.includes('model_fp16.onnx')) hasFp16 = true;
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

    const installedDtype: 'q8' | 'fp16' | null = hasFp16 ? 'fp16' : hasQ8 ? 'q8' : null;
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
            if (res.ok) {
                await voiceCache.put(url, res.clone());
            }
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
        await configureTransformersEnv(allowRemote);
        const { KokoroTTS } = await import('kokoro-js');

        const fileProgress = new Map<string, { loaded: number; total: number }>();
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
                const pct = Math.min(88, Math.round((sumLoaded / Math.max(1, sumTotal)) * 88));
                progressCb(pct, `Downloading ${info.file.split('/').pop()}...`);
            } else if (info.status === 'initiate' && info.file) {
                progressCb(2, `Preparing ${info.file.split('/').pop()}...`);
            }
        };

        // Strictly use crisp, deterministic WASM (multi-threaded when COOP/COEP active) —
        // avoids the silent WebGPU ConvTranspose vocoder corruption on AMD RDNA-3 & Intel GPUs.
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

self.addEventListener('message', async (event: MessageEvent) => {
    const msg = event.data || {};
    const { id, type } = msg;

    try {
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
            const dtype: 'q8' | 'fp16' = msg.dtype === 'fp16' ? 'fp16' : 'q8';
            self.postMessage({ id, type: 'progress', progress: 1, label: `Initializing Kokoro-82M (${dtype.toUpperCase()} WASM)...` });
            await ensureKokoroLoaded(dtype, true, (progress, label) => {
                self.postMessage({ id, type: 'progress', progress, label });
            });
            await prefetchCuratedVoices((progress, label) => {
                self.postMessage({ id, type: 'progress', progress, label });
            });
            const info = await inspectKokoroCache();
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
            const { text, voice, speed } = msg;
            const cacheInfo = await inspectKokoroCache();
            const targetDtype: 'q8' | 'fp16' = msg.dtype || cacheInfo.installedDtype || 'q8';
            const canGoOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
            const tts = await ensureKokoroLoaded(targetDtype, canGoOnline);
            const rawAudio = await tts.generate(String(text || ''), {
                voice: voice || 'bm_george',
                speed: typeof speed === 'number' ? speed : 0.95,
            });
            const pcm: Float32Array = rawAudio.audio instanceof Float32Array
                ? rawAudio.audio
                : new Float32Array(rawAudio.audio);

            const sanity = validatePcmSanity(pcm);
            if (!sanity.ok) {
                throw new Error(`Kokoro PCM sanity check failed: ${sanity.reason}`);
            }

            const sampleRate: number = rawAudio.sampling_rate || 24000;
            (self as any).postMessage(
                {
                    id,
                    type: 'synthesize-result',
                    pcm: pcm.buffer,
                    sampleRate,
                    device: activeThreads > 1 ? `wasm-${activeThreads}t` : 'wasm',
                },
                [pcm.buffer]
            );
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
