/**
 * miniWindowService.ts
 * Native Tauri v2 & Web Document Picture-in-Picture window controls for Parchments Mini Mode.
 *
 * Defense-in-depth window safety:
 * - Persists intra-session Mini Mode active flag, desktop bounds, and unshaded height in sessionStorage
 *   so PC sleep/wake reloads keep Mini Mode intact (while closing & reopening the app starts fresh in Desktop).
 * - Syncs `set_mini_mode_native_state` into Rust so Desktop Mode can NEVER be stuck transparent or Always-on-Top.
 * - Serializes async enter/exit transitions and sequences opacity IPC calls to prevent out-of-order races.
 */

import { invoke } from '@tauri-apps/api/core';

export type MiniSnapTarget = 'dock-right' | 'dock-left' | 'top-right' | 'top-left' | 'bottom-right';

interface SavedDesktopBounds {
    width: number;
    height: number;
    x: number;
    y: number;
    wasMaximized: boolean;
}

const DEFAULT_MINI_WIDTH = 440;
const DEFAULT_MINI_HEIGHT = 740;
const SHADED_PILL_HEIGHT = 68;
const SCREEN_MARGIN = 18;
const SAVED_BOUNDS_KEY = 'parchments-mini-saved-bounds';
const MINI_SESSION_ACTIVE_KEY = 'parchments-mini-session-active';
const SAVED_UNSHADED_HEIGHT_KEY = 'parchments-mini-unshaded-height';

let savedDesktopBounds: SavedDesktopBounds | null = loadSavedBounds();
let savedUnshadedHeight: number = loadSavedUnshadedHeight();
let activePipWindow: Window | null = null;
let windowOpQueue: Promise<void> = Promise.resolve();
let opacitySeq = 0;

function enqueueWindowOp(fn: () => Promise<void>): Promise<void> {
    const next = windowOpQueue.then(fn, fn);
    windowOpQueue = next.catch(() => {});
    return next;
}

function loadSavedBounds(): SavedDesktopBounds | null {
    if (typeof sessionStorage === 'undefined') return null;
    try {
        const raw = sessionStorage.getItem(SAVED_BOUNDS_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (typeof parsed?.width === 'number' && typeof parsed?.height === 'number') {
            return parsed;
        }
    } catch {}
    return null;
}

function persistSavedBounds(bounds: SavedDesktopBounds | null) {
    savedDesktopBounds = bounds;
    if (typeof sessionStorage === 'undefined') return;
    try {
        if (bounds) {
            sessionStorage.setItem(SAVED_BOUNDS_KEY, JSON.stringify(bounds));
        } else {
            sessionStorage.removeItem(SAVED_BOUNDS_KEY);
        }
    } catch {}
}

function loadSavedUnshadedHeight(): number {
    if (typeof sessionStorage === 'undefined') return DEFAULT_MINI_HEIGHT;
    try {
        const raw = Number(sessionStorage.getItem(SAVED_UNSHADED_HEIGHT_KEY));
        if (Number.isFinite(raw) && raw >= 420 && raw <= 2000) return raw;
    } catch {}
    return DEFAULT_MINI_HEIGHT;
}

function persistUnshadedHeight(h: number) {
    savedUnshadedHeight = h;
    if (typeof sessionStorage === 'undefined') return;
    try {
        sessionStorage.setItem(SAVED_UNSHADED_HEIGHT_KEY, String(Math.round(h)));
    } catch {}
}

/**
 * Returns true if Mini Mode was active in the current live session (survives PC sleep/wake reloads,
 * resets cleanly when the user closes and reopens Parchments).
 */
export function isMiniSessionActive(): boolean {
    if (typeof sessionStorage === 'undefined') return false;
    try {
        return sessionStorage.getItem(MINI_SESSION_ACTIVE_KEY) === '1';
    } catch {
        return false;
    }
}

export function setMiniSessionActive(active: boolean): void {
    if (typeof sessionStorage === 'undefined') return;
    try {
        if (active) {
            sessionStorage.setItem(MINI_SESSION_ACTIVE_KEY, '1');
        } else {
            sessionStorage.removeItem(MINI_SESSION_ACTIVE_KEY);
        }
    } catch {}
}

export function isTauriDesktop(): boolean {
    if (typeof window === 'undefined') return false;
    return !!(window as any).__TAURI_INTERNALS__ || !!(window as any).__TAURI__;
}

export function isDocumentPiPSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return typeof (window as any).documentPictureInPicture?.requestWindow === 'function';
}

