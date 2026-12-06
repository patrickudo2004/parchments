/**
 * BiblicalScaleStudio v2 — Architectural Cutaway Art, Orthographic Multi-View Blueprints
 * (Illustrated / Top Plan / Side Elevation / Front Elevation / Cross-Section & Materials),
 * Live-FX Weights, Measures & Currency Converter (with Clickable Strong's Terms),
 * and Full-Bible Precious Metals, Gemstones, Eden's 4 Rivers & Sacred Materials Treasury!
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
    Ruler,
    Scale,
    BookOpen,
    PenLine,
    Sparkles,
    Eye,
    Info,
    ArrowRightLeft,
    Gem,
    RefreshCw,
    Layers,
    Compass,
    ExternalLink,
    Coins,
} from 'lucide-react';
import {
    BIBLICAL_STRUCTURES,
    BIBLICAL_UNITS,
    formatCubitValue,
    type BiblicalStructureDef,
    type CubitStandard,
    type DimensionHotspot,
    type ScaleViewAngle,
    type UnitSystem,
} from '@/lib/atlas/atlasScaleData';
import {
    BIBLICAL_GEMS_AND_MATERIALS,
    BIBLICAL_TREASURE_PRESETS,
    CURRENCY_META,
    FOUR_RIVERS_OF_EDEN,
    fetchLiveMarkets,
    formatMoneyCompact,
    loadCachedMarkets,
    type BiblicalGemOrMaterial,
    type DisplayCurrencyCode,
    type LiveMarketSnapshot,
} from '@/lib/atlas/atlasTreasuryData';
import { useUIStore } from '@/stores/uiStore';
import {
    type AtlasNoteSnippet,
    buildAtlasHtmlTable,
    escapeAtlasHtml,
} from '@/lib/atlas/atlasNoteBridge';

interface BiblicalScaleStudioProps {
    isDark: boolean;
    onOpenPassage: (bookIdx: number, chapter: number, verse?: number | null) => void;
    onSendToNote: (snippet: AtlasNoteSnippet) => void;
    initialTab?: 'blueprints' | 'converter' | 'treasury';
    initialStructureId?: string | null;
    deepLinkNonce?: number;
}

const TROY_OZ_GRAMS = 31.1035;

function getBadgeTextColor(hex: string): string {
    const h = hex.toLowerCase();
    if (
        h === '#fbbf24' ||
        h === '#f59e0b' ||
        h === '#eab308' ||
        h === '#fb923c' ||
        h === '#7dd3fc' ||
        h === '#38bdf8' ||
        h === '#cbd5e1' ||
        h === '#94a3b8' ||
        h === '#10b981'
    ) {
        return '#0f172a';
    }
    return '#ffffff';
}

function getDistinctAnglesForStructure(st: BiblicalStructureDef): Array<{ id: ScaleViewAngle; label: string }> {
    const out: Array<{ id: ScaleViewAngle; label: string }> = [];
    if (st.illustrationUrl) {
        out.push({ id: 'illustrated', label: 'Illustrated Cutaway' });
    }
    switch (st.blueprintKind) {
        case 'ark':
            out.push(
                { id: 'side', label: 'Side Elevation' },
                { id: 'top', label: 'Top (Plan)' },
                { id: 'front', label: 'Front Cross-Section' }
            );
            break;
        case 'tabernacle':
            out.push(
                { id: 'top', label: 'Top (Plan)' },
                { id: 'side', label: 'Side & 4-Layer Roof' },
                { id: 'front', label: 'East Front View' }
            );
            break;
        case 'ark-covenant':
            out.push(
                { id: 'side', label: 'Exterior Elevation' },
                { id: 'section', label: 'Interior Contents' }
            );
            break;
        case 'solomon-temple':
        case 'herod-temple':
            out.push(
                { id: 'top', label: 'Floor Plan' },
                { id: 'front', label: 'East Facade' }
            );
            break;
        case 'ezekiel-temple':
            out.push({ id: 'top', label: 'Top (Plan)' });
            break;
        case 'aarons-garments':
        case 'armor-of-god':
        case 'daniel-statue':
            out.push({ id: 'front', label: 'Front Elevation' });
            break;
        case 'new-jerusalem':
            out.push({ id: 'iso', label: 'Isometric 3D View' });
            break;
        case 'flying-scroll':
            out.push({ id: 'side', label: 'Scroll Elevation' });
            break;
        default:
            out.push({ id: 'side', label: 'Measured Elevation' });
            break;
    }
    return out;
}

function getHotspotMatchingAngle(st: BiblicalStructureDef): ScaleViewAngle {
    if (
        st.blueprintKind === 'tabernacle' ||
        st.blueprintKind === 'solomon-temple' ||
        st.blueprintKind === 'herod-temple' ||
        st.blueprintKind === 'ezekiel-temple'
    ) {
        return 'top';
    }
    if (
        st.blueprintKind === 'aarons-garments' ||
        st.blueprintKind === 'armor-of-god' ||
        st.blueprintKind === 'daniel-statue'
    ) {
        return 'front';
    }
    if (st.blueprintKind === 'new-jerusalem') {
        return 'iso';
    }
    return 'side';
}

export const BiblicalScaleStudio: React.FC<BiblicalScaleStudioProps> = ({
    isDark,
    onOpenPassage,
    onSendToNote,
    initialTab,
    initialStructureId = null,
    deepLinkNonce = 0,
}) => {
    const { toggleStrongsModal } = useUIStore();

    const [studioTab, setStudioTab] = useState<'blueprints' | 'converter' | 'treasury'>(initialTab || 'blueprints');
    const [categoryFilter, setCategoryFilter] = useState<'All' | BiblicalStructureDef['category']>('All');
    const [selectedId, setSelectedId] = useState<string>(initialStructureId || BIBLICAL_STRUCTURES[0].id);
    const [cubitStd, setCubitStd] = useState<CubitStandard>('standard');
    const [unitSys, setUnitSys] = useState<UnitSystem>('imperial');
    const [showModernScale, setShowModernScale] = useState(true);
    const [showCubitHelp, setShowCubitHelp] = useState(false);
    const [viewAngle, setViewAngle] = useState<ScaleViewAngle>('illustrated');
    const [activeHotspot, setActiveHotspot] = useState<DimensionHotspot | null>(null);
    const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

    // Converter & Live Market state
    const [convCategory, setConvCategory] = useState<'Length' | 'Weight' | 'Liquid' | 'Dry' | 'Currency'>('Length');
    const [convAmount, setConvAmount] = useState<string>('300');
    const [convUnitId, setConvUnitId] = useState<string>('cubit');
    const [currency, setCurrency] = useState<DisplayCurrencyCode>('USD');
    const [dailyWageUsd, setDailyWageUsd] = useState<string>('120');
    const [markets, setMarkets] = useState<LiveMarketSnapshot>(() => loadCachedMarkets());
    const [refreshingMarkets, setRefreshingMarkets] = useState(false);

    // Treasury cluster filter
    const [gemCluster, setGemCluster] = useState<'All' | BiblicalGemOrMaterial['cluster']>('All');

    useEffect(() => {
        let alive = true;
        fetchLiveMarkets(false).then((snap) => {
            if (alive) setMarkets(snap);
        });
        return () => {
            alive = false;
        };
    }, []);

    const handleRefreshMarkets = async () => {
        setRefreshingMarkets(true);
        try {
            const snap = await fetchLiveMarkets(true);
            setMarkets(snap);
        } finally {
            setRefreshingMarkets(false);
        }
    };

    // Apply deep-links from Atlas Quick Search
    useEffect(() => {
        if (!deepLinkNonce) return;
        if (initialTab) setStudioTab(initialTab);
        if (initialStructureId) {
            const st = BIBLICAL_STRUCTURES.find((s) => s.id === initialStructureId);
            if (st) {
                setCategoryFilter('All');
                setSelectedId(st.id);
                setCubitStd(st.defaultCubit);
                setActiveHotspot(st.hotspots[0] || null);
                const angles = getDistinctAnglesForStructure(st);
                setViewAngle(angles[0]?.id || 'side');
            }
        }
    }, [deepLinkNonce, initialTab, initialStructureId]);

    const selected = useMemo(
        () => BIBLICAL_STRUCTURES.find((s) => s.id === selectedId) || BIBLICAL_STRUCTURES[0],
        [selectedId]
    );

    const availableAngles = useMemo(() => getDistinctAnglesForStructure(selected), [selected]);
    const hasWorkingIllustration = Boolean(selected.illustrationUrl && !failedImages[selected.id]);

    // Ensure viewAngle is always one of the distinct supported views for this structure
    const effectiveViewAngle: ScaleViewAngle = useMemo(() => {
        if (viewAngle === 'illustrated' && !hasWorkingIllustration) {
            return availableAngles.find((a) => a.id !== 'illustrated')?.id || 'side';
        }
        if (availableAngles.some((a) => a.id === viewAngle)) return viewAngle;
        return availableAngles[0]?.id || 'side';
    }, [viewAngle, hasWorkingIllustration, availableAngles]);

    const filteredStructures = useMemo(() => {
        if (categoryFilter === 'All') return BIBLICAL_STRUCTURES;
        return BIBLICAL_STRUCTURES.filter((s) => s.category === categoryFilter);
    }, [categoryFilter]);

    const currentHotspot = activeHotspot || selected.hotspots[0] || null;

    const handleSelectStructure = (st: BiblicalStructureDef) => {
        setSelectedId(st.id);
        setCubitStd(st.defaultCubit);
        setActiveHotspot(st.hotspots[0] || null);
        if (st.illustrationUrl) {
            setViewAngle('illustrated');
        } else {
            setViewAngle(getHotspotMatchingAngle(st));
        }
    };

    const formatStructureSummaryDim = (st: BiblicalStructureDef): string => {
        if (st.customDims) {
            return unitSys === 'metric' ? st.customDims.metric : st.customDims.imperial;
        }
        if (!st.cubitsDims) return st.biblicalHeadline;
        const parts: string[] = [];
        if (st.cubitsDims.l) parts.push(`${formatCubitValue(st.cubitsDims.l, cubitStd, unitSys)} L`);
        if (st.cubitsDims.w) parts.push(`${formatCubitValue(st.cubitsDims.w, cubitStd, unitSys)} W`);
        if (st.cubitsDims.h) parts.push(`${formatCubitValue(st.cubitsDims.h, cubitStd, unitSys)} H`);
        return parts.join(' × ');
    };

    const formatHotspotDim = (hs: DimensionHotspot): string => {
        if (hs.customImperial || hs.customMetric) {
            return unitSys === 'metric' ? hs.customMetric || hs.biblicalMeasure : hs.customImperial || hs.biblicalMeasure;
        }
        const parts: string[] = [];
        if (hs.cubitsLength) parts.push(`${formatCubitValue(hs.cubitsLength, cubitStd, unitSys)} L`);
        if (hs.cubitsWidth) parts.push(`${formatCubitValue(hs.cubitsWidth, cubitStd, unitSys)} W`);
        if (hs.cubitsHeight) parts.push(`${formatCubitValue(hs.cubitsHeight, cubitStd, unitSys)} H`);
        return parts.length > 0 ? parts.join(' × ') : hs.biblicalMeasure;
    };

    const handleSendToNote = () => {
        const rows = selected.hotspots.map((hs) => [
            hs.label,
            hs.biblicalMeasure,
            formatHotspotDim(hs),
            hs.scriptureRef,
        ]);
        const materialsHtml = selected.materialsBreakdown
            ? `<h3>Sacred Materials & Construction</h3>${buildAtlasHtmlTable(
                  ['Layer / Component', 'Biblical Material', 'Scripture', 'Theological Note'],
                  selected.materialsBreakdown.map((m) => [m.layer, m.material, m.scripture, m.meaning])
              )}`
            : '';
        const html = `<h2>${escapeAtlasHtml(selected.name)} (${escapeAtlasHtml(selected.scriptureRef)})</h2><p><strong>Biblical Measure:</strong> ${escapeAtlasHtml(selected.biblicalHeadline)} · <strong>Modern Scale:</strong> ${escapeAtlasHtml(formatStructureSummaryDim(selected))}</p><p>${escapeAtlasHtml(selected.summary)}</p>${buildAtlasHtmlTable(
            ['Component', 'Biblical Text', `Converted (${cubitStd === 'royal' ? 'Royal Cubit' : 'Standard Cubit'})`, 'Reference'],
            rows
        )}${materialsHtml}<p><em>Scholarly Note: ${escapeAtlasHtml(selected.scholarlyNote)}</em></p>`;
        onSendToNote({
            title: `Biblical Scale — ${selected.name}`,
            reference: selected.scriptureRef,
            html,
            summary: `${selected.biblicalHeadline} · ${selected.modernBadge}`,
            sourceWing: 'scale-studio',
        });
    };

    const handleSendTreasuryToNote = () => {
        const wage = Math.max(1, parseFloat(dailyWageUsd) || 120);
        const rows = BIBLICAL_TREASURE_PRESETS.map((t) => {
            const usd = computeTreasureUsd(t, markets, wage);
            return [
                t.name,
                t.biblicalQty,
                formatMoneyCompact(usd, currency, markets.fxRates),
                t.scriptureRef,
            ];
        });
        const html = `<h2>Biblical Treasury & Modern Metal Valuation (${currency})</h2><p>Calculated using ${markets.isLive ? `live market spot rates (${escapeAtlasHtml(markets.updatedAt)})` : 'offline baseline rates'}: Gold $${markets.goldUsdPerOz.toFixed(0)}/oz · Silver $${markets.silverUsdPerOz.toFixed(2)}/oz · Reference Daily Wage $${wage}/day.</p>${buildAtlasHtmlTable(
            ['Biblical Treasure', 'Scripture Quantity', `Estimated Today (${currency})`, 'Reference'],
            rows
        )}`;
        onSendToNote({
            title: `Biblical Treasury Valuation (${currency})`,
            reference: 'Exod 25:39; 1 Kgs 10:10; Matt 26:15',
            html,
            summary: `Live ${currency} valuation of 7 biblical treasures`,
            sourceWing: 'scale-studio',
        });
    };

    const handleSendConversionToNote = () => {
        const rows = categoryUnits.map((u) => [
            `${u.name} (${u.hebrewGreek} · ${u.strongsId})`,
            (baseTotal / u.baseFactor).toLocaleString(undefined, { maximumFractionDigits: 2 }),
            `${u.imperialNote} / ${u.metricNote}`,
            u.scriptureExample,
        ]);
        const html = `<h2>Biblical ${escapeAtlasHtml(convCategory)} Conversion — ${escapeAtlasHtml(convAmount)} ${escapeAtlasHtml(activeConvUnit.name)}</h2>${buildAtlasHtmlTable(
            ['Biblical Unit', 'Equivalent Amount', 'Modern Baseline', 'Scripture Example'],
            rows
        )}`;
        onSendToNote({
            title: `Biblical ${convCategory} — ${convAmount} ${activeConvUnit.name}`,
            reference: activeConvUnit.scriptureExample,
            html,
            summary: `${convAmount} ${activeConvUnit.name} converted across all ${convCategory.toLowerCase()} units`,
            sourceWing: 'scale-studio',
        });
    };

    const handleSendGemsToNote = () => {
        const rows = filteredGems.map((g) => [
            `${g.name} (${g.originalScript} · ${g.strongsId})`,
            g.modernIdentity,
            g.marketRangeUsd,
            g.scriptureRef,
        ]);
        const html = `<h2>Biblical Gemstones & Sacred Materials (${escapeAtlasHtml(gemCluster)})</h2>${buildAtlasHtmlTable(
            ['Material & Hebrew/Greek', 'Modern Mineral ID', 'Market Range', 'Scripture'],
            rows
        )}`;
        onSendToNote({
            title: `Biblical Gems & Materials — ${gemCluster}`,
            reference: 'Gen 2:12; Exod 28:17; Rev 21:19',
            html,
            summary: `${filteredGems.length} biblical gemstones, spices & woods`,
            sourceWing: 'scale-studio',
        });
    };

    // Converter calculation
    const categoryUnits = useMemo(
        () => BIBLICAL_UNITS.filter((u) => u.category === convCategory),
        [convCategory]
    );
    const activeConvUnit =
        categoryUnits.find((u) => u.id === convUnitId) || categoryUnits[0] || BIBLICAL_UNITS[0];
    const numericAmount = Math.max(0, parseFloat(convAmount) || 0);
    const baseTotal = numericAmount * activeConvUnit.baseFactor;
    const numericWageUsd = Math.max(1, parseFloat(dailyWageUsd) || 120);
    const wagePurchasingUsd = convCategory === 'Currency' ? baseTotal * numericWageUsd : 0;
    const silverMeltUsd =
        convCategory === 'Currency' && activeConvUnit.silverGramsPerUnit
            ? ((numericAmount * activeConvUnit.silverGramsPerUnit) / TROY_OZ_GRAMS) * markets.silverUsdPerOz
            : 0;

    const filteredGems = useMemo(() => {
        if (gemCluster === 'All') return BIBLICAL_GEMS_AND_MATERIALS;
        return BIBLICAL_GEMS_AND_MATERIALS.filter((g) => g.cluster === gemCluster);
    }, [gemCluster]);

    // =================== ORTHOGRAPHIC ENGINEERING SVG RENDERER ===================
    const renderOrthographicSvg = () => {
        const gridStroke = isDark ? 'rgba(56, 189, 248, 0.11)' : 'rgba(130, 96, 44, 0.14)';
        const lineMain = isDark ? '#e2e8f0' : '#3a2a14';
        const lineSub = isDark ? '#94a3b8' : '#785a32';
        const gold = isDark ? '#fbbf24' : '#b47418';
        const viewLabel =
            effectiveViewAngle === 'top'
                ? 'ORTHOGRAPHIC TOP PLAN'
                : effectiveViewAngle === 'front'
                ? 'ORTHOGRAPHIC FRONT ELEVATION'
                : effectiveViewAngle === 'iso'
                ? 'ISOMETRIC PROJECTION'
                : effectiveViewAngle === 'section'
                ? 'STRUCTURAL CROSS-SECTION'
                : 'ORTHOGRAPHIC SIDE ELEVATION';

        return (
            <svg
                viewBox="0 0 640 340"
                data-testid="scale-blueprint-svg"
                className="w-full h-full max-h-[400px] select-none"
            >
                <defs>
                    <pattern id="bp-grid-v2" width="24" height="24" patternUnits="userSpaceOnUse">
                        <path d="M 24 0 L 0 0 0 24" fill="none" stroke={gridStroke} strokeWidth="0.75" />
                    </pattern>
                    <linearGradient id="water-grad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.32" />
                        <stop offset="50%" stopColor="#0284c7" stopOpacity="0.45" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.48" />
                    </linearGradient>
                    <linearGradient id="parchment-scroll" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={isDark ? '#78350f' : '#fef3c7'} stopOpacity={isDark ? '0.45' : '0.95'} />
                        <stop offset="50%" stopColor={isDark ? '#451a03' : '#fde68a'} stopOpacity={isDark ? '0.35' : '0.85'} />
                        <stop offset="100%" stopColor={isDark ? '#78350f' : '#fcd34d'} stopOpacity={isDark ? '0.45' : '0.92'} />
                    </linearGradient>
                </defs>
                <rect x="0" y="0" width="640" height="340" fill="url(#bp-grid-v2)" rx="14" />

                {/* Blueprint Engineering Header Stamp */}
                <text x="16" y="20" fontSize="9" fontWeight="900" letterSpacing="1.2" fill={gold} opacity="0.9">
                    {viewLabel} ·{' '}
                    {cubitStd === 'royal'
                        ? unitSys === 'metric'
                            ? 'ROYAL CUBIT (51.8 cm)'
                            : 'ROYAL CUBIT (20.4″)'
                        : unitSys === 'metric'
                        ? 'STANDARD CUBIT (45.7 cm)'
                        : 'STANDARD CUBIT (18″)'}
                </text>
                <text x="624" y="20" textAnchor="end" fontSize="8.5" fontWeight="800" fill={lineSub}>
                    {selected.scriptureRef}
                </text>

                {/* =================== NOAH'S ARK =================== */}
                {selected.blueprintKind === 'ark' && (
                    <g>
                        {effectiveViewAngle === 'top' ? (
                            <g>
                                {/* Top Plan Hull 300x50 (6:1 ratio) */}
                                <path
                                    d="M 70 112 Q 320 96 570 112 L 580 156 L 570 200 Q 320 216 70 200 L 60 156 Z"
                                    fill={isDark ? 'rgba(245,158,11,0.16)' : 'rgba(180,116,24,0.16)'}
                                    stroke={gold}
                                    strokeWidth="2.5"
                                />
                                {/* Central Spine & Interior Compartments */}
                                <line x1="78" y1="156" x2="562" y2="156" stroke={gold} strokeDasharray="6 4" strokeOpacity="0.6" />
                                {[140, 210, 280, 350, 420, 490].map((x) => (
                                    <line key={x} x1={x} y1="108" x2={x} y2="204" stroke={gold} strokeOpacity="0.35" strokeWidth="1" />
                                ))}
                                <rect x="112" y="142" width="416" height="28" rx="4" fill="#38bdf822" stroke="#38bdf8" strokeWidth="1.5" />
                                <text x="320" y="160" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#38bdf8">
                                    ROOF RIDGE &amp; 1-CUBIT TSOHAR SKYLIGHT CORRIDOR
                                </text>
                                <text x="320" y="88" textAnchor="middle" fontSize="10" fontWeight="900" fill={gold}>
                                    ← 300 CUBITS ({formatCubitValue(300, cubitStd, unitSys)}) LENGTH →
                                </text>
                                <text x="34" y="160" textAnchor="middle" fontSize="9" fontWeight="900" fill={gold} transform="rotate(-90 34 160)">
                                    50 CUBITS BEAM
                                </text>
                            </g>
                        ) : effectiveViewAngle === 'front' ? (
                            <g>
                                {/* Front End Cross-Elevation 50W x 30H */}
                                <path
                                    d="M 190 92 L 450 92 L 466 232 Q 320 256 174 232 Z"
                                    fill={isDark ? 'rgba(245,158,11,0.18)' : 'rgba(180,116,24,0.16)'}
                                    stroke={gold}
                                    strokeWidth="2.6"
                                />
                                {/* Pitched Roof & 1-cubit opening */}
                                <path d="M 176 92 L 320 62 L 464 92" fill="none" stroke={gold} strokeWidth="2.5" />
                                <rect x="200" y="84" width="240" height="8" fill="#38bdf835" stroke="#38bdf8" strokeWidth="1.2" />
                                {/* 3 Internal Decks + Vertical Ribbing */}
                                <line x1="184" y1="138" x2="456" y2="138" stroke={gold} strokeWidth="1.8" strokeDasharray="5 3" />
                                <line x1="180" y1="184" x2="460" y2="184" stroke={gold} strokeWidth="1.8" strokeDasharray="5 3" />
                                {[245, 320, 395].map((x) => (
                                    <line key={x} x1={x} y1="92" x2={x} y2="238" stroke={gold} strokeOpacity="0.4" strokeWidth="1.4" />
                                ))}
                                <text x="320" y="120" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={lineMain}>THIRD DECK (10c)</text>
                                <text x="320" y="165" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={lineMain}>SECOND DECK (10c)</text>
                                <text x="320" y="214" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={lineMain}>LOWER DECK (10c · BALLAST &amp; FEED)</text>
                                <text x="320" y="276" textAnchor="middle" fontSize="10" fontWeight="900" fill={gold}>
                                    50 CUBITS WIDE ({formatCubitValue(50, cubitStd, unitSys)}) × 30 CUBITS HIGH ({formatCubitValue(30, cubitStd, unitSys)})
                                </text>
                                {/* 15-cubit waterline draft indicator */}
                                <line x1="115" y1="168" x2="525" y2="168" stroke="#38bdf8" strokeWidth="1.6" strokeDasharray="6 4" />
                                <text x="530" y="172" fontSize="8.5" fontWeight="800" fill="#38bdf8">15c Draft (Gen 7:20)</text>
                            </g>
                        ) : (
                            /* Side Elevation & Section */
                            <g>
                                <path
                                    d="M 68 112 L 572 112 L 580 218 Q 320 238 60 218 Z"
                                    fill={isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(180, 116, 24, 0.15)'}
                                    stroke={gold}
                                    strokeWidth="2.4"
                                />
                                {/* Structural timber ribs */}
                                {[120, 175, 230, 285, 340, 395, 450, 505].map((x) => (
                                    <line key={x} x1={x} y1="112" x2={x} y2="222" stroke={gold} strokeOpacity="0.24" strokeWidth="1" />
                                ))}
                                {/* 3 Decks */}
                                <line x1="66" y1="148" x2="574" y2="148" stroke={gold} strokeWidth="1.6" strokeDasharray="6 4" />
                                <line x1="63" y1="184" x2="577" y2="184" stroke={gold} strokeWidth="1.6" strokeDasharray="6 4" />
                                {/* 1-cubit upper skylight */}
                                <rect x="104" y="96" width="432" height="15" rx="2" fill="#38bdf828" stroke="#38bdf8" strokeWidth="1.5" />
                                <text x="320" y="107" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#38bdf8">
                                    1-CUBIT LIGHT / VENTILATION STRIP (TSOHAR · GEN 6:16)
                                </text>
                                {/* Side Door */}
                                <rect x="296" y="166" width="38" height="50" rx="3" fill="#10b98138" stroke="#10b981" strokeWidth="2" />
                                <text x="315" y="195" textAnchor="middle" fontSize="8" fontWeight="900" fill="#10b981">DOOR</text>
                                {/* Dimension Callouts */}
                                <text x="320" y="84" textAnchor="middle" fontSize="10" fontWeight="900" fill={gold}>
                                    ← 300 CUBITS ({formatCubitValue(300, cubitStd, unitSys)}) →
                                </text>
                                <text x="32" y="168" textAnchor="middle" fontSize="9" fontWeight="900" fill={gold} transform="rotate(-90 32 168)">
                                    30c ({formatCubitValue(30, cubitStd, unitSys)})
                                </text>

                                {/* TRUE-PROPORTION MODERN SCALE COMPARISON: BOW-ALIGNED FOOTBALL FIELD (300 ft = 2/3) + BOEING 747-400 (231 ft = 51%) */}
                                {showModernScale && (
                                    <g>
                                        {/* Shared bow datum alignment guide at x=68 */}
                                        <line x1="68" y1="220" x2="68" y2="326" stroke={lineSub} strokeDasharray="3 3" strokeOpacity="0.45" strokeWidth="1" />

                                        {/* American Football Field (300 ft = 2/3 of 450 ft Ark -> 336 px) */}
                                        <rect x="68" y="242" width="336" height="28" rx="4" fill="#10b98126" stroke="#10b981" strokeWidth="1.5" />
                                        {[102, 136, 170, 204, 238, 272, 306, 340, 374].map((x) => (
                                            <line key={x} x1={x} y1="242" x2={x} y2="270" stroke="#10b981" strokeOpacity="0.45" strokeWidth="1" />
                                        ))}
                                        <text x="236" y="260" textAnchor="middle" fontSize="9" fontWeight="900" fill="#10b981">
                                            AMERICAN FOOTBALL FIELD ({unitSys === 'metric' ? '91.4 m' : '300 ft'}) — ARK IS 1.5× LONGER
                                        </text>

                                        {/* True-Scale Boeing 747-400 Silhouette (231 ft / 70.4 m = 259 px of 504 px hull!) */}
                                        <g transform="translate(68, 278)">
                                            {/* Fuselage 0..259 px */}
                                            <path
                                                d="M 10 26 Q 2 25 0 21 Q 3 13 34 11 L 88 11 Q 106 11 118 16 L 228 16 L 244 2 L 259 2 L 246 21 L 252 28 L 32 28 Q 16 28 10 26 Z"
                                                fill="#38bdf835"
                                                stroke="#38bdf8"
                                                strokeWidth="1.6"
                                            />
                                            {/* Upper Deck 747 Hump */}
                                            <path d="M 28 13 Q 48 6 78 11" fill="none" stroke="#38bdf8" strokeWidth="1.6" />
                                            {/* Swept Wing + 2 Wing-Mounted Turbofan Nacelles */}
                                            <path d="M 108 23 L 160 44 L 180 44 L 146 23 Z" fill="#38bdf845" stroke="#38bdf8" strokeWidth="1.3" />
                                            <ellipse cx="132" cy="34" rx="9" ry="3.4" fill="#0ea5e9" />
                                            <ellipse cx="156" cy="42" rx="8" ry="3" fill="#0ea5e9" />
                                            {/* Windows row */}
                                            <line x1="36" y1="19" x2="212" y2="19" stroke="#38bdf8" strokeDasharray="2 3" strokeWidth="1.3" />
                                        </g>
                                        <text x="342" y="302" fontSize="9.5" fontWeight="900" fill="#38bdf8">
                                            ← Boeing 747-400 ({unitSys === 'metric' ? '70.4 m' : '231 ft'} · 51% of Ark)
                                        </text>
                                    </g>
                                )}
                            </g>
                        )}
                    </g>
                )}

                {/* =================== WILDERNESS TABERNACLE =================== */}
                {selected.blueprintKind === 'tabernacle' && (
                    <g>
                        {effectiveViewAngle === 'side' || effectiveViewAngle === 'section' ? (
                            <g>
                                {/* Side Cutaway of 4-Layer Roof + 6 Furnishings in Axial Progression */}
                                <line x1="40" y1="262" x2="600" y2="262" stroke={lineMain} strokeWidth="2" />
                                {/* Courtyard Fence Posts */}
                                <line x1="58" y1="208" x2="58" y2="262" stroke={lineMain} strokeWidth="2.5" />
                                <line x1="582" y1="208" x2="582" y2="262" stroke={lineMain} strokeWidth="2.5" />
                                {/* 4 Layered Roof Coverings Cutaway over 30x10 Sanctuary (Exodus 26: Innermost Linen -> Goat's Hair -> Red Ram Skins -> Outermost Tachash Leather!) */}
                                <rect x="108" y="132" width="234" height="130" fill={isDark ? 'rgba(251,191,36,0.12)' : 'rgba(180,116,24,0.12)'} stroke={gold} strokeWidth="2.2" />
                                {/* Layer 1 (Innermost ceiling directly over sanctuary boards): Embroidered Fine Linen */}
                                <path d="M 111 126 L 339 126" stroke="#6366f1" strokeWidth="3.2" strokeDasharray="6 3" />
                                {/* Layer 2: Spun Black Goat's Hair Curtains */}
                                <path d="M 108 120 L 342 120" stroke="#475569" strokeWidth="3.5" />
                                {/* Layer 3: Ram Skins Dyed Red */}
                                <path d="M 105 114 L 345 114" stroke="#dc2626" strokeWidth="4" />
                                {/* Layer 4 (Outermost weatherproof covering): Tachash Leather */}
                                <path d="M 102 108 L 348 108" stroke="#78716c" strokeWidth="5" />
                                <text x="225" y="96" textAnchor="middle" fontSize="9" fontWeight="800" fill={isDark ? '#818cf8' : '#4338ca'}>
                                    4 ROOF LAYERS (Inner → Outer): Linen → Goat’s Hair → Red Ram Skins → Tachash Leather
                                </text>
                                {/* Veil */}
                                <line x1="186" y1="132" x2="186" y2="262" stroke="#a855f7" strokeWidth="3" strokeDasharray="5 3" />
                                {/* Ark, Incense, Showbread/Menorah, Laver, Bronze Altar */}
                                <rect x="128" y="228" width="38" height="32" rx="3" fill="#fbbf2455" stroke="#fbbf24" strokeWidth="2" />
                                <text x="147" y="218" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#fbbf24">ARK</text>
                                <rect x="202" y="232" width="20" height="30" rx="2" fill="#a855f745" stroke="#a855f7" strokeWidth="1.8" />
                                <text x="212" y="222" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#a855f7">INCENSE</text>
                                {/* Distinct Showbread Table (Left) + 7-Branched Golden Menorah (Right) */}
                                <rect x="242" y="236" width="32" height="26" rx="2" fill="#f59e0b40" stroke="#f59e0b" strokeWidth="1.8" />
                                <line x1="242" y1="242" x2="274" y2="242" stroke="#fbbf24" strokeWidth="2" />
                                <text x="258" y="226" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#f59e0b">BREAD</text>
                                <g transform="translate(302, 262)" stroke="#eab308" strokeWidth="1.8" fill="none" strokeLinecap="round">
                                    <line x1="-10" y1="0" x2="10" y2="0" strokeWidth="2.4" />
                                    <line x1="0" y1="0" x2="0" y2="-30" strokeWidth="2" />
                                    <path d="M -6 -10 Q -6 -22 -14 -28" />
                                    <path d="M 6 -10 Q 6 -22 14 -28" />
                                    <path d="M -4 -14 Q -4 -24 -9 -28" />
                                    <path d="M 4 -14 Q 4 -24 9 -28" />
                                    <path d="M -2 -18 Q -2 -25 -4 -28" />
                                    <path d="M 2 -18 Q 2 -25 4 -28" />
                                </g>
                                <text x="302" y="224" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#eab308">MENORAH</text>
                                <path d="M 382 262 L 392 238 L 418 238 L 428 262 Z" fill="#38bdf835" stroke="#38bdf8" strokeWidth="2" />
                                <text x="405" y="228" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#38bdf8">LAVER</text>
                                <rect x="466" y="222" width="54" height="40" rx="3" fill="#ef444435" stroke="#ef4444" strokeWidth="2" />
                                <text x="493" y="214" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#ef4444">BRONZE ALTAR</text>
                                <text x="320" y="294" textAnchor="middle" fontSize="10" fontWeight="900" fill={gold}>
                                    WEST (MOST HOLY: PURE GOLD) ← HOLY PLACE → EAST GATE (BRONZE)
                                </text>
                            </g>
                        ) : effectiveViewAngle === 'front' ? (
                            <g>
                                <line x1="60" y1="274" x2="580" y2="274" stroke={lineMain} strokeWidth="2" />
                                {/* 10x10 Cubit Front Facade with 5 Gold Pillars & Draped Entrance */}
                                <rect x="210" y="96" width="220" height="178" fill={isDark ? 'rgba(251,191,36,0.12)' : 'rgba(180,116,24,0.12)'} stroke={gold} strokeWidth="2.5" />
                                {[224, 272, 320, 368, 416].map((x) => (
                                    <g key={x}>
                                        <rect x={x - 5} y="100" width="10" height="174" fill="#fbbf2435" stroke="#fbbf24" strokeWidth="1.5" />
                                        <rect x={x - 9} y="264" width="18" height="10" fill="#d97706" />
                                    </g>
                                ))}
                                {/* Draped 4-layer ridge roof (Innermost Linen -> Goat's Hair -> Red Ram Skins -> Outermost Tachash Leather) */}
                                <path d="M 196 106 Q 320 62 444 106" fill="#6366f122" stroke="#6366f1" strokeWidth="2.6" strokeDasharray="5 3" />
                                <path d="M 189 102 Q 320 53 451 102" fill="none" stroke="#475569" strokeWidth="2.8" />
                                <path d="M 182 98 Q 320 44 458 98" fill="none" stroke="#dc2626" strokeWidth="3" />
                                <path d="M 175 94 Q 320 35 465 94" fill="none" stroke="#78716c" strokeWidth="3.6" />
                                <text x="320" y="302" textAnchor="middle" fontSize="10" fontWeight="900" fill={gold}>
                                    EAST SANCTUARY FRONT · 5 GOLD-OVERLAID PILLARS ON BRONZE BASES (10×10 CUBITS)
                                </text>
                            </g>
                        ) : (
                            /* Top Architectural Plan */
                            <g>
                                <rect x="44" y="48" width="552" height="242" fill="none" stroke={lineMain} strokeWidth="2" strokeDasharray="8 4" />
                                <rect x="96" y="106" width="236" height="124" fill={isDark ? 'rgba(251,191,36,0.12)' : 'rgba(180,116,24,0.12)'} stroke={gold} strokeWidth="2.4" />
                                <line x1="184" y1="106" x2="184" y2="230" stroke="#a855f7" strokeWidth="3" strokeDasharray="4 3" />
                                <text x="140" y="96" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={gold}>MOST HOLY (10×10)</text>
                                <text x="258" y="96" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={gold}>HOLY PLACE (20×10)</text>
                                <text x="582" y="172" textAnchor="end" fontSize="9.5" fontWeight="800" fill={lineMain}>EAST GATE →</text>
                                <rect x="462" y="140" width="56" height="56" rx="4" fill="#ef444435" stroke="#ef4444" strokeWidth="2" />
                                <text x="490" y="171" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#ef4444">ALTAR</text>
                                <circle cx="404" cy="168" r="20" fill="#38bdf835" stroke="#38bdf8" strokeWidth="2" />
                                <text x="404" y="171" textAnchor="middle" fontSize="8" fontWeight="900" fill="#38bdf8">LAVER</text>
                                <rect x="257" y="116" width="46" height="20" rx="3" fill="#f59e0b40" stroke="#f59e0b" strokeWidth="1.8" />
                                <text x="280" y="129" textAnchor="middle" fontSize="7" fontWeight="900" fill="#f59e0b">BREAD</text>
                                <rect x="257" y="200" width="46" height="20" rx="3" fill="#eab30840" stroke="#eab308" strokeWidth="1.8" />
                                <text x="280" y="213" textAnchor="middle" fontSize="6.8" fontWeight="900" fill="#eab308">MENORAH</text>
                                <rect x="206" y="156" width="24" height="24" rx="3" fill="#a855f740" stroke="#a855f7" strokeWidth="1.8" />
                                <text x="218" y="151" textAnchor="middle" fontSize="7" fontWeight="900" fill="#a855f7">INCENSE</text>
                                <rect x="122" y="150" width="42" height="34" rx="3" fill="#fbbf2455" stroke="#fbbf24" strokeWidth="2.2" />
                                <text x="143" y="170" textAnchor="middle" fontSize="8" fontWeight="900" fill={gold}>ARK</text>
                                <text x="320" y="314" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={lineSub}>
                                    Courtyard: 100 × 50 Cubits ({formatCubitValue(100, cubitStd, unitSys)} × {formatCubitValue(50, cubitStd, unitSys)})
                                    {showModernScale ? ` · Tent: ${formatCubitValue(30, cubitStd, unitSys)} × ${formatCubitValue(10, cubitStd, unitSys)}` : ''}
                                </text>
                            </g>
                        )}
                    </g>
                )}

                {/* =================== ARK OF THE COVENANT =================== */}
                {selected.blueprintKind === 'ark-covenant' && (
                    <g>
                        {/* Carrying Poles */}
                        <line x1="48" y1="234" x2="592" y2="234" stroke="#d97706" strokeWidth="8" strokeLinecap="round" opacity="0.65" />
                        <line x1="48" y1="234" x2="592" y2="234" stroke={gold} strokeWidth="2.5" strokeLinecap="round" />
                        {/* Main Gold Chest */}
                        <rect x="176" y="152" width="288" height="114" rx="4" fill={isDark ? 'rgba(251,191,36,0.2)' : 'rgba(180,116,24,0.18)'} stroke={gold} strokeWidth="2.8" />
                        {/* Decorative Crown Molding */}
                        <rect x="168" y="142" width="304" height="12" rx="2" fill={gold} fillOpacity="0.45" stroke={gold} strokeWidth="1.8" />
                        {/* 4 Gold Rings */}
                        <circle cx="192" cy="234" r="10" fill="none" stroke={gold} strokeWidth="3" />
                        <circle cx="448" cy="234" r="10" fill="none" stroke={gold} strokeWidth="3" />
                        {/* Two Arching Winged Cherubim facing inward */}
                        <path d="M 218 142 C 218 82, 275 66, 316 96 C 288 94, 260 112, 246 142 Z" fill="#fbbf2435" stroke={gold} strokeWidth="2" />
                        <path d="M 422 142 C 422 82, 365 66, 324 96 C 352 94, 380 112, 394 142 Z" fill="#fbbf2435" stroke={gold} strokeWidth="2" />
                        <text x="320" y="66" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={gold}>
                            MERCY SEAT (KAPPORET) &amp; ARCHING CHERUBIM
                        </text>
                        {effectiveViewAngle === 'section' ? (
                            <g>
                                <rect x="206" y="176" width="52" height="62" rx="6" fill="#94a3b835" stroke="#94a3b8" strokeWidth="1.6" />
                                <text x="232" y="210" textAnchor="middle" fontSize="8" fontWeight="800" fill={lineMain}>2 TABLETS</text>
                                {/* Sculpted Golden Amphora Manna Jar (non-dot profile!) */}
                                <path
                                    d="M 310 182 L 330 182 L 326 190 Q 340 202 334 228 L 306 228 Q 300 202 314 190 Z"
                                    fill="#fbbf2445"
                                    stroke={gold}
                                    strokeWidth="1.8"
                                />
                                <text x="320" y="242" textAnchor="middle" fontSize="8" fontWeight="800" fill={gold}>MANNA JAR</text>
                                <line x1="382" y1="226" x2="438" y2="180" stroke="#10b981" strokeWidth="3" />
                                <text x="410" y="238" textAnchor="middle" fontSize="8" fontWeight="800" fill="#10b981">AARON’S ROD</text>
                            </g>
                        ) : (
                            <text x="320" y="206" textAnchor="middle" fontSize="11" fontWeight="900" fill={gold}>
                                2.5 × 1.5 × 1.5 CUBITS ({formatCubitValue(2.5, cubitStd, unitSys)} × {formatCubitValue(1.5, cubitStd, unitSys)})
                            </text>
                        )}
                        <text x="320" y="298" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={lineSub}>
                            Acacia Wood Overlaid Inside &amp; Out with Pure Gold · Permanent Carrying Poles (Exod 25:10–22)
                        </text>
                    </g>
                )}

                {/* =================== AARON'S HIGH PRIESTLY GARMENTS =================== */}
                {selected.blueprintKind === 'aarons-garments' && (
                    <g>
                        {/* Turban & Gold Crown Plate */}
                        <ellipse cx="320" cy="50" rx="44" ry="22" fill="#f8fafc25" stroke={lineMain} strokeWidth="2" />
                        <rect x="282" y="48" width="76" height="14" rx="3" fill="#fbbf2445" stroke={gold} strokeWidth="1.8" />
                        <text x="320" y="58" textAnchor="middle" fontSize="7.5" fontWeight="900" fill={gold}>HOLINESS TO YHWH</text>
                        {/* Blue Robe Silhouette */}
                        <path d="M 244 88 L 396 88 L 424 282 L 216 282 Z" fill="#2563eb28" stroke="#38bdf8" strokeWidth="2.2" />
                        {/* 2 Onyx Shoulder Stones */}
                        <rect x="242" y="82" width="26" height="16" rx="4" fill="#334155" stroke={gold} strokeWidth="2" />
                        <rect x="372" y="82" width="26" height="16" rx="4" fill="#334155" stroke={gold} strokeWidth="2" />
                        {/* Embroidered Ephod Apron */}
                        <path d="M 254 114 L 386 114 L 396 244 L 244 244 Z" fill="#9333ea28" stroke="#a855f7" strokeWidth="2" />
                        {/* 1x1 Span Breastpiece with 12 Colored Gemstones (4 rows x 3) */}
                        <rect x="276" y="122" width="88" height="72" rx="4" fill="#fbbf2425" stroke={gold} strokeWidth="2.2" />
                        {[
                            ['#dc2626', '#84cc16', '#10b981'],
                            ['#06b6d4', '#2563eb', '#e2e8f0'],
                            ['#f97316', '#d97706', '#9333ea'],
                            ['#14b8a6', '#475569', '#22c55e'],
                        ].map((row, r) =>
                            row.map((hex, c) => (
                                <rect
                                    key={`${r}-${c}`}
                                    x={286 + c * 24}
                                    y={130 + r * 15}
                                    width="18"
                                    height="10"
                                    rx="2"
                                    fill={hex}
                                    stroke="#ffffff"
                                    strokeWidth="0.6"
                                />
                            ))
                        )}
                        {/* Woven Sash */}
                        <rect x="244" y="204" width="152" height="16" fill="#dc262640" stroke={gold} strokeWidth="1.6" />
                        {/* Hem Bells (Trapezoid Chimes) & Pomegranates (Diamonds) — clearly distinguishable trim */}
                        {[232, 260, 288, 316, 344, 372, 400].map((x, idx) =>
                            idx % 2 === 0 ? (
                                <path
                                    key={x}
                                    d={`M ${x - 3} 276 L ${x + 3} 276 L ${x + 6} 288 L ${x - 6} 288 Z`}
                                    fill="#fbbf24"
                                    stroke="#fff"
                                    strokeWidth="0.7"
                                />
                            ) : (
                                <polygon
                                    key={x}
                                    points={`${x},276 ${x + 5},283 ${x},290 ${x - 5},283`}
                                    fill="#7c3aed"
                                    stroke="#fff"
                                    strokeWidth="0.7"
                                />
                            )
                        )}
                        <text x="320" y="314" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={gold}>
                            12 Tribes on Heart (Breastpiece 9×9″) &amp; Shoulders (2 Onyx Stones) · Golden Bells &amp; Pomegranates Hem
                        </text>
                    </g>
                )}

                {/* =================== ARMOR OF GOD (EPHESIANS 6) =================== */}
                {selected.blueprintKind === 'armor-of-god' && (
                    <g>
                        {/* Helmet of Salvation */}
                        <path d="M 284 68 C 284 30, 356 30, 356 68 L 348 76 L 292 76 Z" fill="#fbbf2435" stroke={gold} strokeWidth="2.2" />
                        {/* Breastplate of Righteousness */}
                        <path d="M 262 84 L 378 84 L 368 164 L 272 164 Z" fill="#ef444428" stroke="#ef4444" strokeWidth="2.2" />
                        {[104, 124, 144].map((y) => (
                            <line key={y} x1="268" y1={y} x2="372" y2={y} stroke="#ef4444" strokeOpacity="0.6" strokeWidth="1.5" />
                        ))}
                        {/* Belt of Truth */}
                        <rect x="266" y="166" width="108" height="22" rx="3" fill="#f59e0b38" stroke="#f59e0b" strokeWidth="2" />
                        {/* Scutum Shield of Faith (Left) */}
                        <path d="M 124 102 Q 170 90 216 102 L 216 244 Q 170 258 124 244 Z" fill="#38bdf828" stroke="#38bdf8" strokeWidth="2.4" />
                        <circle cx="170" cy="174" r="16" fill="#fbbf2440" stroke={gold} strokeWidth="2" />
                        <text x="170" y="218" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#38bdf8">SHIELD OF FAITH</text>
                        {/* Machaira Sword of the Spirit (Right) */}
                        <path d="M 472 106 L 484 128 L 484 218 L 460 218 L 460 128 Z" fill="#a855f732" stroke="#a855f7" strokeWidth="2" />
                        <rect x="446" y="218" width="52" height="10" rx="2" fill={gold} />
                        <rect x="466" y="228" width="12" height="26" rx="2" fill="#92400e" stroke={gold} />
                        <text x="472" y="272" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#a855f7">SWORD OF THE SPIRIT</text>
                        {/* Shoes of Peace */}
                        <rect x="268" y="260" width="42" height="32" rx="6" fill="#10b98135" stroke="#10b981" strokeWidth="2" />
                        <rect x="330" y="260" width="42" height="32" rx="6" fill="#10b98135" stroke="#10b981" strokeWidth="2" />
                        <text x="320" y="314" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={lineSub}>
                            6-Piece Roman Legionary Panoply · Click any piece below for Greek Strong’s &amp; Isaiah 59 Roots
                        </text>
                    </g>
                )}

                {/* =================== DANIEL 2 PROPHETIC STATUE =================== */}
                {selected.blueprintKind === 'daniel-statue' && (
                    <g>
                        {/* Head of Gold (Sculpted Crowned Head Profile) */}
                        <path d="M 304 38 L 310 30 L 320 35 L 330 30 L 336 38 L 342 54 Q 342 78 320 80 Q 298 78 298 54 Z" fill="#fbbf2445" stroke="#fbbf24" strokeWidth="2.4" />
                        <text x="448" y="60" fontSize="9.5" fontWeight="900" fill="#fbbf24">GOLD · Babylon (626–539 BC)</text>
                        {/* Chest & Arms of Silver */}
                        <path d="M 262 84 L 378 84 L 366 138 L 274 138 Z" fill="#cbd5e135" stroke="#cbd5e1" strokeWidth="2.2" />
                        <text x="448" y="114" fontSize="9.5" fontWeight="900" fill="#cbd5e1">SILVER · Medo-Persia (539–331 BC)</text>
                        {/* Belly & Thighs of Bronze */}
                        <path d="M 276 140 L 364 140 L 356 196 L 284 196 Z" fill="#d9770635" stroke="#d97706" strokeWidth="2.2" />
                        <text x="448" y="170" fontSize="9.5" fontWeight="900" fill="#d97706">BRONZE · Greece (331–168 BC)</text>
                        {/* Legs of Iron & Clay Feet */}
                        <rect x="286" y="198" width="28" height="72" rx="4" fill="#94a3b835" stroke="#94a3b8" strokeWidth="2.2" />
                        <rect x="326" y="198" width="28" height="72" rx="4" fill="#94a3b835" stroke="#94a3b8" strokeWidth="2.2" />
                        <rect x="280" y="270" width="36" height="16" rx="3" fill="#b4530945" stroke="#94a3b8" strokeDasharray="3 2" strokeWidth="1.8" />
                        <rect x="324" y="270" width="36" height="16" rx="3" fill="#b4530945" stroke="#94a3b8" strokeDasharray="3 2" strokeWidth="1.8" />
                        <text x="448" y="242" fontSize="9.5" fontWeight="900" fill="#94a3b8">IRON &amp; CLAY · Rome &amp; Divided</text>
                        {/* Uncut Stone */}
                        <polygon points="118,246 156,216 206,232 214,274 138,284" fill="#10b98138" stroke="#10b981" strokeWidth="2.4" />
                        <path d="M 218 256 L 272 268" stroke="#10b981" strokeWidth="2.2" strokeDasharray="5 3" />
                        <text x="164" y="256" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#10b981">GOD’S KINGDOM</text>
                        <text x="320" y="314" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={lineSub}>
                            Decreasing Metal Value (Gold → Iron) · Increasing Hardness · Shattered by Messiah’s Uncut Stone (Dan 2:44)
                        </text>
                    </g>
                )}

                {/* =================== SOLOMON'S TEMPLE =================== */}
                {selected.blueprintKind === 'solomon-temple' && (
                    <g>
                        {effectiveViewAngle === 'front' ? (
                            <g>
                                <line x1="60" y1="280" x2="580" y2="280" stroke={lineMain} strokeWidth="2" />
                                {/* Grand Ashlar Limestone Facade */}
                                <rect x="190" y="88" width="260" height="192" fill={isDark ? 'rgba(251,191,36,0.12)' : 'rgba(180,116,24,0.14)'} stroke={gold} strokeWidth="2.5" />
                                {/* Cornice & Parapet */}
                                <rect x="180" y="76" width="280" height="14" fill={gold} fillOpacity="0.35" stroke={gold} strokeWidth="1.8" />
                                {/* Twin Bronze Pillars Jachin & Boaz */}
                                <rect x="234" y="114" width="24" height="166" fill="#fb923c40" stroke="#fb923c" strokeWidth="2.2" />
                                <ellipse cx="246" cy="108" rx="18" ry="10" fill="#fb923c55" stroke="#fb923c" strokeWidth="2" />
                                <rect x="382" y="114" width="24" height="166" fill="#fb923c40" stroke="#fb923c" strokeWidth="2.2" />
                                <ellipse cx="394" cy="108" rx="18" ry="10" fill="#fb923c55" stroke="#fb923c" strokeWidth="2" />
                                {/* Tall Gold Cypress Portal (Looking West at East Facade: South=Jachin on Left, North=Boaz on Right per 1 Kgs 7:21!) */}
                                <rect x="286" y="142" width="68" height="138" fill="#fbbf2430" stroke={gold} strokeWidth="2.2" />
                                <text x="246" y="296" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#fb923c">JACHIN (South · 23c)</text>
                                <text x="394" y="296" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#fb923c">BOAZ (North · 23c)</text>
                                <text x="320" y="64" textAnchor="middle" fontSize="10" fontWeight="900" fill={gold}>
                                    SOLOMON’S EAST FACADE · 30 CUBITS HIGH ({formatCubitValue(30, cubitStd, unitSys)})
                                </text>
                            </g>
                        ) : (
                            <g>
                                {/* Architectural Sanctuary with 3-story side chambers + Porch + Jachin/Boaz + 12-oxen Molten Sea + Great Bronze Altar */}
                                <rect x="74" y="96" width="336" height="144" fill="none" stroke={lineSub} strokeWidth="1.4" strokeDasharray="4 3" />
                                <rect x="88" y="112" width="322" height="112" fill={isDark ? 'rgba(251,191,36,0.14)' : 'rgba(180,116,24,0.14)'} stroke={gold} strokeWidth="2.6" />
                                <line x1="204" y1="112" x2="204" y2="224" stroke={gold} strokeWidth="2.6" />
                                <rect x="410" y="112" width="52" height="112" fill="#fbbf2418" stroke={gold} strokeWidth="2" />
                                <text x="424" y="170" textAnchor="middle" fontSize="8" fontWeight="900" fill={gold} transform="rotate(-90 424 170)">PORCH</text>
                                {/* Jachin & Boaz */}
                                <circle cx="446" cy="132" r="10" fill="#fb923c45" stroke="#fb923c" strokeWidth="2.2" />
                                <text x="446" y="149" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#fb923c">JACHIN</text>
                                <circle cx="446" cy="204" r="10" fill="#fb923c45" stroke="#fb923c" strokeWidth="2.2" />
                                <text x="446" y="191" textAnchor="middle" fontSize="6.5" fontWeight="900" fill="#fb923c">BOAZ</text>
                                {/* Great Bronze Altar (20 x 20 x 10c · 2 Chr 4:1) */}
                                <rect x="488" y="56" width="64" height="48" rx="4" fill="#ef444435" stroke="#ef4444" strokeWidth="2.2" />
                                <text x="520" y="78" textAnchor="middle" fontSize="8" fontWeight="900" fill="#ef4444">ALTAR</text>
                                <text x="520" y="90" textAnchor="middle" fontSize="7" fontWeight="800" fill="#ef4444">(20×20×10c)</text>
                                {/* Molten Sea + 12 Oxen indicators */}
                                <circle cx="538" cy="172" r="42" fill="#38bdf828" stroke="#38bdf8" strokeWidth="2.5" />
                                <circle cx="538" cy="172" r="32" fill="none" stroke="#38bdf8" strokeDasharray="4 4" strokeWidth="1.2" />
                                <text x="146" y="172" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={gold}>MOST HOLY (20³c)</text>
                                <text x="307" y="172" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={gold}>HOLY NAVE (40×20×30c)</text>
                                <text x="538" y="176" textAnchor="middle" fontSize="9" fontWeight="900" fill="#38bdf8">10c SEA</text>
                                {showModernScale && (
                                    <text x="320" y="286" textAnchor="middle" fontSize="9" fontWeight="800" fill="#10b981">
                                        Scale: {formatCubitValue(60, cubitStd, unitSys)} × {formatCubitValue(20, cubitStd, unitSys)} ×{' '}
                                        {formatCubitValue(30, cubitStd, unitSys)} · Pillars: {formatCubitValue(23, cubitStd, unitSys)} · Sea:{' '}
                                        {unitSys === 'metric' ? '~43,500 L' : '~11,500 gal'}!
                                    </text>
                                )}
                            </g>
                        )}
                    </g>
                )}

                {/* =================== ZERUBBABEL & HEROD'S SECOND TEMPLE =================== */}
                {selected.blueprintKind === 'herod-temple' && (
                    <g>
                        {effectiveViewAngle === 'front' ? (
                            <g>
                                <line x1="50" y1="278" x2="590" y2="278" stroke={lineMain} strokeWidth="2" />
                                {/* Outer Royal Colonnade Walls */}
                                <rect x="76" y="206" width="488" height="72" fill={isDark ? 'rgba(148,163,184,0.14)' : 'rgba(148,118,74,0.14)'} stroke={lineMain} strokeWidth="2" />
                                {[98, 126, 154, 182, 458, 486, 514, 542].map((x) => (
                                    <line key={x} x1={x} y1="206" x2={x} y2="278" stroke={lineMain} strokeWidth="2" strokeOpacity="0.55" />
                                ))}
                                {/* Iconic 100x100 Cubit T-Shaped White Marble & Gold Sanctuary Facade */}
                                <rect x="218" y="64" width="204" height="214" fill="#fbbf241e" stroke={gold} strokeWidth="2.6" />
                                <rect x="210" y="54" width="220" height="14" fill={gold} fillOpacity="0.4" stroke={gold} strokeWidth="1.8" />
                                {/* 4 Grand Pilasters + Golden Vine Doorway */}
                                {[234, 272, 368, 406].map((x) => (
                                    <rect key={x} x={x - 6} y="68" width="12" height="210" fill="#f8fafc25" stroke={gold} strokeWidth="1.4" />
                                ))}
                                <rect x="292" y="132" width="56" height="146" fill="#fbbf2440" stroke={gold} strokeWidth="2.2" />
                                <text x="320" y="304" textAnchor="middle" fontSize="9.5" fontWeight="900" fill={gold}>
                                    HEROD’S 100×100 CUBIT ({formatCubitValue(100, cubitStd, unitSys)}) WHITE MARBLE &amp; GOLD FACADE · COURT COLONNADES
                                </text>
                            </g>
                        ) : (
                            <g>
                                {/* Trapezoidal 36-Acre Platform with Perimeter Colonnades & Inner Courts */}
                                <polygon points="56,56 584,46 574,282 66,276" fill={isDark ? 'rgba(148,163,184,0.1)' : 'rgba(148,118,74,0.14)'} stroke={lineMain} strokeWidth="2.4" />
                                {/* Perimeter Porticoes (Royal Stoa South, Solomon's Porch East) */}
                                <polygon points="74,72 566,64 558,264 82,260" fill="none" stroke={lineSub} strokeDasharray="6 3" strokeWidth="1.5" />
                                {/* True Geographic Colonnade Labels: East = Solomon's Porch, South = Royal Stoa, West = Foundation Megaliths */}
                                <text x="550" y="166" textAnchor="middle" fontSize="8" fontWeight="900" fill={lineMain} transform="rotate(-90 550 166)">
                                    SOLOMON’S PORCH (EAST)
                                </text>
                                <text x="320" y="274" textAnchor="middle" fontSize="8.5" fontWeight="900" fill={lineMain}>
                                    ROYAL STOA COLONNADE (SOUTH)
                                </text>
                                {/* Western Wall Megalith Foundation Stones along the WEST retaining wall */}
                                <rect x="54" y="118" width="22" height="122" rx="3" fill="#38bdf835" stroke="#38bdf8" strokeWidth="2" />
                                <text x="48" y="110" fontSize="7.5" fontWeight="900" fill="#38bdf8">WEST WALL (570t)</text>
                                {/* Soreg & Inner Sanctuary Courtyard */}
                                <rect x="192" y="102" width="256" height="132" rx="4" fill="#fbbf2414" stroke={gold} strokeWidth="2" />
                                <rect x="242" y="122" width="124" height="92" fill="#fbbf242e" stroke={gold} strokeWidth="2.6" />
                                <text x="304" y="172" textAnchor="middle" fontSize="10" fontWeight="900" fill={gold}>SANCTUARY</text>
                                <text x="410" y="172" textAnchor="middle" fontSize="8.5" fontWeight="800" fill={gold}>WOMEN’S CT</text>
                                <text x="320" y="308" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={showModernScale ? '#10b981' : lineSub}>
                                    {unitSys === 'metric'
                                        ? '36-Acre Esplanade: ~472 × 300 m (~14.4 ha · ~27 Football Fields)'
                                        : '36-Acre Esplanade: ~1,550 × 980 ft (~27 American Football Fields)'}
                                </text>
                            </g>
                        )}
                    </g>
                )}

                {/* =================== EZEKIEL'S VISION TEMPLE (CLEARLY LABELED!) =================== */}
                {selected.blueprintKind === 'ezekiel-temple' && (
                    <g>
                        {/* Outer 500x500 Square Wall */}
                        <rect x="78" y="42" width="484" height="256" fill="none" stroke="#a855f7" strokeWidth="2.6" />
                        {/* 3 Monumental Outer Gates (North, East, South — NO Western Outer Gate per Ezek 40!) */}
                        <rect x="292" y="42" width="56" height="44" fill="#a855f728" stroke="#a855f7" strokeWidth="1.8" />
                        <text x="320" y="68" textAnchor="middle" fontSize="8" fontWeight="900" fill="#a855f7">N. GATE</text>
                        <rect x="292" y="254" width="56" height="44" fill="#a855f728" stroke="#a855f7" strokeWidth="1.8" />
                        <text x="320" y="280" textAnchor="middle" fontSize="8" fontWeight="900" fill="#a855f7">S. GATE</text>
                        <rect x="476" y="138" width="86" height="64" fill="#fbbf2430" stroke="#fbbf24" strokeWidth="2.2" />
                        <text x="519" y="168" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#fbbf24">EAST GATE</text>
                        <text x="519" y="182" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#fbbf24">(Glory Enters)</text>

                        {/* Inner Court (100x100) */}
                        <rect x="284" y="110" width="160" height="120" fill="#a855f714" stroke="#a855f7" strokeDasharray="5 3" strokeWidth="1.6" />
                        <text x="394" y="124" textAnchor="middle" fontSize="8" fontWeight="800" fill="#a855f7">INNER COURT (100×100c)</text>

                        {/* Stepped Altar in center of Inner Court */}
                        <rect x="330" y="144" width="50" height="50" fill="#ef444435" stroke="#ef4444" strokeWidth="2.2" />
                        <rect x="342" y="156" width="26" height="26" fill="#ef444455" stroke="#ef4444" strokeWidth="1.5" />
                        <text x="355" y="210" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#ef4444">ALTAR (18×18c)</text>

                        {/* Clearly Labeled Central Temple Sanctuary West of Altar: Porch -> Holy Place -> Most Holy Place */}
                        <rect x="116" y="116" width="174" height="106" fill="#10b98122" stroke="#10b981" strokeWidth="2.4" />
                        <line x1="172" y1="116" x2="172" y2="222" stroke="#10b981" strokeWidth="2" />
                        <line x1="248" y1="116" x2="248" y2="222" stroke="#10b981" strokeWidth="2" strokeDasharray="4 3" />
                        <text x="144" y="164" textAnchor="middle" fontSize="8" fontWeight="900" fill="#10b981">MOST</text>
                        <text x="144" y="176" textAnchor="middle" fontSize="8" fontWeight="900" fill="#10b981">HOLY</text>
                        <text x="144" y="188" textAnchor="middle" fontSize="7.5" fill="#10b981">(20×20c)</text>
                        <text x="210" y="166" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#10b981">HOLY PLACE</text>
                        <text x="210" y="180" textAnchor="middle" fontSize="7.5" fill="#10b981">(40×20c)</text>
                        <text x="269" y="172" textAnchor="middle" fontSize="8" fontWeight="900" fill="#10b981">PORCH</text>
                        <text x="203" y="236" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#10b981">
                            CENTRAL TEMPLE SANCTUARY (Ezek 41)
                        </text>

                        <text x="64" y="172" textAnchor="middle" fontSize="7" fontWeight="800" fill={lineSub} transform="rotate(-90 64 172)">
                            SOLID WEST WALL (NO GATE)
                        </text>

                        <text x="320" y="318" textAnchor="middle" fontSize="9" fontWeight="800" fill={lineSub}>
                            500 × 500 Royal Cubit Outer Wall ({formatCubitValue(500, cubitStd, unitSys)}²) · N / E / S Gateways (No West Outer Gate)
                        </text>
                    </g>
                )}

                {/* =================== EZEKIEL'S 4,000-CUBIT HEALING RIVER (4 HUMAN SILHOUETTES!) =================== */}
                {selected.blueprintKind === 'ezekiel-river' && (
                    <g>
                        {/* Riverbed & Progressive Rising Water */}
                        <line x1="48" y1="274" x2="604" y2="274" stroke={lineMain} strokeWidth="2.2" />
                        <path
                            d="M 60 274 L 60 258 L 190 242 L 320 212 L 450 162 L 598 128 L 598 274 Z"
                            fill="url(#water-grad)"
                            stroke="#38bdf8"
                            strokeWidth="2.6"
                        />
                        {/* 4 Robed Wading / Swimming Human Silhouettes Showing Exact Water Depth! */}
                        {[
                            { x: 122, y: 184, c: '#fbbf24', op: 1 },
                            { x: 252, y: 184, c: '#38bdf8', op: 0.9 },
                            { x: 384, y: 152, c: '#0ea5e9', op: 0.65 },
                        ].map((h, i) => (
                            <g key={i} transform={`translate(${h.x}, ${h.y})`}>
                                <circle cx="0" cy="7" r="7.5" fill={h.c} />
                                <path d="M -11 22 Q 0 16 11 22 L 15 62 L -15 62 Z" fill={h.c} fillOpacity="0.85" />
                                <path d="M -11 24 L -18 44 M 11 24 L 18 44" stroke={h.c} strokeWidth="3.2" strokeLinecap="round" />
                                <line x1="-5" y1="62" x2="-7" y2="88" stroke={h.c} strokeWidth="3.8" strokeOpacity={h.op} strokeLinecap="round" />
                                <line x1="5" y1="62" x2="7" y2="88" stroke={h.c} strokeWidth="3.8" strokeOpacity={h.op} strokeLinecap="round" />
                            </g>
                        ))}
                        {/* 4. Swimming Human (horizontal freestyle at surface y=144) */}
                        <g transform="translate(524, 144)">
                            <circle cx="22" cy="-2" r="7.5" fill="#10b981" />
                            <path d="M -22 3 L 14 -2 L 12 8 L -20 9 Z" fill="#10b981" />
                            <path d="M 4 0 L 18 -14 M -18 6 L -36 14" stroke="#10b981" strokeWidth="3.4" strokeLinecap="round" />
                        </g>

                        {[
                            { x: 122, y: 158, lbl: '1,000c · ANKLES', c: '#fbbf24' },
                            { x: 252, y: 158, lbl: '2,000c · KNEES', c: '#38bdf8' },
                            { x: 384, y: 126, lbl: '3,000c · WAIST', c: '#0ea5e9' },
                            { x: 524, y: 100, lbl: '4,000c · SWIM!', c: '#10b981' },
                        ].map((st) => (
                            <g key={st.lbl}>
                                <line x1={st.x} y1={st.y + 8} x2={st.x} y2="274" stroke={st.c} strokeDasharray="3 4" strokeOpacity="0.35" />
                                <text x={st.x} y={st.y} textAnchor="middle" fontSize="9.5" fontWeight="900" fill={st.c}>
                                    {st.lbl}
                                </text>
                            </g>
                        ))}
                        <text x="320" y="304" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#38bdf8">
                            Temple Threshold → 4 × 1,000 Cubits ({formatCubitValue(4000, cubitStd, unitSys)}) → Heals the Dead Sea!
                        </text>
                    </g>
                )}

                {/* =================== ZECHARIAH'S FLYING SCROLL (REALISTIC CURLED PARCHMENT!) =================== */}
                {selected.blueprintKind === 'flying-scroll' && (
                    <g>
                        {/* Winged air-motion streams */}
                        <path d="M 46 122 Q 86 112 108 122" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="5 4" fill="none" />
                        <path d="M 38 168 Q 82 158 104 168" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="5 4" fill="none" />
                        <path d="M 52 214 Q 88 206 108 214" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="5 4" fill="none" />

                        {/* Unrolled Parchment Sheet with subtle wave */}
                        <path
                            d="M 134 86 Q 320 74 506 86 L 506 248 Q 320 260 134 248 Z"
                            fill="url(#parchment-scroll)"
                            stroke={gold}
                            strokeWidth="2.5"
                        />
                        {/* Decorative Hebrew-like inscription lines on front */}
                        {[116, 134, 152, 198, 216, 232].map((y) => (
                            <line key={y} x1="168" y1={y} x2="472" y2={y} stroke={gold} strokeOpacity="0.35" strokeWidth="2" strokeDasharray="18 8 34 6" />
                        ))}
                        {/* Left & Right Wooden Rollers (Atzei Chayim) */}
                        <rect x="116" y="74" width="22" height="186" rx="10" fill="#92400e" stroke={gold} strokeWidth="2" />
                        <rect x="122" y="54" width="10" height="22" rx="3" fill={gold} />
                        <rect x="122" y="258" width="10" height="22" rx="3" fill={gold} />
                        <rect x="502" y="74" width="22" height="186" rx="10" fill="#92400e" stroke={gold} strokeWidth="2" />
                        <rect x="508" y="54" width="10" height="22" rx="3" fill={gold} />
                        <rect x="508" y="258" width="10" height="22" rx="3" fill={gold} />

                        <text x="320" y="168" textAnchor="middle" fontSize="15" fontWeight="900" fill={gold}>
                            20 × 10 CUBITS ({formatCubitValue(20, cubitStd, unitSys)} × {formatCubitValue(10, cubitStd, unitSys)})
                        </text>
                        <text x="320" y="188" textAnchor="middle" fontSize="10" fontWeight="800" fill={lineMain}>
                            Inscribed Front &amp; Back · Exact Tabernacle Holy Place Footprint
                        </text>

                        {showModernScale && (
                            <g transform="translate(76, 194)">
                                <circle cx="0" cy="6" r="5.5" fill="#10b981" />
                                <path d="M -7 15 L 7 15 L 9 42 L -9 42 Z" fill="#10b981" fillOpacity="0.85" />
                                <line x1="-3" y1="42" x2="-4" y2="56" stroke="#10b981" strokeWidth="2.8" />
                                <line x1="3" y1="42" x2="4" y2="56" stroke="#10b981" strokeWidth="2.8" />
                                <text x="0" y="72" textAnchor="middle" fontSize="9" fontWeight="900" fill="#10b981">
                                    {unitSys === 'metric' ? '1.8m Human' : '6 ft Human'}
                                </text>
                            </g>
                        )}
                    </g>
                )}

                {/* =================== NEW JERUSALEM =================== */}
                {selected.blueprintKind === 'new-jerusalem' && (
                    <g>
                        <polygon points="180,100 310,48 430,100 300,152" fill="#fbbf2435" stroke="#fbbf24" strokeWidth="2.2" />
                        <polygon points="180,100 300,152 300,256 180,204" fill="#fbbf2420" stroke="#fbbf24" strokeWidth="2.2" />
                        <polygon points="430,100 300,152 300,256 430,204" fill="#fbbf2414" stroke="#fbbf24" strokeWidth="2.2" />
                        {/* Arched Pearl Gate openings along visible walls (non-dot gates) */}
                        {[205, 240, 275].map((x, i) => (
                            <rect key={x} x={x - 3.5} y={196 + i * 16} width="7" height="10" rx="3.5" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1.2" />
                        ))}
                        {[330, 365, 400].map((x, i) => (
                            <rect key={x} x={x - 3.5} y={228 - i * 16} width="7" height="10" rx="3.5" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1.2" />
                        ))}
                        <text x="305" y="106" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fbbf24">12,000³ STADIA CUBE</text>
                        <text x="305" y="276" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#38bdf8">
                            144-Cubit Jasper Wall ({formatCubitValue(144, cubitStd, unitSys)}) · 12 Jewel Foundations
                        </text>
                        <rect x="476" y="122" width="122" height="114" rx="10" fill="#ef444418" stroke="#ef4444" strokeWidth="1.8" />
                        <text x="537" y="168" textAnchor="middle" fontSize="10" fontWeight="900" fill="#ef4444">Rev 14:20</text>
                        <text x="537" y="186" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={lineMain}>1,600 Stadia</text>
                        <text x="537" y="202" textAnchor="middle" fontSize="9" opacity="0.8" fill={lineMain}>
                            {unitSys === 'metric' ? '(~296 km / 184 mi)' : '(~184 mi / 296 km)'}
                        </text>
                        {showModernScale && (
                            <text x="305" y="306" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#10b981">
                                {unitSys === 'metric'
                                    ? '~2,220 km cube ≈ London → Athens wide AND 5× higher than ISS orbit!'
                                    : '~1,380–1,500 mi cube ≈ London → Athens wide AND 5× higher than ISS orbit!'}
                            </text>
                        )}
                    </g>
                )}

                {/* =================== TALL MONUMENTS (NEBUCHADNEZZAR 10:1 & HAMAN) =================== */}
                {selected.blueprintKind === 'tall-monument' && (
                    <g>
                        <line x1="40" y1="290" x2="600" y2="290" stroke={lineMain} strokeWidth="2" />
                        {/* Nebuchadnezzar's 60x6 Cubit Golden Image (True 10:1 proportion: 25px × 248px!) */}
                        <rect x="181.5" y="42" width="25" height="248" rx="4" fill="#fbbf2435" stroke="#fbbf24" strokeWidth="2.2" />
                        {/* Crowned statue profile + Plinth */}
                        <path d="M 186 58 L 188 46 L 194 42 L 200 46 L 202 58 L 205 90 L 183 90 Z" fill="#fbbf2460" stroke="#fbbf24" strokeWidth="1.2" />
                        <rect x="176" y="274" width="36" height="16" rx="2" fill="#d9770645" stroke="#fbbf24" strokeWidth="1.4" />
                        <text x="194" y="32" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fbbf24">
                            60×6c ({formatCubitValue(60, cubitStd, unitSys)})
                        </text>
                        {/* Haman's 50c Pole */}
                        <line x1="396" y1="84" x2="396" y2="290" stroke="#ef4444" strokeWidth="5" />
                        <line x1="374" y1="84" x2="418" y2="84" stroke="#ef4444" strokeWidth="4" />
                        <text x="396" y="72" textAnchor="middle" fontSize="10" fontWeight="900" fill="#ef4444">
                            50c ({formatCubitValue(50, cubitStd, unitSys)})
                        </text>
                        {showModernScale && (
                            <g>
                                <rect x="515" y="42" width="60" height="248" fill="#38bdf818" stroke="#38bdf8" strokeDasharray="4 3" />
                                {[70, 98, 126, 154, 182, 210, 238, 266].map((y) => (
                                    <line key={y} x1="520" y1={y} x2="570" y2={y} stroke="#38bdf8" strokeOpacity="0.4" strokeWidth="1" />
                                ))}
                                <text x="545" y="168" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#38bdf8">9-Story</text>
                                <text x="545" y="182" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#38bdf8">Building</text>
                                {/* 6 ft Human (~16.5px at 2.75 px/ft) */}
                                <g transform="translate(88, 270)">
                                    <circle cx="0" cy="2" r="2.6" fill="#10b981" />
                                    <rect x="-3" y="5" width="6" height="9" rx="1.5" fill="#10b981" />
                                    <line x1="-1.5" y1="14" x2="-2" y2="20" stroke="#10b981" strokeWidth="1.8" />
                                    <line x1="1.5" y1="14" x2="2" y2="20" stroke="#10b981" strokeWidth="1.8" />
                                </g>
                                <text x="88" y="308" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#10b981">
                                    {unitSys === 'metric' ? '1.8 m Human' : '6 ft Human'}
                                </text>
                            </g>
                        )}
                    </g>
                )}

                {/* =================== GOLIATH, BENAIAH'S 5c GIANT, OG'S BED & EHUD'S DAGGER =================== */}
                {selected.blueprintKind === 'goliath-og' && (
                    <g>
                        <line x1="36" y1="290" x2="608" y2="290" stroke={lineMain} strokeWidth="2" />

                        {/* 1. Goliath MT (9'9" = 244 px @ 25px/ft) — Armored Warrior Silhouette */}
                        <g>
                            <text x="101" y="38" textAnchor="middle" fontSize="8.8" fontWeight="900" fill="#ef4444">
                                {unitSys === 'metric' ? '2.97 m' : '9′9″'} GOLIATH (MT)
                            </text>
                            {/* Tall Spear */}
                            <line x1="126" y1="52" x2="126" y2="290" stroke="#ef4444" strokeWidth="2.5" />
                            <polygon points="126,44 121,56 131,56" fill="#ef4444" />
                            {/* Bronze Helmet & Crest */}
                            <path d="M 88 54 Q 101 44 114 54 L 116 74 L 86 74 Z" fill="#ef444465" stroke="#ef4444" strokeWidth="2" />
                            {/* Bronze Scale Torso */}
                            <path d="M 74 80 L 128 80 L 122 184 L 80 184 Z" fill="#ef444435" stroke="#ef4444" strokeWidth="2.2" />
                            {/* Greaved Legs */}
                            <rect x="82" y="184" width="16" height="106" rx="4" fill="#ef444435" stroke="#ef4444" strokeWidth="2" />
                            <rect x="104" y="184" width="16" height="106" rx="4" fill="#ef444435" stroke="#ef4444" strokeWidth="2" />
                        </g>

                        {/* 2. Benaiah's 5-Cubit Egyptian Giant (7'6" = 188 px) */}
                        <g>
                            <text x="185" y="82" textAnchor="middle" fontSize="9" fontWeight="900" fill="#a855f7">
                                {formatCubitValue(5, cubitStd, unitSys)}
                            </text>
                            <text x="185" y="93" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#a855f7">EGYPTIAN (5c)</text>
                            <line x1="208" y1="90" x2="208" y2="290" stroke="#a855f7" strokeWidth="2.2" />
                            <circle cx="185" cy="116" r="13" fill="#a855f745" stroke="#a855f7" strokeWidth="2" />
                            <path d="M 164 134 L 206 134 L 201 214 L 169 214 Z" fill="#a855f730" stroke="#a855f7" strokeWidth="2" />
                            <rect x="171" y="214" width="12" height="76" rx="3" fill="#a855f730" stroke="#a855f7" strokeWidth="1.8" />
                            <rect x="187" y="214" width="12" height="76" rx="3" fill="#a855f730" stroke="#a855f7" strokeWidth="1.8" />
                        </g>

                        {/* 3. Goliath DSS / LXX (6'9" = 168 px) */}
                        <g>
                            <text x="270" y="102" textAnchor="middle" fontSize="9" fontWeight="900" fill="#f59e0b">
                                {unitSys === 'metric' ? '2.06 m' : '6′9″'}
                            </text>
                            <text x="270" y="113" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#f59e0b">GOLIATH (DSS)</text>
                            <circle cx="270" cy="134" r="12" fill="#f59e0b45" stroke="#f59e0b" strokeWidth="2" />
                            <path d="M 251 150 L 289 150 L 285 224 L 255 224 Z" fill="#f59e0b30" stroke="#f59e0b" strokeWidth="2" />
                            <rect x="257" y="224" width="11" height="66" rx="3" fill="#f59e0b30" stroke="#f59e0b" strokeWidth="1.8" />
                            <rect x="272" y="224" width="11" height="66" rx="3" fill="#f59e0b30" stroke="#f59e0b" strokeWidth="1.8" />
                        </g>

                        {/* 4. Modern 6'0" Human Reference (150 px) */}
                        {showModernScale && (
                            <g>
                                <text x="335" y="120" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#10b981">
                                    {unitSys === 'metric' ? '1.83 m' : '6′0″'}
                                </text>
                                <text x="335" y="131" textAnchor="middle" fontSize="7" fontWeight="800" fill="#10b981">HUMAN</text>
                                <circle cx="335" cy="150" r="10" fill="#10b98140" stroke="#10b981" strokeWidth="1.8" />
                                <path d="M 322 164 L 348 164 L 346 226 L 324 226 Z" fill="#10b98130" stroke="#10b981" strokeWidth="1.8" />
                                <rect x="325" y="226" width="8" height="64" rx="2" fill="#10b98130" stroke="#10b981" strokeWidth="1.6" />
                                <rect x="337" y="226" width="8" height="64" rx="2" fill="#10b98130" stroke="#10b981" strokeWidth="1.6" />
                            </g>
                        )}

                        {/* Ehud's 1-Gomed Double-Edged Bronze Dagger (Judg 3:16) */}
                        <g>
                            {/* Hilt + Crossguard + Tapered Double-Edged Bronze Blade */}
                            <rect x="436" y="142" width="22" height="10" rx="2" fill="#92400e" stroke="#10b981" strokeWidth="1.5" />
                            <rect x="458" y="136" width="6" height="22" rx="2" fill="#10b981" />
                            <path d="M 464 139 L 522 147 L 464 155 Z" fill="#10b98140" stroke="#10b981" strokeWidth="1.8" />
                            <line x1="464" y1="147" x2="516" y2="147" stroke="#10b981" strokeWidth="1.2" />
                            <text x="486" y="122" textAnchor="middle" fontSize="8" fontWeight="900" fill="#10b981">
                                EHUD’S DAGGER (1 Gomed ≈ {unitSys === 'metric' ? '34–38 cm' : '13–15 in'})
                            </text>
                        </g>

                        {/* King Og's Iron Bedstead (9 x 4 cubits) — Drawn Architectural Iron Bedframe */}
                        <g>
                            {/* Headboard & Footboard Posts */}
                            <rect x="380" y="218" width="8" height="72" rx="2" fill="#38bdf850" stroke="#38bdf8" strokeWidth="1.8" />
                            <rect x="594" y="228" width="8" height="62" rx="2" fill="#38bdf850" stroke="#38bdf8" strokeWidth="1.8" />
                            {/* Heavy Iron Bed Rail & Mattress Frame */}
                            <rect x="388" y="242" width="206" height="22" rx="3" fill="#38bdf828" stroke="#38bdf8" strokeWidth="2" />
                            {/* Iron Lattice Cross-Bars */}
                            {[418, 452, 486, 520, 554].map((x) => (
                                <line key={x} x1={x} y1="242" x2={x} y2="264" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="1.2" />
                            ))}
                            <text x="491" y="236" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#38bdf8">
                                Og’s Iron Bed: 9 × 4c ({formatCubitValue(9, cubitStd, unitSys)} × {formatCubitValue(4, cubitStd, unitSys)})
                            </text>
                        </g>
                    </g>
                )}

                {/* Interactive Hotspots with Clear Numbered Callout Badges (1, 2, 3...) + Leader Lines (Zero Mystery Dots!) */}
                {effectiveViewAngle === getHotspotMatchingAngle(selected) &&
                    selected.hotspots.map((hs, idx) => {
                        const isFocused = currentHotspot?.id === hs.id;
                        const bx = hs.badgeX ?? hs.x + hs.w - 12;
                        const by = hs.badgeY ?? hs.y + 12;
                        const ax = hs.anchorX ?? hs.x + hs.w / 2;
                        const ay = hs.anchorY ?? hs.y + hs.h / 2;
                        const textColor = getBadgeTextColor(hs.color);
                        return (
                            <g
                                key={hs.id}
                                data-testid={`scale-hotspot-${hs.id}`}
                                onMouseEnter={() => setActiveHotspot(hs)}
                                onClick={() => setActiveHotspot(hs)}
                                className="cursor-pointer"
                            >
                                <title>{`${idx + 1}. ${hs.label} (${hs.biblicalMeasure}) — Click to inspect`}</title>
                                <rect
                                    x={hs.x}
                                    y={hs.y}
                                    width={hs.w}
                                    height={hs.h}
                                    rx="8"
                                    fill={isFocused ? `${hs.color}1e` : 'transparent'}
                                    stroke={isFocused ? hs.color : `${hs.color}38`}
                                    strokeWidth={isFocused ? 2.2 : 1}
                                    strokeDasharray={isFocused ? '5 3' : '3 5'}
                                />
                                {/* Leader line pointing cleanly from badge to exact object anchor */}
                                <line
                                    x1={bx}
                                    y1={by}
                                    x2={ax}
                                    y2={ay}
                                    stroke={hs.color}
                                    strokeWidth={isFocused ? 1.8 : 1.1}
                                    strokeOpacity={isFocused ? 0.95 : 0.65}
                                />
                                <circle cx={ax} cy={ay} r={isFocused ? 3 : 2.2} fill={hs.color} />
                                {/* High-contrast numbered callout badge */}
                                <circle
                                    cx={bx}
                                    cy={by}
                                    r={isFocused ? 10.5 : 8.5}
                                    fill={hs.color}
                                    stroke={isDark ? '#0f172a' : '#ffffff'}
                                    strokeWidth="1.8"
                                />
                                <text
                                    x={bx}
                                    y={by + 3.5}
                                    textAnchor="middle"
                                    fontSize={isFocused ? '10' : '9'}
                                    fontWeight="900"
                                    fill={textColor}
                                >
                                    {idx + 1}
                                </text>
                            </g>
                        );
                    })}
            </svg>
        );
    };

    return (
        <div
            data-testid="atlas-scale-studio"
            className="w-full h-full flex flex-col overflow-hidden bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary"
        >
            {/* Studio Sub-Header */}
            <div className="px-4 py-2.5 border-b border-light-border dark:border-dark-border bg-light-surface/90 dark:bg-dark-surface/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                        type="button"
                        data-testid="scale-tab-blueprints"
                        onClick={() => setStudioTab('blueprints')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            studioTab === 'blueprints'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75 hover:opacity-100'
                        }`}
                    >
                        <Ruler size={13} /> Blueprints &amp; Cutaway Art ({BIBLICAL_STRUCTURES.length})
                    </button>
                    <button
                        type="button"
                        data-testid="scale-tab-converter"
                        onClick={() => setStudioTab('converter')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            studioTab === 'converter'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75 hover:opacity-100'
                        }`}
                    >
                        <Scale size={13} /> Weights, Measures &amp; Live Currency
                    </button>
                    <button
                        type="button"
                        data-testid="scale-tab-treasury"
                        onClick={() => setStudioTab('treasury')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            studioTab === 'treasury'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75 hover:opacity-100'
                        }`}
                    >
                        <Gem size={13} /> Metals, Gems &amp; Eden Treasury
                    </button>
                </div>

                {studioTab === 'blueprints' ? (
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <div className="relative flex items-center gap-1">
                            <div className="flex items-center p-0.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-[11px]">
                                <button
                                    type="button"
                                    data-testid="scale-cubit-standard"
                                    onClick={() => setCubitStd('standard')}
                                    className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                                        cubitStd === 'standard' ? 'bg-primary/20 text-primary' : 'opacity-65'
                                    }`}
                                >
                                    Standard (18″)
                                </button>
                                <button
                                    type="button"
                                    data-testid="scale-cubit-royal"
                                    onClick={() => setCubitStd('royal')}
                                    className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                                        cubitStd === 'royal' ? 'bg-primary/20 text-primary' : 'opacity-65'
                                    }`}
                                >
                                    Royal (20.4″)
                                </button>
                            </div>
                            <button
                                type="button"
                                data-testid="scale-cubit-help-btn"
                                onClick={() => setShowCubitHelp((v) => !v)}
                                className="p-1.5 rounded-lg border border-light-border dark:border-dark-border hover:border-primary text-primary cursor-pointer"
                                title="What is a Cubit? (Standard vs Royal)"
                                aria-label="Explain Standard and Royal Cubits"
                            >
                                <Info size={13} />
                            </button>
                            {showCubitHelp && (
                                <div className="absolute right-0 top-10 w-72 rounded-xl border border-primary/35 bg-light-surface dark:bg-dark-surface p-3 shadow-2xl z-30 text-[11px] leading-relaxed space-y-1">
                                    <p className="font-black text-primary">What is a Biblical Cubit?</p>
                                    <p className="opacity-85">
                                        A cubit (<em>ammah</em>) is the length from elbow to fingertip.
                                    </p>
                                    <p className="opacity-80">
                                        • <strong>Standard Cubit (~18 in / 45.7 cm):</strong> Everyday Israelite measure (Ark, Tabernacle, Goliath).
                                        <br />• <strong>Royal / Long Cubit (~20.4 in / 51.8 cm):</strong> One cubit + one handbreadth — explicitly used in Ezekiel’s Vision Temple (Ezek 40:5) and Solomon’s Temple (2 Chr 3:3).
                                    </p>
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            data-testid="scale-unit-toggle"
                            onClick={() => setUnitSys((u) => (u === 'imperial' ? 'metric' : 'imperial'))}
                            className="px-2.5 py-1.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-[11px] font-bold hover:border-primary cursor-pointer"
                        >
                            {unitSys === 'imperial' ? 'Feet / Miles' : 'Meters / km'}
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowModernScale((v) => !v)}
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                                showModernScale
                                    ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40'
                                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-70'
                            }`}
                        >
                            <Eye size={12} /> Modern Scale
                        </button>
                    </div>
                ) : (
                    /* Shared Live Currency Selector + Market Refresh for Converter & Treasury */
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <div className="flex items-center p-0.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-[10px]">
                            {(['USD', 'GBP', 'EUR', 'NGN', 'CAD', 'AUD'] as DisplayCurrencyCode[]).map((code) => (
                                <button
                                    key={code}
                                    type="button"
                                    data-testid={`currency-btn-${code.toLowerCase()}`}
                                    onClick={() => setCurrency(code)}
                                    title={`${CURRENCY_META[code].name} (${CURRENCY_META[code].symbol})`}
                                    className={`px-2 py-1 rounded-lg font-black cursor-pointer transition-colors ${
                                        currency === code ? 'bg-primary text-[#121212]' : 'opacity-70 hover:opacity-100'
                                    }`}
                                >
                                    {code}
                                </button>
                            ))}
                        </div>
                        <button
                            type="button"
                            data-testid="refresh-live-markets-btn"
                            onClick={handleRefreshMarkets}
                            disabled={refreshingMarkets}
                            className="px-2.5 py-1.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-[10px] font-bold flex items-center gap-1 hover:border-primary cursor-pointer disabled:opacity-50"
                            title="Refresh live Gold (XAU), Silver (XAG) and world currency FX rates"
                        >
                            <RefreshCw size={11} className={refreshingMarkets ? 'animate-spin' : ''} />
                            {markets.isLive ? `Live · ${markets.updatedAt}` : 'Offline Baseline'}
                        </button>
                    </div>
                )}
            </div>

            {/* =================== TAB 1: BLUEPRINTS & CUTAWAY ART =================== */}
            {studioTab === 'blueprints' && (
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
                    {/* Left Structure Catalog */}
                    <aside className="w-full lg:w-[300px] xl:w-[330px] max-h-[26vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex flex-col shrink-0 overflow-hidden">
                        <div className="p-2.5 border-b border-light-border dark:border-dark-border flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
                            {(
                                [
                                    ['All', 'All'],
                                    ['Historical Structures', 'Structures'],
                                    ['Sacred Objects & Garments', 'Sacred'],
                                    ['Prophesied & Visionary', 'Prophesied'],
                                    ['People & Artifacts', 'People'],
                                ] as const
                            ).map(([cat, label]) => (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setCategoryFilter(cat)}
                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black shrink-0 border cursor-pointer transition-colors ${
                                        categoryFilter === cat
                                            ? 'bg-primary/15 text-primary border-primary/40'
                                            : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-70'
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-2.5 space-y-1.5">
                            {filteredStructures.map((st) => {
                                const active = st.id === selected.id;
                                return (
                                    <button
                                        key={st.id}
                                        type="button"
                                        data-testid={`scale-item-${st.id}`}
                                        onClick={() => handleSelectStructure(st)}
                                        className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                                            active
                                                ? 'bg-primary/15 border-primary/50 shadow-xs'
                                                : 'bg-light-background/70 dark:bg-dark-background/70 border-light-border dark:border-dark-border hover:border-primary/35'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-xs leading-snug">{st.name}</span>
                                            <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-light-surface dark:bg-dark-surface text-primary shrink-0">
                                                {st.illustrationUrl ? 'Cutaway' : st.category === 'Prophesied & Visionary' ? 'Vision' : 'Plan'}
                                            </span>
                                        </div>
                                        <p className="text-[10px] opacity-65 mt-0.5 truncate">{st.biblicalHeadline}</p>
                                    </button>
                                );
                            })}
                        </div>
                    </aside>

                    {/* Right Interactive Stage + Orthographic Switcher + Hotspot Inspector */}
                    <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
                        <div className="max-w-4xl mx-auto space-y-4">
                            {/* Title + Headline Metrics */}
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                            {selected.category}
                                        </span>
                                        <span className="text-[11px] opacity-65">{selected.era}</span>
                                    </div>
                                    <h2 className="text-lg sm:text-xl font-black tracking-tight">{selected.name}</h2>
                                    <p className="text-xs font-bold text-primary break-words">
                                        {selected.biblicalHeadline} · {formatStructureSummaryDim(selected)}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        data-testid="scale-read-scripture-btn"
                                        onClick={() => onOpenPassage(selected.bookIdx, selected.chapter, selected.verse)}
                                        className="px-3 py-1.5 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <BookOpen size={13} /> Read {selected.scriptureRef}
                                    </button>
                                    <button
                                        type="button"
                                        data-testid="scale-send-note-btn"
                                        onClick={handleSendToNote}
                                        className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <PenLine size={13} /> Send Table to Note
                                    </button>
                                </div>
                            </div>

                            {/* ORTHOGRAPHIC MULTI-VIEW SWITCHER (Only distinct supported angles per structure!) */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1 flex-wrap p-1 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface">
                                    {availableAngles
                                        .filter((v) => v.id !== 'illustrated' || hasWorkingIllustration)
                                        .map((v) => (
                                            <button
                                                key={v.id}
                                                type="button"
                                                data-testid={`scale-view-${v.id}`}
                                                onClick={() => setViewAngle(v.id)}
                                                className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer transition-all ${
                                                    effectiveViewAngle === v.id
                                                        ? 'bg-primary text-[#121212] shadow-xs'
                                                        : 'opacity-70 hover:opacity-100'
                                                }`}
                                            >
                                                {v.label}
                                            </button>
                                        ))}
                                </div>
                                <span className="text-[10px] font-bold opacity-60 flex items-center gap-1">
                                    <Compass size={11} /> Orthographic &amp; Illustrated Plate
                                </span>
                            </div>

                            {/* Interactive Cutaway Art OR Architectural Orthographic SVG Stage */}
                            <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-3 shadow-md space-y-2.5">
                                {effectiveViewAngle === 'illustrated' && hasWorkingIllustration && selected.illustrationUrl ? (
                                    <div className="space-y-2">
                                        <div className="relative rounded-xl overflow-hidden border border-light-border/60 dark:border-dark-border/60 bg-black/5 dark:bg-black/30">
                                            <img
                                                src={selected.illustrationUrl}
                                                alt={`${selected.name} architectural cutaway illustration`}
                                                data-testid="scale-cutaway-img"
                                                onError={() => {
                                                    setFailedImages((prev) => ({ ...prev, [selected.id]: true }));
                                                    setViewAngle('side');
                                                }}
                                                className="w-full max-h-[430px] object-contain mx-auto block"
                                                loading="eager"
                                            />
                                        </div>
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] opacity-70 px-1">
                                            <span>{selected.illustrationCredit || 'Original Parchments Editorial Illustration'}</span>
                                            <span>Switch view buttons above for measured orthographic engineering plans.</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        {renderOrthographicSvg()}
                                        <p className="text-[10px] text-center opacity-65 mt-1.5">
                                            {effectiveViewAngle === getHotspotMatchingAngle(selected)
                                                ? 'Click any numbered badge (1, 2, 3…) on the blueprint — or matching pill below — to inspect exact dimensions.'
                                                : 'Pick any numbered component pill below to inspect exact biblical dimensions & Strong’s Hebrew/Greek terms.'}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Materials & Layering Breakdown (prominent in Section view or whenever present) */}
                            {selected.materialsBreakdown && selected.materialsBreakdown.length > 0 && (
                                <div
                                    data-testid="scale-materials-breakdown"
                                    className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-2.5"
                                >
                                    <h3 className="text-xs font-black uppercase tracking-wider text-primary flex items-center gap-1.5">
                                        <Layers size={13} /> Sacred Materials, Layers &amp; Construction Breakdown
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        {selected.materialsBreakdown.map((m) => (
                                            <div
                                                key={m.layer}
                                                className="p-2.5 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface space-y-0.5"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-xs font-black">{m.layer}</span>
                                                    <span className="text-[10px] font-bold text-primary shrink-0">{m.scripture}</span>
                                                </div>
                                                <p className="text-[11px] font-semibold opacity-90">{m.material}</p>
                                                <p className="text-[10px] opacity-65 italic">{m.meaning}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Clickable Numbered Hotspot Pills + Live Detailed Inspector */}
                            <div className="flex flex-wrap gap-1.5">
                                {selected.hotspots.map((hs, idx) => {
                                    const active = currentHotspot?.id === hs.id;
                                    return (
                                        <button
                                            key={hs.id}
                                            type="button"
                                            onClick={() => setActiveHotspot(hs)}
                                            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                                                active
                                                    ? 'bg-primary/15 border-primary text-primary shadow-xs'
                                                    : 'bg-light-surface dark:bg-dark-surface border-light-border dark:border-dark-border opacity-80 hover:opacity-100'
                                            }`}
                                        >
                                            <span
                                                className="w-4 h-4 rounded-full shrink-0 text-[10px] font-black inline-flex items-center justify-center"
                                                style={{ backgroundColor: hs.color, color: getBadgeTextColor(hs.color) }}
                                            >
                                                {idx + 1}
                                            </span>
                                            <span>{hs.label}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {currentHotspot && (
                                <div
                                    data-testid="scale-hotspot-detail"
                                    className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 space-y-2 shadow-sm"
                                    style={{ borderLeftWidth: '4px', borderLeftColor: currentHotspot.color }}
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h3 className="font-black text-sm">{currentHotspot.label}</h3>
                                        <div className="flex items-center gap-2">
                                            {currentHotspot.strongsId && (
                                                <button
                                                    type="button"
                                                    data-testid={`hotspot-strongs-${currentHotspot.strongsId}`}
                                                    onClick={() => toggleStrongsModal(currentHotspot.strongsId!)}
                                                    className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary text-[10px] font-black hover:bg-primary hover:text-[#121212] transition-colors cursor-pointer"
                                                >
                                                    Strong’s {currentHotspot.strongsId}
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onOpenPassage(
                                                        currentHotspot.bookIdx,
                                                        currentHotspot.chapter,
                                                        currentHotspot.verse
                                                    )
                                                }
                                                className="text-[11px] font-black text-primary hover:underline cursor-pointer"
                                            >
                                                {currentHotspot.scriptureRef} →
                                            </button>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                        <span className="px-2 py-0.5 rounded-lg bg-light-background dark:bg-dark-background font-bold">
                                            Scripture: {currentHotspot.biblicalMeasure}
                                        </span>
                                        <span className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary font-black">
                                            Converted: {formatHotspotDim(currentHotspot)}
                                        </span>
                                    </div>
                                    <p className="text-xs leading-relaxed opacity-85">{currentHotspot.description}</p>
                                </div>
                            )}

                            {/* Modern Comparison & Scholarly Context */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 space-y-1">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-emerald-500 flex items-center gap-1">
                                        <Sparkles size={12} /> Modern Visual Comparison
                                    </p>
                                    <p className="text-xs leading-relaxed opacity-90">{selected.modernComparison}</p>
                                </div>
                                <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-3.5 space-y-1">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-primary flex items-center gap-1">
                                        <Info size={12} /> Archaeological &amp; Textual Note
                                    </p>
                                    <p className="text-xs leading-relaxed opacity-80">{selected.scholarlyNote}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* =================== TAB 2: WEIGHTS, MEASURES & LIVE CURRENCY =================== */}
            {studioTab === 'converter' && (
                <div
                    data-testid="scale-converter-panel"
                    className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6"
                >
                    <div className="max-w-4xl mx-auto space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
                                    <ArrowRightLeft size={18} className="text-primary" />
                                    Biblical Weights, Measures &amp; Live Currency Converter
                                </h2>
                                <p className="text-xs opacity-70 mt-0.5">
                                    Click any Hebrew or Greek term below to open its full Strong’s Lexicon definition.{' '}
                                    <a
                                        href="https://www.exchangerate-api.com"
                                        target="_blank"
                                        rel="noreferrer"
                                        className="underline hover:text-primary font-semibold"
                                    >
                                        Rates By Exchange Rate API
                                    </a>{' '}
                                    &amp; gold-api.com.
                                </p>
                            </div>
                            <button
                                type="button"
                                data-testid="converter-send-note-btn"
                                onClick={handleSendConversionToNote}
                                className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                                <PenLine size={13} /> Send Conversion to Note
                            </button>
                        </div>

                        {/* Category Tabs */}
                        <div className="flex flex-wrap gap-1.5">
                            {(['Length', 'Weight', 'Liquid', 'Dry', 'Currency'] as const).map((cat) => (
                                <button
                                    key={cat}
                                    type="button"
                                    data-testid={`converter-cat-${cat.toLowerCase()}`}
                                    onClick={() => {
                                        setConvCategory(cat);
                                        const first = BIBLICAL_UNITS.find((u) => u.category === cat);
                                        if (first) setConvUnitId(first.id);
                                        setConvAmount(cat === 'Length' ? '300' : cat === 'Currency' ? '30' : '1');
                                    }}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer transition-all ${
                                        convCategory === cat
                                            ? 'bg-primary text-[#121212] border-primary'
                                            : 'bg-light-surface dark:bg-dark-surface border-light-border dark:border-dark-border opacity-75'
                                    }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>

                        {/* NON-OVERFLOWING RESPONSIVE INPUT & RESULT CARD */}
                        <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                                <div className="sm:col-span-3">
                                    <label className="block text-[10px] font-black uppercase opacity-60 mb-1">Quantity</label>
                                    <input
                                        type="number"
                                        data-testid="converter-amount-input"
                                        min={0}
                                        step="any"
                                        value={convAmount}
                                        onChange={(e) => setConvAmount(e.target.value)}
                                        className="w-full px-3 py-2.5 rounded-xl text-base font-black bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary"
                                    />
                                </div>
                                <div className={convCategory === 'Currency' ? 'sm:col-span-6' : 'sm:col-span-9'}>
                                    <label className="block text-[10px] font-black uppercase opacity-60 mb-1">Biblical Unit</label>
                                    <select
                                        data-testid="converter-unit-select"
                                        value={activeConvUnit.id}
                                        onChange={(e) => setConvUnitId(e.target.value)}
                                        className="w-full px-3 py-2.5 rounded-xl text-sm font-bold bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary cursor-pointer"
                                    >
                                        {categoryUnits.map((u) => (
                                            <option key={u.id} value={u.id}>
                                                {u.name} ({u.hebrewGreek}) — {u.imperialNote}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {convCategory === 'Currency' && (
                                    <div className="sm:col-span-3">
                                        <label className="block text-[10px] font-black uppercase opacity-60 mb-1">
                                            1 Day’s Wage (USD)
                                        </label>
                                        <input
                                            type="number"
                                            min={1}
                                            step={10}
                                            value={dailyWageUsd}
                                            onChange={(e) => setDailyWageUsd(e.target.value)}
                                            className="w-full px-3 py-2.5 rounded-xl text-sm font-black bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary"
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Dedicated Full-Width Wrapping Readout — Zero Horizontal Overflow! */}
                            <div
                                data-testid="converter-result-box"
                                className="w-full p-3.5 rounded-xl bg-primary/12 border border-primary/35 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0"
                            >
                                <div className="min-w-0">
                                    <span className="block text-[10px] font-black uppercase tracking-wider text-primary">
                                        Modern Equivalent {convCategory === 'Currency' ? `(${currency} · Labor Purchasing Power)` : ''}
                                    </span>
                                    <span
                                        data-testid="converter-result-readout"
                                        className="block text-base sm:text-lg font-black break-words mt-0.5"
                                    >
                                        {convCategory === 'Length' &&
                                            `${(baseTotal * 3.28084).toLocaleString(undefined, { maximumFractionDigits: 1 })} ft · ${
                                                baseTotal >= 1000
                                                    ? `${(baseTotal / 1000).toFixed(2)} km`
                                                    : `${baseTotal.toFixed(2)} m`
                                            }`}
                                        {convCategory === 'Weight' &&
                                            `${(baseTotal / 453.592).toLocaleString(undefined, { maximumFractionDigits: 2 })} lb · ${
                                                baseTotal >= 1000
                                                    ? `${(baseTotal / 1000).toFixed(2)} kg`
                                                    : `${baseTotal.toFixed(1)} g`
                                            }`}
                                        {convCategory === 'Liquid' &&
                                            `${(baseTotal * 0.264172).toLocaleString(undefined, { maximumFractionDigits: 2 })} US gal · ${baseTotal.toFixed(2)} L`}
                                        {convCategory === 'Dry' &&
                                            `${(baseTotal / 1.10122).toLocaleString(undefined, { maximumFractionDigits: 2 })} dry qt (${(baseTotal / 35.2391).toFixed(2)} bushels) · ${baseTotal.toFixed(2)} L`}
                                        {convCategory === 'Currency' &&
                                            `${formatMoneyCompact(wagePurchasingUsd, currency, markets.fxRates)} (${baseTotal.toLocaleString(undefined, { maximumFractionDigits: 1 })} Days’ Wages ≈ ${(baseTotal / 300).toFixed(2)} work-yrs)`}
                                    </span>
                                </div>
                                {convCategory === 'Currency' && silverMeltUsd > 0 && (
                                    <div className="px-3 py-2 rounded-lg bg-light-surface/90 dark:bg-dark-surface/90 border border-light-border dark:border-dark-border shrink-0">
                                        <span className="block text-[9px] font-black uppercase opacity-65">
                                            Live Silver Melt Value ({currency})
                                        </span>
                                        <span className="text-sm font-black text-emerald-500">
                                            {formatMoneyCompact(silverMeltUsd, currency, markets.fxRates)}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Cross-Table of All Units with CLICKABLE Strong's Hebrew/Greek Badges */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {categoryUnits.map((u) => {
                                const equiv = baseTotal / u.baseFactor;
                                return (
                                    <div
                                        key={u.id}
                                        className={`p-3 rounded-xl border transition-all ${
                                            u.id === activeConvUnit.id
                                                ? 'border-primary bg-primary/10'
                                                : 'border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface'
                                        }`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <span className="font-bold text-xs leading-snug">{u.name}</span>
                                            <button
                                                type="button"
                                                data-testid={`unit-strongs-${u.id}`}
                                                onClick={() => toggleStrongsModal(u.strongsId)}
                                                className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary hover:bg-primary hover:text-[#121212] text-xs font-serif font-bold shrink-0 cursor-pointer transition-colors"
                                                title={`Inspect ${u.hebrewGreek} in Strong's Lexicon (${u.strongsId})`}
                                            >
                                                {u.hebrewGreek} · {u.strongsId}
                                            </button>
                                        </div>
                                        <p className="text-base font-black text-primary mt-1.5 tabular-nums">
                                            {equiv.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                        </p>
                                        <p className="text-[10px] opacity-75 mt-0.5">
                                            1 unit = {u.imperialNote} ({u.metricNote})
                                        </p>
                                        <p className="text-[10px] font-semibold opacity-60 mt-1">
                                            e.g. {u.scriptureExample}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* =================== TAB 3: METALS, GEMS, EDEN & SACRED MATERIALS TREASURY =================== */}
            {studioTab === 'treasury' && (
                <div
                    data-testid="scale-treasury-panel"
                    className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6"
                >
                    <div className="max-w-5xl mx-auto space-y-6">
                        {/* Live Spot Metals Banner */}
                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
                                        <Coins size={18} className="text-primary" />
                                        Biblical Gold, Silver, Bronze &amp; Precious Stones Treasury
                                    </h2>
                                    <p className="text-xs opacity-70 mt-0.5">
                                        Live spot pricing via{' '}
                                        <a href="https://gold-api.com" target="_blank" rel="noreferrer" className="underline font-bold hover:text-primary">gold-api.com</a>{' '}
                                        &amp;{' '}
                                        <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer" className="underline font-bold hover:text-primary">Rates By Exchange Rate API</a>{' '}
                                        (cached offline 6 hrs) · Every Hebrew &amp; Greek term opens Strong’s!
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleSendTreasuryToNote}
                                    className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                >
                                    <PenLine size={13} /> Send Treasury Table to Note
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="p-3.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 space-y-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400">
                                            Fine Gold (XAU)
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => toggleStrongsModal('H2091')}
                                            className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 hover:bg-amber-500 hover:text-[#121212] text-[10px] font-bold cursor-pointer transition-colors"
                                            title="Open Strong's H2091 (Zahav — Gold)"
                                        >
                                            זָהָב · H2091
                                        </button>
                                    </div>
                                    <p className="text-xl font-black tabular-nums">
                                        {formatMoneyCompact(markets.goldUsdPerOz, currency, markets.fxRates)}{' '}
                                        <span className="text-xs font-bold opacity-65">/ troy oz</span>
                                    </p>
                                    <p className="text-[10px] opacity-75">
                                        1 Talent (34.2 kg) ≈{' '}
                                        <strong>
                                            {formatMoneyCompact((34200 / TROY_OZ_GRAMS) * markets.goldUsdPerOz, currency, markets.fxRates)}
                                        </strong>
                                    </p>
                                </div>

                                <div className="p-3.5 rounded-2xl border border-slate-400/35 bg-slate-400/10 space-y-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                                            Pure Silver (XAG)
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => toggleStrongsModal('H3701')}
                                            className="px-1.5 py-0.5 rounded bg-slate-500/20 text-slate-800 dark:text-slate-200 hover:bg-primary hover:text-[#121212] text-[10px] font-bold cursor-pointer transition-colors"
                                            title="Open Strong's H3701 (Keseph — Silver)"
                                        >
                                            כֶּסֶף · H3701
                                        </button>
                                    </div>
                                    <p className="text-xl font-black tabular-nums">
                                        {formatMoneyCompact(markets.silverUsdPerOz, currency, markets.fxRates)}{' '}
                                        <span className="text-xs font-bold opacity-65">/ troy oz</span>
                                    </p>
                                    <p className="text-[10px] opacity-75">
                                        1 Talent (34.2 kg) ≈{' '}
                                        <strong>
                                            {formatMoneyCompact((34200 / TROY_OZ_GRAMS) * markets.silverUsdPerOz, currency, markets.fxRates)}
                                        </strong>
                                    </p>
                                </div>

                                <div className="p-3.5 rounded-2xl border border-orange-500/35 bg-orange-500/10 space-y-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-orange-700 dark:text-orange-400">
                                            Cast Bronze
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => toggleStrongsModal('H5178')}
                                            className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-800 dark:text-orange-300 hover:bg-orange-500 hover:text-[#121212] text-[10px] font-bold cursor-pointer transition-colors"
                                            title="Open Strong's H5178 (Nechoshet — Bronze/Copper)"
                                        >
                                            נְחֹשֶׁת · H5178
                                        </button>
                                    </div>
                                    <p className="text-xl font-black tabular-nums">
                                        {formatMoneyCompact(markets.bronzeUsdPerKg, currency, markets.fxRates)}{' '}
                                        <span className="text-xs font-bold opacity-65">/ kg</span>
                                    </p>
                                    <p className="text-[10px] opacity-75">
                                        Used for Tabernacle Altar, Jachin &amp; Boaz, and Goliath’s Armor
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* 7 Biblical Treasures Evaluated Live */}
                        <div className="space-y-2.5">
                            <h3 className="text-xs font-black uppercase tracking-wider text-primary">
                                Famous Biblical Treasures Evaluated in Today’s {currency}
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {BIBLICAL_TREASURE_PRESETS.map((t) => {
                                    const usdVal = computeTreasureUsd(t, markets, numericWageUsd);
                                    return (
                                        <div
                                            key={t.id}
                                            data-testid={`treasure-card-${t.id}`}
                                            className="p-3.5 rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex flex-col justify-between gap-2"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <h4 className="text-xs font-black">{t.name}</h4>
                                                    <p className="text-[10px] opacity-70">{t.biblicalQty}</p>
                                                </div>
                                                <span className="px-2.5 py-1 rounded-xl bg-primary/15 text-primary text-xs font-black shrink-0 tabular-nums">
                                                    {formatMoneyCompact(usdVal, currency, markets.fxRates)}
                                                </span>
                                            </div>
                                            <p className="text-[11px] opacity-80 leading-relaxed">{t.note}</p>
                                            <div className="flex items-center justify-between text-[10px]">
                                                <span className="opacity-60">
                                                    {t.metal === 'wage'
                                                        ? `Wage-based ($${numericWageUsd}/day)`
                                                        : t.dayWages
                                                        ? `Melt value shown · Wage eq: ${formatMoneyCompact(t.dayWages * numericWageUsd, currency, markets.fxRates)}`
                                                        : `Live ${t.metal} melt valuation`}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => onOpenPassage(t.bookIdx, t.chapter, t.verse)}
                                                    className="font-black text-primary hover:underline cursor-pointer"
                                                >
                                                    {t.scriptureRef} →
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Four Rivers of Eden Strip (Genesis 2:10-14) */}
                        <div
                            data-testid="eden-four-rivers-section"
                            className="rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4 space-y-3"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-black text-emerald-500 flex items-center gap-1.5">
                                        <Sparkles size={14} /> The Four Rivers of Eden &amp; Havilah’s Treasures (Genesis 2:10–14)
                                    </h3>
                                    <p className="text-[11px] opacity-75">
                                        Before the Fall, Scripture’s very first geography lesson names 4 rivers and 3 precious treasures: Gold, Bdellium, and Onyx Stone.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onOpenPassage(0, 2, 10)}
                                    className="px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-500 text-[11px] font-black cursor-pointer hover:bg-emerald-500 hover:text-[#121212] transition-colors"
                                >
                                    Read Gen 2:10–14 →
                                </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                                {FOUR_RIVERS_OF_EDEN.map((r) => (
                                    <div
                                        key={r.name}
                                        className="p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface space-y-1"
                                    >
                                        <div className="flex items-center justify-between gap-1">
                                            <span className="text-xs font-black">{r.name}</span>
                                            <button
                                                type="button"
                                                onClick={() => toggleStrongsModal(r.strongsId)}
                                                className="px-1.5 py-0.5 rounded bg-primary/12 text-primary hover:bg-primary hover:text-[#121212] text-[10px] font-serif font-bold cursor-pointer transition-colors"
                                                title={`Open Strong's ${r.strongsId} (${r.name})`}
                                            >
                                                {r.hebrew} · {r.strongsId}
                                            </button>
                                        </div>
                                        <p className="text-[10px] font-bold text-primary">{r.region}</p>
                                        <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">{r.treasure}</p>
                                        <p className="text-[10px] opacity-75 leading-relaxed">{r.note}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Filterable Full-Bible Gems, Spices, Oils & Woods */}
                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h3 className="text-xs font-black uppercase tracking-wider text-primary">
                                        Whole-Bible Precious Stones, Spices, Sacred Oils &amp; Woods ({filteredGems.length})
                                    </h3>
                                    <button
                                        type="button"
                                        data-testid="treasury-send-gems-btn"
                                        onClick={handleSendGemsToNote}
                                        className="px-2.5 py-1 rounded-lg border border-light-border dark:border-dark-border hover:border-primary text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                                    >
                                        <PenLine size={11} /> Send Gems Table to Note
                                    </button>
                                </div>
                                <div className="flex items-center gap-1 flex-wrap">
                                    {(
                                        [
                                            'All',
                                            'Eden & 4 Rivers (Gen 2)',
                                            'Aaron’s 12 Stones (Exod 28)',
                                            'Job 28, Ezekiel 28 & Palaces',
                                            'New Jerusalem (Rev 21)',
                                            'Sacred Oils, Incense & Woods',
                                        ] as const
                                    ).map((cl) => (
                                        <button
                                            key={cl}
                                            type="button"
                                            data-testid={`gem-cluster-${cl.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                                            onClick={() => setGemCluster(cl)}
                                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black border cursor-pointer transition-colors ${
                                                gemCluster === cl
                                                    ? 'bg-primary text-[#121212] border-primary'
                                                    : 'bg-light-surface dark:bg-dark-surface border-light-border dark:border-dark-border opacity-75'
                                            }`}
                                        >
                                            {cl === 'All' ? 'All Clusters' : cl.split(' (')[0]}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                {filteredGems.map((g) => (
                                    <div
                                        key={g.id}
                                        data-testid={`gem-card-${g.id}`}
                                        className="p-3.5 rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface space-y-2 flex flex-col justify-between"
                                    >
                                        <div className="space-y-1.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span
                                                        className="w-4 h-4 rounded-full shrink-0 border border-white/40 shadow-sm"
                                                        style={{ backgroundColor: g.swatchHex }}
                                                    />
                                                    <h4 className="text-xs font-black leading-snug">{g.name}</h4>
                                                </div>
                                                <button
                                                    type="button"
                                                    data-testid={`gem-strongs-${g.id}`}
                                                    onClick={() => toggleStrongsModal(g.strongsId)}
                                                    className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary hover:bg-primary hover:text-[#121212] text-[10px] font-black shrink-0 cursor-pointer transition-colors"
                                                    title={`Open Strong's ${g.strongsId} (${g.transliteration})`}
                                                >
                                                    {g.originalScript} · {g.strongsId}
                                                </button>
                                            </div>
                                            <p className="text-[10px] font-bold opacity-80">
                                                Modern ID: <span className="text-primary">{g.modernIdentity}</span>
                                            </p>
                                            <p className="text-[10px] opacity-70">
                                                Est. Range: <span className="font-semibold">{g.marketRangeUsd}</span>
                                            </p>
                                            <p className="text-[11px] opacity-85 leading-relaxed">{g.significance}</p>
                                        </div>
                                        <div className="flex items-center justify-between pt-1.5 border-t border-light-border/60 dark:border-dark-border/60 text-[10px]">
                                            <span className="opacity-55 truncate">{g.cluster}</span>
                                            <button
                                                type="button"
                                                onClick={() => onOpenPassage(g.bookIdx, g.chapter, g.verse)}
                                                className="font-black text-primary hover:underline cursor-pointer shrink-0 ml-2 flex items-center gap-0.5"
                                            >
                                                {g.scriptureRef} <ExternalLink size={9} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

function computeTreasureUsd(
    t: (typeof BIBLICAL_TREASURE_PRESETS)[number],
    markets: LiveMarketSnapshot,
    dailyWageUsd: number
): number {
    if (t.metal === 'gold' && t.grams) {
        return (t.grams / TROY_OZ_GRAMS) * markets.goldUsdPerOz;
    }
    if (t.metal === 'silver' && t.grams) {
        return (t.grams / TROY_OZ_GRAMS) * markets.silverUsdPerOz;
    }
    if (t.metal === 'bronze' && t.grams) {
        return (t.grams / 1000) * markets.bronzeUsdPerKg;
    }
    return (t.dayWages || 1) * dailyWageUsd;
}

export default BiblicalScaleStudio;
