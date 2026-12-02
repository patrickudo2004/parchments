/**
 * Lightweight, zero-dependency decoder for STEPBible Greek (Robinson/TAGNT)
 * and Hebrew/Aramaic (OSHM/TAHOT) morphology codes + lexical brief codes (TBESG/TBESH).
 * Attribution: Code taxonomy follows STEPBible.org (Tyndale House, Cambridge, CC BY 4.0).
 */

export interface DecodedMorphology {
    code: string;
    shortLabel: string;   // Compact badge e.g. "Verb · Aor Act Ind 3S"
    fullLabel: string;    // Full tooltip e.g. "Verb • Aorist Active Indicative • 3rd Person Singular"
    partOfSpeech: string; // e.g. "Verb", "Noun", "Adjective"
}

const GREEK_TENSE: Record<string, string> = {
    P: 'Present',
    I: 'Imperfect',
    F: 'Future',
    A: 'Aorist',
    X: 'Perfect',
    Y: 'Pluperfect',
    '2F': '2nd Future',
    '2A': '2nd Aorist',
    '2X': '2nd Perfect',
    '2Y': '2nd Pluperfect',
};

const GREEK_VOICE: Record<string, string> = {
    A: 'Active',
    M: 'Middle',
    P: 'Passive',
    E: 'Middle/Passive',
    D: 'Middle Deponent',
    O: 'Passive Deponent',
    N: 'Mid/Pass Deponent',
    Q: 'Impersonal Active',
};

const GREEK_MOOD: Record<string, string> = {
    I: 'Indicative',
    S: 'Subjunctive',
    O: 'Optative',
    M: 'Imperative',
    N: 'Infinitive',
    P: 'Participle',
    R: 'Imperative Participle',
};

const GREEK_CASE: Record<string, string> = {
    N: 'Nominative',
    G: 'Genitive',
    D: 'Dative',
    A: 'Accusative',
    V: 'Vocative',
};

const GREEK_NUMBER: Record<string, string> = {
    S: 'Singular',
    P: 'Plural',
};

const GREEK_GENDER: Record<string, string> = {
    M: 'Masculine',
    F: 'Feminine',
    N: 'Neuter',
};

const GREEK_PERSON: Record<string, string> = {
    '1': '1st Person',
    '2': '2nd Person',
    '3': '3rd Person',
};

const GREEK_POS_SIMPLE: Record<string, string> = {
    CONJ: 'Conjunction',
    PREP: 'Preposition',
    ADV: 'Adverb',
    PRT: 'Particle',
    INJ: 'Interjection',
    COND: 'Conditional',
    ARAM: 'Aramaic Word',
    HEB: 'Hebrew Word',
    'PRT-N': 'Negative Particle',
    'PRT-I': 'Interrogative Particle',
    'ADV-I': 'Interrogative Adverb',
    'ADV-N': 'Negative Adverb',
    'ADV-C': 'Comparative Adverb',
    'ADV-S': 'Superlative Adverb',
    'ADV-K': 'Correlative Adverb',
    'CONJ-N': 'Negative Conjunction',
};

const GREEK_POS_PREFIX: Record<string, string> = {
    N: 'Noun',
    A: 'Adjective',
    T: 'Definite Article',
    P: 'Personal Pronoun',
    R: 'Relative Pronoun',
    D: 'Demonstrative Pronoun',
    I: 'Interrogative Pronoun',
    X: 'Indefinite Pronoun',
    F: 'Reflexive Pronoun',
    S: 'Possessive Pronoun',
    C: 'Reciprocal Pronoun',
    K: 'Correlative Pronoun',
    Q: 'Correlative/Interrogative',
};

const GREEK_SUFFIX_EXTRA: Record<string, string> = {
    P: 'Proper Name',
    L: 'Location',
    G: 'People Group',
    T: 'Title',
    C: 'Comparative',
    S: 'Superlative',
    I: 'Indeclinable',
    N: 'Negative',
    K: 'Crasis',
    ATT: 'Attic',
};

