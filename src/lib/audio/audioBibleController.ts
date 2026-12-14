/**
 * audioBibleController.ts
 * Unified Verse-by-Verse Audio Bible & Gapless Sermon Proof-Listening Engine.
 *
 * Key architecture guarantees:
 * - High-Priority Playhead First: Selected verse / active sermon sentence is ALWAYS synthesized
 *   at `priority: 'high'` BEFORE background prefetches (`priority: 'low'`) are scheduled.
 * - Cancellable Prefetch Queue: Stop, Pause, Next, Prev, or switching Bible <-> Sermon immediately
 *   flushes stale low-priority worker jobs so orphaned prefetches never stall playback.
 * - Synchronous AudioContext Warmup: Unlocks Web Audio right inside the user click gesture.
 * - Gapless Sermon Proof-Listening: Splits long paragraphs into sentence chunks, shares unified
 *   voice+rate cache keys (100% quote cache hit), and pre-buffers up to 12 chunks ahead on Piper.
 * - AES-GCM Decryption Compliant: Always reads verses via fetchChapterVerses() (with KJV fallback).
 */

import { BIBLE_BOOKS } from '@/lib/bible/BibleData';
import { fetchChapterVerses } from '@/lib/bible/bibleProvider';
import {
    formatChapterAnnouncement,
    normalizeTextForBiblicalTTS,
    prepareSermonNoteForTTS,
    prepareVerseForTTS,
    type SpokenNoteSegment,
} from '@/lib/audio/biblicalPronunciation';
import {
    useAudioBibleStore,
    type KokoroVoiceId,
    type MemorizationLoopConfig,
    type PiperVoiceId,
} from '@/stores/audioBibleStore';
import { useBibleStore } from '@/stores/bibleStore';
import { useUIStore } from '@/stores/uiStore';
import { sermonMediaBus } from '@/lib/sermon/sermonMediaUtils';
import type { BibleVerse } from '@/types/database';

interface CachedAudioPCM {
    pcm: Float32Array;
    sampleRate: number;
}

interface SermonPlayChunk {
    chunkIndex: number;
    parentIndex: number;
    kind: SpokenNoteSegment['kind'];
    displayText: string;
    spokenText: string;
    isLastInParent: boolean;
}

class PrefetchCancelledError extends Error {
    constructor() {
        super('Prefetch cancelled');
        this.name = 'PrefetchCancelledError';
    }
}

/**
 * Breaks long sermon paragraphs/blockquotes into natural 1-2 sentence synthesis chunks
 * while keeping the UI highlight mapped to the parent section (instant startup + zero truncation).
 */
function buildSermonPlayChunks(segments: SpokenNoteSegment[]): SermonPlayChunk[] {
    const chunks: SermonPlayChunk[] = [];
    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
        const seg = segments[sIdx];
        const words = seg.spokenText.split(/\s+/).filter(Boolean);
        if (words.length <= 24) {
            chunks.push({
                chunkIndex: chunks.length,
                parentIndex: sIdx,
                kind: seg.kind,
                displayText: seg.displayText,
                spokenText: seg.spokenText,
                isLastInParent: true,
            });
            continue;
        }

        const sentences = seg.spokenText
            .split(/(?<=[.!?])\s+/)
            .map((s) => s.trim())
            .filter(Boolean);

        const grouped: string[] = [];
        let buf = '';
        for (const sent of sentences) {
            const bufWords = buf ? buf.split(/\s+/).length : 0;
            const sentWords = sent.split(/\s+/).length;
            if (buf && bufWords + sentWords > 24) {
                grouped.push(buf);
                buf = sent;
            } else {
                buf = buf ? `${buf} ${sent}` : sent;
            }
        }
        if (buf) grouped.push(buf);

        const finalParts = grouped.length > 0 ? grouped : [seg.spokenText];
        for (let i = 0; i < finalParts.length; i++) {
            chunks.push({
                chunkIndex: chunks.length,
                parentIndex: sIdx,
                kind: seg.kind,
                displayText: seg.displayText,
                spokenText: finalParts[i],
                isLastInParent: i === finalParts.length - 1,
            });
        }
    }
    return chunks;
}

class AudioBibleController {
    private kokoroWorker: Worker | null = null;
    private piperWorker: Worker | null = null;
    private reqCounter = 0;
    private pendingKokoro = new Map<
        number,
        { resolve: (val: any) => void; reject: (err: Error) => void; onProgress?: (pct: number, label: string) => void }
    >();
    private pendingPiper = new Map<
        number,
        { resolve: (val: any) => void; reject: (err: Error) => void; onProgress?: (pct: number, label: string) => void }
    >();

    private audioCtx: AudioContext | null = null;
    private activeSourceNode: AudioBufferSourceNode | null = null;
    private activeUtterance: SpeechSynthesisUtterance | null = null;
    private pauseTimerId: number | null = null;

    // LRU synthesis cache (up to 96 verses/chunks in RAM for instant loops, proof-listening & replay)
    private pcmCache = new Map<string, CachedAudioPCM>();
    private inflightSynth = new Map<
        string,
        { promise: Promise<CachedAudioPCM>; priority: 'high' | 'low'; generation: number }
    >();
    private prefetchGeneration = 0;

    // Playback queue state
    private sessionToken = 0;
    private chapterVerses: BibleVerse[] = [];
    private currentVerseIndex = 0;
    private sermonSegments: SpokenNoteSegment[] = [];
    private sermonChunks: SermonPlayChunk[] = [];
    private currentSermonChunkIndex = 0;
    private pendingAnnouncement: string | null = null;
    private isListeningMutualExclusion = false;
    private cachesChecked = false;

    constructor() {
        this.bindGlobalListeners();
    }

    private bindGlobalListeners() {
        if (typeof window === 'undefined' || this.isListeningMutualExclusion) return;
        this.isListeningMutualExclusion = true;

        window.addEventListener('parchments:media-playback-started', (e: Event) => {
            const detail = (e as CustomEvent)?.detail;
            if (detail?.source === 'sermon-media' || detail?.source === 'dictation') {
                const st = useAudioBibleStore.getState();
                if (st.status === 'playing' || st.status === 'loading') {
                    this.pause();
                }
            }
        });
    }

