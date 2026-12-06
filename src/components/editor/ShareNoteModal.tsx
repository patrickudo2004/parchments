/**
 * ShareNoteModal — Unified 100% In-App, Zero-Third-Party Sharing Hub.
 *
 * Portal-rendered to document.body at z-[200] so it is NEVER clipped behind MenuBar,
 * Mobile Files Drawer, or MobileNav, and never unmounts when joining creates a new note.
 *
 * 3 Self-Contained Modes:
 *  1. Instant Offline QR & `.parchment` File (works on Desktop, Phone, Tablet & Web — ZERO Wi-Fi!)
 *  2. Live Local Wi-Fi Co-Edit & iPad/Browser Follow (Desktop Host — ZERO Internet!)
 *  3. Receive / Join a Shared Note (Scan QR, Paste Code, Join Wi-Fi Host, or Import `.parchment` File)
 */
import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X,
    Share2,
    Wifi,
    LogIn,
    QrCode,
    ShieldCheck,
    Monitor,
    ArrowLeft,
    FileText,
    Search,
    ChevronRight,
    FilePlus,
    Info,
    Loader2,
} from 'lucide-react';
import { useNoteStore, type LocalItem } from '@/stores/noteStore';
import { useSyncStore } from '@/stores/syncStore';
import { useUIStore } from '@/stores/uiStore';
import { PairNoteModal } from '@/components/sync/PairNoteModal';
import { JoinNoteModal } from '@/components/sync/JoinNoteModal';
import { AirGapTransferModal } from '@/components/sync/AirGapTransferModal';
import { isTauriEnvironment } from '@/lib/sync/LocalSyncService';

export type ShareSheet = 'menu' | 'host' | 'join' | 'airgap' | 'desktop_info';

interface ShareNoteModalProps {
    isOpen: boolean;
    onClose: () => void;
    noteId?: string | null;
    initialSheet?: 'menu' | 'host' | 'join' | 'airgap';
}

interface PickableNote {
    id: string;
    title: string;
    subtitle: string;
    updatedAt: number;
    localItem?: LocalItem;
}

function collectLocalFileItems(items: LocalItem[]): PickableNote[] {
    const byId = new Map<string, LocalItem>();
    for (const item of items) byId.set(item.id, item);

    const getFolderPath = (parentId: string | null): string => {
        const parts: string[] = [];
        let cur = parentId;
        let guard = 0;
        while (cur && guard++ < 20) {
            const parent = byId.get(cur);
            if (!parent) break;
            parts.unshift(parent.name);
            cur = parent.parentId;
        }
        return parts.join(' / ');
    };

    const out: PickableNote[] = [];
    for (const item of items) {
        if (item.name.startsWith('.')) continue;
        if (item.kind === 'file' && /\.(md|markdown|txt|html|htm)$/i.test(item.name)) {
            out.push({
                id: item.id,
                title: item.name.replace(/\.(md|markdown|txt|html|htm)$/i, '') || 'Untitled Note',
                subtitle: getFolderPath(item.parentId) || 'Local Folder',
                updatedAt: 0,
                localItem: item,
            });
        }
    }
    return out;
}

