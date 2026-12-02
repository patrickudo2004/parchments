import Dexie, { type Table } from 'dexie';
import type {
    Note,
    Folder,
    TrashItem,
    User,
    BibleVersion,
    BibleVerse,
    ChapterSummary,
    StrongsEntry,
    BibleCrossRef,
    ReadingPlan,
    ReadingPlanHistory,
    TSKEntry,
    CommentaryEntry,
    DictionaryEntry,
    TopicalEntry
} from '@/types/database';
import { v4 as uuidv4 } from 'uuid';

export class ParchmentsDatabase extends Dexie {
    notes!: Table<Note>;
    folders!: Table<Folder>;
    trash!: Table<TrashItem>;
    users!: Table<User>;
    bibleVersions!: Table<BibleVersion>;
    bibleVerses!: Table<BibleVerse>;
    chapterSummaries!: Table<ChapterSummary>;
    strongsEntries!: Table<StrongsEntry>;
    strongsConcordance!: Table<{ verseId: string; strongsNumbers: string[] }>;
    crossReferences!: Table<BibleCrossRef>;
    vectors!: Table<{ id: string; noteId: string; vector: Float32Array; lastIndexed: number }>;
    bibleVectors!: Table<{ id: string; versionId: string; book: string; chapter: number; verse: number; vector: Float32Array }>;
    readingPlans!: Table<ReadingPlan>;
    readingPlanHistory!: Table<ReadingPlanHistory>;
    tskRefs!: Table<TSKEntry>;
    commentaries!: Table<CommentaryEntry>;
    dictionary!: Table<DictionaryEntry>;
    topicalIndex!: Table<TopicalEntry>;

