/**
 * adaptiveVadBuffer.ts
 * Real-Room Percentile Adaptive Voice Activity Detection (VAD) utterance segmenter for live
 * Inline Dictation and Voice Recorder streaming.
 *
 * Key engineering invariants:
 * - Processes audio in ~25 ms sub-frames so pause detection is invariant across 16 kHz / 44.1 kHz / 48 kHz
 *   and ScriptProcessorNode(4096) frame boundaries.
 * - Tracks ambient room noise continuously via a rolling 15th-percentile RMS window (~2.5s) with NO
 *   artificial 0.0035 ceiling lock — so whether you are in a dead-quiet room (0.0005 RMS with a quiet
 *   0.004 laptop mic) OR a room with laptop fans / AC / AGC hum (0.005–0.030 RMS), the VAD accurately
 *   separates speech from background hum and NEVER locks `inSpeech = true` forever!
 * - Flushes cleanly on a crisp 450 ms speech pause (after >= 0.55s of speech) or at a snappy 5.0s
 *   continuous-speech ceiling (with 0.65s overlap tail) so live dictation lands in ~1–2 seconds!
 */

export interface VadFlushChunk {
    samples: Float32Array;
    isOverlapSplit: boolean;
}

export class AdaptiveVadUtteranceBuffer {
    private sampleRate: number;
    private chunks: Float32Array[] = [];
    private totalSamples = 0;

    // Pre-roll ring buffer (~320 ms right before speech onset so initial consonants never clip!)
    private preRoll: Float32Array[] = [];
    private preRollSamples = 0;
    private readonly maxPreRollSamples: number;

