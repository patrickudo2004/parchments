# Parchments

[![Latest Release](https://img.shields.io/github/v/release/patrickudo2004/parchments?label=latest%20release&color=blue)](https://github.com/patrickudo2004/parchments/releases/latest)
[![Build Status](https://github.com/patrickudo2004/parchments/actions/workflows/release.yml/badge.svg)](https://github.com/patrickudo2004/parchments/actions/workflows/release.yml)
[![License](https://img.shields.io/github/license/patrickudo2004/parchments)](LICENSE)
[![Total Downloads](https://img.shields.io/github/downloads/patrickudo2004/parchments/total?style=for-the-badge&color=primary)](https://github.com/patrickudo2004/parchments/releases)

<p>
  <a href="https://www.producthunt.com/products/parchments?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-parchments" target="_blank" rel="noopener noreferrer">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1274521&theme=dark&t=1793749276346" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1274521&theme=light&t=1793749276346" />
      <img alt="Parchments - Parchments – An offline-first, Bible study workspace | Product Hunt" src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1274521&theme=light&t=1793749276346" height="44" />
    </picture>
  </a>
  &nbsp;
  <a href="https://smoltop.com/projects/parchments?utm_source=badge" target="_blank" rel="noopener noreferrer">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://smoltop.com/smoltop/images/badges/featured-on-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="https://smoltop.com/smoltop/images/badges/featured-on-light.svg" />
      <img src="https://smoltop.com/smoltop/images/badges/featured-on-light.svg" alt="Featured on Smol Top" height="44" />
    </picture>
  </a>
</p>

Parchments is a premium, offline-first Bible study and sermon composition workspace. Built for theologians, pastors, and scriptural researchers, it combines a high-performance rich text & Markdown editor with deep Bible intelligence, offline Whisper AI speech transcription, local-first storage, and live Sunday Pulpit delivery tools.

🌐 **Website & Guided Tour:** [https://parchments-rust.vercel.app](https://parchments-rust.vercel.app)  
✨ **Complete Features & Screenshots:** [https://parchments-rust.vercel.app/features](https://parchments-rust.vercel.app/features)  
⚡ **Zero-Install Web App:** [https://parchments-rust.vercel.app/app](https://parchments-rust.vercel.app/app)

---

## 📥 Download & Install (`v0.3.0`)

To get started with **Parchments v0.3.0**, download the native installer for your platform or launch instantly in your browser:

| Platform | Download Link | File Type |
| :--- | :--- | :--- |
| **Windows** | [**Download for Windows**](https://github.com/patrickudo2004/parchments/releases/latest) | `.msi` / `.exe` Setup |
| **macOS** | [**Download macOS Universal**](https://github.com/patrickudo2004/parchments/releases/latest) | `.dmg` (Apple Silicon & Intel) |
| **Linux** | [**Download Linux Binaries**](https://github.com/patrickudo2004/parchments/releases/latest) | `.AppImage` / `.deb` / `.rpm` |
| **Android** | [**Download Android APK**](https://github.com/patrickudo2004/parchments/releases/latest/download/parchments-android.apk) | `.apk` Package (Capacitor Native) |
| **Web / iOS (PWA)** | [**Launch Parchments Web App**](https://parchments-rust.vercel.app/app) | Instant Browser & Safari Home Screen PWA |

> [!TIP]
> **First-time Installation Help:**
> <details>
> <summary><b>Windows (SmartScreen Notice)</b></summary>
> Because Parchments is community-built open-source software without a paid Windows EV signing certificate, SmartScreen may show a "Windows protected your PC" prompt.
> 1. Click <b>"More Info"</b>.
> 2. Click <b>"Run Anyway"</b>.
> </details>
> <details>
> <summary><b>macOS (Gatekeeper Notice)</b></summary>
> 1. Open the `.dmg` and drag Parchments to your Applications folder.
> 2. **Right-Click** the Parchments icon in Applications and select **Open**.
> 3. If prompted, click **Open** again (or allow under **System Settings > Privacy & Security**).
> </details>
> <details>
> <summary><b>Android (APK Sideload Guidelines)</b></summary>
> Since the signed release APK is downloaded directly from GitHub Releases:
> 1. Open the downloaded `parchments-android.apk` file on your phone.
> 2. Enable **"Allow from this source"** when prompted by your browser or file manager.
> 3. Confirm and install Parchments, then grant Microphone, Camera (for QR sync pairing), and Storage access when prompted.
> </details>
> <details>
> <summary><b>iOS (Safari Home Screen PWA)</b></summary>
> 1. Open Safari and navigate to `https://parchments-rust.vercel.app/app`.
> 2. Tap the **Share** button in Safari's action bar.
> 3. Select **Add to Home Screen** from the actions list.
> </details>

---

## ✨ Core Features

- **Scripture Atlas — Interactive Visual Bible Explorer**: Explore Scripture spatially, chronologically, and structurally right inside your offline study workspace across **8 integrated studios** with **Unified Quick Search**, **Floating MiniNote Studio**, and 1-click **Insert into Note**:
  - **Cross-Reference Halo, Linear Arc, Canonical Library Wall & Threads Reader**: Visualize **310,231 weighted cross-reference links** across Protestant, Tanakh, and LXX orderings at 60 FPS with OT↔NT filters, book/chapter inspection, and a live side-by-side Threads Reader.
  - **2D Topographic Bible Map + Zero-Key Live Vector Underlay**: Pan and zoom a Natural Earth 50m offline Biblical World map (with optional **OpenFreeMap / MapLibre GL** live topographic underlay requiring zero API keys) featuring **30 whole-Bible journeys**, **6 ancient empires**, **12 Tribes & Cities of Refuge**, and **26 biblical battles**.
  - **Orthographic Biblical Scale Studio & Treasury Converter**: Compare **14/14 illustrated architectural & prophetic cutaways** (Noah's Ark, Wilderness Tabernacle, Ark of the Covenant, Solomon's Temple, Herod's Temple, Ezekiel's Temple & Healing River, New Jerusalem, Daniel's Statue, Aaron's Garments, Armor of God, Goliath & Og, Nebuchadnezzar's Image & Haman's Gallows, Zechariah's Flying Scroll) with numbered callouts, plus a live biblical **Weights, Measures & Currency** converter.
  - **Patriarch Lifespans, Complete Genealogies & Synchronized Kings/Prophets**: Inspect overlapping patriarchal bars from Adam to Joseph with **fatherhood age markers**, a Flood timeline indicator, and an **interactive mouse timeline scrubber** showing every living patriarch's age simultaneously—plus clickable lineages, High Priesthood, Judges, Herods, and synchronized Judah/Israel Kings & Prophets.
  - **Master BC–AD Timeline, Live Biblical/Hebrew/Greek Calendar & Study Vault**: Track today's date alongside a 30-day Hebrew & Greek calendar grid, **7 Feasts & 5 Offerings**, **Biblical Covenants**, **Temple Instruments**, **Metals & Gemstones**, full-phrase Hebrew/Greek audio pronunciation, and curated **Met Museum / Wikimedia** artifact photography.
- **6 App-Wide Sanctuary Themes & Editorial Tables**: Switch instantaneously across **Linen Parchment**, **Crisp Paper**, **Warm Sepia**, **Cosmic Navy**, **Midnight Charcoal**, and **True Black (OLED)** from the TopBar or Settings—every view, sidebar, modal, Lectio workspace, and Atlas studio adapts automatically. Author structured sermon comparisons using **TipTap Resizable Tables** with lossless **GFM Markdown `.md`** round-trip persistence.
- **True STEPBible Hebrew & Greek Interlinear + Zero-Bloat Audio Pronunciation**: Explore **446,917 Unicode-NFC normalized tokens** across all 66 books (`TAHOT` Hebrew & `TAGNT` Greek, CC BY 4.0) with inflected original script, transliterations, contextual English glosses, decoded morphology badges, and an optional Hebrew Right-to-Left reading toggle. Tap **Listen** on any of the **14,289 Strong's entries** for calibrated spoken pronunciation with **0 MB extra bloat**, jump through **clickable root cross-references** with Back/Forward history (`Alt+Left`/`Alt+Right`), and copy, insert into notes, or pin directly to Research.
- **100% In-App, Zero-Third-Party Note Sharing (Mobile, Tablet & Desktop)**: Share formatted notes privately with zero cloud servers or third-party relays using **Instant Offline Air-Gap QR** (single & animated multi-frame QR streams, no Wi-Fi required), **AES-256-GCM passphrase-locked `.parchment` bundles**, or **Hardened Live Local Wi-Fi Co-Edit & iPad/Browser Follow** (dual HTTP + WebSocket embedded Rust server with knock-to-join approval, per-peer Kick controls, automatic pre-session backups with 1-click **Restore Backup**, and 1-tap universal Share/Receive access across Mobile, Tablet, and Desktop).
- **Two-Tier Bible Library (YouVersion Online Licensed + 1,500+ Offline Translations + XML/USFM Import)**: Stream publisher-licensed modern Bibles (**NIV, NASB 2020, AMP & 1,400+ global languages** via YouVersion Platform, RAM-only compliant with official copyright footers), download **1,500+ free & open-license offline Bibles** via HelloAO (including KJV, BSB, ASV, WEB, Greek TR, LXX, Hebrew WLC), or import church Bible files (**Zefania, OSIS, Beblia, OpenSong `.xml`/`.zip`, USFM `.zip`, and JSON**) directly into your AES-GCM encrypted local library—with hybrid Online + Offline **4-column Parallel Mode**.
- **Smart Scripture Auto-Detection, Multi-Verse Selection & 500k+ TSK Cross-References**: Automatically links passages (including discontinuous verses like `1 Cor 14:4, 14-15` and chained chapters `Gen 6:13; 7:4`) with instant hover/tap popovers—or type `[[John 3:16]]` to insert formatted quotes inline. Select ranges (`Shift+Click`) or cherry-pick non-contiguous verses (`Ctrl/Cmd+Click` or touch `+1v`) across Bible Reader, Mini Bible, and Lectio Mode alongside **31,102 verses (500,000+ links)** of Treasury of Scripture Knowledge, Matthew Henry Commentary, and Easton's Dictionary.
- **Editorial Studio, Document Tabs & Pulpit Presentation Prompter**: Write in an Obsidian-calibrated TipTap rich text & Markdown editor featuring **IDE-style Document Tabs** (drag-to-reorder, pin, per-tab scroll memory) synced directly to **Pulpit Mode's `Alt+1..4` Sunday Deck**, **Scriptures Cited** automatic outline indexing, countdown pacing with amber/red overtime cues, Stage Mini Bible (`Alt+B`), High-Contrast OLED Amber lighting, and presentation clicker protection.
- **Offline Theological Whisper AI & Voice Notes Studio**: Capture standalone voice notes with waveform visualizations and variable-speed playback, or dictate directly into sermons using pre-bundled on-device Whisper WebAssembly (`Tiny`/`Base`) paired with our **Theological Speech Normalizer** (*Melchizedek*, *propitiation*, *Habakkuk*, spoken citations).
- **Local Folder Storage on Desktop & Android + 30-Day Trash Protection**: Store portable `.md` files with YAML frontmatter and `.assets/images/` diagrams directly on your hard drive, inside persistent `Documents/Parchments` (with automatic `External` Scoped Storage fallback) on Android, or in encrypted browser IndexedDB with 1-click non-destructive migration, touch drag-and-drop file organization, and blast-radius Delete Protection with 30-day Trash recovery.
- **Canonical Command Palette Search & Lectio Divina**: Instant global search (`Ctrl/Cmd+K`) with **Group by Book** canonical density maps, offline neural semantic search (`all-MiniLM-L6-v2`), 5-stage **Lectio Divina** guided study plans with Left/Right pane swapping, **Floating Quick Note** studio, inline Mini Bible & Interlinear chips, WhatsApp schedules, and RFC 5545 `.ics` morning calendar reminders.
- **Multi-Format Export & Custom Typography**: Customize Bible & editor text sizing (`12px–24px`), embed study diagrams/photos and GFM tables seamlessly, and export to **Markdown (`.md`)**, **Word (`.docx`)**, **PDF (`.pdf`)**, **HTML**, and **Plain Text**.

---

## 🛠️ Technology Stack

- **Frontend**: React 19 + TypeScript + Vite
- **Desktop Runtime**: Tauri v2 (Rust + WebView2/WKWebView + Embedded Dual HTTP/WebSocket `tokio-tungstenite` Local Sync Server)
- **Mobile Runtime**: Capacitor v8 Android (`@capacitor/filesystem`, custom `network_security_config`)
- **Offline AI & Speech**: Hugging Face `transformers.js` + ONNX Runtime WASM (Pre-bundled Whisper & MiniLM models) + Web Speech API Phonetic Engine
- **Editor & Collaboration**: TipTap 3 (ProseMirror + Resizable Tables & GFM Markdown) + Yjs CRDTs (`y-websocket`) + `fflate` Air-Gap QR & `.parchment` Bundles
- **Visual Atlas & Cartography**: HTML5 60 FPS Canvas + Natural Earth 50m Offline Vector GeoJSON + MapLibre GL (`OpenFreeMap` Zero-Key Underlay)
- **Storage & Cryptography**: Dexie (IndexedDB) + WebCrypto AES-256-GCM (`ENC::v1::` & PBKDF2-SHA256 `.parchment` locking) + DOMPurify + Native Markdown/YAML FS
- **Styling & Typography**: Tailwind CSS + Framer Motion + Self-Hosted Inter, Merriweather & Classical Polytonic Greek/Hebrew Serif Stacks

---

## 🚀 Getting Started

1. **Clone the Repo**:
   ```bash
   git clone https://github.com/patrickudo2004/parchments.git
   cd parchments
   ```

2. **Install Dependencies**:
   ```bash
   npm install
   ```

3. **Start Development Server**:
   ```bash
   npm run dev
   ```

4. **Build TypeScript & Production Assets**:
   ```bash
   npx tsc -b && npm run build
   ```

5. **Download Bible Data**:
   Open **Settings > Bible Versions** inside the app to download additional offline translations.

### 📱 Android Development & Sync

1. **Build Web Assets and Sync Capacitor Android**:
   ```bash
   npm run build
   npx cap sync android
   ```

2. **Run on Connected Android Device / Emulator**:
   ```bash
   npx cap run android
   ```

---

## 📖 Documentation

- [User Guide (Web Interactive)](https://parchments-rust.vercel.app/guide) | [USER_GUIDE.md](USER_GUIDE.md)
- [Releases & Changelogs](https://parchments-rust.vercel.app/releases)
- [Accessibility Statement (WCAG 2.1 AA)](ACCESSIBILITY.md)
- [Privacy Policy](PRIVACY_POLICY.md) & [Terms of Service](TERMS_OF_SERVICE.md)
- [Project Roadmap](PROJECT_ROADMAP.md) & [Technical Architecture](TECHNICAL_ARCHITECTURE.md)

---

## 🆕 What's New in `v0.3.0`

- **Scripture Atlas — 8 Visual Bible Studios Built Right Into Parchments**:
  - **Cross-Reference Connections**: 60 FPS **Radial Halo Ring**, **Linear Arc**, **Canonical Library Wall** (Protestant, Tanakh & LXX), and **Threads Reader** powered by **310,231** offline cross-reference links.
  - **2D Topographic Bible Map + Zero-Key Live Underlay**: Offline Natural Earth 50m Biblical World map paired with an optional zero-API-key **OpenFreeMap / MapLibre GL** live topographic underlay, **30 whole-Bible journeys**, **6 ancient empires**, **12 tribes & cities of refuge**, and **26 biblical battles**.
  - **Orthographic Biblical Scale Studio (14/14 Illustrated Cutaways)**: Detailed architectural and prophetic cutaways with numbered callouts—from Noah's Ark, the Tabernacle, and all Temples to Daniel's Statue, Goliath & Og, Nebuchadnezzar's Image, Haman's Gallows, and Zechariah's Flying Scroll—plus a biblical **Weights, Measures & Currency** converter.
  - **Patriarch Lifespans & Interactive Timeline Scrubber**: Overlapping bars from Adam to Joseph now show **fatherhood age markers** (e.g., Adam's age when Seth was born) plus a live **mouse timeline scrubber** calculating every overlapping patriarch's age simultaneously across the Flood and centuries, alongside full genealogies, Priesthood, Judges, Herods, and synchronized Kings & Prophets.
  - **Master BC–AD Timeline, Live Calendar & Study Vault**: Live Hebrew & Greek 30-day calendar grid, 7 Feasts, 5 Offerings, deep Covenants, Temple Instruments, Metals & Gems, full-phrase YHWH/Hebrew/Greek audio, Met Museum / Wikimedia photography, Unified Quick Search, and a resizable **Floating MiniNote Studio**.
- **6 App-Wide Sanctuary Themes & TipTap Tables**:
  - Choose between **Linen Parchment**, **Crisp Paper**, **Warm Sepia**, **Cosmic Navy**, **Midnight Charcoal**, and **True Black (OLED)** from the TopBar or Settings.
  - Insert, resize, and edit **TipTap Tables** directly from the editor toolbar with full **GFM pipe-table `.md`** round-trip saving.
  - **Lectio Mode Upgrades**: Swap Scripture/Journal left-to-right sides (`Note Left` / `Note Right`) and open a **Float Note** overlay without losing your docked journal.
- **Editor & Stability Hardening**: Fixed TipTap 3.35 destroyed-editor lifecycle transitions when launching Lectio Mode from an active note, hoisted toolbar buttons to eliminate click-detachment races, added `Escape` closing to Mini Bible & Strong's modals, and added a `Tools → Word Count` action.

<details>
<summary><b>Recent Releases (v0.2.21 – v0.2.24)</b></summary>

- **`v0.2.24`**: True STEPBible Hebrew & Greek Interlinear (`TAHOT` & `TAGNT`, 446,917 NFC tokens), Zero-Bloat Strong's Audio Pronunciation across 14,289 entries with clickable root history, and 100% In-App Zero-Third-Party Note Sharing (Air-Gap QR, AES-256-GCM `.parchment` bundles, hardened Live Wi-Fi Co-Edit & LAN Browser Reader, Pre-Sync Backups, and 1-tap Share/Receive).
- **`v0.2.23`**: YouVersion Platform Online Licensed Bibles (NIV, NASB 2020, AMP & 1,400+ languages), Universal Copyright Compliance Footers, Zefania/OSIS/Beblia/OpenSong `.xml`/`.zip` Bible Importer, Hybrid Online + Offline Parallel Mode, and Pulpit offline fallback.
- **`v0.2.22`**: IDE/Obsidian-style Document Tabs synced with Pulpit Mode's Sunday Deck, Lectio Mode deep-study overhaul (inline Mini Bible + Interlinear + TSK), unified Multi-Verse Selection & Pinning, safe Lectio plan deletion, and `.ics`/WhatsApp reading schedule exports.
- **`v0.2.21`**: Scriptures Cited automatic outline index, 1,500+ free offline translations (HelloAO) + USFM/JSON import, Option A Delete Protection with 30-day Trash safety net, touch drag-and-drop file management, and customizable Bible reading text size (`12px–24px`).

</details>

---

## 📚 Data Sources & Attributions

- **Interlinear & Strong's Lexicon**: [Tyndale House, Cambridge / STEPBible.org](https://www.stepbible.org) (`TAHOT`, `TAGNT`, `TBESH`, `TBESG` — **CC BY 4.0**) and Open Scriptures Strong's (**CC-BY-SA**).
- **Scripture Atlas Cartography, Cross-References & Artifacts**: [Natural Earth](https://www.naturalearthdata.com) 50m cultural & physical vectors (Public Domain), [OpenFreeMap](https://openfreemap.org) / OpenStreetMap contributors (zero-key live vector underlay), [OpenBible.info](https://www.openbible.info/labs/cross-references/) cross-reference graph (**CC BY 4.0**), and Open Access / CC0 museum photography from [The Metropolitan Museum of Art](https://www.metmuseum.org) & Wikimedia Commons.
- **Online Licensed Bibles**: Streamed via the [YouVersion Platform](https://www.youversion.com) with official publisher copyright attributions and RAM-only session caching.
- **Offline Bibles & Study References**: Public Domain & Creative Commons texts (KJV, Berean Standard Bible, ASV, WEB, Greek TR, LXX, Hebrew WLC, Treasury of Scripture Knowledge, Matthew Henry Commentary, Easton's Bible Dictionary) and [HelloAO](https://bible.helloao.org) open-license translations.

---

## 🛡️ License

Parchments is free and open-source software licensed under the **GNU General Public License v3 (GPL-3.0-or-later)**. This guarantees the application and source code remain free forever, protecting the rights of users and contributors.

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
