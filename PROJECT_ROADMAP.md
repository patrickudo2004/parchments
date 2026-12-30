# Parchments: Master Roadmap, Status Tracker & Future Ideas

> **Single Source of Truth** · **Current Release:** `v0.4.1` (December 28, 2026)  
> **App Version Status:** Keeping Parchments focused and battle-tested on `v0.4.1` (**2–4 week bake window / 2–4 Sunday cycles**, bugfix-only patches) — new major engines below are intentionally **parked** until real-world feedback guides priority.
>
> *Historical / Companion Docs:*
> - [PLUGINS_AND_INTEGRATIONS_BLUEPRINT.md](./PLUGINS_AND_INTEGRATIONS_BLUEPRINT.md) — Deferred external ecosystem architecture (OBS, Stream Deck, Browser Extension, MS Word Add-in, native `.pptx` export).
> - [IMPLEMENTATION_ROADMAP.md](./IMPLEMENTATION_ROADMAP.md) — Original Dec 2024 Week 1 setup snapshot (archived).
> - [TASK_CHECKLIST.md](./TASK_CHECKLIST.md) — Early prototype checklist frozen Feb 13, 2026 (archived; superseded by this file).
> - [PHASE_5_DISCUSSION.md](./PHASE_5_DISCUSSION.md) — Historical cloud-relay design note (superseded by zero-server Air-Gap QR, `.parchment` bundles & Local Wi-Fi Co-Edit).

---

## ✅ Shipped & Live (`v0.1` → `v0.4.1`)

### Foundation, Storage & Editor Core
- [x] **Local-First Multi-Platform Architecture**: React 19 + TypeScript + Vite web/PWA, **Tauri v2** Desktop (Windows / macOS / Linux), and **Capacitor v8** Android APK.
- [x] **3 Storage Modes & 30-Day Trash**: Local Computer `.md` Folder (Obsidian/VS Code/Git compatible with `.assets/images/`), persistent Android `Documents/Parchments` folder, and AES-GCM encrypted browser IndexedDB with 1-click non-destructive migration & Trash recovery.
- [x] **Rich Text & Markdown Editor (TipTap 3)**: Bundled **Merriweather** serif & Inter fonts, **IDE Document Tabs** (drag-to-reorder, pin, per-tab scroll memory), **Resizable GFM Tables** (cell-to-cell `Tab`/`Shift+Tab`), collapsible YAML frontmatter, **6 App-Wide Sanctuary Themes** (Linen, Paper, Sepia, Cosmic Navy, Midnight, OLED).
- [x] **Editorial Typing, Pagination & Lossless Exports (`v0.4.1`)**:
  - [x] Single clean Undo/Redo history (`undoRedo: false` with Collaboration) + gated/debounced solo Yjs mirroring.
  - [x] **Per-Paragraph Line & Gap Spacing** (`Default`, `1.0–2.0`, `Tight–Wide` + 1-click `Apply as default`).
  - [x] **Manual Page Breaks (`Ctrl+Enter`)**, non-destructive **Visual Page Guides** (ON by default, easy toggle), **Status Bar `Page X of ~Y` Jump Popover**, and privacy-safe **offline A4 ↔ US Letter** auto-detection.
  - [x] **In-Note Find & Replace (`Ctrl+F` / `Ctrl+H`)**, live `useEditorState` toolbar highlights, `Normal (¶)` button, Word-style Heading `Backspace` downgrade, and `40vh` bottom typewriter buffer.
  - [x] **Live-Buffer Multi-Format Export** (`.docx`, `.pdf`, `.md`, `.html`, multi-line `.txt`) with synced A4/Letter dimensions, RTL Hebrew/Arabic (`dir="auto"`), footer page numbers, and clean `@media print`.
  - [x] **Lossless Local `.md` Round-Tripping** (blank lines, empty headings, `<h1><br>`, task lists, alignment, straight quotes, JSON frontmatter, metadata comments) & safe paste style allowlist.
  - [x] Honest `UNSAVED CHANGES` indicator, live-title `Ctrl+S`, debounced word counts & scroll persistence, and mark-preserving `TextCase` transforms.

