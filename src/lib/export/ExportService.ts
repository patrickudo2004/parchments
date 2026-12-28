import { saveExportedFile } from '@/lib/bridge/exportBridge';
// @ts-ignore
import html2pdf from 'html2pdf.js/src/index.js';
// @ts-ignore
import htmlToDocx from 'html-to-docx';
import DOMPurify from 'dompurify';
import { parseScriptureReference } from '@/lib/scriptureParser';
import { dbHelpers } from '@/lib/db';
import { MarkdownService } from '@/lib/markdown/MarkdownService';
import { PAPER_SPECS, type PaperSize } from '@/lib/editor/pageMetrics';
import { useUIStore } from '@/stores/uiStore';

export interface ExportOptions {
    includeScripture?: boolean;
    bibleVersion?: string;
    author?: string;
    paperSize?: PaperSize;
}

function applyBidiAndPrintPolish(html: string): string {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const rtlRe = /[\u0590-\u05FF\u0600-\u06FF]/;
    doc.body.querySelectorAll('p, h1, h2, h3, h4, li, td, th, blockquote').forEach((el) => {
        if (!el.getAttribute('dir') && rtlRe.test(el.textContent || '')) {
            el.setAttribute('dir', 'auto');
        }
    });
    return doc.body.innerHTML;
}

const SAFE_EXPORT_SANITIZE = {
    ADD_TAGS: ['mark', 'u', 's', 'sup', 'sub', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'colgroup', 'col'],
    ADD_ATTR: ['colspan', 'rowspan', 'style', 'dir', 'data-type', 'data-checked'],
};

export class ExportService {

    /**
     * Enrich HTML content with scripture verse text
     */
    private async enrichContentWithScripture(htmlContent: string, versionId: string): Promise<string> {
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlContent, 'text/html');

        // Find all scripture reference spans
        const scriptureSpans = doc.querySelectorAll('.scripture-ref');

        for (const span of Array.from(scriptureSpans)) {
            const refText = span.textContent?.trim();
            if (!refText) continue;

            const parsed = parseScriptureReference(refText);
            if (!parsed) continue;

            try {
                const verseText = await dbHelpers.getVerseText(
                    versionId,
                    parsed.book,
                    parsed.chapter,
                    parsed.verse || 1,
                    parsed.verseEnd
                );

                if (verseText) {
                    // Add verse text inline
                    span.innerHTML = `${refText} - <em>"${verseText}"</em>`;
                }
            } catch (error) {
                console.error('Failed to fetch verse:', error);
                // Keep original reference if fetch fails
            }
        }