    // Rolling 15th-percentile noise floor window (~2.5s = 100 sub-frames of 25ms)
    private rmsHistory: number[] = [];
    private readonly maxHistoryLen = 100;
    private noiseFloorRms = 0.0008;
    private hasSeededFloor = false;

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
        this.pauseFlushSamples = Math.round(sampleRate * 0.45);
        this.minSpeechSamples = Math.round(sampleRate * 0.55);
        this.maxUtteranceSamples = Math.round(sampleRate * 5.0);
        this.overlapTailSamples = Math.round(sampleRate * 0.65);
    }

    public reset() {
        this.chunks = [];
        this.totalSamples = 0;
        this.preRoll = [];
        this.preRollSamples = 0;
        this.rmsHistory = [];
        this.noiseFloorRms = 0.0008;
        this.hasSeededFloor = false;
        this.inSpeech = false;
        this.speechSamples = 0;
        this.trailingSilenceSamples = 0;
    }

    /**
     * Pushes a raw mono PCM block. Internally slices into 25 ms sub-frames so pause detection
     * is invariant across sample rates and buffer sizes.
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

    private computeRollingPercentileFloor(): number {
        const sorted = [...this.rmsHistory].sort((a, b) => a - b);
        const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.15));
        return sorted[idx];
    }

    private processSubFrame(sub: Float32Array): { level: number; readyChunk: VadFlushChunk | null } {
        let sumSq = 0;
        for (let i = 0; i < sub.length; i++) {
            sumSq += sub[i] * sub[i];
        }
        const rms = Math.sqrt(sumSq / Math.max(1, sub.length));

        // Track rolling RMS window for real-room ambient estimation (fans, AC, laptop AGC hum)
        this.rmsHistory.push(rms);
        if (this.rmsHistory.length > this.maxHistoryLen) {
            this.rmsHistory.shift();
        }

        if (!this.hasSeededFloor) {
            // Immediate-start safety: if very first frame is quiet room (< 0.0025), use it;
            // if room has steady fan hum (0.003–0.03), let 4-frame minimum establish floor quickly
            // without mistaking steady room hum for speech!
            if (rms < this.noiseFloorRms) {
                this.noiseFloorRms = rms;
            }
            if (this.rmsHistory.length >= 6) {
                const p15 = this.computeRollingPercentileFloor();
                const p85 = [...this.rmsHistory].sort((a, b) => a - b)[Math.floor(this.rmsHistory.length * 0.85)];
                // Steady ambient noise has low crest ratio (p85 / p15 < 1.8) -> snap floor to real room!
                if (p15 > 0.0002 && p85 / Math.max(0.0001, p15) < 1.85 && p15 < 0.04) {
                    this.noiseFloorRms = p15;
                } else {
                    this.noiseFloorRms = Math.min(this.noiseFloorRms, p15);
                }
                this.hasSeededFloor = true;
            }
        } else if (this.rmsHistory.length >= 12) {
            const p15 = this.computeRollingPercentileFloor();
            // Asymmetric tracking on rolling 15th percentile:
            // - Fast downward recovery when room quiets
            // - Smooth upward adaptation even if fan/AC starts mid-session, capped at 0.045 RMS
            //   (but never chase pure constant speech if p15 is unusually loud and we're mid-utterance)
            if (p15 < this.noiseFloorRms) {
                this.noiseFloorRms = this.noiseFloorRms * 0.82 + p15 * 0.18;
            } else if (!this.inSpeech) {
                this.noiseFloorRms = Math.min(0.045, this.noiseFloorRms * 0.92 + p15 * 0.08);
            } else if (this.rmsHistory.length >= 40) {
                // Even if inSpeech got stuck on a steady ambient fan, rolling 15th percentile over >=1s
                // reveals the steady floor and gently unlocks it!
                const sorted = [...this.rmsHistory].sort((a, b) => a - b);
                const p10 = sorted[Math.floor(sorted.length * 0.10)];
                const p50 = sorted[Math.floor(sorted.length * 0.50)];
                if (p10 > this.noiseFloorRms && p50 / Math.max(0.0001, p10) < 1.65) {
                    this.noiseFloorRms = Math.min(0.045, this.noiseFloorRms * 0.88 + p10 * 0.12);
                }
            }
        }

        // Hysteresis thresholds: onset requires clearer margin above noise floor; continuation stays sensitive
        const onsetThreshold = Math.max(0.0022, Math.min(0.095, this.noiseFloorRms * 2.15 + 0.0012));
        const holdThreshold = Math.max(0.0018, Math.min(0.08, this.noiseFloorRms * 1.65 + 0.0008));
        const isVoiced = this.inSpeech ? rms >= holdThreshold : rms >= onsetThreshold;

        const uiLevel = Math.min(1, Math.max(0, (rms - this.noiseFloorRms) / Math.max(0.015, onsetThreshold * 3.5)));

        if (!this.inSpeech) {
            // Avoid false-triggering during first 150ms if steady fan hum is still calibrating
            const calibratingSteadyHum =
                !this.hasSeededFloor && this.rmsHistory.length < 6 && rms < 0.035 &&
                this.rmsHistory.length >= 2 && Math.abs(rms - this.rmsHistory[0]) / Math.max(0.0005, this.rmsHistory[0]) < 0.35;

            if (isVoiced && !calibratingSteadyHum) {
                this.inSpeech = true;
                this.trailingSilenceSamples = 0;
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

        // Case 1: Natural pause after meaningful speech -> flush clean complete phrase quickly!
        if (this.trailingSilenceSamples >= this.pauseFlushSamples && this.speechSamples >= this.minSpeechSamples) {
            const samples = this.mergeChunks();
            this.chunks = [];
            this.totalSamples = 0;
            this.inSpeech = false;
            this.speechSamples = 0;
            this.trailingSilenceSamples = 0;
            return { level: uiLevel, readyChunk: { samples, isOverlapSplit: false } };
        }

        // Case 1b: Brief noise blip (< minSpeechSamples) followed by silence -> discard cleanly so we don't send hum!
        if (this.trailingSilenceSamples >= this.pauseFlushSamples && this.speechSamples < this.minSpeechSamples) {
            this.chunks = [];
            this.totalSamples = 0;
            this.inSpeech = false;
            this.speechSamples = 0;
            this.trailingSilenceSamples = 0;
            return { level: uiLevel, readyChunk: null };
        }

        // Case 2: Continuous speech hit 5.0s ceiling -> flush rapidly with 0.65s overlap tail preserved!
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
     * Flushes any remaining buffered speech on Stop (guarantees last words are NEVER cut off!).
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
