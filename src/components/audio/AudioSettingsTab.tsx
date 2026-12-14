import React, { useEffect, useState } from 'react';
import {
    Volume2,
    Download,
    Trash2,
    Play,
    CheckCircle2,
    Loader2,
    Plus,
    Sparkles,
    BookOpen,
    Cpu,
    Sliders,
    Zap,
    Mic,
    Globe,
} from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import {
    streamingTranscriber,
    type TranscriptionModelCacheMap,
    type TranscriptionTier,
} from '@/lib/voice/streamingTranscriptionService';
import {
    CURATED_KOKORO_VOICES,
    CURATED_PIPER_VOICES,
    useAudioBibleStore,
    type KokoroVoiceId,
    type PiperVoiceId,
} from '@/stores/audioBibleStore';
import { audioBibleController } from '@/lib/audio/audioBibleController';
import {
    BIBLICAL_AUDITION_GAUNTLET,
    BUILTIN_BIBLICAL_PRONUNCIATIONS,
    normalizeTextForBiblicalTTS,
} from '@/lib/audio/biblicalPronunciation';

const QUICK_CUSTOM_PRESETS = [
    { word: 'Yahweh', spoken: 'Yahway', note: 'Divine covenant name' },
    { word: 'Yeshua', spoken: 'Yeshooa', note: 'Hebrew name of Jesus' },
    { word: 'Elohim', spoken: 'Eloheem', note: 'Hebrew title for God' },
    { word: 'Adonai', spoken: 'Adony', note: 'Lord / Master' },
];

