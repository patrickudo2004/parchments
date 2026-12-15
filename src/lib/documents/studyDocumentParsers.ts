import { unzipSync, strFromU8 } from 'fflate';
import DOMPurify from 'dompurify';

export type StudyDocumentFormat =
    | 'pdf'
    | 'epub'
    | 'fb2'
    | 'pptx'
    | 'odp'
    | 'docx'
    | 'odt'
    | 'rtf'
    | 'md'
    | 'txt'
    | 'html'
    | 'csv'
    | 'xlsx'
    | 'image';

export interface StudyDocumentMeta {
    fileName: string;
    format: StudyDocumentFormat;
    localPath?: string;
    lastPage?: number;
    lastSlide?: number;
    lastChapter?: number;
    updatedAt: number;
}

export interface ParsedSlide {
    index: number; // 1-based
    title: string;
    blocks: string[];
    notes: string;
    imageUrls: string[];
}

export interface ParsedBookChapter {
    index: number; // 0-based
    id: string;
    title: string;
    html: string;
    plainText: string;
}

export interface ParsedOutlineItem {
    id: string;
    title: string;
    level: number;
}

export interface ParsedSheet {
    name: string;
    headers: string[];
    rows: string[][];
}

export interface ParsedStudyDocument {
    fileName: string;
    format: StudyDocumentFormat;
    mimeType?: string;
    localPath?: string;
    /** Raw ArrayBuffer retained for PDF rendering */
    pdfData?: Uint8Array;
    /** Slides for PPTX / ODP */
    slides?: ParsedSlide[];
    /** Book chapters for EPUB / FB2 */
    chapters?: ParsedBookChapter[];
    bookAuthor?: string;
    bookTitle?: string;
    /** Sanitized HTML for DOCX / ODT / RTF / MD / HTML / TXT */
    html?: string;
    plainText?: string;
    outline?: ParsedOutlineItem[];
    /** Structured tables for CSV / TSV / XLSX */
    sheets?: ParsedSheet[];
    /** Object URL for image files */
    imageUrl?: string;
    /** Blob object URLs created while parsing (must be revoked on close!) */
    objectUrls: string[];
}

export const STUDY_DOC_EXTENSIONS = [
    'pdf',
    'epub',
    'fb2',
    'pptx',
    'odp',
    'docx',
    'odt',
    'rtf',
    'md',
    'markdown',
    'txt',
    'html',
    'htm',
    'csv',
    'tsv',
    'xlsx',
    'jpg',
    'jpeg',
    'png',
    'webp',
    'svg',
    'gif',
    'bmp',
    'avif',
];

export const STUDY_DOC_ACCEPT = STUDY_DOC_EXTENSIONS.map((ext) => `.${ext}`).join(',');

export function detectStudyDocumentFormat(fileName: string): StudyDocumentFormat | null {
    const ext = fileName.split('.').pop()?.toLowerCase() || '';
    switch (ext) {
        case 'pdf':
            return 'pdf';
        case 'epub':
            return 'epub';
        case 'fb2':
            return 'fb2';
        case 'pptx':
            return 'pptx';
        case 'odp':
            return 'odp';
        case 'docx':
            return 'docx';
        case 'odt':
            return 'odt';
        case 'rtf':
            return 'rtf';
        case 'md':
        case 'markdown':
            return 'md';
        case 'txt':
        case 'log':
        case 'json':
        case 'xml':
            return 'txt';
        case 'html':
        case 'htm':
            return 'html';
        case 'csv':
        case 'tsv':
            return 'csv';
        case 'xlsx':
            return 'xlsx';
        case 'jpg':
        case 'jpeg':
        case 'png':
        case 'webp':
        case 'svg':
        case 'gif':
        case 'bmp':
        case 'avif':
            return 'image';
        default:
            return null;
    }
}

export function getFormatBadgeLabel(format: StudyDocumentFormat): string {
    switch (format) {
        case 'pdf': return 'PDF';
        case 'epub': return 'EPUB';
        case 'fb2': return 'FB2 Book';
        case 'pptx': return 'PowerPoint';
        case 'odp': return 'ODP Slides';
        case 'docx': return 'Word DOCX';
        case 'odt': return 'ODT Doc';
        case 'rtf': return 'RTF';
        case 'md': return 'Markdown';
        case 'txt': return 'Text';
        case 'html': return 'HTML';
        case 'csv': return 'Table';
        case 'xlsx': return 'Excel';
        case 'image': return 'Image';
    }
}

export function revokeDocumentUrls(urls: string[] | undefined): void {
    if (!urls) return;
    for (const url of urls) {
        if (url && url.startsWith('blob:')) {
            try {
                URL.revokeObjectURL(url);
            } catch {
                // ignore
            }
        }
    }
}

