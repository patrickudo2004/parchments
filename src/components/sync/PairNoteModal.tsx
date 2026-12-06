import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Copy,
  Check,
  X,
  Minimize2,
  UserX,
  Wifi,
  Globe,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import {
  startLocalServer,
  stopLocalSync,
  approvePeer,
  denyPeer,
  kickPeer,
  onPeerRequesting,
  onPeerConnected,
  onPeerDisconnected,
  onStatusChange,
  type SyncServerInfo,
  type SyncPeer,
  type PendingPeer,
} from '@/lib/sync/LocalSyncService';
import { savePreSyncSnapshot } from '@/lib/sync/preSyncBackupService';
import { useSyncStore } from '@/stores/syncStore';
import { useNoteStore } from '@/stores/noteStore';
import { useUIStore } from '@/stores/uiStore';

interface PairNoteModalProps {
  isOpen: boolean;
  noteId?: string | null;
  onMinimize: () => void;
  onCloseAll: () => void;
}

export const PairNoteModal: React.FC<PairNoteModalProps> = ({
  isOpen,
  noteId,
  onMinimize,
  onCloseAll,
}) => {
  const [step, setStep] = useState<'idle' | 'starting' | 'active'>('idle');
  const [qrTab, setQrTab] = useState<'app' | 'browser'>('app');
  const [error, setError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const {
    localSyncCode,
    localSyncWsUrl,
    localSyncViewerUrl,
    localSyncNoteId,
    localSyncNoteTitle,
    localSyncStatus,
    localSyncPeers,
    pendingConnectionRequests,
    isLocalSyncActive,
    localSyncRole,
    setLocalSyncSession,
    setLocalSyncStatus,
    addLocalPeer,
    removeLocalPeer,
    addPendingRequest,
    removePendingRequest,
    clearLocalSyncSession,
    deviceName,
  } = useSyncStore();

  const { notes, currentNote, setCurrentNote } = useNoteStore();
  const { showToast, activeEditor } = useUIStore();
  const ydocRef = useRef<import('yjs').Doc | null>(null);

  // Resolve the EXACT target note requested (fixes Critical Sidebar Private-Note Leak!)
  const effectiveNoteId = noteId || localSyncNoteId || currentNote?.id || null;
  const targetNote =
    notes.find((n) => n.id === effectiveNoteId) ||
    (currentNote?.id === effectiveNoteId ? currentNote : null);

  // Wire Tauri peer events while modal is open (non-destructive unsubscribe on minimize)
  useEffect(() => {
    if (!isOpen) return;
    const unsubs = [
      onPeerRequesting((peer: PendingPeer) => addPendingRequest(peer)),
      onPeerConnected((peer) => {
        removePendingRequest(peer.addr);
        addLocalPeer({ ...peer, approved: true });
      }),
      onPeerDisconnected((addr: string) => removeLocalPeer(addr)),
      onStatusChange((status) => {
        if (status === 'connected') setLocalSyncStatus('connected');
        else if (status === 'connecting') setLocalSyncStatus('joining');
        else if (status === 'disconnected') setLocalSyncStatus('disconnected');
      }),
    ];
    return () => {
      for (const fn of unsubs) fn();
    };
  }, [isOpen, addPendingRequest, removePendingRequest, addLocalPeer, removeLocalPeer, setLocalSyncStatus]);

  // Start the host session for the exact targetNote (or resume if already hosting this exact note)
  useEffect(() => {
    if (!isOpen) return;
    if (!targetNote) {
      setError('Open or select a note first before starting a live sharing session.');
      setStep('idle');
      return;
    }

    // If already actively hosting THIS exact note, simply show active panel
    if (isLocalSyncActive && localSyncRole === 'host' && localSyncNoteId === targetNote.id && localSyncWsUrl) {
      setStep('active');
      return;
    }

    setStep('starting');
    setError(null);

    const launch = async () => {
      try {
        // Ensure editor is positioned on the exact target note (prevents broadcasting wrong open note!)
        if (currentNote?.id !== targetNote.id) {
          setCurrentNote(targetNote);
        }

        // Capture freshest unsaved editor content when hosting the currently active note
        const freshContent =
          currentNote?.id === targetNote.id && activeEditor && !activeEditor.isDestroyed
            ? activeEditor.getHTML()
            : (targetNote.content || '');

        // Capture automatic pre-sync safety backup before any remote peer can connect
        savePreSyncSnapshot(
          {
            id: targetNote.id,
            title: targetNote.title || 'Untitled Note',
            content: freshContent,
          },
          'host'
        );

        const { YjsService } = await import('@/lib/sync/YjsService');
        const ydoc = YjsService.getDoc(targetNote.id);
        ydocRef.current = ydoc;

        const info: SyncServerInfo = await startLocalServer(
          targetNote.id,
          targetNote.title || 'Untitled Note',
          ydoc,
          freshContent,
        );

        setLocalSyncSession(info, targetNote.id, targetNote.title || 'Untitled Note');
        setStep('active');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        setStep('idle');
      }
    };

    launch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, targetNote?.id]);

  // End Session explicitly stops the Rust relay and disconnects all peers
  const handleEndSession = async () => {
    await stopLocalSync();
    clearLocalSyncSession();
    setStep('idle');
    showToast('Live sharing session ended.', 'info');
    onCloseAll();
  };

  // Minimize closes the modal while KEEPING the live server running so the Host can edit/preach!
  const handleMinimizeKeepHosting = () => {
    if (step === 'active') {
      showToast('Hosting continues in the background — use the Live Bar to manage peers.', 'info');
      onMinimize();
    } else {
      onCloseAll();
    }
  };

  const handleApprove = async (addr: string) => {
    await approvePeer(addr);
    removePendingRequest(addr);
  };

  const handleDeny = async (addr: string) => {
    await denyPeer(addr);
    removePendingRequest(addr);
  };

  const handleKick = async (addr: string) => {
    await kickPeer(addr);
    removeLocalPeer(addr);
    showToast('Disconnected peer from session.', 'info');
  };

  if (!isOpen || typeof document === 'undefined') return null;

  const statusLabel: Record<string, string> = {
    idle: 'Ready',
    hosting: 'Hosting Live · Waiting for devices…',
    joining: 'Connecting…',
    connected: 'Hosting Live · Active',
    reconnecting: 'Reconnecting…',
    disconnected: 'Disconnected',
  };

  const activeQrValue = qrTab === 'browser' && localSyncViewerUrl ? localSyncViewerUrl : (localSyncWsUrl || '');

  return createPortal(
    <div
      data-testid="pair-note-modal"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4"
      onClick={handleMinimizeKeepHosting}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative bg-dark-surface border border-dark-border rounded-2xl shadow-2xl w-full max-w-[490px] max-h-[92vh] overflow-y-auto p-5 sm:p-6 flex flex-col gap-4"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-white font-semibold text-lg leading-tight">
              Live Local Wi-Fi Session
            </h2>
            <p className="text-white/60 text-xs mt-1 truncate">
              Sharing:{' '}
              <span className="text-amber-300 font-semibold" data-testid="pair-modal-note-title">
                {localSyncNoteTitle || targetNote?.title || 'Untitled Note'}
              </span>
            </p>
          </div>
          <button
            type="button"
            data-testid="pair-modal-close-btn"
            onClick={handleMinimizeKeepHosting}
            className="text-white/50 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label={step === 'active' ? 'Minimize and keep hosting' : 'Close'}
            title={step === 'active' ? 'Minimize (keeps hosting active)' : 'Close'}
          >
            <X size={18} />
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="bg-amber-950/50 border border-amber-500/35 text-amber-200 text-xs rounded-xl p-4 flex flex-col gap-3">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-400" />
              <p className="leading-relaxed">{error}</p>
            </div>
            <button
              type="button"
              onClick={onCloseAll}
              className="self-start px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {/* Loading */}
        {step === 'starting' && (
          <div className="flex flex-col items-center gap-3 py-8 text-white/60">
            <div className="w-8 h-8 border-2 border-white/30 border-t-white/80 rounded-full animate-spin" />
            <span className="text-sm">Starting local Wi-Fi server &amp; saving safety backup…</span>
          </div>
        )}

        {/* Active session */}
        {step === 'active' && localSyncWsUrl && (
          <>
            {/* Status + Safety Backup confirmation */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    localSyncStatus === 'connected'
                      ? 'bg-emerald-400'
                      : localSyncStatus === 'hosting'
                        ? 'bg-amber-400 animate-pulse'
                        : 'bg-red-400'
                  }`}
                />
                <span className="text-white/80 text-xs font-medium">
                  {statusLabel[localSyncStatus] ?? localSyncStatus}
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                <ShieldCheck size={11} /> Pre-Session Backup Saved
              </span>
            </div>

            {/* Dual QR Mode Switcher: Parchments App vs Any Phone/iPad Browser */}
            <div className="flex gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                data-testid="pair-qr-tab-app"
                onClick={() => setQrTab('app')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  qrTab === 'app' ? 'bg-indigo-600 text-white shadow-sm' : 'text-white/60 hover:text-white'
                }`}
              >
                <Wifi size={13} />
                <span>Parchments App (Co-Edit)</span>
              </button>
              <button
                type="button"
                data-testid="pair-qr-tab-browser"
                onClick={() => setQrTab('browser')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  qrTab === 'browser' ? 'bg-purple-600 text-white shadow-sm' : 'text-white/60 hover:text-white'
                }`}
              >
                <Globe size={13} />
                <span>iPad / Browser Follow</span>
              </button>
            </div>

            {/* QR code */}
            <div className="flex flex-col items-center gap-3 bg-white rounded-2xl p-4">
              <QRCodeSVG
                value={activeQrValue}
                size={210}
                level="M"
                includeMargin={false}
              />
              <p className="text-[#1e1e2e]/75 text-xs text-center leading-snug max-w-[300px]">
                {qrTab === 'browser'
                  ? 'Scan with any iPhone, iPad, or phone camera to follow live in the browser — no app install or internet needed!'
                  : 'Scan inside Parchments (Share → Receive / Join Note) to co-edit or follow in real time.'}
              </p>
            </div>

            {/* Copyable Address + Reference Code */}
            <div className="bg-white/5 border border-white/10 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-white/60 text-[11px] uppercase tracking-wider font-semibold">
                  {qrTab === 'browser' ? 'Browser Live Reader Link' : 'Manual Wi-Fi Address'}
                </span>
                <button
                  type="button"
                  data-testid="pair-copy-address-btn"
                  onClick={async () => {
                    if (!activeQrValue) return;
                    try {
                      await navigator.clipboard.writeText(activeQrValue);
                      setCopiedUrl(true);
                      setTimeout(() => setCopiedUrl(false), 2000);
                    } catch {}
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {copiedUrl ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                  <span>{copiedUrl ? 'Copied' : 'Copy Address'}</span>
                </button>
              </div>
              <p className="text-white/90 font-mono text-[11px] break-all select-all">
                {activeQrValue}
              </p>
              <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[11px] text-white/50">
                <span>Session ID: <strong className="font-mono text-white/80">{localSyncCode ?? '···-···'}</strong></span>
                <span>Host: <strong className="text-white/75">{deviceName}</strong></span>
              </div>
            </div>

            {/* Pending approvals */}
            {pendingConnectionRequests.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-amber-300 text-xs font-bold uppercase tracking-wider">
                  Waiting for your approval ({pendingConnectionRequests.length})
                </p>
                {pendingConnectionRequests.map((peer) => (
                  <div
                    key={peer.addr}
                    data-testid={`pending-peer-${peer.addr}`}
                    className="flex items-center justify-between gap-2 bg-amber-500/15 border border-amber-500/35 rounded-xl p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-white text-sm font-semibold truncate">{peer.device_name}</p>
                      <p className="text-white/50 text-xs">
                        {peer.addr} · {peer.mode === 'editor' ? 'Co-Editor' : 'Presentation Follower'}
                      </p>
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid="pair-approve-btn"
                        onClick={() => handleApprove(peer.addr)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        Allow
                      </button>
                      <button
                        type="button"
                        data-testid="pair-deny-btn"
                        onClick={() => handleDeny(peer.addr)}
                        className="px-3 py-1.5 bg-red-700/75 hover:bg-red-600 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        Deny
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Connected peers with per-peer Kick button */}
            {localSyncPeers.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-white/60 text-xs font-semibold uppercase tracking-wider">
                  Connected Devices ({localSyncPeers.length})
                </p>
                {localSyncPeers.map((peer: SyncPeer) => (
                  <div
                    key={peer.addr}
                    data-testid={`connected-peer-${peer.addr}`}
                    className="flex items-center justify-between gap-2 bg-white/5 border border-white/10 rounded-xl p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-white text-sm font-medium truncate">{peer.device_name}</p>
                      <p className="text-white/50 text-xs">
                        {peer.mode === 'editor' ? 'Co-Editor (Read & Write)' : 'Presentation Follower (Read-Only)'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="w-2 h-2 bg-emerald-400 rounded-full" />
                      <button
                        type="button"
                        data-testid="pair-kick-peer-btn"
                        onClick={() => handleKick(peer.addr)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/30 text-red-300 border border-red-500/25 text-xs font-semibold transition-colors cursor-pointer"
                        title={`Disconnect ${peer.device_name}`}
                      >
                        <UserX size={12} />
                        <span>Kick</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {localSyncPeers.length === 0 && pendingConnectionRequests.length === 0 && (
              <p className="text-white/40 text-xs text-center py-1">
                No devices connected yet. You can minimize this panel and keep editing while others scan.
              </p>
            )}

            {/* Action buttons: Minimize (Keep Hosting) vs End Session */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                data-testid="pair-minimize-btn"
                onClick={handleMinimizeKeepHosting}
                className="flex-1 py-2.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Minimize2 size={14} />
                <span>Minimize &amp; Keep Editing</span>
              </button>
              <button
                type="button"
                data-testid="pair-end-session-btn"
                onClick={handleEndSession}
                className="py-2.5 px-4 bg-red-800/45 hover:bg-red-700/60 border border-red-500/35 text-red-200 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                End Session
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
};
