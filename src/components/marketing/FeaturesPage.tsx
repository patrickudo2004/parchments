import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { MarketingLayout } from './MarketingLayout';
import { APP_VERSION } from '@/lib/version';
import {
    Compass,
    Palette,
    BookOpen,
    FileText,
    Presentation,
    ShieldCheck,
    Maximize2,
    X,
    ChevronLeft,
    ChevronRight,
    ArrowRight,
    Download,
    Sparkles,
    Check,
    Globe,
    Layers,
    HardDrive,
    Languages,
    ScrollText,
    Table as TableIcon,
    Keyboard,
    Columns,
    Headphones,
} from 'lucide-react';

interface GalleryImage {
    src: string;
    title: string;
    category: string;
    caption: string;
}

interface AtlasStudioItem {
    id: string;
    label: string;
    tag: string;
    headline: string;
    summary: string;
    metrics: string[];
    bullets: string[];
    image: string;
    altImage?: { labelA: string; labelB: string; srcB: string; altB: string };
    alt: string;
}

interface ThemePresetItem {
    id: string;
    name: string;
    mode: 'Light' | 'Dark';
    surfaceHex: string;
    accentHex: string;
    description: string;
    image: string;
}

interface FeatureDetailCard {
    id: string;
    eyebrow: string;
    title: string;
    description: string;
    highlights: string[];
    image: string;
    imageAlt: string;
    imageCaption: string;
    badge?: string;
    isPortrait?: boolean;
    altView?: {
        labelA: string;
        labelB: string;
        srcB: string;
        altB: string;
        captionB: string;
    };
}

const NAV_SECTIONS = [
    { id: 'editor', num: '01', label: 'Living Editor', icon: FileText },
    { id: 'parallel', num: '02', label: 'Parallel Bibles', icon: Columns },
    { id: 'languages', num: '03', label: 'Languages', icon: Languages },
    { id: 'atlas', num: '04', label: 'Scripture Atlas', icon: Compass },
    { id: 'themes', num: '05', label: 'Themes', icon: Palette },
    { id: 'pulpit', num: '06', label: 'Lectio & Pulpit', icon: Presentation },
    { id: 'privacy', num: '07', label: 'Dictation & Vault', icon: ShieldCheck },
    { id: 'companion', num: '08', label: 'Media, Docs & Audio', icon: Headphones },
] as const;

const EDITOR_FEATURES: FeatureDetailCard[] = [
    {
        id: 'hover-tooltips',
        eyebrow: 'SMART SCRIPTURE AUTO-DETECTION · ZERO CONTEXT-SWITCHING',
        title: 'Live Decrypted Scripture Hover Tooltips & 1-Click Reference Scan',
        description:
            'Write naturally and let Parchments turn every citation in your study notes—including complex ranges (Psalm 23:1–3), discontinuous verses (1 Cor 14:4, 14–15), and chained chapters (Gen 6:13; 7:4)—into living links. Hover any underlined reference to read the decrypted verse immediately in a crisp floating preview without leaving your manuscript, or click once to jump the docked Bible Reader straight to full chapter context.',
        highlights: [
            'Real-time Scripture recognition & 1-click Auto-Scan across existing sermons and pasted notes',
            'Instant local decryption with active translation badge & automatic KJV fallback for OT/NT gaps',
            'Multi-segment parsing with clean omitted-verse dividers (e.g., vv. 2–13 omitted)',
            'On iPad & tablets in Pulpit Mode, tap any reference to launch a distraction-free Stage Modal',
        ],
        image: '/screenshots/features-v030/feat_scripture_hover_tooltip.webp',
        imageAlt: 'Parchments study workspace displaying a live decrypted Psalms 23:1-3 KJV tooltip hovering directly over an auto-linked Scripture reference in the sermon manuscript.',
        imageCaption: 'Hovering Psalm 23:1–3 pops the decrypted verse instantly over the manuscript with zero cloud calls.',
        badge: 'Live Popovers',
    },
    {
        id: 'double-bracket',
        eyebrow: '[[DOUBLE-BRACKET]] INLINE SCRIPTURE AUTO-QUOTE',
        title: 'Type [[Romans 8:28]] — Watch Full Scripture Expand Inline',
        description:
            'Stop alt-tabbing to copy and paste verses from another browser window. Type double square brackets around any passage—such as [[John 3:16]], [[Psalm 23:1-3]], or [[Romans 8:28]]—and the instant you close the second bracket, Parchments pulls the decrypted text from your active translation and formats it into an attributed editorial blockquote right at your cursor.',
        highlights: [
            'Expands single verses, continuous ranges, and multi-segment passages instantaneously on ]]',
            'Automatically attaches clean translation attribution (e.g., — Romans 8:28 (KJV))',
            'Works 100% offline against your encrypted local Bible library or active online translation',
        ],
        image: '/screenshots/features-v030/feat_double_bracket_expanded.webp',
        imageAlt: 'Parchments editor showing an expanded Romans 8:28 Scripture blockquote generated inline using the double-bracket auto-quote trigger.',
        imageCaption: 'Typing [[Romans 8:28]] automatically replaces the bracket trigger with a formatted, attributed Scripture blockquote.',
        badge: '[[Auto-Quote]]',
    },
    {
        id: 'tables-tabs',
        eyebrow: 'TIPTAP 3 PROSEMIRROR · IDE DOCUMENT TABS · GFM TABLES',
        title: 'Obsidian-Calibrated Editor, Resizable Tables & Document Tabs',
        description:
            'Draft exegetical papers and multi-part sermon series in a typography-first rich text & Markdown studio. Juggle multiple manuscripts via draggable IDE Document Tabs with per-tab scroll memory (synced directly to your Sunday Pulpit Deck), build structured passage comparisons with Resizable TipTap Tables that round-trip losslessly to GitHub Flavored Markdown (.md), embed diagrams into .assets/images/, and manage YAML frontmatter cleanly.',
        highlights: [
            'Per-paragraph line & gap spacing, manual Page Breaks (Ctrl+Enter) & subtle visual Page Guides (A4 / US Letter)',
            'In-note Find & Replace (Ctrl+F / Ctrl+H), live toolbar highlights, Normal (¶) button & Word-style heading Backspace',
            'Resizable GFM Tables with cell-to-cell Tab navigation & lossless local .md file round-tripping',
            'Draggable IDE Document Tabs with pinning, scroll memory & instant sync to Pulpit Mode Alt+1..4',
        ],
        image: '/screenshots/features-v030/feat_editor_tables_tabs.webp',
        imageAlt: 'Parchments three-pane workspace showing multiple IDE document tabs, auto-detected scripture citations, a resizable GFM comparison table, and synced Psalm 23 Bible pane.',
        imageCaption: 'IDE Document Tabs, resizable GFM comparison tables, and synced Bible reader in one calm workspace.',
        badge: 'Lossless GFM',
    },
];

const PARALLEL_FEATURES: FeatureDetailCard[] = [
    {
        id: 'parallel-bibles',
        eyebrow: 'TWO-TIER BIBLE LIBRARY · 1,500+ OFFLINE + YOUVERSION LICENSED',
        title: 'Juggle Up to 4 Synchronized Parallel Translations Side-by-Side',
        description:
            'Compare classic English translations, modern publisher-licensed Bibles, and original Greek or Hebrew texts in synchronized side-by-side columns with verse-aligned scrolling. Stream modern licensed versions (NIV, NASB 2020, AMP & 1,400+ languages via YouVersion Platform, strictly RAM-only compliant with official publisher copyright footers) alongside 1,500+ free offline HelloAO downloads (KJV, BSB, ASV, WEB, Greek TR, LXX, Hebrew WLC) — or import your own Zefania, OSIS, Beblia, OpenSong XML, USFM .zip, or JSON church Bibles.',
        highlights: [
            'Synchronized 2–4 column Parallel Mode pairing KJV, BSB, Greek Textus Receptus, Hebrew WLC & modern versions',
            '1,500+ free offline translations stored locally with WebCrypto AES-GCM encryption',
            'Hybrid Online + Offline parallel viewing with automatic copyright & publisher attribution footers',
            'Built-in Zefania, OSIS, Beblia, OpenSong XML, USFM .zip & JSON Bible importers + continuous paragraph flow mode',
        ],
        image: '/screenshots/features-v030/feat_parallel_bibles.webp',
        imageAlt: 'Parchments 3-column Synchronized Parallel Bible aligning King James Version, Berean Standard Bible, and Greek Textus Receptus for John 1 beside the sermon manuscript.',
        imageCaption: '3-column synchronized Parallel Bible comparing KJV, BSB, and original Greek Textus Receptus on John 1.',
        badge: '1,500+ Bibles',
    },
    {
        id: 'multiverse-selection',
        eyebrow: 'MULTI-VERSE RANGE & CHERRY-PICK WORKFLOW',
        title: 'Select Ranges or Cherry-Pick Non-Contiguous Verses in One Tap',
        description:
            'Gather exact textual evidence without fighting messy text cursors. Select continuous ranges with Shift+Click, cherry-pick scattered verses (Psalms 23:1, 3–4) with Ctrl/Cmd+Click or the mobile +1v button, and immediately Pin them to Research, Quote directly into your manuscript, Copy formatted in SBL or Chicago academic style, or inspect their TSK cross-references — available across Bible Reader, Mini Bible, and Lectio Mode.',
        highlights: [
            'Range (Shift+Click), cherry-pick (Ctrl/Cmd+Click), and touch-friendly +1v verse expansion',
            'Floating action bar with 1-click Pin, Quote into Note, Copy, SBL, Chicago, and TSK jump',
            'Formats discontinuous references accurately (Psalms 23:1, 3–4) when quoting or citing',
        ],
        image: '/screenshots/features-v030/feat_multiverse_selection.webp',
        imageAlt: 'Parchments Bible Reader with Psalms 23 verses 1, 3, and 4 cherry-picked and the floating selection action bar showing Pin, Copy, SBL, Chicago, Quote, and TSK buttons.',
        imageCaption: 'Cherry-picked Psalms 23:1, 3–4 with instant SBL/Chicago citation, Pin, Quote, and TSK actions.',
        badge: 'Cherry-Pick Bar',
    },
];

