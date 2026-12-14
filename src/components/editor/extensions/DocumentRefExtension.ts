import { Node, mergeAttributes } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';
import { useUIStore } from '@/stores/uiStore';

export type DocumentRefKind = 'pdf' | 'epub' | 'slide' | 'doc' | 'csv' | 'image';

export interface DocumentRefAttrs {
    kind: DocumentRefKind;
    label: string;
    fileName?: string | null;
    page?: number | null;
    slide?: number | null;
    section?: string | null;
}

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        documentRef: {
            insertDocumentRef: (attrs: DocumentRefAttrs) => ReturnType;
        };
    }
}

function getKindIcon(kind: string): string {
    switch (kind) {
        case 'pdf':
            return '📄';
        case 'epub':
            return '📖';
        case 'slide':
            return '🎞';
        case 'csv':
            return '📊';
        case 'image':
            return '🖼';
        default:
            return '📑';
    }
}

/**
 * Clickable inline study document citation chip (e.g. "📄 p. 42", "📖 Ch. 4", "🎞 Slide 5").
 * Clicking opens the Study Docs sidebar and jumps straight to that page, slide, or chapter.
 */
export const DocumentRefExtension = Node.create({
    name: 'documentRef',
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,

    addAttributes() {
        return {
            kind: {
                default: 'doc',
                parseHTML: (el) => el.getAttribute('data-doc-kind') || 'doc',
                renderHTML: (attrs) => ({ 'data-doc-kind': String(attrs.kind || 'doc') }),
            },
            label: {
                default: 'Ref',
                parseHTML: (el) => el.getAttribute('data-doc-label') || el.textContent?.trim() || 'Ref',
                renderHTML: (attrs) => ({ 'data-doc-label': String(attrs.label || 'Ref') }),
            },
            fileName: {
                default: null,
                parseHTML: (el) => el.getAttribute('data-doc-file') || null,
                renderHTML: (attrs) => (attrs.fileName ? { 'data-doc-file': String(attrs.fileName) } : {}),
            },
            page: {
                default: null,
                parseHTML: (el) => {
                    const raw = el.getAttribute('data-doc-page');
                    if (!raw) return null;
                    const n = Number(raw);
                    return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
                },
                renderHTML: (attrs) =>
                    attrs.page != null && Number.isFinite(Number(attrs.page))
                        ? { 'data-doc-page': String(Math.floor(Number(attrs.page))) }
                        : {},
            },
            slide: {
                default: null,
                parseHTML: (el) => {
                    const raw = el.getAttribute('data-doc-slide');
                    if (!raw) return null;
                    const n = Number(raw);
                    return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
                },
                renderHTML: (attrs) =>
                    attrs.slide != null && Number.isFinite(Number(attrs.slide))
                        ? { 'data-doc-slide': String(Math.floor(Number(attrs.slide))) }
                        : {},
            },
            section: {
                default: null,
                parseHTML: (el) => el.getAttribute('data-doc-section') || null,
                renderHTML: (attrs) => (attrs.section ? { 'data-doc-section': String(attrs.section) } : {}),
            },
        };
    },

    parseHTML() {
        return [
            {
                tag: 'span[data-doc-ref]',
            },
        ];
    },

    renderHTML({ HTMLAttributes, node }) {
        const kind = String(node.attrs.kind || 'doc');
        const label = String(node.attrs.label || 'Ref');
        const fileName = node.attrs.fileName ? String(node.attrs.fileName) : '';
        const icon = getKindIcon(kind);
        const title = fileName ? `Jump to ${label} in ${fileName}` : `Jump to ${label} in Study Docs`;

        return [
            'span',
            mergeAttributes(HTMLAttributes, {
                'data-doc-ref': 'true',
                contenteditable: 'false',
                role: 'button',
                tabindex: '0',
                title,
                class: 'doc-ref-chip inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 font-mono text-[0.78em] font-bold cursor-pointer select-none transition-colors align-baseline',
            }),
            `${icon} ${label}`,
        ];
    },

    addCommands() {
        return {
            insertDocumentRef:
                (attrs: DocumentRefAttrs) =>
                ({ commands }) => {
                    return commands.insertContent([
                        {
                            type: this.name,
                            attrs: {
                                kind: attrs.kind || 'doc',
                                label: attrs.label || 'Ref',
                                fileName: attrs.fileName ?? null,
                                page: attrs.page ?? null,
                                slide: attrs.slide ?? null,
                                section: attrs.section ?? null,
                            },
                        },
                        {
                            type: 'text',
                            text: ' ',
                        },
                    ]);
                },
        };
    },

    addProseMirrorPlugins() {
        return [
            new Plugin({
                props: {
                    handleDOMEvents: {
                        click: (_view, event) => {
                            const target = event.target as HTMLElement | null;
                            const chip = target?.closest?.('[data-doc-ref]') as HTMLElement | null;
                            if (!chip) return false;

                            event.preventDefault();
                            event.stopPropagation();

                            const pageAttr = chip.getAttribute('data-doc-page');
                            const slideAttr = chip.getAttribute('data-doc-slide');
                            const sectionAttr = chip.getAttribute('data-doc-section');
                            const labelAttr = chip.getAttribute('data-doc-label') || chip.textContent?.trim() || undefined;

                            const page = pageAttr && Number.isFinite(Number(pageAttr)) ? Number(pageAttr) : undefined;
                            const slide = slideAttr && Number.isFinite(Number(slideAttr)) ? Number(slideAttr) : undefined;

                            const ui = useUIStore.getState();
                            ui.requestDocumentNav({
                                page,
                                slide,
                                section: sectionAttr || undefined,
                                label: labelAttr,
                            });
                            return true;
                        },
                    },
                },
            }),
        ];
    },
});
