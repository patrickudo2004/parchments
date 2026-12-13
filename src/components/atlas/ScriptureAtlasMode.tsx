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
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    X,
    Compass,
    CircleDot,
    Activity,
    LayoutGrid,
    Map as MapIcon,
    Ruler,
    GitBranch,
    Calendar,
    Sparkles,
    Search,
    BookOpen,
    Sun,
    Moon,
    Info,
    SlidersHorizontal,
    ExternalLink,
    Loader2,
    Palette,
    Check,
} from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { useBibleStore } from '@/stores/bibleStore';
import { SANCTUARY_THEMES, type SanctuaryThemeId } from '@/lib/theme/sanctuaryThemes';
import { type AtlasNoteSnippet } from '@/lib/atlas/atlasNoteBridge';
import { type CanonOrder, ATLAS_BOOKS } from '@/lib/atlas/atlasCanonData';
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
import type { AtlasQuickSearchAction } from './AtlasQuickSearch';
import type { StudyVaultSubTab } from './BiblicalStudyVaultStudio';

const AtlasQuickSearch = lazy(() => import('./AtlasQuickSearch'));
const BibleMapStudio = lazy(() => import('./BibleMapStudio'));
const BiblicalScaleStudio = lazy(() => import('./BiblicalScaleStudio'));
const BiblicalLineageStudio = lazy(() => import('./BiblicalLineageStudio'));
const BiblicalTimelineCalendarStudio = lazy(() => import('./BiblicalTimelineCalendarStudio'));
const BiblicalStudyVaultStudio = lazy(() => import('./BiblicalStudyVaultStudio'));

type MacroView = 'halo' | 'arc' | 'wall' | 'map' | 'scale' | 'lineage' | 'calendar' | 'vault';

interface ReadingTrailItem {
    bookIdx: number;
    chapter: number;
    verse?: number | null;
}