export const AudioSettingsTab: React.FC = () => {
    const {
        enginePreference,
        piperVoiceId,
        piperQuoteVoiceId,
        piperInstalledVoices,
        piperDownloadingVoiceId,
        piperDownloadProgress,
        piperDownloadLabel,
        piperError,
        kokoroVoiceId,
        kokoroQuoteVoiceId,
        kokoroDtype,
        kokoroInstalledDtype,
        osVoiceUri,
        playbackRate,
        selahMode,
        announceVerseNumbers,
        announceChapterHeading,
        autoAdvanceChapter,
        customPronunciations,
        kokoroPackStatus,
        kokoroDownloadProgress,
        kokoroDownloadLabel,
        kokoroActiveDevice,
        kokoroCachedBytes,
        kokoroError,
        setEnginePreference,
        setPiperVoiceId,
        setPiperQuoteVoiceId,
        setKokoroVoiceId,
        setKokoroQuoteVoiceId,
        setKokoroDtype,
        setOsVoiceUri,
        setPlaybackRate,
        setSelahMode,
        setAnnounceVerseNumbers,
        setAnnounceChapterHeading,
        setAutoAdvanceChapter,
        upsertCustomPronunciation,
        removeCustomPronunciation,
    } = useAudioBibleStore();

    const [osVoices, setOsVoices] = useState<SpeechSynthesisVoice[]>([]);
    const [newWord, setNewWord] = useState('');
    const [newSpoken, setNewSpoken] = useState('');
    const [newNote, setNewNote] = useState('');
    const [auditioningId, setAuditioningId] = useState<string | null>(null);
    const [showBuiltinPreview, setShowBuiltinPreview] = useState(false);

    // 3-Tier Offline Dictation & Voice Notes AI state
    const {
        transcriptionTier,
        useBrowserSpeechDictation,
        updateSettings,
        showToast,
    } = useUIStore();
    const [sttCache, setSttCache] = useState<TranscriptionModelCacheMap>({
        'bundled-tiny': { installed: true, cachedBytes: 43 * 1024 * 1024 },
        'moonshine-fast': { installed: false, cachedBytes: 0 },
        'whisper-small-global': { installed: false, cachedBytes: 0 },
    });
    const [downloadingSttTier, setDownloadingSttTier] = useState<TranscriptionTier | null>(null);
    const [sttDownloadPct, setSttDownloadPct] = useState(0);
    const [sttDownloadLabel, setSttDownloadLabel] = useState('');

    useEffect(() => {
        void audioBibleController.checkAllPacksStatus(true);
        void streamingTranscriber.checkModelsCache().then(setSttCache).catch(() => {});
        const refreshVoices = () => setOsVoices(audioBibleController.getAvailableOsVoices());
        refreshVoices();
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
            return () => window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
        }
    }, []);

    const handleDownloadSttTier = async (tier: TranscriptionTier) => {
        if (downloadingSttTier) return;
        setDownloadingSttTier(tier);
        setSttDownloadPct(2);
        setSttDownloadLabel('Connecting...');
        try {
            const updated = await streamingTranscriber.downloadModelTier(tier, (pct, label) => {
                setSttDownloadPct(pct);
                setSttDownloadLabel(label);
            });
            setSttCache(updated);
            updateSettings({ transcriptionTier: tier, highAccuracyTranscription: tier !== 'bundled-tiny' });
            showToast('Offline dictation AI model downloaded and activated!', 'success');
        } catch (err: any) {
            showToast(`Model download failed: ${err?.message || 'Check internet connection.'}`, 'error');
        } finally {
            setDownloadingSttTier(null);
            setSttDownloadPct(0);
            setSttDownloadLabel('');
        }
    };

    const handleDeleteSttTier = async (tier: TranscriptionTier) => {
        try {
            const updated = await streamingTranscriber.deleteModelTier(tier);
            setSttCache(updated);
            if (transcriptionTier === tier) {
                updateSettings({ transcriptionTier: 'bundled-tiny', highAccuracyTranscription: false });
            }
            showToast('Removed cached transcription model', 'info');
        } catch {}
    };

    const handleAddCustomPronunciation = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newWord.trim() || !newSpoken.trim()) return;
        upsertCustomPronunciation({ word: newWord, spoken: newSpoken, note: newNote });
        setNewWord('');
        setNewSpoken('');
        setNewNote('');
    };

    const handleAudition = async (
        id: string,
        text: string,
        voiceId?: KokoroVoiceId | PiperVoiceId,
        forceEngine?: 'piper' | 'kokoro' | 'os'
    ) => {
        setAuditioningId(id);
        try {
            await audioBibleController.auditionSample(text, { voiceId, forceEngine });
        } catch (err) {
            console.warn('[AudioSettingsTab] Audition caught error:', err);
        } finally {
            setAuditioningId((cur) => (cur === id ? null : cur));
        }
    };

    const cachedKokoroMb = kokoroCachedBytes > 0 ? `${(kokoroCachedBytes / (1024 * 1024)).toFixed(1)} MB` : '~88 MB';

    return (
        <div data-testid="audio-settings-tab" className="space-y-6 pb-4">
            {/* Engine Priority Header */}
            <section className="p-3.5 rounded-2xl border border-light-border dark:border-dark-border bg-light-background/50 dark:bg-dark-background/50 flex items-center justify-between gap-3 flex-wrap">
                <div className="space-y-0.5">
                    <h3 className="text-xs font-black uppercase tracking-widest text-primary">
                        Active Narration Engine
                    </h3>
                    <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
                        Auto uses Fast Offline <strong>Piper</strong> (3–5× real-time on all CPUs & Android) if installed, then <strong>Kokoro Studio WASM</strong>, else instant <strong>OS Voice</strong>.
                    </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        type="button"
                        data-testid="open-offline-setup-wizard-btn"
                        onClick={() => {
                            useUIStore.getState().toggleSettingsModal();
                            window.setTimeout(() => {
                                window.dispatchEvent(new CustomEvent('parchments:open-offline-setup'));
                            }, 80);
                        }}
                        className="px-2.5 py-1.5 rounded-xl border border-primary/35 bg-primary/10 text-primary hover:bg-primary/20 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="Open the 1-click Recommended Offline Audio & Speech Setup Wizard"
                    >
                        <Sparkles size={12} />
                        <span>Setup Wizard</span>
                    </button>
                    <select
                        aria-label="Audio Engine Priority"
                        data-testid="audio-engine-select"
                        value={enginePreference}
                        onChange={(e) => setEnginePreference(e.target.value as any)}
                        className="px-3 py-1.5 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-xs font-bold cursor-pointer"
                    >
                        <option value="auto">Auto (Best Installed Offline)</option>
                        <option value="piper">Piper Fast Offline Neural (~60 MB/voice)</option>
                        <option value="kokoro">Kokoro-82M Studio Neural (WASM)</option>
                        <option value="os">Native OS Voice (0 MB Instant)</option>
                    </select>
                </div>
            </section>

            {/* 1. TIER 2A — Piper Fast Offline Neural Voices (Recommended Cross-Platform Default!) */}
            <section data-testid="piper-voices-section" className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.04] space-y-3">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <Zap size={15} className="text-emerald-500" />
                            <h3 className="text-sm font-extrabold text-light-text-primary dark:text-dark-text-primary">
                                Piper Fast Offline Neural Voices (Recommended)
                            </h3>
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                3–5× Real-Time · CPU & Mobile Safe
                            </span>
                        </div>
                        <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                            Crisp 22 kHz open-source VITS neural voices (~60 MB per voice). Zero WebGPU distortion, instant start, and smooth gapless reading on Windows, macOS, Linux, Web, and Android.
                        </p>
                    </div>
                </div>

                {piperDownloadingVoiceId && (
                    <div className="space-y-1">
                        <div className="h-2 rounded-full bg-light-border dark:bg-dark-border overflow-hidden">
                            <div
                                className="h-full bg-emerald-500 transition-all duration-300"
                                style={{ width: `${Math.max(3, piperDownloadProgress)}%` }}
                            />
                        </div>
                        <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            {piperDownloadLabel} ({piperDownloadProgress}%)
                        </p>
                    </div>
                )}

                {piperError && <p className="text-xs text-red-500 font-semibold">{piperError}</p>}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {CURATED_PIPER_VOICES.map((voice) => {
                        const isInstalled = piperInstalledVoices.includes(voice.id);
                        const isSelected = piperVoiceId === voice.id;
                        const isDownloading = piperDownloadingVoiceId === voice.id;
                        const isAuditioning = auditioningId === voice.id;

                        return (
                            <div
                                key={voice.id}
                                data-testid={`piper-voice-card-${voice.id}`}
                                onClick={() => {
                                    if (isInstalled) setPiperVoiceId(voice.id);
                                }}
                                className={`p-3 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                                    isSelected && isInstalled
                                        ? 'border-emerald-500 bg-emerald-500/10 shadow-sm cursor-pointer'
                                        : isInstalled
                                            ? 'border-light-border dark:border-dark-border hover:border-emerald-500/50 bg-light-surface dark:bg-dark-surface cursor-pointer'
                                            : 'border-light-border dark:border-dark-border bg-light-surface/60 dark:bg-dark-surface/60'
                                }`}
                            >
                                <div className="flex items-start justify-between gap-1.5">
                                    <div>
                                        <p className="text-xs font-extrabold">{voice.name}</p>
                                        <p className="text-[10px] font-semibold opacity-70">
                                            {voice.accent} · {voice.gender} · ~{voice.approxMb} MB
                                        </p>
                                    </div>
                                    {isInstalled && (
                                        <CheckCircle2
                                            size={14}
                                            className={isSelected ? 'text-emerald-500 shrink-0' : 'text-emerald-500/50 shrink-0'}
                                        />
                                    )}
                                </div>
                                <p className="text-[11px] opacity-80">{voice.tone}</p>
                                <div className="flex items-center gap-1.5 pt-0.5">
                                    {isInstalled ? (
                                        <>
                                            <button
                                                type="button"
                                                data-testid={`piper-test-${voice.id}`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    void handleAudition(
                                                        voice.id,
                                                        'The LORD is my shepherd; I shall not want.',
                                                        voice.id,
                                                        'piper'
                                                    );
                                                }}
                                                className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold hover:bg-emerald-500/25 cursor-pointer"
                                            >
                                                {isAuditioning ? <Loader2 size={11} className="animate-spin" /> : <Play size={11} />}
                                                <span>Test</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    void audioBibleController.deletePiperVoice(voice.id);
                                                }}
                                                className="p-1.5 rounded-lg hover:bg-red-500/15 text-light-text-secondary hover:text-red-500 cursor-pointer"
                                                title="Remove voice"
                                            >
                                                <Trash2 size={12} />
                                            </button>
                                        </>
                                    ) : (
                                        <button
                                            type="button"
                                            data-testid={`piper-download-${voice.id}`}
                                            disabled={Boolean(piperDownloadingVoiceId)}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                void audioBibleController.downloadPiperVoice(voice.id);
                                            }}
                                            className="w-full inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black uppercase tracking-wider hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                        >
                                            {isDownloading ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                                            <span>{isDownloading ? `${piperDownloadProgress}%` : `Download (${voice.approxMb} MB)`}</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* 2. TIER 2B — Kokoro-82M Studio Neural Pack (Fixed Crisp WASM + Multi-Threaded + q8/fp16) */}
            <section className="p-4 rounded-2xl border border-primary/25 bg-primary/[0.04] space-y-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                            <Sparkles size={15} className="text-primary" />
                            <h3 className="text-sm font-extrabold text-light-text-primary dark:text-dark-text-primary">
                                Kokoro-82M Studio Neural Pack (6 Narrators · Crisp WASM)
                            </h3>
                            {kokoroPackStatus === 'ready' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 size={11} /> Offline Ready ({(kokoroInstalledDtype || kokoroDtype).toUpperCase()})
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary leading-relaxed max-w-xl">
                            6 studio 24 kHz narrators inside one Apache-2.0 pack. Strictly uses verified crisp WASM execution (avoiding GPU vocoder corruption) with built-in PCM quality validation.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        {kokoroPackStatus !== 'ready' && (
                            <select
                                aria-label="Kokoro Model Precision"
                                value={kokoroDtype}
                                onChange={(e) => setKokoroDtype(e.target.value as 'q8' | 'fp16')}
                                className="px-2 py-1.5 rounded-xl bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-[11px] font-bold cursor-pointer"
                            >
                                <option value="q8">Compact q8 (~88 MB)</option>
                                <option value="fp16">Studio fp16 (~156 MB · fastest WASM)</option>
                            </select>
                        )}
                        {kokoroPackStatus === 'ready' ? (
                            <button
                                type="button"
                                data-testid="audio-delete-kokoro-btn"
                                onClick={() => void audioBibleController.deleteKokoroPack()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-bold cursor-pointer"
                            >
                                <Trash2 size={13} />
                                <span>Remove ({cachedKokoroMb})</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                data-testid="audio-download-kokoro-btn"
                                disabled={kokoroPackStatus === 'downloading'}
                                onClick={() => void audioBibleController.downloadKokoroPack(kokoroDtype)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-[#121212] text-xs font-black uppercase tracking-wider shadow-md hover:opacity-90 disabled:opacity-50 cursor-pointer"
                            >
                                {kokoroPackStatus === 'downloading' ? (
                                    <Loader2 size={13} className="animate-spin" />
                                ) : (
                                    <Download size={13} />
                                )}
                                <span>
                                    {kokoroPackStatus === 'downloading'
                                        ? `Downloading ${kokoroDownloadProgress}%`
                                        : `Download Kokoro (${kokoroDtype === 'fp16' ? '~156 MB' : '~88 MB'})`}
                                </span>
                            </button>
                        )}
                    </div>
                </div>

                {kokoroPackStatus === 'downloading' && (
                    <div className="space-y-1">
                        <div className="h-2 rounded-full bg-light-border dark:bg-dark-border overflow-hidden">
                            <div
                                className="h-full bg-primary transition-all duration-300"
                                style={{ width: `${Math.max(3, kokoroDownloadProgress)}%` }}
                            />
                        </div>
                        <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary font-medium">
                            {kokoroDownloadLabel}
                        </p>
                    </div>
                )}

                {kokoroError && <p className="text-xs text-red-500 font-semibold">{kokoroError}</p>}

                {kokoroPackStatus === 'ready' && kokoroActiveDevice && (
                    <div className="flex items-center gap-1.5 text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
                        <Cpu size={12} className="text-primary" />
                        <span>
                            Runtime: <strong className="uppercase">{kokoroActiveDevice}</strong> ({(kokoroInstalledDtype || kokoroDtype).toUpperCase()} · PCM sanity guard active)
                        </span>
                    </div>
                )}

                {/* Curated Kokoro Voice Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                    {CURATED_KOKORO_VOICES.map((voice) => {
                        const isSelected = kokoroVoiceId === voice.id;
                        const isAuditioning = auditioningId === voice.id;
                        return (
                            <div
                                key={voice.id}
                                data-testid={`kokoro-voice-card-${voice.id}`}
                                onClick={() => setKokoroVoiceId(voice.id)}
                                className={`p-3 rounded-xl border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                                    isSelected
                                        ? 'border-primary bg-primary/10 shadow-sm'
                                        : 'border-light-border dark:border-dark-border hover:border-primary/40 bg-light-background/50 dark:bg-dark-background/50'
                                }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-extrabold">{voice.name}</p>
                                        <p className="text-[10px] font-semibold opacity-70">
                                            {voice.accent} · {voice.gender}
                                        </p>
                                    </div>
                                    {isSelected && <CheckCircle2 size={14} className="text-primary shrink-0" />}
                                </div>
                                <p className="text-[11px] opacity-80">{voice.tone}</p>
                                <button
                                    type="button"
                                    disabled={kokoroPackStatus !== 'ready'}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        void handleAudition(
                                            voice.id,
                                            'The LORD is my shepherd; I shall not want.',
                                            voice.id,
                                            'kokoro'
                                        );
                                    }}
                                    className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border hover:border-primary disabled:opacity-45 text-[10px] font-bold cursor-pointer"
                                    title={kokoroPackStatus === 'ready' ? `Audition ${voice.name}` : 'Download Kokoro pack above to audition'}
                                >
                                    {isAuditioning ? <Loader2 size={11} className="animate-spin text-primary" /> : <Play size={11} className="text-primary" />}
                                    <span>{kokoroPackStatus === 'ready' ? 'Test Voice' : 'Download Pack First'}</span>
                                </button>
                            </div>
                        );
                    })}
                </div>

                {/* Quote Voice Contrast + Native OS Fallback */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-surface/60 dark:bg-dark-surface/60 space-y-1.5">
                        <span className="block text-[11px] font-extrabold">Scripture Quote Voice (Sermon Proof-Listening)</span>
                        <select
                            data-testid="audio-quote-voice-select"
                            value={
                                enginePreference === 'kokoro' || (enginePreference === 'auto' && piperInstalledVoices.length === 0)
                                    ? kokoroQuoteVoiceId
                                    : piperInstalledVoices.length > 0
                                        ? piperQuoteVoiceId
                                        : kokoroQuoteVoiceId
                            }
                            onChange={(e) => {
                                const val = e.target.value;
                                if (val.startsWith('en_')) setPiperQuoteVoiceId(val as PiperVoiceId);
                                else setKokoroQuoteVoiceId(val as KokoroVoiceId);
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-xs font-semibold"
                        >
                            {piperInstalledVoices.length > 0 && (
                                <optgroup label="Piper Fast Neural">
                                    {CURATED_PIPER_VOICES.filter((v) => piperInstalledVoices.includes(v.id)).map((v) => (
                                        <option key={v.id} value={v.id}>{v.name} ({v.accent} {v.gender})</option>
                                    ))}
                                </optgroup>
                            )}
                            <optgroup label="Kokoro Studio Neural">
                                {CURATED_KOKORO_VOICES.map((v) => (
                                    <option key={v.id} value={v.id}>{v.name} ({v.accent} {v.gender})</option>
                                ))}
                            </optgroup>
                        </select>
                    </label>

                    <label className="p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-surface/60 dark:bg-dark-surface/60 space-y-1.5">
                        <span className="block text-[11px] font-extrabold">Native OS Fallback Voice (Instant, 0 MB)</span>
                        <select
                            value={osVoiceUri || ''}
                            onChange={(e) => setOsVoiceUri(e.target.value || null)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-xs font-semibold"
                        >
                            <option value="">Auto-Select Best System Voice</option>
                            {osVoices.slice(0, 30).map((v) => (
                                <option key={v.voiceURI} value={v.voiceURI}>
                                    {v.name} ({v.lang})
                                </option>
                            ))}
                        </select>
                    </label>
                </div>
            </section>

            {/* 3. Reading Cadence & Accessibility Controls */}
            <section className="p-4 rounded-2xl border border-light-border dark:border-dark-border space-y-3">
                <div className="flex items-center gap-2">
                    <Sliders size={14} className="text-primary" />
                    <h4 className="text-xs font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                        Cadence, Punctuation & Accessibility
                    </h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                            <span>Default Narration Pace</span>
                            <span className="font-mono text-primary">{playbackRate}x</span>
                        </div>
                        <input
                            type="range"
                            min={0.7}
                            max={1.75}
                            step={0.05}
                            value={playbackRate}
                            onChange={(e) => setPlaybackRate(Number(e.target.value))}
                            className="w-full accent-primary cursor-pointer"
                        />
                        <p className="text-[10px] opacity-65">0.95x is calibrated for calm, steady devotional Scripture pacing.</p>
                    </div>

                    <label className="space-y-1.5">
                        <span className="block text-xs font-bold">Psalms “Selah” Handling</span>
                        <select
                            value={selahMode}
                            onChange={(e) => setSelahMode(e.target.value as any)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-xs font-semibold"
                        >
                            <option value="pause">Meditative Silent Pause (1.1s)</option>
                            <option value="speak">Speak calmly (“Saylah”)</option>
                            <option value="skip">Skip silently</option>
                        </select>
                    </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input type="checkbox" checked={announceChapterHeading} onChange={(e) => setAnnounceChapterHeading(e.target.checked)} className="accent-primary" />
                        <span>Announce Chapter Title</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input type="checkbox" checked={announceVerseNumbers} onChange={(e) => setAnnounceVerseNumbers(e.target.checked)} className="accent-primary" />
                        <span>Speak Verse Numbers</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input type="checkbox" checked={autoAdvanceChapter} onChange={(e) => setAutoAdvanceChapter(e.target.checked)} className="accent-primary" />
                        <span>Auto-Advance Chapters</span>
                    </label>
                </div>
            </section>

            {/* 4. User-Editable Custom Pronunciation Dictionary */}
            <section className="p-4 rounded-2xl border border-light-border dark:border-dark-border space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                        <h4 className="text-xs font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                            Custom Pronunciation Overrides
                        </h4>
                        <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary opacity-75">
                            Override Hebrew/Greek names, theological terms, or local names. Takes top priority over our {BUILTIN_BIBLICAL_PRONUNCIATIONS.length}+ built-in calibrated Biblical rules.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowBuiltinPreview((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-light-border dark:border-dark-border text-[11px] font-bold hover:border-primary hover:text-primary cursor-pointer"
                    >
                        <BookOpen size={12} />
                        <span>{showBuiltinPreview ? 'Hide Built-In Rules' : `Inspect ${BUILTIN_BIBLICAL_PRONUNCIATIONS.length} Built-In Rules`}</span>
                    </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold opacity-60 mr-1">Quick Add:</span>
                    {QUICK_CUSTOM_PRESETS.map((p) => (
                        <button
                            key={p.word}
                            type="button"
                            onClick={() => upsertCustomPronunciation(p)}
                            className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border hover:border-primary hover:text-primary cursor-pointer"
                        >
                            + {p.word} → {p.spoken}
                        </button>
                    ))}
                </div>

                <form onSubmit={handleAddCustomPronunciation} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                        type="text"
                        data-testid="custom-pron-word-input"
                        value={newWord}
                        onChange={(e) => setNewWord(e.target.value)}
                        placeholder="Word (e.g. Yahweh)"
                        className="sm:col-span-4 px-2.5 py-1.5 text-xs rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border"
                    />
                    <input
                        type="text"
                        data-testid="custom-pron-spoken-input"
                        value={newSpoken}
                        onChange={(e) => setNewSpoken(e.target.value)}
                        placeholder="Spoken as (e.g. Yahway)"
                        className="sm:col-span-5 px-2.5 py-1.5 text-xs rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border"
                    />
                    <button
                        type="submit"
                        data-testid="custom-pron-add-btn"
                        className="sm:col-span-3 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-primary text-[#121212] text-xs font-black uppercase tracking-wider cursor-pointer"
                    >
                        <Plus size={13} />
                        <span>Add Rule</span>
                    </button>
                </form>

                {customPronunciations.length > 0 && (
                    <div data-testid="custom-pron-list" className="space-y-1.5 pt-1">
                        {customPronunciations.map((entry) => (
                            <div
                                key={entry.word}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-xs"
                            >
                                <div className="min-w-0">
                                    <span className="font-extrabold">{entry.word}</span>
                                    <span className="mx-2 opacity-40">→</span>
                                    <span className="font-mono text-primary font-bold">{entry.spoken}</span>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => void handleAudition(`custom-${entry.word}`, entry.word)}
                                        className="p-1.5 rounded-lg hover:bg-primary/15 text-primary cursor-pointer"
                                        title={`Hear "${entry.word}"`}
                                    >
                                        <Volume2 size={13} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => removeCustomPronunciation(entry.word)}
                                        className="p-1.5 rounded-lg hover:bg-red-500/15 text-light-text-secondary hover:text-red-500 cursor-pointer"
                                        title="Delete override"
                                    >
                                        <Trash2 size={13} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {showBuiltinPreview && (
                    <div className="max-h-44 overflow-y-auto p-2.5 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                        {BUILTIN_BIBLICAL_PRONUNCIATIONS.map((b) => (
                            <div key={b.word} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-light-surface dark:bg-dark-surface">
                                <span className="font-bold truncate">{b.word}</span>
                                <span className="font-mono text-primary truncate">{b.spoken}</span>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* 5. Biblical Pronunciation & Punctuation Gauntlet */}
            <section className="p-4 rounded-2xl border border-light-border dark:border-dark-border space-y-2.5">
                <h4 className="text-xs font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                    Pronunciation & Punctuation Test Bench
                </h4>
                <div className="space-y-2">
                    {BIBLICAL_AUDITION_GAUNTLET.map((item, idx) => {
                        const normalized = normalizeTextForBiblicalTTS(item.text, {
                            customPronunciations,
                            selahMode,
                        });
                        return (
                            <div
                                key={item.label}
                                className="p-3 rounded-xl bg-light-background/60 dark:bg-dark-background/60 border border-light-border dark:border-dark-border space-y-1.5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-extrabold text-primary">{item.label}</span>
                                    <button
                                        type="button"
                                        onClick={() => void handleAudition(`gauntlet-${idx}`, item.text)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/15 text-primary hover:bg-primary/25 text-[10px] font-black uppercase tracking-wider cursor-pointer"
                                    >
                                        <Play size={10} />
                                        <span>Play Test</span>
                                    </button>
                                </div>
                                <p className="text-xs font-serif">{item.text}</p>
                                <p className="text-[10px] font-mono opacity-65">Spoken feed: {normalized}</p>
                            </div>
                        );
                    })}
                </div>
            </section>

            {/* 6. Offline Dictation & Voice Notes AI (3 Selectable Offline Tiers + Optional Online Browser Speech) */}
            <section data-testid="transcription-tiers-section" className="p-4 rounded-2xl border border-indigo-500/30 bg-indigo-500/[0.04] space-y-3">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                            <Mic size={17} />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-sm font-extrabold">Dictation &amp; Voice Notes AI (3 Offline Tiers)</h3>
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                                    Adaptive VAD · Zero 30s Cutoff
                                </span>
                            </div>
                            <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                                Choose your offline speech-to-text engine for EditorToolbar Dictation and Voice Notes Re-Transcribe.
                            </p>
                        </div>
                    </div>
                </div>

                {downloadingSttTier && (
                    <div className="p-2.5 rounded-xl bg-light-surface dark:bg-dark-surface border border-indigo-500/30 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="truncate">{sttDownloadLabel || 'Downloading model...'}</span>
                            <span className="font-mono text-indigo-500">{sttDownloadPct}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-light-border dark:bg-dark-border overflow-hidden">
                            <div className="h-full bg-indigo-500 transition-all duration-200" style={{ width: `${sttDownloadPct}%` }} />
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {([
                        {
                            tier: 'bundled-tiny' as TranscriptionTier,
                            title: 'Bundled Instant',
                            subtitle: 'Whisper Tiny.en + Biblical Prompt',
                            size: 'Pre-bundled (0 MB)',
                            badge: 'Always Ready',
                            desc: 'Works immediately offline with theological prompt conditioning.',
                        },
                        {
                            tier: 'moonshine-fast' as TranscriptionTier,
                            title: 'Fast Live Dictation',
                            subtitle: 'Moonshine Base (q8)',
                            size: '~64 MB download',
                            badge: '25× Real-Time',
                            desc: 'Ultra-snappy CPU live dictation with clean theological spelling.',
                        },
                        {
                            tier: 'whisper-small-global' as TranscriptionTier,
                            title: 'Global Accents Studio',
                            subtitle: 'Whisper Small Multilingual (q4)',
                            size: '~288 MB download',
                            badge: 'Best Accuracy',
                            desc: 'Strongest accuracy for West African, British, Indian & global accents + long sermons.',
                        },
                    ]).map((item) => {
                        const info = sttCache[item.tier];
                        const isInstalled = item.tier === 'bundled-tiny' || Boolean(info?.installed);
                        const isSelected = transcriptionTier === item.tier;
                        const isDownloading = downloadingSttTier === item.tier;
                        const mbStr = info?.cachedBytes > 0 ? `${(info.cachedBytes / (1024 * 1024)).toFixed(0)} MB` : item.size;

                        return (
                            <div
                                key={item.tier}
                                data-testid={`stt-tier-card-${item.tier}`}
                                className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 transition-all ${
                                    isSelected
                                        ? 'border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/30'
                                        : 'border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface'
                                }`}
                            >
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-xs font-extrabold">{item.title}</span>
                                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 shrink-0">
                                            {item.badge}
                                        </span>
                                    </div>
                                    <p className="text-[10px] font-mono opacity-70">{item.subtitle} · {mbStr}</p>
                                    <p className="text-[11px] opacity-80 leading-snug">{item.desc}</p>
                                </div>

                                <div className="flex items-center gap-1.5 pt-1">
                                    {isInstalled ? (
                                        <>
                                            <button
                                                type="button"
                                                data-testid={`stt-select-${item.tier}`}
                                                onClick={() => {
                                                    updateSettings({
                                                        transcriptionTier: item.tier,
                                                        highAccuracyTranscription: item.tier !== 'bundled-tiny',
                                                    });
                                                    streamingTranscriber.prewarm(item.tier);
                                                    showToast(`Active Dictation AI: ${item.title}`, 'success');
                                                }}
                                                className={`flex-1 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-indigo-600 text-white'
                                                        : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/25'
                                                }`}
                                            >
                                                {isSelected ? 'Active' : 'Use Model'}
                                            </button>
                                            {item.tier !== 'bundled-tiny' && (
                                                <button
                                                    type="button"
                                                    onClick={() => void handleDeleteSttTier(item.tier)}
                                                    className="p-1.5 rounded-lg border border-light-border dark:border-dark-border text-light-text-secondary hover:text-red-500 cursor-pointer"
                                                    title={`Delete cached ${item.title}`}
                                                >
                                                    <Trash2 size={12} />
                                                </button>
                                            )}
                                        </>
                                    ) : (
                                        <button
                                            type="button"
                                            data-testid={`stt-download-${item.tier}`}
                                            disabled={Boolean(downloadingSttTier)}
                                            onClick={() => void handleDownloadSttTier(item.tier)}
                                            className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                                        >
                                            {isDownloading ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                                            <span>{isDownloading ? `${sttDownloadPct}%` : `Download (${item.size.replace(' download', '')})`}</span>
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Optional Online Browser/OS Speech Fallback Toggle */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-indigo-500/20">
                    <div className="flex items-center gap-2 min-w-0">
                        <Globe size={14} className="text-indigo-500 shrink-0" />
                        <div className="min-w-0">
                            <p className="text-xs font-bold">Online Browser/OS Speech for Live Dictation (Optional)</p>
                            <p className="text-[11px] opacity-70">
                                Uses your OS/browser speech recognition (0 MB) when connected, automatically falling back to your offline AI tier when offline.
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        data-testid="stt-browser-speech-toggle"
                        onClick={() => updateSettings({ useBrowserSpeechDictation: !useBrowserSpeechDictation })}
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer flex items-center ${
                            useBrowserSpeechDictation ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-700'
                        }`}
                    >
                        <span
                            className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                                useBrowserSpeechDictation ? 'translate-x-5' : 'translate-x-0'
                            }`}
                        />
                    </button>
                </div>
            </section>
        </div>
    );
};