function guessMimeFromPath(path: string): string {
    const ext = path.split('.').pop()?.toLowerCase() || '';
    switch (ext) {
        case 'png': return 'image/png';
        case 'jpg':
        case 'jpeg': return 'image/jpeg';
        case 'webp': return 'image/webp';
        case 'gif': return 'image/gif';
        case 'svg': return 'image/svg+xml';
        case 'bmp': return 'image/bmp';
        case 'avif': return 'image/avif';
        default: return 'application/octet-stream';
    }
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function normalizeZipPath(baseDir: string, rel: string): string {
    const cleanRel = rel.split('#')[0].split('?')[0];
    const parts = (baseDir ? `${baseDir}/${cleanRel}` : cleanRel).replace(/\\/g, '/').split('/');
    const stack: string[] = [];
    for (const part of parts) {
        if (!part || part === '.') continue;
        if (part === '..') {
            stack.pop();
        } else {
            stack.push(part);
        }
    }
    return stack.join('/');
}

function getZipEntry(entries: Record<string, Uint8Array>, targetPath: string): Uint8Array | null {
    if (entries[targetPath]) return entries[targetPath];
    const lower = targetPath.toLowerCase();
    for (const key of Object.keys(entries)) {
        if (key.toLowerCase() === lower) return entries[key];
    }
    return null;
}

function safeDecodeURIComponent(value: string): string {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

function createBlobUrl(data: Uint8Array, mime: string, tracker: string[]): string {
    let bytes: Uint8Array;
    if (mime === 'image/svg+xml') {
        const rawSvg = new TextDecoder('utf-8').decode(data);
        const cleanSvg = DOMPurify.sanitize(rawSvg, {
            USE_PROFILES: { svg: true, svgFilters: true },
            FORBID_TAGS: ['script', 'foreignObject'],
        });
        bytes = new TextEncoder().encode(cleanSvg);
    } else {
        bytes = new Uint8Array(data.byteLength);
        bytes.set(data);
    }
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mime }));
    tracker.push(url);
    return url;
}

function addHeadingIdsAndExtractOutline(rawHtml: string): { html: string; outline: ParsedOutlineItem[] } {
    const doc = new DOMParser().parseFromString(`<div>${rawHtml}</div>`, 'text/html');
    const root = doc.body.firstElementChild as HTMLElement | null;
    const outline: ParsedOutlineItem[] = [];
    if (!root) return { html: rawHtml, outline };

    const headings = root.querySelectorAll('h1, h2, h3, h4');
    headings.forEach((h, idx) => {
        const text = (h.textContent || '').trim();
        if (!text) return;
        const id = `doc-sec-${idx + 1}`;
        h.setAttribute('id', id);
        outline.push({
            id,
            title: text.slice(0, 80),
            level: Number(h.tagName.slice(1)) || 2,
        });
    });

    return { html: root.innerHTML, outline };
}

function sanitizeStudyHtml(rawHtml: string): string {
    return DOMPurify.sanitize(rawHtml, {
        USE_PROFILES: { html: true },
        FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
        ADD_ATTR: ['id', 'data-doc-sec', 'colspan', 'rowspan'],
        // Explicitly allow safe `blob:` URIs so embedded EPUB images render while keeping javascript:/data:text/html blocked!
        ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix|blob):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
    });
}

// ─── 1. PowerPoint (.pptx) Presentation Slide Parser ───────────────────────────

function extractPptxParagraphs(xmlDoc: Document): string[] {
    const paragraphs: string[] = [];
    const pNodes = xmlDoc.getElementsByTagNameNS('*', 'p');
    for (let i = 0; i < pNodes.length; i++) {
        const p = pNodes[i];
        const tNodes = p.getElementsByTagNameNS('*', 't');
        let line = '';
        for (let j = 0; j < tNodes.length; j++) {
            line += tNodes[j].textContent || '';
        }
        const trimmed = line.replace(/\s+/g, ' ').trim();
        if (trimmed) paragraphs.push(trimmed);
    }
    return paragraphs;
}

