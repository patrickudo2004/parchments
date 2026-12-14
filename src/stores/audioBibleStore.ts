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

export type PiperVoiceId =
    | 'en_US-lessac-medium'
    | 'en_GB-alan-medium'
    | 'en_US-ryan-medium';

export interface CuratedNarratorVoice {
    id: KokoroVoiceId;
    name: string;
    accent: 'British' | 'American';
    gender: 'Male' | 'Female';
    tone: string;
}

export interface CuratedPiperVoice {
    id: PiperVoiceId;
    name: string;
    accent: 'British' | 'American';
    gender: 'Male' | 'Female';
    tone: string;
    approxMb: number;
}

export const CURATED_KOKORO_VOICES: CuratedNarratorVoice[] = [
    { id: 'af_heart', name: 'Heart', accent: 'American', gender: 'Female', tone: 'Grade-A flagship · gentle, lyrical clarity' },
    { id: 'am_michael', name: 'Michael', accent: 'American', gender: 'Male', tone: 'Warm, steady study narrator' },
    { id: 'bm_george', name: 'George', accent: 'British', gender: 'Male', tone: 'Classic reverent British cadence' },
    { id: 'bf_emma', name: 'Emma', accent: 'British', gender: 'Female', tone: 'Serene devotional British voice' },
    { id: 'am_fenrir', name: 'Fenrir', accent: 'American', gender: 'Male', tone: 'Deep narrative baritone' },
    { id: 'af_bella', name: 'Bella', accent: 'American', gender: 'Female', tone: 'Expressive prose & sermon notes' },
];

export const CURATED_PIPER_VOICES: CuratedPiperVoice[] = [
    { id: 'en_US-lessac-medium', name: 'Lessac', accent: 'American', gender: 'Female', tone: 'Ultra-fast, crystal-clear daily reader', approxMb: 60 },
    { id: 'en_GB-alan-medium', name: 'Alan', accent: 'British', gender: 'Male', tone: 'Classic calm British Scripture voice', approxMb: 60 },
    { id: 'en_US-ryan-medium', name: 'Ryan', accent: 'American', gender: 'Male', tone: 'Warm male narrator for study & sermons', approxMb: 60 },
];

export type AudioEnginePreference = 'auto' | 'piper' | 'kokoro' | 'os';
export type AudioPlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused';
export type PackStatus = 'unknown' | 'not-downloaded' | 'downloading' | 'ready' | 'error';

export interface MemorizationLoopConfig {
    startVerse: number;
    endVerse: number;
    reciteGapMs: number;
}

interface AudioBibleState {
    // Persisted Preferences
    enginePreference: AudioEnginePreference;
    piperVoiceId: PiperVoiceId;
    piperQuoteVoiceId: PiperVoiceId;
    kokoroVoiceId: KokoroVoiceId;
    kokoroQuoteVoiceId: KokoroVoiceId;
    kokoroDtype: 'q8' | 'fp16';
    osVoiceUri: string | null;
    playbackRate: number;
    selahMode: SelahHandling;
    announceVerseNumbers: boolean;
    announceChapterHeading: boolean;
    autoAdvanceChapter: boolean;
    customPronunciations: PronunciationEntry[];

    // Transient Playback State
    status: AudioPlaybackStatus;
    activeEngineUsed: 'piper' | 'kokoro' | 'os' | null;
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

    // Piper Fast Neural Voice Pack Status
    piperInstalledVoices: PiperVoiceId[];
    piperDownloadingVoiceId: PiperVoiceId | null;
    piperDownloadProgress: number;
    piperDownloadLabel: string;
    piperCachedBytes: number;
    piperError: string | null;

    // Kokoro Studio Neural Pack Status
    kokoroPackStatus: PackStatus;
    kokoroInstalledDtype: 'q8' | 'fp16' | null;
    kokoroDownloadProgress: number;
    kokoroDownloadLabel: string;
    kokoroActiveDevice: string | null;
    kokoroCachedBytes: number;
    kokoroError: string | null;

    // Actions
    setEnginePreference: (pref: AudioEnginePreference) => void;
    setPiperVoiceId: (voice: PiperVoiceId) => void;
    setPiperQuoteVoiceId: (voice: PiperVoiceId) => void;
    setKokoroVoiceId: (voice: KokoroVoiceId) => void;
    setKokoroQuoteVoiceId: (voice: KokoroVoiceId) => void;
    setKokoroDtype: (dtype: 'q8' | 'fp16') => void;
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
            piperVoiceId: 'en_GB-alan-medium',
            piperQuoteVoiceId: 'en_US-lessac-medium',
            kokoroVoiceId: 'af_heart',
            kokoroQuoteVoiceId: 'bm_george',
            kokoroDtype: 'q8',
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

            piperInstalledVoices: [],
            piperDownloadingVoiceId: null,
            piperDownloadProgress: 0,
            piperDownloadLabel: '',
            piperCachedBytes: 0,
            piperError: null,

            kokoroPackStatus: 'unknown',
            kokoroInstalledDtype: null,
            kokoroDownloadProgress: 0,
            kokoroDownloadLabel: '',
            kokoroActiveDevice: null,
            kokoroCachedBytes: 0,
            kokoroError: null,

            setEnginePreference: (enginePreference) => set({ enginePreference }),
            setPiperVoiceId: (piperVoiceId) => set({ piperVoiceId }),
            setPiperQuoteVoiceId: (piperQuoteVoiceId) => set({ piperQuoteVoiceId }),
            setKokoroVoiceId: (kokoroVoiceId) => set({ kokoroVoiceId }),
            setKokoroQuoteVoiceId: (kokoroQuoteVoiceId) => set({ kokoroQuoteVoiceId }),
            setKokoroDtype: (kokoroDtype) => set({ kokoroDtype }),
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
                piperVoiceId: state.piperVoiceId,
                piperQuoteVoiceId: state.piperQuoteVoiceId,
                kokoroVoiceId: state.kokoroVoiceId,
                kokoroQuoteVoiceId: state.kokoroQuoteVoiceId,
                kokoroDtype: state.kokoroDtype,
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
