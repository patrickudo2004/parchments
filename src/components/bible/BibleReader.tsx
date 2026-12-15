import React, { useState, useEffect, useRef } from 'react';
import { useUIStore } from '@/stores/uiStore';
import { useBibleStore } from '@/stores/bibleStore';
import { ChevronRight, ChevronLeft, Plus, X as CloseIcon, ExternalLink, Maximize2, Minimize2, AlignLeft, Search, SlidersHorizontal, CheckSquare, Sparkles, Cloud, WifiOff, RefreshCw, Loader2, Volume2 } from 'lucide-react';
import { AudioBiblePlayerBar } from '@/components/audio/AudioBiblePlayerBar';
import { useAudioBibleStore } from '@/stores/audioBibleStore';
import { audioBibleController } from '@/lib/audio/audioBibleController';
import { db } from '@/lib/db';
import { useLiveQuery } from 'dexie-react-hooks';
import type { BibleVerse, BibleVersion } from '@/types/database';
import { BookChapterPicker } from './BookChapterPicker';
import { BIBLE_BOOKS } from '@/lib/bible/BibleData';
import { Languages } from 'lucide-react';
import { ParallelVerseRow } from './ParallelVerseRow';
import { Pin, X, BookOpen, Copy, Quote, GitBranch } from 'lucide-react';
import { useResearchStore } from '@/stores/researchStore';
import { motion, AnimatePresence } from 'framer-motion';
import { popoutService } from '@/lib/utils/popoutService';
import { BibleSearchOverlay } from './BibleSearchOverlay';
import { BibleCopyrightFooter } from './BibleCopyrightFooter';
import { fetchChapterVerses, fetchSelectedVerses, fetchChapterInterlinearMap, isTrTraditionVersion } from '@/lib/bible/bibleProvider';
import { isYouVersionId } from '@/lib/bible/youversionService';
import { resolveBibleCopyright } from '@/lib/bible/bibleCopyrights';
import {
    buildVerseSegmentsFromNumbers,
    extendSelectionByOne,
    formatVerseSelectionRef,
    joinSelectedVersesHtml,
    joinSelectedVersesPlain,
} from '@/lib/bible/verseSelection';

interface BibleReaderProps {
    isIndependent?: boolean;
    isMiniEmbedded?: boolean;
    hideSearchButton?: boolean;
}

