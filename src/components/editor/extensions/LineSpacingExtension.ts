import { Extension } from '@tiptap/core';

export interface LineSpacingOptions {
    types: string[];
}

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        lineSpacing: {
            setBlockLineHeight: (lineHeight: number | null) => ReturnType;
            setBlockParagraphSpacing: (spacingEm: number | null) => ReturnType;
            applyBlockLineHeightToAll: (lineHeight: number | null) => ReturnType;
            applyBlockParagraphSpacingToAll: (spacingEm: number | null) => ReturnType;
        };
    }
}

const TARGET_TYPES = ['paragraph', 'heading', 'listItem', 'blockquote'];

function buildBlockStyle(attrs: Record<string, any>): string | null {
    const parts: string[] = [];
    if (attrs.lineHeight !== null && attrs.lineHeight !== undefined && attrs.lineHeight !== '') {
        const num = Number(attrs.lineHeight);
        if (Number.isFinite(num) && num >= 0.8 && num <= 4) {
            parts.push(`line-height: ${num}`);
        }
    }
    if (attrs.paragraphSpacing !== null && attrs.paragraphSpacing !== undefined && attrs.paragraphSpacing !== '') {
        const num = Number(attrs.paragraphSpacing);
        if (Number.isFinite(num) && num >= 0 && num <= 4) {
            parts.push(`margin-top: ${num}em`, `margin-bottom: ${num}em`);
        }
    }
    return parts.length > 0 ? parts.join('; ') : null;
}

function updateSelectedBlocksAttr(
    types: string[],
    attrName: 'lineHeight' | 'paragraphSpacing',
    value: number | null
) {
    return ({ state, tr, dispatch }: { state: any; tr: any; dispatch?: any }) => {
        const { from, to, empty, $from } = state.selection;
        let changed = false;

        if (empty) {
            // Apply to the innermost matching block containing the cursor (e.g., paragraph or heading)
            for (let depth = $from.depth; depth >= 1; depth--) {
                const node = $from.node(depth);
                if (types.includes(node.type.name)) {
                    const pos = $from.before(depth);
                    tr.setNodeMarkup(pos, undefined, { ...node.attrs, [attrName]: value });
                    changed = true;
                    break;
                }
            }
        } else {
            state.doc.nodesBetween(from, to, (node: any, pos: number) => {
                if (types.includes(node.type.name)) {
                    tr.setNodeMarkup(pos, undefined, { ...node.attrs, [attrName]: value });
                    changed = true;
                    return node.type.name === 'listItem' || node.type.name === 'blockquote';
                }
                return true;
            });
        }

        if (changed && dispatch) {
            dispatch(tr);
        }
        return changed;
    };
}

function updateAllBlocksAttr(
    types: string[],
    attrName: 'lineHeight' | 'paragraphSpacing',
    value: number | null
) {
    return ({ state, tr, dispatch }: { state: any; tr: any; dispatch?: any }) => {
        let changed = false;
        state.doc.descendants((node: any, pos: number) => {
            if (types.includes(node.type.name) && node.attrs[attrName] !== value) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, [attrName]: value });
                changed = true;
            }
            return true;
        });
        if (changed && dispatch) {
            dispatch(tr);
        }
        return changed;
    };
}

export const LineSpacingExtension = Extension.create<LineSpacingOptions>({
    name: 'lineSpacing',

    addOptions() {
        return {
            types: TARGET_TYPES,
        };
    },

    addGlobalAttributes() {
        return [
            {
                types: this.options.types,
                attributes: {
                    lineHeight: {
                        default: null,
                        parseHTML: (element) => {
                            const raw = element.style?.lineHeight;
                            if (!raw) return null;
                            const num = parseFloat(raw);
                            // Ignore px values imported from arbitrary web pages; accept clean unitless multipliers
                            if (/px|pt|em|rem|%/i.test(raw) || !Number.isFinite(num) || num < 0.8 || num > 4) {
                                return null;
                            }
                            return Math.round(num * 100) / 100;
                        },
                        renderHTML: (attributes) => {
                            if (attributes.lineHeight === null || attributes.lineHeight === undefined) return {};
                            const style = buildBlockStyle({ lineHeight: attributes.lineHeight });
                            return style ? { style } : {};
                        },
                    },
                    paragraphSpacing: {
                        default: null,
                        parseHTML: (element) => {
                            const raw = element.style?.marginBottom || element.style?.marginTop;
                            if (!raw) return null;
                            const emMatch = raw.match(/^([\d.]+)\s*em$/i);
                            if (!emMatch) return null;
                            const num = parseFloat(emMatch[1]);
                            if (!Number.isFinite(num) || num < 0 || num > 4) return null;
                            return Math.round(num * 100) / 100;
                        },
                        renderHTML: (attributes) => {
                            if (attributes.paragraphSpacing === null || attributes.paragraphSpacing === undefined) {
                                return {};
                            }
                            const style = buildBlockStyle({ paragraphSpacing: attributes.paragraphSpacing });
                            return style ? { style } : {};
                        },
                    },
                },
            },
        ];
    },

    addCommands() {
        return {
            setBlockLineHeight: (lineHeight: number | null) =>
                updateSelectedBlocksAttr(this.options.types, 'lineHeight', lineHeight),
            setBlockParagraphSpacing: (spacingEm: number | null) =>
                updateSelectedBlocksAttr(this.options.types, 'paragraphSpacing', spacingEm),
            applyBlockLineHeightToAll: (lineHeight: number | null) =>
                updateAllBlocksAttr(this.options.types, 'lineHeight', lineHeight),
            applyBlockParagraphSpacingToAll: (spacingEm: number | null) =>
                updateAllBlocksAttr(this.options.types, 'paragraphSpacing', spacingEm),
        };
    },
});