### Bible Intelligence, Original Languages & Search
- [x] **Two-Tier Bible Library**: YouVersion Platform publisher-licensed online streaming (NIV, NASB 2020, AMP & 1,400+ languages) + 1,500+ offline Bibles (HelloAO) + custom XML/USFM/JSON importers (AES-GCM encrypted `ENC::v1::` storage).
- [x] **4-Column Synchronized Parallel Reader** & **Multi-Verse Selection** (`Shift+Click` ranges, `Ctrl/Cmd+Click` cherry-pick, Standard / SBL / Chicago citations).
- [x] **STEPBible Hebrew & Greek Interlinear** (`TAHOT` / `TAGNT`, 446,917 tokens, optional RTL toggle) + **14,289 Strong's Entries** with zero-bloat spoken pronunciation audio & root cross-ref history.
- [x] **Smart Scripture Auto-Linking & `[[Auto-Quotes]]`**: Roman numeral fixes (`II`/`III`), word-boundary false-positive guards, bold/italic mark preservation (`tr.addMark`), and position-mapped async `[[John 3:16]]` quoting without focus theft.
- [x] **500k+ TSK Cross-References**, **Matthew Henry Commentary**, **Easton's Dictionary**, **Research Pins Sidebar**, **Document Outline** (drag-to-reorder & section focus), **Canonical "By Book" Concordance**, and **`Ctrl+K` Command Palette** (with offline `all-MiniLM-L6-v2` semantic search).

### Visual Atlas, Devotional & Preaching Studios
- [x] **Scripture Atlas — 8 Interactive Visual Studios (`v0.3.0`, keyboard focus fixed `v0.4.1`)**: Cross-Ref Halo/Arc/Canon Wall (310,231 links @ 60 FPS), Threads Reader, 2D Natural Earth + Zero-Key OpenFreeMap Bible Map (31 journeys, 6 empires, 12 tribes, 26 battles), 14/14 Illustrated Scale Cutaways + Weights/Currency Converter, Patriarch Lifespans with fatherhood markers & mouse timeline scrubber, Family Trees & Kings/Prophets, Master BC–AD Timeline / Hebrew & Greek Calendar, and Study Vault.
- [x] **Lectio Divina & Guided Study Plans**: 5-stage devotional studio, Left/Right pane swap, Floating Quick Note, WhatsApp plans, and `.ics` reminders.
- [x] **Sunday Pulpit Mode**: `Alt+1..4` Sunday Deck synced from open tabs, Stage Mini Bible (`Alt+B`), In-Pulpit Scripture modal, countdown pacing timer, OLED Amber theme, clicker safety, Auto-Scroll, and fixed 1.0-viewport `Paginate`.

### Companion, Media, Study Docs, Audio & Dictation (`v0.4.0`)
- [x] **Mini Companion Mode (`Ctrl+Shift+M`)**: Quick-Scripture Omnibar (`Ctrl+J`), 1-Click Sermon Starter, Auto-Collected Passages, Web Document PiP, 4-corner snap, and Windows native unfocused see-through opacity with sleep/wake persistence.
- [x] **Left-Panel Watch & Study Studio**: YouTube VOD/Live/Playlists, Vimeo, HLS `.m3u8`, SermonAudio, Podcasts RSS & local files across **Times · Series · Script · Verses** tabs with persistent background playback & `Alt+T` timestamps.
- [x] **Offline Study Docs & Slide Reader**: Drag-and-drop PDF (Night Filter), EPUB/FB2, PPTX/ODP slides (with speaker notes & Import Full Deck), DOCX/ODT/RTF, XLSX/CSV & images with clickable `📄 p. X` / `🎞 Slide X` chips.
- [x] **Offline Neural Audio Bible & Proof-Listening**: OS voices + **Piper TTS** (~60 MB/voice) + **Kokoro-82M** (88 MB q8 / 156 MB fp16) with 668-entry Biblical Pronunciation dictionary, *Selah* pause rules, A–B loop, sleep timer & 2-voice Scripture quote narration.
- [x] **3-Tier Offline Dictation AI & Uncapped Voice Notes**: Bundled Whisper Tiny.en (`0 MB`), Moonshine Base q8 (`~64 MB`), and Whisper Small Multilingual q4 (`~288 MB`) with Adaptive VAD pause splitting and Theological Speech Normalization.

### Privacy-First Zero-Server Sharing (`v0.2.24`)
- [x] **Offline Air-Gap QR & Animated Multi-Frame QR Streams** (zero Wi-Fi/internet needed).
- [x] **AES-256-GCM Passphrase-Locked `.parchment` Bundles**.
- [x] **Hardened Live Local Wi-Fi Co-Edit & iPad/Browser Follow** (embedded Rust HTTP+WebSocket server, Knock-to-Join approval, Kick controls, pre-session backups & 1-click Restore).

---

## 🎯 Near-Term Priority Ideas (High Value · Low Bloat)

*Items that directly protect existing users or solve common Sunday/seminary workflows without turning Parchments into a bloated suite:*

- [ ] **Lightweight Export Previews inside `ExportOptionsModal`**:
  - For **`.docx` / `.pdf` / `.html`**: Fast miniature Page 1 preview reflecting **A4 vs. US Letter** proportions, expanded vs. unexpanded Scripture quotes, and estimated page count — plus an on-demand **"Preview Full PDF"** button (avoids heavy live full-doc PDF rebuilds on every click).
  - For **`.md` / `.txt`**: Scrollable snippet preview of the first ~25 lines of actual exported output.
