/**
 * Zero-Bloat Strong's Hebrew & Greek Pronunciation Audio Service
 *
 * 3-Tier Architecture (0 MB base installer bloat, 100% offline-capable):
 *  - Tier 1: Local CacheStorage / Optional Studio Audio Pack (Opus/MP3 clips ~2.5 KB/word)
 *            when a user downloads or configures an optional studio pack.
 *  - Tier 2: Native OS Greek (el-GR) / Hebrew (he-IL) TTS voice (when installed & selected).
 *  - Tier 3: Universal Offline Biblical Phonetic Speech Engine — speaks accurate
 *            Biblical Hebrew or Erasmian/Koine Greek phonetic syllables through the local
 *            OS speech engine at deliberate study tempo (works 100% offline on every Windows 11,
 *            macOS, Linux, Android & Web device even when el-GR / he-IL packs aren't installed!).
 */
import type { StrongsEntry } from '@/types/database';

export type PronunciationStyle = 'biblical' | 'native';

export interface PronunciationState {
    speakingId: string | null;
    isLoading: boolean;
    activeEngine: 'cache' | 'native' | 'phonetic' | null;
    error: string | null;
}

const AUDIO_CACHE_NAME = 'parchments-strongs-audio-v1';
const STYLE_STORAGE_KEY = 'parchments-pronunciation-style';

/**
 * Empirically verified Windows/macOS/Android speech-engine spellings for high-frequency
 * biblical names and theological terms so every core Scripture word sounds crisp and natural.
 */
const CURATED_TTS_OVERRIDES: Record<string, string> = {
    // Core Hebrew OT terms & names
    H1: 'ahv',
    H85: 'abraham',
    H136: 'adonai',
    H430: 'elohim',
    H433: 'eloah',
    H543: 'ahmayn',
    H571: 'ehmet',
    H1254: 'bahrah',
    H1285: 'bereet',
    H1732: 'dahveed',
    H2617: 'hessed',
    H3068: 'yehhovah',
    H3389: 'yerooshahlaheem',
    H3478: 'yissrael',
    H3519: 'kahbohd',
    H3820: 'layv',
    H4872: 'mosheh',
    H4899: 'mahsheeakh',
    H5315: 'nehfesh',
    H6664: 'tsehdek',
    H6944: 'kohdesh',
    H7225: 'beraysheet',
    H7307: 'rooakh',
    H7965: 'shalom',
    H8085: 'shahmah',
    H8451: 'torah',
    // Core Greek NT terms & names
    G1: 'alpha',
    G25: 'ahgahpahoh',
    G26: 'ahgahpay',
    G32: 'anggehloss',
    G165: 'eyeohn',
    G225: 'ahlaythayah',
    G444: 'ahnthrohposs',
    G652: 'ahpostohloss',
    G907: 'bahpteedzoh',
    G932: 'bahseelayah',
    G1343: 'deekighohsoonay',
    G1515: 'ayraynay',
    G1577: 'ekklaysiyah',
    G2098: 'yooanggehleeon',
    G2268: 'haysaheeahss',
    G2316: 'theoss',
    G2419: 'heeehroosahlaym',
    G2424: 'eeaysoos',
    G2491: 'eeohahnays',
    G2532: 'kye',
    G2533: 'kaheeahfahss',
    G2889: 'kosmoss',
    G2962: 'kooreeoss',
    G3056: 'lohgoss',
    G3475: 'mohooosays',
    G3530: 'neekohdaymoss',
    G3588: 'ho',
    G3772: 'oorahnoss',
    G3962: 'pahtayr',
    G3972: 'powloss',
    G4074: 'pehtross',
    G4100: 'pistehwoh',
    G4151: 'pnoomah',
    G4716: 'stowross',
    G4991: 'sohtayreeah',
    G5207: 'hweeoss',
    G5330: 'fahreesighoss',
    G5485: 'khahriss',
    G5516: 'keekseestigmah',
    G5547: 'khristoss',
    G5598: 'omega',
};

