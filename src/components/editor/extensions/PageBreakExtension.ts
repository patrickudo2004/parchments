import { Node, mergeAttributes } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        pageBreak: {
            /**
             * Insert a manual page break honored across Editor, Print (Ctrl+P), PDF, DOCX, and Markdown
             */
            setPageBreak: () => ReturnType;
        };
    }
}

export const PageBreakExtension = Node.create({
    name: 'pageBreak',
    group: 'block',
    atom: true,
    selectable: true,
    draggable: true,

    parseHTML() {
        return [
            { tag: 'div[data-type="page-break"]' },
            { tag: 'div.page-break' },
            { tag: 'div.page-break-before' },
            { tag: 'div.page-break-after' },
            { tag: 'div.html2pdf__page-break' },
            {
                tag: 'div[style]',
                getAttrs: (el) => {
                    const style = (el as HTMLElement).getAttribute('style') || '';
                    return /page-break-(?:before|after)\s*:\s*always|break-(?:before|after)\s*:\s*page/i.test(style)
                        ? {}
                        : false;
                },
            },
        ];
    },

    renderHTML({ HTMLAttributes }) {
        return [
            'div',
            mergeAttributes(HTMLAttributes, {
                'data-type': 'page-break',
                class: 'page-break',
                style: 'page-break-after: always',
                contenteditable: 'false',
            }),
        ];
    },

    addCommands() {
        return {
            setPageBreak:
                () =>
                ({ state, tr, dispatch }) => {
                    const pageBreakNode = this.type.create();
                    const paragraphNode = state.schema.nodes.paragraph?.create();
                    const { $to } = state.selection;
                    const needsTrailingParagraph = Boolean(
                        paragraphNode && (!$to.nodeAfter || $to.nodeAfter.type.name === 'pageBreak')
                    );

                    if (dispatch) {
                        const insertPos = state.selection.to;
                        const content = needsTrailingParagraph && paragraphNode
                            ? [pageBreakNode, paragraphNode]
                            : [pageBreakNode];
                        // Split block cleanly if inserting mid-paragraph
                        if ($to.parent.isTextblock && $to.parentOffset > 0 && $to.parentOffset < $to.parent.content.size) {
                            tr.split($to.pos);
                            const afterSplit = tr.mapping.map(insertPos, 1);
                            tr.insert(afterSplit, content);
                            const cursorTarget = Math.min(afterSplit + pageBreakNode.nodeSize + 1, tr.doc.content.size);
                            tr.setSelection(TextSelection.near(tr.doc.resolve(cursorTarget)));
                        } else {
                            tr.replaceSelectionWith(pageBreakNode, false);
                            const afterPos = tr.selection.to;
                            if (needsTrailingParagraph && paragraphNode) {
                                tr.insert(afterPos, paragraphNode);
                                tr.setSelection(TextSelection.near(tr.doc.resolve(Math.min(afterPos + 1, tr.doc.content.size))));
                            }
                        }
                        tr.scrollIntoView();
                        dispatch(tr);
                    }
                    return true;
                },
        };
    },

    addKeyboardShortcuts() {
        return {
            'Mod-Enter': () => {
                if (this.editor.isActive('codeBlock')) return false;
                return this.editor.commands.setPageBreak();
            },
        };
    },
});
