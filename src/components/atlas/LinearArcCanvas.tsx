/**
 * LinearArcCanvas — Zoomable Linear Cross-Reference Arc Diagram.
 *
 * Inspired by Oleksii Trekhleb's Bible Cross-References (https://trekhleb.dev/bible-cross-references/)
 * and Chris Harrison & Christoph Römhild's BibleViz (https://www.chrisharrison.net/index.php/visualizations/BibleViz).
 *
 * - Horizontal color-coded book & chapter spine across the bottom (Christian 66, Hebrew Tanakh, or Chronological)
 * - Sweeping luminous semicircular arcs overhead rendered at 60 FPS on HiDPI Canvas
 * - Smooth wheel zoom & click-drag pan + live mouse hover verse scrubbing + click-to-read in Threads Reader
 */
import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, ArrowUpRight, Monitor, CircleDot, LayoutGrid } from 'lucide-react';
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
import type { AtlasColorMode } from './RadialHaloCanvas';

interface LinearArcCanvasProps {
    graph: AtlasChapterGraph;
    layout: OrderedCanonLayout;
    isDark: boolean;
    colorMode: AtlasColorMode;
    otNtOnly: boolean;
    minVotes: number;
    versionId: string;
    onSelectChapter: (bookIdx: number, chapter: number) => void;
    onSwitchView?: (view: 'halo' | 'wall') => void;
}

interface HoveredArcChapter {
    globalIdx: number;
    slotIdx: number;
    bookIdx: number;
    chapter: number;
    outCount: number;
    inCount: number;
    arcCount: number;
    pointerX: number;
}

