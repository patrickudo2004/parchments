/**
 * MiniNoteModal — Floating Draggable & Resizable Full-Workspace Quick-Note Studio (z-[175]).
 *
 * Works seamlessly inside Scripture Atlas, Lectio Study Plan Mode, or any reading view:
 *  - Smooth pointer-based dragging (header) AND explicit corner resize grip on Desktop
 *  - 3 Workspace Modes:
 *      1) New Note — create a brand-new note directly in your active workspace
 *      2) Browse & Edit — search, open, read, and edit ANY note in your workspace (Browser DB or Local Folder!)
 *      3) Append — append reflections, scripture quotes, or Atlas study tables onto any existing note
 *  - 1-click "Attach Current Verse" or preloaded Atlas Snippet (Maps, Dimensions, Genealogies, Calendar, etc.)
 *  - 1-click "Pin to Research" shortcut
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useDragControls } from 'framer-motion';
import {
    X,
    PenLine,
    BookMarked,
    Check,
    FilePlus,
    FolderInput,
    FolderOpen,
    Sparkles,
    Search,
    Pin,
    Loader2,
    FileText,
    GripHorizontal,
} from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { useNoteStore } from '@/stores/noteStore';
import {
    type AtlasNoteSnippet,
    escapeAtlasHtml,
    noteHtmlToEditableMarkdown,
    editableMarkdownToNoteHtml,
    pinAtlasSnippetToResearch,
} from '@/lib/atlas/atlasNoteBridge';

export interface MiniNoteVerseContext {
    reference: string;
    text: string;
    versionLabel?: string;
}

interface MiniNoteModalProps {
    isOpen: boolean;
    onClose: () => void;
    contextVerse?: MiniNoteVerseContext | null;
    incomingSnippet?: AtlasNoteSnippet | null;
    /** Optional initial note ID to open immediately in Browse & Edit mode */
    initialNoteId?: string | null;
    /** When true (e.g. Lectio Float Note), never hijack or overwrite the docked global currentNote! */
    preserveCurrentNote?: boolean;
    /** Optional header subtitle override */
    subtitle?: string;
}

