import React, { useEffect, useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import { ChevronUp, ChevronDown, X, Replace, CaseSensitive } from 'lucide-react';
import { findReplacePluginKey } from './extensions/FindReplaceExtension';

interface FindReplaceBarProps {
    editor: Editor | null;
    isOpen: boolean;
    onClose: () => void;
    initialShowReplace?: boolean;
}

export const FindReplaceBar: React.FC<FindReplaceBarProps> = ({
    editor,
    isOpen,
    onClose,
    initialShowReplace = false,
}) => {
    const [query, setQuery] = useState('');
    const [replacement, setReplacement] = useState('');
    const [caseSensitive, setCaseSensitive] = useState(false);
    const [showReplace, setShowReplace] = useState(initialShowReplace);
    const [matchCount, setMatchCount] = useState(0);
    const [activeIndex, setActiveIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        if (isOpen) {
            setShowReplace(initialShowReplace);
            requestAnimationFrame(() => {
                inputRef.current?.focus();
                inputRef.current?.select();
            });
        } else if (editor && !editor.isDestroyed) {
            editor.commands.clearSearch();
            setMatchCount(0);
            setActiveIndex(0);
        }
    }, [isOpen, initialShowReplace, editor]);

    useEffect(() => {
        if (!editor || editor.isDestroyed || !isOpen) return;
        const sync = () => {
            const st = findReplacePluginKey.getState(editor.state);
            setMatchCount(st?.matches.length || 0);
            setActiveIndex(st?.activeIndex || 0);
        };
        sync();
        editor.on('transaction', sync);
        return () => {
            editor.off('transaction', sync);
        };
    }, [editor, isOpen]);

    useEffect(() => {
        if (!editor || editor.isDestroyed || !isOpen) return;
        editor.commands.setSearchQuery(query, caseSensitive);
    }, [query, caseSensitive, editor, isOpen]);

    if (!isOpen) return null;

    const handleClose = () => {
        if (editor && !editor.isDestroyed) {
            editor.commands.clearSearch();
            editor.commands.focus();
        }
        onClose();
    };

    return (
        <div
            data-testid="find-replace-bar"
            className="absolute top-2 right-4 z-30 w-[330px] max-w-[calc(100%-2rem)] rounded-xl border border-light-border dark:border-dark-border bg-light-surface/98 dark:bg-dark-surface/98 backdrop-blur-md shadow-2xl p-2 space-y-1.5"
            onKeyDown={(e) => {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    handleClose();
                }
            }}
        >
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    onClick={() => setShowReplace((v) => !v)}
                    title="Toggle Replace"
                    aria-label="Toggle Replace"
                    className={`p-1 rounded-md text-light-text-secondary hover:text-primary cursor-pointer ${showReplace ? 'bg-primary/15 text-primary' : ''}`}
                >
                    <Replace size={13} />
                </button>
                <input
                    ref={inputRef}
                    data-testid="find-input"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            if (e.shiftKey) editor?.commands.prevSearchMatch();
                            else editor?.commands.nextSearchMatch();
                        }
                    }}
                    placeholder="Find in note..."
                    className="flex-1 min-w-0 px-2 py-1 text-xs rounded-md bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border outline-none focus:border-primary"
                />
                <button
                    type="button"
                    data-testid="find-case-btn"
                    onClick={() => setCaseSensitive((v) => !v)}
                    title="Match Case"
                    aria-label="Match Case"
                    aria-pressed={caseSensitive}
                    className={`p-1 rounded-md cursor-pointer ${caseSensitive ? 'bg-primary text-[#121212]' : 'text-light-text-secondary hover:text-primary'}`}
                >
                    <CaseSensitive size={13} />
                </button>
                <span data-testid="find-count" className="text-[10px] font-bold tabular-nums opacity-70 min-w-[38px] text-center">
                    {query ? (matchCount > 0 ? `${activeIndex + 1}/${matchCount}` : '0/0') : ''}
                </span>
                <button
                    type="button"
                    data-testid="find-prev-btn"
                    disabled={matchCount === 0}
                    onClick={() => editor?.commands.prevSearchMatch()}
                    title="Previous match (Shift+Enter)"
                    aria-label="Previous match"
                    className="p-1 rounded-md hover:bg-light-background dark:hover:bg-dark-background disabled:opacity-30 cursor-pointer"
                >
                    <ChevronUp size={13} />
                </button>
                <button
                    type="button"
                    data-testid="find-next-btn"
                    disabled={matchCount === 0}
                    onClick={() => editor?.commands.nextSearchMatch()}
                    title="Next match (Enter)"
                    aria-label="Next match"
                    className="p-1 rounded-md hover:bg-light-background dark:hover:bg-dark-background disabled:opacity-30 cursor-pointer"
                >
                    <ChevronDown size={13} />
                </button>
                <button
                    type="button"
                    data-testid="find-close-btn"
                    onClick={handleClose}
                    title="Close (Esc)"
                    aria-label="Close find bar"
                    className="p-1 rounded-md hover:bg-light-background dark:hover:bg-dark-background text-light-text-secondary hover:text-red-500 cursor-pointer"
                >
                    <X size={13} />
                </button>
            </div>

            {showReplace && (
                <div className="flex items-center gap-1 pl-6">
                    <input
                        data-testid="replace-input"
                        type="text"
                        value={replacement}
                        onChange={(e) => setReplacement(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault();
                                editor?.commands.replaceCurrentMatch(replacement);
                            }
                        }}
                        placeholder="Replace with..."
                        className="flex-1 min-w-0 px-2 py-1 text-xs rounded-md bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border outline-none focus:border-primary"
                    />
                    <button
                        type="button"
                        data-testid="replace-one-btn"
                        disabled={matchCount === 0}
                        onClick={() => editor?.commands.replaceCurrentMatch(replacement)}
                        className="px-2 py-1 text-[10px] font-bold rounded-md border border-light-border dark:border-dark-border hover:border-primary disabled:opacity-30 cursor-pointer"
                    >
                        One
                    </button>
                    <button
                        type="button"
                        data-testid="replace-all-btn"
                        disabled={matchCount === 0}
                        onClick={() => editor?.commands.replaceAllMatches(replacement)}
                        className="px-2 py-1 text-[10px] font-bold rounded-md bg-primary text-[#121212] hover:bg-primary-hover disabled:opacity-30 cursor-pointer"
                    >
                        All
                    </button>
                </div>
            )}
        </div>
    );
};
