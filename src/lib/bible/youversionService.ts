import type { BibleVerse } from '@/types/database';

export interface OnlineBibleMeta {
    id: string;            // Canonical app versionId, e.g. 'yv-111'
    youversionId: number;  // Numeric YouVersion Platform Bible ID, e.g. 111
    abbreviation: string;  // e.g. 'NIV'
    name: string;          // e.g. 'New International Version (2011)'
    language: string;      // e.g. 'en'
    copyright: string;
    publisherName?: string;
    publisherUrl?: string;
    provider: 'youversion';
    isOnlineOnly: true;
}

export interface YouVersionCatalogItem {
    id: number;
    abbreviation: string;
    localized_abbreviation?: string;
    title: string;
    localized_title?: string;
    language_tag?: string;
    copyright?: string;
    publisher_name?: string;
    publisher_url?: string;
}

export interface YouVersionChapterPayload {
    verses: BibleVerse[];
    reference: string;
    bibleId: number;
    abbreviation: string;
    title: string;
    copyright: string;
    publisherName?: string;
    publisherUrl?: string;
}

/**
 * Default pre-enabled Online Licensed English Bibles unlocked via YouVersion Platform.
 * Strictly metadata only — zero scripture text is ever persisted offline.
 */
export const DEFAULT_YOUVERSION_VERSIONS: OnlineBibleMeta[] = [
    {
        id: 'yv-111',
        youversionId: 111,
        abbreviation: 'NIV',
        name: 'New International Version (2011)',
        language: 'en',
        copyright: 'The Holy Bible, New International Version® NIV®. Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc.® Used by permission of Biblica, Inc.® All rights reserved worldwide.',
        publisherName: 'Biblica, Inc.',
        publisherUrl: 'https://www.biblica.com',
        provider: 'youversion',
        isOnlineOnly: true,
    },
    {
        id: 'yv-2692',
        youversionId: 2692,
        abbreviation: 'NASB',
        name: 'New American Standard Bible (2020)',
        language: 'en',
        copyright: 'New American Standard Bible® (NASB), Copyright © 1960, 1971, 1977, 1995, 2020 by The Lockman Foundation. Used by permission. All rights reserved.',
        publisherName: 'The Lockman Foundation',
        publisherUrl: 'https://www.lockman.org',
        provider: 'youversion',
        isOnlineOnly: true,
    },
    {
        id: 'yv-1588',
        youversionId: 1588,
        abbreviation: 'AMP',
        name: 'Amplified Bible',
        language: 'en',
        copyright: 'Amplified® Bible (AMP), Copyright © 2015 by The Lockman Foundation. Used by permission. All rights reserved.',
        publisherName: 'The Lockman Foundation',
        publisherUrl: 'https://www.lockman.org',
        provider: 'youversion',
        isOnlineOnly: true,
    },
];

/**
 * Curated spotlight catalog shown in Settings even before browsing the full 1,484-Bible directory.
 */
export const FEATURED_YOUVERSION_ENGLISH: OnlineBibleMeta[] = [
    ...DEFAULT_YOUVERSION_VERSIONS,
    {
        id: 'yv-113',
        youversionId: 113,
        abbreviation: 'NIVUK',
        name: 'New International Version (Anglicized 2011)',
        language: 'en',
        copyright: 'The Holy Bible, New International Version® (Anglicised) NIV®. Copyright © 1979, 1984, 2011 by Biblica, Inc.® Used by permission. All rights reserved worldwide.',
        publisherName: 'Biblica, Inc.',
        publisherUrl: 'https://www.biblica.com',
        provider: 'youversion',
        isOnlineOnly: true,
    },
    {
        id: 'yv-100',
        youversionId: 100,
        abbreviation: 'NASB95',
        name: 'New American Standard Bible (1995)',
        language: 'en',
        copyright: 'New American Standard Bible®, Copyright © 1960, 1971, 1977, 1995 by The Lockman Foundation. Used by permission. All rights reserved.',
        publisherName: 'The Lockman Foundation',
        publisherUrl: 'https://www.lockman.org',
        provider: 'youversion',
        isOnlineOnly: true,
    },
    {
        id: 'yv-110',
        youversionId: 110,
        abbreviation: 'NIrV',
        name: "New International Reader's Version (2014)",
        language: 'en',
        copyright: "Scriptures taken from the Holy Bible, New International Reader's Version®, NIrV® Copyright © 1995, 1996, 1998, 2014 by Biblica, Inc.® Used by permission. All rights reserved worldwide.",
        publisherName: 'Biblica, Inc.',
        publisherUrl: 'https://www.biblica.com',
        provider: 'youversion',
        isOnlineOnly: true,
    },
    {
        id: 'yv-1849',
        youversionId: 1849,
        abbreviation: 'TPT',
        name: 'The Passion Translation',
        language: 'en',
        copyright: 'The Passion Translation®. Copyright © 2017, 2018, 2020 by Passion & Fire Ministries, Inc. Used by permission. All rights reserved.',
        publisherName: 'Passion & Fire Ministries',
        publisherUrl: 'https://www.thepassiontranslation.com',
        provider: 'youversion',
        isOnlineOnly: true,
    },
];

