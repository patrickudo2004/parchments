import React, { useEffect, useState, useCallback } from 'react';
import { motion, useDragControls } from 'framer-motion';
import {
    X,
    BookOpen,
    Link2,
    Hash,
    Pin,
    BookmarkIcon,
    Search,
    ArrowLeft,
    ArrowRight,
    Copy,
    Check,
    FilePlus2,
    ChevronRight,
} from 'lucide-react';
import { db } from '@/lib/db';
import { ensureStrongsSeeded } from '@/lib/db/bibleSeed';
import type { StrongsEntry } from '@/types/database';
import { useResearchStore } from '@/stores/researchStore';
import { useUIStore } from '@/stores/uiStore';
import { searchStrongsLexicon } from '@/lib/search/bibleSearchEngine';
import { normalizeStrongsId } from '@/lib/bible/strongsCrossRef';
import { decodeMorphology } from '@/lib/bible/morphologyDecoder';
import { StrongsLinkedText } from './StrongsLinkedText';
import { StrongsPronunciationControl } from './StrongsPronunciationControl';

interface StrongsModalProps {
    strongsId: string | null;
    onClose: () => void;
}

export const StrongsModal: React.FC<StrongsModalProps> = ({ strongsId, onClose }) => {
    const [entry, setEntry] = useState<StrongsEntry | null>(null);
    const [matches, setMatches] = useState<StrongsEntry[]>([]);
    const [hasSearchedEmpty, setHasSearchedEmpty] = useState(false);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [copied, setCopied] = useState(false);
    const constraintsRef = React.useRef(null);
    const dragControls = useDragControls();
    const { pinItem, unpinItem, isItemPinned } = useResearchStore();
    const {
        isMobile,
        selectedStrongsId,
        lexiconHistoryStack,
        lexiconHistoryIndex,
        navigateLexicon,
        lexiconGoBack,
        lexiconGoForward,
        lexiconJumpToHistoryIndex,
        activeEditor,
        showToast,
    } = useUIStore();

    const activeId = selectedStrongsId || strongsId;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', onKey, { capture: true });
        return () => window.removeEventListener('keydown', onKey, { capture: true });
    }, [onClose]);

    useEffect(() => {
        let cancelled = false;
        if (activeId) {
            setLoading(true);
            setHasSearchedEmpty(false);
            const normalizedId = normalizeStrongsId(activeId);
            (async () => {
                try {
                    let res = await db.strongsEntries.get(normalizedId);
                    if (!res && !cancelled) {
                        const count = await db.strongsEntries.count();
                        if (count < 14000) {
                            await ensureStrongsSeeded();
                            if (!cancelled) {
                                res = await db.strongsEntries.get(normalizedId);
                            }
                        }
                    }
                    if (cancelled) return;
                    setEntry(res || null);
                    setMatches([]);
                    setLoading(false);
                } catch {
                    if (!cancelled) setLoading(false);
                }
            })();
        } else {
            setEntry(null);
        }
        return () => {
            cancelled = true;
        };
    }, [activeId]);

    const selectEntryById = useCallback(
        (id: string) => {
            const norm = normalizeStrongsId(id);
            if (!norm) return;
            setSearchQuery('');
            setMatches([]);
            setHasSearchedEmpty(false);
            navigateLexicon(norm);
        },
        [navigateLexicon]
    );

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = searchQuery.trim();
        if (!trimmed) return;
        setLoading(true);
        const results = await searchStrongsLexicon(trimmed, 20);
        setLoading(false);
        if (results.length === 1) {
            selectEntryById(results[0].id);
        } else if (results.length > 1) {
            setEntry(null);
            setMatches(results);
            setHasSearchedEmpty(false);
        } else {
            setEntry(null);
            setMatches([]);
            setHasSearchedEmpty(true);
        }
    };

    const copyPlainText = async (text: string) => {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
                return;
            }
        } catch {
            // Fallback below for non-HTTPS or restricted clipboard contexts
        }
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        } catch {
            // Ignore
        }
    };

    const escapeHtml = (text: string) =>
        text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');

    const handleCopy = () => {
        if (!entry) return;
        const lines = [
            `${entry.id} — ${entry.lemma} (${entry.xlit || ''})`,
            entry.pron ? `Pronunciation: ${entry.pron}` : '',
            entry.gloss ? `Gloss: ${entry.gloss}` : '',
            entry.strongs_def ? `Definition: ${entry.strongs_def}` : '',
            entry.derivation ? `Derivation: ${entry.derivation}` : '',
            entry.kjv_def ? `KJV Usage: ${entry.kjv_def}` : '',
        ].filter(Boolean);
        void copyPlainText(lines.join('\n'));
        setCopied(true);
        showToast(`Copied ${entry.id} (${entry.lemma})`, 'success');
        setTimeout(() => setCopied(false), 1800);
    };

    /** Isolate Right-to-Left Hebrew runs with Unicode RLI/PDI so surrounding English parentheses never invert */
    const isolateHebrew = (text: string) =>
        text.replace(/([\u0590-\u05FF][\u0590-\u05FF\s\u0591-\u05C7]*)/g, '\u2067$1\u2069');

    const handleInsertIntoNote = () => {
        if (!entry) return;
        if (!activeEditor || activeEditor.isDestroyed || !activeEditor.isEditable) {
            handleCopy();
            showToast(
                activeEditor
                    ? 'Current note is read-only — copied definition to clipboard instead.'
                    : 'No note open — copied definition to clipboard instead.',
                'info'
            );
            return;
        }
        const safeDef = escapeHtml(isolateHebrew((entry.gloss || entry.strongs_def || '').split('\n')[0]));
        const safeLemma = escapeHtml(isolateHebrew(entry.lemma || ''));
        const safeTranslit = escapeHtml(entry.xlit || entry.pron || '');
        const safeDeriv = entry.derivation ? escapeHtml(isolateHebrew(entry.derivation)) : '';
        const html = `<blockquote><p><strong>${escapeHtml(entry.id)} · ${safeLemma}</strong>${
            safeTranslit ? ` <em>(${safeTranslit})</em>` : ''
        } — ${safeDef}</p>${
            safeDeriv ? `<p><em>Derivation:</em> ${safeDeriv}</p>` : ''
        }</blockquote><p></p>`;
        activeEditor.chain().focus().insertContent(html).run();
        showToast(`Inserted ${entry.id} into your note!`, 'success');
    };

    const canGoBack = lexiconHistoryIndex > 0;
    const canGoForward = lexiconHistoryIndex >= 0 && lexiconHistoryIndex < lexiconHistoryStack.length - 1;
    const isHebrew = entry?.id?.toUpperCase().startsWith('H') ?? false;
    const decodedMorph = entry?.morph ? decodeMorphology(entry.morph) : null;
    const trailStart = Math.max(0, lexiconHistoryIndex - 3);
    const visibleTrail = lexiconHistoryStack.slice(trailStart, lexiconHistoryIndex + 1);

    return (
        <div
            ref={constraintsRef}
            className={`fixed inset-0 z-[175] pointer-events-none flex justify-center ${
                isMobile ? 'items-end' : 'items-center'
            }`}
        >
            <motion.div
                drag={!isMobile}
                dragListener={false}
                dragControls={dragControls}
                dragMomentum={false}
                dragConstraints={constraintsRef}
                initial={{ opacity: 0, scale: isMobile ? 1 : 0.92, y: isMobile ? 100 : 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: isMobile ? 1 : 0.92, y: isMobile ? 100 : 20 }}
                className={`pointer-events-auto relative bg-white dark:bg-dark-surface shadow-2xl flex flex-col border border-light-border dark:border-dark-border overflow-hidden ${
                    isMobile ? 'w-full h-[85vh] max-h-[85vh] rounded-t-3xl border-b-0' : 'w-full max-w-xl rounded-2xl'
                }`}
                style={
                    isMobile
                        ? { width: '100vw', height: '85vh', maxWidth: '100vw' }
                        : {
                              width: '540px',
                              height: '640px',
                              resize: 'both',
                              minWidth: '340px',
                              maxWidth: '95vw',
                              minHeight: '400px',
                              maxHeight: '90vh',
                          }
                }
            >
                {/* Header (Drag Handle on Desktop) */}
                <div
                    className={`flex flex-col gap-2.5 p-4 border-b border-light-border dark:border-dark-border bg-light-background/90 dark:bg-dark-background/90 backdrop-blur-md select-none shrink-0 ${
                        isMobile ? '' : 'cursor-move'
                    }`}
                    onPointerDown={(e) => {
                        if (!isMobile) dragControls.start(e);
                    }}
                >
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-primary/15 flex items-center justify-center text-amber-800 dark:text-amber-300 shrink-0">
                                <Hash size={16} />
                            </div>
                            <div className="min-w-0">
                                <h2 className="text-[10px] font-black uppercase tracking-widest text-amber-800 dark:text-amber-300 leading-none mb-1">
                                    Strong&apos;s Lexicon
                                </h2>
                                <p className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary truncate">
                                    {entry?.id || (activeId ? normalizeStrongsId(activeId) : 'Entry Lookup')}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0" onPointerDown={(e) => e.stopPropagation()}>
                            <button
                                type="button"
                                data-testid="strongs-modal-back-btn"
                                onClick={lexiconGoBack}
                                disabled={!canGoBack}
                                className="p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg border border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:text-primary disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                title="Back"
                                aria-label="Previous Strong's word"
                            >
                                <ArrowLeft size={14} />
                            </button>
                            <button
                                type="button"
                                data-testid="strongs-modal-forward-btn"
                                onClick={lexiconGoForward}
                                disabled={!canGoForward}
                                className="p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg border border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:text-primary disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                title="Forward"
                                aria-label="Next Strong's word"
                            >
                                <ArrowRight size={14} />
                            </button>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onClose();
                                }}
                                className="p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-full transition-colors cursor-pointer"
                                data-testid="strongs-modal-close"
                                aria-label="Close Strong's Modal"
                            >
                                <X size={18} />
                            </button>
                        </div>
                    </div>

                    {/* Always-Visible Search Input (works cleanly on Mobile too!) */}
                    <form
                        onSubmit={handleSearch}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="flex items-center bg-white dark:bg-dark-surface rounded-xl px-3 py-1.5 border border-light-border dark:border-dark-border focus-within:border-primary transition-colors"
                    >
                        <Search size={14} className="text-light-text-secondary dark:text-dark-text-secondary mr-2 shrink-0" />
                        <input
                            type="text"
                            data-testid="strongs-modal-search-input"
                            placeholder="Search ID (G26, H430, 25) or word (agape, grace)..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="flex-1 bg-transparent border-none outline-none text-xs text-light-text-primary dark:text-dark-text-primary focus:ring-0"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    setMatches([]);
                                    setHasSearchedEmpty(false);
                                }}
                                className="text-light-text-secondary hover:text-light-text-primary p-1"
                                aria-label="Clear search"
                            >
                                <X size={12} />
                            </button>
                        )}
                    </form>

                    {/* Clickable History Breadcrumb Trail */}
                    {visibleTrail.length > 1 && (
                        <div
                            onPointerDown={(e) => e.stopPropagation()}
                            className="flex items-center gap-1 flex-wrap text-[11px]"
                        >
                            {trailStart > 0 && <span className="text-light-text-secondary">…</span>}
                            {visibleTrail.map((id, i) => {
                                const absIdx = trailStart + i;
                                const isCurrent = absIdx === lexiconHistoryIndex;
                                return (
                                    <React.Fragment key={`${id}-${absIdx}`}>
                                        {i > 0 && <ChevronRight size={11} className="text-light-text-secondary opacity-60" />}
                                        <button
                                            type="button"
                                            onClick={() => lexiconJumpToHistoryIndex(absIdx)}
                                            className={`px-1.5 py-0.5 rounded font-bold transition-colors ${
                                                isCurrent
                                                    ? 'bg-primary text-[#121212]'
                                                    : 'text-amber-800 dark:text-amber-300 hover:bg-primary/15'
                                            }`}
                                        >
                                            {id}
                                        </button>
                                    </React.Fragment>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Scrollable Body (uses flex-1 cleanly without clipping on mobile) */}
                <div className="flex-1 p-6 space-y-6 overflow-y-auto custom-scrollbar">
                    {loading ? (
                        <div className="py-16 flex flex-col items-center justify-center space-y-4">
                            <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
                            <p className="text-xs font-bold uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                                Fetching Lexicon Data...
                            </p>
                        </div>
                    ) : matches.length > 0 ? (
                        <div className="space-y-2.5">
                            <p className="text-xs font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                                Select Lexicon Entry ({matches.length})
                            </p>
                            {matches.map((m) => (
                                <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => selectEntryById(m.id)}
                                    className="w-full text-left p-3.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary/50 hover:bg-primary/5 transition-all space-y-1"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="px-2 py-0.5 rounded bg-primary/15 text-amber-800 dark:text-amber-300 text-[10px] font-black uppercase">
                                                {m.id}
                                            </span>
                                            <span
                                                dir={m.id.startsWith('H') ? 'rtl' : 'ltr'}
                                                className="font-serif text-lg font-bold text-light-text-primary dark:text-dark-text-primary"
                                            >
                                                {m.lemma}
                                            </span>
                                            {m.xlit && (
                                                <span className="text-xs italic text-light-text-secondary dark:text-dark-text-secondary">
                                                    ({m.xlit})
                                                </span>
                                            )}
                                        </div>
                                        {m.gloss && (
                                            <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                                                {m.gloss}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary line-clamp-2">
                                        {m.kjv_def || m.strongs_def}
                                    </p>
                                </button>
                            ))}
                        </div>
                    ) : hasSearchedEmpty && searchQuery.trim() ? (
                        <div className="py-12 text-center space-y-2">
                            <p className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
                                No lexicon entries matched &ldquo;{searchQuery.trim()}&rdquo;
                            </p>
                            <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                                Try G26, H430, 25, grace, agape, chesed, or logos.
                            </p>
                        </div>
                    ) : entry ? (
                        <div className="space-y-6 animate-in fade-in duration-200">
                            <div className="flex items-start justify-between gap-3">
                                <div className="space-y-2 min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="px-2.5 py-0.5 rounded-md bg-primary/15 text-amber-800 dark:text-amber-300 text-[11px] font-black uppercase">
                                            {entry.id}
                                        </span>
                                        {decodedMorph && (
                                            <span
                                                className="px-2 py-0.5 rounded-md bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-[10px] font-bold text-light-text-secondary dark:text-dark-text-secondary"
                                                title={decodedMorph.fullLabel}
                                            >
                                                {decodedMorph.partOfSpeech}
                                            </span>
                                        )}
                                    </div>
                                    <h3
                                        dir={isHebrew ? 'rtl' : 'ltr'}
                                        style={{
                                            fontFamily: isHebrew
                                                ? '"SBL Hebrew", "Ezra SIL", "Times New Roman", "Segoe UI", serif'
                                                : '"SBL Greek", "Gentium Plus", "Palatino Linotype", "Times New Roman", Georgia, serif',
                                        }}
                                        className={`text-4xl text-light-text-primary dark:text-dark-text-primary ${
                                            isHebrew ? 'text-right leading-relaxed' : ''
                                        }`}
                                    >
                                        {entry.lemma}
                                    </h3>
                                    {entry.gloss && (
                                        <p className="text-sm font-bold text-amber-800 dark:text-amber-300">
                                            &ldquo;{entry.gloss}&rdquo;
                                        </p>
                                    )}
                                    <StrongsPronunciationControl entry={entry} />
                                </div>

                                <div className="flex flex-col gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (isItemPinned(entry.id)) {
                                                unpinItem(entry.id);
                                            } else {
                                                pinItem({
                                                    id: entry.id,
                                                    type: 'lexicon',
                                                    title: `${entry.id}: ${isolateHebrew(entry.lemma)}`,
                                                    content: entry.gloss || entry.strongs_def,
                                                    reference: `${entry.id} (${isolateHebrew(entry.lemma)})`,
                                                    metadata: { strongsId: entry.id },
                                                });
                                            }
                                        }}
                                        className={`p-2.5 rounded-xl transition-all border ${
                                            isItemPinned(entry.id)
                                                ? 'bg-primary text-[#121212] border-primary shadow-md'
                                                : 'bg-light-background dark:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary border-light-border dark:border-dark-border'
                                        }`}
                                        title="Pin to Research"
                                    >
                                        <Pin size={16} />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleCopy}
                                        className="p-2.5 rounded-xl bg-light-background dark:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary border border-light-border dark:border-dark-border transition-all"
                                        title="Copy definition"
                                    >
                                        {copied ? <Check size={16} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={16} />}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleInsertIntoNote}
                                        className="p-2.5 rounded-xl bg-light-background dark:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary hover:text-primary border border-light-border dark:border-dark-border transition-all"
                                        title="Insert into active note"
                                    >
                                        <FilePlus2 size={16} />
                                    </button>
                                </div>
                            </div>

                            {entry.strongs_def && (
                                <div className="space-y-2.5">
                                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                                        <BookOpen size={14} />
                                        <span>Lexicon Definition</span>
                                    </div>
                                    <div className="text-base leading-relaxed text-light-text-primary dark:text-dark-text-primary font-serif whitespace-pre-line">
                                        <StrongsLinkedText
                                            text={entry.strongs_def}
                                            currentEntryId={entry.id}
                                            onSelectStrongsId={selectEntryById}
                                        />
                                    </div>
                                </div>
                            )}

                            {entry.derivation && (
                                <div className="space-y-2.5">
                                    <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                                        <Link2 size={14} />
                                        <span>Derivation &amp; Root Words</span>
                                    </div>
                                    <p className="text-sm leading-relaxed text-light-text-main dark:text-dark-text-main italic bg-light-background/70 dark:bg-dark-background/60 p-4 rounded-xl border border-light-border dark:border-dark-border">
                                        <StrongsLinkedText
                                            text={entry.derivation}
                                            currentEntryId={entry.id}
                                            onSelectStrongsId={selectEntryById}
                                        />
                                    </p>
                                </div>
                            )}

                            {entry.kjv_def && (
                                <div className="p-5 bg-primary/8 rounded-2xl border border-primary/20">
                                    <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-amber-800 dark:text-amber-300 mb-2">
                                        <BookmarkIcon size={12} />
                                        <span>KJV Translation Usage</span>
                                    </div>
                                    <p className="text-sm text-light-text-primary dark:text-dark-text-primary leading-relaxed">
                                        <StrongsLinkedText
                                            text={entry.kjv_def}
                                            currentEntryId={entry.id}
                                            onSelectStrongsId={selectEntryById}
                                        />
                                    </p>
                                </div>
                            )}

                            <p className="text-[10px] text-light-text-secondary dark:text-dark-text-secondary leading-relaxed pt-2 border-t border-light-border/50 dark:border-dark-border/50">
                                Lexicon data: Tyndale House, Cambridge / STEPBible.org (CC BY 4.0) &amp; Open Scriptures Strong&apos;s (CC-BY-SA).
                            </p>
                        </div>
                    ) : (
                        <div className="py-12 text-center space-y-5">
                            <div className="space-y-2">
                                <p className="text-sm text-light-text-secondary dark:text-dark-text-secondary">
                                    {activeId
                                        ? 'Lexicon entry not found in database.'
                                        : "Search any Strong's ID, transliteration, or English keyword above."}
                                </p>
                                <p className="text-[11px] uppercase font-bold text-light-text-secondary dark:text-dark-text-secondary tracking-wider">
                                    Examples: G26 (Agape), G2316 (God), H2617 (Chesed), H430 (Elohim)
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Desktop-Only Resize Handle */}
                {!isMobile && (
                    <div className="absolute bottom-1 right-1 cursor-se-resize p-1 z-50 pointer-events-none">
                        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M10 2L2 10H10V2Z" className="fill-light-border dark:fill-dark-border" />
                        </svg>
                    </div>
                )}
            </motion.div>
        </div>
    );
};
