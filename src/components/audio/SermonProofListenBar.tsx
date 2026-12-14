import React from 'react';
import { Play, Pause, SkipBack, SkipForward, X, Headphones, Loader2, Quote } from 'lucide-react';
import { useAudioBibleStore } from '@/stores/audioBibleStore';
import { audioBibleController } from '@/lib/audio/audioBibleController';

const SPEEDS = [0.75, 0.85, 0.95, 1.0, 1.15, 1.35, 1.5];

/**
 * Compact proof-listening bar displayed at the bottom of the Editor when
 * the pastor/student is listening back to their sermon or study note.
 */
export const SermonProofListenBar: React.FC = () => {
    const {
        mode,
        status,
        activeSermonSegmentIndex,
        totalSermonSegments,
        activeSermonSegmentText,
        activeSermonSegmentKind,
        estimatedPreachMinutes,
        activeEngineUsed,
        playbackRate,
        setPlaybackRate,
    } = useAudioBibleStore();

    if (mode !== 'sermon-note' || status === 'idle') return null;

    const isPlayingOrLoading = status === 'playing' || status === 'loading';

    const handleCycleSpeed = () => {
        const idx = SPEEDS.findIndex((s) => Math.abs(s - playbackRate) < 0.03);
        setPlaybackRate(SPEEDS[(idx + 1) % SPEEDS.length]);
    };

    return (
        <div
            data-testid="sermon-proof-listen-bar"
            className="border-t border-primary/30 bg-light-surface dark:bg-dark-surface px-4 py-2 flex items-center justify-between gap-3 shrink-0 shadow-md z-30"
        >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
                    {status === 'loading' ? <Loader2 size={14} className="animate-spin" /> : <Headphones size={14} />}
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-primary">
                        <span>
                            Proof-Listening · {activeSermonSegmentIndex + 1}/{totalSermonSegments}
                        </span>
                        <span className="px-1.5 py-0.2 rounded bg-primary/12 text-primary font-bold">
                            {status === 'loading'
                                ? `${activeEngineUsed === 'piper' ? 'Piper' : activeEngineUsed === 'kokoro' ? 'Kokoro' : 'OS Voice'} · Loading...`
                                : activeEngineUsed === 'piper'
                                    ? 'Piper'
                                    : activeEngineUsed === 'kokoro'
                                        ? 'Kokoro'
                                        : 'OS Voice'}
                        </span>
                        {activeSermonSegmentKind === 'scripture-quote' && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300">
                                <Quote size={9} /> Scripture Voice
                            </span>
                        )}
                        <span className="text-light-text-secondary dark:text-dark-text-secondary font-semibold normal-case">
                            Est. preach ~{estimatedPreachMinutes} min
                        </span>
                    </div>
                    <p className="text-xs text-light-text-primary dark:text-dark-text-primary truncate opacity-85">
                        {activeSermonSegmentText}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
                <button
                    type="button"
                    onClick={() => audioBibleController.prev()}
                    className="p-1.5 rounded-lg hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary hover:text-primary cursor-pointer"
                    title="Previous Section"
                >
                    <SkipBack size={14} />
                </button>
                <button
                    type="button"
                    data-testid="proof-listen-toggle-btn"
                    onClick={() => audioBibleController.togglePlayPause()}
                    className="w-8 h-8 rounded-full bg-primary text-[#121212] flex items-center justify-center hover:opacity-90 cursor-pointer"
                    title={isPlayingOrLoading ? 'Pause Proof-Listening' : 'Resume Proof-Listening'}
                >
                    {isPlayingOrLoading ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
                </button>
                <button
                    type="button"
                    onClick={() => audioBibleController.next()}
                    className="p-1.5 rounded-lg hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary hover:text-primary cursor-pointer"
                    title="Next Section"
                >
                    <SkipForward size={14} />
                </button>
                <button
                    type="button"
                    onClick={handleCycleSpeed}
                    className="px-1.5 py-1 rounded border border-light-border dark:border-dark-border text-[10px] font-mono font-bold hover:text-primary cursor-pointer"
                    title="Cycle reading speed"
                >
                    {playbackRate}x
                </button>
                <button
                    type="button"
                    data-testid="proof-listen-stop-btn"
                    onClick={() => audioBibleController.stop()}
                    className="p-1.5 rounded-lg text-light-text-secondary hover:text-red-500 cursor-pointer"
                    title="Stop Proof-Listening"
                >
                    <X size={14} />
                </button>
            </div>
        </div>
    );
};
