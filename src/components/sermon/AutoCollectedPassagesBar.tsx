import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Compass,
    ChevronDown,
    ChevronUp,
    ChevronLeft,
    ChevronRight,
    Bookmark,
    X,
    BookOpen,
    LayoutGrid,
    Rows3,
    Search,
} from 'lucide-react';
import { useNoteStore } from '@/stores/noteStore';
import { useBibleStore } from '@/stores/bibleStore';
import { useUIStore } from '@/stores/uiStore';
import { extractUniqueNotePassages, type CollectedPassageItem } from '@/lib/sermon/sermonMediaUtils';

interface AutoCollectedPassagesBarProps {
    compact?: boolean;
    onSelectPassage?: (item: CollectedPassageItem) => void;
}

type PassageFilterMode = 'all' | 'note' | 'parked';

/**
 * Automatically collects every scripture reference typed in the active note
 * plus any rapid-fire parked verses from Mini Mode:
 * - Default compact 1-row strip supports mouse-wheel horizontal scrolling, `<` / `>` overflow arrows,
 *   and auto-scrolls the active chip into view.
 * - 1-click "Show All" expands into a wrapped multi-row vertically scrollable drawer (with quick
 *   search + All/In Note/Parked filters once 8+ passages accumulate).
 * - Clicking any passage highlights it and points "Atlas · <Selected>" directly to that passage.
 */
