/**
 * AtlasContextDrawer — 2-Layer Historical & Reference Context Panel.
 *
 * Layer 1 (100% Offline, Always Instant):
 *  - Book Overview (Author, Date, Era, Key Theme, Literary Section, Summary)
 *  - Built-in Matthew Henry Commentary & Easton's Bible Dictionary search
 *
 * Layer 2 (Opt-In Online Toggle — Preserves Offline Privacy by Default!):
 *  - Curated Wikimedia Commons / Wikipedia public-domain historical manuscripts, archaeological sites & maps
 */
import React, { useEffect, useState } from 'react';
import {
    X,
    BookOpen,
    Globe,
    ShieldCheck,
    ExternalLink,
    Search,
    Landmark,
    Loader2,
    BookMarked,
} from 'lucide-react';
import {
    ATLAS_BOOKS,
    GENRE_PALETTES,
    TANAKH_SECTION_META,
    getBookColor,
} from '@/lib/atlas/atlasCanonData';
import {
    fetchCuratedWikimediaContext,
    type WikiContextCard,
} from '@/lib/atlas/atlasDataService';
import { referenceDataService } from '@/lib/bible/ReferenceDataService';
import type { CommentaryEntry, DictionaryEntry } from '@/types/database';

interface AtlasContextDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    bookIdx: number;
    chapter: number;
    isDark: boolean;
}

