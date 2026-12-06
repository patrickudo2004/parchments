/**
 * BiblicalStudyVaultStudio — Unified Scripture Study Vault inside Scripture Atlas:
 *  1) Names & Titles of God & Jesus (1-click Spoken Pronunciation via strongsAudioService + Strong's Modal!)
 *  2) Messianic Prophecies & NT Fulfillments (LIVE AES-GCM decrypted OT & NT verses side-by-side!)
 *  3) Gospel Harmony (4-column Matthew/Mark/Luke/John on Desktop/Tablet, Gospel pills on Mobile — LIVE decrypted!)
 *  4) Biblical Covenants Spine (Eden → New Covenant)
 *  5) Parables & Miracles Explorer
 *  6) Archaeology & Manuscript Witnesses (opt-in Wikimedia museum photos with explicit attribution)
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
    Volume2,
    Sparkles,
    BookOpen,
    PenLine,
    Hash,
    Columns,
    ScrollText,
    Lightbulb,
    Landmark,
    ShieldCheck,
    ExternalLink,
    Loader2,
    Music,
    Info,
    ChevronDown,
    ChevronUp,
} from 'lucide-react';
import {
    DIVINE_NAMES,
    MESSIANIC_PROPHECIES,
    GOSPEL_HARMONY_EVENTS,
    BIBLICAL_COVENANTS,
    BIBLICAL_MUSICAL_INSTRUMENTS,
    PARABLES_AND_MIRACLES,
    ARCHAEOLOGY_WITNESSES,
    type MessianicProphecyEntry,
} from '@/lib/atlas/atlasStudyVaultData';
import { getDecryptedVersePreviewWithMeta, fetchMuseumWitnessMedia, type WikiContextCard } from '@/lib/atlas/atlasDataService';
import { strongsAudioService } from '@/lib/bible/strongsAudioService';
import { useUIStore } from '@/stores/uiStore';
import {
    type AtlasNoteSnippet,
    buildAtlasHtmlTable,
    escapeAtlasHtml,
} from '@/lib/atlas/atlasNoteBridge';

export type StudyVaultSubTab = 'names' | 'prophecies' | 'harmony' | 'covenants' | 'instruments' | 'parables' | 'archaeology';
type YhwhStyle = 'yahweh' | 'jehovah' | 'adonai';

interface BiblicalStudyVaultStudioProps {
    isDark: boolean;
    versionId: string;
    initialSubTab?: StudyVaultSubTab;
    deepLinkNonce?: number;
    onOpenPassage: (bookIdx: number, chapter: number, verse?: number | null) => void;
    onSendToNote: (snippet: AtlasNoteSnippet) => void;
}

interface CachedVaultVerse {
    text: string;
    resolvedVersionId: string;
    isFallback: boolean;
}

export const BiblicalStudyVaultStudio: React.FC<BiblicalStudyVaultStudioProps> = ({
    versionId,
    initialSubTab = 'names',
    deepLinkNonce = 0,
    onOpenPassage,
    onSendToNote,
}) => {
    const { toggleStrongsModal } = useUIStore();
    const [subTab, setSubTab] = useState<StudyVaultSubTab>(initialSubTab);
    const [speakingId, setSpeakingId] = useState<string | null>(null);
    const [yhwhStyle, setYhwhStyle] = useState<YhwhStyle>('yahweh');
    const [showYhwhNote, setShowYhwhNote] = useState(false);
    const [expandedCovenantId, setExpandedCovenantId] = useState<string | null>('cov-abrahamic');
    const [instFilter, setInstFilter] = useState<'All' | 'Strings' | 'Wind & Brass' | 'Percussion'>('All');

    // Messianic Prophecies & Gospel Harmony live decrypted text cache (includes fallback version metadata per GEMINI.md!)
    const [prophecyCat, setProphecyCat] = useState<'All' | MessianicProphecyEntry['category']>('All');
    const [verseCache, setVerseCache] = useState<Record<string, CachedVaultVerse>>({});
    const [failedArchImgs, setFailedArchImgs] = useState<Record<string, boolean>>({});

    // Gospel Harmony state
    const [selectedHarmonyId, setSelectedHarmonyId] = useState<string>(GOSPEL_HARMONY_EVENTS[0].id);
    const [mobileGospelFilter, setMobileGospelFilter] = useState<'Matthew' | 'Mark' | 'Luke' | 'John'>('Matthew');

    // Parables/Miracles filter
    const [pmFilter, setPmFilter] = useState<'All' | 'Parable' | 'Miracle'>('All');

    // Archaeology opt-in Wikimedia photos
    const [archMediaOptIn, setArchMediaOptIn] = useState(false);
    const [archCards, setArchCards] = useState<Record<string, WikiContextCard>>({});
    const [archLoading, setArchLoading] = useState(false);

    useEffect(() => {
        setSubTab(initialSubTab);
    }, [initialSubTab, deepLinkNonce]);

    // Subscribe to audio playback state
    useEffect(() => {
        const unsub = strongsAudioService.subscribe((st) => setSpeakingId(st.speakingId));
        return () => unsub();
    }, []);

    // Parallel live decrypt OT & NT verses when Prophecies tab is open (AES-GCM decrypted via bibleCryptoService!)
    useEffect(() => {
        if (subTab !== 'prophecies') return;
        let cancelled = false;
        (async () => {
            const tasks: Array<{ key: string; book: string; chapter: number; verse: number }> = [];
            for (const p of MESSIANIC_PROPHECIES) {
                const otKey = `${versionId}:${p.otBook}:${p.otChapter}:${p.otVerse}`;
                const ntKey = `${versionId}:${p.ntBook}:${p.ntChapter}:${p.ntVerse}`;
                if (!verseCache[otKey]) tasks.push({ key: otKey, book: p.otBook, chapter: p.otChapter, verse: p.otVerse });
                if (!verseCache[ntKey]) tasks.push({ key: ntKey, book: p.ntBook, chapter: p.ntChapter, verse: p.ntVerse });
            }
            if (tasks.length === 0) return;
            const entries = await Promise.all(
                tasks.map(async (t) => {
                    const meta = await getDecryptedVersePreviewWithMeta(versionId, t.book, t.chapter, t.verse);
                    return [t.key, meta] as const;
                })
            );
            if (!cancelled) {
                const next: Record<string, CachedVaultVerse> = {};
                for (const [k, meta] of entries) {
                    if (meta.text) next[k] = meta;
                }
                if (Object.keys(next).length > 0) {
                    setVerseCache((prev) => ({ ...prev, ...next }));
                }
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [subTab, versionId]);

    // Parallel live decrypt 4 parallel Gospel verses when Gospel Harmony event changes
    const selectedHarmony = useMemo(
        () => GOSPEL_HARMONY_EVENTS.find((e) => e.id === selectedHarmonyId) || GOSPEL_HARMONY_EVENTS[0],
        [selectedHarmonyId]
    );

    useEffect(() => {
        if (subTab !== 'harmony') return;
        let cancelled = false;
        (async () => {
            const entries = await Promise.all(
                selectedHarmony.parallels.map(async (slot) => {
                    const key = `${versionId}:${slot.gospel}:${slot.chapter}:${slot.verse}`;
                    if (verseCache[key]) return null;
                    const meta = await getDecryptedVersePreviewWithMeta(versionId, slot.gospel, slot.chapter, slot.verse);
                    return meta.text ? ([key, meta] as const) : null;
                })
            );
            if (!cancelled) {
                const next: Record<string, CachedVaultVerse> = {};
                for (const item of entries) {
                    if (item) next[item[0]] = item[1];
                }
                if (Object.keys(next).length > 0) {
                    setVerseCache((prev) => ({ ...prev, ...next }));
                }
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [subTab, selectedHarmony, versionId]);

    // Opt-in Multi-Source Museum Photos (The Met Open Access CC0 + Wikimedia Commons + Wikipedia REST) keyed 1-to-1!
    useEffect(() => {
        if (!archMediaOptIn || subTab !== 'archaeology') return;
        let cancelled = false;
        setArchLoading(true);
        fetchMuseumWitnessMedia(
            ARCHAEOLOGY_WITNESSES.map((w) => ({
                id: w.id,
                wikiTopic: w.wikiTopic,
                commonsFile: w.commonsFile,
                metObjectId: w.metObjectId,
            }))
        )
            .then((map) => {
                if (cancelled) return;
                setArchCards(map);
                setArchLoading(false);
            })
            .catch(() => {
                if (!cancelled) setArchLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, [archMediaOptIn, subTab]);

    const filteredProphecies = useMemo(
        () =>
            prophecyCat === 'All'
                ? MESSIANIC_PROPHECIES
                : MESSIANIC_PROPHECIES.filter((p) => p.category === prophecyCat),
        [prophecyCat]
    );

    const filteredPM = useMemo(
        () =>
            pmFilter === 'All'
                ? PARABLES_AND_MIRACLES
                : PARABLES_AND_MIRACLES.filter((x) => x.kind === pmFilter),
        [pmFilter]
    );

    return (
        <div
            data-testid="atlas-study-vault-studio"
            className="w-full h-full flex flex-col overflow-hidden bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary"
        >
            {/* Sub-Navigation Pills */}
            <div className="px-4 py-2.5 border-b border-light-border dark:border-dark-border bg-light-surface/90 dark:bg-dark-surface/90 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                {([
                    { id: 'names', label: 'Names of God', icon: Sparkles },
                    { id: 'prophecies', label: 'Messianic Prophecies', icon: ScrollText },
                    { id: 'harmony', label: 'Gospel Harmony', icon: Columns },
                    { id: 'covenants', label: 'Covenants', icon: BookOpen },
                    { id: 'instruments', label: 'Musical Instruments', icon: Music },
                    { id: 'parables', label: 'Parables & Miracles', icon: Lightbulb },
                    { id: 'archaeology', label: 'Archaeology & Manuscripts', icon: Landmark },
                ] as const).map((t) => {
                    const Icon = t.icon;
                    const active = subTab === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            data-testid={`vault-tab-${t.id}`}
                            onClick={() => setSubTab(t.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                                active
                                    ? 'bg-primary text-[#121212] shadow-sm'
                                    : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75 hover:opacity-100'
                            }`}
                        >
                            <Icon size={13} />
                            <span>{t.label}</span>
                        </button>
                    );
                })}
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6">
                <div className="max-w-6xl mx-auto space-y-5">
                    {/* 1. NAMES & TITLES OF GOD & JESUS (FULL-PHRASE PRONUNCIATION + YHWH STYLE + CLICKABLE ORIGINAL SCRIPT!) */}
                    {subTab === 'names' && (
                        <>
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-lg sm:text-xl font-black tracking-tight">
                                        Names &amp; Titles of God &amp; Jesus
                                    </h2>
                                    <p className="text-xs opacity-75">
                                        Tap <strong>Hear</strong> for full-phrase pronunciation (including compound names &amp; Alpha &amp; Omega), or tap ANY Hebrew/Greek script to open Strong’s Lexicon!
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {/* YHWH Pronunciation Preference */}
                                    <div className="flex items-center p-0.5 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface text-[10.5px]">
                                        <span className="px-2 font-black opacity-60">YHWH:</span>
                                        {(['yahweh', 'jehovah', 'adonai'] as const).map((st) => (
                                            <button
                                                key={st}
                                                type="button"
                                                data-testid={`yhwh-style-${st}`}
                                                onClick={() => setYhwhStyle(st)}
                                                className={`px-2 py-1 rounded-lg font-black capitalize cursor-pointer transition-colors ${
                                                    yhwhStyle === st ? 'bg-primary text-[#121212]' : 'opacity-70 hover:opacity-100'
                                                }`}
                                            >
                                                {st}
                                            </button>
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        data-testid="yhwh-info-btn"
                                        onClick={() => setShowYhwhNote((v) => !v)}
                                        className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-bold flex items-center gap-1 cursor-pointer ${
                                            showYhwhNote
                                                ? 'bg-sky-500/20 border-sky-400 text-sky-400'
                                                : 'border-light-border dark:border-dark-border opacity-80'
                                        }`}
                                    >
                                        <Info size={12} /> About YHWH
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onSendToNote({
                                                title: 'Names & Titles of God in Scripture',
                                                reference: 'Genesis 1 – Revelation 22',
                                                html: `<h2>Names &amp; Titles of God &amp; Jesus</h2>${buildAtlasHtmlTable(
                                                    ['Name', 'Original', 'Strong’s', 'Meaning', 'Key Reference'],
                                                    DIVINE_NAMES.map((n) => [n.name, n.originalScript, n.strongsId, n.meaning, n.firstOrKeyRef])
                                                )}`,
                                                summary: `${DIVINE_NAMES.length} foundational Hebrew & Greek names of God and Jesus.`,
                                                sourceWing: 'study-vault',
                                            })
                                        }
                                        className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <PenLine size={12} className="text-primary" /> Insert Table
                                    </button>
                                </div>
                            </div>

                            {showYhwhNote && (
                                <div
                                    data-testid="yhwh-scholarly-note"
                                    className="rounded-2xl border border-sky-500/40 bg-sky-500/10 p-3.5 text-xs space-y-1"
                                >
                                    <p className="font-black text-sky-400">
                                        Tetragrammaton (יהוה · YHWH) — Why Yahweh, Jehovah, and Adonai?
                                    </p>
                                    <p className="leading-relaxed opacity-90">
                                        Ancient Hebrew wrote only four consonants (<strong>Y-H-W-H</strong>). Out of reverence, Jewish readers pronounced <strong>Adonai</strong> (“Lord”) aloud. Centuries later, Masoretic scribes placed the vowels of <em>Adonai</em> under <em>YHWH</em> as a reminder — which Renaissance Latin scholars combined into <strong>Jehovah</strong> (featured in classic KJV &amp; hymns). Modern Semitic scholarship reconstructs the original biblical pronunciation as <strong>Yahweh</strong>. Choose whichever respectful style you prefer above!
                                    </p>
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                                {DIVINE_NAMES.map((n) => {
                                    const speakKey = `DIVINE:${n.id}`;
                                    const isSpeaking = speakingId === speakKey.toUpperCase();
                                    const yhwhPrefixWord = yhwhStyle === 'yahweh' ? 'Yahweh' : yhwhStyle === 'jehovah' ? 'Jehovah' : 'Adonai';
                                    const yhwhPronPrefix = yhwhStyle === 'yahweh' ? 'yah-weh' : yhwhStyle === 'jehovah' ? 'je-ho-vah' : 'ah-doh-nye';
                                    const displayTitle = n.usesYhwhPrefix
                                        ? n.id === 'yhwh'
                                            ? `YHWH (${yhwhPrefixWord} · The LORD)`
                                            : n.name.replace(/^YHWH/i, yhwhPrefixWord)
                                        : n.name;
                                    const displayPron = n.usesYhwhPrefix
                                        ? n.pronunciation.replace(/^yah-weh/i, yhwhPronPrefix)
                                        : n.pronunciation;
                                    const resolvedSpoken = n.usesYhwhPrefix
                                        ? `${yhwhStyle === 'yahweh' ? 'yahweh' : yhwhStyle === 'jehovah' ? 'jehovah' : 'adonai'}${n.yhwhSuffixPhonetic ? ` ${n.yhwhSuffixPhonetic}` : ''}`
                                        : n.spokenPhonetic;
                                    return (
                                        <div
                                            key={n.id}
                                            data-testid={`vault-name-card-${n.id}`}
                                            className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 space-y-2 shadow-xs"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <h3 className="font-black text-sm">{displayTitle}</h3>
                                                    <p className="text-[11px] opacity-65">
                                                        {n.transliteration} · <em>/{displayPron}/</em>
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    data-testid={`vault-script-strongs-${n.id}`}
                                                    onClick={() => toggleStrongsModal(n.strongsId)}
                                                    title={`Click to open Strong's ${n.strongsId}`}
                                                    className="text-lg font-serif text-primary hover:underline shrink-0 cursor-pointer px-1.5 py-0.5 rounded-lg hover:bg-primary/15 transition-colors"
                                                >
                                                    {n.originalScript}
                                                </button>
                                            </div>
                                            <p className="text-xs font-bold text-primary">{n.meaning}</p>
                                            <p className="text-[11px] opacity-80 leading-relaxed">{n.devotionalNote}</p>
                                            <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                                                <button
                                                    type="button"
                                                    data-testid={`vault-speak-${n.id}`}
                                                    onClick={() =>
                                                        strongsAudioService.speakCustomPhrase(
                                                            speakKey,
                                                            resolvedSpoken,
                                                            n.originalScript,
                                                            n.testament === 'OT',
                                                            n.usesYhwhPrefix ? 'biblical' : undefined
                                                        )
                                                    }
                                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer transition-all ${
                                                        isSpeaking
                                                            ? 'bg-emerald-500 text-white'
                                                            : 'bg-primary text-[#121212] hover:bg-primary-hover'
                                                    }`}
                                                >
                                                    <Volume2 size={11} /> {isSpeaking ? 'Speaking...' : 'Hear'}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => toggleStrongsModal(n.strongsId)}
                                                    className="px-2 py-1 rounded-lg border border-light-border dark:border-dark-border hover:border-primary text-[10px] font-bold flex items-center gap-0.5 cursor-pointer"
                                                >
                                                    <Hash size={10} /> {n.strongsId}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenPassage(n.bookIdx, n.chapter, n.verse)}
                                                    className="ml-auto text-[10px] font-black text-primary hover:underline cursor-pointer"
                                                >
                                                    {n.firstOrKeyRef} →
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    {/* 2. MESSIANIC PROPHECIES & NT FULFILLMENTS (LIVE DECRYPTED SIDE-BY-SIDE!) */}
                    {subTab === 'prophecies' && (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-lg sm:text-xl font-black tracking-tight">
                                        Messianic Prophecies &amp; New Testament Fulfillments
                                    </h2>
                                    <p className="text-xs opacity-75">
                                        Live decrypted Old &amp; New Testament scripture displayed side-by-side from your active translation ({versionId.toUpperCase()}).
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-1">
                                    {(['All', 'Birth & Lineage', 'Ministry', 'Passion & Cross', 'Resurrection & Reign'] as const).map((cat) => (
                                        <button
                                            key={cat}
                                            type="button"
                                            onClick={() => setProphecyCat(cat)}
                                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                                                prophecyCat === cat
                                                    ? 'bg-primary/15 text-primary border-primary/40'
                                                    : 'bg-light-surface dark:bg-dark-surface border-light-border dark:border-dark-border opacity-70'
                                            }`}
                                        >
                                            {cat}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-3">
                                {filteredProphecies.map((p) => {
                                    const otMeta = verseCache[`${versionId}:${p.otBook}:${p.otChapter}:${p.otVerse}`];
                                    const ntMeta = verseCache[`${versionId}:${p.ntBook}:${p.ntChapter}:${p.ntVerse}`];
                                    const otTxt = otMeta?.text;
                                    const ntTxt = ntMeta?.text;
                                    return (
                                        <div
                                            key={p.id}
                                            data-testid={`vault-prophecy-${p.id}`}
                                            className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 space-y-2.5"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div>
                                                    <span className="text-[9.5px] font-black uppercase tracking-wider text-primary">
                                                        {p.category}
                                                    </span>
                                                    <h3 className="font-black text-sm">{p.theme}</h3>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onSendToNote({
                                                            title: `Prophecy — ${p.theme}`,
                                                            reference: `${p.otRef} → ${p.ntRef}`,
                                                            html: `<h3>${escapeAtlasHtml(p.theme)}</h3><blockquote><p><strong>${escapeAtlasHtml(p.otRef)} (${escapeAtlasHtml((otMeta?.resolvedVersionId || versionId).toUpperCase())}):</strong> ${escapeAtlasHtml(otTxt || p.summary)}</p></blockquote><blockquote><p><strong>${escapeAtlasHtml(p.ntRef)} (${escapeAtlasHtml((ntMeta?.resolvedVersionId || versionId).toUpperCase())}):</strong> ${escapeAtlasHtml(ntTxt || '')}</p></blockquote>`,
                                                            summary: `${p.otRef} → ${p.ntRef}`,
                                                            sourceWing: 'study-vault',
                                                        })
                                                    }
                                                    className="px-2.5 py-1 rounded-lg border border-light-border dark:border-dark-border hover:border-primary text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                                >
                                                    <PenLine size={10} /> Note
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                <div className="p-3 rounded-xl bg-amber-500/8 border border-amber-500/25 space-y-1">
                                                    <div className="flex items-center justify-between gap-1">
                                                        <span className="text-[10px] font-black uppercase text-amber-700 dark:text-amber-400">
                                                            OT Promise · {p.otRef}
                                                            {otMeta?.isFallback && (
                                                                <span className="ml-1 px-1 py-0.5 rounded bg-amber-500/20 text-[9px]">
                                                                    {otMeta.resolvedVersionId.toUpperCase()}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => onOpenPassage(p.otBookIdx, p.otChapter, p.otVerse)}
                                                            className="text-[10px] font-bold text-primary hover:underline cursor-pointer"
                                                        >
                                                            Read →
                                                        </button>
                                                    </div>
                                                    <p className="font-serif text-xs leading-relaxed opacity-90">
                                                        {otTxt || 'Loading verse...'}
                                                    </p>
                                                </div>
                                                <div className="p-3 rounded-xl bg-emerald-500/8 border border-emerald-500/25 space-y-1">
                                                    <div className="flex items-center justify-between gap-1">
                                                        <span className="text-[10px] font-black uppercase text-emerald-700 dark:text-emerald-400">
                                                            NT Fulfillment · {p.ntRef}
                                                            {ntMeta?.isFallback && (
                                                                <span className="ml-1 px-1 py-0.5 rounded bg-emerald-500/20 text-[9px]">
                                                                    {ntMeta.resolvedVersionId.toUpperCase()}
                                                                </span>
                                                            )}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => onOpenPassage(p.ntBookIdx, p.ntChapter, p.ntVerse)}
                                                            className="text-[10px] font-bold text-primary hover:underline cursor-pointer"
                                                        >
                                                            Read →
                                                        </button>
                                                    </div>
                                                    <p className="font-serif text-xs leading-relaxed opacity-90">
                                                        {ntTxt || 'Loading verse...'}
                                                    </p>
                                                </div>
                                            </div>
                                            <p className="text-[11px] opacity-75">{p.summary}</p>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    {/* 3. GOSPEL HARMONY (4 COLUMNS DESKTOP/TABLET · GOSPEL PILLS MOBILE) */}
                    {subTab === 'harmony' && (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-lg sm:text-xl font-black tracking-tight">
                                        Four-Gospel Harmony (Matthew · Mark · Luke · John)
                                    </h2>
                                    <p className="text-xs opacity-75">
                                        Compare parallel Gospel accounts side-by-side from your Bible library.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        onSendToNote({
                                            title: `Gospel Harmony — ${selectedHarmony.title}`,
                                            reference: selectedHarmony.parallels.map((s) => s.refLabel).join(' · '),
                                            html: `<h2>${escapeAtlasHtml(selectedHarmony.title)}</h2><p><em>${escapeAtlasHtml(selectedHarmony.location)}</em> — ${escapeAtlasHtml(selectedHarmony.summary)}</p>${buildAtlasHtmlTable(
                                                ['Gospel', 'Reference', 'Verse Text'],
                                                selectedHarmony.parallels.map((slot) => {
                                                    const m = verseCache[`${versionId}:${slot.gospel}:${slot.chapter}:${slot.verse}`];
                                                    return [slot.gospel, slot.refLabel, m?.text || ''];
                                                })
                                            )}`,
                                            summary: `${selectedHarmony.phase} · 4-Gospel parallel comparison`,
                                            sourceWing: 'study-vault',
                                        })
                                    }
                                    className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                    <PenLine size={12} className="text-primary" /> Insert Parallel Table
                                </button>
                            </div>

                            <div className="flex gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                                {GOSPEL_HARMONY_EVENTS.map((ev) => (
                                    <button
                                        key={ev.id}
                                        type="button"
                                        data-testid={`harmony-event-${ev.id}`}
                                        onClick={() => setSelectedHarmonyId(ev.id)}
                                        className={`px-3 py-2 rounded-xl border text-left shrink-0 cursor-pointer transition-all ${
                                            ev.id === selectedHarmony.id
                                                ? 'bg-primary/15 border-primary text-primary'
                                                : 'bg-light-surface dark:bg-dark-surface border-light-border dark:border-dark-border opacity-80'
                                        }`}
                                    >
                                        <span className="block text-[9px] font-black uppercase opacity-65">
                                            {ev.phase}
                                        </span>
                                        <span className="block text-xs font-black">{ev.title}</span>
                                    </button>
                                ))}
                            </div>

                            <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 space-y-3">
                                <div>
                                    <h3 className="font-black text-base">{selectedHarmony.title}</h3>
                                    <p className="text-xs opacity-75">
                                        {selectedHarmony.location} · {selectedHarmony.summary}
                                    </p>
                                </div>

                                {/* Mobile Gospel Pill Selector (<768px) */}
                                <div className="flex md:hidden gap-1">
                                    {(['Matthew', 'Mark', 'Luke', 'John'] as const).map((g) => (
                                        <button
                                            key={g}
                                            type="button"
                                            onClick={() => setMobileGospelFilter(g)}
                                            className={`flex-1 py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
                                                mobileGospelFilter === g
                                                    ? 'bg-primary text-[#121212] border-primary'
                                                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-75'
                                            }`}
                                        >
                                            {g}
                                        </button>
                                    ))}
                                </div>

                                {/* 4-Column Desktop/Tablet Grid (single selected pill on mobile!) */}
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                                    {selectedHarmony.parallels.map((slot) => {
                                        const meta = verseCache[`${versionId}:${slot.gospel}:${slot.chapter}:${slot.verse}`];
                                        const txt = meta?.text;
                                        const hiddenOnMobile = slot.gospel !== mobileGospelFilter;
                                        return (
                                            <div
                                                key={slot.gospel}
                                                className={`${hiddenOnMobile ? 'hidden md:flex' : 'flex'} flex-col justify-between p-3.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background/75 dark:bg-dark-background/75 space-y-2`}
                                            >
                                                <div className="space-y-1.5">
                                                    <div className="flex items-center justify-between gap-1">
                                                        <span className="font-black text-xs text-primary">
                                                            {slot.gospel}
                                                        </span>
                                                        <span className="text-[10px] font-bold opacity-65">
                                                            {slot.refLabel}
                                                            {meta?.isFallback ? ` (${meta.resolvedVersionId.toUpperCase()})` : ''}
                                                        </span>
                                                    </div>
                                                    <p className="font-serif text-xs leading-relaxed opacity-90">
                                                        {txt || 'Loading verse...'}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenPassage(slot.bookIdx, slot.chapter, slot.verse)}
                                                    className="text-[10px] font-black text-primary hover:underline text-left cursor-pointer pt-1"
                                                >
                                                    Open {slot.refLabel} in Threads →
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </>
                    )}

                    {/* 4. BIBLICAL COVENANTS SPINE (DEEP EXPANDABLE RATIFICATION CEREMONY & CLAUSES!) */}
                    {subTab === 'covenants' && (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-lg sm:text-xl font-black tracking-tight">
                                        The Seven Biblical Covenants Spine (Eden → New Covenant)
                                    </h2>
                                    <p className="text-xs opacity-75">
                                        Expand any covenant to study its parties, biblical ratification ceremony, treaty clauses, cross-references, and fulfillment in Christ.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() =>
                                        onSendToNote({
                                            title: 'The Seven Biblical Covenants Spine',
                                            reference: 'Genesis 3:15 – Hebrews 8',
                                            html: `<h2>The Seven Biblical Covenants (Eden → New Covenant)</h2>${buildAtlasHtmlTable(
                                                ['Covenant', 'Mediator', 'Sign', 'Core Promise', 'Fulfillment in Christ'],
                                                BIBLICAL_COVENANTS.map((c) => [c.name, c.mediator, c.sign, c.corePromise, c.christFulfillment])
                                            )}`,
                                            summary: '7 major biblical covenants with signs, ceremonies & Christ fulfillment.',
                                            sourceWing: 'study-vault',
                                        })
                                    }
                                    className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                    <PenLine size={12} className="text-primary" /> Insert Covenants Table
                                </button>
                            </div>
                            <div className="space-y-3">
                                {BIBLICAL_COVENANTS.map((c, idx) => {
                                    const isOpen = expandedCovenantId === c.id;
                                    return (
                                        <div
                                            key={c.id}
                                            data-testid={`vault-covenant-${c.id}`}
                                            className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 space-y-2"
                                            style={{ borderLeftWidth: '4px', borderLeftColor: c.color }}
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="w-6 h-6 rounded-full text-xs font-black text-[#121212] flex items-center justify-center shrink-0" style={{ backgroundColor: c.color }}>
                                                        {idx + 1}
                                                    </span>
                                                    <h3 className="font-black text-sm">{c.name}</h3>
                                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-light-background dark:bg-dark-background opacity-80">
                                                        {c.nature}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setExpandedCovenantId(isOpen ? null : c.id)}
                                                        className="px-2.5 py-1 rounded-lg border border-light-border dark:border-dark-border hover:border-primary text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                                    >
                                                        {isOpen ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
                                                        {isOpen ? 'Hide Ceremony' : 'Ceremony & Clauses'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => onOpenPassage(c.bookIdx, c.chapter, c.verse)}
                                                        className="text-xs font-black text-primary hover:underline cursor-pointer"
                                                    >
                                                        {c.scriptureRef} →
                                                    </button>
                                                </div>
                                            </div>
                                            <p className="text-[11px] opacity-75">
                                                <strong>Mediator:</strong> {c.mediator} · <strong>Covenant Sign:</strong> {c.sign}
                                            </p>
                                            <p className="text-xs opacity-90"><strong>Promise:</strong> {c.corePromise}</p>
                                            <p className="text-xs text-emerald-500 font-semibold">
                                                <strong>Fulfillment in Christ:</strong> {c.christFulfillment}
                                            </p>

                                            {isOpen && (
                                                <div className="pt-2.5 mt-2 border-t border-light-border dark:border-dark-border grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
                                                    <div className="p-2.5 rounded-xl bg-light-background dark:bg-dark-background space-y-1">
                                                        <span className="block text-[9.5px] font-black uppercase text-primary">
                                                            Covenant Parties &amp; Ratification Ceremony
                                                        </span>
                                                        <p className="opacity-85"><strong>Parties:</strong> {c.parties}</p>
                                                        <p className="opacity-85 leading-relaxed">{c.ratificationCeremony}</p>
                                                    </div>
                                                    <div className="p-2.5 rounded-xl bg-light-background dark:bg-dark-background space-y-1">
                                                        <span className="block text-[9.5px] font-black uppercase text-primary">
                                                            Terms, Obligations &amp; Key Cross-References
                                                        </span>
                                                        <p className="opacity-85 leading-relaxed">{c.obligationsAndClauses}</p>
                                                        <div className="flex flex-wrap gap-1 pt-1">
                                                            {c.keyCrossRefs.map((ref) => (
                                                                <span key={ref} className="px-1.5 py-0.5 rounded bg-primary/15 text-primary text-[9.5px] font-black">
                                                                    {ref}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    {/* 4B. BIBLICAL MUSICAL INSTRUMENTS (PSALM 150 · TEMPLE ORCHESTRA) */}
                    {subTab === 'instruments' && (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
                                        <Music size={18} className="text-primary" />
                                        Biblical Musical Instruments (David’s Lyre → Psalm 150 Orchestra)
                                    </h2>
                                    <p className="text-xs opacity-75">
                                        Every instrument named in Temple worship — hear its Hebrew pronunciation, tap to inspect Strong’s, or read the passage!
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {(['All', 'Strings', 'Wind & Brass', 'Percussion'] as const).map((fam) => (
                                        <button
                                            key={fam}
                                            type="button"
                                            onClick={() => setInstFilter(fam)}
                                            className={`px-2.5 py-1 rounded-xl text-xs font-black border cursor-pointer ${
                                                instFilter === fam
                                                    ? 'bg-primary text-[#121212] border-primary'
                                                    : 'bg-light-surface dark:bg-dark-surface border-light-border dark:border-dark-border opacity-75'
                                            }`}
                                        >
                                            {fam}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onSendToNote({
                                                title: 'Biblical Musical Instruments (Psalm 150)',
                                                reference: 'Genesis 4:21; Psalm 150',
                                                html: `<h2>Biblical Musical Instruments</h2>${buildAtlasHtmlTable(
                                                    ['Instrument', 'Hebrew & Strong’s', 'Family', 'Biblical Role', 'Scripture'],
                                                    BIBLICAL_MUSICAL_INSTRUMENTS.map((i) => [i.name, `${i.originalScript} (${i.strongsId})`, i.family, i.biblicalRole, i.scriptureRef])
                                                )}`,
                                                summary: '8 biblical worship instruments from David’s Kinnor to Psalm 150.',
                                                sourceWing: 'study-vault',
                                            })
                                        }
                                        className="px-2.5 py-1 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                        <PenLine size={12} className="text-primary" /> Insert Table
                                    </button>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {BIBLICAL_MUSICAL_INSTRUMENTS.filter(
                                    (i) => instFilter === 'All' || i.family === instFilter
                                ).map((inst) => {
                                    const speakKey = `INST:${inst.id}`;
                                    const isSpeaking = speakingId === speakKey.toUpperCase();
                                    return (
                                        <div
                                            key={inst.id}
                                            data-testid={`vault-instrument-${inst.id}`}
                                            className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 space-y-2 flex flex-col justify-between"
                                        >
                                            <div className="space-y-1.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                                            {inst.family}
                                                        </span>
                                                        <h3 className="font-black text-sm mt-1">{inst.name}</h3>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleStrongsModal(inst.strongsId)}
                                                        className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary hover:bg-primary hover:text-[#121212] text-sm font-serif font-bold shrink-0 cursor-pointer transition-colors"
                                                        title={`Open Strong's ${inst.strongsId}`}
                                                    >
                                                        {inst.originalScript} · {inst.strongsId}
                                                    </button>
                                                </div>
                                                <p className="text-[11px] opacity-75">
                                                    <strong>Construction:</strong> {inst.materials}
                                                </p>
                                                <p className="text-xs opacity-90 leading-relaxed">{inst.biblicalRole}</p>
                                                <p className="text-[11px] italic text-emerald-500">{inst.highlight}</p>
                                            </div>
                                            <div className="flex items-center justify-between pt-2 border-t border-light-border dark:border-dark-border gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        strongsAudioService.speakCustomPhrase(
                                                            speakKey,
                                                            inst.spokenPhonetic,
                                                            inst.originalScript,
                                                            true
                                                        )
                                                    }
                                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black flex items-center gap-1 cursor-pointer ${
                                                        isSpeaking ? 'bg-emerald-500 text-white' : 'bg-primary text-[#121212]'
                                                    }`}
                                                >
                                                    <Volume2 size={11} /> {isSpeaking ? 'Speaking...' : `Hear "${inst.transliteration}"`}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenPassage(inst.bookIdx, inst.chapter, inst.verse)}
                                                    className="text-[11px] font-black text-primary hover:underline cursor-pointer"
                                                >
                                                    {inst.scriptureRef} →
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    {/* 5. PARABLES & MIRACLES EXPLORER */}
                    {subTab === 'parables' && (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-lg sm:text-xl font-black tracking-tight">
                                        Parables &amp; Miracles Explorer
                                    </h2>
                                    <p className="text-xs opacity-75">
                                        Filter iconic teachings and signs of Jesus with locations, Gospels, and instant Threads Reader access.
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {(['All', 'Parable', 'Miracle'] as const).map((f) => (
                                        <button
                                            key={f}
                                            type="button"
                                            onClick={() => setPmFilter(f)}
                                            className={`px-3 py-1 rounded-xl text-xs font-black border cursor-pointer ${
                                                pmFilter === f
                                                    ? 'bg-primary text-[#121212] border-primary'
                                                    : 'bg-light-surface dark:bg-dark-surface border-light-border dark:border-dark-border opacity-75'
                                            }`}
                                        >
                                            {f === 'All' ? `All (${PARABLES_AND_MIRACLES.length})` : `${f}s`}
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onSendToNote({
                                                title: `Parables & Miracles of Jesus (${pmFilter})`,
                                                reference: 'Matthew · Mark · Luke · John',
                                                html: `<h2>Parables &amp; Miracles of Jesus (${escapeAtlasHtml(pmFilter)})</h2>${buildAtlasHtmlTable(
                                                    ['Title', 'Kind', 'Location', 'Scripture', 'Key Takeaway'],
                                                    filteredPM.map((x) => [x.title, x.kind, x.location, x.scriptureRef, x.takeaway])
                                                )}`,
                                                summary: `${filteredPM.length} parables & miracles of Jesus.`,
                                                sourceWing: 'study-vault',
                                            })
                                        }
                                        className="px-2.5 py-1 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                        <PenLine size={12} className="text-primary" /> Insert Table
                                    </button>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {filteredPM.map((item) => (
                                    <div
                                        key={item.id}
                                        className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-3.5 space-y-1.5 flex flex-col justify-between"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex items-center justify-between gap-2">
                                                <span
                                                    className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full ${
                                                        item.kind === 'Parable'
                                                            ? 'bg-amber-500/15 text-amber-500'
                                                            : 'bg-sky-500/15 text-sky-400'
                                                    }`}
                                                >
                                                    {item.kind} · {item.theme}
                                                </span>
                                                <span className="text-[10px] opacity-60">{item.gospels}</span>
                                            </div>
                                            <h3 className="font-black text-sm">{item.title}</h3>
                                            <p className="text-[10.5px] opacity-65">Location: {item.location}</p>
                                            <p className="text-xs opacity-85 leading-relaxed">{item.takeaway}</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => onOpenPassage(item.bookIdx, item.chapter, item.verse)}
                                            className="pt-2 text-left text-[11px] font-black text-primary hover:underline cursor-pointer"
                                        >
                                            Read {item.scriptureRef} →
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {/* 6. ARCHAEOLOGY & MANUSCRIPT WITNESSES (OPT-IN CREDITED WIKIMEDIA PHOTOS!) */}
                    {subTab === 'archaeology' && (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-lg sm:text-xl font-black tracking-tight">
                                        Biblical Archaeology &amp; Manuscript Witnesses
                                    </h2>
                                    <p className="text-xs opacity-75">
                                        {ARCHAEOLOGY_WITNESSES.length} verified museum inscriptions &amp; ancient manuscripts from The Met (CC0), Israel Museum, Louvre, British Museum &amp; Wikimedia Commons.
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <button
                                        type="button"
                                        data-testid="vault-arch-media-toggle"
                                        onClick={() => setArchMediaOptIn((v) => !v)}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                                            archMediaOptIn
                                                ? 'bg-emerald-600 text-white'
                                                : 'bg-primary/15 text-primary border border-primary/35'
                                        }`}
                                    >
                                        <ShieldCheck size={14} />
                                        {archMediaOptIn ? `Museum Photos: ON (${Object.keys(archCards).length}/${ARCHAEOLOGY_WITNESSES.length})` : 'Load Museum Photos (Opt-In)'}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onSendToNote({
                                                title: 'Biblical Archaeology & Manuscript Witnesses',
                                                reference: 'OT & NT Historical Witnesses',
                                                html: `<h2>Biblical Archaeology &amp; Manuscript Witnesses</h2>${buildAtlasHtmlTable(
                                                    ['Witness', 'Date', 'Museum', 'Scripture', 'Significance'],
                                                    ARCHAEOLOGY_WITNESSES.map((w) => [w.name, w.dateApprox, w.museum, w.scriptureLink, w.significance])
                                                )}`,
                                                summary: `${ARCHAEOLOGY_WITNESSES.length} landmark archaeological inscriptions & biblical manuscripts.`,
                                                sourceWing: 'study-vault',
                                            })
                                        }
                                        className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <PenLine size={12} className="text-primary" /> Insert Table
                                    </button>
                                </div>
                            </div>

                            {archLoading && (
                                <div className="flex items-center gap-2 text-xs opacity-70">
                                    <Loader2 size={15} className="animate-spin text-primary" />
                                    <span>Loading credited photographs from The Met Open Access (CC0) &amp; Wikimedia Commons...</span>
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                {ARCHAEOLOGY_WITNESSES.map((w) => {
                                    const wiki = archCards[w.id];
                                    return (
                                        <div
                                            key={w.id}
                                            data-testid={`vault-arch-card-${w.id}`}
                                            className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface overflow-hidden flex flex-col"
                                        >
                                            {archMediaOptIn && wiki?.thumbnailUrl && !failedArchImgs[w.id] && (
                                                <div className="w-full h-48 bg-black/15 dark:bg-black/40 relative flex items-center justify-center overflow-hidden">
                                                    <img
                                                        src={wiki.thumbnailUrl}
                                                        alt={w.name}
                                                        data-testid={`vault-arch-img-${w.id}`}
                                                        loading="eager"
                                                        onError={() =>
                                                            setFailedArchImgs((prev) => ({ ...prev, [w.id]: true }))
                                                        }
                                                        className="w-full h-full object-contain"
                                                    />
                                                </div>
                                            )}
                                            <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                                                <div className="space-y-1.5">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                                            {w.category} · {w.dateApprox}
                                                        </span>
                                                        <a
                                                            href={wiki?.pageUrl || w.wikiUrl}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="text-[10px] font-bold text-primary inline-flex items-center gap-0.5 hover:underline"
                                                        >
                                                            Source <ExternalLink size={10} />
                                                        </a>
                                                    </div>
                                                    <h3 className="font-black text-sm">{w.name}</h3>
                                                    <p className="text-[11px] opacity-65">
                                                        Found: {w.discoveredAt} · Held at: {w.museum}
                                                    </p>
                                                    <p className="text-xs opacity-85 leading-relaxed">{w.significance}</p>
                                                </div>
                                                <div className="pt-2 border-t border-light-border dark:border-dark-border space-y-1">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => onOpenPassage(w.bookIdx, w.chapter, w.verse)}
                                                            className="text-[11px] font-black text-primary hover:underline cursor-pointer"
                                                        >
                                                            {w.scriptureLink} →
                                                        </button>
                                                        <span className="text-[9px] opacity-70 font-semibold">
                                                            {wiki?.licenseLine || w.licenseNote}
                                                        </span>
                                                    </div>
                                                    {archMediaOptIn && wiki?.creditLine && (
                                                        <p className="text-[9px] opacity-60 truncate">
                                                            {wiki.creditLine}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
export default BiblicalStudyVaultStudio;
