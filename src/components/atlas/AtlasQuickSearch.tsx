/**
 * AtlasQuickSearch — Unified Cross-Wing Instant Quick-Jump Search Modal inside Scripture Atlas.
 * Searches simultaneously across:
 *  - All 66 Bible Books
 *  - All 30 Character Journeys & 26 Biblical Battles
 *  - All 10 Historical & Prophesied Dimension Blueprints
 *  - All Patriarchs, Genealogies, Priesthood, Judges, Kings & Herods
 *  - All 12 Timeline Epochs & 7 Biblical Feasts
 *  - Names of God, Messianic Prophecies, Parables/Miracles & Archaeology Witnesses!
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    Search,
    X,
    BookOpen,
    MapPin,
    Swords,
    Ruler,
    GitBranch,
    Calendar,
    Sparkles,
    Landmark,
    Gem,
    Music,
} from 'lucide-react';
import { ATLAS_BOOKS } from '@/lib/atlas/atlasCanonData';
import { BIBLICAL_JOURNEYS, BIBLICAL_BATTLES, BIBLICAL_PLACES } from '@/lib/atlas/atlasMapData';
import { BIBLICAL_STRUCTURES } from '@/lib/atlas/atlasScaleData';
import { BIBLICAL_GEMS_AND_MATERIALS, FOUR_RIVERS_OF_EDEN } from '@/lib/atlas/atlasTreasuryData';
import { BIBLICAL_LINEAGE_TREES, PATRIARCH_LIFESPANS } from '@/lib/atlas/atlasLineageData';
import { MASTER_TIMELINE_EPOCHS, BIBLICAL_FEASTS } from '@/lib/atlas/atlasTimelineCalendarData';
import {
    DIVINE_NAMES,
    MESSIANIC_PROPHECIES,
    PARABLES_AND_MIRACLES,
    BIBLICAL_MUSICAL_INSTRUMENTS,
    ARCHAEOLOGY_WITNESSES,
} from '@/lib/atlas/atlasStudyVaultData';
import type { StudyVaultSubTab } from './BiblicalStudyVaultStudio';

export type AtlasQuickSearchAction =
    | { kind: 'passage'; bookIdx: number; chapter: number; verse?: number }
    | { kind: 'map'; journeyId?: string; battleId?: string }
    | { kind: 'scale' }
    | { kind: 'lineage' }
    | { kind: 'calendar' }
    | { kind: 'vault'; subTab: StudyVaultSubTab };

interface SearchHit {
    id: string;
    title: string;
    subtitle: string;
    wingLabel: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    action: AtlasQuickSearchAction;
}

interface AtlasQuickSearchProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (action: AtlasQuickSearchAction) => void;
}

export const AtlasQuickSearch: React.FC<AtlasQuickSearchProps> = ({
    isOpen,
    onClose,
    onSelect,
}) => {
    const [query, setQuery] = useState('');
    const inputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setTimeout(() => inputRef.current?.focus(), 30);
        }
    }, [isOpen]);

    const allHits = useMemo<SearchHit[]>(() => {
        const list: SearchHit[] = [];

        ATLAS_BOOKS.forEach((b) => {
            list.push({
                id: `book-${b.idx}`,
                title: b.name,
                subtitle: `${b.keyTheme} · ${b.chapters} chapters (${b.testament})`,
                wingLabel: 'Scripture Reader',
                icon: BookOpen,
                action: { kind: 'passage', bookIdx: b.idx, chapter: 1, verse: 1 },
            });
        });

        BIBLICAL_JOURNEYS.forEach((j) => {
            list.push({
                id: `journey-${j.id}`,
                title: j.title,
                subtitle: `${j.character} · ${j.scriptureSpan}`,
                wingLabel: 'Bible Map',
                icon: MapPin,
                action: { kind: 'map', journeyId: j.id },
            });
        });

        BIBLICAL_BATTLES.forEach((b) => {
            list.push({
                id: `battle-${b.id}`,
                title: b.name,
                subtitle: `${b.dateApprox} · ${b.victor} (${b.scriptureRef})`,
                wingLabel: 'Wars & Battles',
                icon: Swords,
                action: { kind: 'map', battleId: b.id },
            });
        });

        BIBLICAL_PLACES.forEach((p) => {
            list.push({
                id: `place-${p.id}`,
                title: `${p.name} (${p.modernName})`,
                subtitle: p.summary,
                wingLabel: 'Biblical Site',
                icon: MapPin,
                action: { kind: 'passage', bookIdx: p.bookIdx, chapter: p.chapter, verse: p.verse },
            });
        });

        BIBLICAL_STRUCTURES.forEach((s) => {
            list.push({
                id: `scale-${s.id}`,
                title: s.name,
                subtitle: `${s.biblicalHeadline} · ${s.scriptureRef}`,
                wingLabel: 'Dimensions Studio',
                icon: Ruler,
                action: { kind: 'scale' },
            });
        });

        BIBLICAL_GEMS_AND_MATERIALS.forEach((g) => {
            list.push({
                id: `gem-${g.id}`,
                title: `${g.name} (${g.originalScript})`,
                subtitle: `${g.modernIdentity} · ${g.scriptureRef}`,
                wingLabel: 'Gems & Eden Treasury',
                icon: Gem,
                action: { kind: 'scale' },
            });
        });

        FOUR_RIVERS_OF_EDEN.forEach((r, idx) => {
            list.push({
                id: `eden-river-${idx}`,
                title: `Eden River: ${r.name} (${r.region})`,
                subtitle: `${r.treasure} — ${r.note}`,
                wingLabel: 'Eden Treasury',
                icon: Gem,
                action: { kind: 'scale' },
            });
        });

        BIBLICAL_LINEAGE_TREES.forEach((t) => {
            list.push({
                id: `tree-${t.id}`,
                title: t.title,
                subtitle: `${t.category} · ${t.scriptureSpan}`,
                wingLabel: 'Genealogies',
                icon: GitBranch,
                action: { kind: 'lineage' },
            });
        });

        PATRIARCH_LIFESPANS.forEach((p) => {
            list.push({
                id: `pat-${p.id}`,
                title: `${p.name} (Lived ${p.lifespan} yrs)`,
                subtitle: p.specialNote,
                wingLabel: 'Lifespans',
                icon: GitBranch,
                action: { kind: 'lineage' },
            });
        });

        MASTER_TIMELINE_EPOCHS.forEach((e) => {
            list.push({
                id: `epoch-${e.id}`,
                title: `${e.title} (${e.dateLabel})`,
                subtitle: e.summary,
                wingLabel: 'BC→AD Timeline',
                icon: Calendar,
                action: { kind: 'calendar' },
            });
        });

        BIBLICAL_FEASTS.forEach((f) => {
            list.push({
                id: `feast-${f.id}`,
                title: `${f.name} (${f.hebrewName})`,
                subtitle: `${f.dateDisplay} · ${f.messianicFulfillment}`,
                wingLabel: 'Calendar & Feasts',
                icon: Calendar,
                action: { kind: 'calendar' },
            });
        });

        DIVINE_NAMES.forEach((n) => {
            list.push({
                id: `name-${n.id}`,
                title: `${n.name} (${n.originalScript})`,
                subtitle: `${n.meaning} · ${n.firstOrKeyRef}`,
                wingLabel: 'Names of God',
                icon: Sparkles,
                action: { kind: 'vault', subTab: 'names' },
            });
        });

        MESSIANIC_PROPHECIES.forEach((p) => {
            list.push({
                id: `proph-${p.id}`,
                title: p.theme,
                subtitle: `${p.otRef} → ${p.ntRef}`,
                wingLabel: 'Prophecies',
                icon: Sparkles,
                action: { kind: 'vault', subTab: 'prophecies' },
            });
        });

        PARABLES_AND_MIRACLES.forEach((pm) => {
            list.push({
                id: `pm-${pm.id}`,
                title: `${pm.title} (${pm.kind})`,
                subtitle: `${pm.scriptureRef} · ${pm.takeaway}`,
                wingLabel: 'Parables & Miracles',
                icon: Sparkles,
                action: { kind: 'vault', subTab: 'parables' },
            });
        });

        BIBLICAL_MUSICAL_INSTRUMENTS.forEach((inst) => {
            list.push({
                id: `inst-${inst.id}`,
                title: `${inst.name} (${inst.originalScript})`,
                subtitle: `${inst.family} · ${inst.biblicalRole}`,
                wingLabel: 'Musical Instruments',
                icon: Music,
                action: { kind: 'vault', subTab: 'instruments' },
            });
        });

        ARCHAEOLOGY_WITNESSES.forEach((a) => {
            list.push({
                id: `arch-${a.id}`,
                title: a.name,
                subtitle: `${a.dateApprox} · ${a.significance}`,
                wingLabel: 'Archaeology',
                icon: Landmark,
                action: { kind: 'vault', subTab: 'archaeology' },
            });
        });

        return list;
    }, []);

    const results = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return allHits.slice(0, 12);
        return allHits
            .filter(
                (h) =>
                    h.title.toLowerCase().includes(q) ||
                    h.subtitle.toLowerCase().includes(q) ||
                    h.wingLabel.toLowerCase().includes(q)
            )
            .slice(0, 18);
    }, [query, allHits]);

    if (!isOpen) return null;

    return (
        <div
            data-testid="atlas-quick-search-modal"
            onClick={onClose}
            className="fixed inset-0 z-[185] bg-black/60 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 p-4"
        >
            <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xl rounded-2xl border border-primary/40 bg-light-surface dark:bg-dark-surface text-light-text-primary dark:text-dark-text-primary shadow-2xl overflow-hidden flex flex-col max-h-[72vh]"
            >
                <div className="px-4 py-3 border-b border-light-border dark:border-dark-border flex items-center gap-2.5">
                    <Search size={17} className="text-primary shrink-0" />
                    <input
                        ref={inputRef}
                        type="text"
                        data-testid="atlas-quick-search-input"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Jump anywhere in Atlas (Noah's Ark, Paul, Herod, Passover, Elohim, Sennacherib...)"
                        className="flex-1 bg-transparent text-sm font-semibold focus:outline-none"
                    />
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1 rounded-full hover:bg-light-background dark:hover:bg-dark-background cursor-pointer"
                    >
                        <X size={16} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
                    {results.map((hit) => {
                        const Icon = hit.icon;
                        return (
                            <button
                                key={hit.id}
                                type="button"
                                data-testid={`atlas-search-hit-${hit.id}`}
                                onClick={() => {
                                    onSelect(hit.action);
                                    onClose();
                                }}
                                className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-primary/12 transition-colors flex items-start gap-3 cursor-pointer"
                            >
                                <div className="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                    <Icon size={14} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-xs truncate">{hit.title}</span>
                                        <span className="text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded bg-light-background dark:bg-dark-background text-primary shrink-0">
                                            {hit.wingLabel}
                                        </span>
                                    </div>
                                    <p className="text-[11px] opacity-70 truncate mt-0.5">{hit.subtitle}</p>
                                </div>
                            </button>
                        );
                    })}
                    {results.length === 0 && (
                        <p className="text-xs text-center opacity-60 py-10">
                            No Atlas matches for &ldquo;{query}&rdquo;. Try searching a Bible book, prophet, king, battle, feast, or temple!
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
};
