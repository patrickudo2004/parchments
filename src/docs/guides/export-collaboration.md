# Multi-Format Publishing Export & Team Workflows

Move your sermons, academic papers, Bible study handouts, and Sunday outlines smoothly from Parchments into print, Word, PDF, or collaborative study teams.

![Multi-Format Export Options Modal](/screenshots/features-v030/feat_export_modal.webp)

---

## 📄 Multi-Format Publishing Export

Click the **Export** icon in the TopBar (or **File > Export**) and choose your target format—always reading your **live editor buffer** immediately (even before the 5-second auto-save timer), syncing **A4 ↔ US Letter** dimensions (auto-detected offline from your locale on first launch), honoring manual **Page Breaks (`Ctrl+Enter`)**, and offering an optional **"Include Scripture Text"** toggle:

### 1. Microsoft Word (`.docx`)
* Produces clean Office Open XML manuscripts with matched **A4 / US Letter** sizing, `15 mm` margins, bordered `cantSplit` tables, footer page numbers, real OOXML page breaks, per-paragraph spacing (`w:spacing`), RTL Hebrew/Arabic (`dir="auto"`), and formatted Scripture blockquotes.

### 2. Print-Ready PDF (`.pdf`) & `Ctrl+P` Print
* Generates crisp page-broken handouts respecting manual Page Breaks and custom per-paragraph line spacing—and pressing `Ctrl+P` cleanly hides all editor chrome, toolbars, tabs, and visual page-guide pills.

### 3. Open Markdown (`.md`)
* Losslessly preserves YAML frontmatter (including structured metadata), blank lines, empty headings, task lists, block alignment, custom spacing, straight quotes, manual page breaks, and GFM tables.

### 4. Standalone HTML & Plain Text (`.html` / `.txt`)
* **HTML**: Styled Georgia serif single-file output with bordered tables, page-break CSS, and RTL Hebrew/Arabic support.
* **Plain Text**: Structured multi-line text preserving headings, paragraphs, lists, checkboxes, blockquotes, tab-separated tables, and `--- Page Break ---` dividers.

---

## 👥 Team Sermon Prep & Study Spaces

* **Live Local Wi-Fi Co-Editing**: Host a real-time Yjs CRDT co-editing session from Desktop (**Share Note → Live Wi-Fi Co-Edit & Follow**) so teaching team members on the same Wi-Fi can edit simultaneously with live cursors, knock-to-join security, and automatic pre-session backups.
* **Isolated Safe Joining**: Guests joining a shared session work in an isolated **Shared Note** canvas with a **Save to Folder** banner so incoming team edits never overwrite their own private notes.
* **Offline Hand-Offs**: When teammates aren't on the same Wi-Fi, share a passphrase-locked **`.parchment`** bundle or scan an **Air-Gap QR** directly face-to-face.