export const AtlasContextDrawer: React.FC<AtlasContextDrawerProps> = ({
    isOpen,
    onClose,
    bookIdx,
    chapter,
    isDark,
}) => {
    const book = ATLAS_BOOKS[bookIdx] || ATLAS_BOOKS[0];
    const [tab, setTab] = useState<'overview' | 'media'>('overview');
    const [onlineMediaEnabled, setOnlineMediaEnabled] = useState(false);
    const [wikiCards, setWikiCards] = useState<WikiContextCard[]>([]);
    const [wikiLoading, setWikiLoading] = useState(false);

    // Offline Dictionary & Commentary snippets
    const [dictQuery, setDictQuery] = useState('');
    const [dictResults, setDictResults] = useState<DictionaryEntry[]>([]);
    const [commentary, setCommentary] = useState<CommentaryEntry[]>([]);
    const [commentaryLoading, setCommentaryLoading] = useState(false);

    // Load offline cached commentary for current book/chapter (no network required if cached!)
    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;
        setCommentaryLoading(true);
        referenceDataService.getCommentaryForChapter('mh', book.name, chapter)
            .then((entries: CommentaryEntry[]) => {
                if (!cancelled) {
                    setCommentary(entries.slice(0, 4));
                    setCommentaryLoading(false);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setCommentary([]);
                    setCommentaryLoading(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [isOpen, book.name, chapter]);

    // Opt-in Wikimedia historical context fetch
    useEffect(() => {
        if (!isOpen || !onlineMediaEnabled || tab !== 'media') return;
        let cancelled = false;
        setWikiLoading(true);
        fetchCuratedWikimediaContext(book.wikiTopics)
            .then((cards) => {
                if (!cancelled) {
                    setWikiCards(cards);
                    setWikiLoading(false);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setWikiCards([]);
                    setWikiLoading(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [isOpen, onlineMediaEnabled, tab, book.idx]);

    const handleDictSearch = async (q: string) => {
        setDictQuery(q);
        if (q.trim().length < 2) {
            setDictResults([]);
            return;
        }
        try {
            const hits = await referenceDataService.searchDictionary(q.trim(), 5);
            setDictResults(hits);
        } catch {
            setDictResults([]);
        }
    };

    if (!isOpen) return null;

    const bookCol = getBookColor(book.idx, isDark);
    const genre = GENRE_PALETTES[book.genre];
    const tanakhSec = TANAKH_SECTION_META[book.tanakhSection];

    return (
        <aside
            data-testid="atlas-context-drawer"
            className={`fixed inset-y-0 right-0 z-[165] w-full max-w-[380px] shadow-2xl border-l flex flex-col backdrop-blur-xl ${
                isDark
                    ? 'bg-[#0d1222]/96 border-white/12 text-white'
                    : 'bg-[#fdfaf2]/98 border-amber-900/15 text-[#241a0e]'
            }`}
        >
            {/* Header */}
            <div
                className={`px-4 py-3.5 border-b flex items-center justify-between gap-2 shrink-0 ${
                    isDark ? 'border-white/10' : 'border-amber-900/12'
                }`}
            >
                <div className="flex items-center gap-2.5 min-w-0">
                    <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${bookCol}25`, color: bookCol }}
                    >
                        <Landmark size={16} />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-xs font-black uppercase tracking-wider truncate">
                            Context · {book.name} {chapter}
                        </h3>
                        <p className="text-[10px] opacity-65 truncate">{book.chronologicalEra}</p>
                    </div>
                </div>
                <button
                    type="button"
                    data-testid="atlas-context-close-btn"
                    onClick={onClose}
                    className="p-1.5 rounded-full hover:bg-current/10 transition-colors cursor-pointer"
                    aria-label="Close Context Drawer"
                >
                    <X size={17} />
                </button>
            </div>

            {/* 2-Layer Tab Switcher */}
            <div className="px-4 pt-3 pb-2 flex gap-1.5 shrink-0">
                <button
                    type="button"
                    data-testid="atlas-context-tab-overview"
                    onClick={() => setTab('overview')}
                    className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                        tab === 'overview'
                            ? isDark
                                ? 'bg-amber-400/20 text-amber-300 border-amber-400/35'
                                : 'bg-amber-600/15 text-amber-900 border-amber-700/30'
                            : isDark
                                ? 'bg-white/5 border-white/10 text-white/65'
                                : 'bg-black/[0.03] border-amber-900/10 text-black/60'
                    }`}
                >
                    <BookOpen size={13} /> Study Context
                </button>
                <button
                    type="button"
                    data-testid="atlas-context-tab-media"
                    onClick={() => setTab('media')}
                    className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                        tab === 'media'
                            ? isDark
                                ? 'bg-amber-400/20 text-amber-300 border-amber-400/35'
                                : 'bg-amber-600/15 text-amber-900 border-amber-700/30'
                            : isDark
                                ? 'bg-white/5 border-white/10 text-white/65'
                                : 'bg-black/[0.03] border-amber-900/10 text-black/60'
                    }`}
                >
                    <Globe size={13} /> Historical Media
                </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-3 space-y-4">
                {tab === 'overview' ? (
                    <>
                        {/* Book Overview Card */}
                        <div
                            className={`rounded-2xl p-4 border space-y-2.5 ${
                                isDark ? 'bg-white/[0.04] border-white/10' : 'bg-white border-amber-900/12'
                            }`}
                            style={{ borderTopWidth: '3px', borderTopColor: bookCol }}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <h4 className="font-black text-base">{book.name}</h4>
                                <span
                                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                    style={{ backgroundColor: `${bookCol}22`, color: bookCol }}
                                >
                                    {genre.label}
                                </span>
                            </div>
                            <p className="text-xs leading-relaxed opacity-85">{book.summary}</p>
                            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-current/10 text-[11px]">
                                <div>
                                    <span className="opacity-55 block text-[10px] uppercase font-bold">Author</span>
                                    <span className="font-semibold">{book.author}</span>
                                </div>
                                <div>
                                    <span className="opacity-55 block text-[10px] uppercase font-bold">Date</span>
                                    <span className="font-semibold">{book.dateRange}</span>
                                </div>
                                <div>
                                    <span className="opacity-55 block text-[10px] uppercase font-bold">Tanakh Division</span>
                                    <span className="font-semibold">{tanakhSec.label}</span>
                                </div>
                                <div>
                                    <span className="opacity-55 block text-[10px] uppercase font-bold">Key Theme</span>
                                    <span className="font-semibold">{book.keyTheme}</span>
                                </div>
                            </div>
                        </div>

                        {/* Quick Easton's Dictionary Lookup */}
                        <div className="space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-widest opacity-60">
                                Quick Bible Dictionary (Easton&apos;s)
                            </p>
                            <div className="relative">
                                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                                <input
                                    type="text"
                                    value={dictQuery}
                                    onChange={(e) => handleDictSearch(e.target.value)}
                                    placeholder={`Look up people, places (e.g. ${book.name})...`}
                                    className={`w-full pl-8 pr-3 py-2 rounded-xl text-xs border focus:outline-none ${
                                        isDark
                                            ? 'bg-white/5 border-white/12 text-white placeholder:text-white/35 focus:border-amber-400'
                                            : 'bg-white border-amber-900/15 text-[#241a0e] placeholder:text-black/35 focus:border-amber-600'
                                    }`}
                                />
                            </div>
                            {dictResults.length > 0 && (
                                <div className="space-y-2">
                                    {dictResults.map((d) => (
                                        <div
                                            key={d.term}
                                            className={`p-3 rounded-xl border text-xs ${
                                                isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-amber-900/10'
                                            }`}
                                        >
                                            <p className="font-bold text-amber-500 mb-1">{d.term}</p>
                                            <p className="opacity-80 leading-relaxed line-clamp-4">{d.definition}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Matthew Henry Chapter Commentary Excerpt */}
                        <div className="space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-widest opacity-60 flex items-center gap-1.5">
                                <BookMarked size={12} /> Matthew Henry Commentary · Ch. {chapter}
                            </p>
                            {commentaryLoading ? (
                                <div className="py-4 flex items-center gap-2 text-xs opacity-60">
                                    <Loader2 size={14} className="animate-spin" /> Loading commentary...
                                </div>
                            ) : commentary.length > 0 ? (
                                <div className="space-y-2">
                                    {commentary.map((c, idx) => (
                                        <div
                                            key={c.id || idx}
                                            className={`p-3 rounded-xl border text-xs leading-relaxed ${
                                                isDark ? 'bg-white/[0.03] border-white/10' : 'bg-white border-amber-900/10'
                                            }`}
                                        >
                                            <p className="font-bold text-amber-500 text-[11px] mb-1">
                                                {c.title || (c.verse ? `Verse ${c.verse}` : `Chapter ${chapter}`)}
                                            </p>
                                            <p className="opacity-85 line-clamp-5">{c.text}</p>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs opacity-60 italic">
                                    Offline commentary for {book.name} {chapter} will populate when connected or cached.
                                </p>
                            )}
                        </div>
                    </>
                ) : (
                    /* Layer 2: Opt-In Curated Wikimedia Historical Context */
                    <div className="space-y-4">
                        <div
                            className={`p-3.5 rounded-2xl border space-y-2.5 ${
                                isDark ? 'bg-white/[0.04] border-white/12' : 'bg-white border-amber-900/15'
                            }`}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="space-y-0.5">
                                    <p className="text-xs font-bold flex items-center gap-1.5">
                                        <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
                                        Opt-In Historical Visuals (Wikimedia)
                                    </p>
                                    <p className="text-[11px] opacity-70 leading-relaxed">
                                        Off by default to keep your reading 100% offline. Enable to load curated public-domain archaeology, manuscripts, and maps for <strong>{book.name}</strong>.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    data-testid="atlas-wikimedia-toggle"
                                    onClick={() => setOnlineMediaEnabled(!onlineMediaEnabled)}
                                    className={`px-3 py-1.5 rounded-full text-[11px] font-black shrink-0 transition-all cursor-pointer ${
                                        onlineMediaEnabled
                                            ? 'bg-emerald-500 text-white'
                                            : isDark
                                                ? 'bg-white/12 text-white hover:bg-white/20'
                                                : 'bg-amber-900/10 text-amber-950 hover:bg-amber-900/20'
                                    }`}
                                >
                                    {onlineMediaEnabled ? 'ON' : 'Enable'}
                                </button>
                            </div>
                        </div>

                        {onlineMediaEnabled && (
                            wikiLoading ? (
                                <div className="py-10 flex flex-col items-center gap-2 text-xs opacity-65">
                                    <Loader2 size={20} className="animate-spin text-amber-500" />
                                    <span>Loading historical context from Wikimedia...</span>
                                </div>
                            ) : wikiCards.length > 0 ? (
                                <div className="space-y-3">
                                    {wikiCards.map((card) => (
                                        <div
                                            key={card.title}
                                            className={`rounded-2xl overflow-hidden border ${
                                                isDark ? 'bg-white/[0.04] border-white/10' : 'bg-white border-amber-900/12'
                                            }`}
                                        >
                                            {card.thumbnailUrl && (
                                                <div className="w-full h-40 bg-black/20 overflow-hidden">
                                                    <img
                                                        src={card.thumbnailUrl}
                                                        alt={card.title}
                                                        className="w-full h-full object-cover"
                                                        loading="lazy"
                                                    />
                                                </div>
                                            )}
                                            <div className="p-3.5 space-y-1.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <h5 className="font-bold text-sm leading-tight">{card.title}</h5>
                                                        {card.description && (
                                                            <p className="text-[10px] opacity-60 capitalize">{card.description}</p>
                                                        )}
                                                    </div>
                                                    <a
                                                        href={card.pageUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="p-1.5 rounded-lg hover:bg-current/10 opacity-70 hover:opacity-100 shrink-0"
                                                        title="Open on Wikipedia"
                                                    >
                                                        <ExternalLink size={13} />
                                                    </a>
                                                </div>
                                                <p className="text-xs opacity-80 leading-relaxed line-clamp-4">
                                                    {card.extract}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                    <p className="text-[10px] opacity-55 text-center pt-1">
                                        Summaries &amp; public-domain media via Wikipedia / Wikimedia Commons (CC BY-SA).
                                    </p>
                                </div>
                            ) : (
                                <p className="text-xs opacity-65 text-center py-6">
                                    Unable to reach Wikimedia right now (offline or blocked). Study Context remains 100% available offline.
                                </p>
                            )
                        )}
                    </div>
                )}
            </div>
        </aside>
    );
};
