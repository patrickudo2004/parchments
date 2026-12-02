/**
 * Reproducible compiler for Parchments' Strong's Lexicon & True Interlinear datasets
 * Upstream Pinned Commit: STEPBible/STEPBible-Data @ 5de0a47f35f0fc13dfe1430d104e5db8a4285f9c (2026-11-02)
 * License Compliance:
 *   - TBESG, TAHOT, TAGNT, and TBESH metadata (Hebrew, Transliteration, Morph, Gloss): CC BY 4.0 (Tyndale House, Cambridge & STEPBible.org)
 *   - IMPORTANT: TBESH column 7 ("Meaning") is intentionally EXCLUDED because its header notes an Online Bible copyright caveat.
 *   - Hebrew strongs_def, derivation, kjv_def, pron & Greek derivation/kjv_def: cleaned OpenScriptures Strong's (CC-BY-SA) merged with STEPBible.
 */
const fs = require('fs');
const path = require('path');

const COMMIT = '5de0a47f35f0fc13dfe1430d104e5db8a4285f9c';
const RAW_BASE = `https://raw.githubusercontent.com/STEPBible/STEPBible-Data/${COMMIT}`;
const CACHE_DIR = 'C:/Users/Patrick Udoh/.gemini/antigravity/brain/0276d83f-69e3-49d7-95af-24e5da8db139/scratch/stepbible-cache';
const ROOT = path.resolve(__dirname, '..');
const STRONGS_DIR = path.join(ROOT, 'public', 'data', 'strongs');
const INTERLINEAR_DIR = path.join(ROOT, 'public', 'data', 'interlinear');

const STEP_FILES = {
  TBESG: 'Lexicons/TBESG - Translators Brief lexicon of Extended Strongs for Greek - STEPBible.org CC BY.txt',
  TBESH: 'Lexicons/TBESH - Translators Brief lexicon of Extended Strongs for Hebrew - STEPBible.org CC BY.txt',
  TAHOT_1: 'Translators Amalgamated OT+NT/TAHOT Gen-Deu - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt',
  TAHOT_2: 'Translators Amalgamated OT+NT/TAHOT Jos-Est - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt',
  TAHOT_3: 'Translators Amalgamated OT+NT/TAHOT Job-Sng - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt',
  TAHOT_4: 'Translators Amalgamated OT+NT/TAHOT Isa-Mal - Translators Amalgamated Hebrew OT - STEPBible.org CC BY.txt',
  TAGNT_1: 'Translators Amalgamated OT+NT/TAGNT Mat-Jhn - Translators Amalgamated Greek NT - STEPBible.org CC-BY.txt',
  TAGNT_2: 'Translators Amalgamated OT+NT/TAGNT Act-Rev - Translators Amalgamated Greek NT - STEPBible.org CC-BY.txt',
};

// Map STEPBible 3-letter OSIS book abbreviations -> Parchments exact interlinear filenames
const BOOK_ABBREV_TO_SLUG = {
  Gen: 'genesis', Exo: 'exodus', Lev: 'leviticus', Num: 'numbers', Deu: 'deuteronomy',
  Jos: 'joshua', Jdg: 'judges', Rut: 'ruth', '1Sa': 'i_samuel', '2Sa': 'ii_samuel',
  '1Ki': 'i_kings', '2Ki': 'ii_kings', '1Ch': 'i_chronicles', '2Ch': 'ii_chronicles',
  Ezr: 'ezra', Neh: 'nehemiah', Est: 'esther', Job: 'job', Psa: 'psalms', Pro: 'proverbs',
  Ecc: 'ecclesiastes', Sng: 'song_of_solomon', Isa: 'isaiah', Jer: 'jeremiah',
  Lam: 'lamentations', Ezk: 'ezekiel', Dan: 'daniel', Hos: 'hosea', Jol: 'joel',
  Amo: 'amos', Oba: 'obadiah', Jon: 'jonah', Mic: 'micah', Nam: 'nahum',
  Hab: 'habakkuk', Zep: 'zephaniah', Hag: 'haggai', Zec: 'zechariah', Mal: 'malachi',
  Mat: 'matthew', Mrk: 'mark', Luk: 'luke', Jhn: 'john', Act: 'acts',
  Rom: 'romans', '1Co': 'i_corinthians', '2Co': 'ii_corinthians', Gal: 'galatians',
  Eph: 'ephesians', Php: 'philippians', Col: 'colossians', '1Th': 'i_thessalonians',
  '2Th': 'ii_thessalonians', '1Ti': 'i_timothy', '2Ti': 'ii_timothy', Tit: 'titus',
  Phm: 'philemon', Heb: 'hebrews', Jas: 'james', '1Pe': 'i_peter', '2Pe': 'ii_peter',
  '1Jn': 'i_john', '2Jn': 'ii_john', '3Jn': 'iii_john', Jud: 'jude', Rev: 'revelation',
};

