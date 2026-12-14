/**
 * biblicalPronunciation.ts
 * Calibrated Biblical Pronunciation Lexicon + Steady Punctuation Cadence Normalizer.
 *
 * Tuned specifically against espeak-ng (used by both Kokoro-82M & Piper VITS) and OS SpeechSynthesis:
 * - Avoids syllable hyphens ("-") inside single names so espeak-ng never inserts staccato primary stress on every syllable.
 * - Avoids "-eh-" sequences that espeak-ng misreads as long /eɪ/.
 * - Keeps words espeak-ng already pronounces cleanly raw (e.g. Nicodemus, sepulchre, Deuteronomy, Sinai, Ezekiel).
 * - Strips inline timestamp chips ([data-sermon-timestamp]) and document citation chips ([data-doc-ref]) during Sermon Proof-Listening.
 */

export interface PronunciationEntry {
    word: string;
    spoken: string;
    category?: 'ot-name' | 'nt-name' | 'place' | 'book' | 'theology' | 'kjv-archaic' | 'custom';
    note?: string;
}

export type SelahHandling = 'pause' | 'speak' | 'skip';

export interface TtsNormalizeOptions {
    customPronunciations?: PronunciationEntry[];
    selahMode?: SelahHandling;
    expandScriptureRefs?: boolean;
}

export interface PreparedVerseSpeech {
    verseNumber: number;
    spokenText: string;
    endsSentence: boolean;
    isParagraphBreak: boolean;
    pauseAfterMs: number;
}

export interface SpokenNoteSegment {
    index: number;
    kind: 'title' | 'heading' | 'body' | 'scripture-quote';
    displayText: string;
    spokenText: string;
    wordCount: number;
}

/**
 * Calibrated built-in Biblical pronunciation lexicon — smooth, unhyphenated phonetic forms
 * strictly for names, places, theological terms, and KJV archaisms that espeak-ng / OS TTS misread.
 */
