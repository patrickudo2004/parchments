/**
 * Build-time generator for Parchments Scripture Atlas (exp/scripture-atlas).
 * Distills public/data/references/tsk/tsk.json (31,102 verses, ~344k weighted TSK links)
 * into:
 *   1. public/data/references/atlas/chapter-graph.json  (~250 KB, instant <30ms load for Halo Ring, Arc View & Canon Wall)
 *   2. public/data/references/atlas/books/<slug>.json   (66 tiny per-book bidirectional outgoing+incoming verse thread files)
 *
 * Run: node scripts/build_atlas_graph.cjs
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const TSK_PATH = path.join(ROOT, 'public', 'data', 'references', 'tsk', 'tsk.json');
const OUT_DIR = path.join(ROOT, 'public', 'data', 'references', 'atlas');
const BOOKS_OUT_DIR = path.join(OUT_DIR, 'books');

const BOOKS = [
  { name: 'Genesis', slug: 'genesis', chapters: 50 },
  { name: 'Exodus', slug: 'exodus', chapters: 40 },
  { name: 'Leviticus', slug: 'leviticus', chapters: 27 },
  { name: 'Numbers', slug: 'numbers', chapters: 36 },
  { name: 'Deuteronomy', slug: 'deuteronomy', chapters: 34 },
  { name: 'Joshua', slug: 'joshua', chapters: 24 },
  { name: 'Judges', slug: 'judges', chapters: 21 },
  { name: 'Ruth', slug: 'ruth', chapters: 4 },
  { name: '1 Samuel', slug: '1-samuel', chapters: 31 },
  { name: '2 Samuel', slug: '2-samuel', chapters: 24 },
  { name: '1 Kings', slug: '1-kings', chapters: 22 },
  { name: '2 Kings', slug: '2-kings', chapters: 25 },
  { name: '1 Chronicles', slug: '1-chronicles', chapters: 29 },
  { name: '2 Chronicles', slug: '2-chronicles', chapters: 36 },
  { name: 'Ezra', slug: 'ezra', chapters: 10 },
  { name: 'Nehemiah', slug: 'nehemiah', chapters: 13 },
  { name: 'Esther', slug: 'esther', chapters: 10 },
  { name: 'Job', slug: 'job', chapters: 42 },
  { name: 'Psalms', slug: 'psalms', chapters: 150 },
  { name: 'Proverbs', slug: 'proverbs', chapters: 31 },
  { name: 'Ecclesiastes', slug: 'ecclesiastes', chapters: 12 },
  { name: 'Song of Solomon', slug: 'song-of-solomon', chapters: 8 },
  { name: 'Isaiah', slug: 'isaiah', chapters: 66 },
  { name: 'Jeremiah', slug: 'jeremiah', chapters: 52 },
  { name: 'Lamentations', slug: 'lamentations', chapters: 5 },
  { name: 'Ezekiel', slug: 'ezekiel', chapters: 48 },
  { name: 'Daniel', slug: 'daniel', chapters: 12 },
  { name: 'Hosea', slug: 'hosea', chapters: 14 },
  { name: 'Joel', slug: 'joel', chapters: 3 },
  { name: 'Amos', slug: 'amos', chapters: 9 },
  { name: 'Obadiah', slug: 'obadiah', chapters: 1 },
  { name: 'Jonah', slug: 'jonah', chapters: 4 },
  { name: 'Micah', slug: 'micah', chapters: 7 },
  { name: 'Nahum', slug: 'nahum', chapters: 3 },
  { name: 'Habakkuk', slug: 'habakkuk', chapters: 3 },
  { name: 'Zephaniah', slug: 'zephaniah', chapters: 3 },
  { name: 'Haggai', slug: 'haggai', chapters: 2 },
  { name: 'Zechariah', slug: 'zechariah', chapters: 14 },
  { name: 'Malachi', slug: 'malachi', chapters: 4 },
  { name: 'Matthew', slug: 'matthew', chapters: 28 },
  { name: 'Mark', slug: 'mark', chapters: 16 },
  { name: 'Luke', slug: 'luke', chapters: 24 },
  { name: 'John', slug: 'john', chapters: 21 },
  { name: 'Acts', slug: 'acts', chapters: 28 },
  { name: 'Romans', slug: 'romans', chapters: 16 },
  { name: '1 Corinthians', slug: '1-corinthians', chapters: 16 },
  { name: '2 Corinthians', slug: '2-corinthians', chapters: 13 },
  { name: 'Galatians', slug: 'galatians', chapters: 6 },
  { name: 'Ephesians', slug: 'ephesians', chapters: 6 },
  { name: 'Philippians', slug: 'philippians', chapters: 4 },
  { name: 'Colossians', slug: 'colossians', chapters: 4 },
  { name: '1 Thessalonians', slug: '1-thessalonians', chapters: 5 },
  { name: '2 Thessalonians', slug: '2-thessalonians', chapters: 3 },
  { name: '1 Timothy', slug: '1-timothy', chapters: 6 },
  { name: '2 Timothy', slug: '2-timothy', chapters: 4 },
  { name: 'Titus', slug: 'titus', chapters: 3 },
  { name: 'Philemon', slug: 'philemon', chapters: 1 },
  { name: 'Hebrews', slug: 'hebrews', chapters: 13 },
  { name: 'James', slug: 'james', chapters: 5 },
  { name: '1 Peter', slug: '1-peter', chapters: 5 },
  { name: '2 Peter', slug: '2-peter', chapters: 3 },
  { name: '1 John', slug: '1-john', chapters: 5 },
  { name: '2 John', slug: '2-john', chapters: 1 },
  { name: '3 John', slug: '3-john', chapters: 1 },
  { name: 'Jude', slug: 'jude', chapters: 1 },
  { name: 'Revelation', slug: 'revelation', chapters: 22 },
];

// Build lookup map from slug/normalized book name -> bookIdx and chapter offsets
const slugToBookIdx = new Map();
const chapterOffset = [];
let totalChapters = 0;

BOOKS.forEach((b, idx) => {
  chapterOffset.push(totalChapters);
  totalChapters += b.chapters;
  slugToBookIdx.set(b.slug, idx);
  slugToBookIdx.set(b.name.toLowerCase(), idx);
  slugToBookIdx.set(b.name.toLowerCase().replace(/\s+/g, '-'), idx);
  slugToBookIdx.set(b.name.toLowerCase().replace(/\s+/g, ''), idx);
});
// Aliases occasionally found in TSK
slugToBookIdx.set('psalm', 18);
slugToBookIdx.set('song-of-songs', 21);
slugToBookIdx.set('canticles', 21);

function parseVerseId(id) {
  if (!id || typeof id !== 'string') return null;
  const m = id.trim().toLowerCase().match(/^(.+)-(\d+)-(\d+)$/);
  if (!m) return null;
  const bookSlug = m[1];
  const chapter = parseInt(m[2], 10);
  const verse = parseInt(m[3], 10);
  const bookIdx = slugToBookIdx.get(bookSlug);
  if (bookIdx === undefined || isNaN(chapter) || isNaN(verse)) return null;
  const book = BOOKS[bookIdx];
  if (chapter < 1 || chapter > book.chapters) return null;
  const chGlobalIdx = chapterOffset[bookIdx] + (chapter - 1);
  return { bookIdx, chapter, verse, chGlobalIdx };
}

console.log('[build_atlas_graph] Reading TSK dataset:', TSK_PATH);
const raw = JSON.parse(fs.readFileSync(TSK_PATH, 'utf8'));

// Chapter-level accumulators
const chOutCount = new Array(totalChapters).fill(0);
const chInCount = new Array(totalChapters).fill(0);
const chEdgeMap = new Map(); // "fromCh:toCh" -> { from, to, maxVotes, count }

// Per-book bidirectional verse maps: bookIdx -> { out: { "ch:v": [...] }, in: { "ch:v": [...] } }
const bookVerseData = BOOKS.map(() => ({ out: new Map(), in: new Map() }));

let totalVerseLinks = 0;
let parsedSourceVerses = 0;

for (const [srcId, refs] of Object.entries(raw)) {
  const src = parseVerseId(srcId);
  if (!src || !Array.isArray(refs)) continue;
  parsedSourceVerses++;

  const srcKey = `${src.chapter}:${src.verse}`;
  let outArr = bookVerseData[src.bookIdx].out.get(srcKey);
  if (!outArr) {
    outArr = [];
    bookVerseData[src.bookIdx].out.set(srcKey, outArr);
  }

  for (const r of refs) {
    const dst = parseVerseId(r.targetVerseId);
    if (!dst) continue;
    const votes = typeof r.votes === 'number' ? Math.max(0, Math.round(r.votes)) : 1;
    totalVerseLinks++;

    chOutCount[src.chGlobalIdx]++;
    chInCount[dst.chGlobalIdx]++;

    if (src.chGlobalIdx !== dst.chGlobalIdx) {
      const edgeKey = `${src.chGlobalIdx}:${dst.chGlobalIdx}`;
      const existing = chEdgeMap.get(edgeKey);
      if (existing) {
        existing.count++;
        if (votes > existing.maxVotes) existing.maxVotes = votes;
      } else {
        chEdgeMap.set(edgeKey, { from: src.chGlobalIdx, to: dst.chGlobalIdx, maxVotes: votes, count: 1 });
      }
    }

    // Store compact outgoing tuple: [dstBookIdx, dstCh, dstV, votes, displayRef]
    outArr.push([dst.bookIdx, dst.chapter, dst.verse, votes, r.displayRef || '']);

    // Store reverse incoming tuple on target book: [srcBookIdx, srcCh, srcV, votes]
    const dstKey = `${dst.chapter}:${dst.verse}`;
    let inArr = bookVerseData[dst.bookIdx].in.get(dstKey);
    if (!inArr) {
      inArr = [];
      bookVerseData[dst.bookIdx].in.set(dstKey, inArr);
    }
    inArr.push([src.bookIdx, src.chapter, src.verse, votes]);
  }
}

// Build compact chapter-level undirected/directed summary for blazing-fast 60fps Macro Canvas!
// Merge bidirectional pairs (a<->b) while preserving maxVotes & total link count, AND guarantee
// every chapter keeps at least its top 10 strongest connections so zero chapters ever look orphaned!
const pairMap = new Map();
for (const edge of chEdgeMap.values()) {
  const a = Math.min(edge.from, edge.to);
  const b = Math.max(edge.from, edge.to);
  const key = `${a}:${b}`;
  const cur = pairMap.get(key);
  if (cur) {
    cur.count += edge.count;
    if (edge.maxVotes > cur.maxVotes) cur.maxVotes = edge.maxVotes;
  } else {
    pairMap.set(key, { a, b, maxVotes: edge.maxVotes, count: edge.count });
  }
}

const perChTop = Array.from({ length: totalChapters }, () => []);
for (const p of pairMap.values()) {
  perChTop[p.a].push(p);
  perChTop[p.b].push(p);
}

const keepEdgeKeys = new Set();
// 1. Guarantee every chapter keeps its top 12 strongest chapter connections
for (let c = 0; c < totalChapters; c++) {
  perChTop[c].sort((x, y) => (y.maxVotes * 3 + y.count) - (x.maxVotes * 3 + x.count));
  for (let k = 0; k < Math.min(12, perChTop[c].length); k++) {
    const p = perChTop[c][k];
    keepEdgeKeys.add(`${p.a}:${p.b}`);
  }
}
// 2. Also keep every strong cross-chapter pair with maxVotes >= 5 or count >= 4 (up to ~24k edges)
const allPairsSorted = Array.from(pairMap.values()).sort(
  (x, y) => (y.maxVotes * 4 + y.count * 2) - (x.maxVotes * 4 + x.count * 2)
);
for (const p of allPairsSorted) {
  if (keepEdgeKeys.size >= 24000) break;
  if (p.maxVotes >= 4 || p.count >= 3) {
    keepEdgeKeys.add(`${p.a}:${p.b}`);
  }
}

const compactEdges = [];
for (const key of keepEdgeKeys) {
  const p = pairMap.get(key);
  // [chA, chB, maxVotes, count]
  compactEdges.push([p.a, p.b, p.maxVotes, p.count]);
}
// Sort ascending by strength so strongest arcs draw LAST (on top!) on canvas
compactEdges.sort((x, y) => (x[2] * 3 + x[3]) - (y[2] * 3 + y[3]));

fs.mkdirSync(BOOKS_OUT_DIR, { recursive: true });

const chapterGraphPayload = {
  version: 1,
  totalChapters,
  totalVerseLinks,
  sourceVerses: parsedSourceVerses,
  chOut: chOutCount,
  chIn: chInCount,
  // Each edge: [chA, chB, maxVotes, linkCount]
  edges: compactEdges,
};

const graphPath = path.join(OUT_DIR, 'chapter-graph.json');
fs.writeFileSync(graphPath, JSON.stringify(chapterGraphPayload));
const graphKb = (fs.statSync(graphPath).size / 1024).toFixed(1);

// Write 66 compact per-book bidirectional thread files (cap top 30 out + top 30 in per verse, deduplicated)
let totalBookBytes = 0;
BOOKS.forEach((book, idx) => {
  const bData = bookVerseData[idx];
  const outObj = {};
  const inObj = {};

  for (const [k, list] of bData.out.entries()) {
    list.sort((a, b) => b[3] - a[3]);
    const seen = new Set();
    const dedup = [];
    for (const item of list) {
      const sig = `${item[0]}:${item[1]}:${item[2]}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      // Omit displayRef if standard "Book Ch:V" to shrink JSON by ~45%
      const std = `${BOOKS[item[0]].name} ${item[1]}:${item[2]}`;
      dedup.push(item[4] && item[4] !== std ? item : item.slice(0, 4));
      if (dedup.length >= 30) break;
    }
    if (dedup.length > 0) outObj[k] = dedup;
  }

  for (const [k, list] of bData.in.entries()) {
    list.sort((a, b) => b[3] - a[3]);
    const seen = new Set();
    const dedup = [];
    for (const item of list) {
      const sig = `${item[0]}:${item[1]}:${item[2]}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      dedup.push(item);
      if (dedup.length >= 30) break;
    }
    if (dedup.length > 0) inObj[k] = dedup;
  }

  const outPath = path.join(BOOKS_OUT_DIR, `${book.slug}.json`);
  const payload = JSON.stringify({ b: idx, out: outObj, in: inObj });
  fs.writeFileSync(outPath, payload);
  totalBookBytes += Buffer.byteLength(payload, 'utf8');
});

console.log(`[build_atlas_graph] Parsed ${parsedSourceVerses} verses & ${totalVerseLinks} cross-reference links.`);
console.log(`[build_atlas_graph] Wrote chapter-graph.json: ${compactEdges.length} curated macro edges (${graphKb} KB).`);
console.log(`[build_atlas_graph] Wrote 66 per-book bidirectional thread files: total ${(totalBookBytes / 1024 / 1024).toFixed(2)} MB (avg ${(totalBookBytes / 66 / 1024).toFixed(1)} KB/book).`);
