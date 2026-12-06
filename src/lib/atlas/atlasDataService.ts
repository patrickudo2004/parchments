/**
 * Data & Layout Service for Parchments Scripture Atlas.
 * - Loads the compact pre-indexed chapter graph (~370 KB) in <30ms for 60fps Halo Ring & Linear Arc views
 * - Loads per-book bidirectional verse threads (Points To + Referenced By) on demand (~130 KB/book)
 * - Remaps chapters dynamically for Christian (66), Hebrew Tanakh (Torah/Nevi'im/Ketuvim), and Chronological orders
 * - Fetches AES-GCM decrypted verse snippets cleanly via bibleProvider.ts (Offline + YouVersion!)
 * - Supports opt-in Wikimedia Commons / Wikipedia public-domain historical visual context
 */
import {
    ATLAS_BOOKS,
    type AtlasBookMeta,
    type CanonOrder,
} from './atlasCanonData';
import { fetchChapterVerses } from '@/lib/bible/bibleProvider';
import type { BibleVerse } from '@/types/database';

export interface AtlasChapterGraph {
    version: number;
    totalChapters: number;
    totalVerseLinks: number;
    sourceVerses: number;
    chOut: number[];
    chIn: number[];
    /** Compact tuples: [chA, chB, maxVotes, linkCount] */
    edges: Array<[number, number, number, number]>;
}

/** Compact per-verse tuple: [targetBookIdx, targetChapter, targetVerse, votes, optionalDisplayRef] */
export type RawVerseThreadTuple = [number, number, number, number, string?];

export interface BookThreadsPayload {
    b: number;
    out: Record<string, RawVerseThreadTuple[]>;
    in: Record<string, RawVerseThreadTuple[]>;
}

export interface VerseThreadItem {
    direction: 'out' | 'in';
    targetBookIdx: number;
    targetBookName: string;
    targetChapter: number;
    targetVerse: number;
    votes: number;
    displayRef: string;
    isCrossTestament: boolean;
}

export interface OrderedBookSpan {
    book: AtlasBookMeta;
    orderedStart: number; // 0-based start chapter slot in active CanonOrder
    chapterCount: number;
    sectionLabel: string;
}

export interface OrderedCanonLayout {
    canonOrder: CanonOrder;
    includeNtInTanakh: boolean;
    orderedBooks: OrderedBookSpan[];
    totalSlots: number;
    /** Maps global canonical chapter idx (0..1188) -> ordered slot (0..totalSlots-1), or -1 if excluded */
    globalToSlot: Int16Array;
    /** Maps ordered slot (0..totalSlots-1) -> global canonical chapter idx (0..1188) */
    slotToGlobal: Int16Array;
}

export interface WikiContextCard {
    title: string;
    description?: string;
    extract: string;
    thumbnailUrl?: string;
    pageUrl: string;
    creditLine?: string;
    licenseLine?: string;
}

let cachedChapterGraph: AtlasChapterGraph | null = null;
let graphPromise: Promise<AtlasChapterGraph> | null = null;

export async function loadAtlasChapterGraph(): Promise<AtlasChapterGraph> {
    if (cachedChapterGraph) return cachedChapterGraph;
    if (!graphPromise) {
        graphPromise = fetch('/data/references/atlas/chapter-graph.json')
            .then((res) => {
                if (!res.ok) throw new Error(`Failed to load Scripture Atlas graph (HTTP ${res.status})`);
                return res.json() as Promise<AtlasChapterGraph>;
            })
            .then((data) => {
                cachedChapterGraph = data;
                return data;
            })
            .catch((err) => {
                graphPromise = null;
                throw err;
            });
    }
    return graphPromise;
}

const bookThreadCache = new Map<number, BookThreadsPayload>();
const bookThreadInflight = new Map<number, Promise<BookThreadsPayload>>();

