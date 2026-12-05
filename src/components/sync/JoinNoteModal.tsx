import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  Check,
  X,
  ArrowLeft,
  FileUp,
  QrCode,
  Keyboard,
  Lock,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import * as Y from 'yjs';
import {
  joinLocalServer,
  stopLocalSync,
  onStatusChange,
} from '@/lib/sync/LocalSyncService';
import {
  AirGapQrAccumulator,
  decodeAssembledAirGapPayload,
  inspectParchmentBundle,
  isAirGapQrFrame,
  parseParchmentBundle,
  type TransferNotePayload,
} from '@/lib/sync/noteTransferService';
import { useSyncStore } from '@/stores/syncStore';
import { useNoteStore } from '@/stores/noteStore';
import { useUIStore } from '@/stores/uiStore';

interface JoinNoteModalProps {
  isOpen: boolean;
  onBack?: () => void;
  onCloseAll: () => void;
  /** Pre-fill the ws URL when opened from a deep-link or external QR scan */
  prefillWsUrl?: string;
}

type JoinMode = 'editor' | 'follower';
type InputTab = 'qr' | 'code' | 'file';
type JoinStatus =
  | 'idle'
  | 'scanning'
  | 'connecting'
  | 'waiting_approval'
  | 'needs_passphrase'
  | 'connected'
  | 'imported'
  | 'error';

const QR_SCANNER_ID = 'parchments-qr-scanner';

