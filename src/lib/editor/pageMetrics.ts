export type PaperSize = 'a4' | 'letter';

export interface PaperSpec {
    id: PaperSize;
    label: string;
    shortLabel: string;
    dimensionsLabel: string;
    widthMm: number;
    heightMm: number;
    marginMm: number;
    /** Full page width/height in twips (1 inch = 1440 twips) for OOXML .docx */
    widthTwips: number;
    heightTwips: number;
    marginTwips: number;
    /** Printable inner area at 96 DPI CSS reference pixels */
    printableWidthPx: number;
    printableHeightPx: number;
    /** html2pdf.js jsPDF format */
    jsPdfFormat: 'a4' | 'letter';
}

const MM_TO_PX = 96 / 25.4;
const MM_TO_TWIPS = 1440 / 25.4;
const DEFAULT_MARGIN_MM = 15;

export const PAPER_SPECS: Record<PaperSize, PaperSpec> = {
    a4: {
        id: 'a4',
        label: 'A4 (210 × 297 mm)',
        shortLabel: 'A4',
        dimensionsLabel: '210 × 297 mm',
        widthMm: 210,
        heightMm: 297,
        marginMm: DEFAULT_MARGIN_MM,
        widthTwips: Math.round(210 * MM_TO_TWIPS),
        heightTwips: Math.round(297 * MM_TO_TWIPS),
        marginTwips: Math.round(DEFAULT_MARGIN_MM * MM_TO_TWIPS),
        printableWidthPx: (210 - DEFAULT_MARGIN_MM * 2) * MM_TO_PX,
        printableHeightPx: (297 - DEFAULT_MARGIN_MM * 2) * MM_TO_PX,
        jsPdfFormat: 'a4',
    },
    letter: {
        id: 'letter',
        label: 'US Letter (8.5 × 11 in)',
        shortLabel: 'Letter',
        dimensionsLabel: '8.5 × 11 in',
        widthMm: 215.9,
        heightMm: 279.4,
        marginMm: DEFAULT_MARGIN_MM,
        widthTwips: 12240,
        heightTwips: 15840,
        marginTwips: Math.round(DEFAULT_MARGIN_MM * MM_TO_TWIPS),
        printableWidthPx: (215.9 - DEFAULT_MARGIN_MM * 2) * MM_TO_PX,
        printableHeightPx: (279.4 - DEFAULT_MARGIN_MM * 2) * MM_TO_PX,
        jsPdfFormat: 'letter',
    },
};

const LETTER_REGIONS = new Set([
    'US', 'CA', 'MX', 'PH', 'CL', 'CO', 'VE', 'CR', 'PA', 'PR',
    'GT', 'SV', 'HN', 'NI', 'DO', 'BZ',
]);

/**
 * Offline, privacy-safe first-launch paper size detection from browser locale.
 * US/Canada/Mexico/Philippines/etc. -> US Letter; UK/Europe/Africa/Asia/rest of world -> A4.
 */
export function detectDefaultPaperSize(): PaperSize {
    try {
        const candidates: string[] = [];
        if (typeof navigator !== 'undefined') {
            if (navigator.language) candidates.push(navigator.language);
            if (Array.isArray(navigator.languages)) candidates.push(...navigator.languages);
        }
        if (typeof Intl !== 'undefined') {
            const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
            if (intlLocale) candidates.push(intlLocale);
        }
        for (const loc of candidates) {
            const match = loc.match(/[-_]([A-Za-z]{2})\b/);
            if (match && LETTER_REGIONS.has(match[1].toUpperCase())) {
                return 'letter';
            }
        }
    } catch {
        // Fallback to A4 safely
    }
    return 'a4';
}

/**
 * Computes effective vertical page height inside the live editor viewport.
 * When the editor text column is wider than the printed paper area (e.g., 832px vs 680px A4),
 * scales height proportionally so estimated page counts closely match printed pages.
 */
export function getEffectivePageHeightPx(pageSize: PaperSize, editorContentWidthPx: number): number {
    const spec = PAPER_SPECS[pageSize] || PAPER_SPECS.a4;
    if (!editorContentWidthPx || editorContentWidthPx <= 0) {
        return spec.printableHeightPx;
    }
    const widthRatio = spec.printableWidthPx / editorContentWidthPx;
    // Clamp gently so extreme narrow mobile widths don't explode page heights unrealistically
    const clampedRatio = Math.max(0.65, Math.min(1.4, widthRatio));
    return Math.round(spec.printableHeightPx * clampedRatio);
}
