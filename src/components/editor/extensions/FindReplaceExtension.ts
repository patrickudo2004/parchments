import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { Node as PMNode } from '@tiptap/pm/model';

export interface SearchMatch {
    from: number;
    to: number;
}

export interface FindReplaceState {
    query: string;
    caseSensitive: boolean;
    activeIndex: number;
    matches: SearchMatch[];
    decorations: DecorationSet;
}

export const findReplacePluginKey = new PluginKey<FindReplaceState>('findReplace');

declare module '@tiptap/core' {
    interface Commands<ReturnType> {
        findReplace: {
            setSearchQuery: (query: string, caseSensitive?: boolean) => ReturnType;
            nextSearchMatch: () => ReturnType;
            prevSearchMatch: () => ReturnType;
            replaceCurrentMatch: (replacement: string) => ReturnType;
            replaceAllMatches: (replacement: string) => ReturnType;
            clearSearch: () => ReturnType;
        };
    }
}

function findMatchesInDoc(doc: PMNode, query: string, caseSensitive: boolean): SearchMatch[] {
    if (!query) return [];
    const matches: SearchMatch[] = [];
    const needle = caseSensitive ? query : query.toLowerCase();

    doc.descendants((node, pos) => {
        if (!node.isTextblock) return;
        let text = '';
        const segs: Array<{ start: number; end: number; docPos: number }> = [];

        node.forEach((child, offset) => {
            const childDocPos = pos + 1 + offset;
            if (child.isText && child.text) {
                segs.push({
                    start: text.length,
                    end: text.length + child.text.length,
                    docPos: childDocPos,
                });
                text += child.text;
            } else {
                // Separate across hard breaks / atom nodes so matches never span across them
                text += '\u0000';
            }
        });

        if (!text) return;
        const haystack = caseSensitive ? text : text.toLowerCase();

        const mapIdx = (idx: number, isEnd: boolean): number | null => {
            for (const s of segs) {
                if (!isEnd && idx >= s.start && idx < s.end) return s.docPos + (idx - s.start);
                if (isEnd && idx > s.start && idx <= s.end) return s.docPos + (idx - s.start);
            }
            return null;
        };

        let searchFrom = 0;
        while (searchFrom <= haystack.length - needle.length) {
            const idx = haystack.indexOf(needle, searchFrom);
            if (idx === -1) break;
            const from = mapIdx(idx, false);
            const to = mapIdx(idx + needle.length, true);
            if (from !== null && to !== null && to > from) {
                matches.push({ from, to });
            }
            searchFrom = idx + Math.max(1, needle.length);
        }
    });

    return matches;
}

function buildDecorations(doc: PMNode, matches: SearchMatch[], activeIndex: number): DecorationSet {
    if (!matches.length) return DecorationSet.empty;
    const decos = matches.map((m, idx) =>
        Decoration.inline(m.from, m.to, {
            class: idx === activeIndex ? 'search-match search-match-active' : 'search-match',
        })
    );
    return DecorationSet.create(doc, decos);
}

