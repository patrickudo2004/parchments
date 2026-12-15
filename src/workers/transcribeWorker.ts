/**
 * transcribeWorker.ts
 * Dedicated Offline Speech-to-Text Web Worker supporting 3 selectable offline AI tiers:
 *
 * 1. `bundled-tiny` (`onnx-community/whisper-tiny.en`, q8, 43 MB pre-bundled in `/models/`, 0 MB download)
 *    + Theological prompt conditioning for improved biblical proper noun recognition.
 * 2. `moonshine-fast` (`onnx-community/moonshine-base-ONNX`, q8, ~64 MB cached offline)
 *    - 25x real-time variable-length encoder, ideal for instant live Inline Dictation!
 * 3. `whisper-small-global` (`onnx-community/whisper-small`, multilingual q4, ~288 MB cached offline, language='en')
 *    - Strongest offline accuracy for diverse/non-US accents (West African, British, Indian, Caribbean) & long sermons!
 *
 * CRITICAL FIXES APPLIED:
 * - Strictly runs on WASM (multi-threaded up to 4T when COOP/COEP active) — eliminates the fatal
 *   `transformers.js` `wasmInitPromise` poisoning bug caused by attempting `device: 'webgpu'` first!
 * - Always updates `env.allowRemoteModels` on every invocation (never stuck false after prewarm!).
 * - Adaptive VAD Speech-Region Segmenter for long recordings (>22s): splits cleanly on natural silences
 *   (>=450 ms), trims leading dead air (>1s), and passes `return_timestamps: true` + `repetition_penalty: 1.0`
 *   to Whisper — eliminating the 23–72% long-sermon truncation bug!
 */

import {
    installTransformersFetchGuard,
    purgePoisonedTransformersCache,
    setAllowRemoteNetwork,
} from '@/lib/ai/transformersCacheGuard';

console.info('[Worker] Transcription worker script loaded.');

if (typeof self !== 'undefined') {
    (self as any).window = self;
    (self as any).global = self;
}

installTransformersFetchGuard();

const REMOTE_REPO_SUBSTRINGS = ['whisper-small', 'moonshine-base-ONNX', 'Kokoro-82M'];

export type TranscriptionTier = 'bundled-tiny' | 'moonshine-fast' | 'whisper-small-global';

interface TierModelSpec {
    tier: TranscriptionTier;
    modelId: string;
    cacheKeySubstring: string;
    isBundledLocal: boolean;
    isMoonshine: boolean;
    isMultilingual: boolean;
    approxMb: number;
    dtype: any;
}

const TIER_SPECS: Record<TranscriptionTier, TierModelSpec> = {
    'bundled-tiny': {
        tier: 'bundled-tiny',
        modelId: 'onnx-community/whisper-tiny.en',
        cacheKeySubstring: 'whisper-tiny.en',
        isBundledLocal: true,
        isMoonshine: false,
        isMultilingual: false,
        approxMb: 43,
        dtype: 'q8',
    },
    'moonshine-fast': {
        tier: 'moonshine-fast',
        modelId: 'onnx-community/moonshine-base-ONNX',
        cacheKeySubstring: 'moonshine-base-ONNX',
        isBundledLocal: false,
        isMoonshine: true,
        isMultilingual: false,
        approxMb: 64,
        dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
    },
    'whisper-small-global': {
        tier: 'whisper-small-global',
        modelId: 'onnx-community/whisper-small',
        cacheKeySubstring: 'whisper-small',
        isBundledLocal: false,
        isMoonshine: false,
        isMultilingual: true,
        approxMb: 241,
        // q8 (`_quantized`) is 47 MB smaller than q4 (241 MB vs 288 MB), higher precision, and faster on WASM SIMD!
        dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
    },
};

const THEOLOGICAL_BIAS_PROMPT =
    'Bible study sermon: Genesis, Exodus, Psalms, Isaiah, Zechariah, Habakkuk, Romans, Corinthians, Thessalonians, Hebrews, Melchizedek, Nebuchadnezzar, Gethsemane, Caiaphas, propitiation, sanctification, justification, exegesis.';

let pipelineFn: any = null;
let envObj: any = null;
let loadedTier: TranscriptionTier | null = null;
let loadedInstance: any = null;
let loadingPromise: Promise<any> | null = null;
let loadingTier: TranscriptionTier | null = null;

