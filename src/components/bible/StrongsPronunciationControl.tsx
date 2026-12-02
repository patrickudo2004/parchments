import React, { useEffect, useState } from 'react';
import { Volume2, Square, Loader2 } from 'lucide-react';
import type { StrongsEntry } from '@/types/database';
import {
    strongsAudioService,
    type PronunciationState,
    type PronunciationStyle,
} from '@/lib/bible/strongsAudioService';

interface StrongsPronunciationControlProps {
    entry: Pick<StrongsEntry, 'id' | 'lemma' | 'xlit' | 'pron'>;
    compact?: boolean;
}

/**
 * Interactive pronunciation button + phonetic guide for Strong's Hebrew & Greek entries.
 * Works 100% offline with zero app bloat via strongsAudioService.
 */
export const StrongsPronunciationControl: React.FC<StrongsPronunciationControlProps> = ({
    entry,
    compact = false,
}) => {
    const [audioState, setAudioState] = useState<PronunciationState>(() => strongsAudioService.getState());
    const [style, setStyle] = useState<PronunciationStyle>(() => strongsAudioService.getStyle());

    useEffect(() => {
        return strongsAudioService.subscribe(setAudioState);
    }, []);

    const normalizedId = entry.id.toUpperCase();
    const isHebrew = normalizedId.startsWith('H');
    const isSpeaking = audioState.speakingId === normalizedId;
    const isLoading = isSpeaking && audioState.isLoading;
    const displayPron = strongsAudioService.getDisplayPronunciation(entry);
    const hasNative = strongsAudioService.hasNativeVoice(isHebrew ? 'hebrew' : 'greek');

    const handleSpeak = (e: React.MouseEvent) => {
        e.stopPropagation();
        strongsAudioService.speak(entry, style);
    };

    const handleToggleStyle = (e: React.MouseEvent) => {
        e.stopPropagation();
        const next: PronunciationStyle = style === 'biblical' ? 'native' : 'biblical';
        setStyle(next);
        strongsAudioService.setStyle(next);
    };

    return (
        <div className="flex items-center flex-wrap gap-2">
            <button
                type="button"
                data-testid={`strongs-pronounce-btn-${normalizedId}`}
                onClick={handleSpeak}
                aria-label={isSpeaking ? `Stop pronouncing ${entry.lemma}` : `Pronounce ${entry.lemma} (${displayPron})`}
                aria-pressed={isSpeaking}
                className={`inline-flex items-center gap-1.5 rounded-xl border font-bold transition-all cursor-pointer active:scale-95 ${
                    compact ? 'px-2.5 py-1 text-xs min-h-[32px]' : 'px-3 py-1.5 text-sm min-h-[36px]'
                } ${
                    isSpeaking
                        ? 'bg-primary text-[#121212] border-primary shadow-md shadow-primary/25'
                        : 'bg-primary/10 text-amber-800 dark:text-amber-300 border-primary/30 hover:bg-primary/20 hover:border-primary'
                }`}
                title={
                    isSpeaking
                        ? 'Stop audio pronunciation'
                        : `Listen to ${isHebrew ? 'Hebrew' : 'Greek'} pronunciation (${style === 'native' && hasNative ? 'Native OS Voice' : 'Biblical Phonetic'})`
                }
            >
                {isLoading ? (
                    <Loader2 size={compact ? 13 : 15} className="animate-spin shrink-0" />
                ) : isSpeaking ? (
                    <Square size={compact ? 11 : 13} className="fill-current shrink-0" />
                ) : (
                    <Volume2 size={compact ? 14 : 16} className="shrink-0" />
                )}
                <span className="tracking-wide italic leading-none">
                    {displayPron || entry.xlit || entry.lemma}
                </span>
            </button>

            {entry.xlit && entry.xlit.trim() && entry.xlit.trim() !== displayPron && (
                <span className={`${compact ? 'text-xs' : 'text-sm'} text-light-text-secondary dark:text-dark-text-secondary font-normal`}>
                    / {entry.xlit} /
                </span>
            )}

            {hasNative && !compact && (
                <button
                    type="button"
                    onClick={handleToggleStyle}
                    className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-lg border border-light-border dark:border-dark-border text-light-text-secondary dark:text-dark-text-secondary hover:border-primary/50 hover:text-primary transition-colors"
                    title="Switch between Biblical Phonetic and Native OS Voice"
                >
                    {style === 'native' ? 'Native Voice' : 'Biblical Phonetic'}
                </button>
            )}
        </div>
    );
};