export const FindReplaceExtension = Extension.create({
    name: 'findReplace',

    addCommands() {
        return {
            setSearchQuery:
                (query: string, caseSensitive?: boolean) =>
                ({ state, dispatch }) => {
                    const prev = findReplacePluginKey.getState(state);
                    const nextCase = caseSensitive !== undefined ? caseSensitive : prev?.caseSensitive || false;
                    const tr = state.tr.setMeta(findReplacePluginKey, {
                        type: 'SET_QUERY',
                        query,
                        caseSensitive: nextCase,
                    });
                    if (dispatch) dispatch(tr);
                    return true;
                },
            nextSearchMatch:
                () =>
                ({ editor, state, dispatch }) => {
                    const pluginState = findReplacePluginKey.getState(state);
                    if (!pluginState || pluginState.matches.length === 0) return false;
                    const nextIdx = (pluginState.activeIndex + 1) % pluginState.matches.length;
                    const target = pluginState.matches[nextIdx];
                    if (dispatch) {
                        const tr = state.tr
                            .setMeta(findReplacePluginKey, { type: 'SET_INDEX', activeIndex: nextIdx });
                        dispatch(tr);
                        try {
                            const dom = editor.view.domAtPos(target.from).node;
                            const el = dom.nodeType === 3 ? dom.parentElement : (dom as HTMLElement);
                            el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                        } catch {
                            // Ignore DOM scroll errors
                        }
                    }
                    return true;
                },
            prevSearchMatch:
                () =>
                ({ editor, state, dispatch }) => {
                    const pluginState = findReplacePluginKey.getState(state);
                    if (!pluginState || pluginState.matches.length === 0) return false;
                    const prevIdx =
                        (pluginState.activeIndex - 1 + pluginState.matches.length) %
                        pluginState.matches.length;
                    const target = pluginState.matches[prevIdx];
                    if (dispatch) {
                        const tr = state.tr
                            .setMeta(findReplacePluginKey, { type: 'SET_INDEX', activeIndex: prevIdx });
                        dispatch(tr);
                        try {
                            const dom = editor.view.domAtPos(target.from).node;
                            const el = dom.nodeType === 3 ? dom.parentElement : (dom as HTMLElement);
                            el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                        } catch {
                            // Ignore DOM scroll errors
                        }
                    }
                    return true;
                },
            replaceCurrentMatch:
                (replacement: string) =>
                ({ state, dispatch }) => {
                    const pluginState = findReplacePluginKey.getState(state);
                    if (!pluginState || pluginState.matches.length === 0) return false;
                    const idx = Math.min(pluginState.activeIndex, pluginState.matches.length - 1);
                    const target = pluginState.matches[idx];
                    if (!target) return false;
                    if (dispatch) {
                        const tr = state.tr.insertText(replacement, target.from, target.to);
                        tr.setMeta(findReplacePluginKey, {
                            type: 'SET_INDEX',
                            activeIndex: idx,
                        });
                        dispatch(tr);
                    }
                    return true;
                },
            replaceAllMatches:
                (replacement: string) =>
                ({ state, dispatch }) => {
                    const pluginState = findReplacePluginKey.getState(state);
                    if (!pluginState || pluginState.matches.length === 0) return false;
                    if (dispatch) {
                        const tr = state.tr;
                        // Replace back-to-front so earlier offsets stay valid
                        for (let i = pluginState.matches.length - 1; i >= 0; i--) {
                            const m = pluginState.matches[i];
                            tr.insertText(replacement, m.from, m.to);
                        }
                        dispatch(tr);
                    }
                    return true;
                },
            clearSearch:
                () =>
                ({ state, dispatch }) => {
                    if (dispatch) {
                        dispatch(state.tr.setMeta(findReplacePluginKey, { type: 'CLEAR' }));
                    }
                    return true;
                },
        };
    },

    addProseMirrorPlugins() {
        return [
            new Plugin<FindReplaceState>({
                key: findReplacePluginKey,
                state: {
                    init: () => ({
                        query: '',
                        caseSensitive: false,
                        activeIndex: 0,
                        matches: [],
                        decorations: DecorationSet.empty,
                    }),
                    apply: (tr, prev, _oldState, newState) => {
                        const meta = tr.getMeta(findReplacePluginKey);
                        if (meta?.type === 'CLEAR') {
                            return {
                                query: '',
                                caseSensitive: prev.caseSensitive,
                                activeIndex: 0,
                                matches: [],
                                decorations: DecorationSet.empty,
                            };
                        }
                        if (meta?.type === 'SET_QUERY') {
                            const query = String(meta.query || '');
                            const caseSensitive = Boolean(meta.caseSensitive);
                            const matches = findMatchesInDoc(newState.doc, query, caseSensitive);
                            const activeIndex = matches.length > 0 ? 0 : 0;
                            return {
                                query,
                                caseSensitive,
                                activeIndex,
                                matches,
                                decorations: buildDecorations(newState.doc, matches, activeIndex),
                            };
                        }
                        if (meta?.type === 'SET_INDEX') {
                            const matches = tr.docChanged
                                ? findMatchesInDoc(newState.doc, prev.query, prev.caseSensitive)
                                : prev.matches;
                            const activeIndex =
                                matches.length > 0
                                    ? Math.max(0, Math.min(meta.activeIndex, matches.length - 1))
                                    : 0;
                            return {
                                ...prev,
                                matches,
                                activeIndex,
                                decorations: buildDecorations(newState.doc, matches, activeIndex),
                            };
                        }
                        if (tr.docChanged && prev.query) {
                            const matches = findMatchesInDoc(newState.doc, prev.query, prev.caseSensitive);
                            const activeIndex =
                                matches.length > 0 ? Math.min(prev.activeIndex, matches.length - 1) : 0;
                            return {
                                ...prev,
                                matches,
                                activeIndex,
                                decorations: buildDecorations(newState.doc, matches, activeIndex),
                            };
                        }
                        return prev;
                    },
                },
                props: {
                    decorations(state) {
                        return findReplacePluginKey.getState(state)?.decorations || DecorationSet.empty;
                    },
                },
            }),
        ];
    },
});