const LANGUAGE_FEATURES: FeatureDetailCard[] = [
    {
        id: 'interlinear',
        eyebrow: 'STEPBIBLE TAHOT & TAGNT · CC BY 4.0',
        title: 'True Hebrew & Greek Interlinear + Zero-Bloat Strong’s Audio',
        description:
            'Inspect 446,917 Unicode-NFC normalized tokens spanning all 66 books right beside your manuscript. Every token displays original inflected script, transliteration, contextual English gloss, and decoded morphology badges — paired with 14,289 Strong’s lexicon entries, clickable root cross-references with Back/Forward history (Alt+Left / Alt+Right), and calibrated spoken pronunciation requiring 0 MB of audio downloads.',
        highlights: [
            '446,917 Hebrew (TAHOT) & Greek (TAGNT) interlinear tokens across all 66 books',
            'Optional Hebrew Right-to-Left reading toggle & tap-to-inspect morphology decoding',
            'Listen button on all 14,289 Strong’s entries + 1-click Insert into Note or Pin to Research',
        ],
        image: '/screenshots/features-v030/feat_interlinear_strongs.webp',
        imageAlt: 'Parchments STEPBible Greek Interlinear of John 1 alongside Strongs G3056 logos lexicon entry with Hear pronunciation button.',
        imageCaption: 'John 1 STEPBible Greek Interlinear with live Strong’s G3056 (lógos) definition & spoken audio.',
        badge: '446,917 Tokens',
    },
    {
        id: 'tsk',
        eyebrow: '31,102 VERSES · 500,000+ CONNECTIONS',
        title: 'Treasury of Scripture Knowledge, Matthew Henry & Easton’s Dictionary',
        description:
            'Open the TSK Cross-References, Commentary, or Dictionary sidebars at any time without hitting a blank dead end — every reference pane syncs automatically to your active reading passage, provides direct verse search pills, and decrypts every cross-referenced passage on the fly with smart translation fallback.',
        highlights: [
            '500,000+ Treasury of Scripture Knowledge cross-references ranked by relevance offline',
            'Full Matthew Henry Commentary & Easton’s Bible Dictionary integrated in the right dock',
            'One-click Expand, Copy, Pin, or Insert any cross-referenced passage straight into your sermon',
        ],
        image: '/screenshots/features-v030/feat_tsk_crossrefs.webp',
        imageAlt: 'Parchments Treasury of Scripture Knowledge cross-reference sidebar displaying 20 ranked cross-references for John 3:16 alongside the active study note.',
        imageCaption: 'Live TSK cross-references for John 3:16 with decrypted verse previews and 1-click note insertion.',
        badge: '500k+ Links',
    },
    {
        id: 'search',
        eyebrow: 'CANONICAL CONCORDANCE · CTRL+K COMMAND PALETTE · SEMANTIC AI',
        title: 'Canonical “Group by Book” Density Maps & Instant Ctrl+K Search',
        description:
            'Trace theological themes from Genesis to Revelation with zero result truncation. Switch the Bible Search pane to By Book to survey Old vs. New Testament occurrence totals and visual density bars across all matching books (such as 846 occurrences of “priest” across 36 books), or press Ctrl/Cmd+K anywhere to search personal notes, Scripture passages, Strong’s IDs (H3548 / G3056), and offline neural semantic vectors (all-MiniLM-L6-v2) in milliseconds.',
        highlights: [
            'Zero-truncation canonical concordance with OT/NT counters, Exact Word toggle & per-book density bars',
            'Multi-book expansion with 1-click Expand All / Collapse All right beside your manuscript',
            'Global Ctrl+K Command Palette searching notes, verses, Strong’s lexicon & offline MiniLM semantic AI',
        ],
        image: '/screenshots/features-v030/feat_canonical_group_by_book.webp',
        imageAlt: 'Parchments Bible Search in By Book canonical mode displaying 846 occurrences of priest across 36 books with Old Testament and New Testament density bars.',
        imageCaption: 'Canonical “By Book (36)” concordance view mapping 846 occurrences of “priest” across OT & NT.',
        badge: 'Zero Truncation',
        altView: {
            labelA: 'Canonical By Book',
            labelB: 'Ctrl+K Global Palette',
            srcB: '/screenshots/features-v030/feat_command_palette.webp',
            altB: 'Parchments Ctrl+K Command Palette showing instant canonical Scripture matches and matching local notes for shepherd.',
            captionB: 'Global Ctrl+K Command Palette searching Scripture passages, Strong’s IDs, and personal study notes simultaneously.',
        },
    },
];

const ATLAS_STUDIOS: AtlasStudioItem[] = [
    {
        id: 'halo',
        label: 'Radial Halo',
        tag: '310,231 Weighted Links',
        headline: 'Interactive 66-Book Cross-Reference Ring at 60 FPS',
        summary:
            'Glide around the full canonical ring to illuminate outgoing and incoming cross-reference chords in real time. Filter by Old ↔ New Testament echoes, switch Protestant, Tanakh, or Chronological canon orders, and click any chapter to read directly in the side-by-side Threads Reader.',
        metrics: ['310,231 Cross-Refs', '3 Canon Orders', '100% Offline'],
        bullets: [
            'Live mouse hover highlights chapter arcs with decrypted verse previews',
            'OT ↔ NT Echoes filter reveals prophetic fulfillment and apostolic quotation webs',
            'Density focus slider moves smoothly from Broad Web to Strongest Links',
            'Color-coded by biblical genre (Torah, History, Wisdom, Prophets, Gospels, Epistles)',
        ],
        image: '/screenshots/features-v030/atlas_halo_hover.webp',
        alt: 'Parchments Scripture Atlas Radial Halo highlighting Psalms 54 cross-reference arcs across the Old and New Testaments with decrypted verse preview card.',
    },
    {
        id: 'arc',
        label: 'Linear Arc',
        tag: 'Canonical Rainbow Diagram',
        headline: 'Full-Canon Arc Diagram from Genesis 1 to Revelation 22',
        summary:
            'Trace how every book of Scripture echoes forward and backward across 1,189 chapters on a zoomable, pannable horizontal canvas. Hover along the baseline to ignite chapter bursts and inspect exact connection counts without leaving your offline workstation.',
        metrics: ['1,189 Chapters', 'Scroll Zoom & Pan', 'Live Hover Burst'],
        bullets: [
            'Instantaneous hover crosshair reveals exact outgoing, incoming, and lit arc totals',
            'One-click jump from any lit chapter directly into your Bible reader or Threads panel',
            'Zero external network calls — backed by compressed local Treasury & OpenBible datasets',
        ],
        image: '/screenshots/features-v030/atlas_arc_hover.webp',
        alt: 'Parchments Scripture Atlas Linear Arc Diagram illuminating 30 cross-reference arcs branching from Psalms 56 across the biblical canon.',
    },
    {
        id: 'canon',
        label: 'Canon Wall',
        tag: 'Library Sparklines',
        headline: 'Every Book of Scripture Mapped with Chapter-Level Density',
        summary:
            'Survey all 66 books organized by literary genre with historical composition dates, thematic summaries, total link counts, and per-chapter cross-reference sparklines so you immediately spot theological anchor chapters.',
        metrics: ['66 Books Indexed', 'Genre Grouping', 'Chapter Sparklines'],
        bullets: [
            'Displays dating ranges, chapter counts, core themes, and exact intertextual density',
            'Expand any book card to jump straight to high-connectivity chapters',
            'Seamless support for Christian (66), Tanakh, and Chronological study orders',
        ],
        image: '/screenshots/features-v030/atlas_canon_wall.webp',
        alt: 'Parchments Scripture Atlas Canon Library Wall showing Torah and History book cards with cross-reference link totals and chapter sparklines.',
    },
    {
        id: 'map',
        label: '2D Bible Map',
        tag: 'Natural Earth 50m + OpenFreeMap',
        headline: 'Topographic Biblical World with 31 Journeys, 6 Empires & 26 Battles',
        summary:
            'Pan and zoom a crisp offline vector map of the Biblical World — or toggle the optional zero-API-key OpenFreeMap live topographic underlay. Step chronologically through Exodus stations, Abraham’s covenant route, Paul’s missionary journeys, tribal allotments, and ancient borders.',
        metrics: ['31 Journeys', '6 Ancient Empires', '26 Battles & 12 Tribes'],
        bullets: [
            'Numbered route stops with Scripture references, historical notes, and Send to Note',
            'Overlay Modern Borders, 12 Tribes of Israel, Cities of Refuge, and 6 ancient empires',
            'Built-in distance ruler and 1-click Map Snapshot export straight into your study note',
        ],
        image: '/screenshots/features-v030/atlas_map.webp',
        alt: 'Parchments 2D Topographic Bible Map tracing Moses and the Exodus across 7 numbered stations from Rameses to Mount Nebo.',
    },
    {
        id: 'scale',
        label: 'Scale Cutaways',
        tag: '14/14 Illustrated Plates',
        headline: 'Orthographic Biblical Architecture & Live Weights/Currency Converter',
        summary:
            'Examine 14 original illustrated architectural and prophetic cutaways — from Noah’s Ark and the Wilderness Tabernacle to Solomon’s Temple, Herod’s Complex, Ezekiel’s Vision Temple, Daniel’s Statue, and the Armor of God — complete with numbered callouts, cubit toggles, and a live biblical Treasury converter.',
        metrics: ['14 Illustrated Plates', 'Standard & Royal Cubits', 'Live Currency Converter'],
        bullets: [
            'Switch between Illustrated Cutaway art and measured Side, Plan, and Cross-Section views',
            'Toggle Standard (18") vs Royal (20.4") cubits, Feet/Miles vs Metric, and Modern Scale comparisons',
            'Includes Metals, Gems & Eden Treasury reference plus Weights, Measures & Silver/Gold Currency converter',
        ],
        image: '/screenshots/features-v030/atlas_scale_ark.webp',
        altImage: {
            labelA: "Noah's Ark Cutaway",
            labelB: "Solomon's First Temple",
            srcB: '/screenshots/features-v030/atlas_scale_temple.webp',
            altB: 'Parchments Scale Studio showing Solomon First Temple cutaway illustration with numbered callouts for the Most Holy Place, Jachin and Boaz, and Bronze Sea.',
        },
        alt: 'Parchments Scale Studio displaying the 3-deck Noah Ark architectural cutaway in Warm Sepia with construction breakdown and cubit measurements.',
    },
    {
        id: 'lineages',
        label: 'Patriarch Scrubber',
        tag: 'Adam → Joseph + Kings & Prophets',
        headline: 'Interactive Timeline Scrubber, Fatherhood Markers & Synchronized Monarchies',
        summary:
            'Drag or pin any year across the Patriarchal Lifespan chart to watch every living patriarch’s exact age update simultaneously — revealing surprising biblical overlaps such as Noah (892y) and Shem (390y) still alive when Abraham was born in AM 1948.',
        metrics: ['Live Mouse Scrubber', 'Fatherhood Age Markers', '10 Family Trees & 39 Kings'],
        bullets: [
            'Displays exact age at son’s birth (e.g., Adam @130, Methuselah @187, Noah 500/502)',
            'Quick jump pins for Adam Dies (930), Enoch Taken (987), Flood (1656), Abraham Born (1948), Noah Dies (2006)',
            'Includes 10 clickable Family Trees (High Priesthood, Judges, Herods, Jesus) & 39 synchronized Judah/Israel Kings & Prophets',
        ],
        image: '/screenshots/features-v030/atlas_patriarchs.webp',
        alt: 'Parchments Patriarchal Lifespans timeline scrubber pinned to AM 1948 Abraham Born showing Noah at 892y and Shem at 390y alongside fatherhood age markers.',
    },
    {
        id: 'calendar',
        label: 'Biblical Calendar',
        tag: 'Hebrew, Greek & Feasts',
        headline: 'Live Gregorian, Hebrew & Ancient Greek Calendar + 7 Feasts & Master Timeline',
        summary:
            'See today or any chosen date through Gregorian, Jewish/Hebrew (lunisolar), Israel agricultural seasons, and Attic/Koine Greek calendars simultaneously. Explore all 7 Levitical Feasts, 5 Offerings, and a Master BC → AD Historical Timeline.',
        metrics: ['Live Hebrew Date', '7 Feasts & 5 Offerings', 'Master BC–AD Timeline'],
        bullets: [
            'Countdown cards to upcoming biblical feasts (Purim, Passover, Unleavened Bread, Firstfruits)',
            'Interactive 30-day biblical month grid highlighting historic scriptural events and Sabbaths',
            'One-click Send to Note inserts calendar tables cleanly into any sermon or devotional',
        ],
        image: '/screenshots/features-v030/atlas_calendar.webp',
        alt: 'Parchments Biblical Calendar Studio showing live Gregorian, Hebrew 26 Kislev 5787, Biblical Season, and Ancient Greek Poseideon cards plus upcoming feast countdowns.',
    },
    {
        id: 'vault',
        label: 'Study Vault',
        tag: 'Names, Audio & Artifacts',
        headline: 'Names of God with Audio Pronunciation, Covenants, Prophecies & Archaeology',
        summary:
            'A rich structured reference vault covering Names & Titles of God & Jesus (with YHWH rendering preferences and spoken pronunciation), Messianic Prophecies, Gospel Harmony, Biblical Covenants, Temple Musical Instruments, Parables & Miracles, and curated museum archaeology.',
        metrics: ['Spoken Hebrew/Greek', '7 Reference Modules', '1-Click Insert Table'],
        bullets: [
            'Tap Hear for calibrated Hebrew/Greek full-phrase pronunciation or click Strong’s chips to jump straight into the Lexicon',
            'Toggle YHWH display preference between Yahweh, Jehovah, or Adonai across the entire studio',
            'Insert structured Markdown reference tables directly into your active note with one click',
        ],
        image: '/screenshots/features-v030/atlas_vault.webp',
        alt: 'Parchments Study Vault showing Names and Titles of God cards with Hebrew script, phonetic pronunciation, Hear audio buttons, and Strongs numbers.',
    },
];

