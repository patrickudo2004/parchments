/**
 * atlasTreasuryData — Live Gold/Silver/Currency Valuation Engine + Complete Full-Bible
 * Precious Stones, Metals, Eden's 4 Rivers (Bdellium & Onyx), Sacred Spices, Oils & Woods Treasury.
 *
 * Open APIs (Zero API Key, CORS-Enabled, Cached Offline in localStorage):
 *  - Gold & Silver Spot (USD/troy oz): https://api.gold-api.com/price/XAU & /XAG
 *  - World Currency FX Rates: https://open.er-api.com/v6/latest/USD
 */

export type DisplayCurrencyCode = 'USD' | 'GBP' | 'EUR' | 'NGN' | 'CAD' | 'AUD';

export interface LiveMarketSnapshot {
    goldUsdPerOz: number;   // Troy oz = 31.1035 g
    silverUsdPerOz: number; // Troy oz = 31.1035 g
    bronzeUsdPerKg: number; // Modern industrial copper-tin alloy baseline (~$10.50/kg)
    fxRates: Record<DisplayCurrencyCode, number>;
    updatedAt: string;
    isLive: boolean;
}

export const CURRENCY_META: Record<DisplayCurrencyCode, { symbol: string; name: string; defaultDailyWageUsd: number }> = {
    USD: { symbol: '$', name: 'US Dollar', defaultDailyWageUsd: 120 },
    GBP: { symbol: '£', name: 'British Pound', defaultDailyWageUsd: 120 },
    EUR: { symbol: '€', name: 'Euro', defaultDailyWageUsd: 120 },
    NGN: { symbol: '₦', name: 'Nigerian Naira', defaultDailyWageUsd: 120 },
    CAD: { symbol: 'CA$', name: 'Canadian Dollar', defaultDailyWageUsd: 120 },
    AUD: { symbol: 'A$', name: 'Australian Dollar', defaultDailyWageUsd: 120 },
};

const CACHE_KEY = 'parchments-atlas-live-markets-v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

export const FALLBACK_MARKETS: LiveMarketSnapshot = {
    goldUsdPerOz: 2680,
    silverUsdPerOz: 31.5,
    bronzeUsdPerKg: 10.8,
    fxRates: {
        USD: 1,
        GBP: 0.79,
        EUR: 0.94,
        NGN: 1580,
        CAD: 1.40,
        AUD: 1.54,
    },
    updatedAt: 'Offline Baseline',
    isLive: false,
};

export function loadCachedMarkets(): LiveMarketSnapshot {
    try {
        const raw = localStorage.getItem(CACHE_KEY);
        if (!raw) return FALLBACK_MARKETS;
        const parsed = JSON.parse(raw);
        if (parsed && parsed.snapshot) return parsed.snapshot as LiveMarketSnapshot;
    } catch {
        // ignore storage errors
    }
    return FALLBACK_MARKETS;
}