export async function loadBookThreads(bookIdx: number): Promise<BookThreadsPayload> {
    const existing = bookThreadCache.get(bookIdx);
    if (existing) return existing;
    const inflight = bookThreadInflight.get(bookIdx);
    if (inflight) return inflight;

    const book = ATLAS_BOOKS[bookIdx];
    if (!book) {
        return { b: bookIdx, out: {}, in: {} };
    }

    const p = fetch(`/data/references/atlas/books/${book.slug}.json`)
        .then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.json() as Promise<BookThreadsPayload>;
        })
        .then((data) => {
            bookThreadCache.set(bookIdx, data);
            bookThreadInflight.delete(bookIdx);
            return data;
        })
        .catch(() => {
            bookThreadInflight.delete(bookIdx);
            return { b: bookIdx, out: {}, in: {} };
        });

    bookThreadInflight.set(bookIdx, p);
    return p;
}

/**
 * Extracts normalized outgoing and/or incoming verse threads for a specific verse in a chapter.
 */
export function getThreadsForVerse(
    bookPayload: BookThreadsPayload | null,
    sourceBookIdx: number,
    chapter: number,
    verse: number,
    filter: 'both' | 'out' | 'in',
    otNtOnly: boolean
): VerseThreadItem[] {
    if (!bookPayload) return [];
    const key = `${chapter}:${verse}`;
    const srcTestament = ATLAS_BOOKS[sourceBookIdx]?.testament || 'OT';
    const items: VerseThreadItem[] = [];

    const addList = (raw: RawVerseThreadTuple[] | undefined, dir: 'out' | 'in') => {
        if (!raw) return;
        for (const tuple of raw) {
            const [tBookIdx, tCh, tV, votes, customRef] = tuple;
            const targetBook = ATLAS_BOOKS[tBookIdx];
            if (!targetBook) continue;
            const isCrossTestament = targetBook.testament !== srcTestament;
            if (otNtOnly && !isCrossTestament) continue;
            items.push({
                direction: dir,
                targetBookIdx: tBookIdx,
                targetBookName: targetBook.name,
                targetChapter: tCh,
                targetVerse: tV,
                votes,
                displayRef: customRef || `${targetBook.name} ${tCh}:${tV}`,
                isCrossTestament,
            });
        }
    };

    if (filter === 'both' || filter === 'out') addList(bookPayload.out[key], 'out');
    if (filter === 'both' || filter === 'in') addList(bookPayload.in[key], 'in');

    // Deduplicate same target verse in 'both' mode (keep highest vote & prefer 'out' label if tied)
    if (filter === 'both') {
        const seen = new Map<string, VerseThreadItem>();
        for (const item of items) {
            const sig = `${item.targetBookIdx}:${item.targetChapter}:${item.targetVerse}`;
            const prev = seen.get(sig);
            if (!prev || item.votes > prev.votes) {
                seen.set(sig, item);
            }
        }
        return Array.from(seen.values()).sort((a, b) => b.votes - a.votes);
    }

    return items.sort((a, b) => b.votes - a.votes);
}

/**
 * Builds the ordered chapter layout mapping for Christian (66), Hebrew Tanakh, or Chronological canon views.
 */
