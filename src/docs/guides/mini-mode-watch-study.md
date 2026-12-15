# Mini Companion Mode & Watch & Study Studio

Take sermon notes, inspect cross-references, and follow live streams, videos, or podcasts without ever alt-tabbing back and forth between windows.

---

## 🪟 Mini Companion Mode (`Ctrl + Shift + M`)

Click the **Mini Mode** button in the TopBar (or press `Ctrl+Shift+M` / `Cmd+Shift+M`) to collapse the full three-pane study desk into a streamlined, focused companion containing just your **Note Editor**, **Quick-Scripture Omnibar**, **Bible Reader**, optional **Watch & Study Media Dock**, and **Study Docs** dock.

![Mini Companion Mode with Quick-Scripture Peek Card and Auto-Collected Passages](/screenshots/features-v030/feat_mini_companion_peek.webp)

### Three Adaptive Postures
Switch layouts anytime from the Mini header:
* **Notes-First + Quick-Peek Card**: Gives maximum space to your note. Type any reference (e.g., `rom 8 28` or `Psalm 23:1-3`) in the omnibar and press `Enter` to slide down a temporary **Scripture Peek Card** with 1-click **Insert**, **Listen**, **Park**, and **Compare** controls.
* **Stacked Split**: Docks a live, resizable Bible Reader above your notes.
* **Side-by-Side Split** *(≥ 600px wide)*: Places your Note Editor on the left and a synchronized Bible Reader on the right.

### Quick-Scripture Omnibar Shortcuts (`Ctrl + J` or `Ctrl + L`)
* **`Enter`**: Peek or jump straight to the verse (works with rapid shorthand like `2 cor 4 7-9`).
* **`Shift + Enter`**: Insert the verse as a formatted blockquote straight into your note without leaving your typing flow.
* **`Alt + Enter`**: **Park** the verse in your **Study Queue** at the bottom of the note to explore later.
* **Keyword Search**: Type any biblical word or phrase (e.g., `shepherd`, `propitiation`) to search your active Bible offline and click **Insert** or **Park** on any match.

### Platform Behavior: Desktop vs. Web vs. Mobile
* **Desktop App (Windows, macOS, Linux)**:
  * **Always on Top (Pin)**: Keeps Parchments floating cleanly above YouTube, Zoom, church livestreams, or browsers.
  * **True Native OS See-Through Opacity (Windows)**: Open the Window Options slider (`Sliders` icon) to set unfocused transparency (`45%–100%`). When you click back to your sermon video, the window genuinely turns translucent so you can see right through it—and unconditionally snaps back to `100%` opacity on mouse hover, click, keypress, window focus, or PC wake.
  * **4-Corner Snap & Shade Pill**: Snap the window to **Dock Left**, **Dock Right**, **Top-Left**, **Top-Right**, or **Bottom-Right**, or click **Shade** (`Minimize` icon) to collapse Parchments into a sleek floating search pill.
  * **Sleep/Wake Survival & Desktop Responsive Behavior**: When **Mini Mode is active**, Parchments stays faithfully in Mini Mode across PC sleep/wake cycles and narrow widths (never reverting to Desktop or morphing into Mobile), and exits cleanly back to your full desktop workspace with `Full` or `Ctrl+Shift+M`. When **Mini Mode is inactive** (normal Desktop Mode), shrinking the desktop window width `< 768px` cleanly pops up the **Mobile layout** so you can inspect or use the compact mobile view anytime.
* **Web App (Chrome, Edge, Firefox, Safari)**:
  * **Always-on-Top Popout**: On Chrome and Edge, clicking the **Pop Out** icon launches an official **Document Picture-in-Picture** floating window above other tabs and desktop apps. On Firefox and Safari, it opens a compact companion window.
* **Mobile & Tablet (Android / iOS)**:
  * Mobile uses Parchments' dedicated bottom dock and half/full split **Bible** drawer for ergonomic touch note-taking alongside sermons.

---

## ▶️ Watch & Study Multi-Platform Media Studio (Left Panel, Mini & Above Note)

Click the **Play (`▶`)** icon in the Left Activity Bar (Desktop) or inside Mini Mode / the editor header to open the **Watch & Study Studio**:

![Three-Pane Watch & Study Left Studio Showing Sermon Video, Spoken Verses Tab, and Zechariah 2 Bible Reader](/screenshots/features-v030/feat_watch_study_left_studio.webp)

### Flexible Placement & Background Playback
* **Left-Panel Studio (Desktop Default)**: Docks cleanly in the Left Sidebar with four dedicated tabs (**`Times`**, **`Series`**, **`Script`**, **`Verses`**), keeping your sermon video, transcript, and detected verses beside your full Note Editor and Right Bible Reader. Use the **Top ↔ Left** toggle button in the studio header anytime to move media above your note (or back to the Left Panel). On mobile screens (`< 768px`), media adapts cleanly above your note.
* **Persistent Background Playback**: Collapsing the Left Panel or switching tabs to **Explorer**, **Outline**, or **Voice Studio** keeps sermon audio running seamlessly in the background while the Left Activity Bar `▶` icon animates into a glowing **`Radio`** indicator showing live playback time (`Playing 04:18`).
* **Draggable 16:9 Viewport (Mini & Top Dock)**: When docked above your note or in Mini Mode, drag the resize bar directly below the player smoothly (`140px–520px`) to frame speakers, slides, or YouTube captions, or click **`16:9`** to snap cleanly back.