    private getKokoroWorker(): Worker {
        if (!this.kokoroWorker) {
            this.kokoroWorker = new Worker(new URL('../../workers/kokoroTtsWorker.ts', import.meta.url), {
                type: 'module',
            });
            this.kokoroWorker.addEventListener('message', (event: MessageEvent) => {
                const msg = event.data || {};
                const pending = this.pendingKokoro.get(msg.id);
                if (!pending) return;
                if (msg.type === 'progress') {
                    pending.onProgress?.(msg.progress ?? 0, msg.label ?? '');
                    return;
                }
                this.pendingKokoro.delete(msg.id);
                if (msg.type === 'cancelled') {
                    pending.reject(new PrefetchCancelledError());
                } else if (msg.type === 'error') {
                    pending.reject(new Error(msg.error || 'Kokoro worker error'));
                } else {
                    pending.resolve(msg);
                }
            });
            this.kokoroWorker.addEventListener('error', (err) => {
                for (const [, p] of this.pendingKokoro) p.reject(new Error(err.message || 'Kokoro worker crashed'));
                this.pendingKokoro.clear();
            });
        }
        return this.kokoroWorker;
    }

    private getPiperWorker(): Worker {
        if (!this.piperWorker) {
            this.piperWorker = new Worker(new URL('../../workers/piperTtsWorker.ts', import.meta.url), {
                type: 'module',
            });
            this.piperWorker.addEventListener('message', (event: MessageEvent) => {
                const msg = event.data || {};
                const pending = this.pendingPiper.get(msg.id);
                if (!pending) return;
                if (msg.type === 'progress') {
                    pending.onProgress?.(msg.progress ?? 0, msg.label ?? '');
                    return;
                }
                this.pendingPiper.delete(msg.id);
                if (msg.type === 'cancelled') {
                    pending.reject(new PrefetchCancelledError());
                } else if (msg.type === 'error') {
                    pending.reject(new Error(msg.error || 'Piper worker error'));
                } else {
                    pending.resolve(msg);
                }
            });
            this.piperWorker.addEventListener('error', (err) => {
                for (const [, p] of this.pendingPiper) p.reject(new Error(err.message || 'Piper worker crashed'));
                this.pendingPiper.clear();
            });
        }
        return this.piperWorker;
    }

    private resetKokoroWorker(reason: string) {
        if (this.kokoroWorker) {
            try {
                this.kokoroWorker.terminate();
            } catch {}
            this.kokoroWorker = null;
        }
        for (const [, p] of this.pendingKokoro) {
            p.reject(new Error(reason));
        }
        this.pendingKokoro.clear();
    }

    private resetPiperWorker(reason: string) {
        if (this.piperWorker) {
            try {
                this.piperWorker.terminate();
            } catch {}
            this.piperWorker = null;
        }
        for (const [, p] of this.pendingPiper) {
            p.reject(new Error(reason));
        }
        this.pendingPiper.clear();
    }

    private cancelWorkerPrefetches() {
        this.prefetchGeneration += 1;
        // Evict doomed 'low'-priority prefetch entries from inflightSynth BEFORE cancelling in workers,
        // so a synchronous Next()/Prev() high-priority request NEVER attaches to a cancelled prefetch promise!
        for (const [key, entry] of this.inflightSynth.entries()) {
            if (entry.priority === 'low') {
                this.inflightSynth.delete(key);
            }
        }
        try {
            this.piperWorker?.postMessage({ type: 'cancel-prefetches' });
        } catch {}
        try {
            this.kokoroWorker?.postMessage({ type: 'cancel-prefetches' });
        } catch {}
    }

    private callKokoro<T = any>(
        payload: Record<string, any>,
        onProgress?: (pct: number, label: string) => void,
        timeoutMs?: number
    ): Promise<T> {
        const id = ++this.reqCounter;
        const effectiveTimeout =
            timeoutMs ??
            (payload.type === 'download-pack'
                ? 0
                : payload.type === 'check-cache'
                    ? 6000
                    : 35000);
        return new Promise((resolve, reject) => {
            let timer: number | null = null;
            const clearTimer = () => {
                if (timer !== null) {
                    window.clearTimeout(timer);
                    timer = null;
                }
            };
            this.pendingKokoro.set(id, {
                resolve: (val) => {
                    clearTimer();
                    resolve(val);
                },
                reject: (err) => {
                    clearTimer();
                    reject(err);
                },
                onProgress,
            });
            if (effectiveTimeout > 0 && typeof window !== 'undefined') {
                timer = window.setTimeout(() => {
                    if (this.pendingKokoro.has(id)) {
                        this.pendingKokoro.delete(id);
                        this.resetKokoroWorker(`Kokoro worker timed out after ${Math.round(effectiveTimeout / 1000)}s`);
                        reject(new Error(`Kokoro worker timed out (${payload.type})`));
                    }
                }, effectiveTimeout);
            }
            this.getKokoroWorker().postMessage({ id, ...payload });
        });
    }

    private callPiper<T = any>(
        payload: Record<string, any>,
        onProgress?: (pct: number, label: string) => void,
        timeoutMs?: number
    ): Promise<T> {
        const id = ++this.reqCounter;
        const effectiveTimeout =
            timeoutMs ??
            (payload.type === 'download-voice'
                ? 0
                : payload.type === 'check-cache'
                    ? 6000
                    : 18000);
        return new Promise((resolve, reject) => {
            let timer: number | null = null;
            const clearTimer = () => {
                if (timer !== null) {
                    window.clearTimeout(timer);
                    timer = null;
                }
            };
            this.pendingPiper.set(id, {
                resolve: (val) => {
                    clearTimer();
                    resolve(val);
                },
                reject: (err) => {
                    clearTimer();
                    reject(err);
                },
                onProgress,
            });
            if (effectiveTimeout > 0 && typeof window !== 'undefined') {
                timer = window.setTimeout(() => {
                    if (this.pendingPiper.has(id)) {
                        this.pendingPiper.delete(id);
                        this.resetPiperWorker(`Piper worker timed out after ${Math.round(effectiveTimeout / 1000)}s`);
                        reject(new Error(`Piper worker timed out (${payload.type})`));
                    }
                }, effectiveTimeout);
            }
            this.getPiperWorker().postMessage({ id, ...payload });
        });
    }

    async prewarmInstalledVoice(): Promise<void> {
        const st = useAudioBibleStore.getState();
        if (st.enginePreference === 'os') return;
        if (st.piperInstalledVoices.length > 0) {
            const voiceId = this.resolveActivePiperVoice(false);
            try {
                await this.callPiper({ type: 'prewarm', voiceId }, undefined, 15000);
            } catch {}
        }
    }

