import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { WebsocketProvider } from 'y-websocket';
import type { Doc } from 'yjs';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface SyncServerInfo {
  port: number;
  token: string;
  hostSecret?: string;
  code: string;
  ip: string;
  wsUrl: string;
  viewerUrl?: string;
}

export interface SyncPeer {
  addr: string;
  device_name: string;
  mode: 'editor' | 'follower';
  approved: boolean;
}

export interface PendingPeer {
  addr: string;
  device_name: string;
  mode: 'editor' | 'follower';
}

export interface LocalSyncSession {
  serverInfo: SyncServerInfo;
  peers: SyncPeer[];
}

export interface JoinApprovalResult {
  noteTitle: string;
  mode: 'editor' | 'follower';
}

export type LocalConnectionStatus =
  | 'connected'
  | 'connecting'
  | 'waiting_approval'
  | 'disconnected'
  | 'denied'
  | 'kicked';

// ---------------------------------------------------------------------------
// Module-level state
// ---------------------------------------------------------------------------

let _provider: WebsocketProvider | null = null;
let _heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let _reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let _reconnectAttempts = 0;
let _intentionalStop = false;
const MAX_RECONNECT_ATTEMPTS = 8;

// Non-retryable close codes returned by sync_server.rs
const FATAL_CLOSE_CODES: Record<number, { status: 'denied' | 'kicked' | 'disconnected'; message: string }> = {
  4400: { status: 'disconnected', message: 'Invalid handshake payload sent to host.' },
  4401: { status: 'denied', message: 'Invalid or expired session token. Ask the host for a fresh QR code.' },
  4403: { status: 'denied', message: 'The host declined your request to join (or approval timed out).' },
  4408: { status: 'kicked', message: 'You were disconnected from the session by the host.' },
  4429: { status: 'denied', message: 'Session is full or temporarily rate-limited. Try again in a minute.' },
};

// Tauri event unlisteners
const _unlisteners: UnlistenFn[] = [];

// Listener sets (supports multiple UI surfaces such as LiveSessionBar + PairNoteModal simultaneously)
const _peerRequestingListeners = new Set<(peer: PendingPeer) => void>();
const _peerConnectedListeners = new Set<(peer: Omit<SyncPeer, 'approved'>) => void>();
const _peerDisconnectedListeners = new Set<(addr: string) => void>();
const _statusListeners = new Set<(status: LocalConnectionStatus, reason?: string) => void>();

function emitStatus(status: LocalConnectionStatus, reason?: string) {
  for (const fn of _statusListeners) {
    try { fn(status, reason); } catch {}
  }
}

// ---------------------------------------------------------------------------
// Environment detection
// ---------------------------------------------------------------------------

export function isTauriEnvironment(): boolean {
  return typeof window !== 'undefined' && Boolean((window as any).__TAURI_INTERNALS__ || (window as any).__TAURI__);
}

// ---------------------------------------------------------------------------
// Host-side: start the embedded Dual HTTP+WS server
// ---------------------------------------------------------------------------

export async function startLocalServer(
  noteId: string,
  noteTitle: string,
  ydoc: Doc,
  initialHtml = '',
): Promise<SyncServerInfo> {
  if (!isTauriEnvironment()) {
    throw new Error(
      'Live Wi-Fi Hosting requires the Parchments Desktop App. On Mobile or Web, you can still share notes 100% offline with Instant QR Transfer or a .parchment file.'
    );
  }

  _intentionalStop = false;
  const info: SyncServerInfo = await invoke('start_sync_server', {
    noteId,
    noteTitle,
    initialHtml,
  });

  // SECURITY: Authenticate host over loopback using loopback-only `host_secret` (never shared in QR!)
  const hostParams = new URLSearchParams({
    token: info.token,
    device_name: 'Host Session',
    mode: 'editor',
  });
  if (info.hostSecret) {
    hostParams.set('host_secret', info.hostSecret);
  }
  const hostLocalWsUrl = `ws://127.0.0.1:${info.port}?${hostParams.toString()}`;
  _connectProvider(ydoc, hostLocalWsUrl, { isHost: true });

  await _registerEventListeners();
  return info;
}

