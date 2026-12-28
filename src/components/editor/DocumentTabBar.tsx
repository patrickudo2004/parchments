import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
    FileText,
    Mic,
    Pin,
    Plus,
    X,
    Layers,
    ChevronDown,
    MonitorPlay,
    XCircle,
    PinOff,
} from 'lucide-react';
import { useNoteStore } from '@/stores/noteStore';
import { useUIStore } from '@/stores/uiStore';
import { useReadingPlanStore } from '@/stores/readingPlanStore';

interface ResolvedTab {
    id: string;
    title: string;
    isVoice: boolean;
    isPinned: boolean;
    isActive: boolean;
}

interface ContextMenuState {
    tabId: string;
    x: number;
    y: number;
}

export const DocumentTabBar: React.FC = () => {
    const {
        notes,
        localFiles,
        isLocalMode,
        currentNote,
        openTabIds,
        pinnedTabIds,
        openNoteTab,
        closeNoteTab,
        closeOtherTabs,
        closeAllTabs,
        togglePinTab,
        reorderTabs,
        createNote,
    } = useNoteStore();

    const { pulpitMode, isFocusMode, togglePulpitMode } = useUIStore();
    const { isLectioModeActive } = useReadingPlanStore();

    const stripRef = useRef<HTMLDivElement>(null);
    const [draggedTabId, setDraggedTabId] = useState<string | null>(null);
    const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
    const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
    const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);

    const resolvedTabs = useMemo<ResolvedTab[]>(() => {
        const list: ResolvedTab[] = [];
        for (const id of openTabIds) {
            if (isLocalMode) {
                const lf = localFiles.find((f) => f.id === id && f.kind === 'file');
                const matchedCurrent = currentNote?.id === id ? currentNote : null;
                if (!lf && !matchedCurrent) continue;
                const rawName = lf?.name || matchedCurrent?.title || 'Untitled Note';
                const cleanTitle = rawName.replace(/\.(html|htm|txt|md|markdown|mdown|mkdn|webm|mp4|m4a|mp3|ogg|wav)$/i, '');
                const isVoice = matchedCurrent?.type === 'voice' || /\.(webm|mp4|m4a|mp3|ogg|wav)$/i.test(rawName);
                list.push({
                    id,
                    title: matchedCurrent?.title || cleanTitle || 'Untitled Note',
                    isVoice,
                    isPinned: pinnedTabIds.includes(id),
                    isActive: currentNote?.id === id,
                });
            } else {
                const n = notes.find((item) => item.id === id) || (currentNote?.id === id ? currentNote : null);
                if (!n) continue;
                list.push({
                    id,
                    title: (currentNote?.id === id ? currentNote.title : n.title) || 'Untitled Note',
                    isVoice: n.type === 'voice',
                    isPinned: pinnedTabIds.includes(id),
                    isActive: currentNote?.id === id,
                });
            }
        }
        return list;
    }, [openTabIds, pinnedTabIds, notes, localFiles, isLocalMode, currentNote]);

    // Scroll active tab into view when switched
    useEffect(() => {
        if (!currentNote?.id || !stripRef.current) return;
        const activeEl = stripRef.current.querySelector(`[data-testid="doc-tab-${CSS.escape(currentNote.id)}"]`) as HTMLElement | null;
        if (activeEl) {
            activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        }
    }, [currentNote?.id]);

    // Close context menu on outside click / Escape
    useEffect(() => {
        if (!contextMenu) return;
        const close = () => setContextMenu(null);
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setContextMenu(null);
        };
        window.addEventListener('click', close);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('click', close);
            window.removeEventListener('keydown', onKey);
        };
    }, [contextMenu]);

    // Browser-safe keyboard shortcuts: Alt+W (close active tab), Alt+[ / Alt+] (prev/next tab)
    useEffect(() => {
        if (pulpitMode || isFocusMode || isLectioModeActive || resolvedTabs.length === 0) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (!e.altKey || e.ctrlKey || e.metaKey) return;
            if (e.key.toLowerCase() === 'w' && currentNote) {
                e.preventDefault();
                void closeNoteTab(currentNote.id);
            } else if (e.key === '[' && resolvedTabs.length > 1) {
                e.preventDefault();
                const idx = resolvedTabs.findIndex((t) => t.isActive);
                const prevIdx = idx <= 0 ? resolvedTabs.length - 1 : idx - 1;
                void openNoteTab(resolvedTabs[prevIdx].id);
            } else if (e.key === ']' && resolvedTabs.length > 1) {
                e.preventDefault();
                const idx = resolvedTabs.findIndex((t) => t.isActive);
                const nextIdx = idx === -1 || idx >= resolvedTabs.length - 1 ? 0 : idx + 1;
                void openNoteTab(resolvedTabs[nextIdx].id);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [pulpitMode, isFocusMode, isLectioModeActive, resolvedTabs, currentNote, closeNoteTab, openNoteTab]);

    if (pulpitMode || isFocusMode || isLectioModeActive || resolvedTabs.length === 0) {
        return null;
    }

    const activeTab = resolvedTabs.find((t) => t.isActive) || resolvedTabs[0];

    const handleNewTab = async () => {
        try {
            await createNote(null);
            setIsMobileSheetOpen(false);
        } catch {
            // Store already shows a toast when local folder needs reconnect
        }
    };

    const handleOpenInPulpit = async (tabId: string) => {
        setContextMenu(null);
        if (currentNote?.id !== tabId) {
            await openNoteTab(tabId);
        }
        togglePulpitMode();
    };

    return (
        <>
            {/* Desktop & Tablet Horizontal Tab Bar (>= 768px) */}
            <div
                data-testid="document-tab-bar"
                className="hidden md:flex print:hidden items-stretch h-9 shrink-0 bg-light-surface/80 dark:bg-dark-surface/80 border-b border-light-border dark:border-dark-border select-none relative z-20"
            >
                <div
                    ref={stripRef}
                    onWheel={(e) => {
                        if (stripRef.current && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                            stripRef.current.scrollLeft += e.deltaY;
                        }
                    }}
                    className="flex-1 flex items-stretch overflow-x-auto no-scrollbar min-w-0"
                    role="tablist"
                    aria-label="Open Notes"
                >
                    {resolvedTabs.map((tab) => {
                        const isDropTarget = dragOverTabId === tab.id && draggedTabId && draggedTabId !== tab.id;
                        return (
                            <div
                                key={tab.id}
                                role="tab"
                                aria-selected={tab.isActive}
                                data-testid={`doc-tab-${tab.id}`}
                                data-active={tab.isActive ? 'true' : 'false'}
                                data-pinned={tab.isPinned ? 'true' : 'false'}
                                draggable
                                onDragStart={(e) => {
                                    setDraggedTabId(tab.id);
                                    e.dataTransfer.effectAllowed = 'move';
                                    e.dataTransfer.setData('text/plain', tab.id);
                                }}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    e.dataTransfer.dropEffect = 'move';
                                    if (dragOverTabId !== tab.id) setDragOverTabId(tab.id);
                                }}
                                onDragLeave={() => {
                                    if (dragOverTabId === tab.id) setDragOverTabId(null);
                                }}
                                onDrop={(e) => {
                                    e.preventDefault();
                                    const sourceId = draggedTabId || e.dataTransfer.getData('text/plain');
                                    if (sourceId && sourceId !== tab.id) {
                                        reorderTabs(sourceId, tab.id);
                                    }
                                    setDraggedTabId(null);
                                    setDragOverTabId(null);
                                }}
                                onDragEnd={() => {
                                    setDraggedTabId(null);
                                    setDragOverTabId(null);
                                }}
                                onClick={() => {
                                    if (!tab.isActive) void openNoteTab(tab.id);
                                }}
                                onAuxClick={(e) => {
                                    if (e.button === 1) {
                                        e.preventDefault();
                                        void closeNoteTab(tab.id);
                                    }
                                }}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    const menuWidth = 196;
                                    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 12);
                                    const y = Math.min(e.clientY, window.innerHeight - 210);
                                    setContextMenu({ tabId: tab.id, x, y });
                                }}
                                title={`${tab.title}${tab.isPinned ? ' (Pinned)' : ''}`}
                                className={`group relative flex items-center gap-1.5 pl-3 pr-1.5 min-w-[110px] max-w-[215px] shrink-0 border-r border-light-border/70 dark:border-dark-border/70 cursor-pointer transition-colors ${
                                    tab.isActive
                                        ? 'bg-white dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary font-bold border-t-2 border-t-primary'
                                        : 'bg-transparent text-light-text-secondary dark:text-dark-text-secondary hover:bg-white/60 dark:hover:bg-dark-background/40 hover:text-light-text-primary dark:hover:text-dark-text-primary border-t-2 border-t-transparent'
                                } ${isDropTarget ? 'ring-2 ring-inset ring-primary/60' : ''}`}
                            >
                                {tab.isPinned ? (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            togglePinTab(tab.id);
                                        }}
                                        title="Unpin tab"
                                        className="text-primary hover:text-primary-hover shrink-0 p-0.5 rounded"
                                    >
                                        <Pin size={11} className="fill-primary/25" />
                                    </button>
                                ) : tab.isVoice ? (
                                    <Mic size={12} className="text-primary shrink-0 opacity-80" />
                                ) : (
                                    <FileText size={12} className="shrink-0 opacity-55" />
                                )}

                                <span className="text-xs truncate flex-1">{tab.title}</span>

                                <button
                                    type="button"
                                    data-testid={`doc-tab-close-${tab.id}`}
                                    aria-label={`Close ${tab.title}`}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        void closeNoteTab(tab.id);
                                    }}
                                    className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-all hover:bg-red-500/15 hover:text-red-500 ${
                                        tab.isActive ? 'opacity-70 hover:opacity-100' : 'opacity-40 group-hover:opacity-100'
                                    }`}
                                    title="Close tab (Alt+W)"
                                >
                                    <X size={12} />
                                </button>
                            </div>
                        );
                    })}
                </div>

                {/* New Tab (+) Button */}
                <button
                    type="button"
                    data-testid="tab-new-note-btn"
                    onClick={handleNewTab}
                    className="w-9 h-full shrink-0 flex items-center justify-center text-light-text-secondary dark:text-dark-text-secondary hover:text-primary hover:bg-primary/10 transition-colors border-l border-light-border/70 dark:border-dark-border/70"
                    title="New Note Tab"
                    aria-label="New Note Tab"
                >
                    <Plus size={15} />
                </button>
            </div>

            {/* Mobile Compact Tabs Pill Bar (< 768px) */}
            <div
                data-testid="mobile-tabs-bar"
                className="flex md:hidden items-center justify-between gap-2 px-2.5 h-10 shrink-0 bg-light-surface/90 dark:bg-dark-surface/90 border-b border-light-border dark:border-dark-border relative z-20"
            >
                <button
                    type="button"
                    data-testid="mobile-tabs-trigger"
                    onClick={() => setIsMobileSheetOpen(true)}
                    className="flex-1 min-w-0 flex items-center gap-2 px-2.5 py-1 min-h-[34px] rounded-xl bg-light-background/80 dark:bg-dark-background/70 border border-light-border dark:border-dark-border text-left active:scale-[0.99] transition-transform"
                >
                    <Layers size={13} className="text-primary shrink-0" />
                    <span className="text-xs font-bold text-light-text-primary dark:text-dark-text-primary truncate flex-1">
                        {activeTab?.title || 'Open Notes'}
                    </span>
                    <span className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-primary/15 text-primary text-[10px] font-black">
                        <span>{resolvedTabs.length}</span>
                        <ChevronDown size={11} />
                    </span>
                </button>

                <button
                    type="button"
                    data-testid="mobile-tab-new-btn"
                    onClick={handleNewTab}
                    aria-label="New Note"
                    title="New Note"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-primary/10 text-primary active:scale-95 transition-transform shrink-0"
                >
                    <Plus size={16} />
                </button>
            </div>

            {/* Desktop Context Menu */}
            {contextMenu && (() => {
                const targetTab = resolvedTabs.find((t) => t.id === contextMenu.tabId);
                if (!targetTab) return null;
                return (
                    <div
                        data-testid="doc-tab-context-menu"
                        style={{ left: contextMenu.x, top: contextMenu.y }}
                        onClick={(e) => e.stopPropagation()}
                        className="fixed z-[160] w-48 bg-white dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl shadow-2xl py-1.5 text-xs font-semibold text-light-text-primary dark:text-dark-text-primary"
                    >
                        <button
                            type="button"
                            data-testid="tab-ctx-pin"
                            onClick={() => {
                                togglePinTab(targetTab.id);
                                setContextMenu(null);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-primary/10 hover:text-primary flex items-center gap-2 transition-colors"
                        >
                            {targetTab.isPinned ? <PinOff size={13} /> : <Pin size={13} />}
                            <span>{targetTab.isPinned ? 'Unpin Tab' : 'Pin Tab'}</span>
                        </button>
                        <button
                            type="button"
                            data-testid="tab-ctx-pulpit"
                            onClick={() => void handleOpenInPulpit(targetTab.id)}
                            className="w-full px-3 py-2 text-left hover:bg-primary/10 hover:text-primary flex items-center gap-2 transition-colors"
                        >
                            <MonitorPlay size={13} />
                            <span>Open in Pulpit Mode</span>
                        </button>
                        <div className="my-1 border-t border-light-border dark:border-dark-border" />
                        <button
                            type="button"
                            data-testid="tab-ctx-close"
                            onClick={() => {
                                void closeNoteTab(targetTab.id);
                                setContextMenu(null);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-light-background dark:hover:bg-dark-background flex items-center gap-2 transition-colors"
                        >
                            <X size={13} />
                            <span>Close Tab</span>
                        </button>
                        <button
                            type="button"
                            data-testid="tab-ctx-close-others"
                            onClick={() => {
                                closeOtherTabs(targetTab.id);
                                setContextMenu(null);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-light-background dark:hover:bg-dark-background flex items-center gap-2 transition-colors"
                        >
                            <XCircle size={13} />
                            <span>Close Other Tabs</span>
                        </button>
                        <button
                            type="button"
                            data-testid="tab-ctx-close-all"
                            onClick={() => {
                                closeAllTabs();
                                setContextMenu(null);
                            }}
                            className="w-full px-3 py-2 text-left text-red-500 hover:bg-red-500/10 flex items-center gap-2 transition-colors"
                        >
                            <XCircle size={13} />
                            <span>Close All Tabs</span>
                        </button>
                    </div>
                );
            })()}

            {/* Mobile Open Tabs Bottom Sheet (Portaled to document.body above MobileNav) */}
            {isMobileSheetOpen && typeof document !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-[195] bg-black/55 backdrop-blur-xs flex items-end md:hidden"
                    onClick={() => setIsMobileSheetOpen(false)}
                >
                    <div
                        data-testid="mobile-tabs-sheet"
                        onClick={(e) => e.stopPropagation()}
                        className="w-full max-h-[78vh] bg-white dark:bg-dark-surface rounded-t-3xl border-t border-light-border dark:border-dark-border shadow-2xl flex flex-col overflow-hidden pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]"
                    >
                        <div className="flex items-center justify-between px-4 py-3.5 border-b border-light-border dark:border-dark-border">
                            <div className="flex items-center gap-2">
                                <Layers size={16} className="text-primary" />
                                <h3 className="text-sm font-black text-light-text-primary dark:text-dark-text-primary">
                                    Open Notes ({resolvedTabs.length})
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsMobileSheetOpen(false)}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full hover:bg-light-background dark:hover:bg-dark-background"
                                aria-label="Close tabs sheet"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto divide-y divide-light-border/60 dark:divide-dark-border/60">
                            {resolvedTabs.map((tab) => (
                                <div
                                    key={tab.id}
                                    data-testid={`mobile-tab-row-${tab.id}`}
                                    className={`flex items-center gap-2 px-3 py-2 min-h-[52px] ${
                                        tab.isActive ? 'bg-primary/10' : ''
                                    }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => {
                                            void openNoteTab(tab.id);
                                            setIsMobileSheetOpen(false);
                                        }}
                                        className="flex-1 min-w-0 flex items-center gap-2.5 text-left py-1"
                                    >
                                        {tab.isVoice ? (
                                            <Mic size={15} className="text-primary shrink-0" />
                                        ) : (
                                            <FileText size={15} className={tab.isActive ? 'text-primary shrink-0' : 'text-light-text-disabled shrink-0'} />
                                        )}
                                        <span className={`text-sm truncate ${tab.isActive ? 'font-black text-primary' : 'font-semibold text-light-text-primary dark:text-dark-text-primary'}`}>
                                            {tab.title}
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        aria-label={tab.isPinned ? 'Unpin tab' : 'Pin tab'}
                                        onClick={() => togglePinTab(tab.id)}
                                        className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl transition-colors ${
                                            tab.isPinned ? 'bg-primary/15 text-primary' : 'text-light-text-disabled hover:bg-light-background dark:hover:bg-dark-background'
                                        }`}
                                    >
                                        <Pin size={15} className={tab.isPinned ? 'fill-primary/25' : ''} />
                                    </button>

                                    <button
                                        type="button"
                                        aria-label={`Close ${tab.title}`}
                                        onClick={() => void closeNoteTab(tab.id)}
                                        className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-light-text-disabled hover:text-red-500 hover:bg-red-500/10 transition-colors"
                                    >
                                        <X size={16} />
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div className="p-3 border-t border-light-border dark:border-dark-border flex items-center gap-2">
                            <button
                                type="button"
                                onClick={handleNewTab}
                                className="flex-1 min-h-[44px] rounded-xl bg-primary text-slate-900 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-transform"
                            >
                                <Plus size={15} />
                                <span>New Note</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    closeAllTabs();
                                    setIsMobileSheetOpen(false);
                                }}
                                className="px-4 min-h-[44px] rounded-xl border border-light-border dark:border-dark-border text-xs font-bold text-red-500 hover:bg-red-500/10 transition-colors"
                            >
                                Close All
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
};
