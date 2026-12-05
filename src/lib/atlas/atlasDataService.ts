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

// Fast RAM cache for decrypted chapter verses during rapid hover scrubbing
const chapterSnippetCache = new Map<string, BibleVerse[]>();

export async function getCachedChapterVerses(
    versionId: string,
    bookName: string,
    chapter: number
): Promise<BibleVerse[]> {
    const key = `${versionId}:${bookName}:${chapter}`;
    const hit = chapterSnippetCache.get(key);
    if (hit) return hit;

    const res = await fetchChapterVerses(versionId, bookName, chapter, { fallbackToKjv: true, timeoutMs: 2500 });
    if (res.verses.length > 0) {
        if (chapterSnippetCache.size > 160) {
            const firstKey = chapterSnippetCache.keys().next().value;
            if (firstKey) chapterSnippetCache.delete(firstKey);
        }
        chapterSnippetCache.set(key, res.verses);
    }
    return res.verses;
}

export async function getDecryptedVersePreview(
    versionId: string,
    bookName: string,
    chapter: number,
    verse = 1
): Promise<string> {
    const verses = await getCachedChapterVerses(versionId, bookName, chapter);
    const found = verses.find((v) => v.verse === verse) || verses[0];
    return found?.text || '';
}

// Opt-in Wikimedia Commons / Wikipedia REST API fetcher (strictly ONLY called when user toggles Online Media ON!)
const wikiCache = new Map<string, WikiContextCard | null>();

export async function fetchCuratedWikimediaContext(topics: string[]): Promise<WikiContextCard[]> {
    const results: WikiContextCard[] = [];
    for (const topic of topics.slice(0, 3)) {
        if (wikiCache.has(topic)) {
            const cached = wikiCache.get(topic);
            if (cached) results.push(cached);
            continue;
        }
        try {
            const encoded = encodeURIComponent(topic.replace(/\s+/g, '_'));
            const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`);
            if (!res.ok) {
                wikiCache.set(topic, null);
                continue;
            }
            const json = await res.json();
            const card: WikiContextCard = {
                title: json.title || topic,
                description: json.description || undefined,
                extract: json.extract || '',
                thumbnailUrl: json.thumbnail?.source || json.originalimage?.source || undefined,
                pageUrl: json.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encoded}`,
            };
            wikiCache.set(topic, card);
            results.push(card);
        } catch {
            wikiCache.set(topic, null);
        }
    }
    return results;
}