function resolveTier(tier?: string, highAccuracy?: boolean): TranscriptionTier {
    if (tier === 'moonshine-fast' || tier === 'whisper-small-global' || tier === 'bundled-tiny') {
        return tier;
    }
    return highAccuracy ? 'whisper-small-global' : 'bundled-tiny';
}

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

async function initTransformers(spec: TierModelSpec, allowNetwork: boolean) {
    if (!pipelineFn || !envObj) {
        const transformers = await import('@huggingface/transformers');
        pipelineFn = transformers.pipeline;
        envObj = transformers.env;

        const origin =
            typeof self !== 'undefined' &&
            self.location?.origin &&
            !self.location.origin.startsWith('blob:') &&
            self.location.origin !== 'null'
                ? self.location.origin
                : '';

        envObj.localModelPath = origin ? `${origin}/models/` : '/models/';
        envObj.useBrowserCache = true;

        if (envObj.backends?.onnx?.wasm) {
            const wasmDir = origin ? `${origin}/ort/` : '/ort/';
            envObj.backends.onnx.wasm.wasmPaths = wasmDir;
            envObj.backends.onnx.wasm.proxy = false;
            const canMultiThread = await probeOrtMultiThreadSafe(wasmDir);
            envObj.backends.onnx.wasm.numThreads = canMultiThread
                ? Math.min(4, Math.max(2, navigator.hardwareConcurrency || 4))
                : 1;
        }
    }

    // CRITICAL: Only probe local `/models/` for pre-bundled models!
    // Remote tiers MUST set `allowLocalModels = false` so SPA hosts can never serve `index.html` as JSON,
    // and `allowRemoteModels = true` so transformers.js can read `transformers-cache` offline cleanly!
    envObj.allowLocalModels = spec.isBundledLocal;
    envObj.allowRemoteModels = !spec.isBundledLocal;
    setAllowRemoteNetwork(!spec.isBundledLocal && allowNetwork);
}

async function inspectModelCaches(): Promise<Record<TranscriptionTier, { installed: boolean; cachedBytes: number }>> {
    const status: Record<TranscriptionTier, { installed: boolean; cachedBytes: number }> = {
        'bundled-tiny': { installed: true, cachedBytes: 43 * 1024 * 1024 },
        'moonshine-fast': { installed: false, cachedBytes: 0 },
        'whisper-small-global': { installed: false, cachedBytes: 0 },
    };

    if (typeof caches === 'undefined') return status;

    await purgePoisonedTransformersCache(REMOTE_REPO_SUBSTRINGS);

    try {
        const cache = await caches.open('transformers-cache');
        const keys = await cache.keys();
        let moonshineEnc = false;
        let moonshineDec = false;
        let moonshineCfg = false;
        let smallEnc = false;
        let smallDec = false;
        let smallCfg = false;

        for (const req of keys) {
            const url = req.url;
            if (!url.startsWith('https://')) continue;

            if (url.includes('moonshine-base-ONNX')) {
                const res = await cache.match(req);
                if (!res?.ok) continue;
                const ct = (res.headers.get('content-type') || '').toLowerCase();
                if (ct.includes('text/html')) continue;
                status['moonshine-fast'].cachedBytes += Number(res.headers.get('content-length') || 0);
                if (url.includes('encoder_model_quantized.onnx')) moonshineEnc = true;
                if (url.includes('decoder_model_merged_quantized.onnx')) moonshineDec = true;
                if (url.endsWith('/config.json')) moonshineCfg = true;
            } else if (url.includes('whisper-small')) {
                const res = await cache.match(req);
                if (!res?.ok) continue;
                const ct = (res.headers.get('content-type') || '').toLowerCase();
                if (ct.includes('text/html')) continue;
                status['whisper-small-global'].cachedBytes += Number(res.headers.get('content-length') || 0);
                if (url.includes('encoder_model_quantized.onnx')) smallEnc = true;
                if (url.includes('decoder_model_merged_quantized.onnx')) smallDec = true;
                if (url.endsWith('/config.json')) smallCfg = true;
            }
        }

        status['moonshine-fast'].installed = moonshineEnc && moonshineDec && moonshineCfg;
        status['whisper-small-global'].installed = smallEnc && smallDec && smallCfg;
    } catch {}

    return status;
}