export const BUILTIN_BIBLICAL_PRONUNCIATIONS: PronunciationEntry[] = [
    // --- Hard OT Personal Names & Genealogies ---
    { word: 'Maher-shalal-hash-baz', spoken: 'Maher shallahl hashbaz', category: 'ot-name' },
    { word: 'Mahershalalhashbaz', spoken: 'Maher shallahl hashbaz', category: 'ot-name' },
    { word: 'Chedorlaomer', spoken: 'Kedorlahomer', category: 'ot-name' },
    { word: 'Melchizedek', spoken: 'Melkizzedek', category: 'ot-name' },
    { word: 'Melchisedec', spoken: 'Melkizzedek', category: 'ot-name' },
    { word: 'Mephibosheth', spoken: 'Mefibosheth', category: 'ot-name' },
    { word: 'Nebuchadnezzar', spoken: 'Nebyookadnezzer', category: 'ot-name' },
    { word: 'Nebuchadrezzar', spoken: 'Nebyookadrezzer', category: 'ot-name' },
    { word: 'Belteshazzar', spoken: 'Belteshazzer', category: 'ot-name' },
    { word: 'Belshazzar', spoken: 'Belshazzer', category: 'ot-name' },
    { word: 'Abed-nego', spoken: 'Abednego', category: 'ot-name' },
    { word: 'Shadrach', spoken: 'Shaydrak', category: 'ot-name' },
    { word: 'Meshach', spoken: 'Meeshak', category: 'ot-name' },
    { word: 'Jehoshaphat', spoken: 'Jehoshafat', category: 'ot-name' },
    { word: 'Sennacherib', spoken: 'Sennakerib', category: 'ot-name' },
    { word: 'Tiglath-pileser', spoken: 'Tiglath pyleezer', category: 'ot-name' },
    { word: 'Artaxerxes', spoken: 'Artazurksees', category: 'ot-name' },
    { word: 'Ahasuerus', spoken: 'Ahasyooerus', category: 'ot-name' },
    { word: 'Zerubbabel', spoken: 'Zerubbabel', category: 'ot-name' },
    { word: 'Lamech', spoken: 'Laymek', category: 'ot-name' },
    { word: 'Mahalalel', spoken: 'Mahhaylahlel', category: 'ot-name' },
    { word: 'Mahalaleel', spoken: 'Mahhaylahleel', category: 'ot-name' },
    { word: 'Enoch', spoken: 'Eenok', category: 'ot-name' },
    { word: 'Eliezer', spoken: 'Eleezer', category: 'ot-name' },
    { word: 'Bezalel', spoken: 'Bezzalel', category: 'ot-name' },
    { word: 'Bezaleel', spoken: 'Bezzaleel', category: 'ot-name' },
    { word: 'Oholiab', spoken: 'Oholeeab', category: 'ot-name' },
    { word: 'Aholiab', spoken: 'Aholeeab', category: 'ot-name' },
    { word: 'Ahithophel', spoken: 'Ahithofel', category: 'ot-name' },
    { word: 'Abimelech', spoken: 'Abimelek', category: 'ot-name' },
    { word: 'Adonijah', spoken: 'Adonyjah', category: 'ot-name' },
    { word: 'Adoni-bezek', spoken: 'Adonyee bezek', category: 'ot-name' },
    { word: 'Adoni-zedek', spoken: 'Adonyee zedek', category: 'ot-name' },
    { word: 'Jehoiakim', spoken: 'Jehoyakim', category: 'ot-name' },
    { word: 'Jehoiachin', spoken: 'Jehoyakin', category: 'ot-name' },
    { word: 'Rehoboam', spoken: 'Reeohboham', category: 'ot-name' },
    { word: 'Jeroboam', spoken: 'Jairohboham', category: 'ot-name' },
    { word: 'Ephraim', spoken: 'Eefrayim', category: 'ot-name' },
    { word: 'Issachar', spoken: 'Issakar', category: 'ot-name' },
    { word: 'Naphtali', spoken: 'Naftaly', category: 'ot-name' },
    { word: 'Barzillai', spoken: 'Barzillayeye', category: 'ot-name' },
    { word: 'Shimei', spoken: 'Shimeeeye', category: 'ot-name' },
    { word: 'Benaiah', spoken: 'Bennyah', category: 'ot-name' },
    { word: 'Uzziah', spoken: 'Uzzyah', category: 'ot-name' },
    { word: 'Naaman', spoken: 'Nayahman', category: 'ot-name' },
    { word: 'Gehazi', spoken: 'Gehazy', category: 'ot-name' },
    { word: 'Balaam', spoken: 'Baylam', category: 'ot-name' },
    { word: 'Phinehas', spoken: 'Finneehas', category: 'ot-name' },
    { word: 'Hophni', spoken: 'Hofny', category: 'ot-name' },
    { word: 'Ichabod', spoken: 'Ikabod', category: 'ot-name' },
    { word: 'Mordecai', spoken: 'Mordeky', category: 'ot-name' },
    { word: 'Vashti', spoken: 'Vashty', category: 'ot-name' },
    { word: 'Uriah', spoken: 'Yooriyah', category: 'ot-name' },
    { word: 'Jehoiada', spoken: 'Jehoyadah', category: 'ot-name' },
    { word: 'Athaliah', spoken: 'Athalyah', category: 'ot-name' },
    { word: 'Baruch', spoken: 'Bahrook', category: 'ot-name' },
    { word: 'Gedaliah', spoken: 'Gedalyah', category: 'ot-name' },
    { word: 'Sanballat', spoken: 'Sanballat', category: 'ot-name' },
    { word: 'Elihu', spoken: 'Elyhyoo', category: 'ot-name' },

    // --- Books & Prophets that TTS trips over ---
    { word: 'Habakkuk', spoken: 'Habakkuk', category: 'book' },
    { word: 'Zephaniah', spoken: 'Zefanyah', category: 'book' },
    { word: 'Haggai', spoken: 'Haggy', category: 'book' },
    { word: 'Nahum', spoken: 'Nayhum', category: 'book' },
    { word: 'Philemon', spoken: 'Fyleemon', category: 'book' },

    // --- NT Names & Groups that TTS trips over ---
    { word: 'Zacchaeus', spoken: 'Zakeeus', category: 'nt-name' },
    { word: 'Zaccheus', spoken: 'Zakeeus', category: 'nt-name' },
    { word: 'Thaddaeus', spoken: 'Thaddeeus', category: 'nt-name' },
    { word: 'Matthias', spoken: 'Mathyas', category: 'nt-name' },
    { word: 'Onesimus', spoken: 'Ohnessimus', category: 'nt-name' },
    { word: 'Epaphras', spoken: 'Eppafras', category: 'nt-name' },
    { word: 'Epaphroditus', spoken: 'Epafrodytus', category: 'nt-name' },
    { word: 'Tychicus', spoken: 'Tikkikus', category: 'nt-name' },
    { word: 'Aristarchus', spoken: 'Airistarkus', category: 'nt-name' },
    { word: 'Gamaliel', spoken: 'Gamayleel', category: 'nt-name' },
    { word: 'Caiaphas', spoken: 'Kyafas', category: 'nt-name' },
    { word: 'Archelaus', spoken: 'Arkelayus', category: 'nt-name' },
    { word: 'Quirinius', spoken: 'Kwirinius', category: 'nt-name' },
    { word: 'Cyrenius', spoken: 'Syreenius', category: 'nt-name' },
    { word: 'Eutychus', spoken: 'Yootikus', category: 'nt-name' },
    { word: 'Phebe', spoken: 'Phoebe', category: 'nt-name' },
    { word: 'Trophimus', spoken: 'Troffimus', category: 'nt-name' },
    { word: 'Phygelus', spoken: 'Fyjeelus', category: 'nt-name' },
    { word: 'Hermogenes', spoken: 'Hermojenees', category: 'nt-name' },
    { word: 'Onesiphorus', spoken: 'Onessiforus', category: 'nt-name' },
    { word: 'Diotrephes', spoken: 'Dyotrefees', category: 'nt-name' },
    { word: 'Bartimaeus', spoken: 'Bartimeeus', category: 'nt-name' },
    { word: 'Jairus', spoken: 'Jyrus', category: 'nt-name' },

    // --- Biblical Places ---
    { word: 'Gethsemane', spoken: 'Gethsemany', category: 'place' },
    { word: 'Capernaum', spoken: 'Kapernayum', category: 'place' },
    { word: 'Bethsaida', spoken: 'Bethsayidah', category: 'place' },
    { word: 'Chorazin', spoken: 'Korayzin', category: 'place' },
    { word: 'Caesarea', spoken: 'Sessareea', category: 'place' },
    { word: 'Cesarea', spoken: 'Sessareea', category: 'place' },
    { word: 'Thessalonica', spoken: 'Thessalonyka', category: 'place' },
    { word: 'Areopagus', spoken: 'Aireopagus', category: 'place' },
    { word: 'Laodicea', spoken: 'Layodiseea', category: 'place' },
    { word: 'Thyatira', spoken: 'Thyatyra', category: 'place' },
    { word: 'Cenchreae', spoken: 'Senkree', category: 'place' },
    { word: 'Cenchrea', spoken: 'Senkreea', category: 'place' },
    { word: 'Siloam', spoken: 'Syloham', category: 'place' },
    { word: 'Gabbatha', spoken: 'Gabbatha', category: 'place' },
    { word: 'Emmaus', spoken: 'Emmayus', category: 'place' },
    { word: 'Sychar', spoken: 'Sykar', category: 'place' },
    { word: 'Beersheba', spoken: 'Beersheeba', category: 'place' },
    { word: 'Beer-sheba', spoken: 'Beersheeba', category: 'place' },
    { word: 'Beth-el', spoken: 'Bethel', category: 'place' },
    { word: 'Shechem', spoken: 'Shekkem', category: 'place' },
    { word: 'Kadesh-barnea', spoken: 'Kaydesh barneea', category: 'place' },
    { word: 'Moriah', spoken: 'Moryah', category: 'place' },
    { word: 'Chaldea', spoken: 'Kaldeea', category: 'place' },
    { word: 'Chaldeans', spoken: 'Kaldeeans', category: 'place' },
    { word: 'Ephratah', spoken: 'Efratah', category: 'place' },
    { word: 'Ephrathah', spoken: 'Efrathah', category: 'place' },
    { word: 'Paddan-aram', spoken: 'Paddan ayram', category: 'place' },
    { word: 'Padan-aram', spoken: 'Paydan ayram', category: 'place' },

    // --- Sacred / Liturgical / Theological Terms ---
    { word: 'Yahweh', spoken: 'Yahway', category: 'theology' },
    { word: 'Yeshua', spoken: 'Yeshooa', category: 'theology' },
    { word: 'Elohim', spoken: 'Eloheem', category: 'theology' },
    { word: 'Adonai', spoken: 'Adony', category: 'theology' },
    { word: 'Sabaoth', spoken: 'Sabbayoth', category: 'theology' },
    { word: 'Shaddai', spoken: 'Shaddy', category: 'theology' },
    { word: 'Sheol', spoken: 'Sheeohl', category: 'theology' },
    { word: 'Cherubim', spoken: 'Cherroobim', category: 'theology' },
    { word: 'Seraphim', spoken: 'Serrafim', category: 'theology' },
    { word: 'Nephilim', spoken: 'Neffilim', category: 'theology' },
    { word: 'Urim', spoken: 'Oorim', category: 'theology' },
    { word: 'Thummim', spoken: 'Thummim', category: 'theology' },
    { word: 'Ephod', spoken: 'Eefod', category: 'theology' },
    { word: 'Shofar', spoken: 'Shohfar', category: 'theology' },
    { word: 'Maranatha', spoken: 'Mairahnatha', category: 'theology' },
    { word: 'Higgaion', spoken: 'Higgayon', category: 'theology' },
    { word: 'Maschil', spoken: 'Maskeel', category: 'theology' },
    { word: 'Michtam', spoken: 'Miktam', category: 'theology' },
    { word: 'Neginoth', spoken: 'Negginoth', category: 'theology' },
    { word: 'Sheminith', spoken: 'Shemminith', category: 'theology' },
    { word: 'Shiggaion', spoken: 'Shiggayon', category: 'theology' },
    { word: 'Gittith', spoken: 'Gittith', category: 'theology' },
    { word: 'Tetrarch', spoken: 'Tetrark', category: 'theology' },

    // --- KJV / Early Modern English Archaisms ---
    { word: 'saith', spoken: 'seth', category: 'kjv-archaic' },
    { word: 'shew', spoken: 'show', category: 'kjv-archaic' },
    { word: 'shewed', spoken: 'showed', category: 'kjv-archaic' },
    { word: 'sheweth', spoken: 'showeth', category: 'kjv-archaic' },
    { word: 'shewing', spoken: 'showing', category: 'kjv-archaic' },
    { word: 'shewbread', spoken: 'showbread', category: 'kjv-archaic' },
    { word: 'victuals', spoken: 'vittles', category: 'kjv-archaic' },
    { word: 'draught', spoken: 'draft', category: 'kjv-archaic' },
    { word: 'eschew', spoken: 'eschoo', category: 'kjv-archaic' },
    { word: 'eschewed', spoken: 'eschood', category: 'kjv-archaic' },
    { word: 'escheweth', spoken: 'eschooeth', category: 'kjv-archaic' },
    { word: 'bewrayeth', spoken: 'berayeth', category: 'kjv-archaic' },
    { word: 'bruit', spoken: 'broot', category: 'kjv-archaic' },
    { word: 'cruse', spoken: 'krooz', category: 'kjv-archaic' },
    { word: 'habergeon', spoken: 'habberjun', category: 'kjv-archaic' },
    { word: 'hough', spoken: 'hock', category: 'kjv-archaic' },
    { word: 'houghed', spoken: 'hocked', category: 'kjv-archaic' },
    { word: 'knop', spoken: 'nop', category: 'kjv-archaic' },
    { word: 'knops', spoken: 'nops', category: 'kjv-archaic' },
    { word: 'laver', spoken: 'layver', category: 'kjv-archaic' },
    { word: 'mitre', spoken: 'myter', category: 'kjv-archaic' },
    { word: 'ouches', spoken: 'owchez', category: 'kjv-archaic' },
    { word: 'psaltery', spoken: 'sawltery', category: 'kjv-archaic' },
    { word: 'rereward', spoken: 'rearward', category: 'kjv-archaic' },
    { word: 'savour', spoken: 'sayver', category: 'kjv-archaic' },
    { word: 'savoury', spoken: 'sayvery', category: 'kjv-archaic' },
    { word: 'stacte', spoken: 'staktee', category: 'kjv-archaic' },
    { word: 'taches', spoken: 'tatchez', category: 'kjv-archaic' },
    { word: 'trow', spoken: 'troh', category: 'kjv-archaic' },
    { word: 'usury', spoken: 'yoozhury', category: 'kjv-archaic' },
    { word: 'wont', spoken: 'wohnt', category: 'kjv-archaic' },
    { word: 'yea', spoken: 'yay', category: 'kjv-archaic' },
    { word: 'choler', spoken: 'koller', category: 'kjv-archaic' },
    { word: 'kine', spoken: 'kyne', category: 'kjv-archaic' },
];

function escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const BOOK_ABBREV_EXPANSIONS: Record<string, string> = {
    gen: 'Genesis', ex: 'Exodus', exo: 'Exodus', lev: 'Leviticus', num: 'Numbers', deut: 'Deuteronomy',
    josh: 'Joshua', judg: 'Judges', '1 sam': 'First Samuel', '2 sam': 'Second Samuel',
    '1 kgs': 'First Kings', '2 kgs': 'Second Kings', '1 chr': 'First Chronicles', '2 chr': 'Second Chronicles',
    neh: 'Nehemiah', est: 'Esther', ps: 'Psalm', psa: 'Psalm', prov: 'Proverbs', eccl: 'Ecclesiastes',
    isa: 'Isaiah', jer: 'Jeremiah', lam: 'Lamentations', ezek: 'Ezekiel', dan: 'Daniel', hos: 'Hosea',
    obad: 'Obadiah', mic: 'Micah', nah: 'Nahum', hab: 'Habakkuk', zeph: 'Zephaniah', hag: 'Haggai',
    zech: 'Zechariah', mal: 'Malachi', matt: 'Matthew', mk: 'Mark', lk: 'Luke', jn: 'John',
    rom: 'Romans', '1 cor': 'First Corinthians', '2 cor': 'Second Corinthians', gal: 'Galatians',
    eph: 'Ephesians', phil: 'Philippians', col: 'Colossians', '1 thess': 'First Thessalonians',
    '2 thess': 'Second Thessalonians', '1 tim': 'First Timothy', '2 tim': 'Second Timothy',
    phlm: 'Philemon', heb: 'Hebrews', jas: 'James', '1 pet': 'First Peter', '2 pet': 'Second Peter',
    '1 jn': 'First John', '2 jn': 'Second John', '3 jn': 'Third John', rev: 'Revelation',
};

