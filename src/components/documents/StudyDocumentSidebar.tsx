import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    FileText,
    Upload,
    ChevronLeft,
    ChevronRight,
    ZoomIn,
    ZoomOut,
    RotateCw,
    Quote,
    BookmarkPlus,
    X,
    List,
    Loader2,
    FilePlus2,
    Search,
    Sun,
    Moon,
    Presentation,
    BookOpen,
    Image as ImageIcon,
    Table as TableIcon,
    StickyNote,
    FolderOpen,
    Maximize2,
    AlertCircle,
    FileDown,
} from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { useNoteStore } from '@/stores/noteStore';
import { useStudyDocumentStore } from '@/stores/studyDocumentStore';
import {
    STUDY_DOC_ACCEPT,
    STUDY_DOC_EXTENSIONS,
    detectStudyDocumentFormat,
    getFormatBadgeLabel,
    parseStudyDocumentBuffer,
    revokeDocumentUrls,
    type ParsedStudyDocument,
    type StudyDocumentMeta,
} from '@/lib/documents/studyDocumentParsers';
import { allowLocalMediaFile, isTauriDesktop } from '@/lib/window/miniWindowService';
import type { DocumentRefKind } from '@/components/editor/extensions/DocumentRefExtension';

interface StudyDocumentSidebarProps {
    compact?: boolean;
    onCloseCompact?: () => void;
}