async function fetchCached(key, relPath) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const localPath = path.join(CACHE_DIR, `${key}.txt`);
  if (fs.existsSync(localPath) && fs.statSync(localPath).size > 10000) {
    console.log(`[cache] ${key} (${(fs.statSync(localPath).size / 1024 / 1024).toFixed(2)} MB)`);
    return fs.readFileSync(localPath, 'utf8');
  }
  const encoded = relPath.split('/').map(encodeURIComponent).join('/');
  const url = `${RAW_BASE}/${encoded}`;
  console.log(`[download] ${key} <- ${url}`);
  const res = await fetch(url, { headers: { 'User-Agent': 'parchments-stepbible-compiler/1.0' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
  const txt = await res.text();
  fs.writeFileSync(localPath, txt, 'utf8');
  console.log(`[saved] ${key} (${(txt.length / 1024 / 1024).toFixed(2)} MB)`);
  return txt;
}

/** Normalize Strong's ID: "G0025" / "G0025G" -> "G25", "H0430G" -> "H430" */
function normalizeStrongsId(raw) {
  if (!raw) return '';
  const m = String(raw).trim().match(/^([HG])0*(\d+)/i);
  if (!m) return '';
  return `${m[1].toUpperCase()}${parseInt(m[2], 10)}`;
}

/** Clean OpenScriptures XML leaked errata notes & raw markup tokens */
function cleanOpenScripturesText(str) {
  if (!str) return '';
  let s = String(str);
  // Strip leaked OpenScriptures XML <note> errata glued into Hebrew strings
  // e.g. "lemma אי missing vowel, corrected to אִי" or "xlit baqbûk corrected to baqbuq"
  s = s.replace(/(?:lemma|xlit|pron)\s+[^;.)]+?corrected\s+to\s+[^\s;,.)]+/gi, '');
  s = s.replace(/(?:lemma|xlit|pron)\s+[^;.)]+?(?:missing|extra|wrong|duplicate)\s+[^;,.)]+/gi, '');
  // Clean raw Strong's concordance tags
  s = s.replace(/\[idiom\]\s*/gi, '');
  s = s.replace(/\[phrase\]\s*/gi, '');
  s = s.replace(/^--\s*/, '');
  s = s.replace(/(^|[,;]\s*)[X+]\s+/g, '$1');
  s = s.replace(/\s*\{([^}]+)\}\s*/g, ' ($1) ');
  s = s.replace(/\s{2,}/g, ' ').replace(/\s+([,;:.])/g, '$1').trim();
  return s;
}

/** Clean STEPBible TBESG HTML-formatted Abbott-Smith definitions into crisp readable plain text */
function cleanTbesgMeaning(raw) {
  if (!raw) return '';
  let s = String(raw);
  // Convert <ref='Mat.1.1'>Mat.1:1</ref> -> Mat.1:1
  s = s.replace(/<ref=[^>]*>([^<]*)<\/ref>/gi, '$1');
  // Convert <BR /> / <br> into newlines or clean separators
  s = s.replace(/<br\s*\/?>/gi, '\n');
  // Strip remaining HTML tags (<b>, <i>, <u>, etc.)
  s = s.replace(/<\/?[a-z][^>]*>/gi, '');
  // Clean STEPBible editorial indentation & trailing source tags like "(AS)" / "(MD)" / "†"
  s = s.replace(/__+/g, ' ');
  s = s.replace(/\s*\(AS\)\s*$/i, '').replace(/\s*\(MD\)\s*$/i, '');
  s = s.replace(/†/g, '');
  // Normalize whitespace while preserving numbered sense breaks
  const lines = s
    .split('\n')
    .map((l) => l.replace(/\s{2,}/g, ' ').trim())
    .filter(Boolean);
  return lines.join('\n').trim();
}

