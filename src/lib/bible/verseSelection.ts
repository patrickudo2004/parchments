import type { VerseSegment } from '@/lib/scriptureParser';

export interface VerseClickModifiers {
    shiftKey?: boolean;
    ctrlOrMetaKey?: boolean;
    touchMultiMode?: boolean;
}

export interface VerseSelectionResult {
    selectedVerses: number[];
    anchor: number | null;
}

/**
 * Deduplicates and sorts verse numbers ascending (filtering invalid <= 0 entries).
 */
export function normalizeVerseNumbers(verses: number[]): number[] {
    return Array.from(new Set(verses.filter((n) => Number.isFinite(n) && n > 0))).sort((a, b) => a - b);
}

/**
 * Applies standard desktop + touch multi-verse selection semantics:
 * - Shift+Click: contiguous range from anchor to clicked verse (inclusive)
 * - Ctrl/Cmd+Click or Touch Multi-Select mode: toggles individual verse in/out
 * - Normal Click: selects single verse (or clears if it was the only selected verse)
 */
export function applyVerseSelectionClick(
    currentSelected: number[],
    anchor: number | null,
    clickedVerse: number,
    opts: VerseClickModifiers = {}
): VerseSelectionResult {
    const { shiftKey = false, ctrlOrMetaKey = false, touchMultiMode = false } = opts;

    if (shiftKey && anchor !== null) {
        const start = Math.min(anchor, clickedVerse);
        const end = Math.max(anchor, clickedVerse);
        const range: number[] = [];
        for (let v = start; v <= end; v++) {
            range.push(v);
        }
        return { selectedVerses: range, anchor };
    }

    if (ctrlOrMetaKey || touchMultiMode) {
        const exists = currentSelected.includes(clickedVerse);
        if (exists) {
            const next = currentSelected.filter((v) => v !== clickedVerse);
            return {
                selectedVerses: next,
                anchor: next.length > 0 ? next[next.length - 1] : null
            };
        }
        const next = normalizeVerseNumbers([...currentSelected, clickedVerse]);
        return {
            selectedVerses: next,
            anchor: clickedVerse
        };
    }

    // Standard single click: clicking the sole selected verse clears selection; otherwise selects just clickedVerse
    if (currentSelected.length === 1 && currentSelected[0] === clickedVerse) {
        return { selectedVerses: [], anchor: null };
    }

    return {
        selectedVerses: [clickedVerse],
        anchor: clickedVerse
    };
}

/**
 * Extends the current selection by adding the next sequential verse available in the chapter.
 * Useful as a 1-tap "+1v" button on touch screens.
 */
export function extendSelectionByOne(currentSelected: number[], availableVerses: number[]): number[] {
    if (currentSelected.length === 0 || availableVerses.length === 0) return currentSelected;
    const sortedAvailable = normalizeVerseNumbers(availableVerses);
    const maxSelected = Math.max(...currentSelected);
    const nextVerse = sortedAvailable.find((v) => v > maxSelected);
    if (nextVerse === undefined) return currentSelected;
    return normalizeVerseNumbers([...currentSelected, nextVerse]);
}

/**
 * Groups sorted verse numbers into contiguous VerseSegments.
 * Example: [3, 5, 16, 17, 18] -> [{ verse: 3, verseEnd: null }, { verse: 5, verseEnd: null }, { verse: 16, verseEnd: 18 }]
 */
export function buildVerseSegmentsFromNumbers(verses: number[]): VerseSegment[] {
    const sorted = normalizeVerseNumbers(verses);
    if (sorted.length === 0) return [];

    const segments: VerseSegment[] = [];
    let segStart = sorted[0];
    let segEnd = sorted[0];

    for (let i = 1; i < sorted.length; i++) {
        const v = sorted[i];
        if (v === segEnd + 1) {
            segEnd = v;
        } else {
            segments.push({ verse: segStart, verseEnd: segEnd !== segStart ? segEnd : null });
            segStart = v;
            segEnd = v;
        }
    }
    segments.push({ verse: segStart, verseEnd: segEnd !== segStart ? segEnd : null });
    return segments;
}

/**
 * Formats verse numbers compactly with en-dashes and commas.
 * Example: [3, 5, 16, 17] -> "3, 5, 16–17"
 */
export function formatVerseNumbersCompact(verses: number[]): string {
    const segments = buildVerseSegmentsFromNumbers(verses);
    return segments
        .map((s) => (s.verseEnd && s.verseEnd !== s.verse ? `${s.verse}–${s.verseEnd}` : `${s.verse}`))
        .join(', ');
}

/**
 * Formats a full scripture reference from arbitrary selected verse numbers.
 * Example: ("John", 3, [3, 5, 16, 17], "BSB") -> "John 3:3, 5, 16–17 (BSB)"
 */
export function formatVerseSelectionRef(
    book: string,
    chapter: number,
    verses: number[],
    versionAbbrev?: string
): string {
    const compact = formatVerseNumbersCompact(verses);
    const base = compact ? `${book} ${chapter}:${compact}` : `${book} ${chapter}`;
    return versionAbbrev ? `${base} (${versionAbbrev.toUpperCase()})` : base;
}

/**
 * Joins selected verses as formatted HTML with clean [...] omission markers across non-contiguous gaps.
 */
export function joinSelectedVersesHtml(verses: Array<{ verse: number; text: string }>): string {
    const sorted = [...verses].sort((a, b) => a.verse - b.verse);
    let html = '';
    for (let i = 0; i < sorted.length; i++) {
        const v = sorted[i];
        if (i > 0) {
            const prev = sorted[i - 1];
            if (v.verse > prev.verse + 1) {
                html += ' <span class="opacity-60 font-sans text-xs mx-0.5">[…]</span> ';
            } else {
                html += ' ';
            }
        }
        html += `<sup class="text-[10px] opacity-60 mr-0.5">${v.verse}</sup>${v.text}`;
    }
    return html;
}

/**
 * Joins selected verses as plain text with clean [...] omission markers across non-contiguous gaps.
 */
export function joinSelectedVersesPlain(verses: Array<{ verse: number; text: string }>): string {
    const sorted = [...verses].sort((a, b) => a.verse - b.verse);
    let out = '';
    for (let i = 0; i < sorted.length; i++) {
        const v = sorted[i];
        if (i > 0) {
            const prev = sorted[i - 1];
            out += v.verse > prev.verse + 1 ? ' […] ' : ' ';
        }
        out += `${v.verse} ${v.text}`;
    }
    return out;
}