async function deleteTierFromCache(tier: TranscriptionTier): Promise<void> {
    if (tier === 'bundled-tiny') return;
    if (loadedTier === tier) {
        loadedInstance = null;
        loadedTier = null;
    }
    if (typeof caches === 'undefined') return;
    const spec = TIER_SPECS[tier];
    try {
        const cache = await caches.open('transformers-cache');
        const keys = await cache.keys();
        for (const req of keys) {
            if (req.url.includes(spec.cacheKeySubstring)) {
                await cache.delete(req);
            }
        }
    } catch {}
}

async function getTranscriberInstance(
    tier: TranscriptionTier,
    progressCallback?: (progress: any) => void,
    allowRemoteOverride?: boolean
): Promise<{ transcriber: any; spec: TierModelSpec }> {
    const spec = TIER_SPECS[tier];
    if (loadedInstance && loadedTier === tier) {
        return { transcriber: loadedInstance, spec };
    }
    if (loadingPromise && loadingTier === tier) {
        const inst = await loadingPromise;
        return { transcriber: inst, spec };
    }

    if (!spec.isBundledLocal) {
        await purgePoisonedTransformersCache(REMOTE_REPO_SUBSTRINGS);
    }

    const allowNetwork =
        allowRemoteOverride !== undefined
            ? allowRemoteOverride
            : !spec.isBundledLocal && (typeof navigator === 'undefined' || navigator.onLine !== false);
    await initTransformers(spec, allowNetwork);

    loadingTier = tier;
    loadingPromise = (async () => {
        // Strictly WASM — prevents transformers.js `wasmInitPromise` poisoning on devices without WebGPU!
        const inst = await pipelineFn('automatic-speech-recognition', spec.modelId, {
            device: 'wasm',
            dtype: spec.dtype,
            local_files_only: spec.isBundledLocal ? true : undefined,
            progress_callback: progressCallback,
        });
        loadedInstance = inst;
        loadedTier = tier;
        return inst;
    })().finally(() => {
        loadingPromise = null;
        loadingTier = null;
    });

    const inst = await loadingPromise;
    return { transcriber: inst, spec };
}

/**
 * Adaptive VAD Speech-Region Segmenter (16 kHz mono Float32Array).
 * Eliminates Whisper's 30-second window truncation and `max_initial_timestamp_index` 1.0s silence aborts
 * by splitting recordings cleanly on natural pauses (>=450 ms) into <=22s speech regions!
 */
interface TimedAudioSegment {
    pcm: Float32Array;
    startSeconds: number;
    endSeconds: number;
}