export function parsePptxDocument(buffer: ArrayBuffer, fileName: string): ParsedStudyDocument {
    const entries = unzipSync(new Uint8Array(buffer));
    const parser = new DOMParser();
    const objectUrls: string[] = [];

    // Find all slide files sorted numerically: ppt/slides/slide1.xml, slide2.xml, ...
    const slideEntries = Object.keys(entries)
        .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
        .sort((a, b) => {
            const na = Number(a.match(/slide(\d+)\.xml$/i)?.[1] || 0);
            const nb = Number(b.match(/slide(\d+)\.xml$/i)?.[1] || 0);
            return na - nb;
        });

    const slides: ParsedSlide[] = slideEntries.map((slidePath, idx) => {
        const slideNum = idx + 1;
        const xmlStr = strFromU8(entries[slidePath]);
        const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');

        // Separate title placeholder if marked <p:ph type="title"|"ctrTitle"/>
        let title = '';
        const blocks: string[] = [];
        const spNodes = xmlDoc.getElementsByTagNameNS('*', 'sp');
        for (let i = 0; i < spNodes.length; i++) {
            const sp = spNodes[i];
            const ph = sp.getElementsByTagNameNS('*', 'ph')[0];
            const phType = ph?.getAttribute('type') || '';
            const pNodes = sp.getElementsByTagNameNS('*', 'p');
            const shapeLines: string[] = [];
            for (let j = 0; j < pNodes.length; j++) {
                const tNodes = pNodes[j].getElementsByTagNameNS('*', 't');
                let line = '';
                for (let k = 0; k < tNodes.length; k++) {
                    line += tNodes[k].textContent || '';
                }
                const trimmed = line.replace(/\s+/g, ' ').trim();
                if (trimmed) shapeLines.push(trimmed);
            }
            if (shapeLines.length === 0) continue;
            if (!title && (phType === 'title' || phType === 'ctrTitle')) {
                title = shapeLines.join(' ');
            } else {
                blocks.push(...shapeLines);
            }
        }

        // Also capture text inside tables (<a:tbl>) on the slide
        const tblNodes = xmlDoc.getElementsByTagNameNS('*', 'tbl');
        for (let i = 0; i < tblNodes.length; i++) {
            const rows = tblNodes[i].getElementsByTagNameNS('*', 'tr');
            for (let r = 0; r < rows.length; r++) {
                const cells = rows[r].getElementsByTagNameNS('*', 'tc');
                const rowText: string[] = [];
                for (let c = 0; c < cells.length; c++) {
                    const tNodes = cells[c].getElementsByTagNameNS('*', 't');
                    let cellStr = '';
                    for (let k = 0; k < tNodes.length; k++) cellStr += tNodes[k].textContent || '';
                    if (cellStr.trim()) rowText.push(cellStr.trim());
                }
                if (rowText.length > 0) blocks.push(rowText.join(' · '));
            }
        }

        // Fallback if shapes didn't yield paragraphs
        if (!title && blocks.length === 0) {
            const fallback = extractPptxParagraphs(xmlDoc);
            if (fallback.length > 0) {
                title = fallback[0];
                blocks.push(...fallback.slice(1));
            }
        } else if (!title && blocks.length > 0) {
            title = blocks.shift() || `Slide ${slideNum}`;
        }

        // Resolve slide relationships for embedded images & speaker notes
        const slideBaseName = slidePath.split('/').pop() || '';
        const relsPath = `ppt/slides/_rels/${slideBaseName}.rels`;
        const imageUrls: string[] = [];
        let notes = '';

        const relsRaw = getZipEntry(entries, relsPath);
        if (relsRaw) {
            const relsDoc = parser.parseFromString(strFromU8(relsRaw), 'application/xml');
            const relNodes = relsDoc.getElementsByTagName('Relationship');
            for (let i = 0; i < relNodes.length; i++) {
                const type = relNodes[i].getAttribute('Type') || '';
                const target = relNodes[i].getAttribute('Target') || '';
                if (!target) continue;
                const resolved = normalizeZipPath('ppt/slides', target);

                if (type.includes('/image')) {
                    const imgData = getZipEntry(entries, resolved);
                    if (imgData && !resolved.toLowerCase().endsWith('.emf') && !resolved.toLowerCase().endsWith('.wmf')) {
                        imageUrls.push(createBlobUrl(imgData, guessMimeFromPath(resolved), objectUrls));
                    }
                } else if (type.includes('/notesSlide')) {
                    const notesRaw = getZipEntry(entries, resolved);
                    if (notesRaw) {
                        const notesDoc = parser.parseFromString(strFromU8(notesRaw), 'application/xml');
                        const noteLines = extractPptxParagraphs(notesDoc).filter(
                            (l) => l !== String(slideNum) && l.trim().length > 0
                        );
                        notes = noteLines.join('\n');
                    }
                }
            }
        }

        return {
            index: slideNum,
            title: title || `Slide ${slideNum}`,
            blocks,
            notes,
            imageUrls,
        };
    });

    if (slides.length === 0) {
        slides.push({
            index: 1,
            title: fileName,
            blocks: ['No slide XML entries were found inside this PowerPoint archive.'],
            notes: '',
            imageUrls: [],
        });
    }

    return {
        fileName,
        format: 'pptx',
        slides,
        objectUrls,
    };
}

// ─── 2. OpenDocument Presentation (.odp) Slide Parser ──────────────────────────

export function parseOdpDocument(buffer: ArrayBuffer, fileName: string): ParsedStudyDocument {
    const entries = unzipSync(new Uint8Array(buffer));
    const contentRaw = getZipEntry(entries, 'content.xml');
    const objectUrls: string[] = [];
    if (!contentRaw) {
        throw new Error('Invalid ODP archive: missing content.xml');
    }

    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(strFromU8(contentRaw), 'application/xml');
    const pageNodes = xmlDoc.getElementsByTagNameNS('*', 'page');
    const slides: ParsedSlide[] = [];

    for (let i = 0; i < pageNodes.length; i++) {
        const page = pageNodes[i];
        const slideNum = i + 1;
        let title = '';
        const blocks: string[] = [];
        const imageUrls: string[] = [];
        let notes = '';

        // Speaker notes (<presentation:notes>)
        const notesNode = page.getElementsByTagNameNS('*', 'notes')[0];
        if (notesNode) {
            const notePs = notesNode.getElementsByTagNameNS('*', 'p');
            const noteLines: string[] = [];
            for (let j = 0; j < notePs.length; j++) {
                const txt = (notePs[j].textContent || '').replace(/\s+/g, ' ').trim();
                if (txt) noteLines.push(txt);
            }
            notes = noteLines.join('\n');
        }

        // Slide frames (exclude frames inside presentation:notes)
        const frames = page.getElementsByTagNameNS('*', 'frame');
        for (let f = 0; f < frames.length; f++) {
            const frame = frames[f];
            if (notesNode && notesNode.contains(frame)) continue;

            const presClass =
                frame.getAttribute('presentation:class') ||
                frame.getAttributeNS('*', 'class') ||
                '';

            // Embedded images inside frame
            const imgs = frame.getElementsByTagNameNS('*', 'image');
            for (let im = 0; im < imgs.length; im++) {
                const href =
                    imgs[im].getAttribute('xlink:href') ||
                    imgs[im].getAttributeNS('http://www.w3.org/1999/xlink', 'href') ||
                    '';
                if (href) {
                    const imgData = getZipEntry(entries, normalizeZipPath('', href));
                    if (imgData) {
                        imageUrls.push(createBlobUrl(imgData, guessMimeFromPath(href), objectUrls));
                    }
                }
            }

            // Text paragraphs inside frame
            const ps = frame.getElementsByTagNameNS('*', 'p');
            const frameLines: string[] = [];
            for (let p = 0; p < ps.length; p++) {
                const txt = (ps[p].textContent || '').replace(/\s+/g, ' ').trim();
                if (txt) frameLines.push(txt);
            }
            if (frameLines.length === 0) continue;

            if (!title && presClass === 'title') {
                title = frameLines.join(' ');
            } else {
                blocks.push(...frameLines);
            }
        }

        if (!title && blocks.length > 0) {
            title = blocks.shift() || `Slide ${slideNum}`;
        }

        slides.push({
            index: slideNum,
            title: title || page.getAttribute('draw:name') || `Slide ${slideNum}`,
            blocks,
            notes,
            imageUrls,
        });
    }

    return {
        fileName,
        format: 'odp',
        slides: slides.length > 0 ? slides : [{ index: 1, title: fileName, blocks: ['Empty ODP presentation.'], notes: '', imageUrls: [] }],
        objectUrls,
    };
}