export async function fetchLiveMarkets(force = false): Promise<LiveMarketSnapshot> {
    try {
        if (!force) {
            const raw = localStorage.getItem(CACHE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed.savedAt && Date.now() - parsed.savedAt < CACHE_TTL_MS && parsed.snapshot?.isLive) {
                    return parsed.snapshot as LiveMarketSnapshot;
                }
            }
        }
    } catch {
        // ignore
    }

    const base = loadCachedMarkets();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return base;
    }
    let gold = base.goldUsdPerOz;
    let silver = base.silverUsdPerOz;
    let fx = { ...base.fxRates };
    let gotAnyLive = false;

    const fetchJsonWithTimeout = async (url: string) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
            const res = await fetch(url, { signal: controller.signal });
            return res.ok ? await res.json() : null;
        } finally {
            clearTimeout(timer);
        }
    };

    await Promise.allSettled([
        fetchJsonWithTimeout('https://api.gold-api.com/price/XAU').then((d) => {
            if (d && typeof d.price === 'number' && d.price > 500) {
                gold = d.price;
                gotAnyLive = true;
            }
        }),
        fetchJsonWithTimeout('https://api.gold-api.com/price/XAG').then((d) => {
            if (d && typeof d.price === 'number' && d.price > 5) {
                silver = d.price;
                gotAnyLive = true;
            }
        }),
        fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD').then((d) => {
            if (d && d.rates) {
                const nextFx = { ...fx };
                (['USD', 'GBP', 'EUR', 'NGN', 'CAD', 'AUD'] as DisplayCurrencyCode[]).forEach((code) => {
                    if (typeof d.rates[code] === 'number' && d.rates[code] > 0) {
                        nextFx[code] = d.rates[code];
                    }
                });
                fx = nextFx;
                gotAnyLive = true;
            }
        }),
    ]);

    const snapshot: LiveMarketSnapshot = {
        goldUsdPerOz: gold,
        silverUsdPerOz: silver,
        bronzeUsdPerKg: base.bronzeUsdPerKg,
        fxRates: fx,
        updatedAt: gotAnyLive
            ? new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            : base.updatedAt,
        isLive: gotAnyLive || base.isLive,
    };

    if (gotAnyLive) {
        try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), snapshot }));
        } catch {
            // ignore
        }
    }
    return snapshot;
}