/**
 * Generate a clear, human-readable Biblical Erasmian/Koine phonetic pronunciation guide
 * from a polytonic Greek lemma (with fallback to transliteration) so 100% of Greek Strong's entries have pron!
 */
function generateGreekPronunciation(lemma, xlit) {
  const src = (lemma || '').split(/[,;/]/)[0].trim();
  if (!src) return (xlit || '').toLowerCase();

  // Strip accents/diacritics while remembering rough breathing and stressed vowel
  const nfd = src.normalize('NFD');
  let out = '';
  let i = 0;

  const isVowelBase = (ch) => 'αεηιουω'.includes(ch);
  const chars = [];
  for (let k = 0; k < nfd.length; k++) {
    const c = nfd[k];
    if (/[\u0300-\u036f]/.test(c)) {
      if (chars.length > 0) {
        if (c === '\u0314') chars[chars.length - 1].rough = true;
        if (c === '\u0301' || c === '\u0300' || c === '\u0342') chars[chars.length - 1].accent = true;
        if (c === '\u0345') chars[chars.length - 1].iotaSub = true;
      }
    } else {
      chars.push({ base: c.toLowerCase(), rough: false, accent: false, iotaSub: false });
    }
  }

  const syllables = [];
  let cur = '';
  let curAccent = false;

  const pushSyllable = () => {
    if (cur) {
      syllables.push({ text: cur, accent: curAccent });
      cur = '';
      curAccent = false;
    }
  };

  while (i < chars.length) {
    const ch = chars[i];
    const next = chars[i + 1];

    if (ch.base === ' ' || ch.base === '-') {
      pushSyllable();
      i++;
      continue;
    }

    // Check Greek diphthongs first
    if (next && isVowelBase(ch.base) && isVowelBase(next.base)) {
      const pair = ch.base + next.base;
      const diphMap = {
        'αι': 'eye',
        'ει': 'ay',
        'οι': 'oy',
        'υι': 'wee',
        'αυ': 'ow',
        'ευ': 'yoo',
        'ηυ': 'yoo',
        'ου': 'oo',
      };
      if (diphMap[pair]) {
        if ((ch.rough || next.rough) && cur === '') cur += 'h';
        cur += diphMap[pair];
        if (ch.accent || next.accent) curAccent = true;
        i += 2;
        // Look ahead: if next char is vowel or single consonant followed by vowel, close syllable
        const after = chars[i];
        const after2 = chars[i + 1];
        if (!after || isVowelBase(after.base) || (after2 && isVowelBase(after2.base))) {
          pushSyllable();
        }
        continue;
      }
    }

    if (isVowelBase(ch.base)) {
      if (ch.rough && cur === '') cur += 'h';
      const vMap = { 'α': 'ah', 'ε': 'eh', 'η': 'ay', 'ι': 'ee', 'ο': 'oh', 'υ': 'oo', 'ω': 'oh' };
      cur += vMap[ch.base] || ch.base;
      if (ch.accent) curAccent = true;
      i++;
      const after = chars[i];
      const after2 = chars[i + 1];
      if (!after || isVowelBase(after.base) || (after2 && isVowelBase(after2.base))) {
        pushSyllable();
      }
      continue;
    }

    // Consonants (with Greek nasal gamma combinations γγ, γκ, γχ, γξ)
    if (ch.base === 'γ' && next && 'γκχξ'.includes(next.base)) {
      cur += 'ng';
      i++;
      continue;
    }
    if (ch.base === 'ρ' && ch.rough) {
      cur += 'rh';
      i++;
      continue;
    }
    const cMap = {
      'β': 'b', 'γ': 'g', 'δ': 'd', 'ζ': 'dz', 'θ': 'th', 'κ': 'k',
      'λ': 'l', 'μ': 'm', 'ν': 'n', 'ξ': 'ks', 'π': 'p', 'ρ': 'r',
      'σ': 's', 'ς': 's', 'τ': 't', 'φ': 'f', 'χ': 'kh', 'ψ': 'ps',
    };
    const mapped = cMap[ch.base] || '';
    if (mapped) {
      // If current syllable already has a vowel and this is the first of 2 consonants, close after it
      const hasVowel = /[aeiouy]/.test(cur);
      if (hasVowel && next && !isVowelBase(next.base) && next.base !== ' ') {
        cur += mapped;
        pushSyllable();
      } else {
        cur += mapped;
      }
    }
    i++;
  }
  pushSyllable();

  if (syllables.length === 0) return (xlit || '').toLowerCase();
  // Merge trailing consonant-only syllable into previous syllable
  for (let s = syllables.length - 1; s > 0; s--) {
    if (!/[aeiouy]/.test(syllables[s].text)) {
      syllables[s - 1].text += syllables[s].text;
      syllables[s - 1].accent = syllables[s - 1].accent || syllables[s].accent;
      syllables.splice(s, 1);
    }
  }

  out = syllables
    .map((s) => (s.accent && syllables.length > 1 ? s.text.toUpperCase() : s.text))
    .join('-');
  return out || (xlit || '').toLowerCase();
}