    constructor() {
        super('ParchmentsDB');

        // ... previous versions 1-7 ...

        // Version 8: Add Vectors table for Semantic Search & Bible Vectors
        this.version(8).stores({
            notes: 'id, title, folderId, type, createdAt, updatedAt, [folderId+createdAt]',
            folders: 'id, name, parentId, order, [parentId+order]',
            users: 'id, email, fullName',
            bibleVersions: 'id, abbreviation, isDownloaded',
            bibleVerses: 'id, versionId, book, [versionId+book+chapter], [versionId+book+chapter+verse], [book+chapter]',
            chapterSummaries: 'id, book, [book+chapter]',
            strongsEntries: 'id',
            strongsConcordance: 'verseId',
            crossReferences: 'id, sourceVerseId, targetType, [sourceVerseId+targetType]',
            vectors: 'id, noteId, lastIndexed',
            bibleVectors: 'id, versionId, [versionId+book+chapter]'
        });

        // Version 9: Add readingPlans and readingPlanHistory tables for Lectio Mode
        this.version(9).stores({
            notes: 'id, title, folderId, type, createdAt, updatedAt, [folderId+createdAt]',
            folders: 'id, name, parentId, order, [parentId+order]',
            users: 'id, email, fullName',
            bibleVersions: 'id, abbreviation, isDownloaded',
            bibleVerses: 'id, versionId, book, [versionId+book+chapter], [versionId+book+chapter+verse], [book+chapter]',
            chapterSummaries: 'id, book, [book+chapter]',
            strongsEntries: 'id',
            strongsConcordance: 'verseId',
            crossReferences: 'id, sourceVerseId, targetType, [sourceVerseId+targetType]',
            vectors: 'id, noteId, lastIndexed',
            bibleVectors: 'id, versionId, [versionId+book+chapter]',
            readingPlans: 'id, name, status, startDate, endDate',
            readingPlanHistory: 'id, planId, completedAt'
        });

        // Version 10: Add Reference Datasets (TSK, Commentaries, Dictionary, Topical Index)
        this.version(10).stores({
            notes: 'id, title, folderId, type, createdAt, updatedAt, [folderId+createdAt]',
            folders: 'id, name, parentId, order, [parentId+order]',
            users: 'id, email, fullName',
            bibleVersions: 'id, abbreviation, isDownloaded',
            bibleVerses: 'id, versionId, book, [versionId+book+chapter], [versionId+book+chapter+verse], [book+chapter]',
            chapterSummaries: 'id, book, [book+chapter]',
            strongsEntries: 'id',
            strongsConcordance: 'verseId',
            crossReferences: 'id, sourceVerseId, targetType, [sourceVerseId+targetType]',
            vectors: 'id, noteId, lastIndexed',
            bibleVectors: 'id, versionId, [versionId+book+chapter]',
            readingPlans: 'id, name, status, startDate, endDate',
            readingPlanHistory: 'id, planId, completedAt',
            tskRefs: 'verseId',
            commentaries: 'id, source, book, [book+chapter], [source+book+chapter]',
            dictionary: 'id, term',
            topicalIndex: 'id, topic'
        });

        // Version 11: Add multi-entry index for Strong's Concordance searches
        this.version(11).stores({
            notes: 'id, title, folderId, type, createdAt, updatedAt, [folderId+createdAt]',
            folders: 'id, name, parentId, order, [parentId+order]',
            users: 'id, email, fullName',
            bibleVersions: 'id, abbreviation, isDownloaded',
            bibleVerses: 'id, versionId, book, [versionId+book+chapter], [versionId+book+chapter+verse], [book+chapter]',
            chapterSummaries: 'id, book, [book+chapter]',
            strongsEntries: 'id',
            strongsConcordance: 'verseId, *strongsNumbers',
            crossReferences: 'id, sourceVerseId, targetType, [sourceVerseId+targetType]',
            vectors: 'id, noteId, lastIndexed',
            bibleVectors: 'id, versionId, [versionId+book+chapter]',
            readingPlans: 'id, name, status, startDate, endDate',
            readingPlanHistory: 'id, planId, completedAt',
            tskRefs: 'verseId',
            commentaries: 'id, source, book, [book+chapter], [source+book+chapter]',
            dictionary: 'id, term',
            topicalIndex: 'id, topic'
        });

        // Version 12: Add recoverable Trash safety net table (30-day recovery for notes & folders)
        this.version(12).stores({
            notes: 'id, title, folderId, type, createdAt, updatedAt, [folderId+createdAt]',
            folders: 'id, name, parentId, order, [parentId+order]',
            trash: 'id, storageMode, kind, deletedAt, expiresAt',
            users: 'id, email, fullName',
            bibleVersions: 'id, abbreviation, isDownloaded',
            bibleVerses: 'id, versionId, book, [versionId+book+chapter], [versionId+book+chapter+verse], [book+chapter]',
            chapterSummaries: 'id, book, [book+chapter]',
            strongsEntries: 'id',
            strongsConcordance: 'verseId, *strongsNumbers',
            crossReferences: 'id, sourceVerseId, targetType, [sourceVerseId+targetType]',
            vectors: 'id, noteId, lastIndexed',
            bibleVectors: 'id, versionId, [versionId+book+chapter]',
            readingPlans: 'id, name, status, startDate, endDate',
            readingPlanHistory: 'id, planId, completedAt',
            tskRefs: 'verseId',
            commentaries: 'id, source, book, [book+chapter], [source+book+chapter]',
            dictionary: 'id, term',
            topicalIndex: 'id, topic'
        });
    }
}

export const db = new ParchmentsDatabase();

