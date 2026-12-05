/**
 * ThreadsReaderView — Interactive Verse-to-Book Threads Reading Companion.
 *
 * Inspired by Oleksii Trekhleb's Threads View (https://trekhleb.dev/bible-cross-references/)
 * and supercharged with Parchments' Bible studio tools:
 *  - Clean serif scripture reading pane with Offline + YouVersion translation switcher
 *  - Color-coded 66-book visual Threads Ribbon SVG: curved luminous threads flow from the active
 *    verse directly to every book it connects to across the entire canon!
 *  - Directional filters: Both · Points To (↗) · Referenced By (↙) + OT ↔ NT Echoes toggle
 *  - Clickable cross-reference cards with live decrypted verse previews & Back/Forward reading trail
 *  - Sleek floating study dock: Quick Mini Note Modal, Strong's Dictionary Modal, Compare Bible Modal & 2-Layer Context Drawer
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
    ArrowLeft,
    ArrowRight,
    ChevronLeft,
    ChevronRight,
    Compass,
    PenLine,
    Hash,
    BookOpen,
    Landmark,
    ArrowUpRight,
    ArrowDownLeft,
    Sparkles,
    Loader2,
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
import { fetchChapterVerses } from '@/lib/bible/bibleProvider';
import { useBibleStore } from '@/stores/bibleStore';
import { useUIStore } from '@/stores/uiStore';
import { db } from '@/lib/db';
import type { BibleVerse, BibleVersion } from '@/types/database';
import type { MiniNoteVerseContext } from './MiniNoteModal';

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

    const [bookThreads, setBookThreads] = useState<BookThreadsPayload | null>(null);
    const [activeVerseNum, setActiveVerseNum] = useState<number>(highlightVerse || 1);
    const [directionFilter, setDirectionFilter] = useState<'both' | 'out' | 'in'>('both');
    const [otNtOnly, setOtNtOnly] = useState(false);

    // Live decrypted snippets for the top visible cross-reference cards
    const [refPreviews, setRefPreviews] = useState<Record<string, string>>({});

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

    // Sync active verse on passage change
    useEffect(() => {
        setActiveVerseNum(highlightVerse || 1);
    }, [bookIdx, chapter, highlightVerse]);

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

    // Count threads per target book for the visual color-coded 66-book Thread Ribbon diagram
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

    // Fetch live decrypted previews for top 10 threads
    useEffect(() => {
        let cancelled = false;
        const top = activeThreads.slice(0, 10);
        if (top.length === 0) return;

        (async () => {
            const nextMap: Record<string, string> = {};
            for (const item of top) {
                const key = `${item.targetBookIdx}:${item.targetChapter}:${item.targetVerse}`;
                try {
                    const txt = await getDecryptedVersePreview(
                        resolvedVersion,
                        item.targetBookName,
                        item.targetChapter,
                        item.targetVerse
                    );
                    if (txt) nextMap[key] = txt;
                } catch {
                    // ignore preview miss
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

    // Compute source book normalized x-position on the 66-book Threads SVG bar
    const totalBooks = layout.orderedBooks.length;
    const sourceOrderIdx = layout.orderedBooks.findIndex((s) => s.book.idx === bookIdx);

    return (
        <div
            data-testid="atlas-threads-reader"
            className="w-full h-full flex flex-col lg:flex-row overflow-hidden relative"
        >
            {/* LEFT / MAIN: Distraction-Free Scripture Reading Column */}
            <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
                {/* Chapter Navigation & Version Sub-Bar */}
                <div
                    className={`px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                        isDark
                            ? 'bg-white/[0.025] border-white/10'
                            : 'bg-amber-900/[0.03] border-amber-900/12'
                    }`}
                >
                    <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Back / Forward / Return to Atlas */}
                        <button
                            type="button"
                            data-testid="atlas-history-back-btn"
                            disabled={!canGoBack}
                            onClick={onGoBack}
                            className={`p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                                isDark ? 'border-white/12 hover:bg-white/10' : 'border-amber-900/15 hover:bg-amber-900/10'
                            }`}
                            title="Back in reading trail"
                            aria-label="Back in reading history"
                        >
                            <ArrowLeft size={15} />
                        </button>
                        <button
                            type="button"
                            data-testid="atlas-history-forward-btn"
                            disabled={!canGoForward}
                            onClick={onGoForward}
                            className={`p-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                                isDark ? 'border-white/12 hover:bg-white/10' : 'border-amber-900/15 hover:bg-amber-900/10'
                            }`}
                            title="Forward in reading trail"
                            aria-label="Forward in reading history"
                        >
                            <ArrowRight size={15} />
                        </button>
                        <button
                            type="button"
                            data-testid="atlas-return-visual-btn"
                            onClick={onReturnToAtlas}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                                isDark
                                    ? 'bg-amber-400/15 text-amber-300 border-amber-400/30 hover:bg-amber-400/25'
                                    : 'bg-amber-600/12 text-amber-900 border-amber-700/25 hover:bg-amber-600/20'
                            }`}
                        >
                            <Compass size={13} />
                            <span>Back to Atlas</span>
                        </button>
                    </div>

                    {/* Chapter Title & Prev/Next Chapter */}
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={handlePrevChapter}
                            className="p-1.5 rounded-lg hover:bg-current/10 transition-colors cursor-pointer"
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
                            className="p-1.5 rounded-lg hover:bg-current/10 transition-colors cursor-pointer"
                            title="Next Chapter"
                            aria-label="Next Chapter"
                        >
                            <ChevronRight size={16} />
                        </button>
                    </div>

                    {/* Bible Version Switcher */}
                    <select
                        data-testid="atlas-version-select"
                        aria-label="Bible Version"
                        value={versionId}
                        onChange={(e) => onChangeVersion(e.target.value)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border focus:outline-none cursor-pointer ${
                            isDark
                                ? 'bg-[#12182b] border-white/15 text-white'
                                : 'bg-white border-amber-900/20 text-[#261c10]'
                        }`}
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

                {/* Scripture Text Scroll Canvas */}
                <div className="flex-1 overflow-y-auto custom-scrollbar px-4 sm:px-8 lg:px-12 py-6 pb-24">
                    <div className="max-w-2xl mx-auto space-y-1.5">
                        <div className="mb-5 pb-3 border-b border-current/10">
                            <p className="text-[11px] font-bold uppercase tracking-widest opacity-60">
                                {book.keyTheme} · {resolvedVersion.toUpperCase()}
                            </p>
                            <p className="text-xs opacity-65 mt-0.5">
                                Click any verse to illuminate its cross-reference threads across all 66 books.
                            </p>
                        </div>

                        {loadingVerses ? (
                            <div className="py-16 flex items-center justify-center gap-2 text-xs opacity-65">
                                <Loader2 size={18} className="animate-spin text-amber-500" />
                                <span>Decrypting {book.name} {chapter}...</span>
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

                                return (
                                    <div
                                        key={v.id || v.verse}
                                        data-testid={`atlas-verse-row-${v.verse}`}
                                        onClick={() => setActiveVerseNum(v.verse)}
                                        className={`group rounded-2xl px-3.5 py-2.5 transition-all cursor-pointer border ${
                                            isActive
                                                ? isDark
                                                    ? 'bg-amber-400/10 border-amber-400/35 shadow-sm'
                                                    : 'bg-amber-500/12 border-amber-700/30 shadow-sm'
                                                : 'border-transparent hover:bg-current/[0.04]'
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
                                                                className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-[#121212] hover:bg-amber-400 flex items-center gap-1 cursor-pointer"
                                                            >
                                                                <PenLine size={10} /> Jot Note
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    toggleStrongsModal(book.testament === 'OT' ? 'H430' : 'G3056');
                                                                }}
                                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border cursor-pointer ${
                                                                    isDark
                                                                        ? 'border-white/15 bg-white/8 hover:bg-white/15'
                                                                        : 'border-amber-900/20 bg-white hover:bg-amber-50'
                                                                }`}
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
                            <p className="pt-6 text-[11px] opacity-55 border-t border-current/10 leading-relaxed">
                                {copyrightNote}
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {/* RIGHT PANEL: Interactive Color-Coded 66-Book Threads Visualization & Live Cross-Ref Cards */}
            <aside
                className={`w-full lg:w-[440px] xl:w-[480px] h-[44vh] lg:h-full border-t lg:border-t-0 lg:border-l flex flex-col shrink-0 overflow-hidden ${
                    isDark
                        ? 'bg-[#0b1020]/90 border-white/10'
                        : 'bg-[#faf4e8]/95 border-amber-900/12'
                }`}
            >
                {/* Threads Header & Directional Filter Controls */}
                <div className="px-4 py-3 border-b border-current/10 space-y-2.5 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <Sparkles size={14} style={{ color: bookCol }} className="shrink-0" />
                            <h3 className="font-black text-xs uppercase tracking-wider truncate">
                                Threads · {book.name} {chapter}:{activeVerseNum}
                            </h3>
                        </div>
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-current/10 shrink-0">
                            {activeThreads.length} {activeThreads.length === 1 ? 'thread' : 'threads'}
                        </span>
                    </div>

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
                                        ? isDark
                                            ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                                            : 'bg-amber-600/15 text-amber-900 border-amber-700/35'
                                        : isDark
                                            ? 'bg-white/5 border-white/10 text-white/65 hover:text-white'
                                            : 'bg-white border-amber-900/15 text-black/65 hover:text-black'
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
                                    : isDark
                                        ? 'bg-white/5 border-white/10 text-white/65'
                                        : 'bg-white border-amber-900/15 text-black/65'
                            }`}
                        >
                            OT ↔ NT
                        </button>
                    </div>
                </div>

                {/* Color-Coded 66-Book Visual Thread Arcs (SVG!) */}
                <div
                    data-testid="atlas-threads-ribbon-svg"
                    className={`px-3 pt-2.5 pb-2 border-b shrink-0 ${
                        isDark ? 'border-white/10 bg-black/20' : 'border-amber-900/10 bg-amber-50/50'
                    }`}
                >
                    <svg viewBox="0 0 420 108" className="w-full h-[98px] overflow-visible">
                        {/* Curved luminous threads fanning from active source book to all connected target books */}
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

                        {/* Color-Coded Book Spine Bars */}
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

                        {/* Subtle Start/End Book Axis Labels */}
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
                <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
                    {activeThreads.length === 0 ? (
                        <div className="py-10 text-center text-xs opacity-60">
                            No matching threads for {book.name} {chapter}:{activeVerseNum} with current filters.
                        </div>
                    ) : (
                        activeThreads.map((item, idx) => {
                            const targetCol = getBookColor(item.targetBookIdx, isDark);
                            const prevKey = `${item.targetBookIdx}:${item.targetChapter}:${item.targetVerse}`;
                            const snippet = refPreviews[prevKey];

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
                                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer group ${
                                        isDark
                                            ? 'bg-white/[0.035] hover:bg-white/[0.07] border-white/10'
                                            : 'bg-white hover:bg-amber-50/60 border-amber-900/12 shadow-xs'
                                    }`}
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
                                        <span className="text-[10px] font-semibold opacity-55 shrink-0">
                                            {item.votes} votes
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

            {/* Sleek Floating Study Modal Dock (Bottom-Center of Scripture Pane) */}
            <div className="fixed bottom-4 left-1/2 lg:left-[calc(50%-220px)] -translate-x-1/2 z-[155] flex items-center gap-1.5 p-1.5 rounded-full shadow-2xl backdrop-blur-xl border border-amber-500/25 bg-[#121728]/92 text-white">
                <button
                    type="button"
                    data-testid="atlas-dock-note-btn"
                    onClick={() => {
                        if (activeVerseContext) onOpenMiniNote(activeVerseContext);
                        else onOpenMiniNote({ reference: `${book.name} ${chapter}`, text: '' });
                    }}
                    className="px-3 py-1.5 rounded-full bg-amber-400 text-[#121212] hover:bg-amber-300 text-xs font-black flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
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
                    onClick={onOpenContextDrawer}
                    className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                    <Landmark size={13} className="text-emerald-300" />
                    <span className="hidden sm:inline">Context</span>
                </button>
            </div>
        </div>
    );
};
