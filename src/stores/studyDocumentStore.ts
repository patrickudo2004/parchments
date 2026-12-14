import { create } from 'zustand';
import {
    revokeDocumentUrls,
    type ParsedStudyDocument,
} from '@/lib/documents/studyDocumentParsers';

/**
 * In-memory (non-persisted) store for the currently loaded Study Document / Book / Slide Deck.
 * Keeps PDFs, EPUBs, PowerPoint decks, DOCX, spreadsheets, and images alive seamlessly when
 * the user switches between Right Sidebar tabs (e.g. Study Docs -> Bible Reader -> Study Docs)
 * or collapses Mini Mode's Study Docs dock, while preventing cross-note metadata bleed.
 */
interface StudyDocumentStoreState {
    doc: ParsedStudyDocument | null;
    ownerNoteId: string | null;
    pdfDoc: any | null;
    pdfNumPages: number;
    pdfPage: number;
    pdfZoom: number;
    pdfInvertDark: boolean;
    slideIndex: number;
    chapterIndex: number;
    activeSheetIdx: number;

    setLoadedDocument: (payload: {
        doc: ParsedStudyDocument;
        ownerNoteId: string | null;
        pdfDoc?: any | null;
        pdfNumPages?: number;
        pdfPage?: number;
        pdfZoom?: number;
        slideIndex?: number;
        chapterIndex?: number;
    }) => void;
    setPdfPage: (page: number | ((prev: number) => number)) => void;
    setPdfZoom: (zoom: number | ((prev: number) => number)) => void;
    setPdfInvertDark: (invert: boolean | ((prev: boolean) => boolean)) => void;
    setSlideIndex: (index: number | ((prev: number) => number)) => void;
    setChapterIndex: (index: number | ((prev: number) => number)) => void;
    setActiveSheetIdx: (index: number | ((prev: number) => number)) => void;
    clearDocument: () => void;
}

function disposeResources(doc: ParsedStudyDocument | null, pdfDoc: any | null) {
    if (doc?.objectUrls) {
        revokeDocumentUrls(doc.objectUrls);
    }
    if (pdfDoc?.destroy) {
        try {
            void pdfDoc.destroy();
        } catch {
            // ignore
        }
    }
}

export const useStudyDocumentStore = create<StudyDocumentStoreState>((set, get) => ({
    doc: null,
    ownerNoteId: null,
    pdfDoc: null,
    pdfNumPages: 0,
    pdfPage: 1,
    pdfZoom: 1.0,
    pdfInvertDark: false,
    slideIndex: 0,
    chapterIndex: 0,
    activeSheetIdx: 0,

    setLoadedDocument: ({
        doc,
        ownerNoteId,
        pdfDoc = null,
        pdfNumPages = 0,
        pdfPage = 1,
        pdfZoom = 1.0,
        slideIndex = 0,
        chapterIndex = 0,
    }) => {
        const prev = get();
        if (prev.doc !== doc || prev.pdfDoc !== pdfDoc) {
            disposeResources(prev.doc, prev.pdfDoc);
        }
        set({
            doc,
            ownerNoteId,
            pdfDoc,
            pdfNumPages,
            pdfPage,
            pdfZoom,
            slideIndex,
            chapterIndex,
            activeSheetIdx: 0,
        });
    },

    setPdfPage: (val) => set((s) => ({ pdfPage: typeof val === 'function' ? val(s.pdfPage) : val })),
    setPdfZoom: (val) => set((s) => ({ pdfZoom: typeof val === 'function' ? val(s.pdfZoom) : val })),
    setPdfInvertDark: (val) => set((s) => ({ pdfInvertDark: typeof val === 'function' ? val(s.pdfInvertDark) : val })),
    setSlideIndex: (val) => set((s) => ({ slideIndex: typeof val === 'function' ? val(s.slideIndex) : val })),
    setChapterIndex: (val) => set((s) => ({ chapterIndex: typeof val === 'function' ? val(s.chapterIndex) : val })),
    setActiveSheetIdx: (val) => set((s) => ({ activeSheetIdx: typeof val === 'function' ? val(s.activeSheetIdx) : val })),

    clearDocument: () => {
        const prev = get();
        disposeResources(prev.doc, prev.pdfDoc);
        set({
            doc: null,
            ownerNoteId: null,
            pdfDoc: null,
            pdfNumPages: 0,
            pdfPage: 1,
            slideIndex: 0,
            chapterIndex: 0,
            activeSheetIdx: 0,
        });
    },
}));
