/**
 * streamingTranscriptionService.ts
 * Manages a persistent singleton Web Worker running Offline Speech-to-Text
 * (Bundled Whisper Tiny + Prompt, Moonshine Base Fast, or Whisper Small Multilingual)
 * with sequential promise queuing (never dropping trailing Stop flushes!) and
 * Settings cache/download/delete management.
 */

import { isTauri } from '@/lib/bridge/runtimeBridge';
import type { TranscriptionTier } from '@/workers/transcribeWorker';

export type { TranscriptionTier };

export interface TranscriptionModelCacheMap {
    'bundled-tiny': { installed: boolean; cachedBytes: number };
    'moonshine-fast': { installed: boolean; cachedBytes: number };
    'whisper-small-global': { installed: boolean; cachedBytes: number };
}

class StreamingTranscriptionManager {
    private worker: Worker | null = null;
    private isBusy = false;
    private prewarmedTier: TranscriptionTier | null = null;
    private reqCounter = 0;

    private activeResolve: ((text: string) => void) | null = null;
    private activeReject: ((err: any) => void) | null = null;
    private activeJobId: number | null = null;
    private jobTimeout: ReturnType<typeof setTimeout> | null = null;

    // Separate pending map for Settings cache/download/delete RPCs
    private controlPending = new Map<
        number,
        { resolve: (val: any) => void; reject: (err: Error) => void; onProgress?: (pct: number, label: string) => void }
    >();

    // Sequential queue so trailing utterances on Stop are ALWAYS awaited instead of silently dropped!
    private chunkQueue: Promise<any> = Promise.resolve();

    private getWorker(): Worker {
        if (!this.worker) {
            this.worker = new Worker(
                new URL('../../workers/transcribeWorker.ts', import.meta.url),
                { type: 'module' }
            );

            this.worker.onmessage = (event: MessageEvent) => {
                const data = event.data;
                if (!data) return;

                if (data.type === 'ready') {
                    this.prewarmedTier = (data.tier as TranscriptionTier) || 'bundled-tiny';
                    return;
                }

                // Control RPCs (cache check, download, delete)
                if (typeof data.id === 'number' && this.controlPending.has(data.id)) {
                    const ctl = this.controlPending.get(data.id)!;
                    if (data.type === 'download-progress') {
                        ctl.onProgress?.(data.progress ?? 0, data.label ?? 'Downloading...');
                        return;
                    }
                    this.controlPending.delete(data.id);
                    if (data.type === 'error') {
                        ctl.reject(new Error(data.error || 'Model operation failed'));
                    } else {
                        ctl.resolve(data);
                    }
                    return;
                }

                if (data.type === 'chunk_result' && data.id === this.activeJobId) {
                    if (this.jobTimeout) clearTimeout(this.jobTimeout);
                    const resolve = this.activeResolve;
                    this.isBusy = false;
                    this.activeResolve = null;
                    this.activeReject = null;
                    this.activeJobId = null;
                    resolve?.(data.text || '');
                    return;
                }

                if (data.type === 'error' && data.id === this.activeJobId) {
                    if (this.jobTimeout) clearTimeout(this.jobTimeout);
                    const reject = this.activeReject;
                    this.isBusy = false;
                    this.activeResolve = null;
                    this.activeReject = null;
                    this.activeJobId = null;
                    reject?.(new Error(data.error || 'Transcription failed'));
                    return;
                }
            };

            this.worker.onerror = (err) => {
                console.warn('[StreamingTranscriber] Worker error:', err);
                if (this.jobTimeout) clearTimeout(this.jobTimeout);
                const reject = this.activeReject;
                this.activeResolve = null;
                this.activeReject = null;
                this.activeJobId = null;
                for (const [, ctl] of this.controlPending) {
                    ctl.reject(new Error(err.message || 'Worker crashed'));
                }
                this.controlPending.clear();
                this.dispose();
                reject?.(err);
            };
        }
        return this.worker;
    }

    private callControl<T = any>(
        payload: Record<string, any>,
        onProgress?: (pct: number, label: string) => void
    ): Promise<T> {
        const id = ++this.reqCounter;
        return new Promise((resolve, reject) => {
            this.controlPending.set(id, { resolve, reject, onProgress });
            this.getWorker().postMessage({ id, ...payload });
        });
    }

    public async checkModelsCache(): Promise<TranscriptionModelCacheMap> {
        const res = await this.callControl<{ models: TranscriptionModelCacheMap }>({ type: 'check-model-cache' });
        return res.models;
    }

