/**
 * BiblicalLineageStudio — Complete Biblical Genealogies (with Ages), Patriarch Lifespan Overlap Chart,
 * Priesthood Succession, 12 Judges, Dual Messianic Lines, NT Herodian Dynasty, and Synchronized
 * Dual-Track Kings of Judah & Israel + Contemporary Prophets.
 *
 * Responsive by design:
 *  - Desktop/Tablet: Visual Lifespan Overlap Timeline + Dual-Track Kings/Prophets Board + Interactive Family Cards
 *  - Mobile: Clean Vertical Era Cards & Lineage Stepper (never cramped wide grids!)
 *  - Cross-wing navigation: Jump directly to Threads Reader OR to a King's battle/journey on the Bible Map!
 *  - 1-Click "Send Markdown Table to Note" via atlasNoteBridge
 */
import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import {
    PATRIARCH_LIFESPANS,
    BIBLICAL_LINEAGE_TREES,
    SYNCHRONIZED_KINGS_BOARD,
    type LineageTreeDef,
    type MonarchEntry,
} from '@/lib/atlas/atlasLineageData';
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
}

export const BiblicalLineageStudio: React.FC<BiblicalLineageStudioProps> = ({
    onOpenPassage,
    onSendToNote,
    onJumpToMap,
}) => {
    const [tab, setTab] = useState<'lifespans' | 'trees' | 'kings'>('lifespans');
    const [selectedPatriarchId, setSelectedPatriarchId] = useState<string>('methuselah');
    const [selectedTreeId, setSelectedTreeId] = useState<string>(BIBLICAL_LINEAGE_TREES[0].id);
    const [mobileMemberIdx, setMobileMemberIdx] = useState<number>(0);

    const selectedPatriarch = useMemo(
        () => PATRIARCH_LIFESPANS.find((p) => p.id === selectedPatriarchId) || PATRIARCH_LIFESPANS[0],
        [selectedPatriarchId]
    );

    const selectedTree = useMemo<LineageTreeDef>(
        () => BIBLICAL_LINEAGE_TREES.find((t) => t.id === selectedTreeId) || BIBLICAL_LINEAGE_TREES[0],
        [selectedTreeId]
    );

    const handleSendLifespansToNote = () => {
        const rows = PATRIARCH_LIFESPANS.map((p) => [
            p.name,
            `AM ${p.birthAM}`,
            p.ageAtSon ? String(p.ageAtSon) : '—',
            `${p.lifespan} yrs`,
            `AM ${p.deathAM}`,
            p.scriptureRef,
        ]);
        const html = `<h2>Biblical Patriarch Lifespans (Adam → Joseph)</h2><p>Masoretic Text Anno Mundi chronology (Flood = AM 1656). Note how Adam overlapped Lamech, and Shem outlived Abraham!</p>${buildAtlasHtmlTable(
            ['Patriarch', 'Born', 'Age at Son', 'Lifespan', 'Died', 'Scripture'],
            rows
        )}`;
        onSendToNote({
            title: 'Patriarch Lifespans & Overlaps (Adam → Joseph)',
            reference: 'Genesis 5; 11; 25–50',
            html,
            summary: '23 patriarchs with exact ages, Flood year (AM 1656), and generational overlaps.',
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
            ['Person / Group', 'Role', 'Age / Span', 'Scripture', 'Key Note'],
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
        const rows = SYNCHRONIZED_KINGS_BOARD.map((r) => [
            `${r.eraLabel} (${r.approxPeriod})`,
            r.judah ? `${r.judah.name} [${r.judah.moralVerdict}]` : '—',
            r.israel ? `${r.israel.name} [${r.israel.dynasty}]` : '—',
            r.prophetsActive,
        ]);
        const html = `<h2>Synchronized Kings of Judah &amp; Israel + Prophets</h2>${buildAtlasHtmlTable(
            ['Era', 'Judah (Davidic Dynasty)', 'Israel (9 Dynasties)', 'Contemporary Prophets'],
            rows
        )}`;
        onSendToNote({
            title: 'Kings of Judah & Israel + Contemporary Prophets',
            reference: '1–2 Kings · 1–2 Chronicles',
            html,
            summary: '20 Kings of Judah, 19 Kings of Israel (9 dynasties), and aligned Prophets.',
            sourceWing: 'genealogies',
        });
    };

    const maxAM = 2350;
    const floodPct = (1656 / maxAM) * 100;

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
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : m.moralVerdict === 'Mixed'
                                ? 'bg-amber-500/15 text-amber-500'
                                : 'bg-red-500/15 text-red-400'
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

    return (
        <div
            data-testid="atlas-lineage-studio"
            className="w-full h-full flex flex-col overflow-hidden bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary"
        >
            {/* Sub-Navigation Bar */}
            <div className="px-4 py-2.5 border-b border-light-border dark:border-dark-border bg-light-surface/90 dark:bg-dark-surface/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                        type="button"
                        data-testid="lineage-tab-lifespans"
                        onClick={() => setTab('lifespans')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            tab === 'lifespans'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Clock size={13} /> Patriarch Lifespans (Adam→Joseph)
                    </button>
                    <button
                        type="button"
                        data-testid="lineage-tab-trees"
                        onClick={() => setTab('trees')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            tab === 'trees'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <GitBranch size={13} /> All Genealogies, Priesthood &amp; Herods ({BIBLICAL_LINEAGE_TREES.length})
                    </button>
                    <button
                        type="button"
                        data-testid="lineage-tab-kings"
                        onClick={() => setTab('kings')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            tab === 'kings'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Crown size={13} /> Synchronized Kings &amp; Prophets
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
                    className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                    <PenLine size={13} className="text-primary" /> Insert Table into Note
                </button>
            </div>

            {/* TAB 1: PATRIARCH LIFESPAN OVERLAP TIMELINE (GEN 5 & 11–50) */}
            {tab === 'lifespans' && (
                <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
                    <div className="max-w-5xl mx-auto space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-black tracking-tight">
                                    Patriarchal Lifespan Overlap Timeline (Adam → Joseph)
                                </h2>
                                <p className="text-xs opacity-75 mt-0.5">
                                    Click any patriarch bar to inspect exact biblical ages &amp; surprising generational overlaps (notice Methuselah’s death in AM 1656 — the exact year of the Flood — and Shem outliving Abraham!).
                                </p>
                            </div>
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
                                    <span className="text-[11px] opacity-65">
                                        AM {selectedPatriarch.birthAM} → AM {selectedPatriarch.deathAM}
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

                        {/* Visual Overlap Bars */}
                        <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-3 sm:p-4 space-y-1.5 relative overflow-x-auto">
                            <div className="min-w-[540px] relative space-y-1.5">
                                {/* Vertical Flood Line Marker (AM 1656) */}
                                <div
                                    className="absolute top-0 bottom-0 border-l-2 border-dashed border-sky-400/75 pointer-events-none z-10"
                                    style={{ left: `calc(110px + (100% - 110px) * ${(floodPct / 100).toFixed(4)})` }}
                                >
                                    <span className="absolute -top-1 left-1 px-1.5 py-0.5 rounded bg-sky-500 text-white text-[9px] font-black whitespace-nowrap">
                                        FLOOD (AM 1656)
                                    </span>
                                </div>

                                <div className="h-5" />
                                {PATRIARCH_LIFESPANS.map((p) => {
                                    const startPct = (p.birthAM / maxAM) * 100;
                                    const widthPct = Math.max(2, (p.lifespan / maxAM) * 100);
                                    const isSel = p.id === selectedPatriarch.id;
                                    const barColor =
                                        p.era === 'Pre-Flood (Gen 5)'
                                            ? '#f59e0b'
                                            : p.era === 'Post-Flood (Gen 11)'
                                                ? '#38bdf8'
                                                : '#10b981';

                                    return (
                                        <button
                                            key={p.id}
                                            type="button"
                                            data-testid={`patriarch-bar-${p.id}`}
                                            onClick={() => setSelectedPatriarchId(p.id)}
                                            className={`w-full flex items-center gap-2 py-0.5 px-1 rounded-lg transition-colors cursor-pointer ${
                                                isSel ? 'bg-primary/12' : 'hover:bg-light-background dark:hover:bg-dark-background'
                                            }`}
                                        >
                                            <span className="w-[104px] text-left text-[11px] font-bold truncate shrink-0">
                                                {p.name}
                                            </span>
                                            <div className="flex-1 h-5 bg-light-background/70 dark:bg-dark-background/70 rounded-full relative overflow-hidden">
                                                <div
                                                    className="absolute top-0.5 bottom-0.5 rounded-full flex items-center justify-end pr-2 text-[9px] font-black text-[#121212] transition-all"
                                                    style={{
                                                        left: `${startPct}%`,
                                                        width: `${widthPct}%`,
                                                        backgroundColor: barColor,
                                                        opacity: isSel ? 1 : 0.78,
                                                    }}
                                                >
                                                    {p.lifespan}y
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <p className="text-[10.5px] opacity-65 flex items-center gap-1.5">
                            <Info size={12} className="shrink-0 text-primary" />
                            Based on Masoretic Hebrew numbers (Gen 5 &amp; 11). Note: Septuagint (LXX) manuscripts add ~100 years to several fathering ages, placing the Flood later while preserving the same rapid post-Flood lifespan decline. Attribution: Theographic Bible Metadata (CC BY-SA 4.0).
                        </p>
                    </div>
                </div>
            )}

            {/* TAB 2: ALL GENEALOGIES, PRIESTHOOD, JUDGES, MESSIANIC LINES & HERODS */}
            {tab === 'trees' && (
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
                    {/* Left Lineage Selector */}
                    <aside className="w-full lg:w-[320px] max-h-[26vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface overflow-y-auto custom-scrollbar p-2.5 space-y-1.5 shrink-0">
                        {BIBLICAL_LINEAGE_TREES.map((tree) => {
                            const active = tree.id === selectedTree.id;
                            return (
                                <button
                                    key={tree.id}
                                    type="button"
                                    data-testid={`lineage-tree-${tree.id}`}
                                    onClick={() => {
                                        setSelectedTreeId(tree.id);
                                        setMobileMemberIdx(0);
                                    }}
                                    className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                                        active
                                            ? 'bg-primary/15 border-primary/50 shadow-xs'
                                            : 'bg-light-background/70 dark:bg-dark-background/70 border-light-border dark:border-dark-border hover:border-primary/35'
                                    }`}
                                >
                                    <span className="text-[9px] font-black uppercase tracking-wider text-primary block">
                                        {tree.category}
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

                    {/* Right Interactive Lineage Stage (Vertical Connected Tree on Desktop + Stepper Card on Mobile!) */}
                    <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar p-4 sm:p-6">
                        <div className="max-w-3xl mx-auto space-y-4">
                            <div className="space-y-1">
                                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                    {selectedTree.category} · {selectedTree.scriptureSpan}
                                </span>
                                <h2 className="text-lg sm:text-xl font-black tracking-tight">
                                    {selectedTree.title}
                                </h2>
                                <p className="text-xs opacity-80">{selectedTree.subtitle}</p>
                            </div>

                            {/* Mobile Quick Stepper Bar */}
                            <div className="sm:hidden flex items-center justify-between gap-2 p-2.5 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface">
                                <button
                                    type="button"
                                    disabled={mobileMemberIdx === 0}
                                    onClick={() => setMobileMemberIdx((i) => Math.max(0, i - 1))}
                                    className="p-1.5 rounded-lg border border-light-border dark:border-dark-border disabled:opacity-30 cursor-pointer"
                                >
                                    <ChevronLeft size={14} />
                                </button>
                                <span className="text-xs font-black">
                                    Step {mobileMemberIdx + 1} / {selectedTree.members.length}
                                </span>
                                <button
                                    type="button"
                                    disabled={mobileMemberIdx >= selectedTree.members.length - 1}
                                    onClick={() =>
                                        setMobileMemberIdx((i) =>
                                            Math.min(selectedTree.members.length - 1, i + 1)
                                        )
                                    }
                                    className="p-1.5 rounded-lg border border-light-border dark:border-dark-border disabled:opacity-30 cursor-pointer"
                                >
                                    <ChevronRight size={14} />
                                </button>
                            </div>

                            {/* Connected Lineage Nodes */}
                            <div className="relative pl-5 border-l-2 border-primary/35 space-y-3">
                                {selectedTree.members.map((m, idx) => (
                                    <div
                                        key={`${m.name}-${idx}`}
                                        className={`relative rounded-2xl border p-3.5 transition-all ${
                                            m.highlight
                                                ? 'border-primary/45 bg-primary/[0.06]'
                                                : 'border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface'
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
                                                </div>
                                                <p className="text-[11px] font-semibold opacity-75 mt-0.5">
                                                    {m.role}
                                                    {m.parentOrLink ? ` · ${m.parentOrLink}` : ''}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => onOpenPassage(m.bookIdx, m.chapter, m.verse)}
                                                className="px-2.5 py-1 rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border hover:border-primary text-[10px] font-black text-primary cursor-pointer shrink-0"
                                            >
                                                {m.scriptureRef} →
                                            </button>
                                        </div>
                                        <p className="text-xs opacity-85 leading-relaxed mt-1.5">{m.note}</p>
                                    </div>
                                ))}
                            </div>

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

            {/* TAB 3: SYNCHRONIZED DUAL-TRACK KINGS OF JUDAH & ISRAEL + CONTEMPORARY PROPHETS */}
            {tab === 'kings' && (
                <div
                    data-testid="lineage-kings-board"
                    className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6"
                >
                    <div className="max-w-6xl mx-auto space-y-4">
                        <div>
                            <h2 className="text-lg font-black tracking-tight">
                                Synchronized Kings of Judah (20) &amp; Israel (19 across 9 Dynasties) + Prophets
                            </h2>
                            <p className="text-xs opacity-75 mt-0.5">
                                Compare Judah’s single unbroken Davidic covenant line against Israel’s nine turbulent northern dynasties — with the exact Prophets God sent to speak to each era!
                            </p>
                        </div>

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
                    </div>
                </div>
            )}
        </div>
    );
};
export default BiblicalLineageStudio;
