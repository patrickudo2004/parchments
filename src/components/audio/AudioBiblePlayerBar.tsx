import React, { useEffect, useRef, useState } from 'react';
import {
    Play,
    Pause,
    SkipBack,
    SkipForward,
    Repeat,
    Moon,
    Settings,
    X,
    Loader2,
    Volume2,
    Sparkles,
} from 'lucide-react';
import {
    CURATED_KOKORO_VOICES,
    CURATED_PIPER_VOICES,
    useAudioBibleStore,
} from '@/stores/audioBibleStore';
import { audioBibleController } from '@/lib/audio/audioBibleController';
import { useUIStore } from '@/stores/uiStore';

interface AudioBiblePlayerBarProps {
    currentBook: string;
    currentChapter: number;
    currentVersionId: string;
    selectedVerses: number[];
    totalVersesInChapter: number;
}

const SPEED_PRESETS = [0.75, 0.85, 0.95, 1.0, 1.15, 1.35, 1.5];

export const AudioBiblePlayerBar: React.FC<AudioBiblePlayerBarProps> = ({
    currentBook,
    currentChapter,
    currentVersionId,
    selectedVerses,
    totalVersesInChapter,
}) => {
    const {
        status,
        mode,
        isPlayerBarVisible,
        activeEngineUsed,
        enginePreference,
        activeBook,
        activeChapter,
        activeVerse,
        activeVersionId,
        piperVoiceId,
        piperInstalledVoices,
        kokoroVoiceId,
        kokoroPackStatus,
        playbackRate,
        loopConfig,
        sleepTimerEndsAt,
        sleepAfterChapter,
        setPlaybackRate,
        setLoopConfig,
        setSleepTimerMinutes,
        setPlayerBarVisible,
    } = useAudioBibleStore();

    const { toggleSettingsModal } = useUIStore();
    const [showLoopMenu, setShowLoopMenu] = useState(false);
    const [showSleepMenu, setShowSleepMenu] = useState(false);
    const [loopStart, setLoopStart] = useState<number>(selectedVerses[0] || activeVerse || 1);
    const [loopEnd, setLoopEnd] = useState<number>(
        selectedVerses.length > 1
            ? selectedVerses[selectedVerses.length - 1]
            : Math.min(totalVersesInChapter || 4, (selectedVerses[0] || activeVerse || 1) + 2)
    );
    const [reciteGapSec, setReciteGapSec] = useState<number>(3);

    const loopMenuRef = useRef<HTMLDivElement | null>(null);
    const sleepMenuRef = useRef<HTMLDivElement | null>(null);

    // Unified outside-click + Escape handler (no z-index blocking backdrop!)
    useEffect(() => {
        if (!showLoopMenu && !showSleepMenu) return;
        const onPointerDown = (e: PointerEvent) => {
            const target = e.target as Node;
            if (showLoopMenu && loopMenuRef.current && !loopMenuRef.current.contains(target)) {
                setShowLoopMenu(false);
            }
            if (showSleepMenu && sleepMenuRef.current && !sleepMenuRef.current.contains(target)) {
                setShowSleepMenu(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setShowLoopMenu(false);
                setShowSleepMenu(false);
            }
        };
        document.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [showLoopMenu, showSleepMenu]);

    const [nowMs, setNowMs] = useState<number>(() => Date.now());
    useEffect(() => {
        if (!sleepTimerEndsAt) return;
        setNowMs(Date.now());
        const id = window.setInterval(() => setNowMs(Date.now()), 30000);
        return () => window.clearInterval(id);
    }, [sleepTimerEndsAt]);

    if (!isPlayerBarVisible || mode !== 'bible') return null;

    const isPlayingOrLoading = status === 'playing' || status === 'loading';
    const displayBook = activeBook || currentBook;
    const displayChapter = activeChapter || currentChapter;
    const displayVerse = activeVerse || 1;

    // Accurate engine badge respecting enginePreference!
    const effectiveEngine = activeEngineUsed || audioBibleController.resolveEffectiveEngine();
    const piperMeta = CURATED_PIPER_VOICES.find((v) => v.id === piperVoiceId);
    const kokoroMeta = CURATED_KOKORO_VOICES.find((v) => v.id === kokoroVoiceId);
    const hasAnyNeuralInstalled = piperInstalledVoices.length > 0 || kokoroPackStatus === 'ready';

    const engineBadge =
        enginePreference === 'os' || effectiveEngine === 'os'
            ? 'OS Voice'
            : effectiveEngine === 'piper'
                ? `Piper · ${piperMeta?.name || 'Alan'}`
                : `Kokoro · ${kokoroMeta?.name || 'Heart'}`;

    const handleMainPlayToggle = () => {
        if (isPlayingOrLoading) {
            audioBibleController.pause();
        } else if (status === 'paused' && activeBook === currentBook && activeChapter === currentChapter) {
            audioBibleController.resume();
        } else {
            const startV = selectedVerses[0] || (activeBook === currentBook && activeChapter === currentChapter ? activeVerse || 1 : 1);
            void audioBibleController.playBibleChapter(currentBook, currentChapter, currentVersionId, startV, loopConfig);
        }
    };

    const handleCycleSpeed = () => {
        const curIdx = SPEED_PRESETS.findIndex((s) => Math.abs(s - playbackRate) < 0.03);
        const next = SPEED_PRESETS[(curIdx + 1) % SPEED_PRESETS.length];
        setPlaybackRate(next);
    };

    const handleApplyLoop = () => {
        const s = Math.max(1, Math.min(loopStart, totalVersesInChapter || 176));
        const e = Math.max(s, Math.min(loopEnd, totalVersesInChapter || 176));
        const cfg = { startVerse: s, endVerse: e, reciteGapMs: reciteGapSec * 1000 };
        setLoopConfig(cfg);
        setShowLoopMenu(false);
        void audioBibleController.playBibleChapter(currentBook, currentChapter, currentVersionId, s, cfg);
    };

    const handleClose = () => {
        audioBibleController.stop();
        setPlayerBarVisible(false);
    };

    const sleepRemainingMin = sleepTimerEndsAt ? Math.max(1, Math.ceil((sleepTimerEndsAt - nowMs) / 60000)) : null;

    return (
        <div
            data-testid="audio-bible-player-bar"
            className="relative border-t border-primary/25 bg-light-surface dark:bg-dark-surface px-2.5 py-2 shrink-0 shadow-lg z-40"
        >
            {/* Responsive wrap layout so narrow BibleReader sidebars (<=380px) never clip controls */}
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                {/* Left: Passage & Voice Badge */}
                <div className="flex items-center gap-2 min-w-0 flex-1 basis-[140px]">
                    <div className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
                        {status === 'loading' ? <Loader2 size={14} className="animate-spin" /> : <Volume2 size={14} />}
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <span
                                data-testid="audio-bible-active-ref"
                                className="text-xs font-extrabold text-light-text-primary dark:text-dark-text-primary truncate"
                            >
                                {displayBook} {displayChapter}:{displayVerse}
                            </span>
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-primary/12 text-primary shrink-0">
                                {(activeVersionId || currentVersionId).toUpperCase()}
                            </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] text-light-text-secondary dark:text-dark-text-secondary">
                            <span className="truncate">
                                {status === 'loading' ? `${engineBadge} · Preparing...` : engineBadge}
                            </span>
                            {loopConfig && (
                                <span className="text-amber-600 dark:text-amber-400 font-bold shrink-0">
                                    · Loop v.{loopConfig.startVerse}–{loopConfig.endVerse}
                                </span>
                            )}
                            {sleepAfterChapter && <span className="text-indigo-500 font-bold shrink-0">· End of Ch.</span>}
                            {sleepRemainingMin !== null && <span className="text-indigo-500 font-bold shrink-0">· {sleepRemainingMin}m</span>}
                        </div>
                    </div>
                </div>

                {/* Transport + Secondary Controls */}
                <div className="flex items-center gap-1 shrink-0 ml-auto">
                    <button
                        type="button"
                        data-testid="audio-bible-prev-btn"
                        onClick={() => audioBibleController.prev()}
                        className="p-1.5 rounded-lg hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary hover:text-primary cursor-pointer"
                        title="Previous Verse"
                    >
                        <SkipBack size={13} />
                    </button>
                    <button
                        type="button"
                        data-testid="audio-bible-play-pause-btn"
                        onClick={handleMainPlayToggle}
                        className="w-7 h-7 rounded-full bg-primary text-[#121212] flex items-center justify-center shadow-sm hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                        title={isPlayingOrLoading ? 'Pause Narration' : 'Play Chapter Narration'}
                    >
                        {isPlayingOrLoading ? <Pause size={13} /> : <Play size={13} className="ml-0.5" />}
                    </button>
                    <button
                        type="button"
                        data-testid="audio-bible-next-btn"
                        onClick={() => audioBibleController.next()}
                        className="p-1.5 rounded-lg hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary hover:text-primary cursor-pointer"
                        title="Next Verse"
                    >
                        <SkipForward size={13} />
                    </button>

                    <button
                        type="button"
                        data-testid="audio-bible-speed-btn"
                        onClick={handleCycleSpeed}
                        className="px-1.5 py-0.5 rounded-md border border-light-border dark:border-dark-border text-[10px] font-mono font-bold hover:border-primary hover:text-primary cursor-pointer"
                        title="Cycle narration speed"
                    >
                        {playbackRate}x
                    </button>

                    {/* Memorization A-B Loop Popover */}
                    <div ref={loopMenuRef} className="relative">
                        <button
                            type="button"
                            data-testid="audio-bible-loop-btn"
                            onClick={() => {
                                setLoopStart(selectedVerses[0] || activeVerse || 1);
                                setLoopEnd(
                                    selectedVerses.length > 1
                                        ? selectedVerses[selectedVerses.length - 1]
                                        : Math.min(totalVersesInChapter || 4, (selectedVerses[0] || activeVerse || 1) + 2)
                                );
                                setShowLoopMenu((v) => !v);
                                setShowSleepMenu(false);
                            }}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                loopConfig
                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                    : 'text-light-text-secondary hover:text-primary hover:bg-light-background dark:hover:bg-dark-background'
                            }`}
                            title="Scripture Memorization A–B Loop"
                        >
                            <Repeat size={13} />
                        </button>
                        {showLoopMenu && (
                            <div className="absolute right-0 bottom-full mb-2 w-56 max-w-[85vw] bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl shadow-2xl p-3 z-50 space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-primary">Memorization Loop</span>
                                    {loopConfig && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setLoopConfig(null);
                                                setShowLoopMenu(false);
                                            }}
                                            className="text-[10px] font-bold text-red-500 hover:underline cursor-pointer"
                                        >
                                            Clear
                                        </button>
                                    )}
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <label className="text-[10px] font-bold space-y-1">
                                        <span>From Verse</span>
                                        <input
                                            type="number"
                                            min={1}
                                            max={totalVersesInChapter || 176}
                                            value={loopStart}
                                            onChange={(e) => setLoopStart(Number(e.target.value) || 1)}
                                            className="w-full px-2 py-1 rounded bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-xs"
                                        />
                                    </label>
                                    <label className="text-[10px] font-bold space-y-1">
                                        <span>To Verse</span>
                                        <input
                                            type="number"
                                            min={1}
                                            max={totalVersesInChapter || 176}
                                            value={loopEnd}
                                            onChange={(e) => setLoopEnd(Number(e.target.value) || 1)}
                                            className="w-full px-2 py-1 rounded bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-xs"
                                        />
                                    </label>
                                </div>
                                <label className="block text-[10px] font-bold space-y-1">
                                    <span>Recite Pause: {reciteGapSec}s</span>
                                    <input
                                        type="range"
                                        min={0}
                                        max={8}
                                        step={1}
                                        value={reciteGapSec}
                                        onChange={(e) => setReciteGapSec(Number(e.target.value))}
                                        className="w-full accent-primary cursor-pointer"
                                    />
                                </label>
                                <button
                                    type="button"
                                    data-testid="audio-bible-apply-loop-btn"
                                    onClick={handleApplyLoop}
                                    className="w-full py-1.5 rounded-lg bg-primary text-[#121212] text-[11px] font-black uppercase tracking-wider cursor-pointer"
                                >
                                    Start Loop (v.{loopStart}–{loopEnd})
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Sleep Timer Popover */}
                    <div ref={sleepMenuRef} className="relative">
                        <button
                            type="button"
                            onClick={() => {
                                setShowSleepMenu((v) => !v);
                                setShowLoopMenu(false);
                            }}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                sleepTimerEndsAt || sleepAfterChapter
                                    ? 'bg-indigo-500/15 text-indigo-500'
                                    : 'text-light-text-secondary hover:text-primary hover:bg-light-background dark:hover:bg-dark-background'
                            }`}
                            title="Sleep Timer"
                        >
                            <Moon size={13} />
                        </button>
                        {showSleepMenu && (
                            <div className="absolute right-0 bottom-full mb-2 w-44 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl shadow-2xl p-1.5 z-50 space-y-0.5 text-xs">
                                <p className="px-2 py-1 text-[10px] font-black uppercase tracking-widest opacity-60">Sleep Timer</p>
                                {[
                                    { label: 'Off', val: null as null | number | 'chapter' },
                                    { label: 'End of Chapter', val: 'chapter' as const },
                                    { label: '15 Minutes', val: 15 },
                                    { label: '30 Minutes', val: 30 },
                                    { label: '60 Minutes', val: 60 },
                                ].map((opt) => (
                                    <button
                                        key={opt.label}
                                        type="button"
                                        onClick={() => {
                                            setSleepTimerMinutes(opt.val);
                                            setShowSleepMenu(false);
                                        }}
                                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-light-background dark:hover:bg-dark-background font-semibold cursor-pointer"
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        data-testid="audio-bible-settings-btn"
                        onClick={() => toggleSettingsModal('audio')}
                        className="p-1.5 rounded-lg text-light-text-secondary hover:text-primary hover:bg-light-background dark:hover:bg-dark-background cursor-pointer"
                        title={
                            hasAnyNeuralInstalled
                                ? 'Audio & Voices Settings'
                                : 'Upgrade to Offline Neural Voices (Piper Fast / Kokoro Studio) & Custom Pronunciations'
                        }
                    >
                        {hasAnyNeuralInstalled ? <Settings size={13} /> : <Sparkles size={13} className="text-primary" />}
                    </button>

                    <button
                        type="button"
                        data-testid="audio-bible-close-btn"
                        onClick={handleClose}
                        className="p-1.5 rounded-lg text-light-text-secondary hover:text-red-500 cursor-pointer"
                        title="Stop & Close Audio Player"
                    >
                        <X size={13} />
                    </button>
                </div>
            </div>
        </div>
    );
};