export function buildOrderedCanonLayout(
    canonOrder: CanonOrder,
    includeNtInTanakh = false
): OrderedCanonLayout {
    let books: AtlasBookMeta[];
    if (canonOrder === 'tanakh') {
        books = ATLAS_BOOKS.filter((b) => includeNtInTanakh || b.testament === 'OT').sort(
            (a, b) => a.tanakhOrder - b.tanakhOrder
        );
    } else if (canonOrder === 'chronological') {
        books = [...ATLAS_BOOKS].sort((a, b) => a.chronologicalOrder - b.chronologicalOrder);
    } else {
        books = [...ATLAS_BOOKS];
    }

    const totalSlots = books.reduce((acc, b) => acc + b.chapters, 0);
    const globalToSlot = new Int16Array(1189).fill(-1);
    const slotToGlobal = new Int16Array(totalSlots);
    const orderedBooks: OrderedBookSpan[] = [];

    let cursor = 0;
    for (const book of books) {
        const sectionLabel =
            canonOrder === 'tanakh'
                ? book.tanakhSection
                : canonOrder === 'chronological'
                    ? book.chronologicalEra
                    : book.genre;

        orderedBooks.push({
            book,
            orderedStart: cursor,
            chapterCount: book.chapters,
            sectionLabel,
        });

        for (let c = 0; c < book.chapters; c++) {
            const globalIdx = book.chapterOffset + c;
            globalToSlot[globalIdx] = cursor;
            slotToGlobal[cursor] = globalIdx;
            cursor++;
        }
    }

    return {
        canonOrder,
        includeNtInTanakh,
        orderedBooks,
        totalSlots,
        globalToSlot,
        slotToGlobal,
    };
}

// Fast RAM cache for decrypted chapter verses (plus resolved version metadata for GEMINI.md KJV fallback badges!)
interface CachedChapterResult {
    verses: BibleVerse[];
    resolvedVersionId: string;
    isFallback: boolean;
}

const chapterSnippetCache = new Map<string, CachedChapterResult>();

async function getCachedChapterWithMeta(
    versionId: string,
    bookName: string,
    chapter: number
): Promise<CachedChapterResult> {
    const key = `${versionId}:${bookName}:${chapter}`;
    const hit = chapterSnippetCache.get(key);
    if (hit) return hit;

    const res = await fetchChapterVerses(versionId, bookName, chapter, { fallbackToKjv: true, timeoutMs: 2500 });
    const entry: CachedChapterResult = {
        verses: res.verses,
        resolvedVersionId: res.resolvedVersionId || versionId,
        isFallback: !!res.isFallback,
    };
    if (res.verses.length > 0) {
        if (chapterSnippetCache.size > 160) {
            const firstKey = chapterSnippetCache.keys().next().value;
            if (firstKey) chapterSnippetCache.delete(firstKey);
        }
        chapterSnippetCache.set(key, entry);
    }
    return entry;
}

export async function getCachedChapterVerses(
    versionId: string,
    bookName: string,
    chapter: number
): Promise<BibleVerse[]> {
    const res = await getCachedChapterWithMeta(versionId, bookName, chapter);
    return res.verses;
}

export async function getDecryptedVersePreview(
    versionId: string,
    bookName: string,
    chapter: number,
    verse = 1
): Promise<string> {
    const res = await getCachedChapterWithMeta(versionId, bookName, chapter);
    const found = res.verses.find((v) => v.verse === verse) || res.verses[0];
    return found?.text || '';
}

export async function getDecryptedVersePreviewWithMeta(
    versionId: string,
    bookName: string,
    chapter: number,
    verse = 1
): Promise<{ text: string; resolvedVersionId: string; isFallback: boolean }> {
    const res = await getCachedChapterWithMeta(versionId, bookName, chapter);
    const found = res.verses.find((v) => v.verse === verse) || res.verses[0];
    return {
        text: found?.text || '',
        resolvedVersionId: res.resolvedVersionId,
        isFallback: res.isFallback,
    };
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(url, { signal: controller.signal });
    } finally {
        clearTimeout(timer);
    }
}

