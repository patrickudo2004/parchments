/**
 * MiniNoteModal — Floating Draggable Quick-Jot Note Modal (z-[175]).
 *
 * Lets readers jot down sermon/devotional thoughts right on top of Scripture Atlas
 * (or any reading view) without losing their place:
 *  - Create a brand-new note OR append directly to an existing workspace note
 *  - 1-click "Attach Current Verse" drops a clean formatted scripture blockquote
 *  - Auto-initializes offline Browser DB if a brand-new user hasn't picked storage yet
 */
import React, { useEffect, useRef, useState } from 'react';
import { motion, useDragControls } from 'framer-motion';
import { X, PenLine, BookMarked, Check, FilePlus, FolderInput, Sparkles } from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { useNoteStore } from '@/stores/noteStore';

export interface MiniNoteVerseContext {
    reference: string;
    text: string;
    versionLabel?: string;
}

interface MiniNoteModalProps {
    isOpen: boolean;
    onClose: () => void;
    contextVerse?: MiniNoteVerseContext | null;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export const MiniNoteModal: React.FC<MiniNoteModalProps> = ({
    isOpen,
    onClose,
    contextVerse,
}) => {
    const constraintsRef = useRef<HTMLDivElement | null>(null);
    const dragControls = useDragControls();
    const { isMobile, showToast, closeLeftSidebar } = useUIStore();
    const {
        notes,
        createNote,
        saveCurrentNote,
        setCurrentNote,
        hasStudyspace,
        storageFoundation,
        selectStorageFoundation,
    } = useNoteStore();

    const [mode, setMode] = useState<'new' | 'append'>('new');
    const [targetNoteId, setTargetNoteId] = useState<string>('');
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [attachedVerses, setAttachedVerses] = useState<MiniNoteVerseContext[]>([]);
    const [isSaving, setIsSaving] = useState(false);
    const [justSaved, setJustSaved] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        setJustSaved(false);
        if (contextVerse && !title.trim()) {
            setTitle(`Study Note — ${contextVerse.reference}`);
        }
        if (notes.length > 0 && !targetNoteId) {
            const latest = [...notes].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];
            if (latest) setTargetNoteId(latest.id);
        }
    }, [isOpen, contextVerse?.reference]);

    if (!isOpen) return null;

    const handleAttachCurrentVerse = () => {
        if (!contextVerse) return;
        if (attachedVerses.some((v) => v.reference === contextVerse.reference)) {
            showToast(`${contextVerse.reference} is already attached`, 'info');
            return;
        }
        setAttachedVerses((prev) => [...prev, contextVerse]);
        if (!title.trim()) {
            setTitle(`Study Note — ${contextVerse.reference}`);
        }
    };

    const removeAttached = (ref: string) => {
        setAttachedVerses((prev) => prev.filter((v) => v.reference !== ref));
    };

    const buildHtmlSnippet = (): string => {
        const blocks: string[] = [];
        for (const v of attachedVerses) {
            const verBadge = v.versionLabel ? ` (${escapeHtml(v.versionLabel.toUpperCase())})` : '';
            blocks.push(
                `<blockquote><p>&ldquo;${escapeHtml(v.text)}&rdquo;</p><p><strong>— ${escapeHtml(v.reference)}${verBadge}</strong></p></blockquote>`
            );
        }
        const trimmedBody = body.trim();
        if (trimmedBody) {
            const paras = trimmedBody
                .split(/\n{2,}/)
                .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`);
            blocks.push(...paras);
        }
        return blocks.join('\n') || '<p></p>';
    };

    const handleSave = async () => {
        if (!body.trim() && attachedVerses.length === 0) {
            showToast('Write a thought or attach a verse before saving.', 'info');
            return;
        }

        setIsSaving(true);
        try {
            if (!hasStudyspace && storageFoundation === null) {
                await selectStorageFoundation('browser');
                if (isMobile) closeLeftSidebar();
            }

            const snippetHtml = buildHtmlSnippet();

            if (mode === 'append' && targetNoteId) {
                const target = useNoteStore.getState().notes.find((n) => n.id === targetNoteId);
                if (target) {
                    const combined = `${target.content || ''}\n<hr/>\n${snippetHtml}\n<p></p>`;
                    setCurrentNote({ ...target, content: combined });
                    await saveCurrentNote(target.title, combined, target.id);
                    showToast(`Appended thought to "${target.title}"!`, 'success');
                }
            } else {
                const finalTitle =
                    title.trim() ||
                    (contextVerse ? `Study Note — ${contextVerse.reference}` : 'Atlas Reflection');
                const created = await createNote(null, finalTitle);
                if (created) {
                    const fullHtml = `<h1>${escapeHtml(finalTitle)}</h1>\n${snippetHtml}\n<p></p>`;
                    setCurrentNote({ ...created, title: finalTitle, content: fullHtml });
                    await saveCurrentNote(finalTitle, fullHtml, created.id);
                    showToast(`Saved "${finalTitle}" to your workspace!`, 'success');
                }
            }

            setJustSaved(true);
            setBody('');
            setAttachedVerses([]);
            setTimeout(() => setJustSaved(false), 1800);
        } catch (err) {
            console.error('[MiniNoteModal] Save failed:', err);
            showToast('Could not save note. Check workspace storage.', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const sortedNotes = [...notes].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    return (
        <div
            ref={constraintsRef}
            data-testid="mini-note-modal"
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
                initial={{ opacity: 0, scale: isMobile ? 1 : 0.94, y: isMobile ? 80 : 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: isMobile ? 1 : 0.94, y: isMobile ? 80 : 20 }}
                className={`pointer-events-auto relative bg-white dark:bg-dark-surface shadow-2xl flex flex-col border border-light-border dark:border-dark-border overflow-hidden ${
                    isMobile ? 'w-full h-[80vh] max-h-[80vh] rounded-t-3xl border-b-0' : 'rounded-2xl'
                }`}
                style={
                    isMobile
                        ? { width: '100vw', maxWidth: '100vw' }
                        : {
                              width: '480px',
                              height: '520px',
                              resize: 'both',
                              minWidth: '340px',
                              maxWidth: '92vw',
                              minHeight: '360px',
                              maxHeight: '88vh',
                          }
                }
            >
                {/* Header (Drag Handle on Desktop) */}
                <div
                    className={`flex items-center justify-between gap-2 px-4 py-3 border-b border-light-border dark:border-dark-border bg-light-background/90 dark:bg-dark-background/90 select-none shrink-0 ${
                        isMobile ? '' : 'cursor-move'
                    }`}
                    onPointerDown={(e) => {
                        if (!isMobile) dragControls.start(e);
                    }}
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-primary/15 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
                            <PenLine size={16} />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-[10px] font-black uppercase tracking-widest text-amber-800 dark:text-amber-300 leading-none mb-0.5">
                                Mini Note · Quick Jot
                            </h3>
                            <p className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary truncate">
                                Capture inspiration without leaving your passage
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        data-testid="mini-note-close-btn"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={onClose}
                        className="p-1.5 rounded-full hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary cursor-pointer"
                        aria-label="Close Mini Note"
                    >
                        <X size={17} />
                    </button>
                </div>

                {/* Mode Switcher: New Note vs Append to Existing */}
                <div className="px-4 pt-3 pb-2 flex items-center gap-1.5 shrink-0">
                    <button
                        type="button"
                        onClick={() => setMode('new')}
                        className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer ${
                            mode === 'new'
                                ? 'bg-primary/15 text-amber-900 dark:text-primary border-primary/40'
                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border text-light-text-secondary'
                        }`}
                    >
                        <FilePlus size={13} /> New Note
                    </button>
                    <button
                        type="button"
                        disabled={sortedNotes.length === 0}
                        onClick={() => setMode('append')}
                        className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            mode === 'append'
                                ? 'bg-primary/15 text-amber-900 dark:text-primary border-primary/40'
                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border text-light-text-secondary'
                        }`}
                    >
                        <FolderInput size={13} /> Append to Existing
                    </button>
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3 custom-scrollbar">
                    {mode === 'new' ? (
                        <input
                            type="text"
                            data-testid="mini-note-title-input"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Note title (e.g. Covenant Echoes in Genesis 1 & John 1)..."
                            className="w-full px-3 py-2 rounded-xl text-sm font-bold bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:border-primary"
                        />
                    ) : (
                        <select
                            data-testid="mini-note-append-select"
                            value={targetNoteId}
                            onChange={(e) => setTargetNoteId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:border-primary"
                        >
                            {sortedNotes.map((n) => (
                                <option key={n.id} value={n.id}>
                                    {n.title || 'Untitled Note'}
                                </option>
                            ))}
                        </select>
                    )}

                    {/* 1-Click Attach Current Verse Banner */}
                    {contextVerse && (
                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25">
                            <div className="min-w-0">
                                <p className="text-[11px] font-bold text-amber-900 dark:text-amber-300 truncate">
                                    Active verse: {contextVerse.reference}
                                </p>
                                <p className="text-[10px] text-light-text-secondary dark:text-dark-text-secondary truncate">
                                    {contextVerse.text}
                                </p>
                            </div>
                            <button
                                type="button"
                                data-testid="mini-note-attach-verse-btn"
                                onClick={handleAttachCurrentVerse}
                                className="px-2.5 py-1.5 rounded-lg bg-primary text-[#121212] text-[11px] font-black shrink-0 hover:bg-primary-hover transition-colors flex items-center gap-1 cursor-pointer active:scale-95"
                            >
                                <BookMarked size={12} /> Attach
                            </button>
                        </div>
                    )}

                    {/* Attached Scripture Quotes */}
                    {attachedVerses.length > 0 && (
                        <div className="space-y-1.5">
                            {attachedVerses.map((v) => (
                                <div
                                    key={v.reference}
                                    data-testid="mini-note-attached-quote"
                                    className="p-2.5 rounded-xl bg-light-background dark:bg-dark-background border-l-4 border-primary text-xs space-y-1 relative"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-primary text-[11px]">
                                            {v.reference} {v.versionLabel ? `(${v.versionLabel.toUpperCase()})` : ''}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => removeAttached(v.reference)}
                                            className="text-light-text-secondary hover:text-red-500 cursor-pointer"
                                            aria-label={`Remove ${v.reference}`}
                                        >
                                            <X size={12} />
                                        </button>
                                    </div>
                                    <p className="font-serif italic text-light-text-secondary dark:text-dark-text-secondary line-clamp-3">
                                        &ldquo;{v.text}&rdquo;
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Freeform Reflection Textarea */}
                    <textarea
                        data-testid="mini-note-body-input"
                        rows={7}
                        value={body}
                        onChange={(e) => setBody(e.target.value)}
                        placeholder="Write your reflection, sermon point, or observation..."
                        className="w-full p-3 rounded-xl text-sm font-serif leading-relaxed bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary placeholder:text-light-text-secondary/50 focus:outline-none focus:border-primary resize-none"
                    />
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t border-light-border dark:border-dark-border bg-light-background/60 dark:bg-dark-background/60 flex items-center justify-between gap-2 shrink-0">
                    <span className="text-[10px] text-light-text-secondary flex items-center gap-1">
                        <Sparkles size={11} className="text-primary" />
                        Saves directly to Parchments workspace
                    </span>
                    <button
                        type="button"
                        data-testid="mini-note-save-btn"
                        disabled={isSaving || (!body.trim() && attachedVerses.length === 0)}
                        onClick={handleSave}
                        className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-40 text-[#121212] text-xs font-black flex items-center gap-1.5 shadow-md shadow-primary/20 transition-all active:scale-95 cursor-pointer"
                    >
                        {justSaved ? (
                            <>
                                <Check size={14} /> Saved!
                            </>
                        ) : (
                            <span>{isSaving ? 'Saving...' : mode === 'append' ? 'Append to Note' : 'Save Note'}</span>
                        )}
                    </button>
                </div>
            </motion.div>
        </div>
    );
};
