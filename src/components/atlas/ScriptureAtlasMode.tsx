/**
 * ScriptureAtlasMode — Full-Screen Interactive Scripture Atlas & Free Reading Sandbox (z-[150]).
 *
 * Combines:
 *  - Macro Views: Radial Halo Ring (circular border + live verse scrubbing) · Linear Arc View · Canonical Wall
 *  - Canon Orders: Christian (66) · Hebrew Tanakh (Torah / Nevi'im / Ketuvim) · Chronological
 *  - Micro View: Interactive Threads Reader with color-coded 66-book ribbons, Back/Forward history,
 *    draggable MiniNoteModal, StrongsModal, BibleModal, and 2-Layer Context Drawer
 *  - Adaptive Dark Cosmic Astrolabe & Light Illuminated Manuscript themes
 *
 * Credits:
 *  Arc & Thread visualizations inspired by Oleksii Trekhleb's Bible Cross-References
 *  (https://trekhleb.dev/bible-cross-references/?t=kjv), itself inspired by Chris Harrison &
 *  Christoph Römhild's BibleViz (https://www.chrisharrison.net/index.php/visualizations/BibleViz).
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
    X,
    Compass,
    CircleDot,
    Activity,
    LayoutGrid,
    BookOpen,
    Sun,
    Moon,
    Info,
    SlidersHorizontal,
    ExternalLink,
    Loader2,
    Palette,
} from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { useBibleStore } from '@/stores/bibleStore';
import { type CanonOrder } from '@/lib/atlas/atlasCanonData';
import {
    loadAtlasChapterGraph,
    buildOrderedCanonLayout,
    type AtlasChapterGraph,
} from '@/lib/atlas/atlasDataService';
import { RadialHaloCanvas, type AtlasColorMode } from './RadialHaloCanvas';
import { LinearArcCanvas } from './LinearArcCanvas';
import { CanonicalWallView } from './CanonicalWallView';
import { ThreadsReaderView } from './ThreadsReaderView';
import { MiniNoteModal, type MiniNoteVerseContext } from './MiniNoteModal';
import { AtlasContextDrawer } from './AtlasContextDrawer';

type MacroView = 'halo' | 'arc' | 'wall';

interface ReadingTrailItem {
    bookIdx: number;
    chapter: number;
    verse?: number | null;
}

export const ScriptureAtlasMode: React.FC = () => {
    const { isScriptureAtlasOpen, closeScriptureAtlas, theme, toggleTheme } = useUIStore();
    const { mainVersion } = useBibleStore();

    const isDark = theme === 'dark';

    const [graph, setGraph] = useState<AtlasChapterGraph | null>(null);
    const [loadingGraph, setLoadingGraph] = useState(false);
    const [graphError, setGraphError] = useState<string | null>(null);

    // Exploration controls
    const [macroView, setMacroView] = useState<MacroView>('halo');
    const [canonOrder, setCanonOrder] = useState<CanonOrder>('christian');
    const [includeNtInTanakh, setIncludeNtInTanakh] = useState(false);
    const [colorMode, setColorMode] = useState<AtlasColorMode>('genre');
    const [otNtOnly, setOtNtOnly] = useState(false);
    const [minVotes, setMinVotes] = useState<number>(18); // Balanced cosmic clarity by default
    const [atlasVersion, setAtlasVersion] = useState<string>(mainVersion || 'kjv');

    // Active reading view + Browser-style Back/Forward Trail
    const [trail, setTrail] = useState<ReadingTrailItem[]>([]);
    const [trailIndex, setTrailIndex] = useState<number>(-1);
    const [isReadingMode, setIsReadingMode] = useState(false);

    // Floating Modals & Drawers
    const [isMiniNoteOpen, setIsMiniNoteOpen] = useState(false);
    const [miniNoteContext, setMiniNoteContext] = useState<MiniNoteVerseContext | null>(null);
    const [isContextOpen, setIsContextOpen] = useState(false);
    const [showCreditsModal, setShowCreditsModal] = useState(false);

    // Keep version synced initially
    useEffect(() => {
        if (mainVersion) setAtlasVersion(mainVersion);
    }, [mainVersion]);

    // Load pre-indexed chapter graph once when opened (<30ms!)
    useEffect(() => {
        if (!isScriptureAtlasOpen || graph) return;
        let cancelled = false;
        setLoadingGraph(true);
        setGraphError(null);
        loadAtlasChapterGraph()
            .then((data) => {
                if (!cancelled) {
                    setGraph(data);
                    setLoadingGraph(false);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setGraphError(err instanceof Error ? err.message : 'Failed to load Scripture Atlas');
                    setLoadingGraph(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [isScriptureAtlasOpen, graph]);

    // Escape key closes credits popover or context drawer cleanly
    useEffect(() => {
        if (!isScriptureAtlasOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (showCreditsModal) setShowCreditsModal(false);
                else if (isContextOpen) setIsContextOpen(false);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isScriptureAtlasOpen, showCreditsModal, isContextOpen]);

    const layout = useMemo(
        () => buildOrderedCanonLayout(canonOrder, includeNtInTanakh),
        [canonOrder, includeNtInTanakh]
    );

    if (!isScriptureAtlasOpen) return null;

    const currentPassage = trailIndex >= 0 ? trail[trailIndex] : null;

    const handleOpenPassage = (bookIdx: number, chapter: number, verse?: number | null) => {
        const nextItem: ReadingTrailItem = { bookIdx, chapter, verse: verse ?? 1 };
        const sliced = trail.slice(0, trailIndex + 1);
        const last = sliced[sliced.length - 1];
        if (last && last.bookIdx === bookIdx && last.chapter === chapter && last.verse === nextItem.verse) {
            setIsReadingMode(true);
            return;
        }
        const updated = [...sliced, nextItem];
        setTrail(updated);
        setTrailIndex(updated.length - 1);
        setIsReadingMode(true);
    };

    const handleHistoryBack = () => {
        if (trailIndex > 0) {
            setTrailIndex(trailIndex - 1);
            setIsReadingMode(true);
        } else {
            // Stepping back past the first chapter returns cleanly to the visual Atlas!
            setIsReadingMode(false);
        }
    };

    const handleHistoryForward = () => {
        if (trailIndex < trail.length - 1) {
            setTrailIndex(trailIndex + 1);
            setIsReadingMode(true);
        }
    };

    return (
        <div
            data-testid="scripture-atlas-mode"
            className={`fixed inset-0 z-[150] flex flex-col overflow-hidden transition-colors duration-300 ${
                isDark
                    ? 'bg-[#090b12] text-slate-100'
                    : 'bg-[#f8f3e8] text-[#241a0e]'
            }`}
        >
            {/* TOP GALLERY HEADER */}
            <header
                className={`px-3 sm:px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 backdrop-blur-xl z-20 ${
                    isDark
                        ? 'bg-[#0b0f1c]/90 border-white/10'
                        : 'bg-[#fcf8ef]/92 border-amber-900/15'
                }`}
            >
                {/* Left: Brand & View Switcher */}
                <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                            <Compass size={17} />
                        </div>
                        <div className="leading-tight">
                            <div className="flex items-center gap-1.5">
                                <span className="font-black text-sm tracking-tight">Scripture Atlas</span>
                                <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-500 border border-amber-500/30">
                                    Lab
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Macro View Tabs */}
                    <div
                        className={`flex items-center gap-0.5 p-1 rounded-xl border ${
                            isDark ? 'bg-white/[0.04] border-white/10' : 'bg-amber-900/[0.05] border-amber-900/12'
                        }`}
                    >
                        {([
                            { id: 'halo', label: 'Halo Ring', icon: CircleDot },
                            { id: 'arc', label: 'Arc View', icon: Activity },
                            { id: 'wall', label: 'Canon Wall', icon: LayoutGrid },
                        ] as const).map((tab) => {
                            const Icon = tab.icon;
                            const active = !isReadingMode && macroView === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    data-testid={`atlas-view-${tab.id}`}
                                    onClick={() => {
                                        setMacroView(tab.id);
                                        setIsReadingMode(false);
                                    }}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                        active
                                            ? isDark
                                                ? 'bg-amber-400 text-[#121212] shadow-sm'
                                                : 'bg-amber-700 text-white shadow-sm'
                                            : 'opacity-70 hover:opacity-100'
                                    }`}
                                >
                                    <Icon size={13} />
                                    <span className="hidden sm:inline">{tab.label}</span>
                                </button>
                            );
                        })}

                        {currentPassage && (
                            <button
                                type="button"
                                data-testid="atlas-view-reader"
                                onClick={() => setIsReadingMode(true)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                                    isReadingMode
                                        ? isDark
                                            ? 'bg-amber-400 text-[#121212] shadow-sm'
                                            : 'bg-amber-700 text-white shadow-sm'
                                        : 'opacity-70 hover:opacity-100'
                                }`}
                            >
                                <BookOpen size={13} />
                                <span className="hidden sm:inline">Threads</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Center: Canonical Structure Selector (Christian / Tanakh / Chronological) */}
                <div className="flex items-center gap-1.5 flex-wrap">
                    <div
                        className={`flex items-center gap-0.5 p-1 rounded-xl border ${
                            isDark ? 'bg-white/[0.04] border-white/10' : 'bg-amber-900/[0.05] border-amber-900/12'
                        }`}
                    >
                        {([
                            { id: 'christian', label: 'Christian (66)' },
                            { id: 'tanakh', label: 'Tanakh' },
                            { id: 'chronological', label: 'Chronological' },
                        ] as const).map((ord) => (
                            <button
                                key={ord.id}
                                type="button"
                                data-testid={`atlas-canon-${ord.id}`}
                                onClick={() => setCanonOrder(ord.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                    canonOrder === ord.id
                                        ? isDark
                                            ? 'bg-white/15 text-white'
                                            : 'bg-white text-[#241a0e] shadow-xs'
                                        : 'opacity-60 hover:opacity-100'
                                }`}
                            >
                                {ord.label}
                            </button>
                        ))}
                    </div>

                    {canonOrder === 'tanakh' && (
                        <button
                            type="button"
                            data-testid="atlas-tanakh-nt-toggle"
                            onClick={() => setIncludeNtInTanakh(!includeNtInTanakh)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                                includeNtInTanakh
                                    ? 'bg-rose-500/20 text-rose-400 border-rose-500/35'
                                    : isDark
                                        ? 'border-white/12 text-white/65 hover:text-white'
                                        : 'border-amber-900/15 text-black/65 hover:text-black'
                            }`}
                            title="Toggle New Testament alongside Hebrew Tanakh order"
                        >
                            {includeNtInTanakh ? 'Tanakh + NT' : 'OT Only'}
                        </button>
                    )}
                </div>

                {/* Right: Theme, Credits Info & Exit */}
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        data-testid="atlas-credits-btn"
                        onClick={() => setShowCreditsModal(!showCreditsModal)}
                        className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                            isDark ? 'border-white/12 hover:bg-white/10' : 'border-amber-900/15 hover:bg-amber-900/10'
                        }`}
                        title="Inspirations & Data Attributions"
                        aria-label="Inspirations and Credits"
                    >
                        <Info size={15} />
                    </button>
                    <button
                        type="button"
                        data-testid="atlas-theme-toggle"
                        onClick={toggleTheme}
                        className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                            isDark ? 'border-white/12 hover:bg-white/10' : 'border-amber-900/15 hover:bg-amber-900/10'
                        }`}
                        title={isDark ? 'Switch to Light Illuminated Manuscript' : 'Switch to Dark Cosmic Astrolabe'}
                        aria-label="Toggle Atlas Theme"
                    >
                        {isDark ? <Sun size={15} className="text-amber-300" /> : <Moon size={15} />}
                    </button>
                    <button
                        type="button"
                        data-testid="atlas-exit-btn"
                        onClick={closeScriptureAtlas}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                            isDark
                                ? 'bg-white/10 hover:bg-white/15 border-white/12 text-white'
                                : 'bg-amber-900/10 hover:bg-amber-900/15 border-amber-900/15 text-[#241a0e]'
                        }`}
                    >
                        <X size={14} />
                        <span className="hidden sm:inline">Exit</span>
                    </button>
                </div>
            </header>

            {/* SUB-BAR FOR MACRO GRAPH CONTROLS (Color Mode, OT↔NT Echoes, Clarity Slider) */}
            {!isReadingMode && macroView !== 'wall' && (
                <div
                    className={`px-4 py-1.5 border-b flex flex-wrap items-center justify-between gap-3 text-xs shrink-0 ${
                        isDark
                            ? 'bg-white/[0.02] border-white/8 text-white/80'
                            : 'bg-amber-900/[0.025] border-amber-900/10 text-[#332615]'
                    }`}
                >
                    <div className="flex items-center gap-2 flex-wrap">
                        {/* Line Coloring Toggle: Book/Genre vs Classic Rainbow Distance */}
                        <button
                            type="button"
                            data-testid="atlas-color-mode-btn"
                            onClick={() => setColorMode(colorMode === 'genre' ? 'spectrum' : 'genre')}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                                isDark
                                    ? 'bg-white/5 border-white/12 hover:bg-white/10'
                                    : 'bg-white border-amber-900/15 hover:bg-amber-50'
                            }`}
                        >
                            <Palette size={12} className="text-amber-500" />
                            <span>Lines: {colorMode === 'genre' ? 'Book / Genre' : 'Distance Rainbow'}</span>
                        </button>

                        {/* OT <-> NT Cross-Testament Echo Filter */}
                        {!(canonOrder === 'tanakh' && !includeNtInTanakh) && (
                            <button
                                type="button"
                                data-testid="atlas-otnt-filter-btn"
                                onClick={() => setOtNtOnly(!otNtOnly)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                                    otNtOnly
                                        ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                                        : isDark
                                            ? 'bg-white/5 border-white/12 hover:bg-white/10'
                                            : 'bg-white border-amber-900/15 hover:bg-amber-50'
                                }`}
                            >
                                {otNtOnly ? '✓ OT ↔ NT Echoes Only' : 'OT ↔ NT Echoes'}
                            </button>
                        )}
                    </div>

                    {/* Clarity / Vote Weight Slider */}
                    <div className="flex items-center gap-2">
                        <SlidersHorizontal size={12} className="opacity-65 shrink-0" />
                        <span className="text-[11px] font-semibold opacity-70">Clarity:</span>
                        <input
                            type="range"
                            aria-label="Cross-reference vote strength filter"
                            min={4}
                            max={80}
                            step={2}
                            value={minVotes}
                            onChange={(e) => setMinVotes(parseInt(e.target.value, 10))}
                            className="w-24 sm:w-32 accent-amber-500 cursor-pointer"
                        />
                        <span className="text-[10px] font-mono opacity-65 w-14">
                            ≥{minVotes} votes
                        </span>
                    </div>
                </div>
            )}

            {/* MAIN CANVAS / READER STAGE */}
            <div className="flex-1 min-h-0 relative overflow-hidden">
                {loadingGraph ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3">
                        <Loader2 size={28} className="animate-spin text-amber-500" />
                        <p className="text-xs font-bold opacity-70">
                            Mapping 310,231 scriptural cross-references across 1,189 chapters...
                        </p>
                    </div>
                ) : graphError || !graph ? (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
                        <p className="text-sm font-bold text-red-400">{graphError || 'Unable to load Atlas graph'}</p>
                    </div>
                ) : isReadingMode && currentPassage ? (
                    <ThreadsReaderView
                        bookIdx={currentPassage.bookIdx}
                        chapter={currentPassage.chapter}
                        highlightVerse={currentPassage.verse}
                        layout={layout}
                        isDark={isDark}
                        versionId={atlasVersion}
                        onChangeVersion={setAtlasVersion}
                        canGoBack={trailIndex >= 0}
                        canGoForward={trailIndex < trail.length - 1}
                        onGoBack={handleHistoryBack}
                        onGoForward={handleHistoryForward}
                        onReturnToAtlas={() => setIsReadingMode(false)}
                        onNavigateToPassage={handleOpenPassage}
                        onOpenMiniNote={(ctx) => {
                            setMiniNoteContext(ctx);
                            setIsMiniNoteOpen(true);
                        }}
                        onOpenContextDrawer={() => setIsContextOpen(true)}
                    />
                ) : macroView === 'halo' ? (
                    <RadialHaloCanvas
                        graph={graph}
                        layout={layout}
                        isDark={isDark}
                        colorMode={colorMode}
                        otNtOnly={otNtOnly}
                        minVotes={minVotes}
                        versionId={atlasVersion}
                        onSelectChapter={(bIdx, ch) => handleOpenPassage(bIdx, ch, 1)}
                    />
                ) : macroView === 'arc' ? (
                    <LinearArcCanvas
                        graph={graph}
                        layout={layout}
                        isDark={isDark}
                        colorMode={colorMode}
                        otNtOnly={otNtOnly}
                        minVotes={minVotes}
                        versionId={atlasVersion}
                        onSelectChapter={(bIdx, ch) => handleOpenPassage(bIdx, ch, 1)}
                    />
                ) : (
                    <CanonicalWallView
                        graph={graph}
                        layout={layout}
                        isDark={isDark}
                        onSelectChapter={(bIdx, ch) => handleOpenPassage(bIdx, ch, 1)}
                    />
                )}
            </div>

            {/* RESPECTFUL ATTRIBUTION FOOTER (ALWAYS CLEARLY CREDITING TREKHLEB & HARRISON/RÖMHILD!) */}
            {!isReadingMode && (
                <footer
                    data-testid="atlas-attribution-footer"
                    className={`px-4 py-1.5 border-t text-[10px] flex flex-wrap items-center justify-between gap-2 shrink-0 ${
                        isDark
                            ? 'bg-[#0b0f1c]/95 border-white/10 text-white/60'
                            : 'bg-[#fcf8ef]/95 border-amber-900/12 text-[#4a3923]/75'
                    }`}
                >
                    <span>
                        Arc &amp; Thread visualizations inspired by{' '}
                        <a
                            href="https://trekhleb.dev/bible-cross-references/?t=kjv"
                            target="_blank"
                            rel="noreferrer"
                            className="underline hover:text-amber-500 font-semibold"
                        >
                            Oleksii Trekhleb (Bible Cross-References)
                        </a>
                        , inspired by{' '}
                        <a
                            href="https://www.chrisharrison.net/index.php/visualizations/BibleViz"
                            target="_blank"
                            rel="noreferrer"
                            className="underline hover:text-amber-500 font-semibold"
                        >
                            Chris Harrison &amp; Christoph Römhild (BibleViz)
                        </a>
                        .
                    </span>
                    <span className="opacity-75">
                        100% Offline · Treasury of Scripture Knowledge &amp; OpenBible.info Cross-References
                    </span>
                </footer>
            )}

            {/* CREDITS & INSPIRATION POPOVER MODAL */}
            {showCreditsModal && (
                <div
                    data-testid="atlas-credits-modal"
                    onClick={() => setShowCreditsModal(false)}
                    className="fixed inset-0 z-[180] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl space-y-3.5 ${
                            isDark
                                ? 'bg-[#11172b] border-white/15 text-white'
                                : 'bg-[#fffdf8] border-amber-900/20 text-[#241a0e]'
                        }`}
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="font-black text-sm tracking-tight">About Scripture Atlas &amp; Credits</h3>
                            <button
                                type="button"
                                onClick={() => setShowCreditsModal(false)}
                                className="p-1 rounded-full hover:bg-current/10 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <p className="text-xs leading-relaxed opacity-85">
                            Parchments&apos; experimental <strong>Scripture Atlas</strong> combines a custom 60 FPS Radial Halo Ring, Canonical Library Wall, and interactive Arc &amp; Thread views over your offline Treasury of Scripture Knowledge cross-reference dataset ({graph?.totalVerseLinks.toLocaleString() || '310,231'} weighted links).
                        </p>
                        <div
                            className={`rounded-xl p-3.5 border space-y-2 text-xs ${
                                isDark ? 'bg-white/[0.04] border-white/10' : 'bg-amber-50/70 border-amber-900/12'
                            }`}
                        >
                            <p className="font-bold text-[11px] uppercase tracking-wider text-amber-500">
                                Visual Inspirations &amp; Acknowledgments
                            </p>
                            <p className="leading-relaxed">
                                The <strong>Arc View</strong> and <strong>Threads View</strong> were inspired by{' '}
                                <a
                                    href="https://trekhleb.dev/bible-cross-references/?t=kjv"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="underline font-bold text-amber-500 inline-flex items-center gap-0.5"
                                >
                                    Oleksii Trekhleb&apos;s Bible Cross-References <ExternalLink size={10} />
                                </a>
                                , who was in turn inspired by the landmark{' '}
                                <a
                                    href="https://www.chrisharrison.net/index.php/visualizations/BibleViz"
                                    target="_blank"
                                    rel="noreferrer"
                                    className="underline font-bold text-amber-500 inline-flex items-center gap-0.5"
                                >
                                    BibleViz project by Chris Harrison &amp; Christoph Römhild <ExternalLink size={10} />
                                </a>
                                .
                            </p>
                        </div>
                        <p className="text-[11px] opacity-65 leading-relaxed">
                            Built 100% inside Parchments using your offline encrypted Bible library, STEPBible Strong&apos;s Lexicon (CC BY 4.0), and optional Wikimedia Commons historical context.
                        </p>
                    </div>
                </div>
            )}

            {/* Floating Draggable Mini Note Modal (z-[175]) */}
            <MiniNoteModal
                isOpen={isMiniNoteOpen}
                onClose={() => setIsMiniNoteOpen(false)}
                contextVerse={miniNoteContext}
            />

            {/* 2-Layer Historical & Reference Context Drawer (z-[165]) */}
            {currentPassage && (
                <AtlasContextDrawer
                    isOpen={isContextOpen}
                    onClose={() => setIsContextOpen(false)}
                    bookIdx={currentPassage.bookIdx}
                    chapter={currentPassage.chapter}
                    isDark={isDark}
                />
            )}
        </div>
    );
};
