/**
 * AirGapTransferModal — 100% Zero-Wi-Fi, Zero-Third-Party Note Sharing across ALL devices
 * (Desktop, Tablet, Phone, and Web PWA).
 *
 * - Tab 1: Instant Air-Gap QR Transfer (Single QR for short/medium notes, smooth animated
 *   multi-frame QR stream for full sermons + Copy Transfer Code fallback)
 * - Tab 2: Encrypted Portable `.parchment` Note File + Quick Copy Plain Text
 */
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
    X,
    ArrowLeft,
    QrCode,
    FileDown,
    Lock,
    Unlock,
    Copy,
    Check,
    Play,
    Pause,
    ShieldCheck,
    Eye,
    EyeOff,
    Share2,
} from 'lucide-react';
import {
    encodeNoteToQrFrames,
    createParchmentBundle,
    isWebCryptoAvailable,
} from '@/lib/sync/noteTransferService';
import { saveExportedFile } from '@/lib/bridge/exportBridge';
import { useUIStore } from '@/stores/uiStore';

interface AirGapTransferModalProps {
    isOpen: boolean;
    onBack: () => void;
    onCloseAll: () => void;
    note: {
        id: string;
        title: string;
        content: string;
        tags?: string[];
        createdAt?: number;
    };
}

export const AirGapTransferModal: React.FC<AirGapTransferModalProps> = ({
    isOpen,
    onBack,
    onCloseAll,
    note,
}) => {
    const [tab, setTab] = useState<'qr' | 'file'>('qr');
    const [usePassphrase, setUsePassphrase] = useState(false);
    const [passphrase, setPassphrase] = useState('');
    const [showPass, setShowPass] = useState(false);

    const [frames, setFrames] = useState<string[]>([]);
    const [compressedBytes, setCompressedBytes] = useState(0);
    const [strippedMedia, setStrippedMedia] = useState(false);
    const [frameIdx, setFrameIdx] = useState(0);
    const [isPlaying, setIsPlaying] = useState(true);
    const [slowMode, setSlowMode] = useState(false);
    const [encodingError, setEncodingError] = useState<string | null>(null);
    const [copiedCode, setCopiedCode] = useState(false);
    const [copiedPlain, setCopiedPlain] = useState(false);
    const [exportingFile, setExportingFile] = useState(false);

    const { showToast } = useUIStore();
    const canEncrypt = isWebCryptoAvailable();

    // Encode note into 1 (static) or N (animated) Air-Gap QR frames whenever note or passphrase changes
    useEffect(() => {
        if (!isOpen) return;
        let cancelled = false;

        const run = async () => {
            try {
                setEncodingError(null);
                const secret = usePassphrase && passphrase.trim() ? passphrase.trim() : undefined;
                const res = await encodeNoteToQrFrames(note, secret);
                if (cancelled) return;
                setFrames(res.frames);
                setCompressedBytes(res.compressedBytes);
                setStrippedMedia(res.strippedLargeMedia);
                setFrameIdx(0);
            } catch (err) {
                if (!cancelled) {
                    setEncodingError(err instanceof Error ? err.message : String(err));
                    setFrames([]);
                }
            }
        };

        const timer = setTimeout(run, usePassphrase ? 220 : 0);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [isOpen, note.id, note.title, note.content, usePassphrase, passphrase]);

    // Cycle animated QR frames smoothly for multi-frame sermons
    useEffect(() => {
        if (!isOpen || tab !== 'qr' || frames.length <= 1 || !isPlaying) return;
        const interval = setInterval(() => {
            setFrameIdx((prev) => (prev + 1) % frames.length);
        }, slowMode ? 750 : 380);
        return () => clearInterval(interval);
    }, [isOpen, tab, frames.length, isPlaying, slowMode]);

    if (!isOpen || typeof document === 'undefined') return null;

    const activeFrame = frames[frameIdx] || '';

    const handleCopyTransferCode = async () => {
        if (frames.length === 0) return;
        try {
            await navigator.clipboard.writeText(frames.join('\n'));
            setCopiedCode(true);
            showToast('Copied offline transfer code! Paste it into Receive Note on the other device.', 'success');
            setTimeout(() => setCopiedCode(false), 2000);
        } catch {
            showToast('Clipboard copy failed.', 'error');
        }
    };

    const handleExportBundle = async () => {
        setExportingFile(true);
        try {
            const secret = usePassphrase && passphrase.trim() ? passphrase.trim() : undefined;
            const json = await createParchmentBundle(note, secret);
            const safeName = (note.title || 'parchments-note').replace(/[<>:"/\\|?*]+/g, '').trim() || 'parchments-note';
            const filename = `${safeName}.parchment`;
            const saved = await saveExportedFile(filename, json, 'application/json', {
                defaultPath: filename,
                filters: [{ name: 'Parchments Note Bundle', extensions: ['parchment'] }],
            });
            if (saved) {
                showToast(
                    secret ? `Saved encrypted "${filename}"!` : `Saved "${filename}"!`,
                    'success'
                );
            }
        } catch (err) {
            showToast(err instanceof Error ? err.message : 'Failed to create .parchment bundle.', 'error');
        } finally {
            setExportingFile(false);
        }
    };

    const handleNativeShareText = async () => {
        const plain = `${note.title || 'Untitled Note'}\n\n${(note.content || '').replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim()}`;
        if (typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function') {
            try {
                await (navigator as any).share({ title: note.title || 'Parchments Note', text: plain });
                return;
            } catch {
                // User cancelled or share unsupported — fall through to copy
            }
        }
        try {
            await navigator.clipboard.writeText(plain);
            setCopiedPlain(true);
            showToast('Copied note text to clipboard!', 'success');
            setTimeout(() => setCopiedPlain(false), 2000);
        } catch {
            showToast('Could not copy text.', 'error');
        }
    };

    return createPortal(
        <div
            data-testid="airgap-transfer-modal"
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4"
            onClick={onCloseAll}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-[460px] max-h-[92vh] overflow-y-auto bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-2xl shadow-2xl p-5 flex flex-col gap-4"
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <button
                            type="button"
                            onClick={onBack}
                            className="p-1.5 rounded-lg hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary transition-colors cursor-pointer"
                            aria-label="Back to Share menu"
                        >
                            <ArrowLeft size={18} />
                        </button>
                        <div className="min-w-0">
                            <h2 className="font-bold text-base text-light-text-primary dark:text-dark-text-primary leading-tight">
                                Offline QR &amp; .parchment Transfer
                            </h2>
                            <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary truncate">
                                Sharing: <span className="font-semibold text-light-text-primary dark:text-dark-text-primary">{note.title || 'Untitled Note'}</span>
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onCloseAll}
                        className="p-1.5 rounded-lg hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary dark:text-dark-text-secondary transition-colors cursor-pointer"
                        aria-label="Close"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Privacy Badge */}
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-medium">
                    <ShieldCheck size={15} className="shrink-0" />
                    <span>100% inside Parchments · Works with zero Wi-Fi, zero internet, and zero third-party servers.</span>
                </div>

                {/* Optional AES-256-GCM Passphrase Protection */}
                {canEncrypt && (
                    <div className="p-3 rounded-xl bg-light-background dark:bg-dark-background/60 border border-light-border dark:border-dark-border space-y-2">
                        <label className="flex items-center justify-between gap-2 cursor-pointer">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-light-text-primary dark:text-dark-text-primary">
                                {usePassphrase ? <Lock size={13} className="text-primary" /> : <Unlock size={13} className="opacity-60" />}
                                <span>Lock with Passphrase (AES-256-GCM)</span>
                            </span>
                            <input
                                type="checkbox"
                                data-testid="airgap-passphrase-toggle"
                                checked={usePassphrase}
                                onChange={(e) => {
                                    setUsePassphrase(e.target.checked);
                                    if (!e.target.checked) setPassphrase('');
                                }}
                                className="accent-primary w-4 h-4 cursor-pointer"
                            />
                        </label>
                        {usePassphrase && (
                            <div className="relative">
                                <input
                                    type={showPass ? 'text' : 'password'}
                                    data-testid="airgap-passphrase-input"
                                    value={passphrase}
                                    onChange={(e) => setPassphrase(e.target.value)}
                                    placeholder="Enter a shared passphrase (e.g. romans8)…"
                                    className="w-full pr-9 pl-3 py-2 text-xs rounded-lg bg-white dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:border-primary [&::-ms-reveal]:hidden [&::-ms-clear]:hidden"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPass((p) => !p)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-text-secondary hover:text-light-text-primary"
                                    aria-label={showPass ? 'Hide passphrase' : 'Show passphrase'}
                                >
                                    {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Mode Tabs */}
                <div className="flex gap-1 p-1 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border">
                    <button
                        type="button"
                        data-testid="airgap-tab-qr"
                        onClick={() => setTab('qr')}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            tab === 'qr'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary'
                        }`}
                    >
                        <QrCode size={14} />
                        <span>Instant QR ({frames.length <= 1 ? '1 Scan' : `${frames.length} Frames`})</span>
                    </button>
                    <button
                        type="button"
                        data-testid="airgap-tab-file"
                        onClick={() => setTab('file')}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                            tab === 'file'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'text-light-text-secondary dark:text-dark-text-secondary hover:text-light-text-primary'
                        }`}
                    >
                        <FileDown size={14} />
                        <span>.parchment File</span>
                    </button>
                </div>

                {encodingError && (
                    <p className="text-xs text-red-500 bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                        {encodingError}
                    </p>
                )}

                {tab === 'qr' ? (
                    <div className="flex flex-col items-center gap-3">
                        <div className="bg-white rounded-2xl p-4 shadow-inner border border-light-border flex flex-col items-center gap-2.5 w-full">
                            {activeFrame ? (
                                <QRCodeSVG
                                    value={activeFrame}
                                    size={240}
                                    level="L"
                                    includeMargin={false}
                                />
                            ) : (
                                <div className="w-[240px] h-[240px] flex items-center justify-center text-xs text-gray-500">
                                    Preparing QR…
                                </div>
                            )}

                            {frames.length > 1 ? (
                                <div className="w-full space-y-2">
                                    <div className="flex items-center justify-between text-[11px] font-bold text-gray-700 px-1">
                                        <span>Animated QR · Frame {frameIdx + 1} / {frames.length}</span>
                                        <span>{(compressedBytes / 1024).toFixed(1)} KB</span>
                                    </div>
                                    <div className="flex items-center justify-center gap-1 flex-wrap">
                                        {frames.map((_, i) => (
                                            <span
                                                key={i}
                                                className={`h-1.5 rounded-full transition-all ${
                                                    i === frameIdx ? 'w-4 bg-amber-600' : 'w-1.5 bg-gray-300'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                    <div className="flex items-center justify-center gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setIsPlaying((p) => !p)}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 text-[11px] font-bold cursor-pointer"
                                        >
                                            {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                                            <span>{isPlaying ? 'Pause' : 'Play'}</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setSlowMode((s) => !s)}
                                            className="px-2.5 py-1 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-800 text-[11px] font-bold cursor-pointer"
                                        >
                                            Speed: {slowMode ? 'Steady' : 'Fast'}
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-[11px] text-gray-600 text-center">
                                    On the other device, open <b>Share → Receive / Join Note</b> and scan this QR code ({(compressedBytes / 1024).toFixed(1)} KB).
                                </p>
                            )}
                        </div>

                        {strippedMedia && (
                            <p className="text-[11px] text-amber-700 dark:text-amber-300 text-center">
                                Large embedded images were omitted to keep QR scanning fast. Use the <b>.parchment File</b> tab to transfer large images intact.
                            </p>
                        )}

                        <button
                            type="button"
                            data-testid="airgap-copy-code-btn"
                            onClick={handleCopyTransferCode}
                            className="w-full py-2.5 px-4 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border hover:border-primary/50 text-light-text-primary dark:text-dark-text-primary text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                            {copiedCode ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                            <span>{copiedCode ? 'Transfer Code Copied!' : 'Copy Offline Transfer Code (No Camera Needed)'}</span>
                        </button>
                    </div>
                ) : (
                    <div className="flex flex-col gap-3">
                        <div className="p-4 rounded-xl bg-light-background dark:bg-dark-background/60 border border-light-border dark:border-dark-border text-xs text-light-text-secondary dark:text-dark-text-secondary space-y-2 leading-relaxed">
                            <p>
                                Creates a compact, verified <code className="font-mono font-bold text-light-text-primary dark:text-dark-text-primary">.parchment</code> note bundle preserving all formatting, headings, tags, and embedded images.
                            </p>
                            <p>
                                {usePassphrase && passphrase.trim()
                                    ? 'Protected with AES-256-GCM encryption inside Parchments before saving — unreadable without your passphrase.'
                                    : 'Tip: Toggle "Lock with Passphrase" above before saving if sending a private counseling or sermon note.'}
                            </p>
                        </div>

                        <button
                            type="button"
                            data-testid="airgap-export-bundle-btn"
                            onClick={handleExportBundle}
                            disabled={exportingFile}
                            className="w-full py-3 px-4 rounded-xl bg-primary hover:bg-primary-hover text-[#121212] text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md shadow-primary/20 transition-all cursor-pointer disabled:opacity-50"
                        >
                            <FileDown size={15} />
                            <span>
                                {exportingFile
                                    ? 'Creating Bundle…'
                                    : usePassphrase && passphrase.trim()
                                        ? 'Save Encrypted .parchment File'
                                        : 'Save .parchment Note File'}
                            </span>
                        </button>

                        <button
                            type="button"
                            data-testid="airgap-share-text-btn"
                            onClick={handleNativeShareText}
                            className="w-full py-2.5 px-4 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border hover:border-primary/50 text-light-text-primary dark:text-dark-text-primary text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                            {copiedPlain ? <Check size={14} className="text-emerald-500" /> : <Share2 size={14} />}
                            <span>{copiedPlain ? 'Copied Note Text!' : 'Share / Copy Plain Note Text'}</span>
                        </button>
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
};