export function formatMoneyCompact(usdAmount: number, currency: DisplayCurrencyCode, fxRates: Record<DisplayCurrencyCode, number>): string {
    const val = usdAmount * (fxRates[currency] || 1);
    const sym = CURRENCY_META[currency].symbol;
    if (val >= 1_000_000_000) return `${sym}${(val / 1_000_000_000).toFixed(2)}B`;
    if (val >= 1_000_000) return `${sym}${(val / 1_000_000).toFixed(2)}M`;
    if (val >= 10_000) return `${sym}${Math.round(val).toLocaleString()}`;
    return `${sym}${val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export interface BiblicalTreasurePreset {
    id: string;
    name: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    metal: 'gold' | 'silver' | 'bronze' | 'wage';
    grams?: number;
    dayWages?: number;
    biblicalQty: string;
    note: string;
}

export const BIBLICAL_TREASURE_PRESETS: BiblicalTreasurePreset[] = [
    { id: 'menorah', name: 'Golden Lampstand (Menorah)', scriptureRef: 'Exodus 25:39', bookIdx: 1, chapter: 25, verse: 39, metal: 'gold', grams: 34200, biblicalQty: '1 Talent pure gold (~34.2 kg)', note: 'Hammered from a single solid talent of pure gold.' },
    { id: 'sheba-gold', name: 'Queen of Sheba’s Royal Gift', scriptureRef: '1 Kings 10:10', bookIdx: 10, chapter: 10, verse: 10, metal: 'gold', grams: 120 * 34200, biblicalQty: '120 Talents of gold (~4.1 metric tons)', note: 'Plus unmatched Arabian spices and precious stones.' },
    { id: 'solomon-hoh', name: 'Solomon’s Most Holy Place Gold', scriptureRef: '2 Chronicles 3:8', bookIdx: 13, chapter: 3, verse: 8, metal: 'gold', grams: 600 * 34200, biblicalQty: '600 Talents fine gold (~20.5 tons)', note: 'Pure gold plating overlaying the 20×20×20 cubit inner sanctuary.' },
    { id: 'judas-silver', name: 'Judas’ Thirty Pieces of Silver', scriptureRef: 'Matthew 26:15', bookIdx: 39, chapter: 26, verse: 15, metal: 'silver', grams: 30 * 14.2, dayWages: 120, biblicalQty: '30 Tyrian Shekels (~426g silver · 120 days’ wages)', note: 'Exact Mosaic indemnity price of a servant (Exod 21:32) & Zech 11:12.' },
    { id: 'mary-spikenard', name: 'Mary’s Alabaster Jar of Spikenard', scriptureRef: 'Mark 14:3–5; John 12:3–5', bookIdx: 42, chapter: 12, verse: 3, metal: 'wage', dayWages: 300, biblicalQty: '300+ Denarii (~1 Full Year’s Wages!)', note: 'Imported Himalayan nard perfume poured out in extravagant love for Jesus.' },
    { id: 'goliath-armor', name: 'Goliath’s Bronze Scale Armor', scriptureRef: '1 Samuel 17:5', bookIdx: 8, chapter: 17, verse: 5, metal: 'bronze', grams: 5000 * 11.4, biblicalQty: '5,000 Shekels bronze (~57 kg / 125 lb)', note: 'In the Iron Age, heavy cast bronze armor was a king’s fortune.' },
    { id: 'ten-thousand-talents', name: 'Unforgiving Servant’s Debt', scriptureRef: 'Matthew 18:24', bookIdx: 39, chapter: 18, verse: 24, metal: 'silver', grams: 10000 * 23100, dayWages: 60000000, biblicalQty: '10,000 Attic Silver Talents (60 Million Days’ Wages!)', note: 'An intentionally unpayable cosmic debt illustrating the vastness of God’s grace.' },
];

export interface BiblicalGemOrMaterial {
    id: string;
    name: string;
    cluster:
        | 'Eden & 4 Rivers (Gen 2)'
        | 'Aaron’s 12 Stones (Exod 28)'
        | 'Job 28, Ezekiel 28 & Palaces'
        | 'New Jerusalem (Rev 21)'
        | 'Sacred Oils, Incense & Woods';
    originalScript: string;
    transliteration: string;
    strongsId: string;
    swatchHex: string;
    modernIdentity: string;
    marketRangeUsd: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    significance: string;
}

export const BIBLICAL_GEMS_AND_MATERIALS: BiblicalGemOrMaterial[] = [
    // --- EDEN & 4 RIVERS (GEN 2:10-14) ---
    { id: 'eden-gold', name: 'Pure Gold of Havilah', cluster: 'Eden & 4 Rivers (Gen 2)', originalScript: 'זָהָב', transliteration: 'Zahav', strongsId: 'H2091', swatchHex: '#fbbf24', modernIdentity: 'Alluvial 24k Gold', marketRangeUsd: 'Tracked live via XAU spot above', scriptureRef: 'Genesis 2:11–12', bookIdx: 0, chapter: 2, verse: 11, significance: 'First precious resource named in Scripture — flowed beside the Pishon River around Havilah ("the gold of that land is good").' },
    { id: 'eden-bdellium', name: 'Bdellium (Aromatic Pearl-Resin)', cluster: 'Eden & 4 Rivers (Gen 2)', originalScript: 'בְּדֹלַח', transliteration: 'Bedolach', strongsId: 'H916', swatchHex: '#fef3c7', modernIdentity: 'Translucent Commiphora gum-resin (or pearl)', marketRangeUsd: '$15 – $45 / oz (rare aromatic resin)', scriptureRef: 'Genesis 2:12; Numbers 11:7', bookIdx: 0, chapter: 2, verse: 12, significance: 'Appears ONLY twice in the entire Bible: in Eden’s Havilah (Gen 2:12) and describing the luminous appearance of heavenly Manna (Num 11:7)!' },
    { id: 'eden-onyx', name: 'Onyx Stone (Shoham)', cluster: 'Eden & 4 Rivers (Gen 2)', originalScript: 'שֹׁהַם', transliteration: 'Shoham', strongsId: 'H7718', swatchHex: '#334155', modernIdentity: 'Banded Onyx / Sardonyx / Carnelian', marketRangeUsd: '$20 – $120 / carat (fine carved)', scriptureRef: 'Genesis 2:12; Exodus 28:9', bookIdx: 0, chapter: 2, verse: 12, significance: 'First gemstone named in Eden — later engraved with the 12 Tribes on High Priest Aaron’s shoulders!' },

    // --- AARON'S 12 BREASTPIECE STONES (EXOD 28:17-20) ---
    { id: 'stone-sardius', name: '1. Sardius / Ruby (Odem)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'אֹדֶם', transliteration: 'Odem', strongsId: 'H124', swatchHex: '#dc2626', modernIdentity: 'Blood-red Carnelian / Sardius', marketRangeUsd: '$15 – $80 / ct (Carnelian) · $1k+ (Ruby)', scriptureRef: 'Exodus 28:17; Revelation 4:3', bookIdx: 1, chapter: 28, verse: 17, significance: 'Row 1, Stone 1 (Reuben) — same fiery red radiance around God’s throne in Rev 4:3.' },
    { id: 'stone-topaz', name: '2. Topaz / Peridot (Pitdah)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'פִּטְדָה', transliteration: 'Pitdah', strongsId: 'H6357', swatchHex: '#84cc16', modernIdentity: 'Red Sea Peridot / Chrysolite / Golden Topaz', marketRangeUsd: '$50 – $400 / ct', scriptureRef: 'Exodus 28:17; Job 28:19', bookIdx: 1, chapter: 28, verse: 17, significance: 'Row 1, Stone 2 (Simeon) — famous from Zabargad Island in Cush/Ethiopia (Job 28:19).' },
    { id: 'stone-carbuncle', name: '3. Carbuncle / Emerald (Bareqet)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'בָּרֶקֶת', transliteration: 'Bareqet', strongsId: 'H1304', swatchHex: '#10b981', modernIdentity: 'Flashing Emerald / Red Garnet', marketRangeUsd: '$500 – $5,000+ / ct (fine Emerald)', scriptureRef: 'Exodus 28:17; Ezekiel 28:13', bookIdx: 1, chapter: 28, verse: 17, significance: 'Row 1, Stone 3 (Levi) — Hebrew root means "flashing lightning."' },
    { id: 'stone-emerald', name: '4. Turquoise / Emerald (Nophek)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'נֹפֶךְ', transliteration: 'Nophek', strongsId: 'H5306', swatchHex: '#06b6d4', modernIdentity: 'Sinai Turquoise / Deep Green Malachite', marketRangeUsd: '$25 – $250 / ct', scriptureRef: 'Exodus 28:18; Ezekiel 27:16', bookIdx: 1, chapter: 28, verse: 18, significance: 'Row 2, Stone 4 (Judah) — mined right near Mount Sinai (Serabit el-Khadim).' },
    { id: 'stone-sapphire', name: '5. Sapphire / Lapis Lazuli (Sappir)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'סַפִּיר', transliteration: 'Sappir', strongsId: 'H5601', swatchHex: '#2563eb', modernIdentity: 'Deep Royal-Blue Lapis Lazuli / Sapphire', marketRangeUsd: '$15–$100/ct (Lapis) · $800–$4k/ct (Sapphire)', scriptureRef: 'Exodus 24:10; 28:18', bookIdx: 1, chapter: 24, verse: 10, significance: 'Row 2, Stone 5 (Issachar) — forms the heavenly sapphire pavement beneath God’s feet at Sinai!' },
    { id: 'stone-diamond', name: '6. Diamond / Clear Quartz (Yahalom)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'יַהֲלֹם', transliteration: 'Yahalom', strongsId: 'H3095', swatchHex: '#e2e8f0', modernIdentity: 'Hard White Quartz / Moonstone / Diamond', marketRangeUsd: '$3,000 – $12,000+ / ct (Diamond)', scriptureRef: 'Exodus 28:18; Ezekiel 28:13', bookIdx: 1, chapter: 28, verse: 18, significance: 'Row 2, Stone 6 (Zebulun) — Hebrew root suggests "striking hard."' },
    { id: 'stone-ligure', name: '7. Jacinth / Ligure (Leshem)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'לֶשֶׁם', transliteration: 'Leshem', strongsId: 'H3958', swatchHex: '#f97316', modernIdentity: 'Amber-Orange Zircon / Jacinth / Opal', marketRangeUsd: '$100 – $600 / ct', scriptureRef: 'Exodus 28:19', bookIdx: 1, chapter: 28, verse: 19, significance: 'Row 3, Stone 7 (Dan).' },
    { id: 'stone-agate', name: '8. Agate (Shebo)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'שְׁבוֹ', transliteration: 'Shebo', strongsId: 'H7618', swatchHex: '#d97706', modernIdentity: 'Banded Chalcedony Agate', marketRangeUsd: '$10 – $60 / ct', scriptureRef: 'Exodus 28:19; Isaiah 54:12', bookIdx: 1, chapter: 28, verse: 19, significance: 'Row 3, Stone 8 (Naphtali) — promised for Zion’s sparkling battlements in Isaiah 54:12.' },
    { id: 'stone-amethyst', name: '9. Amethyst (Achlamah)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'אַחְלָמָה', transliteration: 'Achlamah', strongsId: 'H306', swatchHex: '#9333ea', modernIdentity: 'Royal Purple Quartz (Amethyst)', marketRangeUsd: '$20 – $150 / ct', scriptureRef: 'Exodus 28:19; Revelation 21:20', bookIdx: 1, chapter: 28, verse: 19, significance: 'Row 3, Stone 9 (Gad) — also the 12th jewel foundation of New Jerusalem!' },
    { id: 'stone-beryl', name: '10. Beryl / Tarshish Stone (Tarshish)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'תַּרְשִׁישׁ', transliteration: 'Tarshish', strongsId: 'H8658', swatchHex: '#14b8a6', modernIdentity: 'Sea-Green Aquamarine / Golden Beryl', marketRangeUsd: '$150 – $900 / ct', scriptureRef: 'Exodus 28:20; Ezekiel 1:16', bookIdx: 1, chapter: 28, verse: 20, significance: 'Row 4, Stone 10 (Asher) — Ezekiel’s heavenly throne-wheels gleamed like beryl!' },
    { id: 'stone-onyx-aaron', name: '11. Onyx / Sardonyx (Shoham)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'שֹׁהַם', transliteration: 'Shoham', strongsId: 'H7718', swatchHex: '#475569', modernIdentity: 'Banded Onyx / Sardonyx', marketRangeUsd: '$20 – $120 / ct', scriptureRef: 'Exodus 28:20; Genesis 2:12', bookIdx: 1, chapter: 28, verse: 20, significance: 'Row 4, Stone 11 (Joseph) — the exact same Eden gemstone (Gen 2:12) also mounted on Aaron’s two shoulders!' },
    { id: 'stone-jasper', name: '12. Jasper (Yashpheh)', cluster: 'Aaron’s 12 Stones (Exod 28)', originalScript: 'יָשְׁפֵה', transliteration: 'Yashpheh', strongsId: 'H3471', swatchHex: '#22c55e', modernIdentity: 'Translucent Green/Crystal Jasper', marketRangeUsd: '$15 – $90 / ct', scriptureRef: 'Exodus 28:20; Revelation 21:18', bookIdx: 1, chapter: 28, verse: 20, significance: 'Row 4, Stone 12 (trad. Benjamin) — also builds the 144-cubit wall & 1st foundation of New Jerusalem!' },

    // --- JOB 28, EZEKIEL 28 & PALACES ---
    { id: 'job-rubies-coral', name: 'Rubies & Red Coral (Job 28 · Prov 3)', cluster: 'Job 28, Ezekiel 28 & Palaces', originalScript: 'פְּנִינִים / רָאמוֹת', transliteration: 'Peninim / Ramot', strongsId: 'H6443', swatchHex: '#e11d48', modernIdentity: 'Red Coral / Precious Rubies', marketRangeUsd: '$500 – $5,000+ / ct', scriptureRef: 'Job 28:18; Proverbs 3:15', bookIdx: 19, chapter: 3, verse: 15, significance: 'Wisdom is declared "more precious than rubies" — beyond every mined treasure of earth.' },
    { id: 'ezek-amber', name: 'Glowing Amber / Electrum (Chashmal)', cluster: 'Job 28, Ezekiel 28 & Palaces', originalScript: 'חַשְׁמַל', transliteration: 'Chashmal', strongsId: 'H2830', swatchHex: '#f59e0b', modernIdentity: 'Glowing Gold-Silver Alloy (Electrum)', marketRangeUsd: 'Gold-silver alloy (~75% live XAU)', scriptureRef: 'Ezekiel 1:4, 27', bookIdx: 25, chapter: 1, verse: 4, significance: 'Appears ONLY in Ezekiel’s visions of God’s blazing heavenly glory (modern Hebrew word for electricity!).' },
    { id: 'ezek28-eden', name: 'Ezekiel 28:13 Nine Eden Stones', cluster: 'Job 28, Ezekiel 28 & Palaces', originalScript: 'כָּל־אֶבֶן יְקָרָה', transliteration: 'Kol-Even Yeqarah', strongsId: 'H68', swatchHex: '#eab308', modernIdentity: '9 of Aaron’s 12 Stones set in Gold', marketRangeUsd: 'Royal Priestly Treasury', scriptureRef: 'Ezekiel 28:13', bookIdx: 25, chapter: 28, verse: 13, significance: '"You were in Eden, the garden of God; every precious stone was your covering" — linking Eden & Temple priesthood!' },
    { id: 'ivory-alabaster', name: 'Solomon’s Ivory & Mary’s Alabaster', cluster: 'Job 28, Ezekiel 28 & Palaces', originalScript: 'שֵׁן / ἀλάβαστρον', transliteration: 'Shen / Alabastron', strongsId: 'G211', swatchHex: '#f8fafc', modernIdentity: 'Carved Ivory & Translucent Egyptian Calcite', marketRangeUsd: 'Priceless antique / 300-denarii vessel', scriptureRef: '1 Kings 10:18; Mark 14:3', bookIdx: 10, chapter: 10, verse: 18, significance: 'Solomon’s 6-step ivory-and-gold throne; Mary broke her sealed alabaster flask at Bethany.' },

    // --- NEW JERUSALEM (REV 21) ---
    { id: 'rev-pearls', name: 'Twelve Giant Pearl Gates', cluster: 'New Jerusalem (Rev 21)', originalScript: 'μαργαρίτης', transliteration: 'Margaritēs', strongsId: 'G3135', swatchHex: '#f1f5f9', modernIdentity: 'Natural Sea Pearl', marketRangeUsd: '$300 – $10,000+ (fine natural pearl)', scriptureRef: 'Matthew 13:46; Revelation 21:21', bookIdx: 65, chapter: 21, verse: 21, significance: 'Every single gate of New Jerusalem is carved from one luminous pearl — echoing the Pearl of Great Price!' },
    { id: 'rev-chalcedony-chrysoprase', name: 'Chalcedony, Sardonyx & Chrysoprase', cluster: 'New Jerusalem (Rev 21)', originalScript: 'χαλκηδών / χρυσόπρασος', transliteration: 'Chalkēdōn / Chrysoprasos', strongsId: 'G5472', swatchHex: '#34d399', modernIdentity: 'Sky-Blue Chalcedony & Apple-Green Chrysoprase', marketRangeUsd: '$25 – $350 / ct', scriptureRef: 'Revelation 21:19–20', bookIdx: 65, chapter: 21, verse: 19, significance: 'Three radiant foundation jewels unique to John’s apocalyptic portrait of New Jerusalem.' },

    // --- SACRED OILS, INCENSE, WOODS & DYES ---
    { id: 'oil-recipe', name: 'Holy Anointing Oil Formula', cluster: 'Sacred Oils, Incense & Woods', originalScript: 'שֶׁמֶן מִשְׁחַת־קֹדֶשׁ', transliteration: 'Shemen Mishchat-Qodesh', strongsId: 'H8081', swatchHex: '#d97706', modernIdentity: 'Myrrh (500 sh), Cinnamon (250), Calamus (250), Cassia (500) + Olive Oil (1 hin)', marketRangeUsd: 'Sacred Sanctuary Blend', scriptureRef: 'Exodus 30:22–25', bookIdx: 1, chapter: 30, verse: 23, significance: 'Consecrated Tabernacle, Ark, and Aaron’s priesthood — strictly reserved for God’s service.' },
    { id: 'incense-recipe', name: 'Sacred Sanctuary Incense', cluster: 'Sacred Oils, Incense & Woods', originalScript: 'קְטֹרֶת סַמִּים', transliteration: 'Qetoret Sammim', strongsId: 'H7004', swatchHex: '#a855f7', modernIdentity: 'Stacte · Onycha · Galbanum · Pure Frankincense', marketRangeUsd: '$20 – $90 / oz (Frankincense resin)', scriptureRef: 'Exodus 30:34–38', bookIdx: 1, chapter: 30, verse: 34, significance: 'Only verse in the Bible naming stacte, onycha & galbanum; burned morning & evening symbolizing prayer.' },
    { id: 'sacred-woods', name: 'Gopher, Acacia, Cedar, Almug & Thyine Woods', cluster: 'Sacred Oils, Incense & Woods', originalScript: 'שִׁטִּים / אֶרֶז', transliteration: 'Shittim / Erez', strongsId: 'H7848', swatchHex: '#92400e', modernIdentity: 'Desert Acacia, Lebanon Cedar, Red Sandalwood', marketRangeUsd: 'Rare Architectural Timber', scriptureRef: 'Genesis 6:14; Exodus 25:10; 1 Kgs 10:11', bookIdx: 1, chapter: 25, verse: 10, significance: 'Incorruptible desert acacia formed the Ark & Tabernacle; fragrant Lebanon cedar lined Solomon’s Temple.' },
    { id: 'sacred-dyes', name: 'Tekhelet Blue, Tyrian Purple & Crimson Scarlet', cluster: 'Sacred Oils, Incense & Woods', originalScript: 'תְּכֵלֶת / אַרְגָּמָן', transliteration: 'Tekhelet / Argaman', strongsId: 'H8504', swatchHex: '#4f46e5', modernIdentity: 'Murex Sea-Snail Blue & Purple + Kermes Scarlet', marketRangeUsd: 'Worth more than its weight in silver in antiquity!', scriptureRef: 'Exodus 25:4; Acts 16:14 (Lydia)', bookIdx: 1, chapter: 25, verse: 4, significance: 'Woven into Tabernacle curtains, Veil & Aaron’s robes — Lydia of Thyatira traded this exact royal purple!' },
];

export const FOUR_RIVERS_OF_EDEN = [
    { name: '1. Pishon', hebrew: 'פִּישׁוֹן', strongsId: 'H6376', region: 'Land of Havilah', treasure: 'Fine Gold, Bdellium & Onyx Stone', note: 'Meaning "Gushing / Spreading"; some scholars correlate with ancient fossil Wadi al-Batin flowing across northern Arabia.' },
    { name: '2. Gihon', hebrew: 'גִּיחוֹן', strongsId: 'H1521', region: 'Land of Cush', treasure: 'Fertile highland watershed', note: 'Meaning "Bursting Forth"; echoed in Jerusalem’s Gihon Spring (1 Kgs 1:33).' },
    { name: '3. Hiddekel (Tigris)', hebrew: 'חִדֶּקֶל', strongsId: 'H2313', region: 'East of Assyria (Nineveh)', treasure: 'Major Mesopotamian cradle river', note: 'Still flows ~1,150 miles from eastern Turkey past Nineveh to the Persian Gulf; Daniel stood by it in Dan 10:4!' },
    { name: '4. Euphrates (Perath)', hebrew: 'פְּרָת', strongsId: 'H6578', region: 'Babylon & Fertile Crescent', treasure: 'The Great River of Covenant Borders', note: 'Still flows ~1,740 miles past Carchemish, Babylon & Ur — the northeastern promise boundary to Abraham (Gen 15:18).' },
];
