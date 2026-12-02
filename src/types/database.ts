export interface Note {
    id: string;
    title: string;
    content: string; // HTML content from TipTap
    createdAt: number;
    updatedAt: number;
    folderId: string | null;
    tags: string[];
    isArchived?: boolean;
    isPinned?: boolean;
    isSharedPlaceholder?: boolean; // True for in-memory collaborative notes not yet saved to a folder
    type: 'text' | 'voice';
    audioUrl?: string; // For voice notes
    audioBlob?: Blob; // Offline storage
    duration?: number; // In seconds
    transcript?: string; // Voice note transcript from Web Speech API
    metadata?: Record<string, any>; // Sermon & document frontmatter (series, speaker, scripture)
}

export interface Folder {
    id: string;
    name: string;
    parentId: string | null;
    createdAt: number;
    updatedAt: number;
    order: number;
}

export interface TrashItem {
    id: string;
    storageMode: 'browser' | 'local';
    kind: 'file' | 'folder';
    name: string;
    originalParentId: string | null;
    deletedAt: number;
    expiresAt: number;
    noteSnapshot?: Note;
    folderSnapshot?: Folder;
    childFolders?: Folder[];
    childNotes?: Note[];
    localTrashName?: string;
    localOriginalRelPath?: string;
    localParentRelPath?: string | null;
    itemCount?: number;
}

export interface User {
    id: string;
    email: string;
    fullName: string;
    passwordHash: string;
    createdAt: number;
    updatedAt: number;
    preferences: {
        theme: 'light' | 'dark';
        sidebarOpen: boolean;
    };
}

// BIBLE TYPES
export interface BibleVersion {
    id: string;                 // e.g., 'kjv', 'bsb', 'yv-111'
    name: string;               // e.g., 'King James Version'
    abbreviation: string;       // e.g., 'KJV'
    language: string;           // e.g., 'eng', 'en'
    copyright: string;
    isDownloaded: boolean;
    downloadUrl?: string;       // For cloud downloads
    provider?: 'local' | 'youversion';
    isOnlineOnly?: boolean;     // True for online-streaming licensed Bibles (never persisted in db.bibleVerses)
    youversionId?: number;      // Numeric YouVersion Platform Bible ID (e.g., 111 for NIV)
    publisherName?: string;
    publisherUrl?: string;
}

export interface BibleVerse {
    id: string; // book-chapter-verse
    versionId: string;
    book: string;
    chapter: number;
    verse: number;
    text: string;
    interlinear?: InterlinearWord[];
}

export interface InterlinearWord {
    text: string;        // Contextual English gloss (backward-compatible alias of t)
    number: string;      // Normalized Strong's ID e.g. "H7225", "G2316" (backward-compatible alias of n)
    w?: string;          // True inflected Hebrew/Aramaic/Greek surface word from STEPBible TAHOT/TAGNT
    x?: string;          // Clean transliteration (e.g. "be·re·Shit", "edōken")
    t?: string;          // Contextual English gloss
    n?: string;          // Normalized Strong's ID
    m?: string;          // STEPBible morphology code (e.g. "V-AAI-3S", "HVqp3ms")
    v?: 'tr' | 'na';     // Optional NT textual tradition flag (tr = KJV/TR only, na = Critical Text only)
}

export interface StrongsEntry {
    id: string; // e.g., "H430", "G2316"
    lemma: string;
    xlit: string;
    pron: string;
    derivation: string;
    strongs_def: string;
    kjv_def: string;
    gloss?: string;      // Concise Tyndale/STEPBible scholar gloss (CC BY 4.0)
    morph?: string;      // Lexical part-of-speech / morph code (e.g. "G:N-M/F", "H:V")
    senses?: string[];   // Disambiguated Extended Strong's sub-senses when applicable
    usage?: string;
}

export interface ChapterSummary {
    id: string; // book-chapter
    book: string;
    chapter: number;
    summary: string;
}

export interface BibleCrossRef {
    id: string;
    sourceVerseId: string; // book-chapter-verse
    targetType: 'verse' | 'note' | 'external';
    targetId: string; // verseId or noteId or URL
    linkType: 'citation' | 'parallel' | 'user' | 'tsk';
    metadata?: any;
}

// LECTIO MODE & READING PLANS
export type PlanType = 'sequential' | 'curated' | 'topical' | 'word_study' | 'chronological';

export interface PassageRef {
    book: string;
    chapter: number;
    verseStart?: number | null;
    verseEnd?: number | null;
    label?: string; // e.g. "The Beatitudes"
}

export interface CuratedPlanDay {
    day: number;
    title: string;              // e.g. "Day 1: The Nature of Faith"
    topic?: string;
    passages: PassageRef[];
    notes?: string;
}

export interface ReadingPlanTrack {
    name: string;
    startBook: string;
    endBook?: string;           // Optional boundary (e.g. "Romans" or "John")
    chaptersPerDay: number;
    currentBook: string;
    currentChapter: number;
    lastCompletedVerse?: number | null;
}

export interface ReadingPlan {
    id: string;
    name: string;
    type?: PlanType;
    status: 'active' | 'completed' | 'paused';
    startDate: number;
    endDate: number;
    tracks: ReadingPlanTrack[];
    folderId: string | null;
    templateType?: 'freeform' | 'lectio_divina'; // 5-stage or standard
    curatedSchedule?: CuratedPlanDay[];           // For topical, curated, word study, chronological
    wordStudyMeta?: {                             // For word study plans
        query: string;
        strongNumber?: string;
        definition?: string;
        totalVerses: number;
    };
    syncRoomHash?: string;
}

export interface ReadingPlanHistory {
    id: string; // planId-dateKey (e.g. planId-2026-05-29)
    planId: string;
    completedAt: number;
    noteId?: string;
    completedItems?: string[]; // Granular checkoffs: e.g. ["Genesis 1", "Genesis 2"]
    readingDurationSeconds?: number;
}

// STUDY RESOURCE TYPES
export interface TSKReferenceItem {
    targetVerseId: string; // e.g. "Prov.3.19" or "Proverbs-3-19"
    displayRef: string;     // e.g. "Proverbs 3:19"
    votes?: number;
}

export interface TSKEntry {
    verseId: string; // normalized key: e.g. "genesis-1-1"
    refs: TSKReferenceItem[];
}

export interface CommentaryEntry {
    id: string; // e.g. "mh-john-3-16" or "jfb-john-3-16"
    source: 'mh' | 'jfb';
    sourceName: string; // "Matthew Henry" | "Jamieson-Fausset-Brown"
    book: string;
    chapter: number;
    verse?: number | null; // null if chapter-wide or range
    title?: string;
    text: string; // formatted text/HTML
}

export interface DictionaryEntry {
    id: string; // normalized term, e.g. "aaron"
    term: string; // display term: "Aaron"
    source: string; // "EAS" (Easton's)
    definition: string;
    scriptureRefs?: { reference: string; original: string }[];
}

export interface TopicalEntry {
    id: string; // normalized topic slug e.g. "aaron", "faith"
    topic: string; // display topic "Aaron", "Faith"
    category?: string;
    subtopics: {
        title: string;
        refs: string[]; // array of verse references e.g. ["EXO 6:16-20", "PSA 77:20"]
    }[];
}
