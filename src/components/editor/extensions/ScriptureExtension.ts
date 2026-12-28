import { Mark, mergeAttributes, InputRule } from '@tiptap/react';
import { Plugin } from '@tiptap/pm/state';
import { parseScriptureReference, parseVerseSegments, scanScriptureReferences, SCRIPTURE_REGEX } from '@/lib/scriptureParser';
import { useUIStore } from '@/stores/uiStore';
import { useBibleStore } from '@/stores/bibleStore';

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        scripture: {
            setScripture: (attrs: { book: string; chapter: number; verse: number; verseEnd?: number | null; segments?: string | null }) => ReturnType;
            scanScriptures: () => ReturnType;
        };
    }
}

export const ScriptureExtension = Mark.create({
    name: 'scripture',

    addOptions() {
        return {
            HTMLAttributes: {
                class: 'scripture-ref text-primary font-medium cursor-pointer decoration-dotted underline underline-offset-2',
            },
        };
    },

    addAttributes() {
        return {
            book: {
                default: null,
                parseHTML: element => element.getAttribute('data-book'),
                renderHTML: attributes => {
                    if (!attributes.book) return {};
                    return { 'data-book': attributes.book };
                },
            },
            chapter: {
                default: null,
                parseHTML: element => Number(element.getAttribute('data-chapter')) || null,
                renderHTML: attributes => {
                    if (!attributes.chapter) return {};
                    return { 'data-chapter': attributes.chapter };
                },
            },
            verse: {
                default: null,
                parseHTML: element => Number(element.getAttribute('data-verse')) || null,
                renderHTML: attributes => {
                    if (!attributes.verse) return {};
                    return { 'data-verse': attributes.verse };
                },
            },
            verseEnd: {
                default: null,
                parseHTML: element => Number(element.getAttribute('data-verse-end')) || null,
                renderHTML: attributes => {
                    if (!attributes.verseEnd) return {};
                    return { 'data-verse-end': attributes.verseEnd };
                },
            },
            segments: {
                default: null,
                parseHTML: element => element.getAttribute('data-segments'),
                renderHTML: attributes => {
                    if (!attributes.segments) return {};
                    return { 'data-segments': attributes.segments };
                },
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'span[data-book]',
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        return ['span', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0];
    },

    addCommands() {
        return {
            setScripture:
                (attributes) =>
                    ({ commands }) => {
                        return commands.setMark(this.name, attributes);
                    },
            scanScriptures:
                () =>
                    ({ state, dispatch }) => {
                        const { tr, schema } = state;
                        let modified = false;

                        // Iterate through textblocks, mapping text offsets to true PM positions
                        // across <br>, timestamp, and documentRef atom nodes so marks never drift.
                        state.doc.descendants((node, pos) => {
                            if (!node.isTextblock) return;

                            let text = '';
                            const offsetMap: Array<{ start: number; end: number; docPos: number }> = [];
                            node.forEach((child, offset) => {
                                const childDocPos = pos + 1 + offset;
                                if (child.isText && child.text) {
                                    offsetMap.push({
                                        start: text.length,
                                        end: text.length + child.text.length,
                                        docPos: childDocPos,
                                    });
                                    text += child.text;
                                } else {
                                    // Non-text inline/atom nodes (hardBreak, timestamp, etc.) act as a separator
                                    // so matches don't erroneously fuse words on opposite sides of <br>.
                                    text += '\n';
                                }
                            });

                            if (!text.trim()) return;

                            const mapTextOffsetToDocPos = (idx: number, isEnd: boolean): number | null => {
                                for (const seg of offsetMap) {
                                    if (!isEnd && idx >= seg.start && idx < seg.end) {
                                        return seg.docPos + (idx - seg.start);
                                    }
                                    if (isEnd && idx > seg.start && idx <= seg.end) {
                                        return seg.docPos + (idx - seg.start);
                                    }
                                }
                                return null;
                            };

                            const matches = scanScriptureReferences(text);
                            if (matches.length === 0) return;

                            matches.forEach((match) => {
                                const from = mapTextOffsetToDocPos(match.startIndex, false);
                                const to = mapTextOffsetToDocPos(match.endIndex, true);
                                if (from === null || to === null || to <= from) return;

                                tr.removeMark(from, to, schema.marks.scripture);

                                const segmentsStr = match.ref.segments && match.ref.segments.length > 1
                                    ? match.ref.segments.map(s => s.verseEnd ? `${s.verse}-${s.verseEnd}` : `${s.verse}`).join(',')
                                    : null;

                                tr.addMark(
                                    from,
                                    to,
                                    schema.marks.scripture.create({
                                        book: match.ref.book,
                                        chapter: match.ref.chapter,
                                        verse: match.ref.verse,
                                        verseEnd: match.ref.verseEnd,
                                        segments: segmentsStr,
                                    })
                                );
                                modified = true;
                            });
                        });

                        if (modified && dispatch) {
                            dispatch(tr);
                            return true;
                        }
                        return false;
                    },
        };
    },

    addInputRules() {
        return [
            // Compound chained references typed in one go: "Gen 6:13; 7:4 " or "Gen 6:13;7:4 "
            new InputRule({
                find: new RegExp(`(${SCRIPTURE_REGEX.source})\\s*;\\s*(\\d+:[\\d\\s,–—-]+)\\s$`, 'i'),
                handler: ({ state, range, match }) => {
                    if (state.doc.rangeHasMark(range.from, range.to, state.schema.marks.scripture)) {
                        return null;
                    }
                    const fullMatch = match[0];
                    const ref1Text = match[1];
                    const continuationText = match[match.length - 1]?.trim();
                    if (!ref1Text || !continuationText) return null;

                    const parsed1 = parseScriptureReference(ref1Text);
                    if (!parsed1 || parsed1.verse === null) return null;

                    const parsed2 = parseScriptureReference(`${parsed1.book} ${continuationText}`);
                    if (!parsed2 || parsed2.verse === null) return null;

                    // Reject ambiguous lowercase 2-letter English words like "is 10:30"
                    const rawBookCheck = scanScriptureReferences(ref1Text);
                    if (rawBookCheck.length === 0) return null;

                    const ref1Index = fullMatch.indexOf(ref1Text);
                    const contIndex = fullMatch.lastIndexOf(continuationText);

                    const { tr } = state;
                    const ref1From = range.from + ref1Index;
                    const ref1To = ref1From + ref1Text.length;
                    const contFrom = range.from + contIndex;
                    const contTo = contFrom + continuationText.length;

                    // Append the triggering trailing space while preserving active marks (bold/italic/color)
                    tr.insertText(' ', range.to, range.to);

                    const seg1Str = parsed1.segments && parsed1.segments.length > 1
                        ? parsed1.segments.map(s => s.verseEnd ? `${s.verse}-${s.verseEnd}` : `${s.verse}`).join(',')
                        : null;
                    const mark1 = state.schema.marks.scripture.create({
                        book: parsed1.book,
                        chapter: parsed1.chapter,
                        verse: parsed1.verse,
                        verseEnd: parsed1.verseEnd,
                        segments: seg1Str,
                    });

                    const seg2Str = parsed2.segments && parsed2.segments.length > 1
                        ? parsed2.segments.map(s => s.verseEnd ? `${s.verse}-${s.verseEnd}` : `${s.verse}`).join(',')
                        : null;
                    const mark2 = state.schema.marks.scripture.create({
                        book: parsed2.book,
                        chapter: parsed2.chapter,
                        verse: parsed2.verse,
                        verseEnd: parsed2.verseEnd,
                        segments: seg2Str,
                    });

                    // Use addMark instead of delete+insert so bold/italic/underline/color survive!
                    tr.addMark(ref1From, ref1To, mark1);
                    tr.addMark(contFrom, contTo, mark2);
                },
            }),
            // Standard and discontinuous references: "John 3:16 ", "1 Cor 14:4, 14-15 "
            new InputRule({
                find: new RegExp(`(${SCRIPTURE_REGEX.source})\\s$`, 'i'),
                handler: ({ state, range, match }) => {
                    // Never delete across an existing scripture mark boundary (e.g., "Psalms 23:1" + " John 10:11 ")
                    if (state.doc.rangeHasMark(range.from, range.to, state.schema.marks.scripture)) {
                        return null;
                    }
                    const refText = match[1];   // e.g., "John 3:16" or "1 Cor 14:4, 14-15"

                    // Guard against lowercase English false positives ("meeting is 10:30 ")
                    if (scanScriptureReferences(refText).length === 0) return null;

                    const parsed = parseScriptureReference(refText);
                    if (!parsed || parsed.verse === null) return null;

                    const { tr } = state;
                    const segmentsStr = parsed.segments && parsed.segments.length > 1
                        ? parsed.segments.map(s => s.verseEnd ? `${s.verse}-${s.verseEnd}` : `${s.verse}`).join(',')
                        : null;

                    const refStart = range.from + match[0].indexOf(refText);
                    const refEnd = refStart + refText.length;

                    // Preserve existing inline marks (bold, italic, underline, color, highlight) via addMark
                    tr.addMark(
                        refStart,
                        refEnd,
                        state.schema.marks.scripture.create({
                            book: parsed.book,
                            chapter: parsed.chapter,
                            verse: parsed.verse,
                            verseEnd: parsed.verseEnd,
                            segments: segmentsStr,
                        })
                    );
                    // Insert trailing space with non-scripture marks inherited
                    tr.insertText(' ', refEnd, range.to);
                    tr.removeMark(refEnd, refEnd + 1, state.schema.marks.scripture);
                },
            }),
            // Chained chapter continuations after semicolon: "; 7:4 " or ";7:4 "
            new InputRule({
                find: /;\s*(\d+:[\d\s,–—-]+)\s$/,
                handler: ({ state, range, match }) => {
                    if (state.doc.rangeHasMark(range.from, range.to, state.schema.marks.scripture)) {
                        return null;
                    }
                    const continuationText = match[1]?.trim();
                    if (!continuationText) return null;

                    // Only search backward inside the CURRENT paragraph/textblock (never across paragraphs!)
                    const $from = state.doc.resolve(range.from);
                    const blockStart = $from.start();
                    const searchStart = Math.max(blockStart, range.from - 200);

                    let precedingBook: string | null = null;
                    state.doc.nodesBetween(searchStart, range.from, (node) => {
                        const scriptureMark = node.marks?.find(m => m.type.name === 'scripture');
                        if (scriptureMark?.attrs?.book) {
                            precedingBook = scriptureMark.attrs.book;
                        }
                    });

                    // If not found in a mark, inspect the raw text before the semicolon in this block
                    if (!precedingBook) {
                        const textBefore = state.doc.textBetween(searchStart, range.from);
                        const matches = scanScriptureReferences(textBefore);
                        if (matches.length > 0) {
                            precedingBook = matches[matches.length - 1].ref.book;
                        }
                    }

                    if (!precedingBook) return null;

                    const syntheticRef = `${precedingBook} ${continuationText}`;
                    const parsed = parseScriptureReference(syntheticRef);
                    if (!parsed || parsed.verse === null) return null;

                    const fullMatch = match[0];
                    const digitsOffset = fullMatch.indexOf(continuationText);
                    const markFrom = range.from + digitsOffset;
                    const markTo = markFrom + continuationText.length;

                    const { tr } = state;
                    const segmentsStr = parsed.segments && parsed.segments.length > 1
                        ? parsed.segments.map(s => s.verseEnd ? `${s.verse}-${s.verseEnd}` : `${s.verse}`).join(',')
                        : null;

                    // Preserve bold/italic/underline/color marks via addMark
                    tr.addMark(
                        markFrom,
                        markTo,
                        state.schema.marks.scripture.create({
                            book: parsed.book,
                            chapter: parsed.chapter,
                            verse: parsed.verse,
                            verseEnd: parsed.verseEnd,
                            segments: segmentsStr,
                        })
                    );
                    tr.insertText(' ', markTo, range.to);
                    tr.removeMark(markTo, markTo + 1, state.schema.marks.scripture);
                },
            }),
        ];
    },

    // Handle Click and Double Click to Open Sidebar
    addProseMirrorPlugins() {
        const openScripture = (attrs: any, event: MouseEvent) => {
            const { book, chapter, verse, verseEnd, segments } = attrs;
            event.preventDefault();
            const { openRightSidebar, isMiniMode, setMiniBiblePeekOpen } = useUIStore.getState();
            const { setBibleFocus } = useBibleStore.getState();

            setBibleFocus({
                book,
                chapter,
                verse,
                verseEnd,
                segments: segments ? parseVerseSegments(segments) : undefined,
            });
            if (isMiniMode) {
                setMiniBiblePeekOpen(true);
            } else {
                openRightSidebar('bible');
            }
        };

        return [
            new Plugin({
                props: {
                    handleClick: (view, pos, event) => {
                        // In Pulpit Mode, PulpitMode.tsx owns scripture taps (1-tap Lectern Modal on touch)
                        if (useUIStore.getState().pulpitMode) {
                            return false;
                        }

                        const isTouch = (typeof window !== 'undefined' && (
                            window.matchMedia('(hover: none), (pointer: coarse)').matches ||
                            'ontouchstart' in window
                        )) || useUIStore.getState().isMobile;

                        if (!isTouch && !event.ctrlKey && !event.metaKey) {
                            return false;
                        }

                        const { doc } = view.state;
                        const range = doc.resolve(pos);
                        const marks = range.marks();
                        const scriptureMark = marks.find(m => m.type.name === 'scripture');

                        if (scriptureMark) {
                            openScripture(scriptureMark.attrs, event);
                            return true;
                        }
                        return false;
                    },
                    handleDoubleClick: (view, pos, event) => {
                        if (useUIStore.getState().pulpitMode) {
                            return false;
                        }

                        const { doc } = view.state;
                        const range = doc.resolve(pos);

                        // Check if the clicked mark is 'scripture'
                        const marks = range.marks();
                        const scriptureMark = marks.find(m => m.type.name === 'scripture');

                        if (scriptureMark) {
                            openScripture(scriptureMark.attrs, event);
                            return true;
                        }
                        return false;
                    },
                },
            }),
        ];
    },
});
