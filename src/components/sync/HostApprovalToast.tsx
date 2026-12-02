/**
 * HostApprovalToast
 *
 * Mounts once at the app root so:
 *  1. Incoming peer request / connect / disconnect events are ALWAYS captured even when
 *     PairNoteModal is minimized while the host is editing or preaching.
 *  2. Stacked "Allow / Deny" banners appear cleanly at top-right (z-[220]).
 */
import React, { useEffect } from 'react';
import {
  approvePeer,
  denyPeer,
  onPeerRequesting,
  onPeerConnected,
  onPeerDisconnected,
} from '@/lib/sync/LocalSyncService';
import { useSyncStore } from '@/stores/syncStore';

export const HostApprovalToast: React.FC = () => {
  const {
    pendingConnectionRequests,
    isLocalSyncActive,
    localSyncRole,
    addPendingRequest,
    removePendingRequest,
    addLocalPeer,
    removeLocalPeer,
  } = useSyncStore();

  // Keep host Tauri event listeners wired even when PairNoteModal is minimized!
  useEffect(() => {
    if (!isLocalSyncActive || localSyncRole !== 'host') return;
    const unsubs = [
      onPeerRequesting((peer) => addPendingRequest(peer)),
      onPeerConnected((peer) => {
        removePendingRequest(peer.addr);
        addLocalPeer({ ...peer, approved: true });
      }),
      onPeerDisconnected((addr) => removeLocalPeer(addr)),
    ];
    return () => {
      for (const fn of unsubs) fn();
    };
  }, [isLocalSyncActive, localSyncRole, addPendingRequest, removePendingRequest, addLocalPeer, removeLocalPeer]);

  if (!isLocalSyncActive || localSyncRole !== 'host' || pendingConnectionRequests.length === 0) return null;

  const handleApprove = async (addr: string, deviceName: string, mode: 'editor' | 'follower') => {
    await approvePeer(addr);
    removePendingRequest(addr);
    addLocalPeer({ addr, device_name: deviceName, mode, approved: true });
  };

  const handleDeny = async (addr: string) => {
    await denyPeer(addr);
    removePendingRequest(addr);
  };

  return (
    <div
      data-testid="host-approval-toast"
      className="fixed top-4 right-4 z-[220] flex flex-col gap-2 pointer-events-none"
      aria-live="assertive"
      aria-label="Connection requests"
    >
      {pendingConnectionRequests.map((peer) => (
        <div
          key={peer.addr}
          className="pointer-events-auto flex flex-col gap-2 bg-[#1e1e2e] border border-amber-500/45 rounded-2xl shadow-2xl p-4 w-80 animate-in slide-in-from-right-4 duration-300"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-amber-500/20 rounded-xl flex items-center justify-center text-lg shrink-0">
              🔔
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm truncate">{peer.device_name}</p>
              <p className="text-white/50 text-xs mt-0.5 truncate">{peer.addr}</p>
              <span
                className={`inline-block mt-1 px-2 py-0.5 rounded-md text-xs font-medium ${
                  peer.mode === 'editor'
                    ? 'bg-indigo-500/20 text-indigo-300'
                    : 'bg-purple-500/20 text-purple-300'
                }`}
              >
                {peer.mode === 'editor' ? 'Co-Editor' : 'Presentation Follower (Read-Only)'}
              </span>
            </div>
          </div>

          <p className="text-white/60 text-xs">
            Wants to join your live note session. Allow this device?
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleApprove(peer.addr, peer.device_name, peer.mode)}
              className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              Allow
            </button>
            <button
              type="button"
              onClick={() => handleDeny(peer.addr)}
              className="flex-1 py-2 bg-red-800/70 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              Deny
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
