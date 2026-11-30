/**
 * Pure TypeScript, zero-DOM-dependency Bible XML Parser
 *
 * Works identically inside Web Workers (where DOMParser does not exist!),
 * browsers, Tauri, Capacitor Android, and Node.js test suites.
 *
 * Supported open Bible XML standards:
 *  1. Zefania XML  (<XMLBIBLE> / <BIBLEBOOK bnumber=".."> / <CHAPTER cnumber=".."> / <VERS vnumber="..">)
 *  2. OSIS XML     (<osis> / <osisText> — supports BOTH container <verse osisID="..">..</verse>
 *                   AND milestone <verse sID=".." osisID=".."/>..<verse eID=".."/> formats)
 *  3. Beblia XML   (<bible> / <testament> / <book number=".."> / <chapter number=".."> / <verse number="..">)
 *  4. OpenSong XML (<bible> / <b n="Genesis"> / <c n="1"> / <v n="1">)
 */

export interface ParsedXmlVerse {
    book: string;
    chapter: number;
    verse: number;
    text: string;
}

export interface ParsedXmlMetadata {
    format: 'zefania' | 'osis' | 'beblia' | 'opensong' | 'usfx' | 'generic-xml';
    title?: string;
    abbreviation?: string;
    language?: string;
    copyright?: string;
}

export interface ParsedXmlResult {
    verses: ParsedXmlVerse[];
    metadata: ParsedXmlMetadata;
}

export const XML_CANONICAL_BOOKS: string[] = [
    'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy',
    'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel',
    '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles',
    'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms',
    'Proverbs', 'Ecclesiastes', 'Song of Solomon',
    'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel',
    'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah',
    'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai',
    'Zechariah', 'Malachi',
    'Matthew', 'Mark', 'Luke', 'John', 'Acts',
    'Romans', '1 Corinthians', '2 Corinthians', 'Galatians',
    'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians',
    '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus',
    'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter',
    '1 John', '2 John', '3 John', 'Jude', 'Revelation'
];

const CANONICAL_LOWER: Record<string, string> = {};
for (const b of XML_CANONICAL_BOOKS) {
    CANONICAL_LOWER[b.toLowerCase()] = b;
}

/**
 * Comprehensive OSIS / USFM / common English & OpenSong book identifier map -> canonical 66-book name.
 */
