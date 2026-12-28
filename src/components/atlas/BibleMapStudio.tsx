/**
 * BibleMapStudio v2 — High-Resolution Natural Earth 1:50m (CC0) 2D Topographic Vector Bible Map
 * with Compare-to-Today's-Map (Offline Modern Borders + Zero-API-Key OpenFreeMap & MapLibre GL JS Overlay),
 * Ornate Compass Rose (N/S/E/W), Distance & Walking-Days Ruler, Location Confidence ⓘ Explainer,
 * 31 Whole-Bible Character Journeys (incl. 7 Churches of Revelation), 6 Empires, 12 Tribes & 26 Battles!
 *
 * Attributions:
 *  - Offline coastlines & borders: Natural Earth 1:50m (CC0 Public Domain) via world-atlas
 *  - Biblical site coordinates & confidence: OpenBible.info Bible Geocoding Data (CC BY 4.0)
 *  - Optional Live Modern Map: © OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors (ODbL)
 */
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
    Globe,
    Ruler,
    Info,
    Layers,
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
    MODERN_COUNTRY_LABELS,
    haversineMiles,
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
import type { LiveMapStatus } from './LiveMapLibreUnderlay';

const LiveMapLibreUnderlay = lazy(() => import('./LiveMapLibreUnderlay'));

interface Ne50mCountry {
    id: string;
    name: string;
    rings: [number, number][][];
}

interface Ne50mPayload {
    countries: Ne50mCountry[];
}