export const ScriptureAtlasMode: React.FC = () => {
    const {
        isScriptureAtlasOpen,
        closeScriptureAtlas,
        atlasInitialPassage,
        clearAtlasInitialPassage,
        theme,
        themeVariant,
        setThemeVariant,
    } = useUIStore();
    const { mainVersion } = useBibleStore();

    const isDark = theme === 'dark';
    const [showThemeMenu, setShowThemeMenu] = useState(false);
    const [showStrengthTooltip, setShowStrengthTooltip] = useState(false);
    const themeMenuRef = useRef<HTMLDivElement | null>(null);
    const strengthTooltipRef = useRef<HTMLDivElement | null>(null);
    const [incomingNoteSnippet, setIncomingNoteSnippet] = useState<AtlasNoteSnippet | null>(null);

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

    // Deep-link states for specialized wings
    const [mapInitialJourneyId, setMapInitialJourneyId] = useState<string | null>(null);
    const [mapInitialBattleId, setMapInitialBattleId] = useState<string | null>(null);
    const [mapInitialPlaceId, setMapInitialPlaceId] = useState<string | null>(null);
    const [scaleInitialTab, setScaleInitialTab] = useState<'blueprints' | 'converter' | 'treasury' | undefined>(undefined);
    const [scaleInitialStructureId, setScaleInitialStructureId] = useState<string | null>(null);
    const [lineageInitialTab, setLineageInitialTab] = useState<'lifespans' | 'trees' | 'kings' | undefined>(undefined);
    const [lineageInitialTreeId, setLineageInitialTreeId] = useState<string | null>(null);
    const [calendarInitialTab, setCalendarInitialTab] = useState<'live' | 'timeline' | 'feasts' | undefined>(undefined);
    const [calendarInitialItemId, setCalendarInitialItemId] = useState<string | null>(null);
    const [vaultInitialSubTab, setVaultInitialSubTab] = useState<StudyVaultSubTab>('names');
    const [deepLinkNonce, setDeepLinkNonce] = useState(0);
    const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);

    const handleSendSnippetToNote = (snippet: AtlasNoteSnippet) => {
        setIncomingNoteSnippet(snippet);
        setIsMiniNoteOpen(true);
    };

    const handleJumpToMap = (opts: { journeyId?: string; battleId?: string; placeId?: string }) => {
        setMapInitialJourneyId(opts.journeyId || null);
        setMapInitialBattleId(opts.battleId || null);
        setMapInitialPlaceId(opts.placeId || null);
        setDeepLinkNonce((n) => n + 1);
        setIsReadingMode(false);
        setMacroView('map');
    };

    const handleQuickSearchAction = (action: AtlasQuickSearchAction) => {
        if (action.kind === 'passage') {
            handleOpenPassage(action.bookIdx, action.chapter, action.verse ?? 1);
        } else if (action.kind === 'map') {
            handleJumpToMap({ journeyId: action.journeyId, battleId: action.battleId, placeId: action.placeId });
        } else if (action.kind === 'scale') {
            setScaleInitialTab(action.tab || 'blueprints');
            setScaleInitialStructureId(action.structureId || null);
            setDeepLinkNonce((n) => n + 1);
            setIsReadingMode(false);
            setMacroView('scale');
        } else if (action.kind === 'lineage') {
            setLineageInitialTab(action.tab || 'lifespans');
            setLineageInitialTreeId(action.treeId || null);
            setDeepLinkNonce((n) => n + 1);
            setIsReadingMode(false);
            setMacroView('lineage');
        } else if (action.kind === 'calendar') {
            setCalendarInitialTab(action.tab || 'live');
            setCalendarInitialItemId(action.itemId || null);
            setDeepLinkNonce((n) => n + 1);
            setIsReadingMode(false);
            setMacroView('calendar');
        } else if (action.kind === 'vault') {
            setVaultInitialSubTab(action.subTab);
            setDeepLinkNonce((n) => n + 1);
            setIsReadingMode(false);
            setMacroView('vault');
        }
    };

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

    // Escape, Click-Outside & Ctrl+K inside Atlas
    useEffect(() => {
        if (!isScriptureAtlasOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setIsQuickSearchOpen((v) => !v);
            } else if (e.key === 'Escape') {
                if (showThemeMenu) setShowThemeMenu(false);
                else if (showStrengthTooltip) setShowStrengthTooltip(false);
                else if (isQuickSearchOpen) setIsQuickSearchOpen(false);
                else if (showCreditsModal) setShowCreditsModal(false);
                else if (isContextOpen) setIsContextOpen(false);
            }
        };
        const onPointerDown = (e: MouseEvent) => {
            const target = e.target as Node;
            if (showThemeMenu && themeMenuRef.current && !themeMenuRef.current.contains(target)) {
                setShowThemeMenu(false);
            }
            if (showStrengthTooltip && strengthTooltipRef.current && !strengthTooltipRef.current.contains(target)) {
                setShowStrengthTooltip(false);
            }
        };
        window.addEventListener('keydown', onKey);
        document.addEventListener('mousedown', onPointerDown);
        return () => {
            window.removeEventListener('keydown', onKey);
            document.removeEventListener('mousedown', onPointerDown);
        };
    }, [isScriptureAtlasOpen, isQuickSearchOpen, showCreditsModal, isContextOpen, showThemeMenu, showStrengthTooltip]);

    // Auto-jump to an incoming passage when launched via "Open in Atlas" from Mini Mode / Sermon Notes
    useEffect(() => {
        if (!isScriptureAtlasOpen || !graph || !atlasInitialPassage) return;
        const targetBookLower = atlasInitialPassage.book.toLowerCase();
        const foundBook = ATLAS_BOOKS.find(
            (b) => b.name.toLowerCase() === targetBookLower || b.shortName.toLowerCase() === targetBookLower
        );
        if (foundBook) {
            const nextItem: ReadingTrailItem = {
                bookIdx: foundBook.idx,
                chapter: atlasInitialPassage.chapter,
                verse: atlasInitialPassage.verse ?? 1,
            };
            setTrail([nextItem]);
            setTrailIndex(0);
            setIsReadingMode(true);
        }
        clearAtlasInitialPassage();
    }, [isScriptureAtlasOpen, graph, atlasInitialPassage, clearAtlasInitialPassage]);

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
            className="fixed inset-0 z-[150] flex flex-col overflow-hidden transition-colors duration-300 bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary"
        >
            {/* TOP GALLERY HEADER */}
            <header
                className="px-3 sm:px-5 py-2.5 border-b border-light-border dark:border-dark-border bg-light-surface/95 dark:bg-dark-surface/95 flex flex-wrap items-center justify-between gap-2 shrink-0 backdrop-blur-xl z-40 max-w-full overflow-x-clip"
            >
                {/* Left: Brand & View Switcher */}
                <div className="flex items-center gap-2.5 flex-wrap min-w-0 max-w-full">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
                            <Compass size={17} />
                        </div>
                        <div className="leading-tight">
                            <div className="flex items-center gap-1.5">
                                <span className="font-black text-sm tracking-tight">Scripture Atlas</span>
                            </div>
                        </div>
                    </div>

                    {/* Macro View Tabs (Horizontally scrollable on narrow screens so header never overflows!) */}
                    <div
                        className="flex items-center gap-0.5 p-1 rounded-xl border border-light-border dark:border-dark-border bg-light-background/80 dark:bg-dark-background/80 max-w-full overflow-x-auto no-scrollbar"
                    >
                        {([
                            { id: 'halo', label: 'Halo', icon: CircleDot },
                            { id: 'arc', label: 'Arc', icon: Activity },
                            { id: 'wall', label: 'Canon', icon: LayoutGrid },
                            { id: 'map', label: 'Map', icon: MapIcon },
                            { id: 'scale', label: 'Scale', icon: Ruler },
                            { id: 'lineage', label: 'Lineages', icon: GitBranch },
                            { id: 'calendar', label: 'Calendar', icon: Calendar },
                            { id: 'vault', label: 'Vault', icon: Sparkles },
                        ] as const).map((tab) => {
                            const Icon = tab.icon;
                            const active = !isReadingMode && macroView === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    data-testid={`atlas-view-${tab.id}`}
                                    aria-label={tab.label}
                                    title={tab.label}
                                    onClick={() => {
                                        if (tab.id === 'map') {
                                            setMapInitialJourneyId(null);
                                            setMapInitialBattleId(null);
                                            setMapInitialPlaceId(null);
                                        }
                                        setMacroView(tab.id);
                                        setIsReadingMode(false);
                                    }}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                                        active
                                            ? isDark
                                                ? 'bg-amber-400 text-[#121212] shadow-sm'
                                                : 'bg-amber-700 text-white shadow-sm'
                                            : 'opacity-70 hover:opacity-100'
                                    }`}
                                >
                                    <Icon size={13} />
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}

                        {currentPassage && (
                            <button
                                type="button"
                                data-testid="atlas-view-reader"
                                aria-label="Threads Reader"
                                title="Threads Reader"
                                onClick={() => setIsReadingMode(true)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                                    isReadingMode
                                        ? isDark
                                            ? 'bg-amber-400 text-[#121212] shadow-sm'
                                            : 'bg-amber-700 text-white shadow-sm'
                                        : 'opacity-70 hover:opacity-100'
                                }`}
                            >
                                <BookOpen size={13} />
                                <span>Threads</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* Center: Canonical Structure Selector (only shown on cross-reference macro views) */}
                {(isReadingMode || macroView === 'halo' || macroView === 'arc' || macroView === 'wall') && (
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
                )}

                {/* Right: Unified Search, Credits Info, 6-Theme Picker & Exit */}
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        data-testid="atlas-quick-search-btn"
                        onClick={() => setIsQuickSearchOpen(true)}
                        className="px-2.5 py-1.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background hover:border-primary/50 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Unified Atlas Quick-Jump Search (Ctrl+K)"
                    >
                        <Search size={14} className="text-primary" />
                        <span className="hidden md:inline">Search Atlas</span>
                    </button>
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
                    {/* 6-Theme Sanctuary Picker Dropdown */}
                    <div ref={themeMenuRef} className="relative">
                        <button
                            type="button"
                            data-testid="atlas-theme-toggle"
                            onClick={() => setShowThemeMenu((prev) => !prev)}
                            className="p-2 rounded-xl border border-light-border dark:border-dark-border hover:bg-light-background dark:hover:bg-dark-background transition-colors cursor-pointer"
                            title="Switch Sanctuary Theme (6 Themes)"
                            aria-label="Switch Sanctuary Theme"
                        >
                            {isDark ? <Sun size={15} className="text-amber-400" /> : <Moon size={15} />}
                        </button>
                        {showThemeMenu && (
                            <div
                                data-testid="atlas-theme-menu"
                                className="absolute right-0 top-11 w-56 rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface shadow-2xl p-2 z-50 space-y-1"
                            >
                                <p className="px-2 py-1 text-[10px] font-black uppercase tracking-widest opacity-60">
                                    Sanctuary Themes
                                </p>
                                {SANCTUARY_THEMES.map((t) => {
                                    const active = themeVariant === t.id;
                                    return (
                                        <button
                                            key={t.id}
                                            type="button"
                                            data-testid={`atlas-theme-opt-${t.id}`}
                                            onClick={() => {
                                                setThemeVariant(t.id as SanctuaryThemeId);
                                                setShowThemeMenu(false);
                                            }}
                                            className={`w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                                                active
                                                    ? 'bg-primary/15 text-primary font-bold'
                                                    : 'hover:bg-light-background dark:hover:bg-dark-background'
                                            }`}
                                        >
                                            <span
                                                className="w-5 h-5 rounded-full border border-black/15 dark:border-white/20 shrink-0 flex items-center justify-center"
                                                style={{ backgroundColor: t.bgHex }}
                                            >
                                                <span
                                                    className="w-2 h-2 rounded-full"
                                                    style={{ backgroundColor: t.accentHex }}
                                                />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <span className="block truncate leading-tight">{t.name}</span>
                                                <span className="block text-[9px] opacity-60 truncate">
                                                    {t.subtitle}
                                                </span>
                                            </div>
                                            {active && <Check size={13} className="shrink-0" />}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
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

            {/* SUB-BAR FOR MACRO GRAPH CONTROLS (Color Mode, OT↔NT Echoes, Focus Strength + ⓘ Info) */}
            {!isReadingMode && (macroView === 'halo' || macroView === 'arc') && (
                <div className="px-4 py-1.5 border-b border-light-border dark:border-dark-border bg-light-surface/65 dark:bg-dark-surface/65 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0 relative">
                    <div className="flex items-center gap-2 flex-wrap">
                        {/* Line Coloring Toggle: Book/Genre vs Classic Rainbow Distance */}
                        <button
                            type="button"
                            data-testid="atlas-color-mode-btn"
                            onClick={() => setColorMode(colorMode === 'genre' ? 'spectrum' : 'genre')}
                            className="px-2.5 py-1 rounded-lg border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background hover:border-primary/40 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                            <Palette size={12} className="text-primary" />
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
                                        : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border hover:border-primary/40'
                                }`}
                            >
                                {otNtOnly ? '✓ OT ↔ NT Echoes Only' : 'OT ↔ NT Echoes'}
                            </button>
                        )}
                    </div>

                    {/* Link Focus / Strength Slider + ⓘ Explanation Popover */}
                    <div ref={strengthTooltipRef} className="flex items-center gap-2 relative">
                        <SlidersHorizontal size={12} className="opacity-65 shrink-0" />
                        <span className="text-[11px] font-semibold opacity-75">Focus:</span>
                        <span className="hidden md:inline text-[10px] opacity-55">All Links</span>
                        <input
                            type="range"
                            aria-label="Cross-reference link focus strength"
                            min={4}
                            max={80}
                            step={2}
                            value={minVotes}
                            onChange={(e) => setMinVotes(parseInt(e.target.value, 10))}
                            className="w-24 sm:w-32 accent-amber-500 cursor-pointer"
                        />
                        <span className="text-[10px] font-black text-primary min-w-[78px]">
                            {minVotes >= 52 ? 'Core Parallels' : minVotes >= 22 ? 'Strong Echoes' : 'Broad Web'}
                        </span>
                        <button
                            type="button"
                            data-testid="atlas-strength-info-btn"
                            onClick={() => setShowStrengthTooltip((prev) => !prev)}
                            className="p-1 rounded-full hover:bg-light-background dark:hover:bg-dark-background opacity-70 hover:opacity-100 hover:text-primary transition-colors cursor-pointer"
                            title="What does Focus strength mean?"
                            aria-label="Explain cross-reference link strength"
                        >
                            <Info size={13} />
                        </button>

                        {showStrengthTooltip && (
                            <div
                                data-testid="atlas-strength-tooltip"
                                className="absolute right-0 top-8 w-72 sm:w-80 rounded-2xl border border-primary/35 bg-light-surface dark:bg-dark-surface p-3.5 shadow-2xl z-40 text-[11px] leading-relaxed space-y-1.5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-black text-primary uppercase tracking-wider text-[10px]">
                                        What Does Link Strength Mean?
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setShowStrengthTooltip(false)}
                                        className="p-0.5 rounded hover:bg-light-background dark:hover:bg-dark-background cursor-pointer"
                                    >
                                        <X size={12} />
                                    </button>
                                </div>
                                <p className="opacity-85">
                                    Every thread is weighted by scholarly &amp; reader relevance scores from the{' '}
                                    <strong>Treasury of Scripture Knowledge</strong> and{' '}
                                    <strong>OpenBible.info (CC BY 4.0)</strong>.
                                </p>
                                <p className="opacity-75">
                                    Slide right for <strong>Core Parallels</strong> (iconic quotations &amp; fulfillments); slide left for the full <strong>Broad Web</strong> of subtle scriptural echoes (current threshold: ≥{minVotes} relevance score).
                                </p>
                            </div>
                        )}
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
                ) : (
                    <>
                        {/* Keep active Atlas Studio mounted when reading Threads so "Back to Atlas" preserves exact state! */}
                        <div className={isReadingMode && currentPassage ? 'hidden' : 'w-full h-full'}>
                            {macroView === 'halo' ? (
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
                                    onSwitchView={(v) => setMacroView(v)}
                                />
                            ) : macroView === 'map' ? (
                                <Suspense
                                    fallback={
                                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs opacity-70">
                                            <Loader2 size={24} className="animate-spin text-primary" />
                                            <span>Loading 2D Topographic Bible Map &amp; 31 Journeys...</span>
                                        </div>
                                    }
                                >
                                    <BibleMapStudio
                                        isDark={isDark}
                                        onOpenPassage={handleOpenPassage}
                                        onSendToNote={handleSendSnippetToNote}
                                        initialJourneyId={mapInitialJourneyId}
                                        initialBattleId={mapInitialBattleId}
                                        initialPlaceId={mapInitialPlaceId}
                                        deepLinkNonce={deepLinkNonce}
                                    />
                                </Suspense>
                            ) : macroView === 'scale' ? (
                                <Suspense
                                    fallback={
                                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs opacity-70">
                                            <Loader2 size={24} className="animate-spin text-primary" />
                                            <span>Loading Biblical Dimensions &amp; Scale Studio...</span>
                                        </div>
                                    }
                                >
                                    <BiblicalScaleStudio
                                        isDark={isDark}
                                        onOpenPassage={handleOpenPassage}
                                        onSendToNote={handleSendSnippetToNote}
                                        initialTab={scaleInitialTab}
                                        initialStructureId={scaleInitialStructureId}
                                        deepLinkNonce={deepLinkNonce}
                                    />
                                </Suspense>
                            ) : macroView === 'lineage' ? (
                                <Suspense
                                    fallback={
                                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs opacity-70">
                                            <Loader2 size={24} className="animate-spin text-primary" />
                                            <span>Loading Biblical Genealogies, Priesthood &amp; Kings...</span>
                                        </div>
                                    }
                                >
                                    <BiblicalLineageStudio
                                        isDark={isDark}
                                        onOpenPassage={handleOpenPassage}
                                        onSendToNote={handleSendSnippetToNote}
                                        onJumpToMap={handleJumpToMap}
                                        initialTab={lineageInitialTab}
                                        initialTreeId={lineageInitialTreeId}
                                        deepLinkNonce={deepLinkNonce}
                                    />
                                </Suspense>
                            ) : macroView === 'calendar' ? (
                                <Suspense
                                    fallback={
                                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs opacity-70">
                                            <Loader2 size={24} className="animate-spin text-primary" />
                                            <span>Loading Live Biblical, Hebrew &amp; Greek Calendar + BC→AD Timeline...</span>
                                        </div>
                                    }
                                >
                                    <BiblicalTimelineCalendarStudio
                                        isDark={isDark}
                                        onOpenPassage={handleOpenPassage}
                                        onSendToNote={handleSendSnippetToNote}
                                        onJumpToMap={handleJumpToMap}
                                        onJumpToWing={(w) => {
                                            setIsReadingMode(false);
                                            setMacroView(w);
                                        }}
                                        initialTab={calendarInitialTab}
                                        initialItemId={calendarInitialItemId}
                                        deepLinkNonce={deepLinkNonce}
                                    />
                                </Suspense>
                            ) : macroView === 'vault' ? (
                                <Suspense
                                    fallback={
                                        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs opacity-70">
                                            <Loader2 size={24} className="animate-spin text-primary" />
                                            <span>Loading Biblical Study Vault...</span>
                                        </div>
                                    }
                                >
                                    <BiblicalStudyVaultStudio
                                        isDark={isDark}
                                        versionId={atlasVersion}
                                        initialSubTab={vaultInitialSubTab}
                                        deepLinkNonce={deepLinkNonce}
                                        onOpenPassage={handleOpenPassage}
                                        onSendToNote={handleSendSnippetToNote}
                                    />
                                </Suspense>
                            ) : (
                                <CanonicalWallView
                                    graph={graph}
                                    layout={layout}
                                    isDark={isDark}
                                    onSelectChapter={(bIdx, ch) => handleOpenPassage(bIdx, ch, 1)}
                                />
                            )}
                        </div>

                        {isReadingMode && currentPassage && (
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
                        )}
                    </>
                )}
            </div>

            {/* RESPECTFUL ATTRIBUTION FOOTER (ALWAYS CLEARLY CREDITING TREKHLEB & HARRISON/RÖMHILD!) */}
            {!isReadingMode && (
                <footer
                    data-testid="atlas-attribution-footer"
                    className="px-4 py-1.5 border-t border-light-border dark:border-dark-border bg-light-surface/95 dark:bg-dark-surface/95 text-[10px] opacity-80 flex flex-wrap items-center justify-between gap-2 shrink-0"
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

            {/* CREDITS & INSPIRATION POPOVER MODAL (Portaled above all Atlas chrome) */}
            {showCreditsModal && typeof document !== 'undefined' && createPortal(
                <div
                    data-testid="atlas-credits-modal"
                    role="dialog"
                    aria-modal="true"
                    aria-label="About Scripture Atlas and Credits"
                    onClick={() => setShowCreditsModal(false)}
                    className="fixed inset-0 z-[188] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className={`w-full max-w-lg max-h-[85vh] overflow-y-auto custom-scrollbar rounded-2xl border p-5 shadow-2xl space-y-3.5 ${
                            isDark
                                ? 'bg-[#11172b] border-white/15 text-white'
                                : 'bg-[#fffdf8] border-amber-900/20 text-[#241a0e]'
                        }`}
                    >
                        <div className="flex items-center justify-between">
                            <h3 className="font-black text-sm tracking-tight">About Scripture Atlas &amp; Data Licenses</h3>
                            <button
                                type="button"
                                onClick={() => setShowCreditsModal(false)}
                                aria-label="Close Credits Modal"
                                className="p-1 rounded-full hover:bg-current/10 cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <p className="text-xs leading-relaxed opacity-85">
                            Parchments&apos; <strong>Scripture Atlas</strong> combines a 60 FPS Radial Halo Ring, Canonical Library Wall, 2D Topographic Bible Map, Architectural Scale Studio, Genealogies &amp; Kings, Live Biblical/Hebrew/Greek Calendar, and Study Vault over your offline cross-reference graph ({graph?.totalVerseLinks.toLocaleString() || '310,231'} weighted links).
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
                        <div className="space-y-1.5 text-[11px] opacity-80 leading-relaxed">
                            <p className="font-bold text-[10px] uppercase tracking-wider opacity-70">Open Datasets &amp; Opt-In APIs</p>
                            <ul className="list-disc pl-4 space-y-1">
                                <li>
                                    <a href="https://www.openbible.info/labs/cross-references/" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">OpenBible.info Cross-References &amp; Geocoding</a>{' '}
                                    (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>)
                                </li>
                                <li>
                                    <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">Natural Earth 1:50m Physical &amp; Country Vectors</a> (CC0 Public Domain)
                                </li>
                                <li>
                                    <a href="https://www.stepbible.org/" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">STEPBible Strong&apos;s Lexicon</a>{' '}
                                    (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY 4.0</a>) &amp;{' '}
                                    <a href="https://github.com/robertrouse/theographic-bible-metadata" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">Theographic Bible Metadata</a>{' '}
                                    (<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">CC BY-SA 4.0</a>)
                                </li>
                                <li>
                                    Opt-in Live Modern Map Vectors:{' '}
                                    <a href="https://openfreemap.org/" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">© OpenFreeMap</a>,{' '}
                                    <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">© OpenMapTiles</a> &amp;{' '}
                                    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">© OpenStreetMap contributors (ODbL)</a>
                                </li>
                                <li>
                                    Opt-in Museum Photography:{' '}
                                    <a href="https://www.metmuseum.org/about-the-met/policies-and-documents/open-access" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">The Metropolitan Museum of Art Open Access (CC0 1.0)</a> &amp;{' '}
                                    <a href="https://commons.wikimedia.org/" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">Wikimedia Commons</a> (individual credits &amp; licenses shown on each card)
                                </li>
                                <li>
                                    Opt-in Live Currency &amp; Metals:{' '}
                                    <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">Rates By Exchange Rate API</a> &amp;{' '}
                                    <a href="https://gold-api.com" target="_blank" rel="noreferrer" className="underline hover:text-amber-500">gold-api.com</a>
                                </li>
                                <li>
                                    Architectural Cutaway Plates: Original Parchments Editorial Illustrations.
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* Unified Cross-Wing Atlas Quick-Jump Search Modal (Lazy-loaded, Portaled z-[190]) */}
            {isQuickSearchOpen && (
                <Suspense fallback={null}>
                    <AtlasQuickSearch
                        isOpen={isQuickSearchOpen}
                        onClose={() => setIsQuickSearchOpen(false)}
                        onSelect={handleQuickSearchAction}
                    />
                </Suspense>
            )}

            {/* Floating Draggable & Resizable Mini Note Modal (z-[175]) */}
            <MiniNoteModal
                isOpen={isMiniNoteOpen}
                onClose={() => {
                    setIsMiniNoteOpen(false);
                    setIncomingNoteSnippet(null);
                }}
                contextVerse={miniNoteContext}
                incomingSnippet={incomingNoteSnippet}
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
