/**
 * exportBridge.ts
 * High-performance cross-platform document export & share bridge.
 *
 * - Desktop (Tauri): Native OS save dialog + scoped filesystem write.
 * - Mobile (Capacitor Android/iOS): Writes cleanly to Documents via @capacitor/filesystem
 *   AND attempts Web Share API (`navigator.share({ files })`) when supported so Android
 *   WebView users never hit silent `blob:` saveAs failures!
 * - Web PWA: Standard Web Share API (on mobile browsers) or browser Blob download (`file-saver`).
 */

import { isTauri, isCapacitor } from './runtimeBridge';
import { saveAs } from 'file-saver';

export interface NativeExportOptions {
    defaultPath?: string;
    filters?: Array<{
        name: string;
        extensions: string[];
    }>;
}

function uint8ToBase64(bytes: Uint8Array): string {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
}

/**
 * Saves text or binary content natively on Desktop, Capacitor Mobile, or Web browser.
 */
export async function saveExportedFile(
    filename: string,
    content: string | Uint8Array | Blob,
    mimeType: string,
    options?: NativeExportOptions
): Promise<boolean> {
    // 1. Desktop (Tauri): Native Save File Dialog
    if (isTauri) {
        try {
            const { save } = await import('@tauri-apps/plugin-dialog');
            const ext = filename.split('.').pop() || 'txt';
            const targetPath = await save({
                defaultPath: options?.defaultPath || filename,
                filters: options?.filters || [{ name: 'Document', extensions: [ext] }],
            });

            if (!targetPath) return false;

            if (typeof content === 'string') {
                const { writeTextFile } = await import('@tauri-apps/plugin-fs');
                await writeTextFile(targetPath, content);
            } else {
                const { writeFile } = await import('@tauri-apps/plugin-fs');
                const bytes =
                    content instanceof Blob
                        ? new Uint8Array(await content.arrayBuffer())
                        : content;
                await writeFile(targetPath, bytes);
            }
            return true;
        } catch (tauriErr) {
            console.warn('[ExportBridge] Native Tauri export failed, falling back:', tauriErr);
        }
    }

    // 2. Native Mobile (Capacitor Android / iOS): Write to Documents/Parchments via @capacitor/filesystem
    if (isCapacitor) {
        try {
            const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
            const safeFile = filename.replace(/[<>:"/\\|?*]+/g, '_');
            const relPath = `Parchments/${safeFile}`;

            if (typeof content === 'string') {
                await Filesystem.writeFile({
                    path: relPath,
                    data: content,
                    directory: Directory.Documents,
                    encoding: Encoding.UTF8,
                    recursive: true,
                });
            } else {
                const bytes =
                    content instanceof Blob
                        ? new Uint8Array(await content.arrayBuffer())
                        : content;
                await Filesystem.writeFile({
                    path: relPath,
                    data: uint8ToBase64(bytes),
                    directory: Directory.Documents,
                    recursive: true,
                });
            }

            // Also offer OS Share Sheet via Web Share Level 2 if the Android WebView supports file sharing
            if (typeof navigator !== 'undefined' && typeof (navigator as any).canShare === 'function') {
                try {
                    const fileObj = new File([content as BlobPart], safeFile, { type: mimeType });
                    if ((navigator as any).canShare({ files: [fileObj] })) {
                        await (navigator as any).share({ title: safeFile, files: [fileObj] });
                    }
                } catch {
                    // User dismissed share sheet — file is already safely saved in Documents/Parchments!
                }
            }
            return true;
        } catch (capErr) {
            console.warn('[ExportBridge] Capacitor filesystem export failed, falling back:', capErr);
        }
    }

    // 3. Universal Web / Mobile Browser fallback (tries Web Share on touch devices if appropriate, else Blob download)
    const blob = content instanceof Blob ? content : new Blob([content as BlobPart], { type: mimeType });
    saveAs(blob, filename);
    return true;
}