const KNOWN_BIBLE_BOOKS = new Set<string>([
    ...Object.keys(BOOK_ABBREV_EXPANSIONS),
    'genesis', 'exodus', 'leviticus', 'numbers', 'deuteronomy', 'joshua', 'judges', 'ruth',
    '1 samuel', '2 samuel', '1 kings', '2 kings', '1 chronicles', '2 chronicles', 'ezra', 'nehemiah', 'esther',
    'job', 'psalm', 'psalms', 'proverbs', 'ecclesiastes', 'song of solomon', 'song of songs', 'canticles',
    'isaiah', 'jeremiah', 'lamentations', 'ezekiel', 'daniel', 'hosea', 'joel', 'amos', 'obadiah', 'jonah',
    'micah', 'nahum', 'habakkuk', 'zephaniah', 'haggai', 'zechariah', 'malachi',
    'matthew', 'mark', 'luke', 'john', 'acts', 'romans', '1 corinthians', '2 corinthians', 'galatians',
    'ephesians', 'philippians', 'colossians', '1 thessalonians', '2 thessalonians', '1 timothy', '2 timothy',
    'titus', 'philemon', 'hebrews', 'james', '1 peter', '2 peter', '1 john', '2 john', '3 john', 'jude', 'revelation',
]);

function expandInlineScriptureRefsForSpeech(text: string): string {
    return text.replace(
        /\b((?:[123]\s*)?[A-Za-z]+)\.?\s+(\d+):(\d+)(?:[-–—](\d+))?\b/g,
        (full, rawBook, ch, v1, v2) => {
            const key = rawBook.trim().toLowerCase().replace(/\s+/g, ' ');
            if (!KNOWN_BIBLE_BOOKS.has(key)) {
                return full;
            }
            const expandedBook = BOOK_ABBREV_EXPANSIONS[key] || rawBook
                .replace(/^1\s+/, 'First ')
                .replace(/^2\s+/, 'Second ')
                .replace(/^3\s+/, 'Third ');
            if (expandedBook.toLowerCase() === 'psalm' || expandedBook.toLowerCase() === 'psalms') {
                return v2
                    ? `Psalm ${ch}, verses ${v1} through ${v2}`
                    : `Psalm ${ch}, verse ${v1}`;
            }
            return v2
                ? `${expandedBook}, chapter ${ch}, verses ${v1} through ${v2}`
                : `${expandedBook}, chapter ${ch}, verse ${v1}`;
        }
    );
}

