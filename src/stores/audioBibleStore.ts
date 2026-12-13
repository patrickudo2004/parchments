import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PronunciationEntry, SelahHandling } from '@/lib/audio/biblicalPronunciation';

export type KokoroVoiceId =
    | 'bm_george'
    | 'am_michael'
    | 'am_fenrir'
    | 'af_heart'
    | 'bf_emma'
    | 'af_bella';

export interface CuratedNarratorVoice {
    id: KokoroVoiceId;
    name: string;
    accent: 'British' | 'American';
    gender: 'Male' | 'Female';
    tone: string;
}

export const CURATED_KOKORO_VOICES: CuratedNarratorVoice[] = [
    { id: 'bm_george', name: 'George', accent: 'British', gender: 'Male', tone: 'Classic reverent narrator' },
    { id: 'am_michael', name: 'Michael', accent: 'American', gender: 'Male', tone: 'Warm, calm study voice' },
    { id: 'am_fenrir', name: 'Fenrir', accent: 'American', gender: 'Male', tone: 'Deep narrative baritone' },
    { id: 'af_heart', name: 'Heart', accent: 'American', gender: 'Female', tone: 'Gentle, lyrical clarity' },
    { id: 'bf_emma', name: 'Emma', accent: 'British', gender: 'Female', tone: 'Serene devotional cadence' },
    { id: 'af_bella', name: 'Bella', accent: 'American', gender: 'Female', tone: 'Expressive prose & notes' },
];

export type AudioEnginePreference = 'auto' | 'kokoro' | 'os';
export type AudioPlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused';
export type KokoroPackStatus = 'unknown' | 'not-downloaded' | 'downloading' | 'ready' | 'error';

export interface MemorizationLoopConfig {
    startVerse: number;
    endVerse: number;
    reciteGapMs: number;
}

interface AudioBibleState {
    // Persisted Preferences
    enginePreference: AudioEnginePreference;
    kokoroVoiceId: KokoroVoiceId;
    kokoroQuoteVoiceId: KokoroVoiceId;
    osVoiceUri: string | null;
    playbackRate: number;
    selahMode: SelahHandling;
    announceVerseNumbers: boolean;
    announceChapterHeading: boolean;
    autoAdvanceChapter: boolean;
    customPronunciations: PronunciationEntry[];

    // Transient Playback State
    status: AudioPlaybackStatus;
    activeEngineUsed: 'kokoro' | 'os' | null;
    mode: 'bible' | 'sermon-note';
    isPlayerBarVisible: boolean;
    activeBook: string | null;
    activeChapter: number | null;
    activeVerse: number | null;
    activeVersionId: string | null;
    totalChapterVerses: number;

    // Sermon Proof-Listening state
    activeSermonNoteId: string | null;
    activeSermonTitle: string | null;
    activeSermonSegmentIndex: number;
    totalSermonSegments: number;
    activeSermonSegmentText: string;
    activeSermonSegmentKind: 'title' | 'heading' | 'body' | 'scripture-quote' | null;
    estimatedPreachMinutes: number;

    // Memorization A-B Loop & Sleep Timer
    loopConfig: MemorizationLoopConfig | null;
    sleepTimerEndsAt: number | null;
    sleepAfterChapter: boolean;

    // Studio Neural Voice Pack (Kokoro-82M) Status
    kokoroPackStatus: KokoroPackStatus;
    kokoroDownloadProgress: number;
    kokoroDownloadLabel: string;
    kokoroActiveDevice: 'webgpu' | 'wasm' | null;
    kokoroCachedBytes: number;
    kokoroError: string | null;

    // Actions
    setEnginePreference: (pref: AudioEnginePreference) => void;
    setKokoroVoiceId: (voice: KokoroVoiceId) => void;
    setKokoroQuoteVoiceId: (voice: KokoroVoiceId) => void;
    setOsVoiceUri: (uri: string | null) => void;
    setPlaybackRate: (rate: number) => void;
    setSelahMode: (mode: SelahHandling) => void;
    setAnnounceVerseNumbers: (enabled: boolean) => void;
    setAnnounceChapterHeading: (enabled: boolean) => void;
    setAutoAdvanceChapter: (enabled: boolean) => void;
    upsertCustomPronunciation: (entry: PronunciationEntry) => void;
    removeCustomPronunciation: (word: string) => void;
    setPlayerBarVisible: (visible: boolean) => void;
    setLoopConfig: (loop: MemorizationLoopConfig | null) => void;
    setSleepTimerMinutes: (minutes: number | null | 'chapter') => void;
    patchPlaybackState: (patch: Partial<AudioBibleState>) => void;
}