const SANCTUARY_THEMES: ThemePresetItem[] = [
    {
        id: 'linen',
        name: 'Linen Parchment',
        mode: 'Light',
        surfaceHex: '#FAF7F0',
        accentHex: '#B8862D',
        description: 'Warm archival vellum tone calibrated for long morning reading sessions without harsh white glare.',
        image: '/screenshots/features-v030/theme_linen.webp',
    },
    {
        id: 'paper',
        name: 'Crisp Paper',
        mode: 'Light',
        surfaceHex: '#FFFFFF',
        accentHex: '#A67C2E',
        description: 'High-contrast scholarly editorial white modeled after printed academic commentaries and monographs.',
        image: '/screenshots/features-v030/theme_paper.webp',
    },
    {
        id: 'sepia',
        name: 'Warm Sepia',
        mode: 'Light',
        surfaceHex: '#F3EAD8',
        accentHex: '#9A6B24',
        description: 'Low-blue-light aged manuscript palette designed for afternoon exegesis and architectural plate inspection.',
        image: '/screenshots/features-v030/theme_sepia.webp',
    },
    {
        id: 'cosmic',
        name: 'Cosmic Navy',
        mode: 'Dark',
        surfaceHex: '#0B101E',
        accentHex: '#E5B84B',
        description: 'Signature deep nocturnal slate paired with warm gold scripture markers — balanced contrast for evening study.',
        image: '/screenshots/features-v030/theme_cosmic.webp',
    },
    {
        id: 'midnight',
        name: 'Midnight Charcoal',
        mode: 'Dark',
        surfaceHex: '#131417',
        accentHex: '#D4AF37',
        description: 'Neutral matte graphite workspace with zero color cast for distraction-free writing and translation comparison.',
        image: '/screenshots/features-v030/theme_midnight.webp',
    },
    {
        id: 'oled',
        name: 'True Black (OLED)',
        mode: 'Dark',
        surfaceHex: '#000000',
        accentHex: '#E5B84B',
        description: 'Pure #000000 pixel-off canvas ideal for OLED tablets, dimly lit sanctuaries, and late-night sermon review.',
        image: '/screenshots/features-v030/theme_oled.webp',
    },
];

const PULPIT_FEATURES: FeatureDetailCard[] = [
    {
        id: 'lectio',
        eyebrow: 'DEVOTIONAL CONTEMPLATIVE WORKSPACE',
        title: '5-Stage Lectio Divina Studio, Floating Quick Note & .ics Reminders',
        description:
            'Slow down with structured daily Scripture reading across curated plans and the classic five movements of Lectio Divina (Lectio, Meditatio, Oratio, Contemplatio, Actio). Swap Scripture and journal panes left or right, open the Floating Quick Note or inline Mini Bible & Interlinear chips without losing stillness, and export RFC 5545 .ics morning calendar reminders or WhatsApp group reading schedules.',
        highlights: [
            'Split-screen reading & guided journaling with 1-click Left/Right pane swapping',
            'Inline Mini Bible, Interlinear lookup, Floating Quick Note, and built-in stillness timer',
            'Export .ics calendar reminders and shareable WhatsApp reading plan schedules',
        ],
        image: '/screenshots/features-v030/feat_lectio_mode.webp',
        imageAlt: 'Parchments Lectio Mode displaying Matthew 5 Beatitudes on the left beside a structured five-stage Lectio Study Journal on the right.',
        imageCaption: 'Split-screen Lectio Divina workspace pairing Matthew 5:1–12 with guided devotional stages.',
        badge: '5-Stage Guided',
    },
    {
        id: 'pulpit-mode',
        eyebrow: 'SUNDAY MORNING STAGE TELEPROMPTER',
        title: 'Pulpit Presentation Mode with Pacing Timer & Clicker Protection',
        description:
            'Step up to the lectern with complete calm. Pulpit Mode converts your open Document Tabs into an instant Alt+1..4 Sunday Deck with massive scalable typography (up to 48px), Auto-Scroll or Paginate modes, a target countdown clock with 5-minute amber and pulsing red overtime warnings, an on-stage Mini Bible (Alt+B) for unscripted verses, OLED High-Contrast Amber lighting, and accidental-exit protection for Bluetooth pedals and clickers.',
        highlights: [
            'Auto-Scroll teleprompter + Paginate modes with live speed & font-size controls',
            'Target countdown timer with 5-minute amber alert & pulsing red overtime cue',
            'Alt+1..4 multi-part sermon deck + Stage Mini Bible (Alt+B) & Scriptures Cited drawer',
            'Bluetooth foot pedal & USB presentation clicker safe — works 100% offline in Airplane Mode',
        ],
        image: '/screenshots/features-v030/feat_pulpit_mode.webp',
        imageAlt: 'Parchments Pulpit Mode displaying large high-contrast sermon typography, pacing countdown timer, Auto-Scroll controls, and multi-part Pulpit Deck tabs.',
        imageCaption: 'Distraction-free Sunday Pulpit teleprompter with live deck switcher and pacing controls.',
        badge: 'Stage Ready',
    },
];

