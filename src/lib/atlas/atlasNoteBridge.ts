/**
 * atlasNoteBridge — Shared bridge allowing any Scripture Atlas wing
 * (Cross-References, Maps, Dimensions, Genealogies, Timeline/Calendar, Study Vault)
 * to send rich study cards, Markdown tables, verses, or map snapshots directly into:
 *  1) Floating Resizable MiniNoteModal (New Note, Browse & Edit, or Append)
 *  2) Parchments' Research Pinboard (`useResearchStore`)
 */
import { useResearchStore } from '@/stores/researchStore';
import { MarkdownService } from '@/lib/markdown/MarkdownService';

export interface AtlasNoteSnippet {
    id?: string;
    title: string;
    reference: string;
    /** Rich HTML ready for TipTap notes (tables, blockquotes, lists, headings, optional <img>) */
    html: string;
    /** Optional plain/Markdown preview text for quick readability in MiniNoteModal */
    summary?: string;
    /** Optional base64 PNG snapshot (e.g. from 2D Bible Map canvas) */
    imageDataUrl?: string;
    /** Optional source wing badge */
    sourceWing?: string;
}

/**
 * Safely escape HTML text content.
 */
export function escapeAtlasHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/**
 * Build a clean HTML table (which Parchments' TipTap table extension & GFM Markdown serializer both support!).
 */
export function buildAtlasHtmlTable(headers: string[], rows: string[][]): string {
    const ths = headers.map((h) => `<th><p>${escapeAtlasHtml(h)}</p></th>`).join('');
    const trs = rows
        .map(
            (r) =>
                `<tr>${r
                    .map((cell) => `<td><p>${escapeAtlasHtml(cell)}</p></td>`)
                    .join('')}</tr>`
        )
        .join('');
    return `<table class="parchments-table"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
}

/**
 * Pin any Atlas study snippet directly to Parchments' persistent Research Pinboard.
 */
export function pinAtlasSnippetToResearch(snippet: AtlasNoteSnippet): boolean {
    const { pinItem, isItemPinned } = useResearchStore.getState();
    const pinId = snippet.id || `atlas-${snippet.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${snippet.reference.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    if (isItemPinned(pinId)) return false;

    const fullHtml = snippet.imageDataUrl
        ? `${snippet.html}<p><img src="${snippet.imageDataUrl}" alt="${escapeAtlasHtml(snippet.title)}" /></p>`
        : snippet.html;

    pinItem({
        id: pinId,
        type: 'note',
        title: snippet.title,
        reference: snippet.reference,
        content: fullHtml,
        metadata: {
            source: 'scripture-atlas',
            wing: snippet.sourceWing || 'atlas',
        },
    });
    return true;
}

/**
 * Convert HTML note content to readable Markdown/plain text for quick editing in MiniNoteModal.
 */
export function noteHtmlToEditableMarkdown(html: string): string {
    if (!html || !html.trim()) return '';
    try {
        return MarkdownService.htmlToMarkdown(html);
    } catch {
        return html.replace(/<[^>]+>/g, '').trim();
    }
}

/**
 * Convert edited Markdown text from MiniNoteModal cleanly back to sanitized TipTap HTML.
 */
export function editableMarkdownToNoteHtml(markdown: string): string {
    if (!markdown || !markdown.trim()) return '<p></p>';
    try {
        return MarkdownService.markdownToHtml(markdown).html;
    } catch {
        return `<p>${escapeAtlasHtml(markdown).replace(/\n/g, '<br/>')}</p>`;
    }
}

/**
 * Capture a crisp PNG snapshot of any HTMLCanvasElement (e.g. 2D Bible Map).
 */
export function captureCanvasSnapshot(canvas: HTMLCanvasElement | null): string | undefined {
    if (!canvas) return undefined;
    try {
        return canvas.toDataURL('image/png');
    } catch {
        return undefined;
    }
}
