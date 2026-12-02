import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Pin, Copy, Check, BookOpen, GitBranch, Loader2, ExternalLink, ArrowLeft, Link2 } from 'lucide-react';
import { db } from '@/lib/db';
import type { StrongsEntry, TSKReferenceItem } from '@/types/database';
import { useUIStore } from '@/stores/uiStore';
import { useBibleStore } from '@/stores/bibleStore';
import { parseScriptureReference } from '@/lib/scriptureParser';
import { fetchSelectedVerses } from '@/lib/bible/bibleProvider';
import { resolveBibleCopyright } from '@/lib/bible/bibleCopyrights';
import { joinSelectedVersesPlain } from '@/lib/bible/verseSelection';
import { referenceDataService } from '@/lib/bible/ReferenceDataService';
import { normalizeStrongsId } from '@/lib/bible/strongsCrossRef';
import { decodeMorphology } from '@/lib/bible/morphologyDecoder';
import { StrongsLinkedText } from './StrongsLinkedText';
import { StrongsPronunciationControl } from './StrongsPronunciationControl';

interface LectioStudyPopoverProps {
    verse: { book: string; chapter: number; verse: number; text: string };
    strongsId?: string | null;
    wordText?: string | null;
    versionId: string;
    onPinVerse: (text: string, ref: string) => void;
    onClose: () => void;
}

