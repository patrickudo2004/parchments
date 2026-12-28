# Getting Started & Workspace Basics (v0.4.0)

> *"The cloke that I left at Troas with Carpus, when thou comest, bring with thee, and the books, but especially the parchments."* — **2 Timothy 4:13 (KJV)**

Welcome to **Parchments**, a high-performance, offline-first Bible study, visual Scripture Atlas, and sermon composition workspace crafted for pastors, scholars, and serious students of Scripture.

---

## 🏛️ Workspace Philosophy

Parchments operates on three foundational principles:
1. **Total Data Sovereignty**: Your research, sermons, voice memos, and private journals stay on your physical drive or local browser database—never locked into corporate cloud silos.
2. **100% Offline-First Resilience**: Full exegetical study, Bible search, STEPBible Hebrew/Greek interlinear, Strong's audio, 500k+ TSK cross-references, Scripture Atlas, and Whisper AI voice dictation all run locally on your device.
3. **Ergonomic Calm**: A distraction-free writing surface surrounded by rapid-access study sidebars on desktop and full-height touch sheets on tablets and phones.

---

## 🗂️ Opening a Studyspace (Local Folder, Android Phone Folder or Browser DB)

### 1. Local Computer Folder (Recommended for Desktop & Desktop Web)
* Click the **Folder** switcher in the left Explorer or **"Open Local Folder..."**.
* Select any folder on your computer (e.g., `Documents/Sermons`).
* **Zero Lock-In**: Every note saves directly as a standard `.md` (Markdown) file with YAML frontmatter, and embedded images save neatly inside `.assets/images/`. Open your vault anytime in Obsidian, VS Code, or Git.
* **Reload Recovery (Web)**: After refreshing a browser tab, click **"Reconnect Folder"** in the sidebar to restore read/write access in one click.

### 2. Phone Local Folder (Android APK — `Documents/Parchments`)
* On Android, tap **"Use Phone Parchments Folder"** to persist real `.md` files inside `Documents/Parchments` (with automatic `External` Scoped Storage fallback on Android 11–16).

### 3. Browser Database Mode & 1-Click Migration
* Works immediately on any browser or iOS Safari PWA using encrypted local IndexedDB.
* Move to a physical disk folder anytime via **Study Journal → Open Local Folder → Copy Notes** (non-destructive migration).

### 4. Blast-Radius Delete Protection & 30-Day Trash
* Deleted notes and folders move safely to **Trash** at the bottom of the left Explorer where they can be restored cleanly for 30 days.

---

## 🖥️ Tri-Pane Workspace, Document Tabs, GFM Tables & 6 Themes

![Editorial Studio with IDE Document Tabs and Resizable GFM Table](/screenshots/features-v030/feat_editor_tables_tabs.webp)

* **IDE Document Tabs**: Open multiple manuscripts simultaneously across the editor header. Drag to reorder, pin key studies, keep per-tab scroll memory, and sync straight into Pulpit Mode's `Alt+1..4` Sunday Deck.
* **TipTap Resizable GFM Tables**: Insert comparison charts and study tables from the toolbar—navigate cells with **`Tab` / `Shift+Tab`**, and every table round-trips cleanly to standard GitHub Flavored Markdown (`.md`).
* **Per-Paragraph Spacing, Page Breaks & `Page X of ~Y`**: Adjust line & gap spacing per selected paragraph from the toolbar **`↕`** icon, press **`Ctrl+Enter`** to insert real page breaks synced to Print/PDF/Word/Markdown, and click **`Page X of ~Y`** in the Status Bar to jump pages, toggle subtle dashed Page Guides, or switch **A4 ↔ US Letter**.
* **In-Note Find & Replace (`Ctrl+F` / `Ctrl+H`)**: Jump through matches inside long sermons and replace one or all occurrences cleanly.
* **6 App-Wide Sanctuary Themes**: Switch instantly from the TopBar theme toggle or **Settings > Appearance** across **Linen Parchment**, **Crisp Paper**, **Warm Sepia**, **Cosmic Navy**, **Midnight Charcoal**, and **True Black (OLED)**.

![Warm Sepia Sanctuary Theme Workspace](/screenshots/features-v030/theme_sepia.webp)

---

## 🎙️ Offline Theological Dictation & Voice Notes Studio (3 AI Tiers)

![Live Inline Theological Dictation and On-Device Voice Studio](/screenshots/features-v030/feat_inline_dictation.webp)