function escapeHtmlText(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

export const StudyDocumentSidebar: React.FC<StudyDocumentSidebarProps> = ({
    compact = false,
    onCloseCompact,
}) => {
    const {
        activeEditor,
        showToast,
        pendingDocumentNav,
        requestDocumentNav,
        theme,
        isMobile,
        closeRightSidebar,
    } = useUIStore();
    const { currentNote, updateCurrentNoteMetadata } = useNoteStore();

    // Lifted into non-persisted store so switching between Study Docs & Bible Reader NEVER loses your open file!
    const {
        doc,
        ownerNoteId,
        pdfDoc,
        pdfNumPages,
        pdfPage,
        pdfZoom,
        pdfInvertDark,
        slideIndex,
        chapterIndex,
        activeSheetIdx,
        setLoadedDocument,
        setPdfPage,
        setPdfZoom,
        setPdfInvertDark,
        setSlideIndex,
        setChapterIndex,
        setActiveSheetIdx,
        clearDocument,
    } = useStudyDocumentStore();

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isDragOver, setIsDragOver] = useState(false);

    // Local transient viewport state
    const [pdfPageText, setPdfPageText] = useState('');
    const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const pdfRenderTaskRef = useRef<any>(null);
    const loadSeqRef = useRef(0);

    const [showSpeakerNotes, setShowSpeakerNotes] = useState(true);
    const [showToc, setShowToc] = useState(false);
    const [readerFontSize, setReaderFontSize] = useState(14);
    const [bookSearch, setBookSearch] = useState('');
    const [tableFilter, setTableFilter] = useState('');

    // Image viewer state
    const [imgZoom, setImgZoom] = useState(1);
    const [imgRotation, setImgRotation] = useState(0);
    const [imgPan, setImgPan] = useState({ x: 0, y: 0 });
    const imgDragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
        active: false,
        startX: 0,
        startY: 0,
        origX: 0,
        origY: 0,
    });

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const docScrollRef = useRef<HTMLDivElement | null>(null);
    const pdfScrollRef = useRef<HTMLDivElement | null>(null);
    const imageCanvasRef = useRef<HTMLDivElement | null>(null);

    const savedDocMeta = currentNote?.metadata?.studyDocument as StudyDocumentMeta | undefined;

    // Cancel any in-flight PDF paint task cleanly on unmount (without destroying the shared store document!)
    useEffect(() => {
        return () => {
            if (pdfRenderTaskRef.current?.cancel) {
                try {
                    pdfRenderTaskRef.current.cancel();
                } catch {
                    // ignore
                }
            }
        };
    }, []);

    // Native non-passive wheel listener for smooth image zoom without React 19 passive warning
    useEffect(() => {
        const el = imageCanvasRef.current;
        if (!el || doc?.format !== 'image') return;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.15 : -0.15;
            setImgZoom((z) => Math.max(0.25, Math.min(4, +(z + delta).toFixed(2))));
        };
        el.addEventListener('wheel', onWheel, { passive: false });
        return () => el.removeEventListener('wheel', onWheel);
    }, [doc?.format]);

    const persistDocPosition = useCallback(
        (updates: Partial<StudyDocumentMeta>, expectedOwnerNoteId?: string | null) => {
            const note = useNoteStore.getState().currentNote;
            if (!note) return;
            const targetOwner = expectedOwnerNoteId !== undefined ? expectedOwnerNoteId : useStudyDocumentStore.getState().ownerNoteId;
            // Prevent cross-note metadata corruption when switching notes while another note's doc stays open!
            if (targetOwner && note.id !== targetOwner) return;

            const activeDoc = useStudyDocumentStore.getState().doc;
            const prev = (note.metadata?.studyDocument || {}) as Partial<StudyDocumentMeta>;
            const nextFileName = updates.fileName ?? activeDoc?.fileName ?? prev.fileName;
            const nextFormat = updates.format ?? activeDoc?.format ?? prev.format;
            if (!nextFileName || !nextFormat) return;

            const isNewFile = prev.fileName !== nextFileName || prev.format !== nextFormat;
            const nextLocalPath =
                updates.localPath !== undefined
                    ? updates.localPath
                    : isNewFile
                        ? activeDoc?.localPath
                        : (activeDoc?.localPath ?? prev.localPath);
            const nextLastPage =
                updates.lastPage !== undefined ? updates.lastPage : isNewFile ? undefined : prev.lastPage;
            const nextLastSlide =
                updates.lastSlide !== undefined ? updates.lastSlide : isNewFile ? undefined : prev.lastSlide;
            const nextLastChapter =
                updates.lastChapter !== undefined ? updates.lastChapter : isNewFile ? undefined : prev.lastChapter;

            // Short-circuit if nothing actually changed to prevent redundant store updates
            if (
                prev.fileName === nextFileName &&
                prev.format === nextFormat &&
                prev.localPath === nextLocalPath &&
                prev.lastPage === nextLastPage &&
                prev.lastSlide === nextLastSlide &&
                prev.lastChapter === nextLastChapter
            ) {
                return;
            }

            const nextMeta: StudyDocumentMeta = {
                fileName: nextFileName,
                format: nextFormat,
                ...(nextLocalPath ? { localPath: nextLocalPath } : {}),
                ...(nextLastPage !== undefined ? { lastPage: nextLastPage } : {}),
                ...(nextLastSlide !== undefined ? { lastSlide: nextLastSlide } : {}),
                ...(nextLastChapter !== undefined ? { lastChapter: nextLastChapter } : {}),
                updatedAt: Date.now(),
            };

            updateCurrentNoteMetadata({
                studyDocument: nextMeta,
            });
        },
        [updateCurrentNoteMetadata]
    );

    const loadBuffer = useCallback(
        async (buffer: ArrayBuffer, fileName: string, localPath?: string, restorePos?: Partial<StudyDocumentMeta>) => {
            const mySeq = ++loadSeqRef.current;
            setLoading(true);
            setError(null);
            let parsed: ParsedStudyDocument | null = null;
            let loadedPdfDoc: any = null;
            try {
                if (pdfRenderTaskRef.current?.cancel) {
                    try {
                        pdfRenderTaskRef.current.cancel();
                    } catch {
                        // ignore
                    }
                }

                parsed = await parseStudyDocumentBuffer(buffer, fileName, localPath);
                if (mySeq !== loadSeqRef.current) {
                    revokeDocumentUrls(parsed.objectUrls);
                    return;
                }
                const noteIdAtLoad = useNoteStore.getState().currentNote?.id || null;

                let numPages = 0;
                let startPage = 1;
                let initialZoom = compact ? 0.65 : 0.75;

                if (parsed.format === 'pdf' && parsed.pdfData) {
                    const pdfjs = await import('pdfjs-dist');
                    const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
                    pdfjs.GlobalWorkerOptions.workerSrc = workerMod.default;
                    const dataCopy = new Uint8Array(parsed.pdfData.byteLength);
                    dataCopy.set(parsed.pdfData);
                    const loadingTask = pdfjs.getDocument({ data: dataCopy });
                    loadedPdfDoc = await loadingTask.promise;
                    if (mySeq !== loadSeqRef.current) {
                        try { loadedPdfDoc.destroy?.(); } catch {}
                        revokeDocumentUrls(parsed.objectUrls);
                        return;
                    }
                    numPages = loadedPdfDoc.numPages;
                    startPage = Math.max(1, Math.min(numPages, restorePos?.lastPage || 1));
                    try {
                        const firstPage = await loadedPdfDoc.getPage(startPage);
                        const unscaled = firstPage.getViewport({ scale: 1 });
                        const availW = Math.max(260, (pdfScrollRef.current?.clientWidth || (compact ? 380 : 340)) - 28);
                        initialZoom = Math.max(0.5, Math.min(1.25, +(availW / Math.max(1, unscaled.width)).toFixed(2)));
                    } catch {
                        initialZoom = compact ? 0.65 : 0.75;
                    }
                }

                if (mySeq !== loadSeqRef.current) {
                    try { loadedPdfDoc?.destroy?.(); } catch {}
                    revokeDocumentUrls(parsed.objectUrls);
                    return;
                }

                const startSlide = parsed.slides
                    ? Math.max(0, Math.min(parsed.slides.length - 1, (restorePos?.lastSlide || 1) - 1))
                    : 0;
                const startCh = parsed.chapters
                    ? Math.max(0, Math.min(parsed.chapters.length - 1, restorePos?.lastChapter || 0))
                    : 0;

                if (parsed.chapters) {
                    setShowToc(false);
                    setBookSearch('');
                }

                setTableFilter('');
                setImgZoom(1);
                setImgRotation(0);
                setImgPan({ x: 0, y: 0 });

                setLoadedDocument({
                    doc: parsed,
                    ownerNoteId: noteIdAtLoad,
                    pdfDoc: loadedPdfDoc,
                    pdfNumPages: numPages,
                    pdfPage: startPage,
                    pdfZoom: initialZoom,
                    slideIndex: startSlide,
                    chapterIndex: startCh,
                });

                persistDocPosition(
                    {
                        fileName: parsed.fileName,
                        format: parsed.format,
                        localPath: parsed.localPath,
                        lastPage: parsed.format === 'pdf' ? startPage : undefined,
                        lastSlide: parsed.slides ? startSlide + 1 : undefined,
                        lastChapter: parsed.chapters ? startCh : undefined,
                    },
                    noteIdAtLoad
                );
            } catch (err: any) {
                try { loadedPdfDoc?.destroy?.(); } catch {}
                if (parsed) revokeDocumentUrls(parsed.objectUrls);
                if (mySeq === loadSeqRef.current) {
                    console.error('[StudyDocumentSidebar] Parse error:', err);
                    setError(err?.message || 'Could not open this document.');
                }
            } finally {
                if (mySeq === loadSeqRef.current) {
                    setLoading(false);
                }
            }
        },
        [compact, persistDocPosition, setLoadedDocument]
    );

    const handleFilePicked = useCallback(
        async (file: File) => {
            const buffer = await file.arrayBuffer();
            await loadBuffer(buffer, file.name);
        },
        [loadBuffer]
    );

    const openLocalPathOnDesktop = useCallback(
        async (localPath: string, restorePos?: Partial<StudyDocumentMeta>) => {
            setLoading(true);
            setError(null);
            try {
                await allowLocalMediaFile(localPath);
                const { convertFileSrc } = await import('@tauri-apps/api/core');
                const assetUrl = convertFileSrc(localPath);
                const res = await fetch(assetUrl);
                if (!res.ok) throw new Error(`Desktop file read failed (HTTP ${res.status})`);
                const buffer = await res.arrayBuffer();
                const fileName = localPath.split(/[\\/]/).pop() || 'document';
                await loadBuffer(buffer, fileName, localPath, restorePos);
            } catch (err: any) {
                console.error('[StudyDocumentSidebar] Desktop open error:', err);
                setError(err?.message || 'Unable to read local document file.');
                setLoading(false);
            }
        },
        [loadBuffer]
    );

    const handleBrowseClick = async () => {
        if (isTauriDesktop()) {
            try {
                const { open } = await import('@tauri-apps/plugin-dialog');
                const selected = await open({
                    multiple: false,
                    title: 'Open Study Book, Slides, PDF, Document or Image',
                    filters: [
                        { name: 'All Study Documents', extensions: STUDY_DOC_EXTENSIONS },
                        { name: 'PDF & E-Books', extensions: ['pdf', 'epub', 'fb2'] },
                        { name: 'Presentation Slides', extensions: ['pptx', 'odp'] },
                        { name: 'Documents & Tables', extensions: ['docx', 'odt', 'rtf', 'md', 'txt', 'html', 'xlsx', 'csv', 'tsv'] },
                        { name: 'Images & Diagrams', extensions: ['jpg', 'jpeg', 'png', 'webp', 'svg', 'gif', 'bmp', 'avif'] },
                    ],
                });
                if (typeof selected === 'string' && selected) {
                    await openLocalPathOnDesktop(selected);
                }
                return;
            } catch (err) {
                console.warn('[StudyDocumentSidebar] Native dialog fallback to file input:', err);
            }
        }
        fileInputRef.current?.click();
    };

    // Render active PDF page to canvas + extract selectable text
    useEffect(() => {
        if (!doc || doc.format !== 'pdf' || !pdfDoc || !pdfCanvasRef.current) return;
        let cancelled = false;

        const renderPage = async () => {
            try {
                if (pdfRenderTaskRef.current?.cancel) {
                    try {
                        pdfRenderTaskRef.current.cancel();
                    } catch {
                        // ignore
                    }
                }
                const page = await pdfDoc.getPage(pdfPage);
                if (cancelled) return;

                const dpr = Math.min(window.devicePixelRatio || 1, 2);
                const viewport = page.getViewport({ scale: pdfZoom * dpr });
                const canvas = pdfCanvasRef.current;
                if (!canvas) return;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;

                canvas.width = Math.floor(viewport.width);
                canvas.height = Math.floor(viewport.height);
                canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
                canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;

                const renderTask = page.render({ canvasContext: ctx, viewport });
                pdfRenderTaskRef.current = renderTask;
                await renderTask.promise;

                if (cancelled) return;
                const textContent = await page.getTextContent();
                if (!cancelled) {
                    const str = (textContent.items || [])
                        .map((item: any) => ('str' in item ? item.str : ''))
                        .join(' ')
                        .replace(/\s+/g, ' ')
                        .trim();
                    setPdfPageText(str);
                }
            } catch (err: any) {
                if (err?.name !== 'RenderingCancelledException') {
                    console.warn('[StudyDocumentSidebar] PDF render warning:', err);
                }
            }
        };

        void renderPage();
        persistDocPosition({ lastPage: pdfPage }, ownerNoteId);

        return () => {
            cancelled = true;
        };
    }, [doc, pdfDoc, pdfPage, pdfZoom, ownerNoteId, persistDocPosition]);

    // Persist slide / chapter changes
    useEffect(() => {
        if (!doc) return;
        if (doc.slides) persistDocPosition({ lastSlide: slideIndex + 1 }, ownerNoteId);
        if (doc.chapters) persistDocPosition({ lastChapter: chapterIndex }, ownerNoteId);
    }, [doc, slideIndex, chapterIndex, ownerNoteId, persistDocPosition]);

    // Respond to clickable citation chips (📄 p. 42, 🎞 Slide 5, 📖 Ch. 3, 📑 Section)
    useEffect(() => {
        if (!pendingDocumentNav) return;

        if (!doc) {
            // If we have a saved desktop path for this note, auto-reload it and jump!
            if (isTauriDesktop() && savedDocMeta?.localPath) {
                const hasSectionJump = Boolean(pendingDocumentNav.section);
                void openLocalPathOnDesktop(savedDocMeta.localPath, {
                    lastPage: pendingDocumentNav.page,
                    lastSlide: pendingDocumentNav.slide,
                    lastChapter: pendingDocumentNav.page ? pendingDocumentNav.page - 1 : undefined,
                });
                // Preserve section-jump nav until the document finishes mounting so heading scroll fires!
                if (!hasSectionJump) {
                    requestDocumentNav(null);
                }
            } else {
                showToast(
                    `Open ${savedDocMeta?.fileName || 'your study document'} to jump to ${pendingDocumentNav.label || 'citation'}`,
                    'info'
                );
                requestDocumentNav(null);
            }
            return;
        }

        if (doc.format === 'pdf' && pendingDocumentNav.page) {
            const target = Math.max(1, Math.min(pdfNumPages || 1, pendingDocumentNav.page));
            setPdfPage(target);
            showToast(`Jumped to page ${target}`, 'info');
        } else if (doc.slides && pendingDocumentNav.slide) {
            const target = Math.max(0, Math.min(doc.slides.length - 1, pendingDocumentNav.slide - 1));
            setSlideIndex(target);
            showToast(`Jumped to Slide ${target + 1}`, 'info');
        } else if (doc.chapters && pendingDocumentNav.page) {
            const target = Math.max(0, Math.min(doc.chapters.length - 1, pendingDocumentNav.page - 1));
            setChapterIndex(target);
            showToast(`Jumped to Chapter ${target + 1}`, 'info');
        } else if (pendingDocumentNav.section && docScrollRef.current) {
            const el = docScrollRef.current.querySelector(`#${CSS.escape(pendingDocumentNav.section)}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                showToast(`Jumped to ${pendingDocumentNav.label || 'section'}`, 'info');
            }
        }
        requestDocumentNav(null);
    }, [pendingDocumentNav, doc, pdfNumPages, savedDocMeta, openLocalPathOnDesktop, requestDocumentNav, showToast]);

    // ─── Note Insertion Helpers ────────────────────────────────────────────────

    const insertCitationChip = (opts: {
        kind: DocumentRefKind;
        label: string;
        page?: number;
        slide?: number;
        section?: string;
    }) => {
        if (!activeEditor || activeEditor.isDestroyed) {
            showToast('Open a note first to insert citations', 'info');
            return;
        }
        activeEditor
            .chain()
            .focus()
            .insertDocumentRef({
                kind: opts.kind,
                label: opts.label,
                fileName: doc?.fileName || null,
                page: opts.page ?? null,
                slide: opts.slide ?? null,
                section: opts.section ?? null,
            })
            .run();
        showToast(`Inserted citation ${opts.label}`, 'success');
    };

    const insertBlockquoteWithChip = (
        quoteText: string,
        sourceCaption: string,
        chip?: { kind: DocumentRefKind; label: string; page?: number; slide?: number; section?: string }
    ) => {
        if (!activeEditor || activeEditor.isDestroyed) {
            showToast('Open a note first to insert quotes', 'info');
            return;
        }
        const cleaned = quoteText.trim();
        if (!cleaned) {
            showToast('No text available to quote here', 'info');
            return;
        }
        const html = `<blockquote><p>${escapeHtmlText(cleaned)}</p><p><strong>— ${escapeHtmlText(sourceCaption)}</strong></p></blockquote><p></p>`;
        const chain = activeEditor.chain().focus().insertContent(html);
        if (chip) {
            chain.insertDocumentRef({
                kind: chip.kind,
                label: chip.label,
                fileName: doc?.fileName || null,
                page: chip.page ?? null,
                slide: chip.slide ?? null,
                section: chip.section ?? null,
            });
        }
        chain.run();
        showToast('Quoted into your note', 'success');
    };

    const getSelectionOrFallback = (fallbackText: string): string => {
        const sel = window.getSelection()?.toString()?.trim();
        if (sel && sel.length >= 2) return sel;
        return fallbackText.slice(0, 650) + (fallbackText.length > 650 ? '…' : '');
    };

    const handleInsertImageIntoNote = async () => {
        if (!doc?.imageUrl || !activeEditor || activeEditor.isDestroyed) {
            showToast('Open a note first to insert image', 'info');
            return;
        }
        try {
            const res = await fetch(doc.imageUrl);
            const blob = await res.blob();
            const dataUrl = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(String(reader.result || ''));
                reader.onerror = () => reject(new Error('Failed to encode image'));
                reader.readAsDataURL(blob);
            });
            // Insert image followed by a fresh paragraph so sequential image inserts NEVER overwrite a selected image!
            activeEditor
                .chain()
                .focus()
                .insertContent([
                    { type: 'image', attrs: { src: dataUrl, alt: doc.fileName } },
                    { type: 'paragraph' },
                ])
                .run();
            showToast(`Inserted ${doc.fileName} into note`, 'success');
        } catch (err) {
            console.error('[StudyDocumentSidebar] Insert image error:', err);
            showToast('Could not insert image into note', 'error');
        }
    };

    const handleImportSlideDeckOutline = () => {
        if (!doc?.slides || !activeEditor || activeEditor.isDestroyed) {
            showToast('Open a note first to import slides', 'info');
            return;
        }
        const sections = doc.slides.map((s) => {
            const items = s.blocks.map((b) => `<li>${escapeHtmlText(b)}</li>`).join('');
            const notesHtml = s.notes
                ? `<blockquote><p><em>Speaker Notes:</em> ${escapeHtmlText(s.notes)}</p></blockquote>`
                : '';
            return `<h3>Slide ${s.index}: ${escapeHtmlText(s.title)}</h3>${items ? `<ul>${items}</ul>` : ''}${notesHtml}`;
        });
        activeEditor.chain().focus().insertContent(sections.join('') + '<p></p>').run();
        showToast(`Imported ${doc.slides.length} slides into note`, 'success');
    };

    const handleImportDocumentIntoNote = () => {
        if (!doc?.html || !activeEditor || activeEditor.isDestroyed) {
            showToast('Open a note first to import document text', 'info');
            return;
        }
        activeEditor.chain().focus().insertContent(`${doc.html}<p></p>`).run();
        showToast(`Imported ${doc.fileName} into note`, 'success');
    };

    // Filtered EPUB chapters when searching
    const epubSearchMatches = useMemo(() => {
        if (!doc?.chapters || !bookSearch.trim()) return [];
        const q = bookSearch.trim().toLowerCase();
        return doc.chapters
            .filter((c) => c.plainText.toLowerCase().includes(q) || c.title.toLowerCase().includes(q))
            .slice(0, 12);
    }, [doc?.chapters, bookSearch]);

    // Filtered table rows for CSV/TSV/XLSX
    const activeSheet = doc?.sheets?.[activeSheetIdx] || null;
    const filteredSheetRows = useMemo(() => {
        if (!activeSheet) return [];
        const q = tableFilter.trim().toLowerCase();
        const indexed = activeSheet.rows.map((cells, idx) => ({ rowNum: idx + 2, cells }));
        if (!q) return indexed.slice(0, 250);
        return indexed.filter((r) => r.cells.some((c) => c.toLowerCase().includes(q))).slice(0, 250);
    }, [activeSheet, tableFilter]);

    const currentSlide = doc?.slides?.[slideIndex] || null;
    const currentChapter = doc?.chapters?.[chapterIndex] || null;

    const handleDrop = (e: React.DragEvent) => {
        if (!e.dataTransfer?.types || !Array.from(e.dataTransfer.types).includes('Files')) {
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(false);
        const file = e.dataTransfer?.files?.[0];
        if (!file) return;
        if (!detectStudyDocumentFormat(file.name)) {
            setError(
                `Unsupported file type (${file.name}). Drop a PDF, EPUB, PPTX, ODP, DOCX, ODT, RTF, XLSX, CSV, MD, TXT, HTML, or Image.`
            );
            showToast('Unsupported study document format', 'error');
            return;
        }
        void handleFilePicked(file);
    };

    const handleCloseDocument = () => {
        clearDocument();
        setError(null);
    };

    return (
        <div
            data-testid="study-document-sidebar"
            onDragOver={(e) => {
                if (!e.dataTransfer?.types || !Array.from(e.dataTransfer.types).includes('Files')) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                if (!isDragOver) setIsDragOver(true);
            }}
            onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setIsDragOver(false);
                }
            }}
            onDrop={handleDrop}
            className={`h-full w-full flex flex-col bg-light-surface dark:bg-dark-surface text-light-text-primary dark:text-dark-text-primary overflow-hidden relative ${
                isDragOver ? 'ring-2 ring-inset ring-primary bg-primary/5' : ''
            }`}
        >
            {/* Hidden Web/Mobile File Input */}
            <input
                ref={fileInputRef}
                data-testid="study-doc-file-input"
                type="file"
                accept={STUDY_DOC_ACCEPT}
                className="hidden"
                onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFilePicked(f);
                    e.target.value = '';
                }}
            />

            {/* Header Bar */}
            <div className="px-3 py-2 border-b border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                    <FileText size={15} className="text-primary shrink-0" />
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold truncate">
                                {doc ? doc.fileName : 'Study Docs & Slides'}
                            </span>
                            {doc && (
                                <span
                                    data-testid="study-doc-format-badge"
                                    className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[9px] font-black uppercase tracking-wider shrink-0"
                                >
                                    {getFormatBadgeLabel(doc.format)}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                    <button
                        type="button"
                        data-testid="study-doc-open-btn"
                        onClick={handleBrowseClick}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primary/15 text-primary hover:bg-primary/25 text-[10px] font-black uppercase tracking-wider cursor-pointer"
                        title="Open PDF, EPUB, Slides, Word, Excel, CSV, Markdown, or Image"
                    >
                        <FolderOpen size={12} />
                        <span>Open</span>
                    </button>
                    {doc && (
                        <button
                            type="button"
                            data-testid="study-doc-close-btn"
                            onClick={handleCloseDocument}
                            className="p-1 rounded-lg text-light-text-secondary hover:text-red-500 hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                            title="Close Current Document"
                        >
                            <X size={13} />
                        </button>
                    )}
                    {compact && onCloseCompact && (
                        <button
                            type="button"
                            onClick={onCloseCompact}
                            className="p-1 rounded-lg text-light-text-secondary hover:text-primary cursor-pointer"
                            title="Hide Study Reader Dock"
                        >
                            <X size={13} />
                        </button>
                    )}
                    {!compact && isMobile && (
                        <button
                            type="button"
                            data-testid="study-doc-mobile-close-sidebar-btn"
                            onClick={closeRightSidebar}
                            className="p-1 rounded-lg text-light-text-secondary hover:text-primary cursor-pointer"
                            title="Close Study Docs Drawer"
                            aria-label="Close Study Docs Drawer"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>
            </div>

            {/* Error Banner */}
            {error && (
                <div
                    data-testid="study-doc-error"
                    className="mx-3 mt-2 p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs flex items-start gap-2 shrink-0"
                >
                    <AlertCircle size={15} className="shrink-0 mt-0.5" />
                    <span className="flex-1 leading-snug">{error}</span>
                    <button type="button" onClick={() => setError(null)} className="cursor-pointer opacity-70 hover:opacity-100">
                        <X size={13} />
                    </button>
                </div>
            )}

            {/* Loading Overlay */}
            {loading && (
                <div className="flex-1 flex flex-col items-center justify-center gap-2 p-6 text-center">
                    <Loader2 size={24} className="animate-spin text-primary" />
                    <p className="text-xs font-bold opacity-70">Opening study material locally…</p>
                </div>
            )}

            {/* Empty / Welcome Drop Zone (No Blank Dead Ends) */}
            {!loading && !doc && (
                <div className="flex-1 overflow-y-auto p-4 flex flex-col justify-between gap-4">
                    <div className="space-y-4">
                        {/* Resume Saved Desktop Doc if attached to note */}
                        {savedDocMeta && (
                            <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/25 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-300">
                                        Last Attached to Note
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-[9px] font-bold uppercase text-indigo-600 dark:text-indigo-300">
                                        {getFormatBadgeLabel(savedDocMeta.format)}
                                    </span>
                                </div>
                                <p className="text-xs font-bold truncate">{savedDocMeta.fileName}</p>
                                {isTauriDesktop() && savedDocMeta.localPath ? (
                                    <button
                                        type="button"
                                        onClick={() => openLocalPathOnDesktop(savedDocMeta.localPath!, savedDocMeta)}
                                        className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                        Resume Where You Left Off
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={handleBrowseClick}
                                        className="w-full py-1.5 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary text-[11px] font-bold cursor-pointer"
                                    >
                                        Re-open Local File
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Drop Zone */}
                        <button
                            type="button"
                            onClick={handleBrowseClick}
                            className="w-full p-6 rounded-2xl border-2 border-dashed border-light-border dark:border-dark-border hover:border-primary/60 bg-light-background/50 dark:bg-dark-background/50 flex flex-col items-center justify-center text-center gap-2.5 transition-colors cursor-pointer group"
                        >
                            <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary flex items-center justify-center group-hover:scale-105 transition-transform">
                                <Upload size={20} />
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-extrabold">Drop a Book, Slide Deck, or Study Doc</p>
                                <p className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                                    Read side-by-side with your notes, quote passages, and drop clickable page/slide citations — 100% offline.
                                </p>
                            </div>
                        </button>

                        {/* Supported Formats Matrix */}
                        <div className="space-y-2">
                            <p className="text-[10px] font-black uppercase tracking-widest opacity-55">Supported Study Formats</p>
                            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                                <div className="p-2 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border flex items-center gap-2">
                                    <BookOpen size={14} className="text-amber-500 shrink-0" />
                                    <div className="min-w-0">
                                        <p className="font-bold truncate">Books & PDFs</p>
                                        <p className="text-[10px] opacity-60 truncate">PDF · EPUB · FB2</p>
                                    </div>
                                </div>
                                <div className="p-2 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border flex items-center gap-2">
                                    <Presentation size={14} className="text-indigo-500 shrink-0" />
                                    <div className="min-w-0">
                                        <p className="font-bold truncate">Slide Decks</p>
                                        <p className="text-[10px] opacity-60 truncate">PPTX · ODP + Notes</p>
                                    </div>
                                </div>
                                <div className="p-2 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border flex items-center gap-2">
                                    <FileText size={14} className="text-blue-500 shrink-0" />
                                    <div className="min-w-0">
                                        <p className="font-bold truncate">Documents</p>
                                        <p className="text-[10px] opacity-60 truncate">DOCX · ODT · RTF · MD</p>
                                    </div>
                                </div>
                                <div className="p-2 rounded-xl bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border flex items-center gap-2">
                                    <TableIcon size={14} className="text-emerald-500 shrink-0" />
                                    <div className="min-w-0">
                                        <p className="font-bold truncate">Data & Images</p>
                                        <p className="text-[10px] opacity-60 truncate">XLSX · CSV · PNG · JPG</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <p className="text-[10px] opacity-50 text-center">
                        Files stay strictly on your device — never uploaded to any server.
                    </p>
                </div>
            )}

            {/* ═══ 1. PDF VIEWPORT ═══ */}
            {!loading && doc?.format === 'pdf' && (
                <div className="flex-1 min-h-0 flex flex-col">
                    {/* PDF Controls */}
                    <div className="px-2.5 py-1.5 border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-1.5 bg-light-background/40 dark:bg-dark-background/40 shrink-0">
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                data-testid="pdf-prev-btn"
                                disabled={pdfPage <= 1}
                                onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface disabled:opacity-30 cursor-pointer"
                                title="Previous Page"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <span data-testid="pdf-page-indicator" className="text-[11px] font-mono font-bold px-1">
                                {pdfPage} / {pdfNumPages}
                            </span>
                            <button
                                type="button"
                                data-testid="pdf-next-btn"
                                disabled={pdfPage >= pdfNumPages}
                                onClick={() => setPdfPage((p) => Math.min(pdfNumPages, p + 1))}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface disabled:opacity-30 cursor-pointer"
                                title="Next Page"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => setPdfZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                                title="Zoom Out"
                            >
                                <ZoomOut size={13} />
                            </button>
                            <span className="text-[10px] font-mono opacity-75">{Math.round(pdfZoom * 100)}%</span>
                            <button
                                type="button"
                                onClick={() => setPdfZoom((z) => Math.min(2.4, +(z + 0.15).toFixed(2)))}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                                title="Zoom In"
                            >
                                <ZoomIn size={13} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setPdfInvertDark((v) => !v)}
                                className={`p-1 rounded cursor-pointer ${pdfInvertDark ? 'bg-primary/15 text-primary' : 'opacity-70 hover:opacity-100'}`}
                                title="Toggle Night Reading Filter"
                            >
                                {pdfInvertDark || theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
                            </button>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                data-testid="study-doc-cite-btn"
                                onClick={() => insertCitationChip({ kind: 'pdf', label: `p. ${pdfPage}`, page: pdfPage })}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/25 text-[10px] font-bold cursor-pointer"
                                title="Insert clickable page citation chip"
                            >
                                <BookmarkPlus size={11} />
                                <span>Cite p.{pdfPage}</span>
                            </button>
                            <button
                                type="button"
                                data-testid="study-doc-quote-btn"
                                onClick={() =>
                                    insertBlockquoteWithChip(
                                        pdfPageText || `Page ${pdfPage} of ${doc.fileName}`,
                                        `${doc.fileName}, p. ${pdfPage}`,
                                        { kind: 'pdf', label: `p. ${pdfPage}`, page: pdfPage }
                                    )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary/15 text-primary hover:bg-primary/25 text-[10px] font-bold cursor-pointer"
                                title="Quote extracted text from this page"
                            >
                                <Quote size={11} />
                                <span>Quote</span>
                            </button>
                        </div>
                    </div>

                    {/* PDF Canvas Container (avoid flex justify-center on overflow-auto so zoomed left edges stay reachable) */}
                    <div
                        ref={pdfScrollRef}
                        className="flex-1 min-h-0 overflow-auto p-3 bg-neutral-200/70 dark:bg-black/40"
                    >
                        <canvas
                            ref={pdfCanvasRef}
                            data-testid="pdf-render-canvas"
                            className={`mx-auto block rounded shadow-lg bg-white max-w-none transition-[filter] ${
                                pdfInvertDark ? 'invert hue-rotate-180 brightness-95 contrast-95' : ''
                            }`}
                        />
                    </div>
                </div>
            )}

            {/* ═══ 2. PRESENTATION SLIDE DECK VIEWPORT (.pptx / .odp) ═══ */}
            {!loading && doc?.slides && currentSlide && (
                <div className="flex-1 min-h-0 flex flex-col">
                    {/* Slide Toolbar */}
                    <div className="px-2.5 py-1.5 border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-1.5 bg-light-background/40 dark:bg-dark-background/40 shrink-0">
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                data-testid="slide-prev-btn"
                                disabled={slideIndex <= 0}
                                onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface disabled:opacity-30 cursor-pointer"
                                title="Previous Slide"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <span data-testid="slide-indicator" className="text-[11px] font-mono font-bold px-1">
                                Slide {currentSlide.index} / {doc.slides.length}
                            </span>
                            <button
                                type="button"
                                data-testid="slide-next-btn"
                                disabled={slideIndex >= doc.slides.length - 1}
                                onClick={() => setSlideIndex((i) => Math.min(doc.slides!.length - 1, i + 1))}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface disabled:opacity-30 cursor-pointer"
                                title="Next Slide"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                data-testid="study-doc-cite-btn"
                                onClick={() =>
                                    insertCitationChip({
                                        kind: 'slide',
                                        label: `Slide ${currentSlide.index}`,
                                        slide: currentSlide.index,
                                    })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/25 text-[10px] font-bold cursor-pointer"
                            >
                                <BookmarkPlus size={11} />
                                <span>Cite</span>
                            </button>
                            <button
                                type="button"
                                data-testid="study-doc-quote-btn"
                                onClick={() =>
                                    insertBlockquoteWithChip(
                                        [currentSlide.title, ...currentSlide.blocks].join('\n'),
                                        `${doc.fileName} — Slide ${currentSlide.index}`,
                                        { kind: 'slide', label: `Slide ${currentSlide.index}`, slide: currentSlide.index }
                                    )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary/15 text-primary hover:bg-primary/25 text-[10px] font-bold cursor-pointer"
                            >
                                <Quote size={11} />
                                <span>Quote</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleImportSlideDeckOutline}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border hover:border-primary/50 text-[10px] font-bold cursor-pointer"
                                title="Import all slides & speaker notes into your active note"
                            >
                                <FilePlus2 size={11} />
                                <span>Outline</span>
                            </button>
                        </div>
                    </div>

                    {/* Slide Card & Speaker Notes */}
                    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
                        <div
                            data-testid="slide-card-view"
                            className="rounded-2xl border border-light-border dark:border-dark-border bg-gradient-to-br from-light-background to-light-surface dark:from-[#161a24] dark:to-[#10131b] shadow-md p-4 min-h-[210px] flex flex-col justify-between gap-3"
                        >
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 text-[10px] font-black uppercase tracking-wider">
                                        Slide {currentSlide.index}
                                    </span>
                                    <span className="text-[10px] opacity-50 uppercase font-bold">{doc.format}</span>
                                </div>
                                <h3 className="text-base font-extrabold leading-snug text-light-text-primary dark:text-dark-text-primary">
                                    {currentSlide.title}
                                </h3>
                                {currentSlide.blocks.length > 0 && (
                                    <ul className="space-y-1.5 text-xs leading-relaxed text-light-text-secondary dark:text-dark-text-secondary list-disc pl-4">
                                        {currentSlide.blocks.map((block, i) => (
                                            <li key={i}>{block}</li>
                                        ))}
                                    </ul>
                                )}
                                {currentSlide.imageUrls.length > 0 && (
                                    <div className="grid grid-cols-1 gap-2 pt-1">
                                        {currentSlide.imageUrls.map((url, idx) => (
                                            <img
                                                key={idx}
                                                src={url}
                                                alt={`Slide ${currentSlide.index} visual ${idx + 1}`}
                                                className="max-h-56 w-auto mx-auto rounded-lg border border-light-border dark:border-dark-border object-contain bg-white/5"
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Speaker Notes Drawer */}
                        {currentSlide.notes && (
                            <div
                                data-testid="slide-speaker-notes"
                                className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 space-y-1.5"
                            >
                                <button
                                    type="button"
                                    onClick={() => setShowSpeakerNotes((v) => !v)}
                                    className="w-full flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-amber-700 dark:text-amber-300 cursor-pointer"
                                >
                                    <span className="inline-flex items-center gap-1.5">
                                        <StickyNote size={12} />
                                        Speaker Notes
                                    </span>
                                    <span>{showSpeakerNotes ? 'Hide' : 'Show'}</span>
                                </button>
                                {showSpeakerNotes && (
                                    <p className="text-xs leading-relaxed whitespace-pre-wrap text-light-text-primary dark:text-dark-text-primary">
                                        {currentSlide.notes}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* Slide Strip Selector */}
                        <div className="space-y-1.5">
                            <p className="text-[10px] font-black uppercase tracking-widest opacity-55">Jump to Slide</p>
                            <div className="flex flex-wrap gap-1">
                                {doc.slides.map((s, idx) => (
                                    <button
                                        key={s.index}
                                        type="button"
                                        onClick={() => setSlideIndex(idx)}
                                        title={s.title}
                                        className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                                            idx === slideIndex
                                                ? 'bg-primary text-[#121212]'
                                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border hover:border-primary/50'
                                        }`}
                                    >
                                        {s.index}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ═══ 3. E-BOOK VIEWPORT (.epub / .fb2) ═══ */}
            {!loading && doc?.chapters && currentChapter && (
                <div className="flex-1 min-h-0 flex flex-col">
                    {/* Book Controls */}
                    <div className="px-2.5 py-1.5 border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-1.5 bg-light-background/40 dark:bg-dark-background/40 shrink-0">
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => setShowToc((v) => !v)}
                                className={`p-1 rounded cursor-pointer ${showToc ? 'bg-primary/15 text-primary' : 'hover:bg-light-surface dark:hover:bg-dark-surface'}`}
                                title="Table of Contents"
                            >
                                <List size={14} />
                            </button>
                            <button
                                type="button"
                                data-testid="epub-prev-btn"
                                disabled={chapterIndex <= 0}
                                onClick={() => setChapterIndex((c) => Math.max(0, c - 1))}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface disabled:opacity-30 cursor-pointer"
                            >
                                <ChevronLeft size={14} />
                            </button>
                            <span data-testid="epub-chapter-indicator" className="text-[11px] font-mono font-bold px-0.5">
                                Ch.{chapterIndex + 1}/{doc.chapters.length}
                            </span>
                            <button
                                type="button"
                                data-testid="epub-next-btn"
                                disabled={chapterIndex >= doc.chapters.length - 1}
                                onClick={() => setChapterIndex((c) => Math.min(doc.chapters!.length - 1, c + 1))}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface disabled:opacity-30 cursor-pointer"
                            >
                                <ChevronRight size={14} />
                            </button>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => setReaderFontSize((s) => Math.max(11, s - 1))}
                                className="px-1.5 py-0.5 rounded text-[11px] font-bold hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                                title="Smaller text"
                            >
                                A-
                            </button>
                            <button
                                type="button"
                                onClick={() => setReaderFontSize((s) => Math.min(22, s + 1))}
                                className="px-1.5 py-0.5 rounded text-[11px] font-bold hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                                title="Larger text"
                            >
                                A+
                            </button>
                            <button
                                type="button"
                                data-testid="study-doc-cite-btn"
                                onClick={() =>
                                    insertCitationChip({
                                        kind: 'epub',
                                        label: `Ch. ${chapterIndex + 1}`,
                                        page: chapterIndex + 1,
                                    })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/25 text-[10px] font-bold cursor-pointer"
                            >
                                <BookmarkPlus size={11} />
                                <span>Cite</span>
                            </button>
                            <button
                                type="button"
                                data-testid="study-doc-quote-btn"
                                onClick={() =>
                                    insertBlockquoteWithChip(
                                        getSelectionOrFallback(currentChapter.plainText),
                                        `${doc.bookTitle || doc.fileName} — ${currentChapter.title}`,
                                        { kind: 'epub', label: `Ch. ${chapterIndex + 1}`, page: chapterIndex + 1 }
                                    )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary/15 text-primary hover:bg-primary/25 text-[10px] font-bold cursor-pointer"
                            >
                                <Quote size={11} />
                                <span>Quote</span>
                            </button>
                        </div>
                    </div>

                    {/* TOC + Book Search Drawer */}
                    {showToc && (
                        <div className="border-b border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background p-2.5 max-h-56 overflow-y-auto space-y-2 shrink-0">
                            <div className="relative">
                                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 opacity-50" />
                                <input
                                    type="text"
                                    value={bookSearch}
                                    onChange={(e) => setBookSearch(e.target.value)}
                                    placeholder="Search inside book…"
                                    className="w-full pl-7 pr-2 py-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-xs focus:outline-none focus:border-primary"
                                />
                            </div>
                            <div className="space-y-0.5">
                                {(bookSearch.trim() ? epubSearchMatches : doc.chapters).map((ch) => (
                                    <button
                                        key={ch.id}
                                        type="button"
                                        onClick={() => {
                                            setChapterIndex(ch.index);
                                            setShowToc(false);
                                        }}
                                        className={`w-full text-left px-2 py-1 rounded-lg text-xs truncate cursor-pointer ${
                                            ch.index === chapterIndex
                                                ? 'bg-primary/15 text-primary font-bold'
                                                : 'hover:bg-light-surface dark:hover:bg-dark-surface'
                                        }`}
                                    >
                                        {ch.index + 1}. {ch.title}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Active Chapter Prose */}
                    <div
                        data-testid="epub-chapter-content"
                        className="flex-1 min-h-0 overflow-y-auto p-4 font-serif leading-relaxed prose prose-sm dark:prose-invert max-w-none"
                        style={{ fontSize: `${readerFontSize}px` }}
                    >
                        <div className="mb-3 pb-2 border-b border-light-border dark:border-dark-border">
                            <p className="text-[10px] font-sans font-black uppercase tracking-widest opacity-55">
                                {doc.bookTitle}{doc.bookAuthor ? ` · ${doc.bookAuthor}` : ''}
                            </p>
                            <h3 className="text-sm font-sans font-extrabold mt-0.5">{currentChapter.title}</h3>
                        </div>
                        <div dangerouslySetInnerHTML={{ __html: currentChapter.html }} />
                    </div>
                </div>
            )}

            {/* ═══ 4. DOCUMENT VIEWPORT (.docx / .odt / .rtf / .md / .txt / .html) ═══ */}
            {!loading && doc && typeof doc.html === 'string' && !doc.chapters && (
                <div className="flex-1 min-h-0 flex flex-col">
                    <div className="px-2.5 py-1.5 border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-1.5 bg-light-background/40 dark:bg-dark-background/40 shrink-0">
                        <div className="flex items-center gap-1 min-w-0">
                            {doc.outline && doc.outline.length > 0 && (
                                <select
                                    aria-label="Jump to Heading"
                                    onChange={(e) => {
                                        const id = e.target.value;
                                        if (id && docScrollRef.current) {
                                            docScrollRef.current
                                                .querySelector(`#${CSS.escape(id)}`)
                                                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                        }
                                    }}
                                    defaultValue=""
                                    className="max-w-[140px] px-1.5 py-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-[11px] font-semibold truncate cursor-pointer"
                                >
                                    <option value="">Jump to Section…</option>
                                    {doc.outline.map((h) => (
                                        <option key={h.id} value={h.id}>
                                            {'— '.repeat(Math.max(0, h.level - 1))}{h.title}
                                        </option>
                                    ))}
                                </select>
                            )}
                            <button
                                type="button"
                                onClick={() => setReaderFontSize((s) => Math.max(11, s - 1))}
                                className="px-1.5 py-0.5 rounded text-[11px] font-bold hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                            >
                                A-
                            </button>
                            <button
                                type="button"
                                onClick={() => setReaderFontSize((s) => Math.min(22, s + 1))}
                                className="px-1.5 py-0.5 rounded text-[11px] font-bold hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                            >
                                A+
                            </button>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                data-testid="study-doc-cite-btn"
                                onClick={() => {
                                    const firstHeading = doc.outline?.[0];
                                    insertCitationChip({
                                        kind: 'doc',
                                        label: firstHeading ? `§ ${firstHeading.title.slice(0, 18)}` : doc.fileName.slice(0, 18),
                                        section: firstHeading?.id,
                                    });
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/25 text-[10px] font-bold cursor-pointer"
                            >
                                <BookmarkPlus size={11} />
                                <span>Cite</span>
                            </button>
                            <button
                                type="button"
                                data-testid="study-doc-quote-btn"
                                onClick={() =>
                                    insertBlockquoteWithChip(
                                        getSelectionOrFallback(doc.plainText || ''),
                                        doc.fileName,
                                        { kind: 'doc', label: doc.fileName.slice(0, 18) }
                                    )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary/15 text-primary hover:bg-primary/25 text-[10px] font-bold cursor-pointer"
                            >
                                <Quote size={11} />
                                <span>Quote</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleImportDocumentIntoNote}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border hover:border-primary/50 text-[10px] font-bold cursor-pointer"
                                title="Insert entire formatted document into active note"
                            >
                                <FileDown size={11} />
                                <span>Import</span>
                            </button>
                        </div>
                    </div>

                    {doc.html.trim() ? (
                        <div
                            ref={docScrollRef}
                            data-testid="study-doc-prose-content"
                            className="flex-1 min-h-0 overflow-y-auto p-4 font-serif leading-relaxed prose prose-sm dark:prose-invert max-w-none"
                            style={{ fontSize: `${readerFontSize}px` }}
                            dangerouslySetInnerHTML={{ __html: doc.html }}
                        />
                    ) : (
                        <div
                            ref={docScrollRef}
                            data-testid="study-doc-empty-content"
                            className="flex-1 min-h-0 flex flex-col items-center justify-center p-6 text-center text-xs text-light-text-secondary dark:text-dark-text-secondary gap-2"
                        >
                            <FileText size={24} className="opacity-40" />
                            <p className="font-bold">This document has no readable text content.</p>
                            <p className="opacity-75 max-w-xs">
                                The file may be empty or contained only unsupported markup. Open another file above to continue studying.
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* ═══ 5. SPREADSHEET / TABLE VIEWPORT (.xlsx / .csv / .tsv) ═══ */}
            {!loading && doc?.sheets && activeSheet && (
                <div className="flex-1 min-h-0 flex flex-col">
                    <div className="px-2.5 py-1.5 border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-1.5 bg-light-background/40 dark:bg-dark-background/40 shrink-0">
                        <div className="relative flex-1 min-w-[120px]">
                            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 opacity-50" />
                            <input
                                type="text"
                                value={tableFilter}
                                onChange={(e) => setTableFilter(e.target.value)}
                                placeholder="Filter rows…"
                                className="w-full pl-7 pr-2 py-1 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-xs focus:outline-none focus:border-primary"
                            />
                        </div>
                        <span className="text-[10px] font-mono opacity-65">{filteredSheetRows.length} rows</span>
                    </div>

                    {doc.sheets.length > 1 && (
                        <div className="px-2.5 py-1 border-b border-light-border dark:border-dark-border flex items-center gap-1 overflow-x-auto shrink-0">
                            {doc.sheets.map((sh, idx) => (
                                <button
                                    key={sh.name + idx}
                                    type="button"
                                    onClick={() => setActiveSheetIdx(idx)}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap cursor-pointer ${
                                        idx === activeSheetIdx
                                            ? 'bg-primary text-[#121212]'
                                            : 'bg-light-background dark:bg-dark-background opacity-75 hover:opacity-100'
                                    }`}
                                >
                                    {sh.name}
                                </button>
                            ))}
                        </div>
                    )}

                    <div data-testid="study-doc-table-content" className="flex-1 min-h-0 overflow-auto p-2">
                        <table className="w-full border-collapse text-xs">
                            <thead className="sticky top-0 bg-light-background dark:bg-dark-background z-10">
                                <tr>
                                    <th className="p-1.5 border border-light-border dark:border-dark-border text-[10px] font-black opacity-60 w-8">
                                        #
                                    </th>
                                    {activeSheet.headers.map((h, i) => (
                                        <th
                                            key={i}
                                            className="p-1.5 border border-light-border dark:border-dark-border text-left font-bold whitespace-nowrap"
                                        >
                                            {h || `Col ${i + 1}`}
                                        </th>
                                    ))}
                                    <th className="p-1.5 border border-light-border dark:border-dark-border w-8" />
                                </tr>
                            </thead>
                            <tbody>
                                {filteredSheetRows.map((row) => (
                                    <tr
                                        key={row.rowNum}
                                        className="hover:bg-primary/5 transition-colors"
                                    >
                                        <td className="p-1.5 border border-light-border dark:border-dark-border font-mono text-[10px] opacity-55">
                                            {row.rowNum}
                                        </td>
                                        {activeSheet.headers.map((_, ci) => (
                                            <td
                                                key={ci}
                                                className="p-1.5 border border-light-border dark:border-dark-border align-top"
                                            >
                                                {row.cells[ci] ?? ''}
                                            </td>
                                        ))}
                                        <td className="p-1 border border-light-border dark:border-dark-border text-center">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const summary = activeSheet.headers
                                                        .map((h, idx) => `${h || `Col ${idx + 1}`}: ${row.cells[idx] ?? ''}`)
                                                        .join(' | ');
                                                    insertBlockquoteWithChip(summary, `${doc.fileName} (Row ${row.rowNum})`, {
                                                        kind: 'csv',
                                                        label: `Row ${row.rowNum}`,
                                                    });
                                                }}
                                                className="p-1 rounded hover:bg-primary/15 text-primary cursor-pointer"
                                                title={`Quote Row ${row.rowNum} to Note`}
                                            >
                                                <Quote size={11} />
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ═══ 6. IMAGE & DIAGRAM VIEWPORT ═══ */}
            {!loading && doc?.format === 'image' && doc.imageUrl && (
                <div className="flex-1 min-h-0 flex flex-col">
                    <div className="px-2.5 py-1.5 border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-1.5 bg-light-background/40 dark:bg-dark-background/40 shrink-0">
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => setImgZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                                title="Zoom Out"
                            >
                                <ZoomOut size={13} />
                            </button>
                            <span className="text-[10px] font-mono font-bold">{Math.round(imgZoom * 100)}%</span>
                            <button
                                type="button"
                                onClick={() => setImgZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                                title="Zoom In"
                            >
                                <ZoomIn size={13} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setImgRotation((r) => (r + 90) % 360)}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                                title="Rotate 90°"
                            >
                                <RotateCw size={13} />
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setImgZoom(1);
                                    setImgRotation(0);
                                    setImgPan({ x: 0, y: 0 });
                                }}
                                className="p-1 rounded hover:bg-light-surface dark:hover:bg-dark-surface cursor-pointer"
                                title="Reset View"
                            >
                                <Maximize2 size={12} />
                            </button>
                        </div>

                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                data-testid="study-doc-cite-btn"
                                onClick={() =>
                                    insertCitationChip({
                                        kind: 'image',
                                        label: doc.fileName.slice(0, 18),
                                    })
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/25 text-[10px] font-bold cursor-pointer"
                            >
                                <BookmarkPlus size={11} />
                                <span>Cite</span>
                            </button>
                            <button
                                type="button"
                                data-testid="study-doc-insert-image-btn"
                                onClick={handleInsertImageIntoNote}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary/15 text-primary hover:bg-primary/25 text-[10px] font-bold cursor-pointer"
                            >
                                <ImageIcon size={11} />
                                <span>Insert in Note</span>
                            </button>
                        </div>
                    </div>

                    <div
                        ref={imageCanvasRef}
                        data-testid="study-doc-image-canvas"
                        onPointerDown={(e) => {
                            imgDragRef.current = {
                                active: true,
                                startX: e.clientX,
                                startY: e.clientY,
                                origX: imgPan.x,
                                origY: imgPan.y,
                            };
                        }}
                        onPointerMove={(e) => {
                            if (!imgDragRef.current.active) return;
                            setImgPan({
                                x: imgDragRef.current.origX + (e.clientX - imgDragRef.current.startX),
                                y: imgDragRef.current.origY + (e.clientY - imgDragRef.current.startY),
                            });
                        }}
                        onPointerUp={() => {
                            imgDragRef.current.active = false;
                        }}
                        onPointerLeave={() => {
                            imgDragRef.current.active = false;
                        }}
                        className="flex-1 min-h-0 overflow-hidden bg-black/15 dark:bg-black/45 flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
                    >
                        <img
                            src={doc.imageUrl}
                            alt={doc.fileName}
                            draggable={false}
                            style={{
                                transform: `translate(${imgPan.x}px, ${imgPan.y}px) scale(${imgZoom}) rotate(${imgRotation}deg)`,
                                transition: imgDragRef.current.active ? 'none' : 'transform 120ms ease-out',
                            }}
                            className="max-w-full max-h-full object-contain rounded shadow-lg"
                        />
                    </div>
                </div>
            )}
        </div>
    );
};