// ─── 3. EPUB 2 & 3 E-Book Parser (Zero-Iframe, CSP-Safe, Offline) ──────────────

export function parseEpubDocument(buffer: ArrayBuffer, fileName: string): ParsedStudyDocument {
    const entries = unzipSync(new Uint8Array(buffer));
    const parser = new DOMParser();
    const objectUrls: string[] = [];

    // 1. Locate OPF package path from META-INF/container.xml
    let opfPath = '';
    const containerRaw = getZipEntry(entries, 'META-INF/container.xml');
    if (containerRaw) {
        const containerDoc = parser.parseFromString(strFromU8(containerRaw), 'application/xml');
        const rootfile = containerDoc.getElementsByTagNameNS('*', 'rootfile')[0];
        opfPath = rootfile?.getAttribute('full-path') || '';
    }
    if (!opfPath) {
        opfPath = Object.keys(entries).find((k) => k.toLowerCase().endsWith('.opf')) || '';
    }
    if (!opfPath) {
        throw new Error('Could not find OPF manifest inside this EPUB file.');
    }

    const opfRaw = getZipEntry(entries, opfPath);
    if (!opfRaw) {
        throw new Error(`Missing EPUB package file: ${opfPath}`);
    }

    const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';
    const opfDoc = parser.parseFromString(strFromU8(opfRaw), 'application/xml');

    const bookTitle =
        opfDoc.getElementsByTagNameNS('*', 'title')[0]?.textContent?.trim() ||
        fileName.replace(/\.epub$/i, '');
    const bookAuthor = opfDoc.getElementsByTagNameNS('*', 'creator')[0]?.textContent?.trim() || '';

    // 2. Build manifest map (id -> { href, mediaType, properties })
    const manifest = new Map<string, { href: string; mediaType: string; properties: string }>();
    const itemNodes = opfDoc.getElementsByTagNameNS('*', 'item');
    let navPath = '';
    let ncxPath = '';
    for (let i = 0; i < itemNodes.length; i++) {
        const id = itemNodes[i].getAttribute('id') || '';
        const href = safeDecodeURIComponent(itemNodes[i].getAttribute('href') || '');
        const mediaType = itemNodes[i].getAttribute('media-type') || '';
        const properties = itemNodes[i].getAttribute('properties') || '';
        if (id && href) {
            manifest.set(id, { href, mediaType, properties });
            if (properties.split(/\s+/).includes('nav')) {
                navPath = normalizeZipPath(opfDir, href);
            }
            if (mediaType === 'application/x-dtbncx+xml' || href.toLowerCase().endsWith('.ncx')) {
                ncxPath = normalizeZipPath(opfDir, href);
            }
        }
    }

    // 3. Extract chapter titles from EPUB3 nav.xhtml or EPUB2 toc.ncx
    const hrefToTitle = new Map<string, string>();
    if (navPath) {
        const navRaw = getZipEntry(entries, navPath);
        if (navRaw) {
            const navDir = navPath.includes('/') ? navPath.slice(0, navPath.lastIndexOf('/')) : '';
            const navDoc = parser.parseFromString(strFromU8(navRaw), 'text/html');
            const anchors = navDoc.querySelectorAll('nav a[href]');
            anchors.forEach((a) => {
                const href = safeDecodeURIComponent(a.getAttribute('href') || '');
                const label = (a.textContent || '').replace(/\s+/g, ' ').trim();
                if (href && label) {
                    const resolved = normalizeZipPath(navDir, href);
                    if (!hrefToTitle.has(resolved)) hrefToTitle.set(resolved, label);
                }
            });
        }
    }
    if (ncxPath && hrefToTitle.size === 0) {
        const ncxRaw = getZipEntry(entries, ncxPath);
        if (ncxRaw) {
            const ncxDir = ncxPath.includes('/') ? ncxPath.slice(0, ncxPath.lastIndexOf('/')) : '';
            const ncxDoc = parser.parseFromString(strFromU8(ncxRaw), 'application/xml');
            const navPoints = ncxDoc.getElementsByTagNameNS('*', 'navPoint');
            for (let i = 0; i < navPoints.length; i++) {
                const label = navPoints[i].getElementsByTagNameNS('*', 'text')[0]?.textContent?.trim() || '';
                const src = safeDecodeURIComponent(
                    navPoints[i].getElementsByTagNameNS('*', 'content')[0]?.getAttribute('src') || ''
                );
                if (label && src) {
                    const resolved = normalizeZipPath(ncxDir, src);
                    if (!hrefToTitle.has(resolved)) hrefToTitle.set(resolved, label);
                }
            }
        }
    }

    // Cache blob URLs for embedded book images so repeated icons aren't duplicated
    const imageUrlCache = new Map<string, string>();
    const resolveEmbeddedImage = (chapterDir: string, src: string): string | null => {
        if (!src || /^https?:|^data:/i.test(src)) return src;
        const resolved = normalizeZipPath(chapterDir, safeDecodeURIComponent(src));
        const cached = imageUrlCache.get(resolved);
        if (cached) return cached;
        const raw = getZipEntry(entries, resolved);
        if (!raw) return null;
        const url = createBlobUrl(raw, guessMimeFromPath(resolved), objectUrls);
        imageUrlCache.set(resolved, url);
        return url;
    };

    // 4. Read spine items in reading order
    const itemrefs = opfDoc.getElementsByTagNameNS('*', 'itemref');
    const chapters: ParsedBookChapter[] = [];

    for (let i = 0; i < itemrefs.length; i++) {
        const idref = itemrefs[i].getAttribute('idref') || '';
        const item = manifest.get(idref);
        if (!item) continue;
        const fullPath = normalizeZipPath(opfDir, item.href);
        const chapterRaw = getZipEntry(entries, fullPath);
        if (!chapterRaw) continue;

        const chapterDir = fullPath.includes('/') ? fullPath.slice(0, fullPath.lastIndexOf('/')) : '';
        const xhtmlStr = strFromU8(chapterRaw);
        const chapterDoc = parser.parseFromString(xhtmlStr, 'text/html');

        // Rewrite embedded images to safe local blob URLs
        chapterDoc.querySelectorAll('img').forEach((img) => {
            const origSrc = img.getAttribute('src') || '';
            const resolvedUrl = resolveEmbeddedImage(chapterDir, origSrc);
            if (resolvedUrl) {
                img.setAttribute('src', resolvedUrl);
                img.setAttribute('class', 'max-w-full h-auto rounded-lg my-3 mx-auto');
            }
        });

        const headingTitle =
            hrefToTitle.get(fullPath) ||
            chapterDoc.querySelector('h1, h2, h3, title')?.textContent?.replace(/\s+/g, ' ').trim() ||
            `Chapter ${chapters.length + 1}`;

        const rawBodyHtml = chapterDoc.body ? chapterDoc.body.innerHTML : xhtmlStr;
        const cleanHtml = sanitizeStudyHtml(rawBodyHtml);
        const plainText = (chapterDoc.body?.textContent || '').replace(/\s+/g, ' ').trim();

        if (!plainText && !cleanHtml.includes('<img')) continue;

        chapters.push({
            index: chapters.length,
            id: idref || `ch-${chapters.length + 1}`,
            title: headingTitle.slice(0, 90),
            html: cleanHtml,
            plainText,
        });
    }

    if (chapters.length === 0) {
        throw new Error('No readable chapters were found in this EPUB file.');
    }

    return {
        fileName,
        format: 'epub',
        bookTitle,
        bookAuthor,
        chapters,
        objectUrls,
    };
}

