/**
 * 100% In-App, Zero-Third-Party Note Transfer Service
 *
 * Supports two completely self-contained offline transfer mechanisms across
 * Desktop, Tablet, Phone, and Web PWA — with ZERO cloud servers or external apps:
 *
 * 1. Instant Air-Gap QR Transfer (Static single QR for concise notes, or smooth
 *    animated multi-frame chunked QR stream for long sermons; order-independent
 *    reassembly with per-frame CRC integrity + optional AES-256-GCM passphrase lock).
 *
 * 2. Portable Encrypted `.parchment` Note File Bundle (Zlib-compressed + optional
 *    PBKDF2/AES-256-GCM encryption + DOMPurify HTML sanitization on import).
 */
import { zlibSync, unzlibSync, strToU8, strFromU8 } from 'fflate';
import DOMPurify from 'dompurify';

export interface TransferNotePayload {
    v: 1;
    title: string;
    content: string;
    tags?: string[];
    createdAt?: number;
}

export interface ParchmentBundleFile {
    format: 'parchments-note-bundle';
    version: 1;
    encrypted: boolean;
    /** Optional non-sensitive preview title when unencrypted */
    titleHint?: string;
    salt?: string;
    iv?: string;
    checksum: string;
    payload: string;
}

export interface DecodedQrFrame {
    transferId: string;
    encrypted: boolean;
    index: number; // 1-based
    total: number;
    chunk: string;
}

export interface QrAccumulatorStatus {
    transferId: string;
    encrypted: boolean;
    received: number;
    total: number;
    complete: boolean;
    /** Reassembled payload string once complete === true */
    assembledBase64?: string;
}

const QR_PREFIX_PLAIN = 'PARCH1:';
const QR_PREFIX_ENC = 'PARCH1E:';
// ~380 chars per QR frame keeps QR density crisp and instantly scannable even on older phone cameras
const DEFAULT_QR_CHUNK_SIZE = 380;

// ---------------------------------------------------------------------------
// Base64URL & Checksum Helpers
// ---------------------------------------------------------------------------

function bytesToBase64Url(bytes: Uint8Array): string {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
}

/** Fast deterministic 32-bit FNV-1a hex checksum for integrity verification (works in all contexts) */
function fnv1aHex(data: Uint8Array | string): string {
    const bytes = typeof data === 'string' ? strToU8(data) : data;
    let hash = 0x811c9dc5;
    for (let i = 0; i < bytes.length; i++) {
        hash ^= bytes[i];
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
}

function shortId(): string {
    const arr = new Uint8Array(3);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        crypto.getRandomValues(arr);
    } else {
        for (let i = 0; i < 3; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---------------------------------------------------------------------------
// AES-256-GCM Passphrase Encryption (PBKDF2-SHA256)
// ---------------------------------------------------------------------------

export function isWebCryptoAvailable(): boolean {
    return typeof window !== 'undefined' && Boolean(window.crypto?.subtle);
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
    if (!isWebCryptoAvailable()) {
        throw new Error('Passphrase encryption requires a secure browser context (HTTPS, Desktop, or Mobile app).');
    }
    const baseKey = await window.crypto.subtle.importKey(
        'raw',
        strToU8(passphrase) as BufferSource,
        'PBKDF2',
        false,
        ['deriveKey']
    );
    return window.crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: salt as BufferSource,
            iterations: 120_000,
            hash: 'SHA-256',
        },
        baseKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
}

async function encryptBytes(plain: Uint8Array, passphrase: string): Promise<{ salt: Uint8Array; iv: Uint8Array; cipher: Uint8Array }> {
    const salt = window.crypto.getRandomValues(new Uint8Array(16));
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(passphrase, salt);
    const cipherBuf = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, plain as BufferSource);
    return { salt, iv, cipher: new Uint8Array(cipherBuf) };
}

async function decryptBytes(cipher: Uint8Array, salt: Uint8Array, iv: Uint8Array, passphrase: string): Promise<Uint8Array> {
    const key = await deriveAesKey(passphrase, salt);
    try {
        const plainBuf = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, cipher as BufferSource);
        return new Uint8Array(plainBuf);
    } catch {
        throw new Error('Incorrect passphrase or corrupted note bundle.');
    }
}

