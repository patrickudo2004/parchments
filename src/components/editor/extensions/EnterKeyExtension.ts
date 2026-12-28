import { Extension } from '@tiptap/core';

/**
 * Custom Enter & Tab/Outlining Keyboard Handler
 *
 * - Ensures Tab / Shift-Tab indent and outdent bullet lists, ordered lists, and task lists smoothly
 *   instead of jumping browser focus out of the editor.
 * - Outside lists, Tab inserts clean indentation spaces without escaping the document.
 * - Preserves safe cursor positioning on Enter during both local and collaborative editing.
 */
export const EnterKeyExtension = Extension.create({
    name: 'enterKeyHandler',

    addKeyboardShortcuts() {
        return {
            Tab: ({ editor }) => {
                // 0. Inside table -> yield to TipTap's Table shortcut (goToNextCell / addRowAfter)
                if (editor.isActive('table')) {
                    return false;
                }

                // 1. Inside task list item -> sink nested task item
                if (editor.isActive('taskItem')) {
                    if (editor.can().sinkListItem('taskItem')) {
                        return editor.chain().focus().sinkListItem('taskItem').run();
                    }
                    return true; // Prevent focus escape even at max depth
                }

                // 2. Inside bullet/ordered list item -> sink nested list item
                if (editor.isActive('listItem')) {
                    if (editor.can().sinkListItem('listItem')) {
                        return editor.chain().focus().sinkListItem('listItem').run();
                    }
                    return true; // Prevent browser focus escape on first item in list
                }

                // 3. Inside code block -> insert 4 normal ASCII spaces (never non-breaking spaces)
                if (editor.isActive('codeBlock')) {
                    return editor.chain().focus().insertContent('    ').run();
                }

                // 4. Regular paragraph / heading / blockquote -> insert 4-space tab indent
                return editor.chain().focus().insertContent('\u00A0\u00A0\u00A0\u00A0').run();
            },

            'Shift-Tab': ({ editor }) => {
                // 0. Inside table -> yield to TipTap's Table shortcut (goToPreviousCell)
                if (editor.isActive('table')) {
                    return false;
                }

                // 1. Inside task list item -> lift task item
                if (editor.isActive('taskItem')) {
                    if (editor.can().liftListItem('taskItem')) {
                        return editor.chain().focus().liftListItem('taskItem').run();
                    }
                    return true;
                }

                // 2. Inside bullet/ordered list item -> lift list item
                if (editor.isActive('listItem')) {
                    if (editor.can().liftListItem('listItem')) {
                        return editor.chain().focus().liftListItem('listItem').run();
                    }
                    return true;
                }

                // 3. Inside code block -> remove up to 4 ASCII spaces at the start of the current line
                if (editor.isActive('codeBlock')) {
                    const { $from, empty } = editor.state.selection;
                    if (empty && $from.parentOffset > 0) {
                        const textBefore = $from.parent.textBetween(0, $from.parentOffset);
                        const lastNl = textBefore.lastIndexOf('\n');
                        const lineStartText = textBefore.slice(lastNl + 1);
                        const match = lineStartText.match(/^( {1,4}|\t)/);
                        if (match) {
                            const lineStartPos = $from.start() + lastNl + 1;
                            return editor
                                .chain()
                                .focus()
                                .deleteRange({ from: lineStartPos, to: lineStartPos + match[1].length })
                                .run();
                        }
                    }
                    return true;
                }

                // 4. Regular paragraph/heading/blockquote -> only outdent LEADING whitespace at paragraph start
                // (never eat normal spaces between words mid-sentence!)
                const { state } = editor;
                const { $from, empty } = state.selection;
                if (empty) {
                    const fullText = $from.parent.textBetween(0, $from.parent.content.size);
                    const leadingMatch = fullText.match(/^([\u00A0 ]{1,4})/);
                    if (leadingMatch) {
                        const startPos = $from.start();
                        return editor
                            .chain()
                            .focus()
                            .deleteRange({ from: startPos, to: startPos + leadingMatch[1].length })
                            .run();
                    }
                }
                return true;
            },

            Backspace: ({ editor }) => {
                // Word-style heading downgrade: first Backspace at start of H1–H6 turns it into a normal Paragraph
                // instead of merging it straight into the previous paragraph (or leaving it stuck as H1).
                const { $from, empty } = editor.state.selection;
                if (empty && $from.parentOffset === 0 && $from.parent.type.name === 'heading') {
                    return editor.commands.setParagraph();
                }
                return false;
            },

            Enter: ({ editor }) => {
                const { selection } = editor.state;
                if (!selection || selection.from === null || selection.to === null) {
                    return false;
                }
                return false;
            },

            'Shift-Enter': () => {
                return false;
            },
        };
    },

    priority: 1000,
});