// ─── 4. FictionBook (.fb2) E-Book Parser ───────────────────────────────────────

export function parseFb2Document(buffer: ArrayBuffer, fileName: string): ParsedStudyDocument {
    const text = new TextDecoder('utf-8').decode(buffer);
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(text, 'application/xml');
    const bookTitle = xmlDoc.getElementsByTagNameNS('*', 'book-title')[0]?.textContent?.trim() || fileName;
    const sections = xmlDoc.getElementsByTagNameNS('*', 'section');
    const chapters: ParsedBookChapter[] = [];

    for (let i = 0; i < sections.length; i++) {
        const sec = sections[i];
        // Skip nested sections to avoid duplication
        if (sec.parentElement?.localName === 'section') continue;
        const titleEl = sec.getElementsByTagNameNS('*', 'title')[0];
        const title = (titleEl?.textContent || '').replace(/\s+/g, ' ').trim() || `Section ${chapters.length + 1}`;
        const ps = sec.getElementsByTagNameNS('*', 'p');
        const htmlParts: string[] = [`<h2>${escapeHtml(title)}</h2>`];
        const plainParts: string[] = [title];
        for (let j = 0; j < ps.length; j++) {
            if (titleEl && titleEl.contains(ps[j])) continue;
            const pText = (ps[j].textContent || '').trim();
            if (pText) {
                htmlParts.push(`<p>${escapeHtml(pText)}</p>`);
                plainParts.push(pText);
            }
        }
        chapters.push({
            index: chapters.length,
            id: `fb2-${chapters.length + 1}`,
            title: title.slice(0, 90),
            html: sanitizeStudyHtml(htmlParts.join('\n')),
            plainText: plainParts.join('\n'),
        });
    }

    return {
        fileName,
        format: 'fb2',
        bookTitle,
        chapters: chapters.length > 0 ? chapters : [{ index: 0, id: 'fb2-1', title: bookTitle, html: `<p>${escapeHtml(text.slice(0, 4000))}</p>`, plainText: text }],
        objectUrls: [],
    };
}

// ─── 5. Word (.docx) & OpenDocument Text (.odt) Parsers ────────────────────────

