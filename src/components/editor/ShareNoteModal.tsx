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
import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { useNoteStore } from '@/stores/noteStore';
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

export const ShareNoteModal: React.FC<ShareNoteModalProps> = ({
    isOpen,
    onClose,
    noteId,
    initialSheet = 'menu',
}) => {
    const { notes, currentNote } = useNoteStore();
    const { isLocalSyncActive, localSyncRole, localSyncPeers, localSyncNoteId } = useSyncStore();
    const { activeEditor } = useUIStore();

    const effectiveNoteId = noteId || currentNote?.id;
    const note =
        notes.find((n) => n.id === effectiveNoteId) ||
        (currentNote?.id === effectiveNoteId ? currentNote : null);
    // Always capture freshest unsaved editor keystrokes when sharing the currently open note!
    const liveNoteContent =
        note && currentNote?.id === note.id && activeEditor
            ? activeEditor.getHTML()
            : (note?.content || '');
    const isDesktop = isTauriEnvironment();
    const isHostingThisNote =
        isLocalSyncActive && localSyncRole === 'host' && (!note || localSyncNoteId === note.id);

    const [sheet, setSheet] = useState<ShareSheet>(initialSheet);

    useEffect(() => {
        if (isOpen) {
            setSheet(initialSheet);
        } else {
            const timer = setTimeout(() => setSheet('menu'), 220);
            return () => clearTimeout(timer);
        }
    }, [isOpen, initialSheet]);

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
                                    <h3 className="font-bold text-sm text-light-text-primary dark:text-dark-text-primary leading-tight">
                                        {note ? 'Share Note' : 'Share & Receive Notes'}
                                    </h3>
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
                        ) : (
                            <div className="p-4 sm:p-5 flex flex-col gap-3">
                                {/* Option 1: Instant Offline QR & .parchment File (Works on ALL Devices — Zero Wi-Fi!) */}
                                <button
                                    type="button"
                                    data-testid="share-option-airgap"
                                    onClick={() => {
                                        if (!note) return;
                                        setSheet('airgap');
                                    }}
                                    disabled={!note}
                                    className={`flex items-center gap-3.5 p-4 rounded-2xl border text-left transition-all ${
                                        note
                                            ? 'bg-emerald-500/10 hover:bg-emerald-500/18 border-emerald-500/25 active:scale-[0.98] cursor-pointer'
                                            : 'opacity-40 bg-gray-500/10 border-gray-500/20 cursor-not-allowed'
                                    }`}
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
                                            {note
                                                ? 'Send instantly by scanning a QR code or saving an encrypted .parchment file. Zero Wi-Fi needed.'
                                                : 'Open a note first to generate a QR code or .parchment bundle.'}
                                        </p>
                                    </div>
                                </button>

                                {/* Option 2: Live Local Wi-Fi Co-Edit & iPad/Browser Follow */}
                                <button
                                    type="button"
                                    data-testid="share-option-host"
                                    onClick={() => {
                                        if (!note) return;
                                        if (isDesktop) setSheet('host');
                                        else setSheet('desktop_info');
                                    }}
                                    disabled={!note}
                                    className={`flex items-center gap-3.5 p-4 rounded-2xl border text-left transition-all ${
                                        note
                                            ? 'bg-indigo-500/10 hover:bg-indigo-500/18 border-indigo-500/25 active:scale-[0.98] cursor-pointer'
                                            : 'opacity-40 bg-gray-500/10 border-gray-500/20 cursor-not-allowed'
                                    }`}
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
                                            {note
                                                ? 'Host live on same Wi-Fi or hotspot. Includes iPad/phone Browser Follow & pre-session backup.'
                                                : 'Open a note first to host a live session.'}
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