        return doc.body.innerHTML;
    }

    /**
     * Export HTML content as a Microsoft Word (.docx) file
     */
    async exportToDocx(title: string, htmlContent: string, options?: ExportOptions) {
        // Enrich with scripture if requested
        if (options?.includeScripture && options?.bibleVersion) {
            htmlContent = await this.enrichContentWithScripture(htmlContent, options.bibleVersion);
        }
        try {
            const sanitizedTitle = DOMPurify.sanitize(title, { ALLOWED_TAGS: [] });
            const sanitizedBody = applyBidiAndPrintPolish(DOMPurify.sanitize(htmlContent, SAFE_EXPORT_SANITIZE));
            // html-to-docx expects a complete HTML document with explicit styles for headings, tables & quotes
            const fullHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${sanitizedTitle}</title><style>
                body { font-family: Georgia, serif; font-size: 11pt; line-height: 1.5; color: #111111; }
                h1 { font-size: 18pt; margin-top: 16pt; margin-bottom: 6pt; page-break-after: avoid; }
                h2 { font-size: 14pt; margin-top: 14pt; margin-bottom: 5pt; page-break-after: avoid; }
                h3 { font-size: 12pt; margin-top: 12pt; margin-bottom: 4pt; page-break-after: avoid; }
                p { margin-top: 0; margin-bottom: 8pt; }
                blockquote { border-left: 3px solid #999999; padding-left: 10pt; margin: 10pt 0; font-style: italic; color: #333333; }
                table { border-collapse: collapse; width: 100%; margin: 10pt 0; }
                th, td { border: 1px solid #cccccc; padding: 6pt 8pt; text-align: left; vertical-align: top; }
                th { background-color: #f3f1ea; font-weight: bold; }
            </style></head><body><h1>${sanitizedTitle}</h1>${sanitizedBody}</body></html>`;

            const paperSpec = PAPER_SPECS[options?.paperSize || useUIStore.getState().paperSize || 'a4'];
            const data = await htmlToDocx(fullHtml, null, {
                title: title,
                author: options?.author || 'Parchments User',
                orientation: 'portrait',
                pageSize: { width: paperSpec.widthTwips, height: paperSpec.heightTwips },
                margins: {
                    top: paperSpec.marginTwips,
                    right: paperSpec.marginTwips,
                    bottom: paperSpec.marginTwips,
                    left: paperSpec.marginTwips,
                    header: 450,
                    footer: 450,
                    gutter: 0,
                },
                font: 'Georgia',
                fontSize: 22,
                table: { row: { cantSplit: true } },
                footer: true,
                pageNumber: true,
                decodeUnicode: true,
            });

            // Ensure data is a Blob (it might be a Node Buffer due to polyfills)
            const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
            await saveExportedFile(`${title}.docx`, blob, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', { defaultPath: `${title}.docx`, filters: [{ name: 'Word Document', extensions: ['docx'] }] });
        } catch (error) {
            console.error('DoCX Export Failed:', error);
            throw error;
        }
    }

    /**
     * Export a DOM element or HTML string as PDF
     * Note: html2pdf works best with a visible DOM element, but we can pass a string too.
     */
    async exportToPdf(title: string, elementOrHtml: HTMLElement | string, options?: ExportOptions) {
        // Enrich with scripture if requested and input is string
        if (options?.includeScripture && options?.bibleVersion && typeof elementOrHtml === 'string') {
            elementOrHtml = await this.enrichContentWithScripture(elementOrHtml, options.bibleVersion);
        }
        try {
            const pdfPaperSpec = PAPER_SPECS[options?.paperSize || useUIStore.getState().paperSize || 'a4'];
            const pdfPrintableWidthMm = pdfPaperSpec.widthMm - pdfPaperSpec.marginMm * 2;
            const opt = {
                margin: [pdfPaperSpec.marginMm, pdfPaperSpec.marginMm, pdfPaperSpec.marginMm, pdfPaperSpec.marginMm] as [number, number, number, number], // top, right, bottom, left in mm
                filename: `${title}.pdf`,
                image: { type: 'jpeg' as const, quality: 0.98 },
                html2canvas: {
                    scale: 2,
                    useCORS: true,
                    letterRendering: true,
                    logging: false
                },
                jsPDF: {
                    unit: 'mm',
                    format: pdfPaperSpec.jsPdfFormat,
                    orientation: 'portrait' as const,
                    compress: true
                },
                pagebreak: {
                    mode: ['css', 'legacy'] as any,
                    before: '.page-break-before',
                    after: ['.page-break', '.page-break-after'],
                    avoid: ['img', 'tr', 'blockquote']
                }
            };

            const pdfObj = html2pdf().set(opt).from(typeof elementOrHtml === 'string' ? elementOrHtml : elementOrHtml);

            // Set PDF metadata if author is provided
            if (options?.author) {
                // Note: html2pdf uses jsPDF internally. We can access the worker.
                pdfObj.toPdf().get('pdf').then((pdf: any) => {
                    pdf.setProperties({
                        title: title,
                        author: options.author,
                        creator: 'Parchments Scripture IDE'
                    });
                });
            }

            if (typeof elementOrHtml === 'string') {
                // If string, create a temp container with better formatting and XSS protection
                const container = document.createElement('div');
                const heading = document.createElement('h1');
                heading.textContent = title;
                heading.style.cssText = "margin-bottom: 20px; font-size: 24px; font-weight: bold; color: #000000;";
                container.appendChild(heading);

                const bodyDiv = document.createElement('div');
                bodyDiv.innerHTML = applyBidiAndPrintPolish(DOMPurify.sanitize(elementOrHtml, SAFE_EXPORT_SANITIZE));
                container.appendChild(bodyDiv);

                // Apply styles to prevent clipping
                container.style.width = `${pdfPrintableWidthMm}mm`; // A4 width minus margins
                container.style.maxWidth = `${pdfPrintableWidthMm}mm`;
                container.style.color = '#000000';
                container.style.background = '#ffffff';
                container.style.padding = '0';
                container.style.fontSize = '12pt';
                container.style.lineHeight = '1.6';
                container.style.fontFamily = 'Georgia, serif';
                container.style.wordWrap = 'break-word';
                container.style.overflowWrap = 'break-word';

                // Fix all child elements to prevent overflow
                const allElements = container.getElementsByTagName('*');
                for (let i = 0; i < allElements.length; i++) {
                    const el = allElements[i] as HTMLElement;
                    el.style.color = '#000000';
                    el.style.backgroundColor = 'transparent';
                    el.style.borderColor = '#cccccc';
                    el.style.maxWidth = '100%';
                    el.style.wordWrap = 'break-word';
                    el.style.overflowWrap = 'break-word';

                    // Fix specific elements
                    if (el.tagName === 'P') {
                        if (!el.style.marginBottom) el.style.marginBottom = '12px';
                        if (!el.style.lineHeight) el.style.lineHeight = '1.6';
                    }
                    if (el.tagName === 'H1' || el.tagName === 'H2' || el.tagName === 'H3') {
                        el.style.pageBreakAfter = 'avoid';
                        el.style.breakAfter = 'avoid';
                        el.style.marginTop = '16px';
                        el.style.marginBottom = '8px';
                    }
                    if (el.tagName === 'TABLE') {
                        el.style.width = '100%';
                        el.style.borderCollapse = 'collapse';
                        el.style.margin = '12px 0';
                    }
                    if (el.tagName === 'TH' || el.tagName === 'TD') {
                        el.style.border = '1px solid #cccccc';
                        el.style.padding = '6px 8px';
                        el.style.verticalAlign = 'top';
                    }
                    if (el.tagName === 'TH') {
                        el.style.backgroundColor = '#f3f1ea';
                        el.style.fontWeight = 'bold';
                    }
                    if (el.tagName === 'TR' || el.tagName === 'BLOCKQUOTE') {
                        el.style.pageBreakInside = 'avoid';
                        el.style.breakInside = 'avoid';
                    }
                }

                await html2pdf().set(opt).from(container).save();
            } else {
                // For element, we clone it to modify styles without affecting UI
                const clone = elementOrHtml.cloneNode(true) as HTMLElement;
                const container = document.createElement('div');
                container.appendChild(clone);

                // Force styles on container and children
                container.style.width = `${pdfPrintableWidthMm}mm`;
                container.style.maxWidth = `${pdfPrintableWidthMm}mm`;
                container.style.color = '#000000';
                container.style.background = '#ffffff';
                container.style.padding = '0';
                container.style.fontSize = '12pt';
                container.style.lineHeight = '1.6';
                container.style.fontFamily = 'Georgia, serif';
                container.style.wordWrap = 'break-word';
                container.style.overflowWrap = 'break-word';

                // Force text color on all children to override dark mode classes
                const allElements = container.getElementsByTagName('*');
                for (let i = 0; i < allElements.length; i++) {
                    const el = allElements[i] as HTMLElement;
                    el.style.color = '#000000';
                    el.style.backgroundColor = 'transparent';
                    el.style.borderColor = '#cccccc';
                    el.style.maxWidth = '100%';
                    el.style.wordWrap = 'break-word';
                    el.style.overflowWrap = 'break-word';

                    if (el.tagName === 'P') {
                        if (!el.style.marginBottom) el.style.marginBottom = '12px';
                        if (!el.style.lineHeight) el.style.lineHeight = '1.6';
                    }
                    if (el.tagName === 'H1' || el.tagName === 'H2' || el.tagName === 'H3') {
                        el.style.pageBreakAfter = 'avoid';
                        el.style.breakAfter = 'avoid';
                        el.style.marginTop = '16px';
                        el.style.marginBottom = '8px';
                    }
                    if (el.tagName === 'TABLE') {
                        el.style.width = '100%';
                        el.style.borderCollapse = 'collapse';
                        el.style.margin = '12px 0';
                    }
                    if (el.tagName === 'TH' || el.tagName === 'TD') {
                        el.style.border = '1px solid #cccccc';
                        el.style.padding = '6px 8px';
                        el.style.verticalAlign = 'top';
                    }
                    if (el.tagName === 'TH') {
                        el.style.backgroundColor = '#f3f1ea';
                        el.style.fontWeight = 'bold';
                    }
                    if (el.tagName === 'TR' || el.tagName === 'BLOCKQUOTE') {
                        el.style.pageBreakInside = 'avoid';
                        el.style.breakInside = 'avoid';
                    }
                }

                await html2pdf().set(opt).from(container).save();
            }
        } catch (error) {
            console.error('PDF Export Failed:', error);
            throw error;
        }
    }

    /**
     * Export HTML content as Markdown (.md)
     */
    async exportToMarkdown(title: string, htmlContent: string, options?: ExportOptions) {
        // Enrich with scripture if requested
        if (options?.includeScripture && options?.bibleVersion) {
            htmlContent = await this.enrichContentWithScripture(htmlContent, options.bibleVersion);
        }
        try {
            const frontmatter: Record<string, any> = {
                title,
                date: new Date().toISOString().split('T')[0],
                ...(options?.author ? { author: options.author } : {})
            };
            const markdown = MarkdownService.htmlToMarkdown(htmlContent, frontmatter);
            await saveExportedFile(`${title}.md`, markdown, 'text/markdown;charset=utf-8', {
                defaultPath: `${title}.md`,
                filters: [{ name: 'Markdown Document', extensions: ['md'] }]
            });

        } catch (error) {
            console.error('Markdown Export Failed:', error);
            throw error;
        }
    }

    /**
     * Export HTML content as HTML (.html)
     */
    async exportToHtml(title: string, htmlContent: string, options?: ExportOptions) {
        // Enrich with scripture if requested
        if (options?.includeScripture && options?.bibleVersion) {
            htmlContent = await this.enrichContentWithScripture(htmlContent, options.bibleVersion);
        }
        const safeTitle = DOMPurify.sanitize(title, { ALLOWED_TAGS: [] });
        const safeBody = applyBidiAndPrintPolish(DOMPurify.sanitize(htmlContent, SAFE_EXPORT_SANITIZE));
        const fullHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${safeTitle}</title>
    <style>
        body { font-family: Georgia, serif; max-width: 800px; margin: 40px auto; padding: 20px; line-height: 1.6; color: #111; }
        img { max-width: 100%; }
        h1, h2, h3 { break-after: avoid; page-break-after: avoid; }
        blockquote { border-left: 4px solid #ccc; margin: 12px 0; padding-left: 16px; font-style: italic; break-inside: avoid; }
        table { border-collapse: collapse; width: 100%; margin: 16px 0; }
        th, td { border: 1px solid #ccc; padding: 8px 10px; vertical-align: top; }
        th { background: #f3f1ea; text-align: left; }
        tr { break-inside: avoid; }
        .page-break { page-break-after: always; break-after: page; height: 0; margin: 0; }
        @media print { body { margin: 0; max-width: none; } }
    </style>
</head>
<body>
    <h1>${safeTitle}</h1>
    ${safeBody}
</body>
</html>`;
        await saveExportedFile(`${title}.html`, fullHtml, 'text/html;charset=utf-8', {
            defaultPath: `${title}.html`,
            filters: [{ name: 'HTML Document', extensions: ['html'] }]
        });

    }

    /**
     * Export content as Plain Text (.txt)
     */
    async exportToTxt(title: string, textContent: string) {
        await saveExportedFile(`${title}.txt`, textContent, 'text/plain;charset=utf-8', {
            defaultPath: `${title}.txt`,
            filters: [{ name: 'Text Document', extensions: ['txt'] }]
        });

    }
}

export const exportService = new ExportService();