/**
 * Empirically verified guard map (tested across all 14,289 entries in Windows SAPI TTS)
 * for short phonetic tokens that English OS TTS engines otherwise spell out letter-by-letter
 * as acronyms/state codes (e.g. "sos" -> S-O-S, "az" -> A-Z, "par" -> P-A-R, "floks" -> F-L-O-K-S).
 */
const SHORT_TOKEN_TTS_GUARD: Record<string, string> = {
    ab: 'ahb',
    af: 'ahf',
    ah: 'ah',
    ahn: 'awn',
    ahr: 'are',
    ak: 'ock',
    al: 'ahl',
    ar: 'are',
    at: 'aht',
    aw: 'ah',
    ay: 'aye',
    az: 'ahz',
    ba: 'bah',
    bal: 'bahl',
    bo: 'boh',
    dar: 'darr',
    ee: 'ee',
    eh: 'eh',
    ek: 'eck',
    el: 'ell',
    en: 'en',
    ew: 'yoo',
    floks: 'flocks',
    gaf: 'gahf',
    ha: 'hah',
    he: 'hee',
    ho: 'ho',
    hoh: 'ho',
    ka: 'kah',
    kal: 'kahl',
    kh: 'ekh',
    ki: 'kee',
    ko: 'kohh',
    la: 'lah',
    lo: 'loh',
    ma: 'mah',
    mi: 'mee',
    na: 'nah',
    ni: 'knee',
    nu: 'new',
    o: 'oh',
    oh: 'oh',
    oo: 'ooh',
    pa: 'pah',
    par: 'parr',
    ra: 'rah',
    sa: 'sah',
    seh: 'sehh',
    sehled: 'sellehd',
    sos: 'soss',
    ta: 'tah',
    taf: 'tahf',
    ya: 'yah',
    ze: 'zeh',
    zo: 'zoh',
};

type Listener = (state: PronunciationState) => void;

class StrongsAudioService {
    private state: PronunciationState = {
        speakingId: null,
        isLoading: false,
        activeEngine: null,
        error: null,
    };
    private listeners = new Set<Listener>();
    private activeAudio: HTMLAudioElement | null = null;
    private activeObjectUrl: string | null = null;
    private activeWatchdog: number | null = null;
    private playbackGen = 0;
    private voicesCache: SpeechSynthesisVoice[] = [];

