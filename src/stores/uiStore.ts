import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Editor } from '@tiptap/react';
import { normalizeStrongsId } from '@/lib/bible/strongsCrossRef';
import {
    applySanctuaryTheme,
    isDarkSanctuaryTheme,
    type SanctuaryThemeId,
} from '@/lib/theme/sanctuaryThemes';
import {
    enterMiniModeWindow,
    exitMiniModeWindow,
    isMiniSessionActive,
    setMiniAlwaysOnTopWindow,
    setMiniShadedWindow,
} from '@/lib/window/miniWindowService';

export type MiniPosture = 'peek' | 'stacked' | 'split';

export interface AtlasInitialPassage {
    book: string;
    chapter: number;
    verse?: number | null;
    nonce: number;
}

interface UIStore {
    theme: 'light' | 'dark' | 'system';
    themeVariant: SanctuaryThemeId;
    lastLightVariant: 'linen' | 'paper' | 'sepia';
    lastDarkVariant: 'cosmic' | 'midnight' | 'oled';
    density: 'comfortable' | 'compact';

    // Editor & Reader Typography
    editorFontFamily: 'sans' | 'serif';
    editorFontSize: number;
    editorLineSpacing: number;
    bibleFontSize: number;
    writingLayout: 'centered' | 'full';
    autoSaveFrequency: number;
    enableAutoSave: boolean;
    markdownSupport: boolean;
    highAccuracyTranscription: boolean;
    transcriptionTier: 'bundled-tiny' | 'moonshine-fast' | 'whisper-small-global';
    useBrowserSpeechDictation: boolean;

    leftSidebarWidth: number;
    isLeftSidebarOpen: boolean;
    isLeftSidebarFloating: boolean;
    isRightSidebarFloating: boolean;
    leftSidebarContent: 'files' | 'outline' | 'voice' | null;
    leftSidebarPosition: { x: number, y: number };
    rightSidebarWidth: number;
    rightSidebarOpen: boolean;
    isRightSidebarDetached: boolean; // For window pop-out status
    rightSidebarContent: 'bible' | 'search' | 'lexicon' | 'crossrefs' | 'pins' | 'connections' | 'assistant' | 'commentary' | 'dictionary' | 'document' | null;
    rightSidebarPosition: { x: number, y: number };
    isBibleModalOpen: boolean;
    isStrongsModalOpen: boolean;
    selectedStrongsId: string | null;
    lexiconHistoryStack: string[];
    lexiconHistoryIndex: number;
    lexiconPreviousRightTab: 'bible' | 'search' | 'lexicon' | 'crossrefs' | 'pins' | 'connections' | 'assistant' | 'commentary' | 'dictionary' | 'document' | null;
    selectedVerseId: string | null;
    selectedDictionaryTerm: string | null;
    isSettingsModalOpen: boolean;
    settingsTab: 'appearance' | 'bible' | 'audio' | 'editor' | 'intelligence' | 'sync' | 'storage' | 'support' | 'resources';
    isTemplateModalOpen: boolean;
    isSearchModalOpen: boolean;
    searchQuery: string;
    isShortcutModalOpen: boolean;
    isUserGuideOpen: boolean;
    userGuideChapterId: string;
    isFocusMode: boolean;
    pulpitMode: boolean;
    pulpitModeType: 'scroll' | 'paginate';
    pulpitScrollSpeed: number;
    pulpitFontSize: number;
    pulpitHighContrast: boolean;
    pulpitTheme: 'standard' | 'dark' | 'contrast';
    focusedHeadingPos: number | null;
    activeEditor: Editor | null;
    toast: { message: string, type: 'success' | 'error' | 'info' } | null;
    isExportModalOpen: boolean;
    exportFormat: 'pdf' | 'docx' | 'md' | 'html' | 'txt' | null;
    isNoFolderModalOpen: boolean;
    isPairingModalOpen: boolean;
    pairingMode: 'host' | 'client' | null;
    isShareModalOpen: boolean;
    shareModalNoteId: string | null;
    shareModalInitialSheet: 'menu' | 'host' | 'join' | 'airgap';
    isScriptureAtlasOpen: boolean;
    atlasInitialPassage: AtlasInitialPassage | null;

