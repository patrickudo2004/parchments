/**
 * miniWindowService.ts
 * Native Tauri v2 & Web Document Picture-in-Picture window controls for Parchments Mini Mode.
 * Handles saving/restoring desktop bounds, always-on-top pinning, 4-corner/edge snapping,
 * shade-to-pill collapsing, and OS-level floating PiP popout in Chromium browsers.
 */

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

let savedDesktopBounds: SavedDesktopBounds | null = null;
let savedUnshadedHeight: number = DEFAULT_MINI_HEIGHT;
let activePipWindow: Window | null = null;

export function isTauriDesktop(): boolean {
    if (typeof window === 'undefined') return false;
    return !!(window as any).__TAURI_INTERNALS__ || !!(window as any).__TAURI__;
}

export function isDocumentPiPSupported(): boolean {
    if (typeof window === 'undefined') return false;
    return typeof (window as any).documentPictureInPicture?.requestWindow === 'function';
}

async function getTauriWindowApi() {
    const mod = await import('@tauri-apps/api/window');
    return mod;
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
    if (!isTauriDesktop()) return;

    const targetW = opts.width ?? DEFAULT_MINI_WIDTH;
    const targetH = opts.height ?? DEFAULT_MINI_HEIGHT;
    const alwaysOnTop = opts.alwaysOnTop ?? true;

    try {
        const { getCurrentWindow, currentMonitor, LogicalSize, LogicalPosition } = await getTauriWindowApi();
        const win = getCurrentWindow();

        // Save bounds once per Mini Mode session
        if (!savedDesktopBounds) {
            const wasMaximized = await win.isMaximized();
            const scale = await win.scaleFactor();
            const outerSize = await win.outerSize();
            const outerPos = await win.outerPosition();
            savedDesktopBounds = {
                width: Math.max(960, Math.round(outerSize.width / scale)),
                height: Math.max(640, Math.round(outerSize.height / scale)),
                x: Math.round(outerPos.x / scale),
                y: Math.round(outerPos.y / scale),
                wasMaximized,
            };
        }

        if (savedDesktopBounds.wasMaximized) {
            await win.unmaximize();
        }

        await win.setMinSize(new LogicalSize(340, 420));

        // Clamp height cleanly to active monitor work area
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

        savedUnshadedHeight = finalH;
        await win.setSize(new LogicalSize(targetW, finalH));
        if (targetX !== null && targetY !== null) {
            await win.setPosition(new LogicalPosition(targetX, targetY));
        }
        await win.setAlwaysOnTop(alwaysOnTop);
        await win.setFocus();
    } catch (err) {
        console.warn('[MiniWindow] Failed to transform Tauri window into Mini Mode:', err);
    }
}

/**
 * Restores the Tauri window back to its normal full study desk size and disables Always-on-Top.
 */
export async function exitMiniModeWindow(): Promise<void> {
    if (!isTauriDesktop()) return;

    try {
        const { getCurrentWindow, LogicalSize, LogicalPosition } = await getTauriWindowApi();
        const win = getCurrentWindow();

        await win.setAlwaysOnTop(false);
        await win.setMinSize(new LogicalSize(340, 420));

        if (savedDesktopBounds) {
            const bounds = savedDesktopBounds;
            savedDesktopBounds = null;
            await win.setSize(new LogicalSize(bounds.width, bounds.height));
            await win.setPosition(new LogicalPosition(bounds.x, bounds.y));
            if (bounds.wasMaximized) {
                await win.maximize();
            }
        } else {
            await win.setSize(new LogicalSize(1280, 800));
        }
        await win.setFocus();
    } catch (err) {
        console.warn('[MiniWindow] Failed to restore Tauri desktop bounds:', err);
    }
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

        savedUnshadedHeight = nextH;
        await win.setSize(new LogicalSize(nextW, nextH));
        await win.setPosition(new LogicalPosition(nextX, nextY));
    } catch (err) {
        console.warn('[MiniWindow] snapMiniWindow failed:', err);
    }
}

/**
 * Collapses Mini Mode to a compact floating pill bar (Shade Mode) on Desktop Tauri,
 * or restores its unshaded height.
 */
export async function setMiniShadedWindow(shaded: boolean): Promise<void> {
    if (!isTauriDesktop()) return;

    try {
        const { getCurrentWindow, LogicalSize } = await getTauriWindowApi();
        const win = getCurrentWindow();
        const scale = await win.scaleFactor();
        const outerSize = await win.outerSize();
        const curW = Math.max(340, Math.round(outerSize.width / scale));
        const curH = Math.round(outerSize.height / scale);

        if (shaded) {
            if (curH > 120) savedUnshadedHeight = curH;
            await win.setMinSize(new LogicalSize(300, SHADED_PILL_HEIGHT));
            await win.setSize(new LogicalSize(Math.min(curW, 420), SHADED_PILL_HEIGHT));
        } else {
            await win.setMinSize(new LogicalSize(340, 420));
            await win.setSize(new LogicalSize(Math.max(curW, 380), Math.max(460, savedUnshadedHeight)));
        }
    } catch (err) {
        console.warn('[MiniWindow] setMiniShadedWindow failed:', err);
    }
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
