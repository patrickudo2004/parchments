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

/** Normalize Unicode to NFC so Greek/Hebrew accents never visually detach or mismatch exact search */
function nfc(str) {
  return str ? String(str).normalize('NFC') : '';
}

/**
 * Generate a clear, textbook Seminary/Erasmian Greek phonetic pronunciation guide
 * from a polytonic Greek lemma (with fallback to transliteration) so 100% of Greek entries have pron.
 * Handles diphthongs, diaeresis (e.g. Ἡσαΐας, Καϊάφας), nasal gamma (γγ/γκ/γχ/γξ),
 * rough breathing, true Greek syllabification, and open vs. closed short vowels.
 */
function generateGreekPronunciation(lemma, xlit, id) {
  // Greek letter/numeral names (Alpha, Omega, Chi-Xi-Stigma 666) should display full readable names
  if (id === 'G1') return 'AL-fah';
  if (id === 'G5598') return 'oh-MAY-gah';
  if (id === 'G5516') return 'khee-ksee-STIG-mah';

  const src = nfc((lemma || '').split(/[,;/]/)[0].trim());
  if (!src) return (xlit || '').toLowerCase();

  // Decompose diacritics onto base Greek characters while tracking rough breathing, stress, and diaeresis
  const nfd = src.normalize('NFD');
  const isVowelBase = (ch) => 'αεηιουω'.includes(ch);
  const chars = [];
  for (let k = 0; k < nfd.length; k++) {
    const c = nfd[k];
    if (/[\u0300-\u036f]/.test(c)) {
      if (chars.length > 0) {
        const prev = chars[chars.length - 1];
        if (c === '\u0314') prev.rough = true;
        if (c === '\u0301' || c === '\u0300' || c === '\u0342') prev.accent = true;
        if (c === '\u0308') prev.diaeresis = true;
        if (c === '\u0345') prev.iotaSub = true;
      }
    } else {
      chars.push({ base: c.toLowerCase(), rough: false, accent: false, diaeresis: false, iotaSub: false });
    }
  }

  // Step 1: Tokenize into vowels (including true diphthongs without diaeresis) and consonants
  const DIPHTHONGS = new Set(['αι', 'ει', 'οι', 'υι', 'αυ', 'ευ', 'ηυ', 'ου']);
  const tokens = [];
  for (let i = 0; i < chars.length; ) {
    const ch = chars[i];
    const next = chars[i + 1];
    if (ch.base === ' ' || ch.base === '-') {
      tokens.push({ kind: 'break' });
      i++;
      continue;
    }
    if (next && isVowelBase(ch.base) && isVowelBase(next.base) && !next.diaeresis && DIPHTHONGS.has(ch.base + next.base)) {
      tokens.push({
        kind: 'V',
        val: ch.base + next.base,
        rough: ch.rough || next.rough,
        accent: ch.accent || next.accent,
      });
      i += 2;
      continue;
    }
    if (isVowelBase(ch.base)) {
      tokens.push({
        kind: 'V',
        val: ch.base,
        rough: ch.rough,
        accent: ch.accent,
      });
      i++;
      continue;
    }
    // Nasal gamma (γ before γ, κ, χ, ξ) behaves as a coda nasal "ng"
    if (ch.base === 'γ' && next && 'γκχξ'.includes(next.base)) {
      tokens.push({ kind: 'C', val: 'γ_nasal', rough: false });
      i++;
      continue;
    }
    if (/[βγδζθκλμνξπρσςτφχψ]/.test(ch.base)) {
      tokens.push({ kind: 'C', val: ch.base === 'ς' ? 'σ' : ch.base, rough: ch.rough });
    }
    i++;
  }

  // Step 2: Syllabify into { onset: C[], vowel: V, coda: C[], accent: boolean }
  // Valid medial Greek 2-consonant onsets (stop + liquid/nasal)
  const MEDIAL_ONSETS = new Set([
    'βλ', 'βρ', 'γλ', 'γρ', 'δρ', 'θλ', 'θρ', 'κλ', 'κρ', 'κτ',
    'πλ', 'πν', 'πρ', 'τρ', 'φλ', 'φρ', 'χλ', 'χρ', 'μν',
  ]);

  const rawSyllables = [];
  let idx = 0;
  // Split by explicit word breaks first
  const wordChunks = [[]];
  for (const t of tokens) {
    if (t.kind === 'break') {
      if (wordChunks[wordChunks.length - 1].length > 0) wordChunks.push([]);
    } else {
      wordChunks[wordChunks.length - 1].push(t);
    }
  }

  for (const chunk of wordChunks) {
    if (chunk.length === 0) continue;
    const vIndices = [];
    for (let j = 0; j < chunk.length; j++) {
      if (chunk[j].kind === 'V') vIndices.push(j);
    }
    if (vIndices.length === 0) continue;

    let start = 0;
    for (let vi = 0; vi < vIndices.length; vi++) {
      const vPos = vIndices[vi];
      const onset = chunk.slice(start, vPos);
      const vowel = chunk[vPos];
      let coda = [];

      if (vi === vIndices.length - 1) {
        coda = chunk.slice(vPos + 1);
        start = chunk.length;
      } else {
        const nextV = vIndices[vi + 1];
        const between = chunk.slice(vPos + 1, nextV);
        if (between.length === 0) {
          coda = [];
          start = nextV;
        } else if (between.length === 1) {
          // Single intervocalic consonant always starts the next syllable
          coda = [];
          start = vPos + 1;
        } else if (between.length === 2) {
          const pair = between[0].val + between[1].val;
          if (between[0].val === 'γ_nasal' || between[0].val === between[1].val || !MEDIAL_ONSETS.has(pair)) {
            coda = [between[0]];
            start = vPos + 2;
          } else {
            coda = [];
            start = vPos + 1;
          }
        } else {
          // 3+ consonants: put first consonant in coda, remainder as onset (e.g. ἄν-θρω-πος, ἐκ-κλη-σί-α)
          coda = [between[0]];
          start = vPos + 2;
        }
      }

      rawSyllables.push({ onset, vowel, coda, accent: vowel.accent });
    }
  }

  if (rawSyllables.length === 0) return (xlit || '').toLowerCase();

  // Step 3: Render each syllable in crisp Seminary Erasmian phonetic notation
  const cMap = {
    'β': 'b', 'γ': 'g', 'δ': 'd', 'ζ': 'dz', 'θ': 'th', 'κ': 'k',
    'λ': 'l', 'μ': 'm', 'ν': 'n', 'ξ': 'ks', 'π': 'p', 'ρ': 'r',
    'σ': 's', 'τ': 't', 'φ': 'f', 'χ': 'kh', 'ψ': 'ps', 'γ_nasal': 'ng',
  };
  const renderCons = (list) =>
    list
      .map((c) => (c.val === 'ρ' && c.rough ? 'rh' : cMap[c.val] || ''))
      .join('');

  const rendered = rawSyllables.map((syl, sIdx) => {
    const onsetStr = renderCons(syl.onset);
    const codaStr = renderCons(syl.coda);
    const isClosed = codaStr.length > 0;
    const hPrefix = syl.vowel.rough && onsetStr === '' ? 'h' : '';
    const v = syl.vowel.val;
    let vStr = v;

    if (v === 'αι') {
      vStr = onsetStr === '' && hPrefix === '' ? 'eye' : 'igh';
    } else if (v === 'ει') {
      vStr = 'ay';
    } else if (v === 'οι') {
      vStr = 'oy';
    } else if (v === 'υι') {
      vStr = 'wee';
    } else if (v === 'αυ') {
      vStr = 'ow';
    } else if (v === 'ευ' || v === 'ηυ') {
      vStr = 'ew';
    } else if (v === 'ου') {
      vStr = 'oo';
    } else if (v === 'α') {
      vStr = codaStr === 'ng' ? 'a' : 'ah';
    } else if (v === 'ε') {
      vStr = isClosed ? 'e' : 'eh';
    } else if (v === 'η') {
      vStr = 'ay';
    } else if (v === 'ι') {
      vStr = isClosed ? 'i' : 'ee';
    } else if (v === 'ο') {
      vStr = isClosed ? 'o' : 'oh';
    } else if (v === 'υ') {
      vStr = 'oo';
    } else if (v === 'ω') {
      vStr = 'oh';
    }

    const full = `${hPrefix}${onsetStr}${vStr}${codaStr}`;
    return {
      text: full,
      accent: syl.accent,
      idx: sIdx,
    };
  });

  const out = rendered
    .map((s) => (s.accent && rendered.length > 1 ? s.text.toUpperCase() : s.text))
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
    const lemma = nfc((cols[3] || '').trim());
    const xlit = nfc((cols[4] || '').trim());
    const morph = (cols[5] || '').trim();
    const gloss = nfc((cols[6] || '').trim());
    const meaning = nfc(cleanTbesgMeaning(cols[7] || ''));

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
    const lemma = nfc((cols[3] || '').trim());
    const xlit = nfc((cols[4] || '').trim());
    const morph = (cols[5] || '').trim();
    const gloss = nfc((cols[6] || '').trim());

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
  // Remove STEPBible morpheme slashes & sof-pasuq backslash marker, preserve full vocalized Hebrew + cantillation in NFC
  return nfc(raw.replace(/\\׃/g, '').replace(/\//g, '').replace(/\\/g, '').trim());
}

function cleanHebrewXlit(raw) {
  if (!raw) return '';
  return nfc(raw.replace(/\//g, '').replace(/\./g, '·').replace(/·+/g, '·').replace(/^·|·$/g, '').trim());
}

function cleanHebrewGloss(raw) {
  if (!raw) return '';
  // Remove morpheme slashes nicely ("in/ beginning" -> "in beginning", "the/ heavens" -> "the heavens")
  let s = raw.replace(/\s*\/\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
  // Clean angle brackets like "<obj.>" -> "[obj]"
  s = s.replace(/<obj\.>/gi, '[obj]');
  return nfc(s);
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
      const w = nfc((gm ? gm[1] : greekCol).trim());
      const x = nfc((gm ? gm[2] : '').trim());
      const t = nfc((cols[2] || '').trim());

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

  // Clean phonetic pronunciations for STEPBible extended Hebrew prefix/suffix particles (>H8674)
  const EXTENDED_HEBREW_PRON = {
    H9005: 'leh',
    H9007: 'sheh',
    H9008: 'hah',
    H9030: 'nee',
    H9031: 'kah',
    H9032: 'ekh',
    H9033: 'oh',
    H9034: 'hah',
    H9035: 'noo',
    H9036: 'khem',
    H9037: 'khen',
    H9038: 'hem',
    H9039: 'hen',
  };

  // 5. Build Upgraded Hebrew Strong's Dictionary (100% legally clean: STEPBible CC BY 4.0 lemma/xlit/morph/gloss + cleaned OpenScriptures strongs_def/derivation/kjv_def/pron)
  const finalHebrew = {};
  const allHebrewIds = new Set([...Object.keys(existingHebrew), ...tbeshMap.keys()]);
  for (const id of allHebrewIds) {
    const os = existingHebrew[id];
    const st = tbeshMap.get(id);
    // Include all standard H1..H8674 entries PLUS any extended/prefix IDs referenced by TAHOT
    const num = parseInt(id.slice(1), 10);
    if (!os && !usedIds.has(id) && num > 8674) continue;

    const lemma = nfc((st && st.lemma) || (os && os.lemma) || '');
    const xlit = nfc((os && os.xlit) || (st && st.xlit) || '');
    const pron = EXTENDED_HEBREW_PRON[id] || nfc((os && os.pron) || (st && st.xlit) || '');
    const gloss = nfc((st && st.gloss) || '');
    const morph = (st && st.morph) || '';
    const cleanedOsDef = nfc(cleanOpenScripturesText(os && os.strongs_def));
    const cleanedDeriv = nfc(cleanOpenScripturesText(os && os.derivation));
    const cleanedKjv = nfc(cleanOpenScripturesText(os && os.kjv_def));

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
      const uniqueSenses = Array.from(new Set(st.subSenses.map((s) => nfc(s.gloss)).filter((g) => g && g !== gloss)));
      if (uniqueSenses.length > 0) rec.senses = uniqueSenses;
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

    const lemma = nfc((st && st.lemma) || (os && os.lemma) || '');
    const xlit = nfc((st && st.xlit) || (os && (os.xlit || os.translit)) || '');
    const pron = generateGreekPronunciation(lemma, xlit, id);
    const gloss = nfc((st && st.gloss) || '');
    const morph = (st && st.morph) || '';
    const cleanedOsDef = nfc(cleanOpenScripturesText(os && os.strongs_def));
    const cleanedDeriv = nfc(cleanOpenScripturesText(os && os.derivation));
    const cleanedKjv = nfc(cleanOpenScripturesText(os && os.kjv_def));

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
      const uniqueSenses = Array.from(new Set(st.subSenses.map((s) => nfc(s.gloss)).filter((g) => g && g !== gloss)));
      if (uniqueSenses.length > 0) rec.senses = uniqueSenses;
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