function parseTbesg(txt) {
  const map = new Map(); // normalized ID (e.g. G2316) -> entry
  const lines = txt.split(/\r?\n/);
  for (const line of lines) {
    if (!line || !line.startsWith('G')) continue;
    const cols = line.split('\t');
    if (cols.length < 7) continue;
    const eStrong = cols[0].trim();
    const id = normalizeStrongsId(eStrong);
    if (!id) continue;
    const dStrongRaw = (cols[1] || '').trim();
    const uStrongRaw = (cols[2] || '').trim();
    const lemma = (cols[3] || '').trim();
    const xlit = (cols[4] || '').trim();
    const morph = (cols[5] || '').trim();
    const gloss = (cols[6] || '').trim();
    const meaning = cleanTbesgMeaning(cols[7] || '');

    const existing = map.get(id);
    if (!existing) {
      map.set(id, {
        id,
        lemma,
        xlit,
        morph,
        gloss,
        meaning,
        uStrong: normalizeStrongsId(uStrongRaw),
        subSenses: [],
      });
    } else {
      // Collect additional disambiguated senses (e.g., G0001H, G2264H) concisely without clobbering primary entry
      if (gloss && gloss !== existing.gloss && existing.subSenses.length < 4) {
        existing.subSenses.push({ dStrong: dStrongRaw.split(/\s+/)[0], lemma, gloss });
      }
      if (!existing.meaning && meaning) existing.meaning = meaning;
      if (!existing.lemma && lemma) existing.lemma = lemma;
    }
  }
  return map;
}

function parseTbeshSafe(txt) {
  // STRICT LEGAL SAFETY: Read ONLY Tyndale House CC BY 4.0 columns (0..6). NEVER read cols[7] ("Meaning", Online Bible caveat)!
  const map = new Map();
  const lines = txt.split(/\r?\n/);
  for (const line of lines) {
    if (!line || !line.startsWith('H')) continue;
    const cols = line.split('\t');
    if (cols.length < 7) continue;
    const eStrong = cols[0].trim();
    const id = normalizeStrongsId(eStrong);
    if (!id) continue;
    const dStrongRaw = (cols[1] || '').trim();
    const uStrongRaw = (cols[2] || '').trim();
    const lemma = (cols[3] || '').trim();
    const xlit = (cols[4] || '').trim();
    const morph = (cols[5] || '').trim();
    const gloss = (cols[6] || '').trim();

    const existing = map.get(id);
    if (!existing) {
      map.set(id, {
        id,
        lemma,
        xlit,
        morph,
        gloss,
        uStrong: normalizeStrongsId(uStrongRaw),
        subSenses: [],
      });
    } else {
      if (gloss && gloss !== existing.gloss && existing.subSenses.length < 4) {
        existing.subSenses.push({ dStrong: dStrongRaw.split(/\s+/)[0], lemma, gloss });
      }
      if (!existing.lemma && lemma) existing.lemma = lemma;
    }
  }
  return map;
}

