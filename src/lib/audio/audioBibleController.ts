/**
 * audioBibleController.ts
 * Unified Verse-by-Verse Audio Bible & Sermon Proof-Listening Engine.
 *
 * - Tier 1: Native OS / Browser SpeechSynthesis (0 MB, instant, works on every translation & offline)
 * - Tier 2: On-Device Kokoro-82M Neural Voice Pack (~86 MB opt-in Web Worker, 2-verse rolling prefetch,
 *           Web Audio API gapless playback, LRU buffer cache, 100% offline once downloaded)
 * - AES-GCM Decryption Compliant: Always reads verses via fetchChapterVerses() (with KJV fallback)
 * - Features: Biblical Pronunciation Normalizer, Sentence-Aware Pauses, A-B Memorization Loop,
 *             Sleep Timer, MediaSession hardware keys, Mutual Exclusion with SermonMediaDock.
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
    private worker: Worker | null = null;
    private reqCounter = 0;
    private pendingRequests = new Map<
        number,
        {
            resolve: (val: any) => void;
            reject: (err: Error) => void;
            onProgress?: (pct: number, label: string) => void;
        }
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
    private cacheChecked = false;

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

    private getWorker(): Worker {
        if (!this.worker) {
            this.worker = new Worker(new URL('../../workers/kokoroTtsWorker.ts', import.meta.url), {
                type: 'module',
            });
            this.worker.addEventListener('message', (event: MessageEvent) => {
                const msg = event.data || {};
                const pending = this.pendingRequests.get(msg.id);
                if (!pending) return;

                if (msg.type === 'progress') {
                    pending.onProgress?.(msg.progress ?? 0, msg.label ?? '');
                    return;
                }

                this.pendingRequests.delete(msg.id);
                if (msg.type === 'error') {
                    pending.reject(new Error(msg.error || 'Kokoro worker error'));
                } else {
                    pending.resolve(msg);
                }
            });
            this.worker.addEventListener('error', (err) => {
                console.error('[AudioBible] Kokoro worker crashed:', err);
                for (const [, p] of this.pendingRequests) {
                    p.reject(new Error(err.message || 'Kokoro worker error'));
                }
                this.pendingRequests.clear();
            });
        }
        return this.worker;
    }

    private callWorker<T = any>(
        payload: Record<string, any>,
        onProgress?: (pct: number, label: string) => void
    ): Promise<T> {
        const id = ++this.reqCounter;
        return new Promise((resolve, reject) => {
            this.pendingRequests.set(id, { resolve, reject, onProgress });
            this.getWorker().postMessage({ id, ...payload });
        });
    }

    /**
     * Checks offline Cache Storage to detect whether the ~86MB Kokoro-82M voice pack is already installed.
     */
    async checkKokoroPackStatus(force = false): Promise<boolean> {
        if (this.cacheChecked && !force) {
            return useAudioBibleStore.getState().kokoroPackStatus === 'ready';
        }
        this.cacheChecked = true;
        try {
            const res = await this.callWorker<{ installed: boolean; cachedBytes: number; device: 'webgpu' | 'wasm' }>({
                type: 'check-cache',
            });
            useAudioBibleStore.getState().patchPlaybackState({
                kokoroPackStatus: res.installed ? 'ready' : 'not-downloaded',
                kokoroCachedBytes: res.cachedBytes || 0,
                kokoroActiveDevice: res.installed ? res.device : null,
                kokoroError: null,
            });
            return res.installed;
        } catch (err: any) {
            useAudioBibleStore.getState().patchPlaybackState({
                kokoroPackStatus: 'not-downloaded',
                kokoroError: null,
            });
            return false;
        }
    }

    /**
     * Opt-in download of Kokoro-82M q8 (~86 MB) + all 6 curated narrator voice packs into Cache Storage.
     */
    async downloadKokoroPack(): Promise<boolean> {
        const store = useAudioBibleStore.getState();
        if (store.kokoroPackStatus === 'downloading') return false;

        store.patchPlaybackState({
            kokoroPackStatus: 'downloading',
            kokoroDownloadProgress: 1,
            kokoroDownloadLabel: 'Connecting to model repository...',
            kokoroError: null,
        });

        try {
            const res = await this.callWorker<{ device: 'webgpu' | 'wasm'; cachedBytes: number }>(
                { type: 'download-pack' },
                (progress, label) => {
                    useAudioBibleStore.getState().patchPlaybackState({
                        kokoroDownloadProgress: progress,
                        kokoroDownloadLabel: label,
                    });
                }
            );
            useAudioBibleStore.getState().patchPlaybackState({
                kokoroPackStatus: 'ready',
                kokoroDownloadProgress: 100,
                kokoroDownloadLabel: 'Ready for 100% offline narration',
                kokoroActiveDevice: res.device,
                kokoroCachedBytes: res.cachedBytes || 88 * 1024 * 1024,
                kokoroError: null,
            });
            useUIStore.getState().showToast('Studio Neural Voice Pack downloaded & ready offline!', 'success');
            return true;
        } catch (err: any) {
            const message = err?.message || 'Download failed. Check internet connection.';
            useAudioBibleStore.getState().patchPlaybackState({
                kokoroPackStatus: 'error',
                kokoroError: message,
            });
            useUIStore.getState().showToast(`Voice pack download failed: ${message}`, 'error');
            return false;
        }
    }

    async deleteKokoroPack(): Promise<void> {
        this.stop();
        this.pcmCache.clear();
        this.inflightSynth.clear();
        try {
            await this.callWorker({ type: 'delete-pack' });
        } catch {}
        useAudioBibleStore.getState().patchPlaybackState({
            kokoroPackStatus: 'not-downloaded',
            kokoroDownloadProgress: 0,
            kokoroDownloadLabel: '',
            kokoroCachedBytes: 0,
            kokoroActiveDevice: null,
            kokoroError: null,
        });
        useUIStore.getState().showToast('Removed Studio Neural Voice Pack (~86 MB freed)', 'info');
    }

    private resolveEffectiveEngine(): 'kokoro' | 'os' {
        const st = useAudioBibleStore.getState();
        if (st.enginePreference === 'os') return 'os';
        if (st.kokoroPackStatus === 'ready') return 'kokoro';
        return 'os';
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

    private async synthesizeKokoro(text: string, voice: KokoroVoiceId, speed: number): Promise<CachedAudioPCM> {
        const key = `${voice}|${speed.toFixed(2)}|${text}`;
        const cached = this.pcmCache.get(key);
        if (cached) {
            // Refresh LRU order
            this.pcmCache.delete(key);
            this.pcmCache.set(key, cached);
            return cached;
        }

        const existing = this.inflightSynth.get(key);
        if (existing) return existing;

        const promise = this.callWorker<{ pcm: ArrayBuffer; sampleRate: number; device: 'webgpu' | 'wasm' }>({
            type: 'synthesize',
            text,
            voice,
            speed,
        })
            .then((res) => {
                const entry: CachedAudioPCM = {
                    pcm: new Float32Array(res.pcm),
                    sampleRate: res.sampleRate || 24000,
                };
                if (this.pcmCache.size >= 60) {
                    const oldest = this.pcmCache.keys().next().value;
                    if (oldest) this.pcmCache.delete(oldest);
                }
                this.pcmCache.set(key, entry);
                if (res.device) {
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

    /**
     * Picks the cleanest English OS SpeechSynthesis voice (preferring Natural/Neural/Google/Enhanced).
     */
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

            utterance.onend = finish;
            utterance.onerror = finish;

            // Safety watchdog in case a headless browser never fires onend
            const estimatedMs = Math.max(3500, Math.min(45000, Math.round((text.length / 10) * 1000 / Math.max(0.7, rate)) + 4000));
            const watchdog = window.setTimeout(finish, estimatedMs);

            const origFinish = finish;
            utterance.onend = () => {
                window.clearTimeout(watchdog);
                origFinish();
            };
            utterance.onerror = () => {
                window.clearTimeout(watchdog);
                origFinish();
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
        } catch {
            // MediaSession unavailable
        }
    }

    /**
     * Starts verse-by-verse narration of a Bible chapter (AES-GCM decrypted via fetchChapterVerses).
     */
    async playBibleChapter(
        book: string,
        chapter: number,
        versionId: string,
        startVerse = 1,
        loopConfig: MemorizationLoopConfig | null = null
    ): Promise<void> {
        await this.checkKokoroPackStatus();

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
        const idx = Math.max(
            0,
            res.verses.findIndex((v) => v.verse >= startVerse)
        );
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

    private prefetchNextVerses(startIdx: number, voice: KokoroVoiceId, speed: number) {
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
                void this.synthesizeKokoro(prep.spokenText, voice, speed).catch(() => {});
            }
        }
    }

    private async runBibleLoop(token: number): Promise<void> {
        while (token === this.sessionToken) {
            const st = useAudioBibleStore.getState();

            // Check Sleep Timer expiration
            if (st.sleepTimerEndsAt && Date.now() >= st.sleepTimerEndsAt) {
                st.patchPlaybackState({
                    status: 'paused',
                    sleepTimerEndsAt: null,
                });
                useUIStore.getState().showToast('Audio sleep timer finished', 'info');
                return;
            }

            const verseObj = this.chapterVerses[this.currentVerseIndex];
            if (!verseObj) break;

            const engine = this.resolveEffectiveEngine();
            const voice = st.kokoroVoiceId;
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
                status: engine === 'kokoro' ? 'loading' : 'playing',
                activeEngineUsed: engine,
                activeVerse: verseObj.verse,
            });

            this.updateMediaSession(
                `${verseObj.book} ${verseObj.chapter}:${verseObj.verse}`,
                engine === 'kokoro' ? `Kokoro Neural · ${st.activeVersionId?.toUpperCase() || 'KJV'}` : `${st.activeVersionId?.toUpperCase() || 'KJV'}`
            );

            if (engine === 'kokoro') {
                try {
                    // Kick off 2-verse lookahead prefetch immediately
                    this.prefetchNextVerses(this.currentVerseIndex, voice, rate);
                    const audio = await this.synthesizeKokoro(textToSpeak, voice, rate);
                    if (token !== this.sessionToken) return;
                    useAudioBibleStore.getState().patchPlaybackState({ status: 'playing' });
                    await this.playPcmBuffer(audio, token);
                } catch (err) {
                    console.warn('[AudioBible] Kokoro synth failed, falling back seamlessly to OS voice:', err);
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

            // Advance respecting A-B Memorization Loop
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
                // End of chapter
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

    /**
     * Sermon Proof-Listening ("Listen to My Notes"):
     * Narrates the pastor's/student's active note paragraph-by-paragraph, voicing Scripture
     * blockquotes in a subtly distinct narrator voice & cadence.
     */
    async playSermonNote(noteId: string, title: string, html: string, startSegmentIdx = 0): Promise<void> {
        await this.checkKokoroPackStatus();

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
            const voice = isQuote ? st.kokoroQuoteVoiceId : st.kokoroVoiceId;
            const rate = isQuote ? Math.max(0.75, st.playbackRate - 0.05) : st.playbackRate;

            st.patchPlaybackState({
                status: engine === 'kokoro' ? 'loading' : 'playing',
                activeEngineUsed: engine,
                activeSermonSegmentIndex: this.currentSermonIndex,
                activeSermonSegmentText: seg.displayText,
                activeSermonSegmentKind: seg.kind,
            });

            this.updateMediaSession(
                st.activeSermonTitle || 'Sermon Proof-Listen',
                `Section ${this.currentSermonIndex + 1} of ${this.sermonSegments.length}`
            );

            if (engine === 'kokoro') {
                try {
                    // Prefetch next segment
                    const nextSeg = this.sermonSegments[this.currentSermonIndex + 1];
                    if (nextSeg) {
                        const nextVoice = nextSeg.kind === 'scripture-quote' ? st.kokoroQuoteVoiceId : st.kokoroVoiceId;
                        void this.synthesizeKokoro(nextSeg.spokenText, nextVoice, st.playbackRate).catch(() => {});
                    }
                    const audio = await this.synthesizeKokoro(seg.spokenText, voice, rate);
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

    /**
     * Auditions a voice or tests a custom pronunciation entry live in Settings.
     */
    async auditionSample(
        rawText: string,
        opts: { voiceId?: KokoroVoiceId; forceEngine?: 'kokoro' | 'os' } = {}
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
        if (engine === 'kokoro' && st.kokoroPackStatus === 'ready') {
            try {
                const audio = await this.synthesizeKokoro(spoken, opts.voiceId || st.kokoroVoiceId, st.playbackRate);
                if (token !== this.sessionToken) return;
                await this.playPcmBuffer(audio, token);
                return;
            } catch (err) {
                console.warn('[AudioBible] Audition Kokoro fallback to OS voice:', err);
            }
        }
        await this.speakWithOsTts(spoken, st.playbackRate, token);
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
