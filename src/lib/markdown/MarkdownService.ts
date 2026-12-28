import MarkdownIt from 'markdown-it';
import TurndownService from 'turndown';
import DOMPurify from 'dompurify';

type MarkdownItInstance = ReturnType<typeof MarkdownIt>;

export interface ParsedMarkdown {
    html: string;
    frontmatter: Record<string, any>;
    rawBody: string;
}

export class MarkdownService {
    private static mdParser: MarkdownItInstance | null = null;
    private static turndown: TurndownService | null = null;

    private static getParser(): MarkdownItInstance {
        if (!this.mdParser) {
            this.mdParser = new MarkdownIt({
                html: true,        // Allow HTML tags to pass through for custom styling
                linkify: true,     // Autoconvert URL-like text to links
                breaks: true,      // Convert '\n' in paragraphs to <br>
                typographer: false, // Never silently mutate straight quotes/dashes/ellipses on reload
            });
        }
        return this.mdParser;
    }

    private static getTurndown(): TurndownService {
        if (!this.turndown) {
            const td = new TurndownService({
                headingStyle: 'atx',
                hr: '---',
                bulletListMarker: '-',
                codeBlockStyle: 'fenced',
                emDelimiter: '*',
            });

            // Preserve double-brackets for scripture quoting [[Reference]]
            const originalEscape = td.escape.bind(td);
            td.escape = (str: string) => {
                return originalEscape(str)
                    .replace(/\\\[\\\[/g, '[[')
                    .replace(/\\\]\\\]/g, ']]');
            };

            // Keep explicit blank lines (<p></p>, <p><br></p>, <p>&nbsp;</p>) lossless across .md save/reload
            const defaultBlankReplacement = (td as any).options.blankReplacement;
            (td as any).options.blankReplacement = (_content: string, node: Node) => {
                if (node.nodeName === 'P') {
                    return '\n\n<p><br></p>\n\n';
                }
                return typeof defaultBlankReplacement === 'function'
                    ? defaultBlankReplacement(_content, node)
                    : '\n\n';
            };

            // Preserve block text-align, line-height & paragraph spacing on paragraphs, headings & blockquotes
            td.addRule('styledBlock', {
                filter: (node) => {
                    if (node.nodeType !== 1) return false;
                    const tag = node.nodeName;
                    if (!['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE'].includes(tag)) return false;
                    const style = (node as HTMLElement).getAttribute('style') || '';
                    return /(text-align|line-height|margin-top|margin-bottom)\s*:/i.test(style);
                },
                replacement: (content, node) => {
                    const el = node as HTMLElement;
                    const tag = el.nodeName.toLowerCase();
                    const style = el.getAttribute('style') || '';
                    const inner = tag === 'blockquote' ? content.trim() : content.replace(/\n/g, '<br>');
                    return `\n\n<${tag} style="${style}">${inner}</${tag}>\n\n`;
                },
            });

            // Preserve headings containing <br> soft breaks as HTML so the 2nd line isn't demoted to <p>
            td.addRule('headingWithBreak', {
                filter: (node) => {
                    if (node.nodeType !== 1) return false;
                    return /^H[1-6]$/.test(node.nodeName) && !!(node as HTMLElement).querySelector('br');
                },
                replacement: (content, node) => {
                    const tag = node.nodeName.toLowerCase();
                    const style = (node as HTMLElement).getAttribute('style');
                    const styleAttr = style ? ` style="${style}"` : '';
                    const inner = content.replace(/  \n|\n/g, '<br>');
                    return `\n\n<${tag}${styleAttr}>${inner}</${tag}>\n\n`;
                },
            });

            // Preserve empty headings rather than silently deleting them
            td.addRule('emptyHeading', {
                filter: (node) => {
                    if (node.nodeType !== 1) return false;
                    return /^H[1-6]$/.test(node.nodeName) && !(node as HTMLElement).textContent?.trim();
                },
                replacement: (_content, node) => {
                    const level = Number(node.nodeName[1]) || 1;
                    return `\n\n${'#'.repeat(level)} \n\n`;
                },
            });

            // Preserve TipTap TaskList / TaskItem checkboxes & checked state (lossless GFM task list syntax)
            td.addRule('taskList', {
                filter: (node) => node.nodeName === 'UL' && (node as HTMLElement).getAttribute('data-type') === 'taskList',
                replacement: (content) => `\n\n${content.trim()}\n\n`,
            });
            td.addRule('taskItem', {
                filter: (node) => node.nodeName === 'LI' && (node as HTMLElement).getAttribute('data-type') === 'taskItem',
                replacement: (content, node) => {
                    const checked = (node as HTMLElement).getAttribute('data-checked') === 'true';
                    const cleaned = content.replace(/^\n+|\n+$/g, '').replace(/\n/gm, '\n  ');
                    return `- [${checked ? 'x' : ' '}] ${cleaned}\n`;
                },
            });

            // Preserve HTML metadata comments (parchments-meta & audio-link) across Turndown save
            td.addRule('preserveMetaComments', {
                filter: (node) => {
                    if (node.nodeType !== 8) return false;
                    const txt = node.nodeValue || '';
                    return /parchments-meta:|audio-link:/i.test(txt);
                },
                replacement: (_content, node) => `\n\n<!--${node.nodeValue}-->\n\n`,
            });

            // Rule 1: Unwrap scripture-ref spans so markdown contains clean text (e.g. "1 Cor 14:4, 14-15")
            td.addRule('scriptureRef', {
                filter: (node) => {
                    return (
                        node.nodeName === 'SPAN' &&
                        (node.classList.contains('scripture-ref') || node.hasAttribute('data-scripture'))
                    );
                },
                replacement: (content) => content
            });

            // Rule 2: Preserve underline
            td.addRule('underline', {
                filter: ['u'],
                replacement: (content) => `<u>${content}</u>`
            });

            // Rule 3: Preserve highlight
            td.addRule('highlight', {
                filter: ['mark'],
                replacement: (content) => `<mark>${content}</mark>`
            });

            // Rule 4: Preserve text color/style spans if present
            td.addRule('styledSpan', {
                filter: (node) => {
                    return node.nodeName === 'SPAN' && !!node.getAttribute('style');
                },
                replacement: (content, node) => {
                    const style = (node as HTMLElement).getAttribute('style');
                    return style ? `<span style="${style}">${content}</span>` : content;
                }
            });

            // Rule 5: Images — use data-asset-name or relative path to produce clean relative Markdown paths
            td.addRule('imageAsset', {
                filter: (node) => node.nodeName === 'IMG',
                replacement: (_content, node) => {
                    const el = node as HTMLElement;
                    const assetName = el.getAttribute('data-asset-name');
                    const alt = el.getAttribute('alt') || 'image';
                    let src = el.getAttribute('src') || '';
                    if (assetName) {
                        src = `.assets/images/${assetName}`;
                    } else if (src.includes('.assets/images/')) {
                        const fileName = src.split('.assets/images/').pop()?.split(/[?#]/)[0];
                        if (fileName) {
                            src = `.assets/images/${fileName}`;
                        }
                    }
                    return `\n\n![${alt}](${src})\n\n`;
                }
            });

            // Rule 6: GFM Pipe Tables (lossless round-trip for Local Folder .md notes!)
            td.addRule('gfmTable', {
                filter: (node) => node.nodeName === 'TABLE',
                replacement: (_content, node) => {
                    const tableEl = node as HTMLTableElement;
                    const hasComplexAttrs = !!tableEl.querySelector('[colspan]:not([colspan="1"]), [rowspan]:not([rowspan="1"]), [colwidth], th[style], td[style]');
                    if (hasComplexAttrs) {
                        // Preserve merged cells, column widths, and cell alignment losslessly as clean HTML
                        return `\n\n${tableEl.outerHTML}\n\n`;
                    }
                    const rows = Array.from(tableEl.querySelectorAll('tr'));
                    if (rows.length === 0) return '';

                    const serializeCell = (cell: Element): string => {
                        const raw = td.turndown(cell.innerHTML || '').trim();
                        return raw
                            .replace(/\r?\n+/g, '<br>')
                            .replace(/\|/g, '\\|');
                    };

                    const matrix = rows.map((tr) =>
                        Array.from(tr.children)
                            .filter((c) => c.nodeName === 'TH' || c.nodeName === 'TD')
                            .map(serializeCell)
                    );
                    const colCount = Math.max(1, ...matrix.map((r) => r.length));
                    const padRow = (r: string[]) => {
                        const out = [...r];
                        while (out.length < colCount) out.push('');
                        return `| ${out.join(' | ')} |`;
                    };

                    const headerRow = matrix[0] || [];
                    const separator = `| ${Array(colCount).fill('---').join(' | ')} |`;
                    const bodyRows = matrix.slice(1).map(padRow);
                    return `\n\n${padRow(headerRow)}\n${separator}\n${bodyRows.join('\n')}\n\n`;
                },
            });

            this.turndown = td;
        }
        return this.turndown;
    }

    /**
     * Check if a filename represents a Markdown file
     */
    static isMarkdownFile(filename: string): boolean {
        return /\.(md|markdown|mdown|mkdn)$/i.test(filename);
    }

    /**
     * Check if a filename represents an HTML file
     */
    static isHtmlFile(filename: string): boolean {
        return /\.(html|htm)$/i.test(filename);
    }

    /**
     * Parse YAML frontmatter if present at the start of the file.
     * Frontmatter is bounded by lines containing only '---'.
     */
    static parseFrontmatter(rawContent: string): { frontmatter: Record<string, any>; body: string } {
        const trimmed = rawContent.trimStart();
        if (!trimmed.startsWith('---')) {
            return { frontmatter: {}, body: rawContent };
        }

        const match = rawContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
        if (!match) {
            return { frontmatter: {}, body: rawContent };
        }

        const frontmatterBlock = match[1];
        const body = match[2];
        const frontmatter: Record<string, any> = {};

        // Lightweight, resilient YAML key-value parser (no unsafe eval)
        const lines = frontmatterBlock.split(/\r?\n/);
        for (const line of lines) {
            const colonIndex = line.indexOf(':');
            if (colonIndex > 0) {
                const key = line.slice(0, colonIndex).trim();
                let value = line.slice(colonIndex + 1).trim();

                // Strip quotes if present
                if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
                    value = value.slice(1, -1);
                }

                if (key) {
                    if (value.startsWith('{') && value.endsWith('}')) {
                        try {
                            frontmatter[key] = JSON.parse(value);
                        } catch {
                            frontmatter[key] = value;
                        }
                    } else if (value.startsWith('[') && value.endsWith(']')) {
                        const items = value
                            .slice(1, -1)
                            .split(',')
                            .map(s => s.trim().replace(/^['"]|['"]$/g, ''))
                            .filter(Boolean);
                        frontmatter[key] = items;
                    } else if (value.toLowerCase() === 'true') {
                        frontmatter[key] = true;
                    } else if (value.toLowerCase() === 'false') {
                        frontmatter[key] = false;
                    } else {
                        frontmatter[key] = value;
                    }
                }
            }
        }

        return { frontmatter, body };
    }

    /**
     * Serialize frontmatter object into a YAML header block
     */
    static serializeFrontmatter(frontmatter: Record<string, any>): string {
        const keys = Object.keys(frontmatter).filter(k => frontmatter[k] !== undefined && frontmatter[k] !== null && frontmatter[k] !== '');
        if (keys.length === 0) return '';

        const lines = ['---'];
        for (const key of keys) {
            const val = frontmatter[key];
            if (Array.isArray(val)) {
                const formattedItems = val.map(v => typeof v === 'string' && (v.includes(',') || v.includes(' ')) ? `"${v.replace(/"/g, '\\"')}"` : v).join(', ');
                lines.push(`${key}: [${formattedItems}]`);
            } else if (typeof val === 'object') {
                // Serialize structured metadata (e.g., sermonMedia) losslessly as JSON instead of "[object Object]"
                lines.push(`${key}: ${JSON.stringify(val)}`);
            } else if (typeof val === 'string' && (val.includes(':') || val.includes('\n') || val.includes('"') || val.includes('#'))) {
                lines.push(`${key}: "${val.replace(/"/g, '\\"')}"`);
            } else {
                lines.push(`${key}: ${val}`);
            }
        }
        lines.push('---');
        return lines.join('\n') + '\n\n';
    }

    /**
     * Convert Markdown file content into TipTap-compatible HTML
     */
    static markdownToHtml(rawMarkdown: string): ParsedMarkdown {
        const { frontmatter, body } = this.parseFrontmatter(rawMarkdown);
        const parser = this.getParser();
        const rawHtml = parser.render(body)
            // Convert GFM task list items (- [ ] / - [x]) into TipTap-compatible taskList HTML
            .replace(/<ul>\s*((?:<li>\s*\[[ xX]\]\s*[\s\S]*?<\/li>\s*)+)<\/ul>/g, (_m, inner: string) => {
                const items = inner.replace(
                    /<li>\s*\[([ xX])\]\s*([\s\S]*?)<\/li>/g,
                    (_li, check: string, text: string) => {
                        const checked = check.toLowerCase() === 'x' ? 'true' : 'false';
                        const bodyHtml = /^\s*<p[\s>]/i.test(text) ? text.trim() : `<p>${text.trim()}</p>`;
                        return `<li data-type="taskItem" data-checked="${checked}">${bodyHtml}</li>`;
                    }
                );
                return `<ul data-type="taskList">${items}</ul>`;
            });

        // Sanitize rendered HTML while preserving rich TipTap scripture tags, task lists, tables, and metadata
        const cleanHtml = DOMPurify.sanitize(rawHtml, {
            ADD_TAGS: ['mark', 'u', 's', 'sup', 'sub', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'colgroup', 'col', 'input', 'label'],
            ADD_ATTR: [
                'data-book',
                'data-chapter',
                'data-verse',
                'data-verse-end',
                'data-segments',
                'data-scripture',
                'data-asset-name',
                'data-type',
                'data-checked',
                'type',
                'checked',
                'colspan',
                'rowspan',
                'colwidth',
                'target',
                'rel',
                'class',
                'style'
            ]
        });

        // Re-append preserved HTML comments (DOMPurify strips comments by default)
        const preservedComments = body.match(/<!--\s*(?:parchments-meta:|audio-link:)[\s\S]*?-->/gi) || [];
        const finalHtml = preservedComments.length > 0
            ? `${cleanHtml}\n${preservedComments.join('\n')}`
            : cleanHtml;

        return {
            html: finalHtml,
            frontmatter,
            rawBody: body,
        };
    }

    /**
     * Convert TipTap HTML back to clean Markdown (preserving blank lines, empty headings, and metadata comments losslessly)
     */
    static htmlToMarkdown(html: string, frontmatter?: Record<string, any>): string {
        const td = this.getTurndown();

        // 1. Extract Parchments metadata comments BEFORE Turndown strips HTML comment nodes
        const metaComments = html.match(/<!--\s*(?:parchments-meta:|audio-link:)[\s\S]*?-->/gi) || [];

        // 2. Replace explicit blank paragraphs (<p></p>, <p><br></p>, <p>&nbsp;</p>), empty headings,
        //    and manual page breaks with safe placeholder tokens so Turndown never silently collapses or deletes them!
        const BLANK_P_TOKEN = 'PARCHMENTSBLANKPTOKEN';
        const PAGE_BREAK_TOKEN = 'PARCHMENTSPAGEBREAKTOKEN';
        const EMPTY_H_TOKEN = (lvl: string) => `PARCHMENTSEMPTYH${lvl}TOKEN`;

        const preparedHtml = html
            .replace(/<!--\s*(?:parchments-meta:|audio-link:)[\s\S]*?-->/gi, '')
            .replace(
                /<div[^>]*?(?:data-type=["']page-break["']|class=["'][^"']*\b(?:page-break|page-break-before|page-break-after|html2pdf__page-break)\b[^"']*["'])[^>]*>\s*<\/div>/gi,
                `<p>${PAGE_BREAK_TOKEN}</p>`
            )
            .replace(/<p[^>]*>\s*(?:<br\s*\/?>|&nbsp;|\u00A0)?\s*<\/p>/gi, `<p>${BLANK_P_TOKEN}</p>`)
            .replace(/<h([1-6])[^>]*>\s*(?:<br\s*\/?>|&nbsp;|\u00A0)?\s*<\/h\1>/gi, (_m, lvl: string) => `<p>${EMPTY_H_TOKEN(lvl)}</p>`);

        let markdown = td.turndown(preparedHtml)
            .replace(new RegExp(PAGE_BREAK_TOKEN, 'g'), '<div class="page-break" style="page-break-after: always"></div>')
            .replace(new RegExp(BLANK_P_TOKEN, 'g'), '<p><br></p>')
            .replace(/PARCHMENTSEMPTYH([1-6])TOKEN/g, (_m, lvl: string) => `<h${lvl}></h${lvl}>`);

        if (metaComments.length > 0) {
            markdown = `${markdown.trimEnd()}\n\n${metaComments.join('\n')}\n`;
        }

        // Prepend frontmatter if provided
        if (frontmatter && Object.keys(frontmatter).length > 0) {
            const fmString = this.serializeFrontmatter(frontmatter);
            markdown = fmString + markdown;
        }

        return markdown;
    }
}
