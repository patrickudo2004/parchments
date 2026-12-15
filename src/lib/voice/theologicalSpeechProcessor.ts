/**
 * theologicalSpeechProcessor.ts
 * Real-time offline speech post-processor for Parchments.
 *
 * Upgraded & hardened:
 * - Fixes the `"to <word>"` deletion bug (e.g. "Romans chapter 8 verse 28 to anchor your hope"
 *   now becomes "Romans 8:28 to anchor your hope", NEVER deleting "to anchor"!).
 * - Removes destructive overrides (`hermeneutic`->`hermeneutics`, `exegete`->`exegesis`,
 *   `Ruach Ha Kodesh`->`Ruach`, lowercasing sentence-initial `Sanctification`/`Justification`).
 * - Handles singular "Psalm", optional commas ("Romans 8, verse 1"), and compound numbers ("twenty three").
 * - Fixes empirical Whisper mishearings (`Habakk`/`Habakok`, `Propation`, `Sichariah`, `Kaifus`, `Gethsemani`).
 * - Strips known Whisper silence hallucinations (`[BLANK_AUDIO]`, `[inaudible]`, `(music)`, etc.).
 * - Runs overlap deduplication strictly when `isOverlapSplit` is true (never eating intentional repeats!).
 */

import { BIBLE_BOOKS } from '../bible/BibleData';

const NUMBER_WORDS: Record<string, number> = {
    zero: 0,
    one: 1, first: 1, '1st': 1,
    two: 2, second: 2, '2nd': 2,
    three: 3, third: 3, '3rd': 3,
    four: 4, fourth: 4,
    five: 5, fifth: 5,
    six: 6, sixth: 6,
    seven: 7, seventh: 7,
    eight: 8, eighth: 8,
    nine: 9, ninth: 9,
    ten: 10, tenth: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
    sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
    twenty: 20, thirty: 30, forty: 40, fifty: 50,
    sixty: 60, seventy: 70, eighty: 80, ninety: 90,
    hundred: 100,
};

const TENS_WORD = '(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)';
const UNITS_WORD = '(?:one|two|three|four|five|six|seven|eight|nine)';
const NUMBER_TOKEN = `(?:\\d+|${TENS_WORD}[\\s-]${UNITS_WORD}|[a-z0-9]+)`;

function parseWordNumber(str: string): number | null {
    if (!str) return null;
    const s = str.trim().toLowerCase();
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    if (NUMBER_WORDS[s] !== undefined) return NUMBER_WORDS[s];

    const parts = s.split(/[\s-]+/).filter(Boolean);
    if (parts.length === 2 && NUMBER_WORDS[parts[0]] !== undefined && NUMBER_WORDS[parts[1]] !== undefined) {
        return NUMBER_WORDS[parts[0]] + NUMBER_WORDS[parts[1]];
    }
    return null;
}

