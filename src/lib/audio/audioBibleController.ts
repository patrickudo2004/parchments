/**
 * audioBibleController.ts
 * Unified Verse-by-Verse Audio Bible & Sermon Proof-Listening Engine.
 *
 * - Tier 1 (0 MB Instant): Native OS SpeechSynthesis (verse-by-verse, works offline everywhere)
 * - Tier 2A (Fast Neural, ~60 MB/voice): Pure Offline Piper VITS ONNX Worker (3–5× real-time on any CPU/Android/Web!)
 * - Tier 2B (Studio Neural, ~88 MB q8 / ~156 MB fp16): Kokoro-82M WASM Multi-Threaded Worker with mandatory PCM sanity guard
 * - AES-GCM Decryption Compliant: Always reads verses via fetchChapterVerses() (with KJV fallback)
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
    private pauseTimerId: number | null = null;

    // LRU synthesis cache (up to 60 verses/segments in RAM for instant replays & loops)
    private pcmCache = new Map<string, CachedAudioPCM>();
    private inflightSynth = new Map<string, Promise<CachedAudioPCM>>();

    // Playback queue state
    private sessionToken = 0;
    private chapterVerses: BibleVerse[] = [];
    private currentVerseIndex = 0;
    private sermonSegments: SpokenNoteSegment[] = [];
    private currentSermonIndex = 0;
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
                if (msg.type === 'error') {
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
                if (msg.type === 'error') {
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

    private callKokoro<T = any>(
        payload: Record<string, any>,
        onProgress?: (pct: number, label: string) => void
    ): Promise<T> {
        const id = ++this.reqCounter;
        return new Promise((resolve, reject) => {
            this.pendingKokoro.set(id, { resolve, reject, onProgress });
            this.getKokoroWorker().postMessage({ id, ...payload });
        });
    }

    private callPiper<T = any>(
        payload: Record<string, any>,
        onProgress?: (pct: number, label: string) => void
    ): Promise<T> {
        const id = ++this.reqCounter;
        return new Promise((resolve, reject) => {
            this.pendingPiper.set(id, { resolve, reject, onProgress });
            this.getPiperWorker().postMessage({ id, ...payload });
        });
    }

    async checkAllPacksStatus(force = false): Promise<void> {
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
            useAudioBibleStore.getState().patchPlaybackState({
                piperInstalledVoices: res.installedVoices || [voiceId],
                piperVoiceId: voiceId,
                piperDownloadingVoiceId: null,
                piperDownloadProgress: 100,
                piperDownloadLabel: 'Offline Ready',
                piperCachedBytes: res.totalBytes || 60 * 1024 * 1024,
                piperError: null,
            });
            useUIStore.getState().showToast(`Fast Offline Piper voice (${voiceId}) ready!`, 'success');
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

        // Auto: Prefer Piper (3-5× real-time on every CPU & Android!) if installed, else Kokoro WASM, else OS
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

    private ensureAudioContext(): AudioContext {
        if (!this.audioCtx || this.audioCtx.state === 'closed') {
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            this.audioCtx = new Ctx();
        }
        if (this.audioCtx.state === 'suspended') {
            void this.audioCtx.resume();
        }
        return this.audioCtx;
    }

    private async synthesizeNeural(
        engine: 'piper' | 'kokoro',
        text: string,
        voice: string,
        speed: number
    ): Promise<CachedAudioPCM> {
        const key = `${engine}|${voice}|${speed.toFixed(2)}|${text}`;
        const cached = this.pcmCache.get(key);
        if (cached) {
            this.pcmCache.delete(key);
            this.pcmCache.set(key, cached);
            return cached;
        }

        const existing = this.inflightSynth.get(key);
        if (existing) return existing;

        const st = useAudioBibleStore.getState();
        const promise = (
            engine === 'piper'
                ? this.callPiper<{ pcm: ArrayBuffer; sampleRate: number }>({
                    type: 'synthesize',
                    text,
                    voiceId: voice,
                    speed,
                })
                : this.callKokoro<{ pcm: ArrayBuffer; sampleRate: number; device: string }>({
                    type: 'synthesize',
                    text,
                    voice,
                    speed,
                    dtype: st.kokoroInstalledDtype || st.kokoroDtype || 'q8',
                })
        )
            .then((res) => {
                const entry: CachedAudioPCM = {
                    pcm: new Float32Array(res.pcm),
                    sampleRate: res.sampleRate || (engine === 'piper' ? 22050 : 24000),
                };
                if (this.pcmCache.size >= 60) {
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
                this.inflightSynth.delete(key);
            });

        this.inflightSynth.set(key, promise);
        return promise;
    }

    private playPcmBuffer(audio: CachedAudioPCM, token: number): Promise<void> {
        return new Promise((resolve) => {
            if (token !== this.sessionToken) return resolve();
            const ctx = this.ensureAudioContext();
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
                if (/natural|neural|online|enhanced|siri|google/i.test(v.name)) s += 30;
                if (/aria|guy|jenny|ryan|libby|samantha|daniel|karen|serena/i.test(v.name)) s += 15;
                if (v.localService) s += 5;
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

            try {
                window.speechSynthesis.cancel();
            } catch {}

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

            let settled = false;
            const finish = () => {
                if (settled) return;
                settled = true;
                resolve();
            };

            const estimatedMs = Math.max(3500, Math.min(45000, Math.round((text.length / 10) * 1000 / Math.max(0.7, rate)) + 4000));
            const watchdog = window.setTimeout(finish, estimatedMs);

            utterance.onend = () => {
                window.clearTimeout(watchdog);
                finish();
            };
            utterance.onerror = () => {
                window.clearTimeout(watchdog);
                finish();
            };

            try {
                window.speechSynthesis.speak(utterance);
            } catch {
                window.clearTimeout(watchdog);
                finish();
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
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            try {
                window.speechSynthesis.cancel();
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
        await this.checkAllPacksStatus();

        this.sessionToken += 1;
        const token = this.sessionToken;
        this.stopCurrentSoundOnly();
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

        const res = await fetchChapterVerses(versionId, book, chapter, { fallbackToKjv: true });
        if (token !== this.sessionToken) return;

        if (!res.verses.length) {
            store.patchPlaybackState({ status: 'idle' });
            useUIStore.getState().showToast('No verses available to read for this chapter.', 'error');
            return;
        }

        this.chapterVerses = res.verses;
        const idx = Math.max(0, res.verses.findIndex((v) => v.verse >= startVerse));
        this.currentVerseIndex = idx === -1 ? 0 : idx;
        this.pendingAnnouncement =
            startVerse === 1 && !loopConfig && store.announceChapterHeading
                ? formatChapterAnnouncement(book, chapter)
                : null;

        store.patchPlaybackState({
            activeVersionId: res.resolvedVersionId,
            totalChapterVerses: res.verses.length,
        });

        void this.runBibleLoop(token);
    }

    private prefetchNextVerses(engine: 'piper' | 'kokoro', startIdx: number, voice: string, speed: number) {
        const st = useAudioBibleStore.getState();
        for (let offset = 1; offset <= 2; offset++) {
            const nextIdx = startIdx + offset;
            if (nextIdx >= this.chapterVerses.length) break;
            const v = this.chapterVerses[nextIdx];
            const prep = prepareVerseForTTS(v.verse, v.text, {
                customPronunciations: st.customPronunciations,
                selahMode: st.selahMode,
                announceVerseNumber: st.announceVerseNumbers,
            });
            if (prep.spokenText) {
                void this.synthesizeNeural(engine, prep.spokenText, voice, speed).catch(() => {});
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
                    this.prefetchNextVerses(engine, this.currentVerseIndex, voice, rate);
                    const audio = await this.synthesizeNeural(engine, textToSpeak, voice, rate);
                    if (token !== this.sessionToken) return;
                    useAudioBibleStore.getState().patchPlaybackState({ status: 'playing' });
                    await this.playPcmBuffer(audio, token);
                } catch (err) {
                    console.warn(`[AudioBible] ${engine} synth failed, falling back seamlessly to OS voice:`, err);
                    if (token !== this.sessionToken) return;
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
        await this.checkAllPacksStatus();

        const st = useAudioBibleStore.getState();
        const prepared = prepareSermonNoteForTTS(title, html, {
            customPronunciations: st.customPronunciations,
            selahMode: st.selahMode,
        });

        if (prepared.segments.length === 0) {
            useUIStore.getState().showToast('Write some content in your note before proof-listening.', 'info');
            return;
        }

        this.sessionToken += 1;
        const token = this.sessionToken;
        this.stopCurrentSoundOnly();
        sermonMediaBus.notifyPlaybackStarted('audio-bible');

        this.sermonSegments = prepared.segments;
        this.currentSermonIndex = Math.max(0, Math.min(startSegmentIdx, prepared.segments.length - 1));

        st.patchPlaybackState({
            mode: 'sermon-note',
            status: 'loading',
            isPlayerBarVisible: true,
            activeSermonNoteId: noteId,
            activeSermonTitle: title || 'Untitled Note',
            activeSermonSegmentIndex: this.currentSermonIndex,
            totalSermonSegments: prepared.segments.length,
            activeSermonSegmentText: prepared.segments[this.currentSermonIndex].displayText,
            activeSermonSegmentKind: prepared.segments[this.currentSermonIndex].kind,
            estimatedPreachMinutes: prepared.estimatedPreachMinutes,
        });

        void this.runSermonNoteLoop(token);
    }

    private async runSermonNoteLoop(token: number): Promise<void> {
        while (token === this.sessionToken) {
            const seg = this.sermonSegments[this.currentSermonIndex];
            if (!seg) break;

            const st = useAudioBibleStore.getState();
            const engine = this.resolveEffectiveEngine();
            const isQuote = seg.kind === 'scripture-quote';
            const voice =
                engine === 'piper'
                    ? this.resolveActivePiperVoice(isQuote)
                    : isQuote
                        ? st.kokoroQuoteVoiceId
                        : st.kokoroVoiceId;
            const rate = isQuote ? Math.max(0.75, st.playbackRate - 0.05) : st.playbackRate;

            st.patchPlaybackState({
                status: engine === 'os' ? 'playing' : 'loading',
                activeEngineUsed: engine,
                activeSermonSegmentIndex: this.currentSermonIndex,
                activeSermonSegmentText: seg.displayText,
                activeSermonSegmentKind: seg.kind,
            });

            this.updateMediaSession(
                st.activeSermonTitle || 'Sermon Proof-Listen',
                `Section ${this.currentSermonIndex + 1} of ${this.sermonSegments.length}`
            );

            if (engine === 'piper' || engine === 'kokoro') {
                try {
                    const nextSeg = this.sermonSegments[this.currentSermonIndex + 1];
                    if (nextSeg) {
                        const nextIsQuote = nextSeg.kind === 'scripture-quote';
                        const nextVoice =
                            engine === 'piper'
                                ? this.resolveActivePiperVoice(nextIsQuote)
                                : nextIsQuote
                                    ? st.kokoroQuoteVoiceId
                                    : st.kokoroVoiceId;
                        void this.synthesizeNeural(engine, nextSeg.spokenText, nextVoice, st.playbackRate).catch(() => {});
                    }
                    const audio = await this.synthesizeNeural(engine, seg.spokenText, voice, rate);
                    if (token !== this.sessionToken) return;
                    useAudioBibleStore.getState().patchPlaybackState({ status: 'playing' });
                    await this.playPcmBuffer(audio, token);
                } catch {
                    if (token !== this.sessionToken) return;
                    useAudioBibleStore.getState().patchPlaybackState({ activeEngineUsed: 'os', status: 'playing' });
                    await this.speakWithOsTts(seg.spokenText, rate, token);
                }
            } else {
                await this.speakWithOsTts(seg.spokenText, rate, token);
            }

            if (token !== this.sessionToken) return;
            const pauseMs = seg.kind === 'heading' || seg.kind === 'title' ? 520 : isQuote ? 600 : 340;
            await this.waitPauseMs(pauseMs, token);
            if (token !== this.sessionToken) return;

            if (this.currentSermonIndex + 1 < this.sermonSegments.length) {
                this.currentSermonIndex += 1;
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
        this.sessionToken += 1;
        const token = this.sessionToken;
        this.stopCurrentSoundOnly();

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
                const audio = await this.synthesizeNeural('piper', spoken, pVoice, st.playbackRate);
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
                const audio = await this.synthesizeNeural('kokoro', spoken, opts.voiceId || st.kokoroVoiceId, st.playbackRate);
                if (token !== this.sessionToken) return;
                await this.playPcmBuffer(audio, token);
                return;
            }
            await this.speakWithOsTts(spoken, st.playbackRate, token);
        } catch (err: any) {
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
        const st = useAudioBibleStore.getState();
        if (st.status === 'playing' || st.status === 'loading') {
            st.patchPlaybackState({ status: 'paused' });
        }
    }

    resume(): void {
        const st = useAudioBibleStore.getState();
        if (st.status === 'playing') return;

        this.sessionToken += 1;
        const token = this.sessionToken;
        sermonMediaBus.notifyPlaybackStarted('audio-bible');

        if (st.mode === 'sermon-note' && this.sermonSegments.length > 0) {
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
        useAudioBibleStore.getState().patchPlaybackState({
            status: 'idle',
            loopConfig: null,
        });
    }

    next(): void {
        const st = useAudioBibleStore.getState();
        if (st.mode === 'sermon-note') {
            if (this.currentSermonIndex + 1 < this.sermonSegments.length) {
                this.currentSermonIndex += 1;
                this.resume();
            }
            return;
        }
        if (this.currentVerseIndex + 1 < this.chapterVerses.length) {
            this.currentVerseIndex += 1;
            this.resume();
        }
    }

    prev(): void {
        const st = useAudioBibleStore.getState();
        if (st.mode === 'sermon-note') {
            if (this.currentSermonIndex > 0) {
                this.currentSermonIndex -= 1;
                this.resume();
            }
            return;
        }
        if (this.currentVerseIndex > 0) {
            this.currentVerseIndex -= 1;
            this.resume();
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