export const useAudioBibleStore = create<AudioBibleState>()(
    persist(
        (set) => ({
            enginePreference: 'auto',
            kokoroVoiceId: 'bm_george',
            kokoroQuoteVoiceId: 'af_heart',
            osVoiceUri: null,
            playbackRate: 0.95,
            selahMode: 'pause',
            announceVerseNumbers: false,
            announceChapterHeading: true,
            autoAdvanceChapter: true,
            customPronunciations: [],

            status: 'idle',
            activeEngineUsed: null,
            mode: 'bible',
            isPlayerBarVisible: false,
            activeBook: null,
            activeChapter: null,
            activeVerse: null,
            activeVersionId: null,
            totalChapterVerses: 0,

            activeSermonNoteId: null,
            activeSermonTitle: null,
            activeSermonSegmentIndex: 0,
            totalSermonSegments: 0,
            activeSermonSegmentText: '',
            activeSermonSegmentKind: null,
            estimatedPreachMinutes: 0,

            loopConfig: null,
            sleepTimerEndsAt: null,
            sleepAfterChapter: false,

            kokoroPackStatus: 'unknown',
            kokoroDownloadProgress: 0,
            kokoroDownloadLabel: '',
            kokoroActiveDevice: null,
            kokoroCachedBytes: 0,
            kokoroError: null,

            setEnginePreference: (enginePreference) => set({ enginePreference }),
            setKokoroVoiceId: (kokoroVoiceId) => set({ kokoroVoiceId }),
            setKokoroQuoteVoiceId: (kokoroQuoteVoiceId) => set({ kokoroQuoteVoiceId }),
            setOsVoiceUri: (osVoiceUri) => set({ osVoiceUri }),
            setPlaybackRate: (rate) => set({ playbackRate: Math.max(0.7, Math.min(1.75, Math.round(rate * 20) / 20)) }),
            setSelahMode: (selahMode) => set({ selahMode }),
            setAnnounceVerseNumbers: (announceVerseNumbers) => set({ announceVerseNumbers }),
            setAnnounceChapterHeading: (announceChapterHeading) => set({ announceChapterHeading }),
            setAutoAdvanceChapter: (autoAdvanceChapter) => set({ autoAdvanceChapter }),

            upsertCustomPronunciation: (entry) =>
                set((state) => {
                    const cleanWord = entry.word.trim();
                    const cleanSpoken = entry.spoken.trim();
                    if (!cleanWord || !cleanSpoken) return state;
                    const lower = cleanWord.toLowerCase();
                    const filtered = state.customPronunciations.filter((e) => e.word.toLowerCase() !== lower);
                    return {
                        customPronunciations: [
                            ...filtered,
                            { word: cleanWord, spoken: cleanSpoken, category: 'custom', note: entry.note?.trim() || undefined },
                        ],
                    };
                }),

            removeCustomPronunciation: (word) =>
                set((state) => ({
                    customPronunciations: state.customPronunciations.filter(
                        (e) => e.word.toLowerCase() !== word.toLowerCase()
                    ),
                })),

            setPlayerBarVisible: (isPlayerBarVisible) => set({ isPlayerBarVisible }),
            setLoopConfig: (loopConfig) => set({ loopConfig }),
            setSleepTimerMinutes: (minutes) => {
                if (minutes === null) {
                    set({ sleepTimerEndsAt: null, sleepAfterChapter: false });
                } else if (minutes === 'chapter') {
                    set({ sleepTimerEndsAt: null, sleepAfterChapter: true });
                } else {
                    set({
                        sleepTimerEndsAt: Date.now() + minutes * 60 * 1000,
                        sleepAfterChapter: false,
                    });
                }
            },
            patchPlaybackState: (patch) => set(patch),
        }),
        {
            name: 'parchments-audio-bible',
            partialize: (state) => ({
                enginePreference: state.enginePreference,
                kokoroVoiceId: state.kokoroVoiceId,
                kokoroQuoteVoiceId: state.kokoroQuoteVoiceId,
                osVoiceUri: state.osVoiceUri,
                playbackRate: state.playbackRate,
                selahMode: state.selahMode,
                announceVerseNumbers: state.announceVerseNumbers,
                announceChapterHeading: state.announceChapterHeading,
                autoAdvanceChapter: state.autoAdvanceChapter,
                customPronunciations: state.customPronunciations,
            }),
        }
    )
);
