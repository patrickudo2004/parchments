import { Editor } from '@tiptap/react';
import { streamingTranscriber, downsampleTo16k, type TranscriptionTier } from '@/lib/voice/streamingTranscriptionService';
import { AdaptiveVadUtteranceBuffer, type VadFlushChunk } from '@/lib/voice/adaptiveVadBuffer';
import { TheologicalSpeechProcessor } from '@/lib/voice/theologicalSpeechProcessor';
import { useUIStore } from '@/stores/uiStore';

type DictationStatusListener = (isDictating: boolean, error?: string) => void;
type AudioLevelListener = (level: number) => void;
type DictationActivityListener = (activity: {
    phase: 'idle' | 'listening' | 'transcribing';
    interimText: string;
    engineLabel: string;
}) => void;

/**
 * Inline Editor Dictation Service:
 * - Uses Adaptive Noise-Floor VAD Utterance Buffering (flushes cleanly on natural pauses
 *   instead of chopping words mid-syllable every 2.2s, and never silently drops quiet mics!).
 * - Respects the user's selected 3-Tier Offline AI Engine (Bundled Tiny + Prompt, Moonshine Fast,
 *   or Whisper Small Multilingual) — plus optional Browser/OS Online Speech when enabled & online.
 * - Awaits all pending utterances + trailing speech on Stop so final words are NEVER cut off!
 */
class InlineDictationService {
    private isDictating = false;
    private listeners: Set<DictationStatusListener> = new Set();
    private audioLevelListeners: Set<AudioLevelListener> = new Set();
    private activityListeners: Set<DictationActivityListener> = new Set();
    private currentPhase: 'idle' | 'listening' | 'transcribing' = 'idle';
    private currentInterim = '';
    private currentEngineLabel = '';
    private activeEditor: Editor | null = null;
    private mediaStream: MediaStream | null = null;
    private audioContext: AudioContext | null = null;
    private scriptProcessor: ScriptProcessorNode | null = null;
    private vadBuffer: AdaptiveVadUtteranceBuffer | null = null;
    private speechRecognition: any = null;
    private browserSpeechEndResolver: (() => void) | null = null;
    private browserSpeechGotFinalOnStop = false;
    private startSeq = 0;
    private pendingTranscriptions: Set<Promise<void>> = new Set();
    private lastTranscribedText = '';
    private activeTier: TranscriptionTier = 'bundled-tiny';

    public isSupported(): boolean {
        return (
            typeof window !== 'undefined' &&
            Boolean(navigator?.mediaDevices?.getUserMedia) &&
            Boolean(window.AudioContext || (window as any).webkitAudioContext)
        );
    }

    public subscribe(listener: DictationStatusListener): () => void {
        this.listeners.add(listener);
        listener(this.isDictating);
        return () => this.listeners.delete(listener);
    }

    public subscribeAudioLevel(listener: AudioLevelListener): () => void {
        this.audioLevelListeners.add(listener);
        return () => this.audioLevelListeners.delete(listener);
    }

    public subscribeActivity(listener: DictationActivityListener): () => void {
        this.activityListeners.add(listener);
        listener({
            phase: this.currentPhase,
            interimText: this.currentInterim,
            engineLabel: this.currentEngineLabel,
        });
        return () => this.activityListeners.delete(listener);
    }

    private emitActivity(phase: 'idle' | 'listening' | 'transcribing', interimText = '', engineLabel?: string) {
        this.currentPhase = phase;
        this.currentInterim = interimText;
        if (engineLabel !== undefined) this.currentEngineLabel = engineLabel;
        const payload = {
            phase: this.currentPhase,
            interimText: this.currentInterim,
            engineLabel: this.currentEngineLabel,
        };
        this.activityListeners.forEach((cb) => cb(payload));
    }

    private notify(isDictating: boolean, error?: string): void {
        this.isDictating = isDictating;
        this.listeners.forEach((cb) => cb(isDictating, error));
        if (!isDictating) {
            this.notifyAudioLevel(0);
            this.emitActivity('idle', '');
        }
    }

    private notifyAudioLevel(level: number): void {
        this.audioLevelListeners.forEach((cb) => cb(level));
    }

    private insertProcessedText(rawText: string, isOverlapSplit: boolean) {
        if (!rawText || !rawText.trim() || !this.activeEditor || this.activeEditor.isDestroyed) return;
        const processed = TheologicalSpeechProcessor.processTranscript(rawText, this.lastTranscribedText, {
            allowOverlapDedupe: isOverlapSplit,
        });
        if (processed.trim().length > 0) {
            this.lastTranscribedText = `${this.lastTranscribedText} ${processed}`.slice(-240);
            this.activeEditor.commands.insertContent(`${processed.trim()} `);
        }
    }

    private startBrowserSpeechMode(editor: Editor): boolean {
        const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SpeechRec) return false;