const BOOK_CODE_MAP: Record<string, string> = {
    // Old Testament
    'gen': 'Genesis', 'ge': 'Genesis', 'gn': 'Genesis',
    'exod': 'Exodus', 'exo': 'Exodus', 'ex': 'Exodus',
    'lev': 'Leviticus', 'le': 'Leviticus', 'lv': 'Leviticus',
    'num': 'Numbers', 'nu': 'Numbers', 'nm': 'Numbers', 'nb': 'Numbers',
    'deut': 'Deuteronomy', 'deu': 'Deuteronomy', 'dt': 'Deuteronomy', 'de': 'Deuteronomy',
    'josh': 'Joshua', 'jos': 'Joshua', 'jsh': 'Joshua',
    'judg': 'Judges', 'jdg': 'Judges', 'jg': 'Judges',
    'ruth': 'Ruth', 'rut': 'Ruth', 'ru': 'Ruth', 'rth': 'Ruth',
    '1sam': '1 Samuel', '1sa': '1 Samuel', '1sm': '1 Samuel', 'isam': '1 Samuel', '1 sam': '1 Samuel', 'i samuel': '1 Samuel', '1st samuel': '1 Samuel',
    '2sam': '2 Samuel', '2sa': '2 Samuel', '2sm': '2 Samuel', 'iisam': '2 Samuel', '2 sam': '2 Samuel', 'ii samuel': '2 Samuel', '2nd samuel': '2 Samuel',
    '1kgs': '1 Kings', '1ki': '1 Kings', '1kg': '1 Kings', 'ikgs': '1 Kings', '1 kgs': '1 Kings', 'i kings': '1 Kings', '1st kings': '1 Kings',
    '2kgs': '2 Kings', '2ki': '2 Kings', '2kg': '2 Kings', 'iikgs': '2 Kings', '2 kgs': '2 Kings', 'ii kings': '2 Kings', '2nd kings': '2 Kings',
    '1chr': '1 Chronicles', '1ch': '1 Chronicles', 'ichr': '1 Chronicles', '1 chr': '1 Chronicles', 'i chronicles': '1 Chronicles', '1st chronicles': '1 Chronicles',
    '2chr': '2 Chronicles', '2ch': '2 Chronicles', 'iichr': '2 Chronicles', '2 chr': '2 Chronicles', 'ii chronicles': '2 Chronicles', '2nd chronicles': '2 Chronicles',
    'ezra': 'Ezra', 'ezr': 'Ezra',
    'neh': 'Nehemiah', 'ne': 'Nehemiah',
    'esth': 'Esther', 'est': 'Esther', 'es': 'Esther',
    'job': 'Job', 'jb': 'Job',
    'ps': 'Psalms', 'psa': 'Psalms', 'psalm': 'Psalms', 'psm': 'Psalms', 'pss': 'Psalms',
    'prov': 'Proverbs', 'pro': 'Proverbs', 'pr': 'Proverbs', 'prv': 'Proverbs',
    'eccl': 'Ecclesiastes', 'ecc': 'Ecclesiastes', 'ec': 'Ecclesiastes', 'qoh': 'Ecclesiastes',
    'song': 'Song of Solomon', 'sng': 'Song of Solomon', 'sos': 'Song of Solomon', 'sol': 'Song of Solomon', 'son': 'Song of Solomon',
    'song of songs': 'Song of Solomon', 'canticles': 'Song of Solomon', 'canticle of canticles': 'Song of Solomon',
    'isa': 'Isaiah', 'is': 'Isaiah',
    'jer': 'Jeremiah', 'je': 'Jeremiah', 'jr': 'Jeremiah',
    'lam': 'Lamentations', 'la': 'Lamentations',
    'ezek': 'Ezekiel', 'ezk': 'Ezekiel', 'eze': 'Ezekiel',
    'dan': 'Daniel', 'da': 'Daniel', 'dn': 'Daniel',
    'hos': 'Hosea', 'ho': 'Hosea',
    'joel': 'Joel', 'jol': 'Joel', 'joe': 'Joel', 'jl': 'Joel',
    'amos': 'Amos', 'amo': 'Amos', 'am': 'Amos',
    'obad': 'Obadiah', 'oba': 'Obadiah', 'ob': 'Obadiah',
    'jonah': 'Jonah', 'jon': 'Jonah', 'jnh': 'Jonah',
    'mic': 'Micah', 'mi': 'Micah',
    'nah': 'Nahum', 'nam': 'Nahum', 'na': 'Nahum',
    'hab': 'Habakkuk', 'hb': 'Habakkuk',
    'zeph': 'Zephaniah', 'zep': 'Zephaniah', 'zp': 'Zephaniah',
    'hag': 'Haggai', 'hg': 'Haggai',
    'zech': 'Zechariah', 'zec': 'Zechariah', 'zc': 'Zechariah',
    'mal': 'Malachi', 'ml': 'Malachi',
    // New Testament
    'matt': 'Matthew', 'mat': 'Matthew', 'mt': 'Matthew',
    'mark': 'Mark', 'mrk': 'Mark', 'mk': 'Mark', 'mar': 'Mark',
    'luke': 'Luke', 'luk': 'Luke', 'lk': 'Luke',
    'john': 'John', 'jhn': 'John', 'jn': 'John', 'joh': 'John',
    'acts': 'Acts', 'act': 'Acts', 'ac': 'Acts', 'acts of the apostles': 'Acts',
    'rom': 'Romans', 'ro': 'Romans', 'rm': 'Romans',
    '1cor': '1 Corinthians', '1co': '1 Corinthians', 'icor': '1 Corinthians', '1 cor': '1 Corinthians', 'i corinthians': '1 Corinthians', '1st corinthians': '1 Corinthians',
    '2cor': '2 Corinthians', '2co': '2 Corinthians', 'iicor': '2 Corinthians', '2 cor': '2 Corinthians', 'ii corinthians': '2 Corinthians', '2nd corinthians': '2 Corinthians',
    'gal': 'Galatians', 'ga': 'Galatians',
    'eph': 'Ephesians', 'ep': 'Ephesians',
    'phil': 'Philippians', 'php': 'Philippians', 'phi': 'Philippians', 'pp': 'Philippians',
    'col': 'Colossians', 'co': 'Colossians',
    '1thess': '1 Thessalonians', '1th': '1 Thessalonians', '1thes': '1 Thessalonians', '1 thess': '1 Thessalonians', 'i thessalonians': '1 Thessalonians', '1st thessalonians': '1 Thessalonians',
    '2thess': '2 Thessalonians', '2th': '2 Thessalonians', '2thes': '2 Thessalonians', '2 thess': '2 Thessalonians', 'ii thessalonians': '2 Thessalonians', '2nd thessalonians': '2 Thessalonians',
    '1tim': '1 Timothy', '1ti': '1 Timothy', '1tm': '1 Timothy', '1 tim': '1 Timothy', 'i timothy': '1 Timothy', '1st timothy': '1 Timothy',
    '2tim': '2 Timothy', '2ti': '2 Timothy', '2tm': '2 Timothy', '2 tim': '2 Timothy', 'ii timothy': '2 Timothy', '2nd timothy': '2 Timothy',
    'titus': 'Titus', 'tit': 'Titus', 'ti': 'Titus',
    'phlm': 'Philemon', 'phm': 'Philemon', 'pm': 'Philemon', 'philem': 'Philemon',
    'heb': 'Hebrews', 'he': 'Hebrews',
    'jas': 'James', 'jam': 'James', 'jm': 'James', 'jas.': 'James',
    '1pet': '1 Peter', '1pe': '1 Peter', '1pt': '1 Peter', '1 pet': '1 Peter', 'i peter': '1 Peter', '1st peter': '1 Peter',
    '2pet': '2 Peter', '2pe': '2 Peter', '2pt': '2 Peter', '2 pet': '2 Peter', 'ii peter': '2 Peter', '2nd peter': '2 Peter',
    '1john': '1 John', '1jn': '1 John', '1jo': '1 John', '1 john': '1 John', 'i john': '1 John', '1st john': '1 John',
    '2john': '2 John', '2jn': '2 John', '2jo': '2 John', '2 john': '2 John', 'ii john': '2 John', '2nd john': '2 John',
    '3john': '3 John', '3jn': '3 John', '3jo': '3 John', '3 john': '3 John', 'iii john': '3 John', '3rd john': '3 John',
    'jude': 'Jude', 'jud': 'Jude', 'jud.': 'Jude', 'jde': 'Jude', 'jd': 'Jude',
    'rev': 'Revelation', 're': 'Revelation', 'rv': 'Revelation', 'revelations': 'Revelation', 'apocalypse': 'Revelation', 'revelation of john': 'Revelation',
};

