import React, { useEffect, useState } from 'react';
import {
    Volume2,
    Mic,
    Download,
    CheckCircle2,
    Loader2,
    Sparkles,
    Globe,
    X,
    Zap,
} from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { useAudioBibleStore, type PiperVoiceId } from '@/stores/audioBibleStore';
import { audioBibleController } from '@/lib/audio/audioBibleController';
import {
    streamingTranscriber,
    type TranscriptionModelCacheMap,
    type TranscriptionTier,
} from '@/lib/voice/streamingTranscriptionService';

const DISMISS_KEY = 'parchments_offline_packs_prompt_v1';
const SESSION_SHOWN_KEY = 'parchments_offline_packs_prompt_session_shown';

/**
 * Clean 1-time Offline Audio & Dictation Setup prompt:
 * - Runs automatically once when the app opens online (if onboarding is complete, not in Mini/Pulpit/Atlas,
 *   and the user hasn't yet installed an offline neural voice or upgraded speech-to-text model).
 * - Clearly recommends the BEST option for each capability (Piper Fast Neural for Audio Bible/Listen Now;
 *   Whisper Small Multilingual for Global Accents + Long Sermons, or Moonshine Base for Fastest Live Typing),
 *   plus optional Free Online Live Speech (0 MB).
 * - Can be reopened anytime via `window.dispatchEvent(new CustomEvent('parchments:open-offline-setup'))`.
 */