/** Keep the host's built-in LAN Browser Live Reader HTML snapshot fresh as the host edits. */
export async function updateSyncSnapshot(title: string, html: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  try {
    await invoke('update_sync_snapshot', { title, html });
  } catch {
    // non-fatal if session already stopped
  }
}

// ---------------------------------------------------------------------------
// Client-side: truthfully connect & await real host approval
// ---------------------------------------------------------------------------

/**
 * Joins a host's local Wi-Fi session and waits for BOTH WebSocket open AND real
 * host approval before resolving. Rejects immediately on unreachable host, bad token (4401),
 * host denial (4403), or kick (4408) — never fakes a green "Connected!" banner or
 * triggers reconnect storms on denial!
 */
export async function joinLocalServer(
  ydoc: Doc,
  wsUrl: string,
  deviceName: string,
  mode: 'editor' | 'follower',
  onWaitingForHost?: () => void,
): Promise<JoinApprovalResult> {
  _intentionalStop = false;
  const url = new URL(wsUrl);
  url.searchParams.set('device_name', deviceName || 'Remote Device');
  url.searchParams.set('mode', mode);
  // Never send role=host or host_secret from a guest client
  url.searchParams.delete('role');
  url.searchParams.delete('host_secret');

  const finalUrl = url.toString();

  return new Promise<JoinApprovalResult>((resolve, reject) => {
    let settled = false;
    let openedOnce = false;

    // Fast-fail if TCP connection cannot even open within 7 seconds (dead/wrong IP)
    const connectTimeout = setTimeout(() => {
      if (!settled && !openedOnce) {
        settled = true;
        _teardownProviderOnly();
        reject(new Error('Could not reach host device. Make sure both devices are on the same Wi-Fi and the host session is active.'));
      }
    }, 7000);

    // Wait up to 62s for the host to tap Allow once the socket opens
    const approvalTimeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        _teardownProviderOnly();
        reject(new Error('Host did not respond to your join request in time. Please try again.'));
      }
    }, 62_000);

    const finishResolve = (result: JoinApprovalResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(connectTimeout);
      clearTimeout(approvalTimeout);
      resolve(result);
    };

    const finishReject = (message: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(connectTimeout);
      clearTimeout(approvalTimeout);
      _teardownProviderOnly();
      reject(new Error(message));
    };

    try {
      _connectProvider(ydoc, finalUrl, {
        isHost: false,
        onSocketCreated: (ws) => {
          ws.addEventListener('open', () => {
            openedOnce = true;
            clearTimeout(connectTimeout);
            if (!settled) {
              emitStatus('waiting_approval');
              onWaitingForHost?.();
            }
          });

          ws.addEventListener('message', (ev) => {
            if (settled) return;
            // New Rust server sends JSON {"status":"approved","note_title":"..."} on approval
            // or {"error":"denied"|"invalid_token"|"kicked"} on rejection
            if (typeof ev.data === 'string') {
              try {
                const payload = JSON.parse(ev.data);
                if (payload?.status === 'approved') {
                  finishResolve({
                    noteTitle: payload.note_title || 'Shared Note',
                    mode: payload.mode === 'follower' ? 'follower' : mode,
                  });
                  return;
                }
                if (payload?.error === 'invalid_token') {
                  finishReject(FATAL_CLOSE_CODES[4401].message);
                  return;
                }
                if (payload?.error === 'denied') {
                  finishReject(FATAL_CLOSE_CODES[4403].message);
                  return;
                }
                if (payload?.error === 'kicked') {
                  finishReject(FATAL_CLOSE_CODES[4408].message);
                  return;
                }
                if (payload?.error === 'room_full') {
                  finishReject(FATAL_CLOSE_CODES[4429].message);
                  return;
                }
              } catch {
                // ignore non-JSON text
              }
            } else {
              // Backwards compatibility: receiving binary Yjs SyncStep1/SyncStep2 confirms live approval
              finishResolve({ noteTitle: 'Shared Note', mode });
            }
          });

          ws.addEventListener('close', (ev) => {
            const fatal = FATAL_CLOSE_CODES[ev.code];
            if (fatal) {
              _intentionalStop = true;
              _clearTimers();
              emitStatus(fatal.status, fatal.message);
              finishReject(fatal.message);
              return;
            }
            if (!settled) {
              if (!openedOnce) {
                finishReject('Could not connect to host. Verify the address/QR code and ensure both devices share the same Wi-Fi.');
              } else {
                finishReject('Connection closed by host before approval.');
              }
            }
          });
        },
      });
    } catch (err) {
      finishReject(err instanceof Error ? err.message : String(err));
    }
  });
}