export const ShareNoteModal: React.FC<ShareNoteModalProps> = ({
    isOpen,
    onClose,
    noteId,
    initialSheet = 'menu',
}) => {
    const {
        notes,
        currentNote,
        isLocalMode,
        localFiles,
        openLocalFile,
        createNote,
        hasStudyspace,
        storageFoundation,
        selectStorageFoundation,
    } = useNoteStore();
    const { isLocalSyncActive, localSyncRole, localSyncPeers, localSyncNoteId } = useSyncStore();
    const { activeEditor, isMobile, closeLeftSidebar } = useUIStore();

    const [sheet, setSheet] = useState<ShareSheet>(initialSheet);
    const [pickedNoteId, setPickedNoteId] = useState<string | null>(null);
    const [showPicker, setShowPicker] = useState(false);
    const [noteSearchQuery, setNoteSearchQuery] = useState('');
    const [isOpeningPicked, setIsOpeningPicked] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setSheet(initialSheet);
            setPickedNoteId(null);
            setShowPicker(false);
            setNoteSearchQuery('');
            setIsOpeningPicked(false);
        } else {
            const timer = setTimeout(() => {
                setSheet('menu');
                setPickedNoteId(null);
                setShowPicker(false);
                setNoteSearchQuery('');
                setIsOpeningPicked(false);
            }, 220);
            return () => clearTimeout(timer);
        }
    }, [isOpen, initialSheet]);

    const effectiveNoteId = showPicker ? null : (noteId || pickedNoteId || currentNote?.id || null);
    const note =
        (effectiveNoteId ? notes.find((n) => n.id === effectiveNoteId) : null) ||
        (effectiveNoteId && currentNote?.id === effectiveNoteId ? currentNote : null);

    // Always capture freshest unsaved editor keystrokes when sharing the currently open note!
    // Guard with isOpen && !activeEditor.isDestroyed so TipTap 3.35+ (which clears editor.schema on destroy)
    // cannot throw inside DOMSerializer.fromSchema while this always-mounted modal is closed or transitioning notes.
    const liveNoteContent =
        isOpen && note && currentNote?.id === note.id && activeEditor && !activeEditor.isDestroyed
            ? activeEditor.getHTML()
            : (note?.content || '');
    const isDesktop = isTauriEnvironment();
    const isHostingThisNote =
        isLocalSyncActive && localSyncRole === 'host' && (!note || localSyncNoteId === note.id);

    // Build quick-pickable list of saved notes when no note is currently open
    const pickableNotes = useMemo<PickableNote[]>(() => {
        if (isLocalMode) {
            return collectLocalFileItems(localFiles).sort((a, b) => a.title.localeCompare(b.title));
        }
        return [...notes]
            .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0))
            .map((n) => ({
                id: n.id,
                title: n.title?.trim() || 'Untitled Note',
                subtitle: n.updatedAt
                    ? `Updated ${new Date(n.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
                    : 'Saved note',
                updatedAt: n.updatedAt || n.createdAt || 0,
            }));
    }, [isLocalMode, localFiles, notes]);

    const filteredPickableNotes = useMemo(() => {
        const q = noteSearchQuery.trim().toLowerCase();
        if (!q) return pickableNotes;
        return pickableNotes.filter(
            (n) => n.title.toLowerCase().includes(q) || n.subtitle.toLowerCase().includes(q)
        );
    }, [pickableNotes, noteSearchQuery]);

    const handlePickNoteToShare = async (item: PickableNote) => {
        if (item.localItem) {
            setIsOpeningPicked(true);
            try {
                await openLocalFile(item.localItem);
                setPickedNoteId(item.id);
                setShowPicker(false);
            } finally {
                setIsOpeningPicked(false);
            }
        } else {
            setPickedNoteId(item.id);
            setShowPicker(false);
        }
    };

    const handleCreateFirstNote = async () => {
        if (!hasStudyspace && storageFoundation === null) {
            await selectStorageFoundation('browser');
            if (isMobile) closeLeftSidebar();
        }
        await createNote(null);
        onClose();
    };

    if (typeof document === 'undefined') return null;

    // Mode 1: Instant Offline Air-Gap QR & `.parchment` File (100% ALL Platforms!)
    if (isOpen && sheet === 'airgap' && note) {
        return (
            <AirGapTransferModal
                isOpen={isOpen}
                onBack={() => setSheet('menu')}
                onCloseAll={onClose}
                note={{
                    id: note.id,
                    title: note.title || 'Untitled Note',
                    content: liveNoteContent,
                    tags: note.tags,
                    createdAt: note.createdAt,
                }}
            />
        );
    }

    // Mode 2: Live Local Wi-Fi Hosting (Desktop Tauri Host)
    if (isOpen && sheet === 'host' && isDesktop) {
        return (
            <PairNoteModal
                isOpen={isOpen}
                noteId={note?.id || effectiveNoteId}
                onMinimize={onClose}
                onCloseAll={onClose}
            />
        );
    }

    // Mode 3: Unified Receive / Join Note (QR, Code, Wi-Fi Host, or `.parchment` File)
    if (isOpen && sheet === 'join') {
        return (
            <JoinNoteModal
                isOpen={isOpen}
                onBack={() => setSheet('menu')}
                onCloseAll={onClose}
            />
        );
    }

    // Main Menu Sheet (Portal to document.body at z-[200])
    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <div
                    data-testid="share-note-modal"
                    className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4"
                    onClick={onClose}
                >
                    <motion.div
                        initial={{ opacity: 0, scale: 0.96, y: 14 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: 14 }}
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-light-surface dark:bg-dark-surface rounded-2xl shadow-2xl border border-light-border dark:border-dark-border"
                    >
                        {/* Header */}
                        <div className="p-4 border-b border-light-border dark:border-dark-border flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="p-2 bg-primary/15 text-amber-800 dark:text-amber-300 rounded-xl shrink-0">
                                    <Share2 size={18} />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-bold text-sm text-light-text-primary dark:text-dark-text-primary leading-tight">
                                            {note ? 'Share Note' : 'Share & Receive Notes'}
                                        </h3>
                                        {note && !noteId && pickedNoteId && (
                                            <button
                                                type="button"
                                                data-testid="share-change-note-btn"
                                                onClick={() => {
                                                    setPickedNoteId(null);
                                                    setShowPicker(true);
                                                }}
                                                className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-secondary hover:text-primary transition-colors cursor-pointer"
                                            >
                                                Change
                                            </button>
                                        )}
                                    </div>
                                    <p
                                        data-testid="share-modal-target-title"
                                        className="text-light-text-secondary dark:text-dark-text-secondary text-xs truncate max-w-[240px]"
                                    >
                                        {note ? (note.title || 'Untitled Note') : '100% In-App · Zero Third-Party'}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                data-testid="share-modal-close-btn"
                                onClick={onClose}
                                className="p-1.5 hover:bg-light-background dark:hover:bg-dark-background rounded-full transition-colors text-light-text-secondary dark:text-dark-text-secondary cursor-pointer"
                                aria-label="Close Share dialog"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {sheet === 'desktop_info' ? (
                            <div className="p-5 flex flex-col gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-indigo-500/15 flex items-center justify-center text-indigo-500 shrink-0">
                                        <Monitor size={20} />
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-sm text-light-text-primary dark:text-dark-text-primary">
                                            Live Wi-Fi Hosting Needs Desktop
                                        </h4>
                                        <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                                            Or send this note right now using Offline QR / .parchment!
                                        </p>
                                    </div>
                                </div>

                                <div className="text-xs text-light-text-secondary dark:text-dark-text-secondary space-y-2.5 leading-relaxed bg-light-background dark:bg-dark-background/50 p-4 rounded-xl border border-light-border dark:border-dark-border">
                                    <p>
                                        Because Parchments uses <b>zero third-party cloud servers</b>, hosting a real-time multi-device Wi-Fi session runs an embedded local server available in the <b>Parchments Desktop App</b> (Windows, macOS, Linux).
                                    </p>
                                    <p>
                                        From this device right now, you can still transfer your full formatted note in seconds with <b>Instant Offline QR</b> or an encrypted <b>.parchment File</b>!
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setSheet('menu')}
                                        className="py-2.5 px-3 bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary text-xs font-bold rounded-xl hover:bg-light-sidebar dark:hover:bg-dark-sidebar transition-all flex items-center justify-center gap-1 cursor-pointer"
                                    >
                                        <ArrowLeft size={14} /> Back
                                    </button>
                                    {note && (
                                        <button
                                            type="button"
                                            onClick={() => setSheet('airgap')}
                                            className="flex-1 py-2.5 px-4 bg-primary text-[#121212] text-xs font-black rounded-xl hover:bg-primary-hover transition-all shadow-md shadow-primary/20 cursor-pointer"
                                        >
                                            Use Offline QR / .parchment Now
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : !note ? (
                            /* SMART NO-NOTE VIEW: Receive/Join front-and-center + Quick Note Picker */
                            <div className="p-4 sm:p-5 flex flex-col gap-3.5">
                                {/* Clear No-Note Status Banner */}
                                <div
                                    data-testid="share-no-note-banner"
                                    className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-left"
                                >
                                    <Info size={16} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary">
                                            No note is currently open
                                        </p>
                                        <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary mt-0.5 leading-relaxed">
                                            Receive a shared note right away below, or pick one of your saved notes to share.
                                        </p>
                                    </div>
                                </div>

                                {/* Primary Action at TOP: Receive / Join a Shared Note */}
                                <button
                                    type="button"
                                    data-testid="share-option-join"
                                    onClick={() => setSheet('join')}
                                    className="flex items-center gap-3.5 p-4 bg-purple-500/15 hover:bg-purple-500/22 border-2 border-purple-500/35 rounded-2xl transition-all text-left active:scale-[0.98] cursor-pointer shadow-sm"
                                >
                                    <div className="w-11 h-11 bg-purple-500/25 rounded-xl flex items-center justify-center text-purple-600 dark:text-purple-300 shrink-0">
                                        <LogIn size={22} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="font-bold text-light-text-primary dark:text-dark-text-primary text-sm">
                                                Receive / Join a Shared Note
                                            </p>
                                            <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-purple-500/20 text-purple-700 dark:text-purple-200 border border-purple-500/30 rounded-md shrink-0">
                                                1-Tap Ready
                                            </span>
                                        </div>
                                        <p className="text-light-text-secondary dark:text-dark-text-secondary text-xs mt-0.5 leading-relaxed">
                                            Scan a QR code, paste a code, join a Wi-Fi host, or import a .parchment file.
                                        </p>
                                    </div>
                                </button>

                                {/* Quick Note Picker Section */}
                                <div
                                    data-testid="share-note-picker"
                                    className="rounded-2xl border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/50 p-3 flex flex-col gap-2.5"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-black uppercase tracking-wider text-light-text-secondary dark:text-dark-text-secondary">
                                            Or pick a note to share
                                        </span>
                                        {pickableNotes.length > 0 && (
                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-text-secondary">
                                                {pickableNotes.length}
                                            </span>
                                        )}
                                    </div>

                                    {pickableNotes.length > 4 && (
                                        <div className="relative">
                                            <Search
                                                size={13}
                                                className="absolute left-3 top-1/2 -translate-y-1/2 text-light-text-secondary opacity-60"
                                            />
                                            <input
                                                type="text"
                                                data-testid="share-note-picker-search"
                                                value={noteSearchQuery}
                                                onChange={(e) => setNoteSearchQuery(e.target.value)}
                                                placeholder="Search your notes..."
                                                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary placeholder:text-light-text-secondary/60 focus:outline-none focus:border-primary"
                                            />
                                        </div>
                                    )}

                                    {isOpeningPicked ? (
                                        <div className="py-5 flex items-center justify-center gap-2 text-xs text-light-text-secondary">
                                            <Loader2 size={15} className="animate-spin text-primary" />
                                            <span>Loading note...</span>
                                        </div>
                                    ) : pickableNotes.length === 0 ? (
                                        <div
                                            data-testid="share-picker-empty"
                                            className="py-3 px-2 text-center flex flex-col items-center gap-2"
                                        >
                                            <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary">
                                                You don&apos;t have any saved notes to share yet.
                                            </p>
                                            <button
                                                type="button"
                                                data-testid="share-picker-create-note-btn"
                                                onClick={handleCreateFirstNote}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary/15 hover:bg-primary/25 text-primary text-xs font-bold transition-colors cursor-pointer"
                                            >
                                                <FilePlus size={14} />
                                                <span>Create a New Note</span>
                                            </button>
                                        </div>
                                    ) : filteredPickableNotes.length === 0 ? (
                                        <p className="py-3 text-center text-xs text-light-text-secondary">
                                            No notes matching &ldquo;{noteSearchQuery}&rdquo;.
                                        </p>
                                    ) : (
                                        <div className="max-h-44 overflow-y-auto space-y-1.5 pr-0.5 custom-scrollbar">
                                            {filteredPickableNotes.map((item) => (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    data-testid="share-picker-note-item"
                                                    onClick={() => handlePickNoteToShare(item)}
                                                    className="w-full flex items-center gap-2.5 p-2.5 rounded-xl bg-light-surface dark:bg-dark-surface hover:border-primary/50 border border-light-border dark:border-dark-border transition-all text-left group cursor-pointer active:scale-[0.99]"
                                                >
                                                    <div className="p-1.5 rounded-lg bg-primary/10 text-primary shrink-0">
                                                        <FileText size={14} />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary truncate">
                                                            {item.title}
                                                        </p>
                                                        <p className="text-[10px] text-light-text-secondary dark:text-dark-text-secondary truncate">
                                                            {item.subtitle}
                                                        </p>
                                                    </div>
                                                    <span className="text-[10px] font-bold text-primary flex items-center gap-0.5 shrink-0 opacity-80 group-hover:opacity-100">
                                                        Share
                                                        <ChevronRight size={13} />
                                                    </span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Privacy guarantee footer */}
                                <div className="flex items-center justify-center gap-1.5 pt-0.5 text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
                                    <ShieldCheck size={13} className="text-emerald-500 shrink-0" />
                                    <span>100% private inside Parchments · Zero third-party servers</span>
                                </div>
                            </div>
                        ) : (
                            /* NOTE-SELECTED VIEW: Fast Send-first options + Receive below */
                            <div className="p-4 sm:p-5 flex flex-col gap-3">
                                {/* Option 1: Instant Offline QR & .parchment File (Works on ALL Devices — Zero Wi-Fi!) */}
                                <button
                                    type="button"
                                    data-testid="share-option-airgap"
                                    onClick={() => setSheet('airgap')}
                                    className="flex items-center gap-3.5 p-4 rounded-2xl border text-left transition-all bg-emerald-500/10 hover:bg-emerald-500/18 border-emerald-500/25 active:scale-[0.98] cursor-pointer"
                                >
                                    <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                                        <QrCode size={20} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="font-bold text-light-text-primary dark:text-dark-text-primary text-sm">
                                                Offline QR &amp; .parchment File
                                            </p>
                                            <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 rounded-md shrink-0">
                                                All Devices
                                            </span>
                                        </div>
                                        <p className="text-light-text-secondary dark:text-dark-text-secondary text-xs mt-0.5 leading-relaxed">
                                            Send instantly by scanning a QR code or saving an encrypted .parchment file. Zero Wi-Fi needed.
                                        </p>
                                    </div>
                                </button>

                                {/* Option 2: Live Local Wi-Fi Co-Edit & iPad/Browser Follow */}
                                <button
                                    type="button"
                                    data-testid="share-option-host"
                                    onClick={() => {
                                        if (isDesktop) setSheet('host');
                                        else setSheet('desktop_info');
                                    }}
                                    className="flex items-center gap-3.5 p-4 rounded-2xl border text-left transition-all bg-indigo-500/10 hover:bg-indigo-500/18 border-indigo-500/25 active:scale-[0.98] cursor-pointer"
                                >
                                    <div className="w-10 h-10 bg-indigo-500/20 rounded-xl flex items-center justify-center text-indigo-500 dark:text-indigo-400 shrink-0">
                                        <Wifi size={20} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="font-bold text-light-text-primary dark:text-dark-text-primary text-sm">
                                                {isHostingThisNote ? 'Manage Live Wi-Fi Session' : 'Live Wi-Fi Co-Edit & Follow'}
                                            </p>
                                            {isHostingThisNote ? (
                                                <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 rounded-md shrink-0">
                                                    Live · {localSyncPeers.length}
                                                </span>
                                            ) : !isDesktop ? (
                                                <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 rounded-md shrink-0">
                                                    Desktop Host
                                                </span>
                                            ) : null}
                                        </div>
                                        <p className="text-light-text-secondary dark:text-dark-text-secondary text-xs mt-0.5 leading-relaxed">
                                            Host live on same Wi-Fi or hotspot. Includes iPad/phone Browser Follow &amp; pre-session backup.
                                        </p>
                                    </div>
                                </button>

                                {/* Option 3: Receive / Join a Shared Note */}
                                <button
                                    type="button"
                                    data-testid="share-option-join"
                                    onClick={() => setSheet('join')}
                                    className="flex items-center gap-3.5 p-4 bg-purple-500/10 hover:bg-purple-500/18 border border-purple-500/25 rounded-2xl transition-all text-left active:scale-[0.98] cursor-pointer"
                                >
                                    <div className="w-10 h-10 bg-purple-500/20 rounded-xl flex items-center justify-center text-purple-600 dark:text-purple-400 shrink-0">
                                        <LogIn size={20} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-bold text-light-text-primary dark:text-dark-text-primary text-sm">
                                            Receive / Join a Shared Note
                                        </p>
                                        <p className="text-light-text-secondary dark:text-dark-text-secondary text-xs mt-0.5 leading-relaxed">
                                            Scan a QR code, paste a code, join a Wi-Fi host, or import a .parchment file.
                                        </p>
                                    </div>
                                </button>

                                {/* Privacy guarantee footer */}
                                <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-light-text-secondary dark:text-dark-text-secondary">
                                    <ShieldCheck size={13} className="text-emerald-500 shrink-0" />
                                    <span>100% private inside Parchments · Zero third-party servers</span>
                                </div>
                            </div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>,
        document.body
    );
};