    async checkAllPacksStatus(force = false): Promise<void> {
        if (!force && useAudioBibleStore.getState().enginePreference === 'os') {
            return;
        }
        if (this.cachesChecked && !force) return;
        this.cachesChecked = true;
        await Promise.all([this.checkPiperPackStatus(true), this.checkKokoroPackStatus(true)]);
    }

    async checkPiperPackStatus(_force = false): Promise<PiperVoiceId[]> {
        try {
            const res = await this.callPiper<{ installedVoices: PiperVoiceId[]; totalBytes: number }>({
                type: 'check-cache',
            });
            const installed = res.installedVoices || [];
            useAudioBibleStore.getState().patchPlaybackState({
                piperInstalledVoices: installed,
                piperCachedBytes: res.totalBytes || 0,
                piperError: null,
            });
            return installed;
        } catch {
            return [];
        }
    }

    async downloadPiperVoice(voiceId: PiperVoiceId): Promise<boolean> {
        const st = useAudioBibleStore.getState();
        if (st.piperDownloadingVoiceId) return false;

        st.patchPlaybackState({
            piperDownloadingVoiceId: voiceId,
            piperDownloadProgress: 1,
            piperDownloadLabel: `Preparing ${voiceId}...`,
            piperError: null,
        });

        try {
            const res = await this.callPiper<{ installedVoices: PiperVoiceId[]; totalBytes: number }>(
                { type: 'download-voice', voiceId },
                (progress, label) => {
                    useAudioBibleStore.getState().patchPlaybackState({
                        piperDownloadProgress: progress,
                        piperDownloadLabel: label,
                    });
                }
            );
            const cur = useAudioBibleStore.getState();
            const installedList = res.installedVoices || [voiceId];
            // Only switch primary narrator if user didn't already have an active installed Piper voice
            const keepExistingPrimary = cur.piperInstalledVoices.includes(cur.piperVoiceId);
            cur.patchPlaybackState({
                piperInstalledVoices: installedList,
                piperVoiceId: keepExistingPrimary ? cur.piperVoiceId : voiceId,
                piperDownloadingVoiceId: null,
                piperDownloadProgress: 100,
                piperDownloadLabel: 'Offline Ready',
                piperCachedBytes: res.totalBytes || 60 * 1024 * 1024,
                piperError: null,
            });
            useUIStore.getState().showToast(`Fast Offline Piper voice (${voiceId}) ready!`, 'success');
            void this.prewarmInstalledVoice();
            return true;
        } catch (err: any) {
            const message = err?.message || 'Piper voice download failed.';
            useAudioBibleStore.getState().patchPlaybackState({
                piperDownloadingVoiceId: null,
                piperError: message,
            });
            useUIStore.getState().showToast(`Piper download failed: ${message}`, 'error');
            return false;
        }
    }

    async deletePiperVoice(voiceId: PiperVoiceId): Promise<void> {
        this.stop();
        this.pcmCache.clear();
        try {
            const res = await this.callPiper<{ installedVoices: PiperVoiceId[]; totalBytes: number }>({
                type: 'delete-voice',
                voiceId,
            });
            useAudioBibleStore.getState().patchPlaybackState({
                piperInstalledVoices: res.installedVoices || [],
                piperCachedBytes: res.totalBytes || 0,
                piperError: null,
            });
            useUIStore.getState().showToast(`Removed Piper voice (${voiceId})`, 'info');
        } catch {}
    }

    async checkKokoroPackStatus(force = false): Promise<boolean> {
        if (!force && useAudioBibleStore.getState().kokoroPackStatus !== 'unknown') {
            return useAudioBibleStore.getState().kokoroPackStatus === 'ready';
        }
        try {
            const res = await this.callKokoro<{
                installed: boolean;
                cachedBytes: number;
                device: string;
                installedDtype: 'q8' | 'fp16' | null;
            }>({ type: 'check-cache' });
            useAudioBibleStore.getState().patchPlaybackState({
                kokoroPackStatus: res.installed ? 'ready' : 'not-downloaded',
                kokoroInstalledDtype: res.installedDtype || null,
                kokoroCachedBytes: res.cachedBytes || 0,
                kokoroActiveDevice: res.installed ? res.device : null,
                kokoroError: null,
            });
            return res.installed;
        } catch {
            useAudioBibleStore.getState().patchPlaybackState({
                kokoroPackStatus: 'not-downloaded',
                kokoroError: null,
            });
            return false;
        }
    }

    async downloadKokoroPack(dtype?: 'q8' | 'fp16'): Promise<boolean> {
        const store = useAudioBibleStore.getState();
        if (store.kokoroPackStatus === 'downloading') return false;
        const chosenDtype = dtype || store.kokoroDtype || 'q8';

        store.patchPlaybackState({
            kokoroPackStatus: 'downloading',
            kokoroDtype: chosenDtype,
            kokoroDownloadProgress: 1,
            kokoroDownloadLabel: `Connecting for Kokoro-82M (${chosenDtype.toUpperCase()} WASM)...`,
            kokoroError: null,
        });

        try {
            const res = await this.callKokoro<{ device: string; cachedBytes: number; dtype: 'q8' | 'fp16' }>(
                { type: 'download-pack', dtype: chosenDtype },
                (progress, label) => {
                    useAudioBibleStore.getState().patchPlaybackState({
                        kokoroDownloadProgress: progress,
                        kokoroDownloadLabel: label,
                    });
                }
            );
            useAudioBibleStore.getState().patchPlaybackState({
                kokoroPackStatus: 'ready',
                kokoroInstalledDtype: res.dtype || chosenDtype,
                kokoroDownloadProgress: 100,
                kokoroDownloadLabel: 'Ready for crisp offline narration',
                kokoroActiveDevice: res.device,
                kokoroCachedBytes: res.cachedBytes || (chosenDtype === 'fp16' ? 156 : 88) * 1024 * 1024,
                kokoroError: null,
            });
            useUIStore.getState().showToast(`Kokoro-82M (${chosenDtype.toUpperCase()}) ready offline!`, 'success');
            return true;
        } catch (err: any) {
            const message = err?.message || 'Download failed. Check internet connection.';
            useAudioBibleStore.getState().patchPlaybackState({
                kokoroPackStatus: 'error',
                kokoroError: message,
            });
            useUIStore.getState().showToast(`Kokoro download failed: ${message}`, 'error');
            return false;
        }
    }

