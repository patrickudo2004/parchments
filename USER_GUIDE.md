# Parchments: The Complete User & Architectural Guide (v0.4.1)

> *"The cloke that I left at Troas with Carpus, when thou comest, bring with thee, and the books, but especially the parchments."* — **2 Timothy 4:13 (KJV)**

Welcome to **Parchments**, the offline-first Bible study, exegesis, visual Scripture Atlas, and sermon composition workspace crafted for pastors, theologians, teachers, and serious students of Scripture across Windows, macOS, Linux, Android, and Zero-Install Web.

---

## 🏛️ Foundational Architecture & Privacy Covenant

Parchments is engineered on three uncompromising principles:
1. **Total Data Sovereignty**: Your research, sermons, voice recordings, and private reflections stay on your physical hardware or encrypted local IndexedDB storage—never locked into corporate cloud silos or paid subscriptions.
2. **100% Offline-First Resilience**: Full exegetical study, Bible search, STEPBible Hebrew/Greek interlinear, Strong's audio pronunciation, 500k+ TSK cross-references, the 8-studio Scripture Atlas, and Whisper AI voice dictation run directly on your device without requiring an internet connection.
3. **Ergonomic Calm**: A distraction-free writing surface surrounded by modular study panels on desktop and full-height touch sheets on tablets and phones.

---

## 🚀 Getting Started & Workspace Storage

### 1. Storage Foundations: Local Folder vs. Browser Database
Upon first launch, choose how Parchments stores your notes and study media:

* **Local Computer Folder (Windows, macOS, Linux & Desktop Web)**:
  * Notes and sermons are saved directly on your hard drive as portable, open-standard **`.md` (Markdown)** files with YAML frontmatter (Title, Speaker, Series, Date, Scripture, Tags).
  * Embedded images and diagrams save cleanly beside your notes in `.assets/images/`, and audio memos sit alongside your voice notes.
  * Fully interoperable with **Obsidian**, **VS Code**, **Git**, and any plain-text Markdown editor.
  * **Reload Recovery (Web)**: After refreshing a browser tab, click **"Reconnect Folder"** in the sidebar to restore direct filesystem read/write access in one click.

* **Phone Local Folder (Android APK — `Documents/Parchments`)**:
  * In the native Android app, choose **"Use Phone Parchments Folder"** to read and write real `.md` files and folders inside persistent `Documents/Parchments` storage (with automatic Scoped Storage `External` fallback on Android 11–16).

* **Browser Database (Instant PWA & iOS/Web Mobile)**:
  * Notes, folders, images, and audio persist offline in browser IndexedDB with WebCrypto AES-GCM encryption for bundled Scripture libraries—ready instantaneously with zero sign-up.

### 2. 1-Click Migration & 30-Day Trash Protection
* **Non-Destructive Migration**: Start in Browser Database mode anytime, then open the workspace switcher (`Study Journal`) → **"Open Local Folder..."** → **"Copy Notes"** to export your entire tree into physical `.md` files while keeping your original backup safe.
* **Blast-Radius Delete Protection & 30-Day Trash**: Deleting a note or folder moves it safely into **Trash** (at the bottom of the left Explorer) where you can restore individual files or folders for 30 days before permanent purge.

### 3. Navigation Across Desktop & Mobile
* **Desktop Tri-Pane Workspace (Windows, macOS, Linux & Desktop Web)**: **Explorer, Outline & Voice Studio** on the left; **IDE Document Tabs & Rich Text/Markdown Editor** in the center; **Bible Reader, Parallel Bench, Interlinear, Strong's, TSK Cross-References, Commentaries, Dictionary, Study Docs & Research Pins** on the right. Press `Ctrl+Shift+M` anytime to collapse into **Mini Companion Mode** without losing your desktop sidebars.
* **Android & Mobile Bottom Bar (Android APK & Mobile Web / iOS PWA)**: Switch cleanly between **Files**, **Bible** (tap to expand half/full sheet), **`+` Quick Action** (New Note, Search, Study Docs, Voice Studio, Scripture Atlas, Lectio Mode), **Share**, and **Settings** with ergonomic >=44px touch targets and safe-area notch clearance.

![Parchments Responsive Mobile Workspace](/screenshots/features-v030/feat_mobile_workspace.webp)

---

## ⚡ Living Scripture Editor: Tooltips, [[Auto-Quotes]], Tables & Themes