export const MiniNoteModal: React.FC<MiniNoteModalProps> = ({
    isOpen,
    onClose,
    contextVerse,
    incomingSnippet = null,
    initialNoteId = null,
    preserveCurrentNote = false,
    subtitle = 'Access, edit, or jot notes without leaving your passage',
}) => {
    const constraintsRef = useRef<HTMLDivElement | null>(null);
    const dragControls = useDragControls();
    const { isMobile, showToast, closeLeftSidebar } = useUIStore();
    const {
        notes,
        localFiles,
        isLocalMode,
        currentNote,
        createNote,
        saveCurrentNote,
        setCurrentNote,
        openLocalFile,
        hasStudyspace,
        storageFoundation,
        selectStorageFoundation,
    } = useNoteStore();

    // Desktop resizable dimensions state (smooth pointer drag grip!)
    const [size, setSize] = useState({ width: 520, height: 570 });
    const resizeRef = useRef<{
        active: boolean;
        startX: number;
        startY: number;
        startW: number;
        startH: number;
    }>({ active: false, startX: 0, startY: 0, startW: 520, startH: 570 });

    const [mode, setMode] = useState<'new' | 'browse' | 'append'>('new');
    const [searchQuery, setSearchQuery] = useState('');
    const [targetNoteId, setTargetNoteId] = useState<string>('');
    const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
    const [loadingNote, setLoadingNote] = useState(false);

    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [attachedVerses, setAttachedVerses] = useState<MiniNoteVerseContext[]>([]);
    const [attachedSnippets, setAttachedSnippets] = useState<AtlasNoteSnippet[]>([]);
    const [isSaving, setIsSaving] = useState(false);
    const [justSaved, setJustSaved] = useState(false);

    // Unified workspace note catalog (combines IndexedDB notes & Local Folder files seamlessly)
    const workspaceItems = useMemo(() => {
        if (isLocalMode) {
            return localFiles
                .filter((f) => f.kind === 'file')
                .map((f) => ({
                    id: f.id,
                    title: f.name.replace(/\.(md|markdown|html|htm)$/i, ''),
                    updatedAt: (f as any).lastModified || 0,
                    isLocal: true as const,
                    localItem: f,
                    preview: (f as any).parentPath ? `${(f as any).parentPath}/${f.name}` : f.name,
                }))
                .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        }
        return [...notes]
            .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
            .map((n) => ({
                id: n.id,
                title: n.title || 'Untitled Note',
                updatedAt: n.updatedAt || 0,
                isLocal: false as const,
                note: n,
                preview: (n.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 90),
            }));
    }, [notes, localFiles, isLocalMode]);

    const filteredWorkspaceItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return workspaceItems;
        return workspaceItems.filter(
            (item) =>
                item.title.toLowerCase().includes(q) ||
                item.preview.toLowerCase().includes(q)
        );
    }, [workspaceItems, searchQuery]);

    // Auto-sync targetNoteId if search filter hides the currently selected append target
    useEffect(() => {
        if (mode !== 'append') return;
        if (filteredWorkspaceItems.length > 0 && !filteredWorkspaceItems.some((w) => w.id === targetNoteId)) {
            setTargetNoteId(filteredWorkspaceItems[0].id);
        }
    }, [mode, filteredWorkspaceItems, targetNoteId]);

    // Escape key dismissal
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                onClose();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    // Load a specific note into Browse & Edit editor without hijacking docked Lectio journal when preserveCurrentNote is set
    const loadWorkspaceNoteForEdit = async (noteId: string) => {
        const item = workspaceItems.find((w) => w.id === noteId);
        if (!item) return;
        setLoadingNote(true);
        const snapshotCurrent = preserveCurrentNote ? useNoteStore.getState().currentNote : null;
        try {
            if (item.isLocal) {
                await openLocalFile(item.localItem);
                const loaded = useNoteStore.getState().currentNote;
                if (loaded) {
                    setEditingNoteId(loaded.id);
                    setTitle(loaded.title || item.title);
                    setBody(noteHtmlToEditableMarkdown(loaded.content || ''));
                }
                if (preserveCurrentNote && snapshotCurrent && snapshotCurrent.id !== loaded?.id) {
                    setCurrentNote(snapshotCurrent);
                }
            } else {
                if (!preserveCurrentNote) {
                    setCurrentNote(item.note);
                }
                setEditingNoteId(item.note.id);
                setTitle(item.note.title || '');
                setBody(noteHtmlToEditableMarkdown(item.note.content || ''));
            }
        } catch (err) {
            console.error('[MiniNoteModal] Failed to load note:', err);
            showToast('Could not open that note.', 'error');
        } finally {
            setLoadingNote(false);
        }
    };

    // Sync opening context (incoming snippet, verse, or initial note ID!)
    useEffect(() => {
        if (!isOpen) {
            setEditingNoteId(null);
            return;
        }
        setJustSaved(false);

        if (incomingSnippet) {
            setAttachedSnippets((prev) => {
                if (prev.some((s) => s.title === incomingSnippet.title && s.reference === incomingSnippet.reference)) {
                    return prev;
                }
                return [...prev, incomingSnippet];
            });
            if (!title.trim() && mode === 'new') {
                setTitle(incomingSnippet.title);
            }
        } else if (contextVerse && !title.trim() && mode === 'new') {
            setTitle(`Study Note — ${contextVerse.reference}`);
        }

        if (initialNoteId && !preserveCurrentNote) {
            const exists = workspaceItems.some((w) => w.id === initialNoteId);
            if (exists) {
                setMode('browse');
                loadWorkspaceNoteForEdit(initialNoteId);
            }
        }

        if (workspaceItems.length > 0 && !targetNoteId) {
            setTargetNoteId(initialNoteId || currentNote?.id || workspaceItems[0].id);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, contextVerse?.reference, incomingSnippet?.title, incomingSnippet?.reference, initialNoteId, preserveCurrentNote]);

    // Pointer resize listeners on Desktop
    useEffect(() => {
        const handleMove = (e: PointerEvent) => {
            if (!resizeRef.current.active) return;
            const dx = e.clientX - resizeRef.current.startX;
            const dy = e.clientY - resizeRef.current.startY;
            const maxW = Math.min(window.innerWidth * 0.92, 920);
            const maxH = Math.min(window.innerHeight * 0.88, 860);
            setSize({
                width: Math.max(360, Math.min(maxW, resizeRef.current.startW + dx)),
                height: Math.max(390, Math.min(maxH, resizeRef.current.startH + dy)),
            });
        };
        const handleUp = () => {
            resizeRef.current.active = false;
        };
        window.addEventListener('pointermove', handleMove);
        window.addEventListener('pointerup', handleUp);
        return () => {
            window.removeEventListener('pointermove', handleMove);
            window.removeEventListener('pointerup', handleUp);
        };
    }, []);

    if (!isOpen) return null;

    const handleStartResize = (e: React.PointerEvent) => {
        e.stopPropagation();
        e.preventDefault();
        resizeRef.current = {
            active: true,
            startX: e.clientX,
            startY: e.clientY,
            startW: size.width,
            startH: size.height,
        };
    };

    const handleAttachCurrentVerse = () => {
        if (!contextVerse) return;
        if (mode === 'browse' && editingNoteId) {
            const verBadge = contextVerse.versionLabel ? ` (${contextVerse.versionLabel.toUpperCase()})` : '';
            const quoteMd = `\n\n> "${contextVerse.text}"\n> — **${contextVerse.reference}${verBadge}**\n\n`;
            setBody((prev) => `${prev.trimEnd()}${quoteMd}`);
            showToast(`Inserted ${contextVerse.reference} into note!`, 'success');
            return;
        }
        if (attachedVerses.some((v) => v.reference === contextVerse.reference)) {
            showToast(`${contextVerse.reference} is already attached`, 'info');
            return;
        }
        setAttachedVerses((prev) => [...prev, contextVerse]);
        if (!title.trim() && mode === 'new') {
            setTitle(`Study Note — ${contextVerse.reference}`);
        }
    };

    const removeAttachedVerse = (ref: string) => {
        setAttachedVerses((prev) => prev.filter((v) => v.reference !== ref));
    };

    const removeAttachedSnippet = (idx: number) => {
        setAttachedSnippets((prev) => prev.filter((_, i) => i !== idx));
    };

    const buildAttachmentsHtml = (): string => {
        const blocks: string[] = [];
        for (const v of attachedVerses) {
            const verBadge = v.versionLabel ? ` (${escapeAtlasHtml(v.versionLabel.toUpperCase())})` : '';
            blocks.push(
                `<blockquote><p>&ldquo;${escapeAtlasHtml(v.text)}&rdquo;</p><p><strong>— ${escapeAtlasHtml(v.reference)}${verBadge}</strong></p></blockquote>`
            );
        }
        for (const s of attachedSnippets) {
            blocks.push(s.html);
            if (s.imageDataUrl) {
                blocks.push(
                    `<p><img src="${s.imageDataUrl}" alt="${escapeAtlasHtml(s.title)}" /></p>`
                );
            }
        }
        return blocks.join('\n');
    };

    const handlePinQuick = () => {
        if (attachedSnippets.length > 0) {
            const first = attachedSnippets[0];
            const added = pinAtlasSnippetToResearch(first);
            showToast(added ? `Pinned "${first.title}" to Research!` : 'Already pinned to Research.', added ? 'success' : 'info');
            return;
        }
        if (contextVerse) {
            const added = pinAtlasSnippetToResearch({
                title: contextVerse.reference,
                reference: contextVerse.reference,
                html: `<blockquote><p>&ldquo;${escapeAtlasHtml(contextVerse.text)}&rdquo;</p><p><strong>— ${escapeAtlasHtml(contextVerse.reference)}</strong></p></blockquote>`,
                sourceWing: 'quick-note',
            });
            showToast(added ? `Pinned ${contextVerse.reference} to Research!` : 'Already pinned to Research.', added ? 'success' : 'info');
            return;
        }
        showToast('Open or attach a verse/study card first to pin.', 'info');
    };

    const handleSave = async () => {
        const hasPayload = body.trim().length > 0 || attachedVerses.length > 0 || attachedSnippets.length > 0;
        if (!hasPayload) {
            showToast('Write a thought or attach a verse before saving.', 'info');
            return;
        }

        setIsSaving(true);
        try {
            if (!hasStudyspace && storageFoundation === null) {
                await selectStorageFoundation('browser');
                if (isMobile) closeLeftSidebar();
            }

            const snapshotCurrent = preserveCurrentNote ? useNoteStore.getState().currentNote : null;
            const attachmentsHtml = buildAttachmentsHtml();

            if (mode === 'browse' && editingNoteId) {
                const bodyHtml = editableMarkdownToNoteHtml(body);
                const finalHtml = attachmentsHtml ? `${bodyHtml}\n<hr/>\n${attachmentsHtml}` : bodyHtml;
                const finalTitle = title.trim() || 'Untitled Note';
                await saveCurrentNote(finalTitle, finalHtml, editingNoteId);
                if (preserveCurrentNote && snapshotCurrent && snapshotCurrent.id !== editingNoteId) {
                    setCurrentNote(snapshotCurrent);
                }
                showToast(`Updated "${finalTitle}"!`, 'success');
                setAttachedVerses([]);
                setAttachedSnippets([]);
            } else if (mode === 'append' && targetNoteId) {
                const bodyHtml = body.trim() ? editableMarkdownToNoteHtml(body) : '';
                const snippetHtml = [attachmentsHtml, bodyHtml].filter(Boolean).join('\n');

                const targetItem = workspaceItems.find((w) => w.id === targetNoteId);
                if (targetItem) {
                    if (targetItem.isLocal) {
                        await openLocalFile(targetItem.localItem);
                        const loaded = useNoteStore.getState().currentNote;
                        if (loaded) {
                            const combined = `${loaded.content || ''}\n<hr/>\n${snippetHtml}\n<p></p>`;
                            await saveCurrentNote(loaded.title, combined, loaded.id);
                            if (preserveCurrentNote && snapshotCurrent && snapshotCurrent.id !== loaded.id) {
                                setCurrentNote(snapshotCurrent);
                            } else {
                                setCurrentNote({ ...loaded, content: combined });
                            }
                            showToast(`Appended to "${loaded.title}"!`, 'success');
                        }
                    } else {
                        const target = useNoteStore.getState().notes.find((n) => n.id === targetNoteId);
                        if (target) {
                            const combined = `${target.content || ''}\n<hr/>\n${snippetHtml}\n<p></p>`;
                            await saveCurrentNote(target.title, combined, target.id);
                            if (!preserveCurrentNote || snapshotCurrent?.id === target.id) {
                                setCurrentNote({ ...target, content: combined });
                            }
                            showToast(`Appended to "${target.title}"!`, 'success');
                        }
                    }
                }
                setBody('');
                setAttachedVerses([]);
                setAttachedSnippets([]);
            } else {
                const bodyHtml = body.trim() ? editableMarkdownToNoteHtml(body) : '';
                const snippetHtml = [attachmentsHtml, bodyHtml].filter(Boolean).join('\n') || '<p></p>';
                const finalTitle =
                    title.trim() ||
                    incomingSnippet?.title ||
                    (contextVerse ? `Study Note — ${contextVerse.reference}` : 'Atlas Reflection');
                const created = await createNote(null, finalTitle);
                if (created) {
                    const fullHtml = `<h1>${escapeAtlasHtml(finalTitle)}</h1>\n${snippetHtml}\n<p></p>`;
                    await saveCurrentNote(finalTitle, fullHtml, created.id);
                    if (preserveCurrentNote && snapshotCurrent) {
                        setCurrentNote(snapshotCurrent);
                    } else {
                        setCurrentNote({ ...created, title: finalTitle, content: fullHtml });
                    }
                    showToast(`Saved "${finalTitle}" to your workspace!`, 'success');
                }
                setTitle('');
                setBody('');
                setAttachedVerses([]);
                setAttachedSnippets([]);
            }

            setJustSaved(true);
            setTimeout(() => setJustSaved(false), 1800);
        } catch (err) {
            console.error('[MiniNoteModal] Save failed:', err);
            showToast('Could not save note. Check workspace storage.', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const modalContent = (
        <div
            ref={constraintsRef}
            data-testid="mini-note-modal"
            className={`fixed inset-0 z-[182] pointer-events-none flex justify-center ${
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
                className={`pointer-events-auto relative bg-light-surface dark:bg-dark-surface shadow-2xl flex flex-col border border-light-border dark:border-dark-border overflow-hidden ${
                    isMobile ? 'w-full h-[84vh] max-h-[84vh] rounded-t-3xl border-b-0' : 'rounded-2xl'
                }`}
                style={
                    isMobile
                        ? { width: '100vw', maxWidth: '100vw' }
                        : {
                              width: `${size.width}px`,
                              height: `${size.height}px`,
                          }
                }
            >
                {/* Header (Drag Handle on Desktop) */}
                <div
                    className={`flex items-center justify-between gap-2 px-4 py-3 border-b border-light-border dark:border-dark-border bg-light-background/95 dark:bg-dark-background/95 select-none shrink-0 ${
                        isMobile ? '' : 'cursor-move'
                    }`}
                    onPointerDown={(e) => {
                        if (!isMobile) dragControls.start(e);
                    }}
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
                            <PenLine size={16} />
                        </div>
                        <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                                <h3 className="text-[10px] font-black uppercase tracking-widest text-primary leading-none">
                                    Quick Note Studio
                                </h3>
                                {!isMobile && (
                                    <span className="text-[9px] text-light-text-secondary dark:text-dark-text-secondary inline-flex items-center gap-0.5 opacity-70">
                                        <GripHorizontal size={10} /> Drag / Resize
                                    </span>
                                )}
                            </div>
                            <p className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary truncate mt-0.5">
                                {subtitle}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        data-testid="mini-note-close-btn"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={onClose}
                        className="p-1.5 rounded-full hover:bg-light-surface dark:hover:bg-dark-surface text-light-text-secondary cursor-pointer"
                        aria-label="Close Quick Note"
                    >
                        <X size={17} />
                    </button>
                </div>

                {/* 3-Tab Workspace Switcher: New · Browse & Edit · Append */}
                <div className="px-4 pt-3 pb-2 flex items-center gap-1.5 shrink-0">
                    <button
                        type="button"
                        data-testid="mini-note-tab-new"
                        onClick={() => {
                            setMode('new');
                            setEditingNoteId(null);
                            setBody('');
                            setTitle(
                                incomingSnippet?.title ||
                                    (contextVerse ? `Study Note — ${contextVerse.reference}` : '')
                            );
                        }}
                        className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer ${
                            mode === 'new'
                                ? 'bg-primary/15 text-primary border-primary/40'
                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary'
                        }`}
                    >
                        <FilePlus size={12} /> New
                    </button>
                    <button
                        type="button"
                        data-testid="mini-note-tab-browse"
                        disabled={workspaceItems.length === 0}
                        onClick={() => setMode('browse')}
                        className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            mode === 'browse'
                                ? 'bg-primary/15 text-primary border-primary/40'
                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary'
                        }`}
                    >
                        <FolderOpen size={12} /> Browse ({workspaceItems.length})
                    </button>
                    <button
                        type="button"
                        data-testid="mini-note-tab-append"
                        disabled={workspaceItems.length === 0}
                        onClick={() => setMode('append')}
                        className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            mode === 'append'
                                ? 'bg-primary/15 text-primary border-primary/40'
                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary'
                        }`}
                    >
                        <FolderInput size={12} /> Append
                    </button>
                </div>

                {/* Content Area */}
                <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3 custom-scrollbar">
                    {mode === 'new' && (
                        <input
                            type="text"
                            data-testid="mini-note-title-input"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Note title (e.g. Covenant Echoes in Genesis 1 & John 1)..."
                            className="w-full px-3 py-2 rounded-xl text-sm font-bold bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:border-primary"
                        />
                    )}

                    {mode === 'browse' && (
                        <div className="space-y-2">
                            <div className="relative">
                                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-light-text-secondary" />
                                <input
                                    type="text"
                                    data-testid="mini-note-search-input"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder={`Search ${workspaceItems.length} workspace notes...`}
                                    className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:border-primary"
                                />
                            </div>

                            {!editingNoteId ? (
                                <div className="max-h-56 overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
                                    {filteredWorkspaceItems.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            data-testid="mini-note-workspace-item"
                                            onClick={() => loadWorkspaceNoteForEdit(item.id)}
                                            className="w-full text-left p-2.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 hover:border-primary/50 transition-all cursor-pointer flex items-start gap-2.5"
                                        >
                                            <FileText size={14} className="text-primary mt-0.5 shrink-0" />
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary truncate">
                                                    {item.title}
                                                </p>
                                                {item.preview && (
                                                    <p className="text-[10px] text-light-text-secondary dark:text-dark-text-secondary truncate mt-0.5">
                                                        {item.preview}
                                                    </p>
                                                )}
                                            </div>
                                        </button>
                                    ))}
                                    {filteredWorkspaceItems.length === 0 && (
                                        <p className="text-xs text-center text-light-text-secondary py-6">
                                            No workspace notes match &ldquo;{searchQuery}&rdquo;.
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setEditingNoteId(null)}
                                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-light-border dark:border-dark-border text-light-text-secondary hover:text-primary shrink-0 cursor-pointer"
                                    >
                                        ← All Notes
                                    </button>
                                    <input
                                        type="text"
                                        data-testid="mini-note-edit-title-input"
                                        value={title}
                                        onChange={(e) => setTitle(e.target.value)}
                                        className="flex-1 min-w-0 px-3 py-1.5 rounded-xl text-xs font-bold bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:border-primary"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {mode === 'append' && (
                        <div className="space-y-1.5">
                            <div className="relative">
                                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-light-text-secondary" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Filter target note..."
                                    className="w-full pl-7 pr-3 py-1.5 rounded-xl text-[11px] bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:border-primary"
                                />
                            </div>
                            <select
                                data-testid="mini-note-append-select"
                                value={targetNoteId}
                                onChange={(e) => setTargetNoteId(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl text-xs font-bold bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:border-primary"
                            >
                                {filteredWorkspaceItems.map((n) => (
                                    <option key={n.id} value={n.id}>
                                        {n.title}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* 1-Click Attach Current Verse Banner */}
                    {contextVerse && (mode !== 'browse' || editingNoteId) && (
                        <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-primary/10 border border-primary/25">
                            <div className="min-w-0">
                                <p className="text-[11px] font-bold text-primary truncate">
                                    Active passage: {contextVerse.reference}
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
                                <BookMarked size={12} /> {mode === 'browse' ? 'Insert' : 'Attach'}
                            </button>
                        </div>
                    )}

                    {/* Attached Atlas Study Snippets (Maps, Dimensions, Genealogies, Timeline, Calendar) */}
                    {attachedSnippets.length > 0 && (
                        <div className="space-y-1.5">
                            {attachedSnippets.map((s, idx) => (
                                <div
                                    key={`${s.title}-${idx}`}
                                    data-testid="mini-note-attached-snippet"
                                    className="p-2.5 rounded-xl bg-light-background dark:bg-dark-background border-l-4 border-primary text-xs space-y-1.5"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-primary text-[11px] truncate">
                                            {s.title} · {s.reference}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => removeAttachedSnippet(idx)}
                                            className="text-light-text-secondary hover:text-red-500 cursor-pointer shrink-0"
                                            aria-label={`Remove ${s.title}`}
                                        >
                                            <X size={12} />
                                        </button>
                                    </div>
                                    {s.summary && (
                                        <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary line-clamp-3">
                                            {s.summary}
                                        </p>
                                    )}
                                    {s.imageDataUrl && (
                                        <img
                                            src={s.imageDataUrl}
                                            alt={s.title}
                                            className="w-full max-h-28 object-cover rounded-lg border border-light-border dark:border-dark-border"
                                        />
                                    )}
                                </div>
                            ))}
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
                                            onClick={() => removeAttachedVerse(v.reference)}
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

                    {/* Editor Textarea (shown for New, Append, or Browse when a note is opened) */}
                    {loadingNote ? (
                        <div className="py-12 flex items-center justify-center gap-2 text-xs text-light-text-secondary">
                            <Loader2 size={16} className="animate-spin text-primary" />
                            <span>Opening workspace note...</span>
                        </div>
                    ) : (mode !== 'browse' || editingNoteId) && (
                        <textarea
                            data-testid="mini-note-body-input"
                            rows={mode === 'browse' ? 11 : 7}
                            value={body}
                            onChange={(e) => setBody(e.target.value)}
                            placeholder={
                                mode === 'browse'
                                    ? 'Edit your workspace note (supports Markdown headings, lists, blockquotes & tables)...'
                                    : 'Write your reflection, sermon point, or observation (Markdown supported)...'
                            }
                            className="w-full p-3 rounded-xl text-sm font-serif leading-relaxed bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary placeholder:text-light-text-secondary/50 focus:outline-none focus:border-primary resize-none"
                        />
                    )}
                </div>

                {/* Footer */}
                <div className="px-4 py-3 border-t border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 flex items-center justify-between gap-2 shrink-0 pr-7">
                    <div className="flex items-center gap-2 min-w-0">
                        <button
                            type="button"
                            data-testid="mini-note-pin-btn"
                            onClick={handlePinQuick}
                            className="px-2.5 py-1.5 rounded-lg border border-light-border dark:border-dark-border text-[11px] font-bold text-light-text-secondary dark:text-dark-text-secondary hover:text-primary hover:border-primary/40 flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                            title="Pin active passage or Atlas card to Research Pinboard"
                        >
                            <Pin size={12} /> Pin
                        </button>
                        <span className="text-[10px] text-light-text-secondary hidden sm:flex items-center gap-1 truncate">
                            <Sparkles size={11} className="text-primary shrink-0" />
                            Direct workspace sync
                        </span>
                    </div>
                    <button
                        type="button"
                        data-testid="mini-note-save-btn"
                        disabled={
                            isSaving ||
                            (mode === 'browse' && !editingNoteId) ||
                            (!body.trim() && attachedVerses.length === 0 && attachedSnippets.length === 0)
                        }
                        onClick={handleSave}
                        className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-40 text-[#121212] text-xs font-black flex items-center gap-1.5 shadow-md shadow-primary/20 transition-all active:scale-95 cursor-pointer shrink-0"
                    >
                        {justSaved ? (
                            <>
                                <Check size={14} /> Saved!
                            </>
                        ) : (
                            <span>
                                {isSaving
                                    ? 'Saving...'
                                    : mode === 'browse'
                                        ? 'Save Changes'
                                        : mode === 'append'
                                            ? 'Append to Note'
                                            : 'Save Note'}
                            </span>
                        )}
                    </button>
                </div>

                {/* Explicit Desktop Corner Resize Grip Handle */}
                {!isMobile && (
                    <div
                        data-testid="mini-note-resize-handle"
                        onPointerDown={handleStartResize}
                        title="Drag to resize Quick Note"
                        className="absolute bottom-0 right-0 w-6 h-6 cursor-nwse-resize flex items-end justify-end p-1 text-light-text-secondary/60 hover:text-primary transition-colors select-none z-20"
                    >
                        <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                            <path d="M10 1L1 10M10 5L5 10M10 9L9 10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                    </div>
                )}
            </motion.div>
        </div>
    );

    if (typeof document === 'undefined') return modalContent;
    return createPortal(modalContent, document.body);
};
