import { Extension, InputRule } from '@tiptap/core';
import { parseScriptureReference } from '@/lib/scriptureParser';
import { useBibleStore } from '@/stores/bibleStore';
import { fetchChapterVerses } from '@/lib/bible/bibleProvider';
import { resolveBibleCopyright } from '@/lib/bible/bibleCopyrights';

function escapeHtml(raw: string): string {
    return raw
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * ScriptureQuoteExtension
 * 
 * Listens for double-bracket scripture references like [[John 3:16]] or [[Rom 8:28-30]]
 * and automatically converts them into a styled blockquote containing the full scripture
 * verse text along with proper translation attribution.
 */
export const ScriptureQuoteExtension = Extension.create({
    name: 'scriptureQuote',

    addInputRules() {
        return [
            new InputRule({
                // Matches [[Book Chapter:Verse]] or [[Book Chapter:Verse-VerseEnd]]
                find: /\[\[([^\]\n]+)\]\]$/,
                handler: ({ state, range, match }) => {
                    const rawRef = match[1]?.trim();
                    if (!rawRef) return null;

                    const parsed = parseScriptureReference(rawRef);
                    if (!parsed || parsed.verse === null) {
                        return null;
                    }
                    const verseNum = parsed.verse;

                    // Delete the [[...]] trigger text
                    const { tr } = state;
                    tr.delete(range.from, range.to);

                    const editor = this.editor;
                    let trackedPos = range.from;

                    // Keep insertion position mapped through any subsequent keystrokes during async fetch
                    // assoc = -1 pins insertion strictly BEFORE text typed right after [[...]]
                    const trackTransaction = ({ transaction }: { transaction: any }) => {
                        if (transaction.docChanged) {
                            trackedPos = transaction.mapping.map(trackedPos, -1);
                        }
                    };
                    editor.on('transaction', trackTransaction);

                    // Asynchronously fetch verse content and insert blockquote without scrambling follow-up typing
                    setTimeout(async () => {
                        try {
                            const storeState = useBibleStore.getState();
                            const version = storeState.mainVersion || 'kjv';
                            const segments = parsed.segments && parsed.segments.length > 0
                                ? parsed.segments
                                : [{ verse: verseNum, verseEnd: parsed.verseEnd }];

                            const chapterRes = await fetchChapterVerses(version, parsed.book, parsed.chapter, {
                                fallbackToKjv: true,
                                timeoutMs: 3000,
                            });

                            if (editor.isDestroyed) return;

                            const segmentTexts: string[] = [];

                            for (const seg of segments) {
                                const segVerses = seg.verseEnd && seg.verseEnd > seg.verse
                                    ? chapterRes.verses.filter(v => v.verse >= seg.verse && v.verse <= seg.verseEnd!)
                                    : chapterRes.verses.filter(v => v.verse === seg.verse);

                                if (segVerses.length > 0) {
                                    segmentTexts.push(segVerses.map(v => escapeHtml(v.text)).join(' '));
                                }
                            }

                            const abbr = resolveBibleCopyright(chapterRes.resolvedVersionId, {
                                onlineVersions: storeState.enabledOnlineVersions,
                            }).abbreviation;
                            const formattedSegments = segments
                                .map(s => s.verseEnd ? `${s.verse}–${s.verseEnd}` : `${s.verse}`)
                                .join(', ');
                            const refLabel = `${parsed.book} ${parsed.chapter}:${formattedSegments}`;
                            const citation = escapeHtml(`${refLabel} (${abbr})`);

                            const docSize = editor.state.doc.content.size;
                            const safePos = Math.max(0, Math.min(trackedPos, docSize));

                            // Only append an empty trailing paragraph when no block content follows safePos
                            const currentSel = editor.state.selection;
                            const userMovedOrTypedAhead = currentSel.from > safePos;
                            const resolved = editor.state.doc.resolve(safePos);
                            const textAfterInBlock = resolved.parent.isTextblock
                                ? resolved.parent.textBetween(resolved.parentOffset, resolved.parent.content.size)
                                : '';
                            const trailingHtml = (userMovedOrTypedAhead || textAfterInBlock.trim().length > 0) ? '' : '<p></p>';

                            const quoteHtml = segmentTexts.length > 0
                                ? `<blockquote><p>${segmentTexts.join(' <em>[...]</em> ')}</p><p><em>— ${citation}</em></p></blockquote>${trailingHtml}`
                                : `<blockquote><p><em>[Scripture: ${citation}]</em></p></blockquote>${trailingHtml}`;

                            // Unsubscribe before dispatching our own insert transaction
                            editor.off('transaction', trackTransaction);

                            // Never steal focus or jump the caret back if the user kept typing ahead!
                            editor
                                .chain()
                                .insertContentAt(safePos, quoteHtml, {
                                    updateSelection: !userMovedOrTypedAhead,
                                })
                                .run();
                        } catch (err) {
                            console.error('[ScriptureQuoteExtension] Failed to fetch scripture:', err);
                        } finally {
                            if (!editor.isDestroyed) {
                                editor.off('transaction', trackTransaction);
                            }
                        }
                    }, 10);

                    return;
                },
            }),
        ];
    },
});
