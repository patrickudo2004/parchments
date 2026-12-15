import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Maximize2,
    Minimize2,
    Pin,
    PinOff,
    Search,
    BookOpen,
    Columns,
    Rows,
    PanelTop,
    PlayCircle,
    Plus,
    Bookmark,
    Quote,
    X,
    SlidersHorizontal,
    ExternalLink,
    FileText,
    ChevronDown,
    GitCompare,
    Loader2,
    ArrowUpRight,
    Sparkles,
    CornerDownLeft,
    Volume2,
    Pause,
    FileStack,
    FolderOpen,
} from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useUIStore, type MiniPosture } from '@/stores/uiStore';
import { useNoteStore } from '@/stores/noteStore';
import { useBibleStore } from '@/stores/bibleStore';
import { useAudioBibleStore } from '@/stores/audioBibleStore';
import { parseScriptureReference } from '@/lib/scriptureParser';
import { fetchChapterVerses, fetchSelectedVerses } from '@/lib/bible/bibleProvider';
import { searchBibleVerses } from '@/lib/search/bibleSearchEngine';
import { resolveBibleCopyright } from '@/lib/bible/bibleCopyrights';
import type { BibleVerse } from '@/types/database';
import { BibleReader } from '@/components/bible/BibleReader';
import { EditorContainer } from '@/components/editor/EditorContainer';
import { SermonMediaDock } from '@/components/sermon/SermonMediaDock';
import { AutoCollectedPassagesBar } from '@/components/sermon/AutoCollectedPassagesBar';
import { AudioBiblePlayerBar } from '@/components/audio/AudioBiblePlayerBar';
const StudyDocumentSidebar = React.lazy(() =>
    import('@/components/documents/StudyDocumentSidebar').then((m) => ({ default: m.StudyDocumentSidebar }))
);
import { formatCanonicalRef } from '@/lib/sermon/sermonMediaUtils';
import { audioBibleController } from '@/lib/audio/audioBibleController';
import {
    isDocumentPiPSupported,
    isNativeOpacitySupported,
    isNativeWindowFocused,
    isTauriDesktop,
    openWebFloatingMiniPopout,
    setNativeWindowOpacity,
    snapMiniWindow,
    startMiniWindowDrag,
    subscribeNativeWindowFocus,
    type MiniSnapTarget,
} from '@/lib/window/miniWindowService';

interface MiniCompanionLayoutProps {
    isPopoutWindow?: boolean;
}

/**
 * Normalizes rapid-fire shorthand like "rom 8 28" or "2 cor 4 7-9" into "rom 8:28" / "2 cor 4:7-9".
 */
function normalizeQuickRefInput(raw: string): string {
    const trimmed = raw.trim();
    const shorthand = trimmed.match(/^((?:[123]|I{1,3})\s*[a-zA-Z]+|[a-zA-Z]+)\s+(\d+)\s+(\d+(?:[-–—]\d+)?)$/);
    if (shorthand) {
        return `${shorthand[1]} ${shorthand[2]}:${shorthand[3]}`;
    }
    return trimmed;
}