// Helper functions
export const dbHelpers = {
    // Notes
    createNote: async (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>, id?: string) => {
        return await db.transaction('rw', db.notes, async () => {
            if (id) {
                const existing = await db.notes.get(id);
                if (existing) return existing;
            }

            const timestamp = Date.now();
            const newNote: Note = {
                ...note,
                id: id || uuidv4(),
                createdAt: timestamp,
                updatedAt: timestamp,
            };

            try {
                await db.notes.add(newNote);
                return newNote;
            } catch (err) {
                // If another process added it between our check and our add
                if (id) {
                    const existing = await db.notes.get(id);
                    if (existing) return existing;
                }
                throw err;
            }
        });
    },

    updateNote: async (id: string, updates: Partial<Note>) => {
        await db.notes.update(id, {
            ...updates,
            updatedAt: Date.now(),
        });
    },

    deleteNote: async (id: string) => {
        await db.notes.delete(id);
    },

    searchNotes: async (query: string) => {
        if (!query.trim()) return [];
        const lowerQuery = query.toLowerCase();

        // Search in title and content
        // Note: For large datasets, this might need optimization
        return await db.notes
            .filter(note =>
                note.title.toLowerCase().includes(lowerQuery) ||
                note.content.toLowerCase().includes(lowerQuery)
            )
            .toArray();
    },

    // Folders
    createFolder: async (folder: Omit<Folder, 'id' | 'createdAt' | 'updatedAt'>, id?: string) => {
        const timestamp = Date.now();
        const newFolder: Folder = {
            ...folder,
            id: id || uuidv4(),
            createdAt: timestamp,
            updatedAt: timestamp,
        };
        await db.folders.add(newFolder);
        return newFolder;
    },

    deleteFolder: async (id: string) => {
        // Simple/Naive: Delete folder and move children to root? Or delete children?
        // Let's delete children notes for now.
        const notes = await db.notes.where('folderId').equals(id).toArray();
        await db.notes.bulkDelete(notes.map(n => n.id));
        await db.folders.delete(id);
    },

    // Users (Mock/Local simplistic)
    createUser: async (user: Omit<User, 'id' | 'createdAt' | 'updatedAt' | 'preferences'>) => {
        const timestamp = Date.now();
        const newUser: User = {
            ...user,
            id: uuidv4(),
            createdAt: timestamp,
            updatedAt: timestamp,
            preferences: { theme: 'light', sidebarOpen: true }
        };
        await db.users.add(newUser);
        return newUser;
    },

    getUserByEmail: async (email: string) => {
        return await db.users.where('email').equals(email).first();
    },

    // Bible Verses
    getVerseText: async (versionId: string, book: string, chapter: number, verse: number, verseEnd?: number | null): Promise<string | null> => {
        try {
            const { decryptVerseText } = await import('@/lib/bible/bibleCryptoService');
            if (verseEnd && verseEnd > verse) {
                // Fetch verse range
                const verses = await db.bibleVerses
                    .where('[versionId+book+chapter]')
                    .equals([versionId, book, chapter])
                    .and(v => v.verse >= verse && v.verse <= verseEnd)
                    .sortBy('verse');

                if (verses.length === 0 && versionId !== 'kjv') {
                    return await dbHelpers.getVerseText('kjv', book, chapter, verse, verseEnd);
                }

                const decryptedVerses = await Promise.all(verses.map(async v => {
                    const text = await decryptVerseText(v.text);
                    return `<sup>${v.verse}</sup> ${text}`;
                }));
                return decryptedVerses.join(' ');
            } else {
                // Fetch single verse
                const verseData = await db.bibleVerses
                    .where('[versionId+book+chapter+verse]')
                    .equals([versionId, book, chapter, verse])
                    .first();

                if (!verseData) {
                    if (versionId !== 'kjv') {
                        return await dbHelpers.getVerseText('kjv', book, chapter, verse, verseEnd);
                    }
                    return null;
                }
                const text = await decryptVerseText(verseData.text);
                return `<sup>${verseData.verse}</sup> ${text}`;
            }
        } catch (error) {
            console.error('Error fetching verse:', error);
            return null;
        }
    },
    // Backup & Restore
    exportDatabase: async () => {
        const notes = await db.notes.toArray();
        const folders = await db.folders.toArray();
        const bibleVersions = await db.bibleVersions.toArray();
        const readingPlans = await db.readingPlans.toArray();
        const readingPlanHistory = await db.readingPlanHistory.toArray();
        const crossReferences = await db.crossReferences.toArray();
        const users = await db.users.toArray();
        const bibleStorage = localStorage.getItem('bible-storage');
        const syncStorage = localStorage.getItem('parchments-sync');
        const settings = localStorage.getItem('parchments-ui');

        return {
            version: '1.0',
            timestamp: Date.now(),
            data: {
                notes,
                folders,
                bibleVersions,
                readingPlans,
                readingPlanHistory,
                crossReferences,
                users,
                uiSettings: settings ? JSON.parse(settings) : null,
                bibleSettings: bibleStorage ? JSON.parse(bibleStorage) : null,
                syncSettings: syncStorage ? JSON.parse(syncStorage) : null,
            }
        };
    },

    importDatabase: async (json: any) => {
        if (!json.data) throw new Error('Invalid backup file');

        const {
            notes,
            folders,
            bibleVersions,
            readingPlans,
            readingPlanHistory,
            crossReferences,
            users,
            uiSettings,
            bibleSettings,
            syncSettings
        } = json.data;

        await db.transaction('rw', [
            db.notes,
            db.folders,
            db.bibleVersions,
            db.readingPlans,
            db.readingPlanHistory,
            db.crossReferences,
            db.users
        ], async () => {
            if (notes && notes.length > 0) {
                await db.notes.clear();
                await db.notes.bulkPut(notes);
            }
            if (folders && folders.length > 0) {
                await db.folders.clear();
                await db.folders.bulkPut(folders);
            }
            if (readingPlans && readingPlans.length > 0) {
                await db.readingPlans.clear();
                await db.readingPlans.bulkPut(readingPlans);
            }
            if (readingPlanHistory && readingPlanHistory.length > 0) {
                await db.readingPlanHistory.clear();
                await db.readingPlanHistory.bulkPut(readingPlanHistory);
            }
            if (crossReferences && crossReferences.length > 0) {
                await db.crossReferences.clear();
                await db.crossReferences.bulkPut(crossReferences);
            }
            if (users && users.length > 0) {
                await db.users.clear();
                await db.users.bulkPut(users);
            }


            if (bibleVersions) await db.bibleVersions.bulkPut(bibleVersions);
        });

        if (uiSettings) {
            localStorage.setItem('parchments-ui', JSON.stringify(uiSettings));
        }
        if (bibleSettings) {
            localStorage.setItem('bible-storage', JSON.stringify(bibleSettings));
        }
        if (syncSettings) {
            localStorage.setItem('sync-storage', JSON.stringify(syncSettings));
        }
    },

    // Reference Datasets Helpers
    getTSKRefs: async (verseId: string) => {
        try {
            const entry = await db.tskRefs.get(verseId.toLowerCase());
            return entry ? entry.refs : [];
        } catch (error) {
            console.error('[dbHelpers] getTSKRefs error:', error);
            return [];
        }
    },

    getCommentaries: async (book: string, chapter: number, source?: 'mh' | 'jfb') => {
        try {
            if (source) {
                return await db.commentaries
                    .where('[source+book+chapter]')
                    .equals([source, book, chapter])
                    .toArray();
            }
            return await db.commentaries
                .where('[book+chapter]')
                .equals([book, chapter])
                .toArray();
        } catch (error) {
            console.error('[dbHelpers] getCommentaries error:', error);
            return [];
        }
    },

    getDictionaryEntry: async (term: string) => {
        try {
            const lower = term.toLowerCase().trim();
            const direct = await db.dictionary.get(lower);
            if (direct) return direct;
            return await db.dictionary
                .filter(d => d.term.toLowerCase() === lower)
                .first();
        } catch (error) {
            console.error('[dbHelpers] getDictionaryEntry error:', error);
            return undefined;
        }
    },

    searchDictionary: async (query: string, limit = 25) => {
        if (!query.trim()) return [];
        const lower = query.toLowerCase().trim();
        try {
            const allMatches = await db.dictionary
                .filter(d => d.term.toLowerCase().includes(lower) || d.id.includes(lower))
                .toArray();
            return allMatches
                .sort((a, b) => {
                    const aT = a.term.toLowerCase();
                    const bT = b.term.toLowerCase();
                    if (aT === lower && bT !== lower) return -1;
                    if (bT === lower && aT !== lower) return 1;
                    if (aT.startsWith(lower) && !bT.startsWith(lower)) return -1;
                    if (bT.startsWith(lower) && !aT.startsWith(lower)) return 1;
                    return aT.localeCompare(bT);
                })
                .slice(0, limit);
        } catch (error) {
            console.error('[dbHelpers] searchDictionary error:', error);
            return [];
        }
    },

    searchTopicalIndex: async (query: string, limit = 30) => {
        if (!query.trim()) return [];
        const lower = query.toLowerCase().trim();
        try {
            const allMatches = await db.topicalIndex
                .filter(t => t.topic.toLowerCase().includes(lower) || t.id.includes(lower))
                .toArray();
            return allMatches
                .sort((a, b) => {
                    const aT = a.topic.toLowerCase();
                    const bT = b.topic.toLowerCase();
                    if (aT === lower && bT !== lower) return -1;
                    if (bT === lower && aT !== lower) return 1;
                    if (aT.startsWith(lower) && !bT.startsWith(lower)) return -1;
                    if (bT.startsWith(lower) && !aT.startsWith(lower)) return 1;
                    return aT.localeCompare(bT);
                })
                .slice(0, limit);
        } catch (error) {
            console.error('[dbHelpers] searchTopicalIndex error:', error);
            return [];
        }
    }
};
