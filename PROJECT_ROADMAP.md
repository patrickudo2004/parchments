# Parchments: Master Roadmap, Status Tracker & Future Ideas

> **Single Source of Truth** · **Current Release:** `v0.4.1` (December 28, 2026)  
> **App Version Status:** Keeping Parchments focused and battle-tested on `v0.4.1` — new major engines below are intentionally **parked** until real-world feedback guides priority.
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

- [ ] **Rolling Version History / Auto-Snapshots Drawer** *(Top priority)*: Automatic local snapshots for long sermons/papers (e.g., every 5–10 minutes or before major edits) with diff preview and 1-click restore.
- [ ] **Native `.pptx` Scripture Slides Export** *(see [PLUGINS_AND_INTEGRATIONS_BLUEPRINT.md](./PLUGINS_AND_INTEGRATIONS_BLUEPRINT.md#1-powerpoint--keynote--church-slides--native-pptx-export-no-plugin))*: Convert `H1`/`H2` headings, manual `Page Break` dividers, and `[[...]]` verse quotes directly into clean 16:9 `.pptx` slides (`pptxgenjs`) for PowerPoint, Keynote, Google Slides, LibreOffice, or ProPresenter — **without** building a PowerPoint theme editor inside Parchments.
- [ ] **Optional Ephemeral Stage Pen / Laser Overlay (Pulpit Mode)**: A simple clear-glass drawing toggle exclusively inside frozen **Pulpit Mode** / paginated slides so preachers on touch laptops or iPads can circle or highlight a verse live while speaking (auto-clears on `Clear` or `Next Page` — zero text-reflow bugs!).
- [ ] **Optional Toggle for Auto-Renaming `.md` Files on Title Edit**: Helpful for users who open the same Local Folder simultaneously in Obsidian so wiki-links don't break on title edits.

---

## 🧪 Deferred Future Experiments (Build on Separate `exp/*` Branches Only)

*Cool, viable ideas worth testing later ONLY after `v0.4.1` is thoroughly battle-tested and user feedback confirms demand:*

- [ ] **Option B — Standalone Handwritten / Ink Note Type** *(branch: `exp/ink-notes`)*:
  - Isolated note type right alongside **Text Note** and **Voice Note** — **never** ink drawn over reflowing typed text.
  - Blank / lined / dot-grid pages, pressure-sensitive pen (`perfect-freehand`, MIT-licensed ~4 KB), highlighter, eraser, Undo/Redo, 3–4 ink colors, multi-page scroll.
  - Saved as lightweight stroke JSON (for re-editing) + PNG thumbnail inside `.assets/`.
  - *Note:* Remind touch-screen users they can already write directly into normal typed notes offline using built-in OS **S-Pen / Apple Pencil Scribble / Windows Ink** pen-to-text at 0 MB app bloat.
- [ ] **Inline `"Insert Sketch"` Block**: Lightweight embedded quick-sketch card inside typed notes for arrows, sanctuary layouts, or whiteboard diagrams during study/sermons.
- [ ] **Projector / Dual-Window Slide Mode** *(branch: `exp/projector-slides`)*: Reuse Pulpit Mode + `Page Break` + `H1/H2` splitting to drive a clean secondary HDMI/TV output window with Speaker View on the laptop (only pursue if `.pptx` export isn't already enough for churches).
- [ ] **Parchments Local Bridge & Ecosystem Integrations** *(see [PLUGINS_AND_INTEGRATIONS_BLUEPRINT.md](./PLUGINS_AND_INTEGRATIONS_BLUEPRINT.md))*:
  - [ ] Wave 1A: Opt-in **OBS Studio Browser Source** overlay & lower-thirds
  - [ ] Wave 1B: **Elgato Stream Deck** thin controller plugin
  - [ ] Wave 1C / 2A: **Chrome / Edge / Firefox Extension** (hover tooltips + YouTube clipper)
  - [ ] Wave 2B: **Microsoft Word Add-in** (Office.js Task Pane for seminary papers)
  - [ ] Plugin Marketplace & Licensed Library Manager *(original Phase 6+ vision — long-term)*
- [ ] **Expanded AI Study Aids** *(carried forward from early Phase 4 concept — evaluate strictly offline/opt-in)*:
  - [ ] Local AI-assisted sermon outlining from transcripts
  - [ ] Cross-note Personal Knowledge Graph linking related studies over time

---

## ⛔ Explicitly Parked / Out of Scope for Parchments Core

*Deliberate guardrails to keep Parchments calm, fast, and maintainable:*

- **Drawing / Inking Directly Over Editable Typed Text** — breaks whenever fonts, edits, A4↔Letter, or mobile viewports reflow text.
- **Full Rnote / GoodNotes / Infinite-Canvas Competitor** — if ever pursued, build as a **separate GitHub repository** rather than inside Parchments.
- **Bundled Offline Handwriting OCR / HTR (`TrOCR` / `Tesseract.js`)** — heavy (~100–250 MB+ models), requires line segmentation, and still struggles on cursive notes. Rely on OS built-in handwriting panels first; revisit only on strong user demand.
- **Full PowerPoint Theme/Animation Builder** — better handled in PowerPoint/Keynote/Canva after clean `.docx` / `.pptx` export.
- **Centralized Cloud Relay / Mandatory User Accounts** — violates Parchments' zero-cloud, zero-telemetry offline-first promise.

---

*Last audited & updated: December 30, 2026 (`v0.4.1` baseline).*