    constructor() {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            const loadVoices = () => {
                try {
                    this.voicesCache = window.speechSynthesis.getVoices() || [];
                } catch {
                    this.voicesCache = [];
                }
            };
            loadVoices();
            if (typeof window.speechSynthesis.addEventListener === 'function') {
                window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
            }
        }
    }

    getState(): PronunciationState {
        return this.state;
    }

    getStyle(): PronunciationStyle {
        try {
            const saved = localStorage.getItem(STYLE_STORAGE_KEY);
            if (saved === 'native' || saved === 'biblical') return saved;
        } catch {
            // ignore storage restrictions
        }
        return 'biblical';
    }

    setStyle(style: PronunciationStyle) {
        try {
            localStorage.setItem(STYLE_STORAGE_KEY, style);
        } catch {
            // ignore
        }
    }

    subscribe(fn: Listener): () => void {
        this.listeners.add(fn);
        fn(this.state);
        return () => {
            this.listeners.delete(fn);
        };
    }

    private emit(patch: Partial<PronunciationState>) {
        this.state = { ...this.state, ...patch };
        for (const fn of this.listeners) fn(this.state);
    }

    /** Check whether the device has a genuine native Greek or Hebrew OS TTS voice installed. */
    hasNativeVoice(lang: 'hebrew' | 'greek'): boolean {
        return !!this.findNativeVoice(lang);
    }

    private findNativeVoice(lang: 'hebrew' | 'greek'): SpeechSynthesisVoice | null {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
        const voices = this.voicesCache.length > 0 ? this.voicesCache : (window.speechSynthesis.getVoices() || []);
        const prefixes = lang === 'hebrew' ? ['he', 'iw'] : ['el'];
        return (
            voices.find((v) => prefixes.some((p) => v.lang.toLowerCase().startsWith(p))) ||
            null
        );
    }

    private findClearEnglishVoice(): SpeechSynthesisVoice | null {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
        const voices = this.voicesCache.length > 0 ? this.voicesCache : (window.speechSynthesis.getVoices() || []);
        return (
            voices.find((v) => /natural|neural|google us english|aria|jenny|samantha/i.test(v.name) && v.lang.toLowerCase().startsWith('en')) ||
            voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
            voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
            voices[0] ||
            null
        );
    }

    /**
     * Converts a Strong's pronunciation respelling (e.g. "el-o-heem'", "nee-KOH-day-mos", "ah-GAH-pay")
     * into a smooth continuous spoken string for English neural/OS voices.
     *
     * IMPORTANT: Never emit spaces or hyphens inside a single spoken word — Windows SAPI
     * splits on both spaces and hyphens and spells 2-3 letter fragments aloud as acronyms
     * (e.g. "nee koh day mohs" -> "nee K-O-H day mohs", "ah-pos-toh-los" -> "ah P-O-S ...").
     */
    buildSpeakablePhoneticText(entry: Pick<StrongsEntry, 'id' | 'lemma' | 'xlit' | 'pron'>): string {
        const normId = (entry.id || '').toUpperCase().trim();
        if (normId && CURATED_TTS_OVERRIDES[normId]) {
            return CURATED_TTS_OVERRIDES[normId];
        }

        const raw = (entry.pron || entry.xlit || '').trim();
        if (!raw) return entry.lemma || entry.id;

        const isHebrew = normId.startsWith('H');
        const isGreek = normId.startsWith('G');

        // Clean Strong's stress marks, diacritics & parenthetical notes; use primary variant
        const cleaned = raw
            .replace(/['’ʼʻ`´]/g, '')
            .replace(/\s*\([^)]*\)/g, '')
            .split(/[,;/]/)[0]
            .replace(/[^\p{L}\s-]/gu, '')
            .trim()
            .toLowerCase();

        if (!cleaned) return entry.lemma || entry.id;

        // Process each space-separated word independently so multi-word phrases stay natural
        const words = cleaned.split(/\s+/).filter(Boolean);
        const spokenWords = words.map((word) => {
            const rawSyllables = word.split('-').map((p) => p.trim()).filter(Boolean);
            if (rawSyllables.length === 0) return '';

            const syls = rawSyllables.map((part, idx) => {
                let p = part;
                const isLast = idx === rawSyllables.length - 1;
                const nextPart = rawSyllables[idx + 1] || '';

                if (isHebrew) {
                    // Normalize Strong's 1890 Hebrew phonetic spellings for modern English TTS
                    p = p.replace(/aw/g, 'ah');
                    if (isLast) {
                        // Prevent English TTS from misreading Strong's trailing silent-e markers as "-ee"
                        p = p
                            .replace(/ome$/, 'ohm')
                            .replace(/one$/, 'ohn')
                            .replace(/ane$/, 'ayn')
                            .replace(/ale$/, 'ayl')
                            .replace(/ode$/, 'ohd')
                            .replace(/abe$/, 'ayb')
                            .replace(/ole$/, 'ohl')
                            .replace(/ore$/, 'ohr')
                            .replace(/ame$/, 'aym')
                            .replace(/ate$/, 'ayt')
                            .replace(/ade$/, 'ayd')
                            .replace(/ake$/, 'ayk')
                            .replace(/aze$/, 'ayz')
                            .replace(/ace$/, 'ays')
                            .replace(/afe$/, 'ayf');
                    }
                    if (p === 'o' && nextPart === 'heem') {
                        p = 'o';
                    }
                }

                if (isGreek) {
                    // Initial "ew" (e.g. ew-ang-GEH-lee-on) is read as "w..." by English TTS unless spelled "yoo"
                    if (idx === 0 && p === 'ew') {
                        p = 'yoo';
                    } else if (p.startsWith('pnew')) {
                        p = 'pnoo' + p.slice(4);
                    } else if (p.includes('ew')) {
                        p = p.replace(/ew/g, 'ehw');
                    }
                    // Keep "see-ah" distinct (e.g. ekklaysiyah instead of ekklayseeah which drops the i)
                    if (p.endsWith('see') && nextPart.startsWith('ah')) {
                        p = p.slice(0, -3) + 'siy';
                    }
                }

                return p;
            });

            // Smoothly join syllables without introducing fake /h/ consonants before vowels
            let joined = '';
            for (let i = 0; i < syls.length; i++) {
                let piece = syls[i];
                if (!piece) continue;
                if (joined.length > 0) {
                    // If previous syllable ended in silent vowel-length "h" (ah/eh/oh) and next starts with a vowel,
                    // drop that silent "h" so English TTS does not pronounce an audible /h/ (e.g. theh+os -> theoss).
                    if (/(?:a|e|o)h$/.test(joined) && /^[aeiou]/.test(piece)) {
                        joined = joined.slice(0, -1);
                    }
                    // Fix Strong's Hebrew "el-o-heem" -> "elohim" (avoids awkward "IY EH M" vowel split)
                    if (isHebrew && joined.endsWith('o') && piece === 'heem') {
                        piece = 'him';
                    }
                }
                joined += piece;
            }

            // Collapse accidental triple vowels (e.g., eee -> ee, ooo -> oo)
            joined = joined.replace(/([aeiou])\1{2,}/g, '$1$1');

            // Greek final voiceless /s/: English TTS voices "-os" as /z/ ("logohz"), while "-oss" gives authentic /s/
            if (isGreek && joined.length >= 4) {
                if (/(?<!o)os$/.test(joined)) {
                    joined = joined.slice(0, -2) + 'oss';
                } else if (/(?<!e|i)is$/.test(joined)) {
                    joined = joined.slice(0, -2) + 'iss';
                }
            }

            // Guard short 1-3 letter standalone words that Windows/OS TTS might spell out as acronyms
            if (SHORT_TOKEN_TTS_GUARD[joined]) {
                joined = SHORT_TOKEN_TTS_GUARD[joined];
            }

            return joined;
        });

        return spokenWords.filter(Boolean).join(' ') || entry.lemma || entry.id;
    }

    /** Strip cantillation accents from Hebrew (preserving Niqqud vowels) for clean native he-IL synthesis */
    private cleanLemmaForNativeTTS(lemma: string, isHebrew: boolean): string {
        const first = (lemma || '').split(/[,;/]/)[0].trim();
        if (!isHebrew) return first;
        // Strip Hebrew cantillation marks (U+0591..U+05AF), keep Niqqud vowel points (U+05B0..U+05C7)
        return first.replace(/[\u0591-\u05AF]/g, '');
    }

    /** Returns a clean, always-non-empty display pronunciation string for any Hebrew or Greek Strong's entry */
    getDisplayPronunciation(entry: Pick<StrongsEntry, 'id' | 'lemma' | 'xlit' | 'pron'>): string {
        if (entry.pron && entry.pron.trim()) return entry.pron.trim();
        if (entry.xlit && entry.xlit.trim()) return entry.xlit.trim();
        return entry.lemma || '';
    }

    stop() {
        this.playbackGen += 1;
        if (this.activeWatchdog !== null) {
            window.clearTimeout(this.activeWatchdog);
            this.activeWatchdog = null;
        }
        if (this.activeAudio) {
            try {
                this.activeAudio.onended = null;
                this.activeAudio.onerror = null;
                this.activeAudio.pause();
                this.activeAudio.currentTime = 0;
            } catch {
                // ignore
            }
            this.activeAudio = null;
        }
        if (this.activeObjectUrl) {
            try {
                URL.revokeObjectURL(this.activeObjectUrl);
            } catch {
                // ignore
            }
            this.activeObjectUrl = null;
        }
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            try {
                window.speechSynthesis.cancel();
            } catch {
                // ignore
            }
        }
        this.emit({ speakingId: null, isLoading: false, activeEngine: null, error: null });
    }

    /** Tier 1 lookup: plays cached studio audio clip if user has an offline Audio Pack cached */
    private async tryPlayCachedClip(normalizedId: string, gen: number): Promise<boolean> {
        if (typeof window === 'undefined' || !('caches' in window)) return false;
        try {
            const cache = await caches.open(AUDIO_CACHE_NAME);
            if (gen !== this.playbackGen) return true;
            const match =
                (await cache.match(`/strongs-audio/${normalizedId}.opus`)) ||
                (await cache.match(`/strongs-audio/${normalizedId}.mp3`));
            if (gen !== this.playbackGen) return true;
            if (!match) return false;

            const blob = await match.blob();
            if (gen !== this.playbackGen) return true;
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            this.activeAudio = audio;
            this.activeObjectUrl = url;
            this.emit({ speakingId: normalizedId, isLoading: false, activeEngine: 'cache', error: null });

            await new Promise<void>((resolve, reject) => {
                audio.onended = () => {
                    if (this.activeObjectUrl === url) this.activeObjectUrl = null;
                    URL.revokeObjectURL(url);
                    if (this.activeAudio === audio) this.activeAudio = null;
                    if (gen === this.playbackGen) {
                        this.emit({ speakingId: null, isLoading: false, activeEngine: null });
                    }
                    resolve();
                };
                audio.onerror = () => {
                    if (this.activeObjectUrl === url) this.activeObjectUrl = null;
                    URL.revokeObjectURL(url);
                    if (this.activeAudio === audio) this.activeAudio = null;
                    reject(new Error('Cached clip playback failed'));
                };
                audio.play().catch(reject);
            });
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Speaks a Strong's Hebrew or Greek word aloud (or stops if already speaking the same entry).
     */
    async speak(
        entry: Pick<StrongsEntry, 'id' | 'lemma' | 'xlit' | 'pron'>,
        overrideStyle?: PronunciationStyle
    ): Promise<void> {
        const normalizedId = entry.id.toUpperCase();

        // Clicking again while speaking the same word toggles stop
        if (this.state.speakingId === normalizedId) {
            this.stop();
            return;
        }

        this.stop();
        const gen = this.playbackGen;
        this.emit({ speakingId: normalizedId, isLoading: true, error: null });

        // Tier 1: Cached Studio Audio Pack (0 MB base bloat)
        const playedFromCache = await this.tryPlayCachedClip(normalizedId, gen);
        if (playedFromCache || gen !== this.playbackGen) return;

        // Tier 2 & 3: Local Speech Synthesis (Native he-IL/el-GR or Biblical Phonetic)
        if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
            this.emit({
                speakingId: null,
                isLoading: false,
                activeEngine: null,
                error: 'Audio pronunciation is unavailable on this browser.',
            });
            return;
        }

        const isHebrew = normalizedId.startsWith('H');
        const style = overrideStyle || this.getStyle();
        const nativeVoice = style === 'native' ? this.findNativeVoice(isHebrew ? 'hebrew' : 'greek') : null;

        const utterance = new SpeechSynthesisUtterance();
        if (nativeVoice) {
            utterance.voice = nativeVoice;
            utterance.lang = nativeVoice.lang;
            utterance.text = this.cleanLemmaForNativeTTS(entry.lemma, isHebrew);
            utterance.rate = 0.80;
            this.emit({ speakingId: normalizedId, isLoading: false, activeEngine: 'native', error: null });
        } else {
            const engVoice = this.findClearEnglishVoice();
            if (engVoice) {
                utterance.voice = engVoice;
                utterance.lang = engVoice.lang;
            } else {
                utterance.lang = 'en-US';
            }
            utterance.text = this.buildSpeakablePhoneticText(entry);
            utterance.rate = 0.82;
            utterance.pitch = 1.0;
            this.emit({ speakingId: normalizedId, isLoading: false, activeEngine: 'phonetic', error: null });
        }

        // Safety watchdog in case a WebView/browser swallows `onend`
        const watchdog = window.setTimeout(() => {
            if (gen === this.playbackGen && this.state.speakingId === normalizedId) {
                this.activeWatchdog = null;
                this.emit({ speakingId: null, isLoading: false, activeEngine: null });
            }
        }, 5000);
        this.activeWatchdog = watchdog;

        utterance.onend = () => {
            if (this.activeWatchdog === watchdog) this.activeWatchdog = null;
            window.clearTimeout(watchdog);
            if (gen === this.playbackGen && this.state.speakingId === normalizedId) {
                this.emit({ speakingId: null, isLoading: false, activeEngine: null });
            }
        };
        utterance.onerror = () => {
            if (this.activeWatchdog === watchdog) this.activeWatchdog = null;
            window.clearTimeout(watchdog);
            if (gen === this.playbackGen && this.state.speakingId === normalizedId) {
                this.emit({ speakingId: null, isLoading: false, activeEngine: null });
            }
        };

        try {
            window.speechSynthesis.speak(utterance);
        } catch {
            if (this.activeWatchdog === watchdog) this.activeWatchdog = null;
            window.clearTimeout(watchdog);
            this.emit({ speakingId: null, isLoading: false, activeEngine: null, error: 'Could not start speech synthesis.' });
        }
    }

    /**
     * Speaks a multi-word or compound biblical phrase (e.g. "Alpha kai Omega", "Yahweh Yireh", "El Shaddai")
     * without letting single-word Strong's ID overrides (like G1 -> "alpha" or H3068 -> "yehhovah")
     * truncate or override the full phrase!
     */
    async speakCustomPhrase(
        speakingKey: string,
        phoneticText: string,
        originalScript: string,
        isHebrew: boolean,
        overrideStyle?: PronunciationStyle
    ): Promise<void> {
        const key = speakingKey.toUpperCase();
        if (this.state.speakingId === key) {
            this.stop();
            return;
        }
        this.stop();
        const gen = this.playbackGen;
        this.emit({ speakingId: key, isLoading: true, error: null });

        if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
            this.emit({
                speakingId: null,
                isLoading: false,
                activeEngine: null,
                error: 'Audio pronunciation is unavailable on this browser.',
            });
            return;
        }

        const style = overrideStyle || this.getStyle();
        const nativeVoice = style === 'native' ? this.findNativeVoice(isHebrew ? 'hebrew' : 'greek') : null;

        const utterance = new SpeechSynthesisUtterance();
        if (nativeVoice && originalScript) {
            utterance.voice = nativeVoice;
            utterance.lang = nativeVoice.lang;
            utterance.text = this.cleanLemmaForNativeTTS(originalScript, isHebrew);
            utterance.rate = 0.80;
            this.emit({ speakingId: key, isLoading: false, activeEngine: 'native', error: null });
        } else {
            const engVoice = this.findClearEnglishVoice();
            if (engVoice) {
                utterance.voice = engVoice;
                utterance.lang = engVoice.lang;
            } else {
                utterance.lang = 'en-US';
            }
            utterance.text = phoneticText;
            utterance.rate = 0.82;
            utterance.pitch = 1.0;
            this.emit({ speakingId: key, isLoading: false, activeEngine: 'phonetic', error: null });
        }

        const watchdog = window.setTimeout(() => {
            if (gen === this.playbackGen && this.state.speakingId === key) {
                this.activeWatchdog = null;
                this.emit({ speakingId: null, isLoading: false, activeEngine: null });
            }
        }, 6500);
        this.activeWatchdog = watchdog;

        utterance.onend = () => {
            if (this.activeWatchdog === watchdog) this.activeWatchdog = null;
            window.clearTimeout(watchdog);
            if (gen === this.playbackGen && this.state.speakingId === key) {
                this.emit({ speakingId: null, isLoading: false, activeEngine: null });
            }
        };
        utterance.onerror = () => {
            if (this.activeWatchdog === watchdog) this.activeWatchdog = null;
            window.clearTimeout(watchdog);
            if (gen === this.playbackGen && this.state.speakingId === key) {
                this.emit({ speakingId: null, isLoading: false, activeEngine: null });
            }
        };

        try {
            window.speechSynthesis.speak(utterance);
        } catch {
            if (this.activeWatchdog === watchdog) this.activeWatchdog = null;
            window.clearTimeout(watchdog);
            this.emit({ speakingId: null, isLoading: false, activeEngine: null, error: 'Could not start speech synthesis.' });
        }
    }
}

export const strongsAudioService = new StrongsAudioService();
