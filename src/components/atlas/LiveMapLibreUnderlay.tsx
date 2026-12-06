/**
 * LiveMapLibreUnderlay — Zero-API-Key Live Modern Map Underlay powered by
 * OpenFreeMap (OpenMapTiles + OpenStreetMap ODbL) & lazily chunk-split MapLibre GL JS.
 *
 * Synced to BibleMapStudio's exact Web Mercator camera (`worldPx = 256 * 2^zoom`),
 * where MapLibre uses 512px reference tiles (`maplibreZoom = camera.zoom - 1`).
 */
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { MapLibreMap, setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

export const OPENFREEMAP_LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/bright';
export const OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/fiord';

let workerConfigured = false;
function ensureMapLibreWorker() {
    if (!workerConfigured && typeof workerUrl === 'string' && workerUrl.length > 0) {
        setWorkerUrl(workerUrl);
        workerConfigured = true;
    }
}

function hasWebGL2Support(): boolean {
    if (typeof document === 'undefined') return false;
    try {
        const probe = document.createElement('canvas');
        return Boolean(
            probe.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
                probe.getContext('experimental-webgl2')
        );
    } catch {
        return false;
    }
}

export type LiveMapStatus = 'loading' | 'ready' | 'error';

interface LiveMapLibreUnderlayProps {
    isDark: boolean;
    camera: { lon: number; lat: number; zoom: number };
    width: number;
    height: number;
    onStatusChange: (status: LiveMapStatus, detail?: string) => void;
    onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
}

const LiveMapLibreUnderlay: React.FC<LiveMapLibreUnderlayProps> = ({
    isDark,
    camera,
    width,
    height,
    onStatusChange,
    onCanvasReady,
}) => {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<MapLibreMap | null>(null);
    const cameraRef = useRef(camera);
    const styleLoadedRef = useRef(false);
    const activeStyleUrlRef = useRef<string>(isDark ? OPENFREEMAP_DARK_STYLE : OPENFREEMAP_LIGHT_STYLE);

    cameraRef.current = camera;

    useEffect(() => {
        const container = hostRef.current;
        if (!container) return;

        ensureMapLibreWorker();

        if (!hasWebGL2Support()) {
            onStatusChange('error', 'WebGL2 is unavailable in this browser/GPU context');
            onCanvasReady(null);
            return;
        }

        let disposed = false;
        const initialStyle = isDark ? OPENFREEMAP_DARK_STYLE : OPENFREEMAP_LIGHT_STYLE;
        activeStyleUrlRef.current = initialStyle;
        styleLoadedRef.current = false;
        onStatusChange('loading');

        let createdMap: MapLibreMap;
        try {
            createdMap = new MapLibreMap({
                container,
                style: initialStyle,
                center: [cameraRef.current.lon, cameraRef.current.lat],
                zoom: Math.max(0.5, cameraRef.current.zoom - 1),
                pitch: 0,
                bearing: 0,
                interactive: false,
                attributionControl: false,
                maplibreLogo: false,
                trackResize: false,
                fadeDuration: 0,
                renderWorldCopies: true,
                canvasContextAttributes: {
                    preserveDrawingBuffer: true,
                    antialias: true,
                },
            });
        } catch (err) {
            onStatusChange('error', err instanceof Error ? err.message : 'Unable to initialize MapLibre');
            onCanvasReady(null);
            return;
        }

        mapRef.current = createdMap;

        const handleLoad = () => {
            if (disposed) return;
            styleLoadedRef.current = true;
            const c = cameraRef.current;
            createdMap.jumpTo({
                center: [c.lon, c.lat],
                zoom: Math.max(0.5, c.zoom - 1),
                bearing: 0,
                pitch: 0,
            });
            onCanvasReady(createdMap.getCanvas());
            onStatusChange('ready');
        };

        const handleStyleData = () => {
            if (disposed) return;
            if (createdMap.isStyleLoaded()) {
                styleLoadedRef.current = true;
                onCanvasReady(createdMap.getCanvas());
                onStatusChange('ready');
            }
        };

        const handleError = (ev: { error?: { message?: string } }) => {
            if (disposed) return;
            const msg = ev?.error?.message || 'Live map style or tiles could not load';
            if (!styleLoadedRef.current) {
                onStatusChange('error', msg);
                onCanvasReady(null);
            }
        };

        createdMap.on('load', handleLoad);
        createdMap.on('idle', handleLoad);
        createdMap.on('styledata', handleStyleData);
        createdMap.on('error', handleError);

        return () => {
            disposed = true;
            mapRef.current = null;
            onCanvasReady(null);
            createdMap.off('load', handleLoad);
            createdMap.off('idle', handleLoad);
            createdMap.off('styledata', handleStyleData);
            createdMap.off('error', handleError);
            try {
                createdMap.remove();
            } catch {
                // ignore cleanup error if WebGL context already lost
            }
        };
        // Re-create only on mount/unmount; theme switch handled cleanly below via setStyle
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Switch OpenFreeMap style when light/dark sanctuary theme toggles
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;
        const targetStyle = isDark ? OPENFREEMAP_DARK_STYLE : OPENFREEMAP_LIGHT_STYLE;
        if (activeStyleUrlRef.current === targetStyle) return;
        activeStyleUrlRef.current = targetStyle;
        styleLoadedRef.current = false;
        onStatusChange('loading');
        try {
            map.setStyle(targetStyle);
        } catch {
            onStatusChange('error', 'Failed to switch OpenFreeMap style');
        }
    }, [isDark, onStatusChange]);

    // Sync resize
    useEffect(() => {
        const map = mapRef.current;
        if (!map || width <= 0 || height <= 0) return;
        try {
            map.resize();
            map.jumpTo({
                center: [cameraRef.current.lon, cameraRef.current.lat],
                zoom: Math.max(0.5, cameraRef.current.zoom - 1),
                bearing: 0,
                pitch: 0,
            });
        } catch {
            // ignore if disposing
        }
    }, [width, height]);

    // Sync camera synchronously on commit frame (sub-pixel lockstep with 2D Biblical Canvas!)
    useLayoutEffect(() => {
        const map = mapRef.current;
        if (!map) return;
        try {
            map.jumpTo({
                center: [camera.lon, camera.lat],
                zoom: Math.max(0.5, camera.zoom - 1),
                bearing: 0,
                pitch: 0,
            });
        } catch {
            // ignore if style mid-dispose
        }
    }, [camera]);

    return (
        <div
            data-testid="map-live-libre"
            aria-hidden="true"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 0 }}
            className="pointer-events-none select-none overflow-hidden"
        >
            <div ref={hostRef} style={{ width: '100%', height: '100%' }} />
        </div>
    );
};

export default LiveMapLibreUnderlay;