export async function parseDocxDocument(buffer: ArrayBuffer, fileName: string): Promise<ParsedStudyDocument> {
    const mammothModule = await import('mammoth');
    const mammoth = (mammothModule as any).default || mammothModule;
    const result = await mammoth.convertToHtml({ arrayBuffer: buffer });
    const { html: withIds, outline } = addHeadingIdsAndExtractOutline(result.value || '');
    const html = sanitizeStudyHtml(withIds);
    const tmp = new DOMParser().parseFromString(html, 'text/html');
    return {
        fileName,
        format: 'docx',
        html,
        plainText: (tmp.body.textContent || '').trim(),
        outline,
        objectUrls: [],
    };
}

export function parseOdtDocument(buffer: ArrayBuffer, fileName: string): ParsedStudyDocument {
    const entries = unzipSync(new Uint8Array(buffer));
    const contentRaw = getZipEntry(entries, 'content.xml');
    if (!contentRaw) throw new Error('Invalid ODT document: missing content.xml');
    const xmlDoc = new DOMParser().parseFromString(strFromU8(contentRaw), 'application/xml');
    const bodyText = xmlDoc.getElementsByTagNameNS('*', 'text')[0];
    const htmlParts: string[] = [];
    const plainParts: string[] = [];

    if (bodyText) {
        const children = Array.from(bodyText.children);
        for (const el of children) {
            const local = el.localName;
            const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (!txt) continue;
            if (local === 'h') {
                const lvl = Math.max(1, Math.min(4, Number(el.getAttribute('text:outline-level') || 2)));
                htmlParts.push(`<h${lvl}>${escapeHtml(txt)}</h${lvl}>`);
                plainParts.push(txt);
            } else if (local === 'p') {
                htmlParts.push(`<p>${escapeHtml(txt)}</p>`);
                plainParts.push(txt);
            } else if (local === 'list') {
                const items = Array.from(el.getElementsByTagNameNS('*', 'list-item'))
                    .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim())
                    .filter(Boolean);
                if (items.length > 0) {
                    htmlParts.push(`<ul>${items.map((it) => `<li>${escapeHtml(it)}</li>`).join('')}</ul>`);
                    plainParts.push(...items);
                }
            }
        }
    }

    const { html: withIds, outline } = addHeadingIdsAndExtractOutline(htmlParts.join('\n'));
    const html = sanitizeStudyHtml(withIds);
    return {
        fileName,
        format: 'odt',
        html,
        plainText: plainParts.join('\n\n'),
        outline,
        objectUrls: [],
    };
}

// ─── 6. RTF, Markdown, HTML & Plain Text Parsers ───────────────────────────────

export function parseRtfToText(rtf: string): string {
    // Strip font tables, color tables, stylesheets, and info headers cleanly
    let text = rtf
        .replace(/\{\\\*?[a-z]+[^}]*\}/gi, (match) => {
            if (/\{\\(?:fonttbl|colortbl|stylesheet|info|pict|object|header|footer|listtable|listoverridetable)/i.test(match)) {
                return '';
            }
            return match;
        });

    // Decode hex \'hh escapes
    text = text.replace(/\\'([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
    // Decode Unicode \uN? escapes
    text = text.replace(/\\u(-?\d+)\??/g, (_, num) => {
        const code = parseInt(num, 10);
        return String.fromCharCode(code < 0 ? code + 65536 : code);
    });
    // Paragraphs and tabs
    text = text
        .replace(/\\(?:par|line)\b[ \t]?/g, '\n')
        .replace(/\\tab\b[ \t]?/g, '\t')
        .replace(/\\[{}\\]/g, (m) => m[1])
        .replace(/\\[a-z]+-?\d*[ \t]?/gi, '')
        .replace(/[{}]/g, '')
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    return text;
}

export function renderLightweightMarkdown(md: string): string {
    const lines = md.replace(/\r\n/g, '\n').split('\n');
    const html: string[] = [];
    let inUl = false;
    let inOl = false;
    let inCode = false;
    const codeBuf: string[] = [];

    const closeLists = () => {
        if (inUl) { html.push('</ul>'); inUl = false; }
        if (inOl) { html.push('</ol>'); inOl = false; }
    };

    const formatInline = (raw: string) =>
        escapeHtml(raw)
            .replace(/`([^`]+)`/g, '<code>$1</code>')
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
            .replace(/__([^_]+)__/g, '<strong>$1</strong>')
            .replace(/\*([^*]+)\*/g, '<em>$1</em>')
            .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

    const splitPipeRow = (rowLine: string): string[] =>
        rowLine
            .trim()
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => cell.trim());

    const isTableSeparator = (sepLine: string): boolean =>
        /^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?$/.test(sepLine.trim());

    for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx];
        if (line.trim().startsWith('```')) {
            if (inCode) {
                html.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
                codeBuf.length = 0;
                inCode = false;
            } else {
                closeLists();
                inCode = true;
            }
            continue;
        }
        if (inCode) {
            codeBuf.push(line);
            continue;
        }

        const trimmed = line.trim();
        if (!trimmed) {
            closeLists();
            continue;
        }
        // GFM Pipe Table (`| Col A | Col B |` + `| --- | --- |` + body rows)
        if (trimmed.includes('|') && idx + 1 < lines.length && isTableSeparator(lines[idx + 1])) {
            closeLists();
            const headers = splitPipeRow(trimmed);
            const tableRows: string[][] = [];
            idx += 2; // Skip header + separator
            while (idx < lines.length) {
                const rowTrim = lines[idx].trim();
                if (!rowTrim || !rowTrim.includes('|')) {
                    idx -= 1;
                    break;
                }
                tableRows.push(splitPipeRow(rowTrim));
                idx += 1;
            }
            const thead = `<thead><tr>${headers.map((h) => `<th>${formatInline(h)}</th>`).join('')}</tr></thead>`;
            const tbody = `<tbody>${tableRows
                .map((r) => `<tr>${headers.map((_, cIdx) => `<td>${formatInline(r[cIdx] || '')}</td>`).join('')}</tr>`)
                .join('')}</tbody>`;
            html.push(`<table>${thead}${tbody}</table>`);
            continue;
        }
        if (/^---+$|^\*\*\*+$/.test(trimmed)) {
            closeLists();
            html.push('<hr />');
            continue;
        }
        const heading = trimmed.match(/^(#{1,4})\s+(.+)$/);
        if (heading) {
            closeLists();
            const lvl = heading[1].length;
            html.push(`<h${lvl}>${formatInline(heading[2])}</h${lvl}>`);
            continue;
        }
        if (trimmed.startsWith('>')) {
            closeLists();
            html.push(`<blockquote><p>${formatInline(trimmed.replace(/^>\s?/, ''))}</p></blockquote>`);
            continue;
        }
        const ul = trimmed.match(/^[-*+]\s+(.+)$/);
        if (ul) {
            if (inOl) { html.push('</ol>'); inOl = false; }
            if (!inUl) { html.push('<ul>'); inUl = true; }
            html.push(`<li>${formatInline(ul[1])}</li>`);
            continue;
        }
        const ol = trimmed.match(/^\d+\.\s+(.+)$/);
        if (ol) {
            if (inUl) { html.push('</ul>'); inUl = false; }
            if (!inOl) { html.push('<ol>'); inOl = true; }
            html.push(`<li>${formatInline(ol[1])}</li>`);
            continue;
        }

        closeLists();
        html.push(`<p>${formatInline(trimmed)}</p>`);
    }
    closeLists();
    if (inCode) {
        html.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
    }
    return html.join('\n');
}