    async deleteKokoroPack(): Promise<void> {
        this.stop();
        this.pcmCache.clear();
        this.inflightSynth.clear();
        try {
            await this.callKokoro({ type: 'delete-pack' });
        } catch {}
        useAudioBibleStore.getState().patchPlaybackState({
            kokoroPackStatus: 'not-downloaded',
            kokoroInstalledDtype: null,
            kokoroDownloadProgress: 0,
            kokoroDownloadLabel: '',
            kokoroCachedBytes: 0,
            kokoroActiveDevice: null,
            kokoroError: null,
        });
        useUIStore.getState().showToast('Removed Kokoro Studio Neural Pack', 'info');
    }

    resolveEffectiveEngine(): 'piper' | 'kokoro' | 'os' {
        const st = useAudioBibleStore.getState();
        const hasPiper = st.piperInstalledVoices.length > 0;
        const hasKokoro = st.kokoroPackStatus === 'ready';

        if (st.enginePreference === 'os') return 'os';
        if (st.enginePreference === 'piper') return hasPiper ? 'piper' : hasKokoro ? 'kokoro' : 'os';
        if (st.enginePreference === 'kokoro') return hasKokoro ? 'kokoro' : hasPiper ? 'piper' : 'os';

        if (hasPiper) return 'piper';
        if (hasKokoro) return 'kokoro';
        return 'os';
    }

    private resolveActivePiperVoice(preferQuote = false): PiperVoiceId {
        const st = useAudioBibleStore.getState();
        const installed = st.piperInstalledVoices;
        const target = preferQuote ? st.piperQuoteVoiceId : st.piperVoiceId;
        if (installed.includes(target)) return target;
        if (installed.includes(st.piperVoiceId)) return st.piperVoiceId;
        return installed[0] || 'en_GB-alan-medium';
    }

    /**
     * Single source of truth for Sermon Proof-Listening voice + rate (guarantees 100% cache hit on quotes!).
     */
    private resolveSermonVoiceAndRate(
        engine: 'piper' | 'kokoro' | 'os',
        isQuote: boolean
    ): { voice: string; rate: number } {
        const st = useAudioBibleStore.getState();
        const voice =
            engine === 'piper'
                ? this.resolveActivePiperVoice(isQuote)
                : isQuote
                    ? st.kokoroQuoteVoiceId
                    : st.kokoroVoiceId;
        const rate = isQuote ? Math.max(0.75, +(st.playbackRate - 0.05).toFixed(2)) : st.playbackRate;
        return { voice, rate };
    }

    /**
     * Must be called synchronously inside user click gestures so Web Audio never stalls in 'suspended' state.
     */
    private ensureAudioContext(): AudioContext {
        if (!this.audioCtx || this.audioCtx.state === 'closed') {
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            this.audioCtx = new Ctx();
        }
        if (this.audioCtx.state === 'suspended') {
            void this.audioCtx.resume().catch(() => {});
        }
        return this.audioCtx;
    }

    private async synthesizeNeural(
        engine: 'piper' | 'kokoro',
        text: string,
        voice: string,
        speed: number,
        priority: 'high' | 'low' = 'high'
    ): Promise<CachedAudioPCM> {
        const key = `${engine}|${voice}|${speed.toFixed(2)}|${text}`;
        const cached = this.pcmCache.get(key);
        if (cached) {
            this.pcmCache.delete(key);
            this.pcmCache.set(key, cached);
            return cached;
        }

        const existing = this.inflightSynth.get(key);
        // Reuse an in-flight synthesis if it is still valid for the current playback generation!
        // (Avoids double-synthesizing Line 2 when Line 1 ends while Line 2's prefetch is already running,
        // while still guaranteeing cancelled prefetches from prior generations are NEVER reused!)
        if (
            existing &&
            (existing.priority === 'high' ||
                priority === 'low' ||
                existing.generation === this.prefetchGeneration)
        ) {
            if (priority === 'high') existing.priority = 'high';
            return existing.promise;
        }

        const st = useAudioBibleStore.getState();
        const genAtStart = this.prefetchGeneration;
        const promise = (
            engine === 'piper'
                ? this.callPiper<{ pcm: ArrayBuffer; sampleRate: number }>({
                    type: 'synthesize',
                    text,
                    voiceId: voice,
                    speed,
                    priority,
                })
                : this.callKokoro<{ pcm: ArrayBuffer; sampleRate: number; device: string }>({
                    type: 'synthesize',
                    text,
                    voice,
                    speed,
                    dtype: st.kokoroInstalledDtype || st.kokoroDtype || 'q8',
                    priority,
                })
        )
            .then((res) => {
                const entry: CachedAudioPCM = {
                    pcm: new Float32Array(res.pcm),
                    sampleRate: res.sampleRate || (engine === 'piper' ? 22050 : 24000),
                };
                if (this.pcmCache.size >= 96) {
                    const oldest = this.pcmCache.keys().next().value;
                    if (oldest) this.pcmCache.delete(oldest);
                }
                this.pcmCache.set(key, entry);
                if ('device' in res && typeof res.device === 'string' && res.device) {
                    useAudioBibleStore.getState().patchPlaybackState({ kokoroActiveDevice: res.device });
                }
                return entry;
            })
            .finally(() => {
                // Only clear our own entry so a cancelled 'low' job finishing later never erases a fresh 'high' job!
                if (this.inflightSynth.get(key)?.promise === promise) {
                    this.inflightSynth.delete(key);
                }
            });

        this.inflightSynth.set(key, { promise, priority, generation: genAtStart });
        return promise;
    }

    private async playPcmBuffer(audio: CachedAudioPCM, token: number): Promise<void> {
        if (token !== this.sessionToken) return;
        const ctx = this.ensureAudioContext();
        if (ctx.state === 'suspended') {
            try {
                await ctx.resume();
            } catch {}
        }
        if (token !== this.sessionToken) return;

        return new Promise((resolve) => {
            if (token !== this.sessionToken) return resolve();
            const buffer = ctx.createBuffer(1, audio.pcm.length, audio.sampleRate);
            buffer.copyToChannel(new Float32Array(audio.pcm), 0);

            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            this.activeSourceNode = source;

            source.onended = () => {
                if (this.activeSourceNode === source) {
                    this.activeSourceNode = null;
                }
                resolve();
            };

            try {
                source.start(0);
            } catch {
                resolve();
            }
        });
    }

