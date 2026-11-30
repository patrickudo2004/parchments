import { db } from '@/lib/db';
import type { BibleVerse } from '@/types/database';
import { decryptVerses } from './bibleCryptoService';
import {
    fetchYouVersionChapter,
    isYouVersionId,
} from './youversionService';

export type BibleProviderType = 'local' | 'youversion';

export interface ChapterFetchResult {
    verses: BibleVerse[];
    resolvedVersionId: string;
    isFallback: boolean;
    fallbackReason?: 'offline' | 'network' | 'unavailable';
    provider: BibleProviderType;
    copyright?: string;
    publisherName?: string;
    publisherUrl?: string;
    errorMessage?: string;
}

/**
 * Picks the best locally downloaded offline fallback Bible (prefers BSB if installed, else KJV).
 */
async function resolveBestOfflineFallbackId(): Promise<string> {
    try {
        const bsb = await db.bibleVersions.get('bsb');
        if (bsb?.isDownloaded) return 'bsb';
    } catch {
        // Ignore DB lookup notice
    }
    return 'kjv';
}

/**
 * Extensible Bible text provider abstraction serving:
 *  1) AES-GCM encrypted offline IndexedDB translations (GEMINI.md Rule 1)
 *  2) Online licensed YouVersion Platform translations streamed via server-side Vercel proxy
 *     (strict RAM-only session caching; ZERO licensed verses ever written to IndexedDB/disk!)
 */
export async function fetchChapterVerses(
    versionId: string,
    book: string,
    chapter: number,
    options: { fallbackToKjv?: boolean; timeoutMs?: number } = {}
): Promise<ChapterFetchResult> {
    const normalizedVersion = (versionId || 'kjv').toLowerCase();
    const fallbackToKjv = options.fallbackToKjv ?? true;

    // 1. Online Licensed YouVersion Streaming Path
    if (isYouVersionId(normalizedVersion)) {
        try {
            const payload = await fetchYouVersionChapter(normalizedVersion, book, chapter, {
                timeoutMs: options.timeoutMs,
            });
            if (payload.verses.length > 0) {
                return {
                    verses: payload.verses,
                    resolvedVersionId: normalizedVersion,
                    isFallback: false,
                    provider: 'youversion',
                    copyright: payload.copyright,
                    publisherName: payload.publisherName,
                    publisherUrl: payload.publisherUrl,
                };
            }
        } catch (err: any) {
            const isOffline = err?.code === 'OFFLINE' || (typeof navigator !== 'undefined' && !navigator.onLine);
            const reason: 'offline' | 'network' = isOffline ? 'offline' : 'network';

            if (!fallbackToKjv) {
                return {
                    verses: [],
                    resolvedVersionId: normalizedVersion,
                    isFallback: false,
                    fallbackReason: reason,
                    provider: 'youversion',
                    errorMessage: isOffline
                        ? 'This licensed translation requires an internet connection.'
                        : (err?.message || 'Unable to reach online Bible service right now.'),
                };
            }

            // Pastoral safety fallback (e.g. Pulpit Mode / Tooltips when church Wi-Fi drops)
            const offlineFallbackId = await resolveBestOfflineFallbackId();
            const fallbackRes = await fetchChapterVerses(offlineFallbackId, book, chapter, { fallbackToKjv: true });
            return {
                ...fallbackRes,
                isFallback: true,
                fallbackReason: reason,
            };
        }

        if (fallbackToKjv) {
            const offlineFallbackId = await resolveBestOfflineFallbackId();
            const fallbackRes = await fetchChapterVerses(offlineFallbackId, book, chapter, { fallbackToKjv: true });
            return {
                ...fallbackRes,
                isFallback: true,
                fallbackReason: 'unavailable',
            };
        }

        return {
            verses: [],
            resolvedVersionId: normalizedVersion,
            isFallback: false,
            fallbackReason: 'unavailable',
            provider: 'youversion',
            errorMessage: 'This passage is not available in the selected online translation.',
        };
    }

    // 2. Local Offline Encrypted IndexedDB Path
    const raw = await db.bibleVerses
        .where('[versionId+book+chapter]')
        .equals([normalizedVersion, book, chapter])
        .sortBy('verse');

    if (raw.length > 0) {
        const decrypted = await decryptVerses(raw);
        return {
            verses: decrypted,
            resolvedVersionId: normalizedVersion,
            isFallback: false,
            provider: 'local',
        };
    }

    if (fallbackToKjv && normalizedVersion !== 'kjv') {
        const kjvRaw = await db.bibleVerses
            .where('[versionId+book+chapter]')
            .equals(['kjv', book, chapter])
            .sortBy('verse');

        if (kjvRaw.length > 0) {
            const decrypted = await decryptVerses(kjvRaw);
            return {
                verses: decrypted,
                resolvedVersionId: 'kjv',
                isFallback: true,
                fallbackReason: 'unavailable',
                provider: 'local',
            };
        }
    }

    return {
        verses: [],
        resolvedVersionId: normalizedVersion,
        isFallback: false,
        provider: 'local',
    };
}