function stripHtmlTags(raw: unknown): string {
    return String(raw || '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

// Opt-in Wikimedia Commons / Wikipedia REST API & Met Museum Open Access CC0 fetcher (ONLY when user toggles Online Media ON!)
const wikiCache = new Map<string, WikiContextCard | null>();

export async function fetchCuratedWikimediaContext(topics: string[], limit = 20): Promise<WikiContextCard[]> {
    const slice = topics.slice(0, limit);
    const out: WikiContextCard[] = [];

    // Fetch in concurrent batches of 4 for fast UX without tripping rate limits
    for (let i = 0; i < slice.length; i += 4) {
        const batch = slice.slice(i, i + 4);
        const batchCards = await Promise.all(
            batch.map(async (topic) => {
                if (wikiCache.has(topic)) return wikiCache.get(topic) || null;
                try {
                    const encoded = encodeURIComponent(topic.replace(/\s+/g, '_'));
                    const res = await fetchWithTimeout(`https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`);
                    if (res.status === 404) {
                        wikiCache.set(topic, null);
                        return null;
                    }
                    if (!res.ok) return null; // transient HTTP error — do not poison cache
                    const json = await res.json();
                    const card: WikiContextCard = {
                        title: json.title || topic,
                        description: json.description || undefined,
                        extract: json.extract || '',
                        thumbnailUrl: json.thumbnail?.source || json.originalimage?.source || undefined,
                        pageUrl: json.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encoded}`,
                        creditLine: 'Wikimedia Commons / Wikipedia',
                        licenseLine: 'Public Domain / CC BY-SA',
                    };
                    wikiCache.set(topic, card);
                    return card;
                } catch {
                    // transient network / timeout error — leave uncached so retry works when back online
                    return null;
                }
            })
        );
        for (const c of batchCards) {
            if (c) out.push(c);
        }
    }
    return out;
}

export interface MuseumWitnessQuery {
    id: string;
    wikiTopic?: string;
    commonsFile?: string;
    metObjectId?: number;
}

const museumWitnessCache = new Map<string, WikiContextCard>();

/**
 * 1-to-1 Reliable Multi-Source Museum Media Fetcher (keyed directly by witness.id):
 *  1) The Metropolitan Museum of Art Open Access API (100% CC0 Public Domain) when `metObjectId` is set
 *  2) Wikimedia Commons Action API (`origin=*`) when an exact `commonsFile` is set (extracts Photographer & License!)
 *  3) Wikipedia REST Summary API (`wikiTopic`) + Commons file metadata enrichment fallback
 */
export async function fetchMuseumWitnessMedia(
    queries: MuseumWitnessQuery[]
): Promise<Record<string, WikiContextCard>> {
    const resultMap: Record<string, WikiContextCard> = {};

    for (let i = 0; i < queries.length; i += 4) {
        const batch = queries.slice(i, i + 4);
        await Promise.all(
            batch.map(async (q) => {
                const hit = museumWitnessCache.get(q.id);
                if (hit) {
                    resultMap[q.id] = hit;
                    return;
                }

                // 1) The Met Museum Open Access CC0 API
                if (q.metObjectId) {
                    try {
                        const res = await fetchWithTimeout(
                            `https://collectionapi.metmuseum.org/public/collection/v1/objects/${q.metObjectId}`
                        );
                        if (res.ok) {
                            const json = await res.json();
                            const img = json.primaryImageSmall || json.primaryImage;
                            if (img) {
                                const card: WikiContextCard = {
                                    title: json.title || q.id,
                                    description: json.objectDate || json.culture || undefined,
                                    extract: json.creditLine || 'The Metropolitan Museum of Art Open Access Collection',
                                    thumbnailUrl: img,
                                    pageUrl: json.objectURL || `https://www.metmuseum.org/art/collection/search/${q.metObjectId}`,
                                    creditLine: json.creditLine || 'The Metropolitan Museum of Art, New York',
                                    licenseLine: 'CC0 1.0 Public Domain (The Met Open Access)',
                                };
                                museumWitnessCache.set(q.id, card);
                                resultMap[q.id] = card;
                                return;
                            }
                        }
                    } catch {
                        // continue to fallback
                    }
                }

                // 2) Wikimedia Commons direct File imageinfo API (CORS-enabled via origin=*)
                if (q.commonsFile) {
                    try {
                        const titleParam = encodeURIComponent(q.commonsFile);
                        const res = await fetchWithTimeout(
                            `https://commons.wikimedia.org/w/api.php?action=query&titles=${titleParam}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=640&format=json&origin=*`
                        );
                        if (res.ok) {
                            const json = await res.json();
                            const pages = json?.query?.pages || {};
                            const firstPage = Object.values(pages)[0] as any;
                            const ii = firstPage?.imageinfo?.[0];
                            const imgUrl = ii?.thumburl || ii?.url;
                            if (imgUrl) {
                                const artist = stripHtmlTags(ii?.extmetadata?.Artist?.value);
                                const licenseShort = stripHtmlTags(ii?.extmetadata?.LicenseShortName?.value) || 'Public Domain / CC BY-SA';
                                const card: WikiContextCard = {
                                    title: firstPage?.title || q.commonsFile,
                                    extract: '',
                                    thumbnailUrl: imgUrl,
                                    pageUrl: ii?.descriptionurl || `https://commons.wikimedia.org/wiki/${titleParam}`,
                                    creditLine: artist ? `Credit: ${artist.slice(0, 72)} · Wikimedia Commons` : 'Wikimedia Commons',
                                    licenseLine: licenseShort,
                                };
                                museumWitnessCache.set(q.id, card);
                                resultMap[q.id] = card;
                                return;
                            }
                        }
                    } catch {
                        // continue to Wikipedia summary fallback
                    }
                }

                // 3) Wikipedia REST Summary API (plus Commons filename attribution lookup when available)
                if (q.wikiTopic) {
                    try {
                        const encoded = encodeURIComponent(q.wikiTopic.replace(/\s+/g, '_'));
                        const res = await fetchWithTimeout(`https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`);
                        if (res.ok) {
                            const json = await res.json();
                            const imgUrl: string | undefined = json.thumbnail?.source || json.originalimage?.source;
                            if (imgUrl) {
                                let creditLine = 'Wikimedia Commons / Wikipedia';
                                let licenseLine = 'Public Domain / CC BY-SA';
                                let pageUrl = json.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encoded}`;

                                // Best-effort Commons metadata lookup from Wikipedia's originalimage filename for photographer credit
                                const origSrc: string = json.originalimage?.source || '';
                                const fileMatch = origSrc.match(/\/([^/]+\.(?:jpg|jpeg|png|webp|tif|tiff))$/i);
                                if (fileMatch?.[1]) {
                                    try {
                                        const fileTitle = encodeURIComponent(`File:${decodeURIComponent(fileMatch[1])}`);
                                        const metaRes = await fetchWithTimeout(
                                            `https://commons.wikimedia.org/w/api.php?action=query&titles=${fileTitle}&prop=imageinfo&iiprop=url|extmetadata&format=json&origin=*`,
                                            4500
                                        );
                                        if (metaRes.ok) {
                                            const metaJson = await metaRes.json();
                                            const firstPage = Object.values(metaJson?.query?.pages || {})[0] as any;
                                            const ii = firstPage?.imageinfo?.[0];
                                            const artist = stripHtmlTags(ii?.extmetadata?.Artist?.value);
                                            const lic = stripHtmlTags(ii?.extmetadata?.LicenseShortName?.value);
                                            if (artist) creditLine = `Credit: ${artist.slice(0, 72)} · Wikimedia Commons`;
                                            if (lic) licenseLine = lic;
                                            if (ii?.descriptionurl) pageUrl = ii.descriptionurl;
                                        }
                                    } catch {
                                        // non-fatal; keep summary attribution
                                    }
                                }

                                const card: WikiContextCard = {
                                    title: json.title || q.wikiTopic,
                                    description: json.description || undefined,
                                    extract: json.extract || '',
                                    thumbnailUrl: imgUrl,
                                    pageUrl,
                                    creditLine,
                                    licenseLine,
                                };
                                museumWitnessCache.set(q.id, card);
                                resultMap[q.id] = card;
                                return;
                            }
                        }
                    } catch {
                        // transient error — leave uncached so clicking retry succeeds later
                    }
                }
            })
        );
    }

    return resultMap;
}
