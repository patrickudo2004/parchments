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
⚡ **Zero-Install Web App:** [https://parchments-rust.vercel.app/app](https://parchments-rust.vercel.app/app)

---

## 📥 Download & Install (`v0.2.24`)

To get started with **Parchments v0.2.24**, download the native installer for your platform or launch instantly in your browser:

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

- **True STEPBible Hebrew & Greek Interlinear + Zero-Bloat Audio Pronunciation**: Explore **446,917 Unicode-NFC normalized tokens** across all 66 books (`TAHOT` Hebrew & `TAGNT` Greek, CC BY 4.0) with inflected original script, transliterations, contextual English glosses, decoded morphology badges, and an optional Hebrew Right-to-Left reading toggle. Tap **Listen** on any of the **14,289 Strong's entries** for calibrated spoken pronunciation with **0 MB extra bloat**, jump through **clickable root cross-references** with Back/Forward history (`Alt+Left`/`Alt+Right`), and copy, insert into notes, or pin directly to Research.
- **100% In-App, Zero-Third-Party Note Sharing (Mobile, Tablet & Desktop)**: Share formatted notes privately with zero cloud servers or third-party relays using **Instant Offline Air-Gap QR** (single & animated multi-frame QR streams, no Wi-Fi required), **AES-256-GCM passphrase-locked `.parchment` bundles**, or **Hardened Live Local Wi-Fi Co-Edit & iPad/Browser Follow** (dual HTTP + WebSocket embedded Rust server with knock-to-join approval, per-peer Kick controls, automatic pre-session backups with 1-click **Restore Backup**, and 1-tap universal Share/Receive access across Mobile, Tablet, and Desktop).
- **Two-Tier Bible Library (YouVersion Online Licensed + 1,500+ Offline Translations + XML/USFM Import)**: Stream publisher-licensed modern Bibles (**NIV, NASB 2020, AMP & 1,400+ global languages** via YouVersion Platform, RAM-only compliant with official copyright footers), download **1,500+ free & open-license offline Bibles** via HelloAO (including KJV, BSB, ASV, WEB, Greek TR, LXX, Hebrew WLC), or import church Bible files (**Zefania, OSIS, Beblia, OpenSong `.xml`/`.zip`, USFM `.zip`, and JSON**) directly into your AES-GCM encrypted local library—with hybrid Online + Offline **4-column Parallel Mode**.
- **Smart Scripture Auto-Detection, Multi-Verse Selection & 500k+ TSK Cross-References**: Automatically links passages (including discontinuous verses like `1 Cor 14:4, 14-15` and chained chapters `Gen 6:13; 7:4`) with instant hover/tap popovers—or type `[[John 3:16]]` to insert formatted quotes inline. Select ranges (`Shift+Click`) or cherry-pick non-contiguous verses (`Ctrl/Cmd+Click` or touch `+1v`) across Bible Reader, Mini Bible, and Lectio Mode alongside **31,102 verses (500,000+ links)** of Treasury of Scripture Knowledge, Matthew Henry Commentary, and Easton's Dictionary.
- **Editorial Studio, Document Tabs & Pulpit Presentation Prompter**: Write in an Obsidian-calibrated TipTap rich text & Markdown editor featuring **IDE-style Document Tabs** (drag-to-reorder, pin, per-tab scroll memory) synced directly to **Pulpit Mode's `Alt+1..4` Sunday Deck**, **Scriptures Cited** automatic outline indexing, countdown pacing with amber/red overtime cues, Stage Mini Bible (`Alt+B`), High-Contrast OLED Amber lighting, and presentation clicker protection.
- **Offline Theological Whisper AI & Voice Notes Studio**: Capture standalone voice notes with waveform visualizations and variable-speed playback, or dictate directly into sermons using pre-bundled on-device Whisper WebAssembly (`Tiny`/`Base`) paired with our **Theological Speech Normalizer** (*Melchizedek*, *propitiation*, *Habakkuk*, spoken citations).
- **Local Folder Storage on Desktop & Android + 30-Day Trash Protection**: Store portable `.md` files with YAML frontmatter and `.assets/images/` diagrams directly on your hard drive, inside persistent `Documents/Parchments` (with automatic `External` Scoped Storage fallback) on Android, or in encrypted browser IndexedDB with 1-click non-destructive migration, touch drag-and-drop file organization, and blast-radius Delete Protection with 30-day Trash recovery.
- **Canonical Command Palette Search & Lectio Divina**: Instant global search (`Ctrl/Cmd+K`) with **Group by Book** canonical density maps, offline neural semantic search (`all-MiniLM-L6-v2`), 5-stage **Lectio Divina** guided study plans with inline Mini Bible & Interlinear chips, WhatsApp schedules, and RFC 5545 `.ics` morning calendar reminders.
- **Dark & Light Sanctuary Themes + Multi-Format Export**: Switch between warm daylight Parchment and deep OLED Dark themes, customize Bible text sizing (`12px–24px`), embed study diagrams/photos seamlessly, and export to **Markdown (`.md`)**, **Word (`.docx`)**, **PDF (`.pdf`)**, **HTML**, and **Plain Text**.

---

## 🛠️ Technology Stack

- **Frontend**: React 19 + TypeScript + Vite
- **Desktop Runtime**: Tauri v2 (Rust + WebView2/WKWebView + Embedded Dual HTTP/WebSocket `tokio-tungstenite` Local Sync Server)
- **Mobile Runtime**: Capacitor v8 Android (`@capacitor/filesystem`, custom `network_security_config`)
- **Offline AI & Speech**: Hugging Face `transformers.js` + ONNX Runtime WASM (Pre-bundled Whisper & MiniLM models) + Web Speech API Phonetic Engine
- **Editor & Collaboration**: TipTap (ProseMirror) + Yjs CRDTs (`y-websocket`) + `fflate` Air-Gap QR & `.parchment` Bundles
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

## 🆕 What's New in `v0.2.24`

- **True STEPBible Hebrew & Greek Interlinear (`TAHOT` & `TAGNT`, CC BY 4.0)**: Upgraded all 66 books (`446,917` NFC-normalized tokens) with authentic inflected original-language word cards, contextual English glosses, decoded morphology badges, unified polytonic Greek/Hebrew classical serif typography, and a Hebrew Right-to-Left reading toggle with clear direction hints.
- **Zero-Bloat Strong's Audio Pronunciation & Clickable Root History**: Calibrated spoken pronunciation across all **14,289** Hebrew & Greek Strong's entries (eliminating TTS syllable-spelling glitches at **0 MB** bundle bloat), made every referenced Strong's ID clickable with Back/Forward history & breadcrumb trails, added parallel cold-start Strong's seeding, and fortified Copy, Insert into Note, and Pin to Research.
- **100% In-App, Zero-Third-Party Note Sharing**:
  - **Instant Offline Air-Gap QR & `.parchment` Bundles**: Share full formatted notes across phones, tablets, laptops, and web with zero Wi-Fi or servers—supporting single & animated multi-frame QR streams, Copy Offline Code, optional AES-256-GCM passphrase encryption, and DOMPurify XSS sanitization.
  - **Hardened Live Wi-Fi Co-Edit & iPad/Browser Follow**: Rebuilt the embedded Rust sync server with loopback-only host secrets, constant-time token checks, per-peer Kick controls (`4408`), a built-in zero-third-party LAN Browser Live Reader for Safari/iPad followers, repaired Presentation Follower hydration, and automatic pre-session snapshots with 1-click **Restore Backup**.
  - **Universal 1-Tap Access Everywhere**: Added a dedicated `Share` button in the Mobile bottom bar, a labeled `Share / Receive` pill in the Desktop & Tablet top bar, a `Receive / Share` Home card, a 1-tap `Receive Shared Note` Welcome pill (auto-initializing storage for brand-new receivers), and a smart No-Note dialog with a searchable quick note picker.

<details>
<summary><b>Recent Releases (v0.2.21 – v0.2.23)</b></summary>

- **`v0.2.23`**: YouVersion Platform Online Licensed Bibles (NIV, NASB 2020, AMP & 1,400+ languages), Universal Copyright Compliance Footers, Zefania/OSIS/Beblia/OpenSong `.xml`/`.zip` Bible Importer, Hybrid Online + Offline Parallel Mode, and Pulpit offline fallback.
- **`v0.2.22`**: IDE/Obsidian-style Document Tabs synced with Pulpit Mode's Sunday Deck, Lectio Mode deep-study overhaul (inline Mini Bible + Interlinear + TSK), unified Multi-Verse Selection & Pinning, safe Lectio plan deletion, and `.ics`/WhatsApp reading schedule exports.
- **`v0.2.21`**: Scriptures Cited automatic outline index, 1,500+ free offline translations (HelloAO) + USFM/JSON import, Option A Delete Protection with 30-day Trash safety net, touch drag-and-drop file management, and customizable Bible reading text size (`12px–24px`).

</details>

---

## 📚 Data Sources & Attributions

- **Interlinear & Strong's Lexicon**: [Tyndale House, Cambridge / STEPBible.org](https://www.stepbible.org) (`TAHOT`, `TAGNT`, `TBESH`, `TBESG` — **CC BY 4.0**) and Open Scriptures Strong's (**CC-BY-SA**).
- **Online Licensed Bibles**: Streamed via the [YouVersion Platform](https://www.youversion.com) with official publisher copyright attributions and RAM-only session caching.
- **Offline Bibles & Study References**: Public Domain & Creative Commons texts (KJV, Berean Standard Bible, ASV, WEB, Greek TR, LXX, Hebrew WLC, Treasury of Scripture Knowledge, Matthew Henry Commentary, Easton's Bible Dictionary) and [HelloAO](https://bible.helloao.org) open-license translations.

---

## 🛡️ License

Parchments is free and open-source software licensed under the **GNU General Public License v3 (GPL-3.0-or-later)**. This guarantees the application and source code remain free forever, protecting the rights of users and contributors.

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
