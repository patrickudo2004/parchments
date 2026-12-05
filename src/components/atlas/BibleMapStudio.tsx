/**
 * BibleMapStudio — Lightweight 60 FPS HiDPI 2D Topographic Vector Bible Map (NO 3D globe).
 *
 * Features:
 *  - Smooth zoom (1x–24x) & click-drag pan across the Ancient Near East & Mediterranean
 *  - Hover-to-reveal place names, modern equivalents, and OpenBible.info confidence badges
 *  - 30 Whole-Bible Character Journeys (Genesis to Revelation) with glowing stop-by-stop paths
 *  - Mobile-friendly Journey Stepper Bar (◀ Stop X/Y ▶)
 *  - 6 Shifting Empires translucent overlay
 *  - 12 Tribes of Israel & 6 Cities of Refuge toggle
 *  - 26 Biblical Wars, Battles & Sieges with opt-in Wikimedia public-domain/CC historical visuals
 *  - 1-Click "Read Passage in Threads" & "Send Journey/Map Snapshot to Note"
 *
 * Attributions: Natural Earth (CC0) coastlines · OpenBible.info Bible Geocoding Data (CC BY 4.0).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ZoomIn,
    ZoomOut,
    RotateCcw,
    Compass,
    MapPin,
    Swords,
    Crown,
    Shield,
    Route,
    ChevronLeft,
    ChevronRight,
    BookOpen,
    PenLine,
    Camera,
    Search,
    ExternalLink,
    ShieldCheck,
    SlidersHorizontal,
    X,
    Loader2,
} from 'lucide-react';
import {
    MAP_LANDMASSES,
    MAP_INLAND_WATERS,
    MAP_RIVERS,
    BIBLICAL_PLACES,
    PLACE_BY_ID,
    BIBLICAL_JOURNEYS,
    EMPIRE_OVERLAYS,
    TRIBAL_TERRITORIES,
    BIBLICAL_BATTLES,
    type BiblicalPlace,
    type BiblicalJourney,
    type BiblicalBattle,
} from '@/lib/atlas/atlasMapData';
import {
    type AtlasNoteSnippet,
    buildAtlasHtmlTable,
    captureCanvasSnapshot,
    escapeAtlasHtml,
} from '@/lib/atlas/atlasNoteBridge';
import { fetchCuratedWikimediaContext, type WikiContextCard } from '@/lib/atlas/atlasDataService';

// Geographic bounding box of the full Biblical world (Rome to Susa, Sheba to Black Sea)
const WORLD_LON_MIN = 8.0;
const WORLD_LON_MAX = 54.0;
const WORLD_LAT_MIN = 13.0;
const WORLD_LAT_MAX = 45.0;

interface BibleMapStudioProps {
    isDark: boolean;
    onOpenPassage: (bookIdx: number, chapter: number, verse?: number | null) => void;
    onSendToNote: (snippet: AtlasNoteSnippet) => void;
    initialJourneyId?: string | null;
    initialBattleId?: string | null;
}

type MapPanelTab = 'journeys' | 'battles' | 'empires' | 'places';

export const BibleMapStudio: React.FC<BibleMapStudioProps> = ({
    isDark,
    onOpenPassage,
    onSendToNote,
    initialJourneyId = null,
    initialBattleId = null,
}) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [canvasSize, setCanvasSize] = useState({ width: 920, height: 580 });

    // Smooth camera state (centerLon, centerLat, zoom)
    const [camera, setCamera] = useState({ lon: 36.2, lat: 32.0, zoom: 2.35 });
    const dragRef = useRef<{
        active: boolean;
        startX: number;
        startY: number;
        startLon: number;
        startLat: number;
        moved: boolean;
    }>({ active: false, startX: 0, startY: 0, startLon: 36.2, startLat: 32.0, moved: false });

    // Panel & Layer Controls
    const [panelTab, setPanelTab] = useState<MapPanelTab>(initialBattleId ? 'battles' : 'journeys');
    const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');

    // Active Selections & Map Layers
    const [activeJourneyId, setActiveJourneyId] = useState<string | null>(
        initialJourneyId || 'abraham-call'
    );
    const [activeStopIdx, setActiveStopIdx] = useState<number>(0);
    const [activeEmpireId, setActiveEmpireId] = useState<string | null>(null);
    const [showTribesAndRefuge, setShowTribesAndRefuge] = useState(false);
    const [showBattlesLayer, setShowBattlesLayer] = useState(Boolean(initialBattleId));
    const [selectedBattle, setSelectedBattle] = useState<BiblicalBattle | null>(
        initialBattleId ? BIBLICAL_BATTLES.find((b) => b.id === initialBattleId) || null : null
    );
    const [hoveredPlace, setHoveredPlace] = useState<BiblicalPlace | null>(null);
    const [selectedPlace, setSelectedPlace] = useState<BiblicalPlace | null>(null);

    // Opt-in Wikimedia Battle Historical Media
    const [battleMediaOptIn, setBattleMediaOptIn] = useState(false);
    const [battleWikiCard, setBattleWikiCard] = useState<WikiContextCard | null>(null);
    const [battleWikiLoading, setBattleWikiLoading] = useState(false);

    const activeJourney = useMemo<BiblicalJourney | null>(
        () => BIBLICAL_JOURNEYS.find((j) => j.id === activeJourneyId) || null,
        [activeJourneyId]
    );
    const activeEmpire = useMemo(
        () => EMPIRE_OVERLAYS.find((e) => e.id === activeEmpireId) || null,
        [activeEmpireId]
    );

    // Coordinate projection helpers (Equirectangular aspect-corrected around 32°N)
    const lonLatToScreen = useCallback(
        (lon: number, lat: number, w: number, h: number, cam = camera) => {
            const cosMid = Math.cos((32 * Math.PI) / 180);
            const baseScale = Math.min(
                w / ((WORLD_LON_MAX - WORLD_LON_MIN) * cosMid),
                h / (WORLD_LAT_MAX - WORLD_LAT_MIN)
            );
            const pxPerDegLat = baseScale * cam.zoom;
            const pxPerDegLon = pxPerDegLat * cosMid;
            const x = w / 2 + (lon - cam.lon) * pxPerDegLon;
            const y = h / 2 - (lat - cam.lat) * pxPerDegLat;
            return { x, y, pxPerDegLon, pxPerDegLat };
        },
        [camera]
    );

    const fitBounds = useCallback((points: Array<{ lon: number; lat: number }>, maxZoom = 7.5) => {
        if (points.length === 0) return;
        let minLon = Infinity;
        let maxLon = -Infinity;
        let minLat = Infinity;
        let maxLat = -Infinity;
        for (const p of points) {
            minLon = Math.min(minLon, p.lon);
            maxLon = Math.max(maxLon, p.lon);
            minLat = Math.min(minLat, p.lat);
            maxLat = Math.max(maxLat, p.lat);
        }
        const padLon = Math.max(1.8, (maxLon - minLon) * 0.25);
        const padLat = Math.max(1.4, (maxLat - minLat) * 0.28);
        const spanLon = Math.max(2.0, maxLon - minLon + padLon * 2);
        const spanLat = Math.max(1.8, maxLat - minLat + padLat * 2);
        const worldSpanLon = WORLD_LON_MAX - WORLD_LON_MIN;
        const worldSpanLat = WORLD_LAT_MAX - WORLD_LAT_MIN;
        const zoom = Math.max(1.0, Math.min(maxZoom, Math.min(worldSpanLon / spanLon, worldSpanLat / spanLat)));
        setCamera({
            lon: (minLon + maxLon) / 2,
            lat: (minLat + maxLat) / 2,
            zoom,
        });
    }, []);

    // Auto-fit when selecting a journey
    const handleSelectJourney = useCallback(
        (journey: BiblicalJourney) => {
            setActiveJourneyId(journey.id);
            setActiveStopIdx(0);
            setSelectedBattle(null);
            setSelectedPlace(null);
            const pts = journey.stops
                .map((s) => PLACE_BY_ID.get(s.placeId))
                .filter((p): p is BiblicalPlace => Boolean(p));
            fitBounds(pts, 7.2);
            setMobileDrawerOpen(false);
        },
        [fitBounds]
    );

    const handleSelectBattle = useCallback((battle: BiblicalBattle) => {
        setSelectedBattle(battle);
        setShowBattlesLayer(true);
        setSelectedPlace(null);
        setBattleWikiCard(null);
        setCamera({ lon: battle.lon, lat: battle.lat, zoom: 6.5 });
        setMobileDrawerOpen(false);
    }, []);

    // Load initial deep-linked journey or battle cleanly
    useEffect(() => {
        if (initialBattleId) {
            const b = BIBLICAL_BATTLES.find((x) => x.id === initialBattleId);
            if (b) handleSelectBattle(b);
        } else if (initialJourneyId) {
            const j = BIBLICAL_JOURNEYS.find((x) => x.id === initialJourneyId);
            if (j) handleSelectJourney(j);
        }
    }, [initialBattleId, initialJourneyId, handleSelectBattle, handleSelectJourney]);

    // Fetch opt-in Wikimedia card for selected battle ONLY when user explicitly opts in
    useEffect(() => {
        if (!battleMediaOptIn || !selectedBattle?.wikiMedia) {
            setBattleWikiCard(null);
            return;
        }
        let cancelled = false;
        setBattleWikiLoading(true);
        fetchCuratedWikimediaContext([selectedBattle.wikiMedia.wikiTopic])
            .then((cards) => {
                if (!cancelled) {
                    setBattleWikiCard(cards[0] || null);
                    setBattleWikiLoading(false);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setBattleWikiCard(null);
                    setBattleWikiLoading(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [battleMediaOptIn, selectedBattle]);

    // Responsive ResizeObserver
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const obs = new ResizeObserver((entries) => {
            for (const entry of entries) {
                const { width, height } = entry.contentRect;
                if (width > 0 && height > 0) {
                    setCanvasSize({ width: Math.floor(width), height: Math.floor(height) });
                }
            }
        });
        obs.observe(el);
        return () => obs.disconnect();
    }, []);

    // 60 FPS HiDPI 2D Topographic Vector Map Renderer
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

        const proj = (lon: number, lat: number) => lonLatToScreen(lon, lat, w, h, camera);

        // 1. Ocean / Sea Backdrop (Rich Cartographic Vellum vs Deep Cosmic Astrolabe)
        const seaGrad = ctx.createLinearGradient(0, 0, 0, h);
        if (isDark) {
            seaGrad.addColorStop(0, '#071326');
            seaGrad.addColorStop(1, '#0b1c36');
        } else {
            seaGrad.addColorStop(0, '#d7e6ee');
            seaGrad.addColorStop(1, '#c8dce8');
        }
        ctx.fillStyle = seaGrad;
        ctx.fillRect(0, 0, w, h);

        // 2. Subtle Cartographic Lat/Lon Graticule Lines
        ctx.save();
        ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(100, 82, 54, 0.09)';
        ctx.lineWidth = 0.8;
        const step = camera.zoom >= 5 ? 2 : 5;
        for (let lon = 10; lon <= 54; lon += step) {
            const p1 = proj(lon, WORLD_LAT_MIN);
            const p2 = proj(lon, WORLD_LAT_MAX);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
        }
        for (let lat = 15; lat <= 45; lat += step) {
            const p1 = proj(WORLD_LON_MIN, lat);
            const p2 = proj(WORLD_LON_MAX, lat);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
        }
        ctx.restore();

        // 3. Vector Landmasses (Natural Earth CC0 simplified polygons)
        ctx.save();
        for (const poly of MAP_LANDMASSES) {
            if (poly.points.length < 3) continue;
            ctx.beginPath();
            poly.points.forEach(([lon, lat], idx) => {
                const { x, y } = proj(lon, lat);
                if (idx === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.closePath();
            ctx.fillStyle = isDark ? '#172033' : '#efe5cf';
            ctx.fill();
            ctx.strokeStyle = isDark ? 'rgba(224, 180, 90, 0.28)' : 'rgba(140, 108, 62, 0.45)';
            ctx.lineWidth = 1.1;
            ctx.stroke();
        }
        ctx.restore();

        // 4. Subtle Topographic Highland Shading (Judaean Hills, Hermon/Lebanon, Ararat, Sinai)
        const highlands: Array<{ lon: number; lat: number; rx: number; ry: number }> = [
            { lon: 35.25, lat: 31.8, rx: 0.45, ry: 1.2 }, // Central Israel Spine
            { lon: 35.8, lat: 33.7, rx: 0.55, ry: 0.9 },  // Mt. Hermon / Lebanon
            { lon: 33.9, lat: 28.6, rx: 0.75, ry: 0.85 }, // Sinai Massif
            { lon: 43.0, lat: 39.2, rx: 2.5, ry: 1.4 },   // Ararat / Taurus Highlands
            { lon: 33.0, lat: 38.6, rx: 4.5, ry: 1.5 },   // Anatolian Plateau
        ];
        for (const hl of highlands) {
            const c = proj(hl.lon, hl.lat);
            const rPx = Math.max(18, hl.rx * c.pxPerDegLon);
            const g = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, rPx);
            g.addColorStop(0, isDark ? 'rgba(217, 174, 94, 0.11)' : 'rgba(166, 128, 72, 0.18)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2);
            ctx.fill();
        }

        // 5. Shifting Empire Translucent Territory Overlay
        if (activeEmpire) {
            ctx.save();
            ctx.beginPath();
            activeEmpire.polygon.forEach(([lon, lat], idx) => {
                const { x, y } = proj(lon, lat);
                if (idx === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.closePath();
            ctx.fillStyle = `${activeEmpire.color}28`;
            ctx.fill();
            ctx.strokeStyle = `${activeEmpire.color}bb`;
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.stroke();

            // Empire Name Watermark
            const cx =
                activeEmpire.polygon.reduce((sum, p) => sum + p[0], 0) / activeEmpire.polygon.length;
            const cy =
                activeEmpire.polygon.reduce((sum, p) => sum + p[1], 0) / activeEmpire.polygon.length;
            const c = proj(cx, cy);
            ctx.setLineDash([]);
            ctx.font = '800 13px Inter, system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = activeEmpire.color;
            ctx.fillText(activeEmpire.name.toUpperCase(), c.x, c.y);
            ctx.font = '600 10px Inter, system-ui, sans-serif';
            ctx.fillText(activeEmpire.period, c.x, c.y + 14);
            ctx.restore();
        }

        // 6. Inland Seas & Major Rivers
        ctx.save();
        for (const water of MAP_INLAND_WATERS) {
            ctx.beginPath();
            water.points.forEach(([lon, lat], idx) => {
                const { x, y } = proj(lon, lat);
                if (idx === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.closePath();
            ctx.fillStyle = isDark ? '#0b2545' : '#9cc5dc';
            ctx.fill();
            ctx.strokeStyle = isDark ? '#38bdf866' : '#5889a8';
            ctx.lineWidth = 0.9;
            ctx.stroke();
        }

        for (const river of MAP_RIVERS) {
            ctx.beginPath();
            river.points.forEach(([lon, lat], idx) => {
                const { x, y } = proj(lon, lat);
                if (idx === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.48)' : 'rgba(59, 130, 176, 0.72)';
            ctx.lineWidth = river.id === 'jordan' ? 1.5 : 1.9;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke();
        }
        ctx.restore();

        // 7. Geographic Sea & River Labels
        const seaLabels: Array<{ text: string; lon: number; lat: number; minZoom: number }> = [
            { text: 'MEDITERRANEAN SEA', lon: 25.5, lat: 33.8, minZoom: 1 },
            { text: 'RED SEA', lon: 36.2, lat: 24.5, minZoom: 1 },
            { text: 'PERSIAN GULF', lon: 50.5, lat: 27.6, minZoom: 1 },
            { text: 'BLACK SEA', lon: 34.5, lat: 43.1, minZoom: 1 },
            { text: 'Nile R.', lon: 31.3, lat: 26.8, minZoom: 1.5 },
            { text: 'Euphrates R.', lon: 41.2, lat: 34.9, minZoom: 1.5 },
            { text: 'Tigris R.', lon: 44.3, lat: 35.1, minZoom: 1.5 },
            { text: 'Sea of Galilee', lon: 35.62, lat: 32.82, minZoom: 5.5 },
            { text: 'Dead Sea', lon: 35.47, lat: 31.48, minZoom: 4.5 },
        ];
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = 'italic 600 10px Georgia, serif';
        ctx.fillStyle = isDark ? 'rgba(148, 197, 235, 0.42)' : 'rgba(48, 92, 122, 0.62)';
        for (const sl of seaLabels) {
            if (camera.zoom < sl.minZoom) continue;
            const p = proj(sl.lon, sl.lat);
            ctx.fillText(sl.text, p.x, p.y);
        }
        ctx.restore();

        // 8. 12 Tribes of Israel Overlay (if toggled)
        if (showTribesAndRefuge) {
            ctx.save();
            ctx.textAlign = 'center';
            for (const tribe of TRIBAL_TERRITORIES) {
                const p = proj(tribe.lon, tribe.lat);
                ctx.font = '800 9.5px Inter, system-ui, sans-serif';
                ctx.fillStyle = isDark ? 'rgba(251, 191, 36, 0.78)' : 'rgba(146, 64, 14, 0.85)';
                ctx.fillText(tribe.name.toUpperCase(), p.x, p.y);
            }
            ctx.restore();
        }

        // 9. Active Character Journey Glowing Route
        const journeyPlaceIds = new Set<string>();
        if (activeJourney) {
            const stopPoints = activeJourney.stops
                .map((stop, idx) => {
                    const place = PLACE_BY_ID.get(stop.placeId);
                    if (!place) return null;
                    journeyPlaceIds.add(place.id);
                    const pt = proj(place.lon, place.lat);
                    return { stop, place, idx, x: pt.x, y: pt.y };
                })
                .filter((x): x is NonNullable<typeof x> => Boolean(x));

            // Glowing soft under-stroke + crisp dashed journey arcs
            for (let i = 0; i < stopPoints.length - 1; i++) {
                const a = stopPoints[i];
                const b = stopPoints[i + 1];
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 1) continue;
                const curveOffset = Math.min(34, dist * 0.14);
                const cx = mx - (dy / dist) * curveOffset;
                const cy = my + (dx / dist) * curveOffset;

                // Glow
                ctx.save();
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.quadraticCurveTo(cx, cy, b.x, b.y);
                ctx.strokeStyle = `${activeJourney.color}44`;
                ctx.lineWidth = 7;
                ctx.lineCap = 'round';
                ctx.stroke();

                // Core line
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.quadraticCurveTo(cx, cy, b.x, b.y);
                ctx.strokeStyle = activeJourney.color;
                ctx.lineWidth = i === activeStopIdx ? 3.2 : 2.3;
                ctx.setLineDash([7, 4]);
                ctx.stroke();

                // Midpoint directional arrow
                const t = 0.52;
                const ax = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * cx + t * t * b.x;
                const ay = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * cy + t * t * b.y;
                const tx = 2 * (1 - t) * (cx - a.x) + 2 * t * (b.x - cx);
                const ty = 2 * (1 - t) * (cy - a.y) + 2 * t * (b.y - cy);
                const ang = Math.atan2(ty, tx);

                ctx.setLineDash([]);
                ctx.translate(ax, ay);
                ctx.rotate(ang);
                ctx.beginPath();
                ctx.moveTo(5, 0);
                ctx.lineTo(-4, -3.5);
                ctx.lineTo(-4, 3.5);
                ctx.closePath();
                ctx.fillStyle = activeJourney.color;
                ctx.fill();
                ctx.restore();
            }

            // Numbered Journey Stop Pins
            for (const sp of stopPoints) {
                const isCurrent = sp.idx === activeStopIdx;
                ctx.save();
                if (isCurrent) {
                    ctx.beginPath();
                    ctx.arc(sp.x, sp.y, 13, 0, Math.PI * 2);
                    ctx.fillStyle = `${activeJourney.color}38`;
                    ctx.fill();
                }
                ctx.beginPath();
                ctx.arc(sp.x, sp.y, isCurrent ? 9.5 : 7.5, 0, Math.PI * 2);
                ctx.fillStyle = isCurrent ? activeJourney.color : isDark ? '#111827' : '#ffffff';
                ctx.fill();
                ctx.strokeStyle = activeJourney.color;
                ctx.lineWidth = 2;
                ctx.stroke();

                ctx.fillStyle = isCurrent ? '#121212' : activeJourney.color;
                ctx.font = '900 9px Inter, system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(sp.idx + 1), sp.x, sp.y + 0.5);

                // Stop Label
                ctx.font = isCurrent ? '800 11px Inter, system-ui, sans-serif' : '700 10px Inter, system-ui, sans-serif';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                const lbl = sp.stop.label || sp.place.name;
                ctx.fillStyle = isDark ? 'rgba(11, 16, 30, 0.85)' : 'rgba(255, 253, 245, 0.9)';
                const tw = ctx.measureText(lbl).width;
                ctx.fillRect(sp.x + 11, sp.y - 8, tw + 8, 16);
                ctx.fillStyle = isDark ? '#f8fafc' : '#1e160c';
                ctx.fillText(lbl, sp.x + 15, sp.y);
                ctx.restore();
            }
        }

        // 10. All Biblical Place Dots (Hover reveals name cleanly!)
        const majorAlwaysLabeled = new Set([
            'jerusalem', 'babylon', 'nineveh', 'rome', 'ephesus', 'antioch-syria',
            'damascus', 'alexandria', 'ur', 'sinai', 'susa', 'athens', 'corinth',
        ]);
        for (const place of BIBLICAL_PLACES) {
            const pt = proj(place.lon, place.lat);
            if (pt.x < -30 || pt.x > w + 30 || pt.y < -30 || pt.y > h + 30) continue;

            const isHovered = hoveredPlace?.id === place.id;
            const isSelected = selectedPlace?.id === place.id;
            const isRefuge = showTribesAndRefuge && place.isCityOfRefuge;
            const inJourney = journeyPlaceIds.has(place.id);

            if (!inJourney || isHovered || isSelected || isRefuge) {
                ctx.save();
                ctx.beginPath();
                const r = isHovered || isSelected ? 5.5 : isRefuge ? 5 : 3.2;
                ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
                ctx.fillStyle = isRefuge
                    ? '#10b981'
                    : isHovered || isSelected
                        ? '#f59e0b'
                        : isDark
                            ? 'rgba(248, 250, 252, 0.72)'
                            : 'rgba(84, 58, 28, 0.78)';
                ctx.fill();
                ctx.strokeStyle = isDark ? '#090d18' : '#ffffff';
                ctx.lineWidth = 1.2;
                ctx.stroke();

                const shouldLabel =
                    isHovered ||
                    isSelected ||
                    isRefuge ||
                    (camera.zoom >= 11 && !inJourney) ||
                    (majorAlwaysLabeled.has(place.id) && !inJourney);

                if (shouldLabel) {
                    ctx.font = isHovered || isSelected ? '800 11px Inter, system-ui, sans-serif' : '600 9.5px Inter, system-ui, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'bottom';
                    const txt = isRefuge ? `🛡 ${place.name}` : place.name;
                    if (isHovered || isSelected) {
                        const tw = ctx.measureText(txt).width;
                        ctx.fillStyle = isDark ? 'rgba(9, 13, 24, 0.92)' : 'rgba(255, 253, 245, 0.95)';
                        ctx.fillRect(pt.x - tw / 2 - 5, pt.y - 23, tw + 10, 16);
                    }
                    ctx.fillStyle = isRefuge
                        ? '#10b981'
                        : isHovered || isSelected
                            ? '#f59e0b'
                            : isDark
                                ? 'rgba(226, 232, 240, 0.85)'
                                : 'rgba(54, 38, 18, 0.88)';
                    ctx.fillText(txt, pt.x, pt.y - 8);
                }
                ctx.restore();
            }
        }

        // 11. Biblical Wars & Battles Layer (Crossed-Sword Pins)
        if (showBattlesLayer) {
            for (const battle of BIBLICAL_BATTLES) {
                const pt = proj(battle.lon, battle.lat);
                if (pt.x < -30 || pt.x > w + 30 || pt.y < -30 || pt.y > h + 30) continue;
                const isSel = selectedBattle?.id === battle.id;

                ctx.save();
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, isSel ? 10 : 7, 0, Math.PI * 2);
                ctx.fillStyle = isSel ? '#ef4444' : 'rgba(220, 38, 38, 0.85)';
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.6;
                ctx.stroke();

                ctx.fillStyle = '#ffffff';
                ctx.font = '800 9px Inter, system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('⚔', pt.x, pt.y + 0.5);

                if (isSel || camera.zoom >= 11) {
                    ctx.font = isSel ? '800 10.5px Inter, system-ui, sans-serif' : '600 9px Inter, system-ui, sans-serif';
                    ctx.textAlign = 'left';
                    ctx.fillStyle = isDark ? '#fca5a5' : '#991b1b';
                    ctx.fillText(battle.name, pt.x + 11, pt.y);
                }
                ctx.restore();
            }
        }
    }, [
        canvasSize,
        camera,
        isDark,
        activeJourney,
        activeStopIdx,
        activeEmpire,
        showTribesAndRefuge,
        showBattlesLayer,
        selectedBattle,
        hoveredPlace,
        selectedPlace,
        lonLatToScreen,
    ]);

    // Hit-testing places & battles under pointer
    const findHitUnderPointer = useCallback(
        (clientX: number, clientY: number) => {
            const canvas = canvasRef.current;
            if (!canvas) return { place: null as BiblicalPlace | null, battle: null as BiblicalBattle | null };
            const rect = canvas.getBoundingClientRect();
            const px = clientX - rect.left;
            const py = clientY - rect.top;

            if (showBattlesLayer) {
                let bestB: BiblicalBattle | null = null;
                let bestBD = 16;
                for (const b of BIBLICAL_BATTLES) {
                    const pt = lonLatToScreen(b.lon, b.lat, canvasSize.width, canvasSize.height, camera);
                    const d = Math.hypot(pt.x - px, pt.y - py);
                    if (d < bestBD) {
                        bestBD = d;
                        bestB = b;
                    }
                }
                if (bestB) return { place: null, battle: bestB };
            }

            let bestP: BiblicalPlace | null = null;
            let bestPD = 16;
            for (const p of BIBLICAL_PLACES) {
                const pt = lonLatToScreen(p.lon, p.lat, canvasSize.width, canvasSize.height, camera);
                const d = Math.hypot(pt.x - px, pt.y - py);
                if (d < bestPD) {
                    bestPD = d;
                    bestP = p;
                }
            }
            return { place: bestP, battle: null };
        },
        [showBattlesLayer, lonLatToScreen, canvasSize, camera]
    );

    const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.24 : 0.8;
        setCamera((prev) => ({
            ...prev,
            zoom: Math.max(1.0, Math.min(24, prev.zoom * factor)),
        }));
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            startLon: camera.lon,
            startLat: camera.lat,
            moved: false,
        };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (dragRef.current.active) {
            const dx = e.clientX - dragRef.current.startX;
            const dy = e.clientY - dragRef.current.startY;
            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true;
            const refProj = lonLatToScreen(
                dragRef.current.startLon,
                dragRef.current.startLat,
                canvasSize.width,
                canvasSize.height,
                camera
            );
            const nextLon = Math.max(
                WORLD_LON_MIN,
                Math.min(WORLD_LON_MAX, dragRef.current.startLon - dx / refProj.pxPerDegLon)
            );
            const nextLat = Math.max(
                WORLD_LAT_MIN,
                Math.min(WORLD_LAT_MAX, dragRef.current.startLat + dy / refProj.pxPerDegLat)
            );
            setCamera((prev) => ({ ...prev, lon: nextLon, lat: nextLat }));
            return;
        }
        const hit = findHitUnderPointer(e.clientX, e.clientY);
        setHoveredPlace(hit.place);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
        const wasMoved = dragRef.current.moved;
        dragRef.current.active = false;
        dragRef.current.moved = false;
        if (!wasMoved) {
            const hit = findHitUnderPointer(e.clientX, e.clientY);
            if (hit.battle) {
                setSelectedBattle(hit.battle);
                setSelectedPlace(null);
            } else if (hit.place) {
                setSelectedPlace(hit.place);
                setSelectedBattle(null);
            }
        }
    };

    // Filtered Sidebar Lists
    const filteredJourneys = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return BIBLICAL_JOURNEYS.filter((j) => {
            if (testamentFilter !== 'ALL' && j.testament !== testamentFilter) return false;
            if (!q) return true;
            return (
                j.title.toLowerCase().includes(q) ||
                j.character.toLowerCase().includes(q) ||
                j.era.toLowerCase().includes(q)
            );
        });
    }, [searchQuery, testamentFilter]);

    const filteredBattles = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return BIBLICAL_BATTLES;
        return BIBLICAL_BATTLES.filter(
            (b) =>
                b.name.toLowerCase().includes(q) ||
                b.belligerents.toLowerCase().includes(q) ||
                b.commanders.toLowerCase().includes(q) ||
                b.era.toLowerCase().includes(q)
        );
    }, [searchQuery]);

    const filteredPlaces = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return BIBLICAL_PLACES;
        return BIBLICAL_PLACES.filter(
            (p) =>
                p.name.toLowerCase().includes(q) ||
                p.modernName.toLowerCase().includes(q) ||
                p.region.toLowerCase().includes(q)
        );
    }, [searchQuery]);

    const activeStop = activeJourney?.stops[activeStopIdx] || null;
    const activeStopPlace = activeStop ? PLACE_BY_ID.get(activeStop.placeId) || null : null;

    const handleStepJourney = (delta: number) => {
        if (!activeJourney) return;
        const nextIdx = Math.max(0, Math.min(activeJourney.stops.length - 1, activeStopIdx + delta));
        setActiveStopIdx(nextIdx);
        const stop = activeJourney.stops[nextIdx];
        const place = stop ? PLACE_BY_ID.get(stop.placeId) : null;
        if (place) {
            setCamera((prev) => ({ ...prev, lon: place.lon, lat: place.lat, zoom: Math.max(prev.zoom, 4.2) }));
        }
    };

    const handleSendJourneyToNote = (includeSnapshot: boolean) => {
        if (!activeJourney) return;
        const rows = activeJourney.stops.map((s, idx) => {
            const pl = PLACE_BY_ID.get(s.placeId);
            return [
                String(idx + 1),
                s.label || pl?.name || s.placeId,
                s.scriptureRef,
                s.event,
            ];
        });
        const tableHtml = buildAtlasHtmlTable(['#', 'Location', 'Scripture', 'Key Event'], rows);
        const html = `<h2>${escapeAtlasHtml(activeJourney.title)}</h2><p><strong>${escapeAtlasHtml(activeJourney.character)}</strong> · ${escapeAtlasHtml(activeJourney.era)} · <em>${escapeAtlasHtml(activeJourney.scriptureSpan)}</em></p><p>${escapeAtlasHtml(activeJourney.summary)}</p>${tableHtml}`;
        onSendToNote({
            title: activeJourney.title,
            reference: activeJourney.scriptureSpan,
            html,
            summary: `${activeJourney.stops.length} stops · ${activeJourney.distanceNote}`,
            imageDataUrl: includeSnapshot ? captureCanvasSnapshot(canvasRef.current) : undefined,
            sourceWing: 'bible-map',
        });
    };

    const handleSendBattleToNote = (battle: BiblicalBattle) => {
        const html = `<h2>${escapeAtlasHtml(battle.name)} (${escapeAtlasHtml(battle.dateApprox)})</h2>${buildAtlasHtmlTable(
            ['Field', 'Detail'],
            [
                ['Belligerents', battle.belligerents],
                ['Commanders', battle.commanders],
                ['Outcome', battle.victor],
                ['Scripture', battle.scriptureRef],
                ['Historical Note', battle.researchNote],
            ]
        )}<p>${escapeAtlasHtml(battle.summary)}</p>`;
        onSendToNote({
            title: battle.name,
            reference: battle.scriptureRef,
            html,
            summary: `${battle.dateApprox} · Victor: ${battle.victor}`,
            imageDataUrl: captureCanvasSnapshot(canvasRef.current),
            sourceWing: 'bible-battles',
        });
    };

    const sidebarContent = (
        <div className="flex flex-col h-full min-h-0">
            {/* 4-Tab Explorer Switcher */}
            <div className="p-2.5 border-b border-light-border dark:border-dark-border space-y-2 shrink-0">
                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border">
                    {([
                        { id: 'journeys', label: 'Routes', icon: Route },
                        { id: 'battles', label: 'Wars', icon: Swords },
                        { id: 'empires', label: 'Empires', icon: Crown },
                        { id: 'places', label: 'Sites', icon: MapPin },
                    ] as const).map((t) => {
                        const Icon = t.icon;
                        const active = panelTab === t.id;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                data-testid={`map-tab-${t.id}`}
                                onClick={() => {
                                    setPanelTab(t.id);
                                    if (t.id === 'battles') setShowBattlesLayer(true);
                                }}
                                className={`py-1.5 px-1 rounded-lg text-[10px] font-black flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                                    active
                                        ? 'bg-primary text-[#121212] shadow-xs'
                                        : 'opacity-70 hover:opacity-100'
                                }`}
                            >
                                <Icon size={13} />
                                <span>{t.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Search Box + Quick Layer Toggles */}
                {panelTab !== 'empires' && (
                    <div className="relative">
                        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
                        <input
                            type="text"
                            data-testid="map-search-input"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={
                                panelTab === 'journeys'
                                    ? 'Search 30 Bible journeys (Paul, Moses, Ruth...)'
                                    : panelTab === 'battles'
                                        ? 'Search 26 battles (Jericho, Elah, Lachish...)'
                                        : 'Search 85+ sites (Jerusalem, Nineveh...)'
                            }
                            className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary"
                        />
                    </div>
                )}

                {panelTab === 'journeys' && (
                    <div className="flex items-center gap-1">
                        {(['ALL', 'OT', 'NT'] as const).map((tf) => (
                            <button
                                key={tf}
                                type="button"
                                onClick={() => setTestamentFilter(tf)}
                                className={`flex-1 py-1 rounded-lg text-[10px] font-black border cursor-pointer transition-colors ${
                                    testamentFilter === tf
                                        ? 'bg-primary/15 text-primary border-primary/40'
                                        : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-65'
                                }`}
                            >
                                {tf === 'ALL' ? `All (${BIBLICAL_JOURNEYS.length})` : tf}
                            </button>
                        ))}
                    </div>
                )}

                {/* Map Overlay Quick Pills */}
                <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                        type="button"
                        data-testid="map-toggle-tribes"
                        onClick={() => {
                            const next = !showTribesAndRefuge;
                            setShowTribesAndRefuge(next);
                            if (next) setCamera({ lon: 35.35, lat: 32.15, zoom: 7.2 });
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
                            showTribesAndRefuge
                                ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/40'
                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Shield size={11} /> 12 Tribes &amp; Refuge
                    </button>
                    <button
                        type="button"
                        data-testid="map-toggle-battles"
                        onClick={() => setShowBattlesLayer((b) => !b)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
                            showBattlesLayer
                                ? 'bg-red-500/20 text-red-400 border-red-500/40'
                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Swords size={11} /> Battles ({BIBLICAL_BATTLES.length})
                    </button>
                </div>
            </div>

            {/* Scrollable List Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-2.5 space-y-1.5">
                {panelTab === 'journeys' &&
                    filteredJourneys.map((j) => {
                        const active = activeJourneyId === j.id;
                        return (
                            <button
                                key={j.id}
                                type="button"
                                data-testid={`map-journey-item-${j.id}`}
                                onClick={() => handleSelectJourney(j)}
                                className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                                    active
                                        ? 'bg-primary/12 border-primary/50 shadow-xs'
                                        : 'bg-light-background/70 dark:bg-dark-background/70 border-light-border dark:border-dark-border hover:border-primary/35'
                                }`}
                                style={{ borderLeftWidth: '3px', borderLeftColor: j.color }}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-xs leading-snug">{j.title}</span>
                                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-light-surface dark:bg-dark-surface opacity-70 shrink-0">
                                        {j.testament} · {j.stops.length}
                                    </span>
                                </div>
                                <p className="text-[10px] opacity-65 mt-0.5 truncate">
                                    {j.character} · {j.scriptureSpan}
                                </p>
                            </button>
                        );
                    })}

                {panelTab === 'battles' &&
                    filteredBattles.map((b) => {
                        const active = selectedBattle?.id === b.id;
                        return (
                            <button
                                key={b.id}
                                type="button"
                                data-testid={`map-battle-item-${b.id}`}
                                onClick={() => handleSelectBattle(b)}
                                className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                                    active
                                        ? 'bg-red-500/15 border-red-500/45 shadow-xs'
                                        : 'bg-light-background/70 dark:bg-dark-background/70 border-light-border dark:border-dark-border hover:border-red-400/40'
                                }`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-xs leading-snug">{b.name}</span>
                                    <span className="text-[9px] font-black text-red-400 shrink-0">
                                        {b.dateApprox}
                                    </span>
                                </div>
                                <p className="text-[10px] opacity-70 mt-0.5 line-clamp-1">
                                    Victor: {b.victor}
                                </p>
                                <p className="text-[9px] font-bold text-primary mt-0.5">{b.scriptureRef}</p>
                            </button>
                        );
                    })}

                {panelTab === 'empires' && (
                    <div className="space-y-2">
                        <button
                            type="button"
                            onClick={() => setActiveEmpireId(null)}
                            className={`w-full text-left p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                                activeEmpireId === null
                                    ? 'bg-primary/15 border-primary/45 text-primary'
                                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-75'
                            }`}
                        >
                            No Empire Overlay (Clean Geography)
                        </button>
                        {EMPIRE_OVERLAYS.map((emp) => {
                            const active = activeEmpireId === emp.id;
                            return (
                                <button
                                    key={emp.id}
                                    type="button"
                                    data-testid={`map-empire-${emp.id}`}
                                    onClick={() => {
                                        setActiveEmpireId(emp.id);
                                        const pts = emp.polygon.map(([lon, lat]) => ({ lon, lat }));
                                        fitBounds(pts, 3.8);
                                        setMobileDrawerOpen(false);
                                    }}
                                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1 ${
                                        active
                                            ? 'bg-primary/12 border-primary/50'
                                            : 'bg-light-background/70 dark:bg-dark-background/70 border-light-border dark:border-dark-border hover:border-primary/35'
                                    }`}
                                    style={{ borderLeftWidth: '4px', borderLeftColor: emp.color }}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-black text-xs">{emp.name}</span>
                                        <span className="text-[10px] font-bold opacity-70">{emp.period}</span>
                                    </div>
                                    <p className="text-[10px] opacity-75 leading-relaxed">{emp.summary}</p>
                                    <p className="text-[10px] font-semibold text-primary">
                                        Capital: {emp.capital} · {emp.scriptureLink}
                                    </p>
                                </button>
                            );
                        })}
                    </div>
                )}

                {panelTab === 'places' &&
                    filteredPlaces.map((pl) => (
                        <button
                            key={pl.id}
                            type="button"
                            onClick={() => {
                                setSelectedPlace(pl);
                                setSelectedBattle(null);
                                setCamera({ lon: pl.lon, lat: pl.lat, zoom: 7.5 });
                                setMobileDrawerOpen(false);
                            }}
                            className="w-full text-left p-2.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 hover:border-primary/40 transition-all cursor-pointer"
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-xs">{pl.name}</span>
                                <span
                                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                        pl.confidence === 'High'
                                            ? 'bg-emerald-500/15 text-emerald-500'
                                            : pl.confidence === 'Traditional'
                                                ? 'bg-amber-500/15 text-amber-500'
                                                : 'bg-sky-500/15 text-sky-400'
                                    }`}
                                >
                                    {pl.confidence}
                                </span>
                            </div>
                            <p className="text-[10px] opacity-65 truncate">
                                Modern: {pl.modernName} · {pl.scriptureRef}
                            </p>
                        </button>
                    ))}
            </div>

            {/* Open-License Cartographic Attribution Footer */}
            <div className="px-3 py-2 border-t border-light-border dark:border-dark-border text-[9.5px] opacity-65 leading-snug shrink-0">
                Geography: Natural Earth (CC0) · Coordinates: OpenBible.info (CC BY 4.0)
            </div>
        </div>
    );

    return (
        <div
            data-testid="atlas-bible-map-studio"
            className="w-full h-full flex overflow-hidden relative bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary"
        >
            {/* Desktop Left Explorer Sidebar */}
            <aside className="hidden lg:flex w-[320px] xl:w-[350px] h-full shrink-0 border-r border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex-col overflow-hidden">
                {sidebarContent}
            </aside>

            {/* Interactive 2D Map Stage */}
            <div ref={containerRef} className="flex-1 min-w-0 h-full relative overflow-hidden select-none">
                <canvas
                    ref={canvasRef}
                    data-testid="bible-map-canvas"
                    onWheel={handleWheel}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onDoubleClick={() => setCamera((c) => ({ ...c, zoom: Math.min(24, c.zoom * 1.6) }))}
                    onPointerLeave={() => {
                        dragRef.current.active = false;
                        setHoveredPlace(null);
                    }}
                    className="w-full h-full block cursor-grab active:cursor-grabbing"
                />

                {/* Top-Left Mobile Drawer Trigger + Quick Preset Views */}
                <div className="absolute top-3 left-3 flex items-center gap-1.5 flex-wrap z-20">
                    <button
                        type="button"
                        data-testid="map-mobile-drawer-btn"
                        onClick={() => setMobileDrawerOpen(true)}
                        className="lg:hidden px-3 py-1.5 rounded-xl bg-light-surface/95 dark:bg-dark-surface/95 border border-light-border dark:border-dark-border shadow-lg text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                        <SlidersHorizontal size={13} className="text-primary" />
                        <span>Journeys &amp; Layers</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setCamera({ lon: 35.3, lat: 32.0, zoom: 6.8 })}
                        className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-light-surface/92 dark:bg-dark-surface/92 border border-light-border dark:border-dark-border backdrop-blur-md shadow-md text-[11px] font-bold hover:border-primary/50 cursor-pointer"
                    >
                        Holy Land
                    </button>
                    <button
                        type="button"
                        onClick={() => setCamera({ lon: 31.0, lat: 32.5, zoom: 1.15 })}
                        className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-light-surface/92 dark:bg-dark-surface/92 border border-light-border dark:border-dark-border backdrop-blur-md shadow-md text-[11px] font-bold hover:border-primary/50 cursor-pointer"
                    >
                        Full Bible World
                    </button>
                </div>

                {/* Top-Right Zoom & Snapshot Controls */}
                <div className="absolute top-3 right-3 flex items-center gap-1 p-1 rounded-xl border border-light-border dark:border-dark-border bg-light-surface/92 dark:bg-dark-surface/92 backdrop-blur-md shadow-lg z-20">
                    <button
                        type="button"
                        data-testid="map-zoom-in-btn"
                        onClick={() => setCamera((c) => ({ ...c, zoom: Math.min(24, c.zoom * 1.45) }))}
                        className="p-1.5 rounded-lg hover:bg-primary/15 cursor-pointer"
                        title="Zoom In"
                    >
                        <ZoomIn size={15} />
                    </button>
                    <span className="px-1.5 text-[10px] font-black tabular-nums opacity-75">
                        {camera.zoom.toFixed(1)}×
                    </span>
                    <button
                        type="button"
                        data-testid="map-zoom-out-btn"
                        onClick={() => setCamera((c) => ({ ...c, zoom: Math.max(1.0, c.zoom * 0.7) }))}
                        className="p-1.5 rounded-lg hover:bg-primary/15 cursor-pointer"
                        title="Zoom Out"
                    >
                        <ZoomOut size={15} />
                    </button>
                    <button
                        type="button"
                        onClick={() => setCamera({ lon: 36.2, lat: 32.0, zoom: 2.35 })}
                        className="p-1.5 rounded-lg hover:bg-primary/15 cursor-pointer"
                        title="Reset View"
                    >
                        <RotateCcw size={14} />
                    </button>
                    {activeJourney && (
                        <button
                            type="button"
                            data-testid="map-snapshot-note-btn"
                            onClick={() => handleSendJourneyToNote(true)}
                            className="ml-1 px-2 py-1 rounded-lg bg-primary text-[#121212] text-[10px] font-black flex items-center gap-1 cursor-pointer"
                            title="Capture Map Snapshot & Itinerary into Quick Note"
                        >
                            <Camera size={12} />
                            <span className="hidden sm:inline">Snapshot</span>
                        </button>
                    )}
                </div>

                {/* Mouse Hover Place Preview Pill (Desktop — disappears once clicked) */}
                {hoveredPlace && !selectedBattle && !selectedPlace && (
                    <div className="pointer-events-none hidden sm:block absolute top-14 left-3 max-w-xs rounded-2xl border border-primary/35 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-xl p-3 shadow-xl z-20 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-xs">{hoveredPlace.name}</span>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary">
                                {hoveredPlace.confidence}
                            </span>
                        </div>
                        <p className="text-[10px] opacity-65">Modern: {hoveredPlace.modernName}</p>
                        <p className="text-[11px] opacity-85 leading-snug">{hoveredPlace.summary}</p>
                        <p className="text-[10px] font-bold text-primary">Click pin to read {hoveredPlace.scriptureRef}</p>
                    </div>
                )}

                {/* Selected Place Detail Card */}
                {selectedPlace && (
                    <div
                        data-testid="map-place-detail-card"
                        className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[370px] rounded-2xl border border-primary/40 bg-light-surface/98 dark:bg-dark-surface/98 backdrop-blur-xl p-4 shadow-2xl z-30 space-y-2.5"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <MapPin size={14} className="text-primary shrink-0" />
                                    <h4 className="font-black text-sm">{selectedPlace.name}</h4>
                                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-primary/15 text-primary">
                                        {selectedPlace.confidence}
                                    </span>
                                </div>
                                <p className="text-[11px] opacity-65">
                                    Modern: {selectedPlace.modernName} ({selectedPlace.region})
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedPlace(null)}
                                className="p-1 rounded-full hover:bg-light-background dark:hover:bg-dark-background cursor-pointer"
                            >
                                <X size={15} />
                            </button>
                        </div>
                        <p className="text-xs leading-relaxed opacity-85">{selectedPlace.summary}</p>
                        {selectedPlace.confidenceNote && (
                            <p className="text-[10px] italic opacity-70 bg-light-background dark:bg-dark-background p-2 rounded-lg">
                                Scholarly note: {selectedPlace.confidenceNote}
                            </p>
                        )}
                        <div className="flex items-center gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() =>
                                    onOpenPassage(selectedPlace.bookIdx, selectedPlace.chapter, selectedPlace.verse)
                                }
                                className="flex-1 py-1.5 px-3 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <BookOpen size={13} /> Read {selectedPlace.scriptureRef}
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    onSendToNote({
                                        title: `Biblical Site — ${selectedPlace.name}`,
                                        reference: selectedPlace.scriptureRef,
                                        html: `<h3>${escapeAtlasHtml(selectedPlace.name)} (${escapeAtlasHtml(selectedPlace.modernName)})</h3><p>${escapeAtlasHtml(selectedPlace.summary)}</p><p><strong>Scripture:</strong> ${escapeAtlasHtml(selectedPlace.scriptureRef)}</p>`,
                                        summary: selectedPlace.summary,
                                        sourceWing: 'bible-map',
                                    })
                                }
                                className="py-1.5 px-3 rounded-xl border border-light-border dark:border-dark-border text-xs font-bold flex items-center gap-1 cursor-pointer hover:border-primary"
                            >
                                <PenLine size={12} /> Note
                            </button>
                        </div>
                    </div>
                )}

                {/* Selected Battle Dossier Card (with Opt-In Wikimedia Historical Art/Relief Attribution!) */}
                {selectedBattle && (
                    <div
                        data-testid="map-battle-detail-card"
                        className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[410px] max-h-[68vh] overflow-y-auto custom-scrollbar rounded-2xl border border-red-500/40 bg-light-surface/98 dark:bg-dark-surface/98 backdrop-blur-xl p-4 shadow-2xl z-30 space-y-2.5"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <div className="flex items-center gap-1.5">
                                    <Swords size={14} className="text-red-500 shrink-0" />
                                    <h4 className="font-black text-sm">{selectedBattle.name}</h4>
                                </div>
                                <p className="text-[11px] font-bold text-red-400">
                                    {selectedBattle.dateApprox} · {selectedBattle.era}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedBattle(null)}
                                className="p-1 rounded-full hover:bg-light-background dark:hover:bg-dark-background cursor-pointer"
                            >
                                <X size={15} />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border">
                            <div>
                                <span className="block text-[9px] font-black uppercase opacity-55">Belligerents</span>
                                <span className="font-semibold">{selectedBattle.belligerents}</span>
                            </div>
                            <div>
                                <span className="block text-[9px] font-black uppercase opacity-55">Victor</span>
                                <span className="font-bold text-emerald-500">{selectedBattle.victor}</span>
                            </div>
                            <div className="col-span-2 pt-1 border-t border-light-border dark:border-dark-border">
                                <span className="block text-[9px] font-black uppercase opacity-55">Commanders</span>
                                <span className="font-semibold">{selectedBattle.commanders}</span>
                            </div>
                        </div>

                        <p className="text-xs leading-relaxed opacity-85">{selectedBattle.summary}</p>
                        <p className="text-[10.5px] opacity-75 italic">
                            Historical Reference: {selectedBattle.researchNote}
                        </p>

                        {/* Opt-in Public Domain / CC Historical Relief/Artifact Preview */}
                        {selectedBattle.wikiMedia && (
                            <div className="p-2.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold flex items-center gap-1">
                                        <ShieldCheck size={12} className="text-emerald-500" />
                                        {selectedBattle.wikiMedia.title}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setBattleMediaOptIn((v) => !v)}
                                        className="px-2 py-0.5 rounded-full text-[10px] font-black bg-primary/15 text-primary cursor-pointer"
                                    >
                                        {battleMediaOptIn ? 'Hide Photo' : 'Load Photo'}
                                    </button>
                                </div>
                                {battleMediaOptIn &&
                                    (battleWikiLoading ? (
                                        <div className="py-3 flex items-center gap-1.5 text-[11px] opacity-65">
                                            <Loader2 size={13} className="animate-spin" /> Loading Wikimedia artifact...
                                        </div>
                                    ) : battleWikiCard?.thumbnailUrl ? (
                                        <img
                                            src={battleWikiCard.thumbnailUrl}
                                            alt={selectedBattle.wikiMedia.title}
                                            className="w-full h-32 object-cover rounded-lg"
                                        />
                                    ) : null)}
                                <div className="flex items-center justify-between gap-2 text-[9.5px] opacity-65">
                                    <span>
                                        {selectedBattle.wikiMedia.author} · {selectedBattle.wikiMedia.license}
                                    </span>
                                    <a
                                        href={selectedBattle.wikiMedia.pageUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-primary underline inline-flex items-center gap-0.5 shrink-0"
                                    >
                                        Source <ExternalLink size={9} />
                                    </a>
                                </div>
                            </div>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() =>
                                    onOpenPassage(
                                        selectedBattle.bookIdx,
                                        selectedBattle.chapter,
                                        selectedBattle.verse
                                    )
                                }
                                className="flex-1 py-1.5 px-3 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                                <BookOpen size={13} /> Read {selectedBattle.scriptureRef}
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSendBattleToNote(selectedBattle)}
                                className="py-1.5 px-3 rounded-xl border border-light-border dark:border-dark-border text-xs font-bold flex items-center gap-1 cursor-pointer hover:border-primary"
                            >
                                <PenLine size={12} /> Send to Note
                            </button>
                        </div>
                    </div>
                )}

                {/* Active Journey Stepper Card (Works gloriously on BOTH Desktop & Mobile!) */}
                {activeJourney && activeStop && !selectedBattle && !selectedPlace && (
                    <div
                        data-testid="map-journey-stepper"
                        className="absolute bottom-3 left-3 right-3 sm:max-w-[540px] rounded-2xl border border-light-border dark:border-dark-border bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-xl p-3 sm:p-3.5 shadow-2xl z-20 space-y-2"
                        style={{ borderLeftWidth: '4px', borderLeftColor: activeJourney.color }}
                    >
                        <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <Compass size={13} style={{ color: activeJourney.color }} className="shrink-0" />
                                    <h4 className="font-black text-xs sm:text-sm truncate">
                                        {activeJourney.title}
                                    </h4>
                                </div>
                                <p className="text-[10px] opacity-65 truncate">
                                    Stop {activeStopIdx + 1} of {activeJourney.stops.length} ·{' '}
                                    <strong>{activeStop.label || activeStopPlace?.name}</strong> ({activeStop.scriptureRef})
                                </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                                <button
                                    type="button"
                                    data-testid="map-stepper-prev"
                                    disabled={activeStopIdx === 0}
                                    onClick={() => handleStepJourney(-1)}
                                    className="p-1.5 rounded-lg border border-light-border dark:border-dark-border hover:border-primary disabled:opacity-30 cursor-pointer"
                                    aria-label="Previous stop"
                                >
                                    <ChevronLeft size={14} />
                                </button>
                                <button
                                    type="button"
                                    data-testid="map-stepper-next"
                                    disabled={activeStopIdx >= activeJourney.stops.length - 1}
                                    onClick={() => handleStepJourney(1)}
                                    className="p-1.5 rounded-lg border border-light-border dark:border-dark-border hover:border-primary disabled:opacity-30 cursor-pointer"
                                    aria-label="Next stop"
                                >
                                    <ChevronRight size={14} />
                                </button>
                            </div>
                        </div>

                        <p className="text-xs leading-snug opacity-85">{activeStop.event}</p>

                        <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                            <span className="text-[10px] opacity-60">{activeJourney.distanceNote}</span>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    data-testid="map-stepper-read-btn"
                                    onClick={() =>
                                        onOpenPassage(activeStop.bookIdx, activeStop.chapter, activeStop.verse)
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-primary text-[#121212] text-[11px] font-black flex items-center gap-1 cursor-pointer"
                                >
                                    <BookOpen size={11} /> Read {activeStop.scriptureRef}
                                </button>
                                <button
                                    type="button"
                                    data-testid="map-send-note-btn"
                                    onClick={() => handleSendJourneyToNote(false)}
                                    className="px-2.5 py-1 rounded-lg border border-light-border dark:border-dark-border hover:border-primary text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                    <PenLine size={11} /> Send to Note
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Mobile Slide-Up Journeys/Battles/Empires Sheet */}
            {mobileDrawerOpen && (
                <div
                    className="lg:hidden fixed inset-0 z-40 bg-black/55 backdrop-blur-xs flex items-end"
                    onClick={() => setMobileDrawerOpen(false)}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="w-full h-[78vh] rounded-t-3xl bg-light-surface dark:bg-dark-surface border-t border-light-border dark:border-dark-border flex flex-col overflow-hidden"
                    >
                        <div className="px-4 py-3 border-b border-light-border dark:border-dark-border flex items-center justify-between shrink-0">
                            <span className="text-xs font-black uppercase tracking-wider text-primary">
                                Bible Map Explorer
                            </span>
                            <button
                                type="button"
                                onClick={() => setMobileDrawerOpen(false)}
                                className="p-1 rounded-full hover:bg-light-background dark:hover:bg-dark-background cursor-pointer"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <div className="flex-1 min-h-0">{sidebarContent}</div>
                    </div>
                </div>
            )}
        </div>
    );
};
export default BibleMapStudio;