// ---------------------------------------------------------------------------
// Sanitization (prevents XSS / javascript: URI injection on received notes)
// ---------------------------------------------------------------------------

export function sanitizeReceivedNote(raw: TransferNotePayload): TransferNotePayload {
    const cleanTitle = String(raw.title || 'Shared Note').replace(/[\r\n<>]/g, '').trim().slice(0, 180) || 'Shared Note';
    const cleanHtml = DOMPurify.sanitize(String(raw.content || ''), {
        ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|data:image\/(?:png|jpeg|jpg|webp|gif))|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i,
        FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'style'],
        FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover'],
    });
    const cleanTags = Array.isArray(raw.tags)
        ? raw.tags.map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 20)
        : [];
    return {
        v: 1,
        title: cleanTitle,
        content: cleanHtml,
        tags: cleanTags,
        createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    };
}

// ---------------------------------------------------------------------------
// 1. Air-Gap QR Transfer Encoder & Multi-Frame Reassembler
// ---------------------------------------------------------------------------

/**
 * Encodes a note into 1 (static) or N (animated stream) self-contained QR frame strings.
 * Strips large inline base64 images if they exceed reasonable optical QR limits (>60KB)
 * while preserving 100% of text, formatting, headings, blockquotes, and Scripture links.
 */
export async function encodeNoteToQrFrames(
    note: { title: string; content: string; tags?: string[]; createdAt?: number },
    passphrase?: string,
    chunkSize = DEFAULT_QR_CHUNK_SIZE
): Promise<{ frames: string[]; compressedBytes: number; strippedLargeMedia: boolean }> {
    let content = note.content || '';
    let strippedLargeMedia = false;

    // Strip huge embedded base64 data URIs (>20 KB) so QR streams remain fast (2-6 seconds)
    const stripped = content.replace(/<img[^>]+src="data:image\/[^"]{20000,}"[^>]*>/gi, () => {
        strippedLargeMedia = true;
        return '<p><em>[Large embedded image omitted from optical QR transfer — use .parchment file for full media]</em></p>';
    });
    content = stripped;

    const payloadObj: TransferNotePayload = {
        v: 1,
        title: note.title || 'Untitled Note',
        content,
        tags: note.tags || [],
        createdAt: note.createdAt || Date.now(),
    };

    const compressed = zlibSync(strToU8(JSON.stringify(payloadObj)), { level: 9 });
    let wireBytes: Uint8Array;
    let prefix = QR_PREFIX_PLAIN;

    if (passphrase && passphrase.trim().length > 0) {
        const { salt, iv, cipher } = await encryptBytes(compressed, passphrase.trim());
        // Pack: [16-byte salt][12-byte iv][ciphertext]
        wireBytes = new Uint8Array(16 + 12 + cipher.length);
        wireBytes.set(salt, 0);
        wireBytes.set(iv, 16);
        wireBytes.set(cipher, 28);
        prefix = QR_PREFIX_ENC;
    } else {
        wireBytes = compressed;
    }

    const b64 = bytesToBase64Url(wireBytes);
    const tid = shortId();
    const total = Math.max(1, Math.ceil(b64.length / chunkSize));
    const frames: string[] = [];

    for (let i = 0; i < total; i++) {
        const chunk = b64.slice(i * chunkSize, (i + 1) * chunkSize);
        const crc = fnv1aHex(`${tid}:${i + 1}/${total}:${chunk}`).slice(0, 4);
        frames.push(`${prefix}${tid}:${i + 1}/${total}:${crc}:${chunk}`);
    }

    return { frames, compressedBytes: wireBytes.length, strippedLargeMedia };
}

