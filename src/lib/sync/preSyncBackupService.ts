/**
 * Automatic Pre-Sync Safety Snapshot Service
 *
 * Captures an immutable local backup of a note's title & content right before
 * starting or joining a live collaborative session. If a Co-Editor accidentally
 * wipes or corrupts the note during a session, the user can restore the exact
 * pre-session note in 1 click without losing a single word.
 */

export interface PreSyncBackup {
    noteId: string;
    title: string;
    content: string;
    savedAt: number;
    role: 'host' | 'guest';
}

const STORAGE_KEY = 'parchments-presync-backups-v1';
const MAX_BACKUPS = 10;

function readAll(): PreSyncBackup[] {
    if (typeof window === 'undefined') return [];
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function writeAll(list: PreSyncBackup[]): void {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, MAX_BACKUPS)));
    } catch {
        // Storage quota tight — drop oldest and retry once
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 3)));
        } catch {
            // ignore
        }
    }
}

export function savePreSyncSnapshot(
    note: { id: string; title: string; content: string },
    role: 'host' | 'guest'
): PreSyncBackup {
    const snap: PreSyncBackup = {
        noteId: note.id,
        title: note.title || 'Untitled Note',
        content: note.content || '',
        savedAt: Date.now(),
        role,
    };
    const existing = readAll().filter((b) => b.noteId !== note.id);
    writeAll([snap, ...existing]);
    return snap;
}

export function getPreSyncSnapshot(noteId: string | null | undefined): PreSyncBackup | null {
    if (!noteId) return null;
    return readAll().find((b) => b.noteId === noteId) || null;
}

export function clearPreSyncSnapshot(noteId: string): void {
    const remaining = readAll().filter((b) => b.noteId !== noteId);
    writeAll(remaining);
}