    public async downloadModelTier(
        tier: TranscriptionTier,
        onProgress?: (pct: number, label: string) => void
    ): Promise<TranscriptionModelCacheMap> {
        const res = await this.callControl<{ models: TranscriptionModelCacheMap }>(
            { type: 'download-model', tier },
            onProgress
        );
        this.prewarmedTier = tier;
        return res.models;
    }

    public async deleteModelTier(tier: TranscriptionTier): Promise<TranscriptionModelCacheMap> {
        const res = await this.callControl<{ models: TranscriptionModelCacheMap }>({ type: 'delete-model', tier });
        if (this.prewarmedTier === tier) this.prewarmedTier = null;
        return res.models;
    }

    public prewarm(tier: TranscriptionTier = 'bundled-tiny') {
        if (this.prewarmedTier === tier) return;
        try {
            const worker = this.getWorker();
            worker.postMessage({ type: 'prewarm', tier, localRuntime: isTauri });
        } catch (e) {
            console.warn('[StreamingTranscriber] Prewarm error:', e);
        }
    }

    public isTranscribing(): boolean {
        return this.isBusy;
    }

    /**
     * Sequentially transcribes a 16kHz mono Float32Array utterance on the selected offline tier.
     * Queues cleanly behind any in-flight utterance so final phrases on Stop are NEVER lost!
     */
    public transcribeChunk(audio16k: Float32Array, tier: TranscriptionTier = 'bundled-tiny'): Promise<string> {
        const task = this.chunkQueue.then(() => this.runSingleChunk(audio16k, tier));
        this.chunkQueue = task.catch(() => {});
        return task;
    }

    private runSingleChunk(audio16k: Float32Array, tier: TranscriptionTier): Promise<string> {
        this.isBusy = true;
        const jobId = ++this.reqCounter;
        this.activeJobId = jobId;

        return new Promise<string>((resolve, reject) => {
            this.activeResolve = resolve;
            this.activeReject = reject;

            // Allow up to 60s for cold WASM graph compile on larger Whisper Small models
            this.jobTimeout = setTimeout(() => {
                if (this.activeJobId === jobId) {
                    console.warn('[StreamingTranscriber] Chunk transcription timed out');
                    this.isBusy = false;
                    this.activeResolve = null;
                    this.activeReject = null;
                    this.activeJobId = null;
                    resolve('');
                }
            }, 60000);

            try {
                const worker = this.getWorker();
                const transferable = new Float32Array(audio16k);
                worker.postMessage(
                    {
                        type: 'transcribe_chunk',
                        id: jobId,
                        audioData: transferable,
                        tier,
                        localRuntime: isTauri,
                    },
                    [transferable.buffer]
                );
            } catch {
                this.isBusy = false;
                if (this.jobTimeout) clearTimeout(this.jobTimeout);
                this.activeResolve = null;
                this.activeReject = null;
                this.activeJobId = null;
                resolve('');
            }
        });
    }

    public dispose() {
        if (this.worker) {
            this.worker.terminate();
            this.worker = null;
            this.isBusy = false;
            this.prewarmedTier = null;
        }
    }
}

export const streamingTranscriber = new StreamingTranscriptionManager();

/**
 * Clean fractional-window anti-aliased resampler from AudioContext sampleRate (e.g. 44.1k/48k) to 16kHz.
 * Uses exact fractional boundaries instead of integer truncation so 44.1kHz -> 16kHz has zero 2/3-sample jitter!
 */
export function downsampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
    if (inputSampleRate === 16000) return new Float32Array(input);
    const ratio = inputSampleRate / 16000;
    const newLength = Math.max(1, Math.round(input.length / ratio));
    const result = new Float32Array(newLength);

    if (ratio < 1) {
        for (let i = 0; i < newLength; i++) {
            const index = i * ratio;
            const low = Math.floor(index);
            const high = Math.min(low + 1, input.length - 1);
            const weight = index - low;
            result[i] = input[low] * (1 - weight) + input[high] * weight;
        }
        return result;
    }

    for (let i = 0; i < newLength; i++) {
        const startF = i * ratio;
        const endF = Math.min(input.length, (i + 1) * ratio);
        const startIdx = Math.floor(startF);
        const endIdx = Math.min(input.length - 1, Math.floor(endF));

        let sum = 0;
        let weightSum = 0;
        for (let j = startIdx; j <= endIdx; j++) {
            const left = Math.max(j, startF);
            const right = Math.min(j + 1, endF);
            const w = Math.max(0, right - left);
            if (w > 0) {
                sum += input[j] * w;
                weightSum += w;
            }
        }
        result[i] = weightSum > 0 ? sum / weightSum : input[Math.min(startIdx, input.length - 1)];
    }
    return result;
}