export function decodeXmlEntities(input: string): string {
    if (!input || !input.includes('&')) return input;
    return input
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
            const cp = parseInt(hex, 16);
            return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
        })
        .replace(/&#(\d+);/g, (_, dec) => {
            const cp = parseInt(dec, 10);
            return Number.isFinite(cp) ? String.fromCodePoint(cp) : '';
        })
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/&mdash;/g, '—')
        .replace(/&ndash;/g, '–')
        .replace(/&lsquo;/g, '‘')
        .replace(/&rsquo;/g, '’')
        .replace(/&ldquo;/g, '“')
        .replace(/&rdquo;/g, '”');
}

export function resolveXmlBookName(
    rawName?: string | null,
    rawNumber?: string | number | null,
    testamentHint?: 'old' | 'new' | null
): string | null {
    // 1. Numeric book index (1..66) is the most reliable cross-language identifier (works for Spanish, German, Swahili, etc.)
    if (rawNumber !== undefined && rawNumber !== null && String(rawNumber).trim() !== '') {
        const num = parseInt(String(rawNumber).trim(), 10);
        if (!Number.isNaN(num)) {
            if (testamentHint === 'new' && num >= 1 && num <= 27) {
                return XML_CANONICAL_BOOKS[39 + num - 1] || null;
            }
            if (num >= 1 && num <= 66) {
                return XML_CANONICAL_BOOKS[num - 1] || null;
            }
        }
    }

    // 2. String book name / OSIS ID / abbreviation lookup
    if (!rawName) return null;
    const cleaned = decodeXmlEntities(String(rawName))
        .replace(/\s+/g, ' ')
        .trim();
    if (!cleaned) return null;

    const lower = cleaned.toLowerCase();
    if (CANONICAL_LOWER[lower]) return CANONICAL_LOWER[lower];
    if (BOOK_CODE_MAP[lower]) return BOOK_CODE_MAP[lower];

    // Strip punctuation / spaces (e.g. "1. Mose" or "1_Cor")
    const compact = lower.replace(/[.\-_]/g, ' ').replace(/\s+/g, ' ').trim();
    if (CANONICAL_LOWER[compact]) return CANONICAL_LOWER[compact];
    if (BOOK_CODE_MAP[compact]) return BOOK_CODE_MAP[compact];

    const noSpace = compact.replace(/\s+/g, '');
    if (BOOK_CODE_MAP[noSpace]) return BOOK_CODE_MAP[noSpace];

    // Prefix match for standard English names (e.g. "Genesis (Old Testament)")
    for (const book of XML_CANONICAL_BOOKS) {
        if (compact === book.toLowerCase() || compact.startsWith(`${book.toLowerCase()} `)) {
            return book;
        }
    }

    return null;
}