export const OfflinePacksPromptModal: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [preferredPiper, setPreferredPiper] = useState<PiperVoiceId>('en_GB-alan-medium');
    const [sttCache, setSttCache] = useState<TranscriptionModelCacheMap>({
        'bundled-tiny': { installed: true, cachedBytes: 43 * 1024 * 1024 },
        'moonshine-fast': { installed: false, cachedBytes: 0 },
        'whisper-small-global': { installed: false, cachedBytes: 0 },
    });
    const [downloadingStt, setDownloadingStt] = useState<TranscriptionTier | null>(null);
    const [sttPct, setSttPct] = useState(0);
    const [sttLabel, setSttLabel] = useState('');
    const [installingBundle, setInstallingBundle] = useState(false);

    const {
        isMiniMode,
        pulpitMode,
        isScriptureAtlasOpen,
        isSettingsModalOpen,
        isUserGuideOpen,
        transcriptionTier,
        useBrowserSpeechDictation,
        updateSettings,
        showToast,
    } = useUIStore();

    const {
        piperInstalledVoices,
        piperDownloadingVoiceId,
        piperDownloadProgress,
        piperDownloadLabel,
        piperError,
        kokoroPackStatus,
    } = useAudioBibleStore();

    const refreshAllCaches = async () => {
        await audioBibleController.checkAllPacksStatus(true).catch(() => {});
        const stt = await streamingTranscriber.checkModelsCache().catch(() => null);
        if (stt) setSttCache(stt);
        return stt;
    };

    // Listen for manual reopen requests from Settings -> Audio & Voices
    useEffect(() => {
        const onManualOpen = () => {
            void refreshAllCaches().then(() => setIsOpen(true));
        };
        window.addEventListener('parchments:open-offline-setup', onManualOpen);
        return () => window.removeEventListener('parchments:open-offline-setup', onManualOpen);
    }, []);

    // Automatic 1-time check on app startup when online
    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (!navigator.onLine) return;

        // Respect permanent dismissal or already prompted this session
        try {
            if (localStorage.getItem(DISMISS_KEY) === 'dismissed') return;
            if (sessionStorage.getItem(SESSION_SHOWN_KEY) === '1') return;
        } catch {
            return;
        }

        const timer = window.setTimeout(async () => {
            const ui = useUIStore.getState();
            if (
                ui.isMiniMode ||
                ui.pulpitMode ||
                ui.isScriptureAtlasOpen ||
                ui.isSettingsModalOpen ||
                ui.isUserGuideOpen
            ) {
                return;
            }
            // Wait until onboarding is done (don't stack on top of first-launch storage picker)
            const hasOnboarded =
                Boolean(localStorage.getItem('parchments-storage-foundation')) ||
                localStorage.getItem('parchments_has_seen_onboarding') === 'true' ||
                Boolean(localStorage.getItem('parchments_storage_choice'));
            if (!hasOnboarded) return;

            const stt = await refreshAllCaches();
            const audioSt = useAudioBibleStore.getState();

            const hasAudioVoice =
                audioSt.piperInstalledVoices.length > 0 || audioSt.kokoroPackStatus === 'ready';
            const hasUpgradedSpeech =
                Boolean(stt?.['whisper-small-global']?.installed) ||
                Boolean(stt?.['moonshine-fast']?.installed) ||
                ui.useBrowserSpeechDictation;

            // Pre-warm installed Piper voice quietly in background for instant playback!
            if (audioSt.piperInstalledVoices.length > 0) {
                void audioBibleController.prewarmInstalledVoice();
            }

            if (!hasAudioVoice || !hasUpgradedSpeech) {
                try {
                    sessionStorage.setItem(SESSION_SHOWN_KEY, '1');
                } catch {}
                setIsOpen(true);
            }
        }, 3200);

        return () => window.clearTimeout(timer);
    }, []);

    // Escape key dismissal
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !installingBundle && !downloadingStt && !piperDownloadingVoiceId) {
                setIsOpen(false);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, installingBundle, downloadingStt, piperDownloadingVoiceId]);

    if (!isOpen || isMiniMode || pulpitMode || isScriptureAtlasOpen || isSettingsModalOpen || isUserGuideOpen) {
        return null;
    }

    const hasPiperInstalled = piperInstalledVoices.length > 0;
    const hasKokoroInstalled = kokoroPackStatus === 'ready';
    const hasGlobalAccents = Boolean(sttCache['whisper-small-global']?.installed);
    const hasMoonshine = Boolean(sttCache['moonshine-fast']?.installed);
    const isBusy = Boolean(installingBundle || downloadingStt || piperDownloadingVoiceId);

    const handleDownloadPiper = async (voiceId: PiperVoiceId = preferredPiper) => {
        const ok = await audioBibleController.downloadPiperVoice(voiceId);
        if (ok) {
            useAudioBibleStore.getState().setEnginePreference('auto');
            useAudioBibleStore.getState().setPiperVoiceId(voiceId);
        }
        return ok;
    };

    const handleDownloadStt = async (tier: TranscriptionTier) => {
        if (downloadingStt) return false;
        setDownloadingStt(tier);
        setSttPct(2);
        setSttLabel(`Connecting for ${tier === 'whisper-small-global' ? 'Global Accents Studio' : 'Moonshine Fast'}...`);
        try {
            const updated = await streamingTranscriber.downloadModelTier(tier, (pct, label) => {
                setSttPct(pct);
                setSttLabel(label);
            });
            setSttCache(updated);
            updateSettings({
                transcriptionTier: tier,
                highAccuracyTranscription: tier !== 'bundled-tiny',
            });
            streamingTranscriber.prewarm(tier);
            showToast(
                tier === 'whisper-small-global'
                    ? 'Global Accents Studio AI ready offline!'
                    : 'Moonshine Fast Live Dictation ready offline!',
                'success'
            );
            return true;
        } catch (err: any) {
            showToast(`Download failed: ${err?.message || 'Check internet connection'}`, 'error');
            return false;
        } finally {
            setDownloadingStt(null);
            setSttPct(0);
            setSttLabel('');
        }
    };

    const handleInstallRecommendedBundle = async () => {
        if (isBusy) return;
        setInstallingBundle(true);
        try {
            if (!hasPiperInstalled) {
                await handleDownloadPiper(preferredPiper);
            }
            if (!hasGlobalAccents) {
                await handleDownloadStt('whisper-small-global');
            }
        } finally {
            setInstallingBundle(false);
        }
    };

    const handleDismissForever = () => {
        try {
            localStorage.setItem(DISMISS_KEY, 'dismissed');
        } catch {}
        setIsOpen(false);
    };

    return (
        <div
            data-testid="offline-packs-prompt-modal"
            className="fixed inset-0 z-[190] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onClick={(e) => {
                if (e.target === e.currentTarget && !isBusy) setIsOpen(false);
            }}
        >
            <div className="w-full max-w-xl rounded-2xl bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="px-5 py-4 border-b border-light-border dark:border-dark-border flex items-start justify-between gap-3 bg-primary/[0.04]">
                    <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
                            <Sparkles size={20} />
                        </div>
                        <div>
                            <h2 className="text-base font-extrabold text-light-text-primary dark:text-dark-text-primary">
                                Upgrade Offline Audio Bible &amp; Voice Dictation
                            </h2>
                            <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary mt-0.5 leading-relaxed">
                                Download once while online so your Audio Bible, Sermon Listen Now, and Voice Dictation work accurately and fast 100% offline.
                            </p>
                        </div>
                    </div>
                    {!isBusy && (
                        <button
                            type="button"
                            data-testid="offline-setup-close-btn"
                            onClick={() => setIsOpen(false)}
                            className="p-1.5 rounded-lg text-light-text-secondary hover:text-light-text-primary hover:bg-light-background dark:hover:bg-dark-background cursor-pointer"
                            title="Close"
                        >
                            <X size={16} />
                        </button>
                    )}
                </div>

                {/* Body */}
                <div className="p-5 overflow-y-auto space-y-4 custom-scrollbar">
                    {/* 1. Best Offline Audio Bible & Sermon Proof-Listening Voice */}
                    <section className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.04] space-y-3">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                                <Volume2 size={16} className="text-emerald-500 shrink-0" />
                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-light-text-primary dark:text-dark-text-primary">
                                    1. Offline Audio Bible &amp; Listen Now Voice
                                </h3>
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                    Best Overall · ~60 MB
                                </span>
                            </div>
                            {(hasPiperInstalled || hasKokoroInstalled) && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 size={13} /> Installed
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                            <strong>Piper Fast Offline Neural</strong> starts quickly (~2s), speaks at <strong>10× real-time</strong> with zero gaps between verses or sermon paragraphs, and reads biblical names accurately (<em>Zechariah, Melchizedek, Habakkuk</em>).
                        </p>

                        {piperDownloadingVoiceId && (
                            <div className="space-y-1">
                                <div className="h-1.5 rounded-full bg-light-border dark:bg-dark-border overflow-hidden">
                                    <div
                                        className="h-full bg-emerald-500 transition-all duration-200"
                                        style={{ width: `${Math.max(4, piperDownloadProgress)}%` }}
                                    />
                                </div>
                                <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                                    {piperDownloadLabel} ({piperDownloadProgress}%)
                                </p>
                            </div>
                        )}

                        {piperError && (
                            <p data-testid="offline-setup-piper-error" className="text-[11px] font-semibold text-red-500">
                                {piperError}
                            </p>
                        )}

                        {!hasPiperInstalled && (
                            <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                                <div className="flex items-center gap-1.5">
                                    {([
                                        { id: 'en_GB-alan-medium' as PiperVoiceId, label: 'Alan (British Male)' },
                                        { id: 'en_US-lessac-medium' as PiperVoiceId, label: 'Lessac (US Female)' },
                                    ]).map((v) => (
                                        <button
                                            key={v.id}
                                            type="button"
                                            disabled={isBusy}
                                            onClick={() => setPreferredPiper(v.id)}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                                preferredPiper === v.id
                                                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                                    : 'border-light-border dark:border-dark-border text-light-text-secondary hover:text-light-text-primary'
                                            }`}
                                        >
                                            {v.label}
                                        </button>
                                    ))}
                                </div>
                                <button
                                    type="button"
                                    data-testid="offline-setup-download-piper-btn"
                                    disabled={isBusy}
                                    onClick={() => void handleDownloadPiper(preferredPiper)}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black uppercase tracking-wider inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                                >
                                    {piperDownloadingVoiceId ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
                                    <span>Download (~60 MB)</span>
                                </button>
                            </div>
                        )}
                    </section>

                    {/* 2. Best Offline Dictation & Voice Notes Speech AI */}
                    <section className="p-4 rounded-xl border border-indigo-500/30 bg-indigo-500/[0.04] space-y-3">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2">
                                <Mic size={16} className="text-indigo-500 shrink-0" />
                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-light-text-primary dark:text-dark-text-primary">
                                    2. Dictation &amp; Voice Notes Speech AI
                                </h3>
                            </div>
                            {(hasGlobalAccents || hasMoonshine) && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 dark:text-indigo-300">
                                    <CheckCircle2 size={13} /> Upgraded
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                            The pre-bundled 43 MB Tiny model is US-accent-biased and struggles with biblical names. Pick the best engine for your voice:
                        </p>

                        {downloadingStt && (
                            <div className="space-y-1">
                                <div className="h-1.5 rounded-full bg-light-border dark:bg-dark-border overflow-hidden">
                                    <div
                                        className="h-full bg-indigo-500 transition-all duration-200"
                                        style={{ width: `${Math.max(4, sttPct)}%` }}
                                    />
                                </div>
                                <p className="text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
                                    {sttLabel} ({sttPct}%)
                                </p>
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {/* Best Overall Accuracy */}
                            <div className="p-3 rounded-xl border border-indigo-500/40 bg-light-surface dark:bg-dark-surface flex flex-col justify-between gap-2">
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-xs font-extrabold">Global Accents Studio</span>
                                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                                            Best Accuracy
                                        </span>
                                    </div>
                                    <p className="text-[10px] font-mono opacity-70">Whisper Small Multilingual · ~241 MB</p>
                                    <p className="text-[11px] opacity-80 leading-snug">
                                        Best for West African, British, Indian, Caribbean &amp; global accents + long voice sermons.
                                    </p>
                                </div>
                                {hasGlobalAccents ? (
                                    <button
                                        type="button"
                                        onClick={() => updateSettings({ transcriptionTier: 'whisper-small-global', highAccuracyTranscription: true })}
                                        className={`w-full py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer ${
                                            transcriptionTier === 'whisper-small-global'
                                                ? 'bg-indigo-600 text-white'
                                                : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                                        }`}
                                    >
                                        {transcriptionTier === 'whisper-small-global' ? 'Active' : 'Use Model'}
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        data-testid="offline-setup-download-small-btn"
                                        disabled={isBusy}
                                        onClick={() => void handleDownloadStt('whisper-small-global')}
                                        className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-wider inline-flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                                    >
                                        {downloadingStt === 'whisper-small-global' ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                                        <span>Download (~241 MB)</span>
                                    </button>
                                )}
                            </div>

                            {/* Fastest Live CPU Typing */}
                            <div className="p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex flex-col justify-between gap-2">
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-xs font-extrabold">Fast Live Dictation</span>
                                        <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-amber-500/15 text-amber-700 dark:text-amber-300 inline-flex items-center gap-0.5">
                                            <Zap size={9} /> 5× Faster
                                        </span>
                                    </div>
                                    <p className="text-[10px] font-mono opacity-70">Moonshine Base · ~64 MB</p>
                                    <p className="text-[11px] opacity-80 leading-snug">
                                        Ultra-fast (~150–450 ms/phrase) offline live typing with clean theological spelling.
                                    </p>
                                </div>
                                {hasMoonshine ? (
                                    <button
                                        type="button"
                                        onClick={() => updateSettings({ transcriptionTier: 'moonshine-fast', highAccuracyTranscription: true })}
                                        className={`w-full py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer ${
                                            transcriptionTier === 'moonshine-fast'
                                                ? 'bg-indigo-600 text-white'
                                                : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                                        }`}
                                    >
                                        {transcriptionTier === 'moonshine-fast' ? 'Active' : 'Use Model'}
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        data-testid="offline-setup-download-moonshine-btn"
                                        disabled={isBusy}
                                        onClick={() => void handleDownloadStt('moonshine-fast')}
                                        className="w-full py-1.5 rounded-lg bg-light-background dark:bg-dark-background border border-indigo-500/40 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10 text-[10px] font-black uppercase tracking-wider inline-flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                                    >
                                        {downloadingStt === 'moonshine-fast' ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                                        <span>Download (~64 MB)</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Zero-Download Instant Online Speech Option */}
                        <div className="flex items-center justify-between gap-3 pt-2 border-t border-indigo-500/20">
                            <div className="flex items-center gap-2 min-w-0">
                                <Globe size={14} className="text-indigo-500 shrink-0" />
                                <div className="min-w-0">
                                    <p className="text-[11px] font-bold">Also enable Instant Online Live Speech (0 MB)</p>
                                    <p className="text-[10px] opacity-75">
                                        Streams live words in &lt;200 ms when online, seamlessly falling back to your offline AI when offline.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                data-testid="offline-setup-online-speech-toggle"
                                onClick={() => updateSettings({ useBrowserSpeechDictation: !useBrowserSpeechDictation })}
                                className={`w-10 h-5.5 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer flex items-center ${
                                    useBrowserSpeechDictation ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-700'
                                }`}
                            >
                                <span
                                    className={`w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                                        useBrowserSpeechDictation ? 'translate-x-4.5' : 'translate-x-0'
                                    }`}
                                />
                            </button>
                        </div>
                    </section>
                </div>

                {/* Footer Actions */}
                <div className="px-5 py-3.5 border-t border-light-border dark:border-dark-border bg-light-background/50 dark:bg-dark-background/40 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            data-testid="offline-setup-dismiss-btn"
                            disabled={isBusy}
                            onClick={handleDismissForever}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold text-light-text-secondary hover:text-light-text-primary disabled:opacity-50 cursor-pointer"
                        >
                            Don&apos;t Show Again
                        </button>
                        <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setIsOpen(false)}
                            className="px-3 py-1.5 rounded-lg border border-light-border dark:border-dark-border text-xs font-bold text-light-text-secondary hover:text-light-text-primary disabled:opacity-50 cursor-pointer"
                        >
                            Remind Me Later
                        </button>
                    </div>
                    {(!hasPiperInstalled || !hasGlobalAccents) ? (
                        <button
                            type="button"
                            data-testid="offline-setup-install-best-btn"
                            disabled={isBusy}
                            onClick={() => void handleInstallRecommendedBundle()}
                            className="px-4 py-2 rounded-xl bg-primary text-[#121212] font-black text-xs uppercase tracking-wider shadow-sm hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            {installingBundle ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                            <span>
                                {installingBundle
                                    ? 'Installing...'
                                    : !hasPiperInstalled && !hasGlobalAccents
                                        ? 'Install Best Pair (~301 MB)'
                                        : !hasPiperInstalled
                                            ? 'Install Piper Voice (~60 MB)'
                                            : 'Install Global Accents (~241 MB)'}
                            </span>
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={handleDismissForever}
                            className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-black text-xs uppercase tracking-wider cursor-pointer"
                        >
                            All Set — Done
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};