    getAvailableOsVoices(): SpeechSynthesisVoice[] {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
        const all = window.speechSynthesis.getVoices() || [];
        return [...all].sort((a, b) => {
            const score = (v: SpeechSynthesisVoice) => {
                let s = 0;
                if (v.lang.toLowerCase().startsWith('en')) s += 50;
                // Strongly prefer reliable 100% offline local voices! Cloud/Online voices in Edge/Chrome
                // frequently stall on utterance #1 or drop `onend` on utterance #2.
                if (v.localService) s += 45;
                if (!v.localService && /online/i.test(v.name)) s -= 25;
                if (/natural|enhanced|siri/i.test(v.name) && v.localService) s += 20;
                if (/aria|guy|jenny|ryan|libby|samantha|daniel|karen|serena|david|zira/i.test(v.name)) s += 10;
                return s;
            };
            return score(b) - score(a);
        });
    }

    private speakWithOsTts(text: string, rate: number, token: number): Promise<void> {
        return new Promise((resolve) => {
            if (token !== this.sessionToken) return resolve();
            if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
                return resolve();
            }

            const needsCancelDelay = window.speechSynthesis.speaking || window.speechSynthesis.pending;
            if (needsCancelDelay) {
                try {
                    window.speechSynthesis.cancel();
                } catch {}
            }

            const startSpeaking = () => {
                if (token !== this.sessionToken) return resolve();

                const utterance = new SpeechSynthesisUtterance(text);
                utterance.rate = Math.max(0.7, Math.min(1.75, rate));
                utterance.pitch = 1.0;

                const voices = this.getAvailableOsVoices();
                const preferredUri = useAudioBibleStore.getState().osVoiceUri;
                const chosen =
                    (preferredUri ? voices.find((v) => v.voiceURI === preferredUri) : null) ||
                    voices[0] ||
                    null;
                if (chosen) utterance.voice = chosen;

                // Keep strong reference so Chromium/WebKit never GCs the utterance before onend fires
                this.activeUtterance = utterance;

                let settled = false;
                let started = false;
                let keepAliveId: number | null = null;
                let startKickId: number | null = null;
                let startStallId: number | null = null;

                const clearTimers = () => {
                    window.clearTimeout(watchdog);
                    if (keepAliveId !== null) window.clearInterval(keepAliveId);
                    if (startKickId !== null) window.clearTimeout(startKickId);
                    if (startStallId !== null) window.clearTimeout(startStallId);
                };

                const finish = () => {
                    if (settled) return;
                    settled = true;
                    clearTimers();
                    if (this.activeUtterance === utterance) {
                        this.activeUtterance = null;
                    }
                    resolve();
                };

                const estimatedMs = Math.max(
                    8000,
                    Math.min(180000, Math.round((text.length / 8) * 1000 / Math.max(0.7, rate)) + 8000)
                );
                const watchdog = window.setTimeout(finish, estimatedMs);

                // Kick stalled Chromium/WebView2 speech queue if onstart hasn't fired within 2.5s
                startKickId = window.setTimeout(() => {
                    if (!started && !settled && token === this.sessionToken) {
                        try {
                            window.speechSynthesis.pause();
                            window.speechSynthesis.resume();
                        } catch {}
                    }
                }, 2500);

                // Hard stall guard: if utterance NEVER starts after 6.5s, advance cleanly instead of freezing forever
                startStallId = window.setTimeout(() => {
                    if (!started && !settled && token === this.sessionToken) {
                        try {
                            window.speechSynthesis.cancel();
                        } catch {}
                        finish();
                    }
                }, 6500);

                utterance.onstart = () => {
                    started = true;
                    if (startKickId !== null) window.clearTimeout(startKickId);
                    if (startStallId !== null) window.clearTimeout(startStallId);
                    // Prevent Chromium's 15-second long-utterance silent freeze bug
                    if (text.length > 110) {
                        keepAliveId = window.setInterval(() => {
                            if (settled || token !== this.sessionToken) return;
                            try {
                                if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
                                    window.speechSynthesis.pause();
                                    window.speechSynthesis.resume();
                                }
                            } catch {}
                        }, 10000);
                    }
                };
                utterance.onend = finish;
                utterance.onerror = finish;

                try {
                    window.speechSynthesis.speak(utterance);
                } catch {
                    finish();
                }
            };

            // Give Chromium/WebView2 SAPI 60ms to complete cancel() before speaking so the new utterance isn't swallowed!
            if (needsCancelDelay) {
                window.setTimeout(startSpeaking, 60);
            } else {
                startSpeaking();
            }
        });
    }

    private waitPauseMs(ms: number, token: number): Promise<void> {
        if (ms <= 0 || token !== this.sessionToken) return Promise.resolve();
        return new Promise((resolve) => {
            this.pauseTimerId = window.setTimeout(() => {
                this.pauseTimerId = null;
                resolve();
            }, ms);
        });
    }

    private stopCurrentSoundOnly() {
        if (this.pauseTimerId !== null) {
            window.clearTimeout(this.pauseTimerId);
            this.pauseTimerId = null;
        }
        if (this.activeSourceNode) {
            try {
                this.activeSourceNode.onended = null;
                this.activeSourceNode.stop();
            } catch {}
            this.activeSourceNode = null;
        }
        this.activeUtterance = null;
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            try {
                if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
                    window.speechSynthesis.cancel();
                }
            } catch {}
        }
    }

    private updateMediaSession(title: string, subtitle: string) {
        if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title,
                artist: subtitle,
                album: 'Parchments Audio Bible',
            });
            navigator.mediaSession.setActionHandler('play', () => this.resume());
            navigator.mediaSession.setActionHandler('pause', () => this.pause());
            navigator.mediaSession.setActionHandler('previoustrack', () => this.prev());
            navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
            navigator.mediaSession.setActionHandler('stop', () => this.stop());
        } catch {}
    }

    async playBibleChapter(
        book: string,
        chapter: number,
        versionId: string,
        startVerse = 1,
        loopConfig: MemorizationLoopConfig | null = null
    ): Promise<void> {
        // Synchronously unlock Web Audio inside the click gesture before any awaits!
        this.ensureAudioContext();

        this.sessionToken += 1;
        const token = this.sessionToken;
        this.stopCurrentSoundOnly();
        this.cancelWorkerPrefetches();
        sermonMediaBus.notifyPlaybackStarted('audio-bible');

        const store = useAudioBibleStore.getState();
        store.patchPlaybackState({
            mode: 'bible',
            status: 'loading',
            isPlayerBarVisible: true,
            activeBook: book,
            activeChapter: chapter,
            activeVerse: startVerse,
            activeVersionId: versionId,
            loopConfig,
        });

        await this.checkAllPacksStatus();
        if (token !== this.sessionToken) return;

        const res = await fetchChapterVerses(versionId, book, chapter, { fallbackToKjv: true });
        if (token !== this.sessionToken) return;

        if (!res.verses.length) {
            store.patchPlaybackState({ status: 'idle' });
            useUIStore.getState().showToast('No verses available to read for this chapter.', 'error');
            return;
        }

        const latestStore = useAudioBibleStore.getState();
        this.chapterVerses = res.verses;
        const idx = Math.max(0, res.verses.findIndex((v) => v.verse >= startVerse));
        this.currentVerseIndex = idx === -1 ? 0 : idx;
        this.pendingAnnouncement =
            startVerse === 1 && !loopConfig && latestStore.announceChapterHeading
                ? formatChapterAnnouncement(book, chapter, {
                      customPronunciations: latestStore.customPronunciations,
                      selahMode: latestStore.selahMode,
                  })
                : null;

        latestStore.patchPlaybackState({
            activeVersionId: res.resolvedVersionId,
            totalChapterVerses: res.verses.length,
        });

        void this.runBibleLoop(token);
    }

    private prefetchNextVerses(
        engine: 'piper' | 'kokoro',
        startIdx: number,
        voice: string,
        speed: number,
        token: number
    ) {
        if (token !== this.sessionToken) return;
        const st = useAudioBibleStore.getState();
        const lookahead = engine === 'piper' ? 4 : 2;
        for (let offset = 1; offset <= lookahead; offset++) {
            const nextIdx = startIdx + offset;
            if (nextIdx >= this.chapterVerses.length) break;
            const v = this.chapterVerses[nextIdx];
            const prep = prepareVerseForTTS(v.verse, v.text, {
                customPronunciations: st.customPronunciations,
                selahMode: st.selahMode,
                announceVerseNumber: st.announceVerseNumbers,
            });
            if (prep.spokenText) {
                void this.synthesizeNeural(engine, prep.spokenText, voice, speed, 'low').catch(() => {});
            }
        }
    }

    private async runBibleLoop(token: number): Promise<void> {
        while (token === this.sessionToken) {
            const st = useAudioBibleStore.getState();

            if (st.sleepTimerEndsAt && Date.now() >= st.sleepTimerEndsAt) {
                st.patchPlaybackState({ status: 'paused', sleepTimerEndsAt: null });
                useUIStore.getState().showToast('Audio sleep timer finished', 'info');
                return;
            }

            const verseObj = this.chapterVerses[this.currentVerseIndex];
            if (!verseObj) break;

            const engine = this.resolveEffectiveEngine();
            const voice = engine === 'piper' ? this.resolveActivePiperVoice(false) : st.kokoroVoiceId;
            const rate = st.playbackRate;

            const prepared = prepareVerseForTTS(verseObj.verse, verseObj.text, {
                customPronunciations: st.customPronunciations,
                selahMode: st.selahMode,
                announceVerseNumber: st.announceVerseNumbers,
            });

            const textToSpeak = this.pendingAnnouncement
                ? `${this.pendingAnnouncement} ${prepared.spokenText}`
                : prepared.spokenText;
            this.pendingAnnouncement = null;

            st.patchPlaybackState({
                status: engine === 'os' ? 'playing' : 'loading',
                activeEngineUsed: engine,
                activeVerse: verseObj.verse,
            });

            const engineLabel = engine === 'piper' ? 'Piper Fast Neural' : engine === 'kokoro' ? 'Kokoro Studio Neural' : 'OS Voice';
            this.updateMediaSession(
                `${verseObj.book} ${verseObj.chapter}:${verseObj.verse}`,
                `${engineLabel} · ${st.activeVersionId?.toUpperCase() || 'KJV'}`
            );

            if (engine === 'piper' || engine === 'kokoro') {
                try {
                    // CRITICAL PRIORITY ORDER: Synthesize the selected verse FIRST (high priority),
                    // THEN schedule background prefetches (low priority) so startup NEVER hangs behind V+1/V+2!
                    const audio = await this.synthesizeNeural(engine, textToSpeak, voice, rate, 'high');
                    if (token !== this.sessionToken) return;
                    useAudioBibleStore.getState().patchPlaybackState({ status: 'playing' });
                    this.prefetchNextVerses(engine, this.currentVerseIndex, voice, rate, token);
                    await this.playPcmBuffer(audio, token);
                } catch (err) {
                    if (token !== this.sessionToken) return;
                    if (err instanceof PrefetchCancelledError) {
                        // A cancelled background prefetch raced with our active playhead — retry cleanly at high priority!
                        continue;
                    }
                    console.warn(`[AudioBible] ${engine} synth failed, falling back seamlessly to OS voice:`, err);
                    useAudioBibleStore.getState().patchPlaybackState({ activeEngineUsed: 'os', status: 'playing' });
                    await this.speakWithOsTts(textToSpeak, rate, token);
                }
            } else {
                await this.speakWithOsTts(textToSpeak, rate, token);
            }

            if (token !== this.sessionToken) return;

            const latest = useAudioBibleStore.getState();
            const pauseMs = latest.loopConfig
                ? Math.max(prepared.pauseAfterMs, latest.loopConfig.reciteGapMs)
                : prepared.pauseAfterMs;

            await this.waitPauseMs(pauseMs, token);
            if (token !== this.sessionToken) return;

            if (latest.loopConfig) {
                const { startVerse, endVerse } = latest.loopConfig;
                if (verseObj.verse >= endVerse) {
                    const loopStartIdx = this.chapterVerses.findIndex((v) => v.verse >= startVerse);
                    this.currentVerseIndex = loopStartIdx >= 0 ? loopStartIdx : 0;
                    continue;
                }
            }

            if (this.currentVerseIndex + 1 < this.chapterVerses.length) {
                this.currentVerseIndex += 1;
            } else {
                if (latest.sleepAfterChapter) {
                    latest.patchPlaybackState({ status: 'idle', sleepAfterChapter: false });
                    useUIStore.getState().showToast('Stopped at end of chapter', 'info');
                    return;
                }
                if (latest.autoAdvanceChapter && latest.activeBook && latest.activeChapter) {
                    const nextTarget = this.getAdjacentChapter(latest.activeBook, latest.activeChapter, 1);
                    if (nextTarget) {
                        useBibleStore.getState().setBibleFocus({
                            book: nextTarget.book,
                            chapter: nextTarget.chapter,
                            verse: 1,
                        });
                        await this.playBibleChapter(
                            nextTarget.book,
                            nextTarget.chapter,
                            latest.activeVersionId || 'kjv',
                            1,
                            null
                        );
                        return;
                    }
                }
                latest.patchPlaybackState({ status: 'idle' });
                return;
            }
        }
    }

    async playSermonNote(noteId: string, title: string, html: string, startSegmentIdx = 0): Promise<void> {
        // Synchronously unlock Web Audio inside user click gesture!
        this.ensureAudioContext();

        this.sessionToken += 1;
        const token = this.sessionToken;
        this.stopCurrentSoundOnly();
        this.cancelWorkerPrefetches();
        sermonMediaBus.notifyPlaybackStarted('audio-bible');

        const st = useAudioBibleStore.getState();
        const prepared = prepareSermonNoteForTTS(title, html, {
            customPronunciations: st.customPronunciations,
            selahMode: st.selahMode,
        });

        if (prepared.segments.length === 0) {
            useUIStore.getState().showToast('Write some content in your note before proof-listening.', 'info');
            return;
        }

        const clampedParent = Math.max(0, Math.min(startSegmentIdx, prepared.segments.length - 1));
        this.sermonSegments = prepared.segments;
        this.sermonChunks = buildSermonPlayChunks(prepared.segments);
        const startChunkIdx = Math.max(0, this.sermonChunks.findIndex((c) => c.parentIndex >= clampedParent));
        this.currentSermonChunkIndex = startChunkIdx;

        st.patchPlaybackState({
            mode: 'sermon-note',
            status: 'loading',
            isPlayerBarVisible: true,
            activeSermonNoteId: noteId,
            activeSermonTitle: title || 'Untitled Note',
            activeSermonSegmentIndex: clampedParent,
            totalSermonSegments: prepared.segments.length,
            activeSermonSegmentText: prepared.segments[clampedParent].displayText,
            activeSermonSegmentKind: prepared.segments[clampedParent].kind,
            estimatedPreachMinutes: prepared.estimatedPreachMinutes,
        });

        await this.checkAllPacksStatus();
        if (token !== this.sessionToken) return;

        void this.runSermonNoteLoop(token);
    }

    /**
     * Continuously pre-renders upcoming sermon sentences in the background low-priority queue
     * (up to 12 chunks ahead on Piper @ 14x RT; up to 3 chunks ahead on Kokoro) using the exact
     * same voice + rate key as playback for zero pauses between lines!
     */
    private prefetchUpcomingSermonChunks(engine: 'piper' | 'kokoro', startChunkIdx: number, token: number) {
        if (token !== this.sessionToken) return;
        const lookahead = engine === 'piper' ? 12 : 3;
        for (let offset = 1; offset <= lookahead; offset++) {
            const idx = startChunkIdx + offset;
            if (idx >= this.sermonChunks.length) break;
            const ch = this.sermonChunks[idx];
            const isQuote = ch.kind === 'scripture-quote';
            const { voice, rate } = this.resolveSermonVoiceAndRate(engine, isQuote);
            void this.synthesizeNeural(engine, ch.spokenText, voice, rate, 'low').catch(() => {});
        }
    }

    private async runSermonNoteLoop(token: number): Promise<void> {
        while (token === this.sessionToken) {
            const chunk = this.sermonChunks[this.currentSermonChunkIndex];
            if (!chunk) break;

            const st = useAudioBibleStore.getState();
            const engine = this.resolveEffectiveEngine();
            const isQuote = chunk.kind === 'scripture-quote';
            const { voice, rate } = this.resolveSermonVoiceAndRate(engine, isQuote);

            st.patchPlaybackState({
                status: engine === 'os' ? 'playing' : 'loading',
                activeEngineUsed: engine,
                activeSermonSegmentIndex: chunk.parentIndex,
                activeSermonSegmentText: chunk.displayText,
                activeSermonSegmentKind: chunk.kind,
            });

            this.updateMediaSession(
                st.activeSermonTitle || 'Sermon Proof-Listen',
                `Section ${chunk.parentIndex + 1} of ${this.sermonSegments.length}`
            );

            if (engine === 'piper' || engine === 'kokoro') {
                try {
                    // Synthesize active sentence chunk FIRST (high priority), THEN pre-buffer upcoming note chunks in background!
                    const audio = await this.synthesizeNeural(engine, chunk.spokenText, voice, rate, 'high');
                    if (token !== this.sessionToken) return;
                    useAudioBibleStore.getState().patchPlaybackState({ status: 'playing' });
                    this.prefetchUpcomingSermonChunks(engine, this.currentSermonChunkIndex, token);
                    await this.playPcmBuffer(audio, token);
                } catch (err) {
                    if (token !== this.sessionToken) return;
                    if (err instanceof PrefetchCancelledError) {
                        continue;
                    }
                    useAudioBibleStore.getState().patchPlaybackState({ activeEngineUsed: 'os', status: 'playing' });
                    await this.speakWithOsTts(chunk.spokenText, rate, token);
                }
            } else {
                await this.speakWithOsTts(chunk.spokenText, rate, token);
            }

            if (token !== this.sessionToken) return;
            const pauseMs = !chunk.isLastInParent
                ? 140
                : chunk.kind === 'heading' || chunk.kind === 'title'
                    ? 480
                    : isQuote
                        ? 560
                        : 320;
            await this.waitPauseMs(pauseMs, token);
            if (token !== this.sessionToken) return;

            if (this.currentSermonChunkIndex + 1 < this.sermonChunks.length) {
                this.currentSermonChunkIndex += 1;
            } else {
                useAudioBibleStore.getState().patchPlaybackState({ status: 'idle' });
                return;
            }
        }
    }

    async auditionSample(
        rawText: string,
        opts: { voiceId?: KokoroVoiceId | PiperVoiceId; forceEngine?: 'piper' | 'kokoro' | 'os' } = {}
    ): Promise<void> {
        this.ensureAudioContext();
        this.sessionToken += 1;
        const token = this.sessionToken;
        this.stopCurrentSoundOnly();
        this.cancelWorkerPrefetches();

        const st = useAudioBibleStore.getState();
        const spoken = normalizeTextForBiblicalTTS(rawText, {
            customPronunciations: st.customPronunciations,
            selahMode: st.selahMode,
            expandScriptureRefs: true,
        });

        const engine = opts.forceEngine || this.resolveEffectiveEngine();
        try {
            if (engine === 'piper') {
                const pVoice = (opts.voiceId as PiperVoiceId) || this.resolveActivePiperVoice(false);
                if (!st.piperInstalledVoices.includes(pVoice)) {
                    useUIStore.getState().showToast('Download this Piper voice (~60 MB) first to audition its offline neural voice.', 'info');
                    return;
                }
                const audio = await this.synthesizeNeural('piper', spoken, pVoice, st.playbackRate, 'high');
                if (token !== this.sessionToken) return;
                await this.playPcmBuffer(audio, token);
                return;
            }
            if (engine === 'kokoro') {
                if (st.kokoroPackStatus !== 'ready') {
                    useUIStore.getState().showToast('Download the Kokoro Studio Pack first to hear its neural voices (playing OS preview instead).', 'info');
                    await this.speakWithOsTts(spoken, st.playbackRate, token);
                    return;
                }
                const audio = await this.synthesizeNeural('kokoro', spoken, opts.voiceId || st.kokoroVoiceId, st.playbackRate, 'high');
                if (token !== this.sessionToken) return;
                await this.playPcmBuffer(audio, token);
                return;
            }
            await this.speakWithOsTts(spoken, st.playbackRate, token);
        } catch (err: any) {
            if (err instanceof PrefetchCancelledError) return;
            console.warn('[AudioBible] Audition error:', err);
            useUIStore.getState().showToast(
                `Audio preview failed: ${err?.message || 'Falling back to system voice.'}`,
                'error'
            );
        }
    }

    pause(): void {
        this.sessionToken += 1;
        this.stopCurrentSoundOnly();
        this.cancelWorkerPrefetches();
        const st = useAudioBibleStore.getState();
        if (st.status === 'playing' || st.status === 'loading') {
            st.patchPlaybackState({ status: 'paused' });
        }
    }

    private restartLoopAtCurrentPosition(): void {
        this.ensureAudioContext();
        this.sessionToken += 1;
        const token = this.sessionToken;
        this.stopCurrentSoundOnly();
        this.cancelWorkerPrefetches();
        sermonMediaBus.notifyPlaybackStarted('audio-bible');

        const st = useAudioBibleStore.getState();
        if (st.mode === 'sermon-note' && this.sermonChunks.length > 0) {
            void this.runSermonNoteLoop(token);
        } else if (this.chapterVerses.length > 0) {
            void this.runBibleLoop(token);
        } else if (st.activeBook && st.activeChapter) {
            void this.playBibleChapter(
                st.activeBook,
                st.activeChapter,
                st.activeVersionId || 'kjv',
                st.activeVerse || 1,
                st.loopConfig
            );
        }
    }

    resume(): void {
        const st = useAudioBibleStore.getState();
        if (st.status === 'playing') return;
        this.restartLoopAtCurrentPosition();
    }

    togglePlayPause(): void {
        const st = useAudioBibleStore.getState();
        if (st.status === 'playing' || st.status === 'loading') {
            this.pause();
        } else {
            this.resume();
        }
    }

    stop(): void {
        this.sessionToken += 1;
        this.stopCurrentSoundOnly();
        this.cancelWorkerPrefetches();
        this.pendingAnnouncement = null;
        useAudioBibleStore.getState().patchPlaybackState({
            status: 'idle',
            activeVerse: null,
            loopConfig: null,
        });
    }

    next(): void {
        const st = useAudioBibleStore.getState();
        if (st.mode === 'sermon-note') {
            const curChunk = this.sermonChunks[this.currentSermonChunkIndex];
            const nextParent = (curChunk?.parentIndex ?? st.activeSermonSegmentIndex) + 1;
            const nextIdx = this.sermonChunks.findIndex((c) => c.parentIndex >= nextParent);
            if (nextIdx >= 0) {
                this.currentSermonChunkIndex = nextIdx;
                this.restartLoopAtCurrentPosition();
            }
            return;
        }
        if (this.currentVerseIndex + 1 < this.chapterVerses.length) {
            this.currentVerseIndex += 1;
            this.pendingAnnouncement = null;
            this.restartLoopAtCurrentPosition();
        }
    }

    prev(): void {
        const st = useAudioBibleStore.getState();
        if (st.mode === 'sermon-note') {
            const curChunk = this.sermonChunks[this.currentSermonChunkIndex];
            const prevParent = Math.max(0, (curChunk?.parentIndex ?? st.activeSermonSegmentIndex) - 1);
            const prevIdx = this.sermonChunks.findIndex((c) => c.parentIndex === prevParent);
            if (prevIdx >= 0 && prevIdx !== this.currentSermonChunkIndex) {
                this.currentSermonChunkIndex = prevIdx;
                this.restartLoopAtCurrentPosition();
            }
            return;
        }
        if (this.currentVerseIndex > 0) {
            this.currentVerseIndex -= 1;
            this.pendingAnnouncement = null;
            this.restartLoopAtCurrentPosition();
        }
    }

    private getAdjacentChapter(bookName: string, chapter: number, delta: 1 | -1): { book: string; chapter: number } | null {
        const idx = BIBLE_BOOKS.findIndex((b) => b.name.toLowerCase() === bookName.toLowerCase());
        if (idx < 0) return null;
        const bookMeta = BIBLE_BOOKS[idx];
        const nextCh = chapter + delta;
        if (nextCh >= 1 && nextCh <= bookMeta.chapters) {
            return { book: bookMeta.name, chapter: nextCh };
        }
        const adjBook = BIBLE_BOOKS[idx + delta];
        if (!adjBook) return null;
        return {
            book: adjBook.name,
            chapter: delta > 0 ? 1 : adjBook.chapters,
        };
    }
}

export const audioBibleController = new AudioBibleController();
