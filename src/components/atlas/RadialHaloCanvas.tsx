/**
 * RadialHaloCanvas — Interactive Hollow Circular Border ("Astrolabe Halo") of Scripture.
 *
 * - Outer precision ring divided into 66 color-coded books & 1,189 chapter ticks
 * - Luminous Bezier cross-reference chords sweeping across the hollow center at 60 FPS (HiDPI Canvas)
 * - Live mouse/touch scrubbing along the circular border displays opening decrypted verse & lights up that chapter's constellation
 * - Click any chapter on the rim to open it directly in the interactive Threads Reader
 */
import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { Sparkles, BookOpen, ArrowUpRight, Filter } from 'lucide-react';
import {
    ATLAS_BOOKS,
    CHAPTER_INDEX_MAP,
    getBookColor,
    getDistanceSpectrumColor,
    hexOrRgbWithAlpha,
} from '@/lib/atlas/atlasCanonData';
import {
    type AtlasChapterGraph,
    type OrderedCanonLayout,
    getDecryptedVersePreview,
} from '@/lib/atlas/atlasDataService';

export type AtlasColorMode = 'genre' | 'spectrum';

interface RadialHaloCanvasProps {
    graph: AtlasChapterGraph;
    layout: OrderedCanonLayout;
    isDark: boolean;
    colorMode: AtlasColorMode;
    otNtOnly: boolean;
    minVotes: number;
    versionId: string;
    onSelectChapter: (bookIdx: number, chapter: number) => void;
}

interface HoveredChapterInfo {
    globalIdx: number;
    slotIdx: number;
    bookIdx: number;
    chapter: number;
    outCount: number;
    inCount: number;
    connectedChapters: number;
}

