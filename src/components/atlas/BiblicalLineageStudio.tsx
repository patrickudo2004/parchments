/**
 * BiblicalLineageStudio v2 — Interactive Biblical Genealogies, Patriarch Lifespan Studio,
 * Visual Branching Family Trees & Dynastic Kings Tree!
 *
 * New in v2:
 *  - Prominent `ⓘ What is AM?` explainer + instant `Years from Adam (AM)` ↔ `Approx. BC (~4004 BC Ref)` toggle
 *  - 4 Patriarch Views: Overlap Bars · Lifespan Decline Curve (SVG) · Visual Family Tree · Ages Table
 *  - Every person in every Genealogy split into an INDIVIDUAL clickable node with dedicated Person Inspector!
 *  - Visual Branching Family Tree View for All Genealogies, Priesthood, 12 Tribes, Matt 1 vs Luke 3 & Herods
 *  - Visual Dynastic Tree View for Kings of Judah (1 Davidic trunk) vs Israel (9 severed dynasties, individually clickable!)
 *  - Responsive `DesktopRecommendedBanner` on <768px Mobile for panoramic branching trees
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    GitBranch,
    Clock,
    Crown,
    BookOpen,
    PenLine,
    MapPin,
    Sparkles,
    ChevronLeft,
    ChevronRight,
    Info,
    TrendingDown,
    Table as TableIcon,
    Network,
    List,
    Zap,
} from 'lucide-react';
import {
    PATRIARCH_LIFESPANS,
    BIBLICAL_LINEAGE_TREES,
    SYNCHRONIZED_KINGS_BOARD,
    INDIVIDUAL_JUDAH_KINGS,
    INDIVIDUAL_ISRAEL_KINGS,
    formatPatriarchYear,
    type EraDisplayMode,
    type LineageMember,
    type LineageTreeDef,
    type MonarchEntry,
} from '@/lib/atlas/atlasLineageData';
import { DesktopRecommendedBanner } from './DesktopRecommendedBanner';
import {
    type AtlasNoteSnippet,
    buildAtlasHtmlTable,
    escapeAtlasHtml,
} from '@/lib/atlas/atlasNoteBridge';

interface BiblicalLineageStudioProps {
    isDark: boolean;
    onOpenPassage: (bookIdx: number, chapter: number, verse?: number | null) => void;
    onSendToNote: (snippet: AtlasNoteSnippet) => void;
    onJumpToMap?: (opts: { journeyId?: string; battleId?: string }) => void;
    initialTab?: 'lifespans' | 'trees' | 'kings';
    initialTreeId?: string | null;
    deepLinkNonce?: number;
}

export const BiblicalLineageStudio: React.FC<BiblicalLineageStudioProps> = ({
    isDark,
    onOpenPassage,
    onSendToNote,
    onJumpToMap,
    initialTab,
    initialTreeId = null,
    deepLinkNonce = 0,
}) => {
    const [tab, setTab] = useState<'lifespans' | 'trees' | 'kings'>(initialTab || 'lifespans');
    const [isMobile, setIsMobile] = useState<boolean>(() =>
        typeof window !== 'undefined' ? window.innerWidth < 768 : false
    );
    const [allowMobileTreePreview, setAllowMobileTreePreview] = useState(false);

    // Tab 1: Patriarch Lifespans
    const [eraMode, setEraMode] = useState<EraDisplayMode>('AM');
    const [showAmExplainer, setShowAmExplainer] = useState(false);
    const [patriarchView, setPatriarchView] = useState<'bars' | 'curve' | 'tree' | 'table'>('bars');
    const [selectedPatriarchId, setSelectedPatriarchId] = useState<string>('methuselah');
    const [hoverAM, setHoverAM] = useState<number | null>(null);
    const [pinnedAM, setPinnedAM] = useState<number | null>(null);
    const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
    const trackOverlayRef = useRef<HTMLDivElement | null>(null);
    const activeCursorAM = pinnedAM ?? hoverAM;

    // Tab 2: Genealogies
    const [selectedTreeId, setSelectedTreeId] = useState<string>(BIBLICAL_LINEAGE_TREES[0].id);
    const [treeDisplayMode, setTreeDisplayMode] = useState<'branch' | 'list'>(() =>
        typeof window !== 'undefined' && window.innerWidth < 768 ? 'list' : 'branch'
    );
    const [selectedMemberId, setSelectedMemberId] = useState<string>(BIBLICAL_LINEAGE_TREES[0].members[0].id);
    const [mobileMemberIdx, setMobileMemberIdx] = useState<number>(0);
    const mobilePrevBtnRef = useRef<HTMLButtonElement | null>(null);
    const mobileNextBtnRef = useRef<HTMLButtonElement | null>(null);

    // Tab 3: Kings & Prophets
    const [kingsView, setKingsView] = useState<'board' | 'tree'>('board');
    const [selectedMonarch, setSelectedMonarch] = useState<MonarchEntry>(INDIVIDUAL_JUDAH_KINGS[12]); // Hezekiah default

    useEffect(() => {
        const onResize = () => setIsMobile(window.innerWidth < 768);
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        if (!deepLinkNonce) return;
        if (initialTab) setTab(initialTab);
        if (initialTreeId) {
            const found = BIBLICAL_LINEAGE_TREES.find((t) => t.id === initialTreeId);
            if (found) {
                setSelectedTreeId(found.id);
                setSelectedMemberId(found.members[0]?.id || '');
                setMobileMemberIdx(0);
            }
        }
    }, [deepLinkNonce, initialTab, initialTreeId]);

    const selectedPatriarch = useMemo(
        () => PATRIARCH_LIFESPANS.find((p) => p.id === selectedPatriarchId) || PATRIARCH_LIFESPANS[0],
        [selectedPatriarchId]
    );

    const selectedTree = useMemo<LineageTreeDef>(
        () => BIBLICAL_LINEAGE_TREES.find((t) => t.id === selectedTreeId) || BIBLICAL_LINEAGE_TREES[0],
        [selectedTreeId]
    );

    const selectedMember = useMemo<LineageMember>(
        () => selectedTree.members.find((m) => m.id === selectedMemberId) || selectedTree.members[0],
        [selectedTree, selectedMemberId]
    );

    // Group tree members by generation level for the Branching Visual Family Tree
    const membersByGeneration = useMemo(() => {
        const map = new Map<number, LineageMember[]>();
        for (const m of selectedTree.members) {
            const g = m.generation ?? 0;
            if (!map.has(g)) map.set(g, []);
            map.get(g)!.push(m);
        }
        return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
    }, [selectedTree]);

    const handleSelectTree = (tree: LineageTreeDef) => {
        setSelectedTreeId(tree.id);
        setSelectedMemberId(tree.members[0]?.id || '');
        setMobileMemberIdx(0);
    };

    const handleSendLifespansToNote = () => {
        const rows = PATRIARCH_LIFESPANS.map((p) => [
            p.name,
            formatPatriarchYear(p.birthAM, eraMode),
            p.ageAtSon ? String(p.ageAtSon) : '—',
            `${p.lifespan} yrs`,
            formatPatriarchYear(p.deathAM, eraMode),
            p.scriptureRef,
        ]);
        const html = `<h2>Biblical Patriarch Lifespans (Adam → Joseph)</h2><p>Masoretic Text chronology (Flood = AM 1656 / ~2348 BC Ussher ref). Notice how Adam overlapped Lamech, and Shem outlived Abraham!</p>${buildAtlasHtmlTable(
            ['Patriarch', `Born (${eraMode})`, 'Age at Son', 'Lifespan', `Died (${eraMode})`, 'Scripture'],
            rows
        )}`;
        onSendToNote({
            title: 'Patriarch Lifespans & Overlaps (Adam → Joseph)',
            reference: 'Genesis 5; 11; 25–50',
            html,
            summary: '23 patriarchs with exact ages, Flood year (AM 1656 / ~2348 BC), and generational overlaps.',
            sourceWing: 'genealogies',
        });
    };

    const handleSendTreeToNote = (tree: LineageTreeDef) => {
        const rows = tree.members.map((m) => [
            m.name,
            m.role,
            m.ageOrSpan || '—',
            m.scriptureRef,
            m.note,
        ]);
        const html = `<h2>${escapeAtlasHtml(tree.title)}</h2><p>${escapeAtlasHtml(tree.subtitle)}</p>${buildAtlasHtmlTable(
            ['Person', 'Role', 'Age / Span', 'Scripture', 'Key Note'],
            rows
        )}<p><em>${escapeAtlasHtml(tree.scholarlyNote)}</em></p>`;
        onSendToNote({
            title: tree.title,
            reference: tree.scriptureSpan,
            html,
            summary: tree.subtitle,
            sourceWing: 'genealogies',
        });
    };

    const handleSendKingsToNote = () => {
        const judahRows = INDIVIDUAL_JUDAH_KINGS.map((k) => [
            k.name,
            k.reignDates,
            k.yearsReigned,
            k.moralVerdict,
            k.prophets.join(', '),
            k.scriptureRef,
        ]);
        const israelRows = INDIVIDUAL_ISRAEL_KINGS.map((k) => [
            k.name,
            k.dynasty,
            k.reignDates,
            k.moralVerdict,
            k.prophets.join(', '),
            k.scriptureRef,
        ]);
        const html = `<h2>Kings of Judah (20 Rulers · Davidic Line)</h2>${buildAtlasHtmlTable(
            ['Ruler', 'Dates', 'Reign', 'Verdict', 'Prophets', 'Scripture'],
            judahRows
        )}<h2>Kings of Israel (19 Rulers · 9 Dynasties)</h2>${buildAtlasHtmlTable(
            ['King', 'Dynasty', 'Dates', 'Verdict', 'Prophets', 'Scripture'],
            israelRows
        )}`;
        onSendToNote({
            title: 'All 39 Kings of Judah & Israel + Contemporary Prophets',
            reference: '1–2 Kings · 1–2 Chronicles',
            html,
            summary: 'All 20 rulers of Judah and 19 kings of Israel (9 dynasties) with exact individual verdicts & aligned prophets.',
            sourceWing: 'genealogies',
        });
    };

    const maxAM = 2350;
    const floodPct = (1656 / maxAM) * 100;

    const clientXToAM = useCallback((clientX: number): number | null => {
        const el = trackOverlayRef.current;
        if (!el) return null;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0) return null;
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        return Math.round(ratio * maxAM);
    }, []);

    const aliveAtCursor = useMemo(() => {
        if (activeCursorAM === null) return [];
        return PATRIARCH_LIFESPANS.filter(
            (p) => activeCursorAM >= p.birthAM && activeCursorAM <= p.deathAM
        ).map((p) => ({
            patriarch: p,
            age: activeCursorAM - p.birthAM,
        }));
    }, [activeCursorAM]);

    const renderMonarchCard = (m: MonarchEntry) => (
        <div
            className="p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-background/75 dark:bg-dark-background/75 space-y-1.5"
            style={{
                borderLeftWidth: '3px',
                borderLeftColor:
                    m.moralVerdict === 'Good'
                        ? '#10b981'
                        : m.moralVerdict === 'Mixed'
                        ? '#f59e0b'
                        : '#ef4444',
            }}
        >
            <div className="flex items-start justify-between gap-2">
                <div>
                    <p className="font-black text-xs leading-snug">{m.name}</p>
                    <p className="text-[10px] opacity-65">
                        {m.dynasty} · {m.reignDates} ({m.yearsReigned})
                    </p>
                </div>
                <span
                    className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full shrink-0 ${
                        m.moralVerdict === 'Good'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : m.moralVerdict === 'Mixed'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                            : 'bg-red-500/15 text-red-700 dark:text-red-400'
                    }`}
                >
                    {m.moralVerdict}
                </span>
            </div>
            <p className="text-[11px] opacity-85 leading-relaxed">{m.highlight}</p>
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <button
                    type="button"
                    onClick={() => onOpenPassage(m.bookIdx, m.chapter, m.verse)}
                    className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary text-[10px] font-black hover:bg-primary/25 cursor-pointer inline-flex items-center gap-1"
                >
                    <BookOpen size={10} /> {m.scriptureRef}
                </button>
                {onJumpToMap && (m.mapBattleId || m.mapJourneyId) && (
                    <button
                        type="button"
                        onClick={() =>
                            onJumpToMap({ battleId: m.mapBattleId, journeyId: m.mapJourneyId })
                        }
                        className="px-2 py-0.5 rounded-lg border border-light-border dark:border-dark-border hover:border-primary text-[10px] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                        <MapPin size={10} className="text-primary" /> View on Map
                    </button>
                )}
            </div>
        </div>
    );

    // Lifespan Decline Curve SVG (Adam 930 -> Methuselah 969 -> Flood Drop -> Joseph 110)
    const renderDeclineCurveSvg = () => {
        const W = 760;
        const H = 290;
        const padL = 46;
        const padR = 24;
        const padT = 30;
        const padB = 58;
        const innerW = W - padL - padR;
        const innerH = H - padT - padB;
        const maxLife = 1000;

        const pts = PATRIARCH_LIFESPANS.map((p, idx) => {
            const x = padL + (idx / (PATRIARCH_LIFESPANS.length - 1)) * innerW;
            const y = padT + innerH - (p.lifespan / maxLife) * innerH;
            return { ...p, x, y, idx };
        });

        const pathD = pts.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`).join(' ');
        const areaD = `${pathD} L ${pts[pts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;
        const floodX = (pts[9].x + pts[10].x) / 2; // Between Noah (9) and Shem (10)

        return (
            <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-3 sm:p-4 overflow-x-auto">
                <svg
                    viewBox={`0 0 ${W} ${H}`}
                    data-testid="patriarch-decline-curve-svg"
                    className="w-full min-w-[540px] max-h-[330px] select-none"
                >
                    <defs>
                        <linearGradient id="life-curve-grad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.35" />
                            <stop offset="100%" stopColor="#10b981" stopOpacity="0.04" />
                        </linearGradient>
                    </defs>

                    {/* Y-Axis grid lines */}
                    {[0, 250, 500, 750, 1000].map((val) => {
                        const y = padT + innerH - (val / maxLife) * innerH;
                        return (
                            <g key={val}>
                                <line
                                    x1={padL}
                                    y1={y}
                                    x2={W - padR}
                                    y2={y}
                                    stroke={isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'}
                                    strokeDasharray="4 4"
                                />
                                <text
                                    x={padL - 8}
                                    y={y + 3}
                                    textAnchor="end"
                                    fontSize="9"
                                    fontWeight="700"
                                    fill={isDark ? '#94a3b8' : '#64748b'}
                                >
                                    {val}y
                                </text>
                            </g>
                        );
                    })}

                    {/* Flood Divider Line */}
                    <line
                        x1={floodX}
                        y1={padT - 8}
                        x2={floodX}
                        y2={padT + innerH}
                        stroke="#38bdf8"
                        strokeWidth="2"
                        strokeDasharray="6 4"
                    />
                    <rect x={floodX - 66} y={6} width="132" height="18" rx="6" fill="#0284c7" />
                    <text x={floodX} y={18} textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#ffffff">
                        FLOOD · AM 1656 (~2348 BC)
                    </text>

                    {/* Area + Curve */}
                    <path d={areaD} fill="url(#life-curve-grad)" />
                    <path d={pathD} fill="none" stroke="#f59e0b" strokeWidth="2.8" strokeLinejoin="round" />

                    {/* Clickable Points */}
                    {pts.map((pt) => {
                        const isSel = pt.id === selectedPatriarch.id;
                        const dotColor =
                            pt.era === 'Pre-Flood (Gen 5)'
                                ? '#f59e0b'
                                : pt.era === 'Post-Flood (Gen 11)'
                                ? '#38bdf8'
                                : '#10b981';
                        return (
                            <g
                                key={pt.id}
                                onClick={() => setSelectedPatriarchId(pt.id)}
                                className="cursor-pointer"
                            >
                                <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={isSel ? 7 : 4.5}
                                    fill={dotColor}
                                    stroke={isSel ? '#ffffff' : 'transparent'}
                                    strokeWidth="2"
                                />
                                {(isSel || pt.id === 'adam' || pt.id === 'enoch' || pt.id === 'methuselah' || pt.id === 'noah' || pt.id === 'shem' || pt.id === 'abraham' || pt.id === 'joseph') && (
                                    <text
                                        x={pt.x}
                                        y={pt.y - 10}
                                        textAnchor="middle"
                                        fontSize="8.5"
                                        fontWeight="900"
                                        fill={dotColor}
                                    >
                                        {pt.lifespan}
                                    </text>
                                )}
                                <text
                                    x={pt.x}
                                    y={padT + innerH + 14}
                                    textAnchor="end"
                                    fontSize="8.5"
                                    fontWeight={isSel ? '900' : '700'}
                                    fill={isSel ? '#f59e0b' : isDark ? '#cbd5e1' : '#334155'}
                                    transform={`rotate(-42 ${pt.x} ${padT + innerH + 14})`}
                                >
                                    {pt.name.split(' ')[0]}
                                </text>
                            </g>
                        );
                    })}
                </svg>
                <p className="text-[10px] text-center opacity-65 mt-1">
                    Notice the sharp exponential decline right after the Flood (Noah 950 → Shem 600 → Arpachshad 438 → Peleg 239 → Abraham 175 → Joseph 110). Click any dot to inspect!
                </p>
            </div>
        );
    };

    return (
        <div
            data-testid="atlas-lineage-studio"
            className="w-full h-full flex flex-col overflow-hidden bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary"
        >
            {/* Sub-Navigation Bar */}
            <div className="px-4 py-2.5 border-b border-light-border dark:border-dark-border bg-light-surface/90 dark:bg-dark-surface/90 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0">
                    <button
                        type="button"
                        data-testid="lineage-tab-lifespans"
                        onClick={() => setTab('lifespans')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition-all ${
                            tab === 'lifespans'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Clock size={13} /> Patriarch Lifespans
                    </button>
                    <button
                        type="button"
                        data-testid="lineage-tab-trees"
                        onClick={() => setTab('trees')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition-all ${
                            tab === 'trees'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <GitBranch size={13} /> Family Trees ({BIBLICAL_LINEAGE_TREES.length})
                    </button>
                    <button
                        type="button"
                        data-testid="lineage-tab-kings"
                        onClick={() => setTab('kings')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer transition-all ${
                            tab === 'kings'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Crown size={13} /> Kings &amp; Prophets (39)
                    </button>
                </div>

                <button
                    type="button"
                    data-testid="lineage-send-note-btn"
                    onClick={() => {
                        if (tab === 'lifespans') handleSendLifespansToNote();
                        else if (tab === 'trees') handleSendTreeToNote(selectedTree);
                        else handleSendKingsToNote();
                    }}
                    className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                    <PenLine size={13} className="text-primary" /> <span className="hidden sm:inline">Insert Table into Note</span><span className="sm:hidden">Note</span>
                </button>
            </div>

            {/* =================== TAB 1: PATRIARCH LIFESPANS (4 VIEWS + AM/BC EXPLAINER!) =================== */}
            {tab === 'lifespans' && (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
                    <div className="max-w-5xl mx-auto space-y-4">
                        {/* Header + AM/BC Controls + 4 View Switcher */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-black tracking-tight">
                                    Patriarchal Lifespans &amp; Generational Overlaps (Adam → Joseph)
                                </h2>
                                <p className="text-xs opacity-75 mt-0.5">
                                    Click any patriarch to inspect ages and surprising overlaps — Methuselah died in the exact year of the Flood (AM 1656 / ~2348 BC), and Shem outlived Abraham!
                                </p>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                                {/* AM vs Approx BC Toggle */}
                                <button
                                    type="button"
                                    data-testid="lineage-era-mode-toggle"
                                    onClick={() => setEraMode((m) => (m === 'AM' ? 'BC' : 'AM'))}
                                    className="px-2.5 py-1.5 rounded-xl bg-primary/15 border border-primary/40 text-primary text-[11px] font-black cursor-pointer hover:bg-primary hover:text-[#121212] transition-colors"
                                >
                                    {eraMode === 'AM' ? 'Showing: Years from Adam (AM)' : 'Showing: Approx. BC (~4004 BC)'}
                                </button>

                                {/* What is AM? Explainer Button */}
                                <button
                                    type="button"
                                    data-testid="lineage-am-info-btn"
                                    onClick={() => setShowAmExplainer((v) => !v)}
                                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                                        showAmExplainer
                                            ? 'bg-sky-500/20 border-sky-500/50 text-sky-700 dark:text-sky-400'
                                            : 'border-light-border dark:border-dark-border opacity-80 hover:opacity-100'
                                    }`}
                                >
                                    <Info size={12} /> What is AM?
                                </button>
                            </div>
                        </div>

                        {/* Plain-Language "What is AM?" Popover Card */}
                        {showAmExplainer && (
                            <div
                                data-testid="lineage-am-explainer"
                                className="rounded-2xl border border-sky-500/40 bg-sky-500/10 p-3.5 text-xs space-y-1.5"
                            >
                                <p className="font-black text-sky-700 dark:text-sky-400">
                                    What does “AM” (Anno Mundi) mean — and why isn’t it plain BC?
                                </p>
                                <p className="leading-relaxed opacity-90">
                                    <strong>AM</strong> stands for Latin <em>Anno Mundi</em> (<strong>“Year of the World”</strong>) — counting forward from Creation (<strong>Adam = AM 0</strong>) by adding the exact fathering ages recorded in Genesis 5 &amp; 11 (Masoretic Hebrew text). For example, the Flood occurs in <strong>AM 1656</strong> (1,656 years after Adam).
                                </p>
                                <p className="leading-relaxed opacity-80">
                                    Because Genesis gives exact spans <em>from Adam</em> rather than an explicit BC year, scholars avoid guessing a single BC date for Creation — though you can toggle <strong>Approx. BC</strong> above anytime to view Archbishop Ussher’s classic <strong>~4004 BC</strong> reference scale (Flood ≈ <strong>~2348 BC</strong>)!
                                </p>
                            </div>
                        )}

                        {/* 4-View Switcher Strip */}
                        <div className="flex items-center gap-1 flex-wrap p-1 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface w-fit">
                            {(
                                [
                                    { id: 'bars', label: 'Overlap Bars', icon: Clock },
                                    { id: 'curve', label: 'Decline Curve', icon: TrendingDown },
                                    { id: 'tree', label: 'Family Tree', icon: Network },
                                    { id: 'table', label: 'Ages Table', icon: TableIcon },
                                ] as const
                            ).map((v) => {
                                const Icon = v.icon;
                                return (
                                    <button
                                        key={v.id}
                                        type="button"
                                        data-testid={`patriarch-view-${v.id}`}
                                        onClick={() => setPatriarchView(v.id)}
                                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                                            patriarchView === v.id
                                                ? 'bg-primary text-[#121212] shadow-xs'
                                                : 'opacity-75 hover:opacity-100'
                                        }`}
                                    >
                                        <Icon size={12} /> {v.label}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Selected Patriarch Detail Banner */}
                        <div
                            data-testid="lineage-patriarch-detail"
                            className="rounded-2xl border border-primary/40 bg-light-surface dark:bg-dark-surface p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm"
                        >
                            <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-black text-base">{selectedPatriarch.name}</span>
                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                        Lived {selectedPatriarch.lifespan} years
                                    </span>
                                    <span className="text-[11px] opacity-70 font-semibold">
                                        {formatPatriarchYear(selectedPatriarch.birthAM, eraMode)} →{' '}
                                        {formatPatriarchYear(selectedPatriarch.deathAM, eraMode)}
                                        {selectedPatriarch.ageAtSon ? ` · Fathered next at age ${selectedPatriarch.ageAtSon}` : ''}
                                    </span>
                                </div>
                                <p className="text-xs opacity-85">{selectedPatriarch.specialNote}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() =>
                                    onOpenPassage(
                                        selectedPatriarch.bookIdx,
                                        selectedPatriarch.chapter,
                                        selectedPatriarch.verse
                                    )
                                }
                                className="px-3 py-1.5 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0"
                            >
                                <BookOpen size={13} /> Read {selectedPatriarch.scriptureRef}
                            </button>
                        </div>

                        {/* VIEW 1: OVERLAP BARS WITH FATHERHOOD AGE MARKERS + LIVE TIMELINE SCRUBBER */}
                        {patriarchView === 'bars' && (
                            <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-3 sm:p-4 space-y-2.5">
                                {/* Quick Historical Jump Milestones + Live Scrubber Readout Strip */}
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-light-border/70 dark:border-dark-border/70">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="text-[10px] font-black uppercase tracking-wider opacity-60 mr-0.5">
                                            Jump Scrubber:
                                        </span>
                                        {[
                                            { am: 930, label: 'Adam Dies (930)' },
                                            { am: 987, label: 'Enoch Taken (987)' },
                                            { am: 1656, label: 'Flood (1656)' },
                                            { am: 1948, label: 'Abraham Born (1948)' },
                                            { am: 2006, label: 'Noah Dies (2006)' },
                                        ].map((preset) => {
                                            const isPinned = pinnedAM === preset.am;
                                            return (
                                                <button
                                                    key={preset.am}
                                                    type="button"
                                                    data-testid={`lineage-preset-${preset.am}`}
                                                    onClick={() =>
                                                        setPinnedAM((cur) => (cur === preset.am ? null : preset.am))
                                                    }
                                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer transition-colors ${
                                                        isPinned
                                                            ? 'bg-amber-500 text-[#121212] border-amber-500'
                                                            : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border hover:border-primary/60'
                                                    }`}
                                                >
                                                    {preset.label}
                                                </button>
                                            );
                                        })}
                                        {pinnedAM !== null && (
                                            <button
                                                type="button"
                                                data-testid="lineage-clear-scrubber-btn"
                                                onClick={() => setPinnedAM(null)}
                                                className="px-2 py-0.5 rounded-lg text-[10px] font-black bg-red-500/15 text-red-500 hover:bg-red-500 hover:text-white cursor-pointer transition-colors"
                                            >
                                                Clear Pin
                                            </button>
                                        )}
                                    </div>

                                    <div
                                        data-testid="lineage-scrubber-summary"
                                        className="text-[11px] font-bold flex items-center gap-1.5"
                                    >
                                        {activeCursorAM !== null ? (
                                            <>
                                                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 font-black tabular-nums">
                                                    {formatPatriarchYear(activeCursorAM, eraMode)}
                                                    {pinnedAM !== null ? ' (Pinned)' : ''}
                                                </span>
                                                <span className="text-emerald-600 dark:text-emerald-400 font-black">
                                                    {aliveAtCursor.length} Alive
                                                </span>
                                                {aliveAtCursor.length > 0 && (
                                                    <span className="hidden md:inline opacity-75 truncate max-w-[280px]">
                                                        (
                                                        {aliveAtCursor
                                                            .slice(0, 3)
                                                            .map((a) => `${a.patriarch.name.split(' ')[0]} ${a.age}y`)
                                                            .join(', ')}
                                                        {aliveAtCursor.length > 3 ? ` +${aliveAtCursor.length - 3}` : ''})
                                                    </span>
                                                )}
                                            </>
                                        ) : (
                                            <span className="opacity-65 text-[10px]">
                                                Glide across bars to see ages at any year · Click ruler or preset to pin · Ticks mark son’s birth
                                            </span>
                                        )}
                                    </div>
                                </div>

                                {/* Scrollable Aligned 3-Column Timeline Track */}
                                <div className="overflow-x-auto custom-scrollbar">
                                    <div
                                        data-testid="lineage-bars-track-area"
                                        className="min-w-[640px] relative space-y-1 select-none"
                                        onMouseLeave={() => setHoverAM(null)}
                                    >
                                        {/* Shared Center Track Geometry Overlay (matches Center Track Column exactly: left 164px, right 92px) */}
                                        <div
                                            ref={trackOverlayRef}
                                            aria-hidden="true"
                                            className="pointer-events-none absolute top-0 bottom-0 z-10"
                                            style={{ left: '164px', right: '92px' }}
                                        >
                                            {/* Flood AM 1656 Fixed Line */}
                                            <div
                                                className="absolute top-11 bottom-0 border-l-2 border-dashed border-sky-400/75"
                                                style={{ left: `${floodPct}%` }}
                                            >
                                                <span className="absolute -top-5 -translate-x-1/2 px-1.5 py-0.5 rounded bg-sky-500 text-white text-[8.5px] font-black whitespace-nowrap shadow-xs">
                                                    FLOOD ({eraMode === 'AM' ? 'AM 1656' : '~2348 BC'})
                                                </span>
                                            </div>

                                            {/* Interactive Mouse / Touch / Keyboard Scrubber Vertical Line */}
                                            {activeCursorAM !== null && (
                                                <div
                                                    data-testid="lineage-scrubber-line"
                                                    className="absolute top-5 bottom-0 border-l-2 border-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.45)] transition-[left] duration-75 z-20"
                                                    style={{ left: `${(activeCursorAM / maxAM) * 100}%` }}
                                                >
                                                    <span className="absolute -top-5 -translate-x-1/2 px-2 py-0.5 rounded-md bg-amber-400 text-[#121212] text-[9px] font-black whitespace-nowrap shadow-md tabular-nums">
                                                        {formatPatriarchYear(activeCursorAM, eraMode)}
                                                    </span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Header Row + Interactive Click/Keyboard Timeline Ruler */}
                                        <div className="flex items-end gap-2 pb-1">
                                            <div className="w-[156px] shrink-0 text-[9.5px] font-black uppercase tracking-wider opacity-60 flex items-center justify-between pr-2.5">
                                                <span>Patriarch</span>
                                                <span>Son Born</span>
                                            </div>
                                            <div
                                                role="slider"
                                                tabIndex={0}
                                                aria-label="Timeline year scrubber (0 to AM 2350)"
                                                aria-valuemin={0}
                                                aria-valuemax={maxAM}
                                                aria-valuenow={activeCursorAM ?? 0}
                                                data-testid="lineage-timeline-ruler"
                                                onMouseMove={(e) => {
                                                    const am = clientXToAM(e.clientX);
                                                    if (am !== null) setHoverAM(am);
                                                }}
                                                onPointerMove={(e) => {
                                                    if (e.buttons === 1 || e.pointerType === 'touch') {
                                                        const am = clientXToAM(e.clientX);
                                                        if (am !== null) setPinnedAM(am);
                                                    }
                                                }}
                                                onClick={(e) => {
                                                    const am = clientXToAM(e.clientX);
                                                    if (am !== null) {
                                                        setPinnedAM((cur) => (cur !== null && Math.abs(cur - am) < 12 ? null : am));
                                                    }
                                                }}
                                                onKeyDown={(e) => {
                                                    const step = e.shiftKey ? 50 : 10;
                                                    if (e.key === 'ArrowRight') {
                                                        e.preventDefault();
                                                        setPinnedAM((cur) => Math.min(maxAM, (cur ?? 0) + step));
                                                    } else if (e.key === 'ArrowLeft') {
                                                        e.preventDefault();
                                                        setPinnedAM((cur) => Math.max(0, (cur ?? 1656) - step));
                                                    } else if (e.key === 'Escape') {
                                                        setPinnedAM(null);
                                                    }
                                                }}
                                                className="flex-1 h-11 relative border-b border-light-border dark:border-dark-border cursor-ew-resize focus:outline-none focus:ring-1 focus:ring-amber-400 rounded-t"
                                                title="Click or drag along the ruler (or use Left/Right Arrow keys) to pin a year cursor"
                                            >
                                                {[0, 500, 1000, 1500, 2000, 2350].map((yr) => (
                                                    <span
                                                        key={yr}
                                                        className="absolute bottom-0.5 text-[8.5px] font-bold opacity-55 whitespace-nowrap tabular-nums pointer-events-none"
                                                        style={{
                                                            left: `${(yr / maxAM) * 100}%`,
                                                            transform:
                                                                yr === 0
                                                                    ? 'translateX(2px)'
                                                                    : yr === maxAM
                                                                    ? 'translateX(-100%)'
                                                                    : 'translateX(-50%)',
                                                        }}
                                                    >
                                                        {eraMode === 'AM' ? `AM ${yr}` : `~${4004 - yr}BC`}
                                                    </span>
                                                ))}
                                            </div>
                                            <div className="w-[84px] shrink-0 text-right text-[9.5px] font-black uppercase tracking-wider opacity-60 pr-1">
                                                {activeCursorAM !== null ? 'Age @ Year' : 'Lifespan'}
                                            </div>
                                        </div>

                                        {/* 23 Patriarch Track Rows */}
                                        {PATRIARCH_LIFESPANS.map((p, idx) => {
                                            const nextPatriarch = idx < PATRIARCH_LIFESPANS.length - 1 ? PATRIARCH_LIFESPANS[idx + 1] : null;
                                            const startPct = (p.birthAM / maxAM) * 100;
                                            const widthPct = Math.max(2.2, (p.lifespan / maxAM) * 100);
                                            const isSel = p.id === selectedPatriarch.id;
                                            const showConnector = isSel || hoveredRowId === p.id;
                                            const barColor =
                                                p.era === 'Pre-Flood (Gen 5)'
                                                    ? '#f59e0b'
                                                    : p.era === 'Post-Flood (Gen 11)'
                                                    ? '#38bdf8'
                                                    : '#10b981';

                                            // Fatherhood coordinate along bar (use nextPatriarch.birthAM for exact cascading step alignment; clarifies Noah's Gen 5:32 500 vs Shem born at 502)
                                            const sonBirthAM =
                                                p.id === 'noah' && nextPatriarch
                                                    ? nextPatriarch.birthAM
                                                    : p.ageAtSon !== null
                                                    ? p.birthAM + p.ageAtSon
                                                    : null;
                                            const sonAgeActual = sonBirthAM !== null ? sonBirthAM - p.birthAM : null;
                                            const sonRelPct =
                                                sonAgeActual !== null && p.lifespan > 0
                                                    ? Math.max(4, Math.min(96, (sonAgeActual / p.lifespan) * 100))
                                                    : null;
                                            const inlineSonLabel =
                                                p.id === 'noah'
                                                    ? 'Shem @ 502'
                                                    : p.id === 'jacob'
                                                    ? 'Joseph @ 91'
                                                    : nextPatriarch && p.ageAtSon !== null
                                                    ? `${nextPatriarch.name.split(' ')[0]} @ ${p.ageAtSon}`
                                                    : null;
                                            const postSonWidthPct =
                                                sonBirthAM !== null ? ((p.deathAM - sonBirthAM) / maxAM) * 100 : 0;

                                            // Live Cursor Status at activeCursorAM
                                            const cursorStatus =
                                                activeCursorAM === null
                                                    ? 'idle'
                                                    : activeCursorAM < p.birthAM
                                                    ? 'unborn'
                                                    : activeCursorAM > p.deathAM
                                                    ? 'deceased'
                                                    : 'alive';
                                            const liveAge =
                                                cursorStatus === 'alive' && activeCursorAM !== null
                                                    ? activeCursorAM - p.birthAM
                                                    : null;
                                            const cursorPctInTrack =
                                                activeCursorAM !== null ? (activeCursorAM / maxAM) * 100 : null;

                                            return (
                                                <button
                                                    key={p.id}
                                                    type="button"
                                                    data-testid={`patriarch-bar-${p.id}`}
                                                    onClick={() => setSelectedPatriarchId(p.id)}
                                                    onMouseEnter={() => setHoveredRowId(p.id)}
                                                    onMouseLeave={() => setHoveredRowId((cur) => (cur === p.id ? null : cur))}
                                                    className={`w-full flex items-center gap-2 py-0.5 rounded-lg transition-colors cursor-pointer text-left ${
                                                        isSel
                                                            ? 'bg-primary/15 ring-1 ring-primary/40'
                                                            : cursorStatus === 'alive'
                                                            ? 'bg-emerald-500/[0.06] hover:bg-emerald-500/12'
                                                            : 'hover:bg-light-background dark:hover:bg-dark-background'
                                                    }`}
                                                >
                                                    {/* Column 1: Patriarch Name + Fatherhood Age Pill */}
                                                    <div className="w-[156px] shrink-0 flex items-center justify-between gap-1 pl-1.5 pr-1 min-w-0">
                                                        <span className="text-[11px] font-bold truncate">{p.name}</span>
                                                        <span
                                                            data-testid={`patriarch-son-badge-${p.id}`}
                                                            title={
                                                                p.id === 'noah'
                                                                    ? 'Gen 5:32: 500y when fathering began · Shem born at Noah age 502 (AM 1558)'
                                                                    : p.ageAtSon !== null && nextPatriarch
                                                                    ? `Fathered ${nextPatriarch.name} at age ${p.ageAtSon}`
                                                                    : 'Fathered Ephraim & Manasseh in Egypt'
                                                            }
                                                            className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-light-background dark:bg-dark-background border border-light-border/70 dark:border-dark-border/70 opacity-85 shrink-0 tabular-nums"
                                                        >
                                                            {p.id === 'noah'
                                                                ? '500/502'
                                                                : p.ageAtSon !== null
                                                                ? `@${p.ageAtSon}`
                                                                : '—'}
                                                        </span>
                                                    </div>

                                                    {/* Column 2: Interactive Track & Span Bar */}
                                                    <div
                                                        className="flex-1 h-[22px] bg-light-background/70 dark:bg-dark-background/70 rounded-full relative overflow-visible"
                                                        onMouseMove={(e) => {
                                                            const am = clientXToAM(e.clientX);
                                                            if (am !== null) setHoverAM(am);
                                                        }}
                                                    >
                                                        {/* Downward step-connector line from Fatherhood Tick to next generation start */}
                                                        {showConnector && nextPatriarch && sonBirthAM !== null && (
                                                            <div
                                                                aria-hidden="true"
                                                                className="pointer-events-none absolute top-2.5 h-5 border-l-2 border-dotted border-primary/80 z-20"
                                                                style={{ left: `${(sonBirthAM / maxAM) * 100}%` }}
                                                            />
                                                        )}

                                                        {/* Patriarch Lifespan Bar */}
                                                        <div
                                                            className="absolute top-0.5 bottom-0.5 rounded-full flex items-center text-[9px] font-black text-[#121212] transition-opacity overflow-hidden"
                                                            style={{
                                                                left: `${startPct}%`,
                                                                width: `${widthPct}%`,
                                                                backgroundColor: barColor,
                                                                opacity:
                                                                    cursorStatus === 'unborn' || cursorStatus === 'deceased'
                                                                        ? 0.35
                                                                        : isSel || cursorStatus === 'alive'
                                                                        ? 1
                                                                        : 0.82,
                                                            }}
                                                        >
                                                            {/* Exact Tick & Node Where Next Son Was Born */}
                                                            {sonRelPct !== null && (
                                                                <span
                                                                    aria-hidden="true"
                                                                    className="absolute top-0 bottom-0 w-0.5 bg-slate-950/70"
                                                                    style={{ left: `${sonRelPct}%` }}
                                                                >
                                                                    <span className="absolute top-1/2 -translate-y-1/2 -left-[3px] w-2 h-2 rounded-full bg-white border border-slate-950 shadow-xs" />
                                                                </span>
                                                            )}

                                                            {/* Inline Son-Born Label when enough bar width remains after the tick */}
                                                            {inlineSonLabel && postSonWidthPct >= 14 && sonRelPct !== null && (
                                                                <span
                                                                    className="absolute top-1/2 -translate-y-1/2 text-[8.5px] font-extrabold text-slate-950/85 whitespace-nowrap pointer-events-none"
                                                                    style={{ left: `calc(${sonRelPct}% + 7px)` }}
                                                                >
                                                                    ↳ {inlineSonLabel}
                                                                </span>
                                                            )}
                                                        </div>

                                                        {/* Highlighted intersection dot on top of live bar when cursor intersects */}
                                                        {cursorStatus === 'alive' && cursorPctInTrack !== null && (
                                                            <span
                                                                aria-hidden="true"
                                                                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-amber-300 border-2 border-slate-950 z-20 shadow"
                                                                style={{ left: `${cursorPctInTrack}%` }}
                                                            />
                                                        )}
                                                    </div>

                                                    {/* Column 3: Dynamic Age at Cursor OR Total Lifespan */}
                                                    <div
                                                        data-testid={`patriarch-live-age-${p.id}`}
                                                        className="w-[84px] shrink-0 text-right pr-1.5 tabular-nums"
                                                    >
                                                        {cursorStatus === 'idle' && (
                                                            <span className="text-[11px] font-black opacity-80">{p.lifespan}y</span>
                                                        )}
                                                        {cursorStatus === 'alive' && liveAge !== null && (
                                                            <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-black">
                                                                {liveAge}y
                                                            </span>
                                                        )}
                                                        {cursorStatus === 'deceased' && (
                                                            <span className="text-[9.5px] font-bold opacity-45">† {p.lifespan}y</span>
                                                        )}
                                                        {cursorStatus === 'unborn' && (
                                                            <span className="text-[10px] opacity-30">—</span>
                                                        )}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* VIEW 2: LIFESPAN DECLINE CURVE SVG */}
                        {patriarchView === 'curve' && renderDeclineCurveSvg()}

                        {/* VIEW 3: VISUAL PATRIARCH FAMILY TREE (Wraps cleanly on ALL screens including mobile!) */}
                        {patriarchView === 'tree' && (
                            <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 space-y-4">
                                {(['Pre-Flood (Gen 5)', 'Post-Flood (Gen 11)', 'Patriarchs (Gen 12–50)'] as const).map((era) => {
                                    const eraPeople = PATRIARCH_LIFESPANS.filter((p) => p.era === era);
                                    const accent =
                                        era === 'Pre-Flood (Gen 5)'
                                            ? '#f59e0b'
                                            : era === 'Post-Flood (Gen 11)'
                                            ? '#0284c7'
                                            : '#059669';
                                    return (
                                        <div key={era} className="space-y-2">
                                            <span
                                                className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full inline-block"
                                                style={{ backgroundColor: `${accent}22`, color: accent }}
                                            >
                                                {era}
                                            </span>
                                            <div className="flex flex-wrap items-center gap-2">
                                                {eraPeople.map((p, idx) => {
                                                    const isSel = p.id === selectedPatriarch.id;
                                                    return (
                                                        <React.Fragment key={p.id}>
                                                            <button
                                                                type="button"
                                                                onClick={() => setSelectedPatriarchId(p.id)}
                                                                className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                                                                    isSel
                                                                        ? 'bg-primary/20 border-primary shadow-sm scale-[1.02]'
                                                                        : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border hover:border-primary/50'
                                                                }`}
                                                            >
                                                                <p className="text-xs font-black">{p.name}</p>
                                                                <p className="text-[10px] opacity-70">
                                                                    {p.lifespan}y · {formatPatriarchYear(p.birthAM, eraMode)}
                                                                </p>
                                                            </button>
                                                            {idx < eraPeople.length - 1 && (
                                                                <span className="text-primary font-black text-xs">→</span>
                                                            )}
                                                        </React.Fragment>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* VIEW 4: AGES REFERENCE TABLE (GREAT ON MOBILE & DESKTOP!) */}
                        {patriarchView === 'table' && (
                            <div
                                data-testid="patriarch-ages-table"
                                className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface overflow-x-auto"
                            >
                                <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                        <tr className="border-b border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 text-[10px] uppercase tracking-wider opacity-70">
                                            <th className="py-2.5 px-3 font-black">Patriarch</th>
                                            <th className="py-2.5 px-3 font-black">Born ({eraMode})</th>
                                            <th className="py-2.5 px-3 font-black">Age at Son</th>
                                            <th className="py-2.5 px-3 font-black">Lifespan</th>
                                            <th className="py-2.5 px-3 font-black">Died ({eraMode})</th>
                                            <th className="py-2.5 px-3 font-black">Scripture</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {PATRIARCH_LIFESPANS.map((p) => {
                                            const isSel = p.id === selectedPatriarch.id;
                                            return (
                                                <tr
                                                    key={p.id}
                                                    onClick={() => setSelectedPatriarchId(p.id)}
                                                    className={`border-b border-light-border/50 dark:border-dark-border/50 cursor-pointer transition-colors ${
                                                        isSel ? 'bg-primary/15' : 'hover:bg-light-background/60 dark:hover:bg-dark-background/60'
                                                    }`}
                                                >
                                                    <td className="py-2 px-3 font-black">{p.name}</td>
                                                    <td className="py-2 px-3 tabular-nums opacity-80">{formatPatriarchYear(p.birthAM, eraMode)}</td>
                                                    <td className="py-2 px-3 tabular-nums opacity-80">{p.ageAtSon ?? '—'}</td>
                                                    <td className="py-2 px-3 font-black text-primary tabular-nums">{p.lifespan} yrs</td>
                                                    <td className="py-2 px-3 tabular-nums opacity-80">{formatPatriarchYear(p.deathAM, eraMode)}</td>
                                                    <td className="py-2 px-3">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                onOpenPassage(p.bookIdx, p.chapter, p.verse);
                                                            }}
                                                            className="text-primary font-bold hover:underline cursor-pointer"
                                                        >
                                                            {p.scriptureRef}
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        <p className="text-[10.5px] opacity-65 flex items-center gap-1.5">
                            <Info size={12} className="shrink-0 text-primary" />
                            Based on Masoretic Hebrew numbers (Gen 5 &amp; 11). Approx. BC uses Ussher’s classic ~4004 BC reference epoch; Septuagint (LXX) manuscripts add ~100 yrs to several fathering ages while preserving the same post-Flood decline curve. Attribution: Theographic Bible Metadata (CC BY-SA 4.0).
                        </p>
                    </div>
                </div>
            )}

            {/* =================== TAB 2: ALL GENEALOGIES (INDIVIDUAL CLICKABLE PEOPLE + BRANCHING TREE!) =================== */}
            {tab === 'trees' && (
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
                    {/* Left Lineage Catalog */}
                    <aside className="w-full lg:w-[310px] max-h-[25vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface overflow-y-auto custom-scrollbar p-2.5 space-y-1.5 shrink-0">
                        {BIBLICAL_LINEAGE_TREES.map((tree) => {
                            const active = tree.id === selectedTree.id;
                            return (
                                <button
                                    key={tree.id}
                                    type="button"
                                    data-testid={`lineage-tree-${tree.id}`}
                                    onClick={() => handleSelectTree(tree)}
                                    className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                                        active
                                            ? 'bg-primary/15 border-primary/50 shadow-xs'
                                            : 'bg-light-background/70 dark:bg-dark-background/70 border-light-border dark:border-dark-border hover:border-primary/35'
                                    }`}
                                >
                                    <span className="text-[9px] font-black uppercase tracking-wider text-primary block">
                                        {tree.category} · {tree.members.length} people
                                    </span>
                                    <span className="font-bold text-xs leading-snug block mt-0.5">
                                        {tree.title}
                                    </span>
                                    <span className="text-[10px] opacity-65 block mt-0.5 truncate">
                                        {tree.scriptureSpan}
                                    </span>
                                </button>
                            );
                        })}
                    </aside>

                    {/* Right Interactive Tree Stage + Selected Person Inspector */}
                    <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar p-4 sm:p-6">
                        <div className="max-w-4xl mx-auto space-y-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0">
                                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                        {selectedTree.category} · {selectedTree.scriptureSpan}
                                    </span>
                                    <h2 className="text-lg sm:text-xl font-black tracking-tight">
                                        {selectedTree.title}
                                    </h2>
                                    <p className="text-xs opacity-80">{selectedTree.subtitle}</p>
                                </div>

                                {/* Visual Branching Tree vs List Cards Switcher */}
                                <div className="flex items-center gap-1 p-1 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface shrink-0">
                                    <button
                                        type="button"
                                        data-testid="trees-view-branch"
                                        onClick={() => setTreeDisplayMode('branch')}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer ${
                                            treeDisplayMode === 'branch' ? 'bg-primary text-[#121212]' : 'opacity-70'
                                        }`}
                                    >
                                        <Network size={12} /> Visual Tree
                                    </button>
                                    <button
                                        type="button"
                                        data-testid="trees-view-list"
                                        onClick={() => setTreeDisplayMode('list')}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer ${
                                            treeDisplayMode === 'list' ? 'bg-primary text-[#121212]' : 'opacity-70'
                                        }`}
                                    >
                                        <List size={12} /> Cards
                                    </button>
                                </div>
                            </div>

                            {/* SELECTED INDIVIDUAL PERSON INSPECTOR BANNER */}
                            {selectedMember && (
                                <div
                                    data-testid="lineage-selected-person-banner"
                                    className="rounded-2xl border border-primary/50 bg-primary/[0.08] p-4 flex flex-wrap items-start justify-between gap-3 shadow-sm"
                                >
                                    <div className="space-y-1 min-w-0 flex-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary text-[#121212]">
                                                Selected Person
                                            </span>
                                            <h3 className="font-black text-base">{selectedMember.name}</h3>
                                            {selectedMember.ageOrSpan && (
                                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-light-surface dark:bg-dark-surface text-primary border border-primary/30">
                                                    {selectedMember.ageOrSpan}
                                                </span>
                                            )}
                                            {selectedMember.branchLabel && (
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                                                    {selectedMember.branchLabel}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs font-bold opacity-85">
                                            {selectedMember.role}
                                            {selectedMember.spouse ? ` · Spouse: ${selectedMember.spouse}` : ''}
                                            {selectedMember.parentOrLink ? ` · ${selectedMember.parentOrLink}` : ''}
                                        </p>
                                        <p className="text-xs opacity-85 leading-relaxed">{selectedMember.note}</p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onOpenPassage(
                                                selectedMember.bookIdx,
                                                selectedMember.chapter,
                                                selectedMember.verse
                                            )
                                        }
                                        className="px-3 py-1.5 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0"
                                    >
                                        <BookOpen size={13} /> Read {selectedMember.scriptureRef}
                                    </button>
                                </div>
                            )}

                            {/* VISUAL BRANCHING FAMILY TREE MODE */}
                            {treeDisplayMode === 'branch' ? (
                                isMobile && !allowMobileTreePreview ? (
                                    <DesktopRecommendedBanner
                                        testId="lineage-branch-mobile-banner"
                                        title="Branching Family Tree Best on Tablet or Desktop"
                                        description="Multi-branch genealogy trees with sibling forks are much clearer on a wider display. Use our Mobile Cards view or download Parchments Desktop!"
                                        mobileCompanionLabel="Switch to Mobile Cards View"
                                        onSwitchToMobileCompanion={() => setTreeDisplayMode('list')}
                                        onPreviewAnyway={() => setAllowMobileTreePreview(true)}
                                    />
                                ) : (
                                    <div
                                        data-testid="lineage-visual-branch-tree"
                                        className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 sm:p-5 space-y-4 overflow-x-auto"
                                    >
                                        {membersByGeneration.map(([genIdx, nodes], rowIdx) => (
                                            <div key={genIdx} className="relative">
                                                {/* Connector Stem from Previous Generation */}
                                                {rowIdx > 0 && (
                                                    <div className="flex justify-center -mt-3 mb-2">
                                                        <div className="w-0.5 h-5 bg-primary/50" />
                                                    </div>
                                                )}
                                                <div className="flex items-center gap-2 mb-1.5">
                                                    <span className="text-[9px] font-black uppercase tracking-wider opacity-50">
                                                        Gen {genIdx + 1}
                                                    </span>
                                                    <div className="flex-1 h-px bg-light-border dark:bg-dark-border" />
                                                </div>
                                                <div className="flex flex-wrap justify-center gap-2.5">
                                                    {nodes.map((m) => {
                                                        const isSel = m.id === selectedMember.id;
                                                        return (
                                                            <button
                                                                key={m.id}
                                                                type="button"
                                                                data-testid={`lineage-member-${m.id}`}
                                                                onClick={() => setSelectedMemberId(m.id)}
                                                                className={`min-w-[148px] max-w-[215px] text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                                                                    isSel
                                                                        ? 'bg-primary/20 border-primary shadow-md ring-2 ring-primary/35 scale-[1.02]'
                                                                        : m.highlight
                                                                        ? 'bg-primary/[0.06] border-primary/40 hover:border-primary'
                                                                        : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border hover:border-primary/60'
                                                                }`}
                                                            >
                                                                {m.branchLabel && (
                                                                    <span className="block text-[9px] font-black uppercase text-emerald-500 truncate mb-0.5">
                                                                        {m.branchLabel}
                                                                    </span>
                                                                )}
                                                                <p className="font-black text-xs leading-snug">{m.name}</p>
                                                                <p className="text-[10px] opacity-70 truncate mt-0.5">{m.role}</p>
                                                                {m.ageOrSpan && (
                                                                    <span className="inline-block mt-1 text-[9px] font-black px-1.5 py-0.5 rounded bg-primary/15 text-primary">
                                                                        {m.ageOrSpan}
                                                                    </span>
                                                                )}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )
                            ) : (
                                /* LINEAR CLICKABLE CARDS & MOBILE STEPPER MODE */
                                <div className="space-y-3">
                                    <div className="sm:hidden flex items-center justify-between gap-2 p-2.5 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface">
                                        <button
                                            ref={mobilePrevBtnRef}
                                            type="button"
                                            aria-label="Previous person"
                                            disabled={mobileMemberIdx === 0}
                                            onClick={() => {
                                                const next = Math.max(0, mobileMemberIdx - 1);
                                                setMobileMemberIdx(next);
                                                setSelectedMemberId(selectedTree.members[next].id);
                                                if (next === 0) requestAnimationFrame(() => mobileNextBtnRef.current?.focus());
                                            }}
                                            className="p-1.5 rounded-lg border border-light-border dark:border-dark-border disabled:opacity-30 cursor-pointer"
                                        >
                                            <ChevronLeft size={14} />
                                        </button>
                                        <span className="text-xs font-black" aria-live="polite">
                                            Person {mobileMemberIdx + 1} / {selectedTree.members.length}
                                        </span>
                                        <button
                                            ref={mobileNextBtnRef}
                                            type="button"
                                            aria-label="Next person"
                                            disabled={mobileMemberIdx >= selectedTree.members.length - 1}
                                            onClick={() => {
                                                const next = Math.min(selectedTree.members.length - 1, mobileMemberIdx + 1);
                                                setMobileMemberIdx(next);
                                                setSelectedMemberId(selectedTree.members[next].id);
                                                if (next >= selectedTree.members.length - 1) requestAnimationFrame(() => mobilePrevBtnRef.current?.focus());
                                            }}
                                            className="p-1.5 rounded-lg border border-light-border dark:border-dark-border disabled:opacity-30 cursor-pointer"
                                        >
                                            <ChevronRight size={14} />
                                        </button>
                                    </div>

                                    <div className="relative pl-5 border-l-2 border-primary/35 space-y-2.5">
                                        {selectedTree.members.map((m, idx) => {
                                            const isSel = m.id === selectedMember.id;
                                            return (
                                                <div
                                                    key={m.id}
                                                    data-testid={`lineage-member-${m.id}`}
                                                    onClick={() => {
                                                        setSelectedMemberId(m.id);
                                                        setMobileMemberIdx(idx);
                                                    }}
                                                    className={`relative rounded-2xl border p-3.5 transition-all cursor-pointer ${
                                                        isSel
                                                            ? 'border-primary bg-primary/12 shadow-sm'
                                                            : m.highlight
                                                            ? 'border-primary/40 bg-primary/[0.05] hover:border-primary'
                                                            : 'border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface hover:border-primary/50'
                                                    }`}
                                                >
                                                    <span className="absolute -left-[27px] top-4 w-3.5 h-3.5 rounded-full bg-primary border-2 border-light-background dark:border-dark-background" />
                                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                                        <div>
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <h3 className="font-black text-sm">{m.name}</h3>
                                                                {m.ageOrSpan && (
                                                                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                                                        {m.ageOrSpan}
                                                                    </span>
                                                                )}
                                                                {m.branchLabel && (
                                                                    <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">
                                                                        {m.branchLabel}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-[11px] font-semibold opacity-75 mt-0.5">
                                                                {m.role}
                                                                {m.spouse ? ` · Spouse: ${m.spouse}` : ''}
                                                            </p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                onOpenPassage(m.bookIdx, m.chapter, m.verse);
                                                            }}
                                                            className="px-2.5 py-1 rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border hover:border-primary text-[10px] font-black text-primary cursor-pointer shrink-0"
                                                        >
                                                            {m.scriptureRef} →
                                                        </button>
                                                    </div>
                                                    <p className="text-xs opacity-85 leading-relaxed mt-1.5">{m.note}</p>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}

                            {/* Scholarly Study Note */}
                            <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-3.5 text-xs leading-relaxed opacity-85">
                                <span className="font-black text-[10px] uppercase tracking-wider text-primary flex items-center gap-1 mb-1">
                                    <Sparkles size={12} /> Biblical Context &amp; Research Note
                                </span>
                                {selectedTree.scholarlyNote}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* =================== TAB 3: SYNCHRONIZED KINGS & DYNASTIC TREE =================== */}
            {tab === 'kings' && (
                <div
                    data-testid="lineage-kings-board"
                    className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6"
                >
                    <div className="max-w-6xl mx-auto space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-black tracking-tight">
                                    Kings of Judah (20 · 1 Davidic Trunk) vs. Israel (19 · 9 Dynasties) + Prophets
                                </h2>
                                <p className="text-xs opacity-75 mt-0.5">
                                    Switch between Synchronized Era Cards and the clickable Dynastic Tree showing every single king of Judah and Israel!
                                </p>
                            </div>
                            <div className="flex items-center gap-1 p-1 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface shrink-0">
                                <button
                                    type="button"
                                    data-testid="kings-view-board"
                                    onClick={() => setKingsView('board')}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer ${
                                        kingsView === 'board' ? 'bg-primary text-[#121212]' : 'opacity-70'
                                    }`}
                                >
                                    <List size={12} /> Synchronized Eras
                                </button>
                                <button
                                    type="button"
                                    data-testid="kings-view-tree"
                                    onClick={() => setKingsView('tree')}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer ${
                                        kingsView === 'tree' ? 'bg-primary text-[#121212]' : 'opacity-70'
                                    }`}
                                >
                                    <Network size={12} /> Dynastic Tree (All 39 Kings)
                                </button>
                            </div>
                        </div>

                        {kingsView === 'tree' ? (
                            <div className="space-y-4">
                                {/* Selected Individual Monarch Inspector */}
                                <div
                                    data-testid="kings-selected-monarch-banner"
                                    className="rounded-2xl border border-primary/45 bg-light-surface dark:bg-dark-surface p-4 flex flex-wrap items-start justify-between gap-3 shadow-sm"
                                >
                                    <div className="space-y-1 flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                                {selectedMonarch.kingdom} · {selectedMonarch.dynasty}
                                            </span>
                                            <h3 className="font-black text-base">{selectedMonarch.name}</h3>
                                            <span className="text-xs opacity-70 font-semibold">
                                                {selectedMonarch.reignDates} ({selectedMonarch.yearsReigned})
                                            </span>
                                            <span
                                                className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                                                    selectedMonarch.moralVerdict === 'Good'
                                                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                                        : selectedMonarch.moralVerdict === 'Mixed'
                                                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                                        : 'bg-red-500/15 text-red-700 dark:text-red-400'
                                                }`}
                                            >
                                                {selectedMonarch.moralVerdict}
                                            </span>
                                        </div>
                                        <p className="text-xs opacity-85">{selectedMonarch.highlight}</p>
                                        <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                                            Prophets during reign: {selectedMonarch.prophets.join(' · ')}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                onOpenPassage(
                                                    selectedMonarch.bookIdx,
                                                    selectedMonarch.chapter,
                                                    selectedMonarch.verse
                                                )
                                            }
                                            className="px-3 py-1.5 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <BookOpen size={13} /> {selectedMonarch.scriptureRef}
                                        </button>
                                        {onJumpToMap && (selectedMonarch.mapBattleId || selectedMonarch.mapJourneyId) && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onJumpToMap({
                                                        battleId: selectedMonarch.mapBattleId,
                                                        journeyId: selectedMonarch.mapJourneyId,
                                                    })
                                                }
                                                className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
                                            >
                                                <MapPin size={13} className="text-primary" /> Map
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Dual Dynastic Trunks (Stacks cleanly 1-col on mobile, side-by-side on md+!) */}
                                <div
                                    data-testid="kings-dynastic-tree-grid"
                                    className="grid grid-cols-1 md:grid-cols-2 gap-4"
                                >
                                    {/* JUDAH: 1 Unbroken Golden Davidic Trunk */}
                                    <div className="rounded-2xl border border-amber-500/35 bg-light-surface dark:bg-dark-surface p-4 space-y-2">
                                        <div className="pb-2 border-b border-light-border dark:border-dark-border">
                                            <h3 className="font-black text-sm text-amber-700 dark:text-amber-400">
                                                Judah — 1 Unbroken Davidic Trunk (20 Rulers)
                                            </h3>
                                            <p className="text-[10.5px] opacity-70">
                                                God kept His 2 Samuel 7 covenant lamp burning from David → Jehoiachin → Messiah!
                                            </p>
                                        </div>
                                        <div className="relative pl-5 border-l-2 border-amber-500/70 space-y-1.5">
                                            {INDIVIDUAL_JUDAH_KINGS.map((k) => {
                                                const active = selectedMonarch.id === k.id;
                                                return (
                                                    <button
                                                        key={k.id}
                                                        type="button"
                                                        data-testid={`king-node-${k.id}`}
                                                        onClick={() => setSelectedMonarch(k)}
                                                        className={`w-full text-left px-3 py-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 relative ${
                                                            active
                                                                ? 'bg-primary/20 border-primary shadow-xs'
                                                                : k.dynastyNum === 0
                                                                ? 'bg-red-500/10 border-red-500/40'
                                                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border hover:border-primary/50'
                                                        }`}
                                                    >
                                                        <span
                                                            className={`absolute -left-[26px] w-3 h-3 rounded-full border-2 border-light-surface dark:border-dark-surface ${
                                                                k.moralVerdict === 'Good'
                                                                    ? 'bg-emerald-500'
                                                                    : k.moralVerdict === 'Mixed'
                                                                    ? 'bg-amber-500'
                                                                    : 'bg-red-500'
                                                            }`}
                                                        />
                                                        <div className="min-w-0">
                                                            <span className="font-black text-xs block truncate">{k.name}</span>
                                                            <span className="text-[10px] opacity-65">
                                                                {k.reignDates} · {k.yearsReigned}
                                                            </span>
                                                        </div>
                                                        <span
                                                            className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full shrink-0 ${
                                                                k.moralVerdict === 'Good'
                                                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                                                    : k.moralVerdict === 'Mixed'
                                                                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                                                    : 'bg-red-500/15 text-red-700 dark:text-red-400'
                                                            }`}
                                                        >
                                                            {k.moralVerdict}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* ISRAEL: 19 Kings Across 9 Severed Dynasties */}
                                    <div className="rounded-2xl border border-red-500/35 bg-light-surface dark:bg-dark-surface p-4 space-y-2">
                                        <div className="pb-2 border-b border-light-border dark:border-dark-border">
                                            <h3 className="font-black text-sm text-red-700 dark:text-red-400">
                                                Israel (North) — 19 Kings Across 9 Severed Dynasties
                                            </h3>
                                            <p className="text-[10.5px] opacity-70">
                                                Every ⚡ divider marks an assassination or military coup ending the prior dynasty until 722 BC!
                                            </p>
                                        </div>
                                        <div className="space-y-1.5">
                                            {INDIVIDUAL_ISRAEL_KINGS.map((k, idx) => {
                                                const prev = INDIVIDUAL_ISRAEL_KINGS[idx - 1];
                                                const newDynasty = !prev || prev.dynastyNum !== k.dynastyNum;
                                                const active = selectedMonarch.id === k.id;
                                                return (
                                                    <React.Fragment key={k.id}>
                                                        {newDynasty && idx > 0 && (
                                                            <div className="flex items-center gap-1.5 py-1 text-[9.5px] font-black uppercase tracking-wider text-red-700 dark:text-red-400">
                                                                <Zap size={11} />
                                                                <span>Coup / Severed Dynasty → {k.dynasty}</span>
                                                                <div className="flex-1 h-px bg-red-500/35" />
                                                            </div>
                                                        )}
                                                        <button
                                                            type="button"
                                                            data-testid={`king-node-${k.id}`}
                                                            onClick={() => setSelectedMonarch(k)}
                                                            className={`w-full text-left px-3 py-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                                                active
                                                                    ? 'bg-primary/20 border-primary shadow-xs'
                                                                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border hover:border-red-400/60'
                                                            }`}
                                                        >
                                                            <div className="min-w-0">
                                                                <span className="font-black text-xs block truncate">{k.name}</span>
                                                                <span className="text-[10px] opacity-65">
                                                                    {k.dynasty} · {k.reignDates} ({k.yearsReigned})
                                                                </span>
                                                            </div>
                                                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-400 shrink-0">
                                                                Dyn #{k.dynastyNum}
                                                            </span>
                                                        </button>
                                                    </React.Fragment>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* SYNCHRONIZED DUAL-TRACK ERA CARDS */
                            <div className="space-y-3">
                                {SYNCHRONIZED_KINGS_BOARD.map((row) => (
                                    <div
                                        key={row.eraLabel}
                                        className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-3.5 sm:p-4 space-y-2.5 shadow-xs"
                                    >
                                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-light-border dark:border-dark-border">
                                            <div className="flex items-center gap-2">
                                                <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary text-[10px] font-black">
                                                    {row.approxPeriod}
                                                </span>
                                                <h3 className="font-black text-sm">{row.eraLabel}</h3>
                                            </div>
                                            <span className="text-[11px] font-bold text-amber-500">
                                                Prophets: {row.prophetsActive}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                            <div>
                                                <p className="text-[10px] font-black uppercase tracking-wider opacity-55 mb-1.5">
                                                    {row.judah?.kingdom === 'United'
                                                        ? 'United Kingdom (12 Tribes)'
                                                        : 'Southern Kingdom · Judah (Davidic Line)'}
                                                </p>
                                                {row.judah ? (
                                                    renderMonarchCard(row.judah)
                                                ) : (
                                                    <div className="p-3 rounded-xl border border-dashed border-light-border dark:border-dark-border text-xs opacity-50">
                                                        —
                                                    </div>
                                                )}
                                            </div>

                                            <div>
                                                <p className="text-[10px] font-black uppercase tracking-wider opacity-55 mb-1.5">
                                                    Northern Kingdom · Israel (9 Dynasties)
                                                </p>
                                                {row.israel ? (
                                                    renderMonarchCard(row.israel)
                                                ) : (
                                                    <div className="p-3 rounded-xl border border-dashed border-light-border dark:border-dark-border text-xs opacity-55 italic">
                                                        {row.eraLabel === 'United Monarchy'
                                                            ? 'All 12 tribes united under Jerusalem.'
                                                            : 'Northern Kingdom exiled by Assyria in 722 BC.'}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};
export default BiblicalLineageStudio;