// Web Mercator projection utilities (matches MapLibre GL JS & standard OpenMapTiles Mercator math)
function lonToWorldX(lon: number): number {
    return (lon + 180) / 360;
}
function latToWorldY(lat: number): number {
    const clamped = Math.max(-85, Math.min(85, lat));
    const rad = (clamped * Math.PI) / 180;
    return (1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2;
}
function worldXToLon(wx: number): number {
    return wx * 360 - 180;
}
function worldYToLat(wy: number): number {
    const n = Math.PI - 2 * Math.PI * wy;
    return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

// Module-level cache for instant re-renders
let cachedNe50m: Ne50mCountry[] | null = null;

const MODERN_ANCHOR_CITIES: Array<{ name: string; lon: number; lat: number }> = [
    { name: 'Tel Aviv', lon: 34.78, lat: 32.08 },
    { name: 'Amman', lon: 35.93, lat: 31.95 },
    { name: 'Beirut', lon: 35.50, lat: 33.89 },
    { name: 'Cairo', lon: 31.24, lat: 30.04 },
    { name: 'Baghdad', lon: 44.37, lat: 33.31 },
    { name: 'Istanbul', lon: 28.98, lat: 41.01 },
    { name: 'Ankara', lon: 32.86, lat: 39.93 },
    { name: 'Athens', lon: 23.73, lat: 37.98 },
    { name: 'Rome', lon: 12.50, lat: 41.90 },
];

interface BibleMapStudioProps {
    isDark: boolean;
    onOpenPassage: (bookIdx: number, chapter: number, verse?: number | null) => void;
    onSendToNote: (snippet: AtlasNoteSnippet) => void;
    initialJourneyId?: string | null;
    initialBattleId?: string | null;
    initialPlaceId?: string | null;
    deepLinkNonce?: number;
}

type MapPanelTab = 'journeys' | 'battles' | 'empires' | 'places';

export const BibleMapStudio: React.FC<BibleMapStudioProps> = ({
    isDark,
    onOpenPassage,
    onSendToNote,
    initialJourneyId = null,
    initialBattleId = null,
    initialPlaceId = null,
    deepLinkNonce = 0,
}) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const lastAppliedDeepLinkRef = useRef<string>('');
    const [canvasSize, setCanvasSize] = useState({ width: 920, height: 580 });
    const [ne50mCountries, setNe50mCountries] = useState<Ne50mCountry[] | null>(cachedNe50m);
    const [liveMapStatus, setLiveMapStatus] = useState<LiveMapStatus>('loading');
    const [liveMapErrorMsg, setLiveMapErrorMsg] = useState<string | null>(null);
    const [liveResetNonce, setLiveResetNonce] = useState(0);
    const [showPinConfidenceHelp, setShowPinConfidenceHelp] = useState(false);
    const stepperPrevBtnRef = useRef<HTMLButtonElement | null>(null);
    const stepperNextBtnRef = useRef<HTMLButtonElement | null>(null);
    const stepperReadBtnRef = useRef<HTMLButtonElement | null>(null);

    // Web Mercator camera: zoomLevel ~ 4.2 (full Bible World) .. 10.5 (street-level Jerusalem!)
    const [camera, setCamera] = useState({ lon: 36.0, lat: 32.2, zoom: 5.2 });
    const dragRef = useRef<{
        active: boolean;
        startX: number;
        startY: number;
        startWX: number;
        startWY: number;
        moved: boolean;
    }>({ active: false, startX: 0, startY: 0, startWX: 0.6, startWY: 0.4, moved: false });

    // Panel & Layer Controls
    const [panelTab, setPanelTab] = useState<MapPanelTab>(initialBattleId ? 'battles' : 'journeys');
    const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [testamentFilter, setTestamentFilter] = useState<'ALL' | 'OT' | 'NT'>('ALL');

    // Compare to Today's Map & Ruler Tools
    const [showModernBorders, setShowModernBorders] = useState(true);
    const [liveModernTiles, setLiveModernTiles] = useState(false);
    const [modernOpacity, setModernOpacity] = useState(0.92);
    const [rulerActive, setRulerActive] = useState(false);
    const [rulerPoints, setRulerPoints] = useState<BiblicalPlace[]>([]);
    const [showConfidenceInfo, setShowConfidenceInfo] = useState(false);

    const handleLiveStatusChange = useCallback((status: LiveMapStatus, detail?: string) => {
        setLiveMapStatus(status);
        setLiveMapErrorMsg(status === 'error' ? detail || 'Live map unavailable' : null);
    }, []);

    const handleLiveCanvasReady = useCallback((canvas: HTMLCanvasElement | null) => {
        liveCanvasRef.current = canvas;
    }, []);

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

    // Load offline Natural Earth 1:50m high-resolution coastlines once (~275 KB raw, ~70 KB gzip)
    useEffect(() => {
        if (cachedNe50m) return;
        let cancelled = false;
        fetch('/data/atlas/ne50m-biblical-world.json')
            .then((r) => (r.ok ? r.json() : null))
            .then((data: Ne50mPayload | null) => {
                if (!cancelled && data?.countries?.length) {
                    cachedNe50m = data.countries;
                    setNe50mCountries(data.countries);
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    const activeJourney = useMemo<BiblicalJourney | null>(
        () => BIBLICAL_JOURNEYS.find((j) => j.id === activeJourneyId) || null,
        [activeJourneyId]
    );
    const activeEmpire = useMemo(
        () => EMPIRE_OVERLAYS.find((e) => e.id === activeEmpireId) || null,
        [activeEmpireId]
    );

    // Exact Web Mercator projection matching standard 256px slippy tiles
    const lonLatToScreen = useCallback(
        (lon: number, lat: number, w: number, h: number, cam = camera) => {
            const worldPx = 256 * Math.pow(2, cam.zoom);
            const cx = lonToWorldX(cam.lon) * worldPx;
            const cy = latToWorldY(cam.lat) * worldPx;
            const x = w / 2 + (lonToWorldX(lon) * worldPx - cx);
            const y = h / 2 + (latToWorldY(lat) * worldPx - cy);
            return { x, y, worldPx };
        },
        [camera]
    );

    const fitBounds = useCallback(
        (points: Array<{ lon: number; lat: number }>, maxZoom = 8.4) => {
            if (points.length === 0) return;
            let minWX = Infinity;
            let maxWX = -Infinity;
            let minWY = Infinity;
            let maxWY = -Infinity;
            for (const p of points) {
                const wx = lonToWorldX(p.lon);
                const wy = latToWorldY(p.lat);
                if (wx < minWX) minWX = wx;
                if (wx > maxWX) maxWX = wx;
                if (wy < minWY) minWY = wy;
                if (wy > maxWY) maxWY = wy;
            }
            const spanWX = Math.max(0.008, (maxWX - minWX) * 1.45);
            const spanWY = Math.max(0.008, (maxWY - minWY) * 1.55);
            const zx = Math.log2((canvasSize.width * 0.78) / (256 * spanWX));
            const zy = Math.log2((canvasSize.height * 0.72) / (256 * spanWY));
            const zoom = Math.max(3.8, Math.min(maxZoom, Math.min(zx, zy)));
            setCamera({
                lon: worldXToLon((minWX + maxWX) / 2),
                lat: worldYToLat((minWY + maxWY) / 2),
                zoom,
            });
        },
        [canvasSize.width, canvasSize.height]
    );

    const handleSelectJourney = useCallback(
        (journey: BiblicalJourney) => {
            setActiveJourneyId(journey.id);
            setActiveStopIdx(0);
            setSelectedBattle(null);
            setSelectedPlace(null);
            const pts = journey.stops
                .map((s) => PLACE_BY_ID.get(s.placeId))
                .filter((p): p is BiblicalPlace => Boolean(p));
            fitBounds(pts, 8.2);
            setMobileDrawerOpen(false);
        },
        [fitBounds]
    );

    const handleSelectBattle = useCallback((battle: BiblicalBattle) => {
        setSelectedBattle(battle);
        setShowBattlesLayer(true);
        setSelectedPlace(null);
        setBattleWikiCard(null);
        setCamera({ lon: battle.lon, lat: battle.lat, zoom: 7.4 });
        setMobileDrawerOpen(false);
    }, []);

    // Retry Live Map automatically if connection returns after an offline error
    useEffect(() => {
        const onOnline = () => {
            if (liveModernTiles && liveMapStatus === 'error') {
                setLiveMapStatus('loading');
                setLiveMapErrorMsg(null);
                setLiveResetNonce((n) => n + 1);
            }
        };
        window.addEventListener('online', onOnline);
        return () => window.removeEventListener('online', onOnline);
    }, [liveModernTiles, liveMapStatus]);

    // Apply deep-links ONCE per distinct deep-link request (never reset on window/canvas resize!)
    useEffect(() => {
        const sig = `${deepLinkNonce}|${initialBattleId || ''}|${initialJourneyId || ''}|${initialPlaceId || ''}`;
        if (!initialBattleId && !initialJourneyId && !initialPlaceId) return;
        if (lastAppliedDeepLinkRef.current === sig) return;
        lastAppliedDeepLinkRef.current = sig;

        if (initialBattleId) {
            const b = BIBLICAL_BATTLES.find((x) => x.id === initialBattleId);
            if (b) {
                setPanelTab('battles');
                handleSelectBattle(b);
            }
        } else if (initialJourneyId) {
            const j = BIBLICAL_JOURNEYS.find((x) => x.id === initialJourneyId);
            if (j) {
                setPanelTab('journeys');
                handleSelectJourney(j);
            }
        } else if (initialPlaceId) {
            const pl = PLACE_BY_ID.get(initialPlaceId);
            if (pl) {
                setPanelTab('places');
                setSelectedPlace(pl);
                setSelectedBattle(null);
                setCamera({ lon: pl.lon, lat: pl.lat, zoom: 7.8 });
                setMobileDrawerOpen(false);
            }
        }
    }, [deepLinkNonce, initialBattleId, initialJourneyId, initialPlaceId, handleSelectBattle, handleSelectJourney]);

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

    // 60 FPS HiDPI 2D Topographic Vector Canvas Renderer (composites cleanly over OpenFreeMap MapLibre GL underlay)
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

        const proj = (lon: number, lat: number) => lonLatToScreen(lon, lat, w, h, camera);
        const liveUnderlayReady = liveModernTiles && liveMapStatus === 'ready';
        const baseLayerAlpha = liveUnderlayReady ? Math.max(0, 1 - modernOpacity) : 1;

        // 1. Sea / Ocean Backdrop (fades transparently when OpenFreeMap Live Map is active)
        if (baseLayerAlpha > 0.02) {
            ctx.save();
            ctx.globalAlpha = baseLayerAlpha;
            const seaGrad = ctx.createLinearGradient(0, 0, 0, h);
            if (isDark) {
                seaGrad.addColorStop(0, '#071326');
                seaGrad.addColorStop(1, '#0b1c36');
            } else {
                seaGrad.addColorStop(0, '#cfe2ec');
                seaGrad.addColorStop(1, '#bfd7e4');
            }
            ctx.fillStyle = seaGrad;
            ctx.fillRect(0, 0, w, h);
            ctx.restore();
        }

        // 2. Cartographic Lat/Lon Graticule
        ctx.save();
        ctx.strokeStyle = isDark
            ? `rgba(148, 163, 184, ${liveUnderlayReady ? 0.14 : 0.08})`
            : `rgba(100, 82, 54, ${liveUnderlayReady ? 0.13 : 0.09})`;
        ctx.lineWidth = 0.8;
        const step = camera.zoom >= 6.8 ? 2 : 5;
        for (let lon = 5; lon <= 58; lon += step) {
            const p1 = proj(lon, 10);
            const p2 = proj(lon, 47);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
        }
        for (let lat = 12; lat <= 46; lat += step) {
            const p1 = proj(5, lat);
            const p2 = proj(58, lat);
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.stroke();
        }
        ctx.restore();

        // 3. High-Res Natural Earth 1:50m Vector Landmasses & Modern Political Borders
        ctx.save();
        if (ne50mCountries && ne50mCountries.length > 0) {
            const borderStroke = showModernBorders
                ? isDark
                    ? 'rgba(251, 191, 36, 0.36)'
                    : 'rgba(140, 104, 54, 0.44)'
                : isDark
                    ? 'rgba(224, 180, 90, 0.14)'
                    : 'rgba(140, 104, 54, 0.18)';

            for (const country of ne50mCountries) {
                for (const ring of country.rings) {
                    if (ring.length < 3) continue;
                    ctx.beginPath();
                    for (let i = 0; i < ring.length; i++) {
                        const { x, y } = proj(ring[i][0], ring[i][1]);
                        if (i === 0) ctx.moveTo(x, y);
                        else ctx.lineTo(x, y);
                    }
                    ctx.closePath();
                    if (baseLayerAlpha > 0.02) {
                        ctx.globalAlpha = baseLayerAlpha;
                        ctx.fillStyle = isDark ? '#162033' : '#f1e7d2';
                        ctx.fill();
                    }
                    if (!liveUnderlayReady || showModernBorders) {
                        ctx.globalAlpha = liveUnderlayReady ? 0.55 : 1;
                        ctx.strokeStyle = borderStroke;
                        ctx.lineWidth = showModernBorders ? 0.95 : 0.65;
                        ctx.stroke();
                    }
                }
            }
        } else if (baseLayerAlpha > 0.02) {
            ctx.globalAlpha = baseLayerAlpha;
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
        }
        ctx.restore();

        // 4. Offline Modern Country Names & Modern Capital Anchors (visible offline or at low Live blend)
        if (showModernBorders && (!liveUnderlayReady || modernOpacity < 0.45)) {
            ctx.save();
            ctx.textAlign = 'center';
            ctx.font = '700 9.5px Inter, system-ui, sans-serif';
            ctx.fillStyle = isDark ? 'rgba(224, 180, 90, 0.36)' : 'rgba(110, 82, 42, 0.46)';
            for (const mc of MODERN_COUNTRY_LABELS) {
                const p = proj(mc.lon, mc.lat);
                if (p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue;
                ctx.fillText(mc.name, p.x, p.y);
            }
            if (camera.zoom >= 5.2) {
                ctx.font = 'italic 600 8.5px Inter, system-ui, sans-serif';
                ctx.fillStyle = isDark ? 'rgba(56, 189, 248, 0.48)' : 'rgba(30, 80, 120, 0.55)';
                for (const city of MODERN_ANCHOR_CITIES) {
                    const p = proj(city.lon, city.lat);
                    if (p.x < 0 || p.x > w || p.y < 0 || p.y > h) continue;
                    ctx.beginPath();
                    ctx.rect(p.x - 1.5, p.y - 1.5, 3, 3);
                    ctx.fill();
                    ctx.fillText(city.name, p.x, p.y + 10);
                }
            }
            ctx.restore();
        }

        // 6. Shifting Empire Translucent Territory Overlay
        if (activeEmpire) {
            ctx.save();
            ctx.beginPath();
            activeEmpire.polygon.forEach(([lon, lat], idx) => {
                const { x, y } = proj(lon, lat);
                if (idx === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.closePath();
            ctx.fillStyle = `${activeEmpire.color}2a`;
            ctx.fill();
            ctx.strokeStyle = `${activeEmpire.color}cc`;
            ctx.lineWidth = 2.2;
            ctx.setLineDash([6, 4]);
            ctx.stroke();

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

        // 7. Inland Seas & Major Biblical Rivers (drawn cleanly unless covered by opaque live tiles)
        if (!liveUnderlayReady || modernOpacity < 0.7) {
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
                ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.52)' : 'rgba(59, 130, 176, 0.72)';
                ctx.lineWidth = river.id === 'jordan' ? 1.5 : 1.9;
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.stroke();
            }
            ctx.restore();
        }

        // 8. Geographic Sea & River Labels
        if (!liveUnderlayReady || modernOpacity < 0.55) {
            const seaLabels: Array<{ text: string; lon: number; lat: number; minZoom: number }> = [
                { text: 'MEDITERRANEAN SEA', lon: 25.0, lat: 33.8, minZoom: 3.5 },
                { text: 'RED SEA', lon: 36.4, lat: 24.5, minZoom: 3.5 },
                { text: 'PERSIAN GULF', lon: 50.6, lat: 27.6, minZoom: 3.5 },
                { text: 'BLACK SEA', lon: 34.5, lat: 43.1, minZoom: 3.5 },
                { text: 'Nile R.', lon: 31.3, lat: 26.8, minZoom: 4.5 },
                { text: 'Euphrates R.', lon: 41.2, lat: 34.9, minZoom: 4.5 },
                { text: 'Tigris R.', lon: 44.3, lat: 35.1, minZoom: 4.5 },
                { text: 'Sea of Galilee', lon: 35.62, lat: 32.82, minZoom: 7.4 },
                { text: 'Dead Sea', lon: 35.47, lat: 31.48, minZoom: 6.8 },
            ];
            ctx.save();
            ctx.textAlign = 'center';
            ctx.font = 'italic 600 10px Georgia, serif';
            ctx.fillStyle = isDark ? 'rgba(148, 197, 235, 0.48)' : 'rgba(48, 92, 122, 0.66)';
            for (const sl of seaLabels) {
                if (camera.zoom < sl.minZoom) continue;
                const p = proj(sl.lon, sl.lat);
                ctx.fillText(sl.text, p.x, p.y);
            }
            ctx.restore();
        }

        // 9. 12 Tribes of Israel Overlay
        if (showTribesAndRefuge) {
            ctx.save();
            ctx.textAlign = 'center';
            for (const tribe of TRIBAL_TERRITORIES) {
                const p = proj(tribe.lon, tribe.lat);
                ctx.font = '800 9.5px Inter, system-ui, sans-serif';
                ctx.fillStyle = isDark ? 'rgba(251, 191, 36, 0.85)' : 'rgba(146, 64, 14, 0.9)';
                ctx.fillText(tribe.name.toUpperCase(), p.x, p.y);
            }
            ctx.restore();
        }

        // 10. Distance & Walking-Days Ruler Line (if 2 places picked)
        if (rulerActive && rulerPoints.length > 0) {
            ctx.save();
            const pts = rulerPoints.map((pl) => ({ pl, pt: proj(pl.lon, pl.lat) }));
            if (pts.length === 2) {
                const [a, b] = pts;
                ctx.beginPath();
                ctx.moveTo(a.pt.x, a.pt.y);
                ctx.lineTo(b.pt.x, b.pt.y);
                ctx.strokeStyle = '#10b981';
                ctx.lineWidth = 3;
                ctx.setLineDash([6, 4]);
                ctx.stroke();

                const mi = haversineMiles(a.pl.lon, a.pl.lat, b.pl.lon, b.pl.lat);
                const km = mi * 1.60934;
                const walkDays = Math.max(1, Math.round(mi / 18));
                const mx = (a.pt.x + b.pt.x) / 2;
                const my = (a.pt.y + b.pt.y) / 2 - 12;
                const badge = `${Math.round(mi)} mi (${Math.round(km)} km) · ~${walkDays}d walk`;
                ctx.setLineDash([]);
                ctx.font = '800 11px Inter, system-ui, sans-serif';
                const tw = ctx.measureText(badge).width;
                ctx.fillStyle = '#065f46';
                ctx.fillRect(mx - tw / 2 - 8, my - 10, tw + 16, 20);
                ctx.fillStyle = '#ffffff';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(badge, mx, my);
            }
            for (const p of pts) {
                ctx.beginPath();
                ctx.arc(p.pt.x, p.pt.y, 7, 0, Math.PI * 2);
                ctx.fillStyle = '#10b981';
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
            ctx.restore();
        }

        // 11. Active Character Journey Glowing Route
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

                ctx.save();
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.quadraticCurveTo(cx, cy, b.x, b.y);
                ctx.strokeStyle = `${activeJourney.color}44`;
                ctx.lineWidth = 7;
                ctx.lineCap = 'round';
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.quadraticCurveTo(cx, cy, b.x, b.y);
                ctx.strokeStyle = activeJourney.color;
                ctx.lineWidth = i === activeStopIdx ? 3.2 : 2.3;
                ctx.setLineDash([7, 4]);
                ctx.stroke();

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

                ctx.font = isCurrent ? '800 11px Inter, system-ui, sans-serif' : '700 10px Inter, system-ui, sans-serif';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                const lbl = sp.stop.label || sp.place.name;
                ctx.fillStyle = isDark ? 'rgba(11, 16, 30, 0.88)' : 'rgba(255, 253, 245, 0.92)';
                const tw = ctx.measureText(lbl).width;
                ctx.fillRect(sp.x + 11, sp.y - 8, tw + 8, 16);
                ctx.fillStyle = isDark ? '#f8fafc' : '#1e160c';
                ctx.fillText(lbl, sp.x + 15, sp.y);
                ctx.restore();
            }
        }

        // 12. All Biblical Place Pins (Hover-clean — shows label on hover/select or deep zoom!)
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
                            ? 'rgba(248, 250, 252, 0.78)'
                            : 'rgba(84, 58, 28, 0.82)';
                ctx.fill();
                ctx.strokeStyle = isDark ? '#090d18' : '#ffffff';
                ctx.lineWidth = 1.2;
                ctx.stroke();

                const shouldLabel =
                    isHovered ||
                    isSelected ||
                    isRefuge ||
                    (camera.zoom >= 8.8 && !inJourney) ||
                    (majorAlwaysLabeled.has(place.id) && !inJourney);

                if (shouldLabel) {
                    ctx.font = isHovered || isSelected ? '800 11px Inter, system-ui, sans-serif' : '600 9.5px Inter, system-ui, sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'bottom';
                    const txt = isRefuge ? `🛡 ${place.name}` : place.name;
                    if (isHovered || isSelected || liveModernTiles) {
                        const tw = ctx.measureText(txt).width;
                        ctx.fillStyle = isDark ? 'rgba(9, 13, 24, 0.92)' : 'rgba(255, 253, 245, 0.94)';
                        ctx.fillRect(pt.x - tw / 2 - 5, pt.y - 23, tw + 10, 16);
                    }
                    ctx.fillStyle = isRefuge
                        ? '#10b981'
                        : isHovered || isSelected
                            ? '#f59e0b'
                            : isDark
                                ? 'rgba(226, 232, 240, 0.9)'
                                : 'rgba(54, 38, 18, 0.9)';
                    ctx.fillText(txt, pt.x, pt.y - 8);
                }
                ctx.restore();
            }
        }

        // 13. Biblical Wars & Battles Pins
        if (showBattlesLayer) {
            for (const battle of BIBLICAL_BATTLES) {
                const pt = proj(battle.lon, battle.lat);
                if (pt.x < -30 || pt.x > w + 30 || pt.y < -30 || pt.y > h + 30) continue;
                const isSel = selectedBattle?.id === battle.id;

                ctx.save();
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, isSel ? 10 : 7, 0, Math.PI * 2);
                ctx.fillStyle = isSel ? '#ef4444' : 'rgba(220, 38, 38, 0.88)';
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 1.6;
                ctx.stroke();

                ctx.fillStyle = '#ffffff';
                ctx.font = '800 9px Inter, system-ui, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('⚔', pt.x, pt.y + 0.5);

                if (isSel || camera.zoom >= 9.0) {
                    ctx.font = isSel ? '800 10.5px Inter, system-ui, sans-serif' : '600 9px Inter, system-ui, sans-serif';
                    ctx.textAlign = 'left';
                    const tw = ctx.measureText(battle.name).width;
                    ctx.fillStyle = isDark ? 'rgba(11, 16, 30, 0.88)' : 'rgba(255, 253, 245, 0.92)';
                    ctx.fillRect(pt.x + 9, pt.y - 8, tw + 8, 16);
                    ctx.fillStyle = isDark ? '#fca5a5' : '#991b1b';
                    ctx.fillText(battle.name, pt.x + 13, pt.y);
                }
                ctx.restore();
            }
        }
    }, [
        canvasSize,
        camera,
        isDark,
        ne50mCountries,
        showModernBorders,
        liveModernTiles,
        liveMapStatus,
        modernOpacity,
        rulerActive,
        rulerPoints,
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

    const findHitUnderPointer = useCallback(
        (clientX: number, clientY: number) => {
            const canvas = canvasRef.current;
            if (!canvas) return { place: null as BiblicalPlace | null, battle: null as BiblicalBattle | null };
            const rect = canvas.getBoundingClientRect();
            const px = clientX - rect.left;
            const py = clientY - rect.top;

            if (showBattlesLayer && !rulerActive) {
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
            let bestPD = 18;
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
        [showBattlesLayer, rulerActive, lonLatToScreen, canvasSize, camera]
    );

    // Non-passive native wheel zoom listener (avoids Chromium passive-event console warnings & prevents parent scroll)
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.42 : -0.42;
            setCamera((prev) => ({
                ...prev,
                zoom: Math.max(3.5, Math.min(11.0, prev.zoom + delta)),
            }));
        };
        canvas.addEventListener('wheel', onWheel, { passive: false });
        return () => canvas.removeEventListener('wheel', onWheel);
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
        dragRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            startWX: lonToWorldX(camera.lon),
            startWY: latToWorldY(camera.lat),
            moved: false,
        };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (dragRef.current.active) {
            const dx = e.clientX - dragRef.current.startX;
            const dy = e.clientY - dragRef.current.startY;
            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragRef.current.moved = true;
            const worldPx = 256 * Math.pow(2, camera.zoom);
            const nextWX = dragRef.current.startWX - dx / worldPx;
            const nextWY = dragRef.current.startWY - dy / worldPx;
            const nextLon = Math.max(5, Math.min(58, worldXToLon(nextWX)));
            const nextLat = Math.max(11, Math.min(46, worldYToLat(nextWY)));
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
            if (rulerActive && hit.place) {
                setRulerPoints((prev) => (prev.length >= 2 ? [hit.place!] : [...prev, hit.place!]));
                return;
            }
            if (hit.battle) {
                setSelectedBattle(hit.battle);
                setSelectedPlace(null);
            } else if (hit.place) {
                setSelectedPlace(hit.place);
                setSelectedBattle(null);
            }
        }
    };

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
        const maxIdx = activeJourney.stops.length - 1;
        const nextIdx = Math.max(0, Math.min(maxIdx, activeStopIdx + delta));
        setActiveStopIdx(nextIdx);
        const stop = activeJourney.stops[nextIdx];
        const place = stop ? PLACE_BY_ID.get(stop.placeId) : null;
        if (place) {
            setCamera((prev) => ({ ...prev, lon: place.lon, lat: place.lat, zoom: Math.max(prev.zoom, 6.4) }));
        }
        // Keep keyboard focus from dropping onto <body> (and landing next on "Clear route") when Prev/Next disables at bounds
        if (delta > 0 && nextIdx >= maxIdx) {
            requestAnimationFrame(() => {
                if (stepperReadBtnRef.current) stepperReadBtnRef.current.focus();
                else stepperPrevBtnRef.current?.focus();
            });
        } else if (delta < 0 && nextIdx === 0) {
            requestAnimationFrame(() => {
                if (stepperNextBtnRef.current) stepperNextBtnRef.current.focus();
                else stepperReadBtnRef.current?.focus();
            });
        }
    };

    const captureCompositeMapSnapshot = useCallback((): string | undefined => {
        const overlay = canvasRef.current;
        if (!overlay) return undefined;
        const underlay = liveCanvasRef.current;
        if (
            liveModernTiles &&
            liveMapStatus === 'ready' &&
            underlay &&
            underlay.width > 0 &&
            underlay.height > 0
        ) {
            try {
                const comp = document.createElement('canvas');
                comp.width = overlay.width;
                comp.height = overlay.height;
                const cctx = comp.getContext('2d');
                if (cctx) {
                    cctx.fillStyle = isDark ? '#071326' : '#cfe2ec';
                    cctx.fillRect(0, 0, comp.width, comp.height);
                    cctx.drawImage(underlay, 0, 0, comp.width, comp.height);
                    cctx.drawImage(overlay, 0, 0, comp.width, comp.height);
                    return comp.toDataURL('image/png');
                }
            } catch {
                // Fall back to overlay snapshot if WebGL readback fails
            }
        }
        return captureCanvasSnapshot(overlay);
    }, [liveModernTiles, liveMapStatus, isDark]);

    const mapCreditHtml =
        liveModernTiles && liveMapStatus === 'ready'
            ? '<p><em>Map Data: Natural Earth (CC0) · OpenBible.info (CC BY 4.0) · © OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors</em></p>'
            : '<p><em>Map Data: Natural Earth 1:50m (CC0) · OpenBible.info (CC BY 4.0)</em></p>';

    const handleSendJourneyToNote = (includeSnapshot: boolean) => {
        if (!activeJourney) return;
        const rows = activeJourney.stops.map((s, idx) => {
            const pl = PLACE_BY_ID.get(s.placeId);
            return [String(idx + 1), s.label || pl?.name || s.placeId, s.scriptureRef, s.event];
        });
        const tableHtml = buildAtlasHtmlTable(['#', 'Location', 'Scripture', 'Key Event'], rows);
        const html = `<h2>${escapeAtlasHtml(activeJourney.title)}</h2><p><strong>${escapeAtlasHtml(activeJourney.character)}</strong> · ${escapeAtlasHtml(activeJourney.era)} · <em>${escapeAtlasHtml(activeJourney.scriptureSpan)}</em></p><p>${escapeAtlasHtml(activeJourney.summary)}</p>${tableHtml}${includeSnapshot ? mapCreditHtml : ''}`;
        onSendToNote({
            title: activeJourney.title,
            reference: activeJourney.scriptureSpan,
            html,
            summary: `${activeJourney.stops.length} stops · ${activeJourney.distanceNote}`,
            imageDataUrl: includeSnapshot ? captureCompositeMapSnapshot() : undefined,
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
        )}<p>${escapeAtlasHtml(battle.summary)}</p>${mapCreditHtml}`;
        onSendToNote({
            title: battle.name,
            reference: battle.scriptureRef,
            html,
            summary: `${battle.dateApprox} · Victor: ${battle.victor}`,
            imageDataUrl: captureCompositeMapSnapshot(),
            sourceWing: 'bible-battles',
        });
    };

    const handleSendCurrentSnapshotToNote = () => {
        if (selectedBattle) {
            handleSendBattleToNote(selectedBattle);
            return;
        }
        if (activeJourney) {
            handleSendJourneyToNote(true);
            return;
        }
        const title = selectedPlace
            ? `Biblical Map — ${selectedPlace.name}`
            : activeEmpire
                ? `Biblical Map — ${activeEmpire.name}`
                : 'Biblical World Map Snapshot';
        const ref = selectedPlace?.scriptureRef || activeEmpire?.scriptureLink || 'Scripture Atlas Map';
        onSendToNote({
            title,
            reference: ref,
            html: `<h2>${escapeAtlasHtml(title)}</h2><p>${escapeAtlasHtml(selectedPlace?.summary || activeEmpire?.summary || 'Topographic Bible map view from Scripture Atlas.')}</p>${mapCreditHtml}`,
            summary: ref,
            imageDataUrl: captureCompositeMapSnapshot(),
            sourceWing: 'bible-map',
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
                                    active ? 'bg-primary text-[#121212] shadow-xs' : 'opacity-70 hover:opacity-100'
                                }`}
                            >
                                <Icon size={13} />
                                <span>{t.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Compare to Today's Map Strip */}
                <div className="p-2 rounded-xl bg-light-background/80 dark:bg-dark-background/80 border border-light-border dark:border-dark-border space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[9.5px] font-black uppercase tracking-wider text-primary flex items-center gap-1">
                            <Layers size={11} /> Compare to Today’s Map
                        </span>
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                data-testid="map-toggle-modern-borders"
                                onClick={() => setShowModernBorders((v) => !v)}
                                className={`px-2 py-0.5 rounded-md text-[9.5px] font-bold border cursor-pointer ${
                                    showModernBorders
                                        ? 'bg-primary/15 text-primary border-primary/40'
                                        : 'border-light-border dark:border-dark-border opacity-65'
                                }`}
                                title="Show today's country borders & names offline"
                            >
                                Borders
                            </button>
                            <button
                                type="button"
                                data-testid="map-toggle-live-tiles"
                                onClick={() => setLiveModernTiles((v) => !v)}
                                className={`px-2 py-0.5 rounded-md text-[9.5px] font-bold border flex items-center gap-0.5 cursor-pointer ${
                                    liveModernTiles
                                        ? 'bg-sky-500/20 text-sky-400 border-sky-500/40'
                                        : 'border-light-border dark:border-dark-border opacity-65'
                                }`}
                                title="Opt-in online OpenFreeMap / OpenStreetMap modern vector map overlay (zero API key)"
                            >
                                <Globe size={10} /> Live Map
                            </button>
                        </div>
                    </div>
                    {liveModernTiles && (
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 text-[10px]">
                                <span className="opacity-65 shrink-0">Blend:</span>
                                <input
                                    type="range"
                                    aria-label="Modern map overlay opacity"
                                    min={0.15}
                                    max={1}
                                    step={0.05}
                                    value={modernOpacity}
                                    onChange={(e) => setModernOpacity(parseFloat(e.target.value))}
                                    className="flex-1 accent-sky-500 cursor-pointer"
                                />
                                <span className="font-mono text-[9.5px] opacity-75 w-8 text-right">
                                    {Math.round(modernOpacity * 100)}%
                                </span>
                            </div>
                            {liveMapStatus === 'loading' && (
                                <p className="text-[9.5px] text-sky-500 font-semibold flex items-center gap-1">
                                    <Loader2 size={10} className="animate-spin" /> Loading OpenFreeMap vectors...
                                </p>
                            )}
                            {liveMapStatus === 'error' && (
                                <p
                                    data-testid="map-live-fallback-notice"
                                    className="text-[9.5px] text-amber-600 dark:text-amber-400 font-semibold leading-tight"
                                >
                                    {liveMapErrorMsg || 'Live map unavailable offline'} — using crisp Natural Earth borders.
                                </p>
                            )}
                        </div>
                    )}
                </div>

                {/* Search Box */}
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
                                    ? 'Search 31 journeys (Paul, 7 Churches, Moses...)'
                                    : panelTab === 'battles'
                                        ? 'Search 26 battles (Jericho, Elah, Lachish...)'
                                        : 'Search 90+ sites (Jerusalem, Smyrna, Nineveh...)'
                            }
                            className="w-full pl-8 pr-7 py-1.5 rounded-xl text-xs bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                aria-label="Clear map search"
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-light-surface dark:hover:bg-dark-surface opacity-70 hover:opacity-100 cursor-pointer"
                            >
                                <X size={12} />
                            </button>
                        )}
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

                {/* Location Confidence ⓘ Explainer on Sites Tab */}
                {panelTab === 'places' && (
                    <div className="space-y-1.5">
                        <button
                            type="button"
                            data-testid="map-confidence-info-btn"
                            onClick={() => setShowConfidenceInfo((v) => !v)}
                            className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl border border-primary/30 bg-primary/8 text-[10.5px] font-bold text-primary cursor-pointer"
                        >
                            <span className="flex items-center gap-1">
                                <Info size={12} /> What do High / Traditional / Debated mean?
                            </span>
                            <span>{showConfidenceInfo ? 'Hide' : 'Explain'}</span>
                        </button>
                        {showConfidenceInfo && (
                            <div
                                data-testid="map-confidence-explainer"
                                className="p-2.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-[10.5px] space-y-1 leading-relaxed"
                            >
                                <p><strong className="text-emerald-500">High:</strong> Confirmed by archaeology &amp; continuous history (e.g. Jerusalem, Nineveh, Capernaum).</p>
                                <p><strong className="text-amber-500">Traditional:</strong> Consistently placed by ancient Jewish/Christian tradition &amp; regional consensus (e.g. Ur, Mt. Nebo).</p>
                                <p><strong className="text-sky-400">Debated:</strong> Scholars discuss 2–3 credible candidate locations (e.g. Mt. Sinai: Jebel Musa vs. Midian; Emmaus).</p>
                            </div>
                        )}
                    </div>
                )}

                {/* Overlay Layer Quick Pills */}
                <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                        type="button"
                        data-testid="map-toggle-tribes"
                        onClick={() => {
                            const next = !showTribesAndRefuge;
                            setShowTribesAndRefuge(next);
                            if (next) setCamera({ lon: 35.35, lat: 32.15, zoom: 7.6 });
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
                            showTribesAndRefuge
                                ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/40'
                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Shield size={11} /> 12 Tribes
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
                        <Swords size={11} /> Wars ({BIBLICAL_BATTLES.length})
                    </button>
                    <button
                        type="button"
                        data-testid="map-ruler-btn"
                        onClick={() => {
                            setRulerActive((r) => !r);
                            setRulerPoints([]);
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 cursor-pointer transition-colors ${
                            rulerActive
                                ? 'bg-emerald-500 text-white border-emerald-500'
                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-75'
                        }`}
                        title="Click any two Biblical sites to measure miles & walking days"
                    >
                        <Ruler size={11} /> Ruler
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setCamera({ lon: 35.3, lat: 32.0, zoom: 7.7 });
                            setMobileDrawerOpen(false);
                        }}
                        className="sm:hidden px-2 py-1 rounded-lg text-[10px] font-bold border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background opacity-80 cursor-pointer"
                    >
                        Holy Land
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setCamera({ lon: 31.5, lat: 32.5, zoom: 4.35 });
                            setMobileDrawerOpen(false);
                        }}
                        className="sm:hidden px-2 py-1 rounded-lg text-[10px] font-bold border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background opacity-80 cursor-pointer"
                    >
                        Full World
                    </button>
                </div>
            </div>

            {/* Scrollable List Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-2.5 space-y-1.5">
                {panelTab === 'journeys' && filteredJourneys.length === 0 && (
                    <p className="text-xs text-center opacity-60 py-8">No journeys match &ldquo;{searchQuery}&rdquo;.</p>
                )}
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

                {panelTab === 'battles' && filteredBattles.length === 0 && (
                    <p className="text-xs text-center opacity-60 py-8">No battles match &ldquo;{searchQuery}&rdquo;.</p>
                )}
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
                                <p className="text-[10px] opacity-70 mt-0.5 line-clamp-1">Victor: {b.victor}</p>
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
                                <div
                                    key={emp.id}
                                    data-testid={`map-empire-${emp.id}`}
                                    onClick={() => {
                                        setActiveEmpireId(emp.id);
                                        const pts = emp.polygon.map(([lon, lat]) => ({ lon, lat }));
                                        fitBounds(pts, 6.2);
                                        setMobileDrawerOpen(false);
                                    }}
                                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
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
                                    <div className="flex items-center justify-between gap-2 pt-0.5">
                                        <span className="text-[10px] font-semibold text-primary truncate">
                                            Capital: {emp.capital} · {emp.scriptureLink}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onSendToNote({
                                                    title: `Biblical Empire — ${emp.name}`,
                                                    reference: emp.scriptureLink,
                                                    html: `<h2>${escapeAtlasHtml(emp.name)} (${escapeAtlasHtml(emp.period)})</h2><p><strong>Capital:</strong> ${escapeAtlasHtml(emp.capital)} · <strong>Scripture:</strong> ${escapeAtlasHtml(emp.scriptureLink)}</p><p>${escapeAtlasHtml(emp.summary)}</p>`,
                                                    summary: `${emp.period} · Capital: ${emp.capital}`,
                                                    imageDataUrl: captureCompositeMapSnapshot(),
                                                    sourceWing: 'bible-map',
                                                });
                                            }}
                                            className="px-2 py-0.5 rounded-lg border border-light-border dark:border-dark-border hover:border-primary text-[9.5px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                                        >
                                            <PenLine size={10} /> Note
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {panelTab === 'places' && filteredPlaces.length === 0 && (
                    <p className="text-xs text-center opacity-60 py-8">No biblical sites match &ldquo;{searchQuery}&rdquo;.</p>
                )}
                {panelTab === 'places' &&
                    filteredPlaces.map((pl) => (
                        <button
                            key={pl.id}
                            type="button"
                            onClick={() => {
                                setSelectedPlace(pl);
                                setSelectedBattle(null);
                                setCamera({ lon: pl.lon, lat: pl.lat, zoom: 7.8 });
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
            <div className="px-3 py-2 border-t border-light-border dark:border-dark-border text-[9.5px] opacity-70 leading-snug shrink-0">
                Natural Earth 1:50m (CC0) · OpenBible.info (CC BY 4.0)
                {liveModernTiles && ' · © OpenFreeMap · OpenStreetMap'}
            </div>
        </div>
    );

    return (
        <div
            data-testid="atlas-bible-map-studio"
            className="w-full h-full flex overflow-hidden relative bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary"
        >
            {/* Desktop Left Explorer Sidebar */}
            <aside className="hidden lg:flex w-[320px] xl:w-[355px] h-full shrink-0 border-r border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface flex-col overflow-hidden">
                {sidebarContent}
            </aside>

            {/* Interactive 2D Map Stage */}
            <div ref={containerRef} className="flex-1 min-w-0 h-full relative overflow-hidden select-none">
                {liveModernTiles && (
                    <Suspense fallback={null}>
                        <LiveMapLibreUnderlay
                            key={liveResetNonce}
                            isDark={isDark}
                            camera={camera}
                            width={canvasSize.width}
                            height={canvasSize.height}
                            onStatusChange={handleLiveStatusChange}
                            onCanvasReady={handleLiveCanvasReady}
                        />
                    </Suspense>
                )}
                <canvas
                    ref={canvasRef}
                    data-testid="bible-map-canvas"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onDoubleClick={() => setCamera((c) => ({ ...c, zoom: Math.min(11.0, c.zoom + 0.9) }))}
                    onPointerLeave={() => {
                        dragRef.current.active = false;
                        setHoveredPlace(null);
                    }}
                    className={`relative z-[5] w-full h-full block touch-none ${rulerActive ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
                />

                {/* Top-Left Mobile Drawer Trigger + Desktop Preset Views */}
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
                        onClick={() => setCamera({ lon: 35.3, lat: 32.0, zoom: 7.7 })}
                        className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-light-surface/92 dark:bg-dark-surface/92 border border-light-border dark:border-dark-border backdrop-blur-md shadow-md text-[11px] font-bold hover:border-primary/50 cursor-pointer"
                    >
                        Holy Land
                    </button>
                    <button
                        type="button"
                        onClick={() => setCamera({ lon: 31.5, lat: 32.5, zoom: 4.35 })}
                        className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-light-surface/92 dark:bg-dark-surface/92 border border-light-border dark:border-dark-border backdrop-blur-md shadow-md text-[11px] font-bold hover:border-primary/50 cursor-pointer"
                    >
                        Full Bible World
                    </button>

                    {rulerActive && (
                        <div className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-black shadow-lg flex items-center gap-1.5">
                            <Ruler size={12} />
                            <span>
                                {rulerPoints.length === 0
                                    ? 'Click 1st site to measure'
                                    : rulerPoints.length === 1
                                        ? `${rulerPoints[0].name} → Click 2nd site`
                                        : `${rulerPoints[0].name} ↔ ${rulerPoints[1].name}`}
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    setRulerActive(false);
                                    setRulerPoints([]);
                                }}
                                className="ml-1 hover:opacity-80 cursor-pointer"
                            >
                                <X size={12} />
                            </button>
                        </div>
                    )}
                </div>

                {/* Top-Right Zoom Controls + Ornate Antique Compass Rose (Cardinal Points N/E/S/W!) */}
                <div className="absolute top-3 right-3 flex flex-col items-end gap-2.5 z-20 pointer-events-none">
                    <div className="pointer-events-auto flex items-center gap-1 p-1 rounded-xl border border-light-border dark:border-dark-border bg-light-surface/92 dark:bg-dark-surface/92 backdrop-blur-md shadow-lg">
                        <button
                            type="button"
                            data-testid="map-zoom-in-btn"
                            onClick={() => setCamera((c) => ({ ...c, zoom: Math.min(11.0, c.zoom + 0.7) }))}
                            className="p-1.5 rounded-lg hover:bg-primary/15 cursor-pointer"
                            title="Zoom In"
                        >
                            <ZoomIn size={15} />
                        </button>
                        <span className="px-1.5 text-[10px] font-black tabular-nums opacity-75">
                            z{camera.zoom.toFixed(1)}
                        </span>
                        <button
                            type="button"
                            data-testid="map-zoom-out-btn"
                            onClick={() => setCamera((c) => ({ ...c, zoom: Math.max(3.5, c.zoom - 0.7) }))}
                            className="p-1.5 rounded-lg hover:bg-primary/15 cursor-pointer"
                            title="Zoom Out"
                        >
                            <ZoomOut size={15} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setCamera({ lon: 36.0, lat: 32.2, zoom: 5.2 })}
                            className="p-1.5 rounded-lg hover:bg-primary/15 cursor-pointer"
                            title="Reset View"
                        >
                            <RotateCcw size={14} />
                        </button>
                        <button
                            type="button"
                            data-testid="map-snapshot-note-btn"
                            onClick={handleSendCurrentSnapshotToNote}
                            className="ml-1 px-2 py-1 rounded-lg bg-primary text-[#121212] text-[10px] font-black flex items-center gap-1 cursor-pointer"
                            title="Capture Map Snapshot into Quick Note"
                        >
                            <Camera size={12} />
                            <span className="hidden sm:inline">Snapshot</span>
                        </button>
                    </div>

                    {/* Ornate Cartographic Compass Rose (N · E · S · W + Intercardinals) */}
                    <div
                        data-testid="map-compass-rose"
                        aria-label="Compass Rose showing North, East, South, West"
                        className={`w-16 h-16 sm:w-[78px] sm:h-[78px] rounded-full border backdrop-blur-md shadow-xl flex items-center justify-center ${
                            isDark
                                ? 'bg-[#091122]/82 border-amber-400/35'
                                : 'bg-[#fbf7ee]/90 border-amber-900/25'
                        }`}
                    >
                        <svg viewBox="0 0 100 100" className="w-[88%] h-[88%]">
                            <circle cx="50" cy="50" r="34" fill="none" stroke={isDark ? '#fbbf2444' : '#92400e44'} strokeWidth="1" />
                            <circle cx="50" cy="50" r="28" fill="none" stroke={isDark ? '#fbbf242a' : '#92400e2a'} strokeDasharray="2 3" strokeWidth="1" />
                            {/* Intercardinal NE/SE/SW/NW rays */}
                            <polygon points="50,50 68,32 54,50" fill={isDark ? '#94a3b855' : '#78350f44'} />
                            <polygon points="50,50 68,68 50,54" fill={isDark ? '#94a3b855' : '#78350f44'} />
                            <polygon points="50,50 32,68 46,50" fill={isDark ? '#94a3b855' : '#78350f44'} />
                            <polygon points="50,50 32,32 50,46" fill={isDark ? '#94a3b855' : '#78350f44'} />
                            {/* Main Cardinal Star: N (gold/crimson), S, E, W */}
                            <polygon points="50,15 56,50 50,44" fill="#ef4444" />
                            <polygon points="50,15 44,50 50,44" fill="#f59e0b" />
                            <polygon points="50,85 56,50 50,56" fill={isDark ? '#cbd5e1' : '#574023'} />
                            <polygon points="50,85 44,50 50,56" fill={isDark ? '#64748b' : '#9a7b4f'} />
                            <polygon points="85,50 50,44 56,50" fill={isDark ? '#fbbf24' : '#b47418'} />
                            <polygon points="85,50 50,56 56,50" fill={isDark ? '#92400e' : '#78350f'} />
                            <polygon points="15,50 50,44 44,50" fill={isDark ? '#fbbf24' : '#b47418'} />
                            <polygon points="15,50 50,56 44,50" fill={isDark ? '#92400e' : '#78350f'} />
                            <circle cx="50" cy="50" r="3.6" fill={isDark ? '#fbbf24' : '#92400e'} stroke={isDark ? '#091122' : '#ffffff'} strokeWidth="1.2" />
                            {/* Cardinal Letters */}
                            <text x="50" y="11" textAnchor="middle" fontSize="11" fontWeight="900" fill="#ef4444">N</text>
                            <text x="50" y="96" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={isDark ? '#e2e8f0' : '#3a2a14'}>S</text>
                            <text x="93" y="53.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={isDark ? '#fbbf24' : '#92400e'}>E</text>
                            <text x="7" y="53.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={isDark ? '#fbbf24' : '#92400e'}>W</text>
                        </svg>
                    </div>
                </div>

                {/* Mouse Hover Place Preview Pill */}
                {hoveredPlace && !selectedBattle && !selectedPlace && (
                    <div className="pointer-events-none hidden sm:block absolute top-14 left-3 max-w-xs rounded-2xl border border-primary/35 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-xl p-3 shadow-xl z-20 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                            <span className="font-black text-xs">{hoveredPlace.name}</span>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-primary/15 text-primary">
                                {hoveredPlace.confidence} Confidence
                            </span>
                        </div>
                        <p className="text-[10px] opacity-65">Modern: {hoveredPlace.modernName}</p>
                        <p className="text-[11px] opacity-85 leading-snug">{hoveredPlace.summary}</p>
                        <p className="text-[10px] font-bold text-primary">
                            {rulerActive ? 'Click to set measurement point' : `Click pin to read ${hoveredPlace.scriptureRef}`}
                        </p>
                    </div>
                )}

                {/* Selected Place Detail Card */}
                {selectedPlace && (
                    <div
                        data-testid="map-place-detail-card"
                        className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-[375px] rounded-2xl border border-primary/40 bg-light-surface/98 dark:bg-dark-surface/98 backdrop-blur-xl p-4 shadow-2xl z-30 space-y-2.5"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <MapPin size={14} className="text-primary shrink-0" />
                                    <h4 className="font-black text-sm">{selectedPlace.name}</h4>
                                    <button
                                        type="button"
                                        onClick={() => setShowPinConfidenceHelp((v) => !v)}
                                        title="Click to see what High / Traditional / Debated location confidence means"
                                        className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-primary/15 text-primary hover:bg-primary/25 cursor-pointer flex items-center gap-0.5"
                                    >
                                        <Info size={9} /> {selectedPlace.confidence} Confidence
                                    </button>
                                </div>
                                <p className="text-[11px] opacity-65">
                                    Modern: {selectedPlace.modernName} ({selectedPlace.region})
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedPlace(null);
                                    setShowPinConfidenceHelp(false);
                                }}
                                aria-label="Close site card"
                                className="p-1 rounded-full hover:bg-light-background dark:hover:bg-dark-background cursor-pointer"
                            >
                                <X size={15} />
                            </button>
                        </div>
                        {showPinConfidenceHelp && (
                            <div className="p-2 rounded-lg border border-primary/25 bg-primary/5 text-[10px] leading-relaxed space-y-0.5">
                                <p><strong className="text-emerald-600 dark:text-emerald-400">High:</strong> Confirmed by archaeology &amp; continuous history.</p>
                                <p><strong className="text-amber-600 dark:text-amber-400">Traditional:</strong> Consistently placed by ancient historical tradition.</p>
                                <p><strong className="text-sky-600 dark:text-sky-400">Debated:</strong> 2–3 credible scholarly candidate locations exist.</p>
                            </div>
                        )}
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

                {/* Selected Battle Dossier Card */}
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

                {/* Active Journey Stepper Card */}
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
                                <p className="text-[10px] opacity-65 truncate" aria-live="polite" aria-atomic="true">
                                    Stop {activeStopIdx + 1} of {activeJourney.stops.length} ·{' '}
                                    <strong>{activeStop.label || activeStopPlace?.name}</strong> ({activeStop.scriptureRef})
                                </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                                <button
                                    ref={stepperPrevBtnRef}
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
                                    ref={stepperNextBtnRef}
                                    type="button"
                                    data-testid="map-stepper-next"
                                    disabled={activeStopIdx >= activeJourney.stops.length - 1}
                                    onClick={() => handleStepJourney(1)}
                                    className="p-1.5 rounded-lg border border-light-border dark:border-dark-border hover:border-primary disabled:opacity-30 cursor-pointer"
                                    aria-label="Next stop"
                                >
                                    <ChevronRight size={14} />
                                </button>
                                <button
                                    type="button"
                                    data-testid="map-stepper-clear"
                                    onClick={() => setActiveJourneyId(null)}
                                    className="p-1.5 rounded-lg border border-light-border dark:border-dark-border hover:border-red-400/50 hover:text-red-500 cursor-pointer"
                                    title="Clear active route overlay"
                                    aria-label="Clear active route overlay"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        </div>

                        <p className="text-xs leading-snug opacity-85">{activeStop.event}</p>

                        <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                            <span className="text-[10px] opacity-60">{activeJourney.distanceNote}</span>
                            <div className="flex items-center gap-1.5">
                                <button
                                    ref={stepperReadBtnRef}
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

                {/* Mandatory On-Canvas OpenFreeMap + OpenMapTiles + OSM Attribution Pill */}
                {liveModernTiles && (
                    <div
                        data-testid="map-osm-attribution"
                        className="absolute bottom-2 right-2 z-20 px-2 py-0.5 rounded-md bg-light-surface/92 dark:bg-dark-surface/92 border border-light-border dark:border-dark-border text-[9px] font-semibold backdrop-blur-sm shadow-sm flex items-center gap-1 flex-wrap"
                    >
                        <a
                            href="https://openfreemap.org/"
                            target="_blank"
                            rel="noreferrer"
                            className="underline hover:text-primary"
                        >
                            © OpenFreeMap
                        </a>
                        <span>·</span>
                        <a
                            href="https://openmaptiles.org/"
                            target="_blank"
                            rel="noreferrer"
                            className="underline hover:text-primary"
                        >
                            © OpenMapTiles
                        </a>
                        <span>·</span>
                        <a
                            href="https://www.openstreetmap.org/copyright"
                            target="_blank"
                            rel="noreferrer"
                            className="underline hover:text-primary"
                        >
                            © OpenStreetMap contributors
                        </a>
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
                        className="w-full h-[80vh] rounded-t-3xl bg-light-surface dark:bg-dark-surface border-t border-light-border dark:border-dark-border flex flex-col overflow-hidden"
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