// ─── 7. CSV / TSV & Excel (.xlsx) Spreadsheet Parsers ──────────────────────────

export function parseDelimitedTable(text: string, delimiter: ',' | '\t'): ParsedSheet {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        const next = text[i + 1];

        if (inQuotes) {
            if (ch === '"' && next === '"') {
                currentCell += '"';
                i++;
            } else if (ch === '"') {
                inQuotes = false;
            } else {
                currentCell += ch;
            }
        } else {
            if (ch === '"') {
                inQuotes = true;
            } else if (ch === delimiter) {
                currentRow.push(currentCell.trim());
                currentCell = '';
            } else if (ch === '\r' && next === '\n') {
                currentRow.push(currentCell.trim());
                if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
                currentRow = [];
                currentCell = '';
                i++;
            } else if (ch === '\n') {
                currentRow.push(currentCell.trim());
                if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
                currentRow = [];
                currentCell = '';
            } else {
                currentCell += ch;
            }
        }
    }

    if (currentCell.length > 0 || currentRow.length > 0) {
        currentRow.push(currentCell.trim());
        if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
    }

    const headers = rows[0] || [];
    const dataRows = rows.slice(1);
    return {
        name: delimiter === '\t' ? 'TSV Table' : 'CSV Table',
        headers,
        rows: dataRows,
    };
}

function colLettersToIndex(letters: string): number {
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
        idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return Math.max(0, idx - 1);
}

export function parseXlsxDocument(buffer: ArrayBuffer, fileName: string): ParsedStudyDocument {
    const entries = unzipSync(new Uint8Array(buffer));
    const parser = new DOMParser();

    // Shared strings table
    const sharedStrings: string[] = [];
    const ssRaw = getZipEntry(entries, 'xl/sharedStrings.xml');
    if (ssRaw) {
        const ssDoc = parser.parseFromString(strFromU8(ssRaw), 'application/xml');
        const siNodes = ssDoc.getElementsByTagNameNS('*', 'si');
        for (let i = 0; i < siNodes.length; i++) {
            const tNodes = siNodes[i].getElementsByTagNameNS('*', 't');
            let val = '';
            for (let j = 0; j < tNodes.length; j++) val += tNodes[j].textContent || '';
            sharedStrings.push(val);
        }
    }

    // Sheet names from workbook.xml
    const sheetNames: string[] = [];
    const wbRaw = getZipEntry(entries, 'xl/workbook.xml');
    if (wbRaw) {
        const wbDoc = parser.parseFromString(strFromU8(wbRaw), 'application/xml');
        const shNodes = wbDoc.getElementsByTagNameNS('*', 'sheet');
        for (let i = 0; i < shNodes.length; i++) {
            sheetNames.push(shNodes[i].getAttribute('name') || `Sheet ${i + 1}`);
        }
    }

    const sheetPaths = Object.keys(entries)
        .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
        .sort((a, b) => {
            const na = Number(a.match(/sheet(\d+)\.xml$/i)?.[1] || 0);
            const nb = Number(b.match(/sheet(\d+)\.xml$/i)?.[1] || 0);
            return na - nb;
        });

    const sheets: ParsedSheet[] = sheetPaths.map((path, idx) => {
        const xmlDoc = parser.parseFromString(strFromU8(entries[path]), 'application/xml');
        const rowNodes = xmlDoc.getElementsByTagNameNS('*', 'row');
        const grid: string[][] = [];

        for (let r = 0; r < rowNodes.length; r++) {
            const cells = rowNodes[r].getElementsByTagNameNS('*', 'c');
            const rowArr: string[] = [];
            for (let c = 0; c < cells.length; c++) {
                const cell = cells[c];
                const ref = cell.getAttribute('r') || '';
                const letters = ref.replace(/\d+/g, '');
                const colIdx = letters ? colLettersToIndex(letters) : c;
                const type = cell.getAttribute('t') || '';

                let val = '';
                if (type === 's') {
                    const idxStr = cell.getElementsByTagNameNS('*', 'v')[0]?.textContent || '';
                    val = sharedStrings[Number(idxStr)] ?? '';
                } else if (type === 'inlineStr') {
                    val = cell.getElementsByTagNameNS('*', 't')[0]?.textContent || '';
                } else {
                    val = cell.getElementsByTagNameNS('*', 'v')[0]?.textContent || '';
                }
                while (rowArr.length <= colIdx) rowArr.push('');
                rowArr[colIdx] = val.trim();
            }
            if (rowArr.some((v) => v.length > 0)) grid.push(rowArr);
        }

        const headers = grid[0] || [];
        return {
            name: sheetNames[idx] || `Sheet ${idx + 1}`,
            headers,
            rows: grid.slice(1),
        };
    });

    return {
        fileName,
        format: 'xlsx',
        sheets: sheets.length > 0 ? sheets : [{ name: 'Sheet 1', headers: [], rows: [] }],
        objectUrls: [],
    };
}

