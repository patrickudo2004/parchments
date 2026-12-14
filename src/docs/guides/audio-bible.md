# Offline Neural Audio Bible & Sermon Proof-Listening

Listen to **any** Bible translation in your library—and even proof-listen to your own written sermon manuscripts—with zero paid subscriptions, zero cloud API limits, and crisp offline neural voices.

---

## 🎧 Three-Tier Audio Architecture

Open **Settings → Audio & Voices** to choose your preferred engine (or leave **Engine Priority** on **Auto** so Parchments automatically uses your highest-quality installed offline voice):

![Audio & Voices Settings — Piper Fast Offline Neural and Kokoro-82M Studio Packs](/screenshots/features-v030/feat_audio_bible_settings.webp)

1. **Tier 1 — Instant System / OS Voices (0 MB Download)**
   * Works immediately out of the box using your device's built-in speech voices (Windows Microsoft Natural/SAPI voices, macOS Siri/Enhanced voices, Android Google TTS, or browser voices).
2. **Tier 2A — Piper Fast Offline Neural (~60 MB per Voice · Recommended for Speed & Mobile)**
   * Runs at **3–5× real-time** on virtually any CPU—making it crisp, ultra-responsive, and battery-friendly across Windows, macOS, Linux, Web browsers, and Android.
   * Download individual curated narrators on demand: **Lessac** (Warm US Narrator), **Alan** (Classic British Male), or **Ryan** (Clear Deep US Male).
3. **Tier 2B — Kokoro-82M Studio Neural (88 MB `q8` Balanced / 156 MB `fp16` Ultra)**
   * Studio-grade multi-threaded WebAssembly neural synthesis with **6 curated narrators** (Warm US Male/Female, Classic British Male/Female, Calm Contemplative Voices) inside a single offline pack.
   * Built-in **PCM Clarity Guard** automatically inspects audio buffers to ensure crisp, artifact-free narration across all desktop and mobile GPUs/CPUs.

> **100% Free & Offline**: Once a Piper voice (~60 MB) or Kokoro pack (88 MB) is downloaded into your browser/app cache, it works completely offline on airplanes, retreats, and church study desks—and you can delete or switch packs anytime from **Settings → Audio & Voices**.

---

## 📖 Listening to Scripture

![Offline Neural Audio Bible Player Bar with Verse Highlighting and A-B Loop](/screenshots/features-v030/feat_audio_bible_player.webp)

Click the **Speaker (`🔊`)** button in the Bible Reader header—or inside the Mini Mode Scripture Peek Card—to open the Audio Bible player bar:
* **Instant Priority Start**: Clicking Listen synthesizes your selected verse at top priority before pre-fetching upcoming verses, so narration begins promptly without hanging.
* **Verse-by-Verse Karaoke Highlighting**: The currently spoken verse glows subtly and scrolls smoothly into view. If you manually scroll away to check another verse, **Scroll-Yield** automatically pauses auto-scrolling so Parchments never fights your hands!
* **Speed & Navigation**: Cycle playback speed right on the player bar (`0.75×` to `1.5×`) or fine-tune from `0.7×` to `1.75×` in **Settings → Audio & Voices**, skip cleanly one verse at a time with Previous/Next, and seamlessly continue to the next chapter when enabled.
* **A–B Verse Memorization Loop**: Select a verse range (e.g., `Psalm 23:1–3`) and toggle the **Loop (`🔁`)** button to meditate on and memorize passages hands-free.
* **Sleep Timer**: Set an automatic **15, 30, or 60-minute** fade-out timer (or stop at end of chapter) for evening Scripture listening.

---

## 🗣️ 668-Entry Biblical Pronunciation Dictionary & Liturgical Rules

General text-to-speech engines frequently mispronounce biblical names and Hebrew/Greek terms. Parchments includes a calibrated **668-entry Biblical Pronunciation Normalizer** (applied cleanly to verses and chapter announcements without ever altering your displayed Scripture text):
* Accurately guides difficult biblical names, hard-`ch` (`/k/`) words, books, and places (*Zechariah, Melchizedek, Habakkuk, Nebuchadnezzar, Sennacherib, Gethsemane, Caiaphas, Epaphroditus, Onesiphorus, Zerubbabel, Ecclesiastes, Hosea, Zephaniah, Colossians, Nahum, Philemon*, plus case-sensitive *Job* so lowercase `"job"` stays natural).
* **Custom Pronunciation Overrides**: Open **Settings → Audio & Voices → Custom Pronunciations** to add your own local names, theological terms, or preferred pronunciations (e.g., `Yahweh → Yahway`, `Yeshua → Yeshooa`).
* **Liturgical *Selah* Handling**: Choose whether to **Pause gently (1.2s)** on *Selah* in the Psalms (recommended), **Speak it softly**, or **Skip** it.

---

## 🎙️ Gapless Sermon Manuscript Proof-Listening

Hear how your sermon flows before stepping up to the pulpit:
1. Click the **Headphones (`🎧`)** button in any note's editor header.
2. **Rolling Background Pre-Render**: Parchments splits long paragraphs into natural sentences and synthesizes upcoming lines smoothly in the background ahead of the playhead so your whole sermon plays back without slow pauses between lines.
3. **Distinct Scripture Quote Voice (Warm 2-Voice Pool)**: Blockquoted verses automatically switch to a secondary narrator voice held warm in memory so Scripture stands apart clearly and gaplessly from your commentary.
4. **Clean Reading**: Interactive timestamp chips (`⏱ 14:32`) and Study Doc citation pills (`📄 p. 42`, `🎞 Slide 5`) are automatically skipped during spoken playback.
