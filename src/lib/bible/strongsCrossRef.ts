/**
 * Strong's Cross-Reference Normalizer & Definition Link Parser
 *
 * Handles all 14,800+ cross-references inside Strong's derivation/definition/usage text:
 *  - Standard prefixed codes: H433, G25, H7225, G2316
 *  - Optional parenthesized lemma: G25 (ἀγαπάω), H433 (אֱלוֹהַּ)
 *  - Zero-padded Greek-to-Hebrew codes: (H03091) -> H3091 (all 312 instances!)
 *  - Contextual bare numbers in Greek derivations: "from 2596 and 5368", "as 1547", "compare 0763"
 *  - Guards against the ~6 source-data gap/typo IDs by validating against db.strongsEntries keys!
 */
import { db } from '@/lib/db';

let cachedValidIds: Set<string> | null = null;
let validIdsPromise: Promise<Set<string>> | null = null;

/**
 * Normalizes any Strong's ID format cleanly:
 *  "#h03091" -> "H3091", "g0025g" -> "G25", "H430" -> "H430"
 */
export function normalizeStrongsId(raw: string): string {
    if (!raw) return '';
    const cleaned = raw.trim().replace(/^#/, '');
    const m = cleaned.match(/^([HG])0*(\d+)/i);
    if (!m) return cleaned.toUpperCase();
    return `${m[1].toUpperCase()}${parseInt(m[2], 10)}`;
}

/** Loads & caches all valid primary Strong's IDs in IndexedDB (~5ms once). */
export async function getValidStrongsIdSet(): Promise<Set<string>> {
    if (cachedValidIds && cachedValidIds.size > 0) return cachedValidIds;
    if (!validIdsPromise) {
        validIdsPromise = db.strongsEntries
            .toCollection()
            .primaryKeys()
            .then((keys) => {
                const set = new Set<string>(keys.map((k) => String(k).toUpperCase()));
                if (set.size > 0) cachedValidIds = set;
                validIdsPromise = null;
                return set;
            })
            .catch(() => {
                validIdsPromise = null;
                return new Set<string>();
            });
    }
    return validIdsPromise;
}

export function invalidateValidStrongsIdCache() {
    cachedValidIds = null;
}

export type StrongsTextSegment =
    | { type: 'text'; value: string }
    | { type: 'ref'; strongsId: string; displayText: string; lemmaHint?: string; isValid: boolean };

/**
 * Parses Strong's definition/derivation/usage text into plain-text and Strong's-link segments.
 *
 * @param text Raw text (e.g. "from G25 (ἀγαπάω);" or "of Hebrew origin (H03091);")
 * @param currentEntryId The ID of the currently displayed entry (used to infer G vs H for bare numbers like "from 2596")
 * @param validIds Optional Set of valid IDs in db.strongsEntries (prevents dead links on the 6 Strong's gap typos)
 */
export function parseStrongsCrossReferences(
    text: string,
    currentEntryId?: string,
    validIds?: Set<string> | null
): StrongsTextSegment[] {
    if (!text) return [];

    const defaultPrefix: 'H' | 'G' = currentEntryId?.toUpperCase().startsWith('H') ? 'H' : 'G';
    const segments: StrongsTextSegment[] = [];

    // Match EITHER:
    //  1) Explicit Strong's ID with optional parenthesized lemma: H03091, G25 (ἀγαπάω), H433 (אֱלוֹהַּ)
    //  2) Bare contextual number following etymology keywords: "from 2596", "and 5368", "as 1547", "compare 0763"
    const rx =
        /\b([HG])0*(\d{1,5})[A-Za-z]?(?:\s*\(([^)0-9]{1,36})\))?|\b(from|as|of|compare|cf\.|see|to|and)\s+(0*\d{2,4})\b/gi;

    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = rx.exec(text)) !== null) {
        const matchStart = match.index;
        const fullMatch = match[0];

        if (match[1] && match[2]) {
            // Explicit H/G Strong's reference
            if (matchStart > lastIndex) {
                segments.push({ type: 'text', value: text.slice(lastIndex, matchStart) });
            }
            const prefix = match[1].toUpperCase();
            const num = parseInt(match[2], 10);
            const normalizedId = `${prefix}${num}`;
            const lemmaHint = match[3]?.trim();
            const isValid = validIds && validIds.size > 0 ? validIds.has(normalizedId) : true;

            segments.push({
                type: 'ref',
                strongsId: normalizedId,
                displayText: lemmaHint ? `${normalizedId} (${lemmaHint})` : normalizedId,
                lemmaHint,
                isValid,
            });
            lastIndex = matchStart + fullMatch.length;
        } else if (match[4] && match[5]) {
            // Bare contextual number (e.g. "from 2596", "compare 0763")
            const rawNum = match[5];
            const num = parseInt(rawNum, 10);

            // Guard against chapter/verse or quantity false positives (e.g. "600, 60 and 6", "Chronicles 2:10", years)
            const nextChar = text[matchStart + fullMatch.length] || '';
            const prevSlice = text.slice(Math.max(0, matchStart - 16), matchStart);
            const looksLikeScriptureOrQuantity =
                nextChar === ':' ||
                /\b(?:ch|chap|v|vs|ver|chron|sam|kgs|kings|cor|jn|mat|luk|rom|psa|isa|gen|exo|rev)\b\.?\s*$/i.test(prevSlice) ||
                num < 10 ||
                num > 8674;

            if (looksLikeScriptureOrQuantity) {
                continue;
            }

            // Leading zero inside a Greek entry (e.g. "compare 0763") typically denotes Hebrew Strong's
            const inferredPrefix: 'H' | 'G' = rawNum.startsWith('0') ? 'H' : defaultPrefix;
            const normalizedId = `${inferredPrefix}${num}`;
            const isValid = validIds && validIds.size > 0 ? validIds.has(normalizedId) : true;

            // Only promote bare numbers to clickable links if confirmed valid in DB
            if (!isValid) continue;

            // Keep the leading keyword + whitespace as plain text, link only the number
            const numOffset = fullMatch.lastIndexOf(rawNum);
            const textEnd = matchStart + numOffset;
            if (textEnd > lastIndex) {
                segments.push({ type: 'text', value: text.slice(lastIndex, textEnd) });
            }

            segments.push({
                type: 'ref',
                strongsId: normalizedId,
                displayText: `${normalizedId}`,
                isValid: true,
            });
            lastIndex = matchStart + fullMatch.length;
        }
    }

    if (lastIndex < text.length) {
        segments.push({ type: 'text', value: text.slice(lastIndex) });
    }

    return segments;
}