    // Mini Mode & Watch-and-Study Sermon Companion
    isMiniMode: boolean;
    miniPosture: MiniPosture;
    miniAlwaysOnTop: boolean;
    miniOpacity: number;
    miniShaded: boolean;
    isMiniBiblePeekOpen: boolean;
    isSermonMediaDockOpen: boolean;
    pendingMediaSeekSeconds: number | null;
    pendingDocumentNav: { page?: number; slide?: number; cfi?: string; section?: string; label?: string; nonce: number } | null;

    // Versioning
    versionStatus: 'up-to-date' | 'outdated' | 'obsolete';
    updateInfo: { latest: string, minRequired: string, downloadUrl: string, message: string } | null;

    // Editor stats
    wordCount: number;
    characterCount: number;
    isMobile: boolean;
    mobileBibleState: 'closed' | 'half' | 'full';

    // Actions
    toggleTheme: () => void;
    setTheme: (theme: 'light' | 'dark' | 'system') => void;
    setThemeVariant: (variant: SanctuaryThemeId) => void;
    updateSettings: (settings: Partial<UIStore>) => void;
    toggleBibleModal: () => void;
    toggleStrongsModal: (id?: string | null) => void;
    toggleSettingsModal: (tab?: 'appearance' | 'bible' | 'audio' | 'editor' | 'intelligence' | 'sync' | 'storage' | 'support') => void;
    toggleTemplateModal: () => void;
    toggleSearchModal: (query?: string) => void;
    toggleShortcutModal: () => void;
    toggleUserGuide: (chapterId?: string) => void;
    toggleFocusMode: () => void;
    togglePulpitMode: () => void;
    setFocusedHeadingPos: (pos: number | null) => void;
    showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
    setEditor: (editor: Editor | null) => void;
    openExportModal: (format: 'pdf' | 'docx' | 'md' | 'html' | 'txt') => void;
    closeExportModal: () => void;
    toggleNoFolderModal: (isOpen?: boolean) => void;
    togglePairingModal: (mode?: 'host' | 'client' | null) => void;
    openShareModal: (noteId?: string | null, sheet?: 'menu' | 'host' | 'join' | 'airgap') => void;
    closeShareModal: () => void;
    openScriptureAtlas: (passage?: { book: string; chapter: number; verse?: number | null }) => void;
    closeScriptureAtlas: () => void;
    toggleScriptureAtlas: () => void;
    clearAtlasInitialPassage: () => void;
    enterMiniMode: (opts?: { openMediaDock?: boolean }) => void;
    exitMiniMode: () => void;
    toggleMiniMode: () => void;
    setMiniPosture: (posture: MiniPosture) => void;
    setMiniAlwaysOnTop: (enabled: boolean) => void;
    setMiniOpacity: (opacity: number) => void;
    setMiniShaded: (shaded: boolean) => void;
    setMiniBiblePeekOpen: (open: boolean) => void;
    setSermonMediaDockOpen: (open: boolean) => void;
    toggleSermonMediaDock: () => void;
    requestMediaSeek: (seconds: number | null) => void;
    requestDocumentNav: (nav: { page?: number; slide?: number; cfi?: string; section?: string; label?: string } | null) => void;
    toggleLeftSidebar: (content?: 'files' | 'outline' | 'voice') => void;
    openLeftSidebar: (content?: 'files' | 'outline' | 'voice') => void;
    closeLeftSidebar: () => void;
    toggleRightSidebar: (content?: 'bible' | 'search' | 'lexicon' | 'crossrefs' | 'pins' | 'connections' | 'assistant' | 'commentary' | 'dictionary' | 'document') => void;
    toggleLeftSidebarFloating: () => void;
    toggleRightSidebarFloating: () => void;
    setRightSidebarDetached: (isDetached: boolean) => void;
    setLeftSidebarWidth: (width: number) => void;
    setRightSidebarWidth: (width: number) => void;
    setLeftSidebarPosition: (pos: { x: number, y: number }) => void;
    setRightSidebarPosition: (pos: { x: number, y: number }) => void;
    openRightSidebar: (content: 'bible' | 'search' | 'lexicon' | 'crossrefs' | 'pins' | 'connections' | 'assistant' | 'commentary' | 'dictionary' | 'document') => void;
    closeRightSidebar: () => void;
    openLexicon: (id?: string) => void;
    navigateLexicon: (id: string) => void;
    lexiconGoBack: () => void;
    lexiconGoForward: () => void;
    lexiconJumpToHistoryIndex: (index: number) => void;
    openCrossRefs: (verseId?: string) => void;
    setSelectedVerseId: (id: string | null) => void;
    openCommentary: () => void;
    openDictionary: (term?: string) => void;
    setSelectedDictionaryTerm: (term: string | null) => void;
    setPulpitModeType: (mode: 'scroll' | 'paginate') => void;
    setPulpitScrollSpeed: (speed: number) => void;
    setPulpitFontSize: (size: number) => void;
    setBibleFontSize: (size: number) => void;
    setPulpitHighContrast: (highContrast: boolean) => void;
    setPulpitTheme: (theme: 'standard' | 'dark' | 'contrast') => void;
    setEditorStats: (words: number, characters: number) => void;
    setIsMobile: (isMobile: boolean) => void;
    setVersionStatus: (status: 'up-to-date' | 'outdated' | 'obsolete', info?: any) => void;
    setMobileBibleState: (mobileState: 'closed' | 'half' | 'full') => void;
    cycleMobileBibleState: () => void;
}