// ---------------------------------------------------------------------------
// Shared: stop everything
// ---------------------------------------------------------------------------

function _teardownProviderOnly(): void {
  _intentionalStop = true;
  _clearTimers();
  if (_provider) {
    try {
      (_provider as any).shouldConnect = false;
      _provider.disconnect();
      _provider.destroy();
    } catch {}
    _provider = null;
  }
  _reconnectAttempts = 0;
}

export async function stopLocalSync(): Promise<void> {
  _teardownProviderOnly();

  for (const fn of _unlisteners) {
    try { fn(); } catch {}
  }
  _unlisteners.length = 0;

  if (isTauriEnvironment()) {
    try {
      await invoke('stop_sync_server');
    } catch {
      // safe no-op on guest side
    }
  }
}

// ---------------------------------------------------------------------------
// Host: peer approval & single-peer kick
// ---------------------------------------------------------------------------

export async function approvePeer(addr: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('approve_connection', { addr });
}

export async function denyPeer(addr: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('deny_connection', { addr });
}

export async function kickPeer(addr: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('kick_connection', { addr });
}

export async function getPendingPeers(): Promise<PendingPeer[]> {
  if (!isTauriEnvironment()) return [];
  return invoke('get_pending_connection_requests');
}

export async function getSessionInfo(): Promise<LocalSyncSession | null> {
  if (!isTauriEnvironment()) return null;
  const session = await invoke<{
    port: number;
    code: string;
    noteId: string;
    noteTitle: string;
    peers: SyncPeer[];
  } | null>('get_sync_session');

  if (!session) return null;

  const ip: string | null = await invoke('get_local_ip');
  const info: SyncServerInfo = {
    port: session.port,
    token: '',
    code: session.code,
    ip: ip ?? '127.0.0.1',
    wsUrl: `ws://${ip ?? '127.0.0.1'}:${session.port}`,
  };

  return { serverInfo: info, peers: session.peers };
}

// ---------------------------------------------------------------------------
// Callbacks (returns unsubscribe function so multiple components stay in sync)
// ---------------------------------------------------------------------------

export function onPeerRequesting(cb: (peer: PendingPeer) => void): () => void {
  _peerRequestingListeners.add(cb);
  return () => _peerRequestingListeners.delete(cb);
}

export function onPeerConnected(cb: (peer: Omit<SyncPeer, 'approved'>) => void): () => void {
  _peerConnectedListeners.add(cb);
  return () => _peerConnectedListeners.delete(cb);
}

export function onPeerDisconnected(cb: (addr: string) => void): () => void {
  _peerDisconnectedListeners.add(cb);
  return () => _peerDisconnectedListeners.delete(cb);
}