### 1. Smart Scripture Auto-Detection & Live Hover Tooltips
* Type any biblical reference naturally—including continuous ranges (`Psalm 23:1–3`), discontinuous verses (`1 Cor 14:4, 14–15`), and chained chapters (`Gen 6:13; 7:4`)—and Parchments automatically converts it into an interactive Scripture link (or click the **Auto-Scan ✨** button in the toolbar to scan pasted drafts).
* **Hover / Tap Preview**: Hover on desktop or tap on touch devices to inspect the full decrypted passage in a floating preview card with its active translation badge.
* **1-Click Jump**: Click any underlined citation to jump the docked Bible Reader straight to full chapter context.

![Live Decrypted Scripture Hover Tooltip](/screenshots/features-v030/feat_scripture_hover_tooltip.webp)

### 2. `[[Double-Bracket]]` Inline Scripture Auto-Quote
* Never alt-tab just to quote a verse. Type double square brackets around any reference—such as `[[John 3:16]]`, `[[Psalm 23:1-3]]`, or `[[Romans 8:28]]`—right inside your editor.
* The instant you type the closing `]]`, Parchments fetches and decrypts the verse from your active translation and expands it inline into a formatted, attributed blockquote.

![Double-Bracket Inline Scripture Auto-Quote Expansion](/screenshots/features-v030/feat_double_bracket_expanded.webp)

### 3. IDE Document Tabs, Resizable GFM Tables, Per-Paragraph Spacing & Page Guides
* **IDE Document Tabs**: Open multiple sermons or study papers simultaneously across the top editor bar. Drag tabs to reorder, pin essential outlines, enjoy per-tab scroll memory, and sync your open tabs directly into Pulpit Mode's `Alt+1..4` Sunday Deck.
* **TipTap Resizable GFM Tables**: Click the **Table** button in the toolbar to build parallel passage comparisons, lexical charts, or study schedules. Navigate smoothly cell-to-cell with **`Tab` / `Shift+Tab`**, and round-trip losslessly to standard GitHub Flavored Markdown (`.md`) files on disk.
* **Per-Paragraph Line & Gap Spacing (`↕`)**: Highlight any paragraph(s) or heading(s) and pick `Default`, `1.0–2.0`, or `Tight–Wide` — only the selected block(s) update (with 1-click **Apply as default** when you want global defaults updated).
* **Manual Page Breaks (`Ctrl+Enter`), Page Guides & A4 ↔ US Letter**: Insert real page breaks honored identically across Editor, Print (`Ctrl+P`), PDF, Word (`.docx`), and Markdown (`.md`). Subtle dashed **`PAGE 2`, `PAGE 3`…** guides appear ON by default alongside the clickable **`Page X of ~Y`** pill in the bottom Status Bar to jump pages, toggle guides, or switch **A4 ↔ US Letter** (auto-detected offline from your locale on first launch).
* **In-Note Find & Replace (`Ctrl+F` / `Ctrl+H`)**: Search and replace inside long manuscripts with match count, `Enter` / `Shift+Enter` jumping, Match Case, Replace One, and Replace All.
* **Study Diagrams & Images**: Paste screenshots (`Ctrl+V`), drag-and-drop images, or click **Insert Image** to save diagrams cleanly in `.assets/images/`.

![Editorial Studio with IDE Document Tabs and Resizable GFM Table](/screenshots/features-v030/feat_editor_tables_tabs.webp)

### 4. 6 App-Wide Sanctuary Themes
Switch instantaneously from the TopBar theme button or **Settings > Appearance** across six carefully calibrated themes—every panel, sidebar, Lectio workspace, Pulpit view, and Scripture Atlas studio adapts automatically:
* **Daylight Archival Palettes**: **Linen Parchment**, **Crisp Paper**, and **Warm Sepia**.
* **Nocturnal Palettes**: **Cosmic Navy**, **Midnight Charcoal**, and **True Black (OLED)**.

![Warm Sepia Sanctuary Theme Workspace](/screenshots/features-v030/theme_sepia.webp)

---

## 📖 Two-Tier Bible Library, Parallel Juggling & Multi-Verse Selection

### 1. YouVersion Online + 1,500+ Offline Bibles + Custom Importers
Open **Settings > Bible Versions** to configure your personal library across two seamless tiers:
* **Publisher-Licensed Online Bibles (YouVersion Platform)**: Stream modern translations (**NIV, NASB 2020, AMP & 1,400+ global languages**) in RAM-only compliant mode with official publisher copyright footers whenever online.
* **1,500+ Free Offline Translations (Bundled & HelloAO)**: Install KJV, BSB, ASV, WEB, YLT, Darby, Greek Textus Receptus (`TR`), Septuagint (`LXX`), Westminster Leningrad Codex Hebrew (`WLC`), and over 1,500 global open-license Bibles into WebCrypto AES-GCM encrypted local storage.
* **Church & Custom File Importers**: Import your own **Zefania XML**, **OSIS XML**, **Beblia XML**, **OpenSong XML**, **USFM `.zip`**, or **JSON** Bible files directly into your encrypted offline library.