/**
 * Extracts key/value attributes from an XML opening tag's attribute string (case-insensitive keys).
 */
function parseXmlAttributes(attrStr: string): Record<string, string> {
    const attrs: Record<string, string> = {};
    if (!attrStr) return attrs;
    const re = /([A-Za-z_][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(attrStr)) !== null) {
        const key = m[1].toLowerCase();
        const val = m[2] !== undefined ? m[2] : (m[3] || '');
        attrs[key] = decodeXmlEntities(val.trim());
    }
    return attrs;
}

/**
 * Cleans inline markup from verse inner XML (strips footnotes, cross-references, captions, titles;
 * preserves Words of Jesus, italics, Strong's word wrappers, divine name, etc.).
 */
function cleanVerseInnerXml(innerXml: string): string {
    if (!innerXml) return '';
    let text = innerXml;

    // Remove XML comments
    text = text.replace(/<!--[\s\S]*?-->/g, '');

    // Strip non-scripture sub-elements (footnotes, xrefs, captions, prologues, study titles)
    // Run twice to catch one level of nesting cleanly
    const stripBlockRe = /<(note|xref|prolog|caption|title|reference|rdg|catchword|index|figure)\b[^>]*>[\s\S]*?<\/\1>/gi;
    text = text.replace(stripBlockRe, ' ');
    text = text.replace(stripBlockRe, ' ');

    // Remove self-closing note/milestone tags; convert <br/> / <lb/> to spaces
    text = text.replace(/<(br|lb)\b[^>]*\/?>/gi, ' ');
    text = text.replace(/<[^>]+>/g, '');

    // Decode XML entities and normalize whitespace
    text = decodeXmlEntities(text)
        .replace(/\r?\n+/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/\s+([,.;:!?])/g, '$1')
        .trim();

    return text;
}

/**
 * Extracts first inner text of a given tag name inside a metadata header block.
 */
