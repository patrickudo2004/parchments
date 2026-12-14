/**
 * adaptiveVadBuffer.ts
 * Adaptive Noise-Floor Voice Activity Detection (VAD) utterance segmenter for live dictation
 * and live Voice Recorder streaming.
 *
 * Replaces rigid mid-word 2.2s/2.8s slicing and fixed `rms < 0.008` silence thresholds:
 * - Processes audio in ~25 ms sub-frames so pause detection is invariant across 16 kHz / 44.1 kHz / 48 kHz
 *   and ScriptProcessorNode(4096) frame alignment.
 * - Uses an asymmetric, speech-gated ambient noise-floor tracker (initialized at 0.0008 RMS, never raised
 *   during active speech, capped at 0.0035 RMS) so quiet laptop microphones (RMS ~0.0025–0.006) are NEVER
 *   ratcheted out or dropped!
 * - Buffers natural phrases and flushes cleanly on >=520 ms speech pauses (after >=0.9s of speech),
 *   or at a 9.5s ceiling with a 0.75s overlap tail to avoid splitting words during nonstop speech.
 */

export interface VadFlushChunk {
    samples: Float32Array;
    isOverlapSplit: boolean;
}

export class AdaptiveVadUtteranceBuffer {
    private sampleRate: number;
    private chunks: Float32Array[] = [];
    private totalSamples = 0;

    // Pre-roll ring buffer (keeps ~320 ms right before speech onset so initial consonants never clip!)
    private preRoll: Float32Array[] = [];
    private preRollSamples = 0;
    private readonly maxPreRollSamples: number;

    private noiseFloorRms = 0.0008;
    private inSpeech = false;
    private speechSamples = 0;
    private trailingSilenceSamples = 0;

    private readonly subFrameSamples: number;
    private readonly pauseFlushSamples: number;
    private readonly minSpeechSamples: number;
    private readonly maxUtteranceSamples: number;
    private readonly overlapTailSamples: number;

    constructor(sampleRate: number) {
        this.sampleRate = sampleRate;
        this.subFrameSamples = Math.max(128, Math.round(sampleRate * 0.025)); // 25 ms analysis granularity
        this.maxPreRollSamples = Math.round(sampleRate * 0.32);
        this.pauseFlushSamples = Math.round(sampleRate * 0.52);
        this.minSpeechSamples = Math.round(sampleRate * 0.9);
        this.maxUtteranceSamples = Math.round(sampleRate * 9.5);
        this.overlapTailSamples = Math.round(sampleRate * 0.75);
    }

    public reset() {
        this.chunks = [];
        this.totalSamples = 0;
        this.preRoll = [];
        this.preRollSamples = 0;
        this.noiseFloorRms = 0.0008;
        this.inSpeech = false;
        this.speechSamples = 0;
        this.trailingSilenceSamples = 0;
    }

    /**
     * Pushes a raw mono PCM block. Internally slices into 25 ms sub-frames so pause detection
     * never suffers from 85.3 ms ScriptProcessorNode(4096) @ 48 kHz quantization jitter.
     */
    public pushFrame(frame: Float32Array): { level: number; readyChunk: VadFlushChunk | null } {
        if (frame.length === 0) {
            return { level: 0, readyChunk: null };
        }

        let maxLevel = 0;
        let readyChunk: VadFlushChunk | null = null;

        for (let offset = 0; offset < frame.length; offset += this.subFrameSamples) {
            const end = Math.min(frame.length, offset + this.subFrameSamples);
            const sub = frame.slice(offset, end);
            const res = this.processSubFrame(sub);
            if (res.level > maxLevel) maxLevel = res.level;
            if (res.readyChunk) {
                readyChunk = res.readyChunk;
            }
        }

        return { level: maxLevel, readyChunk };
    }