/** Canonical 66-book Protestant canon -> standard 3-letter USFM code */
const BOOK_TO_USFM: Record<string, string> = {
    'genesis': 'GEN',
    'exodus': 'EXO',
    'leviticus': 'LEV',
    'numbers': 'NUM',
    'deuteronomy': 'DEU',
    'joshua': 'JOS',
    'judges': 'JDG',
    'ruth': 'RUT',
    '1 samuel': '1SA',
    '2 samuel': '2SA',
    '1 kings': '1KI',
    '2 kings': '2KI',
    '1 chronicles': '1CH',
    '2 chronicles': '2CH',
    'ezra': 'EZR',
    'nehemiah': 'NEH',
    'esther': 'EST',
    'job': 'JOB',
    'psalms': 'PSA',
    'psalm': 'PSA',
    'proverbs': 'PRO',
    'ecclesiastes': 'ECC',
    'song of solomon': 'SNG',
    'song of songs': 'SNG',
    'isaiah': 'ISA',
    'jeremiah': 'JER',
    'lamentations': 'LAM',
    'ezekiel': 'EZK',
    'daniel': 'DAN',
    'hosea': 'HOS',
    'joel': 'JOL',
    'amos': 'AMO',
    'obadiah': 'OBA',
    'jonah': 'JON',
    'micah': 'MIC',
    'nahum': 'NAM',
    'habakkuk': 'HAB',
    'zephaniah': 'ZEP',
    'haggai': 'HAG',
    'zechariah': 'ZEC',
    'malachi': 'MAL',
    'matthew': 'MAT',
    'mark': 'MRK',
    'luke': 'LUK',
    'john': 'JHN',
    'acts': 'ACT',
    'romans': 'ROM',
    '1 corinthians': '1CO',
    '2 corinthians': '2CO',
    'galatians': 'GAL',
    'ephesians': 'EPH',
    'philippians': 'PHP',
    'colossians': 'COL',
    '1 thessalonians': '1TH',
    '2 thessalonians': '2TH',
    '1 timothy': '1TI',
    '2 timothy': '2TI',
    'titus': 'TIT',
    'philemon': 'PHM',
    'hebrews': 'HEB',
    'james': 'JAS',
    '1 peter': '1PE',
    '2 peter': '2PE',
    '1 john': '1JN',
    '2 john': '2JN',
    '3 john': '3JN',
    'jude': 'JUD',
    'revelation': 'REV',
};

export function bookNameToUsfmCode(book: string): string | null {
    const key = (book || '').trim().toLowerCase().replace(/\s+/g, ' ');
    return BOOK_TO_USFM[key] || null;
}

export function isYouVersionId(versionId: string | null | undefined): boolean {
    return typeof versionId === 'string' && /^yv-\d+$/i.test(versionId.trim());
}

export function parseYouVersionNumericId(versionId: string): number | null {
    const m = (versionId || '').trim().match(/^yv-(\d+)$/i);
    return m ? parseInt(m[1], 10) : null;
}

export const PRODUCTION_API_ORIGIN = 'https://parchments-rust.vercel.app';

/**
 * Resolves the server-side proxy base URL across Web, Tauri Desktop, and Android Capacitor.
 * The YouVersion API key NEVER lives in the client — all requests go through /api/youversion/*.
 */
export function getYouVersionProxyBase(): string {
    if (typeof window === 'undefined') return `${PRODUCTION_API_ORIGIN}/api/youversion`;
    const isNative =
        Boolean((window as any).__TAURI_INTERNALS__) ||
        Boolean((window as any).__TAURI__) ||
        window.location.protocol === 'tauri:' ||
        window.location.protocol === 'capacitor:' ||
        window.location.protocol === 'file:' ||
        window.location.hostname === 'tauri.localhost';

    if (isNative) {
        return `${PRODUCTION_API_ORIGIN}/api/youversion`;
    }
    return '/api/youversion';
}

// Strict RAM-only session cache (max 60 chapters, cleared on app close — NEVER written to IndexedDB/storage)
const MAX_RAM_CHAPTERS = 60;
const chapterRamCache = new Map<string, YouVersionChapterPayload>();
const catalogRamCache = new Map<string, { items: OnlineBibleMeta[]; nextPageToken: string | null; totalSize: number }>();

