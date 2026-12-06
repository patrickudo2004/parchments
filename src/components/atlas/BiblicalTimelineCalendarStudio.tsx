/**
 * BiblicalTimelineCalendarStudio —
 *  1) Live Calendar Compared to TODAY (Gregorian · Hebrew/Jewish · Biblical/Israel Season · Ancient Greek Attic & Macedonian/Koine)
 *  2) Interactive 7 Biblical Feasts Wheel (Leviticus 23) & 5 Levitical Offerings (Leviticus 1–7)
 *  3) Master BC → AD Timeline (Creation → AD 95 Patmos) with optional World History Sync Strip
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
    Calendar,
    Clock,
    Sparkles,
    BookOpen,
    PenLine,
    MapPin,
    Globe,
    RotateCcw,
    Sun,
    Moon,
    Flame,
    Info,
} from 'lucide-react';
import {
    MASTER_TIMELINE_EPOCHS,
    BIBLICAL_MONTHS,
    BIBLICAL_FEASTS,
    LEVITICAL_OFFERINGS,
    convertGregorianToBiblicalCalendars,
    type BiblicalFeastDef,
} from '@/lib/atlas/atlasTimelineCalendarData';
import {
    type AtlasNoteSnippet,
    buildAtlasHtmlTable,
    escapeAtlasHtml,
} from '@/lib/atlas/atlasNoteBridge';

interface BiblicalTimelineCalendarStudioProps {
    isDark: boolean;
    onOpenPassage: (bookIdx: number, chapter: number, verse?: number | null) => void;
    onSendToNote: (snippet: AtlasNoteSnippet) => void;
    onJumpToMap?: (opts: { journeyId?: string; battleId?: string }) => void;
    onJumpToWing?: (wing: 'lineage' | 'scale') => void;
    initialTab?: 'live' | 'timeline' | 'feasts';
    initialItemId?: string | null;
    deepLinkNonce?: number;
}

function toInputDateValue(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

export const BiblicalTimelineCalendarStudio: React.FC<BiblicalTimelineCalendarStudioProps> = ({
    isDark,
    onOpenPassage,
    onSendToNote,
    onJumpToMap,
    onJumpToWing,
    initialTab,
    initialItemId = null,
    deepLinkNonce = 0,
}) => {
    const [tab, setTab] = useState<'calendar' | 'feasts' | 'timeline'>(
        initialTab === 'feasts' ? 'feasts' : initialTab === 'timeline' ? 'timeline' : 'calendar'
    );
    const [selectedDateStr, setSelectedDateStr] = useState<string>(() => toInputDateValue(new Date()));
    const [activeMonthNum, setActiveMonthNum] = useState<number>(() => convertGregorianToBiblicalCalendars(new Date()).monthDef.sacredNumber);
    const [selectedDayNum, setSelectedDayNum] = useState<number | null>(null);
    const [selectedFeastId, setSelectedFeastId] = useState<string>(BIBLICAL_FEASTS[0].id);
    const [selectedEpochId, setSelectedEpochId] = useState<string>(MASTER_TIMELINE_EPOCHS[0].id);
    const [showWorldHistory, setShowWorldHistory] = useState(true);
    const [showHebrewYearInfo, setShowHebrewYearInfo] = useState(false);

    useEffect(() => {
        if (!deepLinkNonce) return;
        if (initialTab === 'feasts') {
            setTab('feasts');
            if (initialItemId && BIBLICAL_FEASTS.some((f) => f.id === initialItemId)) {
                setSelectedFeastId(initialItemId);
            }
        } else if (initialTab === 'timeline') {
            setTab('timeline');
            if (initialItemId && MASTER_TIMELINE_EPOCHS.some((e) => e.id === initialItemId)) {
                setSelectedEpochId(initialItemId);
            }
        } else if (initialTab === 'live') {
            setTab('calendar');
        }
    }, [deepLinkNonce, initialTab, initialItemId]);

    const activeDate = useMemo(() => {
        const [y, m, d] = selectedDateStr.split('-').map((n) => parseInt(n, 10));
        if (!y || !m || !d) return new Date();
        return new Date(y, m - 1, d, 12, 0, 0);
    }, [selectedDateStr]);

    const liveCal = useMemo(() => convertGregorianToBiblicalCalendars(activeDate), [activeDate]);

    const focusedMonthDef = useMemo(
        () => BIBLICAL_MONTHS.find((m) => m.sacredNumber === activeMonthNum) || liveCal.monthDef,
        [activeMonthNum, liveCal.monthDef]
    );

    const focusedDayEvents = useMemo(() => {
        if (selectedDayNum === null) return focusedMonthDef.datedEvents;
        return focusedMonthDef.datedEvents.filter((ev) => ev.day === selectedDayNum);
    }, [focusedMonthDef, selectedDayNum]);

    const selectedFeast = useMemo<BiblicalFeastDef>(
        () => BIBLICAL_FEASTS.find((f) => f.id === selectedFeastId) || BIBLICAL_FEASTS[0],
        [selectedFeastId]
    );

    const selectedEpoch = useMemo(
        () => MASTER_TIMELINE_EPOCHS.find((e) => e.id === selectedEpochId) || MASTER_TIMELINE_EPOCHS[0],
        [selectedEpochId]
    );

    const handleSendCalendarToNote = () => {
        const m = liveCal.monthDef;
        const html = `<h2>Calendar Snapshot — ${escapeAtlasHtml(liveCal.gregorianFormatted)}</h2>${buildAtlasHtmlTable(
            ['Calendar System', 'Date / Equivalent', 'Details'],
            [
                ['Today (Gregorian)', liveCal.gregorianFormatted, liveCal.biblicalDayName],
                ['Hebrew / Jewish', `${liveCal.hebrewDay} ${liveCal.hebrewMonthRaw} ${liveCal.hebrewYear} (${m.hebrewScript})`, `Sacred Month ${m.sacredNumber} · Civil Month ${m.civilNumber}`],
                ['Biblical & Israel Season', m.biblicalOldName ? `${m.hebrewName} / ${m.biblicalOldName}` : m.hebrewName, `${m.agriculturalSeason} — ${m.climateNote}`],
                ['Ancient Greek (Attic / Koine)', `${m.atticGreekMonth} (${m.atticGreekScript}) / ${m.macedonianKoineMonth}`, liveCal.olympiadNote],
            ]
        )}<p><strong>Next Biblical Feast:</strong> ${escapeAtlasHtml(liveCal.nextFeast.feast.name)} (${liveCal.nextFeast.isToday ? 'TODAY!' : `in ${liveCal.nextFeast.daysUntil} days`})</p>`;
        onSendToNote({
            title: `Calendar Eyes — ${liveCal.hebrewDay} ${liveCal.hebrewMonthRaw} ${liveCal.hebrewYear}`,
            reference: m.scriptureRef,
            html,
            summary: `${liveCal.gregorianFormatted} = ${liveCal.hebrewDay} ${liveCal.hebrewMonthRaw} ${liveCal.hebrewYear} · ${m.atticGreekMonth}`,
            sourceWing: 'calendar',
        });
    };

    const handleSendFeastsAndOfferingsToNote = () => {
        const feastRows = BIBLICAL_FEASTS.map((f) => [
            `${f.name} (${f.hebrewName})`,
            f.dateDisplay,
            f.scriptureRef,
            f.messianicFulfillment,
        ]);
        const offeringRows = LEVITICAL_OFFERINGS.map((o) => [
            `${o.name} (${o.hebrewName})`,
            o.kind,
            o.scriptureRef,
            o.ntFulfillment,
        ]);
        const html = `<h2>The Seven Biblical Feasts (Leviticus 23)</h2>${buildAtlasHtmlTable(
            ['Feast', 'Date', 'Scripture', 'Fulfillment in Messiah'],
            feastRows
        )}<h2>The Five Levitical Offerings (Leviticus 1–7)</h2>${buildAtlasHtmlTable(
            ['Offering', 'Type', 'Scripture', 'NT Fulfillment'],
            offeringRows
        )}`;
        onSendToNote({
            title: '7 Biblical Feasts (Lev 23) & 5 Offerings (Lev 1–7)',
            reference: 'Leviticus 1–7; 23',
            html,
            summary: 'All 7 Appointed Times (Moedim) and 5 Levitical Offerings with Messianic fulfillments.',
            sourceWing: 'calendar',
        });
    };

    const handleSendTimelineToNote = () => {
        const rows = MASTER_TIMELINE_EPOCHS.map((e) => [
            `${e.order}. ${e.title}`,
            e.dateLabel,
            e.summary,
            e.worldHistorySync,
        ]);
        const html = `<h2>Master Biblical Timeline (BC → AD)</h2>${buildAtlasHtmlTable(
            ['Epoch', 'Date Range', 'Biblical History', 'World History Sync'],
            rows
        )}`;
        onSendToNote({
            title: 'Master Biblical Timeline (Creation → AD 95)',
            reference: 'Genesis 1 – Revelation 22',
            html,
            summary: '12 biblical epochs synchronized with ancient world history.',
            sourceWing: 'timeline',
        });
    };

    return (
        <div
            data-testid="atlas-timeline-calendar-studio"
            className="w-full h-full flex flex-col overflow-hidden bg-light-background dark:bg-dark-background text-light-text-primary dark:text-dark-text-primary"
        >
            {/* Top Sub-Navigation */}
            <div className="px-4 py-2.5 border-b border-light-border dark:border-dark-border bg-light-surface/90 dark:bg-dark-surface/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                        type="button"
                        data-testid="cal-tab-calendar"
                        onClick={() => setTab('calendar')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            tab === 'calendar'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Calendar size={13} /> Today: Bible · Hebrew · Greek Calendar
                    </button>
                    <button
                        type="button"
                        data-testid="cal-tab-feasts"
                        onClick={() => setTab('feasts')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            tab === 'feasts'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Flame size={13} /> 7 Feasts &amp; 5 Offerings
                    </button>
                    <button
                        type="button"
                        data-testid="cal-tab-timeline"
                        onClick={() => setTab('timeline')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                            tab === 'timeline'
                                ? 'bg-primary text-[#121212] shadow-sm'
                                : 'bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border opacity-75'
                        }`}
                    >
                        <Clock size={13} /> Master BC → AD Timeline
                    </button>
                </div>

                <button
                    type="button"
                    data-testid="cal-send-note-btn"
                    onClick={() => {
                        if (tab === 'timeline') handleSendTimelineToNote();
                        else if (tab === 'feasts') handleSendFeastsAndOfferingsToNote();
                        else handleSendCalendarToNote();
                    }}
                    className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                    <PenLine size={13} className="text-primary" /> Send to Note
                </button>
            </div>

            {/* TAB 1: LIVE TODAY COMPARED ACROSS BIBLICAL, HEBREW/JEWISH & ANCIENT GREEK CALENDARS */}
            {tab === 'calendar' && (
                <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6">
                    <div className="max-w-6xl mx-auto space-y-5">
                        {/* Interactive Date Selector Bar (Defaults to TODAY!) */}
                        <div className="rounded-2xl border border-primary/40 bg-light-surface dark:bg-dark-surface p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                            <div className="space-y-0.5">
                                <span className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-1.5">
                                    <Sparkles size={12} /> See Any Day Through Biblical, Hebrew &amp; Ancient Greek Eyes
                                </span>
                                <h2 data-testid="cal-live-headline" className="text-lg sm:text-xl font-black tracking-tight">
                                    {liveCal.hebrewDay} {liveCal.hebrewMonthRaw} {liveCal.hebrewYear}{' '}
                                    <span className="font-serif text-primary font-normal">
                                        ({liveCal.monthDef.hebrewScript})
                                    </span>
                                </h2>
                                <p className="text-xs opacity-75">
                                    {liveCal.gregorianFormatted} · {liveCal.biblicalDayName} ·{' '}
                                    <strong>
                                        {liveCal.nextFeast.isToday
                                            ? `Today is ${liveCal.nextFeast.feast.name}!`
                                            : `Next Biblical Feast: ${liveCal.nextFeast.feast.name} in ${liveCal.nextFeast.daysUntil} days`}
                                    </strong>
                                </p>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                                <input
                                    type="date"
                                    data-testid="cal-date-picker"
                                    aria-label="Choose date to compare calendars"
                                    value={selectedDateStr}
                                    onChange={(e) => {
                                        setSelectedDateStr(e.target.value);
                                        const [y, m, d] = e.target.value.split('-').map((n) => parseInt(n, 10));
                                        if (y && m && d) {
                                            const conv = convertGregorianToBiblicalCalendars(new Date(y, m - 1, d, 12, 0, 0));
                                            setActiveMonthNum(conv.monthDef.sacredNumber);
                                            setSelectedDayNum(null);
                                        }
                                    }}
                                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-light-background dark:bg-dark-background border border-light-border dark:border-dark-border focus:outline-none focus:border-primary cursor-pointer"
                                />
                                <button
                                    type="button"
                                    data-testid="cal-today-btn"
                                    onClick={() => {
                                        const now = new Date();
                                        setSelectedDateStr(toInputDateValue(now));
                                        setActiveMonthNum(convertGregorianToBiblicalCalendars(now).monthDef.sacredNumber);
                                        setSelectedDayNum(null);
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center gap-1 cursor-pointer"
                                >
                                    <RotateCcw size={12} /> Today
                                </button>
                            </div>
                        </div>

                        {/* Upcoming Biblical & Jewish Events Strip */}
                        {liveCal.upcomingFeasts.length > 0 && (
                            <div
                                data-testid="cal-upcoming-strip"
                                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
                            >
                                {liveCal.upcomingFeasts.map((u) => (
                                    <button
                                        key={`${u.name}-${u.gregorianLabel}`}
                                        type="button"
                                        onClick={() => onOpenPassage(u.bookIdx, u.chapter, u.verse)}
                                        className="text-left p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface hover:border-primary/60 transition-all cursor-pointer flex items-center justify-between gap-2"
                                        style={{ borderLeftWidth: '3px', borderLeftColor: u.color }}
                                    >
                                        <div className="min-w-0">
                                            <span className="block text-[9.5px] font-black uppercase tracking-wider opacity-60">
                                                {u.isToday ? 'TODAY!' : `In ${u.daysUntil} days`} · {u.gregorianLabel}
                                            </span>
                                            <span className="block text-xs font-black truncate">{u.name}</span>
                                            <span className="block text-[10px] text-primary font-bold">
                                                {u.hebrewDateLabel} · {u.scriptureRef}
                                            </span>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* 4-Lens Side-by-Side Calendar Comparison Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                            {/* Lens 1: Today's Gregorian Calendar */}
                            <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 space-y-2">
                                <span className="text-[10px] font-black uppercase tracking-wider text-sky-700 dark:text-sky-400 flex items-center gap-1">
                                    <Sun size={12} /> 1. Today’s Calendar (Gregorian)
                                </span>
                                <p className="text-base font-black">{liveCal.gregorianFormatted}</p>
                                <p className="text-xs opacity-80">{liveCal.biblicalDayName}</p>
                                <p className="text-[11px] opacity-65 pt-1 border-t border-light-border dark:border-dark-border">
                                    Solar calendar (365.2425 days). Remember: in Scripture, each new day begins at <strong>sundown</strong> ("there was evening and there was morning" — Gen 1:5)!
                                </p>
                            </div>

                            {/* Lens 2: Jewish / Hebrew Calendar */}
                            <div
                                data-testid="cal-hebrew-card"
                                className="rounded-2xl border border-primary/40 bg-light-surface dark:bg-dark-surface p-4 space-y-2"
                            >
                                <div className="flex items-center justify-between gap-1">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-primary flex items-center gap-1">
                                        <Moon size={12} /> 2. Jewish / Hebrew Calendar
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setShowHebrewYearInfo((v) => !v)}
                                        className="p-0.5 rounded hover:bg-primary/15 text-primary cursor-pointer"
                                        title="Explain Jewish AM year & Sacred vs Civil months"
                                        aria-label="Explain Jewish AM year and Sacred vs Civil months"
                                    >
                                        <Info size={12} />
                                    </button>
                                </div>
                                <p className="text-base font-black">
                                    {liveCal.hebrewDay} {liveCal.hebrewMonthRaw} {liveCal.hebrewYear} AM
                                </p>
                                <p className="text-sm font-serif text-primary">
                                    {liveCal.monthDef.hebrewScript}
                                    {liveCal.isLeapAdarII ? ' ב׳ (Leap Month)' : ''}
                                </p>
                                <p className="text-[11px] opacity-80">
                                    <strong>Sacred Month #{liveCal.monthDef.sacredNumber}</strong> (from Nisan, Exod 12:2) ·{' '}
                                    <strong>Civil Month #{liveCal.monthDef.civilNumber}</strong> (from Tishrei)
                                </p>
                                {showHebrewYearInfo && (
                                    <p className="text-[10.5px] p-2 rounded-lg bg-primary/10 leading-relaxed">
                                        <strong>Why {liveCal.hebrewYear} AM?</strong> Rabbinic reckoning counts <em>Anno Mundi</em> from 3761 BC (Seder Olam). God set <strong>Nisan</strong> as Sacred Month #1 at the Exodus (Exod 12:2) while <strong>Tishrei</strong> (Rosh Hashanah) begins Civil Month #1!
                                    </p>
                                )}
                                <p className="text-[10.5px] opacity-65 pt-1 border-t border-light-border dark:border-dark-border">
                                    Lunisolar calendar: lunar months (29–30 days) synced to solar seasons by adding Leap Month Adar II 7× every 19 years.
                                </p>
                            </div>

                            {/* Lens 3: Biblical & Israel Agricultural Season */}
                            <div className="rounded-2xl border border-emerald-500/35 bg-light-surface dark:bg-dark-surface p-4 space-y-2">
                                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                                    <BookOpen size={12} /> 3. Biblical &amp; Israel Season
                                </span>
                                <p className="text-base font-black">
                                    {liveCal.monthDef.biblicalOldName || `Month ${liveCal.monthDef.sacredNumber} (${liveCal.monthDef.hebrewName})`}
                                </p>
                                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                    {liveCal.monthDef.agriculturalSeason}
                                </p>
                                <p className="text-[11px] opacity-80 leading-relaxed">
                                    {liveCal.monthDef.climateNote}
                                </p>
                                <div className="pt-1 border-t border-light-border dark:border-dark-border space-y-1">
                                    <span className="text-[9.5px] font-black uppercase opacity-60">Events in this Biblical Month:</span>
                                    {liveCal.monthDef.biblicalEvents.slice(0, 2).map((ev) => (
                                        <p key={ev} className="text-[10.5px] opacity-85">• {ev}</p>
                                    ))}
                                </div>
                            </div>

                            {/* Lens 4: Ancient Greek Calendar (Attic & Macedonian/Koine) */}
                            <div
                                data-testid="cal-greek-card"
                                className="rounded-2xl border border-purple-500/35 bg-light-surface dark:bg-dark-surface p-4 space-y-2"
                            >
                                <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 dark:text-purple-400 flex items-center gap-1">
                                    <Globe size={12} /> 4. Ancient Greek Calendar
                                </span>
                                <p className="text-base font-black">
                                    {liveCal.monthDef.atticGreekMonth}{' '}
                                    <span className="font-serif font-normal text-purple-700 dark:text-purple-400 text-sm">
                                        ({liveCal.monthDef.atticGreekScript})
                                    </span>
                                </p>
                                <p className="text-xs font-bold opacity-85">
                                    Koine / Macedonian: {liveCal.monthDef.macedonianKoineMonth}
                                </p>
                                <p className="text-[11px] opacity-75">{liveCal.olympiadNote}</p>
                                <p className="text-[10.5px] opacity-65 pt-1 border-t border-light-border dark:border-dark-border">
                                    Classical Athens used Attic lunar months (New Year after Summer Solstice); the Septuagint, 1–2 Maccabees &amp; Josephus used Macedonian lunar months!
                                </p>
                            </div>
                        </div>

                        {/* Interactive 30-Day Biblical Month Calendar Grid! */}
                        <div
                            data-testid="cal-month-grid"
                            className="rounded-2xl border border-primary/35 bg-light-surface dark:bg-dark-surface p-4 sm:p-5 space-y-4 shadow-sm"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <span className="text-[10px] font-black uppercase tracking-wider text-primary">
                                        Interactive Biblical Month Wall Calendar · Click Any Highlighted Day
                                    </span>
                                    <h3 className="text-base sm:text-lg font-black tracking-tight">
                                        Month {focusedMonthDef.sacredNumber}: {focusedMonthDef.hebrewName}{' '}
                                        <span className="font-serif text-primary font-normal">
                                            ({focusedMonthDef.hebrewScript})
                                        </span>
                                        {focusedMonthDef.biblicalOldName ? ` · ${focusedMonthDef.biblicalOldName}` : ''}
                                    </h3>
                                    <p className="text-[11px] opacity-75">
                                        {focusedMonthDef.gregorianOverlap} · Greek: {focusedMonthDef.atticGreekMonth} ({focusedMonthDef.atticGreekScript}) · {focusedMonthDef.agriculturalSeason}
                                    </p>
                                </div>
                                {selectedDayNum !== null && (
                                    <button
                                        type="button"
                                        onClick={() => setSelectedDayNum(null)}
                                        className="px-2.5 py-1 rounded-lg bg-primary/15 text-primary text-[10.5px] font-black cursor-pointer"
                                    >
                                        Show All {focusedMonthDef.datedEvents.length} Events in {focusedMonthDef.hebrewName}
                                    </button>
                                )}
                            </div>

                            {/* 12-Month Quick Picker Pills */}
                            <div className="flex items-center gap-1 overflow-x-auto pb-1 custom-scrollbar">
                                {BIBLICAL_MONTHS.map((m) => {
                                    const isActive = m.sacredNumber === focusedMonthDef.sacredNumber;
                                    const isTodayMonth = m.sacredNumber === liveCal.monthDef.sacredNumber;
                                    return (
                                        <button
                                            key={m.hebrewName}
                                            type="button"
                                            data-testid={`cal-month-pill-${m.sacredNumber}`}
                                            onClick={() => {
                                                setActiveMonthNum(m.sacredNumber);
                                                setSelectedDayNum(null);
                                            }}
                                            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-black shrink-0 border cursor-pointer transition-all ${
                                                isActive
                                                    ? 'bg-primary text-[#121212] border-primary'
                                                    : isTodayMonth
                                                    ? 'bg-primary/15 text-primary border-primary/40'
                                                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-75 hover:opacity-100'
                                            }`}
                                        >
                                            {m.sacredNumber}. {m.hebrewName}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* 7-Column Biblical 29/30-Day Calendar Grid (Weekday-aligned for active Hebrew month!) */}
                            {(() => {
                                const isAlignedActiveMonth = focusedMonthDef.sacredNumber === liveCal.monthDef.sacredNumber;
                                const colHeaders = isAlignedActiveMonth
                                    ? ['Sun · Day 1', 'Mon · Day 2', 'Tue · Day 3', 'Wed · Day 4', 'Thu · Day 5', 'Fri · Prep', 'Shabbat']
                                    : ['Col 1', 'Col 2', 'Col 3', 'Col 4', 'Col 5', 'Col 6', 'Col 7'];
                                const leadingBlanks = isAlignedActiveMonth ? liveCal.firstDayWeekday : 0;

                                return (
                                    <div className="space-y-1.5">
                                        {!isAlignedActiveMonth && (
                                            <p className="text-[10px] opacity-65 italic">
                                                Showing timeless Biblical month layout for <strong>{focusedMonthDef.hebrewName}</strong> — pick a Gregorian date in {focusedMonthDef.gregorianOverlap} above to align exact Sun–Shabbat weekdays.
                                            </p>
                                        )}
                                        <div className="grid grid-cols-7 gap-1 sm:gap-2">
                                            {colHeaders.map((hdr, idx) => (
                                                <div
                                                    key={hdr}
                                                    className={`text-center text-[9.5px] font-black uppercase py-1 rounded-lg ${
                                                        isAlignedActiveMonth && idx === 6 ? 'bg-primary/15 text-primary' : 'opacity-60'
                                                    }`}
                                                >
                                                    <span className="hidden sm:inline">{hdr}</span>
                                                    <span className="sm:hidden">{isAlignedActiveMonth ? hdr.slice(0, 3) : `D+${idx + 1}`}</span>
                                                </div>
                                            ))}

                                            {Array.from({ length: leadingBlanks }, (_, idx) => (
                                                <div
                                                    key={`blank-${idx}`}
                                                    data-testid="cal-grid-offset-cell"
                                                    aria-hidden="true"
                                                    className="min-h-[48px] sm:min-h-[64px] rounded-xl bg-light-background/25 dark:bg-dark-background/25 border border-dashed border-light-border/40 dark:border-dark-border/40"
                                                />
                                            ))}

                                            {Array.from({ length: focusedMonthDef.daysCount }, (_, i) => i + 1).map((day) => {
                                                const evs = focusedMonthDef.datedEvents.filter((e) => e.day === day);
                                                const isTodayCell = isAlignedActiveMonth && day === liveCal.hebrewDay;
                                                const isSelDay = selectedDayNum === day;
                                                const hasFeast = evs.some((e) => e.kind === 'feast');
                                                const hasFast = evs.some((e) => e.kind === 'fast');
                                                const hasHist = evs.some((e) => e.kind === 'history');

                                                return (
                                                    <button
                                                        key={day}
                                                        type="button"
                                                        data-testid={`cal-day-cell-${day}`}
                                                        data-is-today={isTodayCell ? 'true' : undefined}
                                                        data-col-weekday={isAlignedActiveMonth ? (leadingBlanks + day - 1) % 7 : undefined}
                                                        onClick={() => setSelectedDayNum(isSelDay ? null : day)}
                                                        className={`min-h-[48px] sm:min-h-[64px] p-1 sm:p-1.5 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer overflow-hidden ${
                                                            isSelDay
                                                                ? 'bg-primary/25 border-primary ring-2 ring-primary/40 shadow-sm'
                                                                : isTodayCell
                                                                ? 'bg-emerald-500/15 border-emerald-500 ring-1 ring-emerald-500/60 shadow-xs'
                                                                : evs.length > 0
                                                                ? 'bg-primary/8 border-primary/40 hover:border-primary'
                                                                : 'bg-light-background/70 dark:bg-dark-background/70 border-light-border/70 dark:border-dark-border/70 hover:border-primary/40'
                                                        }`}
                                                    >
                                                        <div className="flex items-center justify-between gap-0.5">
                                                            <span className="text-xs font-black tabular-nums">{day}</span>
                                                            {isTodayCell && (
                                                                <>
                                                                    <span className="hidden sm:inline text-[8px] font-black uppercase px-1 rounded bg-emerald-600 text-white">
                                                                        NOW
                                                                    </span>
                                                                    <span
                                                                        className="sm:hidden w-2 h-2 rounded-full bg-emerald-500 shrink-0"
                                                                        title="Today"
                                                                    />
                                                                </>
                                                            )}
                                                        </div>
                                                        {evs.length > 0 && (
                                                            <div className="space-y-0.5">
                                                                <div className="flex items-center gap-0.5 sm:gap-1">
                                                                    {hasFeast && <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-amber-400" />}
                                                                    {hasHist && <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-sky-400" />}
                                                                    {hasFast && <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-rose-400" />}
                                                                </div>
                                                                <span className="hidden sm:block text-[9px] font-bold leading-tight line-clamp-1 opacity-90">
                                                                    {evs[0].title}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* Selected Day / Month Biblical Events Inspector */}
                            <div
                                data-testid="cal-month-events-list"
                                className="pt-2 border-t border-light-border dark:border-dark-border space-y-2"
                            >
                                <div className="flex items-center justify-between text-[10.5px] font-black uppercase tracking-wider opacity-70">
                                    <span>
                                        {selectedDayNum !== null
                                            ? `Events on ${focusedMonthDef.hebrewName} ${selectedDayNum}`
                                            : `Dated Biblical Milestones in ${focusedMonthDef.hebrewName} (${focusedDayEvents.length})`}
                                    </span>
                                    <span className="flex items-center gap-2 normal-case font-semibold">
                                        <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Feast</span>
                                        <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-400" /> Event</span>
                                        <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" /> Fast</span>
                                    </span>
                                </div>
                                {focusedDayEvents.length === 0 ? (
                                    <p className="text-xs opacity-65 italic py-1">
                                        No dated feast or milestone recorded on {focusedMonthDef.hebrewName} {selectedDayNum} — pick any dotted day above to inspect!
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        {focusedDayEvents.map((ev) => (
                                            <button
                                                key={`${ev.day}-${ev.title}`}
                                                type="button"
                                                onClick={() => onOpenPassage(ev.bookIdx, ev.chapter, ev.verse)}
                                                className="text-left p-2.5 rounded-xl border border-light-border dark:border-dark-border bg-light-background/80 dark:bg-dark-background/80 hover:border-primary transition-all cursor-pointer flex items-start justify-between gap-2"
                                            >
                                                <div className="min-w-0">
                                                    <span className="text-[10px] font-black text-primary block">
                                                        {focusedMonthDef.hebrewName} {ev.day} · {ev.kind.toUpperCase()}
                                                    </span>
                                                    <span className="text-xs font-bold leading-snug block mt-0.5">
                                                        {ev.title}
                                                    </span>
                                                </div>
                                                <span className="text-[10px] font-black text-primary shrink-0">
                                                    {ev.scriptureRef} →
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Full 12-Month Comparative Reference Grid */}
                        <div className="space-y-2.5">
                            <h3 className="text-sm font-black uppercase tracking-wider opacity-75">
                                All 12 Months Compared (Click Any Month to Inspect its 30-Day Grid!)
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                                {BIBLICAL_MONTHS.map((m) => {
                                    const isCurrent = m.sacredNumber === liveCal.monthDef.sacredNumber;
                                    const isSelectedMonth = m.sacredNumber === focusedMonthDef.sacredNumber;
                                    return (
                                        <div
                                            key={m.hebrewName}
                                            onClick={() => {
                                                setActiveMonthNum(m.sacredNumber);
                                                setSelectedDayNum(null);
                                            }}
                                            className={`p-3 rounded-xl border transition-all space-y-1.5 cursor-pointer ${
                                                isSelectedMonth
                                                    ? 'border-primary bg-primary/12 shadow-sm'
                                                    : isCurrent
                                                    ? 'border-emerald-500/50 bg-emerald-500/8'
                                                    : 'border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface hover:border-primary/50'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-black text-xs">
                                                    {m.sacredNumber}. {m.hebrewName}{' '}
                                                    <span className="font-serif font-normal opacity-80">{m.hebrewScript}</span>
                                                </span>
                                                <span className="text-[9.5px] font-bold opacity-65">{m.gregorianOverlap}</span>
                                            </div>
                                            {m.biblicalOldName && (
                                                <p className="text-[10px] font-bold text-primary">
                                                    Biblical Name: {m.biblicalOldName}
                                                </p>
                                            )}
                                            <p className="text-[10px] opacity-75">
                                                Greek: <strong>{m.atticGreekMonth}</strong> / {m.macedonianKoineMonth.split(' ')[0]}
                                            </p>
                                            <p className="text-[10px] text-emerald-500 font-semibold">
                                                {m.agriculturalSeason}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={() => onOpenPassage(m.bookIdx, m.chapter, m.verse)}
                                                className="text-[10px] font-black text-primary hover:underline cursor-pointer"
                                            >
                                                {m.scriptureRef} →
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 2: 7 BIBLICAL FEASTS WHEEL (LEVITICUS 23) & 5 LEVITICAL OFFERINGS */}
            {tab === 'feasts' && (
                <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6">
                    <div className="max-w-5xl mx-auto space-y-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-center">
                            {/* Interactive Circular 7-Feast Wheel SVG */}
                            <div className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-4 flex flex-col items-center">
                                <svg viewBox="0 0 320 320" className="w-full max-w-[300px] h-auto select-none">
                                    <circle
                                        cx="160"
                                        cy="160"
                                        r="116"
                                        fill="none"
                                        stroke={isDark ? 'rgba(255,255,255,0.12)' : 'rgba(120,85,35,0.18)'}
                                        strokeWidth="16"
                                    />
                                    {/* Spring (4 Feasts: 1–4) vs Fall (3 Feasts: 5–7) accurately aligned seasonal arcs */}
                                    <path d="M 160 44 A 116 116 0 1 1 110 265" fill="none" stroke="#10b98166" strokeWidth="16" />
                                    <path d="M 110 265 A 116 116 0 0 1 160 44" fill="none" stroke="#a855f766" strokeWidth="16" />

                                    <text x="160" y="148" textAnchor="middle" fontSize="11" fontWeight="900" fill={isDark ? '#fbbf24' : '#92400e'}>
                                        LEVITICUS 23
                                    </text>
                                    <text x="160" y="165" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={isDark ? '#cbd5e1' : '#57442d'}>
                                        7 Appointed Times
                                    </text>
                                    <text x="160" y="180" textAnchor="middle" fontSize="8.5" opacity="0.7" fill={isDark ? '#cbd5e1' : '#57442d'}>
                                        (Moedim · מוֹעֲדִים)
                                    </text>

                                    {BIBLICAL_FEASTS.map((f, idx) => {
                                        const angle = -Math.PI / 2 + (idx / BIBLICAL_FEASTS.length) * Math.PI * 2;
                                        const fx = 160 + Math.cos(angle) * 116;
                                        const fy = 160 + Math.sin(angle) * 116;
                                        const isSel = f.id === selectedFeast.id;
                                        return (
                                            <g
                                                key={f.id}
                                                onClick={() => setSelectedFeastId(f.id)}
                                                className="cursor-pointer"
                                            >
                                                <circle
                                                    cx={fx}
                                                    cy={fy}
                                                    r={isSel ? 18 : 13}
                                                    fill={f.color}
                                                    stroke="#ffffff"
                                                    strokeWidth={isSel ? 2.5 : 1.5}
                                                />
                                                <text
                                                    x={fx}
                                                    y={fy + 3.5}
                                                    textAnchor="middle"
                                                    fontSize="10"
                                                    fontWeight="900"
                                                    fill="#ffffff"
                                                >
                                                    {idx + 1}
                                                </text>
                                            </g>
                                        );
                                    })}
                                </svg>
                                <div className="flex items-center justify-center gap-4 text-[10px] font-bold mt-1 opacity-80">
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/70" /> Spring Feasts (1–4 · Fulfilled at 1st Coming)
                                    </span>
                                    <span className="inline-flex items-center gap-1.5">
                                        <span className="w-2.5 h-2.5 rounded-full bg-purple-500/70" /> Fall Feasts (5–7)
                                    </span>
                                </div>
                                <div className="flex flex-wrap justify-center gap-1.5 mt-2">
                                    {BIBLICAL_FEASTS.map((f, idx) => (
                                        <button
                                            key={f.id}
                                            type="button"
                                            data-testid={`feast-pill-${f.id}`}
                                            onClick={() => setSelectedFeastId(f.id)}
                                            className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition-all ${
                                                f.id === selectedFeast.id
                                                    ? 'bg-primary text-[#121212] border-primary'
                                                    : 'bg-light-background dark:bg-dark-background border-light-border dark:border-dark-border opacity-80'
                                            }`}
                                        >
                                            {idx + 1}. {f.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Selected Feast Deep Card */}
                            <div
                                data-testid="feast-detail-card"
                                className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-5 space-y-3 shadow-sm"
                                style={{ borderTopWidth: '4px', borderTopColor: selectedFeast.color }}
                            >
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                                        {selectedFeast.season} · {selectedFeast.dateDisplay}
                                    </span>
                                    <span className="text-base font-serif text-primary">
                                        {selectedFeast.hebrewScript} ({selectedFeast.hebrewName})
                                    </span>
                                </div>
                                <h3 className="text-xl font-black tracking-tight">{selectedFeast.name}</h3>
                                <div className="space-y-2 text-xs leading-relaxed">
                                    <div className="p-3 rounded-xl bg-light-background dark:bg-dark-background">
                                        <span className="block text-[10px] font-black uppercase opacity-60 mb-0.5">
                                            Old Testament Foundation
                                        </span>
                                        {selectedFeast.historicalMeaning}
                                    </div>
                                    <div className="p-3 rounded-xl bg-primary/10 border border-primary/25">
                                        <span className="block text-[10px] font-black uppercase text-primary mb-0.5">
                                            Fulfillment in Messiah
                                        </span>
                                        {selectedFeast.messianicFulfillment}
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            onOpenPassage(
                                                selectedFeast.bookIdx,
                                                selectedFeast.chapter,
                                                selectedFeast.verse
                                            )
                                        }
                                        className="px-3 py-1.5 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <BookOpen size={13} /> Read {selectedFeast.scriptureRef}
                                    </button>
                                    {onJumpToMap && selectedFeast.mapJourneyId && (
                                        <button
                                            type="button"
                                            onClick={() => onJumpToMap({ journeyId: selectedFeast.mapJourneyId })}
                                            className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
                                        >
                                            <MapPin size={12} className="text-primary" /> Trace on Map
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* 5 Levitical Offerings (Leviticus 1–7) */}
                        <div className="space-y-3">
                            <h3 className="text-sm font-black uppercase tracking-wider opacity-80">
                                Five Levitical Offerings (Leviticus 1–7)
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                {LEVITICAL_OFFERINGS.map((off) => (
                                    <div
                                        key={off.name}
                                        className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-3.5 space-y-1.5"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <h4 className="font-black text-sm">{off.name}</h4>
                                            <span className="font-serif text-primary text-sm">{off.hebrewScript}</span>
                                        </div>
                                        <p className="text-[10px] font-bold text-primary">
                                            {off.hebrewName} · {off.kind}
                                        </p>
                                        <p className="text-[11px] opacity-80">
                                            <strong>Elements:</strong> {off.elements}
                                        </p>
                                        <p className="text-[11px] opacity-80">
                                            <strong>Purpose:</strong> {off.purpose}
                                        </p>
                                        <p className="text-[11px] text-emerald-500 font-semibold pt-1 border-t border-light-border dark:border-dark-border">
                                            Christ: {off.ntFulfillment}
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => onOpenPassage(off.bookIdx, off.chapter, off.verse)}
                                            className="text-[10px] font-black text-primary hover:underline cursor-pointer"
                                        >
                                            Read {off.scriptureRef} →
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* TAB 3: MASTER BC → AD TIMELINE (12 EPOCHS + WORLD HISTORY SYNC STRIP) */}
            {tab === 'timeline' && (
                <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6">
                    <div className="max-w-6xl mx-auto space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-lg sm:text-xl font-black tracking-tight">
                                    Master Biblical Timeline: Creation (BC) → Patmos (AD 95)
                                </h2>
                                <p className="text-xs opacity-75">
                                    12 complete biblical epochs with honest scholarly date ranges &amp; synchronized ancient world history.
                                </p>
                            </div>
                            <button
                                type="button"
                                data-testid="timeline-world-sync-toggle"
                                onClick={() => setShowWorldHistory((v) => !v)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
                                    showWorldHistory
                                        ? 'bg-sky-500/15 text-sky-400 border-sky-500/40'
                                        : 'bg-light-surface dark:bg-dark-surface border-light-border dark:border-dark-border opacity-70'
                                }`}
                            >
                                <Globe size={13} /> World History Sync: {showWorldHistory ? 'ON' : 'OFF'}
                            </button>
                        </div>

                        {/* Horizontal Epoch Ribbon (Desktop/Tablet) */}
                        <div className="flex items-stretch gap-2 overflow-x-auto pb-2 custom-scrollbar">
                            {MASTER_TIMELINE_EPOCHS.map((ep) => {
                                const active = ep.id === selectedEpoch.id;
                                return (
                                    <button
                                        key={ep.id}
                                        type="button"
                                        data-testid={`timeline-epoch-${ep.id}`}
                                        onClick={() => setSelectedEpochId(ep.id)}
                                        className={`min-w-[165px] max-w-[190px] text-left p-3 rounded-2xl border transition-all cursor-pointer shrink-0 ${
                                            active
                                                ? 'bg-primary/15 border-primary shadow-md scale-[1.01]'
                                                : 'bg-light-surface dark:bg-dark-surface border-light-border dark:border-dark-border hover:border-primary/40'
                                        }`}
                                        style={{ borderTopWidth: '4px', borderTopColor: ep.color }}
                                    >
                                        <span className="text-[9.5px] font-black uppercase opacity-60 block">
                                            Epoch {ep.order} · {ep.testament}
                                        </span>
                                        <span className="font-black text-xs block mt-0.5 leading-snug">
                                            {ep.title}
                                        </span>
                                        <span className="text-[10px] font-bold text-primary block mt-1">
                                            {ep.dateLabel}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {/* Focused Selected Epoch Dossier */}
                        <div
                            data-testid="timeline-epoch-detail"
                            className="rounded-2xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-5 space-y-4 shadow-md"
                            style={{ borderLeftWidth: '5px', borderLeftColor: selectedEpoch.color }}
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-1">
                                    <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-primary/15 text-primary">
                                        {selectedEpoch.dateLabel} · {selectedEpoch.testament}
                                    </span>
                                    <h3 className="text-xl font-black tracking-tight">{selectedEpoch.title}</h3>
                                    <p className="text-xs opacity-85 leading-relaxed max-w-3xl">
                                        {selectedEpoch.summary}
                                    </p>
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {onJumpToMap && (selectedEpoch.mapJourneyId || selectedEpoch.mapBattleId) && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                onJumpToMap({
                                                    journeyId: selectedEpoch.mapJourneyId,
                                                    battleId: selectedEpoch.mapBattleId,
                                                })
                                            }
                                            className="px-3 py-1.5 rounded-xl bg-primary text-[#121212] text-xs font-black flex items-center gap-1 cursor-pointer"
                                        >
                                            <MapPin size={12} /> Open on Bible Map
                                        </button>
                                    )}
                                    {onJumpToWing && selectedEpoch.jumpWing && (
                                        <button
                                            type="button"
                                            onClick={() => onJumpToWing(selectedEpoch.jumpWing!)}
                                            className="px-3 py-1.5 rounded-xl border border-light-border dark:border-dark-border hover:border-primary text-xs font-bold cursor-pointer"
                                        >
                                            Open {selectedEpoch.jumpWing === 'lineage' ? 'Genealogies' : 'Dimensions'} →
                                        </button>
                                    )}
                                </div>
                            </div>

                            {showWorldHistory && (
                                <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/25 text-xs">
                                    <span className="font-black text-[10px] uppercase tracking-wider text-sky-400 block mb-0.5">
                                        Meanwhile in World History
                                    </span>
                                    <span className="opacity-90">{selectedEpoch.worldHistorySync}</span>
                                </div>
                            )}

                            {selectedEpoch.scholarlyRangeNote && (
                                <p className="text-[11px] italic opacity-75 bg-light-background dark:bg-dark-background p-2.5 rounded-xl">
                                    Chronology note: {selectedEpoch.scholarlyRangeNote}
                                </p>
                            )}

                            {/* Key Milestones inside this Epoch */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {selectedEpoch.keyEvents.map((ev) => (
                                    <button
                                        key={`${ev.year}-${ev.event}`}
                                        type="button"
                                        onClick={() => onOpenPassage(ev.bookIdx, ev.chapter, ev.verse)}
                                        className="text-left p-3 rounded-xl border border-light-border dark:border-dark-border bg-light-background/70 dark:bg-dark-background/70 hover:border-primary/45 transition-all cursor-pointer flex items-start justify-between gap-2"
                                    >
                                        <div>
                                            <span className="text-[10px] font-black text-primary block">
                                                {ev.year}
                                            </span>
                                            <span className="text-xs font-bold leading-snug block mt-0.5">
                                                {ev.event}
                                            </span>
                                        </div>
                                        <span className="text-[10px] font-bold opacity-70 shrink-0">
                                            {ev.scriptureRef} →
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
export default BiblicalTimelineCalendarStudio;
