/**
 * AtlasContextDrawer & AtlasContextContent — 2-Layer Historical & Reference Context Panel.
 *
 * Docked inside ThreadsReaderView's Collapsible Left Panel on Desktop (so it NEVER blocks
 * the Right Threads panel!) and rendered as a clean slide-up sheet on Mobile.
 *
 * Layer 1 (100% Offline, Always Instant):
 *  - Book Overview (Author, Date, Era, Key Theme, Literary Section, Summary)
 *  - Built-in Matthew Henry Commentary & Easton's Bible Dictionary search
 *
 * Layer 2 (Opt-In Online Toggle — Preserves Offline Privacy by Default!):
 *  - Curated Wikimedia Commons / Wikipedia public-domain historical manuscripts, archaeological sites & maps
 *    with explicit attribution & license links.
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

export type AtlasContextTab = 'overview' | 'media' | 'reference';

interface AtlasContextContentProps {
    bookIdx: number;
    chapter: number;
    isDark: boolean;
    activeTab: AtlasContextTab;
    onChangeTab: (tab: AtlasContextTab) => void;
    onClose?: () => void;
}

export const AtlasContextContent: React.FC<AtlasContextContentProps> = ({
    bookIdx,
    chapter,
    isDark,
    activeTab,
    onChangeTab,
    onClose,
}) => {
    const book = ATLAS_BOOKS[bookIdx] || ATLAS_BOOKS[0];
    const [onlineMediaEnabled, setOnlineMediaEnabled] = useState(false);
    const [wikiCards, setWikiCards] = useState<WikiContextCard[]>([]);
    const [wikiLoading, setWikiLoading] = useState(false);

    // Offline Dictionary & Commentary snippets
    const [dictQuery, setDictQuery] = useState('');
    const [dictResults, setDictResults] = useState<DictionaryEntry[]>([]);
    const [commentary, setCommentary] = useState<CommentaryEntry[]>([]);
    const [commentaryLoading, setCommentaryLoading] = useState(false);

    useEffect(() => {
        if (activeTab !== 'reference' && activeTab !== 'overview') return;
        let cancelled = false;
        setCommentaryLoading(true);
        referenceDataService
            .getCommentaryForChapter('mh', book.name, chapter)
            .then((entries: CommentaryEntry[]) => {
                if (!cancelled) {
                    setCommentary(entries.slice(0, 5));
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
    }, [book.name, chapter, activeTab]);

    useEffect(() => {
        if (!onlineMediaEnabled || activeTab !== 'media') return;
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
    }, [onlineMediaEnabled, activeTab, book.idx]);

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

    const bookCol = getBookColor(book.idx, isDark);
    const genre = GENRE_PALETTES[book.genre];
    const tanakhSec = TANAKH_SECTION_META[book.tanakhSection];

    return (
        <div className="flex flex-col h-full min-h-0">
            {/* Header */}
            <div className="px-3.5 py-3 border-b border-light-border dark:border-dark-border flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                    <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${bookCol}25`, color: bookCol }}
                    >
                        <Landmark size={14} />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-[11px] font-black uppercase tracking-wider truncate">
                            Context · {book.name} {chapter}
                        </h3>
                        <p className="text-[10px] opacity-65 truncate">{book.chronologicalEra}</p>
                    </div>
                </div>
                {onClose && (
                    <button
                        type="button"
                        data-testid="atlas-context-close-btn"
                        onClick={onClose}
                        className="p-1 rounded-lg hover:bg-light-background dark:hover:bg-dark-background transition-colors cursor-pointer opacity-70 hover:opacity-100"
                        aria-label="Collapse Context Panel"
                    >
                        <X size={15} />
                    </button>
                )}
            </div>

            {/* 3-Tab Switcher */}
            <div className="px-3 pt-2.5 pb-2 flex gap-1 shrink-0">
                {([
                    { id: 'overview', label: 'Overview', icon: BookOpen },
                    { id: 'media', label: 'Media', icon: Globe },
                    { id: 'reference', label: 'Study', icon: BookMarked },
                ] as const).map((t) => {
                    const Icon = t.icon;
                    const active = activeTab === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            data-testid={`atlas-context-tab-${t.id}`}
                            onClick={() => onChangeTab(t.id)}
                            className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
                                active
                                    ? 'bg-primary/15 text-primary border-primary/40'
                                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-70 hover:opacity-100'
                            }`}
                        >
                            <Icon size={12} /> {t.label}
                        </button>
                    );
                })}
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar px-3.5 py-2.5 space-y-3.5">
                {activeTab === 'overview' && (
                    <>
                        <div
                            className="rounded-xl p-3.5 border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 space-y-2.5"
                            style={{ borderTopWidth: '3px', borderTopColor: bookCol }}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <h4 className="font-black text-sm">{book.name}</h4>
                                <span
                                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                    style={{ backgroundColor: `${bookCol}22`, color: bookCol }}
                                >
                                    {genre.label}
                                </span>
                            </div>
                            <p className="text-xs leading-relaxed opacity-85">{book.summary}</p>
                            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-light-border dark:border-dark-border text-[11px]">
                                <div>
                                    <span className="opacity-55 block text-[9px] uppercase font-bold">Author</span>
                                    <span className="font-semibold">{book.author}</span>
                                </div>
                                <div>
                                    <span className="opacity-55 block text-[9px] uppercase font-bold">Date</span>
                                    <span className="font-semibold">{book.dateRange}</span>
                                </div>
                                <div>
                                    <span className="opacity-55 block text-[9px] uppercase font-bold">Tanakh</span>
                                    <span className="font-semibold">{tanakhSec.label}</span>
                                </div>
                                <div>
                                    <span className="opacity-55 block text-[9px] uppercase font-bold">Key Theme</span>
                                    <span className="font-semibold">{book.keyTheme}</span>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-xl p-3 border border-light-border dark:border-dark-border bg-light-background/50 dark:bg-dark-background/50 text-[11px] space-y-1.5">
                            <p className="font-black uppercase tracking-wider text-[10px] text-primary">
                                Reading Note
                            </p>
                            <p className="opacity-75 leading-relaxed">
                                Switch to <strong>Media</strong> for opt-in historical manuscripts &amp; archaeology, or <strong>Study</strong> for offline Matthew Henry commentary &amp; Easton&apos;s Bible Dictionary.
                            </p>
                        </div>
                    </>
                )}

                {activeTab === 'reference' && (
                    <>
                        {/* Quick Easton's Dictionary Lookup */}
                        <div className="space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-widest opacity-60">
                                Quick Bible Dictionary (Easton&apos;s)
                            </p>
                            <div className="relative">
                                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
                                <input
                                    type="text"
                                    value={dictQuery}
                                    onChange={(e) => handleDictSearch(e.target.value)}
                                    placeholder={`Search people, places (${book.name})...`}
                                    className="w-full pl-8 pr-3 py-2 rounded-xl text-xs border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background focus:outline-none focus:border-primary"
                                />
                            </div>
                            {dictResults.length > 0 && (
                                <div className="space-y-2">
                                    {dictResults.map((d) => (
                                        <div
                                            key={d.term}
                                            className="p-2.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 text-xs"
                                        >
                                            <p className="font-bold text-primary mb-1">{d.term}</p>
                                            <p className="opacity-80 leading-relaxed line-clamp-4">{d.definition}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Matthew Henry Chapter Commentary Excerpt */}
                        <div className="space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-widest opacity-60 flex items-center gap-1.5">
                                <BookMarked size={12} /> Matthew Henry · Ch. {chapter}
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
                                            className="p-2.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 text-xs leading-relaxed"
                                        >
                                            <p className="font-bold text-primary text-[11px] mb-1">
                                                {c.title || (c.verse ? `Verse ${c.verse}` : `Chapter ${chapter}`)}
                                            </p>
                                            <p className="opacity-85 line-clamp-6">{c.text}</p>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs opacity-60 italic">
                                    Offline commentary for {book.name} {chapter} appears once cached in Reference Library.
                                </p>
                            )}
                        </div>
                    </>
                )}

                {activeTab === 'media' && (
                    <div className="space-y-3">
                        <div className="p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 space-y-2">
                            <div className="flex items-start justify-between gap-2.5">
                                <div className="space-y-0.5">
                                    <p className="text-xs font-bold flex items-center gap-1.5">
                                        <ShieldCheck size={14} className="text-emerald-500 shrink-0" />
                                        Opt-In Historical Visuals
                                    </p>
                                    <p className="text-[11px] opacity-70 leading-relaxed">
                                        Off by default to keep study 100% offline. Enable to load public-domain &amp; CC Wikimedia manuscripts, artifacts, and sites for <strong>{book.name}</strong>.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    data-testid="atlas-wikimedia-toggle"
                                    onClick={() => setOnlineMediaEnabled(!onlineMediaEnabled)}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-black shrink-0 transition-all cursor-pointer ${
                                        onlineMediaEnabled
                                            ? 'bg-emerald-500 text-white'
                                            : 'bg-primary/15 text-primary hover:bg-primary/25'
                                    }`}
                                >
                                    {onlineMediaEnabled ? 'ON' : 'Enable'}
                                </button>
                            </div>
                        </div>

                        {onlineMediaEnabled &&
                            (wikiLoading ? (
                                <div className="py-8 flex flex-col items-center gap-2 text-xs opacity-65">
                                    <Loader2 size={20} className="animate-spin text-primary" />
                                    <span>Loading curated Wikimedia artifacts...</span>
                                </div>
                            ) : wikiCards.length > 0 ? (
                                <div className="space-y-3">
                                    {wikiCards.map((card) => (
                                        <div
                                            key={card.title}
                                            className="rounded-xl overflow-hidden border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70"
                                        >
                                            {card.thumbnailUrl && (
                                                <img
                                                    src={card.thumbnailUrl}
                                                    alt={card.title}
                                                    loading="lazy"
                                                    className="w-full h-36 object-cover bg-black/10"
                                                />
                                            )}
                                            <div className="p-3 space-y-1.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <h5 className="font-bold text-xs leading-snug">{card.title}</h5>
                                                    <a
                                                        href={card.pageUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="text-primary hover:underline shrink-0"
                                                        title="Open Wikimedia / Wikipedia Source"
                                                    >
                                                        <ExternalLink size={12} />
                                                    </a>
                                                </div>
                                                <p className="text-[11px] opacity-80 leading-relaxed line-clamp-4">
                                                    {card.extract}
                                                </p>
                                                <p className="text-[9px] opacity-55 pt-1 border-t border-light-border dark:border-dark-border">
                                                    Source: Wikipedia / Wikimedia Commons (CC BY-SA 4.0 / Public Domain)
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs opacity-60 text-center py-6">
                                    No historical cards available offline right now. Connect to the internet to fetch Wikimedia context.
                                </p>
                            ))}
                    </div>
                )}
            </div>
        </div>
    );
};

interface AtlasContextDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    bookIdx: number;
    chapter: number;
    isDark: boolean;
}

/**
 * Mobile / Overlay Slide-Up Context Sheet wrapper (Desktop docks AtlasContextContent on the LEFT inside ThreadsReaderView!)
 */
export const AtlasContextDrawer: React.FC<AtlasContextDrawerProps> = ({
    isOpen,
    onClose,
    bookIdx,
    chapter,
    isDark,
}) => {
    const [tab, setTab] = useState<AtlasContextTab>('overview');
    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-[165] bg-black/50 backdrop-blur-xs flex items-end lg:items-stretch lg:justify-start"
            onClick={onClose}
        >
            <aside
                data-testid="atlas-context-drawer"
                onClick={(e) => e.stopPropagation()}
                className="w-full lg:max-w-[360px] h-[78vh] lg:h-full rounded-t-3xl lg:rounded-none shadow-2xl border-t lg:border-t-0 lg:border-r border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface text-light-text-primary dark:text-dark-text-primary flex flex-col overflow-hidden"
            >
                <AtlasContextContent
                    bookIdx={bookIdx}
                    chapter={chapter}
                    isDark={isDark}
                    activeTab={tab}
                    onChangeTab={setTab}
                    onClose={onClose}
                />
            </aside>
        </div>
    );
};
