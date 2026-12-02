import { saveExportedFile } from '@/lib/bridge/exportBridge';
// @ts-ignore
import html2pdf from 'html2pdf.js/src/index.js';
// @ts-ignore
import htmlToDocx from 'html-to-docx';
import DOMPurify from 'dompurify';
import { parseScriptureReference } from '@/lib/scriptureParser';
import { dbHelpers } from '@/lib/db';
import { MarkdownService } from '@/lib/markdown/MarkdownService';

export interface ExportOptions {
    includeScripture?: boolean;
    bibleVersion?: string;
    author?: string;
}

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
            const sanitizedTitle = DOMPurify.sanitize(title);
            const sanitizedBody = DOMPurify.sanitize(htmlContent);
            // html-to-docx expects a complete HTML document structure or at least body content
            const fullHtml = `<!DOCTYPE html><html><head><title>${sanitizedTitle}</title></head><body>${sanitizedBody}</body></html>`;

            const data = await htmlToDocx(fullHtml, null, {
                title: title,
                author: options?.author || 'Parchments User',
                orientation: 'portrait',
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
            const opt = {
                margin: [15, 15, 15, 15] as [number, number, number, number], // top, right, bottom, left in mm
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
                    format: 'a4',
                    orientation: 'portrait' as const,
                    compress: true
                },
                pagebreak: {
                    mode: ['avoid-all', 'css', 'legacy'] as any,
                    before: '.page-break-before',
                    after: '.page-break-after',
                    avoid: ['img', 'table', 'tr', 'td']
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
                bodyDiv.innerHTML = DOMPurify.sanitize(elementOrHtml);
                container.appendChild(bodyDiv);

                // Apply styles to prevent clipping
                container.style.width = '180mm'; // A4 width minus margins
                container.style.maxWidth = '180mm';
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
                        el.style.marginBottom = '12px';
                        el.style.lineHeight = '1.6';
                    }
                    if (el.tagName === 'H1' || el.tagName === 'H2' || el.tagName === 'H3') {
                        el.style.pageBreakAfter = 'avoid';
                        el.style.marginTop = '16px';
                        el.style.marginBottom = '8px';
                    }
                }

                await html2pdf().set(opt).from(container).save();
            } else {
                // For element, we clone it to modify styles without affecting UI
                const clone = elementOrHtml.cloneNode(true) as HTMLElement;
                const container = document.createElement('div');
                container.appendChild(clone);

                // Force styles on container and children
                container.style.width = '180mm';
                container.style.maxWidth = '180mm';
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
                        el.style.marginBottom = '12px';
                        el.style.lineHeight = '1.6';
                    }
                    if (el.tagName === 'H1' || el.tagName === 'H2' || el.tagName === 'H3') {
                        el.style.pageBreakAfter = 'avoid';
                        el.style.marginTop = '16px';
                        el.style.marginBottom = '8px';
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
        const safeBody = DOMPurify.sanitize(htmlContent);
        const fullHtml = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${safeTitle}</title>
    <style>
        body { font-family: system-ui, sans-serif; max-width: 800px; margin: 40px auto; padding: 20px; line-height: 1.6; }
        img { max-width: 100%; }
        blockquote { border-left: 4px solid #ccc; margin: 0; padding-left: 16px; }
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
