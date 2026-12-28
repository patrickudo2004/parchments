import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Bug, CheckCircle, ArrowLeft, GitCommit, ExternalLink, Download, Globe } from 'lucide-react';
import { MarketingLayout } from './MarketingLayout';
import { APP_VERSION } from '@/lib/version';

interface ReleaseItem {
    version: string;
    date: string;
    isLatest: boolean;
    description: string;
    features: string[];
    improvements: string[];
    fixes: string[];
}

const RELEASES: ReleaseItem[] = [
    {
        version: "v0.4.1",
        date: "December 28, 2026",
        isLatest: true,
        description: "Deep Editor Typing, Pagination & Lossless Export Reliability Release — resolving duplicate Undo/Redo history conflicts, adding true per-paragraph line & gap spacing, manual Page Breaks (Ctrl+Enter) synchronized across Editor/Print/PDF/DOCX/Markdown, subtle visual Page Guides (Page X of ~Y jump + offline A4 ↔ US Letter detection), in-note Find & Replace (Ctrl+F / Ctrl+H), lossless Markdown round-tripping, live-buffer exports, hardened Scripture parsing, and Atlas keyboard focus preservation.",
        features: [
            "Per-Paragraph Line & Gap Spacing: Adjust line height and paragraph spacing strictly on your selected paragraph(s) or heading(s) right from the toolbar (Default, 1.0–2.0, Tight–Wide), with 1-click Apply as default for global preferences. Preserved losslessly across Markdown (.md), HTML, PDF, Print, and native Word (.docx) spacing XML.",
            "Manual Page Breaks, Visual Page Guides & Click-to-Jump (A4 ↔ US Letter): Insert real page breaks (Ctrl+Enter, Insert → Page Break, or toolbar icon) that export identically to Word (<w:br w:type=\"page\"/>), PDF, Print (Ctrl+P), and Markdown. Subtle dashed Page 2, Page 3… overlay guides sit cleanly ON by default (toggleable anytime from the Status Bar, View menu, or Settings) alongside a live Page X of ~Y jump popover and privacy-safe first-launch A4 ↔ US Letter locale detection.",
            "In-Note Find & Replace (Ctrl+F / Ctrl+H): Floating match bar inside the editor with live match counter, Enter/Shift+Enter cycling, Match Case, Replace One, and Replace All without disrupting scroll or selection.",
            "Live Toolbar Active States & Normal (¶) Control: Uses TipTap useEditorState so Bold/Italic/Heading/List highlights update immediately on arrow-key navigation, surfaces Normal (¶), H1–H3, Spacing, and Find directly on 1440px laptop screens, switches serif rendering to bundled Merriweather, adds a 40vh bottom typewriter buffer, and downgrades Headings to Normal text on the first Backspace."
        ],
        improvements: [
            "Export Integrity & Readable Plain Text: All 5 exports (.docx, .pdf, .md, .html, .txt) now read the live editor buffer immediately so edits made before the 5-second auto-save timer are never dropped. Plain Text (.txt) preserves paragraphs, headings, lists, checkboxes, blockquotes, page breaks, and tab-separated tables instead of collapsing to a single line.",
            "Print, DOCX & PDF Layout Parity: Synced A4/US Letter paper sizes and 15mm margins across PDF and Word exports, added automatic dir=\"auto\" RTL support for Hebrew/Arabic, table borders with cantSplit rows, DOCX footer page numbers, and clean @media print hiding all app chrome and page-guide pills.",
            "Safe Paste Allowlist & Live Save Status: Keeps bold, italic, alignment, line-height, colors, and table widths when pasting from Word, Google Docs, or the web while stripping mso-* and font bloat. Added an honest UNSAVED CHANGES indicator and fixed Ctrl+S / toolbar Save to always use the live Note Title.",
            "Debounced Stats, Scroll Throttling & Pulpit Paginate Accuracy: Gated and debounced Yjs full-HTML mirroring on solo Browser DB notes to eliminate per-keystroke CRDT tombstone bloat, debounced word counts and scroll persistence, preserved marks during Text Case changes, and fixed Pulpit Mode Paginate steps (0.85 → 1.0 viewport height)."
        ],
        fixes: [
            "Fixed duplicate UndoRedo + Collaboration history engines fighting in Browser DB notes (passing undoRedo: false when Collaboration is active) — zero TipTap warnings and zero migration risk for existing notes.",
            "Fixed Tab / Shift+Tab inside tables (restoring cell-to-cell navigation instead of inserting 4 non-breaking spaces), code blocks (using regular ASCII spaces), and mid-sentence paragraphs (stopping Shift+Tab from deleting spaces between words).",
            "Fixed [[...]] double-bracket async quote races scrambling text typed immediately afterward and stealing focus, guarded editor.isDestroyed, escaped verse HTML, and eliminated redundant trailing blank paragraphs.",
            "Fixed lossless Local Folder .md round-tripping (preserving blank lines, empty headings, headings with <br>, task lists, block alignment, straight quotes via typographer: false, JSON frontmatter, and parchments-meta / audio-link comments) plus .html table/checklist sanitization.",
            "Fixed Scripture parser Roman numeral conversions (II Corinthians / III John), added word boundaries and case guards against lowercase English false positives (is 10:30, this 10:30), switched auto-linking to tr.addMark so bold/italic/color survive, scoped ; 7:4 continuations to the current paragraph, and fixed offset drift across <br> and atom chips.",
            "Fixed Scripture Atlas keyboard focus drop on Paul's 2nd Journey Stop 10/11 → 11/11 (Acts 18:22): advancing into the final stop now moves focus straight to Read Acts 18:22 instead of dropping focus onto Clear active route overlay, with aria-live stop announcements and matching guards in Lineages and Threads Reader."
        ]
    },
    {
        version: "v0.4.0",
        date: "December 15, 2026",
        isLatest: false,
        description: "Introducing Mini Companion Mode (Windows native unfocused opacity, Document Picture-in-Picture & sleep/wake persistence), Left-Panel Watch & Study Studio (4 interactive tabs: Times, Series playlists, Script transcripts/Whisper AI & spoken Verses detection across YouTube, Vimeo, HLS, SermonAudio, Apple Podcasts RSS & local files), Offline Multi-Format Study Docs & Presentation Slide Reader (PDF, EPUB, PPTX/ODP, DOCX, XLSX & images), Piper + Kokoro-82M Neural Audio Bible with 668-entry Biblical Pronunciation normalization, and Three-Tier Offline Theological Dictation AI (Whisper Tiny, Moonshine Base & Whisper Small Multilingual).",
        features: [
            "Mini Companion Mode (Ctrl+Shift+M): Compact distraction-free companion with Notes-First + Quick-Scripture Peek, Stacked Split, and Side-by-Side Split postures, Ctrl+J/Ctrl+L omnibar (Enter Peek · Shift+Enter Quote · Alt+Enter Park), 1-Click Sermon Starter, horizontally scrollable + Show All Auto-Collected Passages drawer with selective Atlas · <Passage> opening, Document Picture-in-Picture on web, 4-corner docking, Shade pill, and true Windows OS see-through unfocused opacity that persists reliably across sleep/wake cycles.",
            "Left-Panel Watch & Study Studio (Times · Series · Script · Verses) & Top ↔ Left Toggle: Stream YouTube VOD/Live/Playlists, Vimeo, HLS (.m3u8) church broadcasts, SermonAudio, Open Podcast RSS & Apple Podcasts, or offline local video/audio files beside your full editor and Bible Reader—or drag the 16:9 viewport above your note. Collapsing the sidebar keeps audio playing seamlessly in the background with a pulsing Activity Bar Radio indicator and live clock.",
            "Transcripts, Spoken Scripture Detection & Clickable Timestamps: Populate the Script tab via Desktop YouTube Captions fetch, Paste, .srt/.vtt/.txt import, or offline Whisper AI Transcribe, then use the Verses tab to auto-detect spoken passages across transcripts for 1-click Open in Bible, Open in Scripture Atlas, or Insert into Note alongside Alt+T clickable ⏱ MM:SS chips.",
            "Offline Study Docs, E-Books & Presentation Slide Reader: Drag-and-drop PDF (with Night Reading Filter), EPUB/FB2 books, PPTX/ODP slides (with speaker notes & 1-click Import Full Deck), DOCX/ODT/RTF documents, XLSX/CSV tables, and diagrams side-by-side with tab-switch persistence, Desktop file auto-resume, and clickable 📄 p. X / 📖 Ch. X / 🎞 Slide X citation chips.",
            "Offline Neural Audio Bible & Gapless Sermon Proof-Listening (Piper + Kokoro-82M): Listen to any Bible translation or your own sermon manuscripts using Tier 1 OS voices, Tier 2A Piper Fast Offline Neural (~60 MB/voice at 3–5× real-time), or Tier 2B Kokoro-82M Studio Neural (88 MB q8 / 156 MB fp16) with PCM Clarity Guard, priority instant start, Scroll-Yield karaoke tracking, A–B memorization loop, sleep timer, 668-entry Biblical Pronunciation Dictionary, liturgical Selah pause control, and distinct 2-voice Scripture quote narration.",
            "Three-Tier Offline Dictation AI & Uncapped Voice Notes Studio: Choose between Bundled Whisper Tiny.en (0 MB), Fast Moonshine Base q8 (~64 MB, 25× real-time), and Global Accents Studio Whisper Small Multilingual q4 (~288 MB) paired with Adaptive VAD natural-pause segmentation (eliminating 30-second cutoffs) and Theological Speech Normalization."
        ],
        improvements: [
            "Removed global COOP/COEP response isolation headers in favor of safe multi-threaded ONNX WASM fallback so third-party YouTube, Vimeo, SermonAudio, and podcast players embed reliably across Desktop and Web.",
            "Added a unified one-time startup offline resource check prompt allowing new users to download recommended voice/dictation models cleanly on first launch.",
            "Unified the Explorer Local Folder Picker inside NoFolderStorageModal with live note recovery and synced all desktop/web guides with 8+ new feature screenshots."
        ],
        fixes: [
            "Fixed Mini Mode reverberating to desktop/transparent state after OS sleep/wake cycles and eliminated the stale ActivityBar horizontal drag offset (+48px) inside Left Panel resizing.",
            "Fixed Kokoro ONNX audio distortion on CPU/GPU execution providers via explicit multi-threaded WASM + PCM Clarity Guard, priority active-verse synthesis queuing, and biblical proper-noun phonetic normalizers (Zechariah, Melchizedek, Job, etc.).",
            "Fixed YouTube iframe Origin/Error 150/152/153 playback blockers, Frontmatter [object Object] metadata leakage, and spoken citation normalization (e.g., 'Zechariah chapter 2 verse 5' → Zechariah 2:5)."
        ]
    },
    {
        version: "v0.3.0",
        date: "December 6, 2026",
        isLatest: false,
        description: "Introducing Scripture Atlas — an 8-studio offline-first Visual Bible Explorer (Cross-Reference Halo, Arc & Canon Wall, 2D Natural Earth + OpenFreeMap Bible Map with 30 Journeys/6 Empires/26 Battles, 14/14 Illustrated Architectural Scale Cutaways & Currency Converter, Interactive Patriarch Lifespans with Fatherhood Markers & Timeline Scrubber, Master BC–AD Calendar & Study Vault), plus 6 App-Wide Sanctuary Themes, TipTap Markdown Tables, and Lectio Left/Right Swap & Floating Notes.",
        features: [
            "Scripture Atlas Cross-Reference Studios (Halo Ring, Linear Arc, Canonical Wall & Threads Reader): Explore 310,231 weighted biblical cross-reference links at 60 FPS across Protestant, Tanakh, and Septuagint (LXX) canon orderings with OT↔NT filtering and a side-by-side Threads Reader.",
            "2D Topographic Bible Map + Zero-Key Live Vector Underlay: Pan and zoom an offline Natural Earth 50m Biblical World map with an optional zero-API-key OpenFreeMap (MapLibre GL) live topographic underlay, 30 whole-Bible journeys, 6 ancient empires, 12 Tribes & Cities of Refuge, and 26 biblical battles.",
            "Orthographic Biblical Scale Studio (14/14 Illustrated Cutaways) & Treasury Converter: Compare all 14 architectural and prophetic structures (Noah's Ark, Wilderness Tabernacle, Ark of the Covenant, Solomon's/Herod's/Ezekiel's Temples, Ezekiel's Healing River, New Jerusalem, Daniel's Statue, Aaron's Garments, Armor of God, Goliath & Og, Nebuchadnezzar's Image & Haman's Gallows, and Zechariah's Flying Scroll) with numbered callouts, plus a live biblical Weights, Measures & Currency converter.",
            "Interactive Patriarch Lifespans, Complete Genealogies & Synchronized Kings/Prophets: Overlapping bars from Adam to Joseph display fatherhood age markers alongside an interactive timeline scrubber that shows every living patriarch's age simultaneously across the Flood and centuries—plus clickable lineages, High Priesthood, Judges, Herods, and synchronized Judah/Israel Kings & Prophets.",
            "Master BC–AD Timeline, Live Hebrew/Greek Calendar & Study Vault: Explore a 30-day Hebrew & Greek calendar grid, 7 Feasts & 5 Offerings, deep Covenants, Temple Instruments, Metals & Gems, full-phrase Hebrew/Greek pronunciation audio, curated Met Museum / Wikimedia artifact photography, Unified Quick Search, and a draggable/resizable Floating MiniNote Studio.",
            "6 App-Wide Sanctuary Themes & TipTap Resizable Tables: Switch across Linen Parchment, Crisp Paper, Warm Sepia, Cosmic Navy, Midnight Charcoal, and True Black (OLED) from the TopBar or Settings, and build structured sermon tables with lossless GFM Markdown (.md) round-trip persistence."
        ],
        improvements: [
            "Added Left/Right pane swapping (Note Left / Note Right) and a Floating Quick Note overlay inside Lectio Mode so you can jot or browse any note without disturbing your docked devotional journal.",
            "Added Escape-key dismissal to Mini Bible and Strong's modals, wired MenuBar Tools → Word Count and File → New Folder storage guards, and updated the TopBar logo to return smoothly to Home without reloading.",
            "Upgraded Strong's audio service with generation tracking, object-URL cleanup, watchdog cleanup, and full-phrase pronunciation support."
        ],
        fixes: [
            "Fixed a critical TipTap 3.35 destroyed-editor lifecycle crash in ShareNoteModal when launching Lectio Mode while any note was open, and hardened all activeEditor consumers across sync, sidebars, menus, and toolbars.",
            "Hoisted EditorToolbar button components to module scope to prevent React DOM remounting and click-detachment races during rapid typing.",
            "Replaced third-party CARTO basemap tiles requiring an API key with zero-key OpenFreeMap vector styles and added numbered callout legends across all 14 Scale cutaways."
        ]
    },
    {
        version: "v0.2.24",
        date: "December 2, 2026",
        isLatest: false,
        description: "True STEPBible Hebrew & Greek Interlinear with Zero-Bloat Strong's Audio Pronunciation and Clickable Root Cross-References, plus 100% In-App, Zero-Third-Party Note Sharing across Mobile, Tablet, and Desktop (Instant Offline Air-Gap QR, AES-256-GCM .parchment Bundles, Hardened Live Wi-Fi Co-Edit & Browser Follow, Pre-Sync Backups, and 1-Tap Universal Share & Receive).",
        features: [
            "True STEPBible Hebrew & Greek Interlinear (TAHOT & TAGNT, CC BY 4.0): All 66 books (446,917 Unicode-NFC normalized tokens) render authentic inflected Hebrew and polytonic Greek surface forms with transliterations, contextual English glosses, decoded morphology badges, and an optional Hebrew Right-to-Left reading toggle with clear reading-direction hints.",
            "Zero-Bloat Strong's Pronunciation Audio & Seminary Erasmian Phonology: Tap the Listen button on any of the 14,289 Strong's Hebrew and Greek entries to hear natural spoken pronunciation with 0 MB extra app bloat—calibrated across every single entry to eliminate TTS syllable-spelling glitches.",
            "Clickable Strong's Root Cross-References & Back/Forward History: Every Strong's ID inside definitions, derivations, and KJV usage is now a clickable interactive pill with breadcrumb trail, Back/Forward navigation buttons (Alt+Left / Alt+Right), Copy, Insert into Note, and Pin to Research.",
            "100% In-App Offline Air-Gap QR & Encrypted .parchment Bundles: Share complete formatted notes between phones, tablets, laptops, and web with zero Wi-Fi, zero internet, and zero third-party servers—supporting single & animated multi-frame QR streams, Copy Offline Code, and optional AES-256-GCM passphrase encryption with XSS sanitization.",
            "Hardened Live Local Wi-Fi Co-Edit, Browser Follow & Pre-Sync Backups: Desktop hosts now run a dual HTTP + WebSocket local sync server with loopback-only host secrets, constant-time token checks, per-peer Kick controls, automatic pre-session backups with 1-click Restore Backup, a built-in LAN Browser Live Reader for iPad/Safari followers, and repaired Presentation Follower hydration.",
            "Universal 1-Tap Share & Receive Everywhere (Mobile, Tablet & Desktop): Added a dedicated Share tab in the Mobile bottom bar, an always-visible Share / Receive pill in the Desktop & Tablet top bar, a Receive / Share card on the Home screen, a 1-tap Receive Shared Note pill on the Welcome screen, and a smart No-Note dialog that puts Receive first with a searchable quick note picker right underneath."
        ],
        improvements: [
            "Unified classical polytonic Greek & Hebrew serif font stacks (SBL Greek, Gentium Plus, Palatino Linotype, SBL Hebrew) with Unicode bidi isolation so Hebrew/Greek lemmas and accents render crisply without detached diacritics or inverted punctuation.",
            "Seeded the STEPBible Strong's lexicon in parallel with KJV initialization and added on-demand cold-start hydration so Strong's lookups work immediately even on a brand-new browser's first launch.",
            "Portal-mounted all Share, Join, and Air-Gap modals to document.body (z-[200]) and added live editor HTML capture before autosave debounce so the very latest keystrokes are always shared."
        ],
        fixes: [
            "Fixed MobileNav [+] sheet backdrop z-index so the bottom navigation bar (Share, Files, Bible, and the rotated × close button) stays directly tappable even while the actions sheet is open.",
            "Fixed Presentation Follower mode previously rendering blank on join, eliminated false green 'Connected!' banners and orphan notes on dead or denied servers, stopped reconnect storms on 4401/4403/4408/4429 close codes, and fixed sidebar sharing leaking an unrelated open note.",
            "Fixed Strong's and Research 'Insert into Note' to HTML-escape special characters, use a non-HTTPS clipboard fallback, and honestly fall back to clipboard copy when viewing a read-only Presentation Follower note.",
            "Fixed Local Folder live sync saving raw HTML into .md files on disk by converting cleanly through MarkdownService while preserving frontmatter."
        ]
    },
    {
        version: "v0.2.23",
        date: "November 30, 2026",
        isLatest: false,
        description: "YouVersion Platform Online Licensed Bibles (NIV, NASB 2020, AMP & 1,400+ global languages), Universal Copyright Compliance Footers across both Online Licensed and Offline Library translations, Universal Church Bible XML Importer (Zefania, OSIS, Beblia & OpenSong .xml / .zip), Hybrid Online + Offline Parallel Mode, Bulletproof Pulpit & Tooltip Offline Fallback, and Two-Tier Bible Library Management in Settings.",
        features: [
            "YouVersion Platform Online Licensed Bibles (NIV, NASB 2020, AMP + 1,400+ Languages): Stream modern publisher-licensed translations immediately out of the box via a secure server-side proxy using 0 MB local storage. Strict RAM-only session caching ensures full publisher compliance — licensed verses are never written to IndexedDB or disk.",
            "Universal Bible XML Importer (Zefania, OSIS, Beblia & OpenSong): Import standard church-software .xml, .osis, or zipped .zip Bible files directly into your private AES-256 encrypted offline library. Automatically extracts title, abbreviation, language, and copyright headers, strips footnotes/captions cleanly, and supports both container and milestone OSIS verse tags.",
            "Universal Copyright Footers (Online & Offline): Every chapter in Bible Reader, Mini Bible, Parallel Mode, and Lectio Mode now renders a crisp, respectful attribution footer — displaying official publisher copyright notices, publisher links, and 'Provided via YouVersion' credits for licensed translations alongside clean Public Domain / CC0 notices for KJV, BSB, WEB, TR, WLC, and LXX.",
            "Two-Tier Bible Library in Settings: Dedicated 'Online Licensed Translations (YouVersion)' section with 1-tap Enable/Hide cards (NIV, NASB 2020, AMP, NIVUK, NASB 1995, NIrV, TPT) plus a searchable multi-language directory covering 1,400+ translations, clearly distinguished from your '100% Local & Encrypted' Offline Library.",
            "Hybrid Online + Offline Parallel Mode: Compare an online licensed translation like NIV side-by-side with offline KJV, BSB, or original-language Greek/Hebrew columns in a single synchronized view.",
            "Pastoral-Safe Pulpit Mode & Note Tooltip Fallback: Hover tooltips, [[John 3:16]] quick-quotes, TSK cross-references, and Pulpit Lectern quick-lookup stream NIV/NASB/AMP with a subtle 1-line attribution footer, and automatically fall back to your local offline Bible within 2.5 seconds if church Wi-Fi drops mid-sermon."
        ],
        improvements: [
            "Grouped Bible version switchers across Bible Reader, Mini Bible, Lectio Mode, Pulpit Mode, and Settings into clear 'Offline Library' and 'Online Licensed (YouVersion)' sections with subtle sky-blue ☁ Online badges.",
            "Added calm offline status cards with 1-click 'Switch to Offline' and 'Retry' controls when reading online translations without internet connectivity.",
            "Resolved clean human abbreviations (NIV, NASB, AMP) everywhere across multi-verse pins, quotes, clipboard copies, cross-references, and Command Palette results."
        ],
        fixes: [
            "Updated Vercel SPA routing rules to cleanly preserve /api/* serverless endpoints alongside client-side routes.",
            "Ensured Lectio Mode PiP context drawer, TSK previews, and [[...]] quote expansion support both encrypted local Bibles and streamed YouVersion translations seamlessly."
        ]
    },
    {
        version: "v0.2.22",
        date: "November 30, 2026",
        isLatest: false,
        description: "Lectio Mode Deep-Study Overhaul, Unified Multi-Verse Selection & Pinning across all modes, IDE/Obsidian-style Document Tabs synced with Pulpit Mode's Sunday Deck, Safe Lectio Plan Deletion (preserving written journal notes by default), Morning Calendar & WhatsApp Schedule exports, and 1-Click Berean Standard Bible (BSB) discoverability.",
        features: [
            "IDE / Obsidian-Style Document Tabs & Pulpit Sunday Deck Sync: Keep multiple notes open side-by-side in a sleek 36px workspace tab bar (drag-to-reorder, pin tabs, middle-click close, context menu, per-tab scroll restoration, Alt+W / Alt+[ / Alt+] shortcuts, plus a touch-friendly bottom sheet on mobile) that automatically populates Pulpit Mode's #1–#4 Sunday Deck.",
            "Lectio Mode Deep-Study Overhaul: Added Mini Bible (Alt+B) directly above Lectio Mode for instant scripture lookup without leaving your reading plan, Hebrew/Greek Interlinear word chips with inline Strong's definitions, live decrypted TSK cross-reference verse previews, and customizable Bible text sizing (A-/A+).",
            "Unified Multi-Verse Selection & Pinning (Desktop + Touch): Select contiguous ranges with Shift+Click, cherry-pick non-contiguous verses with Ctrl/Cmd+Click (formatted cleanly like John 3:3, 5, 16–17), or tap '+ Select More' and '+1v' on touch screens across Bible Reader (Study & Paragraph Flow), Mini Bible, and Lectio Mode.",
            "Safe Lectio Plan Deletion Modal: Deleting a reading plan now keeps all written Lectio journal notes safe in your workspace by default, with an explicit opt-in option to move linked journals into 30-day Trash recovery instead of hard deletion.",
            "Church & WhatsApp Schedule Export + Morning Calendar Reminders: Export .ics reading plans with customizable morning reminder times (default 7:00 AM local) and copy formatted day-by-day church/WhatsApp reading schedules in one click.",
            "Featured Berean Standard Bible (BSB) 1-Click Offline Card: Highlighted modern, clear English BSB translation directly in Settings and added quick translation discovery links inside the Bible Reader."
        ],
        improvements: [
            "Upgraded Smart Paste Lectio parser using the canonical scripture engine to support multiple comma/semicolon passages per day, singular 'Psalm' normalization, and multi-word books like 'Song of Solomon'.",
            "Mounted Lectio Calendar/History, Share, Delete, and Confirmation modals above active study sessions (z-index 170–190) and wired jump-to-any-day navigation directly from Plan History.",
            "Made Research Pin card actions and Lectio mobile tools fully touch-friendly (≥36–44px targets, 0px horizontal overflow at 360px)."
        ],
        fixes: [
            "Fixed curated, topical, and Smart Paste Lectio plans displaying an empty scripture pane in both Zen Scroll and Page-by-Page views.",
            "Fixed Lectio verse pinning overwriting unsaved typing in the active journal editor by reading live editor state before inserting.",
            "Fixed .ics calendar export repeating the final chapter indefinitely on bounded tracks, fixed missing book/chapter/verse metadata on single-verse Parallel pins, and fixed literal markdown/outdated fallback URLs in Lectio dialogs."
        ]
    },
    {
        version: "v0.2.21",
        date: "November 26, 2026",
        isLatest: false,
        description: "Editorial studio refinement release: Scriptures Cited outline index, Obsidian-calibrated editor typography & upgraded toolbar (H3, Checklists, Indent/Outdent, Colors), smooth Tab/Shift-Tab nested outlining, desktop & touch drag-and-drop file management, 1-tap Pulpit Mode touch fix, clutter-free Bible Reader with customizable text sizing, 1,500+ online free Bible translations via HelloAO plus repaired USFM/.zip/GitHub JSON import, and Option A Delete Protection with a 30-day Trash safety net.",
        features: [
            "Scriptures Cited Outline Section: Two stacked collapsible Outline panels (Headings + Scriptures Cited) automatically index every scripture reference in your note with occurrence badges, click-to-jump cycling, direct Open-in-Bible actions, and 1-click Copy Scripture List.",
            "1,500+ Online Free Bible Translations (HelloAO) & Repaired Custom Import: Search and download over 1,500 free & open-license Bibles directly in Settings for 100% offline AES-GCM encrypted reading, or import eBible.org USFM .zip archives, multi-select .usfm/.sfm books, and GitHub JSON files (thiagobodruk/bible, Scrollmapper, HelloAO).",
            "Option A Delete Protection & 30-Day Trash Safety Net: Deleting files or folders now displays exact blast-radius counts and child previews, clarifies local disk vs. browser storage impact, defaults to safe 30-day Move to Trash with 1-click Restore, and guards permanent deletion of non-empty folders with exact folder-name confirmation.",
            "Desktop & Touch Drag-and-Drop File Organization: Drag notes and folders directly into folders or back to root with gold drop highlights, 550ms hover-to-expand, cycle guards, and dedicated touch drag handles that preserve smooth vertical scrolling.",
            "Customizable Bible Reading Text Size (12px–24px): Adjust Bible Reader and Mini Bible text size dynamically from both the collapsible Bible Tools tray (A-/A+) and Settings, with proportional chapter headings."
        ],
        improvements: [
            "Obsidian-Calibrated Typography & Upgraded Editor Toolbar: Balanced note title and H1/H2/H3 proportions for long sermon titles, added H3, interactive Checklists, Indent/Outdent, Highlight & Text Color swatches, and Horizontal Rule, and removed the duplicate mobile Pulpit toolbar button.",
            "Smooth Outlining & Typing Mechanics: Bound Tab and Shift+Tab for nested lists (with cascading 1. → a. → i. and • → ◦ → ▪ markers) and prose indentation, wired the Markdown Support toggle, and stabilized auto-save timing to prevent stale-title overwrites or cursor jumps.",
            "Unobstructed Bible Reader & Mini Bible Header: Replaced the crowded icon strip with a sleek collapsible Tools tray so long book titles like 1 Thessalonians 5 and Song of Solomon 8 stay crisp and readable on narrow panes and 360px phones."
        ],
        fixes: [
            "Fixed Pulpit Mode touch collision so tapping a scripture reference on tablets and phones opens the full-screen Pulpit Scripture Modal directly without a competing hover tooltip (while preserving mouse hover and standard editor tooltip behavior).",
            "Fixed USFM Bible parser truncating verses at inline tags (\\wj Words of Jesus, \\nd Divine Name, \\add) or poetry newlines (\\q1/\\q2), stripped footnotes/cross-references cleanly, stripped UTF-8 BOMs from GitHub JSON files, and fixed Preferred Version dropdown case mismatch.",
            "Fixed Browser DB folder deletion leaving orphaned subfolders and added missing Move/Share modals in mobile FilesSidebar."
        ]
    },
    {
        version: "v0.2.20",
        date: "November 17, 2026",
        isLatest: false,
        description: "Full Android mobile studio overhaul, persistent phone local folder storage with Scoped Storage fallback, Desktop ↔ Android Wi-Fi & QR live sync, Markdown image asset persistence (.assets/images/), offline Theological Speech Engine upgrades, and interactive showcase video tour.",
        features: [
            "Persistent Android Phone Local Folders: Native Capacitor folder storage persists cleanly across Android restarts with automatic Directory.Documents → Directory.External fallback on Android Scoped Storage EACCES restrictions.",
            "Android ↔ Desktop Live Wi-Fi & QR Collaboration: Auto-initialized E2EE sync identity on startup, enabled mixed-content ws:// LAN transport in Capacitor WebView, added copyable ws:// manual host address & 6-digit PIN guidance, and isolated joined notes into clean Shared Note rooms.",
            "Markdown Image & Study Diagram Persistence: Paste, drag, or upload images stored in .assets/images/<uuid>.ext in Local Folder mode (with IndexedDB base64 fallback) and hydrated automatically upon reopening.",
            "Theological Speech Normalizer: On-device Whisper AI transcription accurately resolves biblical terms (Melchizedek, propitiation, Habakkuk, Thessalonians) and spoken citations ('John chapter 3 verse 16' → John 3:16).",
            "Website Guided Product Tour: Added interactive 30-second widescreen product video showcase with chapter jump controls to the landing page and user guide."
        ],
        improvements: [
            "360px Mobile Studio Ergonomics: Two-row responsive BibleReader header (eliminating truncated book controls), two-row Pulpit Mode prompter header, pinned formatting advanced toggle, and stacked Settings storage cards.",
            "Expanded Mobile + Tools Sheet: One-tap access on phones to Voice Studio, TSK References, Strong's Lexicon, Commentary, Dictionary, Pinned Research, Dark/Light Theme toggle, and Collaborate / Sync.",
            "Android CI Pipeline Hardening: Added Google Maven Central mirror and retry flags in Gradle release workflow.",
            "Production Website Modernization: Removed outdated Beta labels across navigation and README, fixed subpage navigation links, fixed raw LaTeX rendering on /accessibility, and added media blob playback authorization to Vercel CSP."
        ],
        fixes: [
            "Fixed Android phone local folder reverting to sandboxed browser database mode on app restart.",
            "Fixed Share Note visibility on fresh Android installs, html5-qrcode camera unmount crashes when switching to manual entry, and Local Folder Yjs host broadcasting.",
            "Fixed VoiceNotePlayer AbortError promise rejections on unmount and deferred VoiceRecorder dismissal until microphone permission alerts close.",
            "Fixed mobile header overlap, BibleReader header clipping at 360px, and horizontal overflow on legal/guide pages."
        ]
    },
    {
        version: "v0.2.19",
        date: "November 10, 2026",
        isLatest: false,
        description: "100% air-gapped offline AI & semantic architecture: pre-bundled Whisper speech recognition models, MiniLM neural semantic search models, self-hosted Inter & Merriweather typography, and nested subfolder voice note fixes.",
        features: [
            "100% Pre-Bundled Offline AI Models: Embedded Whisper Tiny/Base speech recognition weights and MiniLM neural semantic embeddings directly into application builds for zero-download air-gapped use.",
            "Self-Hosted Typography Suite: Bundled Inter and Merriweather font weights directly inside the workspace with zero Google Fonts network dependency."
        ],
        improvements: [
            "Hardened offline Web Worker initialization with English-only Whisper parameter guards and single-threaded WASM scheduling.",
            "Verified 100% network air-gap compliance for voice dictation and semantic search."
        ],
        fixes: [
            "Fixed Voice Note creation and audio file resolution inside nested subfolders in Local Folder mode."
        ]
    },
    {
        version: "v0.2.18",
        date: "October 30, 2026",
        isLatest: false,
        description: "Desktop cross-platform audio & speech remediation: bundled all 4 ONNX Runtime WASM binaries (JSEP & WASM SIMD threaded) directly into the app bundle, expanded desktop Content Security Policy to authorize blob media playback, mapped native file audio MIME types, and integrated macOS microphone hardware entitlements.",
        features: [
            "Local ONNX Runtime WASM Bundling: Bundled all 4 essential WebAssembly binaries (`ort-wasm-simd-threaded.jsep.wasm`, `ort-wasm-simd-threaded.wasm`, `.mjs`) directly into `/dist/ort/`, eliminating 404 HTML fallback compile errors during desktop offline AI inference.",
            "Desktop CSP Media Playback Authorization: Added explicit `media-src 'self' blob: data: asset: tauri: http: https:;` to desktop Content Security Policy, allowing WebView2 audio players to load and play recorded audio blob streams without CSP rejection.",
            "Automatic Native Audio MIME Mapping: `FileSystemService` now infers and attaches accurate audio MIME types (`audio/webm`, `audio/mp4`, `audio/wav`, `audio/ogg`) when reading audio notes in Tauri desktop mode.",
            "macOS Hardware Microphone Entitlements: Added `Info.plist` with `NSMicrophoneUsageDescription` and `Entitlements.plist` with `com.apple.security.device.audio-input` for macOS desktop builds.",
            "Seamless Dual-Engine Speech Fallback: Both inline dictation and audio notes leverage cloud speech when online for sub-millisecond response, automatically and silently falling back to on-device Whisper when offline or when cloud services fail."
        ],
        improvements: [
            "Clean ISO Timestamps: Local voice notes use clean, cross-platform ISO timestamps safe from invalid filesystem characters.",
            "Zero Rollup Memory Pressure: Build pipeline copies large WASM assets post-bundle without memory spikes or virtual allocation failures."
        ],
        fixes: [
            "Fixed audio notes and player failing to record or play back on desktop builds.",
            "Fixed ONNX runtime WebAssembly compilation crash in desktop Web Workers."
        ]
    },
    {
        version: "v0.2.17",
        date: "October 30, 2026",
        isLatest: false,
        description: "100% offline inline voice dictation powered by on-device Whisper WebAssembly/WebGPU, deterministic audio note recording resilience, corrupt media guards, and root-level editor crash protection.",
        features: [
            "100% Offline Inline Dictation: Replaced Chromium cloud Web Speech API with on-device Web Audio PCM streaming directly to Whisper AI in WebAssembly/WebGPU, enabling seamless offline voice dictation without network requests or 'service unreachable' errors.",
            "Voice Activity Detection (VAD): Integrated real-time RMS energy analysis (0.008 threshold) to filter ambient silence and prevent hallucinated transcriptions.",
            "Deterministic Audio Note Recording: Replaced asynchronous timer races with an explicit Promise that awaits MediaRecorder onstop completion, ensuring all audio chunks are fully encoded before note creation.",
            "Corrupt 0-Byte Audio Guard: Automatically detects and alerts on zero-byte or malformed audio recordings, preventing blank or unplayable files from being saved.",
            "Editor Error Boundary Protection: Isolated the rich text editor within a dedicated error boundary to prevent media or codec failures from ever causing a blank screen, complete with a 1-click recovery button.",
            "Local Voice Note Sequencing: Synchronized disk folder indexing prior to opening new voice notes, ensuring audio players reliably locate sibling audio files in Local Folder mode."
        ],
        improvements: [
            "Optimistic Microphone Pulse: Immediate visual feedback on the editor toolbar microphone button while background audio streams initialize.",
            "Resilient Voice Note Player: Graceful fallback UI with an instant 'Copy Transcript' action whenever audio decoding encounters system codec issues."
        ],
        fixes: [
            "Fixed 'Speech service offline or unreachable' error when dictating without an active internet connection or in desktop WebView2.",
            "Fixed application freeze and white-screen crash when stopping audio note recordings."
        ]
    },
    {
        version: "v0.2.16",
        date: "October 28, 2026",
        isLatest: false,
        description: "Critical performance and stability update eliminating progressive application freezes: non-blocking deferred AI semantic indexing, stabilized BibleReader live query (preventing perpetual verse decryption loops), optimized local folder background polling, and refined collaborative sync observers.",
        features: [
            "Non-Blocking Deferred AI Semantic Indexing: Vector embeddings are now deferred to idle periods (via requestIdleCallback) with 10s debounce and only when semantic search has been accessed, completely eliminating main-thread lockups during active note typing.",
            "Stabilized BibleReader Live Queries: Memoized active version keys in the Dexie live query, halting the continuous background re-query and AES-GCM verse decryption loop.",
            "Lightweight Local Folder Polling: Background 10-second polling now utilizes in-memory file maps, eliminating repeated full-text disk reads of existing notes.",
            "Refined Workspace Collaboration Observers: Isolated space sync listeners to note IDs, preventing listener teardown and timer churn on local content updates."
        ],
        improvements: [
            "Drastically Reduced CPU & Memory Pressure: Lowered background idle CPU usage to near zero and eliminated V8 garbage collection stutter.",
            "Instantaneous Typing Response: Note typing and auto-saving now run with sub-millisecond dispatch times across desktop and mobile."
        ],
        fixes: [
            "Fixed application freezing and unresponsive UI after sustained writing or reading sessions.",
            "Eliminated recurring disk read flooding on connected local folders.",
            "Resolved perpetual verse decryption loop on mounted Bible readers."
        ]
    },
    {
        version: "v0.2.15",
        date: "October 27, 2026",
        isLatest: false,
        description: "In-app 30-item search history with parameter preservation and 1-click replay, generalized canonical concordance density visualization, live interactive scripture popover playground, sequential interlinear syntax alignment across Hebrew and Greek, full Faith sermon manuscript in Pulpit Mode, and automated single-source-of-truth version synchronization across Web, Desktop, and Mobile.",
        features: [
            "In-App 30-Item Search History: Tracks up to 30 recent search queries with filter parameters (Exact Whole-Word, Testament, Book filter, and hit counts), featuring 1-click replay, relative timestamps, single-item removal, and clean 1-click history wipe.",
            "Interactive Live Scripture Popover Playground: Interactive simulator on the landing page allowing visitors to test live hover/click decrypted scripture popovers with verse copying and direct in-app reading navigation.",
            "Sequential Interlinear Syntax Alignment: Complete re-alignment of all 31,049 verses across all 66 canonical books to natural syntactic English word order with Strong's morphological references and Hebrew RTL layout.",
            "Full Pulpit Mode Sermon Manuscript: Full-length 'Unshakable Faith: Stepping Beyond the Boat' sermon note with silent preaching countdown, wall clock, Sunday Deck chips, delivery cues, and full-screen stage scripture modal.",
            "Automated Multi-Platform Version Synchronization: Built-in CI/CD prebuild orchestration synchronizing version identifiers across package.json, tauri.conf.json, Cargo.toml, version.ts, and Android Gradle manifests."
        ],
        improvements: [
            "Generalized Canonical Concordance Copy: Universal headline 'Group by Book: Canonical Concordance and Density at a Glance' with clear density maps across 36 books.",
            "Touch Target Ergonomics: Exceeds WCAG 2.1 Level AA requirements with >= 46px touch targets across tabs, buttons, and mobile navigation sheets.",
            "Zero Horizontal Scroll: Fully responsive layouts across 375px mobile, 768px tablet, and 1440px desktop displays."
        ],
        fixes: [
            "Fixed version desynchronization causing updater nag toasts and stale download links.",
            "Corrected Strong's concordance sorting order in Genesis 1:1 and John 1:1 interlinear views.",
            "Eliminated empty 'Untitled' stage prompter visual capture in scenario walkthrough."
        ]
    },
    {
        version: "v0.2.2 (Beta)",
        date: "October 9, 2026",
        isLatest: false,
        description: "Storage foundation launch, non-destructive note migration assistant, clean distraction-free startup with default closed sidebars, MenuBar clearance polish, and multi-platform OS release synchronization.",
        features: [
            "Interactive Storage Foundation Welcome Canvas: Clear side-by-side selection between Local Computer Folder (.md markdown on your hard drive) and Browser Database (private offline IndexedDB).",
            "1-Click Non-Destructive Migration Assistant: Automatically prompts and copies existing browser database notes and folders into any newly connected local folder as standard Markdown files with YAML frontmatter without data loss.",
            "Zen Workspace Startup: Sidebars default to closed on initial launch for a clean, distraction-free central canvas across desktop and mobile, with automatic file tree revelation when opening a folder or selecting a workspace.",
            "Visual Polish & Top Clearance: Optimized vertical layout guaranteeing clear spacing and breathing room for the Parchments logo, Storage Foundation badge, and Welcome header beneath the top MenuBar across all display resolutions.",
            "Touch Ergonomics & Native Safeguards: Enhanced touch targets (>= 48px), mobile browser file system restriction alerts, 30-day reconnection guard cards, and direct scripture reader quick pills."
        ],
        improvements: [
            "Clean Panoramic Welcome Screen: Welcome cards utilize the full display width without being squeezed by default-open drawers.",
            "Android Capacitor Filesystem Linking: Fully integrated @capacitor/filesystem plugin in native Gradle settings and build configurations.",
            "CI/CD Multi-Platform Alignment: Perfect version synchronization across Rust backend crates, npm dependencies, Android Gradle configs, and release packagers."
        ],
        fixes: [
            "Resolved top boundary clipping on smaller laptop displays caused by flexbox vertical centering.",
            "Fixed sidebar toggle desynchronization between localStorage persistence and first-launch states.",
            "Synchronized Tauri 2.12.1 crate and CLI dependencies to prevent CI release mismatches."
        ]
    },
    {
        version: "v0.2.1 (Beta)",
        date: "October 6, 2026",
        isLatest: false,
        description: "Comprehensive release: Sunday Pulpit Deck, target countdown preaching timer with overtime warnings, clicker-safe stage Mini Bible, academic citation engine (SBL & Chicago), continuous flow reading mode, compound scripture parsing, Lectio streak calendar, and hardened multi-platform OS builds.",
        features: [
            "Sunday Pulpit Deck & Rapid Note Switching: The Pulpit Mode top bar now features quick-access pills (#1, #2, #3, #4) for seamless multi-part sermon delivery, announcements, and communion liturgy, with dedicated Alt+1 through Alt+4 shortcuts.",
            "Preaching Countdown Timer & Overtime Traffic Light: Enter custom target preaching minutes with a visual progress bar, 5-minute amber warning pulse, and clear red overtime alert to keep preaching on schedule.",
            "Clicker-Safe Stage Mini Bible (Alt+B / Cmd+B): Floating, draggable Mini Bible app accessible anywhere in Pulpit Mode without disturbing your preaching manuscript. Isolated from single 'b' key presentation remote collisions.",
            "Academic Citation Engine: Automatically format quotes and scripture embeds using Standard, SBL Handbook of Style, or Chicago/Turabian Footnotes with typographical en-dash verse ranges.",
            "Continuous Paragraph Flow Mode: Scholarly toggle between atomized verse rows and continuous narrative prose / Hebrew poetry in the Bible Reader.",
            "Masoretic Text Versification Divergence: Traditional Hebrew markers ([MT v.2]) for Malachi 3/4 and Psalms 9–147 versification discrepancies.",
            "Advanced Scripture Reference Parsing: Full support for discontinuous passages (1 Sam 17:1-11, 16 with omission dividers), single-chapter books without colons (Jude 4-8), and multi-chapter spans (Gen 1:1-2:3).",
            "Lectio Divina Streak Calendar: Track daily reading streaks on a monthly calendar with illuminated parchment badges and reflection paper trails.",
            "Expanded Ministry Templates: Added 8 specialized templates in note creation: Expository Sermon, Topical Sermon, Inductive Study, SOAP, Daily Reflection, Pastoral Counseling, Memorial Service, and Holy Communion."
        ],
        improvements: [
            "WCAG AAA Accessible Contrast: Updated all primary gold action buttons to high-contrast dark slate (#121212 font-black), exceeding 7.5:1 contrast standards.",
            "Unified Modal & Drawer Stacking Context: Re-architected z-index hierarchy so MenuBars (z-20), side drawers (z-[60]), and floating modals (z-[150]) never collide or trap clicks.",
            "Edge-to-Edge Mobile Safe Areas: Dynamic bottom offsets preventing home indicator clipping on iOS and Android gesture bars.",
            "Rule 2 Large Ingestion Chunking: Standardized chunked batching (CHUNK_SIZE = 2500) with event loop yields across all 31,102 TSK references, Strong's concordance, and Easton's dictionary entries."
        ],
        fixes: [
            "Eliminated auto-save note overwrite race condition when rapidly switching notes in the editor.",
            "Fixed Dexie v11 multi-entry index crash when querying Strong's concordance numbers.",
            "Fixed Rust sync server ownership move compiler errors and websocket binary frame types.",
            "Resolved Android release packaging permissions and Linux AppImage libfuse2 dependencies in CI/CD release workflow.",
            "Synchronized version numbers across web, desktop, and mobile package manifests."
        ]
    },
    {
        version: "v0.2.0 (Beta)",
        date: "October 5, 2026",
        isLatest: false,
        description: "Desktop window sizing and anti-overlap layout, Pulpit Mode permanently visible controls with distraction-free Focus toggle (swipe gestures removed), multi-camera QR scanner selection, Android file sandbox fix, and universal Collaborate buttons.",
        features: [
            "Permanently Visible Pulpit Mode Controls: Replaced confusing swipe gestures with clean, permanently visible controls on both desktop and mobile. Preachers can easily adjust auto-scroll speed, paginate, switch font size, or tap the new 'Focus' button for instant full-screen distraction-free reading.",
            "Multi-Camera Selection in QR Scanner: The join scanner now discovers all connected cameras (rear, ultra-wide, front, USB webcams) with a convenient camera switcher dropdown.",
            "Universal Collaborate Access: Added permanent Collaborate buttons on the top bar, left activity bar, and mobile navigation sheet, allowing users to join shared notes even without having an open file.",
            "Android & Mobile Sandbox Storage Fix: Corrected sandbox detection so Capacitor Android and mobile web environments reliably display all IndexedDB notes and folders in the file explorer."
        ],
        improvements: [
            "Desktop Window Dimensions & Anti-Overlap: Default Tauri desktop window size increased to 1280x800 (min 960x640) with flexible truncation to prevent header buttons from overlapping note titles.",
            "Direct Note Sharing in File Explorer: Added Share buttons to mobile note cards and updated explorer join action to open the local sync sheet directly.",
            "Removed Defunct Cloud Signaling: Completely eliminated broken external cloud links in favor of pure, private Local Wi-Fi & Hotspot sync.",
            "Auto-Generated Note on Join: Joining a live session without an active note automatically creates and binds a Shared Note in the editor."
        ],
        fixes: [
            "Windows desktop version opened in a cramped 800x600 window causing header items and buttons to overlap.",
            "Pulpit Mode swipe-down gesture was unreliable and caused unexpected control behavior.",
            "Capacitor Android app opened to 'Open Local Folder' prompt instead of showing saved notes and folders.",
            "QR code scanner only used one default camera without allowing users to switch lenses.",
            "Sharing was inaccessible on mobile without having an existing open note."
        ]
    },
    {
        version: "v0.1.9 (Beta)",
        date: "October 5, 2026",
        isLatest: false,
        description: "Pulpit Mode swipe-to-reveal persistent controls, distraction-free concealment, mobile touch-button fixes, and Lectio swipe gesture hardening.",
        features: [
            "Pulpit Mode Persistent Tool Drawer: Swiping down on the top bar or pulling down at the top reveals the controls drawer and it stays down while reading. Swiping up on the drawer or tapping 'Conceal' hides it for complete distraction-free focus.",
            "Touch-Friendly Editor Toolbar: Fixed a bug on Android WebViews where onMouseDown preventDefault suppressed button taps. All toolbar formatting buttons now respond immediately to touch.",
            "Lectio Mode Verse Tap Conflict Resolution: Touch gesture handler in Lectio Study Mode now excludes scripture verse text spans with a minimum deliberate swipe duration, preventing accidental tab switching while selecting verses."
        ],
        improvements: [
            "Pulpit Mode 2-row mobile control center with Auto-Scroll play/pause, speed controls, page navigator, font scaling (A-/A+), and high contrast toggle.",
            "Dedicated 'Tools' / 'Hide Tools' button on mobile pulpit header for instant single-tap access alongside swipe gestures.",
            "Enlarged touch targets across EditorToolbar and PulpitMode to meet 36-40px mobile ergonomics standards.",
            "Local Sync Service platform guards preventing unhandled runtime exceptions on Capacitor Android when invoking desktop-only Rust APIs."
        ],
        fixes: [
            "Pulpit Mode controls drawer would collapse immediately when scrolling notes down on mobile.",
            "Formatting toolbar buttons (Bold, Italic, Save, Pulpit) were unresponsive on Android WebViews.",
            "Tapping scripture verses in Lectio Mode intermittently switched between 'Read' and 'Journal' tabs."
        ]
    },
    {
        version: "v0.1.8 (Beta)",
        date: "October 4, 2026",
        isLatest: false,
        description: "Mobile UX overhaul: Pulpit Mode is now fully accessible on touch devices, Lectio Mode is reachable from the mobile action sheet, and iOS home indicator clipping is fixed.",
        features: [
            "Pulpit Mode Touch Exit: Swipe down anywhere on the Pulpit Mode overlay to exit — no keyboard required on mobile.",
            "Lectio Mode in Mobile Action Sheet: Lectio Study Center is now accessible from the '+' action sheet on the mobile navigation bar.",
            "Dedicated Mobile Pulpit Controls: A full-width mobile control strip (Scroll/Paginate, Auto-Scroll toggle, Page nav, A-/A+ font) replaces the hidden desktop toolbar on small screens.",
        ],
        improvements: [
            "Pulpit Mode z-index raised to z-[90] so it correctly overlays the MobileNav bar (was z-50, below z-[70]).",
            "Removed root-level `select-none` from Pulpit Mode which was suppressing touch events on all control buttons.",
            "All Pulpit Mode timer and page navigation buttons now meet the 36–40px minimum touch target size.",
            "Exit button in Pulpit Mode is always visible and prominently labelled on mobile ('Exit Pulpit' instead of icon-only).",
            "MobileNav safe-area inset now uses `env(safe-area-inset-bottom)` instead of an undefined CSS variable — fixes home indicator overlap on iOS.",
            "Removed dead code `pulpitMode` banner branch in RichTextEditor that was never rendered (early return at PulpitMode component level).",
            "Swipe hint pill shown at the top of Pulpit Mode on mobile for discoverability.",
        ],
        fixes: [
            "Pulpit Mode Exit button was inaccessible on all mobile devices (no touch gesture, keyboard Escape only).",
            "Lectio Mode had no entry point on mobile — TopBar (where the button lived) is hidden on mobile.",
            "Safe area padding on MobileNav resolved to 0px on all devices due to undefined CSS variable.",
        ]
    },
    {
        version: "v0.1.7 (Beta)",
        date: "October 3, 2026",
        isLatest: false,
        description: "Zero-server local Wi-Fi & hotspot collaboration, embedded Rust WebSocket relay, host knock-to-join approval, Co-Editor vs. Presentation Follower modes, and Markdown frontmatter properties.",
        features: [
            "Zero-Server Local Wi-Fi Sync: Completely replaced external third-party signaling servers (Deno/Fly.dev) with an embedded Rust WebSocket server (tokio-tungstenite) running on port 48921.",
            "Cross-Platform Multi-Device Sync: Real-time note sharing between Windows, macOS, Linux, Android, and iOS across local Wi-Fi or mobile hotspots with zero internet connection required.",
            "Host Knock-to-Join Security: QR code contains a 32-character cryptographic session token. Connecting devices require explicit Host 'Allow / Deny' authorization before note data is exchanged.",
            "Co-Editor & Presentation Follower Modes: Joining devices choose between full bidirectional CRDT editing or a read-only presentation follower view (ideal for teleprompters and preaching).",
            "Document Frontmatter Properties: Interactive document properties card supporting Speaker, Series, Date, Scripture, and custom key-value metadata with bidirectional Markdown round-tripping.",
            "Offline Resilient Reconnection: 3-second heartbeat with exponential backoff auto-reconnect and automatic Yjs state vector synchronization."
        ],
        improvements: [
            "Retired all external signaling URLs (wss://parchments-signaling.patrickudo2004.deno.net, wss://signaling.yjs.dev, wss://y-webrtc.fly.dev).",
            "LAN IP discovery using zero-packet UDP socket allocation without leaking external network traffic.",
            "Persistent top-right toast overlay ensures hosts never miss a connection knock regardless of active panel."
        ],
        fixes: [
            "Eliminated dependency on third-party Deno signaling infrastructure for study and sermon collaboration.",
            "Preserved Markdown frontmatter and custom document properties during loose file import and export."
        ]
    },
    {
        version: "v0.1.6 (Beta)",
        date: "October 2, 2026",
        isLatest: false,
        description: "Advanced scripture reference parsing with discontinuous verse groups, semicolon chained chapter references, unified tooltip cards with omission dividers, and multi-verse reader highlighting.",
        features: [
            "Discontinuous Verse Groups: Type references like '1 Cor 14:4, 14-15' and Parchments will parse, display, and highlight each verse segment individually — with omission dividers between gaps.",
            "Chained Chapter References: Semicolon syntax (e.g. 'Gen 6:13; 7:4') creates independent, clickable anchors for each chapter segment, inheriting the book context automatically.",
            "Unified Tooltip Card with Omission Dividers: Hovering over a multi-segment reference shows a single card with passage groups separated by '••• vv. X–Y omitted •••' notices (Logos-style).",
            "Multi-Verse Reader Highlighting: Opening a multi-segment reference highlights all matching verses across the Bible reader simultaneously.",
            "Multi-Segment [[...]] Blockquote Quoting: Double-bracket quoting inserts all verse segments joined with '[...]' dividers for clean formatted excerpts."
        ],
        improvements: [
            "Compound input rule for chained references processes the entire 'Book Chapter:Verses; Chapter:Verses' pattern in a single pass.",
            "Block-level scanner (scanScriptureReferences) now traverses full paragraph content for reliable auto-marking of existing notes.",
            "Enhanced continuation rule with raw-text fallback to reliably inherit book context for semicolon-chained references."
        ],
        fixes: [
            "Chained references (Gen 6:13; 7:4) were silently dropped because the semicolon blocked the standard space-trigger rule. Fixed via compound input rule placed first in the rule array.",
            "Block scanner now correctly computes node offsets using pos+1 to avoid off-by-one mark placement errors."
        ]
    },
    {
        version: "v0.1.5 (Beta)",
        date: "October 2, 2026",
        isLatest: false,
        description: "Interactive Scripture Tooltips with multi-verse previewing, reliable compound index querying, hover debounce protection, and automated multi-platform release publishing.",
        features: [
            "Interactive Scripture Tooltip: Hover over any linked scriptural reference or inline tag to preview decrypted passage text instantly without losing your study position.",
            "Multi-Verse & Nested Markup Previews: Preview single verses and scripture spans (e.g., John 3:16-17) smoothly, even when references contain bold, italic, or custom formatting.",
            "Automated GitHub Releases: Multi-platform desktop builds (Windows MSI/EXE, macOS DMG, Linux AppImage/deb) and Android APKs now publish directly as public GitHub releases."
        ],
        improvements: [
            "Compound Index Querying: Robust Dexie compound index lookups for multi-word books (Song of Solomon, 1 John, 1 Samuel) resolving complex passage names accurately.",
            "Tooltip Hover Debounce: 200ms grace window allows moving the cursor into the tooltip popup to read, select, or copy passage text without premature closing.",
            "Active Fetch Race Guard: Prevents out-of-order text popups when quickly moving the cursor across multiple references."
        ],
        fixes: [
            "Scripture reference target selection inside nested rich text elements (closest .scripture-ref).",
            "Automated release workflow draft flag configuration for instant public availability."
        ]
    },
    {
        version: "v0.1.4 (Beta)",
        date: "September 11, 2026",
        isLatest: false,
        description: "Expanded biblical corpus with 7 new translations & original languages, comprehensive study commentaries, Treasury of Scripture Knowledge cross-references, Easton's Bible Dictionary, and Pulpit mode.",
        features: [
            "7 New Biblical Texts: Hebrew WLC (with full RTL support), Greek Textus Receptus, Greek Septuagint (LXX), ASV, Young's Literal Translation (YLT), Darby, and Douay-Rheims (DRC).",
            "TSK Cross-References: Over 31,000 cross-reference entries with chunked Dexie ingestion to explore scriptural connections.",
            "Matthew Henry & JFB Commentaries: Verse-by-verse commentary drawers integrated into the study sidebar.",
            "Easton's Bible Dictionary: Rich definitions and historical context for biblical terms, names, and places.",
            "Pulpit Teleprompter Mode: High-contrast, distraction-free sermon delivery view with adjustable pacing and font scaling.",
            "Double-Bracket Scripture Quoting: Type [[John 3:16]] in the editor to automatically insert decrypted scripture blocks."
        ],
        improvements: [
            "Chunked Background Ingestion: High-volume dataset imports run asynchronously with non-blocking progress indicators.",
            "RTL Typography: Specialized right-to-left layout and Hebrew font support for original text study."
        ],
        fixes: [
            "Contextual fallback for study sidebars to automatically display the active reading passage when no verse is explicitly focused."
        ]
    },
    {
        version: "v0.1.3 (Beta)",
        date: "September 8, 2026",
        isLatest: false,
        description: "Expository sermon outlining enhancements, workspace persistence & stability, and refined scripture navigation.",
        features: [
            "Expository Outliner: Structured tree navigation for sermon points and sub-points linked to biblical passages.",
            "Quick Reference Lookup: Direct verse jump input with suggestion pills in study sidebars."
        ],
        improvements: [
            "Workspace Persistence: Automatic local caching and state recovery across app restarts.",
            "Reader Caching: Improved IndexedDB reader query performance."
        ],
        fixes: [
            "Dexie database connection pooling and transaction lifecycle stability."
        ]
    },
    {
        version: "v0.1.2 (Beta)",
        date: "July 25, 2026",
        isLatest: false,
        description: "AES-GCM Scripture encryption, mobile UI action sheet, PWA manifest, and copyright cleanliness.",
        features: [
            "AES-GCM Scripture Encryption: Offline database verses encrypted at rest with authenticated encryption (ENC::v1::).",
            "Progressive Web App (PWA): Standalone mobile installation support with offline caching."
        ],
        improvements: [
            "Mobile UI Action Sheet: Bottom sheet navigation tailored for touch devices.",
            "Optimized font rendering across high-DPI displays."
        ],
        fixes: [
            "Cleaned legacy metadata and standardized licensing."
        ]
    },
    {
        version: "v0.1.1 (Beta)",
        date: "June 3, 2026",
        isLatest: false,
        description: "Mobile sandbox database isolation, recursive note synchronization, scroll state stabilization, and desktop update center.",
        features: [
            "Desktop Auto-Updater: Direct signature updates from GitHub Releases right in the settings panel.",
            "Releases Timeline: Premium releases and changelog view tracking project milestones.",
            "Android APK Package: Mobile client releases compiled automatically and attached to GitHub draft releases."
        ],
        improvements: [
            "Capacitor Mobile Filesystem: Native OS file permission prompts and local storage writing to Documents/Parchments on Android/iOS.",
            "Recursive Note Replication: Pre-warms closed study plan notes recursively over WebRTC rooms to load full historical note archives on linked phone clients.",
            "Sandbox Workspace Explorer: Automatically displays virtual folder trees inside mobile browsers without requiring native directory handles."
        ],
        fixes: [
            "Flickering Scripture Reader: Fixed unmounting of text readers and scrollbar resets during filesystem scans.",
            "P2P Path Binding: Synced files now cleanly resolve directory hierarchies and nest properly in mobile layouts."
        ]
    },
    {
        version: "v0.1.0 (Beta)",
        date: "June 1, 2026",
        isLatest: false,
        description: "Initial public beta release introducing multi-device P2P note sync, local workspaces, and the Lectio companion.",
        features: [
            "Lectio Mode: Structured layout combining daily scripture tracks with a focused Tiptap study journal.",
            "Local Directory Access: Access native files on your computer with offline-first indexing.",
            "WebRTC Sync Discovery: Fast, peer-to-peer room pairing utilizing decentralized signaling."
        ],
        improvements: [
            "Deep Dark Mode Styling: Curated dark palette using deep HSL gradients and rich typography.",
            "Portability: Notes are saved as simple, highly portable HTML files containing clean metadata."
        ],
        fixes: [
            "Initial workspace bootstrapping and Bible seeding logic."
        ]
    }
];