export const BibleReader: React.FC<BibleReaderProps> = ({ isIndependent = false, isMiniEmbedded = false, hideSearchButton = false }) => {
    const {
        bibleFocus,
        mainVersion,
        parallelVersions,
        enabledOnlineVersions,
        setMainVersion,
        addParallelVersion,
        removeParallelVersion,
        setBibleFocus,
        interlinearEnabled,
        toggleInterlinear,
        selectedVerses,
        isMultiSelectMode,
        toggleVerseSelection,
        setSelectedVerses,
        setMultiSelectMode,
        clearVerseSelection,
        isSearchOpen,
        setSearchOpen
    } = useBibleStore();

    const { pinItem } = useResearchStore();

    const { showToast, isMobile, isRightSidebarFloating, toggleRightSidebarFloating, closeRightSidebar, openCrossRefs, selectedVerseId, setSelectedVerseId, bibleFontSize, setBibleFontSize } = useUIStore();
    const audioStatus = useAudioBibleStore((s) => s.status);
    const audioMode = useAudioBibleStore((s) => s.mode);
    const audioBook = useAudioBibleStore((s) => s.activeBook);
    const audioChapter = useAudioBibleStore((s) => s.activeChapter);
    const audioVerse = useAudioBibleStore((s) => s.activeVerse);
    const [audioScrollYielded, setAudioScrollYielded] = useState(false);
    const [readingFlowMode, setReadingFlowMode] = useState<'study' | 'paragraph'>('study');
    const [isToolsOpen, setIsToolsOpen] = useState(false);
    const [interlinearRtl, setInterlinearRtl] = useState(false);
    const [chapterInterlinearMap, setChapterInterlinearMap] = useState<Map<number, NonNullable<BibleVerse['interlinear']>>>(() => new Map());

    // Auto-expand/dock logic based on mode
    useEffect(() => {
        if (isIndependent) {
            // In pop-out mode, we might want different defaults
        }
    }, [isIndependent]);
    const contentRef = useRef<HTMLDivElement>(null);

    // Current Navigation State
    const [book, setBook] = useState(bibleFocus?.book || 'John');
    const [chapter, setChapter] = useState(bibleFocus?.chapter || 1);
    const [isPickerOpen, setIsPickerOpen] = useState(false);
    const [isAddParallelOpen, setIsAddParallelOpen] = useState(false);

    const activeVersions = React.useMemo(() => [mainVersion, ...parallelVersions], [mainVersion, parallelVersions.join(',')]);

    const installedVersions = useLiveQuery(async () => {
        const all = await db.bibleVersions.toArray();
        return all.filter(v => v.isDownloaded);
    }) || [];

    const getVersionAbbrev = React.useCallback((vid: string) => {
        return resolveBibleCopyright(vid, {
            offlineVersions: installedVersions,
            onlineVersions: enabledOnlineVersions,
        }).abbreviation;
    }, [installedVersions, enabledOnlineVersions]);

    const localActiveVersions = React.useMemo(
        () => activeVersions.filter(vid => !isYouVersionId(vid)),
        [activeVersions]
    );
    const onlineActiveVersions = React.useMemo(
        () => activeVersions.filter(vid => isYouVersionId(vid)),
        [activeVersions]
    );
    const onlineActiveKey = onlineActiveVersions.join(',');

    // Fetch offline encrypted verses from IndexedDB instantaneously
    const localVerses = useLiveQuery(async () => {
        if (!localActiveVersions.length) return [];
        const results = await Promise.all(
            localActiveVersions.map(vid =>
                db.bibleVerses.where('[versionId+book+chapter]').equals([vid, book, chapter]).toArray()
            )
        );
        const { decryptVerses } = await import('@/lib/bible/bibleCryptoService');
        return await decryptVerses(results.flat());
    }, [localActiveVersions.join(','), book, chapter]) || [];

    // Stream online licensed YouVersion verses (RAM-only cache, never persisted in IndexedDB!)
    const [onlineVersesByVersion, setOnlineVersesByVersion] = useState<Record<string, BibleVerse[]>>({});
    const [onlineStatusByVersion, setOnlineStatusByVersion] = useState<Record<string, { loading: boolean; error?: string; reason?: string }>>({});
    const [onlineRuntimeMeta, setOnlineRuntimeMeta] = useState<Record<string, { copyright?: string; publisherName?: string; publisherUrl?: string }>>({});
    const [onlineRetryTick, setOnlineRetryTick] = useState(0);

    useEffect(() => {
        if (onlineActiveVersions.length === 0) {
            setOnlineVersesByVersion({});
            setOnlineStatusByVersion({});
            return;
        }
        let cancelled = false;
        const initialStatus: Record<string, { loading: boolean; error?: string; reason?: string }> = {};
        onlineActiveVersions.forEach((vid) => {
            initialStatus[vid] = { loading: true };
        });
        setOnlineStatusByVersion(initialStatus);

        Promise.all(
            onlineActiveVersions.map(async (vid) => {
                const res = await fetchChapterVerses(vid, book, chapter, { fallbackToKjv: false });
                return { vid, res };
            })
        ).then((outcomes) => {
            if (cancelled) return;
            const nextVerses: Record<string, BibleVerse[]> = {};
            const nextStatus: Record<string, { loading: boolean; error?: string; reason?: string }> = {};
            const nextMeta: Record<string, { copyright?: string; publisherName?: string; publisherUrl?: string }> = {};

            for (const { vid, res } of outcomes) {
                nextVerses[vid] = res.verses;
                nextStatus[vid] = {
                    loading: false,
                    error: res.verses.length === 0 ? (res.errorMessage || 'Unable to load online passage.') : undefined,
                    reason: res.fallbackReason,
                };
                if (res.copyright || res.publisherName || res.publisherUrl) {
                    nextMeta[vid] = {
                        copyright: res.copyright,
                        publisherName: res.publisherName,
                        publisherUrl: res.publisherUrl,
                    };
                }
            }
            setOnlineVersesByVersion(nextVerses);
            setOnlineStatusByVersion(nextStatus);
            if (Object.keys(nextMeta).length > 0) {
                setOnlineRuntimeMeta((prev) => ({ ...prev, ...nextMeta }));
            }
        });

        return () => {
            cancelled = true;
        };
    }, [onlineActiveKey, book, chapter, onlineRetryTick]);

    const allVerses = React.useMemo(() => {
        const onlineFlat = onlineActiveVersions.flatMap((vid) => onlineVersesByVersion[vid] || []);
        return [...localVerses, ...onlineFlat];
    }, [localVerses, onlineActiveVersions, onlineVersesByVersion]);

    // Group verses by verse number
    const groupedVerses = React.useMemo(() => {
        const groups: Record<number, Record<string, BibleVerse>> = {};
        allVerses.forEach(v => {
            if (!groups[v.verse]) groups[v.verse] = {};
            groups[v.verse][v.versionId] = v;
        });
        return groups;
    }, [allVerses]);

    const sortedVerseNums = Object.keys(groupedVerses).map(Number).sort((a, b) => a - b);
    const mainIsOnline = isYouVersionId(mainVersion);
    const mainOnlineStatus = mainIsOnline ? onlineStatusByVersion[mainVersion] : undefined;
    const bestOfflineId = installedVersions.some((v) => v.id === 'bsb') ? 'bsb' : (installedVersions[0]?.id || 'kjv');
    const bestOfflineAbbrev = getVersionAbbrev(bestOfflineId);
    const currentBookIdx = BIBLE_BOOKS.findIndex((b) => b.name.toLowerCase() === book.toLowerCase());
    const isOtBook = currentBookIdx >= 0 && currentBookIdx < 39;

    // Load true STEPBible Hebrew/Greek interlinear on demand (< 15ms per chapter) across ALL translations!
    useEffect(() => {
        if (!interlinearEnabled) {
            setChapterInterlinearMap(new Map());
            return;
        }
        let cancelled = false;
        fetchChapterInterlinearMap(book, chapter, mainVersion).then((map) => {
            if (!cancelled) {
                setChapterInterlinearMap(map);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [interlinearEnabled, book, chapter, mainVersion]);

    // Sync with bibleFocus from global store (active in normal sidebar AND Mini Mode embedded reader; skipped only in independent popout)
    useEffect(() => {
        if (bibleFocus && (!isIndependent || isMiniEmbedded)) {
            setBook(bibleFocus.book);
            setChapter(bibleFocus.chapter);

            if (bibleFocus.verse !== null && bibleFocus.verse !== undefined) {
                setTimeout(() => {
                    const el = contentRef.current?.querySelector(`#verse-${bibleFocus.verse}`) || document.getElementById(`verse-${bibleFocus.verse}`);
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }, 100);
            }
        }
    }, [bibleFocus, isIndependent, isMiniEmbedded]);

    // Clear selection on Escape key
    useEffect(() => {
        if (selectedVerses.length === 0) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                clearVerseSelection();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectedVerses.length, clearVerseSelection]);

    const handleNavigation = (direction: 'next' | 'prev') => {
        const currentBookIndex = BIBLE_BOOKS.findIndex(b => b.name === book);
        const currentBookData = BIBLE_BOOKS[currentBookIndex];
        let newBook = book;
        let newChapter = chapter;

        if (direction === 'next') {
            if (chapter < currentBookData.chapters) {
                newChapter = chapter + 1;
            } else if (currentBookIndex < BIBLE_BOOKS.length - 1) {
                const nextBook = BIBLE_BOOKS[currentBookIndex + 1];
                newBook = nextBook.name;
                newChapter = 1;
            }
        } else {
            if (chapter > 1) {
                newChapter = chapter - 1;
            } else if (currentBookIndex > 0) {
                const prevBook = BIBLE_BOOKS[currentBookIndex - 1];
                newBook = prevBook.name;
                newChapter = prevBook.chapters;
            }
        }

        if (newBook !== book || newChapter !== chapter) {
            clearVerseSelection();
            setBook(newBook);
            setChapter(newChapter);
            if (!isIndependent) {
                setBibleFocus({ book: newBook, chapter: newChapter, verse: null });
            }
        }
        contentRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    };

    const handlePickerSelect = (newBook: string, newChapter: number) => {
        clearVerseSelection();
        setBook(newBook);
        setChapter(newChapter);
        if (!isIndependent) {
            setBibleFocus({ book: newBook, chapter: newChapter, verse: null });
        }
        setIsPickerOpen(false);
        contentRef.current?.scrollTo({ top: 0, behavior: 'instant' });
    };

    const handleExtendSelection = () => {
        const next = extendSelectionByOne(selectedVerses, sortedVerseNums);
        if (next.length !== selectedVerses.length) {
            setSelectedVerses(next);
        }
    };

    const handlePinSelection = async () => {
        if (selectedVerses.length === 0) return;

        const { verses: decryptedVerses, resolvedVersionId } = await fetchSelectedVerses(
            mainVersion,
            book,
            chapter,
            selectedVerses
        );

        if (decryptedVerses.length === 0) {
            showToast('No verses found in selection', 'error');
            return;
        }

        const actualNums = decryptedVerses.map(v => v.verse);
        const segments = buildVerseSegmentsFromNumbers(actualNums);
        const combinedText = joinSelectedVersesHtml(decryptedVerses);
        const verTag = getVersionAbbrev(resolvedVersionId);
        const ref = formatVerseSelectionRef(book, chapter, actualNums, verTag);
        const id = `sel-${book}-${chapter}-${actualNums.join('_')}-${resolvedVersionId}`;

        pinItem({
            id,
            type: 'verse',
            title: ref,
            content: combinedText,
            reference: ref,
            metadata: {
                book,
                chapter: Number(chapter),
                verse: Number(actualNums[0]),
                verseEnd: segments.length === 1 && actualNums.length > 1 ? Number(actualNums[actualNums.length - 1]) : undefined,
                segments,
                versionId: resolvedVersionId
            },
            sourceIds: decryptedVerses.map(v => v.id)
        });

        showToast(`Pinned ${decryptedVerses.length === 1 ? ref : `${decryptedVerses.length} verses (${ref})`}!`, 'success');
        clearVerseSelection();
    };

    const handleCopyCitation = async (style: 'standard' | 'sbl' | 'chicago' = 'standard') => {
        if (selectedVerses.length === 0) return;

        const { verses: decryptedVerses, resolvedVersionId } = await fetchSelectedVerses(
            mainVersion,
            book,
            chapter,
            selectedVerses
        );

        if (decryptedVerses.length === 0) return;

        const actualNums = decryptedVerses.map(v => v.verse);
        const plainText = joinSelectedVersesPlain(decryptedVerses);
        const refRange = formatVerseSelectionRef(book, chapter, actualNums);
        const verTag = getVersionAbbrev(resolvedVersionId);

        let formattedText = '';
        if (style === 'sbl') {
            formattedText = `"${plainText}" (${refRange} ${verTag}).`;
        } else if (style === 'chicago') {
            formattedText = `${refRange} (${verTag}): "${plainText}"`;
        } else {
            formattedText = `"${plainText}" — ${refRange} (${verTag})`;
        }

        await navigator.clipboard.writeText(formattedText);
        showToast(`Copied ${refRange} (${style.toUpperCase()}) to clipboard`, 'success');
        clearVerseSelection();
    };

    const handleInsertIntoNote = async () => {
        if (selectedVerses.length === 0) return;
        const { activeEditor } = useUIStore.getState();

        const { verses: decryptedVerses, resolvedVersionId } = await fetchSelectedVerses(
            mainVersion,
            book,
            chapter,
            selectedVerses
        );

        if (decryptedVerses.length === 0) return;

        const actualNums = decryptedVerses.map(v => v.verse);
        const refWithVer = formatVerseSelectionRef(book, chapter, actualNums, getVersionAbbrev(resolvedVersionId));
        const quoteHtml = `<blockquote><p>${joinSelectedVersesHtml(decryptedVerses)}</p><p>— <em>${refWithVer}</em></p></blockquote>`;

        if (activeEditor && !activeEditor.isDestroyed) {
            activeEditor.commands.insertContent(quoteHtml);
            showToast('Inserted scripture into note!', 'success');
        } else {
            await navigator.clipboard.writeText(quoteHtml);
            showToast('Copied HTML quote to clipboard', 'info');
        }
        clearVerseSelection();
    };

    const isAudioActiveHere =
        audioMode === 'bible' &&
        (audioStatus === 'playing' || audioStatus === 'loading') &&
        audioBook?.toLowerCase() === book.toLowerCase() &&
        audioChapter === chapter;

    // Auto-follow currently narrated verse unless user scrolled away manually
    useEffect(() => {
        if (!isAudioActiveHere || !audioVerse || audioScrollYielded) return;
        const el =
            contentRef.current?.querySelector(`#verse-${audioVerse}`) ||
            contentRef.current?.querySelector(`[data-testid="bible-paragraph-verse-${audioVerse}"]`);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [isAudioActiveHere, audioVerse, audioScrollYielded]);

    useEffect(() => {
        if (!isAudioActiveHere) setAudioScrollYielded(false);
    }, [isAudioActiveHere]);

    const handleToggleChapterAudio = () => {
        if (isAudioActiveHere) {
            audioBibleController.pause();
            return;
        }
        const startVerse = selectedVerses[0] || (audioBook === book && audioChapter === chapter ? audioVerse || 1 : 1);
        setAudioScrollYielded(false);
        void audioBibleController.playBibleChapter(book, chapter, mainVersion, startVerse);
    };

    if (installedVersions.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-full bg-light-surface dark:bg-dark-surface p-8 text-center relative overflow-hidden">
                {/* Background Shimmer Glow */}
                <div className="absolute inset-0 bg-gradient-to-tr from-primary/5 via-transparent to-primary/5 dark:from-primary/10 dark:to-transparent pointer-events-none" />

                <div className="max-w-md w-full space-y-6 relative z-10">
                    {/* Pulsing circular icon wrapper */}
                    <div className="relative w-24 h-24 mx-auto flex items-center justify-center bg-primary/10 rounded-full border border-primary/20 animate-pulse">
                        <BookOpen className="text-primary animate-bounce" size={40} />
                    </div>

                    <div className="space-y-2">
                        <h2 className="text-2xl font-black tracking-tight text-light-text-primary dark:text-dark-text-primary">
                            Preparing Your Study Space...
                        </h2>
                        <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                            Parchments is downloading and preparing the King James Version (KJV 1769) for offline, privacy-first study. This will take only a few moments.
                        </p>
                    </div>

                    {/* Progress details */}
                    <div className="bg-light-background/55 dark:bg-dark-background/40 backdrop-blur-md rounded-2xl p-6 border border-light-border dark:border-dark-border text-left space-y-4 shadow-xl">
                        <h3 className="text-xs font-black uppercase tracking-widest text-light-text-disabled">Ingestion Progress</h3>
                        
                        <div className="space-y-3">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-bold flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                                    Downloading KJV Scripture Database
                                </span>
                                <span className="text-[10px] font-black uppercase text-primary">In Progress</span>
                            </div>
                            <div className="w-full bg-light-border dark:bg-dark-border h-1.5 rounded-full overflow-hidden">
                                <div className="bg-primary h-full w-2/3 rounded-full animate-pulse" />
                            </div>

                            <div className="flex items-center justify-between text-xs text-light-text-disabled">
                                <span className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-light-border dark:bg-dark-border" />
                                    Indexing 31,102 Verses for Deep Querying
                                </span>
                                <span className="text-[10px] uppercase font-bold">Waiting</span>
                            </div>

                            <div className="flex items-center justify-between text-xs text-light-text-disabled">
                                <span className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-light-border dark:bg-dark-border" />
                                    Caching Hebrew & Greek Strong's Concordance
                                </span>
                                <span className="text-[10px] uppercase font-bold">Waiting</span>
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 flex flex-col gap-3">
                        <button
                            onClick={async () => {
                                showToast('Re-triggering Bible Ingestion...', 'info');
                                const { seedBibleData } = await import('@/lib/db/bibleSeed');
                                seedBibleData().catch(err => {
                                    console.error('Manual seed failed:', err);
                                    showToast('Ingestion failed. Please check network connection.', 'error');
                                });
                            }}
                            className="w-full py-3 bg-primary text-white font-bold rounded-xl shadow-lg shadow-primary/25 hover:shadow-primary/45 transition-all text-sm shrink-0 active:scale-98"
                        >
                            Retry Ingestion
                        </button>
                        <span className="text-[10px] text-light-text-disabled uppercase font-black tracking-widest">
                            Privacy first • 100% Offline Studying
                        </span>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-white dark:bg-dark-surface relative overflow-hidden">
            {/* Compact Nav Header — keeps long book/chapter names unobstructed; extra controls live in collapsible Tools bar */}
            <div className="border-b border-light-border dark:border-dark-border bg-light-background/30 dark:bg-dark-background/20 shrink-0">
                <div className="h-12 sm:h-13 flex items-center justify-between px-2.5 sm:px-3 gap-2">
                    {/* Left: Version + Book/Chapter (full width priority, never covered by icons) */}
                    <div className="flex items-center gap-1 flex-1 min-w-0">
                        <select
                            data-testid="bible-version-select"
                            value={mainVersion}
                            onChange={(e) => setMainVersion(e.target.value)}
                            aria-label="Bible translation"
                            className="bg-transparent border-none text-xs font-black uppercase tracking-tight focus:ring-0 cursor-pointer hover:text-primary transition-colors shrink-0 max-w-[74px] min-h-[34px] py-1 pr-0 bg-light-surface dark:bg-dark-surface text-light-text-primary dark:text-dark-text-primary"
                        >
                            <optgroup label="Offline Library">
                                {installedVersions.map((v: BibleVersion) => (
                                    <option
                                        key={v.id}
                                        value={v.id}
                                        className="bg-light-surface dark:bg-dark-surface text-light-text-primary dark:text-dark-text-primary"
                                    >
                                        {v.abbreviation}
                                    </option>
                                ))}
                            </optgroup>
                            {enabledOnlineVersions.length > 0 && (
                                <optgroup label="Online Licensed (YouVersion)">
                                    {enabledOnlineVersions.map((ov) => (
                                        <option
                                            key={ov.id}
                                            value={ov.id}
                                            className="bg-light-surface dark:bg-dark-surface text-light-text-primary dark:text-dark-text-primary"
                                        >
                                            {ov.abbreviation} ☁
                                        </option>
                                    ))}
                                </optgroup>
                            )}
                        </select>

                        {mainIsOnline && (
                            <span
                                data-testid="bible-online-badge"
                                aria-label="Online licensed translation"
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[9px] font-black uppercase tracking-wider shrink-0"
                                title="Online licensed translation via YouVersion (requires internet)"
                            >
                                <Cloud size={10} />
                                <span className={isRightSidebarFloating || isIndependent ? 'hidden sm:inline' : 'sr-only'}>Online</span>
                            </span>
                        )}

                        {parallelVersions.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setIsToolsOpen(true)}
                                className="px-1.5 py-0.5 rounded-full bg-primary/15 text-primary text-[10px] font-black shrink-0 hover:bg-primary/25 transition-colors"
                                title={`Parallel active (${parallelVersions.length + 1} columns) — click to manage`}
                            >
                                +{parallelVersions.length}
                            </button>
                        )}

                        <div className="w-[1px] h-3.5 bg-light-border dark:bg-dark-border shrink-0" />

                        <button
                            type="button"
                            onClick={() => setIsPickerOpen(!isPickerOpen)}
                            data-testid="bible-chapter-picker-btn"
                            title={`${book} ${chapter} — click to change book or chapter`}
                            className={`text-xs sm:text-[13px] font-black tracking-tight hover:text-primary transition-colors min-w-0 flex-1 max-w-full min-h-[34px] px-1.5 py-1 flex items-center gap-1 rounded-lg text-left ${isPickerOpen ? 'text-primary bg-primary/5' : 'text-light-text-primary dark:text-dark-text-primary'}`}
                        >
                            <span className="truncate">{book} {chapter}</span>
                            <span className="shrink-0 text-[10px] opacity-70">{isPickerOpen ? '▴' : '▾'}</span>
                        </button>
                    </div>

                    {/* Right: Essential Chapter Nav + Collapsible Tools Toggle */}
                    <div className="flex items-center gap-0.5 shrink-0">
                        <button
                            type="button"
                            data-testid="bible-audio-listen-btn"
                            onClick={handleToggleChapterAudio}
                            title={isAudioActiveHere ? 'Pause Audio Bible narration' : `Listen to ${book} ${chapter}`}
                            className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-full transition-colors cursor-pointer ${
                                isAudioActiveHere
                                    ? 'bg-primary text-[#121212] shadow-sm'
                                    : 'hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary'
                            }`}
                        >
                            <Volume2 size={15} />
                        </button>
                        <button
                            type="button"
                            onClick={() => handleNavigation('prev')}
                            title="Previous Chapter"
                            className="min-w-[32px] min-h-[32px] flex items-center justify-center hover:bg-light-background dark:hover:bg-dark-background rounded-full transition-colors"
                        >
                            <ChevronLeft size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={() => handleNavigation('next')}
                            title="Next Chapter"
                            className="min-w-[32px] min-h-[32px] flex items-center justify-center hover:bg-light-background dark:hover:bg-dark-background rounded-full transition-colors"
                        >
                            <ChevronRight size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsToolsOpen(prev => !prev)}
                            data-testid="bible-reader-tools-toggle"
                            aria-expanded={isToolsOpen}
                            aria-label={isToolsOpen ? 'Hide Bible Tools' : 'Show Bible Tools'}
                            title={isToolsOpen ? 'Hide Bible Tools' : 'Show Bible Tools (Parallel, Search, Interlinear, Font Size)'}
                            className={`relative min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full transition-colors ${
                                isToolsOpen
                                    ? 'bg-primary text-white shadow-sm'
                                    : 'hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary'
                            }`}
                        >
                            <SlidersHorizontal size={15} />
                            {!isToolsOpen && (interlinearEnabled || parallelVersions.length > 0 || readingFlowMode === 'paragraph' || isSearchOpen) && (
                                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-primary" />
                            )}
                        </button>
                        {isMobile && !isIndependent && (
                            <button
                                type="button"
                                onClick={closeRightSidebar}
                                title="Close Bible"
                                className="min-w-[32px] min-h-[32px] flex items-center justify-center hover:bg-red-500/10 text-light-text-secondary hover:text-red-500 rounded-full transition-colors"
                            >
                                <CloseIcon size={16} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Collapsible Secondary Tools Tray */}
                {isToolsOpen && (
                    <div
                        data-testid="bible-reader-tools-bar"
                        className="px-2.5 sm:px-3 py-2 border-t border-light-border/70 dark:border-dark-border/70 bg-light-surface/70 dark:bg-dark-surface/70 flex flex-wrap items-center justify-between gap-2 animate-in fade-in slide-in-from-top-1 duration-150"
                    >
                        {/* Parallel Columns & Add Button */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            {parallelVersions.map(vid => (
                                <div key={vid} className="flex items-center bg-primary/10 rounded-full pl-2 pr-1 py-0.5 shrink-0">
                                    <span className="text-[10px] font-black uppercase tracking-tighter text-primary mr-1">
                                        {getVersionAbbrev(vid)}{isYouVersionId(vid) ? ' ☁' : ''}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => removeParallelVersion(vid)}
                                        className="text-primary hover:text-primary/70 p-0.5"
                                        title={`Remove ${getVersionAbbrev(vid)} parallel column`}
                                    >
                                        <CloseIcon size={11} />
                                    </button>
                                </div>
                            ))}

                            {activeVersions.length < 4 && (
                                <button
                                    type="button"
                                    onClick={() => setIsAddParallelOpen(!isAddParallelOpen)}
                                    data-testid="bible-add-parallel-btn"
                                    className={`flex items-center gap-1 px-2 py-1 min-h-[30px] rounded-lg text-[10px] font-bold border transition-colors ${
                                        isAddParallelOpen
                                            ? 'bg-primary text-white border-primary'
                                            : 'border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:border-primary/40 hover:text-primary'
                                    }`}
                                    title="Add Parallel Bible Version"
                                >
                                    <Plus size={13} />
                                    <span>Parallel</span>
                                </button>
                            )}

                            {/* Inline Bible Font Size Adjuster (A- / A+) */}
                            <div className="flex items-center rounded-lg border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/60 overflow-hidden">
                                <button
                                    type="button"
                                    data-testid="bible-font-decrease"
                                    onClick={() => setBibleFontSize((bibleFontSize || 16) - 1)}
                                    disabled={(bibleFontSize || 16) <= 12}
                                    className="px-2 py-1 min-h-[28px] text-[11px] font-black hover:bg-primary/10 hover:text-primary disabled:opacity-30 transition-colors"
                                    title="Decrease Bible text size"
                                >
                                    A-
                                </button>
                                <span
                                    data-testid="bible-font-size-label"
                                    className="px-1.5 text-[10px] font-mono font-bold text-light-text-secondary dark:text-dark-text-secondary select-none"
                                >
                                    {bibleFontSize || 16}px
                                </span>
                                <button
                                    type="button"
                                    data-testid="bible-font-increase"
                                    onClick={() => setBibleFontSize((bibleFontSize || 16) + 1)}
                                    disabled={(bibleFontSize || 16) >= 24}
                                    className="px-2 py-1 min-h-[28px] text-[11px] font-black hover:bg-primary/10 hover:text-primary disabled:opacity-30 transition-colors"
                                    title="Increase Bible text size"
                                >
                                    A+
                                </button>
                            </div>
                        </div>

                        {/* Feature Action Icons */}
                        <div className="flex items-center gap-1 ml-auto">
                            {!hideSearchButton && (
                                <button
                                    type="button"
                                    onClick={() => setSearchOpen(!isSearchOpen)}
                                    data-testid="bible-reader-search-btn"
                                    className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg transition-colors ${isSearchOpen ? 'bg-primary text-white' : 'hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary'}`}
                                    title={isSearchOpen ? 'Close Scripture Search' : "Search Scripture (Keywords, References, Strong's)"}
                                    aria-label="Search Scripture"
                                >
                                    <Search size={15} />
                                </button>
                            )}
                            <button
                                type="button"
                                data-testid="bible-interlinear-toggle"
                                onClick={toggleInterlinear}
                                className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg transition-colors ${interlinearEnabled ? 'bg-primary/15 text-primary' : 'hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary'}`}
                                title="Toggle Greek/Hebrew Interlinear"
                            >
                                <Languages size={16} />
                            </button>
                            <button
                                type="button"
                                data-testid="bible-paragraph-flow-toggle"
                                onClick={() => setReadingFlowMode(prev => prev === 'study' ? 'paragraph' : 'study')}
                                className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg transition-colors ${readingFlowMode === 'paragraph' ? 'bg-primary/15 text-primary' : 'hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary'}`}
                                title={readingFlowMode === 'paragraph' ? 'Switch to Verse Study Grid' : 'Switch to Continuous Paragraph Flow'}
                            >
                                <AlignLeft size={16} />
                            </button>
                            {!isIndependent && !isMobile && (
                                <button
                                    type="button"
                                    onClick={toggleRightSidebarFloating}
                                    className={`min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg transition-colors ${isRightSidebarFloating ? 'bg-primary/15 text-primary' : 'hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary'}`}
                                    title={isRightSidebarFloating ? 'Dock Sidebar' : 'Undock Sidebar'}
                                >
                                    {isRightSidebarFloating ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
                                </button>
                            )}
                            {!isMobile && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        popoutService.open('bible');
                                        if (!isIndependent) closeRightSidebar();
                                    }}
                                    className="min-w-[32px] min-h-[32px] flex items-center justify-center hover:bg-light-background dark:hover:bg-dark-background rounded-lg transition-colors text-light-text-secondary dark:text-dark-text-secondary hover:text-primary"
                                    title="Open in New Window"
                                >
                                    <ExternalLink size={15} />
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Parallel Selector Popover */}
            {isAddParallelOpen && (
                <div className="absolute top-16 left-4 z-[100] bg-white dark:bg-dark-surface shadow-2xl rounded-2xl border border-light-border dark:border-dark-border p-2 min-w-[280px] max-h-80 overflow-y-auto custom-scrollbar">
                    <div className="p-2 text-[10px] font-black uppercase tracking-wider text-light-text-disabled border-b border-light-border dark:border-dark-border mb-1">
                        Add Parallel Translation
                    </div>
                    {installedVersions.filter(v => !activeVersions.includes(v.id)).map(v => {
                        const isHebrew = v.id === 'wlc' || v.language === 'hbo';
                        const isGreek = v.id === 'tr' || v.id === 'lxx' || v.language === 'grc';
                        const badgeLabel = isHebrew
                            ? 'עִבְרִית • OT'
                            : v.id === 'tr'
                                ? 'Ἑλληνικά • NT'
                                : v.id === 'lxx'
                                    ? 'Ἑλληνικά • LXX'
                                    : v.abbreviation;

                        return (
                            <button
                                key={v.id}
                                onClick={() => {
                                    addParallelVersion(v.id);
                                    setIsAddParallelOpen(false);
                                }}
                                className="w-full text-left px-3 py-2.5 hover:bg-primary/10 rounded-xl transition-all flex items-center justify-between gap-3 group"
                            >
                                <div className="flex flex-col min-w-0">
                                    <span className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary group-hover:text-primary transition-colors truncate">
                                        {v.name}
                                    </span>
                                    {(isHebrew || isGreek) && (
                                        <span className="text-[10px] text-light-text-disabled truncate">
                                            {isHebrew
                                                ? 'Hebrew Old Testament (RTL)'
                                                : v.id === 'tr'
                                                    ? 'Greek New Testament'
                                                    : 'Brenton Greek Septuagint'}
                                        </span>
                                    )}
                                </div>
                                <span className={`shrink-0 text-[10px] font-black px-2 py-0.5 rounded-md ${isHebrew
                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                    : isGreek
                                        ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                                        : 'bg-light-background dark:bg-dark-background/60 text-light-text-secondary dark:text-dark-text-secondary'
                                    }`}>
                                    {badgeLabel}
                                </span>
                            </button>
                        );
                    })}
                    {enabledOnlineVersions.filter(ov => !activeVersions.includes(ov.id)).length > 0 && (
                        <>
                            <div className="px-2 pt-2 pb-1 text-[9px] font-black uppercase tracking-wider text-sky-600 dark:text-sky-400 border-t border-light-border/60 dark:border-dark-border/60 mt-1 flex items-center gap-1">
                                <Cloud size={10} />
                                <span>Online Licensed (YouVersion)</span>
                            </div>
                            {enabledOnlineVersions.filter(ov => !activeVersions.includes(ov.id)).map(ov => (
                                <button
                                    key={ov.id}
                                    type="button"
                                    data-testid={`parallel-add-${ov.id}`}
                                    onClick={() => {
                                        addParallelVersion(ov.id);
                                        setIsAddParallelOpen(false);
                                    }}
                                    className="w-full text-left px-3 py-2.5 hover:bg-sky-500/10 rounded-xl transition-all flex items-center justify-between gap-3 group"
                                >
                                    <div className="flex flex-col min-w-0">
                                        <span className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors truncate">
                                            {ov.name}
                                        </span>
                                        <span className="text-[10px] text-light-text-disabled truncate">
                                            Online streaming • {ov.publisherName || 'YouVersion'}
                                        </span>
                                    </div>
                                    <span className="shrink-0 text-[10px] font-black px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center gap-1">
                                        <Cloud size={9} />
                                        {ov.abbreviation}
                                    </span>
                                </button>
                            ))}
                        </>
                    )}
                    {installedVersions.length + enabledOnlineVersions.length <= activeVersions.length && (
                        <div className="p-3 text-center">
                            <p className="text-xs text-light-text-disabled italic">All enabled Bibles are currently shown.</p>
                        </div>
                    )}
                    <div className="pt-1.5 mt-1.5 border-t border-light-border dark:border-dark-border">
                        <button
                            type="button"
                            data-testid="bible-get-more-versions-btn"
                            onClick={() => {
                                setIsAddParallelOpen(false);
                                useUIStore.setState({ isSettingsModalOpen: true, settingsTab: 'bible' });
                            }}
                            className="w-full px-3 py-2.5 min-h-[38px] rounded-xl bg-primary/10 hover:bg-primary/20 text-primary text-[11px] font-black transition-colors flex items-center justify-center gap-1.5"
                        >
                            <Sparkles size={13} />
                            <span>Get NIV, AMP, BSB &amp; 1,500+ Bibles</span>
                        </button>
                    </div>
                </div>
            )}

            {/* Picker Overlay */}
            {isPickerOpen && (
                <BookChapterPicker
                    currentBook={book}
                    currentChapter={chapter}
                    onSelect={handlePickerSelect}
                    onClose={() => setIsPickerOpen(false)}
                />
            )}

            {/* Reading Content */}
            <div ref={contentRef} className="flex-1 overflow-y-auto custom-scrollbar">
                <div className={`${activeVersions.length > 1 ? 'max-w-[1400px]' : 'max-w-4xl'} mx-auto ${isMobile ? 'p-5 pt-6' : 'p-5 sm:p-8'}`}>
                    <h1
                        data-testid="bible-chapter-heading"
                        style={{ fontSize: `${Math.round((bibleFontSize || 16) * 1.65)}px` }}
                        className="font-extrabold leading-tight mb-4 pb-3 border-b border-light-border/60 dark:border-dark-border/60 text-light-text-primary dark:text-dark-text-primary tracking-tight"
                    >
                        {book} <span className="text-primary">{chapter}</span>
                    </h1>

                    {/* Active STEPBible Interlinear Info Bar + Optional OT Hebrew RTL Order Toggle */}
                    {interlinearEnabled && sortedVerseNums.length > 0 && (
                        <div
                            data-testid="bible-interlinear-banner"
                            className="mb-4 px-3 py-2 rounded-xl bg-primary/8 border border-primary/20 flex items-center justify-between gap-2 flex-wrap"
                        >
                            <div className="flex items-center gap-2 text-[11px] font-bold text-amber-800 dark:text-amber-300 flex-wrap">
                                <Languages size={14} className="shrink-0" />
                                <span>
                                    {isOtBook
                                        ? 'Original Hebrew Interlinear (STEPBible TAHOT)'
                                        : isTrTraditionVersion(mainVersion)
                                            ? 'Original Greek Interlinear (STEPBible TAGNT · Textus Receptus)'
                                            : 'Original Greek Interlinear (STEPBible TAGNT · Critical Text)'}
                                </span>
                                {isOtBook && (
                                    <span
                                        data-testid="bible-interlinear-direction-hint"
                                        className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/80 dark:bg-dark-surface/80 border border-primary/25 text-light-text-secondary dark:text-dark-text-secondary"
                                    >
                                        {interlinearRtl ? 'Reading: Right ← Left' : 'Reading: Left → Right'}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-1.5">
                                {isOtBook && (
                                    <button
                                        type="button"
                                        data-testid="bible-interlinear-rtl-toggle"
                                        onClick={() => setInterlinearRtl((prev) => !prev)}
                                        className={`px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border transition-colors ${
                                            interlinearRtl
                                                ? 'bg-primary text-[#121212] border-primary'
                                                : 'bg-white dark:bg-dark-surface text-light-text-secondary dark:text-dark-text-secondary border-light-border dark:border-dark-border hover:border-primary/50'
                                        }`}
                                        title="Switch between English Left-to-Right flow and traditional Hebrew Right-to-Left flow"
                                    >
                                        {interlinearRtl ? 'RTL Hebrew Order: ON' : 'Hebrew RTL Order'}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={toggleInterlinear}
                                    className="px-2 py-1 rounded-lg text-[10px] font-bold text-light-text-secondary dark:text-dark-text-secondary hover:text-primary transition-colors"
                                >
                                    Hide
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Scripture Text — Online Loading/Offline Fallback vs Paragraph Flow vs Verse Study Grid */}
                    {mainIsOnline && mainOnlineStatus?.loading && sortedVerseNums.length === 0 ? (
                        <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
                            <Loader2 size={28} className="animate-spin text-sky-500" />
                            <p className="text-xs font-bold text-light-text-secondary dark:text-dark-text-secondary">
                                Streaming {getVersionAbbrev(mainVersion)} {book} {chapter} via YouVersion...
                            </p>
                        </div>
                    ) : mainIsOnline && mainOnlineStatus?.error && sortedVerseNums.length === 0 ? (
                        <div
                            data-testid="bible-online-offline-card"
                            className="my-8 p-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 text-center space-y-3"
                        >
                            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                                <WifiOff size={22} />
                            </div>
                            <div className="space-y-1">
                                <h3 className="text-sm font-black text-light-text-primary dark:text-dark-text-primary">
                                    {getVersionAbbrev(mainVersion)} Requires an Internet Connection
                                </h3>
                                <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary max-w-sm mx-auto leading-relaxed">
                                    {mainOnlineStatus.error} Your offline encrypted Bibles remain ready anytime.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                                <button
                                    type="button"
                                    data-testid="bible-switch-offline-btn"
                                    onClick={() => setMainVersion(bestOfflineId)}
                                    className="px-4 py-2 min-h-[38px] rounded-xl bg-primary text-[#121212] text-xs font-black shadow-sm active:scale-95 transition-transform"
                                >
                                    Switch to {bestOfflineAbbrev} (Offline)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setOnlineRetryTick((t) => t + 1)}
                                    className="px-3.5 py-2 min-h-[38px] rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface text-xs font-bold text-light-text-primary dark:text-dark-text-primary flex items-center gap-1.5"
                                >
                                    <RefreshCw size={13} />
                                    <span>Retry</span>
                                </button>
                            </div>
                        </div>
                    ) : readingFlowMode === 'paragraph' && !interlinearEnabled ? (
                        <div
                            style={{ fontSize: `${bibleFontSize || 16}px`, lineHeight: 1.72 }}
                            className="font-serif text-light-text-primary dark:text-dark-text-primary py-3 select-text"
                        >
                            {sortedVerseNums.map((vNum) => {
                                const v = groupedVerses[vNum]?.[mainVersion];
                                if (!v) return null;
                                const isSelected = selectedVerses.includes(vNum);
                                const isSpeaking = isAudioActiveHere && audioVerse === vNum;
                                return (
                                    <span
                                        key={vNum}
                                        data-testid={`bible-paragraph-verse-${vNum}`}
                                        data-selected={isSelected ? 'true' : 'false'}
                                        data-audio-speaking={isSpeaking ? 'true' : 'false'}
                                        onClick={(e) => {
                                            toggleVerseSelection(vNum, {
                                                shiftKey: e.shiftKey,
                                                ctrlOrMetaKey: e.ctrlKey || e.metaKey
                                            });
                                            const vId = `${v.book.toLowerCase()}-${v.chapter}-${v.verse}`;
                                            setSelectedVerseId(vId);
                                        }}
                                        className={`inline cursor-pointer transition-colors hover:text-primary rounded px-0.5 ${
                                            isSpeaking
                                                ? 'bg-primary/20 ring-1 ring-primary/40 font-medium'
                                                : isSelected
                                                    ? 'bg-primary/20 text-primary font-medium'
                                                    : ''
                                        }`}
                                    >
                                        <sup className="font-bold text-xs text-primary/90 dark:text-primary mr-1 select-none">{vNum}</sup>
                                        <span className="mr-1.5">{v.text}</span>
                                    </span>
                                );
                            })}
                        </div>
                    ) : (
                        <div
                            className="flex flex-col"
                            onWheel={() => {
                                if (isAudioActiveHere) setAudioScrollYielded(true);
                            }}
                            onTouchMove={() => {
                                if (isAudioActiveHere) setAudioScrollYielded(true);
                            }}
                        >
                            {sortedVerseNums.length > 0 ? (
                                sortedVerseNums.map((vNum) => {
                                    const isSpeaking = isAudioActiveHere && audioVerse === vNum;
                                    return (
                                        <div
                                            key={vNum}
                                            data-audio-speaking={isSpeaking ? 'true' : 'false'}
                                            className={isSpeaking ? 'bg-primary/12 ring-1 ring-primary/35 rounded-xl transition-colors' : ''}
                                        >
                                            <ParallelVerseRow
                                                verseNum={vNum}
                                                versions={activeVersions}
                                                versesByVersion={groupedVerses[vNum]}
                                                interlinearTokens={interlinearEnabled ? chapterInterlinearMap.get(vNum) : undefined}
                                                interlinearRtl={interlinearRtl && isOtBook}
                                                onPinSelection={handlePinSelection}
                                            />
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="py-20 text-center space-y-4">
                                    <p className="text-light-text-disabled italic text-xl font-serif">Scripture text loading or not available.</p>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Universal Chapter Copyright & License Attribution Footer (Online & Offline) */}
                    {sortedVerseNums.length > 0 && (
                        <BibleCopyrightFooter
                            versionIds={activeVersions}
                            offlineVersions={installedVersions}
                            onlineVersions={enabledOnlineVersions}
                            runtimeMetaByVersion={onlineRuntimeMeta}
                        />
                    )}

                    {/* Chapter End Navigation */}
                    <div className="mt-10 py-8 border-t border-light-border dark:border-dark-border flex justify-between items-center">
                        <button
                            onClick={() => handleNavigation('prev')}
                            className="flex flex-col items-start gap-1 p-4 hover:bg-light-background dark:hover:bg-dark-background rounded-xl transition-all"
                        >
                            <span className="text-[10px] font-black uppercase tracking-widest text-light-text-disabled">Previous</span>
                            <span className="font-bold flex items-center text-lg"><ChevronLeft /> Previous Chapter</span>
                        </button>
                        <button
                            onClick={() => handleNavigation('next')}
                            className="flex flex-col items-end gap-1 p-4 hover:bg-light-background dark:hover:bg-dark-background rounded-xl transition-all"
                        >
                            <span className="text-[10px] font-black uppercase tracking-widest text-light-text-disabled">Next</span>
                            <span className="font-bold flex items-center text-lg">Next Chapter <ChevronRight /></span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Docked Bottom Selection Bar (never covers verses in narrow sidebars, Mini Bible, or 360px phones) */}
            <AnimatePresence>
                {selectedVerses.length > 0 && (
                    <motion.div
                        data-testid="bible-selection-bar"
                        initial={{ y: 24, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 24, opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        className="shrink-0 z-30 bg-dark-surface border-t border-primary/30 shadow-2xl px-2.5 sm:px-3.5 py-2 flex flex-col gap-2 text-white"
                    >
                        {/* Row 1: Reference summary + Touch Multi-Select Controls + Clear */}
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                                <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center text-slate-900 font-black shrink-0">
                                    <Pin size={14} />
                                </div>
                                <div className="flex flex-col min-w-0">
                                    <span
                                        data-testid="bible-selection-ref"
                                        className="text-[11px] font-black uppercase tracking-wider leading-tight truncate"
                                        title={formatVerseSelectionRef(book, chapter, selectedVerses)}
                                    >
                                        {formatVerseSelectionRef(book, chapter, selectedVerses)}
                                    </span>
                                    <span className="text-[9px] text-neutral-400 font-medium truncate">
                                        {selectedVerses.length === 1 ? '1 verse' : `${selectedVerses.length} verses`}
                                        {isMultiSelectMode ? ' • Tap verses to add' : ''}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                <button
                                    type="button"
                                    data-testid="bible-multi-select-toggle"
                                    aria-pressed={isMultiSelectMode}
                                    onClick={() => setMultiSelectMode(!isMultiSelectMode)}
                                    className={`px-2 py-1 min-h-[32px] rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 active:scale-95 ${
                                        isMultiSelectMode
                                            ? 'bg-amber-400 text-slate-900 shadow-sm'
                                            : 'bg-white/10 hover:bg-white/20 text-white'
                                    }`}
                                    title="Toggle multi-select mode (tap additional verses to add or remove; desktop also supports Shift+Click and Ctrl+Click)"
                                >
                                    <CheckSquare size={11} />
                                    <span>{isMultiSelectMode ? 'Done' : '+ Select More'}</span>
                                </button>
                                <button
                                    type="button"
                                    data-testid="bible-extend-verse-btn"
                                    onClick={handleExtendSelection}
                                    disabled={sortedVerseNums.length === 0 || Math.max(...selectedVerses) >= sortedVerseNums[sortedVerseNums.length - 1]}
                                    className="px-2 py-1 min-h-[32px] bg-white/10 hover:bg-white/20 disabled:opacity-30 rounded-lg text-[10px] font-black transition-all active:scale-95"
                                    title="Extend selection by 1 next verse"
                                >
                                    +1v
                                </button>
                                <button
                                    type="button"
                                    data-testid="bible-clear-selection-btn"
                                    onClick={clearVerseSelection}
                                    className="p-1 min-w-[32px] min-h-[32px] flex items-center justify-center hover:bg-white/10 rounded-lg transition-colors opacity-75 hover:opacity-100"
                                    title="Clear Selection (Esc)"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        </div>

                        {/* Row 2: Actions (Pin, Copy/SBL/Chicago, Quote, TSK) */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            <button
                                type="button"
                                data-testid="bible-pin-selection-btn"
                                onClick={handlePinSelection}
                                className="px-3 py-1 min-h-[32px] bg-primary hover:bg-primary-hover text-slate-900 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 shadow-sm"
                                title="Pin selected verses to Research Board"
                            >
                                {selectedVerses.length > 1 ? `Pin (${selectedVerses.length})` : 'Pin Verse'}
                            </button>

                            <div className="flex items-center bg-white/10 rounded-lg p-0.5 text-[10px] font-bold">
                                <button
                                    type="button"
                                    data-testid="bible-copy-standard-btn"
                                    onClick={() => handleCopyCitation('standard')}
                                    className="px-2 py-1 min-h-[28px] rounded-md hover:bg-white/10 transition-colors flex items-center gap-1"
                                    title="Copy citation: &quot;Verse Text&quot; — Ref (Version)"
                                >
                                    <Copy size={10} /> Copy
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleCopyCitation('sbl')}
                                    className="px-1.5 py-1 min-h-[28px] rounded-md hover:bg-white/10 transition-colors text-[9px] opacity-80 hover:opacity-100"
                                    title="Copy in SBL Academic Style"
                                >
                                    SBL
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleCopyCitation('chicago')}
                                    className="px-1.5 py-1 min-h-[28px] rounded-md hover:bg-white/10 transition-colors text-[9px] opacity-80 hover:opacity-100"
                                    title="Copy in Chicago Turabian Footnote Style"
                                >
                                    Chicago
                                </button>
                            </div>

                            <button
                                type="button"
                                data-testid="bible-insert-quote-btn"
                                onClick={handleInsertIntoNote}
                                className="px-2.5 py-1 min-h-[32px] bg-white/10 hover:bg-white/20 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 active:scale-95"
                                title="Insert scripture blockquote directly into active note"
                            >
                                <Quote size={11} className="text-primary" />
                                <span>Quote</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    const firstVerse = selectedVerses[0];
                                    const vId = selectedVerseId || `${book.toLowerCase()}-${chapter}-${firstVerse}`;
                                    openCrossRefs(vId);
                                }}
                                className="px-2.5 py-1 min-h-[32px] bg-white/10 hover:bg-white/20 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 active:scale-95"
                                title="Open TSK Cross-References in sidebar"
                            >
                                <GitBranch size={11} className="text-primary" />
                                <span>TSK</span>
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Graceful Scroll-Yield Floating Pill ("Follow Again") */}
            {isAudioActiveHere && audioScrollYielded && audioVerse && (
                <button
                    type="button"
                    data-testid="audio-follow-again-pill"
                    onClick={() => {
                        setAudioScrollYielded(false);
                        const el =
                            contentRef.current?.querySelector(`#verse-${audioVerse}`) ||
                            contentRef.current?.querySelector(`[data-testid="bible-paragraph-verse-${audioVerse}"]`);
                        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className="absolute bottom-24 right-4 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-dark-surface text-white border border-primary/50 shadow-xl text-[11px] font-bold hover:border-primary cursor-pointer"
                >
                    <Volume2 size={12} className="text-primary animate-pulse" />
                    <span>Playing v.{audioVerse} · Follow Again</span>
                </button>
            )}

            {/* Audio Bible Player Bar */}
            <AudioBiblePlayerBar
                currentBook={book}
                currentChapter={chapter}
                currentVersionId={mainVersion}
                selectedVerses={selectedVerses}
                totalVersesInChapter={sortedVerseNums.length}
            />

            {/* Footer Navigation */}
            <div className="h-10 border-t border-light-border dark:border-dark-border bg-light-background/20 dark:bg-dark-background/10 flex items-center justify-between px-6 shrink-0 text-[9px] font-black uppercase tracking-widest text-light-text-disabled select-none">
                <button onClick={() => handleNavigation('prev')} className="flex items-center hover:text-primary transition-colors hover:scale-105 transform"><ChevronLeft size={16} className="mr-1" /> Previous</button>
                <div className="flex gap-4">
                    {activeVersions.map(vid => (
                        <span key={vid}>
                            {getVersionAbbrev(vid)}{isYouVersionId(vid) ? ' ☁' : ''}
                        </span>
                    ))}
                </div>
                <button onClick={() => handleNavigation('next')} className="flex items-center hover:text-primary transition-colors hover:scale-105 transform">Next <ChevronRight size={16} className="ml-1" /></button>
            </div>

            {/* Search Overlay */}
            <AnimatePresence>
                {isSearchOpen && (
                    <BibleSearchOverlay
                        key="search-overlay"
                        onSelectVerse={(target) => {
                            clearVerseSelection();
                            setBook(target.book);
                            setChapter(target.chapter);
                            setTimeout(() => {
                                const el =
                                    contentRef.current?.querySelector(`#verse-${target.verse}`) ||
                                    document.getElementById(`verse-${target.verse}`);
                                if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }, 120);
                        }}
                    />
                )}
            </AnimatePresence>
        </div>
    );
};