function extractHeaderTag(block: string, tagName: string): string | undefined {
    const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
    const m = block.match(re);
    if (!m) return undefined;
    const cleaned = decodeXmlEntities(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    return cleaned || undefined;
}

/**
 * Lightweight metadata extractor (can be called quickly on the first ~16KB of an XML file
 * before sending the full string to the worker, or inside the worker for zipped XMLs).
 */
export function extractXmlMetadata(xmlText: string): ParsedXmlMetadata {
    const head = xmlText.slice(0, 20000).replace(/^\uFEFF/, '');

    // 1. Zefania XML
    const zefRoot = head.match(/<xmlbible\b([^>]*)>/i);
    if (zefRoot || /<biblebook\b/i.test(head)) {
        const rootAttrs = parseXmlAttributes(zefRoot?.[1] || '');
        const infoMatch = head.match(/<information\b[^>]*>([\s\S]*?)<\/information>/i);
        const infoBlock = infoMatch ? infoMatch[1] : '';
        const title = extractHeaderTag(infoBlock, 'title') || rootAttrs['biblename'];
        const identifier = extractHeaderTag(infoBlock, 'identifier');
        const language = extractHeaderTag(infoBlock, 'language');
        const rights = extractHeaderTag(infoBlock, 'rights') || extractHeaderTag(infoBlock, 'publisher');
        return {
            format: 'zefania',
            title,
            abbreviation: identifier ? identifier.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) : undefined,
            language,
            copyright: rights,
        };
    }

    // 2. OSIS XML
    const osisTextMatch = head.match(/<osistext\b([^>]*)>/i);
    if (osisTextMatch || /<osis\b/i.test(head)) {
        const rootAttrs = parseXmlAttributes(osisTextMatch?.[1] || '');
        const headerMatch = head.match(/<header\b[^>]*>([\s\S]*?)<\/header>/i);
        const headerBlock = headerMatch ? headerMatch[1] : '';
        const title = extractHeaderTag(headerBlock, 'title') || rootAttrs['osisidwork'];
        const rawIdent = rootAttrs['osisidwork'] || extractHeaderTag(headerBlock, 'identifier') || '';
        // OSIS work IDs are often dot-delimited like "Bible.en.KJV" -> use last segment ("KJV")
        const shortIdent = rawIdent.includes('.') ? rawIdent.split('.').pop() || rawIdent : rawIdent;
        const language = rootAttrs['xml:lang'] || rootAttrs['lang'] || extractHeaderTag(headerBlock, 'language');
        const rights = extractHeaderTag(headerBlock, 'rights');
        return {
            format: 'osis',
            title,
            abbreviation: shortIdent ? shortIdent.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) : undefined,
            language,
            copyright: rights,
        };
    }

    // 2b. USFX XML (eBible.org open XML format: <usfx><book id="GEN"><c id="1"/><v id="1"/>...<ve/>)
    if (/<usfx\b/i.test(head)) {
        const langMatch = head.match(/<languageCode\b[^>]*>([^<]+)<\/languageCode>/i);
        const title = extractHeaderTag(head, 'h') || extractHeaderTag(head, 'toc2') || extractHeaderTag(head, 'toc1');
        return {
            format: 'usfx',
            title,
            language: langMatch ? langMatch[1].trim().toLowerCase() : undefined,
        };
    }

    // 3. Beblia / OpenSong XML (<bible ...>)
    const bibleRoot = head.match(/<bible\b([^>]*)>/i);
    if (bibleRoot) {
        const rootAttrs = parseXmlAttributes(bibleRoot[1]);
        const isOpenSong = /<b\s+n=/i.test(head) && /<c\s+n=/i.test(head);
        const title = rootAttrs['translation'] || rootAttrs['name'] || rootAttrs['title'];
        const abbrev = rootAttrs['abbreviation'] || rootAttrs['abbr'] || rootAttrs['id'];
        const copyright = rootAttrs['copyright'] || rootAttrs['rights'] || rootAttrs['status'];
        const language = rootAttrs['language'] || rootAttrs['lang'];
        return {
            format: isOpenSong ? 'opensong' : 'beblia',
            title,
            abbreviation: abbrev ? abbrev.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) : undefined,
            language,
            copyright,
        };
    }

    return { format: 'generic-xml' };
}