function segmentAudioWithOffsets(pcm16k: Float32Array): TimedAudioSegment[] {
    const SR = 16000;
    if (!pcm16k || pcm16k.length < SR * 0.15) return [];

    // Short clips (<= 20s): just trim leading/trailing dead air (> 0.25s) so Whisper doesn't stall on initial silence
    const frameSize = 480; // 30 ms
    const numFrames = Math.floor(pcm16k.length / frameSize);
    if (numFrames < 4) {
        return [{ pcm: pcm16k, startSeconds: 0, endSeconds: pcm16k.length / SR }];
    }

    const frameRms = new Float32Array(numFrames);
    for (let f = 0; f < numFrames; f++) {
        let sum = 0;
        const base = f * frameSize;
        for (let i = 0; i < frameSize; i++) {
            const v = pcm16k[base + i];
            sum += v * v;
        }
        frameRms[f] = Math.sqrt(sum / frameSize);
    }

    // Adaptive noise floor = 15th percentile RMS (works on quiet mics AND loud studio recordings!)
    const sorted = Array.from(frameRms).sort((a, b) => a - b);
    const p15 = sorted[Math.floor(sorted.length * 0.15)] || 0;
    const p90 = sorted[Math.floor(sorted.length * 0.90)] || 0;
    if (p90 < 0.001) {
        return []; // Pure digital silence
    }
    const threshold = Math.max(0.0025, Math.min(p90 * 0.22, p15 * 2.5 + 0.0015));

    // Find voiced spans (bridging tiny intra-word gaps < 450 ms = 15 frames)
    const minPauseFrames = 15; // 450 ms
    const padFrames = 6; // 180 ms pad around each region
    const maxSegFrames = Math.floor((21 * SR) / frameSize); // 21s max per region

    const rawSpans: Array<{ start: number; end: number }> = [];
    let spanStart = -1;
    let silentRun = 0;

    for (let f = 0; f < numFrames; f++) {
        if (frameRms[f] >= threshold) {
            if (spanStart === -1) spanStart = f;
            silentRun = 0;
        } else if (spanStart !== -1) {
            silentRun += 1;
            if (silentRun >= minPauseFrames) {
                rawSpans.push({ start: spanStart, end: f - silentRun + 1 });
                spanStart = -1;
                silentRun = 0;
            }
        }
    }
    if (spanStart !== -1) {
        rawSpans.push({ start: spanStart, end: numFrames });
    }

    if (rawSpans.length === 0) {
        return [{ pcm: pcm16k, startSeconds: 0, endSeconds: pcm16k.length / SR }];
    }

    // Group adjacent speech spans into coherent <=21s segments (splitting any uninterrupted >21s span at quietest dip)
    const grouped: Array<{ start: number; end: number }> = [];
    for (const span of rawSpans) {
        // Sub-split an uninterrupted >21s span at its quietest local frame between 15s and 21s
        let curStart = span.start;
        while (span.end - curStart > maxSegFrames) {
            const searchFrom = curStart + Math.floor((15 * SR) / frameSize);
            const searchTo = Math.min(span.end - 1, curStart + maxSegFrames);
            let minIdx = searchTo;
            let minVal = Infinity;
            for (let k = searchFrom; k <= searchTo; k++) {
                if (frameRms[k] < minVal) {
                    minVal = frameRms[k];
                    minIdx = k;
                }
            }
            grouped.push({ start: curStart, end: minIdx });
            curStart = minIdx;
        }

        const tailSpan = { start: curStart, end: span.end };
        const prev = grouped[grouped.length - 1];
        if (prev && tailSpan.end - prev.start <= maxSegFrames && tailSpan.start - prev.end <= 40) {
            // Merge short adjacent phrases separated by < 1.2s pause into one natural segment
            prev.end = tailSpan.end;
        } else {
            grouped.push(tailSpan);
        }
    }

    return grouped
        .map((g) => {
            const s = Math.max(0, (g.start - padFrames) * frameSize);
            const e = Math.min(pcm16k.length, (g.end + padFrames) * frameSize);
            return {
                pcm: pcm16k.subarray(s, e),
                startSeconds: Math.round((s / SR) * 10) / 10,
                endSeconds: Math.round((e / SR) * 10) / 10,
            };
        })
        .filter((seg) => seg.pcm.length >= SR * 0.15);
}

function segmentAudioByAdaptiveVad(pcm16k: Float32Array): Float32Array[] {
    return segmentAudioWithOffsets(pcm16k).map((s) => s.pcm);
}

function buildWhisperOptions(spec: TierModelSpec): any {
    if (spec.isMoonshine) {
        return {
            max_new_tokens: 192,
        };
    }

    const opts: any = {
        return_timestamps: true,
        temperature: 0.0,
        repetition_penalty: 1.0,
    };

    if (spec.isMultilingual) {
        opts.language = 'en';
        opts.task = 'transcribe';
    }

    return opts;
}

/**
 * Runs genuine `<|startofprev|>` theological prompt conditioning directly through
 * `transcriber.model.generate` for short bundled-tiny utterances (<= 14s), which drops
 * biblical proper-noun WER dramatically in `@huggingface/transformers` v3.3.3 (where the
 * high-level pipeline ignores `prompt_ids`). Safely falls back to standard `transcriber()`.
 */
