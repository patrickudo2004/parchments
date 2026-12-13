/**
 * kokoroTtsWorker.ts
 * Dedicated lazy-loaded Web Worker running Kokoro-82M-v1.0-ONNX (Apache 2.0, ~86MB q8)
 * completely offline after opt-in download. Uses Parchments' bundled /ort/ WASM runtime
 * with WebGPU acceleration when available and clean WASM q8 fallback.
 */

if (typeof self !== 'undefined') {
    (self as any).window = self;
    (self as any).global = self;
}

const KOKORO_MODEL_ID = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const CURATED_VOICE_IDS = ['bm_george', 'am_michael', 'am_fenrir', 'af_heart', 'bf_emma', 'af_bella'];
const VOICE_BASE_URL = `https://huggingface.co/${KOKORO_MODEL_ID}/resolve/main/voices/`;

let ttsInstance: any = null;
let activeDevice: 'webgpu' | 'wasm' = 'wasm';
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
        env.backends.onnx.wasm.numThreads = 1;
    }
}

async function detectWebGpuAvailable(): Promise<boolean> {
    try {
        const gpu = (navigator as any)?.gpu;
        if (!gpu) return false;
        const adapter = await gpu.requestAdapter();
        return Boolean(adapter);
    } catch {
        return false;
    }
}

async function inspectKokoroCache(): Promise<{ installed: boolean; cachedBytes: number; voiceCount: number }> {
    if (typeof caches === 'undefined') {
        return { installed: false, cachedBytes: 0, voiceCount: 0 };
    }
    let hasOnnxModel = false;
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
                if (req.url.includes('.onnx')) {
                    hasOnnxModel = true;
                }
            }
        }
    } catch {
        // Ignore cache read error
    }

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
    } catch {
        // Ignore voice cache read error
    }

    return {
        installed: hasOnnxModel,
        cachedBytes,
        voiceCount,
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
            onProgress?.(88 + Math.round(((i + 1) / CURATED_VOICE_IDS.length) * 11), `Caching voice: ${vid}...`);
            const res = await fetch(url);
            if (res.ok) {
                await voiceCache.put(url, res.clone());
            }
        }
    }
}

async function ensureKokoroLoaded(allowRemote: boolean, progressCb?: (pct: number, label: string) => void) {
    if (ttsInstance) return ttsInstance;
    if (initPromise) return initPromise;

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
                progressCb(Math.max(2, 0), `Preparing ${info.file.split('/').pop()}...`);
            }
        };

        const hasGpu = await detectWebGpuAvailable();
        if (hasGpu) {
            try {
                activeDevice = 'webgpu';
                ttsInstance = await KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
                    dtype: 'q8',
                    device: 'webgpu',
                    progress_callback: onProgress,
                });
                return ttsInstance;
            } catch (gpuErr) {
                console.warn('[KokoroWorker] WebGPU init failed, falling back to WASM q8:', gpuErr);
            }
        }

        activeDevice = 'wasm';
        ttsInstance = await KokoroTTS.from_pretrained(KOKORO_MODEL_ID, {
            dtype: 'q8',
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
            self.postMessage({ id, type: 'check-cache-result', ...info, device: activeDevice });
            return;
        }

        if (type === 'download-pack') {
            self.postMessage({ id, type: 'progress', progress: 1, label: 'Initializing Kokoro-82M engine...' });
            await ensureKokoroLoaded(true, (progress, label) => {
                self.postMessage({ id, type: 'progress', progress, label });
            });
            await prefetchCuratedVoices((progress, label) => {
                self.postMessage({ id, type: 'progress', progress, label });
            });
            const info = await inspectKokoroCache();
            self.postMessage({
                id,
                type: 'download-complete',
                device: activeDevice,
                cachedBytes: info.cachedBytes || 88 * 1024 * 1024,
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
            // Allow loading directly from offline browser cache first; allowRemote if online
            const canGoOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
            const tts = await ensureKokoroLoaded(canGoOnline);
            const rawAudio = await tts.generate(String(text || ''), {
                voice: voice || 'bm_george',
                speed: typeof speed === 'number' ? speed : 0.95,
            });
            const pcm: Float32Array = rawAudio.audio instanceof Float32Array
                ? rawAudio.audio
                : new Float32Array(rawAudio.audio);
            const sampleRate: number = rawAudio.sampling_rate || 24000;

            (self as any).postMessage(
                {
                    id,
                    type: 'synthesize-result',
                    pcm: pcm.buffer,
                    sampleRate,
                    device: activeDevice,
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