function decodeGreekMorph(code: string): DecodedMorphology {
    const clean = code.trim();
    if (GREEK_POS_SIMPLE[clean]) {
        const pos = GREEK_POS_SIMPLE[clean];
        return { code: clean, shortLabel: pos, fullLabel: pos, partOfSpeech: pos };
    }

    const parts = clean.split('-');
    const head = parts[0];

    // Verb: V-AAI-3S, V-2AMS-3S, V-PAP-NSM, V-AAN
    if (head === 'V') {
        const tvm = parts[1] || '';
        const tail = parts[2] || '';
        let idx = 0;
        let tenseKey = tvm[idx] || '';
        if (tenseKey === '2' && tvm[idx + 1]) {
            tenseKey = tvm.slice(idx, idx + 2);
            idx += 2;
        } else {
            idx += 1;
        }
        const voiceKey = tvm[idx] || '';
        const moodKey = tvm[idx + 1] || '';

        const tense = GREEK_TENSE[tenseKey] || '';
        const voice = GREEK_VOICE[voiceKey] || '';
        const mood = GREEK_MOOD[moodKey] || '';

        const details: string[] = [];
        if (tail) {
            if (/^[123]/.test(tail)) {
                const p = GREEK_PERSON[tail[0]];
                const n = GREEK_NUMBER[tail[1]];
                if (p) details.push(p);
                if (n) details.push(n);
            } else {
                const c = GREEK_CASE[tail[0]];
                const n = GREEK_NUMBER[tail[1]];
                const g = GREEK_GENDER[tail[2]];
                if (c) details.push(c);
                if (n) details.push(n);
                if (g) details.push(g);
            }
        }
        const core = [tense, voice, mood].filter(Boolean).join(' ');
        const full = ['Verb', core, details.join(' ')].filter(Boolean).join(' · ');
        const shortCore = [tense.slice(0, 3), voice.slice(0, 3), mood.slice(0, 3)].filter(Boolean).join(' ');
        const shortLabel = ['Verb', shortCore || tvm, tail].filter(Boolean).join(' · ');
        return { code: clean, shortLabel, fullLabel: full, partOfSpeech: 'Verb' };
    }

    // Nominal / Pronoun / Article / Adjective: N-ASM-T, T-NSM, P-1GS, A-NSM
    const pos = GREEK_POS_PREFIX[head];
    if (pos) {
        const mid = parts[1] || '';
        const extra = parts[2] ? GREEK_SUFFIX_EXTRA[parts[2]] : '';
        const traits: string[] = [];
        let mIdx = 0;
        if (/^[123]/.test(mid)) {
            traits.push(GREEK_PERSON[mid[0]]);
            mIdx = 1;
        }
        const c = GREEK_CASE[mid[mIdx]];
        const n = GREEK_NUMBER[mid[mIdx + 1]];
        const g = GREEK_GENDER[mid[mIdx + 2]];
        if (c) traits.push(c);
        if (n) traits.push(n);
        if (g) traits.push(g);
        if (extra) traits.push(extra);

        const full = [pos, traits.filter(Boolean).join(' ')].filter(Boolean).join(' · ');
        const shortLabel = [pos, mid].filter(Boolean).join(' · ');
        return { code: clean, shortLabel, fullLabel: full, partOfSpeech: pos };
    }

    return { code: clean, shortLabel: clean, fullLabel: clean, partOfSpeech: clean };
}

const HEB_STEMS: Record<string, string> = {
    q: 'Qal', N: 'Niphal', p: 'Piel', P: 'Pual', h: 'Hiphil', H: 'Hophal', t: 'Hithpael',
    o: 'Polel', O: 'Polal', r: 'Hithpolel', m: 'Poel', M: 'Poal', k: 'Palel', K: 'Pulal',
    Q: 'Qal Passive', l: 'Pilpel', L: 'Polpal', f: 'Hithpalpel', D: 'Nithpael',
    // Aramaic stems
    a: 'Peal', e: 'Peil', u: 'Hithpeel', i: 'Pael', c: 'Haphel',
};