### 2. 4-Column Synchronized Parallel Bible
* Click the **`+`** parallel button in the Bible Reader header to align up to **4 Bible translations side-by-side** (including hybrid Online + Offline columns such as `KJV + BSB + Greek TR`) with synchronized verse scrolling and automatic KJV fallback when an original-language testament lacks an OT or NT book.
* Toggle between **Verse Study Grid** and **Continuous Paragraph Flow** (with Masoretic versification indicators such as `[MT v.2]`).

![Three-Column Synchronized Parallel Bible: KJV, BSB, and Greek Textus Receptus](/screenshots/features-v030/feat_parallel_bibles.webp)

### 3. Multi-Verse Range & Cherry-Pick Selection Bar
* Select contiguous verse ranges with **`Shift + Click`**, or cherry-pick scattered non-contiguous verses (e.g., `Psalms 23:1, 3–4`) with **`Ctrl/Cmd + Click`** (or the touch-friendly **`+1v`** button on phones/tablets).
* Use the floating bottom selection bar to **Pin** to Research, **Quote** directly into your active note, **Copy** in **Standard**, **SBL**, or **Chicago / Turabian** academic format, or jump straight into **TSK Cross-References**—available in Bible Reader, Mini Bible, and Lectio Mode.

![Multi-Verse Cherry-Pick Selection Bar on Psalms 23](/screenshots/features-v030/feat_multiverse_selection.webp)

---

## 🏛️ Original Languages, 500k TSK & Canonical Concordance

### 1. STEPBible Hebrew & Greek Interlinear + Zero-Bloat Strong's Audio
* Open the Bible Reader tools tray (`Sliders` icon) and toggle **Interlinear** to inspect **446,917 Unicode-NFC normalized tokens** across all 66 books (`TAHOT` Hebrew & `TAGNT` Greek, CC BY 4.0) showing original inflected script, transliteration, contextual English gloss, and decoded morphology badges (plus a Hebrew Right-to-Left reading toggle).
* Click any word or Strong's code (e.g., `G3056`, `H7462`) to open the Lexicon card across **14,289 Strong's entries**. Tap **Listen** for calibrated spoken Hebrew/Greek pronunciation with **0 MB of extra audio downloads**, explore clickable root cross-references with **Back/Forward history (`Alt+Left` / `Alt+Right`)**, or insert lexical notes in one click.

![STEPBible Greek Interlinear and Strongs G3056 Audio Card](/screenshots/features-v030/feat_interlinear_strongs.webp)