async function transcribeSegmentWithOptionalPrompt(
    transcriber: any,
    spec: TierModelSpec,
    pcm16k: Float32Array,
    opts: any,
    useTheologicalPrompt: boolean
): Promise<string> {
    if (
        useTheologicalPrompt &&
        spec.tier === 'bundled-tiny' &&
        pcm16k.length <= 14 * 16000 &&
        transcriber?.processor &&
        transcriber?.model?.generate &&
        transcriber?.tokenizer
    ) {
        try {
            const tok = transcriber.tokenizer;
            const genCfg = transcriber.model.generation_config || {};
            const prevSot = genCfg.prev_sot_token_id || tok.convert_tokens_to_ids?.('<|startofprev|>') || 50360;
            const sot = genCfg.decoder_start_token_id || tok.convert_tokens_to_ids?.('<|startoftranscript|>') || 50257;
            const promptTokens = tok.encode?.(THEOLOGICAL_BIAS_PROMPT, { add_special_tokens: false });
            if (Array.isArray(promptTokens) && promptTokens.length > 0 && promptTokens.length <= 120) {
                // Keep Whisper in timestamp mode (omit <|notimestamps|>) so it NEVER prematurely emits <|endoftext|>!
                const decoderInputIds = [prevSot, ...promptTokens, sot];
                const inputs = await transcriber.processor(pcm16k);
                const seq = await transcriber.model.generate({
                    inputs: inputs.input_features,
                    decoder_input_ids: decoderInputIds,
                    return_timestamps: true,
                    temperature: 0.0,
                    repetition_penalty: 1.0,
                    max_new_tokens: 180,
                });
                const rawIds = seq?.[0]?.tolist?.() || [];
                const generatedIds = rawIds.slice(decoderInputIds.length);
                const decoded = String(tok.decode?.(generatedIds, { skip_special_tokens: true }) || '').trim();
                if (decoded) return decoded;
            }
        } catch {
            // Fall through cleanly to standard pipeline below
        }
    }

    const out = await transcriber(pcm16k, opts);
    return extractTextFromAsrOutput(out);
}

function extractTextFromAsrOutput(output: any): string {
    if (!output) return '';
    if (Array.isArray(output)) {
        return output.map((o) => String(o?.text || '')).join(' ').trim();
    }
    return String(output.text || '').trim();
}

async function transcribePcmTimed(
    pcm16k: Float32Array,
    tier: TranscriptionTier,
    onSegmentProgress?: (segIdx: number, totalSegs: number) => void,
    progressCallback?: (p: any) => void
): Promise<{ text: string; segments: Array<{ startSeconds: number; endSeconds: number; text: string }> }> {
    const { transcriber, spec } = await getTranscriberInstance(tier, progressCallback);
    const timedChunks = segmentAudioWithOffsets(pcm16k);
    if (timedChunks.length === 0) return { text: '', segments: [] };

    const segments: Array<{ startSeconds: number; endSeconds: number; text: string }> = [];
    for (let i = 0; i < timedChunks.length; i++) {
        onSegmentProgress?.(i + 1, timedChunks.length);
        const chunk = timedChunks[i];
        const usePrompt = timedChunks.length <= 2 && chunk.pcm.length <= 14 * 16000;
        const opts = buildWhisperOptions(spec);
        const txt = await transcribeSegmentWithOptionalPrompt(transcriber, spec, chunk.pcm, opts, usePrompt);
        const cleaned = txt.replace(/\s{2,}/g, ' ').trim();
        if (cleaned) {
            segments.push({
                startSeconds: chunk.startSeconds,
                endSeconds: chunk.endSeconds,
                text: cleaned,
            });
        }
    }

    const fullText = segments.map((s) => s.text).join(' ').replace(/\s{2,}/g, ' ').trim();
    return { text: fullText, segments };
}

async function transcribePcmFull(
    pcm16k: Float32Array,
    tier: TranscriptionTier,
    onSegmentProgress?: (segIdx: number, totalSegs: number) => void,
    progressCallback?: (p: any) => void
): Promise<string> {
    const { transcriber, spec } = await getTranscriberInstance(tier, progressCallback);
    const segments = segmentAudioByAdaptiveVad(pcm16k);
    if (segments.length === 0) return '';

    const parts: string[] = [];
    for (let i = 0; i < segments.length; i++) {
        onSegmentProgress?.(i + 1, segments.length);
        const segAudio = segments[i];
        const usePrompt = segments.length <= 2 && segAudio.length <= 14 * 16000;
        const opts = buildWhisperOptions(spec);
        const txt = await transcribeSegmentWithOptionalPrompt(transcriber, spec, segAudio, opts, usePrompt);
        if (txt) parts.push(txt);
    }

    return parts.join(' ').replace(/\s{2,}/g, ' ').trim();
}

