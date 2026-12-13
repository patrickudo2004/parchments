# Parchments Plugins & External Integrations Blueprint

> **Status**: Deferred Reference Architecture (Hold until Mini Mode + Offline Neural Audio Bible are built, tested, and merged).
> **Purpose**: Comprehensive, implementation-ready product, UX, security, and systems blueprint for extending Parchments into external apps used by Bible students, pastors, seminarians, teachers, and church media teams—**without overcrowding Parchments' core sanctuary UI**.
> **Baseline Codebase**: Parchments `v0.3.0` (`Tauri v2` desktop with Rust `tokio`/`tokio-tungstenite`, `Capacitor v8` mobile, `React 19`/`Vite` web, `Dexie` AES-GCM encrypted IndexedDB, `Tiptap` editor, `GPL-3.0-or-later`).

---

## Table of Contents

1. [Core Philosophy: The "Sanctuary Purity" Rule](#1-core-philosophy-the-sanctuary-purity-rule)
2. [Ecosystem Map: What Apps Users Actually Use](#2-ecosystem-map-what-apps-users-actually-use)
3. [The Strategic Shortcut: One `Parchments Local Bridge`](#3-the-strategic-shortcut-one-parchments-local-bridge)
4. [Deep-Dive 1: OBS Studio & Dual-Monitor Church Stage Projection](#4-deep-dive-1-obs-studio--dual-monitor-church-stage-projection)
5. [Deep-Dive 2: Elgato Stream Deck & Hardware Controllers](#5-deep-dive-2-elgato-stream-deck--hardware-controllers)
6. [Deep-Dive 3: Browser Extension (Chrome / Edge / Firefox — YouTube, Twitch & Web)](#6-deep-dive-3-browser-extension-chrome--edge--firefox--youtube-twitch--web)
7. [Deep-Dive 4: Microsoft Word Add-in (Office.js — Seminary & Authors)](#7-deep-dive-4-microsoft-word-add-in-officejs--seminary--authors)
8. [Deep-Dive 5: Smarter Alternatives (Where NOT to Build a Plugin)](#8-deep-dive-5-smarter-alternatives-where-not-to-build-a-plugin)
9. [Deep-Link URI Protocol (`parchments://`)](#9-deep-link-uri-protocol-parchments)
10. [UI Hygiene & Anti-Overcrowding Guardrails](#10-ui-hygiene--anti-overcrowding-guardrails)
11. [Repository Layout, Security, Licensing & Testing Checklist](#11-repository-layout-security-licensing--testing-checklist)
12. [Recommended Phased Execution Roadmap](#12-recommended-phased-execution-roadmap)

---

## 1. Core Philosophy: The "Sanctuary Purity" Rule

Parchments' superpower is its identity as a **calm, local-first digital sanctuary for deep Bible study and sermon writing**. The single biggest risk of adding plugins and external integrations is turning Parchments into a cluttered Swiss Army knife filled with broadcast buttons, webhook indicators, and panels that 90% of daily Bible readers never need.

Every integration described in this document MUST obey four non-negotiable product rules:

1. **Zero Default UI Clutter**: Out of the box, Parchments shows **zero** OBS, Stream Deck, Twitch, Word, or Bridge controls in the Activity Bar, Editor Toolbar, or Bible Header.
2. **Progressive Disclosure via `Settings → Integrations`**: All bridge/broadcast capabilities live quietly behind an opt-in settings tab and are **OFF by default**. Contextual actions (e.g., *"Send to Stage / OBS"*) only appear in verse action menus, Pulpit Mode, or the Command Palette (`Ctrl+K`) when the user explicitly enables that integration.
3. **External Surfaces Act as Front Doors, Not Forks**: A Browser Extension or MS Word Add-in should never duplicate Parchments' entire codebase. It should stay thin, solve one high-frequency external pain point cleanly, and feed users naturally into the full Parchments app.
4. **Zero Cloud Dependency & Zero Recurring Server Bills**: Every integration runs **locally** (via `127.0.0.1` loopback or bundled lightweight static data) or static HTTPS hosting (Vercel) with zero backend databases, zero user telemetry, and zero SaaS hosting liability.

---

## 2. Ecosystem Map: What Apps Users Actually Use

Different segments of Parchments' audience live in distinct external apps. Before building any integration, evaluate it against real user workflows, maintenance burden, and store-review friction.

| Persona | Primary External Apps | Core Pain Point | Integration Mechanism | Maintenance Burden | Recommended Priority |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Church Media / AV Teams & YouTube Bible Teachers** | **OBS Studio**, church dual-monitor projectors, Zoom/vMix | Getting clean, broadcast-ready Scripture lower-thirds, parallel Greek/English, or Atlas visuals onto stream/screen without $400/yr ProPresenter | Built-in OBS Browser Source URL served by `Parchments Local Bridge` (zero C++ plugin, zero app store!) | **Very Low** | **Wave 1A** |
| **Solo Bible Streamers & Tech Volunteers** | **Elgato Stream Deck**, Bitfocus Companion | Stepping through prepared sermon verses and toggling overlays live without Alt+Tabbing | Thin Stream Deck plugin (`sdPlugin`) calling Local Bridge WebSocket | **Low** | **Wave 1B** |
| **Everyday Students & Online Sermon Watchers** | **Chrome, Edge, Firefox** (YouTube, Twitch, blogs, Reddit, X, online commentaries, Google Docs) | Hovering Bible references anywhere on the web; clipping quotes; sending YouTube sermons straight to Parchments Watch & Study | Manifest V3 Browser Extension (`chrome.sidePanel` + content tooltips + `parchments://` deep links) | **Medium** | **Wave 1C / 2A** |
| **Seminary Students, Scholars & Authors** | **Microsoft Word**, Zotero | Formatting Scripture blockquotes in SBL/Turabian style, inserting Greek/Hebrew word-study footnotes, verifying all citations in a 40-page thesis | Office.js React Task Pane Add-in hosted on Vercel + optional Bridge sync | **Medium–High** (AppSource review) | **Wave 2B** |
| **Sunday School Teachers & Speakers** | **PowerPoint, Keynote, Canva** | Turning sermon outline + Scripture quotes into clean presentation slides | **NOT a plugin** — native `.pptx` export right inside Parchments Export Modal (`pptxgenjs`) | **Very Low** | **Wave 2** (Core Export) |
| **PKM / Knowledge-Base Users** | **Obsidian, Logseq** | Keeping Bible notes portable across markdown vaults | **NOT a plugin** — clean YAML frontmatter & Markdown interoperability in Parchments' existing Local Folder Vault | **Very Low** | **Ongoing** |
| **Collaborative Ministry Teams** | **Google Docs, Notion** | Quick Scripture lookup inside web docs | Covered initially by the **Chrome Extension**; only build an official Workspace Add-on later if user demand justifies Google OAuth review | **High** (OAuth verification) | **Wave 3 / Defer** |
| **Live Stream Communities** | **Twitch, YouTube Live, Discord** | Viewers requesting `!verse John 3:16` in chat | Optional **local** host-run adapter inside Bridge with mandatory Moderator Approval Queue (never a centralized cloud bot) | **Medium–High** (API churn) | **Wave 3 / Defer** |

---

## 3. The Strategic Shortcut: One `Parchments Local Bridge`

### Why One Bridge Beats Six Standalone Plugins

If you build six independent plugins—each shipping its own Bible database, reference parser, Strong's lexicon, encryption logic, and settings—bug fixes and version updates will fracture across six repos and burn you out.

Instead, leverage what **already exists inside Parchments Desktop** (`src-tauri/Cargo.toml` and `src-tauri/src/sync_server.rs`):
- Parchments Desktop **already bundles** `tokio = { version = "1", features = ["full"] }`, `tokio-tungstenite = "0.24"`, `futures-util = "0.3"`, and `rand = "0.8"`.
- `src-tauri/src/sync_server.rs` already demonstrates Tauri-managed HTTP + WebSocket server lifecycle, bearer-token authentication, peer approval, and live state snapshots.

By adding one clean, opt-in Rust module (`src-tauri/src/bridge_server.rs`), **Parchments Desktop becomes the single source of truth** for:
- All installed Bible translations (including user-imported USFM/JSON Bibles)
- Decrypted verse text (honoring the `ENC::v1::` decryption invariant in `GEMINI.md`)
- STEPBible Interlinear Greek/Hebrew & Strong's Lexicon
- Scripture Atlas visual presets
- The active Sermon Note's verse cue queue & note inbox

---

### Architecture Overview

```text
                       ┌─────────────────────────────────────────────┐
                       │         Parchments Desktop (Tauri v2)       │
                       │  React UI + Dexie (AES-GCM) + Rust Backend  │
                       │                                             │
                       │  ┌───────────────────────────────────────┐  │
                       │  │   Parchments Local Bridge (Opt-In)    │  │
                       │  │   http://127.0.0.1:17777  (REST/HTML) │  │
                       │  │   ws://127.0.0.1:17777/ws/v1/events   │  │
                       │  └───────────┬──────────────┬────────────┘  │
                       └──────────────┼──────────────┼───────────────┘
                                      │              │
        ┌──────────────────┬──────────┴───┐      ┌───┴───────────┬──────────────────┐
        ▼                  ▼              ▼      ▼               ▼                  ▼
  OBS Studio         Dual-Monitor     Elgato Stream        Chrome / Edge        MS Word
 Browser Source     Stage Projector       Deck              Extension         Office.js Pane
 (/overlay)            (/stage)        (sdPlugin)       (SidePanel/Clip)      (Optional Sync)
```

---

### Bridge Security Model (Mandatory)

Exposing a localhost port on a user's machine carries real security risks (cross-site localhost attacks, malicious web pages probing `127.0.0.1`). The Bridge MUST enforce every guard below:

1. **Off by Default**: Never binds any socket unless the user explicitly enables `Settings → Integrations → Enable Local Bridge`.
2. **Loopback-Only Binding by Default**: Binds strictly to `127.0.0.1` (default port `17777`, auto-fallback or user-configurable if busy). Only bind to LAN IP (`0.0.0.0` / detected LAN adapter) if the user explicitly checks **"Allow LAN Stage/Tablet Control"** with an additional pairing PIN.
3. **Cryptographically Random Pairing Token**: Generated via Rust `rand` (32 bytes hex) on first enable, stored locally in Tauri app config, with a 1-click **"Rotate Token"** button.
   - REST requests require `Authorization: Bearer <token>`.
   - OBS Browser Source & WebSocket endpoints accept `?token=<token>` (with URL redaction in logs).
4. **Strict CORS & `Origin` Allowlist**:
   - Reject arbitrary web origins (`https://evil-site.com` cannot call `fetch('http://127.0.0.1:17777/...')`).
   - Only permit exact allowlisted origins:
     - `chrome-extension://<published-extension-id>` / `moz-extension://<id>`
     - `https://parchments.vercel.app` (for MS Word Office.js pane)
     - `http://127.0.0.1:17777` (for built-in `/overlay` and `/stage` pages)
     - Requests with no `Origin` header (OBS CEF Browser Source, Stream Deck Node daemon, curl) MUST present a valid Bearer/query token.
5. **Scoped Client Permissions**:
   - `read:scripture` — Lookup verses, Strong's, cross-references (read-only).
   - `control:stage` — Advance/show/hide OBS & Stage cue queue.
   - `write:inbox` — Append web clips or sermon bookmarks into a dedicated `Inbox` / active note (never allow silent deletion or overwrite of existing notes!).
6. **Encryption Invariant (`GEMINI.md` Compliance)**:
   - Because `db.bibleVerses` is AES-GCM encrypted (`ENC::v1::`) in IndexedDB inside the WebView, Rust should **not** read raw IndexedDB files directly.
   - Instead, when a Bridge request asks for scripture text (e.g., `GET /api/v1/bible/lookup?ref=Rom+8:28&version=bsb`), the Rust bridge emits an internal Tauri request event (`bridge:rpc-request`) to the WebView frontend → frontend resolves & decrypts via `decryptVerseText` / `decryptVerses` (falling back to KJV if the requested translation lacks OT/NT) → returns clean plaintext payload back through a oneshot channel to Rust!
   - Benefit: **Zero duplicate Bible database, zero decryption logic duplicated in Rust, guaranteed 100% parity with user-imported Bibles and custom settings.**

---

### Local Bridge API Specification (`v1`)

#### REST Endpoints (`http://127.0.0.1:17777/api/v1/...`)

| Method & Endpoint | Scope | Request / Query | Response Payload |
| :--- | :--- | :--- | :--- |
| `GET /health` | None (or token) | — | `{ "app": "parchments", "version": "0.x.x", "bridgeVersion": 1, "stageActive": true }` |
| `GET /bible/versions` | `read:scripture` | — | `[{ "id": "kjv", "name": "King James Version", "abbr": "KJV", "hasOT": true, "hasNT": true }]` |
| `GET /bible/lookup` | `read:scripture` | `?ref=Rom+8:28-30&version=bsb` | `{ "reference": "Romans 8:28-30", "version": "BSB", "fallbackUsed": false, "verses": [{ "book": "Romans", "chapter": 8, "verse": 28, "text": "..." }] }` |
| `GET /bible/search` | `read:scripture` | `?q=shepherd&version=kjv&limit=20` | `{ "results": [{ "ref": "Psalm 23:1", "text": "..." }] }` |
| `GET /strongs/:id` | `read:scripture` | `/strongs/G26` | `{ "id": "G26", "lemma": "ἀγάπη", "translit": "agapē", "pron": "...", "gloss": "love" }` |
| `GET /stage/state` | `control:stage` | — | Current live overlay item, visibility (`visible: boolean`), theme preset, cue queue array, current index |
| `POST /stage/present` | `control:stage` | `{ "type": "scripture", "ref": "John 3:16", "version": "bsb", "layout": "lower-third" }` | Updates live overlay & broadcasts `stage.updated` WS event |
| `POST /stage/cue/:action` | `control:stage` | `action` = `next` \| `prev` \| `toggle` \| `clear` \| `goto` (`{ "index": 2 }`) | Updates active cue & broadcasts WS event |
| `POST /notes/clip` | `write:inbox` | `{ "sourceUrl": "...", "sourceTitle": "...", "timestampSec": 872, "excerpt": "...", "detectedRefs": ["Rom 8:28"], "target": "active" \| "inbox" }` | `{ "ok": true, "noteId": "..." }` |

#### WebSocket Events (`ws://127.0.0.1:17777/ws/v1/events?token=...`)

- **Server → Client Broadcasts**:
  - `stage.updated` — Fired instantly (<15 ms) when active verse, slide page, layout, or visibility changes (drives OBS overlays and Stream Deck LCD button titles).
  - `queue.updated` — Fired when user edits or loads a new Sermon Note's verse cue list.
  - `reader.focus_changed` — Optional event when user navigates to a new passage in Parchments (enables "Follow Reader" live mode).
  - `dictation.state_changed` — Reflects mic active/idle status on Stream Deck button.
- **Client → Server Commands**:
  - `{ "cmd": "stage.next" }`, `{ "cmd": "stage.prev" }`, `{ "cmd": "stage.toggle" }`, `{ "cmd": "stage.clear" }`
  - `{ "cmd": "stage.cycle_version", "versions": ["kjv", "bsb", "tr"] }`
  - `{ "cmd": "stage.present_ref", "ref": "Psalm 23:1-3" }`
  - `{ "cmd": "note.insert_timestamp" }`

---

## 4. Deep-Dive 1: OBS Studio & Dual-Monitor Church Stage Projection

### Why This Is Wave 1A (Highest Impact, Lowest Friction)

- **Zero native C++ OBS plugin needed**: OBS Studio natively embeds Chromium via **Browser Sources**. Users simply add a Browser Source pointing to `http://127.0.0.1:17777/overlay?token=...`, set `1920×1080`, and they are live in 30 seconds.
- **Zero app-store gatekeeping**: Ships directly inside Parchments Desktop with zero third-party review queues.
- **Natural extension of Sunday Pulpit Mode**: Pastors already preach from Pulpit Mode. Enabling **"Broadcast / Stage Output"** lets a small church project Scripture onto a sanctuary TV/projector (via a second desktop window or `/stage`) or stream directly into OBS—giving budget-constrained churches a free, offline alternative to $399+/yr projection software.
- **Organic word-of-mouth**: Every livestream or YouTube Bible teaching video displaying Parchments' unmistakable warm-gold/obsidian typography or Scripture Atlas maps subtly showcases Parchments to viewers every week.

### Built-In Broadcast Layouts (`/overlay` & `/stage`)

1. **Lower-Third Broadcast Bar** (Default for OBS Livestreams)
   - Transparent alpha background (`background: transparent`) so the preacher stays fully visible.
   - Positioned inside **Broadcast Title-Safe Margins** (5% inset from bottom/sides so YouTube/Facebook progress bars never clip the verse).
   - Smooth 300 ms GPU-composited slide/fade transitions (`transform` + `opacity` only—60 FPS, zero OBS dropped frames).
   - Displays: Verse text (auto-scaled typography), Reference badge (`Romans 8:28`), Translation pill (`BSB`), and subtle optional church/channel watermark off by default.
2. **Full-Screen Sanctuary Projection** (`/stage`)
   - High-contrast, large-print display tuned for dimly lit sanctuaries and projectors (`1920×1080` and `4K`).
   - Supports Parchments' Sanctuary palettes (Obsidian Gold, Deep Midnight, Warm Ivory, Pure Black High-Contrast for LED walls).
   - Includes a dedicated **"Blank / Blackout"** hotkey (`B`) and **"Logo / Title Rest Screen"** toggle.
3. **Parallel / Interlinear Teaching Split**
   - Side-by-side layout for Bible teachers and theology YouTubers: e.g., **English (BSB/KJV)** on the left + **Original Greek (TR/SBLGNT) or Hebrew** + highlighted Strong's gloss on the right.
4. **Scripture Atlas Live Frame**
   - Pushes a snapshot or live framed view of the active **Scripture Atlas Studio** (e.g., Paul's Missionary Journey Map, Patriarch Lifespan Timeline, Radial Halo connection, or Tabernacle Scale diagram) directly onto the OBS Browser Source or church projector!

### Crucial Live-Broadcast Edge Cases to Solve

- **Long Verse Auto-Pagination**: A 4-verse passage (`Romans 8:28–31`) will overflow a lower-third or become unreadably tiny on a projector. Automatically paginate into clean **2–3 line broadcast cards** (`1/3`, `2/3`, `3/3`) so pressing `Next` advances cleanly through sub-pages before moving to the next cue!
- **Sermon Note → Cue List Sync**: Add a 1-click **"Load Verses from Current Note"** button in the Broadcast Dock. Every `[[Scripture]]` block and detected reference in the pastor's sermon outline populates an ordered live cue list automatically.
- **Operator Confidence Monitor / Preview vs. Program**: Show a tiny **"Preview (Next)"** vs. **"Live (On Air)"** indicator inside the opt-in Broadcast panel so an AV volunteer can verify a verse before clicking **Go Live** (preventing accidental typo flashes on stream!).
- **Chroma Key Fallback**: For older streaming switchers (ATEM Mini, hardware capture) that don't support alpha transparency, provide a 1-click `?bg=green` (`#00FF00`) or `?bg=black` URL parameter.
- **Zero-Crash Offline Guarantee**: Because `/overlay` and `/stage` serve fonts, CSS, and decrypted verses strictly from `127.0.0.1`, church Wi-Fi dropouts during Sunday morning service have **zero effect** on projection or local recording.

---

## 5. Deep-Dive 2: Elgato Stream Deck & Hardware Controllers

### Why It Pairs Effortlessly with the Bridge

Once `Parchments Local Bridge` exists, an Elgato Stream Deck plugin is under ~400 lines of TypeScript/Node using the official `@elgato/streamdeck` SDK v2 (`com.parchments.streamdeck.sdPlugin`).

### Planned Stream Deck Actions

| Action | Behavior | Dynamic LCD Key Feedback |
| :--- | :--- | :--- |
| **Next Verse / Page** | Advances broadcast cue (or next paginated chunk of a long verse) | Shows next ref label (`Rom 8:28`) |
| **Previous Verse / Page** | Steps backward cleanly | Shows previous ref label |
| **Show / Hide Overlay** | Toggles live OBS lower-third / stage visibility smoothly | Glows **Warm Gold** when LIVE, muted slate when hidden |
| **Clear / Blackout** | Immediately clears text to transparent / black | Red/dark indicator |
| **Cycle Translation** | Cycles active overlay between configured translations (e.g., `KJV → BSB → Greek`) | Displays current badge (`KJV`, `BSB`, `TR`) |
| **Quick-Fire Cue #1..N** | Jumps directly to slot `N` of today's loaded sermon verse queue | Displays verse ref + gold highlight if live |
| **Present Specific Ref** | Static button configured in Property Inspector (e.g., church theme verse) | Shows configured ref |
| **Drop Sermon Timestamp** | Inserts live `⏱ MM:SS` marker into active Parchments Watch & Study note | Brief green checkmark flash |
| **Toggle Offline Dictation** | Starts/stops Parchments' local Whisper dictation mic | Pulsing mic icon when active |

### Bonus: Bitfocus Companion & Generic Hotkey Compatibility
Because the Bridge exposes simple authenticated REST/WebSocket commands, churches using **Bitfocus Companion**, **Loupedeck**, **Touch Portal (iPad/Android)**, or **OBS Hotkeys** can trigger Parchments immediately without waiting for proprietary hardware SDKs.

---

## 6. Deep-Dive 3: Browser Extension (Chrome / Edge / Firefox — YouTube, Twitch & Web)

### Strategic Role: Parchments' Highest-Reach Discovery Funnel

Unlike OBS/Stream Deck (built for teachers & AV teams), a lightweight Browser Extension serves **every Bible student online**—and adds **zero UI clutter** inside the main Parchments desktop app.

### Two-Tier Operating Mode (Works Even Without Desktop Installed!)

1. **Standalone Mode (Zero Setup)**:
   - Bundles a compact, compressed (~1.5 MB gzipped) KJV + BSB lookup bundle inside the extension (using IndexedDB/Cache Storage inside the extension context).
   - Anyone can install the extension from Chrome Web Store / Edge Add-ons / Firefox AMO and get instant Scripture hover tooltips on any webpage with zero account and zero desktop setup.
2. **Bridge-Enhanced Mode (Auto-Detected when Parchments Desktop Is Running)**:
   - Connects silently to `127.0.0.1:17777` (after a one-time pairing token paste).
   - Unlocks **all** of the user's installed/imported translations, STEPBible Strong's definitions on hover, and **1-click direct save into Parchments notes**.

### Four Focused Capabilities (Strict Scope to Stay Fast & Clean)

1. **Universal Scripture Hover Tooltips**
   - Reuses Parchments' battle-tested Scripture reference regex/parser (`src/lib/bible/referenceParser.ts`).
   - Scans visible text nodes via `TreeWalker` + `IntersectionObserver` (skipping `<input>`, `<textarea>`, `contenteditable`, `<code>`, `<pre>`, and user-excluded domains) to subtly underline references like `Romans 8:28`, `2 Cor. 4:7`, `Ps 23:1–3`.
   - Hovering pops a crisp Shadow-DOM isolated tooltip card (so host page CSS never breaks Parchments styling!) with `[Copy]`, `[Compare]`, and `[Open in Parchments]`.
   - Includes a 1-click **"Pause on this site"** toggle in the popup.
2. **YouTube & Twitch "Study This Video in Parchments" + Side Panel**
   - On `youtube.com/watch`, injects one subtle, native-matching button next to Share/Save: **`Study in Parchments`**. Clicking it opens `parchments://watch?url=<videoUrl>&t=<currentSec>` straight into Parchments' Watch & Study dock!
   - Clicking the browser toolbar icon opens Chrome/Edge's native **`chrome.sidePanel`** (or Firefox Sidebar) right beside YouTube/Twitch/articles with:
     - Quick Bible search & chapter reader
     - Rapid scratchpad note that auto-attaches the active tab's URL, video title, and live YouTube `<video>.currentTime` timestamp chips
     - 1-click **"Send Note to Parchments"** (via Local Bridge, or copy clean Markdown if Bridge isn't running).
3. **Web Commentary & Article Clipper**
   - Highlight any paragraph on a theology blog, Bible commentary, or PDF viewer → Right-click → **"Clip to Parchments Note"**.
   - Preserves clean quote formatting, source title, URL, capture date, and auto-detects any Bible references inside the clipped text.
4. **YouTube Live & Twitch Chat Scripture Radar (Opt-In)**
   - Optional observer on live chat containers that spots posted Bible references in scrolling chat and renders a calm, non-intrusive card list in the Side Panel so viewers or Bible teachers don't lose verses flying past in fast chat.

### Manifest V3 Permissions Hygiene (Critical for Store Approval & User Trust)
- Request **minimum viable permissions**: `sidePanel`, `contextMenus`, `storage`, `activeTab`.
- Avoid scary blanket `"Read and change all your data on all websites"` prompts unless the user explicitly enables **Auto-Detect References on All Sites** (`optional_host_permissions: ["<all_urls>"]`)—this massively improves install trust and speeds up Chrome Web Store review!
- Publish clear zero-telemetry privacy statement matching Parchments' `PRIVACY_POLICY.md`.

---

## 7. Deep-Dive 4: Microsoft Word Add-in (Office.js — Seminary & Authors)

### Why Office.js Is Surprisingly Clean for Parchments

Modern Microsoft Word Add-ins (Office.js) are standard **React web apps** running inside an embedded WebView2/WKWebView right-hand Task Pane across:
- Word for Windows (Microsoft 365 / Office 2021+)
- Word for macOS
- Word on the Web

Because Parchments already deploys via **Vercel (`https://parchments.vercel.app`)**, the Word Add-in can live as a lightweight dedicated route (`/office-addin`) reusing Parchments' reference parser, Strong's lookup, and styling!

### High-Value Academic & Pastoral Features Inside Word

1. **Instant `[[Ref]]` Expansion & Formatted Quotation Insertion**
   - User places cursor in Word (or highlights `Rom 3:23-26`) and clicks **Insert Passage** (or **Expand All `[[...]]` in Document**).
   - Supports **Academic & Pastoral Formatting Presets**:
     - **SBL Handbook of Style (2nd ed.)** — *the gold standard for seminaries and biblical journals* (e.g., `Rom 3:23–26` with en-dash, no period after book abbreviations, italic transliterations).
     - **Turabian / Chicago** (footnote or inline parenthetical).
     - **APA / MLA**.
     - **Pastoral Blockquote** (indented serif block with verse superscripts & translation badge).
2. **Greek & Hebrew Lexical Footnote Inserter**
   - Look up any word in Parchments' STEPBible Strong's lexicon inside the Word pane → click **"Insert Lexical Footnote"** → automatically calls `Word.run()` to append a cleanly formatted Word footnote containing the Unicode Greek/Hebrew lemma, SBL transliteration, Strong's number, and concise gloss.
3. **Whole-Manuscript Scripture Citation Auditor (Killer Differentiator!)**
   - One click scans the entire `.docx` body & footnotes via Office.js `context.document.body.load("text")` and produces an interactive audit list:
     - **Invalid References**: Catches impossible chapters/verses (e.g., `John 3:61`, `Jude 2:1`, `Ps 151:4` in Protestant canon).
     - **Translation Consistency Check**: Flags mixed citations (e.g., 18 quotes from BSB and 2 accidental KJV quotes without attribution).
     - **Scripture Index Generator**: Generates an automatic alphabetical or canonical **Scripture Index** at the end of a thesis, commentary, or book draft!
4. **Pull from Parchments Study Notes**
   - When `Parchments Local Bridge` is enabled locally, browse your Parchments sermon/study notes right in the Word pane and insert selected sections into your manuscript.

### Real-World Caveats & Requirements for Word Add-ins
- **Microsoft AppSource Certification**: Strict validation checklist (HTTPS-only manifest, responsive pane down to `320px`, keyboard accessibility, zero console errors, explicit privacy policy & support URL, tested on Windows + Mac + Word Web).
- **Sideloading for Early Beta Testers**: Before AppSource submission, seminary beta testers can sideload the XML/JSON unified manifest directly in Word for free to validate every workflow.
- **Offline Behavior**: Office.js loads the shell from HTTPS, so rely on Service Worker + IndexedDB caching inside Word's WebView2 for offline Bible lookups after first launch.

---

## 8. Deep-Dive 5: Smarter Alternatives (Where NOT to Build a Plugin)

Saying **no** to low-ROI plugins saves months of engineering time and prevents maintenance collapse. Here is how to serve those adjacent apps far more cleanly:

### 1. PowerPoint / Keynote / Church Slides → **Native `.pptx` Export (No Plugin!)**
- **Why skip a plugin**: PowerPoint COM/VSTO/AppleScript plugins break across OS versions and require complex install steps.
- **Better solution**: Add **"Export Scripture Slides (.pptx)"** directly inside Parchments' existing Export Modal using a lightweight client-side library (`pptxgenjs`, works 100% offline!).
- **How it works**:
  - Automatically converts every H1/H2 heading in a sermon note into a **Title/Point Slide**, and every `[[Scripture]]` blockquote into one or more **Auto-Paginated Scripture Slides**.
  - Lets the pastor pick a visual theme (Dark Sanctuary Gold, Warm Parchment, High-Contrast Black, Clean White) and aspect ratio (`16:9` widescreen).
  - Opens cleanly in **PowerPoint, Keynote, Google Slides, LibreOffice Impress, AND ProPresenter (import slides)**.

### 2. Obsidian / Logseq / Bear → **Zero-Plugin Vault Interoperability**
- Parchments **already supports local Markdown folder storage**.
- Rather than maintaining a separate Obsidian community plugin, ensure Parchments' local Markdown files optionally emit clean standard YAML frontmatter (`title`, `date`, `speaker`, `passages: [Rom 8:28, Isa 43:2]`, `tags`) and standard Markdown links. Users can open the exact same folder in Obsidian anytime with zero sync conflicts!

### 3. Google Docs → **Serve via Chrome Extension First**
- Publishing a public Google Workspace Add-on with broad document scopes triggers a mandatory third-party security audit / Google OAuth verification process (often costly and slow for open-source projects).
- Serve Google Docs users first through the **Chrome Extension's Side Panel** (lookup, copy formatted SBL/blockquotes, quick paste). Revisit an official Apps Script Add-on only if enterprise/ministry users explicitly request it.

### 4. Twitch & YouTube Live Chat Bots → **Optional Local Adapter Only, Never a Cloud Bot**
- **Why skip a cloud bot**: Hosting a 24/7 bot server creates ongoing costs, uptime obligations, OAuth token storage liabilities, and platform TOS risk.
- **If ever built later (Wave 3)**: Run it **locally inside `Parchments Local Bridge`** only while the streamer is live (connecting directly via user's own broadcaster OAuth token).
- **Mandatory Anti-Troll Safeguards** (if live chat interacts with OBS overlays):
  - **Moderator Approval Queue ON by default**: Viewers typing `!v John 3:16` populate a *"Chat Requests"* tray inside Parchments—nothing ever hits the OBS overlay until the host/mod clicks **Approve**!
  - Per-user cooldown (e.g., 30s), max 4 verses per request, and strict canonical reference parser (no arbitrary free-text injection onto stream!).

### 5. ProPresenter / FreeShow / OpenLP / Zotero → **Standard Formats**
- **ProPresenter**: Offer a 1-click **"Copy for ProPresenter (Reflowed Lines)"** format in verse actions (2 lines per paragraph break, clean slide breaks).
- **FreeShow / OpenLP** (open-source church projection apps): Easily bridgeable via their open WebSocket/REST APIs if requested.
- **Zotero / BibTeX**: Add a 1-click **"Copy SBL / BibTeX Citation"** option for Bible versions and STEPBible lexical entries.

---

## 9. Deep-Link URI Protocol (`parchments://`)

Registering a custom URI scheme via Tauri (`tauri-plugin-deep-link`) creates a universal, zero-overhead glue layer across browsers, OS shortcuts, Stream Deck, notes, and websites:

| Deep-Link URI | Action in Parchments |
| :--- | :--- |
| `parchments://open?ref=Rom+8:28&version=bsb` | Focuses Parchments and navigates Bible Reader (or Mini Mode Peek) to `Romans 8:28` in `BSB` |
| `parchments://watch?url=https%3A%2F%2Fyoutu.be%2F...&t=872` | Opens Parchments Watch & Study dock loaded to that YouTube sermon at `14:32` |
| `parchments://mini` | Summons Parchments directly into Floating Mini Mode |
| `parchments://atlas?studio=geo&ref=Acts+16:12` | Opens Scripture Atlas directly to the Geography Map centered on Philippi |
| `parchments://clip?title=...&url=...&text=...` | Opens a confirmation toast/modal to save a clipped web excerpt into the active note or Inbox |

**Security Rule for Deep Links**: Always sanitize all URI parameters with `DOMPurify` / strict parsers, never auto-execute destructive commands from a deep link, and confirm any incoming `clip` write if it didn't originate from an authenticated Bridge session.

---

## 10. UI Hygiene & Anti-Overcrowding Guardrails

Before merging *any* future plugin or bridge PR into `main`, verify every checkbox below:

- [ ] **0 new persistent icons** added to the default left Activity Bar.
- [ ] **0 new buttons** added to the default Note Editor formatting toolbar when integrations are disabled.
- [ ] **Local Bridge is OFF by default** and spawns zero sockets/threads until explicitly opted in via `Settings → Integrations`.
- [ ] **Core installer / web bundle bloat < 500 KB** (keep OBS overlay HTML/CSS ultra-lightweight; keep Browser Extension, Stream Deck plugin, and Word Add-in in separate build targets/packages so they never inflate the main Parchments app!).
- [ ] **1-Click "Disable All Integrations"** master kill switch in Settings immediately shuts down the local server and restores pure default UI.

---

## 11. Repository Layout, Security, Licensing & Testing Checklist

### Recommended Workspace Structure (Clean Isolation)

Keep external plugins completely isolated from core `src/` so core builds (`npm run build` and `tauri build`) remain fast and unaffected:

```text
parchments/
├── src/                         # Core Parchments Web/Desktop/Mobile app
│   └── components/broadcast/    # Minimal opt-in Overlay (/overlay) & Stage (/stage) views
├── src-tauri/src/
│   ├── sync_server.rs           # Existing LAN E2EE note sync server
│   └── bridge_server.rs         # Opt-in Local Bridge (127.0.0.1:17777)
└── integrations/                # Separate buildable companion projects (ignored by core Vite build)
    ├── shared-protocol/         # Shared TypeScript types for Bridge REST/WS payloads
    ├── streamdeck-plugin/       # com.parchments.streamdeck.sdPlugin
    ├── browser-extension/       # Manifest V3 Chrome/Edge/Firefox extension
    └── word-addin/              # Office.js manifest + Task Pane build
```

### Licensing & Copyright Boundaries (Critical!)
- **Code License**: Parchments is `GPL-3.0-or-later`. Companion plugins in `integrations/` can share `GPL-3.0-or-later` (or MIT for small SDK schemas if needed for store compatibility—double-check Elgato Marketplace & Microsoft AppSource terms before publishing).
- **Bible Copyright Guardrail**:
  - For standalone bundles (like the Chrome Extension's offline fallback or Word Add-in), ONLY bundle **Public Domain / CC0 / openly licensed translations** (e.g., **KJV, BSB CC0, WEB, ASV**).
  - Never redistribute copyrighted translations (ESV, NIV, NLT, CSB, NASB) inside any plugin store package. User-imported private Bibles remain strictly local on the user's own device via Local Bridge.

### Pre-Release Security & Reliability Test Checklist
- [ ] Cross-origin `fetch('http://127.0.0.1:17777/api/v1/bible/lookup')` from an untrusted origin (`http://evil.test`) is **blocked** (HTTP 403 / CORS failure).
- [ ] Missing or invalid Bearer/query token returns HTTP `401 Unauthorized` and closes WS immediately.
- [ ] Decryption invariant check: Zero `ENC::v1::` ciphertexts ever leak over REST, WebSocket, OBS overlay, or Word insertion.
- [ ] Translation fallback check: Requesting `Genesis 1:1` while active version is NT-only (`TR`) gracefully falls back to `KJV` and sets `"fallbackUsed": true` + updates version badge to `KJV`.
- [ ] Long passage check: Presenting `Psalm 119:1–8` on `/overlay` cleanly auto-paginates without overflowing `1920×1080` title-safe bounds.
- [ ] Disabling Local Bridge cleanly releases TCP port `17777` with zero lingering listeners.

---

## 12. Recommended Phased Execution Roadmap

> **Prerequisite**: Complete, test, and merge **Mini Mode + Watch & Study** and **Offline Neural Audio Bible** first.

1. **Phase P1 — Core Local Bridge + OBS Studio & Stage Projection**
   - Implement opt-in `src-tauri/src/bridge_server.rs` + `Settings → Integrations` panel.
   - Ship `/overlay` (Lower-Third, Parallel Greek/English, Atlas Frame) and `/stage` (Full-Screen Sanctuary Projector) + Pulpit Mode *"Send to Stage"* + Sermon Cue Queue.
   - Add `parchments://` deep-link registration.
2. **Phase P2 — Elgato Stream Deck Plugin + Native `.pptx` Slide Export**
   - Ship `integrations/streamdeck-plugin` backed by Bridge WebSocket.
   - Ship offline `.pptx` Sermon & Scripture Slide Export inside Parchments' Export Modal.
3. **Phase P3 — Chrome / Edge / Firefox Extension**
   - Ship Manifest V3 extension with Universal Web Hover Tooltips (standalone KJV/BSB + Bridge upgrade), YouTube *"Study in Parchments"* button, `chrome.sidePanel` companion, and Web Commentary Clipper.
4. **Phase P4 — Microsoft Word Office.js Add-in (Seminary Edition)**
   - Ship `/office-addin` hosted on Vercel with SBL/Turabian citation formatting, STEPBible Greek/Hebrew lexical footnotes, and Whole-Manuscript Scripture Citation Auditor.
5. **Phase P5 (Only If Requested) — Local Chat Radar / FreeShow / Google Docs**
   - Evaluate strictly based on community demand after P1–P4 mature.
