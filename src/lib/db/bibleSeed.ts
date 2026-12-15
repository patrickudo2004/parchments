import { db } from './index';
import { BibleIngestionService } from '../bible/BibleIngestionService';

let strongsSeedPromise: Promise<void> | null = null;
let bibleSeedPromise: Promise<void> | null = null;

/**
 * Ensures the STEPBible Strong's lexicon (14,289 entries, v2 NFC + Seminary phonology)
 * is present in IndexedDB. Deduplicated so concurrent callers share one single ingestion run
 * and never wait behind KJV's 31,102-verse AES-GCM encryption pass.
 */
export const ensureStrongsSeeded = async (): Promise<void> => {
    if (localStorage.getItem('skip-bible-seeding') === 'true') {
        return;
    }
    if (strongsSeedPromise) {
        return strongsSeedPromise;
    }
    strongsSeedPromise = (async () => {
        const strongsCount = await db.strongsEntries.count();
        const g2316 = strongsCount >= 14000 ? await db.strongsEntries.get('G2316') : null;
        const g3530 = strongsCount >= 14000 ? await db.strongsEntries.get('G3530') : null;
        if (
            strongsCount < 14000 ||
            !g2316 ||
            !g2316.pron ||
            !g2316.gloss ||
            !g3530 ||
            g3530.pron !== 'nee-KOH-day-mos'
        ) {
            console.info('[BibleDB] Seeding / upgrading STEPBible Strongs lexicon (v2 NFC + Seminary phonology)...');
            await BibleIngestionService.ingestStrongs();
        }
    })().finally(() => {
        strongsSeedPromise = null;
    });
    return strongsSeedPromise;
};

/**
 * Seeds initial metadata if the database is empty.
 * Re-seeds automatically if unencrypted legacy data is detected.
 */
export const seedBibleData = async (): Promise<void> => {
    if (localStorage.getItem('skip-bible-seeding') === 'true') {
        console.info('[BibleDB] Skipping Bible seeding due to test bypass flag.');
        return;
    }

    if (bibleSeedPromise) {
        return bibleSeedPromise;
    }

    bibleSeedPromise = (async () => {
        // Kick off Strong's seeding in parallel so Lexicon lookups work immediately on cold start
        // instead of blocking 10+ seconds behind KJV's 31,102-verse encryption pass!
        const strongsTask = ensureStrongsSeeded().catch((err) => {
            console.error('[BibleDB] Strongs seeding failed:', err);
        });

        // Migration Check: Detect unencrypted legacy Bible data
        const sampleVerses = await db.bibleVerses.limit(1).toArray();
        const sampleVerse = sampleVerses[0];
        if (sampleVerse && !sampleVerse.text.startsWith('ENC::v1::')) {
            console.info('[BibleDB] Detected unencrypted legacy Bible data. Purging for encrypted re-seeding...');
            await db.bibleVerses.clear();
            await db.bibleVersions.clear();
            console.info('[BibleDB] Legacy unencrypted Bible data purged.');
        }

        // Check for legacy data with Title Case IDs
        const legacyVerse = await db.bibleVerses.get('kjv-Genesis-1-1');
        if (legacyVerse) {
            console.info('[BibleDB] Detected legacy KJV data (Title Case IDs). Purging...');
            await db.bibleVersions.delete('kjv');
            await db.bibleVerses.where('versionId').equals('kjv').delete();
            console.info('[BibleDB] Legacy KJV data purged.');
        }

        const existingVersions = await db.bibleVersions.count();
        const isKjvDownloaded = await BibleIngestionService.isKJVDownloaded();

        if (existingVersions === 0 || !isKjvDownloaded) {
            console.info('[BibleDB] Triggering encrypted initial KJV ingestion...');
            await BibleIngestionService.fetchAndIngestKJV();
        } else {
            console.info('[BibleDB] Encrypted KJV already exists. Skipping initial ingestion.');
        }

        await strongsTask;
    })().finally(() => {
        bibleSeedPromise = null;
    });

    return bibleSeedPromise;
};