const PRIVACY_FEATURES: FeatureDetailCard[] = [
    {
        id: 'voice-dictation',
        eyebrow: '3-TIER ON-DEVICE SPEECH AI + THEOLOGICAL SPEECH NORMALIZER',
        title: 'Live Inline Theological Dictation & Uncapped Voice Notes Studio',
        description:
            'Click DICTATE (or press Ctrl+Shift+R) to speak sermon outlines straight at your cursor—or record long multi-minute voice memos in the docked Voice Notes Studio without 30-second cutoffs. Select from three offline ONNX models right inside Audio & Voices settings—Bundled Whisper Tiny.en (0 MB), Fast Moonshine Base q8 (~64 MB, 25× real-time), or Global Accents Studio Whisper Small Multilingual q4 (~288 MB)—paired with Adaptive VAD natural-pause segmentation and Parchments’ Theological Speech Normalizer (*Melchizedek*, *Habakkuk*, *propitiation*, *"Hebrews chapter 7 verse 1 to 3"* → Hebrews 7:1–3).',
        highlights: [
            'Live inline dictation (Ctrl+Shift+R) with pulsing acoustic microphone resonance right in the toolbar',
            '3 selectable offline speech AI tiers (Whisper Tiny.en, Moonshine Base q8, Whisper Small Multilingual) + optional OS Speech',
            'Adaptive VAD segments natural pauses so full-length sermons never get cropped after 30 seconds',
            'Theological Speech Normalizer resolves tricky biblical names, Greek/Hebrew terms & spoken citations offline',
        ],
        image: '/screenshots/features-v030/feat_inline_dictation.webp',
        imageAlt: 'Parchments sermon editor with live red LISTENING dictation active, transcribing Melchizedek, propitiation, Habakkuk, and auto-linked Scripture references alongside the on-device Voice Studio.',
        imageCaption: 'Live on-device inline theological dictation capturing Melchizedek, propitiation & linked Scripture citations.',
        badge: '3-Tier Offline AI',
        altView: {
            labelA: 'Live Inline Dictation',
            labelB: 'Voice Studio / 3-Tier Settings',
            srcB: '/screenshots/features-v030/feat_dictation_ai_tiers.webp',
            altB: 'Parchments Audio and Voices Settings displaying all three selectable offline Dictation AI tiers alongside custom pronunciation rules.',
            captionB: 'Select Whisper Tiny.en, Moonshine Base q8, or Whisper Small Multilingual q4 right inside Audio & Voices Settings.',
        },
    },
    {
        id: 'voice-notes-studio',
        eyebrow: 'ON-DEVICE ACOUSTIC STUDIO · ZERO 30s CUTOFF',
        title: 'Standalone Voice Notes Studio with Adaptive VAD & Re-Transcription',
        description:
            'Record full prayer reflections, sermon brainstorms, and field voice memos directly inside Parchments’ left Activity Bar studio. Adaptive Voice Activity Detection splits long recordings at natural breathing boundaries—so multi-minute sermons transcribe cleanly from start to finish with waveform playback and 1-click Re-transcribe using whichever Whisper or Moonshine tier you prefer.',
        highlights: [
            'Acoustic waveform player with full-length VAD boundary segmentation & 0 lost tail audio',
            '1-click Insert Transcript or Re-transcribe later using higher-accuracy Whisper Small Multilingual',
            '100% local IndexedDB or local disk attachment — zero cloud audio storage',
        ],
        image: '/screenshots/features-v030/feat_voice_ai.webp',
        imageAlt: 'Parchments Voice Notes Studio panel docked beside the manuscript and John 3 Bible reader showing 100% on-device audio recording.',
        imageCaption: 'Standalone Voice Notes Studio docked beside your manuscript for recording sermon memos offline.',
        badge: 'Zero Cloud Uploads',
    },
    {
        id: 'sharing',
        eyebrow: 'ZERO THIRD-PARTY SERVERS OR RELAYS',
        title: 'Offline Air-Gap QR, Encrypted .parchment Files & Live Wi-Fi Co-Edit',
        description:
            'Share richly formatted sermons and study outlines with your church team, seminary group, or iPad without uploading private ministry notes to any third-party cloud. Beam notes completely offline via single or animated multi-frame Air-Gap QR codes, lock .parchment archives with AES-256-GCM passphrases, or host a live local Wi-Fi Co-Edit & iPad/Browser Follow session powered by Parchments’ embedded Rust HTTP/WebSocket server with knock-to-join approval, per-peer Kick controls, and automatic pre-session Restore Backups.',
        highlights: [
            'Instant Offline Air-Gap QR & animated multi-frame QR streams (works with zero Wi-Fi)',
            'AES-256-GCM passphrase-encrypted .parchment bundles via PBKDF2-SHA256',
            'Embedded Rust local Wi-Fi Co-Edit & iPad Follow server with knock-to-join & 1-click Restore Backup',
        ],
        image: '/screenshots/features-v030/feat_share_airgap.webp',
        imageAlt: 'Parchments Share Note modal offering Offline QR and .parchment File, Live Wi-Fi Co-Edit and Follow, and Receive or Join a Shared Note with zero third-party servers.',
        imageCaption: 'Unified private sharing hub — 100% inside Parchments with zero external cloud relays.',
        badge: 'AES-256-GCM',
    },
    {
        id: 'vault-export',
        eyebrow: 'LOCAL MARKDOWN VAULT · 30-DAY TRASH · PUBLISHING EXPORT',
        title: 'Physical .md Disk Folders & Multi-Format Export (.docx, .pdf, .md)',
        description:
            'Connect any folder on Windows, macOS, Linux, or persistent Documents/Parchments storage on Android so every note lives as a standard human-readable .md file with YAML frontmatter and .assets/images/ diagrams — 100% interoperable with Obsidian, VS Code, and Git, protected by blast-radius Delete Protection with 30-day Trash recovery. When it is time to print or distribute, export cleanly to Word (.docx), PDF, Markdown (.md), HTML, or Plain Text, with optional inline Scripture verse expansion.',
        highlights: [
            'Live-buffer exports to Word (.docx), PDF, Markdown (.md), HTML & multi-line Plain Text (.txt) — zero 5s blind spot',
            'Synced A4 ↔ US Letter page sizes, manual Page Breaks, footer page numbers & RTL Hebrew/Arabic support',
            'Physical .md files + .assets/images/ preserving blank lines, checklists, alignment & spacing — zero lock-in',
        ],
        image: '/screenshots/features-v030/feat_export_modal.webp',
        imageAlt: 'Parchments Export Options dialog configured for Word Document (.docx) with Include Scripture Text enabled and King James Version selected.',
        imageCaption: 'Multi-format export dialog with optional automatic inline Scripture verse expansion.',
        badge: 'Zero Lock-In',
        altView: {
            labelA: 'Publishing Export (.docx/.pdf)',
            labelB: 'Local .md Disk Folder',
            srcB: '/screenshots/scenarios/scenario9_local_folder_connected.png',
            altB: 'Parchments Storage Foundation settings showing an active local computer folder connection for physical Markdown storage.',
            captionB: 'Direct local folder connection writing standard .md files compatible with Obsidian, VS Code & Git.',
        },
    },
    {
        id: 'mobile-android',
        eyebrow: 'NATIVE ANDROID APK & RESPONSIVE MOBILE SANCTUARY',
        title: 'Pocket Exegesis, Phone Folders & Wi-Fi QR Sync on Android & iOS',
        description:
            'Take your entire sermon library and offline Bible workspace anywhere. Parchments runs natively on Android (.apk) with persistent Documents/Parchments phone folder storage and on iOS/iPadOS as an installable Safari PWA — featuring split-screen Bible & notes, full-viewport touch drawers, safe-area notch ergonomics, touch drag-and-drop file organization, and zero-cloud Wi-Fi QR pairing straight to your desktop workstation.',
        highlights: [
            'Native Android APK with persistent Documents/Parchments local Markdown folder storage',
            'Split-view mobile Bible + Sermon Editor with collapsible bottom sheet & >=44px touch targets',
            'Instant Desktop ↔ Phone Wi-Fi & Air-Gap QR sharing with zero cloud accounts',
            'Works 100% offline in Airplane Mode — ideal for hospital visits, travel, and sanctuary prep',
        ],
        image: '/screenshots/features-v030/feat_mobile_workspace.webp',
        imageAlt: 'Parchments mobile workspace at 390px displaying Psalms 23 split above the sermon editor with Pulpit Mode, voice dictation, and bottom navigation bar.',
        imageCaption: 'Native mobile split workspace showing Psalms 23, sermon notes, Pulpit quick launch, and touch dock.',
        badge: 'Android & PWA',
        isPortrait: true,
    },
];