export function onStatusChange(cb: (status: LocalConnectionStatus, reason?: string) => void): () => void {
  _statusListeners.add(cb);
  return () => _statusListeners.delete(cb);
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function _connectProvider(
  ydoc: Doc,
  wsUrl: string,
  opts: {
    isHost: boolean;
    onSocketCreated?: (ws: WebSocket) => void;
  },
): void {
  try {
    if (_provider) {
      (_provider as any).shouldConnect = false;
      _provider.disconnect();
      _provider.destroy();
      _provider = null;
    }

    const parsed = new URL(wsUrl);
    const baseUrl = `${parsed.protocol}//${parsed.host}`;
    const params: Record<string, string> = {};
    parsed.searchParams.forEach((val, key) => {
      params[key] = val;
    });

    // Wrap WebSocket so:
    // 1. We inspect close codes (4401/4403/4408/4429) & halt auto-reconnect on denial/kick.
    // 2. JSON text control frames ({"status":"approved"} / {"error":...}) are consumed by our
    //    control listeners and NEVER passed into y-websocket's binary `onmessage` decoder
    //    (which otherwise throws "Unexpected end of array" on string frames!).
    const TrackedWebSocket = class extends WebSocket {
      private _userOnMessage: ((this: WebSocket, ev: MessageEvent) => any) | null = null;

      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols);
        opts.onSocketCreated?.(this);

        this.addEventListener('close', (ev) => {
          const fatal = FATAL_CLOSE_CODES[ev.code];
          if (fatal) {
            _intentionalStop = true;
            _clearTimers();
            if (_provider) {
              (_provider as any).shouldConnect = false;
              try { _provider.disconnect(); } catch {}
            }
            emitStatus(fatal.status, fatal.message);
          }
        });
      }

      override get onmessage() {
        return this._userOnMessage;
      }

      override set onmessage(handler: ((this: WebSocket, ev: MessageEvent) => any) | null) {
        this._userOnMessage = handler;
        if (!handler) {
          super.onmessage = null;
          return;
        }
        super.onmessage = (ev: MessageEvent) => {
          if (typeof ev.data === 'string') return;
          return handler.call(this, ev);
        };
      }
    };

    _provider = new WebsocketProvider(baseUrl, 'parchments-sync', ydoc, {
      connect: true,
      params,
      WebSocketPolyfill: TrackedWebSocket as unknown as typeof WebSocket,
    });

    _provider.on('status', (event: any) => {
      if (_intentionalStop) return;
      const status = event?.status;
      if (status === 'connected') {
        _reconnectAttempts = 0;
        if (opts.isHost) {
          emitStatus('connected');
        }
        _startHeartbeat();
      } else if (status === 'connecting') {
        emitStatus('connecting');
      } else if (status === 'disconnected') {
        emitStatus('disconnected');
        if (!_intentionalStop && opts.isHost) {
          _scheduleReconnect(wsUrl, ydoc, opts);
        }
      }
    });
  } catch (err) {
    console.warn('[LocalSync] Provider creation error:', err);
    emitStatus('disconnected');
    throw err;
  }
}

function _startHeartbeat(): void {
  _clearTimers();
  _heartbeatTimer = setInterval(() => {
    if (_intentionalStop) {
      _clearTimers();
      return;
    }
    if (!_provider || !_provider.wsconnected) {
      emitStatus('disconnected');
    }
  }, 4000);
}

function _scheduleReconnect(
  wsUrl: string,
  ydoc: Doc,
  opts: { isHost: boolean; onSocketCreated?: (ws: WebSocket) => void },
): void {
  if (_intentionalStop || _reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) return;
  const delay = Math.min(1000 * 2 ** _reconnectAttempts, 20_000);
  _reconnectAttempts++;
  _reconnectTimer = setTimeout(() => {
    if (_intentionalStop) return;
    try {
      _connectProvider(ydoc, wsUrl, opts);
    } catch (e) {
      console.warn('[LocalSync] Reconnect failed:', e);
    }
  }, delay);
}

function _clearTimers(): void {
  if (_heartbeatTimer) { clearInterval(_heartbeatTimer); _heartbeatTimer = null; }
  if (_reconnectTimer) { clearTimeout(_reconnectTimer); _reconnectTimer = null; }
}

async function _registerEventListeners(): Promise<void> {
  if (!isTauriEnvironment()) return;
  for (const fn of _unlisteners) {
    try { fn(); } catch {}
  }
  _unlisteners.length = 0;

  _unlisteners.push(
    await listen<PendingPeer>('sync:peer-requesting', (e) => {
      for (const fn of _peerRequestingListeners) fn(e.payload);
    }),
    await listen<Omit<SyncPeer, 'approved'>>('sync:peer-connected', (e) => {
      for (const fn of _peerConnectedListeners) fn(e.payload);
    }),
    await listen<string>('sync:peer-disconnected', (e) => {
      for (const fn of _peerDisconnectedListeners) fn(e.payload);
    }),
  );
}