// ─── Master Dispatcher ─────────────────────────────────────────────────────────

export async function parseStudyDocumentBuffer(
    buffer: ArrayBuffer,
    fileName: string,
    localPath?: string
): Promise<ParsedStudyDocument> {
    const format = detectStudyDocumentFormat(fileName);
    if (!format) {
        throw new Error(
            `Unsupported file format (${fileName}). Supported: PDF, EPUB, FB2, PPTX, ODP, DOCX, ODT, RTF, XLSX, CSV, TSV, MD, TXT, HTML, and Images.`
        );
    }

    switch (format) {
        case 'pdf': {
            return {
                fileName,
                format: 'pdf',
                localPath,
                pdfData: new Uint8Array(buffer),
                objectUrls: [],
            };
        }
        case 'pptx': {
            const parsed = parsePptxDocument(buffer, fileName);
            return { ...parsed, localPath };
        }
        case 'odp': {
            const parsed = parseOdpDocument(buffer, fileName);
            return { ...parsed, localPath };
        }
        case 'epub': {
            const parsed = parseEpubDocument(buffer, fileName);
            return { ...parsed, localPath };
        }
        case 'fb2': {
            const parsed = parseFb2Document(buffer, fileName);
            return { ...parsed, localPath };
        }
        case 'docx': {
            const parsed = await parseDocxDocument(buffer, fileName);
            return { ...parsed, localPath };
        }
        case 'odt': {
            const parsed = parseOdtDocument(buffer, fileName);
            return { ...parsed, localPath };
        }
        case 'xlsx': {
            const parsed = parseXlsxDocument(buffer, fileName);
            return { ...parsed, localPath };
        }
        case 'csv': {
            const raw = new TextDecoder('utf-8').decode(buffer);
            const isTsv = fileName.toLowerCase().endsWith('.tsv');
            return {
                fileName,
                format: 'csv',
                localPath,
                sheets: [parseDelimitedTable(raw, isTsv ? '\t' : ',')],
                objectUrls: [],
            };
        }
        case 'rtf': {
            const raw = new TextDecoder('utf-8').decode(buffer);
            const plain = parseRtfToText(raw);
            const paras = plain
                .split(/\n{2,}/)
                .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
                .join('\n');
            const clean = sanitizeStudyHtml(paras);
            return {
                fileName,
                format: 'rtf',
                localPath,
                html: clean,
                plainText: plain,
                outline: [],
                objectUrls: [],
            };
        }
        case 'md': {
            const raw = new TextDecoder('utf-8').decode(buffer);
            const { html: withIds, outline } = addHeadingIdsAndExtractOutline(renderLightweightMarkdown(raw));
            const html = sanitizeStudyHtml(withIds);
            return {
                fileName,
                format: 'md',
                localPath,
                html,
                plainText: raw,
                outline,
                objectUrls: [],
            };
        }
        case 'html': {
            const raw = new TextDecoder('utf-8').decode(buffer);
            const doc = new DOMParser().parseFromString(raw, 'text/html');
            const { html: withIds, outline } = addHeadingIdsAndExtractOutline(doc.body?.innerHTML || raw);
            const html = sanitizeStudyHtml(withIds);
            return {
                fileName,
                format: 'html',
                localPath,
                html,
                plainText: (doc.body?.textContent || '').trim(),
                outline,
                objectUrls: [],
            };
        }
        case 'txt': {
            const raw = new TextDecoder('utf-8').decode(buffer);
            const paras = raw
                .replace(/\r\n/g, '\n')
                .split(/\n{2,}/)
                .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
                .join('\n');
            return {
                fileName,
                format: 'txt',
                localPath,
                html: sanitizeStudyHtml(paras),
                plainText: raw,
                outline: [],
                objectUrls: [],
            };
        }
        case 'image': {
            const objectUrls: string[] = [];
            const mime = guessMimeFromPath(fileName);
            const imageUrl = createBlobUrl(new Uint8Array(buffer), mime, objectUrls);
            return {
                fileName,
                format: 'image',
                mimeType: mime,
                localPath,
                imageUrl,
                objectUrls,
            };
        }
    }
}