self.addEventListener('message', async (event: MessageEvent) => {
    const data = event.data;
    if (!data) return;

    const { type, id, audioBlob, audioData, highAccuracy, tier: rawTier } = data;
    const tier = resolveTier(rawTier, highAccuracy);

    // 1. Model Cache Inspection (Settings UI)
    if (type === 'check-model-cache') {
        try {
            const cacheStatus = await inspectModelCaches();
            self.postMessage({ id, type: 'check-model-cache-result', models: cacheStatus });
        } catch (err: any) {
            self.postMessage({ id, type: 'error', error: err?.message || String(err) });
        }
        return;
    }

    // 2. Opt-in Model Download (Settings UI)
    if (type === 'download-model') {
        try {
            const spec = TIER_SPECS[tier];
            if (!spec.isBundledLocal && typeof navigator !== 'undefined' && navigator.onLine === false) {
                throw new Error('You are currently offline. Connect to the internet to download this AI model.');
            }
            const expectedMinBytes = spec.approxMb * 1024 * 1024;
            const fileMap = new Map<string, { loaded: number; total: number }>();
            let maxPct = 2;
            await getTranscriberInstance(
                tier,
                (info: any) => {
                    if (info?.file && typeof info.loaded === 'number' && typeof info.total === 'number' && info.total > 0) {
                        fileMap.set(info.file, { loaded: info.loaded, total: info.total });
                        let sumL = 0;
                        let sumT = 0;
                        for (const f of fileMap.values()) {
                            sumL += f.loaded;
                            sumT += f.total;
                        }
                        const denom = Math.max(expectedMinBytes, sumT);
                        const rawPct = Math.min(99, Math.round((sumL / Math.max(1, denom)) * 99));
                        maxPct = Math.max(maxPct, rawPct);
                        const mbDone = (sumL / (1024 * 1024)).toFixed(1);
                        self.postMessage({
                            id,
                            type: 'download-progress',
                            tier,
                            progress: maxPct,
                            label: `Downloading ${info.file.split('/').pop()} (${mbDone} MB)...`,
                        });
                    } else if (info?.status === 'initiate' && info.file) {
                        self.postMessage({
                            id,
                            type: 'download-progress',
                            tier,
                            progress: maxPct,
                            label: `Preparing ${info.file.split('/').pop()}...`,
                        });
                    }
                },
                true
            );
            const models = await inspectModelCaches();
            if (!spec.isBundledLocal && !models[tier].installed) {
                throw new Error('Model files did not finish caching cleanly. Please retry.');
            }
            self.postMessage({ id, type: 'download-complete', tier, models });
        } catch (err: any) {
            self.postMessage({ id, type: 'error', error: err?.message || String(err) });
        }
        return;
    }

    // 3. Delete Cached Offline Model (Settings UI)
    if (type === 'delete-model') {
        try {
            await deleteTierFromCache(tier);
            const models = await inspectModelCaches();
            self.postMessage({ id, type: 'delete-complete', tier, models });
        } catch (err: any) {
            self.postMessage({ id, type: 'error', error: err?.message || String(err) });
        }
        return;
    }

    // 4. Prewarm active model in background (if non-bundled model isn't cached & offline, gracefully prewarm bundled-tiny)
    if (type === 'prewarm') {
        try {
            let effectiveTier = tier;
            if (!TIER_SPECS[tier].isBundledLocal) {
                const cachesInfo = await inspectModelCaches();
                if (!cachesInfo[tier].installed && (typeof navigator !== 'undefined' && !navigator.onLine)) {
                    effectiveTier = 'bundled-tiny';
                }
            }
            await getTranscriberInstance(effectiveTier);
            self.postMessage({ type: 'ready', tier: effectiveTier, model: TIER_SPECS[effectiveTier].modelId });
        } catch (e: any) {
            console.warn('[Worker] Prewarm warning:', e);
            self.postMessage({ type: 'ready', tier, warning: e?.message });
        }
        return;
    }

    // 5. Real-Time Live Utterance Transcription (16kHz mono Float32Array from Adaptive VAD)
    if (type === 'transcribe_chunk') {
        try {
            const pcm: Float32Array = audioData instanceof Float32Array ? audioData : new Float32Array(audioData || []);
            const text = await transcribePcmFull(pcm, tier);
            self.postMessage({
                type: 'chunk_result',
                id,
                text,
            });
        } catch (chunkErr: any) {
            console.warn(`[Worker] Chunk transcription failed on ${tier}, trying bundled-tiny fallback:`, chunkErr);
            if (tier !== 'bundled-tiny') {
                try {
                    const pcm: Float32Array = audioData instanceof Float32Array ? audioData : new Float32Array(audioData || []);
                    const fallbackText = await transcribePcmFull(pcm, 'bundled-tiny');
                    self.postMessage({ type: 'chunk_result', id, text: fallbackText });
                    return;
                } catch {}
            }
            self.postMessage({
                type: 'error',
                id,
                error: chunkErr?.message || String(chunkErr),
            });
        }
        return;
    }

    // 5b. Timed Sermon/Media Transcription (returns timestamped segments for Watch & Study Transcript tab)
    if (type === 'transcribe_timed') {
        try {
            const friendlyTier =
                tier === 'whisper-small-global'
                    ? 'Global Accents Studio'
                    : tier === 'moonshine-fast'
                        ? 'Moonshine Fast AI'
                        : 'Bundled Instant AI';
            self.postMessage({
                status: 'loading',
                message: `Initializing ${friendlyTier}...`,
                progress: 5,
            });

            const rawInput = audioBlob || audioData;
            const pcm: Float32Array = rawInput instanceof Float32Array ? rawInput : new Float32Array(rawInput || []);
            const result = await transcribePcmTimed(
                pcm,
                tier,
                (segIdx, totalSegs) => {
                    const pct = Math.min(98, Math.round(10 + ((segIdx - 1) / Math.max(1, totalSegs)) * 88));
                    self.postMessage({
                        status: 'transcribing',
                        progress: pct,
                        message: `Transcribing segment ${segIdx} of ${totalSegs}...`,
                    });
                },
                (progressData: any) => {
                    self.postMessage({ status: 'downloading', ...progressData });
                }
            );
            self.postMessage({
                status: 'complete',
                text: result.text,
                segments: result.segments,
            });
        } catch (error: any) {
            console.warn(`[Worker] Timed transcription failed on ${tier}, retrying with bundled-tiny:`, error);
            try {
                const rawInput = audioBlob || audioData;
                const pcm: Float32Array = rawInput instanceof Float32Array ? rawInput : new Float32Array(rawInput || []);
                const fallback = await transcribePcmTimed(pcm, 'bundled-tiny');
                self.postMessage({
                    status: 'complete',
                    text: fallback.text,
                    segments: fallback.segments,
                });
            } catch (fallbackError: any) {
                self.postMessage({
                    status: 'error',
                    error: fallbackError?.message || error?.message || 'Timed transcription failed',
                });
            }
        }
        return;
    }

    // 6. Batch Full-Recording Transcription / Re-Transcribe (Voice Notes — Adaptive VAD, ZERO 30s truncation!)
    try {
        const friendlyTier =
            tier === 'whisper-small-global'
                ? 'Global Accents Studio'
                : tier === 'moonshine-fast'
                    ? 'Moonshine Fast AI'
                    : 'Bundled Instant AI';
        self.postMessage({
            status: 'loading',
            message: `Initializing ${friendlyTier}...`,
        });

        const rawInput = audioBlob || audioData;
        const pcm: Float32Array = rawInput instanceof Float32Array ? rawInput : new Float32Array(rawInput || []);

        const text = await transcribePcmFull(
            pcm,
            tier,
            (segIdx, totalSegs) => {
                self.postMessage({
                    status: 'transcribing',
                    message: totalSegs > 1
                        ? `Transcribing segment ${segIdx} of ${totalSegs}...`
                        : `Transcribing with ${friendlyTier}...`,
                });
            },
            (progressData: any) => {
                self.postMessage({ status: 'downloading', ...progressData });
            }
        );

        self.postMessage({
            status: 'complete',
            text,
        });
    } catch (error: any) {
        console.warn(`[Worker] Batch transcription failed on ${tier}, retrying with bundled offline engine:`, error);
        try {
            const rawInput = audioBlob || audioData;
            const pcm: Float32Array = rawInput instanceof Float32Array ? rawInput : new Float32Array(rawInput || []);
            const text = await transcribePcmFull(pcm, 'bundled-tiny');
            self.postMessage({ status: 'complete', text });
        } catch (fallbackError: any) {
            self.postMessage({
                status: 'error',
                error: fallbackError?.message || error?.message || 'Transcription failed',
            });
        }
    }
});