// Non-destructive theological spelling & Whisper mishearing corrections
const THEOLOGICAL_DICTIONARY: [RegExp, string][] = [
    // Biblical proper names & empirical Whisper/Moonshine phonetic rescues across global accents
    [/\b(?:milk\s+is\s+a\s+deck|mel\s+kisodek|melkizedek|melchisedec|melchisedek|melchizedech|melkizzedek)\b/gi, 'Melchizedek'],
    [/\b(?:have\s+a\s+cook|habba\s+cook|habbakuk|habakok|haberkuk|haberkok|habacuc|habakk)\b/gi, 'Habakkuk'],
    [/\b(?:pro\s*appreciation|propochation|propiation|propation|propitiater)\b/gi, 'propitiation'],
    [/\b(?:the\s+saloonians|the\s+salonians|thessalonians)\b/gi, 'Thessalonians'],
    [/\b(?:vesalanaka|thessalonyka|thessalonika)\b/gi, 'Thessalonica'],
    [/\b(?:colisions|colissions|colloshians)\b/gi, 'Colossians'],
    [/\b(?:eclesiastes|eclesiates)\b/gi, 'Ecclesiastes'],
    [/\b(?:deuteronomy)\b/gi, 'Deuteronomy'],
    [/\b(?:philippians)\b/gi, 'Philippians'],
    [/\b(?:galatians)\b/gi, 'Galatians'],
    [/\b(?:ephesians)\b/gi, 'Ephesians'],
    [/\b(?:corinthians)\b/gi, 'Corinthians'],
    [/\b(?:nehemiah)\b/gi, 'Nehemiah'],
    [/\b(?:zephaniah|sefaniah|zefaniah)\b/gi, 'Zephaniah'],
    [/\b(?:zechariah|zachariah|zacharia|zacheria|zecheria|zecheriah|sichariah|sicharii|sichari|sakaria|sakariah|zikaria|zikariah|zakaria|zakariah|zekaria|zekariah|zekari|setchari)\b/gi, 'Zechariah'],
    [/\b(?:such\s+are\s+a|secretary\s+of)\s+(chapter\b)/gi, 'Zechariah $1'],
    [/\b(?:malachi|malakai)\b/gi, 'Malachi'],
    [/\b(?:hosea|hosaya|hozaya)\b/gi, 'Hosea'],
    [/\b(?:philemon|fyleemon)\b/gi, 'Philemon'],
    [/\b(?:obadiah|obadaiah)\b/gi, 'Obadiah'],
    [/\b(?:haggai|hagai|haggay)\b/gi, 'Haggai'],
    [/\b(?:gethsemani|getsemani|gesimani|gesimony|guessimani|gethsemany)\b/gi, 'Gethsemane'],
    [/\b(?:kaiafus|kaifus|cayafas|caiaphas)\b/gi, 'Caiaphas'],
    [/\b(?:nebuchadnezzer|nibiu\s+cadniser|nebuchadnezzar)\b/gi, 'Nebuchadnezzar'],
    [/\b(?:zerubbuble|zerubbabel)\b/gi, 'Zerubbabel'],

    // Hebrew & Greek concepts (preserving full phrases like Ruach HaKodesh!)
    [/\b(?:yah\s*way|yahweh)\b/gi, 'Yahweh'],
    [/\b(?:ye\s*shua|yeshua)\b/gi, 'Yeshua'],
    [/\b(?:shekinah|shechinah)\b/gi, 'Shekinah'],
    [/\b(?:ruach\s+ha\s*kodesh)\b/gi, 'Ruach HaKodesh'],
    [/\b(?:septuagent|septuagint)\b/gi, 'Septuagint'],
    [/\b(?:pentateuch)\b/gi, 'Pentateuch'],
    [/\b(?:escatology)\b/gi, 'eschatology'],
    [/\b(?:soterology)\b/gi, 'soteriology'],
];

// Build regex pattern of Bible books (including singular "Psalm" alongside "Psalms")
const BOOK_NAMES = [...BIBLE_BOOKS.map((b) => b.name), 'Psalm'];
const BOOK_PATTERN = BOOK_NAMES.map((name) => {
    if (/^[123]\s+/.test(name)) {
        const num = name[0];
        const rest = name.slice(2);
        const ordinal = num === '1' ? '(?:1|1st|First)' : num === '2' ? '(?:2|2nd|Second)' : '(?:3|3rd|Third)';
        return `${ordinal}\\s+${rest}`;
    }
    return name;
}).join('|');

// Captures the full optional range phrase in group 4 so non-numeric phrases like "to anchor" are NEVER deleted!
const SCRIPTURE_SPEECH_REGEX = new RegExp(
    `\\b(${BOOK_PATTERN})\\s*,?\\s+(?:chapter\\s+)?(${NUMBER_TOKEN})(?:\\s*,?\\s*(?:verses?|v\\.?|:)\\s*(${NUMBER_TOKEN})(\\s*(?:to|through|-)\\s*(${NUMBER_TOKEN}))?)?`,
    'gi'
);

const HALLUCINATION_ONLY_PATTERNS: RegExp[] = [
    /^\[.*\]$/,
    /^\(.*\)$/,
    /^(?:thank you\.?|thank you for watching\.?|thanks for watching\.?|thanks for listening\.?|please subscribe\.?|(?:please\s+)?(?:like and\s+)?subscribe(?:\s+to\s+(?:my|our|the)\s+channel)?[.!]?|you\.?|bye\.?|okay\.?)$/i,
];

export class TheologicalSpeechProcessor {
    /**
     * Strips Whisper silence hallucinations & bracketed non-speech tokens.
     */
    static stripHallucinations(text: string): string {
        let cleaned = (text || '')
            .replace(/\[(?:BLANK_AUDIO|MUSIC|APPLAUSE|LAUGHTER|INAUDIBLE|SILENCE|NOISE)[^\]]*\]/gi, '')
            .replace(/\((?:music|applause|laughter|inaudible|silence|sighs?)\)/gi, '')
            .replace(/\s+/g, ' ')
            .trim();