function escapeHtmlText(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

export const MiniCompanionLayout: React.FC<MiniCompanionLayoutProps> = ({ isPopoutWindow = false }) => {
    const {
        miniPosture,
        setMiniPosture,
        miniAlwaysOnTop,
        setMiniAlwaysOnTop,
        miniOpacity,
        setMiniOpacity,
        miniShaded,
        setMiniShaded,
        isMiniBiblePeekOpen,
        setMiniBiblePeekOpen,
        isSermonMediaDockOpen,
        toggleSermonMediaDock,
        exitMiniMode,
        activeEditor,
        showToast,
        toast,
        toggleNoFolderModal,
        pendingDocumentNav,
    } = useUIStore();

    const {
        currentNote,
        notes,
        localFiles,
        isLocalMode,
        openTabIds,
        openNoteTab,
        needsLocalReconnect,
        lastLocalFolderName,
        reconnectLocalFolder,
        isLoading: isNotesLoading,
        createNoteFromTemplate,
        updateCurrentNoteMetadata,
        hasStudyspace,
        selectStorageFoundation,
    } = useNoteStore();

    const {
        bibleFocus,
        setBibleFocus,
        mainVersion,
        setMainVersion,
        enabledOnlineVersions,
    } = useBibleStore();

    const audioStatus = useAudioBibleStore((s) => s.status);
    const audioMode = useAudioBibleStore((s) => s.mode);
    const isAudioBiblePlaying = audioMode === 'bible' && (audioStatus === 'playing' || audioStatus === 'loading');

    const installedVersions = useLiveQuery(async () => {
        const all = await db.bibleVersions.toArray();
        return all.filter((v) => v.isDownloaded);
    }) || [];

    const [windowWidth, setWindowWidth] = useState<number>(typeof window !== 'undefined' ? window.innerWidth : 440);
    const [windowFocused, setWindowFocused] = useState<boolean>(true);
    const [isPointerInside, setIsPointerInside] = useState<boolean>(true);
    const [isPreviewingOpacity, setIsPreviewingOpacity] = useState<boolean>(false);
    const [nativeOpacityAvailable, setNativeOpacityAvailable] = useState<boolean>(false);
    const [showWindowMenu, setShowWindowMenu] = useState(false);
    const [showNotePicker, setShowNotePicker] = useState(false);
    const [isMiniDocDockOpen, setIsMiniDocDockOpen] = useState(false);

    useEffect(() => {
        if (pendingDocumentNav) {
            setIsMiniDocDockOpen(true);
            if (isSermonMediaDockOpen) toggleSermonMediaDock();
        }
    }, [pendingDocumentNav]);

    // Prevent vertical dock collision crushing the note editor in narrow Mini windows
    useEffect(() => {
        if (isSermonMediaDockOpen && isMiniDocDockOpen) {
            setIsMiniDocDockOpen(false);
        }
    }, [isSermonMediaDockOpen]);

    const windowMenuRef = useRef<HTMLDivElement | null>(null);
    const notePickerRef = useRef<HTMLDivElement | null>(null);
    const omnibarContainerRef = useRef<HTMLDivElement | null>(null);
    const opacityPreviewTimerRef = useRef<number | null>(null);

    // Quick Omnibar state
    const [omnibarQuery, setOmnibarQuery] = useState('');
    const [searchMatches, setSearchMatches] = useState<BibleVerse[]>([]);
    const [isSearchingKeyword, setIsSearchingKeyword] = useState(false);
    const [showSearchDropdown, setShowSearchDropdown] = useState(false);
    const omnibarRef = useRef<HTMLInputElement | null>(null);

    // Scripture Peek Drawer state (always AES-GCM decrypted via bibleProvider!)
    const [peekVerses, setPeekVerses] = useState<BibleVerse[]>([]);
    const [peekResolvedVersion, setPeekResolvedVersion] = useState<string>(mainVersion || 'kjv');
    const [peekIsFallback, setPeekIsFallback] = useState<boolean>(false);
    const [peekLoading, setPeekLoading] = useState<boolean>(false);
    const [compareMode, setCompareMode] = useState<boolean>(false);
    const [compareVersion, setCompareVersion] = useState<string>('kjv');
    const [compareVerses, setCompareVerses] = useState<BibleVerse[]>([]);
    const [compareResolvedVersion, setCompareResolvedVersion] = useState<string>('kjv');
    const [compareIsFallback, setCompareIsFallback] = useState<boolean>(false);

    // Stacked divider ratio (percentage height for top Bible pane)
    const [stackedSplitPct, setStackedSplitPct] = useState<number>(42);
    const isDraggingDividerRef = useRef(false);
    const dividerCleanupRef = useRef<(() => void) | null>(null);
    const bodyContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        return () => {
            dividerCleanupRef.current?.();
            dividerCleanupRef.current = null;
        };
    }, []);

    const isTauri = isTauriDesktop();
    const canSplitSideBySide = windowWidth >= 600;
    const effectivePosture: MiniPosture = miniPosture === 'split' && !canSplitSideBySide ? 'stacked' : miniPosture;

    // Track resize + native focus + hover + sleep/wake/input recovery (never gets stuck transparent!)
    useEffect(() => {
        let disposed = false;

        if (isTauri) {
            void isNativeOpacitySupported().then((ok) => {
                if (!disposed) setNativeOpacityAvailable(ok);
            });
            void isNativeWindowFocused().then((focused) => {
                if (!disposed) {
                    setWindowFocused(focused);
                    if (focused) setIsPointerInside(true);
                }
            });
        }

        const onResize = () => setWindowWidth(window.innerWidth);
        const onDocMouseLeave = () => setIsPointerInside(false);
        const onDocMouseEnter = () => setIsPointerInside(true);
        const onWindowFocus = () => {
            setWindowFocused(true);
            setIsPointerInside(true);
        };
        const onActiveInteraction = () => {
            setWindowFocused(true);
            setIsPointerInside(true);
        };
        const onPointerMove = () => {
            setIsPointerInside((cur) => (cur ? cur : true));
        };
        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                void isNativeWindowFocused().then((focused) => {
                    if (!disposed && focused) {
                        setWindowFocused(true);
                        setIsPointerInside(true);
                        void setNativeWindowOpacity(1.0);
                    }
                });
            }
        };
        const onBeforeUnload = () => {
            void setNativeWindowOpacity(1.0);
        };

        window.addEventListener('resize', onResize);
        window.addEventListener('focus', onWindowFocus);
        window.addEventListener('pointerdown', onActiveInteraction, true);
        window.addEventListener('keydown', onActiveInteraction, true);
        window.addEventListener('beforeunload', onBeforeUnload);
        window.addEventListener('pagehide', onBeforeUnload);
        document.addEventListener('mouseleave', onDocMouseLeave);
        document.addEventListener('mouseenter', onDocMouseEnter);
        document.addEventListener('pointermove', onPointerMove, { passive: true });
        document.addEventListener('visibilitychange', onVisibilityChange);

        let cleanupFocus: (() => void) | null = null;
        void subscribeNativeWindowFocus((focused) => {
            if (disposed) return;
            setWindowFocused(focused);
            if (focused) {
                setIsPointerInside(true);
            } else {
                setIsPointerInside(false);
            }
        }).then((unsub) => {
            if (disposed) {
                unsub();
            } else {
                cleanupFocus = unsub;
            }
        });

        return () => {
            disposed = true;
            if (opacityPreviewTimerRef.current !== null) {
                window.clearTimeout(opacityPreviewTimerRef.current);
                opacityPreviewTimerRef.current = null;
            }
            window.removeEventListener('resize', onResize);
            window.removeEventListener('focus', onWindowFocus);
            window.removeEventListener('pointerdown', onActiveInteraction, true);
            window.removeEventListener('keydown', onActiveInteraction, true);
            window.removeEventListener('beforeunload', onBeforeUnload);
            window.removeEventListener('pagehide', onBeforeUnload);
            document.removeEventListener('mouseleave', onDocMouseLeave);
            document.removeEventListener('mouseenter', onDocMouseEnter);
            document.removeEventListener('pointermove', onPointerMove);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            cleanupFocus?.();
            // Always restore 100% OS opacity when leaving Mini Mode
            void setNativeWindowOpacity(1.0);
        };
    }, [isTauri]);

    // Apply TRUE native OS window alpha transparency on Tauri Desktop (never fake CSS darkening!)
    useEffect(() => {
        if (!isTauri || !nativeOpacityAvailable) return;
        const targetAlpha = isPreviewingOpacity
            ? miniOpacity
            : !windowFocused && !isPointerInside
                ? miniOpacity
                : 1.0;
        void setNativeWindowOpacity(targetAlpha, { allowPreview: isPreviewingOpacity });
    }, [isTauri, nativeOpacityAvailable, miniOpacity, windowFocused, isPointerInside, isPreviewingOpacity]);

    // Clear opacity preview whenever window options menu closes
    useEffect(() => {
        if (!showWindowMenu && isPreviewingOpacity) {
            setIsPreviewingOpacity(false);
            if (opacityPreviewTimerRef.current !== null) {
                window.clearTimeout(opacityPreviewTimerRef.current);
                opacityPreviewTimerRef.current = null;
            }
        }
    }, [showWindowMenu, isPreviewingOpacity]);

    // Unified document pointerdown outside-click + Escape handler for ALL Mini Mode popovers
    // (Eliminates the header startDragging() backdrop click-swallow bug permanently!)
    useEffect(() => {
        if (!showWindowMenu && !showNotePicker && !showSearchDropdown) return;

        const onPointerDown = (e: PointerEvent) => {
            const target = e.target as Node;
            if (showWindowMenu && windowMenuRef.current && !windowMenuRef.current.contains(target)) {
                setShowWindowMenu(false);
            }
            if (showNotePicker && notePickerRef.current && !notePickerRef.current.contains(target)) {
                setShowNotePicker(false);
            }
            if (showSearchDropdown && omnibarContainerRef.current && !omnibarContainerRef.current.contains(target)) {
                setShowSearchDropdown(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setShowWindowMenu(false);
                setShowNotePicker(false);
                setShowSearchDropdown(false);
            }
        };

        document.addEventListener('pointerdown', onPointerDown);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [showWindowMenu, showNotePicker, showSearchDropdown]);

    // Quick keyboard focus for Omnibar inside Mini Mode (Ctrl+L on Desktop or Ctrl+J on Web/Desktop)
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'l' || e.key.toLowerCase() === 'j')) {
                e.preventDefault();
                omnibarRef.current?.focus();
                omnibarRef.current?.select();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, []);

    // Pick sensible default secondary version for inline Compare toggle
    useEffect(() => {
        const alternatives = installedVersions
            .map((v) => v.id.toLowerCase())
            .filter((id) => id !== (mainVersion || 'kjv').toLowerCase());
        if (alternatives.includes('bsb')) {
            setCompareVersion('bsb');
        } else if (alternatives.includes('kjv')) {
            setCompareVersion('kjv');
        } else if (alternatives.length > 0) {
            setCompareVersion(alternatives[0]);
        } else {
            setCompareVersion('kjv');
        }
    }, [installedVersions, mainVersion]);

    // Live count trigger so Peek Card automatically refreshes if KJV is finishing cold-boot seeding
    const peekChapterVerseCount = useLiveQuery(async () => {
        if (!isMiniBiblePeekOpen || !bibleFocus) return 0;
        const vid = (mainVersion || 'kjv').toLowerCase();
        const cnt = await db.bibleVerses.where('[versionId+book+chapter]').equals([vid, bibleFocus.book, bibleFocus.chapter]).count();
        if (cnt > 0) return cnt;
        return db.bibleVerses.where('[versionId+book+chapter]').equals(['kjv', bibleFocus.book, bibleFocus.chapter]).count();
    }, [isMiniBiblePeekOpen, bibleFocus?.book, bibleFocus?.chapter, mainVersion]) ?? 0;

    // Load decrypted verses whenever Peek Drawer is open or bibleFocus changes
    useEffect(() => {
        if (!isMiniBiblePeekOpen || !bibleFocus) return;
        let cancelled = false;
        setPeekLoading(true);

        const loadPeek = async () => {
            try {
                const startV = bibleFocus.verse || 1;
                const endV = bibleFocus.verseEnd && bibleFocus.verseEnd >= startV
                    ? Math.min(bibleFocus.verseEnd, startV + 7)
                    : startV;

                const verseNums: number[] = [];
                for (let v = startV; v <= endV; v++) verseNums.push(v);

                const res = await fetchSelectedVerses(mainVersion || 'kjv', bibleFocus.book, bibleFocus.chapter, verseNums);
                let verses = res.verses;
                let resolvedId = res.resolvedVersionId;
                let fallback = res.isFallback;

                if (verses.length === 0) {
                    const chRes = await fetchChapterVerses(mainVersion || 'kjv', bibleFocus.book, bibleFocus.chapter, {
                        fallbackToKjv: true,
                    });
                    verses = chRes.verses.slice(0, 4);
                    resolvedId = chRes.resolvedVersionId;
                    fallback = chRes.isFallback;
                }

                if (cancelled) return;
                setPeekVerses(verses);
                setPeekResolvedVersion(resolvedId);
                setPeekIsFallback(fallback);

                if (compareMode && compareVersion && compareVersion !== resolvedId) {
                    const cmpRes = await fetchSelectedVerses(compareVersion, bibleFocus.book, bibleFocus.chapter, verseNums);
                    if (!cancelled) {
                        if (cmpRes.resolvedVersionId === resolvedId) {
                            // Avoid showing duplicate identical fallback text when both panes resolve to KJV
                            setCompareVerses([]);
                            setCompareResolvedVersion(cmpRes.resolvedVersionId);
                            setCompareIsFallback(cmpRes.isFallback);
                        } else {
                            setCompareVerses(cmpRes.verses);
                            setCompareResolvedVersion(cmpRes.resolvedVersionId);
                            setCompareIsFallback(cmpRes.isFallback);
                        }
                    }
                } else {
                    setCompareVerses([]);
                    setCompareIsFallback(false);
                }
            } catch (err) {
                console.warn('[MiniPeek] Failed to fetch peek verses:', err);
                if (!cancelled) setPeekVerses([]);
            } finally {
                if (!cancelled) setPeekLoading(false);
            }
        };

        void loadPeek();
        return () => {
            cancelled = true;
        };
    }, [isMiniBiblePeekOpen, bibleFocus, mainVersion, compareMode, compareVersion, peekChapterVerseCount]);

    const getVersionAbbrev = useCallback(
        (vid: string) =>
            resolveBibleCopyright(vid, {
                offlineVersions: installedVersions,
                onlineVersions: enabledOnlineVersions,
            }).abbreviation,
        [installedVersions, enabledOnlineVersions]
    );

    const peekRefLabel = useMemo(() => {
        if (!bibleFocus) return 'John 1:1';
        return formatCanonicalRef(bibleFocus.book, bibleFocus.chapter, bibleFocus.verse, bibleFocus.verseEnd);
    }, [bibleFocus]);

    const insertVersesIntoEditor = useCallback(
        (verses: BibleVerse[], refLabel: string, versionId: string) => {
            if (!activeEditor || activeEditor.isDestroyed) {
                showToast('Open or create a note first to insert quotes', 'info');
                return;
            }
            if (verses.length === 0) return;
            const abbr = getVersionAbbrev(versionId);
            const joined = verses
                .map((v) => `<sup>${v.verse}</sup> ${escapeHtmlText(v.text)}`)
                .join(' ');
            const html = `<blockquote><p>${joined}</p><p><strong>— ${escapeHtmlText(refLabel)} (${escapeHtmlText(abbr)})</strong></p></blockquote><p></p>`;
            activeEditor.chain().focus().insertContent(html).run();
            showToast(`Inserted ${refLabel} (${abbr})`, 'success');
        },
        [activeEditor, getVersionAbbrev, showToast]
    );

    const parkReferenceInNote = useCallback(
        (refLabel: string) => {
            if (!currentNote) {
                showToast('Create or open a note first to park verses', 'info');
                return;
            }
            const existing: string[] = Array.isArray(currentNote.metadata?.parkedVerses)
                ? currentNote.metadata.parkedVerses
                : [];
            const normalized = refLabel.trim().toLowerCase();
            if (!existing.some((r) => r.trim().toLowerCase() === normalized)) {
                updateCurrentNoteMetadata({
                    parkedVerses: [...existing, refLabel],
                });
            }
            showToast(`Parked ${refLabel} in Study Queue`, 'info');
        },
        [currentNote, updateCurrentNoteMetadata, showToast]
    );

    const handleNewSermonNote = async () => {
        try {
            if (!hasStudyspace) {
                await selectStorageFoundation('browser');
            }
            const note = await createNoteFromTemplate(null, 'sermon_watch');
            updateCurrentNoteMetadata({
                speaker: '',
                sermonDate: new Date().toISOString().slice(0, 10),
                sourceUrl: '',
                primaryText: '',
                parkedVerses: [],
            });
            setShowNotePicker(false);
            showToast(`Started "${note.title}"`, 'success');
        } catch (err) {
            console.error('[MiniMode] Failed to create Sermon Note:', err);
            toggleNoFolderModal(true);
        }
    };

    const handleOmnibarKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape') {
            setShowSearchDropdown(false);
            omnibarRef.current?.blur();
            return;
        }
        if (e.key !== 'Enter') return;

        e.preventDefault();
        const raw = omnibarQuery.trim();
        if (!raw) return;

        const normalized = normalizeQuickRefInput(raw);
        const parsed = parseScriptureReference(normalized);

        if (parsed) {
            const label = formatCanonicalRef(parsed.book, parsed.chapter, parsed.verse, parsed.verseEnd);
            setBibleFocus({
                book: parsed.book,
                chapter: parsed.chapter,
                verse: parsed.verse ?? 1,
                verseEnd: parsed.verseEnd ?? null,
                segments: parsed.segments,
            });
            setShowSearchDropdown(false);

            if (e.altKey) {
                parkReferenceInNote(label);
                setOmnibarQuery('');
                return;
            }

            if (e.shiftKey) {
                const startV = parsed.verse || 1;
                const endV = parsed.verseEnd && parsed.verseEnd >= startV ? Math.min(parsed.verseEnd, startV + 7) : startV;
                const nums: number[] = [];
                for (let v = startV; v <= endV; v++) nums.push(v);
                const res = await fetchSelectedVerses(mainVersion || 'kjv', parsed.book, parsed.chapter, nums);
                if (res.verses.length > 0) {
                    insertVersesIntoEditor(res.verses, label, res.resolvedVersionId);
                    setOmnibarQuery('');
                    return;
                }
            }

            if (effectivePosture === 'peek') {
                setMiniBiblePeekOpen(true);
            }
            if (miniShaded) {
                setMiniShaded(false);
            }
            setOmnibarQuery('');
            return;
        }

        // Keyword Bible Search fallback — unshade first if triggered from Shade Pill so dropdown is visible!
        if (miniShaded) {
            setMiniShaded(false);
        }
        setIsSearchingKeyword(true);
        setShowSearchDropdown(true);
        try {
            const res = await searchBibleVerses({
                query: raw,
                versionId: mainVersion || 'kjv',
            });
            setSearchMatches(res.results.slice(0, 12));
        } catch (err) {
            console.warn('[MiniOmnibar] Keyword search failed:', err);
            setSearchMatches([]);
        } finally {
            setIsSearchingKeyword(false);
        }
    };

    const handlePopoutWebFloating = async () => {
        const result = await openWebFloatingMiniPopout();
        if (result === 'pip') {
            showToast('Opened Always-on-Top Floating Mini Window', 'success');
        } else if (result === 'popup') {
            showToast('Opened Compact Mini Popup Window', 'info');
        } else {
            showToast('Pop-up blocked — allow pop-ups to float Mini Mode', 'error');
        }
    };

    const handleSnap = async (target: MiniSnapTarget) => {
        await snapMiniWindow(target);
        setShowWindowMenu(false);
    };

    const handleOpacitySliderChange = (pct: number) => {
        setMiniOpacity(pct / 100);
        setIsPreviewingOpacity(true);
        if (opacityPreviewTimerRef.current !== null) {
            window.clearTimeout(opacityPreviewTimerRef.current);
        }
        opacityPreviewTimerRef.current = window.setTimeout(() => {
            setIsPreviewingOpacity(false);
            opacityPreviewTimerRef.current = null;
        }, 1200);
    };

    const handleDividerPointerDown = (e: React.PointerEvent) => {
        e.preventDefault();
        dividerCleanupRef.current?.();
        isDraggingDividerRef.current = true;
        const onMove = (ev: PointerEvent) => {
            if (!isDraggingDividerRef.current || !bodyContainerRef.current) return;
            const rect = bodyContainerRef.current.getBoundingClientRect();
            const relY = ev.clientY - rect.top;
            const pct = Math.max(22, Math.min(72, (relY / rect.height) * 100));
            setStackedSplitPct(pct);
        };
        const cleanup = () => {
            isDraggingDividerRef.current = false;
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', cleanup);
            window.removeEventListener('pointercancel', cleanup);
            if (dividerCleanupRef.current === cleanup) dividerCleanupRef.current = null;
        };
        dividerCleanupRef.current = cleanup;
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', cleanup);
        window.addEventListener('pointercancel', cleanup);
    };

    const cleanMiniNoteTitle = useCallback((rawName: string) => {
        const stripped = (rawName || '')
            .replace(/\.(html|htm|txt|md|markdown|mdown|mkdn|webm|mp4|m4a|mp3|ogg|wav)$/i, '')
            .trim();
        return stripped || 'Untitled Note';
    }, []);

    // Open workspace tabs (works identically in Local Folder Mode AND Browser Database Mode!)
    const openMiniTabs = useMemo<Array<{ id: string; title: string }>>(() => {
        const list: Array<{ id: string; title: string }> = [];
        for (const id of openTabIds) {
            if (isLocalMode) {
                const lf = localFiles.find((f) => f.id === id && f.kind === 'file');
                const matchedCurrent = currentNote?.id === id ? currentNote : null;
                if (!lf && !matchedCurrent) continue;
                list.push({
                    id,
                    title: matchedCurrent?.title || cleanMiniNoteTitle(lf?.name || ''),
                });
            } else {
                const n = notes.find((item) => item.id === id) || (currentNote?.id === id ? currentNote : null);
                if (!n) continue;
                list.push({
                    id,
                    title: (currentNote?.id === id ? currentNote.title : n.title) || 'Untitled Note',
                });
            }
        }
        return list;
    }, [openTabIds, isLocalMode, localFiles, notes, currentNote, cleanMiniNoteTitle]);

    // Recent / Folder notes (excludes items already displayed under Open Tabs)
    const recentNotes = useMemo<Array<{ id: string; title: string }>>(() => {
        const openSet = new Set(openMiniTabs.map((t) => t.id));
        if (isLocalMode) {
            return localFiles
                .filter((f) => f.kind === 'file' && !openSet.has(f.id))
                .slice(0, 10)
                .map((f) => ({ id: f.id, title: cleanMiniNoteTitle(f.name) }));
        }
        return [...notes]
            .filter((n) => !openSet.has(n.id))
            .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
            .slice(0, 8)
            .map((n) => ({ id: n.id, title: n.title || 'Untitled Note' }));
    }, [isLocalMode, localFiles, notes, openMiniTabs, cleanMiniNoteTitle]);

    const resumeCandidates = useMemo(
        () => [...openMiniTabs, ...recentNotes].slice(0, 5),
        [openMiniTabs, recentNotes]
    );

    const isRestoringActiveNote =
        !currentNote &&
        (isNotesLoading || (isLocalMode && hasStudyspace && !needsLocalReconnect && localFiles.length === 0 && openTabIds.length > 0));

    // SHADE / PILL COLLAPSE VIEW
    if (miniShaded) {
        return (
            <div
                data-testid="mini-shaded-bar"
                onMouseEnter={() => setIsPointerInside(true)}
                onMouseLeave={() => setIsPointerInside(false)}
                className="h-[100dvh] w-full flex items-center gap-2 px-2.5 bg-light-surface dark:bg-dark-surface text-light-text-primary dark:text-dark-text-primary border border-primary/30"
            >
                <div
                    onMouseDown={(e) => {
                        if (e.button === 0) startMiniWindowDrag();
                    }}
                    className="flex items-center gap-1.5 cursor-move shrink-0"
                    title="Drag Mini Pill"
                >
                    <img src="/logo.png" alt="Parchments" className="w-5 h-5 object-contain" />
                </div>
                <div className="relative flex-1 min-w-0">
                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-light-text-secondary opacity-60" />
                    <input
                        ref={omnibarRef}
                        type="text"
                        value={omnibarQuery}
                        onChange={(e) => setOmnibarQuery(e.target.value)}
                        onKeyDown={handleOmnibarKeyDown}
                        placeholder={currentNote ? `${currentNote.title} · Jump to verse...` : 'Jump to verse (e.g. Rom 8:28)...'}
                        className="w-full pl-7 pr-2 py-1 text-xs rounded-full bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary"
                    />
                </div>
                <button
                    type="button"
                    data-testid="mini-unshade-btn"
                    onClick={() => setMiniShaded(false)}
                    className="px-2 py-1 rounded-full bg-primary/15 text-primary text-[10px] font-black uppercase tracking-wider hover:bg-primary/25 cursor-pointer shrink-0"
                    title="Expand Mini Mode"
                >
                    Expand
                </button>
                {!isPopoutWindow && (
                    <button
                        type="button"
                        onClick={exitMiniMode}
                        className="p-1 rounded-full hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary cursor-pointer shrink-0"
                        title="Return to Full Workspace"
                    >
                        <Maximize2 size={13} />
                    </button>
                )}
            </div>
        );
    }

    return (
        <div
            data-testid="mini-companion-layout"
            onMouseEnter={() => setIsPointerInside(true)}
            onMouseLeave={() => setIsPointerInside(false)}
            className="h-[100dvh] w-full flex flex-col bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary overflow-hidden relative"
        >
            {/* 1. Slim Companion Header */}
            <header
                onMouseDown={(e) => {
                    if (e.button !== 0) return;
                    if ((e.target as HTMLElement).closest('button, input, select, [data-no-drag]')) return;
                    startMiniWindowDrag();
                }}
                className="h-11 px-2.5 bg-light-surface dark:bg-dark-surface border-b border-light-border dark:border-dark-border flex items-center justify-between gap-1.5 shrink-0 select-none z-[80]"
            >
                {/* Left: Emblem + Note Switcher + New Sermon Note */}
                <div className="flex items-center gap-1.5 min-w-0">
                    <img src="/logo.png" alt="Parchments" className="w-5 h-5 object-contain shrink-0" />
                    <div ref={notePickerRef} data-no-drag="true" className="relative min-w-0">
                        <button
                            type="button"
                            data-testid="mini-note-switcher-btn"
                            onClick={() => {
                                setShowWindowMenu(false);
                                setShowNotePicker((v) => !v);
                            }}
                            className="flex items-center gap-1 max-w-[135px] sm:max-w-[180px] px-2 py-1 rounded-lg hover:bg-light-background dark:hover:bg-dark-background text-xs font-bold truncate cursor-pointer"
                            title="Switch note or start a Sermon Note"
                        >
                            <span className="truncate">{currentNote?.title || 'Select Note'}</span>
                            <ChevronDown size={12} className="shrink-0 opacity-60" />
                        </button>

                        {showNotePicker && (
                            <div
                                data-testid="mini-note-picker-menu"
                                data-no-drag="true"
                                className="absolute left-0 top-full mt-1 w-64 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl shadow-2xl p-1.5 z-[95] space-y-1"
                            >
                                <button
                                    type="button"
                                    data-testid="mini-new-sermon-note-btn"
                                    onClick={handleNewSermonNote}
                                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg bg-primary/15 text-primary hover:bg-primary/25 text-xs font-black uppercase tracking-wider cursor-pointer"
                                >
                                    <Plus size={13} />
                                    <span>New Sermon Note</span>
                                </button>
                                <div className="border-t border-light-border dark:border-dark-border my-1" />
                                {isLocalMode && needsLocalReconnect && (
                                    <button
                                        type="button"
                                        data-testid="mini-picker-reconnect-btn"
                                        onClick={() => {
                                            setShowNotePicker(false);
                                            void reconnectLocalFolder();
                                        }}
                                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 hover:bg-amber-500/25 text-xs font-bold cursor-pointer"
                                    >
                                        <FolderOpen size={13} className="shrink-0" />
                                        <span className="truncate">Reconnect {lastLocalFolderName || 'Local Folder'}</span>
                                    </button>
                                )}
                                {openMiniTabs.length > 0 && (
                                    <>
                                        <p className="px-2 py-0.5 text-[10px] font-black uppercase tracking-widest opacity-50">
                                            Open Tabs ({openMiniTabs.length})
                                        </p>
                                        <div className="max-h-36 overflow-y-auto space-y-0.5">
                                            {openMiniTabs.map((t) => (
                                                <button
                                                    key={`tab-${t.id}`}
                                                    type="button"
                                                    data-testid={`mini-picker-tab-${t.id}`}
                                                    onClick={() => {
                                                        void openNoteTab(t.id);
                                                        setShowNotePicker(false);
                                                    }}
                                                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs truncate cursor-pointer ${
                                                        currentNote?.id === t.id
                                                            ? 'bg-primary/10 text-primary font-bold'
                                                            : 'hover:bg-light-background dark:hover:bg-dark-background'
                                                    }`}
                                                >
                                                    <FileText size={12} className="shrink-0 text-primary opacity-80" />
                                                    <span className="truncate">{t.title}</span>
                                                </button>
                                            ))}
                                        </div>
                                        <div className="border-t border-light-border dark:border-dark-border my-1" />
                                    </>
                                )}
                                <p className="px-2 py-0.5 text-[10px] font-black uppercase tracking-widest opacity-50">
                                    {isLocalMode ? 'Folder Notes' : 'Recent Notes'}
                                </p>
                                <div className="max-h-48 overflow-y-auto space-y-0.5">
                                    {recentNotes.length === 0 ? (
                                        <p className="px-2 py-2 text-xs opacity-60 italic">
                                            {openMiniTabs.length > 0 ? 'All notes are in Open Tabs above' : 'No notes yet'}
                                        </p>
                                    ) : (
                                        recentNotes.map((n) => (
                                            <button
                                                key={n.id}
                                                type="button"
                                                onClick={() => {
                                                    void openNoteTab(n.id);
                                                    setShowNotePicker(false);
                                                }}
                                                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left text-xs truncate cursor-pointer ${
                                                    currentNote?.id === n.id
                                                        ? 'bg-primary/10 text-primary font-bold'
                                                        : 'hover:bg-light-background dark:hover:bg-dark-background'
                                                }`}
                                            >
                                                <FileText size={12} className="shrink-0 opacity-60" />
                                                <span className="truncate">{n.title}</span>
                                            </button>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        data-testid="mini-quick-sermon-btn"
                        onClick={handleNewSermonNote}
                        className="p-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors cursor-pointer shrink-0"
                        title="1-Click New Sermon Note (Date, Speaker, Source URL)"
                    >
                        <Plus size={13} />
                    </button>
                </div>

                {/* Right: Watch & Study, Posture, Pin/PiP, Window Options (Desktop), Shade, Expand */}
                <div data-no-drag="true" className="flex items-center gap-0.5 shrink-0">
                    <button
                        type="button"
                        data-testid="mini-media-dock-toggle"
                        onClick={toggleSermonMediaDock}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            isSermonMediaDockOpen
                                ? 'bg-red-500/15 text-red-500'
                                : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background hover:text-primary'
                        }`}
                        title="Watch & Study — Attach YouTube, Vimeo, Live Stream, Podcast, or Local Sermon"
                    >
                        <PlayCircle size={15} />
                    </button>

                    <button
                        type="button"
                        data-testid="mini-doc-dock-toggle"
                        onClick={() => {
                            const next = !isMiniDocDockOpen;
                            setIsMiniDocDockOpen(next);
                            if (next && isSermonMediaDockOpen) {
                                toggleSermonMediaDock();
                            }
                        }}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            isMiniDocDockOpen
                                ? 'bg-indigo-500/15 text-indigo-500'
                                : 'text-light-text-secondary dark:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background hover:text-primary'
                        }`}
                        title="Study Docs & Slides — Read PDF, EPUB, PPTX, ODP, DOCX, XLSX, CSV or Images"
                    >
                        <FileStack size={14} />
                    </button>

                    {/* Posture switcher */}
                    <div className="flex items-center bg-light-background dark:bg-dark-background rounded-lg p-0.5 border border-light-border dark:border-dark-border mx-0.5">
                        <button
                            type="button"
                            data-testid="mini-posture-peek"
                            onClick={() => setMiniPosture('peek')}
                            className={`p-1 rounded transition-colors cursor-pointer ${
                                effectivePosture === 'peek' ? 'bg-primary text-[#121212]' : 'text-light-text-secondary hover:text-primary'
                            }`}
                            title="Notes-First + Quick-Peek Bible Card"
                        >
                            <PanelTop size={12} />
                        </button>
                        <button
                            type="button"
                            data-testid="mini-posture-stacked"
                            onClick={() => setMiniPosture('stacked')}
                            className={`p-1 rounded transition-colors cursor-pointer ${
                                effectivePosture === 'stacked' ? 'bg-primary text-[#121212]' : 'text-light-text-secondary hover:text-primary'
                            }`}
                            title="Stacked Split (Bible Top / Notes Bottom)"
                        >
                            <Rows size={12} />
                        </button>
                        {canSplitSideBySide && (
                            <button
                                type="button"
                                data-testid="mini-posture-split"
                                onClick={() => setMiniPosture('split')}
                                className={`p-1 rounded transition-colors cursor-pointer ${
                                    effectivePosture === 'split' ? 'bg-primary text-[#121212]' : 'text-light-text-secondary hover:text-primary'
                                }`}
                                title="Half-Screen Side-by-Side (Notes + Bible)"
                            >
                                <Columns size={12} />
                            </button>
                        )}
                    </div>

                    {/* Always-on-Top Pin (Tauri Desktop) or Floating PiP Popout (Web) */}
                    {isTauri ? (
                        <button
                            type="button"
                            data-testid="mini-pin-btn"
                            onClick={() => setMiniAlwaysOnTop(!miniAlwaysOnTop)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                miniAlwaysOnTop
                                    ? 'bg-primary/15 text-primary'
                                    : 'text-light-text-secondary hover:bg-light-background dark:hover:bg-dark-background'
                            }`}
                            title={miniAlwaysOnTop ? 'Always on Top: ON' : 'Always on Top: OFF'}
                        >
                            {miniAlwaysOnTop ? <Pin size={14} /> : <PinOff size={14} />}
                        </button>
                    ) : !isPopoutWindow ? (
                        <button
                            type="button"
                            data-testid="mini-web-pip-btn"
                            onClick={handlePopoutWebFloating}
                            className="p-1.5 rounded-lg text-light-text-secondary hover:text-primary hover:bg-light-background dark:hover:bg-dark-background transition-colors cursor-pointer"
                            title={
                                isDocumentPiPSupported()
                                    ? 'Pop Out Always-on-Top Floating Window (Document PiP)'
                                    : 'Pop Out Compact Floating Window'
                            }
                        >
                            <ExternalLink size={14} />
                        </button>
                    ) : null}

                    {/* Window Controls (True Native OS Opacity & 4-Corner Snap — Desktop Tauri) */}
                    {isTauri && (
                        <div ref={windowMenuRef} data-no-drag="true" className="relative">
                            <button
                                type="button"
                                data-testid="mini-window-options-btn"
                                aria-expanded={showWindowMenu}
                                onClick={() => {
                                    setShowNotePicker(false);
                                    setShowWindowMenu((v) => !v);
                                }}
                                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                    showWindowMenu
                                        ? 'bg-primary/15 text-primary'
                                        : 'text-light-text-secondary hover:text-primary hover:bg-light-background dark:hover:bg-dark-background'
                                }`}
                                title="Window Transparency & Corner Snap"
                            >
                                <SlidersHorizontal size={14} />
                            </button>
                            {showWindowMenu && (
                                <div
                                    data-testid="mini-window-options-menu"
                                    data-no-drag="true"
                                    className="absolute right-0 top-full mt-1 w-60 bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl shadow-2xl p-3 z-[95] space-y-3"
                                >
                                    {nativeOpacityAvailable && (
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between text-[11px] font-bold">
                                                <span>See-Through Opacity (Unfocused)</span>
                                                <span className="font-mono text-primary">{Math.round(miniOpacity * 100)}%</span>
                                            </div>
                                            <input
                                                type="range"
                                                min={45}
                                                max={100}
                                                value={Math.round(miniOpacity * 100)}
                                                onChange={(e) => handleOpacitySliderChange(Number(e.target.value))}
                                                onPointerUp={() => setIsPreviewingOpacity(false)}
                                                className="w-full accent-primary cursor-pointer"
                                            />
                                            <p className="text-[10px] opacity-65 leading-snug">
                                                Makes the window genuinely see-through over videos when unfocused; snaps to 100% on hover or click.
                                            </p>
                                        </div>
                                    )}

                                    <div className={`space-y-1.5 ${nativeOpacityAvailable ? 'pt-2 border-t border-light-border dark:border-dark-border' : ''}`}>
                                        <p className="text-[10px] font-black uppercase tracking-widest opacity-60">Snap Window</p>
                                        <div className="grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
                                            <button type="button" onClick={() => handleSnap('dock-left')} className="px-2 py-1 rounded-lg bg-light-background dark:bg-dark-background hover:text-primary cursor-pointer">Dock Left</button>
                                            <button type="button" onClick={() => handleSnap('dock-right')} className="px-2 py-1 rounded-lg bg-light-background dark:bg-dark-background hover:text-primary cursor-pointer">Dock Right</button>
                                            <button type="button" onClick={() => handleSnap('top-left')} className="px-2 py-1 rounded-lg bg-light-background dark:bg-dark-background hover:text-primary cursor-pointer">Top-Left</button>
                                            <button type="button" onClick={() => handleSnap('top-right')} className="px-2 py-1 rounded-lg bg-light-background dark:bg-dark-background hover:text-primary cursor-pointer">Top-Right</button>
                                            <button type="button" onClick={() => handleSnap('bottom-right')} className="col-span-2 px-2 py-1 rounded-lg bg-light-background dark:bg-dark-background hover:text-primary cursor-pointer">Bottom-Right Corner</button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Shade to Pill */}
                    <button
                        type="button"
                        data-testid="mini-shade-btn"
                        onClick={() => setMiniShaded(true)}
                        className="p-1.5 rounded-lg text-light-text-secondary hover:text-primary hover:bg-light-background dark:hover:bg-dark-background transition-colors cursor-pointer"
                        title="Collapse to Floating Pill (Shade Mode)"
                    >
                        <Minimize2 size={14} />
                    </button>

                    {/* Expand back to Full Study Desk */}
                    {!isPopoutWindow && (
                        <button
                            type="button"
                            data-testid="mini-exit-btn"
                            onClick={exitMiniMode}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-primary/15 text-primary hover:bg-primary/25 text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer ml-0.5"
                            title="Return to Full Workspace (Ctrl+Shift+M)"
                        >
                            <Maximize2 size={12} />
                            <span className="hidden sm:inline">Full</span>
                        </button>
                    )}
                </div>
            </header>

            {/* 2. Sticky Quick-Scripture Omnibar */}
            <div
                ref={omnibarContainerRef}
                className="relative px-2.5 py-1.5 bg-light-surface/80 dark:bg-dark-surface/80 border-b border-light-border dark:border-dark-border flex items-center gap-1.5 shrink-0 z-[70]"
            >
                <div className="relative flex-1 min-w-0">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-light-text-secondary opacity-60 pointer-events-none" />
                    <input
                        ref={omnibarRef}
                        data-testid="mini-scripture-omnibar"
                        type="text"
                        value={omnibarQuery}
                        onChange={(e) => {
                            setOmnibarQuery(e.target.value);
                            if (!e.target.value.trim()) setShowSearchDropdown(false);
                        }}
                        onKeyDown={handleOmnibarKeyDown}
                        placeholder="Verse or keyword (Rom 8:28 · Enter peek · Shift+Enter quote · Alt+Enter park)"
                        className="w-full pl-8 pr-7 py-1.5 text-xs rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-light-text-primary dark:text-dark-text-primary focus:outline-none focus:border-primary"
                    />
                    {omnibarQuery && (
                        <button
                            type="button"
                            onClick={() => {
                                setOmnibarQuery('');
                                setShowSearchDropdown(false);
                            }}
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-light-text-secondary hover:text-primary cursor-pointer"
                        >
                            <X size={12} />
                        </button>
                    )}
                </div>

                {/* Compact Translation Selector (Offline + Online Licensed Bibles) */}
                <select
                    aria-label="Bible Translation"
                    data-testid="mini-version-select"
                    value={mainVersion}
                    onChange={(e) => setMainVersion(e.target.value)}
                    className="px-2 py-1.5 text-[11px] font-black uppercase rounded-lg bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border text-primary focus:outline-none focus:border-primary cursor-pointer shrink-0"
                >
                    <optgroup label="Offline Bibles">
                        {(installedVersions.length > 0 ? installedVersions : [{ id: 'kjv', abbreviation: 'KJV' }]).map((v) => (
                            <option key={v.id} value={v.id}>
                                {v.abbreviation}
                            </option>
                        ))}
                    </optgroup>
                    {enabledOnlineVersions.length > 0 && (
                        <optgroup label="Online Licensed">
                            {enabledOnlineVersions.map((v) => (
                                <option key={v.id} value={v.id}>
                                    {v.abbreviation} ☁
                                </option>
                            ))}
                        </optgroup>
                    )}
                </select>

                {/* Quick toggle for Peek Card in peek posture */}
                {effectivePosture === 'peek' && (
                    <button
                        type="button"
                        data-testid="mini-toggle-peek-btn"
                        onClick={() => setMiniBiblePeekOpen(!isMiniBiblePeekOpen)}
                        className={`p-1.5 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                            isMiniBiblePeekOpen
                                ? 'bg-primary/15 border-primary/40 text-primary'
                                : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border text-light-text-secondary hover:text-primary'
                        }`}
                        title={isMiniBiblePeekOpen ? 'Hide Scripture Peek Card' : `Peek ${peekRefLabel}`}
                    >
                        <BookOpen size={13} />
                    </button>
                )}

                {/* Keyword Search Dropdown */}
                {showSearchDropdown && (
                    <div
                        data-testid="mini-keyword-results"
                        className="absolute left-2.5 right-2.5 top-full mt-1 max-h-64 overflow-y-auto bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl shadow-2xl p-1.5 z-[85] space-y-1"
                    >
                        <div className="flex items-center justify-between px-2 py-1">
                            <span className="text-[10px] font-black uppercase tracking-widest opacity-60">
                                {isSearchingKeyword ? 'Searching Scripture...' : `${searchMatches.length} Matches`}
                            </span>
                            <button
                                type="button"
                                onClick={() => setShowSearchDropdown(false)}
                                className="text-light-text-secondary hover:text-primary cursor-pointer"
                            >
                                <X size={12} />
                            </button>
                        </div>
                        {isSearchingKeyword ? (
                            <div className="py-4 flex items-center justify-center text-primary">
                                <Loader2 size={16} className="animate-spin" />
                            </div>
                        ) : searchMatches.length === 0 ? (
                            <p className="px-2 py-3 text-xs opacity-60 text-center">No matching verses found.</p>
                        ) : (
                            searchMatches.map((v) => {
                                const label = formatCanonicalRef(v.book, v.chapter, v.verse);
                                return (
                                    <div
                                        key={`${v.versionId}-${v.book}-${v.chapter}-${v.verse}`}
                                        className="group p-2 rounded-lg hover:bg-light-background dark:hover:bg-dark-background border border-transparent hover:border-light-border dark:hover:border-dark-border transition-colors"
                                    >
                                        <div className="flex items-center justify-between gap-2 mb-0.5">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setBibleFocus({ book: v.book, chapter: v.chapter, verse: v.verse, verseEnd: null });
                                                    if (effectivePosture === 'peek') setMiniBiblePeekOpen(true);
                                                    setShowSearchDropdown(false);
                                                }}
                                                className="text-xs font-extrabold text-primary hover:underline cursor-pointer"
                                            >
                                                {label}
                                            </button>
                                            <div className="flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        insertVersesIntoEditor([v], label, v.versionId);
                                                        setShowSearchDropdown(false);
                                                    }}
                                                    className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold hover:bg-primary/20 cursor-pointer"
                                                >
                                                    Insert
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => parkReferenceInNote(label)}
                                                    className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-300 text-[10px] font-bold hover:bg-amber-500/20 cursor-pointer"
                                                >
                                                    Park
                                                </button>
                                            </div>
                                        </div>
                                        <p className="text-[11px] leading-snug text-light-text-secondary dark:text-dark-text-secondary line-clamp-2">
                                            {v.text}
                                        </p>
                                    </div>
                                );
                            })
                        )}
                    </div>
                )}
            </div>

            {/* 3. Watch & Study Embedded Sermon Media Dock (when toggled open) */}
            <SermonMediaDock compact={true} />

            {/* 3b. Optional Compact Study Docs & Slides Dock inside Mini Mode */}
            {isMiniDocDockOpen && (
                <div className="h-[38vh] min-h-[200px] border-b border-indigo-500/25 shrink-0 overflow-hidden">
                    <React.Suspense fallback={<div className="p-4 text-xs opacity-60 text-center">Loading Study Docs…</div>}>
                        <StudyDocumentSidebar compact={true} onCloseCompact={() => setIsMiniDocDockOpen(false)} />
                    </React.Suspense>
                </div>
            )}

            {/* 4. Collapsible Top Scripture Peek Card (Posture A: Notes-First) */}
            {effectivePosture === 'peek' && isMiniBiblePeekOpen && (
                <div
                    data-testid="mini-scripture-peek-card"
                    className="border-b border-primary/25 bg-light-surface dark:bg-dark-surface px-3 py-2.5 shrink-0 max-h-[38vh] flex flex-col gap-2 shadow-sm"
                >
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-extrabold text-primary truncate">{peekRefLabel}</span>
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-black uppercase bg-primary/12 text-primary shrink-0">
                                {getVersionAbbrev(peekResolvedVersion)}
                                {peekIsFallback ? ' (Fallback)' : ''}
                            </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                type="button"
                                data-testid="mini-peek-insert-btn"
                                onClick={() => insertVersesIntoEditor(peekVerses, peekRefLabel, peekResolvedVersion)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary text-[#121212] text-[10px] font-black uppercase tracking-wider hover:opacity-90 cursor-pointer"
                                title="Insert formatted blockquote into note"
                            >
                                <Quote size={10} />
                                <span>Insert</span>
                            </button>
                            <button
                                type="button"
                                data-testid="mini-peek-listen-btn"
                                onClick={() => {
                                    if (!bibleFocus) return;
                                    if (isAudioBiblePlaying) {
                                        audioBibleController.pause();
                                    } else {
                                        void audioBibleController.playBibleChapter(
                                            bibleFocus.book,
                                            bibleFocus.chapter,
                                            mainVersion || 'kjv',
                                            bibleFocus.verse || 1
                                        );
                                    }
                                }}
                                className={`p-1 rounded-md border transition-colors cursor-pointer ${
                                    isAudioBiblePlaying
                                        ? 'bg-primary text-[#121212] border-primary'
                                        : 'border-light-border dark:border-dark-border text-light-text-secondary hover:text-primary'
                                }`}
                                title={isAudioBiblePlaying ? 'Pause narration' : `Listen to ${peekRefLabel}`}
                            >
                                {isAudioBiblePlaying ? <Pause size={11} /> : <Volume2 size={11} />}
                            </button>
                            <button
                                type="button"
                                data-testid="mini-peek-park-btn"
                                onClick={() => parkReferenceInNote(peekRefLabel)}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 text-[10px] font-bold hover:bg-amber-500/25 cursor-pointer"
                                title="Park in Verse Queue to study later"
                            >
                                <Bookmark size={10} />
                                <span>Park</span>
                            </button>
                            {installedVersions.length > 1 && (
                                <button
                                    type="button"
                                    data-testid="mini-peek-compare-btn"
                                    onClick={() => setCompareMode((v) => !v)}
                                    className={`p-1 rounded-md border transition-colors cursor-pointer ${
                                        compareMode
                                            ? 'bg-primary/15 border-primary/40 text-primary'
                                            : 'border-light-border dark:border-dark-border text-light-text-secondary hover:text-primary'
                                    }`}
                                    title="Compare side-by-side translation"
                                >
                                    <GitCompare size={11} />
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => setMiniPosture('stacked')}
                                className="p-1 rounded-md border border-light-border dark:border-dark-border text-light-text-secondary hover:text-primary cursor-pointer"
                                title="Open Full Chapter Reader"
                            >
                                <ArrowUpRight size={11} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setMiniBiblePeekOpen(false)}
                                className="p-1 rounded-md text-light-text-secondary hover:text-primary cursor-pointer"
                                title="Close Peek Card"
                            >
                                <X size={12} />
                            </button>
                        </div>
                    </div>

                    <div className="overflow-y-auto pr-1 space-y-1.5 text-xs leading-relaxed">
                        {peekLoading ? (
                            <div className="py-3 flex items-center justify-center text-primary">
                                <Loader2 size={15} className="animate-spin" />
                            </div>
                        ) : peekVerses.length === 0 ? (
                            <p className="text-xs opacity-60 italic">Passage unavailable in this translation.</p>
                        ) : (
                            <>
                                <div className="space-y-1 text-light-text-primary dark:text-dark-text-primary font-serif">
                                    {peekVerses.map((v) => (
                                        <p key={v.id}>
                                            <sup className="text-[10px] font-sans font-black text-primary mr-1">{v.verse}</sup>
                                            {v.text}
                                        </p>
                                    ))}
                                </div>
                                {compareMode && compareVerses.length > 0 && (
                                    <div className="mt-2 pt-2 border-t border-dashed border-light-border dark:border-dark-border space-y-1">
                                        <span className="inline-block text-[9px] font-black uppercase tracking-widest text-primary opacity-80">
                                            {getVersionAbbrev(compareResolvedVersion)}
                                            {compareIsFallback ? ' (Fallback)' : ''} Comparison
                                        </span>
                                        {compareVerses.map((v) => (
                                            <p key={`cmp-${v.id}`} className="text-[11px] text-light-text-secondary dark:text-dark-text-secondary font-serif">
                                                <sup className="text-[9px] font-sans font-bold text-primary mr-1">{v.verse}</sup>
                                                {v.text}
                                            </p>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* 5. Main Adaptive Study Workspace (Peek / Stacked / Split) */}
            <div
                ref={bodyContainerRef}
                className={`flex-1 min-h-0 flex overflow-hidden ${
                    effectivePosture === 'split' ? 'flex-row' : 'flex-col'
                }`}
            >
                {/* Stacked BibleReader — uses isMiniEmbedded so bibleFocus sync stays 100% live! */}
                {effectivePosture === 'stacked' && (
                    <>
                        <div style={{ height: `${stackedSplitPct}%` }} className="w-full min-h-0 overflow-hidden shrink-0">
                            <BibleReader isIndependent={true} isMiniEmbedded={true} />
                        </div>
                        <div
                            onPointerDown={handleDividerPointerDown}
                            className="h-2 w-full bg-light-surface dark:bg-dark-surface border-y border-light-border dark:border-dark-border cursor-row-resize flex items-center justify-center shrink-0 hover:bg-primary/20 transition-colors touch-none"
                            title="Drag to resize Bible / Notes split"
                        >
                            <div className="w-10 h-0.5 rounded-full bg-light-text-disabled opacity-50" />
                        </div>
                    </>
                )}

                {/* Active Note Editor (or Mini Quick-Start if no note selected) */}
                <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden">
                    {currentNote ? (
                        <EditorContainer />
                    ) : isRestoringActiveNote ? (
                        <div
                            data-testid="mini-restoring-note"
                            className="h-full flex flex-col items-center justify-center p-6 text-center gap-2.5 text-light-text-secondary dark:text-dark-text-secondary"
                        >
                            <Loader2 size={22} className="animate-spin text-primary" />
                            <p className="text-xs font-bold">Restoring your study note…</p>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-4">
                            <div className="w-12 h-12 rounded-2xl bg-primary/12 border border-primary/25 flex items-center justify-center text-primary">
                                <Sparkles size={22} />
                            </div>
                            <div className="space-y-1 max-w-xs">
                                <h3 className="text-base font-extrabold">Mini Sermon Companion</h3>
                                <p className="text-xs text-light-text-secondary dark:text-dark-text-secondary leading-relaxed">
                                    Take distraction-free notes beside any sermon, paste a YouTube/Vimeo/Podcast link for clickable timestamps, or search any verse above.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center justify-center gap-2">
                                {isLocalMode && needsLocalReconnect && (
                                    <button
                                        type="button"
                                        data-testid="mini-empty-reconnect-btn"
                                        onClick={() => void reconnectLocalFolder()}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-black uppercase tracking-wider hover:bg-amber-500/25 cursor-pointer"
                                    >
                                        <FolderOpen size={14} />
                                        <span>Reconnect {lastLocalFolderName || 'Folder'}</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    data-testid="mini-empty-new-sermon-btn"
                                    onClick={handleNewSermonNote}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-[#121212] text-xs font-black uppercase tracking-wider shadow-md hover:opacity-95 cursor-pointer"
                                >
                                    <Plus size={14} />
                                    <span>New Sermon Note</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        handleNewSermonNote().then(() => {
                                            if (!isSermonMediaDockOpen) toggleSermonMediaDock();
                                        });
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-light-border dark:border-dark-border hover:border-primary/50 text-xs font-bold cursor-pointer"
                                >
                                    <PlayCircle size={14} className="text-red-500" />
                                    <span>Watch Sermon</span>
                                </button>
                            </div>
                            {resumeCandidates.length > 0 && (
                                <div
                                    data-testid="mini-resume-recent-list"
                                    className="w-full max-w-xs pt-2 border-t border-light-border dark:border-dark-border space-y-1 text-left"
                                >
                                    <p className="text-[10px] font-black uppercase tracking-widest opacity-50">
                                        {openMiniTabs.length > 0 ? 'Resume Open / Recent' : 'Resume Recent'}
                                    </p>
                                    {resumeCandidates.slice(0, 4).map((n) => (
                                        <button
                                            key={n.id}
                                            type="button"
                                            onClick={() => void openNoteTab(n.id)}
                                            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg hover:bg-light-surface dark:hover:bg-dark-surface text-xs font-semibold cursor-pointer"
                                        >
                                            <span className="truncate">{n.title}</span>
                                            <CornerDownLeft size={11} className="opacity-40 shrink-0" />
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Half-Screen Split Right Bible Pane */}
                {effectivePosture === 'split' && (
                    <div className="w-[46%] min-w-[260px] h-full border-l border-light-border dark:border-dark-border overflow-hidden shrink-0">
                        <BibleReader isIndependent={true} isMiniEmbedded={true} />
                    </div>
                )}
            </div>

            {/* 6. Audio Bible Controls when Audio starts from Peek Card (so Peek posture always has Pause/Stop/Speed!) */}
            {effectivePosture === 'peek' && (
                <AudioBiblePlayerBar
                    currentBook={bibleFocus?.book || 'John'}
                    currentChapter={bibleFocus?.chapter || 1}
                    currentVersionId={mainVersion || 'kjv'}
                    selectedVerses={bibleFocus?.verse ? [bibleFocus.verse] : []}
                    totalVersesInChapter={peekChapterVerseCount || 40}
                />
            )}

            {/* 7. Auto-Collected Passages & Parked Verses Footer */}
            <AutoCollectedPassagesBar compact={true} />

            {/* 8. Lightweight Toast inside Web PiP / Popup Window (where MainLayout isn't mounted) */}
            {isPopoutWindow && toast && (
                <div className="fixed bottom-14 left-1/2 -translate-x-1/2 z-[200] px-4 py-2 bg-dark-surface border border-dark-border rounded-full shadow-2xl flex items-center gap-2 max-w-[90%]">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${toast.type === 'success' ? 'bg-green-500' : toast.type === 'error' ? 'bg-red-500' : 'bg-primary'}`} />
                    <span className="text-xs font-bold text-white truncate">{toast.message}</span>
                </div>
            )}
        </div>
    );
};