async function getTauriWindowApi() {
    return await import('@tauri-apps/api/window');
}

export async function isNativeOpacitySupported(): Promise<boolean> {
    if (!isTauriDesktop()) return false;
    try {
        return await invoke<boolean>('is_native_opacity_supported');
    } catch {
        return false;
    }
}

export async function isNativeWindowFocused(): Promise<boolean> {
    if (!isTauriDesktop()) {
        return typeof document !== 'undefined' ? document.hasFocus() : true;
    }
    try {
        const { getCurrentWindow } = await getTauriWindowApi();
        return await getCurrentWindow().isFocused();
    } catch {
        return typeof document !== 'undefined' ? document.hasFocus() : true;
    }
}

export async function setMiniModeNativeState(active: boolean): Promise<void> {
    if (!isTauriDesktop()) return;
    try {
        await invoke<boolean>('set_mini_mode_native_state', { active });
    } catch (err) {
        console.warn('[MiniWindow] set_mini_mode_native_state failed:', err);
    }
}

/**
 * Sets genuine OS-level window transparency on Tauri Desktop (Windows WS_EX_LAYERED / LWA_ALPHA).
 * Monotonically sequenced so an older translucent IPC call can NEVER overwrite a newer 1.0 opaque call.
 */
export async function setNativeWindowOpacity(
    opacity: number,
    opts?: { allowPreview?: boolean }
): Promise<boolean> {
    if (!isTauriDesktop()) return false;
    const seq = ++opacitySeq;
    try {
        const clamped = Math.max(0.35, Math.min(1, opacity));
        // If a newer opacity update was issued before we even invoke, skip stale translucent calls
        if (seq !== opacitySeq && clamped < 0.995) return false;
        return await invoke<boolean>('set_window_opacity', {
            opacity: clamped,
            allowPreview: Boolean(opts?.allowPreview),
        });
    } catch (err) {
        console.warn('[MiniWindow] set_window_opacity failed:', err);
        return false;
    }
}

/**
 * Unconditional Desktop-mode reconciliation called whenever Parchments is in full Desktop Mode.
 * Guarantees 100% OS opacity, Always-on-Top OFF, and restores orphaned Desktop bounds if a reload ever happened.
 */
export async function reconcileDesktopWindowState(): Promise<void> {
    if (!isTauriDesktop()) return;
    return enqueueWindowOp(async () => {
        try {
            await setMiniModeNativeState(false);
            await setNativeWindowOpacity(1.0);
            const { getCurrentWindow, LogicalSize, LogicalPosition } = await getTauriWindowApi();
            const win = getCurrentWindow();
            await win.setAlwaysOnTop(false);

            if (savedDesktopBounds && !isMiniSessionActive()) {
                const bounds = savedDesktopBounds;
                persistSavedBounds(null);
                await win.setMinSize(new LogicalSize(340, 420));
                await win.setSize(new LogicalSize(bounds.width, bounds.height));
                await win.setPosition(new LogicalPosition(bounds.x, bounds.y));
                if (bounds.wasMaximized) {
                    await win.maximize();
                }
            }
        } catch (err) {
            console.warn('[MiniWindow] reconcileDesktopWindowState warning:', err);
        }
    });
}

/**
 * Called on Mini Mode rehydration after a PC sleep/wake reload to keep Rust & OS window synced
 * (restores 100% opacity if focused, ensures window isn't trapped at 68px Shade height).
 */