export const ReleasesPage: React.FC = () => {
    return (
        <MarketingLayout>
            <div className="max-w-5xl mx-auto px-6 py-20">
                {/* Back button */}
                <div className="mb-12">
                    <a
                        href="/"
                        className="inline-flex items-center gap-2 text-white/50 hover:text-white transition-colors group text-sm font-semibold"
                    >
                        <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
                        Back to Home
                    </a>
                </div>

                {/* Header */}
                <div className="mb-6 text-center md:text-left">
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-primary/10 border border-primary/20 rounded-full text-[11px] font-black uppercase tracking-widest text-primary mb-4">
                        Production Release • v{APP_VERSION}
                    </div>
                    <h1 className="text-3xl sm:text-4xl md:text-6xl font-black italic tracking-tighter uppercase mb-4 leading-none">
                        Releases & Updates
                    </h1>
                    <p className="text-white/60 text-lg max-w-2xl leading-relaxed">
                        Track every Parchments release and download verified v{APP_VERSION} packages for Windows, macOS, Linux, and Android.
                    </p>
                </div>

                {/* Direct Downloads for Current Release */}
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 mb-16">
                    <a
                        href={`https://github.com/patrickudo2004/parchments/releases/download/v${APP_VERSION}/Parchments_${APP_VERSION}_x64_en-US.msi`}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white text-black hover:bg-primary font-bold text-xs inline-flex items-center gap-2 transition-colors"
                    >
                        <Download size={14} /> Windows (.msi)
                    </a>
                    <a
                        href={`https://github.com/patrickudo2004/parchments/releases/download/v${APP_VERSION}/Parchments_${APP_VERSION}_universal.dmg`}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 font-bold text-xs inline-flex items-center gap-2 transition-colors"
                    >
                        <Download size={14} /> macOS (.dmg)
                    </a>
                    <a
                        href={`https://github.com/patrickudo2004/parchments/releases/download/v${APP_VERSION}/Parchments_${APP_VERSION}_amd64.AppImage`}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/10 font-bold text-xs inline-flex items-center gap-2 transition-colors"
                    >
                        <Download size={14} /> Linux (.AppImage)
                    </a>
                    <a
                        href={`https://github.com/patrickudo2004/parchments/releases/download/v${APP_VERSION}/parchments-android.apk`}
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 font-bold text-xs inline-flex items-center gap-2 transition-colors"
                    >
                        <Download size={14} /> Android (.apk)
                    </a>
                    <a
                        href="/app"
                        className="min-h-[40px] px-4 py-2 rounded-xl bg-white/5 hover:bg-white/15 text-white/80 hover:text-white border border-white/10 font-bold text-xs inline-flex items-center gap-2 transition-colors"
                    >
                        <Globe size={14} /> Open Web App
                    </a>
                </div>

                {/* Releases Timeline */}
                <div className="relative border-l border-white/10 pl-6 md:pl-10 space-y-16 ml-2 md:ml-4">
                    {RELEASES.map((release, index) => (
                        <motion.div
                            key={release.version}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.4, delay: index * 0.1 }}
                            className="relative group"
                        >
                            {/* Bullet indicator */}
                            <div className={`absolute left-[-31px] md:left-[-47px] top-1.5 w-4 h-4 rounded-full border-4 border-[#050505] transition-all group-hover:scale-125 ${
                                release.isLatest 
                                    ? 'bg-primary ring-4 ring-primary/20' 
                                    : 'bg-white/20'
                            }`} />

                            <div className="bg-white/5 border border-white/5 rounded-2xl p-6 md:p-8 hover:border-primary/20 transition-all shadow-xl backdrop-blur-md">
                                {/* Release Meta */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                                    <div className="flex items-center gap-3">
                                        <h3 className="text-xl md:text-2xl font-bold tracking-tight text-white">{release.version}</h3>
                                        {release.isLatest && (
                                            <span className="px-2.5 py-0.5 bg-primary/10 text-primary border border-primary/20 text-[10px] uppercase font-bold rounded-full tracking-wider">
                                                Latest Release
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-sm font-semibold text-white/40">{release.date}</span>
                                </div>

                                <p className="text-white/60 text-sm md:text-base leading-relaxed mb-8 border-b border-white/5 pb-6">
                                    {release.description}
                                </p>

                                {/* Release Details */}
                                <div className="grid grid-cols-1 gap-8">
                                    {release.features.length > 0 && (
                                        <div className="space-y-3">
                                            <h4 className="text-xs uppercase font-black text-primary tracking-widest flex items-center gap-1.5">
                                                <Sparkles size={14} /> New Features
                                            </h4>
                                            <ul className="space-y-2 text-sm text-white/50 list-none pl-0">
                                                {release.features.map((item, idx) => (
                                                    <li key={idx} className="flex items-start gap-2.5">
                                                        <GitCommit size={14} className="text-primary mt-1 shrink-0" />
                                                        <span>{item}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {release.improvements.length > 0 && (
                                        <div className="space-y-3">
                                            <h4 className="text-xs uppercase font-black text-blue-400 tracking-widest flex items-center gap-1.5">
                                                <CheckCircle size={14} /> Improvements
                                            </h4>
                                            <ul className="space-y-2 text-sm text-white/50 list-none pl-0">
                                                {release.improvements.map((item, idx) => (
                                                    <li key={idx} className="flex items-start gap-2.5">
                                                        <GitCommit size={14} className="text-blue-400 mt-1 shrink-0" />
                                                        <span>{item}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {release.fixes.length > 0 && (
                                        <div className="space-y-3">
                                            <h4 className="text-xs uppercase font-black text-green-400 tracking-widest flex items-center gap-1.5">
                                                <Bug size={14} /> Bug Fixes
                                            </h4>
                                            <ul className="space-y-2 text-sm text-white/50 list-none pl-0">
                                                {release.fixes.map((item, idx) => (
                                                    <li key={idx} className="flex items-start gap-2.5">
                                                        <GitCommit size={14} className="text-green-400 mt-1 shrink-0" />
                                                        <span>{item}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>

                {/* Footer notes */}
                <div className="mt-16 text-center">
                    <p className="text-xs text-white/30 uppercase tracking-widest font-semibold flex items-center justify-center gap-1.5">
                        <span>Check out all code revisions on</span>
                        <a
                            href="https://github.com/patrickudo2004/parchments"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-white hover:text-primary transition-colors flex items-center gap-1"
                        >
                            GitHub <ExternalLink size={10} />
                        </a>
                    </p>
                </div>
            </div>
        </MarketingLayout>
    );
};