export const JoinNoteModal: React.FC<JoinNoteModalProps> = ({
  isOpen,
  onBack,
  onCloseAll,
  prefillWsUrl,
}) => {
  const [tab, setTab] = useState<InputTab>('qr');
  const [mode, setMode] = useState<JoinMode>('editor');
  const [manualInput, setManualInput] = useState('');
  const [status, setStatus] = useState<JoinStatus>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [receivedTitle, setReceivedTitle] = useState<string>('Shared Note');

  // Air-Gap multi-frame QR progress + optional passphrase decryption state
  const [qrProgress, setQrProgress] = useState<{ received: number; total: number } | null>(null);
  const [pendingDecrypt, setPendingDecrypt] = useState<
    | { kind: 'qr'; assembledBase64: string }
    | { kind: 'file'; rawText: string }
    | null
  >(null);
  const [decryptPassphrase, setDecryptPassphrase] = useState('');

  // Multi-camera selection
  const [cameras, setCameras] = useState<Array<{ id: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [manualCameraId, setManualCameraId] = useState<string>('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isScanningRef = useRef(false);
  const qrAccumRef = useRef(new AirGapQrAccumulator());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { setLocalSyncGuestSession, setLocalSyncStatus, clearLocalSyncSession, deviceName } = useSyncStore();
  const { showToast } = useUIStore();

  const safeStopScanner = (scanner: Html5Qrcode | null) => {
    isScanningRef.current = false;
    if (!scanner) return;
    try {
      const stopRes = scanner.stop();
      if (stopRes && typeof (stopRes as Promise<void>).catch === 'function') {
        (stopRes as Promise<void>).catch(() => {});
      }
    } catch {
      // Scanner already stopped
    }
  };

  // Reset transient state cleanly whenever modal closes
  useEffect(() => {
    if (!isOpen) {
      safeStopScanner(scannerRef.current);
      qrAccumRef.current.reset();
      setQrProgress(null);
      setPendingDecrypt(null);
      setDecryptPassphrase('');
      setStatus('idle');
      setErrorMsg(null);
    }
  }, [isOpen]);

  // Camera QR Scanner Lifecycle (supports BOTH Live Wi-Fi QR & Offline Multi-Frame Air-Gap QR!)
  useEffect(() => {
    if (!isOpen || tab !== 'qr' || status === 'connected' || status === 'imported' || status === 'needs_passphrase') {
      return;
    }

    let isCancelled = false;

    const timer = setTimeout(async () => {
      if (isCancelled || isScanningRef.current) return;
      const el = document.getElementById(QR_SCANNER_ID);
      if (!el) return;

      let chosenCameraId = manualCameraId;
      if (!chosenCameraId) {
        try {
          const devices = await Html5Qrcode.getCameras();
          if (isCancelled) return;
          if (devices && devices.length > 0) {
            setCameras(devices);
            const backCam = devices.find((d) => {
              const label = d.label.toLowerCase();
              return label.includes('back') || label.includes('rear') || label.includes('environment');
            });
            chosenCameraId = backCam ? backCam.id : devices[0].id;
            setSelectedCameraId(chosenCameraId);
          }
        } catch (err) {
          console.warn('Could not enumerate cameras:', err);
        }
      }

      if (isCancelled) return;
      let scanner: Html5Qrcode | null = null;
      try {
        scanner = new Html5Qrcode(QR_SCANNER_ID, { verbose: false });
        scannerRef.current = scanner;
        setStatus('scanning');

        const cameraConfig = chosenCameraId ? chosenCameraId : { facingMode: 'environment' };

        await scanner.start(
          cameraConfig,
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText: string) => {
            if (isAirGapQrFrame(decodedText)) {
              const res = qrAccumRef.current.addFrame(decodedText);
              if (!res) return;
              setQrProgress({ received: res.received, total: res.total });
              if (res.complete && res.assembledBase64) {
                safeStopScanner(scanner);
                handleFinishAirGapQr(res.assembledBase64, res.encrypted);
              }
              return;
            }
            safeStopScanner(scanner);
            handleConnect(decodedText);
          },
          () => { /* ignore per-frame decode misses */ },
        );

        if (isCancelled) {
          safeStopScanner(scanner);
          return;
        }
        isScanningRef.current = true;
      } catch (err: unknown) {
        isScanningRef.current = false;
        if (!isCancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          setErrorMsg(`Camera unavailable (${msg}). Switch to "Paste Code" or "Import File" instead.`);
          setStatus('error');
        }
      }
    }, 250);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
      if (isScanningRef.current) {
        safeStopScanner(scannerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, tab, manualCameraId]);

  useEffect(() => {
    if (prefillWsUrl) {
      setTab('code');
      setManualInput(prefillWsUrl);
    }
  }, [prefillWsUrl]);

  const handleTabSwitch = (t: InputTab) => {
    if (t === tab) return;
    if (isScanningRef.current) {
      safeStopScanner(scannerRef.current);
    }
    setStatus('idle');
    setErrorMsg(null);
    setQrProgress(null);
    setTab(t);
  };

  /** If a first-time user receives a shared note before picking a storage foundation, initialize Browser Database automatically so receiving works in 1 tap! */
  const ensureStudyspaceForReceive = async () => {
    const state = useNoteStore.getState();
    if (!state.hasStudyspace && state.storageFoundation === null) {
      await state.selectStorageFoundation('browser');
      if (useUIStore.getState().isMobile) {
        useUIStore.getState().closeLeftSidebar();
      }
    }
  };

  /** Save a received offline note (Air-Gap QR or .parchment file) cleanly into Parchments without overwriting any existing note */
  const saveImportedNote = async (payload: TransferNotePayload) => {
    await ensureStudyspaceForReceive();
    const { createNote, saveCurrentNote, setCurrentNote } = useNoteStore.getState();
    const created = await createNote(null, payload.title);
    if (!created) throw new Error('Could not create received note in workspace.');
    const updatedNote = {
      ...created,
      title: payload.title,
      content: payload.content,
      tags: payload.tags || [],
    };
    setCurrentNote(updatedNote);
    await saveCurrentNote(payload.title, payload.content, created.id);
    setReceivedTitle(payload.title);
    setPendingDecrypt(null);
    setDecryptPassphrase('');
    setStatus('imported');
    showToast(`Received "${payload.title}"!`, 'success');
  };

  const handleFinishAirGapQr = async (assembledBase64: string, encrypted: boolean, passphrase?: string) => {
    setErrorMsg(null);
    if (encrypted && !passphrase) {
      setPendingDecrypt({ kind: 'qr', assembledBase64 });
      setStatus('needs_passphrase');
      return;
    }
    try {
      const payload = await decodeAssembledAirGapPayload(assembledBase64, encrypted, passphrase);
      await saveImportedNote(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'PASSPHRASE_REQUIRED') {
        setPendingDecrypt({ kind: 'qr', assembledBase64 });
        setStatus('needs_passphrase');
      } else {
        setErrorMsg(msg);
        if (encrypted) setStatus('needs_passphrase');
        else setStatus('error');
      }
    }
  };

  const handleImportParchmentText = async (rawText: string, passphrase?: string) => {
    setErrorMsg(null);
    const meta = inspectParchmentBundle(rawText);
    if (!meta.valid) {
      setErrorMsg('This file is not a valid .parchment note bundle.');
      setStatus('error');
      return;
    }
    if (meta.encrypted && !passphrase) {
      setPendingDecrypt({ kind: 'file', rawText });
      setStatus('needs_passphrase');
      return;
    }
    try {
      const payload = await parseParchmentBundle(rawText, passphrase);
      await saveImportedNote(payload);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      if (meta.encrypted) setStatus('needs_passphrase');
      else setStatus('error');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await handleImportParchmentText(text);
    } catch {
      setErrorMsg('Could not read the selected file.');
      setStatus('error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDecryptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingDecrypt || !decryptPassphrase.trim()) return;
    if (pendingDecrypt.kind === 'qr') {
      await handleFinishAirGapQr(pendingDecrypt.assembledBase64, true, decryptPassphrase.trim());
    } else {
      await handleImportParchmentText(pendingDecrypt.rawText, decryptPassphrase.trim());
    }
  };

  // ---- Connect to Live Wi-Fi Host OR decode pasted Air-Gap Transfer Code ----
  const handleConnect = async (rawInput: string) => {
    setErrorMsg(null);
    const trimmed = rawInput.trim();
    if (!trimmed) return;

    // 1. Check if user pasted a 1-line or multi-line Offline Air-Gap QR Transfer Code (PARCH1:... / PARCH1E:...)
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length > 0 && lines.every((l) => isAirGapQrFrame(l))) {
      qrAccumRef.current.reset();
      let lastRes = null;
      for (const line of lines) {
        lastRes = qrAccumRef.current.addFrame(line);
      }
      if (lastRes && lastRes.complete && lastRes.assembledBase64) {
        await handleFinishAirGapQr(lastRes.assembledBase64, lastRes.encrypted);
      } else if (lastRes) {
        setQrProgress({ received: lastRes.received, total: lastRes.total });
        setErrorMsg(`Received ${lastRes.received} of ${lastRes.total} frames. Please paste all frames together.`);
        setStatus('error');
      } else {
        setErrorMsg('Invalid offline transfer code.');
        setStatus('error');
      }
      return;
    }

    // 2. Live Local Wi-Fi WebSocket Join
    setStatus('connecting');

    try {
      const wsUrl = resolveCodeToUrl(trimmed);
      if (!wsUrl) {
        const isSixDigitPin = /^\d{3}-?\d{3}$/.test(trimmed);
        throw new Error(
          isSixDigitPin
            ? 'A 6-digit Session ID cannot locate a Wi-Fi host on its own. Scan the host QR code or paste the full ws:// address shown on Desktop.'
            : 'Please scan the QR code or paste either a ws:// host address (e.g. ws://192.168.1.5:48921?token=...) or a PARCH1:... offline transfer code.'
        );
      }

      const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
      const isTauri = typeof window !== 'undefined' && Boolean((window as any).__TAURI_INTERNALS__ || (window as any).__TAURI__);
      const isCapacitor = typeof window !== 'undefined' && Boolean((window as any).Capacitor?.isNativePlatform?.());

      if (isHttps && !isTauri && !isCapacitor && wsUrl.startsWith('ws://')) {
        throw new Error(
          'HTTPS web browsers block local ws:// Wi-Fi connections. Instead, scan the host\'s "iPad / Browser Follow" QR code, or use Offline QR / .parchment File Transfer!'
        );
      }

      // CRITICAL DATA-SAFETY & UX FIX:
      // Connect to a fresh temporary Y.Doc and await REAL host approval BEFORE creating any note!
      // Eliminates orphan "Shared Note" spam and fake green "Connected!" banners on dead/denied servers.
      const tempDoc = new Y.Doc();

      const approval = await joinLocalServer(
        tempDoc,
        wsUrl,
        deviceName,
        mode,
        () => {
          setStatus('waiting_approval');
          setLocalSyncStatus('waiting_approval');
        }
      );

      // Host genuinely approved! Ensure workspace exists, then create the note with the host's REAL title & adopt the live Y.Doc!
      await ensureStudyspaceForReceive();
      const { createNote, setCurrentNote } = useNoteStore.getState();
      const { YjsService } = await import('@/lib/sync/YjsService');

      const finalTitle = approval.noteTitle || 'Shared Note';
      const note = await createNote(null, finalTitle);
      if (!note) {
        await stopLocalSync();
        throw new Error('Connected to host, but could not create local note container.');
      }

      YjsService.adoptDoc(note.id, tempDoc);

      // CRITICAL FIX for Local Folder Mode Guests: sets isLocalSyncActive = true & records guest mode ('editor' | 'follower')!
      setLocalSyncGuestSession({
        wsUrl,
        noteId: note.id,
        noteTitle: finalTitle,
        mode: approval.mode,
      });

      setCurrentNote(note);
      setReceivedTitle(finalTitle);

      onStatusChange((s, reason) => {
        if (s === 'connected') {
          setLocalSyncStatus('connected');
        } else if (s === 'kicked' || s === 'denied') {
          clearLocalSyncSession();
          setErrorMsg(reason || 'Disconnected by host.');
          setStatus('error');
        } else if (s === 'disconnected') {
          setLocalSyncStatus('disconnected');
        }
      });

      setStatus('connected');
      showToast(
        approval.mode === 'follower'
          ? `Following "${finalTitle}" (Read-Only)`
          : `Connected to "${finalTitle}" for live co-editing!`,
        'success'
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      setStatus('error');
      setLocalSyncStatus('idle');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    handleConnect(manualInput);
  };

  const handleDisconnect = async () => {
    await stopLocalSync();
    clearLocalSyncSession();
    setStatus('idle');
    onCloseAll();
  };

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      data-testid="join-note-modal"
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4"
      onClick={onCloseAll}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative bg-dark-surface border border-dark-border rounded-2xl shadow-2xl w-full max-w-[460px] max-h-[92vh] overflow-y-auto p-5 sm:p-6 flex flex-col gap-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {onBack && status !== 'connected' && status !== 'imported' && (
              <button
                type="button"
                onClick={onBack}
                className="text-white/50 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Back to Share menu"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="text-white font-semibold text-lg leading-tight">Receive / Join Note</h2>
              <p className="text-white/50 text-xs mt-0.5">
                Scan QR, paste code, or import a .parchment file
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="join-modal-close-btn"
            onClick={onCloseAll}
            className="text-white/50 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Passphrase Unlock Prompt (for encrypted Offline QR or encrypted .parchment file) */}
        {status === 'needs_passphrase' && pendingDecrypt && (
          <form onSubmit={handleDecryptSubmit} className="flex flex-col gap-3 bg-white/5 border border-white/15 rounded-xl p-4">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              <Lock size={16} />
              <span>Encrypted Note — Passphrase Required</span>
            </div>
            <p className="text-white/60 text-xs leading-relaxed">
              Enter the passphrase shared by the sender to unlock and import this note inside Parchments.
            </p>
            <input
              type="password"
              data-testid="join-decrypt-passphrase-input"
              value={decryptPassphrase}
              onChange={(e) => setDecryptPassphrase(e.target.value)}
              placeholder="Enter passphrase…"
              autoFocus
              className="w-full bg-black/30 border border-white/15 text-white rounded-xl px-3.5 py-2.5 text-sm placeholder:text-white/30 focus:outline-none focus:border-amber-400"
            />
            {errorMsg && (
              <p className="text-red-400 text-xs">{errorMsg}</p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingDecrypt(null);
                  setDecryptPassphrase('');
                  setErrorMsg(null);
                  setStatus('idle');
                }}
                className="flex-1 py-2.5 bg-white/10 hover:bg-white/15 text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="join-decrypt-submit-btn"
                disabled={!decryptPassphrase.trim()}
                className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-[#121212] text-xs font-black rounded-xl cursor-pointer"
              >
                Unlock &amp; Import
              </button>
            </div>
          </form>
        )}

        {/* Active Input Controls */}
        {status !== 'connected' && status !== 'imported' && status !== 'needs_passphrase' && (
          <>
            {/* Live Wi-Fi Join Mode Selector (shown when scanning/pasting live Wi-Fi sessions) */}
            {tab !== 'file' && (
              <div className="flex flex-col gap-1.5">
                <p className="text-white/50 text-[11px] font-semibold uppercase tracking-wider">
                  Live Wi-Fi Role (ignored for offline QR)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    data-testid="join-mode-editor-btn"
                    onClick={() => setMode('editor')}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors border cursor-pointer ${
                      mode === 'editor'
                        ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                        : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                    }`}
                  >
                    Co-Editor
                  </button>
                  <button
                    type="button"
                    data-testid="join-mode-follower-btn"
                    onClick={() => setMode('follower')}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors border cursor-pointer ${
                      mode === 'follower'
                        ? 'bg-purple-700 border-purple-600 text-white shadow-sm'
                        : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                    }`}
                  >
                    Presentation Follower
                  </button>
                </div>
                {mode === 'follower' && (
                  <p className="text-purple-200/70 text-[11px]">
                    Strict read-only live view — ideal for pulpits, tablets, and Bible study attendees.
                  </p>
                )}
              </div>
            )}

            {/* 3 Input Tabs */}
            <div className="flex gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                data-testid="join-tab-qr"
                onClick={() => handleTabSwitch('qr')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  tab === 'qr' ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white/80'
                }`}
              >
                <QrCode size={13} /> Scan QR
              </button>
              <button
                type="button"
                data-testid="join-tab-code"
                onClick={() => handleTabSwitch('code')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  tab === 'code' ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white/80'
                }`}
              >
                <Keyboard size={13} /> Paste Code
              </button>
              <button
                type="button"
                data-testid="join-tab-file"
                onClick={() => handleTabSwitch('file')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                  tab === 'file' ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white/80'
                }`}
              >
                <FileUp size={13} /> Import File
              </button>
            </div>

            {/* Tab 1: QR Camera Scanner */}
            <div className={tab === 'qr' ? 'flex flex-col items-center gap-3' : 'hidden'}>
              {cameras.length > 1 && (
                <div className="w-full flex items-center justify-between gap-2 px-1">
                  <label className="text-white/60 text-xs font-semibold flex items-center gap-1.5 shrink-0">
                    <Camera size={14} className="text-indigo-400" />
                    <span>Camera ({cameras.length})</span>
                  </label>
                  <select
                    value={selectedCameraId}
                    onChange={(e) => {
                      const newId = e.target.value;
                      safeStopScanner(scannerRef.current);
                      setSelectedCameraId(newId);
                      setManualCameraId(newId);
                    }}
                    className="bg-white/10 text-white text-xs rounded-xl px-2.5 py-1.5 border border-white/15 focus:outline-none focus:border-indigo-400 truncate max-w-[220px]"
                  >
                    {cameras.map((c, idx) => (
                      <option key={c.id} value={c.id} className="bg-[#1e1e2e] text-white">
                        {c.label || `Camera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div
                id={QR_SCANNER_ID}
                className="w-full rounded-xl overflow-hidden bg-black"
                style={{ minHeight: 240 }}
              />

              {qrProgress && qrProgress.total > 1 && (
                <div className="w-full bg-emerald-500/15 border border-emerald-500/35 rounded-xl p-3 space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-emerald-300">
                    <span>Receiving Offline QR Stream…</span>
                    <span>{qrProgress.received} / {qrProgress.total} frames</span>
                  </div>
                  <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 transition-all"
                      style={{ width: `${Math.round((qrProgress.received / qrProgress.total) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              {status === 'scanning' && !qrProgress && (
                <p className="text-white/45 text-xs text-center">
                  Point your camera at a Live Wi-Fi QR or Offline Air-Gap QR code
                </p>
              )}

              {status === 'error' && (
                <div className="flex flex-col items-center gap-2 w-full bg-red-500/10 border border-red-500/25 rounded-xl p-3">
                  <p className="text-red-300 text-xs text-center">{errorMsg}</p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('code')}
                      className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Paste Code Instead
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('file')}
                      className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg cursor-pointer"
                    >
                      Import .parchment File
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Tab 2: Paste Code / Live Wi-Fi Address */}
            {tab === 'code' && (
              <form onSubmit={handleManualSubmit} className="flex flex-col gap-3">
                <textarea
                  data-testid="join-manual-code-input"
                  rows={3}
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Paste ws://192.168.1.5:48921?token=… OR an offline PARCH1:… transfer code"
                  className="w-full bg-white/5 border border-white/15 text-white rounded-xl px-3.5 py-2.5 text-xs font-mono placeholder:text-white/25 focus:outline-none focus:border-indigo-400 resize-none"
                />

                {status === 'error' && errorMsg && (
                  <div
                    data-testid="join-error-banner"
                    className="flex items-start gap-2 bg-red-500/15 border border-red-500/35 text-red-200 rounded-xl p-3 text-xs leading-relaxed"
                  >
                    <AlertCircle size={15} className="shrink-0 mt-0.5 text-red-400" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  data-testid="join-connect-submit-btn"
                  disabled={!manualInput.trim() || status === 'connecting' || status === 'waiting_approval'}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-sm font-bold rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {status === 'connecting' ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Connecting to host…</span>
                    </>
                  ) : status === 'waiting_approval' ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Waiting for host to tap Allow…</span>
                    </>
                  ) : (
                    <span>Connect / Import Note</span>
                  )}
                </button>
              </form>
            )}

            {/* Tab 3: Import Portable `.parchment` File */}
            {tab === 'file' && (
              <div className="flex flex-col gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".parchment,.json"
                  data-testid="join-file-input"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  data-testid="join-choose-file-btn"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-8 px-4 border-2 border-dashed border-white/20 hover:border-amber-400/70 bg-white/5 hover:bg-white/10 rounded-2xl flex flex-col items-center justify-center gap-2.5 text-center transition-all cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-300 flex items-center justify-center">
                    <FileUp size={22} />
                  </div>
                  <div>
                    <p className="text-white font-bold text-sm">Choose a .parchment Note File</p>
                    <p className="text-white/50 text-xs mt-1">
                      Supports plain &amp; AES-256-GCM passphrase-locked bundles
                    </p>
                  </div>
                </button>
                {status === 'error' && errorMsg && (
                  <p data-testid="join-file-error" className="text-red-400 text-xs text-center">
                    {errorMsg}
                  </p>
                )}
              </div>
            )}

            {/* Live Waiting-for-Host banner (when triggered from QR scanner) */}
            {(status === 'connecting' || status === 'waiting_approval') && tab === 'qr' && (
              <div
                data-testid="join-waiting-approval"
                className="flex items-center justify-center gap-2 bg-indigo-500/15 border border-indigo-500/35 text-indigo-200 rounded-xl p-3 text-xs font-semibold"
              >
                <Loader2 size={15} className="animate-spin shrink-0" />
                <span>
                  {status === 'waiting_approval'
                    ? 'Connected! Waiting for the host to tap Allow…'
                    : 'Connecting to host…'}
                </span>
              </div>
            )}
          </>
        )}

        {/* Truthful Success State (ONLY shown after real host approval OR offline note import!) */}
        {(status === 'connected' || status === 'imported') && (
          <div data-testid="join-success-state" className="flex flex-col items-center gap-4 py-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Check size={24} />
            </div>
            <div className="text-center space-y-1">
              <p className="text-white font-bold text-base">
                {status === 'imported' ? 'Note Received!' : 'Connected Live!'}
              </p>
              <p className="text-amber-300 text-xs font-semibold">{receivedTitle}</p>
              <p className="text-white/50 text-xs mt-1">
                {status === 'imported'
                  ? 'Saved cleanly as a new editable note in your workspace.'
                  : mode === 'editor'
                    ? 'Live co-editing is active. Use the top bar anytime to leave.'
                    : 'Presentation Follower mode is active (strict read-only).'}
              </p>
            </div>
            <div className="flex gap-2 w-full">
              <button
                type="button"
                data-testid="join-open-note-btn"
                onClick={onCloseAll}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold rounded-xl transition-colors cursor-pointer"
              >
                Open Note
              </button>
              {status === 'connected' && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="py-2.5 px-4 bg-red-800/45 hover:bg-red-700/60 border border-red-500/35 text-red-200 text-sm font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  Leave
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Resolve a pasted Wi-Fi host address (`ws://...`, `IP:port?token=...`, or host viewer `http://IP:port/#token=...`) */
function resolveCodeToUrl(code: string): string | null {
  const clean = code.trim();
  if (clean.startsWith('ws://') || clean.startsWith('wss://')) {
    try {
      new URL(clean);
      return clean;
    } catch {
      return null;
    }
  }
  // Support pasting the host's LAN Browser Reader URL (http://192.168.x.x:48921/#token=...) seamlessly!
  if (clean.startsWith('http://')) {
    try {
      const u = new URL(clean);
      const hashParams = new URLSearchParams(u.hash.replace(/^#/, ''));
      const token = hashParams.get('token') || u.searchParams.get('token');
      if (token) {
        return `ws://${u.host}?token=${encodeURIComponent(token)}`;
      }
    } catch {
      return null;
    }
  }
  if (/^\d{1,3}(\.\d{1,3}){3}:\d+/.test(clean) || /^localhost:\d+/.test(clean)) {
    return `ws://${clean}`;
  }
  return null;
}