const HEB_CONJ: Record<string, string> = {
    p: 'Perfect', q: 'Sequential Perfect', i: 'Imperfect', w: 'Sequential Imperfect',
    h: 'Cohortative', j: 'Jussive', v: 'Imperative', r: 'Active Participle',
    s: 'Passive Participle', a: 'Infinitive Absolute', c: 'Infinitive Construct',
};

const HEB_GENDER: Record<string, string> = { m: 'Masculine', f: 'Feminine', b: 'Both', c: 'Common' };
const HEB_NUMBER: Record<string, string> = { s: 'Singular', p: 'Plural', d: 'Dual' };
const HEB_STATE: Record<string, string> = { a: 'Absolute', c: 'Construct', d: 'Determined' };

function decodeHebrewSegment(seg: string): { pos: string; label: string } {
    if (!seg) return { pos: '', label: '' };
    const t = seg[0];
    if (t === 'C') return { pos: 'Conjunction', label: 'Conjunction' };
    if (t === 'R') return { pos: 'Preposition', label: 'Preposition' };
    if (t === 'D') return { pos: 'Adverb', label: 'Adverb' };
    if (t === 'T') {
        const sub = seg[1];
        const map: Record<string, string> = {
            d: 'Definite Article', o: 'Direct Object Marker', n: 'Negative Particle',
            i: 'Interrogative Particle', r: 'Relative Particle', j: 'Interjection',
            m: 'Demonstrative Particle', e: 'Exhortation Particle', a: 'Affirmation Particle',
        };
        const label = map[sub] || 'Particle';
        return { pos: label, label };
    }
    if (t === 'S') {
        const kind = seg[1] === 'p' ? 'Pronominal Suffix' : seg[1] === 'd' ? 'Directional He' : 'Suffix';
        const p = GREEK_PERSON[seg[2]];
        const g = HEB_GENDER[seg[3]];
        const n = HEB_NUMBER[seg[4]];
        const details = [p, g, n].filter(Boolean).join(' ');
        return { pos: kind, label: details ? `${kind} (${details})` : kind };
    }
    if (t === 'N') {
        const kindMap: Record<string, string> = { c: 'Common Noun', p: 'Proper Noun', g: 'Gentilic Noun' };
        const pos = kindMap[seg[1]] || 'Noun';
        const g = HEB_GENDER[seg[2]];
        const n = HEB_NUMBER[seg[3]];
        const st = HEB_STATE[seg[4]];
        const details = [g, n, st].filter(Boolean).join(' ');
        return { pos, label: details ? `${pos} · ${details}` : pos };
    }
    if (t === 'A') {
        const pos = 'Adjective';
        const g = HEB_GENDER[seg[2]];
        const n = HEB_NUMBER[seg[3]];
        const st = HEB_STATE[seg[4]];
        const details = [g, n, st].filter(Boolean).join(' ');
        return { pos, label: details ? `${pos} · ${details}` : pos };
    }
    if (t === 'P') {
        const kindMap: Record<string, string> = {
            p: 'Personal Pronoun', d: 'Demonstrative Pronoun', i: 'Interrogative Pronoun',
            r: 'Relative Pronoun', f: 'Indefinite Pronoun',
        };
        const pos = kindMap[seg[1]] || 'Pronoun';
        const p = GREEK_PERSON[seg[2]];
        const g = HEB_GENDER[seg[3]];
        const n = HEB_NUMBER[seg[4]];
        const details = [p, g, n].filter(Boolean).join(' ');
        return { pos, label: details ? `${pos} · ${details}` : pos };
    }
    if (t === 'V') {
        const stem = HEB_STEMS[seg[1]] || '';
        const conj = HEB_CONJ[seg[2]] || '';
        const rest = seg.slice(3);
        const traits: string[] = [];
        if (rest) {
            if (/^[123]/.test(rest)) {
                traits.push(GREEK_PERSON[rest[0]], HEB_GENDER[rest[1]], HEB_NUMBER[rest[2]]);
            } else {
                traits.push(HEB_GENDER[rest[0]], HEB_NUMBER[rest[1]], HEB_STATE[rest[2]]);
            }
        }
        const core = [stem, conj].filter(Boolean).join(' ');
        const tail = traits.filter(Boolean).join(' ');
        return { pos: 'Verb', label: ['Verb', core, tail].filter(Boolean).join(' · ') };
    }
    return { pos: seg, label: seg };
}