- [ ] **Native `.pptx` Scripture Slides Export** *(see [PLUGINS_AND_INTEGRATIONS_BLUEPRINT.md](./PLUGINS_AND_INTEGRATIONS_BLUEPRINT.md#1-powerpoint--keynote--church-slides--native-pptx-export-no-plugin))*: Convert `H1`/`H2` headings, manual `Page Break` dividers, and `[[...]]` verse quotes directly into clean 16:9 `.pptx` slides (`pptxgenjs`) with stacked miniature slide previews and a simple 2-palette switcher (`Linen Light` / `Midnight Dark`) — **without** building a PowerPoint theme editor inside Parchments.
- [ ] **Mini Bible / Bible Reader "Spotlight Freeze" + Ephemeral Stage Pen Overlay → Pulpit / Second Screen**: Selecting a specific phrase (e.g., *"For God so loved"* inside `John 3:16`) **or** scrolling through a list of verses from the **Bible Reader** or **Mini Bible** opens a frozen Spotlight view that softly dims surrounding words in Antique Gold — **with the exact same floating bottom Ephemeral Stage Pen overlay as Pulpit Mode** (Pointer, Pen, Highlighter, colors, Clear Ink — mouse, touch, or stylus) so speakers can circle one line, highlight another, and mirror live to a **Second Screen / Stage View** while teaching. Auto-clears on `Clear` or advancing to the next verse.
- [ ] **Pulpit Mode Ephemeral Stage Pen Overlay (Mouse + Touch + Stylus — General)**: Available directly inside Pulpit Mode for **everyone** (works with a mouse, trackpad, touchscreen, or stylus — no pen-only restriction!). Clear-glass temporary ink layer over the frozen preaching view (shared component with **Spotlight Freeze** above) to circle, underline, or highlight live while speaking; auto-clears on `Clear Ink` or turning pages (zero text-reflow bugs).
- [ ] **Pulpit Mode "Share / Mirror to Second Screen"**: Clean audience-facing output window (HDMI / TV / projector or existing Local Wi-Fi browser follower) showing crisp sermon text, spotlighted verse phrases (from **Bible Reader** / **Mini Bible**), and **live mirrored pen circles/highlights** — while keeping the presenter's timer, Sunday Deck (`Alt+1..4`), and controls private on the main screen.
- [ ] **Optional Toggle for Auto-Renaming `.md` Files on Title Edit**: Helpful for users who open the same Local Folder simultaneously in Obsidian so wiki-links don't break on title edits.

---

## 🧪 Deferred Future Experiments (Build on Separate `exp/*` Branches Only)

*Cool, viable ideas worth testing later ONLY after `v0.4.1` is thoroughly battle-tested (2–4 weeks) and user feedback confirms demand:*

- [ ] **Synchronized Original-Language Reader (`Scripture Atlas` 9th Studio: `Original Texts`)** *(branch: `exp/original-reader`)*:
  - Full-width dual-pane reader inside **Scripture Atlas** pairing **Original / Ancient Texts** (**Hebrew WLC / `TAHOT`**, **Greek NT / `TAGNT`**, **LXX Septuagint**, **Latin Vulgate**) side-by-side with your chosen **English translation** with smooth bidirectional synchronized scrolling.
  - **Deterministic Word Highlight Sync (No AI):** Selecting a Hebrew or Greek word highlights its matching English word(s) automatically via shared **Strong's IDs** (`H7462` / `G4166`) wherever both sides carry Strong's tags; gracefully falls back to smooth verse-level sync for untagged translations.
  - **Right-Side Strong's & Pronunciation Inspector:** Clicking any original word opens meaning, Strong's ID, morphology, transliteration, root history, and Parchments' built-in zero-bloat **single-word spoken pronunciation**.
  - **Optional Human Chapter Audio (Future / Opt-In Only):** Do **not** force Biblical Hebrew, Koine Greek, or Latin through English neural TTS. Support full-chapter original-language audio only as opt-in streaming or cached downloads of openly licensed **human recordings** (0 MB bundled).
  - *Note:* High-resolution scroll scans (e.g., Great Isaiah Scroll) require separate size & licensing review before bundling.
- [ ] **Staged Global App UI Localization (`i18n`)** *(branch: `exp/ui-i18n`)*:
  - Keep **App UI language** clearly separate from **Bible translation language** (which already supports 1,400+ languages).
  - **Stage 1:** Extract hardcoded English UI labels into a clean `en.json` catalog (e.g., `react-i18next` or lightweight JSON dictionary).
  - **Stage 2:** Ship **2–3 high-impact languages** (e.g., **Spanish, Portuguese, French**) reviewed by native speakers so theological labels (*Pulpit Mode*, *Lectio Divina*, *Strong's*) read naturally, followed by optional **RTL UI mirroring** for Arabic/Hebrew.
- [ ] **Option B — Standalone Handwritten / Ink Note Type + Opt-In "Transcribe Ink"** *(branch: `exp/ink-notes`, modeled on **Voice Notes**)*:
  - **Stage 1 (Ink Note):** Isolated note type right alongside **Text Note** and **Voice Note** — **never** ink drawn over reflowing typed text. Blank / lined / dot-grid pages, pressure-sensitive pen (`perfect-freehand`, MIT-licensed ~4 KB), highlighter, eraser, Undo/Redo, 3–4 ink colors, multi-page scroll, saved as lightweight stroke JSON (for re-editing) + PNG thumbnail inside `.assets/`.
  - **Stage 2 (Opt-In Offline Ink → Searchable Transcript):** Mirror the **Voice Notes** architecture — keep original handwriting strokes untouched on top and offer an **opt-in downloadable AI pack** (e.g., `TrOCR` via `transformers.js`, leveraging live pen **stroke timing & order** for much cleaner line grouping than flat photo OCR!) that generates a separate searchable plain-text transcript copy underneath/beside the sketch.
  - *Note:* Remind touch-screen users they can already write directly into normal typed notes offline using built-in OS **S-Pen / Apple Pencil Scribble / Windows Ink** pen-to-text at 0 MB app bloat.
- [ ] **Inline `"Insert Sketch"` Block**: Lightweight embedded quick-sketch card inside typed notes for arrows, sanctuary layouts, or whiteboard diagrams during study/sermons.
- [ ] **Projector / Dual-Window Slide Mode** *(branch: `exp/projector-slides`)*: Reuse Pulpit Mode + `Page Break` + `H1/H2` splitting to drive a clean secondary HDMI/TV output window with Speaker View on the laptop (only pursue if `.pptx` export isn't already enough for churches).

---

## ⛔ Explicitly Parked / Out of Scope for Parchments Core

*Deliberate guardrails to keep Parchments calm, fast, Spirit-led, and maintainable:*

- **AI-Generated Sermon Topics & Outlines** — deliberately excluded by conviction. Sermon preparation and Scripture meditation belong to the Holy Spirit and the human preacher; AI in Parchments is strictly limited to mechanical accessibility tools (speech-to-text dictation & offline Audio Bible).
- **AI Note Auto-Linking / Personal Knowledge Graph** — previously explored and removed due to local AI fragility and noisy suggestions. Parchments relies on fast, deterministic `[[wiki-links]]`, tags, TSK cross-references, Canonical "By Book", and `Ctrl+K` search instead.
- **Rolling Version History / Auto-Snapshots Drawer** — removed as a priority to avoid UI clutter and complexity. Parchments already provides Undo/Redo, 30-day Trash recovery, and plain `.md` Local Folder storage (compatible with Git, OneDrive, Time Machine, and Windows File History).
- **External Plugin Ecosystem (Browser Extension, MS Word Add-in, OBS, Stream Deck)** — removed from the active roadmap to avoid maintaining 4+ store listings, localhost/CORS friction, and bloat. Archived for reference only in [PLUGINS_AND_INTEGRATIONS_BLUEPRINT.md](./PLUGINS_AND_INTEGRATIONS_BLUEPRINT.md).
- **Forced Neural TTS for Full-Chapter Biblical Hebrew / Koine Greek / Latin** — standard English offline TTS models butcher *niqqud* vowel pointing, Koine Greek, and Latin. Rely on built-in single-word Strong's pronunciation and opt-in human recordings instead.
- **Drawing / Inking Directly Over Editable Typed Text** — breaks whenever fonts, edits, A4↔Letter, or mobile viewports reflow text.
- **Full Rnote / GoodNotes / Infinite-Canvas Competitor** — if ever pursued, build as a **separate GitHub repository** rather than inside Parchments.
- **Mandatory / Always-Bundled Offline Handwriting OCR / HTR (`TrOCR` / `Tesseract.js`)** — heavy (~100–250 MB+ models) and still struggles on cursive diagrams. Must stay strictly **opt-in downloadable** (Stage 2 of `exp/ink-notes`, parallel to Voice Notes) and rely on OS built-in handwriting panels by default.
- **Full PowerPoint Theme/Animation Builder** — better handled in PowerPoint/Keynote/Canva after clean `.docx` / `.pptx` export.
- **Centralized Cloud Relay / Mandatory User Accounts** — violates Parchments' zero-cloud, zero-telemetry offline-first promise.

---

*Last audited & updated: December 30, 2026 (`v0.4.1` baseline).*
