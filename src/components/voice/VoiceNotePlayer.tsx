import React, { useRef, useState, useEffect } from 'react';
import { Play, Pause, Volume2, Sparkles, Copy, Check } from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { AlertModal } from '@/components/ui/AlertModal';
import CircularProgress from '@mui/material/CircularProgress';
import { transcribeAudioWithWhisper } from '@/lib/voice/transcriptionService';
import { TheologicalSpeechProcessor } from '@/lib/voice/theologicalSpeechProcessor';

interface VoiceNotePlayerProps {
    audioBlob?: Blob;
    audioUrl?: string;
    noteId?: string;
    initialDuration?: number;
    existingTranscript?: string;
    onTranscriptSaved?: (transcript: string) => void;
}

export const VoiceNotePlayer: React.FC<VoiceNotePlayerProps> = ({
    audioBlob,
    audioUrl,
    initialDuration,
    existingTranscript,
    onTranscriptSaved
}) => {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(initialDuration || 0);
    const [src, setSrc] = useState<string>('');
    const [audioError, setAudioError] = useState<string | null>(null);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [copied, setCopied] = useState(false);

    // Transcription State
    const [transcriptionStatus, setTranscriptionStatus] = useState<'idle' | 'loading' | 'transcribing' | 'complete' | 'error'>('idle');
    const [transcriptionText, setTranscriptionText] = useState<string | null>(null);
    const [progressMessage, setProgressMessage] = useState<string>('');

    useEffect(() => {
        if (initialDuration && initialDuration > 0 && (!duration || !Number.isFinite(duration))) {
            setDuration(initialDuration);
        }
    }, [initialDuration]);

    useEffect(() => {
        let url = '';
        setAudioError(null);
        if (audioBlob && audioBlob.size > 0) {
            try {
                url = URL.createObjectURL(audioBlob);
                setSrc(url);
            } catch (err) {
                console.warn('[VoiceNotePlayer] Failed to create object URL:', err);
                setAudioError('Unable to load audio data.');
            }

            // High-precision audio duration decoding via Web Audio API (resolves Chromium WebM Infinity duration bug)
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            if (AudioContextClass) {
                const ctx = new AudioContextClass();
                audioBlob.arrayBuffer().then(buf => ctx.decodeAudioData(buf)).then(decoded => {
                    if (decoded && Number.isFinite(decoded.duration) && decoded.duration > 0) {
                        setDuration(decoded.duration);
                    }
                    ctx.close().catch(() => {});
                }).catch(() => {
                    ctx.close().catch(() => {});
                });
            }
        } else if (audioUrl) {
            setSrc(audioUrl);
        } else {
            setSrc('');
            setAudioError('No audio recording found.');
        }

        return () => {
            if (audioRef.current) {
                audioRef.current.pause();
            }
            if (url) URL.revokeObjectURL(url);
        };
    }, [audioBlob, audioUrl]);

    const togglePlay = () => {
        if (!audioRef.current) return;
        if (isPlaying) {
            audioRef.current.pause();
            setIsPlaying(false);
        } else {
            const playPromise = audioRef.current.play();
            if (playPromise !== undefined) {
                playPromise
                    .then(() => {
                        setIsPlaying(true);
                    })
                    .catch((err) => {
                        if (err?.name === 'AbortError') {
                            setIsPlaying(false);
                            return;
                        }
                        console.warn('[VoiceNotePlayer] Playback rejected:', err);
                        setIsPlaying(false);
                        setAudioError('Playback failed. Audio format may be unsupported on this device.');
                    });
            }
        }
    };

    const handleAudioError = () => {
        console.warn('[VoiceNotePlayer] Audio element encountered an error');
        setIsPlaying(false);
        setAudioError('Audio file could not be decoded or played.');
    };

    const handleTimeUpdate = () => {
        if (audioRef.current && Number.isFinite(audioRef.current.currentTime)) {
            setCurrentTime(audioRef.current.currentTime);
            if (audioRef.current.duration && Number.isFinite(audioRef.current.duration) && audioRef.current.duration !== Infinity && (!duration || duration <= 0)) {
                setDuration(audioRef.current.duration);
            }
        }
    };

    const handleLoadedMetadata = () => {
        if (audioRef.current && Number.isFinite(audioRef.current.duration) && audioRef.current.duration > 0 && audioRef.current.duration !== Infinity) {
            setDuration(audioRef.current.duration);
        }
    };

    const handleEnded = () => {
        setIsPlaying(false);
        setCurrentTime(0);
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
        const time = Number(e.target.value);
        if (audioRef.current && Number.isFinite(time)) {
            audioRef.current.currentTime = time;
            setCurrentTime(time);
        }
    };

    const formatTime = (time: number) => {
        if (!Number.isFinite(time) || time < 0) return '0:00';
        const mins = Math.floor(time / 60);
        const secs = Math.floor(time % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const settings = useUIStore();

    const handleCopyTranscript = () => {
        const textToCopy = transcriptionText || existingTranscript || '';
        if (!textToCopy) return;
        navigator.clipboard.writeText(textToCopy);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
    };

    const handleTranscribe = async () => {
        if (!audioBlob) {
            setIsAlertOpen(true);
            return;
        }

        setTranscriptionStatus('loading');
        setProgressMessage('Preparing on-device AI engine...');

        try {
            const rawText = await transcribeAudioWithWhisper(audioBlob, {
                tier: settings.transcriptionTier,
                highAccuracy: settings.transcriptionTier !== 'bundled-tiny',
                onProgress: (p) => {
                    if (p.status === 'downloading') {
                        setTranscriptionStatus('loading');
                        setProgressMessage(p.message || 'Downloading model weights...');
                    } else if (p.status === 'loading') {
                        setTranscriptionStatus('loading');
                        setProgressMessage(p.message || 'Initializing model...');
                    } else if (p.status === 'transcribing') {
                        setTranscriptionStatus('transcribing');
                        setProgressMessage(p.message || 'Transcribing with AI acceleration...');
                    }
                }
            });

            const text = TheologicalSpeechProcessor.processTranscript(rawText);
            setTranscriptionStatus('complete');
            setTranscriptionText(text);

            if (onTranscriptSaved && text) {
                onTranscriptSaved(text);
            }
        } catch (err: any) {
            console.error('[VoiceNotePlayer] Transcription error:', err);
            setTranscriptionStatus('error');
            setTranscriptionText(`Transcription failed: ${err.message || 'Unknown error'}`);
        }
    };

    if (!src || audioError) {
        return (
            <div className="w-full p-4 bg-light-background/40 dark:bg-dark-background/20 backdrop-blur-sm border border-light-border dark:border-dark-border/20 rounded-2xl flex items-center justify-between gap-3 text-xs text-light-text-secondary dark:text-dark-text-secondary">
                <div className="flex items-center gap-2">
                    <Volume2 size={16} className="text-amber-500 shrink-0" />
                    <span>{audioError || 'No audio source available.'}</span>
                </div>
                {existingTranscript && (
                    <button
                        type="button"
                        onClick={handleCopyTranscript}
                        className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-primary hover:underline cursor-pointer"
                    >
                        {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                        <span>{copied ? 'Copied' : 'Copy Transcript'}</span>
                    </button>
                )}
            </div>
        );
    }

    const effectiveDuration = Number.isFinite(duration) && duration > 0 ? duration : (initialDuration || 0);

    return (
        <div className="w-full flex flex-col bg-light-background/40 dark:bg-dark-background/20 backdrop-blur-sm border border-light-border dark:border-dark-border/20 rounded-2xl overflow-hidden shadow-sm">
            <div className="p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-center gap-3 sm:gap-5 select-none">
                <audio
                    ref={audioRef}
                    src={src}
                    onTimeUpdate={handleTimeUpdate}
                    onLoadedMetadata={handleLoadedMetadata}
                    onEnded={handleEnded}
                    onError={handleAudioError}
                    className="hidden"
                />

                <button
                    onClick={togglePlay}
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-primary text-white flex items-center justify-center shadow-lg shrink-0 hover:opacity-90 transition-opacity"
                    aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
                >
                    {isPlaying ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
                </button>

                <div className="flex-1 min-w-[140px] flex flex-col justify-center gap-1.5">
                    <div className="flex items-center justify-between gap-3 text-[10px] font-black text-light-text-secondary dark:text-dark-text-secondary uppercase tracking-wider opacity-60">
                        <span>{formatTime(currentTime)}</span>
                        <span>{formatTime(effectiveDuration)}</span>
                    </div>
                    <div className="relative group flex items-center h-4">
                        <input
                            type="range"
                            min="0"
                            max={effectiveDuration > 0 ? effectiveDuration : 100}
                            step="0.1"
                            value={currentTime}
                            onChange={handleSeek}
                            disabled={effectiveDuration <= 0}
                            className="w-full h-1 bg-gray-200 dark:bg-gray-800 rounded-lg appearance-none cursor-pointer accent-primary group-hover:h-1.5 transition-all"
                        />
                    </div>
                </div>

                <div className="flex items-center gap-2 sm:gap-2.5 ml-auto sm:ml-0 shrink-0 flex-wrap justify-end">
                    <button
                        type="button"
                        data-testid="voice-player-engine-btn"
                        onClick={() => settings.toggleSettingsModal('audio')}
                        className="px-2 py-1 rounded-full text-[9px] font-black uppercase tracking-wider bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20 hover:bg-indigo-500/20 transition-colors cursor-pointer whitespace-nowrap"
                        title="Active offline transcription AI engine — click to switch or upgrade in Settings"
                    >
                        {settings.transcriptionTier === 'whisper-small-global'
                            ? 'Global Accents AI'
                            : settings.transcriptionTier === 'moonshine-fast'
                                ? 'Moonshine Fast AI'
                                : 'Bundled Tiny AI'}
                    </button>
                    {existingTranscript && (
                        <button
                            type="button"
                            onClick={handleCopyTranscript}
                            className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary hover:text-primary px-2.5 py-1.5 rounded-full transition-all border border-light-border dark:border-dark-border"
                            title="Copy raw transcript"
                        >
                            {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                            <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>
                    )}
                    {transcriptionStatus !== 'loading' && transcriptionStatus !== 'transcribing' && (
                        <button
                            type="button"
                            data-testid="voice-retranscribe-btn"
                            onClick={handleTranscribe}
                            className="group flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-primary bg-primary/5 hover:bg-primary hover:text-white px-3 sm:px-4 py-1.5 sm:py-2 rounded-full transition-all border border-primary/20 whitespace-nowrap cursor-pointer"
                        >
                            <Sparkles size={13} className="group-hover:animate-pulse shrink-0" />
                            <span>{existingTranscript || transcriptionText ? 'Re-transcribe' : 'Transcribe'}</span>
                        </button>
                    )}
                    <Volume2 size={18} className="text-light-text-disabled hidden sm:block shrink-0" />
                </div>
            </div>

            {(transcriptionStatus === 'loading' || transcriptionStatus === 'transcribing' || transcriptionStatus === 'error') && (
                <div className="px-5 pb-4 pt-2 border-t border-light-border/30 dark:border-dark-border/10 bg-white/50 dark:bg-black/10">
                    {transcriptionStatus === 'loading' || transcriptionStatus === 'transcribing' ? (
                        <div className="flex items-center gap-3 text-xs font-bold text-light-text-secondary dark:text-dark-text-secondary">
                            <div className="p-1.5 bg-primary/10 rounded-lg">
                                <CircularProgress size={12} thickness={6} className="text-primary" />
                            </div>
                            <span className="uppercase tracking-widest opacity-70">{progressMessage}</span>
                        </div>
                    ) : (
                        <div className="p-3 bg-red-50 dark:bg-red-900/10 text-red-500 text-xs font-bold rounded-xl border border-red-500/20">
                            {transcriptionText}
                        </div>
                    )}
                </div>
            )}

            <AlertModal
                isOpen={isAlertOpen}
                title="Transcription Error"
                message="This note doesn't have local audio data securely stored for transcription."
                type="error"
                onClose={() => setIsAlertOpen(false)}
            />
        </div>
    );
};
