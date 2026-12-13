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
} from 'lucide-react';
import {
    CURATED_KOKORO_VOICES,
    useAudioBibleStore,
    type KokoroVoiceId,
} from '@/stores/audioBibleStore';
import { audioBibleController } from '@/lib/audio/audioBibleController';
import {
    BIBLICAL_AUDITION_GAUNTLET,
    BUILTIN_BIBLICAL_PRONUNCIATIONS,
    normalizeTextForBiblicalTTS,
} from '@/lib/audio/biblicalPronunciation';

const QUICK_CUSTOM_PRESETS = [
    { word: 'Yahweh', spoken: 'Yah-way', note: 'Divine covenant name' },
    { word: 'Yeshua', spoken: 'Yeh-shoo-ah', note: 'Hebrew name of Jesus' },
    { word: 'Elohim', spoken: 'El-oh-heem', note: 'Hebrew title for God' },
    { word: 'Adonai', spoken: 'Ad-oh-nye', note: 'Lord / Master' },
];

export const AudioSettingsTab: React.FC = () => {
    const {
        enginePreference,
        kokoroVoiceId,
        kokoroQuoteVoiceId,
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
        setKokoroVoiceId,
        setKokoroQuoteVoiceId,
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

    useEffect(() => {
        void audioBibleController.checkKokoroPackStatus();
        const refreshVoices = () => setOsVoices(audioBibleController.getAvailableOsVoices());
        refreshVoices();
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
            return () => window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
        }
    }, []);

    const handleAddCustomPronunciation = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newWord.trim() || !newSpoken.trim()) return;
        upsertCustomPronunciation({ word: newWord, spoken: newSpoken, note: newNote });
        setNewWord('');
        setNewSpoken('');
        setNewNote('');
    };

    const handleAudition = async (id: string, text: string, voiceId?: KokoroVoiceId, forceEngine?: 'kokoro' | 'os') => {
        setAuditioningId(id);
        try {
            await audioBibleController.auditionSample(text, { voiceId, forceEngine });
        } finally {
            setAuditioningId((cur) => (cur === id ? null : cur));
        }
    };

    const cachedMb = kokoroCachedBytes > 0 ? `${(kokoroCachedBytes / (1024 * 1024)).toFixed(1)} MB` : '~86 MB';

    return (
        <div data-testid="audio-settings-tab" className="space-y-6 pb-4">
            {/* 1. Studio Neural Voice Pack Manager (Kokoro-82M) */}
            <section className="p-4 rounded-2xl border border-primary/25 bg-primary/[0.04] space-y-3">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <Sparkles size={16} className="text-primary" />
                            <h3 className="text-sm font-extrabold text-light-text-primary dark:text-dark-text-primary">
                                Studio Offline Neural Voice Pack (Kokoro-82M)
                            </h3>
                            {kokoroPackStatus === 'ready' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                    <CheckCircle2 size={11} /> Offline Ready
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary leading-relaxed max-w-xl">
                            One single ~86 MB open-source pack (Apache 2.0) unlocks 6 calm studio narrators that read{' '}
                            <strong>every Bible translation</strong> (including custom imports) and{' '}
                            <strong>your own sermon notes</strong> 100% offline with zero API fees.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        {kokoroPackStatus === 'ready' ? (
                            <button
                                type="button"
                                data-testid="audio-delete-kokoro-btn"
                                onClick={() => void audioBibleController.deleteKokoroPack()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-bold cursor-pointer"
                            >
                                <Trash2 size={13} />
                                <span>Remove ({cachedMb})</span>
                            </button>
                        ) : (
                            <button
                                type="button"
                                data-testid="audio-download-kokoro-btn"
                                disabled={kokoroPackStatus === 'downloading'}
                                onClick={() => void audioBibleController.downloadKokoroPack()}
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
                                        : 'Download Studio Pack (~86 MB)'}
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
                            Runtime: <strong className="uppercase">{kokoroActiveDevice}</strong> (quantized q8 · cached locally)
                        </span>
                    </div>
                )}
            </section>

            {/* 2. Curated Calm Narrator Voices */}
            <section className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                        <h4 className="text-xs font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                            Curated Neural Narrator Voices
                        </h4>
                        <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary opacity-75">
                            Choose your primary Scripture narrator and a distinct voice for Scripture quotes during sermon proof-listening.
                        </p>
                    </div>
                    <select
                        aria-label="Audio Engine Priority"
                        value={enginePreference}
                        onChange={(e) => setEnginePreference(e.target.value as any)}
                        className="px-2.5 py-1.5 rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-xs font-bold cursor-pointer"
                    >
                        <option value="auto">Engine: Auto (Neural if Installed)</option>
                        <option value="kokoro">Engine: Studio Neural (Kokoro-82M)</option>
                        <option value="os">Engine: Native OS Voice (0 MB)</option>
                    </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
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
                                        <p className="text-xs font-extrabold text-light-text-primary dark:text-dark-text-primary">
                                            {voice.name}
                                        </p>
                                        <p className="text-[10px] font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                                            {voice.accent} · {voice.gender}
                                        </p>
                                    </div>
                                    {isSelected && <CheckCircle2 size={14} className="text-primary shrink-0" />}
                                </div>
                                <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary opacity-85">
                                    {voice.tone}
                                </p>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        void handleAudition(
                                            voice.id,
                                            'The LORD is my shepherd; I shall not want.',
                                            voice.id
                                        );
                                    }}
                                    className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border hover:border-primary text-[10px] font-bold cursor-pointer"
                                >
                                    {isAuditioning ? <Loader2 size={11} className="animate-spin text-primary" /> : <Play size={11} className="text-primary" />}
                                    <span>Test Voice</span>
                                </button>
                            </div>
                        );
                    })}
                </div>

                {/* Secondary Voice for Sermon Proof-Listening Scripture Quotes + Native OS Voice Picker */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-background/40 dark:bg-dark-background/40 space-y-1.5">
                        <span className="block text-[11px] font-extrabold">Scripture Blockquote Voice (Sermon Proof-Listening)</span>
                        <select
                            value={kokoroQuoteVoiceId}
                            onChange={(e) => setKokoroQuoteVoiceId(e.target.value as KokoroVoiceId)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-xs font-semibold"
                        >
                            {CURATED_KOKORO_VOICES.map((v) => (
                                <option key={v.id} value={v.id}>
                                    {v.name} ({v.accent} {v.gender})
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-background/40 dark:bg-dark-background/40 space-y-1.5">
                        <span className="block text-[11px] font-extrabold">Native OS Fallback Voice (Instant, 0 MB)</span>
                        <select
                            value={osVoiceUri || ''}
                            onChange={(e) => setOsVoiceUri(e.target.value || null)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-xs font-semibold"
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

            {/* 3. Reading Cadence & Punctuation Controls */}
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
                            <option value="speak">Speak calmly (“Say-lah”)</option>
                            <option value="skip">Skip silently</option>
                        </select>
                    </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input
                            type="checkbox"
                            checked={announceChapterHeading}
                            onChange={(e) => setAnnounceChapterHeading(e.target.checked)}
                            className="accent-primary"
                        />
                        <span>Announce Chapter Title</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input
                            type="checkbox"
                            checked={announceVerseNumbers}
                            onChange={(e) => setAnnounceVerseNumbers(e.target.checked)}
                            className="accent-primary"
                        />
                        <span>Speak Verse Numbers</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input
                            type="checkbox"
                            checked={autoAdvanceChapter}
                            onChange={(e) => setAutoAdvanceChapter(e.target.checked)}
                            className="accent-primary"
                        />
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
                            Add custom phonetic spellings for Hebrew/Greek names, theological terms, or local names. These take top priority over our {BUILTIN_BIBLICAL_PRONUNCIATIONS.length}+ built-in Biblical rules.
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

                {/* Quick-add preset chips */}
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

                {/* Add custom entry form */}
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
                        placeholder="Spoken as (e.g. Yah-way)"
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

                {/* Active custom rules list */}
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

            {/* 5. Biblical Pronunciation & Punctuation Gauntlet (Live Verification) */}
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
                                <p className="text-[10px] font-mono opacity-65">
                                    Spoken feed: {normalized}
                                </p>
                            </div>
                        );
                    })}
                </div>
            </section>
        </div>
    );
};
