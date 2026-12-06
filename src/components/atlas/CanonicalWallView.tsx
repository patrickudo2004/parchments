/**
 * CanonicalWallView — Illuminated Canonical Library Wall (Tanakh / Genre / Chronological Shelves).
 *
 * - Displays all books as tactile color-coded cards arranged by:
 *   • Hebrew Tanakh: Torah (תּוֹרָה) · Nevi'im (נְבִיאִים) · Ketuvim (כְּתוּבִים) [+ optional NT]
 *   • Christian Canon: 9 Literary Genres (Law -> Revelation)
 *   • Chronological Order: 8 Historical Eras
 * - Every book card shows a live chapter cross-reference heat-bar (hover/click individual chapters!)
 * - Clicking a book expands an inline chapter selector grid to jump right into the Threads Reader
 */
import React, { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import {
    GENRE_PALETTES,
    TANAKH_SECTION_META,
    getBookColor,
    hexOrRgbWithAlpha,
    type AtlasBookMeta,
    type AtlasGenreId,
    type TanakhSectionId,
} from '@/lib/atlas/atlasCanonData';
import type { AtlasChapterGraph, OrderedCanonLayout } from '@/lib/atlas/atlasDataService';

interface CanonicalWallViewProps {
    graph: AtlasChapterGraph;
    layout: OrderedCanonLayout;
    isDark: boolean;
    onSelectChapter: (bookIdx: number, chapter: number) => void;
}

interface ShelfGroup {
    id: string;
    title: string;
    hebrew?: string;
    subtitle: string;
    accentColor: string;
    books: AtlasBookMeta[];
}

export const CanonicalWallView: React.FC<CanonicalWallViewProps> = ({
    graph,
    layout,
    isDark,
    onSelectChapter,
}) => {
    const [expandedBookIdx, setExpandedBookIdx] = useState<number | null>(null);
    const [hoveredChapterPill, setHoveredChapterPill] = useState<{ bookIdx: number; chapter: number; total: number } | null>(null);

    // Precompute max per-chapter connection count for normalized heat-bars
    const maxChHeat = useMemo(() => {
        let m = 1;
        for (let i = 0; i < graph.totalChapters; i++) {
            const sum = (graph.chOut[i] || 0) + (graph.chIn[i] || 0);
            if (sum > m) m = sum;
        }
        return m;
    }, [graph]);

    const shelves = useMemo<ShelfGroup[]>(() => {
        const groups = new Map<string, ShelfGroup>();

        for (const span of layout.orderedBooks) {
            const b = span.book;
            let key: string;
            let title: string;
            let hebrew: string | undefined;
            let subtitle: string;
            let accentColor: string;

            if (layout.canonOrder === 'tanakh') {
                const sec = TANAKH_SECTION_META[b.tanakhSection as TanakhSectionId];
                key = b.tanakhSection;
                title = sec.label;
                hebrew = sec.hebrew;
                subtitle = sec.subtitle;
                accentColor = isDark ? sec.dark : sec.light;
            } else if (layout.canonOrder === 'chronological') {
                key = b.chronologicalEra;
                title = b.chronologicalEra;
                subtitle = 'Arranged by approximate historical setting & date of composition';
                accentColor = getBookColor(b.idx, isDark);
            } else {
                const gp = GENRE_PALETTES[b.genre as AtlasGenreId];
                key = b.genre;
                title = gp.label;
                subtitle = b.testament === 'OT' ? 'Old Testament Section' : 'New Testament Section';
                accentColor = isDark ? gp.dark : gp.light;
            }

            let group = groups.get(key);
            if (!group) {
                group = { id: key, title, hebrew, subtitle, accentColor, books: [] };
                groups.set(key, group);
            }
            group.books.push(b);
        }

        return Array.from(groups.values());
    }, [layout, isDark]);

    return (
        <div
            data-testid="atlas-canonical-wall"
            className="w-full h-full overflow-y-auto custom-scrollbar px-4 sm:px-6 lg:px-8 py-5 pb-16 space-y-7"
        >
            {/* Tanakh Insight Banner when in Tanakh Mode */}
            {layout.canonOrder === 'tanakh' && (
                <div
                    className={`rounded-2xl p-4 border flex items-start gap-3 ${
                        isDark
                            ? 'bg-amber-500/10 border-amber-400/25 text-amber-100'
                            : 'bg-amber-500/10 border-amber-700/25 text-[#382711]'
                    }`}
                >
                    <Sparkles size={18} className="text-amber-500 shrink-0 mt-0.5" />
                    <div className="text-xs leading-relaxed">
                        <p className="font-bold text-sm mb-0.5">
                            The Hebrew Bible (Tanakh — תַּנַ״ךְ) Structure
                        </p>
                        <p className="opacity-85">
                            Arranged in the classical threefold order Jesus referenced in <em>Luke 24:44</em> (Law, Prophets, and Writings) — concluding with <strong>2 Chronicles</strong> and Cyrus&apos;s call to &ldquo;go up&rdquo; to Jerusalem, rather than Malachi.
                        </p>
                    </div>
                </div>
            )}

            {shelves.map((shelf) => (
                <section key={shelf.id} className="space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-current/10">
                        <div className="flex items-baseline gap-2.5">
                            <span
                                className="w-2.5 h-2.5 rounded-full inline-block shrink-0"
                                style={{ backgroundColor: shelf.accentColor }}
                            />
                            <h3 className="text-base sm:text-lg font-black tracking-tight">
                                {shelf.title}
                            </h3>
                            {shelf.hebrew && (
                                <span
                                    dir="rtl"
                                    className="text-base font-serif opacity-80"
                                    style={{
                                        color: shelf.accentColor,
                                        fontFamily: '"SBL Hebrew", "Ezra SIL", "Times New Roman", serif',
                                    }}
                                >
                                    {shelf.hebrew}
                                </span>
                            )}
                        </div>
                        <p className="text-[11px] opacity-65">{shelf.subtitle}</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                        {shelf.books.map((book) => {
                            const col = getBookColor(book.idx, isDark);
                            const isExpanded = expandedBookIdx === book.idx;

                            // Compute total book cross-references & chapter heat bars
                            let bookRefs = 0;
                            const chBars: Array<{ ch: number; heat: number; total: number }> = [];
                            for (let c = 1; c <= book.chapters; c++) {
                                const gIdx = book.chapterOffset + (c - 1);
                                const total = (graph.chOut[gIdx] || 0) + (graph.chIn[gIdx] || 0);
                                bookRefs += total;
                                chBars.push({
                                    ch: c,
                                    total,
                                    heat: Math.max(0.18, Math.pow(total / maxChHeat, 0.55)),
                                });
                            }

                            return (
                                <div
                                    key={book.idx}
                                    data-testid={`atlas-wall-book-${book.slug}`}
                                    className={`rounded-2xl border transition-all overflow-hidden flex flex-col ${
                                        isDark
                                            ? 'bg-white/[0.035] hover:bg-white/[0.06] border-white/10'
                                            : 'bg-[#fffdf8] hover:bg-white border-amber-900/12 shadow-sm'
                                    }`}
                                    style={{
                                        borderTopWidth: '3px',
                                        borderTopColor: col,
                                    }}
                                >
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setExpandedBookIdx(isExpanded ? null : book.idx)
                                        }
                                        className="p-3.5 text-left w-full flex flex-col gap-2 cursor-pointer"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <h4 className="font-black text-sm tracking-tight truncate">
                                                    {book.name}
                                                </h4>
                                                <p className="text-[10px] opacity-65 truncate">
                                                    {book.dateRange} · {book.chapters} {book.chapters === 1 ? 'ch' : 'chs'}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-1 shrink-0">
                                                <span
                                                    className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                                                    style={{
                                                        backgroundColor: hexOrRgbWithAlpha(col, 0.16),
                                                        color: col,
                                                    }}
                                                >
                                                    {bookRefs.toLocaleString()} links
                                                </span>
                                                {isExpanded ? <ChevronUp size={14} className="opacity-60" /> : <ChevronDown size={14} className="opacity-60" />}
                                            </div>
                                        </div>

                                        <p className="text-[11px] opacity-75 line-clamp-2 leading-snug">
                                            {book.keyTheme}
                                        </p>

                                        {/* Mini Chapter Cross-Reference Heat-Bar */}
                                        <div
                                            className="w-full h-7 flex items-end gap-[1px] pt-1"
                                            title="Chapter cross-reference density — click a book to open any chapter"
                                        >
                                            {chBars.slice(0, 66).map((bar) => (
                                                <span
                                                    key={bar.ch}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onSelectChapter(book.idx, bar.ch);
                                                    }}
                                                    onMouseEnter={() =>
                                                        setHoveredChapterPill({
                                                            bookIdx: book.idx,
                                                            chapter: bar.ch,
                                                            total: bar.total,
                                                        })
                                                    }
                                                    onMouseLeave={() => setHoveredChapterPill(null)}
                                                    className="flex-1 rounded-t-sm transition-transform hover:scale-y-125 cursor-pointer"
                                                    style={{
                                                        height: `${Math.round(bar.heat * 100)}%`,
                                                        backgroundColor: hexOrRgbWithAlpha(
                                                            col,
                                                            0.35 + bar.heat * 0.65
                                                        ),
                                                    }}
                                                    title={`${book.name} ${bar.ch} (${bar.total} cross-references)`}
                                                />
                                            ))}
                                        </div>

                                        {hoveredChapterPill?.bookIdx === book.idx && (
                                            <p className="text-[10px] font-bold" style={{ color: col }}>
                                                {book.name} {hoveredChapterPill.chapter} · {hoveredChapterPill.total} references
                                            </p>
                                        )}
                                    </button>

                                    {/* Expanded Inline Chapter Picker */}
                                    {isExpanded && (
                                        <div
                                            className={`px-3.5 pb-3.5 pt-2 border-t space-y-2.5 ${
                                                isDark
                                                    ? 'border-white/10 bg-black/20'
                                                    : 'border-amber-900/10 bg-amber-50/40'
                                            }`}
                                        >
                                            <p className="text-[11px] opacity-80 leading-relaxed">
                                                {book.summary}
                                            </p>
                                            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto custom-scrollbar pr-1">
                                                {Array.from({ length: book.chapters }, (_, i) => i + 1).map((ch) => (
                                                    <button
                                                        key={ch}
                                                        type="button"
                                                        onClick={() => onSelectChapter(book.idx, ch)}
                                                        className={`min-w-[30px] h-7 px-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer active:scale-95 ${
                                                            isDark
                                                                ? 'bg-white/5 hover:bg-amber-400 hover:text-[#121212] border-white/10'
                                                                : 'bg-white hover:bg-amber-600 hover:text-white border-amber-900/15'
                                                        }`}
                                                    >
                                                        {ch}
                                                    </button>
                                                ))}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => onSelectChapter(book.idx, 1)}
                                                className="w-full py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                                                style={{
                                                    backgroundColor: hexOrRgbWithAlpha(col, 0.18),
                                                    color: col,
                                                }}
                                            >
                                                <BookOpen size={13} />
                                                <span>Open {book.name} 1 in Threads Reader</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </section>
            ))}
        </div>
    );
};