/**
 * Fetches and decrypts specific verse numbers from a chapter in ascending order.
 * Works transparently for both Offline IndexedDB Bibles and Online YouVersion Bibles.
 */
export async function fetchSelectedVerses(
    versionId: string,
    book: string,
    chapter: number,
    verseNums: number[],
    options: { fallbackToKjv?: boolean; timeoutMs?: number } = {}
): Promise<{
    verses: BibleVerse[];
    resolvedVersionId: string;
    isFallback: boolean;
    fallbackReason?: 'offline' | 'network' | 'unavailable';
    copyright?: string;
    publisherName?: string;
    publisherUrl?: string;
}> {
    const targetSet = new Set(verseNums);
    const res = await fetchChapterVerses(versionId, book, chapter, {
        fallbackToKjv: options.fallbackToKjv ?? true,
        timeoutMs: options.timeoutMs,
    });
    return {
        verses: res.verses.filter((v) => targetSet.has(v.verse)).sort((a, b) => a.verse - b.verse),
        resolvedVersionId: res.resolvedVersionId,
        isFallback: res.isFallback,
        fallbackReason: res.fallbackReason,
        copyright: res.copyright,
        publisherName: res.publisherName,
        publisherUrl: res.publisherUrl,
    };
}

/**
 * Retrieves Strong's interlinear token arrays for a chapter (overlaying KJV's aligned
 * 31,049-verse Hebrew/Greek interlinear dataset whenever another translation is active).
 * Falls back immediately to the bundled single-book `/data/interlinear/<slug>.json` asset
 * if background initial IndexedDB interlinear seeding hasn't reached this book yet.
 */
export async function fetchChapterInterlinearMap(
    book: string,
    chapter: number
): Promise<Map<number, NonNullable<BibleVerse['interlinear']>>> {
    const kjvVerses = await db.bibleVerses
        .where('[versionId+book+chapter]')
        .equals(['kjv', book, chapter])
        .sortBy('verse');

    const map = new Map<number, NonNullable<BibleVerse['interlinear']>>();
    for (const v of kjvVerses) {
        if (v.interlinear && v.interlinear.length > 0) {
            map.set(v.verse, v.interlinear);
        }
    }

    if (map.size > 0) {
        return map;
    }

    // Instant single-book bundled fallback (< 20ms) when background seed hasn't reached this book yet
    try {
        let bookSlug = book.toLowerCase().replace(/ /g, '_');
        if (bookSlug.startsWith('1_')) bookSlug = bookSlug.replace('1_', 'i_');
        else if (bookSlug.startsWith('2_')) bookSlug = bookSlug.replace('2_', 'ii_');
        else if (bookSlug.startsWith('3_')) bookSlug = bookSlug.replace('3_', 'iii_');

        const res = await fetch(`/data/interlinear/${bookSlug}.json`);
        if (res.ok) {
            const contentType = res.headers.get('content-type') || '';
            if (!contentType || contentType.includes('application/json')) {
                const bookData = await res.json();
                const chapterData = bookData?.[String(chapter)];
                if (chapterData && typeof chapterData === 'object') {
                    for (const [vStr, tokens] of Object.entries(chapterData)) {
                        const vNum = parseInt(vStr, 10);
                        if (Number.isFinite(vNum) && Array.isArray(tokens) && tokens.length > 0) {
                            map.set(vNum, tokens as NonNullable<BibleVerse['interlinear']>);
                        }
                    }
                }
            }
        }
    } catch {
        // Ignore offline/missing asset errors cleanly
    }

    return map;
}
