import React, { useState, useRef, useEffect } from 'react';
import { Mic, Square, Trash2, Pause, Play, CheckCircle, X as CloseIcon, Sparkles } from 'lucide-react';
import { AlertModal } from '@/components/ui/AlertModal';
import { getSupportedAudioMimeType, type AudioMimeInfo } from '@/lib/voice/audioMime';
import { streamingTranscriber, downsampleTo16k } from '@/lib/voice/streamingTranscriptionService';
import { AdaptiveVadUtteranceBuffer, type VadFlushChunk } from '@/lib/voice/adaptiveVadBuffer';
import { TheologicalSpeechProcessor } from '@/lib/voice/theologicalSpeechProcessor';
import { useUIStore } from '@/stores/uiStore';

interface VoiceRecorderProps {
    onSave: (audioBlob: Blob, duration: number, transcript: string) => void;
    onCancel: () => void;
    isModal?: boolean;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ onSave, onCancel, isModal = false }) => {
    const transcriptionTier = useUIStore((s) => s.transcriptionTier);
    const useBrowserSpeechDictation = useUIStore((s) => s.useBrowserSpeechDictation);
    const [status, setStatus] = useState<'idle' | 'recording' | 'paused' | 'review'>('idle');
    const [duration, setDuration] = useState(0);
    const [audioLevel, setAudioLevel] = useState(0);
    const [transcript, setTranscript] = useState('');
    const [interimTranscript, setInterimTranscript] = useState('');
    const [stream, setStream] = useState<MediaStream | null>(null);
    const [isAlertOpen, setIsAlertOpen] = useState(false);
    const [alertMessage, setAlertMessage] = useState('');
    const transcriptContainerRef = useRef<HTMLDivElement>(null);

    // Auto-scroll live transcript container as text flows in
    useEffect(() => {
        if (transcriptContainerRef.current) {
            transcriptContainerRef.current.scrollTop = transcriptContainerRef.current.scrollHeight;
        }
    }, [transcript, interimTranscript]);
    const [engineType, setEngineTypeState] = useState<'cloud-web' | 'local-whisper'>('local-whisper');
    // Ref mirror so long-lived audio callbacks never read a stale engine value
    const engineTypeRef = useRef<'cloud-web' | 'local-whisper'>('local-whisper');
    const setEngineType = (value: 'cloud-web' | 'local-whisper') => {
        engineTypeRef.current = value;
        setEngineTypeState(value);
    };

    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recognitionRef = useRef<any>(null);
    const transcriptRef = useRef<string>('');
    const chunksRef = useRef<Blob[]>([]);
    const timerRef = useRef<number | null>(null);
    const startTimeRef = useRef<number>(0);
    const pausedTimeRef = useRef<number>(0);
    const audioContextRef = useRef<AudioContext | null>(null);
    const analyserRef = useRef<AnalyserNode | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
    const animationFrameRef = useRef<number | null>(null);
    const isRecordingRef = useRef<boolean>(false);
    const selectedMimeRef = useRef<AudioMimeInfo>({ mimeType: 'audio/webm', extension: 'webm' });
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    // Adaptive VAD utterance buffer & pending promise tracker (zero mid-word slicing, zero lost tail!)
    const vadBufferRef = useRef<AdaptiveVadUtteranceBuffer | null>(null);
    const pendingJobsRef = useRef<Set<Promise<void>>>(new Set());

    // Pre-warm user's selected on-device transcription model on mount
    useEffect(() => {
        streamingTranscriber.prewarm(useUIStore.getState().transcriptionTier);
        return () => {
            if (stream) {
                stream.getTracks().forEach(track => track.stop());
            }
        };
    }, [stream]);

    // Resource cleanup on unmount
    useEffect(() => {
        return () => {
            isRecordingRef.current = false;
            if (timerRef.current) {
                clearInterval(timerRef.current);
            }
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
            }
            if (scriptProcessorRef.current) {
                scriptProcessorRef.current.disconnect();
                scriptProcessorRef.current = null;
            }
            if (audioContextRef.current) {
                audioContextRef.current.close().catch(() => {});
            }
            if (recognitionRef.current) {
                try {
                    recognitionRef.current.abort();
                } catch {}
            }
        };
    }, []);

    // Canvas audio visualizer rendering & acoustic resonance energy calculation
    const renderVisualizer = () => {
        if (!analyserRef.current || !isRecordingRef.current) return;

        const bufferLength = analyserRef.current.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyserRef.current.getByteFrequencyData(dataArray);

        let sumEnergy = 0;
        for (let i = 0; i < bufferLength; i++) {
            sumEnergy += dataArray[i];
        }
        const avgEnergy = sumEnergy / bufferLength;
        const normalizedVol = Math.min(1, Math.max(0, (avgEnergy - 8) / 60));
        setAudioLevel(normalizedVol);

        if (canvasRef.current) {
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                const width = canvas.width;
                const height = canvas.height;
                ctx.clearRect(0, 0, width, height);

                const numBars = 24;
                const barSpacing = 3;
                const totalSpacing = barSpacing * (numBars - 1);
                const barWidth = Math.max(2, (width - totalSpacing) / numBars);

                for (let i = 0; i < numBars; i++) {
                    const dataIndex = Math.floor((i / numBars) * (bufferLength / 2));
                    const rawValue = dataArray[dataIndex] || 0;
                    const normalized = rawValue / 255;
                    const barHeight = Math.max(3, normalized * (height - 4));

                    const x = i * (barWidth + barSpacing);
                    const y = (height - barHeight) / 2;

                    ctx.fillStyle = '#C5A059';
                    ctx.beginPath();
                    ctx.roundRect(x, y, barWidth, barHeight, 2);
                    ctx.fill();
                }
            }
        }

        if (isRecordingRef.current) {
            animationFrameRef.current = requestAnimationFrame(renderVisualizer);
        }
    };

    // Watch status transitions to ensure visualizer loop is immediately running
    useEffect(() => {
        if (status === 'recording' && analyserRef.current && !animationFrameRef.current) {
            renderVisualizer();
        }
    }, [status]);

    // Live on-device transcription dispatch for complete VAD utterances
    const dispatchVadChunk = (chunk: VadFlushChunk, inputRate: number): Promise<void> => {
        const pcm16k = downsampleTo16k(chunk.samples, inputRate);
        const tier = useUIStore.getState().transcriptionTier;
        const job = streamingTranscriber
            .transcribeChunk(pcm16k, tier)
            .then((partial) => {
                if (partial && partial.trim().length > 0) {
                    const cleanPartial = TheologicalSpeechProcessor.processTranscript(partial, transcriptRef.current, {
                        allowOverlapDedupe: chunk.isOverlapSplit,
                    });
                    if (cleanPartial.trim().length > 0) {
                        transcriptRef.current = transcriptRef.current
                            ? `${transcriptRef.current} ${cleanPartial.trim()}`
                            : cleanPartial.trim();
                        setTranscript(transcriptRef.current);
                        setInterimTranscript('');
                    }
                }
            })
            .catch((e) => {
                console.warn('[VoiceRecorder] Streaming transcription utterance error:', e);
            })
            .finally(() => {
                pendingJobsRef.current.delete(job);
            });
        pendingJobsRef.current.add(job);
        return job;
    };

    const startRecording = async () => {
        let acquiredStream: MediaStream | null = null;
        let acquiredAudioCtx: AudioContext | null = null;
        try {
            const audioStream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true, // Filters laptop fan/AC hum so VAD detects pauses immediately!
                    autoGainControl: true,
                }
            });
            acquiredStream = audioStream;
            setStream(audioStream);

            // Web Audio setup for audio visualizer & live PCM audio tap
            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            const audioContext = new AudioContextClass();
            acquiredAudioCtx = audioContext;
            if (audioContext.state === 'suspended') {
                await audioContext.resume();
            }
            const analyser = audioContext.createAnalyser();
            const source = audioContext.createMediaStreamSource(audioStream);

            analyser.fftSize = 128;
            analyser.smoothingTimeConstant = 0.7;
            source.connect(analyser);

            audioContextRef.current = audioContext;
            analyserRef.current = analyser;

            // Setup Adaptive VAD PCM tap (flushes cleanly on natural pauses, zero mid-word slicing!)
            const scriptProcessor = audioContext.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current = scriptProcessor;
            vadBufferRef.current = new AdaptiveVadUtteranceBuffer(audioContext.sampleRate);

            scriptProcessor.onaudioprocess = (e) => {
                if (!isRecordingRef.current || !vadBufferRef.current) return;
                // When Online Live Speech is actively handling live text, skip redundant offline chunk jobs!
                if (engineTypeRef.current === 'cloud-web') return;
                const channelData = e.inputBuffer.getChannelData(0);
                const { readyChunk } = vadBufferRef.current.pushFrame(channelData);
                if (readyChunk) {
                    void dispatchVadChunk(readyChunk, audioContext.sampleRate);
                }
            };

            source.connect(scriptProcessor);
            // Route through a muted gain node so audio processing events fire without echoing mic input through speakers
            const muteGain = audioContext.createGain();
            muteGain.gain.setValueAtTime(0, audioContext.currentTime);
            scriptProcessor.connect(muteGain);
            muteGain.connect(audioContext.destination);

            // Negotiate best supported container for recording the final audio file
            const mimeInfo = getSupportedAudioMimeType();
            selectedMimeRef.current = mimeInfo;

            let mediaRecorder: MediaRecorder;
            if (mimeInfo.mimeType) {
                try {
                    mediaRecorder = new MediaRecorder(audioStream, { mimeType: mimeInfo.mimeType });
                } catch {
                    mediaRecorder = new MediaRecorder(audioStream);
                }
            } else {
                mediaRecorder = new MediaRecorder(audioStream);
            }

            mediaRecorderRef.current = mediaRecorder;
            chunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data && e.data.size > 0) {
                    chunksRef.current.push(e.data);
                }
            };

            mediaRecorder.start(250);
            isRecordingRef.current = true;
            setStatus('recording');

            // Respect optional Online Browser/OS Speech toggle when online (while STILL recording full offline audio!),
            // with instant automatic fallback to on-device Adaptive VAD + Whisper/Moonshine if offline or unsupported.
            const uiState = useUIStore.getState();
            const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            const tryOnlineSpeech = Boolean(
                uiState.useBrowserSpeechDictation &&
                typeof navigator !== 'undefined' &&
                navigator.onLine &&
                SpeechRec
            );

            let startedOnlineSpeech = false;
            if (tryOnlineSpeech) {
                try {
                    const rec = new SpeechRec();
                    rec.continuous = true;
                    rec.interimResults = true;
                    rec.lang = navigator.language || 'en-US';
                    rec.onresult = (ev: any) => {
                        let interim = '';
                        for (let i = ev.resultIndex; i < ev.results.length; i++) {
                            const txt = String(ev.results[i][0]?.transcript || '');
                            if (ev.results[i].isFinal) {
                                const cleaned = TheologicalSpeechProcessor.processTranscript(txt, transcriptRef.current, {
                                    allowOverlapDedupe: false,
                                });
                                if (cleaned.trim()) {
                                    transcriptRef.current = transcriptRef.current
                                        ? `${transcriptRef.current} ${cleaned.trim()}`
                                        : cleaned.trim();
                                    setTranscript(transcriptRef.current);
                                }
                            } else {
                                interim += txt;
                            }
                        }
                        setInterimTranscript(interim.trim());
                    };
                    rec.onerror = (ev: any) => {
                        if (ev?.error === 'no-speech' || ev?.error === 'aborted') return;
                        console.warn('[VoiceRecorder] Browser Speech fallback to offline AI:', ev?.error);
                        try { rec.stop(); } catch {}
                        recognitionRef.current = null;
                        setEngineType('local-whisper');
                        engineTypeRef.current = 'local-whisper';
                    };
                    rec.onend = () => {
                        if (isRecordingRef.current && recognitionRef.current === rec && engineTypeRef.current === 'cloud-web') {
                            try { rec.start(); } catch {}
                        }
                    };
                    rec.start();
                    recognitionRef.current = rec;
                    setEngineType('cloud-web');
                    engineTypeRef.current = 'cloud-web';
                    startedOnlineSpeech = true;
                } catch {
                    recognitionRef.current = null;
                }
            }

            if (!startedOnlineSpeech) {
                setEngineType('local-whisper');
                engineTypeRef.current = 'local-whisper';
            }

            renderVisualizer();

            // Start timer
            startTimeRef.current = Date.now();
            pausedTimeRef.current = 0;
            timerRef.current = window.setInterval(() => {
                setDuration(Math.floor((Date.now() - startTimeRef.current - pausedTimeRef.current) / 1000));
            }, 1000);

        } catch (err) {
            if (scriptProcessorRef.current) {
                try { scriptProcessorRef.current.disconnect(); } catch {}
                scriptProcessorRef.current = null;
            }
            if (acquiredAudioCtx) {
                acquiredAudioCtx.close().catch(() => {});
                if (audioContextRef.current === acquiredAudioCtx) audioContextRef.current = null;
            }
            if (acquiredStream) {
                acquiredStream.getTracks().forEach((track) => track.stop());
                setStream(null);
            }
            console.error('[VoiceRecorder] Error accessing microphone:', err);
            setAlertMessage('Could not access microphone. Please allow microphone permissions in your system settings.');
            setIsAlertOpen(true);
        }
    };

    const pauseRecording = () => {
        if (mediaRecorderRef.current && status === 'recording') {
            isRecordingRef.current = false;
            mediaRecorderRef.current.pause();
            setStatus('paused');

            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
                animationFrameRef.current = null;
            }

            if (timerRef.current) {
                clearInterval(timerRef.current);
                timerRef.current = null;
            }

            pausedTimeRef.current = Date.now() - startTimeRef.current;

            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch {}
            }
        }
    };

    const resumeRecording = () => {
        if (mediaRecorderRef.current && status === 'paused') {
            isRecordingRef.current = true;
            mediaRecorderRef.current.resume();
            setStatus('recording');

            renderVisualizer();

            const pauseDuration = pausedTimeRef.current;
            startTimeRef.current = Date.now() - pauseDuration;
            pausedTimeRef.current = 0;

            timerRef.current = window.setInterval(() => {
                setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000));
            }, 1000);

            if (recognitionRef.current && engineType === 'cloud-web') {
                try {
                    recognitionRef.current.start();
                } catch {}
            }
        }
    };

    const stopRecordingAsync = (discard = false): Promise<Blob> => {
        return new Promise((resolve) => {
            isRecordingRef.current = false;

            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current);
                animationFrameRef.current = null;
            }

            if (timerRef.current) {
                clearInterval(timerRef.current);
                timerRef.current = null;
            }

            if (scriptProcessorRef.current) {
                scriptProcessorRef.current.disconnect();
                scriptProcessorRef.current = null;
            }

            if (recognitionRef.current) {
                try {
                    recognitionRef.current.stop();
                } catch {}
                recognitionRef.current = null;
            }

            if (!discard) {
                // Flush & AWAIT trailing speech utterance so final words on Stop/Save are NEVER chopped off!
                const inputRate = audioContextRef.current?.sampleRate || 16000;
                const trailing = vadBufferRef.current?.flushRemaining() || null;
                if (trailing) {
                    void dispatchVadChunk(trailing, inputRate);
                }
            } else {
                vadBufferRef.current?.reset();
            }

            const recorder = mediaRecorderRef.current;
            const mimeType = selectedMimeRef.current?.mimeType || 'audio/webm';

            const finish = async () => {
                if (!discard && pendingJobsRef.current.size > 0) {
                    await Promise.allSettled(Array.from(pendingJobsRef.current));
                }
                if (audioContextRef.current) {
                    audioContextRef.current.close().catch(() => {});
                    audioContextRef.current = null;
                }
                if (stream) {
                    stream.getTracks().forEach(track => track.stop());
                    setStream(null);
                }
                const blob = discard ? new Blob([], { type: mimeType }) : new Blob(chunksRef.current, { type: mimeType });
                resolve(blob);
            };

            if (recorder && recorder.state !== 'inactive') {
                recorder.onstop = () => {
                    void finish();
                };
                try {
                    recorder.stop();
                } catch {
                    void finish();
                }
            } else {
                void finish();
            }
        });
    };

    const stopRecording = () => {
        stopRecordingAsync().then(() => {
            setStatus('review');
        });
    };

    const handleSave = async () => {
        const blob = await stopRecordingAsync();
        setStatus('review');

        if (!blob || blob.size === 0) {
            setAlertMessage('No audio was captured. Please check your microphone and try recording again.');
            setIsAlertOpen(true);
            return;
        }

        onSave(blob, duration, transcriptRef.current);

        setStatus('idle');
        setDuration(0);
        setTranscript('');
        setAudioLevel(0);
        setInterimTranscript('');
        transcriptRef.current = '';
        chunksRef.current = [];
        vadBufferRef.current?.reset();
        startTimeRef.current = 0;
        pausedTimeRef.current = 0;
    };

    const handleCancel = () => {
        isRecordingRef.current = false;
        if (status === 'recording' || status === 'paused') {
            void stopRecordingAsync(true);
        }

        setStatus('idle');
        setDuration(0);
        setTranscript('');
        setInterimTranscript('');
        transcriptRef.current = '';
        chunksRef.current = [];

        onCancel();
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="relative flex flex-col items-center justify-center p-3.5 sm:p-4 bg-light-surface dark:bg-dark-surface rounded-2xl border border-light-border dark:border-dark-border shadow-sm w-full mx-auto select-none overflow-hidden">
            {/* Modal Exit Button (Only when used inside a modal or during review) */}
            {(isModal || status === 'review') && (
                <button
                    onClick={handleCancel}
                    className="absolute top-3 right-3 p-1.5 hover:bg-light-sidebar dark:hover:bg-dark-sidebar rounded-full transition-colors text-light-text-secondary hover:text-light-text-primary cursor-pointer"
                    title="Close"
                >
                    <CloseIcon size={16} />
                </button>
            )}

            {/* Status & Central Mic Display */}
            <div className="flex flex-col items-center justify-center mb-2.5">
                <div className="relative flex items-center justify-center mb-2">
                    {status === 'recording' && (
                        <>
                            {/* Voice-reactive acoustic halo ring */}
                            <div
                                className="absolute rounded-full bg-red-500/20 pointer-events-none transition-transform duration-75 ease-out"
                                style={{
                                    width: '100%',
                                    height: '100%',
                                    transform: `scale(${1.25 + audioLevel * 0.5})`,
                                    opacity: Math.max(0.25, audioLevel * 0.85),
                                }}
                            />
                            <div
                                className="absolute rounded-full border border-red-500/40 pointer-events-none transition-transform duration-75 ease-out"
                                style={{
                                    width: '100%',
                                    height: '100%',
                                    transform: `scale(${1.08 + audioLevel * 0.28})`,
                                }}
                            />
                        </>
                    )}
                    <button
                        type="button"
                        onClick={status === 'idle' ? startRecording : undefined}
                        style={status === 'recording' ? { transform: `scale(${1 + audioLevel * 0.12})` } : undefined}
                        className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-all duration-75 ${
                            status === 'recording'
                                ? 'bg-red-500/10 text-red-500 ring-4 ring-red-500/20 shadow-lg shadow-red-500/20'
                                : status === 'paused'
                                    ? 'bg-amber-500/10 text-amber-500 ring-4 ring-amber-500/20'
                                    : status === 'idle'
                                        ? 'bg-primary/10 text-primary hover:bg-primary/20 cursor-pointer active:scale-95'
                                        : 'bg-emerald-500/10 text-emerald-500'
                        }`}
                        aria-label={
                            status === 'recording' ? 'Recording in progress' :
                            status === 'paused' ? 'Recording paused' :
                            status === 'review' ? 'Recording completed' :
                            'Start voice recording'
                        }
                    >
                        {status === 'recording' ? (
                            <div className="relative flex items-center justify-center">
                                <span className="absolute w-4 h-4 rounded-full bg-red-500 animate-ping opacity-60" />
                                <Mic size={24} className="relative z-10 shrink-0 text-red-500" />
                            </div>
                        ) : status === 'paused' ? (
                            <Pause size={24} className="shrink-0" />
                        ) : status === 'review' ? (
                            <CheckCircle size={24} className="shrink-0" />
                        ) : (
                            <Mic size={24} className="shrink-0" />
                        )}
                    </button>
                </div>

                {/* Status Badge */}
                <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${
                        status === 'recording' ? 'bg-red-500 animate-pulse' :
                        status === 'paused' ? 'bg-amber-500' :
                        status === 'review' ? 'bg-emerald-500' :
                        'bg-light-text-disabled'
                    }`} />
                    <span className="text-[10px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                        {status === 'idle' ? 'Ready to Record' :
                         status === 'recording' ? 'Recording...' :
                         status === 'paused' ? 'Paused' : 'Recording Complete'}
                    </span>
                </div>
                {/* Active Speech Engine Pill + 1-Click Switcher */}
                <button
                    type="button"
                    data-testid="voice-recorder-engine-btn"
                    onClick={() => useUIStore.getState().toggleSettingsModal('audio')}
                    className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 text-[10px] font-bold hover:bg-indigo-500/20 transition-colors cursor-pointer"
                    title="Switch or download upgraded offline accent models (Moonshine Fast / Whisper Small Global)"
                >
                    <Sparkles size={10} />
                    <span>
                        {useBrowserSpeechDictation && typeof navigator !== 'undefined' && navigator.onLine
                            ? 'Online Live Speech'
                            : transcriptionTier === 'whisper-small-global'
                                ? 'Global Accents AI'
                                : transcriptionTier === 'moonshine-fast'
                                    ? 'Moonshine Fast AI'
                                    : 'Bundled Tiny AI · Upgrade'}
                    </span>
                </button>
            </div>

            {/* Timer Display */}
            <div className="text-2xl sm:text-3xl font-mono font-bold text-light-text-primary dark:text-dark-text-primary tracking-tight mb-2">
                {formatTime(duration)}
            </div>

            {/* Real-time Audio Visualizer Canvas */}
            <div className={`w-full h-7 mb-2.5 flex items-center justify-center px-1 transition-opacity duration-150 ${(status === 'recording' || status === 'paused') ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
                <canvas
                    ref={canvasRef}
                    width={220}
                    height={28}
                    className="w-full h-full max-w-[220px]"
                />
            </div>

            {/* Live Streaming Transcript View */}
            {(transcript || interimTranscript) ? (
                <div
                    ref={transcriptContainerRef}
                    className="w-full bg-light-background dark:bg-dark-background/60 rounded-xl p-2.5 mb-3 border border-light-border dark:border-dark-border max-h-28 overflow-y-auto custom-scrollbar text-left"
                >
                    <div className="flex items-center justify-between gap-1 mb-1 opacity-80">
                        <div className="flex items-center gap-1.5">
                            <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse shrink-0" />
                            <span className="text-[9px] font-black uppercase tracking-wider text-primary">Live Transcription</span>
                        </div>
                        <span className="text-[8px] font-bold uppercase tracking-wider text-light-text-disabled">
                            {engineType === 'cloud-web' ? 'Online Live Speech' : 'On-Device AI'}
                        </span>
                    </div>
                    <p className="text-xs leading-relaxed text-light-text-primary dark:text-dark-text-primary font-medium">
                        {transcript}
                        <span className="text-primary opacity-70 italic ml-1">{interimTranscript}</span>
                    </p>
                </div>
            ) : status === 'recording' ? (
                <div className="w-full flex items-center gap-2 p-2 mb-3 bg-primary/5 rounded-xl border border-primary/20 text-light-text-secondary dark:text-dark-text-secondary text-left">
                    <Sparkles size={13} className="text-primary shrink-0 animate-pulse" />
                    <p className="text-[10px] leading-relaxed">
                        <strong className="text-primary font-semibold">On-Device AI Engine:</strong> Transcribing your voice in real-time as you speak.
                    </p>
                </div>
            ) : null}

            {/* Action Buttons Toolbar */}
            <div className="w-full flex flex-col gap-2">
                {status === 'idle' ? (
                    <button
                        onClick={startRecording}
                        className="w-full py-2.5 px-4 bg-primary text-[#121212] font-black text-xs uppercase tracking-wider rounded-xl shadow-md shadow-primary/20 hover:bg-primary-hover active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <Mic size={15} className="shrink-0" />
                        <span>Start Recording</span>
                    </button>
                ) : status === 'recording' ? (
                    <div className="flex items-center gap-2 w-full">
                        <button
                            onClick={pauseRecording}
                            className="flex-1 py-2 px-2 bg-light-background dark:bg-dark-background/60 hover:bg-light-sidebar dark:hover:bg-dark-sidebar border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 active:scale-95 min-w-0 cursor-pointer"
                        >
                            <Pause size={14} className="shrink-0 text-amber-500" />
                            <span className="truncate">Pause</span>
                        </button>
                        <button
                            onClick={stopRecording}
                            className="flex-1 py-2 px-2 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-95 min-w-0 cursor-pointer"
                        >
                            <Square size={13} className="shrink-0 fill-current" />
                            <span className="truncate">Stop</span>
                        </button>
                    </div>
                ) : status === 'paused' ? (
                    <div className="flex items-center gap-2 w-full">
                        <button
                            onClick={resumeRecording}
                            className="flex-1 py-2 px-2 bg-primary hover:bg-primary-hover active:scale-95 text-[#121212] font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 min-w-0 cursor-pointer"
                        >
                            <Play size={14} className="shrink-0 fill-current" />
                            <span className="truncate">Resume</span>
                        </button>
                        <button
                            onClick={stopRecording}
                            className="flex-1 py-2 px-2 bg-red-600 hover:bg-red-700 active:bg-red-800 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 active:scale-95 min-w-0 cursor-pointer"
                        >
                            <Square size={13} className="shrink-0 fill-current" />
                            <span className="truncate">Stop</span>
                        </button>
                    </div>
                ) : (
                    <div className="flex flex-col gap-2 w-full">
                        <button
                            onClick={handleSave}
                            className="w-full py-2.5 px-4 bg-primary text-[#121212] font-black text-xs uppercase tracking-wider rounded-xl shadow-md hover:bg-primary-hover active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                            <CheckCircle size={15} className="shrink-0" />
                            <span>Save Note</span>
                        </button>
                        <button
                            onClick={handleCancel}
                            className="w-full py-2 px-3 border border-light-border dark:border-dark-border text-light-text-secondary hover:text-red-500 hover:bg-red-500/10 font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                        >
                            <Trash2 size={14} className="shrink-0" />
                            <span>Discard</span>
                        </button>
                    </div>
                )}
            </div>

            <AlertModal
                isOpen={isAlertOpen}
                title="Microphone Error"
                message={alertMessage}
                type="error"
                onClose={() => {
                    setIsAlertOpen(false);
                    onCancel();
                }}
            />
        </div>
    );
};
