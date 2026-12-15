import React from 'react';
import { useUIStore } from '@/stores/uiStore';
import { useNoteStore } from '@/stores/noteStore';
import { formatSermonTimestamp } from '@/lib/sermon/sermonMediaUtils';
import {
    Files,
    LayoutList,
    Mic,
    PlayCircle,
    Radio,
    Settings,
    ChevronLeft,
    ChevronRight,
    Maximize2,
    Minimize2
} from 'lucide-react';
import { motion } from 'framer-motion';

export const ActivityBar: React.FC = () => {
    const {
        leftSidebarContent,
        toggleLeftSidebar,
        isLeftSidebarOpen,
        toggleRightSidebar,
        rightSidebarContent,
        rightSidebarOpen,
        toggleSettingsModal,
        isLeftSidebarFloating,
        toggleLeftSidebarFloating,
        isSermonMediaPlaying,
        sermonMediaLiveSeconds,
        sermonMediaPlacement,
        openSermonMediaInLeftPanel,
    } = useUIStore();
    const hasAttachedMedia = useNoteStore((s) => Boolean(s.currentNote?.metadata?.sermonMedia));

    const items = [
        { id: 'files', icon: Files, label: 'Explorer' },
        { id: 'outline', icon: LayoutList, label: 'Outline' },
        { id: 'voice', icon: Mic, label: 'Voice' },
        { id: 'media', icon: isSermonMediaPlaying ? Radio : PlayCircle, label: 'Watch & Study' },
    ];

    return (
        <aside className="w-12 bg-light-background dark:bg-dark-background border-r border-light-border dark:border-dark-border flex flex-col items-center py-4 z-20 shrink-0 select-none">
            {/* Top Navigation */}
            <div className="flex-1 flex flex-col gap-3 w-full px-1 items-center">
                {items.map((item: any) => {
                    const isMediaItem = item.id === 'media';
                    const isActive = (item.target === 'right')
                        ? (rightSidebarOpen && rightSidebarContent === item.id)
                        : (isLeftSidebarOpen && leftSidebarContent === item.id);
                    const isMediaPlayingBg = isMediaItem && isSermonMediaPlaying;
                    const tooltipText = isMediaPlayingBg
                        ? `Watch & Study · Playing ${formatSermonTimestamp(sermonMediaLiveSeconds)}`
                        : isMediaItem && hasAttachedMedia
                            ? `Watch & Study · Attached (${sermonMediaPlacement === 'top' ? 'Above Note' : 'Left Panel'})`
                            : item.label;

                    return (
                        <button
                            key={item.id}
                            data-testid={`activity-bar-${item.id}`}
                            onClick={() => {
                                if (isMediaItem) {
                                    openSermonMediaInLeftPanel();
                                } else if (item.target === 'right') {
                                    toggleRightSidebar(item.id as any);
                                } else {
                                    toggleLeftSidebar(item.id as any);
                                }
                            }}
                            className={`group relative flex items-center justify-center w-10 h-10 rounded-xl transition-all duration-200 active:scale-95 cursor-pointer ${
                                isMediaPlayingBg
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/35'
                                    : isActive
                                        ? 'bg-primary/10 text-primary'
                                        : 'text-light-text-disabled hover:text-light-text-secondary dark:hover:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background'
                            }`}
                            title={tooltipText}
                            aria-label={tooltipText}
                        >
                            <item.icon
                                size={19}
                                strokeWidth={isActive || isMediaPlayingBg ? 2.4 : 2}
                                className={isMediaPlayingBg ? 'animate-pulse' : ''}
                            />

                            {/* Live playing / media-attached indicator badge */}
                            {isMediaPlayingBg && (
                                <span
                                    data-testid="activity-bar-media-playing-dot"
                                    className="absolute top-1.5 right-1.5 flex h-2 w-2"
                                >
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                                </span>
                            )}
                            {isMediaItem && !isMediaPlayingBg && hasAttachedMedia && (
                                <span
                                    data-testid="activity-bar-media-attached-dot"
                                    className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-primary"
                                />
                            )}

                            {/* Active Indicator */}
                            {isActive && (
                                <motion.div
                                    layoutId="activeBarIndicator"
                                    className="absolute left-[-4px] w-1 h-5 bg-primary rounded-r-full"
                                />
                            )}

                            {/* Tooltip (CSS Only) */}
                            <div className="absolute left-11 px-2.5 py-1 rounded bg-gray-900 text-white text-[10px] font-bold uppercase tracking-widest opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50 shadow-md">
                                {tooltipText}
                            </div>
                        </button>
                    );
                })}
            </div>

            {/* Bottom Global Actions */}
            <div className="flex flex-col gap-3 w-full px-1 items-center">
                <button
                    onClick={toggleLeftSidebarFloating}
                    className={`group relative flex items-center justify-center w-10 h-10 rounded-xl transition-all duration-200 active:scale-95 ${isLeftSidebarFloating ? 'text-primary bg-primary/10' : 'text-light-text-disabled hover:text-light-text-secondary dark:hover:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background'}`}
                    title={isLeftSidebarFloating ? 'Dock Sidebar' : 'Undock Sidebar'}
                    aria-label={isLeftSidebarFloating ? 'Dock Sidebar' : 'Undock Sidebar'}
                >
                    {isLeftSidebarFloating ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
                </button>

                <button
                    onClick={() => toggleSettingsModal()}
                    className="group relative flex items-center justify-center w-10 h-10 rounded-xl text-light-text-disabled hover:text-light-text-secondary dark:hover:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background transition-all active:scale-95"
                    title="Settings"
                    aria-label="Settings"
                >
                    <Settings size={19} />
                </button>

                <button
                    onClick={() => toggleLeftSidebar()}
                    className="group relative flex items-center justify-center w-10 h-10 rounded-xl text-light-text-disabled hover:text-light-text-secondary dark:hover:text-dark-text-secondary hover:bg-light-background dark:hover:bg-dark-background transition-all active:scale-95"
                    title={isLeftSidebarOpen ? 'Collapse Left Sidebar' : 'Expand Left Sidebar'}
                    aria-label={isLeftSidebarOpen ? 'Collapse Left Sidebar' : 'Expand Left Sidebar'}
                >
                    {isLeftSidebarOpen ? <ChevronLeft size={19} /> : <ChevronRight size={19} />}
                </button>
            </div>
        </aside>
    );
};
