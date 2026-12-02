import React, { useEffect, useMemo, useState } from 'react';
import { getValidStrongsIdSet, parseStrongsCrossReferences } from '@/lib/bible/strongsCrossRef';

interface StrongsLinkedTextProps {
    text: string;
    currentEntryId?: string;
    onSelectStrongsId: (id: string) => void;
    className?: string;
}

/**
 * Renders Strong's derivation, definition, and usage strings with every referenced
 * Hebrew (H####) and Greek (G####) Strong's number highlighted as an accessible clickable pill.
 * Automatically normalizes zero-padded IDs (e.g. H03091 -> H3091) and safely mutes
 * rare dangling Strong's gap numbers so users never hit dead 404 clicks.
 */
export const StrongsLinkedText: React.FC<StrongsLinkedTextProps> = ({
    text,
    currentEntryId,
    onSelectStrongsId,
    className = '',
}) => {
    const [validIds, setValidIds] = useState<Set<string> | null>(null);

    useEffect(() => {
        let mounted = true;
        getValidStrongsIdSet().then((set) => {
            if (mounted && set.size > 0) setValidIds(set);
        });
        return () => {
            mounted = false;
        };
    }, []);

    const segments = useMemo(
        () => parseStrongsCrossReferences(text, currentEntryId, validIds),
        [text, currentEntryId, validIds]
    );

    if (!text) return null;

    return (
        <span className={className}>
            {segments.map((seg, idx) => {
                if (seg.type === 'text') {
                    return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
                }

                if (!seg.isValid) {
                    return (
                        <span
                            key={idx}
                            className="inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md text-[0.85em] font-semibold not-italic bg-light-border/40 dark:bg-dark-border/50 text-light-text-secondary dark:text-dark-text-secondary"
                            title={`${seg.strongsId} is not present in the Strong's numbering table`}
                        >
                            {seg.displayText}
                        </span>
                    );
                }

                const isSelf = currentEntryId?.toUpperCase() === seg.strongsId;
                return (
                    <button
                        key={idx}
                        type="button"
                        data-testid={`strongs-xref-${seg.strongsId}`}
                        onClick={(e) => {
                            e.stopPropagation();
                            onSelectStrongsId(seg.strongsId);
                        }}
                        disabled={isSelf}
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md text-[0.88em] font-bold not-italic transition-all align-baseline ${
                            isSelf
                                ? 'bg-primary/15 text-primary cursor-default'
                                : 'bg-primary/12 text-amber-800 dark:text-amber-300 border border-primary/30 hover:bg-primary hover:text-[#121212] hover:border-primary cursor-pointer active:scale-95'
                        }`}
                        title={isSelf ? `${seg.strongsId} (current entry)` : `Jump to ${seg.strongsId}`}
                    >
                        <span>{seg.strongsId}</span>
                        {seg.lemmaHint && (
                            <span
                                dir={seg.strongsId.startsWith('H') ? 'rtl' : 'ltr'}
                                className="font-serif font-normal opacity-90"
                            >
                                ({seg.lemmaHint})
                            </span>
                        )}
                    </button>
                );
            })}
        </span>
    );
};