const COMPANION_AUDIO_FEATURES: FeatureDetailCard[] = [
    {
        id: 'watch-study-studio',
        eyebrow: 'NEW IN v0.4.0 · MULTI-PLATFORM SERMON STUDIO',
        title: 'Left-Panel Watch & Study Studio (Times · Series · Script · Verses)',
        description:
            'Stop alt-tabbing between browser windows while taking sermon notes. Open Watch & Study in the Left Activity Bar (or click Top ↔ Left anytime to dock above your note) to play YouTube VOD/Live/Playlists, Vimeo, HLS (.m3u8) church broadcasts, SermonAudio, Apple Podcasts / RSS shows, local MP4/MP3 files, or Companion Stopwatches. Four live tabs organize your study: Times (every ⏱ MM:SS bookmark in your note), Series (playlist/podcast switcher), Script (Desktop YouTube Captions, Paste, .srt/.vtt & offline Whisper AI Transcribe), and Verses (automatic spoken Scripture extraction with 1-click Bible or Scripture Atlas jumps)—and collapsing the sidebar keeps audio playing smoothly with a live pulsing Radio clock badge.',
        highlights: [
            '4 Synchronized Studio Tabs: Times · Series (playlists/podcasts) · Script (captions/Whisper) · Verses (spoken refs)',
            'Top ↔ Left placement toggle + draggable 16:9 viewport resize handle (140px–520px) when docked above',
            'Persistent background playback when switching to Explorer, Outline, or Voice tabs',
            'Alt+T inserts clickable ⏱ MM:SS timestamp chips; Alt+P / Alt+←/→ controls playback without leaving notes',
        ],
        image: '/screenshots/features-v030/feat_watch_study_left_studio.webp',
        imageAlt: 'Three-pane Parchments desktop studio showing the Watch and Study left panel with spoken Zechariah 2:5 detected in Verses tab, clickable timestamps in the center note, and Zechariah 2 decrypted in the right Bible reader.',
        imageCaption: 'Three-pane Left-Panel Watch & Study Studio with spoken Zechariah 2:5 detection and synchronized Bible Reader.',
        badge: 'Left Studio',
        altView: {
            labelA: '3-Pane Left Studio',
            labelB: 'Docked Above Note & Passages',
            srcB: '/screenshots/features-v030/feat_watch_study_dock.webp',
            altB: 'Parchments Watch and Study dock positioned above the sermon note editor with draggable 16:9 handle and Auto-Collected Passages footer.',
            captionB: 'Top-docked Watch & Study viewport with draggable height handle and Auto-Collected Passages.',
        },
    },
    {
        id: 'mini-companion',
        eyebrow: 'NEW IN v0.4.0 · ALWAYS-ON-TOP & OS TRANSLUCENCY',
        title: 'Mini Companion Mode, Quick-Scripture Omnibar & Document PiP',
        description:
            'Press Ctrl+Shift+M to enter a streamlined Mini Companion featuring just your Note Editor, Quick-Scripture Omnibar (Ctrl+J), Bible Reader, Watch & Study Dock, and Study Docs. Switch between Notes-First Peek, Stacked Split, and Side-by-Side postures, start structured sermons in 1 click, scroll through all Auto-Collected Passages (Show All drawer + selective Atlas · <Passage>), pop out an Always-on-Top Document Picture-in-Picture window on web, or use true Windows native unfocused see-through opacity (45%–100%) and 4-corner docking on Desktop with rock-solid sleep/wake restoration.',
        highlights: [
            'Quick-Scripture Omnibar (Ctrl+J): Enter Peek · Shift+Enter Quote · Alt+Enter Park verse into queue',
            'Windows native see-through unfocused opacity snapping back to 100% on hover, click, keypress, or PC wake',
            'Sleep/wake persistence stays locked cleanly inside Mini Mode until you explicitly return to Full Desk',
            '1-Click Sermon Starter & horizontally scrollable + Show All Auto-Collected Passages drawer',
        ],
        image: '/screenshots/features-v030/feat_mini_companion_peek.webp',
        imageAlt: 'Parchments Mini Companion Mode window showing Quick-Scripture Peek for Romans 8:28, sermon outlines, and Auto-Collected Passages footer.',
        imageCaption: 'Compact Mini Companion with Quick-Scripture Peek Card, omnibar shortcuts, and collected passages.',
        badge: 'Ctrl+Shift+M',
        isPortrait: true,
    },
    {
        id: 'study-docs-reader',
        eyebrow: 'NEW IN v0.4.0 · 100% LOCAL DOCUMENT & SLIDE VIEWPORT',
        title: 'Offline Study Docs, E-Books (.epub) & Slide Decks (.pptx/.odp)',
        description:
            'Drag and drop seminary PDFs, EPUB/FB2 theology books, PowerPoint or LibreOffice slide decks (.pptx/.odp), Word/RTF/Markdown documents, Excel/CSV tables, or reference diagrams directly onto Study Docs to read offline side-by-side. Enjoy HiDPI PDF zoom with Night Reading Filter, slide cards with Speaker Notes and 1-Click Import Full Deck Outline, tab-switch memory without closing your open book, Desktop file auto-resume, and clickable 📄 p. 42, 📖 Ch. 4, or 🎞 Slide 5 citation chips.',
        highlights: [
            'Supports PDF, EPUB, FB2, PPTX, ODP, DOCX, ODT, RTF, MD, XLSX, CSV & 7 image formats via drag-and-drop',
            'PDF Night Reading Filter, EPUB adjustable sanctuary typography & PPTX speaker notes viewer',
            'Clickable 📄 p. X, 📖 Ch. X, 🎞 Slide X, 📑 § Section & 📊 Row X chips link straight back into your document',
            '100% local in-memory parsing — private seminary materials and books are never uploaded',
        ],
        image: '/screenshots/features-v030/feat_study_docs_slides.webp',
        imageAlt: 'Parchments Study Docs reader displaying Covenant Theology presentation slides alongside speaker notes and slide citation chips.',
        imageCaption: 'Study Docs 16:9 Slide Deck reader with embedded visuals, speaker notes, and 1-click Slide citations.',
        badge: 'PDF · EPUB · PPTX',
        altView: {
            labelA: 'Presentation Slides (.pptx/.odp)',
            labelB: 'Seminary PDF Handouts',
            srcB: '/screenshots/features-v030/feat_study_docs_pdf.webp',
            altB: 'Parchments Study Docs PDF viewer displaying Psalm 23 Seminary Handout alongside live page citation chips.',
            captionB: 'HiDPI PDF reader with zoom, Night Filter, text extraction, and clickable page citations.',
        },
    },
    {
        id: 'audio-bible-tts',
        eyebrow: 'NEW IN v0.4.0 · PIPER + KOKORO-82M OFFLINE NEURAL VOICES',
        title: 'Offline Neural Audio Bible & Gapless Dual-Voice Proof-Listening',
        description:
            'Listen to any Bible translation in your library—or click Headphones inside any sermon note to proof-listen before Sunday morning—using Tier 1 instant OS voices, Tier 2A Piper Fast Offline Neural (~60 MB/voice at 3–5× real-time), or Tier 2B Kokoro-82M Studio Neural (88 MB q8 / 156 MB fp16) protected by our PCM Clarity Guard. Priority queuing begins speaking your chosen verse immediately while a 668-entry Biblical Pronunciation Dictionary handles hard names cleanly and a secondary narrator voice reads blockquoted Scripture gaplessly apart from your commentary.',
        highlights: [
            'Piper Fast Neural (~60 MB/voice, 3–5× real-time) + Kokoro-82M Studio Neural (6 narrators) offline packs',
            'Calibrated 668-entry Biblical Pronunciation Dictionary + custom overrides & liturgical Selah pause control',
            'Verse-by-verse highlighting with Scroll-Yield awareness, A–B memorization loop & 15/30/60m sleep timer',
            'Rolling background proof-listening automatically separates commentary from quoted Scripture using 2 voices',
        ],
        image: '/screenshots/features-v030/feat_audio_bible_player.webp',
        imageAlt: 'Parchments Audio Bible player narrating Scripture aloud with active verse highlight, speed switcher, A-B loop, and sleep timer.',
        imageCaption: 'Offline Audio Bible player with instant priority verse synthesis, karaoke tracking & A–B loop.',
        badge: 'Piper + Kokoro',
        altView: {
            labelA: 'Audio Bible Player',
            labelB: 'Audio & Voices Settings',
            srcB: '/screenshots/features-v030/feat_audio_bible_settings.webp',
            altB: 'Parchments Audio and Voices Settings modal displaying Piper voice packs, Kokoro-82M packs, and Custom Biblical Pronunciation rules.',
            captionB: 'Manage offline Piper (~60 MB) & Kokoro-82M voices, Selah timing & custom pronunciations in Settings.',
        },
    },
];

const ARCHITECTURE_SPECS = [
    {
        icon: ShieldCheck,
        title: 'WebCrypto AES-GCM Scripture DB',
        detail: 'All offline Bible verses are encrypted locally with WebCrypto AES-GCM and decrypted strictly at render time.',
    },
    {
        icon: Globe,
        title: '5 Platforms, One Codebase',
        detail: 'Native Tauri v2 installers for Windows (.msi/.exe), macOS Universal (.dmg), Linux (.AppImage/.deb/.rpm), Capacitor Android (.apk) & Zero-Install Web PWA.',
    },
    {
        icon: Keyboard,
        title: 'WCAG 2.1 AA Accessibility',
        detail: 'Full keyboard focus flow, skip-to-content landmarks, >=44px mobile touch targets, reduced-motion respect, and 12px–24px custom typography scaling.',
    },
    {
        icon: ScrollText,
        title: 'Multi-Format Publishing',
        detail: 'Export any sermon or exegetical paper cleanly to Markdown (.md), Microsoft Word (.docx), print-ready PDF, semantic HTML, or Plain Text.',
    },
    {
        icon: TableIcon,
        title: 'Visual Notes & GFM Tables',
        detail: 'Drag, paste, or insert diagrams and photos into .assets/images/ alongside resizable GFM tables, callouts, and inline Scripture cards.',
    },
    {
        icon: HardDrive,
        title: '100% Free & Open Source (GPL v3)',
        detail: 'Zero subscriptions, zero paywalled packs, zero telemetry trackers, and zero forced logins — inspect every line on GitHub.',
    },
];

