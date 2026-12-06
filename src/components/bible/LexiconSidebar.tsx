import React, { useEffect, useState, useCallback } from 'react';
import { useUIStore } from '@/stores/uiStore';
import { useBibleStore } from '@/stores/bibleStore';
import { db } from '@/lib/db';
import { ensureStrongsSeeded } from '@/lib/db/bibleSeed';
import type { StrongsEntry } from '@/types/database';
import {
    Search,
    Hash,
    BookOpen,
    Link2,
    Clock,
    Trash2,
    Pin,
    ExternalLink,
    Maximize2,
    Minimize2,
    X,
    ArrowLeft,
    ArrowRight,
    Copy,
    Check,
    FilePlus2,
    ChevronRight,
    BookMarked,
} from 'lucide-react';
import { popoutService } from '@/lib/utils/popoutService';
import { useResearchStore } from '@/stores/researchStore';
import { searchStrongsLexicon } from '@/lib/search/bibleSearchEngine';
import { normalizeStrongsId } from '@/lib/bible/strongsCrossRef';
import { decodeMorphology } from '@/lib/bible/morphologyDecoder';
import { StrongsLinkedText } from './StrongsLinkedText';
import { StrongsPronunciationControl } from './StrongsPronunciationControl';

export const LexiconSidebar: React.FC<{ isIndependent?: boolean }> = ({ isIndependent = false }) => {
    const {
        selectedStrongsId,
        lexiconHistoryStack,
        lexiconHistoryIndex,
        lexiconPreviousRightTab,
        navigateLexicon,
        lexiconGoBack,
        lexiconGoForward,
        lexiconJumpToHistoryIndex,
        isRightSidebarFloating,
        toggleRightSidebarFloating,
        closeRightSidebar,
        openRightSidebar,
        isMobile,
        activeEditor,
        showToast,
    } = useUIStore();

    const [entry, setEntry] = useState<StrongsEntry | null>(null);
    const [keywordMatches, setKeywordMatches] = useState<StrongsEntry[]>([]);
    const [hasSearchedEmpty, setHasSearchedEmpty] = useState(false);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [recentIds, setRecentIds] = useState<string[]>([]);
    const [copied, setCopied] = useState(false);
    const { pinItem, unpinItem, isItemPinned } = useResearchStore();

    const updateRecentIds = useCallback((id: string) => {
        const norm = normalizeStrongsId(id);
        if (!norm) return;
        setRecentIds((prev) => {
            const next = [norm, ...prev.filter((h) => h !== norm)].slice(0, 12);
            try {
                localStorage.setItem('parchments-lexicon-history', JSON.stringify(next));
            } catch {
                // ignore storage limits
            }
            return next;
        });
    }, []);

    // Load entry whenever selectedStrongsId changes (via Interlinear click, Back/Forward, or cross-ref jump)
    useEffect(() => {
        let cancelled = false;
        if (!selectedStrongsId) return;

        const norm = normalizeStrongsId(selectedStrongsId);
        setLoading(true);
        setHasSearchedEmpty(false);
        (async () => {
            try {
                let res = await db.strongsEntries.get(norm);
                if (!res && !cancelled) {
                    const count = await db.strongsEntries.count();
                    if (count < 14000) {
                        await ensureStrongsSeeded();
                        if (!cancelled) {
                            res = await db.strongsEntries.get(norm);
                        }
                    }
                }
                if (cancelled) return;
                setEntry(res || null);
                setKeywordMatches([]);
                setSearchQuery('');
                setLoading(false);
                if (res) {
                    updateRecentIds(res.id);
                }
            } catch {
                if (!cancelled) setLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [selectedStrongsId, updateRecentIds]);

    // Load MRU recent chips from localStorage on mount
    useEffect(() => {
        try {
            const saved = localStorage.getItem('parchments-lexicon-history');
            if (saved) {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed)) setRecentIds(parsed);
            }
        } catch {
            // ignore malformed storage
        }
    }, []);

    // Keyboard Back/Forward shortcuts (Alt+Left / Alt+Right)
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (!e.altKey) return;
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                lexiconGoBack();
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                lexiconGoForward();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [lexiconGoBack, lexiconGoForward]);

    // Live keyword / ID / bare-number search when typing
    useEffect(() => {
        let active = true;
        const trimmed = searchQuery.trim();
        if (!trimmed) {
            setKeywordMatches([]);
            setHasSearchedEmpty(false);
            return;
        }

        const timer = setTimeout(async () => {
            const clean = trimmed.replace(/^#/, '').trim();
            if (/^[HG]0*\d+$/i.test(clean) || /^\d{1,5}$/.test(clean) || trimmed.length >= 2) {
                const matches = await searchStrongsLexicon(trimmed, 20);
                if (active) {
                    setKeywordMatches(matches);
                    setHasSearchedEmpty(matches.length === 0);
                }
            }
        }, 160);

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [searchQuery]);

    const selectEntryById = useCallback(
        (id: string) => {
            const norm = normalizeStrongsId(id);
            if (!norm) return;
            setSearchQuery('');
            setKeywordMatches([]);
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
        const matches = await searchStrongsLexicon(trimmed, 20);
        setLoading(false);

        if (matches.length === 1) {
            selectEntryById(matches[0].id);
        } else if (matches.length > 1) {
            setEntry(null);
            setKeywordMatches(matches);
            setHasSearchedEmpty(false);
        } else {
            setEntry(null);
            setKeywordMatches([]);
            setHasSearchedEmpty(true);
        }
    };

    const clearHistory = () => {
        setRecentIds([]);
        try {
            localStorage.removeItem('parchments-lexicon-history');
        } catch {
            // ignore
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

    const handleCopyEntry = () => {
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
            handleCopyEntry();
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

    // Show up to the last 4 steps around current index as a compact clickable breadcrumb trail
    const trailStart = Math.max(0, lexiconHistoryIndex - 3);
    const visibleTrail = lexiconHistoryStack.slice(trailStart, lexiconHistoryIndex + 1);

    return (
        <div className="flex flex-col h-full bg-white dark:bg-dark-surface overflow-hidden">
            {/* Search & Navigation Header */}
            <div className="p-4 border-b border-light-border dark:border-dark-border bg-light-background/40 dark:bg-dark-background/30 flex flex-col gap-2.5 shrink-0">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <Hash size={15} className="text-primary shrink-0" />
                        <h2 className="text-[11px] font-black uppercase tracking-widest leading-none text-amber-800 dark:text-amber-300 whitespace-nowrap">
                            Lexicon
                        </h2>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                        {/* Back / Forward Navigation Stack Controls */}
                        <button
                            type="button"
                            data-testid="lexicon-back-btn"
                            onClick={lexiconGoBack}
                            disabled={!canGoBack}
                            className="p-1.5 min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg border border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:text-primary hover:border-primary/40 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                            title="Back to previous word (Alt+Left)"
                            aria-label="Back to previous Strong's entry"
                        >
                            <ArrowLeft size={14} />
                        </button>
                        <button
                            type="button"
                            data-testid="lexicon-forward-btn"
                            onClick={lexiconGoForward}
                            disabled={!canGoForward}
                            className="p-1.5 min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg border border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:text-primary hover:border-primary/40 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                            title="Forward (Alt+Right)"
                            aria-label="Forward to next Strong's entry"
                        >
                            <ArrowRight size={14} />
                        </button>

                        {/* 1-Tap Return to Bible Reader when jumped from an Interlinear word */}
                        {!isIndependent && lexiconPreviousRightTab === 'bible' && (
                            <button
                                type="button"
                                data-testid="lexicon-back-to-bible-btn"
                                onClick={() => openRightSidebar('bible')}
                                className="px-2 py-1 min-h-[28px] rounded-lg bg-primary/10 text-amber-800 dark:text-amber-300 hover:bg-primary/20 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-colors"
                                title="Return to Bible Reader"
                            >
                                <BookMarked size={12} />
                                <span>Bible</span>
                            </button>
                        )}

                        {!isIndependent && !isMobile && (
                            <button
                                type="button"
                                onClick={toggleRightSidebarFloating}
                                className={`p-1.5 rounded-lg transition-colors ${
                                    isRightSidebarFloating
                                        ? 'bg-primary/15 text-primary'
                                        : 'hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary'
                                }`}
                                title={isRightSidebarFloating ? 'Dock' : 'Undock'}
                            >
                                {isRightSidebarFloating ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                            </button>
                        )}
                        {!isMobile && (
                            <button
                                type="button"
                                onClick={() => {
                                    popoutService.open('lexicon');
                                    if (!isIndependent) closeRightSidebar();
                                }}
                                className="p-1.5 hover:bg-light-background dark:hover:bg-dark-background rounded-lg transition-colors text-light-text-secondary dark:text-dark-text-secondary hover:text-primary"
                                title="Pop out"
                            >
                                <ExternalLink size={14} />
                            </button>
                        )}
                        {!isIndependent && isMobile && (
                            <button
                                type="button"
                                data-testid="lexicon-mobile-close-btn"
                                onClick={closeRightSidebar}
                                className="p-1.5 min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary"
                                title="Close Strong's Lexicon"
                                aria-label="Close Strong's Lexicon"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Clickable Navigation Breadcrumb Trail (visible when exploring roots/cross-references) */}
                {visibleTrail.length > 1 && (
                    <div
                        data-testid="lexicon-breadcrumb-trail"
                        className="flex items-center gap-1 flex-wrap text-[11px] bg-light-background/80 dark:bg-dark-background/60 px-2.5 py-1.5 rounded-lg border border-light-border/60 dark:border-dark-border/60"
                    >
                        {trailStart > 0 && (
                            <span className="text-light-text-secondary dark:text-dark-text-secondary mr-0.5">…</span>
                        )}
                        {visibleTrail.map((id, i) => {
                            const absIdx = trailStart + i;
                            const isCurrent = absIdx === lexiconHistoryIndex;
                            return (
                                <React.Fragment key={`${id}-${absIdx}`}>
                                    {i > 0 && <ChevronRight size={11} className="text-light-text-secondary opacity-60 shrink-0" />}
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

                <form onSubmit={handleSearch} className="relative group">
                    <Search
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-light-text-secondary dark:text-dark-text-secondary group-focus-within:text-primary transition-colors"
                        size={14}
                    />
                    <input
                        type="text"
                        data-testid="lexicon-search-input"
                        placeholder="Search Strong's ID (G26, H430, 25) or word (agape, grace)..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-white dark:bg-dark-background border border-light-border dark:border-dark-border rounded-xl pl-9 pr-8 py-2 text-xs text-light-text-primary dark:text-dark-text-primary placeholder:text-light-text-secondary/70 dark:placeholder:text-dark-text-secondary/70 focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery('');
                                setKeywordMatches([]);
                                setHasSearchedEmpty(false);
                            }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-text-secondary hover:text-light-text-primary p-0.5"
                            aria-label="Clear search"
                        >
                            <X size={13} />
                        </button>
                    )}
                </form>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-6">
                {loading ? (
                    <div className="py-16 flex flex-col items-center justify-center space-y-4">
                        <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin" />
                        <p className="text-[11px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                            Lexicon Lookup...
                        </p>
                    </div>
                ) : searchQuery.trim() && keywordMatches.length > 0 ? (
                    <div className="space-y-2.5" data-testid="lexicon-keyword-results">
                        <p className="text-[11px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                            Lexicon Matches ({keywordMatches.length})
                        </p>
                        {keywordMatches.map((m) => (
                            <button
                                key={m.id}
                                type="button"
                                onClick={() => selectEntryById(m.id)}
                                className="w-full text-left p-3 rounded-xl border border-light-border dark:border-dark-border hover:border-primary/50 hover:bg-primary/5 transition-all space-y-1"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="px-2 py-0.5 rounded bg-primary/15 text-amber-800 dark:text-amber-300 text-[10px] font-black uppercase">
                                            {m.id}
                                        </span>
                                        <span
                                            dir={m.id.startsWith('H') ? 'rtl' : 'ltr'}
                                            className="font-serif text-base font-bold text-light-text-primary dark:text-dark-text-primary"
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
                                        <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 shrink-0">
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
                    <div
                        data-testid="lexicon-empty-search"
                        className="py-12 px-4 text-center rounded-2xl border border-light-border dark:border-dark-border bg-light-background/40 dark:bg-dark-background/40 space-y-2"
                    >
                        <p className="text-sm font-bold text-light-text-primary dark:text-dark-text-primary">
                            No lexicon entries matched &ldquo;{searchQuery.trim()}&rdquo;
                        </p>
                        <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                            Try a Strong&apos;s ID (e.g. G26, H430, 25), an English word (grace, peace), or a transliteration (agape, chesed, logos).
                        </p>
                    </div>
                ) : entry ? (
                    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-200">
                        {/* Word Heading & Quick Action Bar */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2.5 py-0.5 bg-primary/15 text-amber-800 dark:text-amber-300 text-[11px] font-black rounded-md uppercase tracking-tight">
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
                                <button
                                    type="button"
                                    onClick={() => {
                                        const { setSearchOpen, setSearchQuery: setBibleSearchQuery, executeSearch } = useBibleStore.getState();
                                        const { openRightSidebar: openRight, isBibleModalOpen } = useUIStore.getState();
                                        setBibleSearchQuery(entry.id);
                                        setSearchOpen(true);
                                        if (!isIndependent && !isBibleModalOpen) {
                                            openRight('bible');
                                        }
                                        executeSearch(entry.id);
                                    }}
                                    data-testid="lexicon-search-occurrences"
                                    className="px-2 py-1 min-h-[28px] bg-primary/10 text-amber-800 dark:text-amber-300 hover:bg-primary/20 rounded-lg transition-all flex items-center gap-1.5"
                                    title={`Search all canonical Scripture occurrences of ${entry.id}`}
                                >
                                    <Search size={12} />
                                    <span className="text-[10px] font-black uppercase tracking-wider leading-none">
                                        Occurrences
                                    </span>
                                </button>

                                <div className="ml-auto flex items-center gap-1">
                                    <button
                                        type="button"
                                        data-testid="lexicon-copy-btn"
                                        onClick={handleCopyEntry}
                                        className="p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:text-primary hover:border-primary/50 transition-all"
                                        title="Copy definition"
                                        aria-label="Copy Strong's definition"
                                    >
                                        {copied ? <Check size={14} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={14} />}
                                    </button>
                                    <button
                                        type="button"
                                        data-testid="lexicon-insert-btn"
                                        onClick={handleInsertIntoNote}
                                        className="p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:text-primary hover:border-primary/50 transition-all"
                                        title="Insert definition into active note"
                                        aria-label="Insert definition into active note"
                                    >
                                        <FilePlus2 size={14} />
                                    </button>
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
                                        className={`p-1.5 min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg border transition-all ${
                                            isItemPinned(entry.id)
                                                ? 'bg-primary text-[#121212] border-primary shadow-md shadow-primary/20'
                                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:text-primary hover:border-primary/50'
                                        }`}
                                        title="Pin to Research"
                                        aria-label="Pin Strong's entry to Research"
                                    >
                                        <Pin size={14} />
                                    </button>
                                </div>
                            </div>

                            <h2
                                dir={isHebrew ? 'rtl' : 'ltr'}
                                style={{
                                    fontFamily: isHebrew
                                        ? '"SBL Hebrew", "Ezra SIL", "Times New Roman", "Segoe UI", serif'
                                        : '"SBL Greek", "Gentium Plus", "Palatino Linotype", "Times New Roman", Georgia, serif',
                                }}
                                className={`text-4xl text-light-text-primary dark:text-dark-text-primary ${
                                    isHebrew ? 'text-right leading-relaxed' : 'leading-tight'
                                }`}
                            >
                                {entry.lemma}
                            </h2>

                            {entry.gloss && (
                                <p className="text-sm font-bold text-amber-800 dark:text-amber-300">
                                    &ldquo;{entry.gloss}&rdquo;
                                </p>
                            )}

                            {/* Interactive Zero-Bloat Audio Pronunciation Control */}
                            <StrongsPronunciationControl entry={entry} />
                        </div>

                        {/* Strong's / Scholarly Definition Card (with clickable cross-references) */}
                        {entry.strongs_def && (
                            <div className="space-y-2.5">
                                <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                                    <BookOpen size={14} />
                                    <span>Lexicon Definition</span>
                                </div>
                                <div className="text-[15px] leading-relaxed text-light-text-primary dark:text-dark-text-primary font-serif whitespace-pre-line">
                                    <StrongsLinkedText
                                        text={entry.strongs_def}
                                        currentEntryId={entry.id}
                                        onSelectStrongsId={selectEntryById}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Derivation & Root Cross-References */}
                        {entry.derivation && (
                            <div className="space-y-2.5">
                                <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                                    <Link2 size={14} />
                                    <span>Derivation &amp; Root Words</span>
                                </div>
                                <p
                                    data-testid="lexicon-derivation"
                                    className="text-sm leading-relaxed text-light-text-main dark:text-dark-text-main italic bg-light-background/70 dark:bg-dark-background/60 p-4 rounded-xl border border-light-border dark:border-dark-border"
                                >
                                    <StrongsLinkedText
                                        text={entry.derivation}
                                        currentEntryId={entry.id}
                                        onSelectStrongsId={selectEntryById}
                                    />
                                </p>
                            </div>
                        )}

                        {/* Other Biblical Uses / Disambiguated Senses (if present in STEPBible) */}
                        {entry.senses && entry.senses.length > 0 && (
                            <div className="space-y-2">
                                <p className="text-[11px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                                    Other Biblical Uses
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                    {entry.senses.map((s, idx) => (
                                        <span
                                            key={idx}
                                            className="px-2.5 py-1 rounded-lg text-xs bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary"
                                        >
                                            {s}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* KJV Translation Usage */}
                        {entry.kjv_def && (
                            <div className="p-4 bg-primary/8 rounded-2xl border border-primary/20">
                                <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-amber-800 dark:text-amber-300 mb-2">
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

                        {/* Compact Open-License Attribution */}
                        <p className="text-[10px] text-light-text-secondary dark:text-dark-text-secondary leading-relaxed pt-2 border-t border-light-border/50 dark:border-dark-border/50">
                            Lexicon &amp; Interlinear data: Tyndale House, Cambridge /{' '}
                            <a
                                href="https://www.stepbible.org"
                                target="_blank"
                                rel="noreferrer"
                                className="underline hover:text-primary"
                            >
                                STEPBible.org
                            </a>{' '}
                            (CC BY 4.0) &amp; Open Scriptures Strong&apos;s (CC-BY-SA).
                        </p>
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-10 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-light-background dark:bg-dark-background flex items-center justify-center mb-4 border border-light-border dark:border-dark-border">
                            <Hash size={20} className="text-primary" />
                        </div>
                        <h3 className="text-xs font-black uppercase tracking-widest text-light-text-primary dark:text-dark-text-primary mb-2">
                            Lexicon Ready
                        </h3>
                        <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary leading-relaxed max-w-[230px]">
                            Search any English keyword (&ldquo;grace&rdquo;), transliteration (&ldquo;agape&rdquo;, &ldquo;chesed&rdquo;), Strong&apos;s ID (G26, H430), or tap an interlinear word.
                        </p>
                        <div className="mt-5 flex flex-col items-center">
                            <span className="text-[10px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary mb-2">
                                Quick Lookups
                            </span>
                            <div className="flex flex-wrap justify-center gap-1.5 max-w-[260px]">
                                {[
                                    { id: 'G26', label: 'Agape (G26)' },
                                    { id: 'G2316', label: 'God (G2316)' },
                                    { id: 'G3056', label: 'Word (G3056)' },
                                    { id: 'H2617', label: 'Chesed (H2617)' },
                                    { id: 'H7965', label: 'Shalom (H7965)' },
                                ].map((pill) => (
                                    <button
                                        key={pill.id}
                                        type="button"
                                        onClick={() => selectEntryById(pill.id)}
                                        className="px-2.5 py-1.5 rounded-full text-[11px] font-bold bg-primary/12 text-amber-800 dark:text-amber-300 border border-primary/30 hover:bg-primary hover:text-[#121212] transition-all cursor-pointer"
                                    >
                                        {pill.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* Recent Lookups Section (fixed stale highlight: uses entry?.id === h) */}
                {recentIds.length > 0 && (
                    <div className="pt-6 border-t border-light-border dark:border-dark-border">
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-light-text-secondary dark:text-dark-text-secondary">
                                <Clock size={12} />
                                <span>Recent Lookups</span>
                            </div>
                            <button
                                type="button"
                                onClick={clearHistory}
                                className="p-1 text-light-text-secondary hover:text-red-500 transition-colors"
                                title="Clear History"
                                aria-label="Clear recent Strong's lookups"
                            >
                                <Trash2 size={13} />
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {recentIds.map((h) => {
                                const isActiveChip = entry?.id === h;
                                return (
                                    <button
                                        key={h}
                                        type="button"
                                        onClick={() => selectEntryById(h)}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                                            isActiveChip
                                                ? 'bg-primary text-[#121212] border-primary shadow-sm'
                                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:border-primary/50'
                                        }`}
                                    >
                                        {h}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
