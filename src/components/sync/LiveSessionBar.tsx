/**
 * LiveSessionBar — Persistent, non-blocking live collaboration bar shown inside the editor
 * whenever the user is Hosting OR Joined in a Local Wi-Fi sync session.
 *
 * Solves:
 *  - Host can edit/preach freely while hosting (QR modal is minimized, not blocking)
 *  - Inline Allow / Deny prompts for incoming guests
 *  - 1-click "Restore Backup" safety net if a co-editor accidentally erases the note
 *  - Read-only indicator + "Save My Copy" + "Leave Session" for Presentation Followers & Guests
 */
import React, { useEffect, useState } from 'react';
import { Wifi, Users, Eye, RotateCcw, LogOut, QrCode, CopyPlus, Check, X } from 'lucide-react';
import { useSyncStore } from '@/stores/syncStore';
import { useNoteStore } from '@/stores/noteStore';
import { useUIStore } from '@/stores/uiStore';
import {
    approvePeer,
    denyPeer,
    stopLocalSync,
    onStatusChange,
} from '@/lib/sync/LocalSyncService';
import { getPreSyncSnapshot } from '@/lib/sync/preSyncBackupService';

export const LiveSessionBar: React.FC = () => {
    const {
        isLocalSyncActive,
        localSyncRole,
        localSyncMode,
        localSyncNoteId,
        localSyncNoteTitle,
        localSyncStatus,
        localSyncPeers,
        pendingConnectionRequests,
        removePendingRequest,
        clearLocalSyncSession,
        setLocalSyncStatus,
    } = useSyncStore();

    const { currentNote, createNote, setCurrentNote, saveCurrentNote } = useNoteStore();
    const { openShareModal, activeEditor, showToast } = useUIStore();
    const [restoring, setRestoring] = useState(false);

    // Watch for host disconnect / kick while minimized
    useEffect(() => {
        if (!isLocalSyncActive) return;
        return onStatusChange((status, reason) => {
            if (status === 'kicked' || status === 'denied') {
                clearLocalSyncSession();
                showToast(reason || 'Disconnected from live session.', 'error');
            } else if (status === 'disconnected') {
                setLocalSyncStatus('disconnected', reason || null);
            } else if (status === 'connected') {
                setLocalSyncStatus('connected');
            }
        });
    }, [isLocalSyncActive, clearLocalSyncSession, setLocalSyncStatus, showToast]);

    if (!isLocalSyncActive) return null;

    const isHost = localSyncRole === 'host';
    const isFollower = !isHost && localSyncMode === 'follower';
    const isViewingSyncedNote = !localSyncNoteId || currentNote?.id === localSyncNoteId;
    const backup = getPreSyncSnapshot(localSyncNoteId || currentNote?.id);

    const handleLeaveOrEnd = async () => {
        await stopLocalSync();
        clearLocalSyncSession();
        showToast(isHost ? 'Live sharing session ended.' : 'Left shared session.', 'info');
    };

    const handleRestoreBackup = async () => {
        if (!backup || !currentNote || currentNote.id !== backup.noteId) return;
        setRestoring(true);
        try {
            if (activeEditor && !activeEditor.isDestroyed) {
                activeEditor.commands.setContent(backup.content);
            }
            await saveCurrentNote(backup.title, backup.content, currentNote.id);
            showToast('Restored pre-session safety backup!', 'success');
        } catch {
            showToast('Could not restore backup.', 'error');
        } finally {
            setRestoring(false);
        }
    };

    const handleSavePersonalCopy = async () => {
        if (!currentNote) return;
        const html = activeEditor && !activeEditor.isDestroyed ? activeEditor.getHTML() : currentNote.content;
        const copyTitle = `${currentNote.title || localSyncNoteTitle || 'Shared Note'} (My Copy)`;
        const created = await createNote(null, copyTitle);
        if (created) {
            await stopLocalSync();
            clearLocalSyncSession();
            setCurrentNote({ ...created, title: copyTitle, content: html });
            await saveCurrentNote(copyTitle, html, created.id);
            showToast(`Saved personal editable copy "${copyTitle}"`, 'success');
        }
    };

    const handleInlineApprove = async (addr: string) => {
        await approvePeer(addr);
        removePendingRequest(addr);
        showToast('Device approved and connected.', 'success');
    };

    const handleInlineDeny = async (addr: string) => {
        await denyPeer(addr);
        removePendingRequest(addr);
        showToast('Join request declined.', 'info');
    };

    return (
        <div
            data-testid="live-session-bar"
            className={`shrink-0 px-3 sm:px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
                isFollower
                    ? 'bg-purple-500/12 border-purple-500/25 text-purple-900 dark:text-purple-200'
                    : isHost
                        ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-900 dark:text-emerald-200'
                        : 'bg-indigo-500/12 border-indigo-500/25 text-indigo-900 dark:text-indigo-200'
            }`}
        >
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
                <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                        localSyncStatus === 'disconnected'
                            ? 'bg-red-500'
                            : isFollower
                                ? 'bg-purple-500 animate-pulse'
                                : 'bg-emerald-500 animate-pulse'
                    }`}
                />
                {isFollower ? (
                    <span className="inline-flex items-center gap-1.5 font-bold">
                        <Eye size={14} />
                        <span>Presentation Follower · Read-Only</span>
                    </span>
                ) : isHost ? (
                    <span className="inline-flex items-center gap-1.5 font-bold">
                        <Wifi size={14} />
                        <span>
                            Hosting Live{localSyncNoteTitle ? `: ${localSyncNoteTitle}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/10 text-[10px] font-extrabold">
                            <Users size={11} />
                            {localSyncPeers.length}
                        </span>
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1.5 font-bold">
                        <Wifi size={14} />
                        <span>Live Co-Editing{localSyncStatus === 'disconnected' ? ' (Disconnected)' : ''}</span>
                    </span>
                )}

                {!isViewingSyncedNote && localSyncNoteTitle && (
                    <span className="text-[11px] opacity-80 italic truncate max-w-[200px]">
                        (Active on &ldquo;{localSyncNoteTitle}&rdquo;)
                    </span>
                )}

                {/* Inline Host Approval Prompt when QR modal is minimized */}
                {isHost && pendingConnectionRequests.length > 0 && (
                    <div
                        data-testid="live-bar-pending-approval"
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-900 dark:text-amber-200 font-semibold"
                    >
                        <span className="truncate max-w-[180px]">
                            {pendingConnectionRequests[0].device_name} wants to join ({pendingConnectionRequests[0].mode === 'editor' ? 'Edit' : 'Follow'})
                        </span>
                        <button
                            type="button"
                            data-testid="live-bar-approve-btn"
                            onClick={() => handleInlineApprove(pendingConnectionRequests[0].addr)}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                        >
                            <Check size={11} /> Allow
                        </button>
                        <button
                            type="button"
                            data-testid="live-bar-deny-btn"
                            onClick={() => handleInlineDeny(pendingConnectionRequests[0].addr)}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-red-600/80 hover:bg-red-500 text-white text-[11px] font-bold cursor-pointer"
                        >
                            <X size={11} /> Deny
                        </button>
                    </div>
                )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
                {isHost && (
                    <button
                        type="button"
                        data-testid="live-bar-show-qr-btn"
                        onClick={() => openShareModal(localSyncNoteId, 'host')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-black/30 border border-current/20 hover:bg-white dark:hover:bg-black/50 font-bold text-[11px] transition-colors cursor-pointer"
                    >
                        <QrCode size={12} />
                        <span>QR &amp; Peers</span>
                    </button>
                )}

                {isHost && backup && isViewingSyncedNote && (
                    <button
                        type="button"
                        data-testid="live-bar-restore-backup-btn"
                        onClick={handleRestoreBackup}
                        disabled={restoring}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-900 dark:text-amber-200 hover:bg-amber-500/25 font-bold text-[11px] transition-colors cursor-pointer"
                        title="Restore the exact note content saved right before this live session began"
                    >
                        <RotateCcw size={12} />
                        <span>Restore Backup</span>
                    </button>
                )}

                {isFollower && (
                    <button
                        type="button"
                        data-testid="live-bar-save-copy-btn"
                        onClick={handleSavePersonalCopy}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-black/30 border border-current/20 hover:bg-white dark:hover:bg-black/50 font-bold text-[11px] transition-colors cursor-pointer"
                        title="Save an independent editable copy of this note to your device"
                    >
                        <CopyPlus size={12} />
                        <span>Save My Copy</span>
                    </button>
                )}

                <button
                    type="button"
                    data-testid="live-bar-leave-btn"
                    onClick={handleLeaveOrEnd}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600/90 hover:bg-red-600 text-white font-bold text-[11px] transition-colors cursor-pointer"
                >
                    <LogOut size={12} />
                    <span>{isHost ? 'End Session' : 'Leave Session'}</span>
                </button>
            </div>
        </div>
    );
};
