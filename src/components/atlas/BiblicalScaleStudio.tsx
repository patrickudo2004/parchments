/**
 * BiblicalScaleStudio — Interactive Historical & Prophesied Biblical Dimensions Blueprint Studio
 * + Biblical Weights, Measures & Currency Converter.
 *
 * Features:
 *  - Hover OR click any architectural hotspot on crisp dark/light architectural SVG blueprints
 *  - Instant toggle: Standard Cubit (18 in / 45.7 cm) vs. Royal Cubit (20.4 in / 51.8 cm, Ezek 40:5)
 *  - Instant toggle: Imperial (ft / mi / lb) vs. Metric (m / km / kg)
 *  - Modern Scale Silhouettes (6 ft Human, 300 ft Football Field, 231 ft Boeing 747, 9-Story Building)
 *  - Covers ALL Historical structures (Noah's Ark, Tabernacle + 6 furnishings, Solomon's Temple, Herod's Temple,
 *    Nebuchadnezzar's Image, Haman's Gallows, Goliath MT vs DSS/LXX, Og's Bed) AND Prophesied/Visionary dimensions
 *    (Ezekiel's Temple, 4-Stage Healing River, Zechariah's Flying Scroll, Revelation's New Jerusalem & Winepress)
 *  - Interactive Weights, Measures & Currency Converter with real-world labor-wage equivalents
 *  - 1-Click Read in Threads & 1-Click Send Specification Table to Quick Note
 */
import React, { useMemo, useState } from 'react';
import {
    Ruler,
    Scale,
    BookOpen,
    PenLine,
    Sparkles,
    Eye,
    Info,
    ArrowRightLeft,
} from 'lucide-react';
import {
    BIBLICAL_STRUCTURES,
    BIBLICAL_UNITS,
    formatCubitValue,
    type BiblicalStructureDef,
    type CubitStandard,
    type DimensionHotspot,
    type UnitSystem,
} from '@/lib/atlas/atlasScaleData';
import {
    type AtlasNoteSnippet,
    buildAtlasHtmlTable,
    escapeAtlasHtml,
} from '@/lib/atlas/atlasNoteBridge';

interface BiblicalScaleStudioProps {
    isDark: boolean;
    onOpenPassage: (bookIdx: number, chapter: number, verse?: number | null) => void;
    onSendToNote: (snippet: AtlasNoteSnippet) => void;
}