/** Detect whether a scanned QR code or pasted code is an Air-Gap Parchments note frame */
export function isAirGapQrFrame(text: string): boolean {
    const trimmed = (text || '').trim();
    return trimmed.startsWith(QR_PREFIX_PLAIN) || trimmed.startsWith(QR_PREFIX_ENC);
}

/** Parse and integrity-check a single Air-Gap QR frame string */
export function parseAirGapQrFrame(rawText: string): DecodedQrFrame | null {
    const trimmed = (rawText || '').trim();
    let encrypted = false;
    let body = '';
    if (trimmed.startsWith(QR_PREFIX_ENC)) {
        encrypted = true;
        body = trimmed.slice(QR_PREFIX_ENC.length);
    } else if (trimmed.startsWith(QR_PREFIX_PLAIN)) {
        body = trimmed.slice(QR_PREFIX_PLAIN.length);
    } else {
        return null;
    }

    const firstColon = body.indexOf(':');
    const secondColon = body.indexOf(':', firstColon + 1);
    const thirdColon = body.indexOf(':', secondColon + 1);
    if (firstColon < 1 || secondColon < 0 || thirdColon < 0) return null;

    const transferId = body.slice(0, firstColon);
    const frac = body.slice(firstColon + 1, secondColon);
    const crc = body.slice(secondColon + 1, thirdColon);
    const chunk = body.slice(thirdColon + 1);

    const [idxStr, totalStr] = frac.split('/');
    const index = parseInt(idxStr, 10);
    const total = parseInt(totalStr, 10);
    if (!Number.isFinite(index) || !Number.isFinite(total) || index < 1 || total < 1 || index > total) {
        return null;
    }

    const expectedCrc = fnv1aHex(`${transferId}:${index}/${total}:${chunk}`).slice(0, 4);
    if (crc !== expectedCrc) return null;

    return { transferId, encrypted, index, total, chunk };
}

/** Stateful order-independent reassembler for multi-frame animated Air-Gap QR transfers */
export class AirGapQrAccumulator {
    private transferId: string | null = null;
    private encrypted = false;
    private total = 0;
    private chunks = new Map<number, string>();

    reset() {
        this.transferId = null;
        this.encrypted = false;
        this.total = 0;
        this.chunks.clear();
    }

    addFrame(rawText: string): QrAccumulatorStatus | null {
        const parsed = parseAirGapQrFrame(rawText);
        if (!parsed) return null;

        // If a brand-new transfer starts, reset cleanly
        if (this.transferId && this.transferId !== parsed.transferId) {
            this.reset();
        }

        this.transferId = parsed.transferId;
        this.encrypted = parsed.encrypted;
        this.total = parsed.total;
        this.chunks.set(parsed.index, parsed.chunk);

        const complete = this.chunks.size === this.total;
        let assembledBase64: string | undefined;
        if (complete) {
            const ordered: string[] = [];
            for (let i = 1; i <= this.total; i++) {
                ordered.push(this.chunks.get(i) || '');
            }
            assembledBase64 = ordered.join('');
        }

        return {
            transferId: this.transferId,
            encrypted: this.encrypted,
            received: this.chunks.size,
            total: this.total,
            complete,
            assembledBase64,
        };
    }
}

/** Decode & sanitize a completed Air-Gap QR payload (supplying passphrase if encrypted) */
export async function decodeAssembledAirGapPayload(
    assembledBase64: string,
    encrypted: boolean,
    passphrase?: string
): Promise<TransferNotePayload> {
    const wireBytes = base64UrlToBytes(assembledBase64);
    let compressed: Uint8Array;

    if (encrypted) {
        if (!passphrase || !passphrase.trim()) {
            throw new Error('PASSPHRASE_REQUIRED');
        }
        if (wireBytes.length <= 28) {
            throw new Error('Corrupted encrypted QR payload.');
        }
        const salt = wireBytes.subarray(0, 16);
        const iv = wireBytes.subarray(16, 28);
        const cipher = wireBytes.subarray(28);
        compressed = await decryptBytes(cipher, salt, iv, passphrase.trim());
    } else {
        compressed = wireBytes;
    }

    let jsonStr: string;
    try {
        jsonStr = strFromU8(unzlibSync(compressed));
    } catch {
        throw new Error('Failed to decompress received QR note. Please try scanning again.');
    }

    const parsed = JSON.parse(jsonStr) as TransferNotePayload;
    return sanitizeReceivedNote(parsed);
}