export async function syncMiniWindowAfterReload(alwaysOnTop: boolean): Promise<void> {
    if (!isTauriDesktop()) return;
    return enqueueWindowOp(async () => {
        try {
            await setMiniModeNativeState(true);
            await setNativeWindowOpacity(1.0);
            const { getCurrentWindow, LogicalSize } = await getTauriWindowApi();
            const win = getCurrentWindow();
            await win.setAlwaysOnTop(alwaysOnTop);

            // Guard against waking up trapped at 68px shaded height
            const scale = await win.scaleFactor();
            const outerSize = await win.outerSize();
            const curH = Math.round(outerSize.height / scale);
            const curW = Math.max(340, Math.round(outerSize.width / scale));
            if (curH < 200) {
                await win.setMinSize(new LogicalSize(340, 420));
                await win.setSize(new LogicalSize(Math.max(curW, DEFAULT_MINI_WIDTH), Math.max(460, savedUnshadedHeight)));
            }
        } catch (err) {
            console.warn('[MiniWindow] syncMiniWindowAfterReload warning:', err);
        }
    });
}

/**
 * Grants Tauri assetProtocol + fs scope access to any user-selected local media or book file on any drive.
 */
export async function allowLocalMediaFile(path: string): Promise<boolean> {
    if (!isTauriDesktop() || !path) return true;
    try {
        return await invoke<boolean>('allow_media_file', { path });
    } catch (err) {
        console.warn('[MiniWindow] allow_media_file failed:', err);
        return false;
    }
}

/**
 * Opens an external HTTPS URL in the OS default browser (works on Tauri Desktop where window.open is ignored).
 */