export const BiblicalScaleStudio: React.FC<BiblicalScaleStudioProps> = ({
    isDark,
    onOpenPassage,
    onSendToNote,
}) => {
    const [studioTab, setStudioTab] = useState<'blueprints' | 'converter'>('blueprints');
    const [categoryFilter, setCategoryFilter] = useState<'All' | BiblicalStructureDef['category']>('All');
    const [selectedId, setSelectedId] = useState<string>(BIBLICAL_STRUCTURES[0].id);
    const [cubitStd, setCubitStd] = useState<CubitStandard>('standard');
    const [unitSys, setUnitSys] = useState<UnitSystem>('imperial');
    const [showModernScale, setShowModernScale] = useState(true);
    const [activeHotspot, setActiveHotspot] = useState<DimensionHotspot | null>(null);

    // Converter state
    const [convCategory, setConvCategory] = useState<'Length' | 'Weight' | 'Liquid' | 'Dry' | 'Currency'>('Length');
    const [convAmount, setConvAmount] = useState<string>('300');
    const [convUnitId, setConvUnitId] = useState<string>('cubit');

    const selected = useMemo(
        () => BIBLICAL_STRUCTURES.find((s) => s.id === selectedId) || BIBLICAL_STRUCTURES[0],
        [selectedId]
    );

    const filteredStructures = useMemo(() => {
        if (categoryFilter === 'All') return BIBLICAL_STRUCTURES;
        return BIBLICAL_STRUCTURES.filter((s) => s.category === categoryFilter);
    }, [categoryFilter]);

    const currentHotspot = activeHotspot || selected.hotspots[0] || null;

    const handleSelectStructure = (st: BiblicalStructureDef) => {
        setSelectedId(st.id);
        setCubitStd(st.defaultCubit);
        setActiveHotspot(st.hotspots[0] || null);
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
        const html = `<h2>${escapeAtlasHtml(selected.name)} (${escapeAtlasHtml(selected.scriptureRef)})</h2><p><strong>Biblical Measure:</strong> ${escapeAtlasHtml(selected.biblicalHeadline)} · <strong>Modern Scale:</strong> ${escapeAtlasHtml(formatStructureSummaryDim(selected))}</p><p>${escapeAtlasHtml(selected.summary)}</p>${buildAtlasHtmlTable(
            ['Component', 'Biblical Text', `Converted (${cubitStd === 'royal' ? 'Royal Cubit' : 'Standard Cubit'})`, 'Reference'],
            rows
        )}<p><em>Scholarly Note: ${escapeAtlasHtml(selected.scholarlyNote)}</em></p>`;
        onSendToNote({
            title: `Biblical Scale — ${selected.name}`,
            reference: selected.scriptureRef,
            html,
            summary: `${selected.biblicalHeadline} · ${selected.modernBadge}`,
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

    const renderBlueprintSvg = () => {
        const gridStroke = isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(130, 96, 44, 0.14)';
        const lineMain = isDark ? '#e2e8f0' : '#3a2a14';
        const gold = isDark ? '#fbbf24' : '#b47418';

        return (
            <svg
                viewBox="0 0 640 340"
                data-testid="scale-blueprint-svg"
                className="w-full h-full max-h-[380px] select-none"
            >
                {/* Architectural Blueprint Grid */}
                <defs>
                    <pattern id="bp-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                        <path d="M 24 0 L 0 0 0 24" fill="none" stroke={gridStroke} strokeWidth="0.8" />
                    </pattern>
                </defs>
                <rect x="0" y="0" width="640" height="340" fill="url(#bp-grid)" rx="14" />

                {/* Structure-specific architectural geometry */}
                {selected.blueprintKind === 'ark' && (
                    <g>
                        <path
                            d="M 75 118 L 565 118 L 575 224 Q 320 246 65 224 Z"
                            fill={isDark ? 'rgba(245, 158, 11, 0.14)' : 'rgba(180, 116, 24, 0.16)'}
                            stroke={gold}
                            strokeWidth="2.4"
                        />
                        <line x1="75" y1="154" x2="567" y2="154" stroke={gold} strokeDasharray="6 4" strokeOpacity="0.65" />
                        <line x1="70" y1="190" x2="571" y2="190" stroke={gold} strokeDasharray="6 4" strokeOpacity="0.65" />
                        <rect x="110" y="103" width="420" height="14" fill="#38bdf822" stroke="#38bdf8" strokeWidth="1.5" />
                        <rect x="296" y="172" width="34" height="48" rx="3" fill="#10b98133" stroke="#10b981" strokeWidth="2" />
                        {showModernScale && (
                            <g opacity="0.85">
                                <rect x="75" y="264" width="340" height="26" rx="4" fill="#10b98125" stroke="#10b981" strokeDasharray="4 3" />
                                <text x="245" y="281" textAnchor="middle" fontSize="10" fontWeight="700" fill="#10b981">
                                    American Football Field (300 ft) — Ark is 1.5× longer!
                                </text>
                                <path d="M 435 277 L 565 277 L 555 268 M 475 263 L 500 277 L 475 291" stroke="#38bdf8" strokeWidth="2" fill="none" />
                                <text x="505" y="305" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#38bdf8">
                                    Boeing 747 (231 ft)
                                </text>
                            </g>
                        )}
                    </g>
                )}

                {selected.blueprintKind === 'tabernacle' && (
                    <g>
                        {/* Outer 100x50 Courtyard */}
                        <rect x="44" y="48" width="552" height="242" fill="none" stroke={lineMain} strokeWidth="2" strokeDasharray="8 4" />
                        {/* Tent 30x10 inside West half */}
                        <rect x="96" y="106" width="236" height="124" fill={isDark ? 'rgba(251,191,36,0.12)' : 'rgba(180,116,24,0.12)'} stroke={gold} strokeWidth="2.4" />
                        {/* Veil separating Most Holy Place (10x10) & Holy Place (20x10) */}
                        <line x1="184" y1="106" x2="184" y2="230" stroke="#a855f7" strokeWidth="3" strokeDasharray="4 3" />
                        <text x="140" y="96" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={gold}>MOST HOLY (10×10)</text>
                        <text x="258" y="96" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={gold}>HOLY PLACE (20×10)</text>
                        <text x="568" y="172" textAnchor="end" fontSize="9.5" fontWeight="800" fill={lineMain}>EAST GATE →</text>
                        {/* 6 Furnishings */}
                        <rect x="462" y="140" width="56" height="56" rx="4" fill="#ef444435" stroke="#ef4444" strokeWidth="2" />
                        <circle cx="404" cy="168" r="20" fill="#38bdf835" stroke="#38bdf8" strokeWidth="2" />
                        <rect x="260" y="116" width="38" height="20" rx="3" fill="#f59e0b40" stroke="#f59e0b" strokeWidth="1.8" />
                        <rect x="260" y="200" width="38" height="20" rx="3" fill="#eab30840" stroke="#eab308" strokeWidth="1.8" />
                        <rect x="206" y="156" width="24" height="24" rx="3" fill="#a855f740" stroke="#a855f7" strokeWidth="1.8" />
                        <rect x="122" y="150" width="42" height="34" rx="3" fill="#fbbf2455" stroke="#fbbf24" strokeWidth="2.2" />
                    </g>
                )}

                {selected.blueprintKind === 'solomon-temple' && (
                    <g>
                        <rect x="80" y="108" width="330" height="120" fill={isDark ? 'rgba(251,191,36,0.12)' : 'rgba(180,116,24,0.12)'} stroke={gold} strokeWidth="2.5" />
                        <line x1="200" y1="108" x2="200" y2="228" stroke={gold} strokeWidth="2.5" />
                        <rect x="410" y="108" width="52" height="120" fill="none" stroke={gold} strokeWidth="1.8" strokeDasharray="5 3" />
                        {/* Jachin & Boaz */}
                        <circle cx="446" cy="128" r="11" fill="#fb923c40" stroke="#fb923c" strokeWidth="2.2" />
                        <circle cx="446" cy="208" r="11" fill="#fb923c40" stroke="#fb923c" strokeWidth="2.2" />
                        {/* Molten Sea */}
                        <circle cx="538" cy="174" r="42" fill="#38bdf830" stroke="#38bdf8" strokeWidth="2.5" />
                        <text x="140" y="172" textAnchor="middle" fontSize="10" fontWeight="800" fill={gold}>20×20×20</text>
                        <text x="305" y="172" textAnchor="middle" fontSize="10" fontWeight="800" fill={gold}>40×20×30 NAVE</text>
                        <text x="538" y="177" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#38bdf8">10c SEA</text>
                        {showModernScale && (
                            <text x="320" y="286" textAnchor="middle" fontSize="10" fontWeight="700" fill="#10b981">
                                Scale: 45 ft high sanctuary = ~4.5-story building · Pillars = 34.5 ft high
                            </text>
                        )}
                    </g>
                )}

                {selected.blueprintKind === 'herod-temple' && (
                    <g>
                        <polygon points="55,60 585,46 575,286 65,280" fill={isDark ? 'rgba(148,163,184,0.1)' : 'rgba(148,118,74,0.14)'} stroke={lineMain} strokeWidth="2.2" />
                        <rect x="245" y="110" width="150" height="118" fill={isDark ? 'rgba(251,191,36,0.22)' : 'rgba(180,116,24,0.22)'} stroke={gold} strokeWidth="2.5" />
                        <text x="320" y="168" textAnchor="middle" fontSize="11" fontWeight="900" fill={gold}>SANCTUARY (100×100c)</text>
                        <text x="320" y="88" textAnchor="middle" fontSize="10" fontWeight="700" fill={lineMain}>36-ACRE COURT OF THE GENTILES (~1,550 × 980 ft)</text>
                        <rect x="65" y="250" width="175" height="28" fill="#38bdf833" stroke="#38bdf8" strokeWidth="1.8" />
                        <text x="152" y="268" textAnchor="middle" fontSize="9" fontWeight="800" fill="#38bdf8">Western Wall Megaliths</text>
                    </g>
                )}

                {selected.blueprintKind === 'ezekiel-temple' && (
                    <g>
                        {/* Outer 500x500 Square */}
                        <rect x="85" y="42" width="470" height="254" fill="none" stroke="#a855f7" strokeWidth="2.5" />
                        {/* Inner Court */}
                        <rect x="210" y="96" width="220" height="146" fill="#a855f718" stroke="#a855f7" strokeDasharray="5 3" strokeWidth="1.6" />
                        {/* East Gate */}
                        <rect x="468" y="136" width="87" height="64" fill="#fbbf2428" stroke="#fbbf24" strokeWidth="2" />
                        {/* Altar */}
                        <rect x="322" y="144" width="48" height="48" fill="#ef444435" stroke="#ef4444" strokeWidth="2" />
                        {/* City / Sanctuary */}
                        <rect x="115" y="120" width="124" height="96" fill="#10b98128" stroke="#10b981" strokeWidth="2" />
                        <text x="320" y="34" textAnchor="middle" fontSize="10" fontWeight="800" fill="#a855f7">
                            EZEKIEL 40–48 · ROYAL CUBIT (20.4 in / 51.8 cm)
                        </text>
                        <text x="511" y="172" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fbbf24">EAST GATE</text>
                        <text x="346" y="172" textAnchor="middle" fontSize="9" fontWeight="800" fill="#ef4444">ALTAR</text>
                        <text x="177" y="170" textAnchor="middle" fontSize="9" fontWeight="800" fill="#10b981">YHWH-SHAMMAH</text>
                    </g>
                )}

                {selected.blueprintKind === 'ezekiel-river' && (
                    <g>
                        {/* 4 Progressive Depth Terraces */}
                        <path d="M 65 260 L 65 225 Q 190 205 320 155 Q 450 105 590 78 L 590 260 Z" fill="#0284c738" stroke="#38bdf8" strokeWidth="2.5" />
                        {[
                            { x: 124, y: 238, lbl: '1,000c · Ankle', c: '#7dd3fc' },
                            { x: 254, y: 212, lbl: '2,000c · Knee', c: '#38bdf8' },
                            { x: 384, y: 178, lbl: '3,000c · Waist', c: '#0284c7' },
                            { x: 522, y: 144, lbl: '4,000c · Swim!', c: '#10b981' },
                        ].map((st) => (
                            <g key={st.lbl}>
                                <line x1={st.x} y1="68" x2={st.x} y2="262" stroke={st.c} strokeDasharray="4 4" strokeOpacity="0.55" />
                                <text x={st.x} y={st.y} textAnchor="middle" fontSize="10" fontWeight="800" fill={st.c}>{st.lbl}</text>
                            </g>
                        ))}
                        <text x="320" y="38" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#38bdf8">
                            Ezekiel 47:1–12 · Flow Eastward from Temple Threshold → Dead Sea Healed
                        </text>
                    </g>
                )}

                {selected.blueprintKind === 'flying-scroll' && (
                    <g>
                        <rect x="120" y="88" width="400" height="164" rx="12" fill={isDark ? 'rgba(245,158,11,0.16)' : 'rgba(180,116,24,0.18)'} stroke={gold} strokeWidth="2.6" />
                        <ellipse cx="120" cy="170" rx="14" ry="82" fill={gold} fillOpacity="0.25" stroke={gold} strokeWidth="2" />
                        <ellipse cx="520" cy="170" rx="14" ry="82" fill={gold} fillOpacity="0.25" stroke={gold} strokeWidth="2" />
                        <text x="320" y="158" textAnchor="middle" fontSize="15" fontWeight="900" fill={gold}>20 × 10 CUBITS</text>
                        <text x="320" y="182" textAnchor="middle" fontSize="11" fontWeight="700" fill={lineMain}>
                            (~30 × 15 ft · Matches Tabernacle Holy Place Footprint!)
                        </text>
                        {showModernScale && (
                            <g>
                                <line x1="70" y1="210" x2="70" y2="250" stroke="#10b981" strokeWidth="3" />
                                <circle cx="70" cy="204" r="5" fill="#10b981" />
                                <text x="70" y="268" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#10b981">6 ft Human</text>
                            </g>
                        )}
                    </g>
                )}

                {selected.blueprintKind === 'new-jerusalem' && (
                    <g>
                        {/* Isometric Golden Cube */}
                        <polygon points="180,100 310,48 430,100 300,152" fill="#fbbf2435" stroke="#fbbf24" strokeWidth="2.2" />
                        <polygon points="180,100 300,152 300,256 180,204" fill="#fbbf2420" stroke="#fbbf24" strokeWidth="2.2" />
                        <polygon points="430,100 300,152 300,256 430,204" fill="#fbbf2414" stroke="#fbbf24" strokeWidth="2.2" />
                        <text x="305" y="106" textAnchor="middle" fontSize="11" fontWeight="900" fill="#fbbf24">12,000³ STADIA</text>
                        <text x="305" y="276" textAnchor="middle" fontSize="10" fontWeight="800" fill="#38bdf8">144-Cubit Jasper Wall (~216 ft / 66 m)</text>
                        {/* 1,600 stadia comparison bar */}
                        <rect x="476" y="122" width="122" height="114" rx="10" fill="#ef444418" stroke="#ef4444" strokeWidth="1.8" />
                        <text x="537" y="168" textAnchor="middle" fontSize="10" fontWeight="900" fill="#ef4444">Rev 14:20</text>
                        <text x="537" y="186" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={lineMain}>1,600 Stadia</text>
                        <text x="537" y="202" textAnchor="middle" fontSize="9" opacity="0.8" fill={lineMain}>(~184 mi / 296 km)</text>
                        {showModernScale && (
                            <text x="305" y="304" textAnchor="middle" fontSize="10" fontWeight="700" fill="#10b981">
                                Scale: ~1,400 mi cube ≈ London → Athens wide AND 5× higher than the ISS orbit!
                            </text>
                        )}
                    </g>
                )}

                {selected.blueprintKind === 'tall-monument' && (
                    <g>
                        {/* Baseline */}
                        <line x1="40" y1="290" x2="600" y2="290" stroke={lineMain} strokeWidth="2" />
                        {/* 60-Cubit Statue */}
                        <rect x="172" y="42" width="44" height="248" rx="6" fill="#fbbf2435" stroke="#fbbf24" strokeWidth="2.4" />
                        <text x="194" y="32" textAnchor="middle" fontSize="10" fontWeight="900" fill="#fbbf24">60c (~90 ft)</text>
                        {/* 50-Cubit Gallows */}
                        <line x1="396" y1="84" x2="396" y2="290" stroke="#ef4444" strokeWidth="5" />
                        <line x1="376" y1="84" x2="416" y2="84" stroke="#ef4444" strokeWidth="4" />
                        <text x="396" y="72" textAnchor="middle" fontSize="10" fontWeight="900" fill="#ef4444">50c (~75 ft)</text>
                        {showModernScale && (
                            <g>
                                {/* 9-story reference & 6ft Human */}
                                <rect x="515" y="42" width="60" height="248" fill="#38bdf818" stroke="#38bdf8" strokeDasharray="4 3" />
                                <text x="545" y="168" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#38bdf8">9-Story</text>
                                <text x="545" y="182" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#38bdf8">Building</text>
                                <line x1="88" y1="274" x2="88" y2="290" stroke="#10b981" strokeWidth="3" />
                                <circle cx="88" cy="270" r="3" fill="#10b981" />
                                <text x="88" y="308" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#10b981">6 ft Human</text>
                            </g>
                        )}
                    </g>
                )}

                {selected.blueprintKind === 'goliath-og' && (
                    <g>
                        <line x1="40" y1="290" x2="600" y2="290" stroke={lineMain} strokeWidth="2" />
                        {/* MT Goliath 9'9" */}
                        <rect x="108" y="48" width="54" height="242" rx="12" fill="#ef444428" stroke="#ef4444" strokeWidth="2.2" />
                        <text x="135" y="38" textAnchor="middle" fontSize="10" fontWeight="900" fill="#ef4444">9′9″ (MT)</text>
                        {/* DSS/LXX Goliath 6'9" */}
                        <rect x="234" y="122" width="54" height="168" rx="12" fill="#f59e0b28" stroke="#f59e0b" strokeWidth="2.2" />
                        <text x="261" y="112" textAnchor="middle" fontSize="10" fontWeight="900" fill="#f59e0b">6′9″ (DSS/LXX)</text>
                        {/* 6 ft Human reference */}
                        {showModernScale && (
                            <g>
                                <rect x="312" y="142" width="24" height="148" rx="8" fill="#10b98128" stroke="#10b981" strokeWidth="2" />
                                <text x="324" y="134" textAnchor="middle" fontSize="9" fontWeight="800" fill="#10b981">6′0″</text>
                            </g>
                        )}
                        {/* Og's 13.5 ft Bed */}
                        <rect x="370" y="218" width="212" height="72" rx="6" fill="#38bdf828" stroke="#38bdf8" strokeWidth="2.2" />
                        <text x="476" y="256" textAnchor="middle" fontSize="10.5" fontWeight="900" fill="#38bdf8">
                            Og’s Iron Bed: 9 × 4 Cubits (13.5 × 6 ft)
                        </text>
                    </g>
                )}

                {/* Clickable / Hoverable Interactive Hotspots Overlay */}
                {selected.hotspots.map((hs) => {
                    const isFocused = currentHotspot?.id === hs.id;
                    return (
                        <g
                            key={hs.id}
                            data-testid={`scale-hotspot-${hs.id}`}
                            onMouseEnter={() => setActiveHotspot(hs)}
                            onClick={() => setActiveHotspot(hs)}
                            className="cursor-pointer"
                        >
                            <rect
                                x={hs.x}
                                y={hs.y}
                                width={hs.w}
                                height={hs.h}
                                rx="8"
                                fill={isFocused ? `${hs.color}22` : 'transparent'}
                                stroke={isFocused ? hs.color : 'transparent'}
                                strokeWidth={isFocused ? 2.4 : 0}
                                strokeDasharray={isFocused ? '5 3' : undefined}
                            />
                            <circle
                                cx={hs.x + hs.w - 10}
                                cy={hs.y + 10}
                                r={isFocused ? 7 : 5}
                                fill={hs.color}
                                stroke="#ffffff"
                                strokeWidth="1.5"
                            />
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
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        data-testid="scale-tab-blueprints"
                        onClick={() => setStudioTab('blueprints')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            studioTab === 'blueprints'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Ruler size={13} /> Blueprints &amp; Prophesied Scale ({BIBLICAL_STRUCTURES.length})
                    </button>
                    <button
                        type="button"
                        data-testid="scale-tab-converter"
                        onClick={() => setStudioTab('converter')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            studioTab === 'converter'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Scale size={13} /> Weights, Measures &amp; Currency
                    </button>
                </div>

                {studioTab === 'blueprints' && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Standard vs Royal Cubit Switcher */}
                        <div className="flex items-center p-0.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-[11px]">
                            <button
                                type="button"
                                data-testid="scale-cubit-standard"
                                onClick={() => setCubitStd('standard')}
                                className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                                    cubitStd === 'standard' ? 'bg-primary/20 text-primary' : 'opacity-65'
                                }`}
                            >
                                Standard Cubit (18″)
                            </button>
                            <button
                                type="button"
                                data-testid="scale-cubit-royal"
                                onClick={() => setCubitStd('royal')}
                                className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                                    cubitStd === 'royal' ? 'bg-primary/20 text-primary' : 'opacity-65'
                                }`}
                            >
                                Royal Cubit (20.4″)
                            </button>
                        </div>

                        {/* Imperial vs Metric */}
                        <button
                            type="button"
                            data-testid="scale-unit-toggle"
                            onClick={() => setUnitSys((u) => (u === 'imperial' ? 'metric' : 'imperial'))}
                            className="px-2.5 py-1.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-[11px] font-bold hover:border-primary cursor-pointer"
                        >
                            {unitSys === 'imperial' ? 'Feet / Miles' : 'Meters / km'}
                        </button>

                        {/* Modern Silhouette Overlay Toggle */}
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
                )}
            </div>

            {studioTab === 'blueprints' ? (
                <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
                    {/* Left Structure Catalog */}
                    <aside className="w-full lg:w-[310px] xl:w-[340px] max-h-[28vh] lg:max-h-none border-b lg:border-b-0 lg:border-r border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex flex-col shrink-0 overflow-hidden">
                        <div className="p-2.5 border-b border-light-border dark:border-dark-border flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
                            {(['All', 'Historical Structures', 'Prophesied & Visionary', 'People & Artifacts'] as const).map((cat) => (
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
                                    {cat === 'All' ? 'All' : cat.split(' ')[0]}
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
                                                {st.category === 'Prophesied & Visionary' ? 'Vision' : 'Hist.'}
                                            </span>
                                        </div>
                                        <p className="text-[10px] opacity-65 mt-0.5 truncate">{st.biblicalHeadline}</p>
                                    </button>
                                );
                            })}
                        </div>
                    </aside>

                    {/* Right Interactive Blueprint Stage + Hotspot Inspector */}
                    <div className="flex-1 min-w-0 overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-4">
                        <div className="max-w-4xl mx-auto space-y-4">
                            {/* Title + Headline Metrics */}
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                            {selected.category}
                                        </span>
                                        <span className="text-[11px] opacity-65">{selected.era}</span>
                                    </div>
                                    <h2 className="text-lg sm:text-xl font-black tracking-tight">{selected.name}</h2>
                                    <p className="text-xs font-bold text-primary">
                                        {selected.biblicalHeadline} · {formatStructureSummaryDim(selected)}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5">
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

                            {/* Interactive Blueprint SVG Frame */}
                            <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-3 shadow-md">
                                {renderBlueprintSvg()}
                                <p className="text-[10px] text-center opacity-60 mt-1.5">
                                    Hover or tap any glowing dot on the blueprint — or pick a part below — to inspect exact dimensions.
                                </p>
                            </div>

                            {/* Clickable Hotspot Pills + Live Detailed Inspector */}
                            <div className="flex flex-wrap gap-1.5">
                                {selected.hotspots.map((hs) => {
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
                                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: hs.color }} />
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
            ) : (
                /* INTERACTIVE WEIGHTS, MEASURES & CURRENCY CONVERTER */
                <div
                    data-testid="scale-converter-panel"
                    className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6"
                >
                    <div className="max-w-4xl mx-auto space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
                                    <ArrowRightLeft size={18} className="text-primary" />
                                    Biblical Weights, Measures &amp; Currency Converter
                                </h2>
                                <p className="text-xs opacity-70 mt-0.5">
                                    Enter any biblical quantity (e.g. 300 cubits, 10,000 talents, 30 pieces of silver, 1 omer) to see modern equivalents instantly.
                                </p>
                            </div>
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

                        {/* Input Bar */}
                        <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                            <input
                                type="number"
                                data-testid="converter-amount-input"
                                min={0}
                                step="any"
                                value={convAmount}
                                onChange={(e) => setConvAmount(e.target.value)}
                                className="w-full sm:w-36 px-3.5 py-2.5 rounded-xl text-base font-black bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary"
                            />
                            <select
                                data-testid="converter-unit-select"
                                value={activeConvUnit.id}
                                onChange={(e) => setConvUnitId(e.target.value)}
                                className="flex-1 px-3.5 py-2.5 rounded-xl text-sm font-bold bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary cursor-pointer"
                            >
                                {categoryUnits.map((u) => (
                                    <option key={u.id} value={u.id}>
                                        {u.name} ({u.hebrewGreek}) — {u.imperialNote}
                                    </option>
                                ))}
                            </select>
                            <div className="px-4 py-2.5 rounded-xl bg-primary/15 border border-primary/35 text-right shrink-0">
                                <span className="block text-[9px] font-black uppercase text-primary">Modern Value</span>
                                <span data-testid="converter-result-readout" className="text-sm font-black">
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
                                    {(convCategory === 'Liquid' || convCategory === 'Dry') &&
                                        `${(baseTotal * 0.264172).toLocaleString(undefined, { maximumFractionDigits: 2 })} gal · ${baseTotal.toFixed(2)} L`}
                                    {convCategory === 'Currency' &&
                                        `${baseTotal.toLocaleString(undefined, { maximumFractionDigits: 1 })} Days’ Wages (≈ ${(baseTotal / 300).toFixed(2)} work-years)`}
                                </span>
                            </div>
                        </div>

                        {/* Cross-Table of All Units in Category */}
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
                                        <div className="flex items-baseline justify-between gap-2">
                                            <span className="font-bold text-xs">{u.name}</span>
                                            <span className="text-xs font-serif opacity-70">{u.hebrewGreek}</span>
                                        </div>
                                        <p className="text-base font-black text-primary mt-1 tabular-nums">
                                            {equiv.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                        </p>
                                        <p className="text-[10px] opacity-70 mt-0.5">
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
        </div>
    );
};
export default BiblicalScaleStudio;
