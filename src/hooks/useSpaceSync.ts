import { useEffect, useRef } from 'react';
import { useNoteStore } from '@/stores/noteStore';
import { useSyncStore } from '@/stores/syncStore';
import { YjsService } from '@/lib/sync/YjsService';
import { fileSystem } from '@/lib/filesystem/FileSystemService';
import { MarkdownService } from '@/lib/markdown/MarkdownService';
import { updateSyncSnapshot } from '@/lib/sync/LocalSyncService';

/**
 * useSpaceSync keeps physical files on disk safely synchronized with real-time
 * collaborative updates (converting HTML back to clean Markdown + preserving YAML frontmatter
 * so .md files are NEVER overwritten with raw HTML!) AND pushes fresh snapshots to the
 * host's built-in LAN Browser Live Reader.
 */
export const useSpaceSync = () => {
    const { currentNote, isLocalMode, currentFileHandle, dehydrateAssets } = useNoteStore();
    const { isLocalSyncActive, localSyncRole, localSyncNoteId } = useSyncStore();
    const writeTimeouts = useRef<Record<string, any>>({});

    const debounceDiskWrite = (fileId: string, handle: any, htmlContent: string) => {
        if (writeTimeouts.current[fileId]) {
            clearTimeout(writeTimeouts.current[fileId]);
        }
        writeTimeouts.current[fileId] = setTimeout(async () => {
            try {
                let rawExisting = '';
                try {
                    rawExisting = (await fileSystem.readFile(handle)) as string;
                } catch {
                    // File might be new
                }

                // Safety guard: never wipe a non-trivial existing file with an accidental empty flush
                const plainText = htmlContent.replace(/<[^>]+>/g, '').trim();
                if (plainText.length === 0 && rawExisting.trim().length > 50) {
                    console.warn(`[Space Sync] Suppressed empty disk overwrite for ${fileId}`);
                    delete writeTimeouts.current[fileId];
                    return;
                }

                const portableHtml = dehydrateAssets(htmlContent);
                const fileName = (typeof handle === 'string' ? handle : handle?.name || '').toLowerCase();
                const isHtmlFile = fileName.endsWith('.html') || fileName.endsWith('.htm');

                let outputContent: string;
                if (isHtmlFile) {
                    outputContent = portableHtml;
                } else {
                    // CRITICAL DATA-SAFETY FIX: Convert HTML back to clean Markdown + preserve YAML frontmatter!
                    const existingParsed = rawExisting
                        ? MarkdownService.parseFrontmatter(rawExisting)
                        : { frontmatter: {}, body: '' };
                    const fm: Record<string, any> = {
                        ...existingParsed.frontmatter,
                        updated: new Date().toISOString().split('T')[0],
                    };
                    outputContent = MarkdownService.htmlToMarkdown(portableHtml, fm);

                    // Preserve hidden parchments-meta comment if the existing file had one
                    const metaMatch = rawExisting.match(/<!--\s*parchments-meta:\s*(.*?)\s*-->/);
                    if (metaMatch && metaMatch[0]) {
                        outputContent = `${outputContent.trimEnd()}\n\n${metaMatch[0]}\n`;
                    }
                }

                await fileSystem.writeFile(handle, outputContent);
                delete writeTimeouts.current[fileId];
            } catch (e) {
                console.error(`[Space Sync] Failed to flush to disk for ${fileId}:`, e);
            }
        }, 1500);
    };

    const currentNoteId = currentNote?.id || null;

    useEffect(() => {
        if (!currentNoteId) return;
        const shouldObserveDisk = isLocalMode && Boolean(currentFileHandle);
        const shouldObserveHostSnapshot = isLocalSyncActive && localSyncRole === 'host' && localSyncNoteId === currentNoteId;

        if (!shouldObserveDisk && !shouldObserveHostSnapshot) return;

        const fileId = currentNoteId;
        const noteDoc = YjsService.getDoc(fileId);
        const contentText = noteDoc.getText('content');

        let snapshotTimer: ReturnType<typeof setTimeout> | null = null;

        const textObserver = () => {
            const { currentNote: activeNote, currentFileHandle: activeHandle } = useNoteStore.getState();
            const html = contentText.toString();

            if (shouldObserveDisk && activeNote?.id === fileId && activeHandle) {
                debounceDiskWrite(fileId, activeHandle, html);
            }

            if (shouldObserveHostSnapshot && activeNote?.id === fileId) {
                if (snapshotTimer) clearTimeout(snapshotTimer);
                snapshotTimer = setTimeout(() => {
                    updateSyncSnapshot(activeNote.title || 'Untitled Note', html);
                }, 400);
            }
        };

        contentText.observe(textObserver);

        return () => {
            contentText.unobserve(textObserver);
            if (snapshotTimer) clearTimeout(snapshotTimer);
            if (writeTimeouts.current[fileId]) {
                clearTimeout(writeTimeouts.current[fileId]);
                delete writeTimeouts.current[fileId];
            }
        };
    }, [currentNoteId, isLocalMode, currentFileHandle, isLocalSyncActive, localSyncRole, localSyncNoteId]);
};