/**
 * Parses an OSIS osisID or sID token like "John.3.16" or "1Cor.13.4 1Cor.13.5" -> { book, chapter, verse }.
 */
function parseOsisRefId(rawId?: string): { book: string | null; chapter: number | null; verse: number | null } {
    if (!rawId) return { book: null, chapter: null, verse: null };
    const firstToken = rawId.trim().split(/[\s!]/)[0];
    const parts = firstToken.split('.');
    const book = resolveXmlBookName(parts[0], null);
    const chapter = parts[1] ? parseInt(parts[1], 10) : null;
    const verse = parts[2] ? parseInt(parts[2], 10) : null;
    return {
        book,
        chapter: chapter && !Number.isNaN(chapter) ? chapter : null,
        verse: verse && !Number.isNaN(verse) ? verse : null,
    };
}

/**
 * High-speed single-pass streaming XML tokenizer for Zefania, Beblia, OpenSong & OSIS XML.
 * Handles 31,000+ verses in < 150ms without constructing a full DOM tree in memory.
 */
export function parseBibleXml(rawXml: string): ParsedXmlResult {
    const cleanedXml = String(rawXml || '')
        .replace(/^\uFEFF/, '')
        .replace(/<!--[\s\S]*?-->/g, '');

    const metadata = extractXmlMetadata(cleanedXml);
    const verses: ParsedXmlVerse[] = [];

    // Context state tracked as we scan XML tags in document order
    let currentTestament: 'old' | 'new' | null = null;
    let currentBook: string | null = null;
    let currentChapter = 0;

    // Active verse capture buffer (supports both container <verse>..</verse> and OSIS milestone <verse sID=".."/>..<verse eID=".."/>)
    let activeVerse: {
        book: string;
        chapter: number;
        verse: number;
        mode: 'container' | 'milestone';
        tagName: string;
        milestoneId?: string;
        contentStartIdx: number;
    } | null = null;

    const flushActiveVerse = (endIdx: number) => {
        if (!activeVerse) return;
        const rawInner = cleanedXml.slice(activeVerse.contentStartIdx, endIdx);
        const plain = cleanVerseInnerXml(rawInner);
        if (plain && activeVerse.book && activeVerse.chapter > 0 && activeVerse.verse > 0) {
            verses.push({
                book: activeVerse.book,
                chapter: activeVerse.chapter,
                verse: activeVerse.verse,
                text: plain,
            });
        }
        activeVerse = null;
    };

    // Single-pass tag scanner matching opening, closing, and self-closing XML tags
    const tagRe = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[^<>]*?)?)(\/?)>/g;
    let match: RegExpExecArray | null;

    while ((match = tagRe.exec(cleanedXml)) !== null) {
        const isClosing = match[1] === '/';
        const tagLower = match[2].toLowerCase();
        const attrRaw = match[3] || '';
        const isSelfClosing = match[4] === '/';
        const tagStart = match.index;
        const tagEnd = tagRe.lastIndex;

        // ── 1. Handle closing of an active container verse ──
        if (activeVerse && activeVerse.mode === 'container') {
            if (isClosing && tagLower === activeVerse.tagName) {
                flushActiveVerse(tagStart);
                continue;
            }
            // Ignore inner inline tags inside container verse (cleaned later by cleanVerseInnerXml)
            continue;
        }

        // ── 2. Handle OSIS & USFX milestone verse closing (<verse eID="..."/>, <ve/>, </chapter>, <chapter eID="..."/>, </div ...>, or next verse) ──
        if (activeVerse && activeVerse.mode === 'milestone') {
            if (tagLower === 've') {
                flushActiveVerse(tagStart);
                continue;
            }
            if (tagLower === 'verse' || (tagLower === 'v' && activeVerse.tagName === 'v')) {
                const attrs = parseXmlAttributes(attrRaw);
                if (attrs['eid'] || isClosing) {
                    flushActiveVerse(tagStart);
                    continue;
                }
                if (attrs['sid'] || attrs['osisid'] || attrs['n'] || attrs['id']) {
                    // Implicitly flush previous milestone verse before starting the next
                    flushActiveVerse(tagStart);
                    // Fall through to start new verse below
                } else {
                    continue;
                }
            } else if (
                (isClosing && (tagLower === 'chapter' || tagLower === 'div' || tagLower === 'book')) ||
                (tagLower === 'chapter' && /\beid\s*=/i.test(attrRaw)) ||
                (tagLower === 'chapter' && !isClosing) ||
                (tagLower === 'c' && !isClosing && /\bid\s*=/i.test(attrRaw))
            ) {
                flushActiveVerse(tagStart);
                // Fall through so new <chapter> / </div> / <c> updates context below
            } else {
                // Inline tag inside milestone verse text (e.g. <w>, <q>, <note>, <divineName>)
                continue;
            }
        }

        // ── 3. Testament container (<testament name="Old" | "New">) ──
        if (tagLower === 'testament') {
            if (isClosing) {
                currentTestament = null;
            } else {
                const attrs = parseXmlAttributes(attrRaw);
                const tName = (attrs['name'] || attrs['id'] || '').toLowerCase();
                if (tName.includes('new') || tName === 'nt' || tName === '2') {
                    currentTestament = 'new';
                } else if (tName.includes('old') || tName === 'ot' || tName === '1') {
                    currentTestament = 'old';
                }
            }
            continue;
        }

        // ── 4. Book containers ──
        // Zefania: <BIBLEBOOK bnumber="43" bname="John">
        // Beblia:  <book number="43" name="John">
        // OpenSong: <b n="John">
        // OSIS:    <div type="book" osisID="John">
        if (tagLower === 'biblebook' || tagLower === 'book' || tagLower === 'b') {
            if (isClosing) {
                if (tagLower !== 'b' || metadata.format === 'opensong') {
                    currentBook = null;
                    currentChapter = 0;
                }
            } else if (!isSelfClosing) {
                const attrs = parseXmlAttributes(attrRaw);
                const rawId = attrs['id'];
                const numericId = rawId && /^\d+$/.test(rawId) ? rawId : undefined;
                const stringId = rawId && !/^\d+$/.test(rawId) ? rawId : undefined;
                const bookNum = attrs['bnumber'] || attrs['number'] || attrs['num'] || numericId;
                const bookLabel = attrs['bname'] || attrs['bsname'] || attrs['name'] || attrs['n'] || attrs['title'] || attrs['osisid'] || stringId;
                // Guard bare HTML <b> tags (no book attributes) from clobbering currentBook
                if (tagLower === 'b' && !bookNum && !bookLabel) {
                    continue;
                }
                const resolved = resolveXmlBookName(bookLabel, bookNum, currentTestament);
                currentBook = resolved;
                currentChapter = 0;
            }
            continue;
        }

        if (tagLower === 'div' && !isClosing) {
            const attrs = parseXmlAttributes(attrRaw);
            const divType = (attrs['type'] || '').toLowerCase();
            if (divType === 'book') {
                // Always update currentBook even if null (e.g. Apocrypha books like Tobit/Wisdom must clear Malachi!)
                currentBook = resolveXmlBookName(attrs['osisid'] || attrs['title'] || attrs['name'], null);
                currentChapter = 0;
            } else if (attrs['osisid']) {
                const resolved = resolveXmlBookName(attrs['osisid'], null);
                if (resolved) {
                    currentBook = resolved;
                    currentChapter = 0;
                }
            }
            continue;
        }

        // ── 5. Chapter containers & OSIS/USFX milestone chapters ──
        // Zefania: <CHAPTER cnumber="3">
        // Beblia:  <chapter number="3">
        // OpenSong: <c n="3">
        // USFX:    <c id="3"/>
        // OSIS:    <chapter osisID="John.3" sID="John.3"/> OR <chapter osisRef="Zech.9" sID="Zech.9..." n="9"/>
        if (tagLower === 'chapter' || tagLower === 'c') {
            if (isClosing) {
                currentChapter = 0;
            } else {
                const attrs = parseXmlAttributes(attrRaw);
                if (attrs['eid']) {
                    currentChapter = 0;
                    continue;
                }
                const osisChToken = attrs['osisid'] || attrs['osisref'] || attrs['sid'];
                if (osisChToken && osisChToken.includes('.')) {
                    const parsed = parseOsisRefId(osisChToken);
                    // Explicit OSIS chapter reference overrides currentBook (clears if non-66 book like Tob.1)
                    currentBook = parsed.book;
                    currentChapter = parsed.chapter || 0;
                } else {
                    const rawCh = attrs['cnumber'] || attrs['number'] || attrs['n'] || attrs['num'] || attrs['id'];
                    const chNum = rawCh ? parseInt(rawCh, 10) : NaN;
                    if (!Number.isNaN(chNum) && chNum > 0) {
                        currentChapter = chNum;
                    }
                }
            }
            continue;
        }

        // ── 6. Verse elements ──
        // Zefania: <VERS vnumber="16">...</VERS>
        // Beblia / OSIS: <verse number="16">...</verse> OR <verse osisID="John.3.16">...</verse> OR <verse sID="John.3.16" osisID="John.3.16"/>...<verse eID="John.3.16"/>
        // OpenSong: <v n="16">...</v>
        // USFX:    <v id="16"/>...<ve/>
        if ((tagLower === 'vers' || tagLower === 'verse' || tagLower === 'v') && !isClosing) {
            const attrs = parseXmlAttributes(attrRaw);
            if (attrs['eid']) continue; // Standalone end milestone without active verse

            let vBook = currentBook;
            let vChapter = currentChapter;
            let vNum = 0;

            if (attrs['osisid'] || attrs['sid']) {
                const parsed = parseOsisRefId(attrs['osisid'] || attrs['sid']);
                // Do not fall back to a stale previous canonical book when osisID names a non-66 book (e.g. Tob.1.1)
                vBook = parsed.book;
                if (parsed.chapter) vChapter = parsed.chapter;
                if (parsed.verse) vNum = parsed.verse;
            }

            if (!vNum) {
                const rawV = attrs['vnumber'] || attrs['number'] || attrs['n'] || attrs['num'] || attrs['id'];
                if (rawV) {
                    const parsedNum = parseInt(rawV, 10);
                    if (!Number.isNaN(parsedNum) && parsedNum > 0) vNum = parsedNum;
                }
            }

            if (!vBook || vChapter <= 0 || vNum <= 0) {
                continue;
            }

            if (isSelfClosing) {
                // OSIS milestone start (<verse sID="John.3.16" osisID="John.3.16"/>) or USFX milestone (<v id="16"/>)
                if (attrs['sid'] || (tagLower === 'verse' && attrs['osisid']) || (tagLower === 'v' && attrs['id'])) {
                    activeVerse = {
                        book: vBook,
                        chapter: vChapter,
                        verse: vNum,
                        mode: 'milestone',
                        tagName: tagLower,
                        milestoneId: attrs['sid'] || attrs['osisid'] || attrs['id'],
                        contentStartIdx: tagEnd,
                    };
                }
                // Otherwise self-closing empty Zefania/Beblia verse like <VERS vnumber="21"/> -> skip cleanly
            } else {
                activeVerse = {
                    book: vBook,
                    chapter: vChapter,
                    verse: vNum,
                    mode: 'container',
                    tagName: tagLower,
                    contentStartIdx: tagEnd,
                };
            }
        }
    }

    // Flush any unclosed trailing milestone verse at EOF
    if (activeVerse && activeVerse.mode === 'milestone') {
        flushActiveVerse(cleanedXml.length);
    }

    return { verses, metadata };
}