![Watch & Study Media Dock Above Note with Draggable Viewport and Auto-Collected Passages](/screenshots/features-v030/feat_watch_study_dock.webp)

### Four Synchronized Studio Tabs (`Times` · `Series` · `Script` · `Verses`)
* **`Times`**: Live navigable index of every `⏱ MM:SS` bookmark inserted anywhere in your note alongside its surrounding line of commentary—click any timestamp to jump straight back to that moment.
* **`Series`**: Browse every episode or track in attached **YouTube Playlists** and **Podcast RSS / Apple Podcasts** shows with **Prev / Next** switcher controls.
* **`Script`**: Inspect clickable, timestamped sermon transcripts with instant keyword filtering and 1-click **Insert Quote + Timestamp**. Populate transcripts by **Fetching YouTube Captions** (Desktop), **Pasting** text, uploading **`.srt` / `.vtt` / `.txt`** files, or running offline **Whisper `AI Transcribe`** on downloaded local sermon audio/video.
* **`Verses`**: Automatically scans transcripts and your active note for spoken Scripture references (including spoken phrases normalized from speech), offering 1-click **Open in Bible**, **Open in Scripture Atlas**, or **Insert into Note**.

### Supported Platforms & Sources
Paste any link and Parchments automatically picks the optimal player:
* **YouTube (VOD & Live Streams)**: Standard `youtube.com/watch`, `youtu.be`, `/live/`, and `/shorts/` links play embedded with live timestamp sync, rewind/forward, and pause/resume. Live streams display a live badge and elapsed-time timestamping.
* **Vimeo**: Embedded player with full timecode sync and keyboard control.
* **Direct HLS Streams (`.m3u8`)**: Native adaptive streaming for church broadcast feeds and livestream replays.
* **SermonAudio**: Paste a SermonAudio sermon URL to embed the sermon player alongside your notes.
* **Open Podcast RSS & Apple Podcasts**: Paste any podcast RSS feed URL—or an **Apple Podcasts** show link (`podcasts.apple.com/...`), which Parchments automatically resolves to its open RSS feed—to browse and stream episodes directly inside the dock.
* **Direct Audio & Video URLs**: Stream direct `.mp3`, `.mp4`, `.m4a`, `.webm`, `.ogg`, or `.wav` links.
* **External Companion Stopwatch (Spotify, Twitch, Facebook Live, Rumble, Zoom)**: For platforms whose copyright/DRM policies restrict third-party iframe timecode APIs, Parchments opens an integrated **Companion Stopwatch** with a 1-click launch link so you can still drop synchronized `⏱ MM:SS` timestamps into your notes.
* **Local Sermon Files (Offline)**: Click **Local File** to play downloaded sermon videos or audio directly from disk (`MP4`, `M4V`, `WebM`, `MOV`, `MKV`, `MP3`, `M4A`, `AAC`, `WAV`, `OGG`, `Opus`, `FLAC`). Collapsing the video keeps audio playing seamlessly in the background. If a video uses a proprietary codec unsupported by the embedded player, a 1-click **"Open in System Player"** fallback launches it in your OS media player.

### Clickable Timestamps & Keyboard Control
* **`Alt + T`**: Drops a clickable **`⏱ 14:32`** timestamp chip straight at your cursor without interrupting playback. Clicking any timestamp chip later automatically opens the media dock and jumps straight back to that exact second!
* **`Alt + P`** (or **`Ctrl + Shift + Space`**): Play / Pause the docked sermon without leaving your note editor.
* **`Alt + Left` / `Alt + Right`**: Rewind or skip forward 5 seconds to catch a fast Scripture citation.

---

## 📋 1-Click Sermon Starter & Auto-Collected Passages

* **1-Click New Sermon Note (`+` in Mini Header)**: Creates a fresh note from the **Sermon Watch** template with structured **Date, Speaker, Series, Source URL, and Primary Text** frontmatter.
* **Auto-Collected Passages Footer (Scrollable Strip + `Show All` Drawer)**: Every verse you type in your note—plus every reference you **Park** from the omnibar—automatically rolls up into a tidy footer bar. When your sermon has 10–30+ scriptures, scroll horizontally with your **mouse wheel** or the **`<` / `>` scroll arrows**, or click **`Show All`** to open a wrapped, vertically scrollable multi-row grid with quick search and **`All / In Note / Parked`** filter pills.
* **Selective Open in Atlas**: Click any passage chip in the footer to select it (highlighted with a border), then click **`Atlas · <Passage>`** to launch **Scripture Atlas** focused specifically on that chosen passage!
