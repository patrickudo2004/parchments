/**
 * sermonMediaUtils.ts
 * Utilities for Watch & Study sermon media (YouTube URL parsing, timestamp formatting,
 * live player command bus, and automatic scripture extraction from note content + parked queue).
 */

import { parseScriptureReference, scanScriptureReferences } from '@/lib/scriptureParser';

export interface SermonMediaSource {
    type: 'youtube' | 'local-file';
    url?: string;
    videoId?: string;
    localPath?: string;
    fileName?: string;
    title?: string;
    speaker?: string;
    lastPositionSeconds?: number;
    playbackRate?: number;
    addedAt?: number;
}

export interface CollectedPassageItem {
    key: string;
    label: string;
    book: string;
    chapter: number;
    verse: number | null;
    verseEnd: number | null;
    isParked: boolean;
    inNote: boolean;
}

/**
 * Formats seconds into MM:SS or H:MM:SS (e.g. 872 -> "14:32", 3665 -> "1:01:05").
 */
export function formatSermonTimestamp(totalSeconds: number): string {
    const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${mins}:${pad(secs)}`;
}

/**
 * Parses YouTube timestamp query params like "872", "14m32s", "1h2m3s".
 */
function parseYouTubeTimeParam(raw: string | null): number {
    if (!raw) return 0;
    const trimmed = raw.trim().toLowerCase();
    if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
    let total = 0;
    const h = trimmed.match(/(\d+)h/);
    const m = trimmed.match(/(\d+)m/);
    const s = trimmed.match(/(\d+)s/);
    if (h) total += parseInt(h[1], 10) * 3600;
    if (m) total += parseInt(m[1], 10) * 60;
    if (s) total += parseInt(s[1], 10);
    return total;
}

/**
 * Extracts YouTube 11-character video ID and optional start time from any standard YouTube URL.
 */
export function parseYouTubeUrl(input: string): { videoId: string; startSeconds: number; canonicalUrl: string } | null {
    const raw = input.trim();
    if (!raw) return null;

    // Bare 11-char ID fallback
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) {
        return {
            videoId: raw,
            startSeconds: 0,
            canonicalUrl: `https://www.youtube.com/watch?v=${raw}`,
        };
    }

    let url: URL;
    try {
        url = new URL(raw.startsWith('http://') || raw.startsWith('https://') ? raw : `https://${raw}`);
    } catch {
        return null;
    }

    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    let videoId: string | null = null;

    if (host === 'youtu.be') {
        videoId = url.pathname.split('/').filter(Boolean)[0] || null;
    } else if (
        host === 'youtube.com' ||
        host === 'm.youtube.com' ||
        host === 'music.youtube.com' ||
        host === 'youtube-nocookie.com'
    ) {
        if (url.pathname === '/watch') {
            videoId = url.searchParams.get('v');
        } else {
            const parts = url.pathname.split('/').filter(Boolean);
            if (parts.length >= 2 && ['embed', 'live', 'shorts', 'v'].includes(parts[0])) {
                videoId = parts[1];
            }
        }
    }

    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        return null;
    }

    const startSeconds =
        parseYouTubeTimeParam(url.searchParams.get('t')) ||
        parseYouTubeTimeParam(url.searchParams.get('start'));

    return {
        videoId,
        startSeconds,
        canonicalUrl: `https://www.youtube.com/watch?v=${videoId}`,
    };
}

/**
 * Formats a clean canonical reference label e.g. "Romans 8:28-30" or "Psalm 23".
 */
export function formatCanonicalRef(book: string, chapter: number, verse?: number | null, verseEnd?: number | null): string {
    const displayBook = book === 'Psalms' ? 'Psalm' : book;
    if (!verse) return `${displayBook} ${chapter}`;
    if (verseEnd && verseEnd > verse) return `${displayBook} ${chapter}:${verse}-${verseEnd}`;
    return `${displayBook} ${chapter}:${verse}`;
}

/**
 * Extracts deduplicated passages from note HTML text + manually parked verses in note metadata.
 */
export function extractUniqueNotePassages(
    html: string | null | undefined,
    parkedVerses: string[] = []
): CollectedPassageItem[] {
    const map = new Map<string, CollectedPassageItem>();

    // 1. Scan HTML text content safely without executing anything
    const plainText = (html || '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&');

    if (plainText.trim()) {
        const matches = scanScriptureReferences(plainText);
        for (const m of matches) {
            const { book, chapter, verse, verseEnd } = m.ref;
            const key = `${book}|${chapter}|${verse ?? ''}|${verseEnd ?? ''}`;
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    label: formatCanonicalRef(book, chapter, verse, verseEnd),
                    book,
                    chapter,
                    verse,
                    verseEnd,
                    isParked: false,
                    inNote: true,
                });
            }
        }
    }

    // 2. Merge parked "Study Later" verse chips
    for (const rawRef of parkedVerses || []) {
        const parsed = parseScriptureReference(rawRef);
        if (!parsed) continue;
        const { book, chapter, verse, verseEnd } = parsed;
        const key = `${book}|${chapter}|${verse ?? ''}|${verseEnd ?? ''}`;
        const existing = map.get(key);
        if (existing) {
            existing.isParked = true;
        } else {
            map.set(key, {
                key,
                label: formatCanonicalRef(book, chapter, verse, verseEnd),
                book,
                chapter,
                verse,
                verseEnd,
                isParked: true,
                inNote: false,
            });
        }
    }

    return Array.from(map.values());
}

/**
 * Lightweight runtime controller bridge so keyboard shortcuts, Tiptap timestamp chips,
 * and the Audio Bible mutual-exclusion guard can coordinate with the active SermonMediaDock.
 */
export interface SermonMediaController {
    getCurrentTime: () => number;
    seekTo: (seconds: number) => void;
    seekRelative: (deltaSeconds: number) => void;
    togglePlay: () => void;
    pause: () => void;
    isPlaying: () => boolean;
}

let activeController: SermonMediaController | null = null;

export const sermonMediaBus = {
    register(ctrl: SermonMediaController | null) {
        activeController = ctrl;
    },
    getController(): SermonMediaController | null {
        return activeController;
    },
    getCurrentTime(): number {
        return activeController ? activeController.getCurrentTime() : 0;
    },
    seekTo(seconds: number): boolean {
        if (!activeController) return false;
        activeController.seekTo(seconds);
        return true;
    },
    seekRelative(delta: number): boolean {
        if (!activeController) return false;
        activeController.seekRelative(delta);
        return true;
    },
    togglePlay(): boolean {
        if (!activeController) return false;
        activeController.togglePlay();
        return true;
    },
    pause(): void {
        activeController?.pause();
    },
    notifyPlaybackStarted(source: 'sermon-media' | 'audio-bible') {
        if (typeof window === 'undefined') return;
        window.dispatchEvent(new CustomEvent('parchments:media-playback-started', { detail: { source } }));
    },
};