/**
 * Normalizes a text string for calm, non-butchered Biblical narration.
 * Never mutates displayed verse text — strictly used to feed the TTS engine.
 */
export function normalizeTextForBiblicalTTS(rawText: string, options: TtsNormalizeOptions = {}): string {
    if (!rawText) return '';
    const selahMode: SelahHandling = options.selahMode ?? 'pause';

    let text = rawText
        .replace(/¶/g, ' ')
        .replace(/<[HG]\d+>/gi, '')
        .replace(/\[\s*[a-z0-9]{1,3}\s*\]/gi, '')
        .replace(/\{[^}]*\}/g, '')
        .replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]+/g, '')
        // Strip clickable sermon timestamp chips & study document citation glyphs
        .replace(/⏱\s*\d{1,2}:\d{2}(?::\d{2})?/g, '')
        .replace(/(?:📄|📖|🎞|📊|🖼|📑)\s*(?:p\.\s*\d+|Ch\.\s*\d+|Slide\s*\d+|Row\s*\d+|§\s*\S+)/gi, '')
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/\s*—\s*/g, ', ')
        .replace(/\s*--\s*/g, ', ')
        .replace(/\bLORD'S\b/g, "Lord's")
        .replace(/\bLORD\b/g, 'Lord')
        .replace(/\bGOD'S\b/g, "God's")
        .replace(/\bGOD\b/g, 'God')
        .replace(/\bJEHOVAH\b/g, 'Jehovah')
        .replace(/\bKING OF KINGS\b/g, 'King of Kings')
        .replace(/\bLORD OF LORDS\b/g, 'Lord of Lords')
        .replace(/\bHOLINESS TO THE LORD\b/g, 'Holiness to the Lord')
        .replace(/\bI AM THAT I AM\b/g, 'I Am That I Am')
        .replace(/\bI AM\b/g, 'I Am')
        .replace(/\bMENE, MENE, TEKEL, UPHARSIN\b/g, 'Meenee, Meenee, Teekel, Yoofarsin');

    if (selahMode === 'skip') {
        text = text.replace(/\bSelah\.?/gi, '');
    } else if (selahMode === 'pause') {
        text = text.replace(/\s*\bSelah\.?/gi, ' ...');
    } else {
        text = text.replace(/\s*\bSelah\.?/gi, ' ... Saylah.');
    }

    if (options.expandScriptureRefs) {
        text = expandInlineScriptureRefsForSpeech(text);
    }

    const mergedMap = new Map<string, string>();
    for (const entry of BUILTIN_BIBLICAL_PRONUNCIATIONS) {
        if (entry.word && entry.spoken) {
            mergedMap.set(entry.word.toLowerCase(), entry.spoken);
        }
    }
    if (options.customPronunciations) {
        for (const entry of options.customPronunciations) {
            const w = entry.word?.trim();
            const s = entry.spoken?.trim();
            if (w && s) {
                mergedMap.set(w.toLowerCase(), s);
            }
        }
    }

    const sortedWords = Array.from(mergedMap.keys()).sort((a, b) => b.length - a.length);
    if (sortedWords.length > 0) {
        const pattern = new RegExp(`\\b(${sortedWords.map(escapeRegex).join('|')})('s)?\\b`, 'gi');
        text = text.replace(pattern, (match, baseWord, possessive) => {
            const replacement = mergedMap.get(String(baseWord).toLowerCase());
            if (!replacement) return match;
            return possessive ? `${replacement}'s` : replacement;
        });
    }

    text = text
        .replace(/\s+([,.;:!?])/g, '$1')
        .replace(/([,;:])(?=[A-Za-z])/g, '$1 ')
        .replace(/\s{2,}/g, ' ')
        .trim();

    return text;
}

export function formatChapterAnnouncement(book: string, chapter: number): string {
    const spokenBook = book
        .replace(/^1\s+/, 'First ')
        .replace(/^2\s+/, 'Second ')
        .replace(/^3\s+/, 'Third ');
    if (spokenBook === 'Psalms' || spokenBook === 'Psalm') {
        return `Psalm ${chapter}.`;
    }
    return `${spokenBook}, chapter ${chapter}.`;
}

export function prepareVerseForTTS(
    verseNumber: number,
    rawText: string,
    opts: TtsNormalizeOptions & { announceVerseNumber?: boolean } = {}
): PreparedVerseSpeech {
    const isParagraphBreak = rawText.includes('¶');
    const core = normalizeTextForBiblicalTTS(rawText, opts);
    const spokenText = opts.announceVerseNumber ? `Verse ${verseNumber}. ${core}` : core;
    const trimmed = core.trim();
    const endsSentence = /[.!?]["'”’)]*$/.test(trimmed);
    const endsColonOrSemi = /[;:]["'”’)]*$/.test(trimmed);
    const hasSelahPause = opts.selahMode !== 'skip' && /\bSelah\b/i.test(rawText);

    let pauseAfterMs = 130;
    if (hasSelahPause && opts.selahMode === 'pause') {
        pauseAfterMs = 1100;
    } else if (isParagraphBreak) {
        pauseAfterMs = 680;
    } else if (endsSentence) {
        pauseAfterMs = 380;
    } else if (endsColonOrSemi) {
        pauseAfterMs = 260;
    }

    return {
        verseNumber,
        spokenText,
        endsSentence,
        isParagraphBreak,
        pauseAfterMs,
    };
}

export function prepareSermonNoteForTTS(
    title: string,
    html: string,
    options: TtsNormalizeOptions = {}
): { segments: SpokenNoteSegment[]; totalWords: number; estimatedPreachMinutes: number } {
    const segments: SpokenNoteSegment[] = [];
    const normOpts: TtsNormalizeOptions = { ...options, expandScriptureRefs: true };

    const cleanTitle = (title || '').trim();
    if (cleanTitle) {
        const spoken = normalizeTextForBiblicalTTS(cleanTitle, normOpts);
        const wc = spoken.split(/\s+/).filter(Boolean).length;
        if (wc > 0) {
            segments.push({
                index: segments.length,
                kind: 'title',
                displayText: cleanTitle,
                spokenText: spoken.endsWith('.') ? spoken : `${spoken}.`,
                wordCount: wc,
            });
        }
    }

    if (typeof document !== 'undefined') {
        const container = document.createElement('div');
        container.innerHTML = html || '';

        // Strip inline clickable timestamp chips and document citation chips before extracting speech text
        container.querySelectorAll('[data-sermon-timestamp], [data-doc-ref]').forEach((chip) => chip.remove());

        const blocks = container.querySelectorAll('h1, h2, h3, h4, p, li, blockquote');
        const visited = new Set<Element>();

        blocks.forEach((el) => {
            if (el.closest('blockquote') && el.tagName !== 'BLOCKQUOTE') return;
            if (visited.has(el)) return;
            visited.add(el);

            const raw = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (!raw) return;

            const tag = el.tagName.toLowerCase();
            const kind: SpokenNoteSegment['kind'] =
                tag === 'blockquote'
                    ? 'scripture-quote'
                    : tag.startsWith('h')
                        ? 'heading'
                        : 'body';

            const spoken = normalizeTextForBiblicalTTS(raw, normOpts);
            const wc = spoken.split(/\s+/).filter(Boolean).length;
            if (wc === 0) return;

            segments.push({
                index: segments.length,
                kind,
                displayText: raw,
                spokenText: /[.!?]$/.test(spoken) ? spoken : `${spoken}.`,
                wordCount: wc,
            });
        });
    } else {
        const stripped = (html || '')
            .replace(/<span[^>]*data-(?:sermon-timestamp|doc-ref)[^>]*>.*?<\/span>/gi, ' ')
            .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n')
            .replace(/<[^>]+>/g, ' ')
            .split('\n')
            .map((s) => s.replace(/\s+/g, ' ').trim())
            .filter(Boolean);
        for (const line of stripped) {
            const spoken = normalizeTextForBiblicalTTS(line, normOpts);
            const wc = spoken.split(/\s+/).filter(Boolean).length;
            if (wc > 0) {
                segments.push({
                    index: segments.length,
                    kind: 'body',
                    displayText: line,
                    spokenText: spoken,
                    wordCount: wc,
                });
            }
        }
    }

    const totalWords = segments.reduce((sum, s) => sum + s.wordCount, 0);
    const estimatedPreachMinutes = Math.max(1, Math.round(totalWords / 135));

    return { segments, totalWords, estimatedPreachMinutes };
}

export const BIBLICAL_AUDITION_GAUNTLET = [
    {
        label: 'Psalm 23 (Cadence & LORD)',
        text: 'The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters.',
    },
    {
        label: 'Hard OT Names (Isaiah 8:1 & Gen 14)',
        text: 'And the LORD said unto me, Call his name Maher-shalal-hash-baz, as in the days of Chedorlaomer and Melchizedek king of Salem.',
    },
    {
        label: 'NT Names & KJV Archaisms',
        text: 'Then saith Nicodemus unto him at Gethsemane, shew us the sepulchre near Capernaum, and remember Habakkuk, Philemon, and Mephibosheth. Selah.',
    },
];