export function clearYouVersionSessionCache(): void {
    chapterRamCache.clear();
}

/**
 * Parses YouVersion HTML chapter payload into clean verse objects,
 * stripping footnote markers and section headings out of verse text.
 */
export function parseYouVersionChapterHtml(
    html: string,
    versionId: string,
    book: string,
    chapter: number
): BibleVerse[] {
    if (!html || !html.trim()) return [];

    // Use DOMParser in browser environments for exact HTML traversal
    if (typeof DOMParser !== 'undefined') {
        const doc = new DOMParser().parseFromString(`<div id="yv-root">${html}</div>`, 'text/html');
        const root = doc.getElementById('yv-root');
        if (!root) return [];

        // Remove non-scripture annotations (section headings, cross-ref headers, footnotes, labels)
        root.querySelectorAll('.yv-h, .yv-n, .note, .ft, .fr, .f, .x, .r, .s1, .s2, .s3, .ms, .ms1, .d, .yv-vlbl').forEach((el) => {
            el.remove();
        });

        const verseBuckets = new Map<number, string[]>();
        let currentVerse: number | null = null;

        const walk = (node: Node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
                const el = node as HTMLElement;
                if (el.classList.contains('yv-v')) {
                    const vAttr = el.getAttribute('v') || el.getAttribute('data-usfm');
                    if (vAttr) {
                        const match = vAttr.match(/(\d+)$/);
                        if (match) {
                            currentVerse = parseInt(match[1], 10);
                            if (!verseBuckets.has(currentVerse)) {
                                verseBuckets.set(currentVerse, []);
                            }
                        }
                    }
                    // Continue walking children in case text is nested inside .yv-v
                    el.childNodes.forEach(walk);
                    return;
                }

                // Add a space boundary across block elements inside the same verse (e.g. poetry lines q1/q2)
                const isBlock = el.tagName === 'DIV' || el.tagName === 'P' || el.tagName === 'BR';
                if (isBlock && currentVerse !== null) {
                    verseBuckets.get(currentVerse)?.push(' ');
                }
                el.childNodes.forEach(walk);
                if (isBlock && currentVerse !== null) {
                    verseBuckets.get(currentVerse)?.push(' ');
                }
                return;
            }

            if (node.nodeType === Node.TEXT_NODE && currentVerse !== null) {
                const text = node.textContent || '';
                if (text) {
                    verseBuckets.get(currentVerse)?.push(text);
                }
            }
        };

        walk(root);

        const parsedVerses: BibleVerse[] = [];
        const sortedNums = Array.from(verseBuckets.keys()).sort((a, b) => a - b);
        for (const vNum of sortedNums) {
            const rawJoined = (verseBuckets.get(vNum) || []).join('');
            const cleanText = rawJoined.replace(/\s+/g, ' ').trim();
            if (cleanText) {
                parsedVerses.push({
                    id: `${versionId}-${book}-${chapter}-${vNum}`.toLowerCase(),
                    versionId,
                    book,
                    chapter,
                    verse: vNum,
                    text: cleanText,
                });
            }
        }

        if (parsedVerses.length > 0) {
            return parsedVerses;
        }
    }

    // Fallback plain-text stripping if no .yv-v spans exist (e.g. single verse response)
    const stripped = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!stripped) return [];
    return [
        {
            id: `${versionId}-${book}-${chapter}-1`.toLowerCase(),
            versionId,
            book,
            chapter,
            verse: 1,
            text: stripped,
        },
    ];
}

/**
 * Streams a chapter from the server-side YouVersion proxy with strict RAM-only caching.
 */