export const FeaturesPage: React.FC = () => {
    const prefersReducedMotion = useReducedMotion();
    const [activeSection, setActiveSection] = useState<string>('editor');
    const [activeAtlasId, setActiveAtlasId] = useState<string>('halo');
    const [scaleAltView, setScaleAltView] = useState<'a' | 'b'>('a');
    const [activeThemeId, setActiveThemeId] = useState<string>('sepia');
    const [cardAltStates, setCardAltStates] = useState<Record<string, 'a' | 'b'>>({});
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

    const activeAtlas = useMemo(
        () => ATLAS_STUDIOS.find((s) => s.id === activeAtlasId) || ATLAS_STUDIOS[0],
        [activeAtlasId]
    );
    const activeTheme = useMemo(
        () => SANCTUARY_THEMES.find((t) => t.id === activeThemeId) || SANCTUARY_THEMES[0],
        [activeThemeId]
    );

    const allDetailCards = useMemo(
        () => [...EDITOR_FEATURES, ...PARALLEL_FEATURES, ...LANGUAGE_FEATURES, ...PULPIT_FEATURES, ...PRIVACY_FEATURES, ...COMPANION_AUDIO_FEATURES],
        []
    );

    // Master lightbox gallery indexing every screenshot across the page
    const galleryImages: GalleryImage[] = useMemo(() => {
        const list: GalleryImage[] = [];
        for (const f of [...EDITOR_FEATURES, ...PARALLEL_FEATURES, ...LANGUAGE_FEATURES]) {
            list.push({ src: f.image, title: f.title, category: f.eyebrow, caption: f.imageCaption });
            if (f.altView) {
                list.push({ src: f.altView.srcB, title: `${f.title} — ${f.altView.labelB}`, category: f.eyebrow, caption: f.altView.captionB });
            }
        }
        for (const st of ATLAS_STUDIOS) {
            list.push({ src: st.image, title: `Scripture Atlas · ${st.label}`, category: '04 · Scripture Atlas', caption: st.headline });
            if (st.altImage) {
                list.push({ src: st.altImage.srcB, title: `Scripture Atlas · ${st.altImage.labelB}`, category: '04 · Scripture Atlas', caption: st.headline });
            }
        }
        for (const th of SANCTUARY_THEMES) {
            list.push({ src: th.image, title: `Sanctuary Theme · ${th.name} (${th.mode})`, category: '05 · Sanctuary Themes', caption: th.description });
        }
        for (const f of [...PULPIT_FEATURES, ...PRIVACY_FEATURES, ...COMPANION_AUDIO_FEATURES]) {
            list.push({ src: f.image, title: f.title, category: f.eyebrow, caption: f.imageCaption });
            if (f.altView) {
                list.push({ src: f.altView.srcB, title: `${f.title} — ${f.altView.labelB}`, category: f.eyebrow, caption: f.altView.captionB });
            }
        }
        return list;
    }, [allDetailCards]);

    const openLightboxBySrc = useCallback(
        (src: string) => {
            const idx = galleryImages.findIndex((g) => g.src === src);
            setLightboxIndex(idx >= 0 ? idx : 0);
        },
        [galleryImages]
    );

    const closeLightbox = useCallback(() => setLightboxIndex(null), []);
    const nextLightbox = useCallback(
        () => setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % galleryImages.length)),
        [galleryImages.length]
    );
    const prevLightbox = useCallback(
        () => setLightboxIndex((prev) => (prev === null ? null : (prev - 1 + galleryImages.length) % galleryImages.length)),
        [galleryImages.length]
    );

    useEffect(() => {
        if (lightboxIndex === null) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') closeLightbox();
            else if (e.key === 'ArrowRight') nextLightbox();
            else if (e.key === 'ArrowLeft') prevLightbox();
        };
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = '';
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [lightboxIndex, closeLightbox, nextLightbox, prevLightbox]);

    useEffect(() => {
        const ids = NAV_SECTIONS.map((s) => s.id);
        const elements = ids
            .map((id) => document.getElementById(id))
            .filter((el): el is HTMLElement => el !== null);
        if (elements.length === 0) return;

        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
                if (visible.length > 0) {
                    setActiveSection(visible[0].target.id);
                }
            },
            { rootMargin: '-140px 0px -55% 0px', threshold: 0.05 }
        );

        elements.forEach((el) => observer.observe(el));
        return () => observer.disconnect();
    }, []);

    const scrollToSection = (id: string) => {
        setActiveSection(id);
        const el = document.getElementById(id);
        if (el) {
            const top = el.getBoundingClientRect().top + window.scrollY - 136;
            window.scrollTo({ top, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        }
    };

    const currentAtlasImage =
        activeAtlas.id === 'scale' && activeAtlas.altImage && scaleAltView === 'b'
            ? activeAtlas.altImage.srcB
            : activeAtlas.image;
    const currentAtlasAlt =
        activeAtlas.id === 'scale' && activeAtlas.altImage && scaleAltView === 'b'
            ? activeAtlas.altImage.altB
            : activeAtlas.alt;

    const fadeTransition = prefersReducedMotion ? { duration: 0.01 } : { duration: 0.20 };

    const renderEditorialBlock = (item: FeatureDetailCard, reversed: boolean) => {
        const mode = cardAltStates[item.id] || 'a';
        const shownSrc = item.altView && mode === 'b' ? item.altView.srcB : item.image;
        const shownAlt = item.altView && mode === 'b' ? item.altView.altB : item.imageAlt;
        const shownCap = item.altView && mode === 'b' ? item.altView.captionB : item.imageCaption;

        return (
            <motion.article
                key={item.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.32 }}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start py-12 border-t border-white/10 first:border-t-0 first:pt-0"
            >
                {/* Copy Column */}
                <div className={`lg:col-span-5 space-y-5 ${reversed ? 'lg:order-2' : 'lg:order-1'}`}>
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-primary">
                            {item.eyebrow}
                        </span>
                        {item.badge && (
                            <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-[#121216] border border-white/15 text-white/80 rounded">
                                {item.badge}
                            </span>
                        )}
                    </div>

                    <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
                        {item.title}
                    </h3>

                    <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                        {item.description}
                    </p>

                    <ul className="space-y-2.5 pt-2">
                        {item.highlights.map((h, i) => (
                            <li key={i} className="flex items-start gap-2.5 text-sm text-white/80 leading-snug">
                                <Check size={16} className="text-primary shrink-0 mt-0.5" aria-hidden="true" />
                                <span>{h}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                {/* Clean Uncropped Screenshot Column (Zero Bezels, Zero Glassmorphism) */}
                <figure className={`lg:col-span-7 ${reversed ? 'lg:order-1' : 'lg:order-2'}`}>
                    {item.altView && (
                        <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="inline-flex items-center border border-white/15 rounded overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => setCardAltStates((s) => ({ ...s, [item.id]: 'a' }))}
                                    className={`px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                                        mode === 'a'
                                            ? 'bg-primary text-[#121212]'
                                            : 'bg-[#0c0c0f] text-white/65 hover:text-white'
                                    }`}
                                >
                                    {item.altView.labelA}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCardAltStates((s) => ({ ...s, [item.id]: 'b' }))}
                                    className={`px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                                        mode === 'b'
                                            ? 'bg-primary text-[#121212]'
                                            : 'bg-[#0c0c0f] text-white/65 hover:text-white'
                                    }`}
                                >
                                    {item.altView.labelB}
                                </button>
                            </div>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={() => openLightboxBySrc(shownSrc)}
                        className={`group relative block w-full text-left bg-[#0c0c0f] border border-white/10 hover:border-primary/50 rounded-lg overflow-hidden transition-colors cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                            item.isPortrait ? 'max-w-[360px] mx-auto lg:mx-0' : ''
                        }`}
                        aria-label={`Inspect full-resolution screenshot: ${item.title}`}
                    >
                        <img
                            src={shownSrc}
                            alt={shownAlt}
                            loading="lazy"
                            className="w-full h-auto block"
                        />
                        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#050505]/90 border border-white/15 text-[11px] font-mono text-white/85 rounded opacity-90 group-hover:opacity-100 group-hover:border-primary/60 group-hover:text-primary transition-colors">
                            <Maximize2 size={12} aria-hidden="true" />
                            <span>Inspect</span>
                        </span>
                    </button>
                    <figcaption className="mt-3 text-xs text-white/45 font-mono">
                        {shownCap}
                    </figcaption>
                </figure>
            </motion.article>
        );
    };

    const activeLightboxItem = lightboxIndex !== null ? galleryImages[lightboxIndex] : null;

    return (
        <MarketingLayout>
            {/* Editorial Page Header */}
            <section className="pt-14 sm:pt-20 pb-12 border-b border-white/10 bg-[#050505]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="max-w-4xl space-y-6">
                        <div className="inline-flex items-center gap-2.5 text-xs font-mono uppercase tracking-widest text-primary">
                            <span>Parchments v{APP_VERSION}</span>
                            <span className="text-white/25" aria-hidden="true">/</span>
                            <span className="text-white/60">Complete Feature Directory</span>
                        </div>

                        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.06]">
                            Every tool for daily Bible study, sermon writing, and deep exegesis.
                        </h1>

                        <p className="text-base sm:text-lg text-white/65 max-w-3xl leading-relaxed">
                            Uncropped, live screenshots of every capability inside Parchments — from instant Scripture hover tooltips, [[double-bracket]] auto-quotes, synchronized parallel Bibles, Hebrew/Greek interlinear, and offline theological voice dictation to the 8-studio Scripture Atlas, 6 Sanctuary Themes, Sunday Pulpit Mode, and zero-server Air-Gap QR sharing. Click any screenshot to inspect it at full resolution.
                        </p>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/10">
                            <div>
                                <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">1,500+</div>
                                <div className="text-xs text-white/50 mt-0.5">Offline &amp; Licensed Bibles</div>
                            </div>
                            <div>
                                <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">446,917</div>
                                <div className="text-xs text-white/50 mt-0.5">Hebrew &amp; Greek Tokens</div>
                            </div>
                            <div>
                                <div className="text-2xl sm:text-3xl font-black text-white tabular-nums">500k+</div>
                                <div className="text-xs text-white/50 mt-0.5">TSK &amp; Atlas Cross-Refs</div>
                            </div>
                            <div>
                                <div className="text-2xl sm:text-3xl font-black text-primary tabular-nums">$0</div>
                                <div className="text-xs text-white/50 mt-0.5">Free &amp; Open Source (GPL v3)</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Sticky Editorial Category Jump Bar (Solid Dark, Zero Glassmorphism) */}
            <nav
                aria-label="Feature Categories"
                className="sticky top-16 sm:top-20 z-40 bg-[#050505] border-b border-white/10"
            >
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-2.5">
                        {NAV_SECTIONS.map((sec) => {
                            const Icon = sec.icon;
                            const isActive = activeSection === sec.id;
                            return (
                                <button
                                    key={sec.id}
                                    type="button"
                                    onClick={() => scrollToSection(sec.id)}
                                    className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded border transition-colors cursor-pointer touch-manipulation ${
                                        isActive
                                            ? 'bg-primary text-[#121212] border-primary'
                                            : 'bg-[#0c0c0f] text-white/65 border-white/10 hover:text-white hover:border-white/25'
                                    }`}
                                >
                                    <Icon size={14} aria-hidden="true" />
                                    <span className="font-mono text-[10px] opacity-70">{sec.num}</span>
                                    <span>{sec.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </nav>

            {/* ================================================================= */}
            {/* SECTION 01: LIVING SCRIPTURE EDITOR (CORE SIGNATURE WORKFLOW)     */}
            {/* ================================================================= */}
            <section id="editor" className="py-16 sm:py-24 border-b border-white/10 bg-[#050505]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="max-w-3xl space-y-3 mb-14">
                        <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
                            01 · Core Writing &amp; Scripture Intelligence
                        </div>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                            Living Scripture Editor: Tooltips, [[Auto-Quotes]] &amp; Tables
                        </h2>
                        <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                            Parchments is built around how pastors, scholars, and Bible students write every day. Auto-linked Scripture tooltips, [[double-bracket]] quote expansion, IDE Document Tabs, and lossless GFM Markdown tables keep your thoughts moving without ever breaking focus.
                        </p>
                    </div>

                    <div>
                        {EDITOR_FEATURES.map((item, idx) => renderEditorialBlock(item, idx % 2 === 1))}
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* SECTION 02: PARALLEL BIBLES & MULTI-VERSE SELECTION               */}
            {/* ================================================================= */}
            <section id="parallel" className="py-16 sm:py-24 border-b border-white/10 bg-[#070709]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="max-w-3xl space-y-3 mb-14">
                        <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
                            02 · Translation Comparison &amp; Bible Library
                        </div>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                            Parallel Bible Juggling &amp; Multi-Verse Selection
                        </h2>
                        <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                            Compare up to four translations side-by-side with synchronized scrolling—blending offline public-domain Bibles, original Greek and Hebrew texts, publisher-licensed YouVersion versions, and custom church imports—then cherry-pick exact verses straight into your study.
                        </p>
                    </div>

                    <div>
                        {PARALLEL_FEATURES.map((item, idx) => renderEditorialBlock(item, idx % 2 === 1))}
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* SECTION 03: ORIGINAL LANGUAGES, 500K TSK & CANONICAL SEARCH       */}
            {/* ================================================================= */}
            <section id="languages" className="py-16 sm:py-24 border-b border-white/10 bg-[#050505]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="max-w-3xl space-y-3 mb-14">
                        <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
                            03 · Original Languages, Cross-References &amp; Concordance
                        </div>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                            Seminary-Grade Exegesis &amp; Full-Canon Search
                        </h2>
                        <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                            Inspect 446,917 Hebrew and Greek interlinear tokens with Strong’s audio pronunciation, explore 500,000+ Treasury of Scripture Knowledge cross-references and commentaries, and run zero-truncation canonical “Group by Book” word studies completely offline.
                        </p>
                    </div>

                    <div>
                        {LANGUAGE_FEATURES.map((item, idx) => renderEditorialBlock(item, idx % 2 === 1))}
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* SECTION 04: SCRIPTURE ATLAS (INTERACTIVE 8-STUDIO EXPLORER)       */}
            {/* ================================================================= */}
            <section id="atlas" className="py-16 sm:py-24 border-b border-white/10 bg-[#070709]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
                    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                        <div className="space-y-3 max-w-3xl">
                            <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
                                04 · New in v{APP_VERSION} — Visual Bible Explorer
                            </div>
                            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                                Scripture Atlas: 8 Integrated Visual Studios
                            </h2>
                            <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                                Explore Scripture visually, geographically, architecturally, and chronologically — 100% offline with Unified Quick Search, Floating MiniNote Studio, and 1-click Insert into Note. Select any studio below to inspect it live.
                            </p>
                        </div>

                        <div className="flex items-center gap-2 text-xs font-mono text-white/50">
                            <Layers size={14} className="text-primary" aria-hidden="true" />
                            <span>8 Offline Studios · Zero API Keys Required</span>
                        </div>
                    </div>

                    <div
                        role="tablist"
                        aria-label="Scripture Atlas Studios"
                        className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2"
                    >
                        {ATLAS_STUDIOS.map((st, idx) => {
                            const selected = st.id === activeAtlas.id;
                            return (
                                <button
                                    key={st.id}
                                    role="tab"
                                    aria-selected={selected}
                                    type="button"
                                    onClick={() => {
                                        setActiveAtlasId(st.id);
                                        setScaleAltView('a');
                                    }}
                                    className={`px-3 py-2.5 text-left rounded border transition-colors cursor-pointer touch-manipulation ${
                                        selected
                                            ? 'bg-primary text-[#121212] border-primary'
                                            : 'bg-[#0c0c0f] text-white/70 border-white/10 hover:border-white/30 hover:text-white'
                                    }`}
                                >
                                    <div className={`text-[10px] font-mono ${selected ? 'text-black/65' : 'text-white/35'}`}>
                                        0{idx + 1}
                                    </div>
                                    <div className="text-xs font-bold truncate mt-0.5">{st.label}</div>
                                </button>
                            );
                        })}
                    </div>

                    <div className="bg-[#0a0a0d] border border-white/10 rounded-lg overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10 bg-[#0e0e12]">
                            <div className="flex flex-wrap items-center gap-3">
                                <span className="text-xs font-mono uppercase tracking-wider text-primary font-bold">
                                    {activeAtlas.label}
                                </span>
                                <span className="text-white/20" aria-hidden="true">·</span>
                                <span className="text-xs text-white/60">{activeAtlas.tag}</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                {activeAtlas.id === 'scale' && activeAtlas.altImage && (
                                    <div className="inline-flex items-center border border-white/15 rounded overflow-hidden mr-2">
                                        <button
                                            type="button"
                                            onClick={() => setScaleAltView('a')}
                                            className={`px-3 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                                                scaleAltView === 'a'
                                                    ? 'bg-primary text-[#121212]'
                                                    : 'bg-[#0a0a0d] text-white/65 hover:text-white'
                                            }`}
                                        >
                                            {activeAtlas.altImage.labelA}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setScaleAltView('b')}
                                            className={`px-3 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                                                scaleAltView === 'b'
                                                    ? 'bg-primary text-[#121212]'
                                                    : 'bg-[#0a0a0d] text-white/65 hover:text-white'
                                            }`}
                                        >
                                            {activeAtlas.altImage.labelB}
                                        </button>
                                    </div>
                                )}

                                <button
                                    type="button"
                                    onClick={() => openLightboxBySrc(currentAtlasImage)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-mono bg-[#141419] hover:bg-white/10 border border-white/15 text-white/80 hover:text-white rounded cursor-pointer transition-colors"
                                >
                                    <Maximize2 size={12} aria-hidden="true" />
                                    <span>Full Resolution</span>
                                </button>
                            </div>
                        </div>

                        <div className="bg-[#050507] border-b border-white/10">
                            <AnimatePresence mode="wait">
                                <motion.button
                                    key={currentAtlasImage}
                                    type="button"
                                    initial={{ opacity: 0.35 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0.35 }}
                                    transition={fadeTransition}
                                    onClick={() => openLightboxBySrc(currentAtlasImage)}
                                    className="block w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                                    aria-label={`Zoom into ${activeAtlas.label} screenshot`}
                                >
                                    <img
                                        src={currentAtlasImage}
                                        alt={currentAtlasAlt}
                                        className="w-full h-auto block"
                                    />
                                </motion.button>
                            </AnimatePresence>
                        </div>

                        <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
                            <div className="lg:col-span-6 space-y-4">
                                <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                                    {activeAtlas.headline}
                                </h3>
                                <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                                    {activeAtlas.summary}
                                </p>
                                <div className="flex flex-wrap gap-2 pt-1">
                                    {activeAtlas.metrics.map((m) => (
                                        <span
                                            key={m}
                                            className="px-2.5 py-1 text-xs font-mono bg-[#141419] border border-white/10 text-primary rounded"
                                        >
                                            {m}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <div className="lg:col-span-6 lg:border-l lg:border-white/10 lg:pl-8 space-y-3">
                                <div className="text-xs font-mono uppercase tracking-widest text-white/40">
                                    Key Capabilities
                                </div>
                                <ul className="space-y-2.5">
                                    {activeAtlas.bullets.map((b, idx) => (
                                        <li key={idx} className="flex items-start gap-2.5 text-sm text-white/80 leading-snug">
                                            <Check size={16} className="text-primary shrink-0 mt-0.5" aria-hidden="true" />
                                            <span>{b}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* SECTION 05: 6 SANCTUARY THEMES (LIVE SWATCH PREVIEWER)            */}
            {/* ================================================================= */}
            <section id="themes" className="py-16 sm:py-24 border-b border-white/10 bg-[#050505]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
                    <div className="max-w-3xl space-y-3">
                        <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
                            05 · App-Wide Visual Comfort
                        </div>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                            6 Sanctuary Themes, Tuned for Every Hour of Study
                        </h2>
                        <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                            Switch instantaneously from the TopBar or Settings across three daylight archival palettes and three nocturnal surfaces. Every sidebar, modal, Lectio workspace, Pulpit view, and Scripture Atlas studio adapts seamlessly. Click any swatch below to preview the real workspace.
                        </p>
                    </div>

                    <div
                        role="tablist"
                        aria-label="Parchments Sanctuary Themes"
                        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
                    >
                        {SANCTUARY_THEMES.map((theme) => {
                            const selected = theme.id === activeTheme.id;
                            return (
                                <button
                                    key={theme.id}
                                    role="tab"
                                    aria-selected={selected}
                                    type="button"
                                    onClick={() => setActiveThemeId(theme.id)}
                                    className={`p-3 rounded border text-left transition-colors cursor-pointer touch-manipulation ${
                                        selected
                                            ? 'bg-[#15151a] border-primary text-white'
                                            : 'bg-[#0b0b0e] border-white/10 text-white/65 hover:border-white/25 hover:text-white'
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2 mb-2">
                                        <span className="inline-flex items-center gap-1">
                                            <span
                                                className="w-4 h-4 rounded-sm border border-white/25"
                                                style={{ backgroundColor: theme.surfaceHex }}
                                                aria-hidden="true"
                                            />
                                            <span
                                                className="w-2.5 h-4 rounded-sm"
                                                style={{ backgroundColor: theme.accentHex }}
                                                aria-hidden="true"
                                            />
                                        </span>
                                        <span className="text-[10px] font-mono uppercase text-white/40">
                                            {theme.mode}
                                        </span>
                                    </div>
                                    <div className="text-xs font-bold leading-tight">{theme.name}</div>
                                </button>
                            );
                        })}
                    </div>

                    <div className="border border-white/10 rounded-lg overflow-hidden bg-[#0a0a0d]">
                        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0e0e12]">
                            <div className="flex items-center gap-3 text-xs">
                                <span
                                    className="w-3 h-3 rounded-sm border border-white/30"
                                    style={{ backgroundColor: activeTheme.surfaceHex }}
                                    aria-hidden="true"
                                />
                                <span className="font-bold text-white">{activeTheme.name}</span>
                                <span className="text-white/30 hidden sm:inline">—</span>
                                <span className="text-white/60 hidden sm:inline">{activeTheme.description}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => openLightboxBySrc(activeTheme.image)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono text-white/75 hover:text-primary border border-white/10 hover:border-primary/40 rounded cursor-pointer transition-colors"
                            >
                                <Maximize2 size={12} aria-hidden="true" />
                                <span>Inspect</span>
                            </button>
                        </div>

                        <AnimatePresence mode="wait">
                            <motion.button
                                key={activeTheme.id}
                                type="button"
                                initial={{ opacity: 0.45 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0.45 }}
                                transition={fadeTransition}
                                onClick={() => openLightboxBySrc(activeTheme.image)}
                                className="block w-full cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                                aria-label={`Inspect ${activeTheme.name} theme screenshot`}
                            >
                                <img
                                    src={activeTheme.image}
                                    alt={`Parchments full study workspace rendered in the ${activeTheme.name} theme.`}
                                    className="w-full h-auto block"
                                />
                            </motion.button>
                        </AnimatePresence>

                        <div className="px-4 py-3 text-xs text-white/55 sm:hidden border-t border-white/10">
                            {activeTheme.description}
                        </div>
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* SECTION 06: LECTIO DIVINA & SUNDAY PULPIT                         */}
            {/* ================================================================= */}
            <section id="pulpit" className="py-16 sm:py-24 border-b border-white/10 bg-[#070709]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="max-w-3xl space-y-3 mb-14">
                        <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
                            06 · From Morning Devotion to Sunday Morning
                        </div>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                            Lectio Divina &amp; Stage-Ready Pulpit Delivery
                        </h2>
                        <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                            Move seamlessly from quiet devotional contemplation during the week to a reliable, high-contrast preaching teleprompter on Sunday morning — with zero notifications, zero lag, and zero internet dependency.
                        </p>
                    </div>

                    <div>
                        {PULPIT_FEATURES.map((item, idx) => renderEditorialBlock(item, idx % 2 === 1))}
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* SECTION 07: OFFLINE DICTATION, SHARING, VAULT & MOBILE            */}
            {/* ================================================================= */}
            <section id="privacy" className="py-16 sm:py-24 border-b border-white/10 bg-[#050505]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="max-w-3xl space-y-3 mb-14">
                        <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
                            07 · Offline Dictation, Private Sharing, Vault &amp; Mobile
                        </div>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                            Hands-Free AI, Zero-Server Sharing &amp; Lifetime Ownership
                        </h2>
                        <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                            Dictate biblical names and Scripture references 100% offline with on-device Whisper AI, share privately over Air-Gap QR or local Wi-Fi, keep portable .md files forever on Desktop and Android, and publish cleanly to Word or PDF.
                        </p>
                    </div>

                    <div>
                        {PRIVACY_FEATURES.map((item, idx) => renderEditorialBlock(item, idx % 2 === 1))}
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* SECTION 08: MINI MODE, WATCH & STUDY STUDIO, DOCS & AUDIO BIBLE   */}
            {/* ================================================================= */}
            <section id="companion" className="py-16 sm:py-24 border-b border-white/10 bg-[#070709]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    <div className="max-w-3xl space-y-3 mb-14">
                        <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
                            08 · Mini Companion, Watch &amp; Study, Study Docs &amp; Neural Audio
                        </div>
                        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white">
                            Sermon Media Studio, Local Documents &amp; Offline Audio Bible
                        </h2>
                        <p className="text-sm sm:text-base text-white/65 leading-relaxed">
                            Built for watching live sermons, studying seminary PDFs and class slides, and listening to Scripture or proof-listening your own manuscript—100% locally inside one calm workspace.
                        </p>
                    </div>

                    <div>
                        {COMPANION_AUDIO_FEATURES.map((item, idx) => renderEditorialBlock(item, idx % 2 === 1))}
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* ARCHITECTURAL SPECIFICATION GRID                                  */}
            {/* ================================================================= */}
            <section className="py-16 sm:py-24 border-b border-white/10 bg-[#070709]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
                    <div className="max-w-2xl space-y-2">
                        <div className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
                            Technical Foundation
                        </div>
                        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                            Everything Under the Hood
                        </h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-white/10 border border-white/10 rounded-lg overflow-hidden">
                        {ARCHITECTURE_SPECS.map((spec) => {
                            const Icon = spec.icon;
                            return (
                                <div key={spec.title} className="bg-[#09090c] p-6 sm:p-7 space-y-3">
                                    <Icon size={20} className="text-primary" aria-hidden="true" />
                                    <h3 className="text-base font-bold text-white">{spec.title}</h3>
                                    <p className="text-sm text-white/60 leading-relaxed">{spec.detail}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* CLOSING EDITORIAL CALL TO ACTION                                  */}
            {/* ================================================================= */}
            <section className="py-20 sm:py-24 bg-[#050505]">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-7">
                    <div className="text-xs font-mono uppercase tracking-widest text-primary">
                        Ready in Seconds · Zero Account Required
                    </div>
                    <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                        Open Parchments v{APP_VERSION} Right Now
                    </h2>
                    <p className="text-base text-white/60 max-w-2xl mx-auto">
                        Launch the full offline workspace directly inside your browser, or download native desktop &amp; mobile installers for Windows, macOS Universal, Linux, and Android.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                        <a
                            href="/app"
                            className="min-h-[52px] px-7 py-3.5 bg-primary hover:bg-primary/90 text-[#121212] font-black text-sm rounded-lg inline-flex items-center gap-2.5 transition-colors"
                        >
                            <Sparkles size={18} aria-hidden="true" />
                            <span>Launch Web App</span>
                            <ArrowRight size={16} aria-hidden="true" />
                        </a>
                        <a
                            href="/#download"
                            className="min-h-[52px] px-7 py-3.5 bg-[#121216] hover:bg-white hover:text-[#121212] text-white border border-white/15 font-bold text-sm rounded-lg inline-flex items-center gap-2.5 transition-colors"
                        >
                            <Download size={18} aria-hidden="true" />
                            <span>Download Native App</span>
                        </a>
                        <a
                            href="/guide"
                            className="min-h-[52px] px-6 py-3.5 bg-transparent hover:bg-white/5 text-white/80 hover:text-white border border-white/10 font-semibold text-sm rounded-lg inline-flex items-center gap-2 transition-colors"
                        >
                            <BookOpen size={17} aria-hidden="true" />
                            <span>Read User Guide</span>
                        </a>
                    </div>
                </div>
            </section>

            {/* ================================================================= */}
            {/* FULL-RESOLUTION LIGHTBOX VIEWER (KEYBOARD ← / → / ESC)            */}
            {/* ================================================================= */}
            <AnimatePresence>
                {activeLightboxItem && lightboxIndex !== null && (
                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-label={activeLightboxItem.title}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.16 }}
                        onClick={closeLightbox}
                        className="fixed inset-0 z-[100] bg-black/95 flex flex-col justify-between p-4 sm:p-6"
                    >
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center justify-between gap-4 max-w-7xl w-full mx-auto pb-3 border-b border-white/10"
                        >
                            <div className="min-w-0">
                                <div className="text-[11px] font-mono uppercase tracking-wider text-primary truncate">
                                    {activeLightboxItem.category} · {lightboxIndex + 1} / {galleryImages.length}
                                </div>
                                <div className="text-sm sm:text-base font-bold text-white truncate">
                                    {activeLightboxItem.title}
                                </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={prevLightbox}
                                    className="p-2 bg-[#141418] hover:bg-white/15 border border-white/15 text-white rounded cursor-pointer"
                                    aria-label="Previous screenshot"
                                >
                                    <ChevronLeft size={18} />
                                </button>
                                <button
                                    type="button"
                                    onClick={nextLightbox}
                                    className="p-2 bg-[#141418] hover:bg-white/15 border border-white/15 text-white rounded cursor-pointer"
                                    aria-label="Next screenshot"
                                >
                                    <ChevronRight size={18} />
                                </button>
                                <button
                                    type="button"
                                    onClick={closeLightbox}
                                    className="p-2 bg-[#141418] hover:bg-primary hover:text-black border border-white/15 text-white rounded cursor-pointer transition-colors"
                                    aria-label="Close full-resolution preview"
                                >
                                    <X size={18} />
                                </button>
                            </div>
                        </div>

                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 flex items-center justify-center overflow-hidden py-4"
                        >
                            <img
                                src={activeLightboxItem.src}
                                alt={activeLightboxItem.title}
                                className="max-w-full max-h-[78vh] w-auto h-auto object-contain border border-white/15 rounded"
                            />
                        </div>

                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="max-w-4xl w-full mx-auto text-center text-xs sm:text-sm text-white/65 pt-2"
                        >
                            {activeLightboxItem.caption}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </MarketingLayout>
    );
};