function decodeHebrewMorph(code: string): DecodedMorphology {
    const clean = code.trim();
    const isAramaic = clean.startsWith('A');
    const body = (clean.startsWith('H') || clean.startsWith('A')) ? clean.slice(1) : clean;
    const segments = body.split('/').filter(Boolean);
    const decoded = segments.map(decodeHebrewSegment);

    // Pick the primary lexical segment (prefer Verb/Noun/Adjective/Pronoun over prefix/suffix)
    const mainSeg =
        decoded.find((d) => ['Verb', 'Common Noun', 'Proper Noun', 'Gentilic Noun', 'Noun', 'Adjective', 'Pronoun', 'Personal Pronoun'].includes(d.pos)) ||
        decoded[decoded.length - 1] ||
        { pos: clean, label: clean };

    const full = (isAramaic ? '[Aramaic] ' : '') + decoded.map((d) => d.label).join(' + ');
    return {
        code: clean,
        shortLabel: mainSeg.label.split(' · ').slice(0, 2).join(' · '),
        fullLabel: full,
        partOfSpeech: mainSeg.pos,
    };
}

/** Decode STEPBible lexical brief morph codes from TBESG/TBESH (e.g. "G:N-M/F", "H:V", "N:N-F-P") */
function decodeBriefLexicalMorph(code: string): DecodedMorphology {
    const clean = code.trim();
    const primary = clean.split('/')[0].trim();
    const m = primary.match(/^([GHAN]):(.+)$/);
    if (!m) return { code: clean, shortLabel: clean, fullLabel: clean, partOfSpeech: clean };
    const [, langCode, body] = m;
    const langLabel = langCode === 'A' ? 'Aramaic' : langCode === 'N' ? 'Proper Name' : '';
    const head = body.split('-')[0];
    const map: Record<string, string> = {
        N: 'Noun', V: 'Verb', A: 'Adjective', D: 'Adverb', ADV: 'Adverb',
        P: 'Pronoun', PerP: 'Personal Pronoun', DemP: 'Demonstrative Pronoun',
        Prep: 'Preposition', PREP: 'Preposition', Conj: 'Conjunction', CONJ: 'Conjunction',
        Part: 'Particle', PRT: 'Particle', Inj: 'Interjection', INJ: 'Interjection',
        Cond: 'Conditional', COND: 'Conditional', T: 'Definite Article', Num: 'Number',
    };
    const pos = map[head] || head;
    const genderPart = body.includes('-M') ? 'Masculine' : body.includes('-F') ? 'Feminine' : body.includes('-N') ? 'Neuter' : '';
    const full = [langLabel, pos, genderPart].filter(Boolean).join(' · ');
    return { code: clean, shortLabel: pos, fullLabel: full || clean, partOfSpeech: pos };
}

/**
 * Decodes any STEPBible morphology code (Hebrew TAHOT, Greek TAGNT, or TBESG/TBESH lexical code)
 * into clean human-readable labels for badges and tooltips.
 */
export function decodeMorphology(code?: string | null): DecodedMorphology | null {
    if (!code || !code.trim()) return null;
    const clean = code.trim();
    if (/^[GHAN]:/.test(clean)) {
        return decodeBriefLexicalMorph(clean);
    }
    if (/^[HA][A-Za-z]/.test(clean) && !clean.includes('-') && !GREEK_POS_SIMPLE[clean]) {
        return decodeHebrewMorph(clean);
    }
    return decodeGreekMorph(clean);
}