export async function openExternalUrlSafe(url: string): Promise<void> {
    if (!url) return;
    if (isTauriDesktop()) {
        try {
            await invoke('open_external_url', { url });
            return;
        } catch (err) {
            console.warn('[MiniWindow] open_external_url failed, falling back to window.open:', err);
        }
    }
    window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Opens a local media/document file in the OS default media player or reader (fallback for unsupported codecs).
 */
export async function openLocalFileInOsPlayer(path: string): Promise<boolean> {
    if (!isTauriDesktop() || !path) return false;
    try {
        await invoke('open_local_file_externally', { path });
        return true;
    } catch (err) {
        console.warn('[MiniWindow] open_local_file_externally failed:', err);
        return false;
    }
}

/**
 * Fetches a public HTTPS Podcast RSS feed or iTunes Lookup JSON via Rust on Desktop (zero CORS limits),
 * falling back to standard fetch on Web.
 */
export async function fetchFeedTextSmart(url: string): Promise<string> {
    if (isTauriDesktop()) {
        return await invoke<string>('fetch_rss_feed', { url });
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
}

export interface DesktopYouTubeTranscriptRaw {
    language: string;
    isAutoGenerated: boolean;
    format: 'json3' | 'xml';
    raw: string;
}

/**
 * Best-effort Desktop fetcher for public YouTube caption tracks via Tauri Rust (no CORS, SSRF-locked).
 */
export async function fetchYouTubeTranscriptDesktop(videoId: string): Promise<DesktopYouTubeTranscriptRaw> {
    if (!isTauriDesktop()) {
        throw new Error('YouTube blocks direct browser caption fetches on Web. Paste the YouTube transcript or drop an .SRT/.VTT file below!');
    }
    return await invoke<DesktopYouTubeTranscriptRaw>('fetch_youtube_transcript', { videoId });
}

/**
 * Downloads a remote audio/podcast file as a Blob (via Rust on Desktop to bypass CORS, or fetch on Web).
 */
export async function fetchAudioBlobSmart(url: string): Promise<Blob> {
    if (isTauriDesktop()) {
        const bytes = await invoke<number[]>('fetch_remote_audio_bytes', { url });
        return new Blob([new Uint8Array(bytes)]);
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.blob();
}

/**
 * Subscribes to native Tauri window focus changes (much more reliable than window.blur on Windows WebView2).
 */
export async function subscribeNativeWindowFocus(onChange: (focused: boolean) => void): Promise<() => void> {
    if (!isTauriDesktop()) {
        const onFocus = () => onChange(true);
        const onBlur = () => onChange(false);
        window.addEventListener('focus', onFocus);
        window.addEventListener('blur', onBlur);
        return () => {
            window.removeEventListener('focus', onFocus);
            window.removeEventListener('blur', onBlur);
        };
    }
    try {
        const { getCurrentWindow } = await getTauriWindowApi();
        const unlisten = await getCurrentWindow().onFocusChanged(({ payload }) => {
            onChange(Boolean(payload));
        });
        return () => {
            try {
                unlisten();
            } catch {}
        };
    } catch {
        const onFocus = () => onChange(true);
        const onBlur = () => onChange(false);
        window.addEventListener('focus', onFocus);
        window.addEventListener('blur', onBlur);
        return () => {
            window.removeEventListener('focus', onFocus);
            window.removeEventListener('blur', onBlur);
        };
    }
}

/**
 * Transforms the main Tauri window into a compact Always-on-Top Mini Mode companion,
 * saving full-screen bounds for clean restoration on exit.
 */
export async function enterMiniModeWindow(opts: {
    width?: number;
    height?: number;
    alwaysOnTop?: boolean;
} = {}): Promise<void> {
    setMiniSessionActive(true);
    if (!isTauriDesktop()) return;

    const targetW = opts.width ?? DEFAULT_MINI_WIDTH;
    const targetH = opts.height ?? DEFAULT_MINI_HEIGHT;
    const alwaysOnTop = opts.alwaysOnTop ?? true;

    return enqueueWindowOp(async () => {
        try {
            await setMiniModeNativeState(true);
            await setNativeWindowOpacity(1.0);

            const { getCurrentWindow, currentMonitor, LogicalSize, LogicalPosition } = await getTauriWindowApi();
            const win = getCurrentWindow();

            if (!savedDesktopBounds) {
                const wasMaximized = await win.isMaximized();
                const scale = await win.scaleFactor();
                const outerSize = await win.outerSize();
                const outerPos = await win.outerPosition();
                const currentW = Math.round(outerSize.width / scale);
                const currentH = Math.round(outerSize.height / scale);
                persistSavedBounds({
                    width: Math.max(960, currentW),
                    height: Math.max(640, currentH),
                    x: Math.round(outerPos.x / scale),
                    y: Math.round(outerPos.y / scale),
                    wasMaximized,
                });
            }

            if (savedDesktopBounds?.wasMaximized) {
                await win.unmaximize();
            }

            await win.setMinSize(new LogicalSize(340, 420));

            const monitor = await currentMonitor();
            let finalH = targetH;
            let targetX: number | null = null;
            let targetY: number | null = null;

            if (monitor) {
                const scale = monitor.scaleFactor || 1;
                const monW = Math.round(monitor.size.width / scale);
                const monH = Math.round(monitor.size.height / scale);
                const monX = Math.round(monitor.position.x / scale);
                const monY = Math.round(monitor.position.y / scale);

                finalH = Math.min(targetH, Math.max(460, monH - 80));
                targetX = monX + Math.max(SCREEN_MARGIN, monW - targetW - SCREEN_MARGIN);
                targetY = monY + Math.max(SCREEN_MARGIN, Math.round((monH - finalH) / 2));
            }

            persistUnshadedHeight(finalH);
            await win.setSize(new LogicalSize(targetW, finalH));
            if (targetX !== null && targetY !== null) {
                await win.setPosition(new LogicalPosition(targetX, targetY));
            }
            await win.setAlwaysOnTop(alwaysOnTop);
            await win.setFocus();
            await setNativeWindowOpacity(1.0);
        } catch (err) {
            console.warn('[MiniWindow] Failed to transform Tauri window into Mini Mode:', err);
        }
    });
}

/**
 * Restores the Tauri window back to its normal full study desk size, clears native opacity, and disables Always-on-Top.
 */
export async function exitMiniModeWindow(): Promise<void> {
    setMiniSessionActive(false);
    if (!isTauriDesktop()) return;

    return enqueueWindowOp(async () => {
        try {
            const { getCurrentWindow, LogicalSize, LogicalPosition } = await getTauriWindowApi();
            const win = getCurrentWindow();

            await setMiniModeNativeState(false);
            await setNativeWindowOpacity(1.0);
            await win.setAlwaysOnTop(false);
            await win.setMinSize(new LogicalSize(340, 420));

            if (savedDesktopBounds) {
                const bounds = savedDesktopBounds;
                persistSavedBounds(null);
                await win.setSize(new LogicalSize(bounds.width, bounds.height));
                await win.setPosition(new LogicalPosition(bounds.x, bounds.y));
                if (bounds.wasMaximized) {
                    await win.maximize();
                }
            } else {
                await win.setSize(new LogicalSize(1280, 800));
            }
            await win.setFocus();
            await setNativeWindowOpacity(1.0);
        } catch (err) {
            console.warn('[MiniWindow] Failed to restore Tauri desktop bounds:', err);
        }
    });
}

export async function setMiniAlwaysOnTopWindow(enabled: boolean): Promise<void> {
    if (!isTauriDesktop()) return;
    try {
        const { getCurrentWindow } = await getTauriWindowApi();
        await getCurrentWindow().setAlwaysOnTop(enabled);
    } catch (err) {
        console.warn('[MiniWindow] setAlwaysOnTop failed:', err);
    }
}

/**
 * Snaps the Mini Mode window cleanly to an edge or corner of the active monitor.
 */
export async function snapMiniWindow(target: MiniSnapTarget): Promise<void> {
    if (!isTauriDesktop()) return;

    return enqueueWindowOp(async () => {
        try {
            const { getCurrentWindow, currentMonitor, LogicalSize, LogicalPosition } = await getTauriWindowApi();
            const win = getCurrentWindow();
            const monitor = await currentMonitor();
            if (!monitor) return;

            const scale = monitor.scaleFactor || 1;
            const monW = Math.round(monitor.size.width / scale);
            const monH = Math.round(monitor.size.height / scale);
            const monX = Math.round(monitor.position.x / scale);
            const monY = Math.round(monitor.position.y / scale);

            const outerSize = await win.outerSize();
            const curW = Math.max(360, Math.round(outerSize.width / scale));
            const curH = Math.max(420, Math.round(outerSize.height / scale));

            let nextW = curW;
            let nextH = curH;
            let nextX = monX + SCREEN_MARGIN;
            let nextY = monY + SCREEN_MARGIN;

            if (target === 'dock-right') {
                nextW = Math.min(460, Math.max(380, Math.round(monW * 0.31)));
                nextH = Math.max(480, monH - 64);
                nextX = monX + monW - nextW - 12;
                nextY = monY + 12;
            } else if (target === 'dock-left') {
                nextW = Math.min(460, Math.max(380, Math.round(monW * 0.31)));
                nextH = Math.max(480, monH - 64);
                nextX = monX + 12;
                nextY = monY + 12;
            } else if (target === 'top-right') {
                nextW = Math.min(curW, 440);
                nextH = Math.min(curH, Math.round(monH * 0.62));
                nextX = monX + monW - nextW - SCREEN_MARGIN;
                nextY = monY + SCREEN_MARGIN;
            } else if (target === 'top-left') {
                nextW = Math.min(curW, 440);
                nextH = Math.min(curH, Math.round(monH * 0.62));
                nextX = monX + SCREEN_MARGIN;
                nextY = monY + SCREEN_MARGIN;
            } else if (target === 'bottom-right') {
                nextW = Math.min(curW, 440);
                nextH = Math.min(curH, Math.round(monH * 0.62));
                nextX = monX + monW - nextW - SCREEN_MARGIN;
                nextY = monY + monH - nextH - 56;
            }

            persistUnshadedHeight(nextH);
            await win.setSize(new LogicalSize(nextW, nextH));
            await win.setPosition(new LogicalPosition(nextX, nextY));
        } catch (err) {
            console.warn('[MiniWindow] snapMiniWindow failed:', err);
        }
    });
}

/**
 * Collapses Mini Mode to a compact floating pill bar (Shade Mode) on Desktop Tauri,
 * or restores its unshaded height (clamping Y so bottom-right windows never expand off-screen).
 */
export async function setMiniShadedWindow(shaded: boolean): Promise<void> {
    if (!isTauriDesktop()) return;

    return enqueueWindowOp(async () => {
        try {
            const { getCurrentWindow, currentMonitor, LogicalSize, LogicalPosition } = await getTauriWindowApi();
            const win = getCurrentWindow();
            const scale = await win.scaleFactor();
            const outerSize = await win.outerSize();
            const outerPos = await win.outerPosition();
            const curW = Math.max(340, Math.round(outerSize.width / scale));
            const curH = Math.round(outerSize.height / scale);
            const curX = Math.round(outerPos.x / scale);
            const curY = Math.round(outerPos.y / scale);

            if (shaded) {
                if (curH > 120) persistUnshadedHeight(curH);
                await win.setMinSize(new LogicalSize(300, SHADED_PILL_HEIGHT));
                await win.setSize(new LogicalSize(Math.min(curW, 420), SHADED_PILL_HEIGHT));
            } else {
                const targetH = Math.max(460, savedUnshadedHeight);
                await win.setMinSize(new LogicalSize(340, 420));
                await win.setSize(new LogicalSize(Math.max(curW, 380), targetH));

                const monitor = await currentMonitor();
                if (monitor) {
                    const mScale = monitor.scaleFactor || 1;
                    const monH = Math.round(monitor.size.height / mScale);
                    const monY = Math.round(monitor.position.y / mScale);
                    const maxY = monY + Math.max(SCREEN_MARGIN, monH - targetH - 48);
                    if (curY > maxY) {
                        await win.setPosition(new LogicalPosition(curX, maxY));
                    }
                }
            }
        } catch (err) {
            console.warn('[MiniWindow] setMiniShadedWindow failed:', err);
        }
    });
}

export async function startMiniWindowDrag(): Promise<void> {
    if (!isTauriDesktop()) return;
    try {
        const { getCurrentWindow } = await getTauriWindowApi();
        await getCurrentWindow().startDragging();
    } catch {
        // Ignore on unsupported platforms
    }
}

/**
 * Opens an OS-level Always-on-Top floating Document Picture-in-Picture window on Chromium browsers
 * (Chrome/Edge/Brave), falling back cleanly to a compact popup window on Firefox/Safari.
 */
export async function openWebFloatingMiniPopout(): Promise<'pip' | 'popup' | 'blocked'> {
    if (typeof window === 'undefined') return 'blocked';

    const miniUrl = `${window.location.origin}/app?popout=mini`;

    if (isDocumentPiPSupported()) {
        try {
            if (activePipWindow && !activePipWindow.closed) {
                activePipWindow.focus();
                return 'pip';
            }

            const pipWin: Window = await (window as any).documentPictureInPicture.requestWindow({
                width: DEFAULT_MINI_WIDTH,
                height: Math.min(DEFAULT_MINI_HEIGHT, window.screen.availHeight - 80),
            });

            activePipWindow = pipWin;
            pipWin.document.title = 'Parchments Mini';
            pipWin.document.documentElement.style.cssText = 'margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0b0b0c;';
            pipWin.document.body.style.cssText = 'margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:#0b0b0c;';

            const iframe = pipWin.document.createElement('iframe');
            iframe.src = miniUrl;
            iframe.allow = 'microphone; clipboard-read; clipboard-write; autoplay; fullscreen';
            iframe.style.cssText = 'border:0;width:100%;height:100%;display:block;';
            pipWin.document.body.appendChild(iframe);

            pipWin.addEventListener('pagehide', () => {
                if (activePipWindow === pipWin) {
                    activePipWindow = null;
                }
            });

            return 'pip';
        } catch (err) {
            console.warn('[MiniWindow] Document PiP failed, falling back to popup:', err);
        }
    }

    const width = DEFAULT_MINI_WIDTH;
    const height = Math.min(DEFAULT_MINI_HEIGHT, window.screen.availHeight - 60);
    const left = Math.max(0, window.screen.availWidth - width - SCREEN_MARGIN);
    const top = Math.max(0, Math.round((window.screen.availHeight - height) / 2));

    const popup = window.open(
        miniUrl,
        'Parchments-Mini',
        `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,location=no,status=no,resizable=yes`
    );

    return popup ? 'popup' : 'blocked';
}