* **Live Inline Dictation (`DICTATE` or `Ctrl+Shift+R`)**: Speak sermon outlines directly at your cursor using **Adaptive Voice Activity Detection (VAD)**—which splits cleanly on natural pauses instead of mid-word—paired with Parchments' **Theological Speech Normalizer** (*Melchizedek*, *propitiation*, *Habakkuk*, and spoken Scripture citations like `"Hebrews chapter 7 verse 1 to 3"` → `Hebrews 7:1–3`).
* **3 Selectable Offline Speech AI Tiers (`Settings → Audio & Voices`)**:
  1. **Bundled Instant (`Whisper Tiny.en + Biblical Prompt`, 0 MB)**: Works offline out of the box.
  2. **Fast Live Dictation (`Moonshine Base q8`, ~64 MB)**: 25× real-time CPU transcription for instant live typing.
  3. **Global Accents Studio (`Whisper Small Multilingual q4`, ~288 MB)**: Highest accuracy for West African, British, Indian, and global accents plus long sermons—with an optional **Online Browser/OS Speech** fallback toggle when connected.
* **Voice Notes Studio (Zero 30-Second Cutoff)**: Click the microphone icon in the left activity bar to record standalone offline voice memos with acoustic waveform playback and full-length local transcription or Re-transcribe (long multi-minute sermons are automatically segmented at natural pauses so nothing is ever cut off).

![Three-Tier Offline Dictation & Voice Notes AI Settings](/screenshots/features-v030/feat_dictation_ai_tiers.webp)

---

## 📱 Responsive Mobile & Tablet Workspace

![Parchments Responsive Mobile Workspace](/screenshots/features-v030/feat_mobile_workspace.webp)

* On phones and tablets, tap **Bible** in the bottom dock to expand a half-screen or full-screen split view alongside your notes, tap **`+`** for quick creation, **Study Docs**, **Scripture Atlas**, **Voice Studio**, and share over Air-Gap QR or Wi-Fi without cloud accounts.
* On Desktop (Windows, macOS, Linux) and Desktop Web, click **Mini Mode** (`Ctrl+Shift+M`) to switch into a compact floating companion with **Watch & Study** sermon media, **Study Docs**, and **Offline Neural Audio Bible** playback. While in normal Desktop Mode (Mini Mode off), shrinking your window width `< 768px` cleanly previews the responsive Mobile workspace.

---

## 📝 Built-In Ministry Templates

Click **New Study** in the TopBar or press `Ctrl+N` / `Cmd+N` to start from Expository Sermon, Topical Sermon, Inductive Bible Study, S.O.A.P. Devotional, Pastoral Care, Memorial Service, Lord's Supper, or Daily Spiritual Journal templates.

---

## ⌨️ Essential Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + K` / `Cmd + K` | Global Command Palette (Notes, Bible, Strong's & Semantic AI) |
| `Ctrl + F` / `Ctrl + H` | In-Note Find & Replace |
| `Ctrl + Enter` / `Cmd + Enter` | Insert Manual Page Break |
| `Ctrl + 0` / `Cmd + 0` | Reset Editor Font Zoom to `16px` |
| `Ctrl + Shift + R` / `Cmd + Shift + R` | Toggle Live Inline Theological Voice Dictation |
| `Ctrl + N` / `Cmd + N` | New Study / Sermon Template |
| `Ctrl + S` / `Cmd + S` | Force Immediate Save |
| `Ctrl + ]` | Toggle Right Study Sidebar |
| `Alt + Left` / `Alt + Right` | Strong's Lexicon Back / Forward History |
| `Alt + 1` .. `Alt + 4` | Switch Notes in Sunday Pulpit Deck |
| `Alt + B` / `Cmd + B` | Toggle Stage Mini Bible in Pulpit Mode |
| `Ctrl + Shift + M` / `Cmd + Shift + M` | Toggle Floating Mini Companion Mode |
| `Ctrl + J` *(Mini Mode)* | Focus Quick-Scripture Omnibar (`Enter` Peek · `Shift+Enter` Quote · `Alt+Enter` Park) |
| `Alt + T` *(Watch & Study)* | Insert Clickable Sermon Timestamp (`⏱ MM:SS`) |
| `Alt + P` *(Watch & Study)* | Play / Pause Docked Sermon Media |
| `F1` | Open In-App User Guide |