export const LinearArcCanvas: React.FC<LinearArcCanvasProps> = ({
    graph,
    layout,
    isDark,
    colorMode,
    otNtOnly,
    minVotes,
    versionId,
    onSelectChapter,
    onSwitchView,
}) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [canvasSize, setCanvasSize] = useState({ width: 960, height: 600 });
    const [allowMobilePreview, setAllowMobilePreview] = useState(false);
    const [zoom, setZoom] = useState(1);
    const [panX, setPanX] = useState(0); // normalized offset in pixels at current zoom
    const [hovered, setHovered] = useState<HoveredArcChapter | null>(null);
    const [previewVerse, setPreviewVerse] = useState('');

    const dragRef = useRef<{ active: boolean; startX: number; startPanX: number; moved: boolean }>({
        active: false,
        startX: 0,
        startPanX: 0,
        moved: false,
    });

    // Reset zoom/pan when canon order changes
    useEffect(() => {
        setZoom(1);
        setPanX(0);
    }, [layout.canonOrder, layout.includeNtInTanakh]);

    // Pre-filter active edges
    const activeEdges = useMemo(() => {
        const { globalToSlot, totalSlots } = layout;
        const list: Array<{
            chA: number;
            chB: number;
            slotA: number;
            slotB: number;
            bookA: number;
            bookB: number;
            maxVotes: number;
            normDist: number;
        }> = [];

        for (let i = 0; i < graph.edges.length; i++) {
            const [chA, chB, maxVotes] = graph.edges[i];
            if (maxVotes < minVotes) continue;
            const slotA = globalToSlot[chA];
            const slotB = globalToSlot[chB];
            if (slotA < 0 || slotB < 0) continue;

            const bookA = CHAPTER_INDEX_MAP[chA]?.bookIdx ?? 0;
            const bookB = CHAPTER_INDEX_MAP[chB]?.bookIdx ?? 0;
            if (otNtOnly && ATLAS_BOOKS[bookA].testament === ATLAS_BOOKS[bookB].testament) continue;

            const normDist = Math.abs(slotB - slotA) / Math.max(1, totalSlots - 1);
            list.push({ chA, chB, slotA, slotB, bookA, bookB, maxVotes, normDist });
        }
        return list;
    }, [graph, layout, otNtOnly, minVotes]);

    const adjacencyMap = useMemo(() => {
        const map = new Map<number, number[]>();
        for (let i = 0; i < activeEdges.length; i++) {
            const e = activeEdges[i];
            let la = map.get(e.chA);
            if (!la) { la = []; map.set(e.chA, la); }
            la.push(i);
            let lb = map.get(e.chB);
            if (!lb) { lb = []; map.set(e.chB, lb); }
            lb.push(i);
        }
        return map;
    }, [activeEdges]);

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

    // Live decrypted verse preview for hovered chapter
    useEffect(() => {
        if (!hovered) {
            setPreviewVerse('');
            return;
        }
        let cancelled = false;
        const bookName = ATLAS_BOOKS[hovered.bookIdx]?.name;
        if (!bookName) return;
        const timer = setTimeout(async () => {
            try {
                const txt = await getDecryptedVersePreview(versionId, bookName, hovered.chapter, 1);
                if (!cancelled) setPreviewVerse(txt);
            } catch {
                if (!cancelled) setPreviewVerse('');
            }
        }, 70);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [hovered?.globalIdx, versionId]);

    const clampPan = useCallback(
        (nextPan: number, nextZoom: number, viewW: number) => {
            const padX = 24;
            const usableW = Math.max(100, viewW - padX * 2);
            const totalW = usableW * nextZoom;
            const minPan = Math.min(0, usableW - totalW);
            return Math.max(minPan, Math.min(0, nextPan));
        },
        []
    );

    const slotToX = useCallback(
        (slot: number, viewW: number, curZoom: number, curPan: number) => {
            const padX = 24;
            const usableW = Math.max(100, viewW - padX * 2);
            return padX + curPan + ((slot + 0.5) / Math.max(1, layout.totalSlots)) * usableW * curZoom;
        },
        [layout.totalSlots]
    );

    // HiDPI 60 FPS Arc Renderer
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

        ctx.clearRect(0, 0, w, h);

        const baselineY = h - 78;
        const maxArcHeight = Math.max(120, baselineY - 34);
        const padX = 24;
        const usableW = Math.max(100, w - padX * 2);
        const totalSpanW = usableW * zoom;

        const hasHover = hovered !== null;
        const focusIndices = hovered ? adjacencyMap.get(hovered.globalIdx) || [] : [];
        const focusSet = new Set<number>(focusIndices);

        // 1. Background Arcs
        const baseAlpha = hasHover ? (isDark ? 0.032 : 0.04) : isDark ? 0.17 : 0.2;
        ctx.lineCap = 'round';
        for (let i = 0; i < activeEdges.length; i++) {
            if (hasHover && focusSet.has(i)) continue;
            const e = activeEdges[i];
            const x1 = padX + panX + ((e.slotA + 0.5) / layout.totalSlots) * totalSpanW;
            const x2 = padX + panX + ((e.slotB + 0.5) / layout.totalSlots) * totalSpanW;
            // Viewport cull for silky zoomed performance
            if (Math.max(x1, x2) < -20 || Math.min(x1, x2) > w + 20) continue;

            const span = Math.abs(x2 - x1);
            const midX = (x1 + x2) / 2;
            const arcH = Math.min(maxArcHeight, Math.pow(span / Math.max(1, usableW), 0.78) * maxArcHeight * 1.05);
            const alpha = Math.min(1, baseAlpha * (0.65 + Math.log10(e.maxVotes + 2) * 0.55));

            ctx.strokeStyle =
                colorMode === 'spectrum'
                    ? getDistanceSpectrumColor(e.normDist, isDark, alpha)
                    : hexOrRgbWithAlpha(getBookColor(e.bookB, isDark), alpha);
            ctx.lineWidth = e.maxVotes >= 60 ? 1.1 : 0.65;

            ctx.beginPath();
            ctx.moveTo(x1, baselineY - 4);
            ctx.quadraticCurveTo(midX, baselineY - 4 - arcH * 1.85, x2, baselineY - 4);
            ctx.stroke();
        }

        // 2. Highlighted Hover Arcs (drawn vivid on top!)
        if (hovered) {
            for (const idx of focusIndices) {
                const e = activeEdges[idx];
                const isFromA = e.chA === hovered.globalIdx;
                const targetBook = isFromA ? e.bookB : e.bookA;
                const x1 = padX + panX + ((e.slotA + 0.5) / layout.totalSlots) * totalSpanW;
                const x2 = padX + panX + ((e.slotB + 0.5) / layout.totalSlots) * totalSpanW;
                const span = Math.abs(x2 - x1);
                const midX = (x1 + x2) / 2;
                const arcH = Math.min(maxArcHeight, Math.pow(span / Math.max(1, usableW), 0.78) * maxArcHeight * 1.05);

                const col =
                    colorMode === 'spectrum'
                        ? getDistanceSpectrumColor(e.normDist, isDark, isDark ? 0.92 : 0.85)
                        : hexOrRgbWithAlpha(getBookColor(targetBook, isDark), isDark ? 0.92 : 0.86);

                ctx.strokeStyle = col;
                ctx.lineWidth = Math.min(3.2, 1.1 + Math.log10(e.maxVotes + 2) * 0.95);
                ctx.beginPath();
                ctx.moveTo(x1, baselineY - 4);
                ctx.quadraticCurveTo(midX, baselineY - 4 - arcH * 1.85, x2, baselineY - 4);
                ctx.stroke();

                // Target dot on spine
                const tx = isFromA ? x2 : x1;
                if (tx >= -10 && tx <= w + 10) {
                    ctx.beginPath();
                    ctx.arc(tx, baselineY - 4, 3, 0, Math.PI * 2);
                    ctx.fillStyle = col;
                    ctx.fill();
                }
            }
        }

        // 3. Color-Coded Horizontal Book & Chapter Spine
        const barH = 14;
        for (const span of layout.orderedBooks) {
            const xStart = padX + panX + (span.orderedStart / layout.totalSlots) * totalSpanW;
            const xEnd = padX + panX + ((span.orderedStart + span.chapterCount) / layout.totalSlots) * totalSpanW;
            if (xEnd < -10 || xStart > w + 10) continue;

            const segW = Math.max(1.5, xEnd - xStart - 1.2);
            const bookCol = getBookColor(span.book.idx, isDark);
            const isActiveBook = hovered?.bookIdx === span.book.idx;

            // Book bar segment
            ctx.fillStyle = isActiveBook
                ? bookCol
                : hexOrRgbWithAlpha(bookCol, hasHover ? (isDark ? 0.42 : 0.38) : 0.9);
            ctx.fillRect(xStart, baselineY, segW, isActiveBook ? barH + 3 : barH);

            // Chapter ticks when zoomed in enough
            const pxPerCh = segW / span.chapterCount;
            if (pxPerCh >= 4) {
                ctx.fillStyle = isDark ? 'rgba(9, 11, 18, 0.45)' : 'rgba(248, 243, 232, 0.55)';
                for (let c = 1; c < span.chapterCount; c++) {
                    const cx = xStart + c * pxPerCh;
                    ctx.fillRect(cx, baselineY, 0.8, barH);
                }
            }

            // Book label underneath
            if (segW >= 18 || isActiveBook) {
                const labelX = Math.max(padX, Math.min(w - padX, (xStart + xEnd) / 2));
                ctx.save();
                ctx.translate(labelX, baselineY + barH + 10);
                if (segW < 42 && !isActiveBook) {
                    ctx.rotate(-Math.PI / 3.2);
                    ctx.textAlign = 'right';
                } else {
                    ctx.textAlign = 'center';
                }
                ctx.textBaseline = 'top';
                ctx.font = isActiveBook
                    ? '800 10.5px Inter, system-ui, sans-serif'
                    : '600 9px Inter, system-ui, sans-serif';
                ctx.fillStyle = isActiveBook
                    ? bookCol
                    : isDark
                        ? 'rgba(226, 232, 240, 0.74)'
                        : 'rgba(54, 42, 26, 0.78)';
                ctx.fillText(segW > 46 || isActiveBook ? span.book.name : span.book.shortName, 0, 0);
                ctx.restore();
            }
        }

        // 4. Active Cursor Hairline & Beacon on Spine
        if (hovered) {
            const hx = slotToX(hovered.slotIdx, w, zoom, panX);
            ctx.save();
            ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.28)' : 'rgba(30,22,12,0.22)';
            ctx.setLineDash([3, 3]);
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(hx, 24);
            ctx.lineTo(hx, baselineY);
            ctx.stroke();
            ctx.restore();

            ctx.beginPath();
            ctx.arc(hx, baselineY - 2, 5, 0, Math.PI * 2);
            ctx.fillStyle = isDark ? '#ffffff' : '#1f160c';
            ctx.fill();
        }
    }, [canvasSize, activeEdges, adjacencyMap, layout, isDark, colorMode, hovered, zoom, panX, slotToX]);

    // Wheel zoom centered around mouse cursor
    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        const cursorX = e.clientX - rect.left;
        const padX = 24;
        const usableW = Math.max(100, rect.width - padX * 2);
        const factor = e.deltaY < 0 ? 1.24 : 0.8;
        const nextZoom = Math.max(1, Math.min(24, zoom * factor));
        const anchorRatio = (cursorX - padX - panX) / (usableW * zoom);
        const rawNextPan = cursorX - padX - anchorRatio * usableW * nextZoom;
        setZoom(nextZoom);
        setPanX(clampPan(rawNextPan, nextZoom, rect.width));
    };

    const resolveXToChapter = useCallback(
        (clientX: number): HoveredArcChapter | null => {
            const canvas = canvasRef.current;
            if (!canvas) return null;
            const rect = canvas.getBoundingClientRect();
            const x = clientX - rect.left;
            const padX = 24;
            const usableW = Math.max(100, rect.width - padX * 2);
            const ratio = (x - padX - panX) / (usableW * zoom);
            if (ratio < 0 || ratio > 1) return null;

            const slotIdx = Math.min(
                layout.totalSlots - 1,
                Math.max(0, Math.floor(ratio * layout.totalSlots))
            );
            const globalIdx = layout.slotToGlobal[slotIdx];
            const info = CHAPTER_INDEX_MAP[globalIdx];
            if (!info) return null;

            return {
                globalIdx,
                slotIdx,
                bookIdx: info.bookIdx,
                chapter: info.chapter,
                outCount: graph.chOut[globalIdx] || 0,
                inCount: graph.chIn[globalIdx] || 0,
                arcCount: adjacencyMap.get(globalIdx)?.length || 0,
                pointerX: x,
            };
        },
        [layout, zoom, panX, graph, adjacencyMap]
    );

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        dragRef.current = { active: true, startX: e.clientX, startPanX: panX, moved: false };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (dragRef.current.active && zoom > 1) {
            const dx = e.clientX - dragRef.current.startX;
            if (Math.abs(dx) > 4) dragRef.current.moved = true;
            setPanX(clampPan(dragRef.current.startPanX + dx, zoom, canvasSize.width));
            return;
        }
        const hit = resolveXToChapter(e.clientX);
        setHovered((prev) => {
            if (!hit && !prev) return prev;
            if (hit && prev && hit.globalIdx === prev.globalIdx && Math.abs(hit.pointerX - prev.pointerX) < 12) {
                return prev;
            }
            return hit;
        });
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const wasMoved = dragRef.current.moved;
        dragRef.current.active = false;
        dragRef.current.moved = false;
        if (!wasMoved) {
            const hit = resolveXToChapter(e.clientX);
            if (hit) onSelectChapter(hit.bookIdx, hit.chapter);
        }
    };

    const stepZoom = (mult: number) => {
        const nextZoom = Math.max(1, Math.min(24, zoom * mult));
        const centerX = canvasSize.width / 2;
        const padX = 24;
        const usableW = Math.max(100, canvasSize.width - padX * 2);
        const ratio = (centerX - padX - panX) / (usableW * zoom);
        const rawPan = centerX - padX - ratio * usableW * nextZoom;
        setZoom(nextZoom);
        setPanX(clampPan(rawPan, nextZoom, canvasSize.width));
    };

    const hoveredBook = hovered ? ATLAS_BOOKS[hovered.bookIdx] : null;
    const isNarrowMobile = canvasSize.width > 0 && canvasSize.width < 700;

    return (
        <div
            ref={containerRef}
            data-testid="atlas-linear-arc"
            className="relative w-full h-full overflow-hidden select-none"
        >
            {/* Honest Mobile Guidance Overlay (Wide 66-book horizontal arc works best on Tablet/Desktop!) */}
            {isNarrowMobile && !allowMobilePreview && (
                <div
                    data-testid="atlas-arc-mobile-guard"
                    className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-light-background/95 dark:bg-dark-background/95 backdrop-blur-md"
                >
                    <div className="max-w-sm w-full rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-5 text-center space-y-3.5 shadow-2xl">
                        <div className="w-11 h-11 rounded-2xl bg-primary/15 text-primary mx-auto flex items-center justify-center">
                            <Monitor size={22} />
                        </div>
                        <div className="space-y-1">
                            <h3 className="font-black text-sm">
                                Arc View Shines on Tablet &amp; Desktop
                            </h3>
                            <p className="text-xs opacity-75 leading-relaxed">
                                The 66-book linear rainbow arc spans 1,189 chapters horizontally. On phones, <strong>Halo Ring</strong> or <strong>Canon Wall</strong> gives a far cleaner, thumb-friendly experience.
                            </p>
                        </div>
                        <div className="flex items-center justify-center gap-2 pt-1">
                            {onSwitchView && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => onSwitchView('halo')}
                                        className="flex-1 py-2 px-3 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <CircleDot size={13} /> Halo Ring
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onSwitchView('wall')}
                                        className="flex-1 py-2 px-3 rounded-xl border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                                    >
                                        <LayoutGrid size={13} /> Canon Wall
                                    </button>
                                </>
                            )}
                        </div>
                        <button
                            type="button"
                            data-testid="atlas-arc-mobile-preview-btn"
                            onClick={() => setAllowMobilePreview(true)}
                            className="text-[11px] font-bold opacity-60 hover:opacity-100 underline cursor-pointer"
                        >
                            Preview Arc Anyway
                        </button>
                    </div>
                </div>
            )}

            <canvas
                ref={canvasRef}
                onWheel={handleWheel}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={() => {
                    dragRef.current.active = false;
                    setHovered(null);
                }}
                className={`w-full h-full block ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
            />

            {/* Floating Zoom Controls (Top-Right) */}
            <div
                className={`absolute top-3 right-3 flex items-center gap-1 p-1 rounded-xl border backdrop-blur-md shadow-lg ${
                    isDark
                        ? 'bg-[#0e1324]/85 border-white/12 text-white'
                        : 'bg-[#fffdf8]/90 border-amber-900/15 text-[#2d2214]'
                }`}
            >
                <button
                    type="button"
                    onClick={() => stepZoom(1.4)}
                    className="p-1.5 rounded-lg hover:bg-primary/15 transition-colors cursor-pointer"
                    title="Zoom In"
                    aria-label="Zoom In Arc View"
                >
                    <ZoomIn size={15} />
                </button>
                <span className="px-1.5 text-[10px] font-black tabular-nums opacity-75">
                    {zoom.toFixed(1)}×
                </span>
                <button
                    type="button"
                    onClick={() => stepZoom(0.7)}
                    className="p-1.5 rounded-lg hover:bg-primary/15 transition-colors cursor-pointer"
                    title="Zoom Out"
                    aria-label="Zoom Out Arc View"
                >
                    <ZoomOut size={15} />
                </button>
                {zoom > 1.05 && (
                    <button
                        type="button"
                        onClick={() => { setZoom(1); setPanX(0); }}
                        className="p-1.5 rounded-lg hover:bg-primary/15 transition-colors cursor-pointer"
                        title="Reset Zoom"
                        aria-label="Reset Arc Zoom"
                    >
                        <RotateCcw size={14} />
                    </button>
                )}
            </div>

            {/* Live Hover Scripture Card (Top-Left) */}
            {hovered && hoveredBook && (
                <div
                    data-testid="atlas-arc-hover-card"
                    className={`pointer-events-none absolute top-3 left-3 max-w-[360px] rounded-2xl p-3.5 shadow-2xl backdrop-blur-xl border ${
                        isDark
                            ? 'bg-[#0e1324]/92 border-white/15 text-white'
                            : 'bg-[#fffdf8]/95 border-amber-900/20 text-[#261c10]'
                    }`}
                >
                    <div className="flex items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                            <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: getBookColor(hoveredBook.idx, isDark) }}
                            />
                            <span className="font-black text-sm truncate">
                                {hoveredBook.name} {hovered.chapter}
                            </span>
                        </div>
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-500 shrink-0">
                            Click to Read <ArrowUpRight size={11} />
                        </span>
                    </div>
                    {previewVerse && (
                        <p className="text-xs font-serif leading-relaxed opacity-90 line-clamp-2 mb-1.5">
                            <sup className="font-sans font-bold text-amber-500 mr-1">1</sup>
                            {previewVerse}
                        </p>
                    )}
                    <p className="text-[10px] font-bold opacity-65">
                        ↗ {hovered.outCount} outgoing · ↙ {hovered.inCount} incoming · {hovered.arcCount} arcs lit
                    </p>
                </div>
            )}

            {/* Subtle Helper & Attribution Hint (Bottom-Right) */}
            <div
                className={`absolute bottom-1.5 right-3 text-[10px] opacity-65 flex items-center gap-2 ${
                    isDark ? 'text-white/75' : 'text-[#3d2f1d]'
                }`}
            >
                <span className="hidden md:inline">Scroll to zoom · Drag to pan · Click any chapter to read</span>
            </div>
        </div>
    );
};
