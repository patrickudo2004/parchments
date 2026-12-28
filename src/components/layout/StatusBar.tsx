import React, { useState, useRef, useEffect } from 'react';
import { useUIStore } from '@/stores/uiStore';
import { useSyncStore } from '@/stores/syncStore';
import { PAPER_SPECS } from '@/lib/editor/pageMetrics';

export const StatusBar: React.FC = () => {
    const {
        wordCount,
        characterCount,
        currentPageNumber,
        totalPagesEstimate,
        paperSize,
        showPageGuides,
        updateSettings,
        requestJumpToPage,
    } = useUIStore();
    const { deviceName } = useSyncStore();
    const [openPagePopover, setOpenPagePopover] = useState(false);
    const [jumpInput, setJumpInput] = useState('');
    const popoverRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!openPagePopover) return;
        const onClickOutside = (e: MouseEvent) => {
            if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
                setOpenPagePopover(false);
            }
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpenPagePopover(false);
        };
        document.addEventListener('mousedown', onClickOutside);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onClickOutside);
            document.removeEventListener('keydown', onKey);
        };
    }, [openPagePopover]);

    const handleJumpSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const num = parseInt(jumpInput, 10);
        if (Number.isFinite(num) && num >= 1) {
            requestJumpToPage(Math.min(totalPagesEstimate, num));
            setJumpInput('');
            setOpenPagePopover(false);
        }
    };

    const quickPages = Array.from({ length: Math.min(totalPagesEstimate, 16) }, (_, i) => i + 1);

    return (
        <div className="print:hidden h-8 bg-light-surface dark:bg-dark-surface border-t border-light-border dark:border-dark-border flex items-center justify-between px-4 text-[10px] text-light-text-secondary dark:text-dark-text-secondary shrink-0 font-bold uppercase tracking-widest relative z-30">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                <div className="flex items-center gap-1.5 text-primary shrink-0">
                    <span>Parchments</span>
                </div>

                <div className="w-[1px] h-3 bg-light-border dark:border-dark-border mx-0.5 shrink-0" />

                {wordCount > 0 && (
                    <div className="flex items-center gap-2 shrink-0">
                        <span>{wordCount.toLocaleString()} {wordCount === 1 ? 'word' : 'words'}</span>
                        <span className="opacity-30 hidden sm:inline">•</span>
                        <span className="hidden sm:inline">{characterCount.toLocaleString()} {characterCount === 1 ? 'character' : 'characters'}</span>
                    </div>
                )}

                {wordCount > 0 && (
                    <div ref={popoverRef} className="relative shrink-0">
                        <span className="opacity-30 mr-2">•</span>
                        <button
                            type="button"
                            data-testid="statusbar-page-btn"
                            onClick={() => {
                                setJumpInput(String(currentPageNumber));
                                setOpenPagePopover((prev) => !prev);
                            }}
                            title="Jump to page, toggle page guides, or switch A4 / US Letter"
                            className={`px-1.5 py-0.5 rounded transition-colors cursor-pointer normal-case tracking-wide font-bold ${
                                openPagePopover
                                    ? 'bg-primary/20 text-primary'
                                    : 'hover:bg-primary/10 hover:text-primary'
                            }`}
                        >
                            Page {currentPageNumber} of ~{totalPagesEstimate} · {PAPER_SPECS[paperSize].shortLabel}
                        </button>

                        {openPagePopover && (
                            <div
                                data-testid="statusbar-page-popover"
                                className="absolute bottom-8 left-0 w-64 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface shadow-2xl p-3 space-y-2.5 normal-case tracking-normal text-[11px] font-medium z-50"
                            >
                                <form onSubmit={handleJumpSubmit} className="flex items-center gap-1.5">
                                    <label htmlFor="statusbar-page-jump-input" className="text-[10px] font-black uppercase tracking-wider opacity-70 shrink-0">
                                        Go to page
                                    </label>
                                    <input
                                        id="statusbar-page-jump-input"
                                        data-testid="statusbar-page-jump-input"
                                        type="number"
                                        min={1}
                                        max={Math.max(1, totalPagesEstimate)}
                                        value={jumpInput}
                                        onChange={(e) => setJumpInput(e.target.value)}
                                        className="w-16 px-2 py-1 rounded-md border border-light-border dark:border-dark-border bg-light-background dark:bg-dark-background text-xs outline-none focus:border-primary"
                                    />
                                    <button
                                        type="submit"
                                        data-testid="statusbar-page-jump-go"
                                        className="ml-auto px-2.5 py-1 rounded-md bg-primary text-[#121212] text-[10px] font-black uppercase cursor-pointer"
                                    >
                                        Go
                                    </button>
                                </form>

                                {quickPages.length > 1 && (
                                    <div className="flex flex-wrap gap-1">
                                        {quickPages.map((p) => (
                                            <button
                                                key={p}
                                                type="button"
                                                data-testid={`statusbar-jump-p${p}`}
                                                onClick={() => {
                                                    requestJumpToPage(p);
                                                    setOpenPagePopover(false);
                                                }}
                                                className={`min-w-[26px] h-6 px-1.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                                                    p === currentPageNumber
                                                        ? 'bg-primary text-[#121212]'
                                                        : 'bg-light-background dark:bg-dark-background hover:bg-primary/15 hover:text-primary'
                                                }`}
                                            >
                                                {p}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                <div className="border-t border-light-border dark:border-dark-border pt-2 flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">Page Guides</span>
                                    <button
                                        type="button"
                                        data-testid="statusbar-toggle-guides"
                                        onClick={() => updateSettings({ showPageGuides: !showPageGuides })}
                                        className={`px-2 py-0.5 rounded text-[10px] font-black uppercase cursor-pointer transition-colors ${
                                            showPageGuides
                                                ? 'bg-primary text-[#121212]'
                                                : 'border border-light-border dark:border-dark-border hover:border-primary'
                                        }`}
                                    >
                                        {showPageGuides ? 'On' : 'Off'}
                                    </button>
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">Paper Size</span>
                                    <div className="flex gap-1">
                                        {(['a4', 'letter'] as const).map((sz) => (
                                            <button
                                                key={sz}
                                                type="button"
                                                data-testid={`statusbar-paper-${sz}`}
                                                onClick={() => updateSettings({ paperSize: sz })}
                                                className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                                                    paperSize === sz
                                                        ? 'bg-primary text-[#121212]'
                                                        : 'border border-light-border dark:border-dark-border hover:border-primary'
                                                }`}
                                            >
                                                {PAPER_SPECS[sz].shortLabel}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
            <div className="hidden md:flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-1 opacity-40">
                    <div className="w-1.5 h-1.5 rounded-full bg-light-text-disabled" />
                    <span>{deviceName}</span>
                </div>
                <span className="opacity-30">•</span>
                <span>UTF-8</span>
                <span className="opacity-30">•</span>
                <div className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                    <span>Workspace Active</span>
                </div>
            </div>
        </div>
    );
};
