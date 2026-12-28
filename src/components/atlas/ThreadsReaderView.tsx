/**
 * ThreadsReaderView — Interactive Verse-to-Book Threads Reading Companion.
 *
 * Ergonomic 3-Zone Workspace with Collapsible Left & Right Icon Rails:
 *  - LEFT Collapsible Icon Rail + Panel: Book Overview · Historical Media (Opt-In Wikimedia) · Commentary & Dictionary
 *    (Docked on the LEFT so it NEVER blocks the Threads panel on the right!)
 *  - CENTER Distraction-Free Scripture Column: Offline + YouVersion translation switcher,
 *    optional OFF-by-default Interlinear Hebrew/Greek toggle (clicking any word opens Strong's!),
 *    Back/Forward reading trail, and 1-click Jot Note / Strong's.
 *  - RIGHT Collapsible Icon Rail + Panel: Color-coded 66-book visual Threads Ribbon SVG + clickable cross-ref cards
 *    with human-friendly Link Strength labels (Core Parallel / Strong Echo / Related) + ⓘ info tooltip!
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Compass,
    PenLine,
    Hash,
    BookOpen,
    Globe,
    BookMarked,
    Landmark,
    ArrowUpRight,
    ArrowDownLeft,
    Sparkles,
    Loader2,
    Languages,
    PanelLeftClose,
    PanelLeftOpen,
    PanelRightClose,
    PanelRightOpen,
    Info,
} from 'lucide-react';
import {
    ATLAS_BOOKS,
    getBookColor,
    hexOrRgbWithAlpha,
} from '@/lib/atlas/atlasCanonData';
import {
    loadBookThreads,
    getThreadsForVerse,
    getDecryptedVersePreview,
    type BookThreadsPayload,
    type OrderedCanonLayout,
    type VerseThreadItem,
} from '@/lib/atlas/atlasDataService';
import { fetchChapterVerses, fetchChapterInterlinearMap } from '@/lib/bible/bibleProvider';
import { InterlinearWord } from '@/components/bible/InterlinearWord';
import { useBibleStore } from '@/stores/bibleStore';
import { useUIStore } from '@/stores/uiStore';
import { db } from '@/lib/db';
import type { BibleVerse, BibleVersion } from '@/types/database';
import type { MiniNoteVerseContext } from './MiniNoteModal';
import { AtlasContextContent, type AtlasContextTab } from './AtlasContextDrawer';

export function getThreadStrengthBadge(votes: number): {
    label: string;
    tier: 'core' | 'strong' | 'related';
} {
    if (votes >= 60) return { label: 'Core Parallel', tier: 'core' };
    if (votes >= 25) return { label: 'Strong Echo', tier: 'strong' };
    return { label: 'Related', tier: 'related' };
}

interface ThreadsReaderViewProps {
    bookIdx: number;
    chapter: number;
    highlightVerse?: number | null;
    layout: OrderedCanonLayout;
    isDark: boolean;
    versionId: string;
    onChangeVersion: (versionId: string) => void;
    canGoBack: boolean;
    canGoForward: boolean;
    onGoBack: () => void;
    onGoForward: () => void;
    onReturnToAtlas: () => void;
    onNavigateToPassage: (bookIdx: number, chapter: number, verse?: number | null) => void;
    onOpenMiniNote: (ctx: MiniNoteVerseContext) => void;
    onOpenContextDrawer: () => void;
}

export const ThreadsReaderView: React.FC<ThreadsReaderViewProps> = ({
    bookIdx,
    chapter,
    highlightVerse = null,
    layout,
    isDark,
    versionId,
    onChangeVersion,
    canGoBack,
    canGoForward,
    onGoBack,
    onGoForward,
    onReturnToAtlas,
    onNavigateToPassage,
    onOpenMiniNote,
    onOpenContextDrawer,
}) => {
    const book = ATLAS_BOOKS[bookIdx] || ATLAS_BOOKS[0];
    const { enabledOnlineVersions, setBibleFocus } = useBibleStore();
    const { toggleBibleModal, toggleStrongsModal } = useUIStore();

    const [verses, setVerses] = useState<BibleVerse[]>([]);
    const [loadingVerses, setLoadingVerses] = useState(true);
    const [resolvedVersion, setResolvedVersion] = useState(versionId);
    const [copyrightNote, setCopyrightNote] = useState<string | undefined>(undefined);
    const [offlineVersions, setOfflineVersions] = useState<BibleVersion[]>([]);

    // Optional OFF-by-default Interlinear inside Atlas Reader
    const [interlinearEnabled, setInterlinearEnabled] = useState(false);
    const [interlinearMap, setInterlinearMap] = useState<
        Map<number, NonNullable<BibleVerse['interlinear']>>
    >(() => new Map());
    const [interlinearLoading, setInterlinearLoading] = useState(false);

    // Collapsible Left Panel (Context/Media/Commentary) & Right Panel (Threads)
    const [leftOpen, setLeftOpen] = useState(false);
    const [leftTab, setLeftTab] = useState<AtlasContextTab>('overview');
    const [rightOpen, setRightOpen] = useState(true);
    const [showStrengthInfo, setShowStrengthInfo] = useState(false);

    const [bookThreads, setBookThreads] = useState<BookThreadsPayload | null>(null);
    const [activeVerseNum, setActiveVerseNum] = useState<number>(highlightVerse || 1);
    const [directionFilter, setDirectionFilter] = useState<'both' | 'out' | 'in'>('both');
    const [otNtOnly, setOtNtOnly] = useState(false);
    const [refPreviews, setRefPreviews] = useState<Record<string, string>>({});
    const verseRowRefs = useRef<Record<number, HTMLDivElement | null>>({});
    const backBtnRef = useRef<HTMLButtonElement | null>(null);
    const forwardBtnRef = useRef<HTMLButtonElement | null>(null);
    const returnAtlasBtnRef = useRef<HTMLButtonElement | null>(null);

    // Keep focus on an enabled sibling when Back or Forward becomes disabled at trail boundaries
    useEffect(() => {
        if (!canGoBack && document.activeElement === backBtnRef.current) {
            (canGoForward ? forwardBtnRef.current : returnAtlasBtnRef.current)?.focus();
        } else if (!canGoForward && document.activeElement === forwardBtnRef.current) {
            (canGoBack ? backBtnRef.current : returnAtlasBtnRef.current)?.focus();
        }
    }, [canGoBack, canGoForward]);

    // Load available offline versions
    useEffect(() => {
        db.bibleVersions
            .toArray()
            .then((all) => setOfflineVersions(all.filter((v) => v.isDownloaded)))
            .catch(() => {});
    }, []);

    // Load chapter verses (AES-GCM decrypted via bibleProvider + YouVersion support!)
    useEffect(() => {
        let cancelled = false;
        setLoadingVerses(true);
        fetchChapterVerses(versionId, book.name, chapter, { fallbackToKjv: true })
            .then((res) => {
                if (cancelled) return;
                setVerses(res.verses);
                setResolvedVersion(res.resolvedVersionId);
                setCopyrightNote(res.copyright);
                setLoadingVerses(false);
            })
            .catch(() => {
                if (!cancelled) {
                    setVerses([]);
                    setLoadingVerses(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [versionId, book.name, chapter]);

    // Fetch Interlinear map ONLY when user toggles Interlinear ON (zero cost when OFF!)
    useEffect(() => {
        if (!interlinearEnabled) return;
        let cancelled = false;
        setInterlinearLoading(true);
        fetchChapterInterlinearMap(book.name, chapter, resolvedVersion)
            .then((map) => {
                if (!cancelled) {
                    setInterlinearMap(map || new Map());
                    setInterlinearLoading(false);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setInterlinearMap(new Map());
                    setInterlinearLoading(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [interlinearEnabled, book.name, chapter, resolvedVersion]);

    useEffect(() => {
        setActiveVerseNum(highlightVerse || 1);
    }, [bookIdx, chapter, highlightVerse]);

    // Smoothly scroll targeted verse into view whenever chapter loads or deep-link changes
    useEffect(() => {
        if (loadingVerses || !activeVerseNum) return;
        const el = verseRowRefs.current[activeVerseNum];
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [loadingVerses, bookIdx, chapter, activeVerseNum]);

    // Load per-book bidirectional threads (~130 KB cached)
    useEffect(() => {
        let cancelled = false;
        loadBookThreads(bookIdx).then((payload) => {
            if (!cancelled) setBookThreads(payload);
        });
        return () => {
            cancelled = true;
        };
    }, [bookIdx]);

    const activeThreads = useMemo<VerseThreadItem[]>(() => {
        return getThreadsForVerse(
            bookThreads,
            bookIdx,
            chapter,
            activeVerseNum,
            directionFilter,
            otNtOnly
        );
    }, [bookThreads, bookIdx, chapter, activeVerseNum, directionFilter, otNtOnly]);

    const targetBookCounts = useMemo(() => {
        const counts = new Map<number, { count: number; maxVotes: number; topItem: VerseThreadItem }>();
        for (const t of activeThreads) {
            const cur = counts.get(t.targetBookIdx);
            if (!cur) {
                counts.set(t.targetBookIdx, { count: 1, maxVotes: t.votes, topItem: t });
            } else {
                cur.count++;
                if (t.votes > cur.maxVotes) {
                    cur.maxVotes = t.votes;
                    cur.topItem = t;
                }
            }
        }
        return counts;
    }, [activeThreads]);

    useEffect(() => {
        let cancelled = false;
        const top = activeThreads.slice(0, 10);
        if (top.length === 0) return;

        (async () => {
            const nextMap: Record<string, string> = {};
            for (const item of top) {
                const key = `${resolvedVersion}:${item.targetBookIdx}:${item.targetChapter}:${item.targetVerse}`;
                try {
                    const txt = await getDecryptedVersePreview(
                        resolvedVersion,
                        item.targetBookName,
                        item.targetChapter,
                        item.targetVerse
                    );
                    if (txt) nextMap[key] = txt;
                } catch {
                    // ignore
                }
            }
            if (!cancelled) {
                setRefPreviews((prev) => ({ ...prev, ...nextMap }));
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [activeThreads, resolvedVersion]);

    const activeVerseObj = verses.find((v) => v.verse === activeVerseNum) || verses[0];
    const activeVerseContext: MiniNoteVerseContext | null = activeVerseObj
        ? {
              reference: `${book.name} ${chapter}:${activeVerseObj.verse}`,
              text: activeVerseObj.text,
              versionLabel: resolvedVersion,
          }
        : null;

    const bookCol = getBookColor(book.idx, isDark);

    const handlePrevChapter = () => {
        if (chapter > 1) {
            onNavigateToPassage(bookIdx, chapter - 1, 1);
        } else if (bookIdx > 0) {
            const prevBook = ATLAS_BOOKS[bookIdx - 1];
            onNavigateToPassage(prevBook.idx, prevBook.chapters, 1);
        }
    };

    const handleNextChapter = () => {
        if (chapter < book.chapters) {
            onNavigateToPassage(bookIdx, chapter + 1, 1);
        } else if (bookIdx < ATLAS_BOOKS.length - 1) {
            onNavigateToPassage(bookIdx + 1, 1, 1);
        }
    };

    const handleLeftRailClick = (tab: AtlasContextTab) => {
        if (leftOpen && leftTab === tab) {
            setLeftOpen(false);
        } else {
            setLeftTab(tab);
            setLeftOpen(true);
        }
    };

    const totalBooks = layout.orderedBooks.length;
    const sourceOrderIdx = layout.orderedBooks.findIndex((s) => s.book.idx === bookIdx);

    return (
        <div
            data-testid="atlas-threads-reader"
            className="w-full h-full flex flex-col lg:flex-row overflow-hidden relative bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary"
        >
            {/* LEFT COLLAPSIBLE ICON RAIL (Desktop — Context, Historical Media, Commentary never cover Threads!) */}
            <nav
                aria-label="Atlas Context Rail"
                data-testid="atlas-left-icon-rail"
                className="hidden lg:flex w-11 shrink-0 flex-col items-center py-2.5 gap-2 border-r border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface z-10"
            >
                <button
                    type="button"
                    data-testid="atlas-left-rail-toggle"
                    onClick={() => setLeftOpen((o) => !o)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background hover:text-primary transition-colors cursor-pointer"
                    title={leftOpen ? 'Collapse Left Context Panel' : 'Expand Left Context Panel'}
                >
                    {leftOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
                </button>
                <div className="w-5 h-[1px] bg-light-border dark:bg-dark-border" />
                {([
                    { id: 'overview', icon: BookOpen, label: 'Book Overview' },
                    { id: 'media', icon: Globe, label: 'Historical Media (Wikimedia)' },
                    { id: 'reference', icon: BookMarked, label: 'Commentary & Dictionary' },
                ] as const).map((item) => {
                    const Icon = item.icon;
                    const active = leftOpen && leftTab === item.id;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            data-testid={`atlas-left-rail-${item.id}`}
                            onClick={() => handleLeftRailClick(item.id)}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                                active
                                    ? 'bg-primary text-[#121212] shadow-sm'
                                    : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background hover:text-primary'
                            }`}
                            title={item.label}
                            aria-label={item.label}
                        >
                            <Icon size={16} />
                        </button>
                    );
                })}
            </nav>

            {/* LEFT COLLAPSIBLE CONTEXT PANEL (Desktop Docked on LEFT) */}
            {leftOpen && (
                <aside
                    data-testid="atlas-left-context-panel"
                    className="hidden lg:flex w-[320px] xl:w-[340px] h-full shrink-0 border-r border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex-col overflow-hidden"
                >
                    <AtlasContextContent
                        bookIdx={bookIdx}
                        chapter={chapter}
                        isDark={isDark}
                        activeTab={leftTab}
                        onChangeTab={setLeftTab}
                        onClose={() => setLeftOpen(false)}
                    />
                </aside>
            )}

            {/* CENTER: Distraction-Free Scripture Reading Column */}
            <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
                {/* Chapter Navigation, Interlinear & Version Sub-Bar */}
                <div className="px-3 sm:px-4 py-2 border-b border-light-border dark:border-dark-border bg-light-surface/80 dark:bg-dark-surface/80 flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                            ref={backBtnRef}
                            type="button"
                            data-testid="atlas-history-back-btn"
                            disabled={!canGoBack}
                            onClick={onGoBack}
                            className="p-1.5 rounded-lg border border-light-border dark:border-dark-border hover:bg-light-background dark:hover:bg-dark-background transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Back in reading trail"
                            aria-label="Back in reading history"
                        >
                            <ArrowLeft size={15} />
                        </button>
                        <button
                            ref={forwardBtnRef}
                            type="button"
                            data-testid="atlas-history-forward-btn"
                            disabled={!canGoForward}
                            onClick={onGoForward}
                            className="p-1.5 rounded-lg border border-light-border dark:border-dark-border hover:bg-light-background dark:hover:bg-dark-background transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Forward in reading trail"
                            aria-label="Forward in reading history"
                        >
                            <ArrowRight size={15} />
                        </button>
                        <button
                            ref={returnAtlasBtnRef}
                            type="button"
                            data-testid="atlas-return-visual-btn"
                            onClick={onReturnToAtlas}
                            className="px-2.5 py-1.5 rounded-lg border border-primary/35 bg-primary/15 text-primary hover:bg-primary/25 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                            <Compass size={13} />
                            <span>Back to Atlas</span>
                        </button>
                    </div>

                    {/* Chapter Title & Prev/Next Chapter */}
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            onClick={handlePrevChapter}
                            className="p-1.5 rounded-lg hover:bg-light-background dark:hover:bg-dark-background transition-colors cursor-pointer"
                            title="Previous Chapter"
                            aria-label="Previous Chapter"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <div className="flex items-center gap-2">
                            <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: bookCol }}
                            />
                            <h2 className="font-black text-base sm:text-lg tracking-tight">
                                {book.name} {chapter}
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={handleNextChapter}
                            className="p-1.5 rounded-lg hover:bg-light-background dark:hover:bg-dark-background transition-colors cursor-pointer"
                            title="Next Chapter"
                            aria-label="Next Chapter"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>

                    {/* Right controls: Optional OFF-by-Default Interlinear + Version Selector */}
                    <div className="flex items-center gap-1.5">
                        <button
                            type="button"
                            data-testid="atlas-interlinear-toggle"
                            onClick={() => setInterlinearEnabled((prev) => !prev)}
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-all cursor-pointer ${
                                interlinearEnabled
                                    ? 'bg-primary text-[#121212] border-primary shadow-sm'
                                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:text-primary'
                            }`}
                            title="Toggle Hebrew/Greek Interlinear words (Off by default)"
                        >
                            <Languages size={13} />
                            <span className="hidden sm:inline">Interlinear</span>
                        </button>

                        <select
                            data-testid="atlas-version-select"
                            aria-label="Bible Version"
                            value={versionId}
                            onChange={(e) => onChangeVersion(e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl text-xs font-bold border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary focus:outline-none cursor-pointer"
                        >
                            <optgroup label="Offline Library">
                                {offlineVersions.length > 0 ? (
                                    offlineVersions.map((v) => (
                                        <option key={v.id} value={v.id}>
                                            {v.abbreviation || v.id.toUpperCase()} — {v.name}
                                        </option>
                                    ))
                                ) : (
                                    <option value="kjv">KJV — King James Version</option>
                                )}
                            </optgroup>
                            {enabledOnlineVersions.length > 0 && (
                                <optgroup label="Online Licensed (YouVersion)">
                                    {enabledOnlineVersions.map((ov) => (
                                        <option key={ov.id} value={ov.id}>
                                            ☁ {ov.abbreviation} — {ov.name}
                                        </option>
                                    ))}
                                </optgroup>
                            )}
                        </select>
                    </div>
                </div>

                {/* Scripture Text Scroll Canvas */}
                <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-8 lg:px-10 py-6 pb-24">
                    <div className="max-w-2xl mx-auto space-y-1.5">
                        <div className="mb-5 pb-3 border-b border-light-border dark:border-dark-border">
                            <p className="text-[11px] font-bold uppercase tracking-widest opacity-60">
                                {book.keyTheme} · {resolvedVersion.toUpperCase()}
                                {interlinearEnabled && ' · Interlinear Active'}
                            </p>
                            <p className="text-xs opacity-65 mt-0.5">
                                Click any verse to illuminate its cross-reference threads across all 66 books.
                            </p>
                        </div>

                        {loadingVerses ? (
                            <div className="py-16 flex items-center justify-center gap-2 text-xs opacity-65">
                                <Loader2 size={18} className="animate-spin text-primary" />
                                <span>Loading {book.name} {chapter}...</span>
                            </div>
                        ) : verses.length === 0 ? (
                            <div className="py-12 text-center text-sm opacity-70">
                                No verses found for {book.name} {chapter} in {versionId.toUpperCase()}. Try switching to KJV above.
                            </div>
                        ) : (
                            verses.map((v) => {
                                const isActive = v.verse === activeVerseNum;
                                const key = `${chapter}:${v.verse}`;
                                const outCount = bookThreads?.out[key]?.length || 0;
                                const inCount = bookThreads?.in[key]?.length || 0;
                                const verseWords = interlinearEnabled
                                    ? interlinearMap.get(v.verse) || v.interlinear || []
                                    : [];

                                return (
                                    <div
                                        key={v.id || v.verse}
                                        ref={(node) => {
                                            verseRowRefs.current[v.verse] = node;
                                        }}
                                        data-testid={`atlas-verse-row-${v.verse}`}
                                        onClick={() => setActiveVerseNum(v.verse)}
                                        className={`group rounded-2xl px-3.5 py-2.5 transition-all cursor-pointer border ${
                                            isActive
                                                ? 'bg-primary/10 border-primary/40 shadow-sm'
                                                : 'border-transparent hover:bg-light-surface/70 dark:hover:bg-dark-surface/70'
                                        }`}
                                    >
                                        <div className="flex items-start gap-2.5">
                                            <span
                                                className="text-xs font-black tabular-nums mt-1 min-w-[20px] shrink-0"
                                                style={{ color: isActive ? bookCol : undefined, opacity: isActive ? 1 : 0.45 }}
                                            >
                                                {v.verse}
                                            </span>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-serif text-[15px] sm:text-base leading-relaxed">
                                                    {v.text}
                                                </p>

                                                {/* Optional Interlinear Hebrew / Greek Strip */}
                                                {interlinearEnabled && (
                                                    <div
                                                        data-testid={`atlas-interlinear-verse-${v.verse}`}
                                                        className="mt-2 pt-2 border-t border-light-border/70 dark:border-dark-border/70 flex flex-wrap gap-1.5"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        {interlinearLoading && verseWords.length === 0 ? (
                                                            <span className="text-[11px] opacity-55 italic">
                                                                Loading interlinear words...
                                                            </span>
                                                        ) : verseWords.length > 0 ? (
                                                            verseWords.map((w, wi) => (
                                                                <InterlinearWord
                                                                    key={`${v.verse}-w-${wi}`}
                                                                    word={w}
                                                                    compact
                                                                    onSelectWord={(sid) => toggleStrongsModal(sid)}
                                                                />
                                                            ))
                                                        ) : (
                                                            <span className="text-[10px] opacity-50 italic">
                                                                Interlinear tags not cached for this verse.
                                                            </span>
                                                        )}
                                                    </div>
                                                )}

                                                <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5">
                                                    <span className="text-[10px] font-bold opacity-55">
                                                        {outCount + inCount > 0
                                                            ? `↗ ${outCount} out · ↙ ${inCount} in`
                                                            : 'No direct links'}
                                                    </span>

                                                    {isActive && (
                                                        <div className="flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                data-testid="atlas-verse-jot-btn"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    onOpenMiniNote({
                                                                        reference: `${book.name} ${chapter}:${v.verse}`,
                                                                        text: v.text,
                                                                        versionLabel: resolvedVersion,
                                                                    });
                                                                }}
                                                                className="px-2 py-0.5 rounded-full text-[10px] font-black bg-primary text-[#121212] hover:bg-primary-hover flex items-center gap-1 cursor-pointer"
                                                            >
                                                                <PenLine size={10} /> Jot Note
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    toggleStrongsModal(book.testament === 'OT' ? 'H430' : 'G3056');
                                                                }}
                                                                className="px-2 py-0.5 rounded-full text-[10px] font-bold border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface hover:border-primary/50 cursor-pointer"
                                                            >
                                                                Strong&apos;s
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}

                        {copyrightNote && (
                            <p className="pt-6 text-[11px] opacity-55 border-t border-light-border dark:border-dark-border leading-relaxed">
                                {copyrightNote}
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {/* RIGHT COLLAPSIBLE THREADS PANEL */}
            {rightOpen && (
                <aside
                    data-testid="atlas-right-threads-panel"
                    className="w-full lg:w-[400px] xl:w-[450px] h-[42vh] lg:h-full border-t lg:border-t-0 lg:border-l border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex flex-col shrink-0 overflow-hidden"
                >
                    {/* Threads Header & Directional Filter Controls */}
                    <div className="px-4 py-3 border-b border-light-border dark:border-dark-border space-y-2.5 shrink-0 relative">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <Sparkles size={14} style={{ color: bookCol }} className="shrink-0" />
                                <h3 className="font-black text-xs uppercase tracking-wider truncate">
                                    Threads · {book.name} {chapter}:{activeVerseNum}
                                </h3>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                    type="button"
                                    data-testid="atlas-threads-strength-info-btn"
                                    onClick={() => setShowStrengthInfo((s) => !s)}
                                    className="p-1 rounded-full hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary cursor-pointer"
                                    title="How link strength is ranked"
                                    aria-label="How link strength is ranked"
                                >
                                    <Info size={13} />
                                </button>
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border">
                                    {activeThreads.length} {activeThreads.length === 1 ? 'link' : 'links'}
                                </span>
                            </div>
                        </div>

                        {showStrengthInfo && (
                            <div className="p-2.5 rounded-xl bg-light-background dark:bg-dark-background border border-primary/30 text-[11px] leading-relaxed space-y-1 shadow-md">
                                <p className="font-bold text-primary">How Cross-Reference Strength Works</p>
                                <p className="opacity-80">
                                    Links are ranked using curated scholarly relevance scores from the{' '}
                                    <strong>Treasury of Scripture Knowledge</strong> &amp;{' '}
                                    <strong>OpenBible.info (CC BY 4.0)</strong>:
                                    <span className="block mt-1">
                                        • <strong>Core Parallel</strong> — Widely recognized direct echo or quotation
                                        <br />• <strong>Strong Echo</strong> — Clear thematic or prophetic connection
                                        <br />• <strong>Related</strong> — Deeper cross-scripture background link
                                    </span>
                                </p>
                            </div>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5">
                            {([
                                { id: 'both', label: 'Both' },
                                { id: 'out', label: '↗ Points To' },
                                { id: 'in', label: '↙ Referenced By' },
                            ] as const).map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    data-testid={`atlas-threads-dir-${opt.id}`}
                                    onClick={() => setDirectionFilter(opt.id)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                        directionFilter === opt.id
                                            ? 'bg-primary/15 text-primary border-primary/40'
                                            : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-70 hover:opacity-100'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                            <button
                                type="button"
                                data-testid="atlas-threads-otnt-toggle"
                                onClick={() => setOtNtOnly(!otNtOnly)}
                                className={`ml-auto px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                                    otNtOnly
                                        ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                                        : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-70 hover:opacity-100'
                                }`}
                            >
                                OT ↔ NT
                            </button>
                        </div>
                    </div>

                    {/* Color-Coded 66-Book Visual Thread Arcs (SVG!) */}
                    <div
                        data-testid="atlas-threads-ribbon-svg"
                        className="px-3 pt-2.5 pb-2 border-b border-light-border dark:border-dark-border bg-light-background/50 dark:bg-dark-background/50 shrink-0"
                    >
                        <svg viewBox="0 0 420 108" className="w-full h-[94px] overflow-visible">
                            {layout.orderedBooks.map((span, orderIdx) => {
                                const hit = targetBookCounts.get(span.book.idx);
                                if (!hit) return null;
                                const tx = ((orderIdx + 0.5) / Math.max(1, totalBooks)) * 412 + 4;
                                const sx =
                                    sourceOrderIdx >= 0
                                        ? ((sourceOrderIdx + 0.5) / Math.max(1, totalBooks)) * 412 + 4
                                        : 210;
                                const col = getBookColor(span.book.idx, isDark);
                                const strokeW = Math.min(3.2, 0.9 + Math.log10(hit.maxVotes + 2) * 0.9);
                                const midX = (sx + tx) / 2;
                                const arcLift = Math.max(18, Math.min(72, Math.abs(tx - sx) * 0.28 + 18));

                                return (
                                    <g key={`thread-${span.book.idx}`}>
                                        <path
                                            d={`M ${sx} 82 Q ${midX} ${82 - arcLift} ${tx} 82`}
                                            fill="none"
                                            stroke={col}
                                            strokeOpacity={isDark ? 0.85 : 0.78}
                                            strokeWidth={strokeW}
                                            strokeLinecap="round"
                                        />
                                        <circle cx={tx} cy={82} r={hit.count > 1 ? 3 : 2.2} fill={col} />
                                    </g>
                                );
                            })}

                            {layout.orderedBooks.map((span, orderIdx) => {
                                const barW = Math.max(2.5, 412 / Math.max(1, totalBooks) - 1);
                                const bx = (orderIdx / Math.max(1, totalBooks)) * 412 + 4;
                                const isSource = span.book.idx === bookIdx;
                                const isHit = targetBookCounts.has(span.book.idx);
                                const col = getBookColor(span.book.idx, isDark);

                                return (
                                    <rect
                                        key={`bar-${span.book.idx}`}
                                        x={bx}
                                        y={isSource ? 81 : 84}
                                        width={barW}
                                        height={isSource ? 15 : isHit ? 12 : 8}
                                        rx={1.5}
                                        fill={col}
                                        fillOpacity={isSource || isHit ? 1 : isDark ? 0.25 : 0.28}
                                        className="cursor-pointer transition-opacity hover:opacity-100"
                                        onClick={() => {
                                            const hit = targetBookCounts.get(span.book.idx);
                                            if (hit) {
                                                onNavigateToPassage(
                                                    hit.topItem.targetBookIdx,
                                                    hit.topItem.targetChapter,
                                                    hit.topItem.targetVerse
                                                );
                                            } else {
                                                onNavigateToPassage(span.book.idx, 1, 1);
                                            }
                                        }}
                                    >
                                        <title>
                                            {span.book.name}
                                            {isHit ? ` (${targetBookCounts.get(span.book.idx)?.count} links)` : ''}
                                        </title>
                                    </rect>
                                );
                            })}

                            <text
                                x={4}
                                y={105}
                                fontSize={8.5}
                                fontWeight={700}
                                fill={isDark ? 'rgba(255,255,255,0.5)' : 'rgba(60,45,25,0.55)'}
                            >
                                {layout.orderedBooks[0]?.book.shortName || 'Gen'}
                            </text>
                            <text
                                x={416}
                                y={105}
                                textAnchor="end"
                                fontSize={8.5}
                                fontWeight={700}
                                fill={isDark ? 'rgba(255,255,255,0.5)' : 'rgba(60,45,25,0.55)'}
                            >
                                {layout.orderedBooks[layout.orderedBooks.length - 1]?.book.shortName || 'Rev'}
                            </text>
                        </svg>
                    </div>

                    {/* Clickable Connected Verse Cards */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-3 pb-20 space-y-2">
                        {activeThreads.length === 0 ? (
                            <div className="py-10 text-center text-xs opacity-60">
                                No matching threads for {book.name} {chapter}:{activeVerseNum} with current filters.
                            </div>
                        ) : (
                            activeThreads.map((item, idx) => {
                                const targetCol = getBookColor(item.targetBookIdx, isDark);
                                const prevKey = `${resolvedVersion}:${item.targetBookIdx}:${item.targetChapter}:${item.targetVerse}`;
                                const snippet = refPreviews[prevKey];
                                const strength = getThreadStrengthBadge(item.votes);

                                return (
                                    <button
                                        key={`${prevKey}-${item.direction}-${idx}`}
                                        type="button"
                                        data-testid="atlas-thread-card"
                                        onClick={() =>
                                            onNavigateToPassage(
                                                item.targetBookIdx,
                                                item.targetChapter,
                                                item.targetVerse
                                            )
                                        }
                                        className="w-full text-left p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 hover:border-primary/40 transition-all cursor-pointer group"
                                        style={{ borderLeftWidth: '3px', borderLeftColor: targetCol }}
                                    >
                                        <div className="flex items-center justify-between gap-2 mb-1">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span
                                                    className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0"
                                                    style={{
                                                        backgroundColor: hexOrRgbWithAlpha(targetCol, 0.16),
                                                        color: targetCol,
                                                    }}
                                                >
                                                    {item.direction === 'out' ? (
                                                        <ArrowUpRight size={10} />
                                                    ) : (
                                                        <ArrowDownLeft size={10} />
                                                    )}
                                                    {item.displayRef}
                                                </span>
                                                {item.isCrossTestament && (
                                                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-500">
                                                        OT↔NT
                                                    </span>
                                                )}
                                            </div>
                                            <span
                                                title={`Scholarly relevance index: ${item.votes} (TSK & OpenBible.info)`}
                                                className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded-full shrink-0 ${
                                                    strength.tier === 'core'
                                                        ? 'bg-primary/20 text-primary'
                                                        : strength.tier === 'strong'
                                                            ? 'bg-sky-500/15 text-sky-500'
                                                            : 'bg-light-surface dark:bg-dark-surface opacity-65'
                                                }`}
                                            >
                                                {strength.label}
                                            </span>
                                        </div>
                                        {snippet && (
                                            <p className="text-xs font-serif opacity-80 leading-snug line-clamp-2">
                                                {snippet}
                                            </p>
                                        )}
                                    </button>
                                );
                            })
                        )}
                    </div>
                </aside>
            )}

            {/* RIGHT COLLAPSIBLE ICON RAIL (Desktop — Toggle Threads Panel cleanly like main workspace!) */}
            <nav
                aria-label="Atlas Threads Rail"
                data-testid="atlas-right-icon-rail"
                className="hidden lg:flex w-11 shrink-0 flex-col items-center py-2.5 gap-2 border-l border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface z-10"
            >
                <button
                    type="button"
                    data-testid="atlas-right-rail-toggle"
                    onClick={() => setRightOpen((o) => !o)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background hover:text-primary transition-colors cursor-pointer"
                    title={rightOpen ? 'Collapse Threads Panel' : 'Expand Threads Panel'}
                >
                    {rightOpen ? <PanelRightClose size={16} /> : <PanelRightOpen size={16} />}
                </button>
                <div className="w-5 h-[1px] bg-light-border dark:bg-dark-border" />
                <button
                    type="button"
                    onClick={() => setRightOpen((o) => !o)}
                    className={`w-8 h-8 rounded-lg flex flex-col items-center justify-center transition-all cursor-pointer relative ${
                        rightOpen
                            ? 'bg-primary text-[#121212] shadow-sm'
                            : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background hover:text-primary'
                    }`}
                    title={`Cross-Reference Threads (${activeThreads.length})`}
                >
                    <Sparkles size={15} />
                    {activeThreads.length > 0 && !rightOpen && (
                        <span className="absolute -top-1 -right-1 px-1 min-w-[16px] h-4 rounded-full bg-primary text-[#121212] text-[9px] font-black flex items-center justify-center">
                            {activeThreads.length > 99 ? '99+' : activeThreads.length}
                        </span>
                    )}
                </button>
            </nav>

            {/* Floating Study Modal Dock (Bottom-Center of Scripture Pane) */}
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[155] flex items-center gap-1.5 p-1.5 rounded-full shadow-2xl backdrop-blur-xl border border-primary/30 bg-dark-surface/95 text-white">
                <button
                    type="button"
                    data-testid="atlas-dock-note-btn"
                    onClick={() => {
                        if (activeVerseContext) onOpenMiniNote(activeVerseContext);
                        else onOpenMiniNote({ reference: `${book.name} ${chapter}`, text: '' });
                    }}
                    className="px-3 py-1.5 rounded-full bg-primary text-[#121212] hover:bg-primary-hover text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                    <PenLine size={13} />
                    <span>Quick Note</span>
                </button>
                <button
                    type="button"
                    data-testid="atlas-dock-strongs-btn"
                    onClick={() => toggleStrongsModal(book.testament === 'OT' ? 'H430' : 'G3056')}
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                    <Hash size={13} className="text-amber-300" />
                    <span className="hidden sm:inline">Strong&apos;s</span>
                </button>
                <button
                    type="button"
                    data-testid="atlas-dock-bible-btn"
                    onClick={() => {
                        setBibleFocus({ book: book.name, chapter, verse: activeVerseNum });
                        toggleBibleModal();
                    }}
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                    <BookOpen size={13} className="text-sky-300" />
                    <span className="hidden sm:inline">Compare</span>
                </button>
                <button
                    type="button"
                    data-testid="atlas-dock-context-btn"
                    onClick={() => {
                        if (window.innerWidth >= 1024) {
                            setLeftOpen((o) => !o);
                        } else {
                            onOpenContextDrawer();
                        }
                    }}
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                    <Landmark size={13} className="text-emerald-300" />
                    <span className="hidden sm:inline">Context</span>
                </button>
            </div>
        </div>
    );
};