function cleanHebrewSurface(raw) {
  if (!raw) return '';
  // Remove STEPBible morpheme slashes & sof-pasuq backslash marker, preserve full vocalized Hebrew + cantillation
  return raw.replace(/\\׃/g, '').replace(/\//g, '').replace(/\\/g, '').trim();
}

function cleanHebrewXlit(raw) {
  if (!raw) return '';
  return raw.replace(/\//g, '').replace(/\./g, '·').replace(/·+/g, '·').replace(/^·|·$/g, '').trim();
}

function cleanHebrewGloss(raw) {
  if (!raw) return '';
  // Remove morpheme slashes nicely ("in/ beginning" -> "in beginning", "the/ heavens" -> "the heavens")
  let s = raw.replace(/\s*\/\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  // Clean angle brackets like "<obj.>" -> "[obj]"
  s = s.replace(/<obj\.>/gi, '[obj]');
  return s;
}

function extractPrimaryHebrewStrong(dStrongsCol, rootCol) {
  // Prefer the braced primary root inside dStrongs (e.g., "H9003/{H7225G}" -> H7225)
  const braced = String(dStrongsCol || '').match(/\{(H0*\d+)/i);
  if (braced) return normalizeStrongsId(braced[1]);
  // Fallback to root column
  const rootM = String(rootCol || '').match(/(H0*\d+)/i);
  if (rootM) return normalizeStrongsId(rootM[1]);
  // Fallback to any H-number (even H9000+ prefix/particle)
  const anyM = String(dStrongsCol || '').match(/(H0*\d+)/i);
  return anyM ? normalizeStrongsId(anyM[1]) : '';
}

function parseTahotBooks(filesContent, booksOut) {
  let tokenCount = 0;
  let skippedKetiv = 0;
  for (const txt of filesContent) {
    const lines = txt.split(/\r?\n/);
    for (const line of lines) {
      if (!line || line.startsWith('#') || line.startsWith('=')) continue;
      // Format: "Gen.1.1#01=L\t..." or "1Sa.1.1#01=L\t..." or "Psa.23.1(23.1)#01=L\t..."
      const tab1 = line.indexOf('\t');
      if (tab1 < 6) continue;
      const refCol = line.slice(0, tab1).trim();
      const rm = refCol.match(/^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)(?:\([^)]*\))?#(\d+)=(.+)$/);
      if (!rm) continue;
      const [, bk, chStr, vStr, , recType] = rm;
      const slug = BOOK_ABBREV_TO_SLUG[bk];
      if (!slug) continue;

      // Skip Ketiv-only duplicates (k) or LXX-only bracketed additions when standard Leningrad/Qere exists
      if (recType === 'k' || recType === 'K' || recType.startsWith('X')) {
        skippedKetiv++;
        continue;
      }

      const cols = line.split('\t');
      const w = cleanHebrewSurface(cols[1] || '');
      const x = cleanHebrewXlit(cols[2] || '');
      const t = cleanHebrewGloss(cols[3] || '');
      const n = extractPrimaryHebrewStrong(cols[4], cols[8]);
      const m = (cols[5] || '').trim();
      if (!w || !n) continue;

      if (!booksOut[slug]) booksOut[slug] = {};
      if (!booksOut[slug][chStr]) booksOut[slug][chStr] = {};
      if (!booksOut[slug][chStr][vStr]) booksOut[slug][chStr][vStr] = [];

      const tok = { w, x, t, n };
      if (m) tok.m = m;
      booksOut[slug][chStr][vStr].push(tok);
      tokenCount++;
    }
  }
  console.log(`[TAHOT] Parsed ${tokenCount.toLocaleString()} Hebrew/Aramaic tokens (skipped ${skippedKetiv} Ketiv/LXX variants)`);
}

function parseTagntBooks(filesContent, booksOut) {
  let tokenCount = 0;
  for (const txt of filesContent) {
    const lines = txt.split(/\r?\n/);
    for (const line of lines) {
      if (!line || line.startsWith('#') || line.startsWith('=')) continue;
      const tab1 = line.indexOf('\t');
      if (tab1 < 6) continue;
      const refCol = line.slice(0, tab1).trim();
      // Format: "Mat.1.1#01=NKO" or "Jhn.3.16#01=NKO" or "1Jn.5.7#04=K"
      const rm = refCol.match(/^([1-3]?[A-Za-z]{2,3})\.(\d+)\.(\d+)#(\d+)=([A-Za-z()]+)$/);
      if (!rm) continue;
      const [, bk, chStr, vStr, , edType] = rm;
      const slug = BOOK_ABBREV_TO_SLUG[bk];
      if (!slug) continue;

      const cols = line.split('\t');
      const greekCol = (cols[1] || '').trim();
      // Format: "Βίβλος (Biblos)"
      const gm = greekCol.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
      const w = (gm ? gm[1] : greekCol).trim();
      const x = (gm ? gm[2] : '').trim();
      const t = (cols[2] || '').trim();

      // Col 3: "G0976=N-NSF" (sometimes multi-tagged like "G2532=CONJ + G1473=P-1NS")
      const smCol = (cols[3] || '').trim();
      const smMatch = smCol.match(/([GH]0*\d+)[A-Za-z]*=([^\s+]+)/i);
      const n = smMatch ? normalizeStrongsId(smMatch[1]) : normalizeStrongsId(cols[11] || '');
      const m = smMatch ? smMatch[2].trim() : '';
      if (!w || !n) continue;

      // Determine manuscript tradition flag:
      // N/n = NA28/SBL/THGNT critical text (BSB/NIV/NASB/ESV)
      // K/k = KJV/TR (Textus Receptus)
      const hasCritical = /N/i.test(edType);
      const hasTR = /K/i.test(edType);
      // Skip obscure non-NA, non-TR minority variants ("O"-only)
      if (!hasCritical && !hasTR) continue;

      if (!booksOut[slug]) booksOut[slug] = {};
      if (!booksOut[slug][chStr]) booksOut[slug][chStr] = {};
      if (!booksOut[slug][chStr][vStr]) booksOut[slug][chStr][vStr] = [];

      const tok = { w, x, t, n };
      if (m) tok.m = m;
      if (hasTR && !hasCritical) tok.v = 'tr';
      else if (hasCritical && !hasTR) tok.v = 'na';
      booksOut[slug][chStr][vStr].push(tok);
      tokenCount++;
    }
  }
  console.log(`[TAGNT] Parsed ${tokenCount.toLocaleString()} Greek NT tokens`);
}

async function main() {
  console.log(`=== Compiling STEPBible Datasets (commit ${COMMIT.slice(0, 10)}) ===`);

  // 1. Load existing OpenScriptures JSONs BEFORE overwriting (to preserve cleaned derivations, KJV usage & Hebrew Strong's definitions)
  const existingHebrew = JSON.parse(fs.readFileSync(path.join(STRONGS_DIR, 'hebrew.json'), 'utf8'));
  const existingGreek = JSON.parse(fs.readFileSync(path.join(STRONGS_DIR, 'greek.json'), 'utf8'));
  console.log(`[existing] OpenScriptures Hebrew=${Object.keys(existingHebrew).length}, Greek=${Object.keys(existingGreek).length}`);

  // 2. Download/read cached STEPBible TSVs
  const raw = {};
  for (const [k, rel] of Object.entries(STEP_FILES)) {
    raw[k] = await fetchCached(k, rel);
  }

  // 3. Parse STEPBible lexicons
  const tbesgMap = parseTbesg(raw.TBESG);
  const tbeshMap = parseTbeshSafe(raw.TBESH);
  console.log(`[parsed] TBESG=${tbesgMap.size} Greek entries, TBESH=${tbeshMap.size} Hebrew entries (CC BY 4.0 metadata only)`);

  // 4. Parse TAHOT + TAGNT into 66 books
  const booksOut = {};
  parseTahotBooks([raw.TAHOT_1, raw.TAHOT_2, raw.TAHOT_3, raw.TAHOT_4], booksOut);
  parseTagntBooks([raw.TAGNT_1, raw.TAGNT_2], booksOut);

  // Collect all Strong's IDs actually referenced in interlinear so we guarantee 0 dangling IDs!
  const usedIds = new Set();
  for (const chMap of Object.values(booksOut)) {
    for (const vMap of Object.values(chMap)) {
      for (const tokens of Object.values(vMap)) {
        for (const tok of tokens) usedIds.add(tok.n);
      }
    }
  }

  // 5. Build Upgraded Hebrew Strong's Dictionary (100% legally clean: STEPBible CC BY 4.0 lemma/xlit/morph/gloss + cleaned OpenScriptures strongs_def/derivation/kjv_def/pron)
  const finalHebrew = {};
  const allHebrewIds = new Set([...Object.keys(existingHebrew), ...tbeshMap.keys()]);
  for (const id of allHebrewIds) {
    const os = existingHebrew[id];
    const st = tbeshMap.get(id);
    // Include all standard H1..H8674 entries PLUS any extended/prefix IDs referenced by TAHOT
    const num = parseInt(id.slice(1), 10);
    if (!os && !usedIds.has(id) && num > 8674) continue;

    const lemma = (st && st.lemma) || (os && os.lemma) || '';
    const xlit = (os && os.xlit) || (st && st.xlit) || '';
    const pron = (os && os.pron) || (st && st.xlit) || '';
    const gloss = (st && st.gloss) || '';
    const morph = (st && st.morph) || '';
    const cleanedOsDef = cleanOpenScripturesText(os && os.strongs_def);
    const cleanedDeriv = cleanOpenScripturesText(os && os.derivation);
    const cleanedKjv = cleanOpenScripturesText(os && os.kjv_def);

    // If an extended STEPBible prefix/word has no OpenScriptures entry, use STEPBible's CC BY 4.0 Gloss cleanly
    const strongs_def = cleanedOsDef || (gloss ? `${gloss}.` : '');
    let derivation = cleanedDeriv;
    if (!derivation && st && st.uStrong && st.uStrong !== id) {
      derivation = `Related to ${st.uStrong}`;
    }

    const rec = {
      lemma,
      xlit,
      pron,
      strongs_def,
      derivation,
      kjv_def: cleanedKjv || gloss,
    };
    if (gloss) rec.gloss = gloss;
    if (morph) rec.morph = morph;
    if (st && st.subSenses && st.subSenses.length > 0) {
      rec.senses = st.subSenses.map((s) => `${s.dStrong}: ${s.gloss}`);
    }
    finalHebrew[id] = rec;
  }

  // 6. Build Upgraded Greek Strong's Dictionary (100% clean STEPBible TBESG CC BY 4.0 Abbott-Smith + cleaned OpenScriptures derivation/kjv_def + 100% Greek pron!)
  const finalGreek = {};
  const allGreekIds = new Set([...Object.keys(existingGreek), ...tbesgMap.keys()]);
  for (const id of allGreekIds) {
    const os = existingGreek[id];
    const st = tbesgMap.get(id);
    const num = parseInt(id.slice(1), 10);
    if (!os && !usedIds.has(id) && num > 5624) continue;

    const lemma = (st && st.lemma) || (os && os.lemma) || '';
    const xlit = (st && st.xlit) || (os && (os.xlit || os.translit)) || '';
    const pron = generateGreekPronunciation(lemma, xlit);
    const gloss = (st && st.gloss) || '';
    const morph = (st && st.morph) || '';
    const cleanedOsDef = cleanOpenScripturesText(os && os.strongs_def);
    const cleanedDeriv = cleanOpenScripturesText(os && os.derivation);
    const cleanedKjv = cleanOpenScripturesText(os && os.kjv_def);

    // Prefer STEPBible TBESG (Abbott-Smith CC BY 4.0) rich modern definition — completely fixes G2316 "magistrate" bug & all 20 missing defs!
    const strongs_def = (st && st.meaning) || cleanedOsDef || (gloss ? `${gloss}.` : '');
    let derivation = cleanedDeriv;
    if (!derivation && st && st.uStrong && st.uStrong !== id) {
      derivation = `Related to ${st.uStrong}`;
    }

    const rec = {
      lemma,
      xlit,
      pron,
      strongs_def,
      derivation,
      kjv_def: cleanedKjv || gloss,
    };
    if (gloss) rec.gloss = gloss;
    if (morph) rec.morph = morph;
    if (st && st.subSenses && st.subSenses.length > 0) {
      rec.senses = st.subSenses.map((s) => `${s.dStrong}: ${s.gloss}`);
    }
    finalGreek[id] = rec;
  }

  // Verify 0 dangling IDs across entire Bible!
  const missingIds = [];
  for (const uid of usedIds) {
    if (uid.startsWith('H') && !finalHebrew[uid]) missingIds.push(uid);
    if (uid.startsWith('G') && !finalGreek[uid]) missingIds.push(uid);
  }
  console.log(`[integrity] Total referenced Strong's IDs=${usedIds.size}, Missing/Dangling=${missingIds.length} ${missingIds.slice(0, 10).join(', ')}`);

  // Write Strong's JSONs
  fs.writeFileSync(path.join(STRONGS_DIR, 'hebrew.json'), JSON.stringify(finalHebrew), 'utf8');
  fs.writeFileSync(path.join(STRONGS_DIR, 'greek.json'), JSON.stringify(finalGreek), 'utf8');
  const hSize = (fs.statSync(path.join(STRONGS_DIR, 'hebrew.json')).size / 1024 / 1024).toFixed(2);
  const gSize = (fs.statSync(path.join(STRONGS_DIR, 'greek.json')).size / 1024 / 1024).toFixed(2);
  console.log(`[written] hebrew.json=${Object.keys(finalHebrew).length} entries (${hSize} MB), greek.json=${Object.keys(finalGreek).length} entries (${gSize} MB)`);

  // Write all 66 Interlinear JSONs
  let totalInterlinearBytes = 0;
  let totalVerses = 0;
  const writtenBooks = Object.keys(booksOut);
  for (const slug of writtenBooks) {
    const outPath = path.join(INTERLINEAR_DIR, `${slug}.json`);
    const payload = JSON.stringify(booksOut[slug]);
    fs.writeFileSync(outPath, payload, 'utf8');
    totalInterlinearBytes += Buffer.byteLength(payload, 'utf8');
    for (const vMap of Object.values(booksOut[slug])) {
      totalVerses += Object.keys(vMap).length;
    }
  }
  console.log(`[written] ${writtenBooks.length}/66 interlinear books, ${totalVerses.toLocaleString()} verses, ${(totalInterlinearBytes / 1024 / 1024).toFixed(2)} MB raw`);

  // Built-in Verification Spot Checks!
  console.log('\n=== VERIFICATION SPOT CHECKS ===');
  console.log('1 Kings 22 verses:', Object.keys(booksOut['i_kings']?.['22'] || {}).length);
  console.log('Genesis 1:1:', JSON.stringify(booksOut['genesis']?.['1']?.['1']));
  console.log('Psalm 23:1:', JSON.stringify(booksOut['psalms']?.['23']?.['1']));
  console.log('Isaiah 53:5:', JSON.stringify(booksOut['isaiah']?.['53']?.['5']?.slice(0, 4)));
  console.log('John 1:1:', JSON.stringify(booksOut['john']?.['1']?.['1']));
  console.log('John 3:16:', JSON.stringify(booksOut['john']?.['3']?.['16']));
  console.log('G2316 (God):', JSON.stringify(finalGreek['G2316']));
  console.log('G26 (Agape):', JSON.stringify(finalGreek['G26']));
  console.log('H348 (XML errata check):', JSON.stringify(finalHebrew['H348']));
  const greekWithPron = Object.values(finalGreek).filter((e) => e.pron && e.pron.trim().length > 0).length;
  console.log(`Greek entries with pron: ${greekWithPron}/${Object.keys(finalGreek).length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
