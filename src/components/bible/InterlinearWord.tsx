import React from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';
import { useUIStore } from '@/stores/uiStore';
import { useBibleStore } from '@/stores/bibleStore';
import { Search } from 'lucide-react';

interface InterlinearWordProps {
    word: { text: string; number: string };
    onSelectWord?: (strongsId: string, wordText: string) => void;
}

export const InterlinearWord: React.FC<InterlinearWordProps> = ({ word, onSelectWord }) => {
    const entry = useLiveQuery(() => db.strongsEntries.get(word.number.toUpperCase()), [word.number]);
    const { openLexicon, toggleBibleModal } = useUIStore();
    const { setSearchOpen, setSearchQuery, executeSearch } = useBibleStore();

    const handleSearch = (e: React.MouseEvent) => {
        e.stopPropagation();
        setSearchQuery(word.number.toUpperCase());
        setSearchOpen(true);
        toggleBibleModal(); // Ensure Bible Studyspace is open
        executeSearch();
    };

    const isHebrew = word.number.toUpperCase().startsWith('H');

    return (
        <div className="flex flex-col items-start min-w-fit group/word relative">
            <span className="text-[10px] font-black uppercase tracking-tight text-light-text-disabled leading-none mb-1">
                {word.text}
            </span>
            <div className="flex items-center gap-1">
                <button
                    type="button"
                    data-testid={`interlinear-word-${word.number.toUpperCase()}`}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (onSelectWord) {
                            onSelectWord(word.number.toUpperCase(), word.text);
                        } else {
                            openLexicon(word.number.toUpperCase());
                        }
                    }}
                    className="group flex flex-col items-start min-h-[36px] justify-center"
                >
                    <span
                        dir={isHebrew ? 'rtl' : 'ltr'}
                        className={`font-serif text-light-text-primary dark:text-dark-text-primary group-hover:text-primary transition-colors ${isHebrew ? 'text-lg leading-normal' : 'text-base'}`}
                    >
                        {entry?.lemma || '...'}
                    </span>
                    <span className="text-[9px] font-bold text-primary opacity-50 group-hover:opacity-100 transition-opacity">
                        {word.number.toUpperCase()}
                    </span>
                </button>
                <button
                    onClick={handleSearch}
                    className="p-1 min-w-[20px] min-h-[20px] flex items-center justify-center hover:bg-primary/10 text-primary rounded-md transition-all ml-1 opacity-40 hover:opacity-100 group-hover/word:opacity-100"
                    title={`Search all occurrences of ${word.number.toUpperCase()}`}
                >
                    <Search size={10} />
                </button>
            </div>
        </div>
    );
};