        try {
            const rec = new SpeechRec();
            rec.continuous = true;
            rec.interimResults = true;
            rec.lang = navigator.language || 'en-US';

            this.activeEditor = editor;
            this.lastTranscribedText = '';
            this.speechRecognition = rec;

            rec.onresult = (event: any) => {
                let interim = '';
                for (let i = event.resultIndex; i < event.results.length; i++) {
                    const text = String(event.results[i][0]?.transcript || '');
                    if (event.results[i].isFinal) {
                        if (!this.isDictating) this.browserSpeechGotFinalOnStop = true;
                        this.insertProcessedText(text, false);
                    } else {
                        interim += text;
                    }
                }
                if (this.isDictating) {
                    this.emitActivity('listening', interim.trim(), 'Online Live Speech');
                }
            };
            rec.onerror = (ev: any) => {
                if (ev?.error === 'no-speech' || ev?.error === 'aborted') return;
                console.warn('[InlineDictation] Browser Speech error:', ev?.error);
                // If Browser Speech fails due to network/service in WebView2, cleanly fall back to offline AI!
                if (ev?.error === 'network' || ev?.error === 'service-not-allowed') {
                    const ed = this.activeEditor;
                    this.cleanup();
                    if (ed && !ed.isDestroyed) {
                        void this.startOfflineMicCapture(ed);
                    }
                }
            };
            rec.onend = () => {
                if (this.browserSpeechEndResolver) {
                    const res = this.browserSpeechEndResolver;
                    this.browserSpeechEndResolver = null;
                    res();
                    return;
                }
                // Auto-restart continuous session if user hasn't clicked Stop
                if (this.isDictating && this.speechRecognition === rec) {
                    try {
                        rec.start();
                    } catch {
                        this.cleanup();
                        this.notify(false);
                    }
                }
            };

            rec.start();
            this.emitActivity('listening', '', 'Online Live Speech');
            this.notify(true);
            return true;
        } catch {
            this.speechRecognition = null;
            return false;
        }
    }

    private getTierLabel(tier: TranscriptionTier): string {
        if (tier === 'whisper-small-global') return 'Global Accents AI';
        if (tier === 'moonshine-fast') return 'Moonshine Fast AI';
        return 'Bundled Tiny AI';
    }

    public async start(editor: Editor): Promise<boolean> {
        if (!this.isSupported()) {
            this.notify(false, 'Microphone capture is not supported in this environment.');
            return false;
        }

        if (this.isDictating) {
            await this.stop();
            return false;
        }

        // Pause any playing Audio Bible or Watch & Study sermon media before capturing mic audio
        if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('parchments:media-playback-started', { detail: { source: 'dictation' } }));
        }

        const ui = useUIStore.getState();
        this.activeTier = ui.transcriptionTier || 'bundled-tiny';

        // Optional Browser/OS Online Speech mode when user opted in AND online
        if (ui.useBrowserSpeechDictation && typeof navigator !== 'undefined' && navigator.onLine) {
            if (this.startBrowserSpeechMode(editor)) {
                return true;
            }
        }

        return this.startOfflineMicCapture(editor);
    }

    private async startOfflineMicCapture(editor: Editor): Promise<boolean> {
        const mySeq = ++this.startSeq;
        const tierLabel = this.getTierLabel(this.activeTier);
        this.emitActivity('listening', '', tierLabel);
        this.notify(true);

        let acquiredStream: MediaStream | null = null;
        let acquiredAudioCtx: AudioContext | null = null;

        try {
            streamingTranscriber.prewarm(this.activeTier);

            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true, // Removes laptop fan/AC room hum so VAD detects pauses immediately!
                    autoGainControl: true,
                },
            });
            acquiredStream = stream;

            if (!this.isDictating || mySeq !== this.startSeq) {
                stream.getTracks().forEach((t) => t.stop());
                return false;
            }

            const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
            const audioContext = new AudioContextClass();
            acquiredAudioCtx = audioContext;
            if (audioContext.state === 'suspended') {
                await audioContext.resume();
            }

            if (!this.isDictating || mySeq !== this.startSeq) {
                stream.getTracks().forEach((t) => t.stop());
                audioContext.close().catch(() => {});
                return false;
            }

            const source = audioContext.createMediaStreamSource(stream);
            const scriptProcessor = audioContext.createScriptProcessor(4096, 1, 1);
            const vad = new AdaptiveVadUtteranceBuffer(audioContext.sampleRate);

            this.mediaStream = stream;
            this.audioContext = audioContext;
            this.scriptProcessor = scriptProcessor;
            this.vadBuffer = vad;
            this.activeEditor = editor;
            this.lastTranscribedText = '';

            scriptProcessor.onaudioprocess = (e) => {
                if (!this.isDictating || !this.vadBuffer) return;
                const channelData = e.inputBuffer.getChannelData(0);
                const { level, readyChunk } = this.vadBuffer.pushFrame(channelData);
                this.notifyAudioLevel(level);

                if (readyChunk) {
                    this.dispatchChunk(readyChunk, audioContext.sampleRate);
                }
            };

            source.connect(scriptProcessor);
            const muteGain = audioContext.createGain();
            muteGain.gain.setValueAtTime(0, audioContext.currentTime);
            scriptProcessor.connect(muteGain);
            muteGain.connect(audioContext.destination);

            this.notify(true);
            return true;
        } catch (err: any) {
            if (acquiredStream && acquiredStream !== this.mediaStream) {
                acquiredStream.getTracks().forEach((t) => t.stop());
            }
            if (acquiredAudioCtx && acquiredAudioCtx !== this.audioContext) {
                acquiredAudioCtx.close().catch(() => {});
            }
            console.error('[InlineDictation] Failed to access microphone:', err);
            const message =
                err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError'
                    ? 'Microphone permission denied.'
                    : err?.message || 'Could not access microphone.';
            this.notify(false, message);
            this.cleanup();
            return false;
        }
    }

    private dispatchChunk(chunk: VadFlushChunk, inputRate: number): Promise<void> {
        const pcm16k = downsampleTo16k(chunk.samples, inputRate);
        const tier = this.activeTier;
        const tierLabel = this.getTierLabel(tier);
        this.emitActivity('transcribing', '', tierLabel);

        const job = streamingTranscriber
            .transcribeChunk(pcm16k, tier)
            .then((rawText) => {
                this.insertProcessedText(rawText, chunk.isOverlapSplit);
            })
            .catch((e) => {
                console.warn('[InlineDictation] On-device transcription utterance error:', e);
            })
            .finally(() => {
                this.pendingTranscriptions.delete(job);
                if (this.pendingTranscriptions.size === 0 && this.isDictating) {
                    this.emitActivity('listening', '', tierLabel);
                }
            });

        this.pendingTranscriptions.add(job);
        return job;
    }

    private stopAudioCaptureOnly(): void {
        this.isDictating = false;
        if (this.speechRecognition) {
            const rec = this.speechRecognition;
            this.speechRecognition = null;
            try {
                rec.stop();
            } catch {}
        }
        if (this.scriptProcessor) {
            this.scriptProcessor.disconnect();
            this.scriptProcessor = null;
        }
        if (this.mediaStream) {
            this.mediaStream.getTracks().forEach((track) => track.stop());
            this.mediaStream = null;
        }
        this.notifyAudioLevel(0);
    }

    private cleanup(): void {
        this.stopAudioCaptureOnly();
        if (this.audioContext) {
            this.audioContext.close().catch(() => {});
            this.audioContext = null;
        }
        this.vadBuffer?.reset();
        this.vadBuffer = null;
        this.lastTranscribedText = '';
        this.activeEditor = null;
    }

    public async stop(): Promise<void> {
        if (!this.isDictating) return;
        this.startSeq += 1;

        // If Online Browser Speech is active, wait briefly for its final `onresult`/`onend` (up to 450ms)
        // and fall back to committing any pending interim text so final dictated phrases are NEVER dropped!
        if (this.speechRecognition) {
            const rec = this.speechRecognition;
            const pendingInterim = this.currentInterim.trim();
            this.speechRecognition = null;
            this.isDictating = false;
            this.browserSpeechGotFinalOnStop = false;

            await new Promise<void>((resolve) => {
                let done = false;
                const finish = () => {
                    if (done) return;
                    done = true;
                    window.clearTimeout(timer);
                    if (this.browserSpeechEndResolver === finish) {
                        this.browserSpeechEndResolver = null;
                    }
                    resolve();
                };
                this.browserSpeechEndResolver = finish;
                const timer = window.setTimeout(finish, 450);
                try {
                    rec.stop();
                } catch {
                    finish();
                }
            });

            if (!this.browserSpeechGotFinalOnStop && pendingInterim) {
                this.insertProcessedText(pendingInterim, false);
            }

            this.cleanup();
            this.notify(false);
            return;
        }

        const inputRate = this.audioContext?.sampleRate || 16000;
        const trailing = this.vadBuffer?.flushRemaining() || null;

        // Stop mic capture immediately so UI feels responsive, while keeping activeEditor alive for pending flush!
        this.stopAudioCaptureOnly();

        if (trailing) {
            this.dispatchChunk(trailing, inputRate);
        }

        // Wait cleanly for ALL in-flight & trailing utterances to land in the editor (NEVER drops final words!)
        if (this.pendingTranscriptions.size > 0) {
            await Promise.allSettled(Array.from(this.pendingTranscriptions));
        }

        this.cleanup();
        this.notify(false);
    }

    public toggle(editor: Editor): boolean {
        if (this.isDictating) {
            void this.stop();
            return false;
        } else {
            void this.start(editor);
            return true;
        }
    }

    public getIsDictating(): boolean {
        return this.isDictating;
    }
}

export const inlineDictation = new InlineDictationService();