export const useUIStore = create<UIStore>()(
    persist(
        (set) => ({
            theme: 'light',
            themeVariant: 'linen',
            lastLightVariant: 'linen',
            lastDarkVariant: 'cosmic',
            density: 'comfortable',

            editorFontFamily: 'serif',
            editorFontSize: 16,
            editorLineSpacing: 1.5,
            bibleFontSize: 16,
            writingLayout: 'centered',
            autoSaveFrequency: 5000,
            enableAutoSave: true,
            markdownSupport: true,
            highAccuracyTranscription: false,
            transcriptionTier: 'bundled-tiny',
            useBrowserSpeechDictation: false,

            leftSidebarWidth: 280,
            isLeftSidebarOpen: false,
            isLeftSidebarFloating: false,
            isRightSidebarFloating: false,
            leftSidebarContent: 'files',
            leftSidebarPosition: { x: 0, y: 0 },
            rightSidebarWidth: 350,
            rightSidebarOpen: false,
            isRightSidebarDetached: false,
            rightSidebarContent: null,
            rightSidebarPosition: { x: 0, y: 0 },
            isBibleModalOpen: false,
            isStrongsModalOpen: false,
            selectedStrongsId: null,
            lexiconHistoryStack: [],
            lexiconHistoryIndex: -1,
            lexiconPreviousRightTab: null,
            selectedVerseId: null,
            selectedDictionaryTerm: null,
            isSettingsModalOpen: false,
            settingsTab: 'appearance',
            isTemplateModalOpen: false,
            isSearchModalOpen: false,
            searchQuery: '',
            isShortcutModalOpen: false,
            isUserGuideOpen: false,
            userGuideChapterId: 'getting-started',
            isFocusMode: false,
            pulpitMode: false,
            pulpitModeType: 'scroll',
            pulpitScrollSpeed: 120,
            pulpitFontSize: 32,
            pulpitHighContrast: false,
            pulpitTheme: 'standard',
            focusedHeadingPos: null,
            activeEditor: null,
            toast: null,
            isExportModalOpen: false,
            exportFormat: null,
            isNoFolderModalOpen: false,
            isPairingModalOpen: false,
            pairingMode: null,
            isShareModalOpen: false,
            shareModalNoteId: null,
            shareModalInitialSheet: 'menu',
            isScriptureAtlasOpen: false,
            atlasInitialPassage: null,

            isMiniMode: isMiniSessionActive(),
            miniPosture: 'peek',
            miniAlwaysOnTop: true,
            miniOpacity: 1,
            miniShaded: false,
            isMiniBiblePeekOpen: false,
            isSermonMediaDockOpen: false,
            pendingMediaSeekSeconds: null,
            pendingDocumentNav: null,

            wordCount: 0,
            characterCount: 0,
            isMobile: false,

            versionStatus: 'up-to-date',
            updateInfo: null,

            toggleTheme: () =>
                set((state) => {
                    const goingDark = state.theme !== 'dark';
                    const nextVariant: SanctuaryThemeId = goingDark
                        ? state.lastDarkVariant || 'cosmic'
                        : state.lastLightVariant || 'linen';
                    applySanctuaryTheme(nextVariant);
                    return {
                        theme: goingDark ? 'dark' : 'light',
                        themeVariant: nextVariant,
                    };
                }),

            setThemeVariant: (variant) =>
                set((state) => {
                    const isDark = isDarkSanctuaryTheme(variant);
                    applySanctuaryTheme(variant);
                    return {
                        theme: isDark ? 'dark' : 'light',
                        themeVariant: variant,
                        lastLightVariant: !isDark ? (variant as 'linen' | 'paper' | 'sepia') : state.lastLightVariant,
                        lastDarkVariant: isDark ? (variant as 'cosmic' | 'midnight' | 'oled') : state.lastDarkVariant,
                    };
                }),

            toggleBibleModal: () => set((state) => ({ isBibleModalOpen: !state.isBibleModalOpen })),
            toggleStrongsModal: (id) => set((state) => {
                if (id === null) return { isStrongsModalOpen: false, selectedStrongsId: null };
                if (typeof id === 'string') {
                    const norm = normalizeStrongsId(id);
                    const cur = state.lexiconHistoryStack[state.lexiconHistoryIndex];
                    if (norm && norm !== cur) {
                        const base = state.lexiconHistoryStack.slice(0, state.lexiconHistoryIndex + 1);
                        const nextStack = [...base, norm].slice(-30);
                        return {
                            isStrongsModalOpen: true,
                            selectedStrongsId: norm,
                            lexiconHistoryStack: nextStack,
                            lexiconHistoryIndex: nextStack.length - 1,
                        };
                    }
                    return { isStrongsModalOpen: true, selectedStrongsId: norm || state.selectedStrongsId };
                }

                return {
                    isStrongsModalOpen: !state.isStrongsModalOpen,
                    selectedStrongsId: state.selectedStrongsId
                };
            }),
            toggleSettingsModal: (tab) => set((state) => ({
                isSettingsModalOpen: !state.isSettingsModalOpen,
                settingsTab: tab || state.settingsTab
            })),
            toggleTemplateModal: () => set((state) => ({ isTemplateModalOpen: !state.isTemplateModalOpen })),
            toggleSearchModal: (query) => set((state) => ({
                isSearchModalOpen: !state.isSearchModalOpen,
                searchQuery: query || ''
            })),
            toggleShortcutModal: () => set((state) => ({ isShortcutModalOpen: !state.isShortcutModalOpen })),
            toggleUserGuide: (chapterId) => set((state) => ({
                isUserGuideOpen: !state.isUserGuideOpen,
                userGuideChapterId: chapterId || state.userGuideChapterId || 'getting-started'
            })),
            togglePairingModal: (mode) => set((state) => {
                if (mode !== undefined) {
                    return { isPairingModalOpen: !!mode, pairingMode: mode };
                }
                return { isPairingModalOpen: !state.isPairingModalOpen };
            }),
            openShareModal: (noteId = null, sheet = 'menu') => set({
                isShareModalOpen: true,
                shareModalNoteId: noteId,
                shareModalInitialSheet: sheet,
            }),
            closeShareModal: () => set({
                isShareModalOpen: false,
                shareModalNoteId: null,
                shareModalInitialSheet: 'menu',
            }),
            openScriptureAtlas: (passage) => set((state) => ({
                isScriptureAtlasOpen: true,
                atlasInitialPassage: passage
                    ? {
                        book: passage.book,
                        chapter: passage.chapter,
                        verse: passage.verse ?? 1,
                        nonce: Date.now(),
                    }
                    : state.atlasInitialPassage,
            })),
            closeScriptureAtlas: () => set({ isScriptureAtlasOpen: false }),
            toggleScriptureAtlas: () => set((state) => ({ isScriptureAtlasOpen: !state.isScriptureAtlasOpen })),
            clearAtlasInitialPassage: () => set({ atlasInitialPassage: null }),

            enterMiniMode: (opts) => set((state) => {
                void enterMiniModeWindow({ alwaysOnTop: state.miniAlwaysOnTop });
                return {
                    isMiniMode: true,
                    isMobile: false,
                    miniShaded: false,
                    isFocusMode: false,
                    pulpitMode: false,
                    isScriptureAtlasOpen: false,
                    isSermonMediaDockOpen: opts?.openMediaDock ?? state.isSermonMediaDockOpen,
                };
            }),
            exitMiniMode: () => set(() => {
                void exitMiniModeWindow();
                return {
                    isMiniMode: false,
                    isMobile: false,
                    miniShaded: false,
                };
            }),
            toggleMiniMode: () => set((state) => {
                if (state.isMiniMode) {
                    void exitMiniModeWindow();
                    return { isMiniMode: false, isMobile: false, miniShaded: false };
                }
                void enterMiniModeWindow({ alwaysOnTop: state.miniAlwaysOnTop });
                return {
                    isMiniMode: true,
                    isMobile: false,
                    miniShaded: false,
                    isFocusMode: false,
                    pulpitMode: false,
                    isScriptureAtlasOpen: false,
                };
            }),
            setMiniPosture: (posture) => set({ miniPosture: posture }),
            setMiniAlwaysOnTop: (enabled) => {
                void setMiniAlwaysOnTopWindow(enabled);
                set({ miniAlwaysOnTop: enabled });
            },
            setMiniOpacity: (opacity) => set({ miniOpacity: Math.max(0.45, Math.min(1, opacity)) }),
            setMiniShaded: (shaded) => {
                void setMiniShadedWindow(shaded);
                set({ miniShaded: shaded });
            },
            setMiniBiblePeekOpen: (open) => set({ isMiniBiblePeekOpen: open }),
            setSermonMediaDockOpen: (open) => set({ isSermonMediaDockOpen: open }),
            toggleSermonMediaDock: () => set((state) => ({ isSermonMediaDockOpen: !state.isSermonMediaDockOpen })),
            requestMediaSeek: (seconds) => set({
                pendingMediaSeekSeconds: seconds,
                ...(seconds !== null ? { isSermonMediaDockOpen: true } : {}),
            }),
            requestDocumentNav: (nav) => set((state) => ({
                pendingDocumentNav: nav ? { ...nav, nonce: Date.now() } : null,
                ...(nav && !state.isMiniMode ? { rightSidebarOpen: true, rightSidebarContent: 'document' as const } : {}),
            })),
            toggleFocusMode: () => set((state) => ({ isFocusMode: !state.isFocusMode })),
            togglePulpitMode: () => set((state) => ({ pulpitMode: !state.pulpitMode })),
            setFocusedHeadingPos: (pos) => set({ focusedHeadingPos: pos }),
            showToast: (message, type = 'success') => {
                set({ toast: { message, type } });
                setTimeout(() => set({ toast: null }), 3000);
            },
            setEditor: (editor) => set({ activeEditor: editor }),
            openExportModal: (format) => set({ isExportModalOpen: true, exportFormat: format }),
            closeExportModal: () => set({ isExportModalOpen: false, exportFormat: null }),
            toggleNoFolderModal: (isOpen) => set((state) => ({
                isNoFolderModalOpen: isOpen !== undefined ? isOpen : !state.isNoFolderModalOpen
            })),

            toggleLeftSidebar: (content) => set((state) => {
                if (!state.isLeftSidebarOpen) {
                    return {
                        isLeftSidebarOpen: true,
                        leftSidebarContent: content || state.leftSidebarContent || 'files'
                    };
                }

                if (!content || state.leftSidebarContent === content) {
                    return {
                        isLeftSidebarOpen: false,
                        leftSidebarContent: null
                    };
                }

                return {
                    leftSidebarContent: content
                };
            }),

            toggleRightSidebar: (content) => set((state) => {
                if (!state.rightSidebarOpen) {
                    return {
                        rightSidebarOpen: true,
                        rightSidebarContent: content || state.rightSidebarContent || 'bible'
                    };
                }

                if (!content || state.rightSidebarContent === content) {
                    return {
                        rightSidebarOpen: false,
                        rightSidebarContent: null
                    };
                }

                return {
                    rightSidebarContent: content
                };
            }),
            toggleLeftSidebarFloating: () => set((state) => ({ isLeftSidebarFloating: !state.isLeftSidebarFloating })),
            toggleRightSidebarFloating: () => set((state) => ({ isRightSidebarFloating: !state.isRightSidebarFloating })),
            setRightSidebarDetached: (isDetached) => set({ isRightSidebarDetached: isDetached }),

            openLexicon: (id) => set((state) => {
                const prevTab =
                    state.rightSidebarContent && state.rightSidebarContent !== 'lexicon'
                        ? state.rightSidebarContent
                        : state.lexiconPreviousRightTab;
                if (id) {
                    const norm = normalizeStrongsId(id);
                    const cur = state.lexiconHistoryStack[state.lexiconHistoryIndex];
                    if (norm && norm !== cur) {
                        const base = state.lexiconHistoryStack.slice(0, state.lexiconHistoryIndex + 1);
                        const nextStack = [...base, norm].slice(-30);
                        return {
                            rightSidebarOpen: true,
                            rightSidebarContent: 'lexicon',
                            lexiconPreviousRightTab: prevTab,
                            selectedStrongsId: norm,
                            lexiconHistoryStack: nextStack,
                            lexiconHistoryIndex: nextStack.length - 1,
                        };
                    }
                    return {
                        rightSidebarOpen: true,
                        rightSidebarContent: 'lexicon',
                        lexiconPreviousRightTab: prevTab,
                        selectedStrongsId: norm || state.selectedStrongsId,
                    };
                }
                return {
                    rightSidebarOpen: true,
                    rightSidebarContent: 'lexicon',
                    lexiconPreviousRightTab: prevTab,
                    selectedStrongsId: state.selectedStrongsId,
                };
            }),
            navigateLexicon: (id) => set((state) => {
                const norm = normalizeStrongsId(id);
                if (!norm) return state;
                const cur = state.lexiconHistoryStack[state.lexiconHistoryIndex];
                if (norm === cur) {
                    return { selectedStrongsId: norm };
                }
                const base = state.lexiconHistoryStack.slice(0, state.lexiconHistoryIndex + 1);
                const nextStack = [...base, norm].slice(-30);
                return {
                    selectedStrongsId: norm,
                    lexiconHistoryStack: nextStack,
                    lexiconHistoryIndex: nextStack.length - 1,
                };
            }),
            lexiconGoBack: () => set((state) => {
                if (state.lexiconHistoryIndex <= 0) return state;
                const nextIdx = state.lexiconHistoryIndex - 1;
                return {
                    lexiconHistoryIndex: nextIdx,
                    selectedStrongsId: state.lexiconHistoryStack[nextIdx],
                };
            }),
            lexiconGoForward: () => set((state) => {
                if (state.lexiconHistoryIndex < 0 || state.lexiconHistoryIndex >= state.lexiconHistoryStack.length - 1) return state;
                const nextIdx = state.lexiconHistoryIndex + 1;
                return {
                    lexiconHistoryIndex: nextIdx,
                    selectedStrongsId: state.lexiconHistoryStack[nextIdx],
                };
            }),
            lexiconJumpToHistoryIndex: (index) => set((state) => {
                if (index < 0 || index >= state.lexiconHistoryStack.length) return state;
                return {
                    lexiconHistoryIndex: index,
                    selectedStrongsId: state.lexiconHistoryStack[index],
                };
            }),

            setSelectedVerseId: (id) => set({ selectedVerseId: id }),
            openCrossRefs: (verseId) => set((state) => ({
                rightSidebarOpen: true,
                rightSidebarContent: 'crossrefs',
                selectedVerseId: verseId || state.selectedVerseId
            })),

            openCommentary: () => set({
                rightSidebarOpen: true,
                rightSidebarContent: 'commentary'
            }),

            openDictionary: (term) => set((state) => ({
                rightSidebarOpen: true,
                rightSidebarContent: 'dictionary',
                selectedDictionaryTerm: term !== undefined ? term : state.selectedDictionaryTerm
            })),

            setSelectedDictionaryTerm: (term) => set({ selectedDictionaryTerm: term }),
            setPulpitModeType: (mode) => set({ pulpitModeType: mode }),
            setPulpitScrollSpeed: (speed) => set({ pulpitScrollSpeed: speed }),
            setPulpitFontSize: (size) => set({ pulpitFontSize: size }),
            setBibleFontSize: (size) => set({ bibleFontSize: Math.max(12, Math.min(24, size)) }),
            setPulpitHighContrast: (highContrast) => set((state) => ({
                pulpitHighContrast: highContrast,
                pulpitTheme: highContrast ? 'contrast' : (state.pulpitTheme === 'contrast' ? 'standard' : state.pulpitTheme)
            })),
            setPulpitTheme: (theme) => set({
                pulpitTheme: theme,
                pulpitHighContrast: theme === 'contrast'
            }),

            setTheme: (theme) =>
                set((state) => {
                    let isDark = theme === 'dark';
                    if (theme === 'system') {
                        isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                    }
                    const nextVariant: SanctuaryThemeId = isDark
                        ? state.lastDarkVariant || 'cosmic'
                        : state.lastLightVariant || 'linen';
                    applySanctuaryTheme(nextVariant);
                    return { theme, themeVariant: nextVariant };
                }),

            updateSettings: (newSettings) => set((state) => ({ ...state, ...newSettings })),
            setLeftSidebarWidth: (width) => set({ leftSidebarWidth: width }),
            setRightSidebarWidth: (width) => set({ rightSidebarWidth: width }),
            openLeftSidebar: (content) => set({ isLeftSidebarOpen: true, leftSidebarContent: content || 'files' }),
            closeLeftSidebar: () => set({ isLeftSidebarOpen: false, leftSidebarContent: null }),
            openRightSidebar: (content) => set((state) => ({
                rightSidebarOpen: true,
                rightSidebarContent: content,
                mobileBibleState: content === 'bible' && state.mobileBibleState === 'closed' ? 'half' : state.mobileBibleState,
                ...(typeof window !== 'undefined' && window.innerWidth < 1024 ? { isLeftSidebarOpen: false, leftSidebarContent: null } : {})
            })),
            closeRightSidebar: () => set({ rightSidebarOpen: false, rightSidebarContent: null }),
            setEditorStats: (words, characters) => set({ wordCount: words, characterCount: characters }),
            setLeftSidebarPosition: (pos) => set({ leftSidebarPosition: pos }),
            setRightSidebarPosition: (pos) => set({ rightSidebarPosition: pos }),
            setIsMobile: (isMobile) => set((state) => {
                // Never flip into Phone Shell while inside Mini Mode!
                if (state.isMiniMode) {
                    return { isMobile: false };
                }
                if (state.isMobile === isMobile) {
                    return state;
                }
                return {
                    isMobile,
                    // Close drawer transiently when entering mobile width, without erasing saved leftSidebarContent
                    isLeftSidebarOpen: isMobile ? false : state.isLeftSidebarOpen,
                };
            }),
            setVersionStatus: (status, info) => set({ versionStatus: status, updateInfo: info || null }),

            mobileBibleState: 'closed',
            setMobileBibleState: (mobileState) => set((state) => {
                if (mobileState === 'closed') {
                    return {
                        mobileBibleState: 'closed',
                        rightSidebarOpen: state.rightSidebarContent === 'bible' ? false : state.rightSidebarOpen,
                        rightSidebarContent: state.rightSidebarContent === 'bible' ? null : state.rightSidebarContent,
                    };
                }
                return {
                    mobileBibleState: mobileState,
                    rightSidebarOpen: true,
                    rightSidebarContent: 'bible',
                };
            }),
            cycleMobileBibleState: () => set((state) => {
                // If Bible is not open or different content active, start at half
                if (!state.rightSidebarOpen || state.rightSidebarContent !== 'bible' || state.mobileBibleState === 'closed') {
                    return {
                        mobileBibleState: 'half',
                        rightSidebarOpen: true,
                        rightSidebarContent: 'bible',
                    };
                }
                if (state.mobileBibleState === 'half') {
                    return {
                        mobileBibleState: 'full',
                        rightSidebarOpen: true,
                        rightSidebarContent: 'bible',
                    };
                }
                // 'full' -> 'closed'
                return {
                    mobileBibleState: 'closed',
                    rightSidebarOpen: false,
                    rightSidebarContent: null,
                };
            }),
        }),
        {
            name: 'parchments-ui',
            partialize: (state) => ({
                theme: state.theme,
                themeVariant: state.themeVariant,
                lastLightVariant: state.lastLightVariant,
                lastDarkVariant: state.lastDarkVariant,
                density: state.density,
                editorFontFamily: state.editorFontFamily,
                editorFontSize: state.editorFontSize,
                editorLineSpacing: state.editorLineSpacing,
                bibleFontSize: state.bibleFontSize,
                writingLayout: state.writingLayout,
                autoSaveFrequency: state.autoSaveFrequency,
                enableAutoSave: state.enableAutoSave,
                markdownSupport: state.markdownSupport,
                highAccuracyTranscription: state.highAccuracyTranscription,
                transcriptionTier: state.transcriptionTier,
                useBrowserSpeechDictation: state.useBrowserSpeechDictation,
                leftSidebarWidth: state.leftSidebarWidth,
                isLeftSidebarOpen: state.isLeftSidebarOpen,
                leftSidebarContent: state.leftSidebarContent,
                isLeftSidebarFloating: state.isLeftSidebarFloating,
                rightSidebarWidth: state.rightSidebarWidth,
                rightSidebarOpen: state.rightSidebarOpen,
                isRightSidebarFloating: state.isRightSidebarFloating,
                rightSidebarContent: state.rightSidebarContent,
                isRightSidebarDetached: state.isRightSidebarDetached,
                leftSidebarPosition: state.leftSidebarPosition,
                rightSidebarPosition: state.rightSidebarPosition,
                focusedHeadingPos: null,
                pulpitMode: state.pulpitMode,
                pulpitTheme: state.pulpitTheme,
                pulpitFontSize: state.pulpitFontSize,
                pulpitScrollSpeed: state.pulpitScrollSpeed,
                pulpitModeType: state.pulpitModeType,
                miniPosture: state.miniPosture,
                miniAlwaysOnTop: state.miniAlwaysOnTop,
                miniOpacity: state.miniOpacity,
            }),
            onRehydrateStorage: () => (state) => {
                if (state) {
                    const fallbackVariant: SanctuaryThemeId =
                        state.themeVariant || (state.theme === 'dark' ? 'midnight' : 'linen');
                    applySanctuaryTheme(fallbackVariant);
                }
            }
        }
    )
);