export const AutoCollectedPassagesBar: React.FC<AutoCollectedPassagesBarProps> = ({
    compact = false,
    onSelectPassage,
}) => {
    const { currentNote, updateCurrentNoteMetadata } = useNoteStore();
    const { bibleFocus, setBibleFocus } = useBibleStore();
    const {
        openRightSidebar,
        isMiniMode,
        setMiniBiblePeekOpen,
        openScriptureAtlas,
        exitMiniMode,
        activeEditor,
    } = useUIStore();

    const [expanded, setExpanded] = useState(true);
    const [showAllGrid, setShowAllGrid] = useState(false);
    const [filterText, setFilterText] = useState('');
    const [filterMode, setFilterMode] = useState<PassageFilterMode>('all');
    const [selectedKey, setSelectedKey] = useState<string | null>(null);
    const [liveEditorHtml, setLiveEditorHtml] = useState<string | null>(null);

    const [canScrollLeft, setCanScrollLeft] = useState(false);
    const [canScrollRight, setCanScrollRight] = useState(false);

    const stripRef = useRef<HTMLDivElement | null>(null);
    const chipRefs = useRef<Map<string, HTMLDivElement>>(new Map());

    // Live-sync passages from activeEditor (200ms debounce) so typed references appear immediately
    // even before the note's auto-save timer fires.
    useEffect(() => {
        setLiveEditorHtml(null);
        if (!activeEditor || activeEditor.isDestroyed) return;
        let timer: number | null = null;
        const syncNow = () => {
            if (activeEditor.isDestroyed) return;
            setLiveEditorHtml(activeEditor.getHTML());
        };
        const onUpdate = () => {
            if (timer) window.clearTimeout(timer);
            timer = window.setTimeout(syncNow, 200);
        };
        syncNow();
        activeEditor.on('update', onUpdate);
        return () => {
            if (timer) window.clearTimeout(timer);
            activeEditor.off('update', onUpdate);
        };
    }, [activeEditor, currentNote?.id]);

    const parkedVerses: string[] = useMemo(() => {
        const raw = currentNote?.metadata?.parkedVerses;
        return Array.isArray(raw) ? raw : [];
    }, [currentNote?.metadata?.parkedVerses]);

    const effectiveContent = liveEditorHtml ?? currentNote?.content;

    const passages = useMemo(
        () => extractUniqueNotePassages(effectiveContent, parkedVerses),
        [effectiveContent, parkedVerses]
    );

    const inNoteCount = useMemo(() => passages.filter((p) => p.inNote).length, [passages]);
    const parkedCount = useMemo(() => passages.filter((p) => p.isParked).length, [passages]);

    const visiblePassages = useMemo(() => {
        if (!showAllGrid) return passages;
        const q = filterText.trim().toLowerCase();
        return passages.filter((p) => {
            if (filterMode === 'note' && !p.inNote) return false;
            if (filterMode === 'parked' && !p.isParked) return false;
            if (q && !p.label.toLowerCase().includes(q) && !p.book.toLowerCase().includes(q)) return false;
            return true;
        });
    }, [passages, showAllGrid, filterText, filterMode]);

    // Reset explicit selection & drawer filters when switching notes
    useEffect(() => {
        setSelectedKey(null);
        setShowAllGrid(false);
        setFilterText('');
        setFilterMode('all');
    }, [currentNote?.id]);

    // Automatically sync selection when bibleFocus changes to a matching passage in the bar
    useEffect(() => {
        if (!bibleFocus || passages.length === 0) return;
        const exact = passages.find(
            (p) =>
                p.book.toLowerCase() === bibleFocus.book.toLowerCase() &&
                p.chapter === bibleFocus.chapter &&
                (p.verse === null || bibleFocus.verse === null || p.verse === bibleFocus.verse)
        );
        if (exact) {
            setSelectedKey(exact.key);
            return;
        }
        const chapterMatch = passages.find(
            (p) =>
                p.book.toLowerCase() === bibleFocus.book.toLowerCase() &&
                p.chapter === bibleFocus.chapter
        );
        if (chapterMatch) {
            setSelectedKey(chapterMatch.key);
        }
    }, [bibleFocus?.book, bibleFocus?.chapter, bibleFocus?.verse, passages]);

    const activePassage = useMemo(() => {
        if (passages.length === 0) return null;
        if (selectedKey) {
            const found = passages.find((p) => p.key === selectedKey);
            if (found) return found;
        }
        return passages[0];
    }, [passages, selectedKey]);

    const updateScrollHints = useCallback(() => {
        const el = stripRef.current;
        if (!el || showAllGrid) {
            setCanScrollLeft(false);
            setCanScrollRight(false);
            return;
        }
        setCanScrollLeft(el.scrollLeft > 4);
        setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    }, [showAllGrid]);

    // Track horizontal overflow + map vertical mouse-wheel cleanly to horizontal strip scroll!
    useEffect(() => {
        const el = stripRef.current;
        if (!el || !expanded || showAllGrid) return;

        updateScrollHints();

        const onScroll = () => updateScrollHints();
        const onWheel = (e: WheelEvent) => {
            if (el.scrollWidth <= el.clientWidth) return;
            if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                e.preventDefault();
                el.scrollLeft += e.deltaY;
            }
        };

        el.addEventListener('scroll', onScroll, { passive: true });
        el.addEventListener('wheel', onWheel, { passive: false });

        let ro: ResizeObserver | null = null;
        if (typeof ResizeObserver !== 'undefined') {
            ro = new ResizeObserver(() => updateScrollHints());
            ro.observe(el);
        }

        return () => {
            el.removeEventListener('scroll', onScroll);
            el.removeEventListener('wheel', onWheel);
            ro?.disconnect();
        };
    }, [expanded, showAllGrid, passages.length, updateScrollHints]);

    // Auto-scroll active selected chip into view inside horizontal strip
    useEffect(() => {
        if (!expanded || showAllGrid || !activePassage) return;
        const chipEl = chipRefs.current.get(activePassage.key);
        if (chipEl) {
            try {
                chipEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
            } catch {
                // ignore in older jsdom/headless builds
            }
        }
    }, [activePassage?.key, expanded, showAllGrid]);

    if (!currentNote || passages.length === 0) return null;

    const hasOverflow = canScrollLeft || canScrollRight;
    const showExpandGridToggle = passages.length > 4 || hasOverflow;

    const scrollStripBy = (delta: number) => {
        stripRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
    };

    const handlePassageClick = (item: CollectedPassageItem) => {
        setSelectedKey(item.key);
        setBibleFocus({
            book: item.book,
            chapter: item.chapter,
            verse: item.verse ?? 1,
            verseEnd: item.verseEnd ?? null,
        });

        if (onSelectPassage) {
            onSelectPassage(item);
        } else if (isMiniMode) {
            setMiniBiblePeekOpen(true);
        } else {
            openRightSidebar('bible');
        }
    };

    const handleRemoveParked = (e: React.MouseEvent, item: CollectedPassageItem) => {
        e.stopPropagation();
        const next = parkedVerses.filter((refStr) => {
            const normA = refStr.trim().toLowerCase().replace(/^psalms\b/, 'psalm');
            const normB = item.label.trim().toLowerCase().replace(/^psalms\b/, 'psalm');
            return normA !== normB;
        });
        if (selectedKey === item.key) setSelectedKey(null);
        updateCurrentNoteMetadata({ parkedVerses: next });
    };

    const handleOpenInAtlas = () => {
        if (!activePassage) return;
        if (isMiniMode) {
            exitMiniMode();
        }
        openScriptureAtlas({
            book: activePassage.book,
            chapter: activePassage.chapter,
            verse: activePassage.verse ?? 1,
        });
    };

    const renderChip = (item: CollectedPassageItem) => {
        const isSelected = activePassage?.key === item.key;
        return (
            <div
                key={item.key}
                ref={(node) => {
                    if (node) chipRefs.current.set(item.key, node);
                    else chipRefs.current.delete(item.key);
                }}
                className={`inline-flex items-center rounded-full text-[11px] font-semibold border shrink-0 transition-all ${
                    isSelected
                        ? 'bg-primary/18 text-primary border-primary/60 ring-1 ring-primary/35 font-extrabold'
                        : item.isParked && !item.inNote
                            ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                            : 'bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary border-light-border dark:border-dark-border hover:border-primary/50 hover:text-primary'
                }`}
            >
                <button
                    type="button"
                    data-testid={`collected-passage-chip-${item.label}`}
                    data-selected={isSelected ? 'true' : 'false'}
                    onClick={() => handlePassageClick(item)}
                    className={`inline-flex items-center gap-1 py-0.5 cursor-pointer ${
                        item.isParked ? 'pl-2 pr-1' : 'px-2'
                    }`}
                    title={
                        isSelected
                            ? `${item.label} (selected — click Atlas to explore)`
                            : item.isParked
                                ? 'Parked study-later reference — click to peek & select'
                                : 'Referenced in note — click to peek & select'
                    }
                >
                    {item.isParked && <Bookmark size={10} className="text-amber-500 shrink-0" />}
                    <span>{item.label}</span>
                </button>
                {item.isParked && (
                    <button
                        type="button"
                        aria-label={`Unpark ${item.label}`}
                        onClick={(e) => handleRemoveParked(e, item)}
                        className="mr-1 p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                    >
                        <X size={9} />
                    </button>
                )}
            </div>
        );
    };

    return (
        <div
            data-testid="auto-collected-passages-bar"
            className={`border-t border-light-border dark:border-dark-border bg-light-surface/95 dark:bg-dark-surface/95 shrink-0 ${
                compact ? 'px-2.5 py-1.5' : 'px-4 py-2'
            }`}
        >
            <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                    <button
                        type="button"
                        onClick={() => setExpanded((v) => !v)}
                        className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary hover:text-primary transition-colors cursor-pointer truncate"
                    >
                        <BookOpen size={11} className="text-primary shrink-0" />
                        <span className="truncate">Passages ({passages.length})</span>
                        {expanded ? <ChevronDown size={11} className="shrink-0" /> : <ChevronUp size={11} className="shrink-0" />}
                    </button>

                    {expanded && showExpandGridToggle && (
                        <button
                            type="button"
                            data-testid="passages-toggle-all-btn"
                            onClick={() => setShowAllGrid((v) => !v)}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer shrink-0 ${
                                showAllGrid
                                    ? 'bg-primary/15 text-primary border-primary/40'
                                    : 'bg-light-background dark:bg-dark-background text-light-text-secondary border-light-border dark:border-dark-border hover:text-primary hover:border-primary/40'
                            }`}
                            title={showAllGrid ? 'Collapse back to 1-row strip' : `View all ${passages.length} passages in a scrollable grid`}
                        >
                            {showAllGrid ? <Rows3 size={10} /> : <LayoutGrid size={10} />}
                            <span>{showAllGrid ? '1-Row' : 'Show All'}</span>
                        </button>
                    )}
                </div>

                <button
                    type="button"
                    data-testid="passages-open-atlas-btn"
                    onClick={handleOpenInAtlas}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25 hover:bg-indigo-500/20 transition-colors cursor-pointer shrink-0 max-w-[175px]"
                    title={`Explore ${activePassage?.label} in Scripture Atlas`}
                >
                    <Compass size={11} className="shrink-0" />
                    <span className="truncate">
                        {activePassage ? `Atlas · ${activePassage.label}` : 'Open in Atlas'}
                    </span>
                </button>
            </div>

            {expanded && !showAllGrid && (
                <div className="relative mt-1.5 flex items-center">
                    {canScrollLeft && (
                        <button
                            type="button"
                            data-testid="passages-scroll-left-btn"
                            aria-label="Scroll passages left"
                            onClick={() => scrollStripBy(-180)}
                            className="absolute left-0 z-10 h-full px-1 flex items-center bg-gradient-to-r from-light-surface via-light-surface/95 to-transparent dark:from-dark-surface dark:via-dark-surface/95 text-light-text-secondary hover:text-primary cursor-pointer"
                        >
                            <ChevronLeft size={14} />
                        </button>
                    )}

                    <div
                        ref={stripRef}
                        data-testid="passages-horizontal-strip"
                        className={`flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar w-full ${
                            canScrollLeft ? 'pl-5' : ''
                        } ${canScrollRight ? 'pr-5' : ''}`}
                    >
                        {passages.map(renderChip)}
                    </div>

                    {canScrollRight && (
                        <button
                            type="button"
                            data-testid="passages-scroll-right-btn"
                            aria-label="Scroll passages right"
                            onClick={() => scrollStripBy(180)}
                            className="absolute right-0 z-10 h-full px-1 flex items-center bg-gradient-to-l from-light-surface via-light-surface/95 to-transparent dark:from-dark-surface dark:via-dark-surface/95 text-light-text-secondary hover:text-primary cursor-pointer"
                        >
                            <ChevronRight size={14} />
                        </button>
                    )}
                </div>
            )}

            {expanded && showAllGrid && (
                <div data-testid="passages-expanded-grid" className="mt-2 space-y-2">
                    {passages.length >= 8 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                            <div className="relative flex-1 min-w-[130px]">
                                <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 opacity-50 pointer-events-none" />
                                <input
                                    type="text"
                                    data-testid="passages-filter-input"
                                    value={filterText}
                                    onChange={(e) => setFilterText(e.target.value)}
                                    placeholder={`Filter ${passages.length} passages (e.g. Rom, Ps)...`}
                                    className="w-full pl-6 pr-5 py-1 text-[11px] rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary"
                                />
                                {filterText && (
                                    <button
                                        type="button"
                                        onClick={() => setFilterText('')}
                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100 cursor-pointer"
                                    >
                                        <X size={10} />
                                    </button>
                                )}
                            </div>

                            {parkedCount > 0 && (
                                <div className="flex items-center gap-1 text-[10px] font-bold">
                                    {([
                                        { id: 'all', label: `All (${passages.length})` },
                                        { id: 'note', label: `In Note (${inNoteCount})` },
                                        { id: 'parked', label: `Parked (${parkedCount})` },
                                    ] as const).map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setFilterMode(tab.id)}
                                            className={`px-1.5 py-0.5 rounded-md border cursor-pointer ${
                                                filterMode === tab.id
                                                    ? 'bg-primary/15 text-primary border-primary/40'
                                                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-75 hover:opacity-100'
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto custom-scrollbar pr-1 pb-0.5">
                        {visiblePassages.length > 0 ? (
                            visiblePassages.map(renderChip)
                        ) : (
                            <p className="text-[11px] opacity-60 italic py-1">No passages match "{filterText}".</p>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