export const LectioStudyPopover: React.FC<LectioStudyPopoverProps> = ({
    verse,
    strongsId,
    wordText,
    versionId,
    onPinVerse,
    onClose
}) => {
    const { isMobile, showToast } = useUIStore();
    const [activeTab, setActiveTab] = useState<'strongs' | 'crossrefs'>(strongsId ? 'strongs' : 'crossrefs');
    const [strongsTrail, setStrongsTrail] = useState<string[]>(() => (strongsId ? [normalizeStrongsId(strongsId)] : []));
    const [strongsEntry, setStrongsEntry] = useState<StrongsEntry | null>(null);
    const [loadingStrongs, setLoadingStrongs] = useState(false);
    const [tskRefs, setTskRefs] = useState<TSKReferenceItem[]>([]);
    const [loadingTsk, setLoadingTsk] = useState(false);
    const [copied, setCopied] = useState(false);
    const [selectedCrossRef, setSelectedCrossRef] = useState<{
        displayRef: string;
        book: string;
        chapter: number;
        verse: number;
        text: string;
        resolvedVersion: string;
    } | null>(null);
    const [loadingCrossRefPreview, setLoadingCrossRefPreview] = useState(false);

    useEffect(() => {
        setActiveTab(strongsId ? 'strongs' : 'crossrefs');
        setStrongsTrail(strongsId ? [normalizeStrongsId(strongsId)] : []);
        setSelectedCrossRef(null);
    }, [strongsId, verse.book, verse.chapter, verse.verse]);

    const activeStrongsId = strongsTrail.length > 0 ? strongsTrail[strongsTrail.length - 1] : null;
    const handleJumpStrongs = (targetId: string) => {
        const norm = normalizeStrongsId(targetId);
        if (!norm || norm === activeStrongsId) return;
        setStrongsTrail((prev) => [...prev, norm]);
    };
    const handleBackStrongs = () => {
        setStrongsTrail((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
    };

    const handlePreviewCrossRef = async (refItem: TSKReferenceItem) => {
        const parsed = parseScriptureReference(refItem.displayRef);
        if (!parsed) {
            onPinVerse(`(Cross-reference to ${refItem.displayRef})`, verseRef);
            showToast(`Pinned cross-reference ${refItem.displayRef} to journal!`, 'success');
            return;
        }
        setLoadingCrossRefPreview(true);
        try {
            const startV = parsed.verse || 1;
            const endV = parsed.verseEnd && parsed.verseEnd >= startV ? Math.min(parsed.verseEnd, startV + 4) : startV;
            const nums: number[] = [];
            for (let n = startV; n <= endV; n++) nums.push(n);

            const { verses: fetched, resolvedVersionId } = await fetchSelectedVerses(
                versionId,
                parsed.book,
                parsed.chapter,
                nums
            );
            const plain = fetched.length > 0
                ? joinSelectedVersesPlain(fetched)
                : 'Verse text unavailable offline for this reference.';

            const resolvedAbbr = resolveBibleCopyright(resolvedVersionId, {
                onlineVersions: useBibleStore.getState().enabledOnlineVersions,
            }).abbreviation;

            setSelectedCrossRef({
                displayRef: refItem.displayRef,
                book: parsed.book,
                chapter: parsed.chapter,
                verse: startV,
                text: plain,
                resolvedVersion: resolvedAbbr,
            });
        } catch (err) {
            console.error('Failed to preview cross-ref:', err);
            showToast('Could not load cross-reference preview.', 'error');
        } finally {
            setLoadingCrossRefPreview(false);
        }
    };

    const verseRef = `${verse.book} ${verse.chapter}:${verse.verse}`;
    const verseKey = `${verse.book.toLowerCase()}-${verse.chapter}-${verse.verse}`;

    // 1. Fetch Strong's Entry for active word in the popover's navigation trail
    useEffect(() => {
        if (!activeStrongsId) {
            setStrongsEntry(null);
            return;
        }
        setLoadingStrongs(true);
        const normId = normalizeStrongsId(activeStrongsId);
        db.strongsEntries.get(normId).then(res => {
            setStrongsEntry(res || null);
            setLoadingStrongs(false);
        }).catch(err => {
            console.error('Failed to load Strongs entry:', err);
            setLoadingStrongs(false);
        });
    }, [activeStrongsId]);

    // 2. Fetch TSK Cross References (auto-installing offline TSK dataset if not yet ingested)
    useEffect(() => {
        let cancelled = false;
        setLoadingTsk(true);
        const loadTsk = async () => {
            try {
                const installed = await referenceDataService.isTSKInstalled();
                if (!installed) {
                    await referenceDataService.installTSK();
                }
                let refs = await referenceDataService.getTSKRefs(verseKey);
                if (refs.length === 0 && verse.book.includes(' ')) {
                    refs = await referenceDataService.getTSKRefs(
                        `${verse.book.toLowerCase().replace(/\s+/g, '-')}-${verse.chapter}-${verse.verse}`
                    );
                }
                if (!cancelled) {
                    setTskRefs(refs.slice(0, 12));
                }
            } catch (err) {
                console.error('Failed to load TSK refs:', err);
            } finally {
                if (!cancelled) setLoadingTsk(false);
            }
        };
        void loadTsk();
        return () => {
            cancelled = true;
        };
    }, [verseKey, verse.book, verse.chapter, verse.verse]);

    const handleCopy = () => {
        navigator.clipboard.writeText(`"${verse.text}" — ${verseRef}`);
        setCopied(true);
        showToast('Verse copied to clipboard', 'success');
        setTimeout(() => setCopied(false), 2000);
    };

    const handlePinToJournal = () => {
        let pinText = verse.text;
        if (strongsEntry && activeTab === 'strongs') {
            pinText += ` [${strongsEntry.id} ${strongsEntry.lemma} (${strongsEntry.xlit}): ${strongsEntry.strongs_def}]`;
        }
        onPinVerse(pinText, verseRef);
        showToast(`Pinned ${verseRef} to journal!`, 'success');
    };

    return (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4">
            {/* Backdrop */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
                className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            />

            {/* Modal Sheet / Popover Container */}
            <motion.div
                initial={{ opacity: 0, y: isMobile ? 100 : 20, scale: isMobile ? 1 : 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: isMobile ? 100 : 20, scale: isMobile ? 1 : 0.95 }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                className="relative w-full sm:max-w-md bg-light-surface dark:bg-dark-surface border-t sm:border border-light-border dark:border-dark-border rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh] z-10"
            >
                {/* Header */}
                <div className="p-4 border-b border-light-border dark:border-dark-border flex items-center justify-between shrink-0 bg-light-background/50 dark:bg-dark-background/50">
                    <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-serif font-black text-xs">
                            {verse.verse}
                        </div>
                        <div>
                            <h3 className="font-serif font-bold text-sm text-light-text-primary dark:text-dark-text-primary">
                                {verseRef}
                            </h3>
                            <p className="text-[10px] text-light-text-disabled uppercase font-black tracking-wider flex items-center gap-1">
                                <span>Lectio Companion</span>
                                <span>•</span>
                                <span>{resolveBibleCopyright(versionId, { onlineVersions: useBibleStore.getState().enabledOnlineVersions }).abbreviation}</span>
                                {wordText && <span>• "{wordText}"</span>}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1">
                        <button
                            onClick={handleCopy}
                            className="p-2 rounded-full hover:bg-light-sidebar dark:hover:bg-dark-elevated text-light-text-secondary dark:text-dark-text-secondary transition-all"
                            title="Copy Verse Text"
                        >
                            {copied ? <Check size={16} className="text-emerald-500" /> : <Copy size={16} />}
                        </button>
                        <button
                            onClick={handlePinToJournal}
                            className="p-2 rounded-full hover:bg-primary/10 text-primary transition-all"
                            title="Pin into Active Journal Note"
                        >
                            <Pin size={16} />
                        </button>
                        <button
                            onClick={onClose}
                            className="p-2 rounded-full hover:bg-light-sidebar dark:hover:bg-dark-elevated text-light-text-secondary dark:text-dark-text-secondary transition-all"
                            title="Close"
                        >
                            <X size={16} />
                        </button>
                    </div>
                </div>

                {/* Verse Text Card */}
                <div className="px-4 py-3 bg-light-background/60 dark:bg-dark-background/30 border-b border-light-border dark:border-dark-border text-xs font-serif italic text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                    "{verse.text}"
                </div>

                {/* Tabs */}
                <div className="flex border-b border-light-border dark:border-dark-border shrink-0 bg-light-surface dark:bg-dark-surface">
                    {activeStrongsId && (
                        <button
                            onClick={() => setActiveTab('strongs')}
                            className={`flex-1 py-2.5 text-xs font-bold transition-all border-b-2 flex items-center justify-center gap-1.5 ${
                                activeTab === 'strongs'
                                    ? 'border-primary text-primary bg-primary/5'
                                    : 'border-transparent text-light-text-secondary hover:text-light-text-primary'
                            }`}
                        >
                            <BookOpen size={14} />
                            <span>Strong&apos;s ({activeStrongsId})</span>
                        </button>
                    )}
                    <button
                        onClick={() => setActiveTab('crossrefs')}
                        className={`flex-1 py-2.5 text-xs font-bold transition-all border-b-2 flex items-center justify-center gap-1.5 ${
                            activeTab === 'crossrefs'
                                ? 'border-primary text-primary bg-primary/5'
                                : 'border-transparent text-light-text-disabled hover:text-light-text-secondary'
                        }`}
                    >
                        <GitBranch size={14} />
                        <span>TSK Cross References ({tskRefs.length})</span>
                    </button>
                </div>

                {/* Body Content */}
                <div className="p-4 overflow-y-auto custom-scrollbar flex-1 space-y-4">
                    {activeTab === 'strongs' && activeStrongsId && (
                        <div>
                            {loadingStrongs ? (
                                <div className="py-8 flex flex-col items-center justify-center gap-2 text-light-text-secondary">
                                    <Loader2 className="animate-spin text-primary" size={24} />
                                    <p className="text-xs">Loading lexical entry...</p>
                                </div>
                            ) : strongsEntry ? (
                                <div className="space-y-3">
                                    {/* Back Navigation Bar when following derivation cross-references */}
                                    {strongsTrail.length > 1 && (
                                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-border/60 dark:border-dark-border/60">
                                            <button
                                                type="button"
                                                data-testid="lectio-strongs-back-btn"
                                                onClick={handleBackStrongs}
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primary/10 text-amber-800 dark:text-amber-300 hover:bg-primary/20 text-[11px] font-bold transition-colors"
                                            >
                                                <ArrowLeft size={12} />
                                                <span>Back to {strongsTrail[strongsTrail.length - 2]}</span>
                                            </button>
                                            <span className="text-[10px] font-mono text-light-text-secondary dark:text-dark-text-secondary truncate">
                                                {strongsTrail.join(' › ')}
                                            </span>
                                        </div>
                                    )}

                                    <div className="flex items-start justify-between gap-2">
                                        <div className="space-y-0.5 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span
                                                    dir={strongsEntry.id.startsWith('H') ? 'rtl' : 'ltr'}
                                                    className="text-2xl font-bold font-serif text-light-text-primary dark:text-dark-text-primary"
                                                >
                                                    {strongsEntry.lemma}
                                                </span>
                                                {strongsEntry.gloss && (
                                                    <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                                                        &ldquo;{strongsEntry.gloss}&rdquo;
                                                    </span>
                                                )}
                                            </div>
                                            {strongsEntry.morph && (
                                                <span className="inline-block text-[10px] font-semibold text-light-text-secondary dark:text-dark-text-secondary">
                                                    {decodeMorphology(strongsEntry.morph)?.fullLabel || strongsEntry.morph}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-primary/15 text-amber-800 dark:text-amber-300 border border-primary/25 shrink-0">
                                            {strongsEntry.id}
                                        </span>
                                    </div>

                                    <StrongsPronunciationControl entry={strongsEntry} compact />

                                    <div className="p-3 bg-light-background dark:bg-dark-background/60 rounded-xl border border-light-border dark:border-dark-border space-y-1.5">
                                        <p className="text-[10px] uppercase font-black tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                            Lexicon Definition
                                        </p>
                                        <div className="text-xs text-light-text-primary dark:text-dark-text-primary font-serif leading-relaxed whitespace-pre-line">
                                            <StrongsLinkedText
                                                text={strongsEntry.strongs_def}
                                                currentEntryId={strongsEntry.id}
                                                onSelectStrongsId={handleJumpStrongs}
                                            />
                                        </div>
                                    </div>

                                    {strongsEntry.derivation && (
                                        <div className="p-3 bg-light-background/60 dark:bg-dark-background/40 rounded-xl border border-light-border/70 dark:border-dark-border/70 space-y-1">
                                            <p className="text-[10px] uppercase font-black tracking-wider text-light-text-secondary dark:text-dark-text-secondary flex items-center gap-1">
                                                <Link2 size={11} />
                                                <span>Derivation &amp; Root Words</span>
                                            </p>
                                            <p className="text-xs italic text-light-text-main dark:text-dark-text-main leading-relaxed">
                                                <StrongsLinkedText
                                                    text={strongsEntry.derivation}
                                                    currentEntryId={strongsEntry.id}
                                                    onSelectStrongsId={handleJumpStrongs}
                                                />
                                            </p>
                                        </div>
                                    )}

                                    {strongsEntry.kjv_def && (
                                        <div className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary leading-normal">
                                            <strong className="text-light-text-primary dark:text-dark-text-primary uppercase text-[9px] block mb-0.5">
                                                KJV Translation Usage:
                                            </strong>
                                            <StrongsLinkedText
                                                text={strongsEntry.kjv_def}
                                                currentEntryId={strongsEntry.id}
                                                onSelectStrongsId={handleJumpStrongs}
                                            />
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <p className="text-xs text-center py-6 text-light-text-secondary italic">
                                    No lexical definition found for {activeStrongsId}.
                                </p>
                            )}
                        </div>
                    )}

                    {activeTab === 'crossrefs' && (
                        <div>
                            {loadingTsk ? (
                                <div className="py-8 flex flex-col items-center justify-center gap-2 text-light-text-disabled">
                                    <Loader2 className="animate-spin text-primary" size={24} />
                                    <p className="text-xs">Finding cross-references...</p>
                                </div>
                            ) : tskRefs.length > 0 ? (
                                <div className="space-y-3">
                                    <p className="text-[10px] uppercase font-black tracking-wider text-light-text-disabled">
                                        Treasury of Scripture Knowledge — Tap any chip to read
                                    </p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {tskRefs.map((ref, idx) => {
                                            const isPreviewing = selectedCrossRef?.displayRef === ref.displayRef;
                                            return (
                                                <button
                                                    type="button"
                                                    key={idx}
                                                    data-testid={`lectio-tsk-chip-${idx}`}
                                                    onClick={() => void handlePreviewCrossRef(ref)}
                                                    className={`p-2.5 min-h-[40px] rounded-xl border cursor-pointer transition-all flex items-center justify-between text-left group ${
                                                        isPreviewing
                                                            ? 'bg-primary/15 border-primary text-primary shadow-sm'
                                                            : 'bg-light-background hover:bg-light-sidebar dark:bg-dark-background/50 dark:hover:bg-dark-elevated border-light-border dark:border-dark-border'
                                                    }`}
                                                >
                                                    <span className={`text-xs font-bold truncate ${isPreviewing ? 'text-primary' : 'text-light-text-primary dark:text-dark-text-primary group-hover:text-primary'}`}>
                                                        {ref.displayRef}
                                                    </span>
                                                    <BookOpen size={12} className={isPreviewing ? 'text-primary shrink-0' : 'opacity-50 group-hover:opacity-100 text-primary shrink-0'} />
                                                </button>
                                            );
                                        })}
                                    </div>

                                    {loadingCrossRefPreview && (
                                        <div className="p-3 rounded-xl bg-light-background dark:bg-dark-background/60 border border-light-border dark:border-dark-border flex items-center gap-2 text-xs text-light-text-secondary">
                                            <Loader2 size={14} className="animate-spin text-primary" />
                                            <span>Loading decrypted verse preview...</span>
                                        </div>
                                    )}

                                    {selectedCrossRef && !loadingCrossRefPreview && (
                                        <div
                                            data-testid="lectio-tsk-preview"
                                            className="p-3.5 rounded-2xl bg-primary/5 border border-primary/25 space-y-2.5"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs font-black text-primary">
                                                    {selectedCrossRef.displayRef}
                                                </span>
                                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                                    {selectedCrossRef.resolvedVersion}
                                                </span>
                                            </div>
                                            <p className="text-xs font-serif leading-relaxed text-light-text-primary dark:text-dark-text-primary">
                                                "{selectedCrossRef.text}"
                                            </p>
                                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                                <button
                                                    type="button"
                                                    data-testid="lectio-tsk-pin-quote-btn"
                                                    onClick={() => {
                                                        onPinVerse(selectedCrossRef.text, `${selectedCrossRef.displayRef} (${selectedCrossRef.resolvedVersion})`);
                                                        showToast(`Quoted ${selectedCrossRef.displayRef} in journal!`, 'success');
                                                    }}
                                                    className="flex-1 min-h-[36px] px-3 py-1.5 rounded-xl bg-primary text-slate-900 font-black text-[11px] flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                                                >
                                                    <Pin size={12} />
                                                    <span>Quote in Journal</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    data-testid="lectio-tsk-open-mini-bible-btn"
                                                    onClick={() => {
                                                        useBibleStore.getState().setBibleFocus({
                                                            book: selectedCrossRef.book,
                                                            chapter: selectedCrossRef.chapter,
                                                            verse: selectedCrossRef.verse,
                                                        });
                                                        onClose();
                                                        useUIStore.setState({ isBibleModalOpen: true });
                                                    }}
                                                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface text-[11px] font-bold text-light-text-primary dark:text-dark-text-primary hover:border-primary/40 hover:text-primary flex items-center gap-1.5 transition-colors"
                                                >
                                                    <ExternalLink size={12} />
                                                    <span>Mini Bible</span>
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="text-center py-8 text-light-text-disabled text-xs space-y-1">
                                    <p className="font-bold">No TSK cross-references found for this verse.</p>
                                    <p className="text-[10px]">Use the main study sidebar for open topical lookups.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer Action */}
                <div className="p-3 border-t border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface shrink-0 flex items-center justify-between gap-3">
                    <button
                        onClick={onClose}
                        className="flex-1 py-2 rounded-xl text-xs font-bold text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-sidebar dark:hover:bg-dark-elevated transition-colors"
                    >
                        Dismiss
                    </button>
                    <button
                        onClick={handlePinToJournal}
                        className="flex-1 py-2 rounded-xl text-xs font-black uppercase tracking-wider bg-primary text-white hover:bg-primary-hover transition-colors flex items-center justify-center gap-1.5 shadow-sm"
                    >
                        <Pin size={14} />
                        <span>Quote in Note</span>
                    </button>
                </div>
            </motion.div>
        </div>
    );
};
