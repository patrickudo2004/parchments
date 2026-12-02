# Third-Party Data Sources & Open-Source Notices

Parchments source code is licensed under the **GNU General Public License v3.0 or later (`GPL-3.0-or-later`)** (see [LICENSE](./LICENSE)).  
Bundled biblical scholarship, lexicon, interlinear, and cross-reference datasets remain under their respective upstream open licenses documented below.

---

## 1. STEPBible Data (Interlinear, Morphology & Greek Lexicon) — CC BY 4.0

- **Datasets Used**:
  - **`TAHOT`** (*Translators Amalgamated Hebrew OT*, 4 parts) — inflected Hebrew/Aramaic Old Testament text, transliteration, contextual glosses, Strong's tags, and morphology (`public/data/interlinear/*.json`).
  - **`TAGNT`** (*Translators Amalgamated Greek NT*, 2 parts) — inflected Greek New Testament text (supporting Critical Text NA28/SBL/THGNT and Textus Receptus/Byzantine), transliteration, contextual glosses, Strong's tags, and morphology (`public/data/interlinear/*.json`).
  - **`TBESG`** (*Translators Brief lexicon of Extended Strongs for Greek*) — Abbott-Smith-based Greek definitions, lemmas, transliterations, morphology, and Tyndale concise glosses (`public/data/strongs/greek.json`).
  - **`TBESH`** (*Translators Brief lexicon of Extended Strongs for Hebrew*) — **Tyndale House CC BY 4.0 columns only** (`eStrong#`, `dStrong`, `uStrong`, normalized `Hebrew` lemma, `Transliteration`, `Morph`, and `Gloss`). **Note:** `TBESH` column 7 (`Meaning`, noted by STEPBible as adapted from Abridged BDB by Online Bible) is intentionally **excluded** by `scripts/build_stepbible_data.cjs`.
  - **`TEGMC` / `TEHMC`** — morphology code taxonomy decoded by `src/lib/bible/morphologyDecoder.ts`.
- **Attribution**: Data created by **[STEPBible.org](https://www.stepbible.org)** based on work at **Tyndale House, Cambridge**.
- **Upstream Source**: <https://STEPBible.github.io/STEPBible-Data> (pinned commit `5de0a47f35f0fc13dfe1430d104e5db8a4285f9c`, 2026-11-02).
- **License**: [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).
- **Modifications**: Reformatted into compact per-book JSON and lexicon JSON via `scripts/build_stepbible_data.cjs` with normalized Strong's keys and deterministic Erasmian/Koine Greek phonetic pronunciation guides (`pron`).

---

## 2. Open Scriptures Strong's Lexicon — CC-BY-SA

- **Datasets Used**: Hebrew Strong's definitions, derivations, pronunciations, and KJV translation usage (`public/data/strongs/hebrew.json`), plus Greek etymology derivations and KJV usage (`public/data/strongs/greek.json`).
- **Attribution**: © 2009–2010 **Open Scriptures** (<https://github.com/openscriptures/strongs>). Greek Strong's XML by **Ulrik Petersen** (2006); Hebrew Strong's XML by **David Instone-Brewer** and **David Troidl**. Underlying 1890/1894 *Strong's Exhaustive Concordance* text is in the Public Domain.
- **License**: Creative Commons Attribution-ShareAlike (`CC-BY-SA`). These derivative JSON data files remain licensed under CC-BY-SA separately from Parchments' GPL-3.0 application source code.
- **Modifications**: Cleaned raw XML errata notes and concordance markup tokens (`[idiom]`, `[phrase]`, `X `, `+ `) via `scripts/build_stepbible_data.cjs`.

---

## 3. OpenBible.info Cross-References (TSK Expansion) — CC BY 4.0

- **Dataset Used**: Voted Bible cross-references dataset (`public/data/references/tsk/tsk.json`, built via `scripts/build-references.cjs`).
- **Attribution**: **[OpenBible.info](https://www.openbible.info/labs/cross-references/)** (expanded from the Public Domain *Treasury of Scripture Knowledge*).
- **License**: [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/).

---

## 4. Public Domain & CC0 Scripture & Reference Datasets

- **Berean Standard Bible (BSB)** (`public/data/bibles/BSB.json`): Dedicated to the Public Domain under **[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)** by the Berean Bible Translation Committee (<https://berean.bible>).
- **King James Version (1769)**, **World English Bible (WEB)**, **American Standard Version (1901)**, **Young's Literal Translation (YLT)**, **Darby Bible**, **Douay-Rheims (DRC)**, **Westminster Leningrad Codex (WLC)**, **Scrivener's Textus Receptus (1894)**, and **Brenton Septuagint (LXX)**: Public Domain texts.
- **Easton's Bible Dictionary (1897)** & **Smith's Bible Dictionary (1884)** (`public/data/references/dictionary/easton.json`): Public Domain.
- **Matthew Henry's Commentary (1706)** & **Jamieson-Fausset-Brown Commentary (1871)** & **Nave's Topical Bible (1896)**: Public Domain.

---

## 5. Online Licensed Bible Translations (YouVersion Platform)

- Optional online-streaming translations (such as NIV, NASB, AMP, and 1,484+ languages) are streamed on demand via the **YouVersion Platform API** (`api.youversion.com`) with zero local storage persistence and display publisher-specific copyright notices beneath each chapter and tooltip.