    private processSubFrame(sub: Float32Array): { level: number; readyChunk: VadFlushChunk | null } {
        let sumSq = 0;
        for (let i = 0; i < sub.length; i++) {
            sumSq += sub[i] * sub[i];
        }
        const rms = Math.sqrt(sumSq / Math.max(1, sub.length));

        // Adaptive threshold: starts sensitive (~0.0029 RMS) for quiet laptop mics without firing on 0.0008 hum
        const speechThreshold = Math.max(0.0022, Math.min(0.012, this.noiseFloorRms * 2.2 + 0.0011));
        const isVoiced = rms >= speechThreshold;

        // Asymmetric, speech-gated noise-floor tracking:
        // - NEVER ratchet upward while inSpeech (prevents soft syllables/pauses from raising the floor!)
        // - Fast downward decay whenever room gets quieter
        // - Ultra-slow upward adaptation ONLY on clearly quiet non-speech frames (< 0.6x threshold), capped at 0.0035
        if (rms < this.noiseFloorRms) {
            this.noiseFloorRms = this.noiseFloorRms * 0.85 + rms * 0.15;
        } else if (!this.inSpeech && !isVoiced && rms < speechThreshold * 0.6) {
            this.noiseFloorRms = Math.min(0.0035, this.noiseFloorRms * 0.995 + rms * 0.005);
        }

        const uiLevel = Math.min(1, Math.max(0, (rms - this.noiseFloorRms) / Math.max(0.02, speechThreshold * 4)));

        if (!this.inSpeech) {
            if (isVoiced) {
                this.inSpeech = true;
                this.trailingSilenceSamples = 0;
                // Prepend pre-roll so word onset consonants ("p", "t", "s", "k") are never clipped
                for (const pr of this.preRoll) {
                    this.chunks.push(pr);
                    this.totalSamples += pr.length;
                }
                this.preRoll = [];
                this.preRollSamples = 0;

                this.chunks.push(sub);
                this.totalSamples += sub.length;
                this.speechSamples += sub.length;
            } else {
                this.preRoll.push(sub);
                this.preRollSamples += sub.length;
                while (this.preRollSamples > this.maxPreRollSamples && this.preRoll.length > 1) {
                    const dropped = this.preRoll.shift();
                    if (dropped) this.preRollSamples -= dropped.length;
                }
            }
            return { level: uiLevel, readyChunk: null };
        }

        // Currently accumulating an active utterance
        this.chunks.push(sub);
        this.totalSamples += sub.length;
        if (isVoiced) {
            this.speechSamples += sub.length;
            this.trailingSilenceSamples = 0;
        } else {
            this.trailingSilenceSamples += sub.length;
        }

        // Case 1: Natural pause after meaningful speech -> flush clean complete phrase!
        if (this.trailingSilenceSamples >= this.pauseFlushSamples && this.speechSamples >= this.minSpeechSamples) {
            const samples = this.mergeChunks();
            this.chunks = [];
            this.totalSamples = 0;
            this.inSpeech = false;
            this.speechSamples = 0;
            this.trailingSilenceSamples = 0;
            return { level: uiLevel, readyChunk: { samples, isOverlapSplit: false } };
        }

        // Case 2: Continuous speech hit 9.5s ceiling -> flush with 0.75s overlap tail preserved!
        if (this.totalSamples >= this.maxUtteranceSamples) {
            const samples = this.mergeChunks();
            const tailStart = Math.max(0, samples.length - this.overlapTailSamples);
            const overlapTail = samples.slice(tailStart);
            this.chunks = [overlapTail];
            this.totalSamples = overlapTail.length;
            this.speechSamples = overlapTail.length;
            this.trailingSilenceSamples = 0;
            return { level: uiLevel, readyChunk: { samples, isOverlapSplit: true } };
        }

        return { level: uiLevel, readyChunk: null };
    }

    /**
     * Flushes any remaining buffered speech on Stop (guarantees last 2-3 seconds are NEVER cut off!).
     */
    public flushRemaining(): VadFlushChunk | null {
        if (this.totalSamples < Math.round(this.sampleRate * 0.25) || this.speechSamples < Math.round(this.sampleRate * 0.12)) {
            this.chunks = [];
            this.totalSamples = 0;
            this.inSpeech = false;
            this.speechSamples = 0;
            this.trailingSilenceSamples = 0;
            return null;
        }
        const samples = this.mergeChunks();
        this.chunks = [];
        this.totalSamples = 0;
        this.inSpeech = false;
        this.speechSamples = 0;
        this.trailingSilenceSamples = 0;
        return { samples, isOverlapSplit: false };
    }

    private mergeChunks(): Float32Array {
        const merged = new Float32Array(this.totalSamples);
        let offset = 0;
        for (const c of this.chunks) {
            merged.set(c, offset);
            offset += c.length;
        }
        return merged;
    }
}