// ---------------------------------------------------------------------------
// 2. Portable `.parchment` Note File Bundle (Zero Third-Party!)
// ---------------------------------------------------------------------------

export async function createParchmentBundle(
    note: { title: string; content: string; tags?: string[]; createdAt?: number },
    passphrase?: string
): Promise<string> {
    const payloadObj: TransferNotePayload = {
        v: 1,
        title: note.title || 'Untitled Note',
        content: note.content || '',
        tags: note.tags || [],
        createdAt: note.createdAt || Date.now(),
    };

    const compressed = zlibSync(strToU8(JSON.stringify(payloadObj)), { level: 9 });
    const checksum = fnv1aHex(compressed);

    if (passphrase && passphrase.trim().length > 0) {
        const { salt, iv, cipher } = await encryptBytes(compressed, passphrase.trim());
        const bundle: ParchmentBundleFile = {
            format: 'parchments-note-bundle',
            version: 1,
            encrypted: true,
            salt: bytesToBase64Url(salt),
            iv: bytesToBase64Url(iv),
            checksum,
            payload: bytesToBase64Url(cipher),
        };
        return JSON.stringify(bundle, null, 2);
    }

    const bundle: ParchmentBundleFile = {
        format: 'parchments-note-bundle',
        version: 1,
        encrypted: false,
        titleHint: note.title || 'Untitled Note',
        checksum,
        payload: bytesToBase64Url(compressed),
    };
    return JSON.stringify(bundle, null, 2);
}

export function inspectParchmentBundle(rawText: string): { valid: boolean; encrypted: boolean; titleHint?: string } {
    try {
        const parsed = JSON.parse(rawText) as Partial<ParchmentBundleFile>;
        if (parsed.format !== 'parchments-note-bundle' || parsed.version !== 1 || typeof parsed.payload !== 'string') {
            return { valid: false, encrypted: false };
        }
        return {
            valid: true,
            encrypted: Boolean(parsed.encrypted),
            titleHint: parsed.titleHint,
        };
    } catch {
        return { valid: false, encrypted: false };
    }
}

export async function parseParchmentBundle(rawText: string, passphrase?: string): Promise<TransferNotePayload> {
    let bundle: ParchmentBundleFile;
    try {
        bundle = JSON.parse(rawText) as ParchmentBundleFile;
    } catch {
        throw new Error('This file is not a valid .parchment note bundle.');
    }

    if (bundle.format !== 'parchments-note-bundle' || bundle.version !== 1 || !bundle.payload) {
        throw new Error('Unsupported or invalid .parchment bundle format.');
    }

    let compressed: Uint8Array;
    if (bundle.encrypted) {
        if (!passphrase || !passphrase.trim()) {
            throw new Error('PASSPHRASE_REQUIRED');
        }
        if (!bundle.salt || !bundle.iv) {
            throw new Error('Corrupted encrypted bundle (missing salt/IV).');
        }
        compressed = await decryptBytes(
            base64UrlToBytes(bundle.payload),
            base64UrlToBytes(bundle.salt),
            base64UrlToBytes(bundle.iv),
            passphrase.trim()
        );
    } else {
        compressed = base64UrlToBytes(bundle.payload);
    }

    const actualChecksum = fnv1aHex(compressed);
    if (bundle.checksum && actualChecksum !== bundle.checksum) {
        throw new Error('Bundle integrity check failed — the file may be corrupted or modified.');
    }

    const parsed = JSON.parse(strFromU8(unzlibSync(compressed))) as TransferNotePayload;
    return sanitizeReceivedNote(parsed);
}