export async function fetchYouVersionChapter(
    versionId: string,
    book: string,
    chapter: number,
    options: { timeoutMs?: number } = {}
): Promise<YouVersionChapterPayload> {
    const bibleId = parseYouVersionNumericId(versionId);
    if (!bibleId) {
        throw new Error(`Invalid YouVersion translation ID: ${versionId}`);
    }

    const usfm = bookNameToUsfmCode(book);
    if (!usfm) {
        throw new Error(`Unsupported book name for YouVersion USFM: ${book}`);
    }

    const cacheKey = `${bibleId}:${usfm}.${chapter}`;
    const cached = chapterRamCache.get(cacheKey);
    if (cached) {
        return cached;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const err: any = new Error('Offline');
        err.code = 'OFFLINE';
        throw err;
    }

    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? 6000;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const url = `${getYouVersionProxyBase()}/passages?bibleId=${bibleId}&passage=${encodeURIComponent(`${usfm}.${chapter}`)}&format=html`;
        const res = await fetch(url, {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        });

        if (!res.ok) {
            const errBody = await res.json().catch(() => ({}));
            const err: any = new Error(errBody?.error || `YouVersion request failed (${res.status})`);
            err.status = res.status;
            throw err;
        }

        const data = await res.json();
        const verses = parseYouVersionChapterHtml(data?.content || '', versionId.toLowerCase(), book, chapter);

        const defaultMeta = FEATURED_YOUVERSION_ENGLISH.find((v) => v.youversionId === bibleId);
        const payload: YouVersionChapterPayload = {
            verses,
            reference: data?.reference || `${book} ${chapter}`,
            bibleId,
            abbreviation: data?.abbreviation || defaultMeta?.abbreviation || versionId.toUpperCase(),
            title: data?.title || defaultMeta?.name || '',
            copyright: data?.copyright || defaultMeta?.copyright || '',
            publisherName: data?.publisherName || defaultMeta?.publisherName || '',
            publisherUrl: data?.publisherUrl || defaultMeta?.publisherUrl || '',
        };

        // Bounded LRU RAM cache (never persisted)
        if (chapterRamCache.size >= MAX_RAM_CHAPTERS) {
            const firstKey = chapterRamCache.keys().next().value;
            if (firstKey) chapterRamCache.delete(firstKey);
        }
        chapterRamCache.set(cacheKey, payload);
        return payload;
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Fetches available YouVersion Platform Bibles for Settings discovery via the server proxy.
 */
export async function fetchYouVersionCatalog(
    lang: string = 'en',
    pageToken?: string | null,
    forceRefresh = false
): Promise<{ items: OnlineBibleMeta[]; nextPageToken: string | null; totalSize: number; offline?: boolean; error?: string }> {
    const cacheKey = `${lang}:${pageToken || 'p1'}`;
    if (!forceRefresh && catalogRamCache.has(cacheKey)) {
        return catalogRamCache.get(cacheKey)!;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return {
            items: lang === 'en' ? FEATURED_YOUVERSION_ENGLISH : [],
            nextPageToken: null,
            totalSize: lang === 'en' ? FEATURED_YOUVERSION_ENGLISH.length : 0,
            offline: true,
            error: 'Connect to the internet to browse online licensed YouVersion translations.',
        };
    }

    try {
        const params = new URLSearchParams({ lang, page_size: '99' });
        if (pageToken) params.set('page_token', pageToken);
        const res = await fetch(`${getYouVersionProxyBase()}/bibles?${params.toString()}`, {
            headers: { Accept: 'application/json' },
        });
        if (!res.ok) {
            const errBody = await res.json().catch(() => ({}));
            return {
                items: lang === 'en' ? FEATURED_YOUVERSION_ENGLISH : [],
                nextPageToken: null,
                totalSize: lang === 'en' ? FEATURED_YOUVERSION_ENGLISH.length : 0,
                error: errBody?.error || `Unable to reach online catalog (${res.status})`,
            };
        }

        const raw = await res.json();
        const rawList: YouVersionCatalogItem[] = Array.isArray(raw?.data) ? raw.data : [];
        const items: OnlineBibleMeta[] = rawList.map((b) => {
            const known = FEATURED_YOUVERSION_ENGLISH.find((f) => f.youversionId === Number(b.id));
            const cleanAbbr = (b.localized_abbreviation || b.abbreviation || known?.abbreviation || String(b.id))
                .replace(/^NIV11$/i, 'NIV')
                .replace(/^NIVUK11$/i, 'NIVUK')
                .replace(/^NASB2020$/i, 'NASB')
                .replace(/^NASB1995$/i, 'NASB95');
            return {
                id: `yv-${b.id}`,
                youversionId: Number(b.id),
                abbreviation: cleanAbbr,
                name: b.localized_title || b.title || known?.name || cleanAbbr,
                language: b.language_tag || lang,
                copyright: b.copyright || known?.copyright || `Copyright © ${b.publisher_name || 'Publisher'}. Provided via YouVersion.`,
                publisherName: b.publisher_name || known?.publisherName,
                publisherUrl: b.publisher_url || known?.publisherUrl,
                provider: 'youversion',
                isOnlineOnly: true,
            };
        });

        const result = {
            items,
            nextPageToken: raw?.next_page_token || null,
            totalSize: typeof raw?.total_size === 'number' ? raw.total_size : items.length,
        };
        catalogRamCache.set(cacheKey, result);
        return result;
    } catch {
        return {
            items: lang === 'en' ? FEATURED_YOUVERSION_ENGLISH : [],
            nextPageToken: null,
            totalSize: lang === 'en' ? FEATURED_YOUVERSION_ENGLISH.length : 0,
            error: 'Could not reach the YouVersion catalog proxy. Showing featured translations.',
        };
    }
}