### 2. 500,000+ TSK Cross-References, Commentaries & Dictionary
* Open the **TSK References**, **Commentary** (Matthew Henry), or **Dictionary** (Easton's Bible Dictionary) tabs in the right study dock.
* Every reference sidebar syncs automatically to your current reading passage (never leaving a blank dead end) and includes a direct verse search input to explore cross-references independently.

![Treasury of Scripture Knowledge Cross-References Sidebar](/screenshots/features-v030/feat_tsk_crossrefs.webp)

### 3. Canonical “Group by Book” Search & `Ctrl+K` Command Palette
* **In-Bible Concordance (`Search` icon in Bible Reader)**: Search any word or phrase across the entire canon with **zero result truncation**. Switch to **By Book** to inspect Old Testament vs. New Testament totals, visual density bars per book, Exact Word filtering, and 1-click **Expand All / Collapse All**.
* **Global Command Palette (`Ctrl+K` / `Cmd+K`)**: Jump instantaneously across personal notes, Bible verses, Strong's IDs (`H3548` / `G3056`), and pre-bundled offline neural semantic search (`all-MiniLM-L6-v2`).

![Canonical Group by Book Concordance Density View](/screenshots/features-v030/feat_canonical_group_by_book.webp)

---

## 🧭 Scripture Atlas — 8 Interactive Visual Bible Studios

Click the **Atlas** button in the TopBar to open Parchments' offline visual Bible explorer. Every studio supports **Unified Quick Search**, a **Floating MiniNote Studio** for taking notes while exploring, and **1-Click Insert into Note** (tables, timelines, or map snapshots):

1. **Radial Halo & Linear Arc (310,231 Weighted Links)**: Hover around the 66-book Radial Halo ring or sweep across the zoomable Linear Arc baseline at 60 FPS to illuminate live cross-reference webs with decrypted verse previews. Filter by **OT ↔ NT Echoes**, switch **Christian (66) / Tanakh / Chronological** canon orders, adjust link density, and click any chapter to open the side-by-side **Threads Reader**.
2. **Canonical Library Wall**: Survey all 66 books grouped by literary genre with historical dating, core themes, total cross-reference counts, and chapter-level density sparklines.
3. **2D Topographic Bible Map + Zero-Key Live Vector Underlay**: Pan and zoom a Natural Earth 50m offline Biblical World map (or toggle the optional **OpenFreeMap / MapLibre GL** live topographic underlay requiring zero API keys) featuring **31 whole-Bible journeys**, **6 ancient empires**, **12 Tribes & Cities of Refuge**, **26 biblical battles**, a distance ruler, and 1-click **Snapshot** into notes.
4. **Orthographic Biblical Scale Studio & Treasury Converter**: Compare **14 original illustrated architectural & prophetic cutaways** (*Noah's Ark, Wilderness Tabernacle, Ark of the Covenant, Solomon's Temple, Herod's Temple, Ezekiel's Vision Temple & Healing River, New Jerusalem, Daniel's Statue, Aaron's Garments, Armor of God, Goliath & Og, Nebuchadnezzar's Image & Haman's Gallows, Zechariah's Flying Scroll*) with numbered callouts, **Standard (18") vs. Royal (20.4") cubits**, Feet/Metric toggles, and a live **Weights, Measures & Currency** converter.
5. **Patriarch Lifespans, Complete Genealogies & Synchronized Monarchies**: Inspect overlapping patriarchal bars from **Adam to Joseph** with **fatherhood age markers** (e.g., `Adam @130`, `Methuselah @187`), the **Flood (AM 1656)** line, and an **interactive mouse timeline scrubber** showing every living patriarch's age simultaneously (try clicking **Abraham Born (1948)** to see Noah at `892y` and Shem at `390y`!). Also explore **10 clickable Family Trees** (High Priesthood, Judges, Herods, Lineage of Jesus) and **39 synchronized Judah/Israel Kings & Prophets**.
6. **Live Biblical, Hebrew & Ancient Greek Calendar**: View today or any chosen date simultaneously across Gregorian, Jewish/Hebrew lunisolar, Israel agricultural seasons, and Attic/Koine Greek calendars—plus upcoming **7 Feasts & 5 Offerings** countdowns and the **Master BC → AD Timeline**.
7. **Biblical Study Vault**: Explore **Names & Titles of God & Jesus** (with `Yahweh / Jehovah / Adonai` toggle and full-phrase spoken Hebrew/Greek audio), **Messianic Prophecies**, **Gospel Harmony**, **Biblical Covenants**, **Temple Musical Instruments**, **Parables & Miracles**, and curated museum archaeology.

![Scripture Atlas Linear Arc Live Cross-Reference Web](/screenshots/features-v030/atlas_arc_hover.webp)

![Scripture Atlas 2D Bible Map Tracing Moses and the Exodus](/screenshots/features-v030/atlas_map.webp)

![Scripture Atlas Scale Studio — Noahs Ark Illustrated Cutaway](/screenshots/features-v030/atlas_scale_ark.webp)

![Scripture Atlas Patriarch Lifespan Scrubber Pinned to AM 1948](/screenshots/features-v030/atlas_patriarchs.webp)

---

## 🪟 Mini Companion Mode & Multi-Platform Watch & Study

Study alongside any online sermon, livestream, podcast, or local recording without juggling windows:

![Mini Companion Mode with Quick-Scripture Peek Card and Auto-Collected Passages](/screenshots/features-v030/feat_mini_companion_peek.webp)

### 1. Mini Companion Mode (`Ctrl + Shift + M`)
Click **Mini Mode** in the TopBar (or press `Ctrl+Shift+M` / `Cmd+Shift+M`) to enter a compact, distraction-free companion containing just your **Note Editor**, **Quick-Scripture Omnibar**, **Bible Reader**, **Watch & Study Dock**, and **Study Docs**:
* **Three Adaptive Postures**: Switch between **Notes-First + Quick-Peek Card**, **Stacked Split (Bible Top / Notes Bottom)**, and **Side-by-Side Split** (`≥ 600px`).
* **Quick-Scripture Omnibar (`Ctrl+J` or `Ctrl+L`)**: Type shorthand like `rom 8 28` or any biblical keyword—press `Enter` to Peek, `Shift+Enter` to insert a formatted blockquote, or `Alt+Enter` to **Park** the verse in your Study Queue.
* **Desktop (Windows, macOS, Linux)**: Pin **Always on Top**, enable **True Native OS See-Through Opacity on Windows** (`45%–100%` when unfocused; snaps unconditionally back to `100%` on mouse hover, click, keypress, focus, or PC wake), snap to **4 Corners / Left / Right Dock**, or collapse into a sleek **Shade Pill**. When **Mini Mode is active**, Parchments stays cleanly in Mini Mode across PC sleep/wake cycles and narrow widths; when **Mini Mode is inactive** (normal Desktop Mode), shrinking the desktop window `< 768px` cleanly reveals the responsive **Mobile workspace**.
* **Web App (Chrome, Edge, Firefox, Safari)**: Click **Pop Out** to open an Always-on-Top **Document Picture-in-Picture** window (Chrome/Edge) or compact companion popup (Firefox/Safari).
* **1-Click Sermon Starter & Scrollable Auto-Collected Passages (`Show All`)**: Start a structured sermon note (`Date, Speaker, Source URL, Primary Text`) in one click. Every passage you type or park collects automatically in the footer—scroll horizontally with your **mouse wheel** or **`<` / `>` arrows**, or click **`Show All`** to expand a wrapped multi-row scrollable drawer with search and **`All / In Note / Parked`** filters. Click any passage chip to highlight it, then click **`Atlas · <Passage>`** to open Scripture Atlas focused on that selected verse.

### 2. Watch & Study Multi-Platform Media Studio (Left Panel, Mini & Above Note)
Click the **Play (`▶`)** icon in the Left Activity Bar (Desktop) or inside Mini Mode / the editor header to open **Watch & Study**:

![Three-Pane Watch & Study Left Studio Showing Sermon Video, Spoken Verses Tab, and Zechariah 2 Bible Reader](/screenshots/features-v030/feat_watch_study_left_studio.webp)

* **Left-Panel Studio (Desktop Default) & Top ↔ Left Placement**: Docks cleanly inside the Left Sidebar with four dedicated tabs (**`Times`**, **`Series`**, **`Script`**, **`Verses`**) beside your full Note Editor and Right Bible Reader. Use the **Top ↔ Left** button anytime to move media above your note (or back to the Left Panel). Collapsing the Left Panel or switching sidebar tabs keeps audio playing seamlessly in the background while the Left Activity Bar shows a pulsing **`Radio`** badge with live playback time.
* **Four Synchronized Studio Tabs**:
  * **`Times`**: Navigable index of every `⏱ MM:SS` bookmark in your note with surrounding line context—click any moment to seek straight there.
  * **`Series`**: Navigate playlists and episodes in **YouTube Playlists** and **Podcast RSS / Apple Podcasts** shows with **Prev / Next** controls.
  * **`Script`**: Timestamped transcripts populated via **Fetch YouTube Captions** (Desktop), **Paste**, **`.srt` / `.vtt` / `.txt`** import, or offline **Whisper `AI Transcribe`**, complete with keyword search and 1-click **Insert Quote + Timestamp**.
  * **`Verses`**: Auto-detects spoken Scripture references across transcripts and your note for 1-click **Open in Bible**, **Open in Scripture Atlas**, or **Insert into Note**.
* **Draggable 16:9 Viewport (Mini & Top Dock)**: Drag the handle below the player (`140px–520px`) to resize smoothly or click **`16:9`** to snap cleanly back.

![Watch & Study Multi-Platform Media Dock and Auto-Collected Passages](/screenshots/features-v030/feat_watch_study_dock.webp)

* **Streaming & Podcasts**: Paste links from **YouTube (VOD & Live)**, **Vimeo**, **HLS (`.m3u8`) church streams**, **SermonAudio**, **Open Podcast RSS feeds**, **Apple Podcasts** (auto-resolved to RSS episodes), or direct `.mp3`/`.mp4` URLs.
* **Companion Stopwatch**: Paste **Spotify**, **Twitch**, **Facebook Live**, **Rumble**, or **Zoom** links to run a synchronized Companion Stopwatch with 1-click launch so you can still stamp clickable timestamps.
* **Offline Local Video & Audio**: Play local `MP4, M4V, WebM, MOV, MKV, MP3, M4A, AAC, WAV, OGG, Opus, FLAC` files directly from your drive (collapsing the video keeps audio playing seamlessly, with a 1-click OS Player fallback for uncommon codecs).
* **Clickable Timestamps**: Press `Alt+T` to drop a **`⏱ 14:32`** chip at your cursor, `Alt+P` (or `Ctrl+Shift+Space`) to play/pause, and `Alt+←/→` to seek ±5 seconds. Clicking any timestamp chip later jumps right back to that exact second.

---

## 📚 Study Docs, Books & Presentation Slide Reader

Open the **Study Docs** tab (`FileStack` icon in the Right Activity Bar, inside Mini Mode's header, or inside Mobile's `+` sheet) to read books, slides, and research files side-by-side with your notes—100% locally on your device. Simply **drag and drop** files directly from Windows Explorer, macOS Finder, or Linux onto the Study Docs panel—and switch freely between Study Docs and Bible Reader without losing your open file or page!

![Study Docs Presentation Slide Deck with Embedded Visual, Speaker Notes, and Slide Citations](/screenshots/features-v030/feat_study_docs_slides.webp)

* **PDFs (`.pdf`)**: HiDPI canvas viewer with page jump, zoom (`60%–240%`), **Night Reading Filter**, text extraction, **Quote Page**, and clickable **`📄 p. X`** citation chips.
* **E-Books (`.epub`, `.fb2`)**: Chapter Table of Contents, in-book search, adjustable Sanctuary typography, embedded illustrations, **Quote Selection**, and clickable **`📖 Ch. X`** chips.
* **Presentation Slides (`.pptx`, `.odp`)**: Crisp 16:9 slide cards with bullet hierarchy, embedded images, collapsible **Speaker Notes**, slide jumper strip, **`🎞 Slide X`** citation chips, and **1-Click Import Full Deck Outline**.
* **Word, Text & Tables (`.docx`, `.odt`, `.rtf`, `.md`, `.txt`, `.html`, `.xlsx`, `.csv`, `.tsv`)**: Heading outline jump, multi-sheet Excel tabs, instant row filter search, **Quote Row** (`📊 Row X`), and **Import into Note**.
* **Images & Diagrams (`.jpg`, `.jpeg`, `.png`, `.webp`, `.svg`, `.gif`, `.bmp`, `.avif`)**: Pan, zoom (`25%–400%`), 90° rotation, and 1-click **Insert Image into Note**.
* **Desktop Auto-Resume**: Windows, macOS, and Linux remember your attached file path and last page/slide/chapter per note so clicking any citation chip resumes right where you left off.

![Study Docs PDF Seminary Handout with Clickable Page Citations](/screenshots/features-v030/feat_study_docs_pdf.webp)

---

## 🎧 Offline Neural Audio Bible & Sermon Proof-Listening

Listen to **any** translation in your Bible library—or proof-listen to your own written sermon manuscript—completely free and offline across Desktop, Web, and Android:

![Offline Neural Audio Bible Player Bar with Verse Highlighting and A-B Loop](/screenshots/features-v030/feat_audio_bible_player.webp)

* **Three-Tier Voice Engine (`Settings → Audio & Voices`)**:
  1. **System / OS Voices (0 MB)**: Instant built-in device voices.
  2. **Piper Fast Offline Neural (~60 MB/voice · 3–5× Real-Time)**: Ultra-fast, crystal-clear offline neural narration ideal for Desktop, Web, and Android (**Lessac US**, **Alan British**, **Ryan Deep US**).
  3. **Kokoro-82M Studio Neural (88 MB `q8` / 156 MB `fp16` WASM)**: Multi-threaded offline studio pack with **6 calm narrators** and an automatic **PCM Clarity Guard** for artifact-free audio on every GPU/CPU.
* **Instant Priority Start, Verse Karaoke, A–B Loop & Sleep Timer**: Click the **Speaker (`🔊`)** icon in the Bible Reader or Mini Peek Card to start immediately on your selected verse with smart **Scroll-Yield** (pauses auto-scroll whenever you scroll manually), variable speed (`0.75×–1.5×` presets on the player bar; `0.7×–1.75×` slider in Settings), **A–B Verse Memorization Loop**, and **15/30/60-minute Sleep Timer**.
* **668-Entry Biblical Pronunciation Dictionary & *Selah* Handling**: Automatically guides tricky biblical names, books, and hard-`ch` (`/k/`) words (*Zechariah, Melchizedek, Habakkuk, Nebuchadnezzar, Gethsemane, Caiaphas, Zerubbabel, Ecclesiastes, Hosea, Zephaniah, Colossians, Philemon*, plus case-sensitive *Job*) across both verses and chapter headings, with user-editable **Custom Pronunciations** and configurable **Selah** pause/speak/skip behavior.
* **Gapless Sermon Manuscript Proof-Listening (`🎧` in Editor Header)**: Pre-renders upcoming sentences smoothly in the background ahead of the playhead with a warm **2-voice Narrator + Scripture Quote** pool so blockquoted verses stand apart clearly without pauses between lines, automatically skipping `⏱` timestamps and `📄`/`🎞` document chips.

![Audio & Voices Settings — Piper Fast Offline Neural and Kokoro-82M Studio Packs](/screenshots/features-v030/feat_audio_bible_settings.webp)

---

## 🎙️ Offline Theological Dictation & Voice Notes Studio (3 AI Tiers)

* **Live Inline Dictation (`DICTATE` Toolbar Button or `Ctrl+Shift+R`)**: Speak sermon outlines directly at your cursor with **Adaptive Voice Activity Detection (VAD)**—which flushes cleanly on natural pauses instead of cutting words in half—paired with Parchments' **Theological Speech Normalizer** (*Melchizedek*, *propitiation*, *Habakkuk*, *Thessalonians*, *sanctification*) and automatic spoken Scripture links (`"Hebrews chapter 7 verse 1 to 3"` → `Hebrews 7:1–3`).
* **3 Selectable Offline Speech AI Tiers (`Settings → Audio & Voices`)**:
  1. **Bundled Instant (`Whisper Tiny.en + Biblical Prompt`, 0 MB)**: Always ready offline immediately.
  2. **Fast Live Dictation (`Moonshine Base q8`, ~64 MB)**: 25× real-time CPU speed for ultra-responsive live typing.
  3. **Global Accents Studio (`Whisper Small Multilingual q4`, ~288 MB)**: Highest accuracy for West African, British, Indian, and global accents plus long sermons—plus an optional **Online Browser/OS Speech** toggle when connected.
* **Voice Notes Studio (Zero 30-Second Cutoff)**: Record standalone offline voice memos with acoustic waveforms, variable-speed playback, target folder selection, and full-length local transcription or Re-transcribe (long sermons are segmented at natural pauses so nothing is ever truncated).
* **100% Private Audio**: Offline tiers run strictly on your device—zero recordings are uploaded to external cloud servers.

![Live Inline Theological Dictation and On-Device Voice Studio](/screenshots/features-v030/feat_inline_dictation.webp)

![Three-Tier Offline Dictation & Voice Notes AI Selector in Settings](/screenshots/features-v030/feat_dictation_ai_tiers.webp)

---

## 📖 Lectio Divina & Guided Study Plans

* **5-Stage Contemplative Flow**: `1. Lectio (Reading)` → `2. Meditatio (Meditation)` → `3. Oratio (Prayer)` → `4. Contemplatio (Contemplation)` → `5. Actio (Action)`.
* **Ergonomic Split Study Controls**: Swap Scripture and Journal panes **Left/Right**, launch the **Floating Quick Note**, open inline **Mini Bible** and **Interlinear** chips without leaving stillness, and toggle **Zen Scroll** vs. **Page-by-Page** layouts.
* **6 Study Paradigms, Grace Catch-Up & Reminders**: Choose Canonical One-Year, 24-Chapter Devotional, Single-Book Immersion, Curated Topical, Theological Word Studies, or Chronological plans—with shame-free **"Catch Up"** rescheduling, shareable **WhatsApp reading schedules**, and universal RFC 5545 **`.ics` morning calendar reminders**.

![Lectio Divina Split-Screen Study Mode](/screenshots/features-v030/feat_lectio_mode.webp)

---

## 🎤 Sunday Pulpit Mode & Stage Teleprompter

Transform your laptop, iPad, tablet, or Android phone into a calm, failure-proof stage lectern:
1. Click **Pulpit Mode** in the editor toolbar (or **View > Pulpit Mode**).
2. **Sunday Pulpit Deck (`Alt+1` .. `Alt+4`)**: Your open Document Tabs become instant stage tabs for multi-part sermons, announcements, and liturgy.
3. **Target Countdown & Traffic-Light Pacing**: Set your sermon length; the clock turns **Amber (5 minutes remaining)** and pulses **Red (overtime)** gently without jarring popups.
4. **Stage Mini Bible (`Alt+B`) & Tap-to-Read Modals**: Tap any Scripture link inside your preaching notes to open a high-contrast stage verse sheet without losing your scroll position, or press `Alt+B` for unscripted verses. Wireless clicker black-screen `b` presses are safely ignored.
5. **Auto-Scroll, Paginate & OLED Lighting**: Adjust speed (`-`/`+`), font size (up to `48px`), `Spacebar` pause/resume, wireless foot pedals, and **Standard Dark**, **High-Contrast OLED Amber**, or **Clean Light** themes.

![Sunday Pulpit Presentation Mode Teleprompter](/screenshots/features-v030/feat_pulpit_mode.webp)

---

## 🤝 100% In-App, Zero-Third-Party Note Sharing & Publishing Export

Click **SHARE** in the TopBar (or **Share Note** in any editor header) to share sermons privately with zero cloud servers or third-party relays:

1. **Instant Offline Air-Gap QR & Animated QR Streams**: Beam notes directly device-to-device with zero Wi-Fi or internet by scanning a single QR code or an automatic multi-frame animated QR loop.
2. **Passphrase-Locked `.parchment` Bundles**: Save a formatted note (with embedded assets) as an **AES-256-GCM encrypted `.parchment` file** (PBKDF2-SHA256) safe to send over email, WhatsApp, or USB drive.
3. **Hardened Live Local Wi-Fi Co-Edit & iPad/Browser Follow (Desktop Host)**: Launch Parchments' embedded dual HTTP + WebSocket local server on your Wi-Fi or mobile hotspot so phones, tablets, or study partners can join via QR code or browser link—protected by **Knock-to-Join host approval**, **per-peer Kick controls**, and automatic pre-session backups with 1-click **Restore Backup**.

![Zero-Server Share Note Hub](/screenshots/features-v030/feat_share_airgap.webp)

### Multi-Format Publishing Export
Click the **Export** button (or **File > Export**) to generate publication-ready **Word (`.docx`)**, print-ready **PDF (`.pdf`)**, **Markdown (`.md`)**, **HTML (`.html`)**, or **Plain Text (`.txt`)** files—always pulling directly from the **live editor buffer** (zero 5-second auto-save blind spot), syncing **A4 ↔ US Letter** dimensions, honoring **manual Page Breaks**, preserving **per-paragraph spacing** and RTL Hebrew/Arabic (`dir="auto"`), keeping clean multi-line structure in `.txt`, and offering an optional **"Include Scripture Text"** toggle.

![Multi-Format Export Options Modal](/screenshots/features-v030/feat_export_modal.webp)

---

## ⌨️ Global Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` / `Cmd + K` | Global Command Palette (Notes, Bible, Strong's & Semantic AI) |
| `Ctrl + F` / `Ctrl + H` | In-Note Find & Replace (with Match Case, Replace One & All) |
| `Ctrl + Enter` / `Cmd + Enter` | Insert Manual Page Break (synced across Editor, Print, PDF, Word & `.md`) |
| `Ctrl + 0` / `Cmd + 0` | Reset Editor Font Zoom to `16px` |
| `Ctrl + Shift + R` / `Cmd + Shift + R` | Toggle Live Inline Theological Voice Dictation |
| `Ctrl + N` / `Cmd + N` | New Study / Sermon Template Picker |
| `Ctrl + S` / `Cmd + S` | Save Active Manuscript Immediately |
| `Ctrl + ]` | Toggle Right Study Sidebar (Bible / TSK / Lexicon) |
| `Ctrl + Shift + M` / `Cmd + Shift + M` | Toggle Floating Mini Companion Mode |
| `Ctrl + J` / `Ctrl + L` *(Mini Mode)* | Focus Quick-Scripture Omnibar (`Enter` Peek · `Shift+Enter` Quote · `Alt+Enter` Park) |
| `Alt + T` *(Watch & Study)* | Insert Clickable Sermon Timestamp (`⏱ MM:SS`) |
| `Alt + P` / `Ctrl + Shift + Space` | Play / Pause Docked Sermon Media |
| `Alt + Left` / `Alt + Right` | Seek ±5s in Watch & Study (or Strong's Lexicon Back/Forward History) |
| `Alt + 1` .. `Alt + 4` | Switch Active Notes in Sunday Pulpit Deck |
| `Alt + B` / `Cmd + B` | Open / Close Stage Mini Bible inside Pulpit Mode |
| `Spacebar` *(Pulpit Mode)* | Pause / Resume Teleprompter Auto-Scroll |
| `F1` | Open In-App User Guide Modal |
| `Esc` | Dismiss Modals, Lightbox, Popovers, or Safely Exit Pulpit / Atlas / Focus Mode |
