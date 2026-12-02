import React, { useMemo } from 'react';
import { useUIStore } from '@/stores/uiStore';
import { useBibleStore } from '@/stores/bibleStore';
import { Search } from 'lucide-react';
import type { InterlinearWord as InterlinearWordType } from '@/types/database';
import { decodeMorphology } from '@/lib/bible/morphologyDecoder';
import { normalizeStrongsId } from '@/lib/bible/strongsCrossRef';

interface InterlinearWordProps {
    word: InterlinearWordType;
    onSelectWord?: (strongsId: string, wordText: string) => void;
    compact?: boolean;
}

export const InterlinearWord: React.FC<InterlinearWordProps> = ({
    word,
    onSelectWord,
    compact = false,
}) => {
    const { openLexicon, isMobile } = useUIStore();
    const { setSearchOpen, setSearchQuery, executeSearch } = useBibleStore();

    const strongsId = normalizeStrongsId(word.n || word.number || '');
    const glossText = word.t ?? word.text ?? '';
    const surfaceWord = word.w || '';
    const translit = word.x || '';
    const isHebrew = strongsId.startsWith('H');

    const morph = useMemo(() => decodeMorphology(word.m), [word.m]);

    const handleSearchOccurrences = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!strongsId) return;
        // Never call toggleBibleModal() here — that previously closed an already-open Mini Bible Modal
        // and spawned duplicate search overlays!
        setSearchQuery(strongsId);
        setSearchOpen(true);
        executeSearch(strongsId);
    };

    return (
        <div
            dir="ltr"
            className={`inline-flex flex-col items-start min-w-fit rounded-xl border border-transparent hover:border-primary/25 hover:bg-primary/5 transition-colors group/word relative ${
                isMobile ? 'px-2 py-1.5' : 'px-1.5 py-1'
            }`}
        >
            {/* Contextual English Gloss (WCAG AA contrast >= 4.5:1) */}
            <span className="text-[11px] font-semibold tracking-tight text-light-text-secondary dark:text-dark-text-secondary leading-snug mb-0.5 max-w-[160px] truncate">
                {glossText || '—'}
            </span>

            <div className="flex items-center gap-1">
                <button
                    type="button"
                    data-testid={`interlinear-word-${strongsId}`}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (!strongsId) return;
                        if (onSelectWord) {
                            onSelectWord(strongsId, glossText);
                        } else {
                            openLexicon(strongsId);
                        }
                    }}
                    className={`group flex flex-col items-start justify-center text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg ${
                        isMobile ? 'min-w-[44px] min-h-[44px]' : 'min-h-[38px]'
                    }`}
                    title={
                        morph
                            ? `${surfaceWord || strongsId}${translit ? ` (${translit})` : ''} · ${strongsId} · ${morph.fullLabel}`
                            : `${surfaceWord || strongsId}${translit ? ` (${translit})` : ''} · ${strongsId}`
                    }
                >
                    {/* True Inflected Hebrew / Greek Surface Form */}
                    <span
                        dir={isHebrew ? 'rtl' : 'ltr'}
                        style={{
                            fontFamily: isHebrew
                                ? '"SBL Hebrew", "Ezra SIL", "Times New Roman", "Segoe UI", serif'
                                : '"SBL Greek", "Gentium Plus", "Palatino Linotype", "Times New Roman", Georgia, serif',
                        }}
                        className={`font-medium text-light-text-primary dark:text-dark-text-primary group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors ${
                            isHebrew ? 'text-xl leading-normal' : compact ? 'text-base leading-snug' : 'text-[17px] leading-snug'
                        }`}
                    >
                        {surfaceWord || strongsId}
                    </span>

                    {/* Clean Transliteration */}
                    {translit && !compact && (
                        <span className="text-[11px] italic text-light-text-secondary dark:text-dark-text-secondary leading-tight">
                            {translit}
                        </span>
                    )}

                    {/* Strong's ID + Decoded Morphology Badge (WCAG AA compliant contrast) */}
                    <span className="inline-flex items-center gap-1 mt-0.5 flex-wrap">
                        <span className="text-[10px] font-extrabold text-amber-800 dark:text-amber-300 tracking-tight">
                            {strongsId}
                        </span>
                        {morph && (
                            <span
                                className="text-[9px] font-mono font-bold px-1 py-0.25 rounded bg-light-background dark:bg-dark-background/80 border border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary"
                                title={morph.fullLabel}
                            >
                                {morph.code}
                            </span>
                        )}
                    </span>
                </button>

                {/* Desktop Occurrence Search Shortcut (hidden on cramped mobile screens where Lexicon sheet provides full Search Occurrences button) */}
                {!isMobile && (
                    <button
                        type="button"
                        data-testid={`interlinear-search-${strongsId}`}
                        onClick={handleSearchOccurrences}
                        className="p-1.5 min-w-[24px] min-h-[24px] flex items-center justify-center hover:bg-primary/15 text-amber-800 dark:text-amber-300 rounded-md transition-all opacity-75 hover:opacity-100"
                        title={`Search all Bible occurrences of ${strongsId}`}
                        aria-label={`Search all occurrences of ${strongsId}`}
                    >
                        <Search size={11} />
                    </button>
                )}
            </div>
        </div>
    );
};
