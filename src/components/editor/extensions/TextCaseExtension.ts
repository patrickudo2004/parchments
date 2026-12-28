import { Extension } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        textCase: {
            /**
             * Transform current selection to UPPERCASE (preserving inline marks, scripture spans, and blocks)
             */
            uppercase: () => ReturnType;
            /**
             * Transform current selection to lowercase (preserving inline marks, scripture spans, and blocks)
             */
            lowercase: () => ReturnType;
            /**
             * Transform current selection to Capitalize (Title Case, preserving inline marks, scripture spans, and blocks)
             */
            capitalize: () => ReturnType;
        };
    }
}

function transformSelectionText(
    state: any,
    tr: any,
    transformer: (text: string, isWordStart: boolean) => string
) {
    const { from, to } = state.selection;
    const replacements: Array<{ start: number; end: number; next: string; marks: any }> = [];
    let prevCharEndedWord = true;

    state.doc.nodesBetween(from, to, (node: any, pos: number) => {
        if (!node.isText || !node.text) {
            if (node.isBlock || node.type.name === 'hardBreak') {
                prevCharEndedWord = true;
            }
            return;
        }
        const start = Math.max(from, pos);
        const end = Math.min(to, pos + node.text.length);
        if (end <= start) return;

        const slice = node.text.slice(start - pos, end - pos);
        const next = transformer(slice, prevCharEndedWord);
        prevCharEndedWord = /\s$/.test(slice) || slice.length === 0 ? true : /[\s—–\-(["'“‘]$/.test(slice);
        if (next !== slice) {
            replacements.push({ start, end, next, marks: node.marks });
        }
    });

    // Apply back-to-front so document positions stay valid; preserve node.marks & scripture spans!
    for (let i = replacements.length - 1; i >= 0; i--) {
        const r = replacements[i];
        const textNode = state.schema.text(r.next, r.marks);
        tr.replaceWith(r.start, r.end, textNode);
    }

    tr.setSelection(TextSelection.create(tr.doc, from, to));
}

export const TextCaseExtension = Extension.create({
    name: 'textCase',

    addCommands() {
        return {
            uppercase: () => ({ state, tr, dispatch }) => {
                if (state.selection.empty) return false;
                if (dispatch) {
                    transformSelectionText(state, tr, (text) => text.toUpperCase());
                }
                return true;
            },
            lowercase: () => ({ state, tr, dispatch }) => {
                if (state.selection.empty) return false;
                if (dispatch) {
                    transformSelectionText(state, tr, (text) => text.toLowerCase());
                }
                return true;
            },
            capitalize: () => ({ state, tr, dispatch }) => {
                if (state.selection.empty) return false;
                if (dispatch) {
                    transformSelectionText(state, tr, (text, isWordStart) => {
                        let out = '';
                        let capNext = isWordStart;
                        for (const ch of text) {
                            if (/\s|[—–\-/(["'“‘]/.test(ch)) {
                                out += ch;
                                capNext = true;
                            } else if (capNext) {
                                out += ch.toUpperCase();
                                capNext = false;
                            } else {
                                out += ch.toLowerCase();
                            }
                        }
                        return out;
                    });
                }
                return true;
            },
        };
    },
});
