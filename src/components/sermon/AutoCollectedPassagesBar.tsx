import React, { useEffect, useMemo, useState } from 'react';
import { Compass, ChevronDown, ChevronUp, Bookmark, X, BookOpen } from 'lucide-react';
import { useNoteStore } from '@/stores/noteStore';
import { useBibleStore } from '@/stores/bibleStore';
import { useUIStore } from '@/stores/uiStore';
import { extractUniqueNotePassages, type CollectedPassageItem } from '@/lib/sermon/sermonMediaUtils';

interface AutoCollectedPassagesBarProps {
    compact?: boolean;
    onSelectPassage?: (item: CollectedPassageItem) => void;
}

/**
 * Automatically collects every scripture reference typed in the active note
 * plus any rapid-fire parked verses from Mini Mode, with active selection highlighting
 * and 1-click Scripture Atlas handoff opening the SELECTED passage (not just the first!).
 */
export const AutoCollectedPassagesBar: React.FC<AutoCollectedPassagesBarProps> = ({
    compact = false,
    onSelectPassage,
}) => {
    const { currentNote, updateCurrentNoteMetadata } = useNoteStore();
    const { bibleFocus, setBibleFocus } = useBibleStore();
    const { openRightSidebar, isMiniMode, setMiniBiblePeekOpen, openScriptureAtlas, exitMiniMode } = useUIStore();
    const [expanded, setExpanded] = useState(true);
    const [selectedKey, setSelectedKey] = useState<string | null>(null);

    const parkedVerses: string[] = useMemo(() => {
        const raw = currentNote?.metadata?.parkedVerses;
        return Array.isArray(raw) ? raw : [];
    }, [currentNote?.metadata?.parkedVerses]);

    const passages = useMemo(
        () => extractUniqueNotePassages(currentNote?.content, parkedVerses),
        [currentNote?.content, parkedVerses]
    );

    // Reset explicit selection when switching notes
    useEffect(() => {
        setSelectedKey(null);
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

    if (!currentNote || passages.length === 0) return null;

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

    return (
        <div
            data-testid="auto-collected-passages-bar"
            className={`border-t border-light-border dark:border-dark-border bg-light-surface/95 dark:bg-dark-surface/95 shrink-0 ${
                compact ? 'px-2.5 py-1.5' : 'px-4 py-2'
            }`}
        >
            <div className="flex items-center justify-between gap-2">
                <button
                    type="button"
                    onClick={() => setExpanded((v) => !v)}
                    className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary hover:text-primary transition-colors cursor-pointer"
                >
                    <BookOpen size={11} className="text-primary shrink-0" />
                    <span>Passages in Note ({passages.length})</span>
                    {expanded ? <ChevronDown size={11} /> : <ChevronUp size={11} />}
                </button>

                <button
                    type="button"
                    data-testid="passages-open-atlas-btn"
                    onClick={handleOpenInAtlas}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25 hover:bg-indigo-500/20 transition-colors cursor-pointer shrink-0 max-w-[180px]"
                    title={`Explore ${activePassage?.label} in Scripture Atlas`}
                >
                    <Compass size={11} className="shrink-0" />
                    <span className="truncate">
                        {activePassage ? `Atlas · ${activePassage.label}` : 'Open in Atlas'}
                    </span>
                </button>
            </div>

            {expanded && (
                <div className="mt-1.5 flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                    {passages.map((item) => {
                        const isSelected = activePassage?.key === item.key;
                        return (
                            <button
                                key={item.key}
                                type="button"
                                data-testid={`collected-passage-chip-${item.label}`}
                                data-selected={isSelected ? 'true' : 'false'}
                                onClick={() => handlePassageClick(item)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 transition-all cursor-pointer ${
                                    isSelected
                                        ? 'bg-primary/18 text-primary border-primary/60 ring-1 ring-primary/35 font-extrabold'
                                        : item.isParked && !item.inNote
                                            ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                                            : 'bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary border-light-border dark:border-dark-border hover:border-primary/50 hover:text-primary'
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
                                {item.isParked && (
                                    <span
                                        role="button"
                                        aria-label={`Unpark ${item.label}`}
                                        onClick={(e) => handleRemoveParked(e, item)}
                                        className="ml-0.5 p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                                    >
                                        <X size={9} />
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