export const RadialHaloCanvas: React.FC<RadialHaloCanvasProps> = ({
    graph,
    layout,
    isDark,
    colorMode,
    otNtOnly,
    minVotes,
    versionId,
    onSelectChapter,
}) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [canvasSize, setCanvasSize] = useState({ width: 820, height: 680 });
    const [hovered, setHovered] = useState<HoveredChapterInfo | null>(null);
    const [lockedBookIdx, setLockedBookIdx] = useState<number | null>(null);
    const [mobileBookIdx, setMobileBookIdx] = useState<number>(0);
    const [mobileChapter, setMobileChapter] = useState<number>(1);
    const [previewVerse, setPreviewVerse] = useState<string>('');
    const [previewLoading, setPreviewLoading] = useState(false);

    // Pre-filter active edges for the current canon layout, OT/NT toggle, and clarity threshold
    const activeEdges = useMemo(() => {
        const { globalToSlot, totalSlots } = layout;
        const out: Array<{
            chA: number;
            chB: number;
            slotA: number;
            slotB: number;
            bookA: number;
            bookB: number;
            maxVotes: number;
            count: number;
            normDist: number;
        }> = [];

        for (let i = 0; i < graph.edges.length; i++) {
            const [chA, chB, maxVotes, count] = graph.edges[i];
            if (maxVotes < minVotes) continue;
            const slotA = globalToSlot[chA];
            const slotB = globalToSlot[chB];
            if (slotA < 0 || slotB < 0) continue;

            const bookA = CHAPTER_INDEX_MAP[chA]?.bookIdx ?? 0;
            const bookB = CHAPTER_INDEX_MAP[chB]?.bookIdx ?? 0;

            if (otNtOnly && ATLAS_BOOKS[bookA].testament === ATLAS_BOOKS[bookB].testament) {
                continue;
            }

            const rawDist = Math.abs(slotB - slotA);
            const circDist = Math.min(rawDist, totalSlots - rawDist);
            const normDist = totalSlots > 1 ? circDist / (totalSlots / 2) : 0;

            out.push({ chA, chB, slotA, slotB, bookA, bookB, maxVotes, count, normDist });
        }
        return out;
    }, [graph, layout, otNtOnly, minVotes]);

    // Build fast adjacency index per global chapter for instant O(degree) hover highlight
    const adjacencyMap = useMemo(() => {
        const map = new Map<number, number[]>();
        for (let i = 0; i < activeEdges.length; i++) {
            const e = activeEdges[i];
            let listA = map.get(e.chA);
            if (!listA) { listA = []; map.set(e.chA, listA); }
            listA.push(i);
            let listB = map.get(e.chB);
            if (!listB) { listB = []; map.set(e.chB, listB); }
            listB.push(i);
        }
        return map;
    }, [activeEdges]);

    // Responsive container observer
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const update = () => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 100 && rect.height > 100) {
                setCanvasSize({ width: Math.floor(rect.width), height: Math.floor(rect.height) });
            }
        };
        update();
        const ro = new ResizeObserver(update);
        ro.observe(el);
        return () => ro.disconnect();
    }, []);

    // Debounced decrypted verse preview when hovering a chapter on the rim
    useEffect(() => {
        if (!hovered) {
            setPreviewVerse('');
            setPreviewLoading(false);
            return;
        }
        let cancelled = false;
        const bookName = ATLAS_BOOKS[hovered.bookIdx]?.name;
        if (!bookName) return;

        setPreviewLoading(true);
        const timer = setTimeout(async () => {
            try {
                const text = await getDecryptedVersePreview(versionId, bookName, hovered.chapter, 1);
                if (!cancelled) {
                    setPreviewVerse(text);
                    setPreviewLoading(false);
                }
            } catch {
                if (!cancelled) {
                    setPreviewVerse('');
                    setPreviewLoading(false);
                }
            }
        }, 70);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [hovered?.globalIdx, versionId]);

    // Compute exact circle geometry shared by renderer & hit detector
    const getRingMetrics = useCallback(
        (w: number, h: number) => {
            const cx = w / 2;
            const cy = h / 2;
            const minDim = Math.min(w, h);
            const labelPadding = minDim < 500 ? 48 : 74;
            const outerR = Math.max(80, minDim / 2 - labelPadding);
            const ringThickness = Math.max(12, Math.min(20, minDim * 0.025));
            const innerR = outerR - ringThickness;
            return { cx, cy, outerR, innerR, ringThickness };
        },
        []
    );

    const slotToAngle = useCallback(
        (slot: number) => {
            // Start at 12 o'clock (-PI/2) and sweep clockwise with a tiny 2° ceremonial gap at top
            const gapRad = 0.028;
            const usable = Math.PI * 2 - gapRad;
            return -Math.PI / 2 + gapRad / 2 + ((slot + 0.5) / Math.max(1, layout.totalSlots)) * usable;
        },
        [layout.totalSlots]
    );

    // 60 FPS HiDPI Canvas Renderer
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const { width: w, height: h } = canvasSize;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Background ambient glow
        ctx.clearRect(0, 0, w, h);
        const { cx, cy, outerR, innerR, ringThickness } = getRingMetrics(w, h);

        const bgGrad = ctx.createRadialGradient(cx, cy, innerR * 0.05, cx, cy, outerR * 1.25);
        if (isDark) {
            bgGrad.addColorStop(0, 'rgba(30, 41, 78, 0.24)');
            bgGrad.addColorStop(0.65, 'rgba(13, 17, 30, 0.12)');
            bgGrad.addColorStop(1, 'rgba(9, 11, 18, 0)');
        } else {
            bgGrad.addColorStop(0, 'rgba(217, 174, 94, 0.14)');
            bgGrad.addColorStop(0.65, 'rgba(180, 130, 50, 0.04)');
            bgGrad.addColorStop(1, 'rgba(248, 243, 232, 0)');
        }
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, w, h);

        // Subtle astrolabe concentric reference circles inside the hollow center
        ctx.save();
        ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.045)' : 'rgba(120, 90, 40, 0.08)';
        ctx.lineWidth = 1;
        for (const ratio of [0.32, 0.64, 0.965]) {
            ctx.beginPath();
            ctx.arc(cx, cy, innerR * ratio, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.restore();

        const hasFocus = hovered !== null || lockedBookIdx !== null;
        const focusEdgeIndices = hovered ? adjacencyMap.get(hovered.globalIdx) || [] : [];
        const focusEdgeSet = new Set<number>(focusEdgeIndices);

        // 1. Draw Background Cross-Reference Chords (softly dimmed when inspecting a chapter/book)
        const baseAlpha = hasFocus ? (isDark ? 0.032 : 0.042) : isDark ? 0.16 : 0.19;
        const chordR = innerR - 3;

        ctx.lineCap = 'round';
        for (let i = 0; i < activeEdges.length; i++) {
            if (hovered && focusEdgeSet.has(i)) continue; // Drawn bright on top in pass 2
            const e = activeEdges[i];
            const matchesLocked =
                lockedBookIdx !== null && (e.bookA === lockedBookIdx || e.bookB === lockedBookIdx);
            if (lockedBookIdx !== null && matchesLocked && !hovered) continue; // Drawn bright in pass 2

            const a1 = slotToAngle(e.slotA);
            const a2 = slotToAngle(e.slotB);
            const x1 = cx + Math.cos(a1) * chordR;
            const y1 = cy + Math.sin(a1) * chordR;
            const x2 = cx + Math.cos(a2) * chordR;
            const y2 = cy + Math.sin(a2) * chordR;

            // Gentle inward pull toward center proportional to arc distance
            const pull = 0.15 + (1 - e.normDist) * 0.42;
            const cpx = cx + ((x1 + x2) / 2 - cx) * pull;
            const cpy = cy + ((y1 + y2) / 2 - cy) * pull;

            const weightAlpha = Math.min(1, baseAlpha * (0.65 + Math.log10(e.maxVotes + 2) * 0.6));
            ctx.strokeStyle =
                colorMode === 'spectrum'
                    ? getDistanceSpectrumColor(e.normDist, isDark, weightAlpha)
                    : hexOrRgbWithAlpha(getBookColor(e.bookB, isDark), weightAlpha);
            ctx.lineWidth = e.maxVotes >= 60 ? 1.1 : 0.65;

            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.quadraticCurveTo(cpx, cpy, x2, y2);
            ctx.stroke();
        }

        // 2. Draw Highlighted Constellation Chords (for Hovered Chapter OR Locked Book)
        const connectedDotAngles: Array<{ angle: number; color: string; votes: number }> = [];
        if (hovered) {
            for (const idx of focusEdgeIndices) {
                const e = activeEdges[idx];
                const isFromA = e.chA === hovered.globalIdx;
                const targetBook = isFromA ? e.bookB : e.bookA;
                const a1 = slotToAngle(e.slotA);
                const a2 = slotToAngle(e.slotB);
                const x1 = cx + Math.cos(a1) * chordR;
                const y1 = cy + Math.sin(a1) * chordR;
                const x2 = cx + Math.cos(a2) * chordR;
                const y2 = cy + Math.sin(a2) * chordR;
                const pull = 0.14 + (1 - e.normDist) * 0.38;
                const cpx = cx + ((x1 + x2) / 2 - cx) * pull;
                const cpy = cy + ((y1 + y2) / 2 - cy) * pull;

                const strokeCol =
                    colorMode === 'spectrum'
                        ? getDistanceSpectrumColor(e.normDist, isDark, isDark ? 0.88 : 0.82)
                        : hexOrRgbWithAlpha(getBookColor(targetBook, isDark), isDark ? 0.9 : 0.84);

                ctx.strokeStyle = strokeCol;
                ctx.lineWidth = Math.min(3.2, 1.05 + Math.log10(e.maxVotes + 2) * 0.95);
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.quadraticCurveTo(cpx, cpy, x2, y2);
                ctx.stroke();

                connectedDotAngles.push({
                    angle: isFromA ? a2 : a1,
                    color: strokeCol,
                    votes: e.maxVotes,
                });
            }
        } else if (lockedBookIdx !== null) {
            for (let i = 0; i < activeEdges.length; i++) {
                const e = activeEdges[i];
                if (e.bookA !== lockedBookIdx && e.bookB !== lockedBookIdx) continue;
                const targetBook = e.bookA === lockedBookIdx ? e.bookB : e.bookA;
                const a1 = slotToAngle(e.slotA);
                const a2 = slotToAngle(e.slotB);
                const x1 = cx + Math.cos(a1) * chordR;
                const y1 = cy + Math.sin(a1) * chordR;
                const x2 = cx + Math.cos(a2) * chordR;
                const y2 = cy + Math.sin(a2) * chordR;
                const pull = 0.15 + (1 - e.normDist) * 0.4;
                const cpx = cx + ((x1 + x2) / 2 - cx) * pull;
                const cpy = cy + ((y1 + y2) / 2 - cy) * pull;

                ctx.strokeStyle =
                    colorMode === 'spectrum'
                        ? getDistanceSpectrumColor(e.normDist, isDark, isDark ? 0.62 : 0.56)
                        : hexOrRgbWithAlpha(getBookColor(targetBook, isDark), isDark ? 0.65 : 0.58);
                ctx.lineWidth = Math.min(2.2, 0.8 + Math.log10(e.maxVotes + 2) * 0.6);
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.quadraticCurveTo(cpx, cpy, x2, y2);
                ctx.stroke();
            }
        }

        // 3. Draw Outer Color-Coded Book Border Ring + Chapter Tick Marks + Crisp Radial Labels
        const gapRad = 0.028;
        const usable = Math.PI * 2 - gapRad;
        const midR = innerR + ringThickness / 2;

        for (const span of layout.orderedBooks) {
            const startA = -Math.PI / 2 + gapRad / 2 + (span.orderedStart / layout.totalSlots) * usable;
            const endA =
                -Math.PI / 2 +
                gapRad / 2 +
                ((span.orderedStart + span.chapterCount) / layout.totalSlots) * usable;
            const segGap = Math.min(0.0045, (endA - startA) * 0.12);
            const isBookActive =
                hovered?.bookIdx === span.book.idx || lockedBookIdx === span.book.idx;
            const bookCol = getBookColor(span.book.idx, isDark);

            // Book border segment
            ctx.beginPath();
            ctx.arc(cx, cy, midR, startA + segGap, Math.max(startA + segGap + 0.001, endA - segGap));
            ctx.strokeStyle = isBookActive
                ? bookCol
                : hexOrRgbWithAlpha(bookCol, hasFocus ? (isDark ? 0.42 : 0.38) : isDark ? 0.88 : 0.86);
            ctx.lineWidth = isBookActive ? ringThickness + 4 : ringThickness;
            ctx.lineCap = 'butt';
            ctx.stroke();

            // Subtle chapter divider ticks on the outer border for longer books
            if (span.chapterCount >= 4 && outerR > 160) {
                const tickStep = span.chapterCount > 45 ? 5 : span.chapterCount > 15 ? 2 : 1;
                ctx.strokeStyle = isDark ? 'rgba(9, 11, 18, 0.42)' : 'rgba(248, 243, 232, 0.52)';
                ctx.lineWidth = 0.75;
                for (let c = tickStep; c < span.chapterCount; c += tickStep) {
                    const ta =
                        -Math.PI / 2 +
                        gapRad / 2 +
                        ((span.orderedStart + c) / layout.totalSlots) * usable;
                    ctx.beginPath();
                    ctx.moveTo(cx + Math.cos(ta) * (outerR - 4), cy + Math.sin(ta) * (outerR - 4));
                    ctx.lineTo(cx + Math.cos(ta) * (outerR + 1), cy + Math.sin(ta) * (outerR + 1));
                    ctx.stroke();
                }
            }

            // Book labels around the outside perimeter (show when book arc is wide enough, or when hovered/locked)
            const arcSpanPx = (endA - startA) * outerR;
            if (arcSpanPx >= 11 || isBookActive) {
                const midAngle = (startA + endA) / 2;
                const labelR = outerR + (isBookActive ? 14 : 11);
                const lx = cx + Math.cos(midAngle) * labelR;
                const ly = cy + Math.sin(midAngle) * labelR;

                ctx.save();
                ctx.translate(lx, ly);
                // Keep text right-side-up on the left half of the circle
                const normAngle = ((midAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
                const isLeftSide = normAngle > Math.PI / 2 && normAngle < (3 * Math.PI) / 2;
                ctx.rotate(isLeftSide ? midAngle + Math.PI : midAngle);
                ctx.textAlign = isLeftSide ? 'right' : 'left';
                ctx.textBaseline = 'middle';
                ctx.font = isBookActive
                    ? '800 11px Inter, system-ui, sans-serif'
                    : '600 9.5px Inter, system-ui, sans-serif';
                ctx.fillStyle = isBookActive
                    ? bookCol
                    : isDark
                        ? 'rgba(226, 232, 240, 0.78)'
                        : 'rgba(52, 41, 28, 0.78)';
                ctx.fillText(arcSpanPx > 26 || isBookActive ? span.book.name : span.book.shortName, 0, 0);
                ctx.restore();
            }
        }

        // 4. Draw Glowing Rim Target Nodes & Active Cursor Reticle when Hovering
        if (hovered) {
            // Destination endpoint pips
            for (const dot of connectedDotAngles) {
                const dx = cx + Math.cos(dot.angle) * chordR;
                const dy = cy + Math.sin(dot.angle) * chordR;
                ctx.beginPath();
                ctx.arc(dx, dy, dot.votes >= 50 ? 3.5 : 2.3, 0, Math.PI * 2);
                ctx.fillStyle = dot.color;
                ctx.fill();
            }

            // Active chapter beacon on the circular border
            const ha = slotToAngle(hovered.slotIdx);
            const hx = cx + Math.cos(ha) * midR;
            const hy = cy + Math.sin(ha) * midR;

            ctx.beginPath();
            ctx.arc(hx, hy, 8, 0, Math.PI * 2);
            ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(20, 20, 20, 0.18)';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
            ctx.fillStyle = isDark ? '#ffffff' : '#1c150c';
            ctx.fill();
        }
    }, [
        canvasSize,
        activeEdges,
        adjacencyMap,
        layout,
        isDark,
        colorMode,
        hovered,
        lockedBookIdx,
        getRingMetrics,
        slotToAngle,
    ]);

    // Convert mouse/touch coordinates to exact hovered chapter along the circular border
    const resolvePointerToChapter = useCallback(
        (clientX: number, clientY: number): HoveredChapterInfo | null => {
            const canvas = canvasRef.current;
            if (!canvas) return null;
            const rect = canvas.getBoundingClientRect();
            const x = clientX - rect.left;
            const y = clientY - rect.top;
            const { cx, cy, outerR, innerR } = getRingMetrics(rect.width, rect.height);
            const dx = x - cx;
            const dy = y - cy;
            const dist = Math.hypot(dx, dy);

            // Generous scrubbing halo zone around the border (so hovering feels effortless!)
            if (dist < innerR * 0.55 || dist > outerR + 68) {
                return null;
            }

            let angle = Math.atan2(dy, dx);
            // Map angle relative to top start (-PI/2 + gap/2)
            const gapRad = 0.028;
            const usable = Math.PI * 2 - gapRad;
            let rel = angle - (-Math.PI / 2 + gapRad / 2);
            while (rel < 0) rel += Math.PI * 2;
            while (rel >= Math.PI * 2) rel -= Math.PI * 2;
            if (rel > usable) return null;

            const slotIdx = Math.min(
                layout.totalSlots - 1,
                Math.max(0, Math.floor((rel / usable) * layout.totalSlots))
            );
            const globalIdx = layout.slotToGlobal[slotIdx];
            const info = CHAPTER_INDEX_MAP[globalIdx];
            if (!info) return null;

            const connected = adjacencyMap.get(globalIdx)?.length || 0;
            return {
                globalIdx,
                slotIdx,
                bookIdx: info.bookIdx,
                chapter: info.chapter,
                outCount: graph.chOut[globalIdx] || 0,
                inCount: graph.chIn[globalIdx] || 0,
                connectedChapters: connected,
            };
        },
        [getRingMetrics, layout, adjacencyMap, graph]
    );

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const hit = resolvePointerToChapter(e.clientX, e.clientY);
        setHovered((prev) => {
            if (!hit && !prev) return prev;
            if (hit && prev && hit.globalIdx === prev.globalIdx) return prev;
            return hit;
        });
    };

    const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
        const hit = resolvePointerToChapter(e.clientX, e.clientY);
        if (hit) {
            onSelectChapter(hit.bookIdx, hit.chapter);
        }
    };

    const hoveredBook = hovered ? ATLAS_BOOKS[hovered.bookIdx] : null;
    const lockedBook = lockedBookIdx !== null ? ATLAS_BOOKS[lockedBookIdx] : null;

    return (
        <div
            ref={containerRef}
            data-testid="atlas-radial-halo"
            className="relative w-full h-full overflow-hidden select-none flex items-center justify-center"
        >
            <canvas
                ref={canvasRef}
                onPointerMove={handlePointerMove}
                onPointerLeave={() => setHovered(null)}
                onClick={handleClick}
                className={`w-full h-full block ${hovered ? 'cursor-pointer' : 'cursor-crosshair'}`}
            />

            {/* Sleek Bottom-Left Idle Whisper Pill (Desktop/Tablet) */}
            {!hovered && (
                <div className="pointer-events-none hidden sm:flex absolute bottom-3 left-3 z-10 justify-start">
                    <div
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md border border-light-border dark:border-dark-border bg-light-surface/90 dark:bg-dark-surface/90 shadow-md text-[11px] max-w-full"
                    >
                        <Sparkles size={12} className="text-primary shrink-0" />
                        <span className="font-semibold truncate">
                            {lockedBook
                                ? `${lockedBook.name} focused · Glide rim to scrub`
                                : 'Glide rim to preview · Click to read'}
                        </span>
                        <span className="hidden lg:inline text-[10px] opacity-60 shrink-0">
                            ({activeEdges.length.toLocaleString()} links)
                        </span>
                    </div>
                </div>
            )}

            {/* Mobile Thumb-Friendly Book & Chapter Quick-Picker Bar (<640px) */}
            <div
                data-testid="atlas-halo-mobile-picker"
                className="sm:hidden absolute bottom-2 left-2 right-2 z-20 flex items-center gap-1.5 p-2 rounded-2xl border border-light-border dark:border-dark-border bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-xl shadow-xl"
            >
                <select
                    aria-label="Choose Bible Book"
                    value={mobileBookIdx}
                    onChange={(e) => {
                        const bIdx = parseInt(e.target.value, 10);
                        setMobileBookIdx(bIdx);
                        setMobileChapter(1);
                        setLockedBookIdx(bIdx);
                    }}
                    className="flex-1 min-w-0 px-2 py-1.5 rounded-xl text-xs font-bold border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary focus:outline-none"
                >
                    {layout.orderedBooks.map((s) => (
                        <option key={s.book.idx} value={s.book.idx}>
                            {s.book.name}
                        </option>
                    ))}
                </select>
                <select
                    aria-label="Choose Chapter"
                    value={mobileChapter}
                    onChange={(e) => setMobileChapter(parseInt(e.target.value, 10))}
                    className="w-16 px-2 py-1.5 rounded-xl text-xs font-bold border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary focus:outline-none"
                >
                    {Array.from(
                        { length: ATLAS_BOOKS[mobileBookIdx]?.chapters || 1 },
                        (_, idx) => idx + 1
                    ).map((ch) => (
                        <option key={ch} value={ch}>
                            Ch {ch}
                        </option>
                    ))}
                </select>
                <button
                    type="button"
                    data-testid="atlas-halo-mobile-open-btn"
                    onClick={() => onSelectChapter(mobileBookIdx, mobileChapter)}
                    className="px-3 py-1.5 rounded-xl bg-primary text-[#121212] text-xs font-black shrink-0 cursor-pointer active:scale-95"
                >
                    Read
                </button>
            </div>

            {/* Live Scrubbing Scripture Glass Card (Top-Left or Bottom-Left so it never obscures hovered rim!) */}
            {hovered && hoveredBook && (
                <div
                    data-testid="atlas-halo-hover-card"
                    className={`pointer-events-none absolute bottom-4 left-4 right-4 sm:right-auto sm:w-[360px] rounded-2xl p-4 shadow-2xl backdrop-blur-xl border transition-all ${
                        isDark
                            ? 'bg-[#0e1324]/92 border-white/15 text-white'
                            : 'bg-[#fffdf8]/95 border-amber-900/20 text-[#261c10]'
                    }`}
                >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                            <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: getBookColor(hoveredBook.idx, isDark) }}
                            />
                            <h4 className="font-black text-sm tracking-tight truncate">
                                {hoveredBook.name} {hovered.chapter}
                            </h4>
                            <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md uppercase shrink-0 ${
                                    isDark ? 'bg-white/10 text-white/70' : 'bg-amber-900/10 text-amber-900/80'
                                }`}
                            >
                                {hoveredBook.testament}
                            </span>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-500 shrink-0">
                            Click to Read <ArrowUpRight size={11} />
                        </span>
                    </div>

                    <p className="text-[11px] opacity-70 mb-2">
                        {hoveredBook.keyTheme}
                    </p>

                    <div
                        className={`text-xs font-serif leading-relaxed rounded-xl p-2.5 border mb-2.5 min-h-[46px] ${
                            isDark
                                ? 'bg-white/[0.04] border-white/10 text-white/90'
                                : 'bg-amber-50/70 border-amber-900/10 text-[#2b2013]'
                        }`}
                    >
                        {previewLoading ? (
                            <span className="opacity-50 italic">Loading verse 1...</span>
                        ) : previewVerse ? (
                            <span className="line-clamp-3">
                                <sup className="font-sans font-bold text-amber-500 mr-1">1</sup>
                                {previewVerse}
                            </span>
                        ) : (
                            <span className="opacity-55 italic flex items-center gap-1.5">
                                <BookOpen size={12} /> Click to open {hoveredBook.name} {hovered.chapter}
                            </span>
                        )}
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-bold opacity-75">
                        <span>↗ {hovered.outCount} outgoing · ↙ {hovered.inCount} incoming</span>
                        <span>{hovered.connectedChapters} chapter arcs lit</span>
                    </div>
                </div>
            )}

            {/* Quick Book Focus Filter Pill (Bottom-Right) */}
            <div className="absolute bottom-4 right-4 hidden sm:flex items-center gap-2">
                <div
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs backdrop-blur-md ${
                        isDark
                            ? 'bg-[#0e1324]/85 border-white/12 text-white/80'
                            : 'bg-[#fffdf8]/90 border-amber-900/15 text-[#2d2214]'
                    }`}
                >
                    <Filter size={12} className="text-amber-500 shrink-0" />
                    <select
                        aria-label="Highlight Book in Halo Ring"
                        value={lockedBookIdx === null ? '' : String(lockedBookIdx)}
                        onChange={(e) =>
                            setLockedBookIdx(e.target.value === '' ? null : parseInt(e.target.value, 10))
                        }
                        className={`bg-transparent text-xs font-semibold focus:outline-none cursor-pointer ${
                            isDark ? 'text-white' : 'text-[#2d2214]'
                        }`}
                    >
                        <option value="" className={isDark ? 'bg-[#0e1324]' : 'bg-white'}>
                            All Books ({layout.orderedBooks.length})
                        </option>
                        {layout.orderedBooks.map((s) => (
                            <option
                                key={s.book.idx}
                                value={String(s.book.idx)}
                                className={isDark ? 'bg-[#0e1324]' : 'bg-white'}
                            >
                                Focus: {s.book.name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>
        </div>
    );
};