        if (!cleaned) return '';
        for (const pat of HALLUCINATION_ONLY_PATTERNS) {
            if (pat.test(cleaned)) return '';
        }
        return cleaned;
    }

    /**
     * Canonical book name resolver (e.g. "First John" -> "1 John", "Psalm" -> "Psalm")
     */
    static canonicalizeBook(spokenBook: string): string {
        const trimmed = spokenBook.trim();
        if (trimmed.toLowerCase() === 'psalm') return 'Psalm';
        const replaced = trimmed
            .replace(/^(?:1st|first)\s+/i, '1 ')
            .replace(/^(?:2nd|second)\s+/i, '2 ')
            .replace(/^(?:3rd|third)\s+/i, '3 ');

        const match = BIBLE_BOOKS.find((b) => b.name.toLowerCase() === replaced.toLowerCase());
        return match ? match.name : replaced;
    }

    /**
     * Normalizes spoken Scripture citations while preserving trailing English phrases:
     * - "John chapter 3 verse 16" -> "John 3:16"
     * - "1st Corinthians chapter 13 verse 4 to 8" -> "1 Corinthians 13:4-8"
     * - "Psalm chapter twenty three verse one" -> "Psalm 23:1"
     * - "Romans chapter 8 verse 28 to anchor your hope" -> "Romans 8:28 to anchor your hope"
     */
    static normalizeScriptureReferences(text: string): string {
        return text.replace(
            SCRIPTURE_SPEECH_REGEX,
            (match, book, chRaw, vStartRaw, vEndFullPhrase, vEndRaw) => {
                const canonicalBook = this.canonicalizeBook(book);
                const chapter = parseWordNumber(chRaw);

                if (chapter === null || chapter <= 0) return match;

                if (!vStartRaw) {
                    if (/chapter/i.test(match)) {
                        return `${canonicalBook} ${chapter}`;
                    }
                    return match;
                }

                const verseStart = parseWordNumber(vStartRaw);
                if (verseStart === null || verseStart <= 0) return match;

                if (vEndRaw) {
                    const verseEnd = parseWordNumber(vEndRaw);
                    if (verseEnd !== null && verseEnd >= verseStart) {
                        return `${canonicalBook} ${chapter}:${verseStart}-${verseEnd}`;
                    }
                    // Trailing phrase was NOT a verse number (e.g. " to anchor") -> preserve it intact!
                    return `${canonicalBook} ${chapter}:${verseStart}${vEndFullPhrase || ''}`;
                }

                return `${canonicalBook} ${chapter}:${verseStart}`;
            }
        );
    }

    /**
     * Corrects common theological terms, biblical names, and proper nouns without mangling valid English words.
     */
    static normalizeTheologicalTerms(text: string): string {
        let result = text;
        for (const [pattern, replacement] of THEOLOGICAL_DICTIONARY) {
            result = result.replace(pattern, replacement);
        }
        return result;
    }

    /**
     * Deduplicates overlapping words ONLY between overlapping streaming ceiling chunks.
     */
    static deduplicateOverlap(previousText: string, newChunk: string): string {
        if (!previousText || !newChunk) return newChunk.trim();

        const prevWords = previousText.trim().split(/\s+/);
        const newWords = newChunk.trim().split(/\s+/);
        if (prevWords.length === 0 || newWords.length === 0) return newChunk.trim();

        const maxCheck = Math.min(6, prevWords.length, newWords.length);
        for (let len = maxCheck; len >= 1; len--) {
            const prevSlice = prevWords.slice(-len).join(' ').toLowerCase().replace(/[.,!?;:]/g, '');
            const newSlice = newWords.slice(0, len).join(' ').toLowerCase().replace(/[.,!?;:]/g, '');
            if (prevSlice === newSlice) {
                return newWords.slice(len).join(' ').trim();
            }
        }

        return newChunk.trim();
    }

    /**
     * Master pipeline: strips silence hallucinations, optionally deduplicates overlap,
     * normalizes theological terms and Scripture citations.
     */
    static processTranscript(
        newChunk: string,
        previousText: string = '',
        opts: { allowOverlapDedupe?: boolean } = {}
    ): string {
        const cleaned = this.stripHallucinations(newChunk);
        if (!cleaned) return '';

        let processed = opts.allowOverlapDedupe && previousText
            ? this.deduplicateOverlap(previousText, cleaned)
            : cleaned;
        if (!processed) return '';

        processed = this.normalizeTheologicalTerms(processed);
        processed = this.normalizeScriptureReferences(processed);

        return processed.replace(/\s{2,}/g, ' ').trim();
    }
}
