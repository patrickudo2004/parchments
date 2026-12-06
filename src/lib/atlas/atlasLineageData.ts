/**
 * atlasLineageData v2 — Complete Biblical Genealogies with Individual Clickable People Nodes,
 * Patriarch Lifespans (AM ↔ Approx. BC Ussher ~4004 BC Reference), Lifespan Decline Data,
 * Priesthood Succession, 12 Judges, Synchronized Kings of Judah (20) & Israel (19 across 9 Dynasties)
 * with Contemporary Prophets, Dual Messianic Lines (Matt 1 vs Luke 3), and NT Herodian Dynasty.
 *
 * Scholarly Sources & Attribution:
 *  - Primary text: Masoretic Hebrew & Greek NT Scriptures (with MT vs LXX Genesis chronology noted transparently).
 *  - Cross-checked against open-licensed Theographic Bible Metadata (CC BY-SA 4.0) & Edwin Thiele's
 *    Mysterious Numbers of the Hebrew Kings for divided-kingdom co-regencies.
 */

export type EraDisplayMode = 'AM' | 'BC';

export function formatPatriarchYear(am: number, mode: EraDisplayMode): string {
    if (mode === 'AM') return `AM ${am}`;
    const approxBC = Math.max(1, 4004 - am);
    return `~${approxBC} BC`;
}

export interface PatriarchLifespan {
    id: string;
    name: string;
    era: 'Pre-Flood (Gen 5)' | 'Post-Flood (Gen 11)' | 'Patriarchs (Gen 12–50)';
    birthAM: number; // Anno Mundi (MT cumulative year from Creation)
    ageAtSon: number | null;
    lifespan: number;
    deathAM: number;
    specialNote: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
}

export interface LineageMember {
    id: string;
    parentId?: string;
    generation: number; // 0 = root ancestor, 1 = children, 2 = grandchildren...
    name: string;
    role: string;
    spouse?: string;
    ageOrSpan?: string;
    parentOrLink?: string;
    branchLabel?: string;
    note: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    highlight?: boolean;
}

export interface LineageTreeDef {
    id: string;
    title: string;
    category: 'Primeval & Patriarchs' | 'Tribes & Priesthood' | 'Judges & Monarchy' | 'Messiah & NT Families';
    subtitle: string;
    scriptureSpan: string;
    scholarlyNote: string;
    members: LineageMember[];
}

export interface MonarchEntry {
    id?: string;
    name: string;
    kingdom: 'United' | 'Judah' | 'Israel';
    dynasty: string;
    dynastyNum?: number;
    reignDates: string;
    yearsReigned: string;
    moralVerdict: 'Good' | 'Mixed' | 'Evil';
    prophets: string[];
    highlight: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    mapBattleId?: string;
    mapJourneyId?: string;
}

export interface SynchronizedKingdomRow {
    eraLabel: string;
    approxPeriod: string;
    judah: MonarchEntry | null;
    israel: MonarchEntry | null;
    prophetsActive: string;
}

/**
 * Exact Genesis 5 & 11–50 Lifespans (Masoretic Text Anno Mundi — Flood occurs at AM 1656!)
 */
export const PATRIARCH_LIFESPANS: PatriarchLifespan[] = [
    { id: 'adam', name: 'Adam', era: 'Pre-Flood (Gen 5)', birthAM: 0, ageAtSon: 130, lifespan: 930, deathAM: 930, specialNote: 'Lived long enough to overlap with Noah’s father Lamech by 56 years!', scriptureRef: 'Genesis 5:3–5', bookIdx: 0, chapter: 5, verse: 5 },
    { id: 'seth', name: 'Seth', era: 'Pre-Flood (Gen 5)', birthAM: 130, ageAtSon: 105, lifespan: 912, deathAM: 1042, specialNote: 'Appointed in place of Abel; people began calling on the LORD.', scriptureRef: 'Genesis 5:6–8', bookIdx: 0, chapter: 5, verse: 8 },
    { id: 'enosh', name: 'Enosh', era: 'Pre-Flood (Gen 5)', birthAM: 235, ageAtSon: 90, lifespan: 905, deathAM: 1140, specialNote: 'Name means "mortal man".', scriptureRef: 'Genesis 5:9–11', bookIdx: 0, chapter: 5, verse: 11 },
    { id: 'kenan', name: 'Kenan', era: 'Pre-Flood (Gen 5)', birthAM: 325, ageAtSon: 70, lifespan: 910, deathAM: 1235, specialNote: 'Fourth generation from Adam.', scriptureRef: 'Genesis 5:12–14', bookIdx: 0, chapter: 5, verse: 14 },
    { id: 'mahalalel', name: 'Mahalalel', era: 'Pre-Flood (Gen 5)', birthAM: 395, ageAtSon: 65, lifespan: 895, deathAM: 1290, specialNote: 'Name means "Praise of God".', scriptureRef: 'Genesis 5:15–17', bookIdx: 0, chapter: 5, verse: 17 },
    { id: 'jared', name: 'Jared', era: 'Pre-Flood (Gen 5)', birthAM: 460, ageAtSon: 162, lifespan: 962, deathAM: 1422, specialNote: 'Second-longest recorded human lifespan in Scripture.', scriptureRef: 'Genesis 5:18–20', bookIdx: 0, chapter: 5, verse: 20 },
    { id: 'enoch', name: 'Enoch', era: 'Pre-Flood (Gen 5)', birthAM: 622, ageAtSon: 65, lifespan: 365, deathAM: 987, specialNote: 'Walked with God and was taken without seeing death (Heb 11:5; Jude 14)!', scriptureRef: 'Genesis 5:21–24', bookIdx: 0, chapter: 5, verse: 24 },
    { id: 'methuselah', name: 'Methuselah', era: 'Pre-Flood (Gen 5)', birthAM: 687, ageAtSon: 187, lifespan: 969, deathAM: 1656, specialNote: 'Longest lifespan (969 yrs) — died in AM 1656, the exact year of the Flood!', scriptureRef: 'Genesis 5:25–27', bookIdx: 0, chapter: 5, verse: 27 },
    { id: 'lamech', name: 'Lamech (Sethite)', era: 'Pre-Flood (Gen 5)', birthAM: 874, ageAtSon: 182, lifespan: 777, deathAM: 1651, specialNote: 'Named his son Noah ("Rest"), dying 5 years before the Flood.', scriptureRef: 'Genesis 5:28–31', bookIdx: 0, chapter: 5, verse: 31 },
    { id: 'noah', name: 'Noah', era: 'Pre-Flood (Gen 5)', birthAM: 1056, ageAtSon: 500, lifespan: 950, deathAM: 2006, specialNote: '600 years old at the Flood (AM 1656); lived 350 yrs after — overlapping Abraham’s life by 58 years (MT)!', scriptureRef: 'Genesis 9:28–29', bookIdx: 0, chapter: 9, verse: 29 },
    { id: 'shem', name: 'Shem', era: 'Post-Flood (Gen 11)', birthAM: 1558, ageAtSon: 100, lifespan: 600, deathAM: 2158, specialNote: 'Survived the Flood; outlived Abraham by 35 years & overlapped Isaac and young Jacob (MT)!', scriptureRef: 'Genesis 11:10–11', bookIdx: 0, chapter: 11, verse: 10 },
    { id: 'arpachshad', name: 'Arpachshad', era: 'Post-Flood (Gen 11)', birthAM: 1658, ageAtSon: 35, lifespan: 438, deathAM: 2096, specialNote: 'Born 2 years after the Flood; rapid post-Flood lifespan drop begins.', scriptureRef: 'Genesis 11:12–13', bookIdx: 0, chapter: 11, verse: 12 },
    { id: 'shelah', name: 'Shelah', era: 'Post-Flood (Gen 11)', birthAM: 1693, ageAtSon: 30, lifespan: 433, deathAM: 2126, specialNote: 'Note: LXX & Luke 3:36 include Cainan between Arpachshad and Shelah.', scriptureRef: 'Genesis 11:14–15', bookIdx: 0, chapter: 11, verse: 14 },
    { id: 'eber', name: 'Eber', era: 'Post-Flood (Gen 11)', birthAM: 1723, ageAtSon: 34, lifespan: 464, deathAM: 2187, specialNote: 'Eponymous ancestor associated with the name "Hebrew" (Ivri).', scriptureRef: 'Genesis 11:16–17', bookIdx: 0, chapter: 11, verse: 16 },
    { id: 'peleg', name: 'Peleg', era: 'Post-Flood (Gen 11)', birthAM: 1757, ageAtSon: 30, lifespan: 239, deathAM: 1996, specialNote: '"In his days the earth was divided" (Tower of Babel dispersion, Gen 10:25).', scriptureRef: 'Genesis 11:18–19', bookIdx: 0, chapter: 11, verse: 18 },
    { id: 'reu', name: 'Reu', era: 'Post-Flood (Gen 11)', birthAM: 1787, ageAtSon: 32, lifespan: 239, deathAM: 2026, specialNote: 'Lifespans stabilize around ~230 years.', scriptureRef: 'Genesis 11:20–21', bookIdx: 0, chapter: 11, verse: 20 },
    { id: 'serug', name: 'Serug', era: 'Post-Flood (Gen 11)', birthAM: 1819, ageAtSon: 30, lifespan: 230, deathAM: 2049, specialNote: 'Great-grandfather of Abraham.', scriptureRef: 'Genesis 11:22–23', bookIdx: 0, chapter: 11, verse: 22 },
    { id: 'nahor', name: 'Nahor', era: 'Post-Flood (Gen 11)', birthAM: 1849, ageAtSon: 29, lifespan: 148, deathAM: 1997, specialNote: 'Grandfather of Abraham.', scriptureRef: 'Genesis 11:24–25', bookIdx: 0, chapter: 11, verse: 24 },
    { id: 'terah', name: 'Terah', era: 'Post-Flood (Gen 11)', birthAM: 1878, ageAtSon: 70, lifespan: 205, deathAM: 2083, specialNote: 'Led the family from Ur to Haran; fathered Abram, Nahor, and Haran.', scriptureRef: 'Genesis 11:26–32', bookIdx: 0, chapter: 11, verse: 32 },
    { id: 'abraham', name: 'Abraham', era: 'Patriarchs (Gen 12–50)', birthAM: 1948, ageAtSon: 100, lifespan: 175, deathAM: 2123, specialNote: 'Called at 75; Isaac born at 100; Sarah lived 127 yrs (Gen 23:1); died at 175.', scriptureRef: 'Genesis 25:7', bookIdx: 0, chapter: 25, verse: 7 },
    { id: 'isaac', name: 'Isaac', era: 'Patriarchs (Gen 12–50)', birthAM: 2048, ageAtSon: 60, lifespan: 180, deathAM: 2228, specialNote: 'Married Rebekah at 40; Esau & Jacob born at 60; buried by both twin sons at 180.', scriptureRef: 'Genesis 35:28', bookIdx: 0, chapter: 35, verse: 28 },
    { id: 'jacob', name: 'Jacob (Israel)', era: 'Patriarchs (Gen 12–50)', birthAM: 2108, ageAtSon: 91, lifespan: 147, deathAM: 2255, specialNote: 'Stood before Pharaoh at 130; blessed all 12 sons in Egypt and died at 147.', scriptureRef: 'Genesis 47:28', bookIdx: 0, chapter: 47, verse: 28 },
    { id: 'joseph', name: 'Joseph', era: 'Patriarchs (Gen 12–50)', birthAM: 2199, ageAtSon: null, lifespan: 110, deathAM: 2309, specialNote: 'Sold at 17; Vizier at 30; fathered Manasseh & Ephraim before famine (ages 30–37, Gen 41:50); lived 110 yrs.', scriptureRef: 'Genesis 50:26', bookIdx: 0, chapter: 50, verse: 26 },
];

/**
 * All Major Biblical Genealogies — EVERY PERSON SPLIT INTO INDIVIDUAL CLICKABLE NODES!
 */
export const BIBLICAL_LINEAGE_TREES: LineageTreeDef[] = [
    {
        id: 'line-of-cain',
        title: 'Line of Cain (Cities, Music & Metallurgy)',
        category: 'Primeval & Patriarchs',
        subtitle: 'Every individual across 7 generations from Adam through Cain — technical brilliance alongside escalating violence.',
        scriptureSpan: 'Genesis 4:17–24',
        scholarlyNote: 'Contrast the 7th from Adam in Seth’s line (Enoch, who walked with God) with the 7th in Cain’s line (Lamech, who boasted of 77-fold vengeance).',
        members: [
            { id: 'cain-adam', generation: 0, name: 'Adam & Eve', role: 'First Parents', note: 'Parents of Cain, Abel, and Seth.', scriptureRef: 'Genesis 4:1', bookIdx: 0, chapter: 4, verse: 1 },
            { id: 'cain-1', parentId: 'cain-adam', generation: 1, name: 'Cain', role: 'Firstborn · Builder of First City', parentOrLink: 'Son of Adam & Eve', note: 'Built the first city in Nod east of Eden, naming it Enoch after his son.', scriptureRef: 'Genesis 4:17', bookIdx: 0, chapter: 4, verse: 17 },
            { id: 'cain-enoch', parentId: 'cain-1', generation: 2, name: 'Enoch (Cainite)', role: '3rd Generation', parentOrLink: 'Son of Cain', note: 'Namesake of the first human city (distinct from righteous Enoch of Seth’s line).', scriptureRef: 'Genesis 4:17', bookIdx: 0, chapter: 4, verse: 17 },
            { id: 'cain-irad', parentId: 'cain-enoch', generation: 3, name: 'Irad', role: '4th Generation', parentOrLink: 'Son of Enoch', note: 'Bridge generation in the land of Nod.', scriptureRef: 'Genesis 4:18', bookIdx: 0, chapter: 4, verse: 18 },
            { id: 'cain-mehujael', parentId: 'cain-irad', generation: 4, name: 'Mehujael', role: '5th Generation', parentOrLink: 'Son of Irad', note: 'Fifth generation from Adam in Cain’s lineage.', scriptureRef: 'Genesis 4:18', bookIdx: 0, chapter: 4, verse: 18 },
            { id: 'cain-methushael', parentId: 'cain-mehujael', generation: 5, name: 'Methushael', role: '6th Generation', parentOrLink: 'Son of Mehujael', note: 'Father of Cainite Lamech.', scriptureRef: 'Genesis 4:18', bookIdx: 0, chapter: 4, verse: 18 },
            { id: 'cain-lamech', parentId: 'cain-methushael', generation: 6, name: 'Lamech (Cainite)', role: '7th from Adam · First Polygamist', spouse: 'Adah & Zillah', parentOrLink: 'Son of Methushael', note: 'Composed the "Song of the Sword" boasting 77-fold vengeance.', scriptureRef: 'Genesis 4:19–24', bookIdx: 0, chapter: 4, verse: 23, highlight: true },
            { id: 'cain-jabal', parentId: 'cain-lamech', generation: 7, branchLabel: 'Via Adah', name: 'Jabal', role: 'Father of Nomadic Herdsmen', parentOrLink: 'Son of Lamech & Adah', note: 'Pioneered tent-dwelling and livestock husbandry.', scriptureRef: 'Genesis 4:20', bookIdx: 0, chapter: 4, verse: 20, highlight: true },
            { id: 'cain-jubal', parentId: 'cain-lamech', generation: 7, branchLabel: 'Via Adah', name: 'Jubal', role: 'Father of All Musicians', parentOrLink: 'Son of Lamech & Adah', note: 'Pioneered the lyre (kinnor) and pipe (ugav) — first arts in Scripture!', scriptureRef: 'Genesis 4:21', bookIdx: 0, chapter: 4, verse: 21, highlight: true },
            { id: 'cain-tubalcain', parentId: 'cain-lamech', generation: 7, branchLabel: 'Via Zillah', name: 'Tubal-cain', role: 'Master Forger of Bronze & Iron', parentOrLink: 'Son of Lamech & Zillah', note: 'Forged every cutting instrument of bronze and iron.', scriptureRef: 'Genesis 4:22', bookIdx: 0, chapter: 4, verse: 22, highlight: true },
            { id: 'cain-naamah', parentId: 'cain-lamech', generation: 7, branchLabel: 'Via Zillah', name: 'Naamah', role: 'Sister of Tubal-cain', parentOrLink: 'Daughter of Lamech & Zillah', note: 'Name means "Pleasant/Lovely"; one of the earliest women individually named in Genesis.', scriptureRef: 'Genesis 4:22', bookIdx: 0, chapter: 4, verse: 22 },
        ],
    },
    {
        id: 'table-of-nations',
        title: 'Table of Nations — Noah’s Sons (70 Peoples)',
        category: 'Primeval & Patriarchs',
        subtitle: 'Post-Flood branching of Japheth, Ham, and Shem across Europe, Africa, Arabia, and the Near East.',
        scriptureSpan: 'Genesis 10:1–32; 1 Chronicles 1:4–23',
        scholarlyNote: 'Totals exactly 70 nations in the Masoretic text — echoed in Israel’s 70 elders (Num 11) and Jesus sending 70/72 disciples (Luke 10).',
        members: [
            { id: 'ton-noah', generation: 0, name: 'Noah', role: 'Patriarch of Post-Flood Humanity', ageOrSpan: 'Lived 950 yrs', note: 'From his three sons the whole earth was populated.', scriptureRef: 'Genesis 9:18–19', bookIdx: 0, chapter: 9, verse: 19, highlight: true },
            { id: 'ton-japheth', parentId: 'ton-noah', generation: 1, branchLabel: '14 Nations', name: 'Japheth', role: 'Northern & Mediterranean Coastlands', note: 'Ancestors of Medes (Madai), Ionian Greeks (Javan), Gomer, Magog, Tubal, Meshech, Tiras.', scriptureRef: 'Genesis 10:2–5', bookIdx: 0, chapter: 10, verse: 2 },
            { id: 'ton-ham', parentId: 'ton-noah', generation: 1, branchLabel: '30 Nations', name: 'Ham', role: 'Africa, Egypt, Canaan & Mesopotamia', note: 'Father of Cush, Mizraim (Egypt), Put, and Canaan.', scriptureRef: 'Genesis 10:6–20', bookIdx: 0, chapter: 10, verse: 6 },
            { id: 'ton-shem', parentId: 'ton-noah', generation: 1, branchLabel: '26 Nations', name: 'Shem', role: 'Semitic Peoples & Covenant Line', ageOrSpan: 'Lived 600 yrs', note: 'Father of Elam, Asshur, Arpachshad, Lud, and Aram — ancestor of Abraham.', scriptureRef: 'Genesis 10:21–31', bookIdx: 0, chapter: 10, verse: 21, highlight: true },
            { id: 'ton-javan', parentId: 'ton-japheth', generation: 2, branchLabel: 'Japheth', name: 'Javan & Madai', role: 'Greeks & Medes', note: 'Javan ("Ionia") populated Greece, Tarshish, Cyprus & Rhodes; Madai populated Media.', scriptureRef: 'Genesis 10:2–4', bookIdx: 0, chapter: 10, verse: 4 },
            { id: 'ton-nimrod', parentId: 'ton-ham', generation: 2, branchLabel: 'Ham · Cush', name: 'Nimrod', role: 'Mighty Hunter · Founder of Babel & Nineveh', note: 'Built the first Mesopotamian kingdoms: Babel, Erech, Accad, and Nineveh.', scriptureRef: 'Genesis 10:8–12', bookIdx: 0, chapter: 10, verse: 8, highlight: true },
            { id: 'ton-mizraim', parentId: 'ton-ham', generation: 2, branchLabel: 'Ham', name: 'Mizraim & Canaan', role: 'Egypt, Philistines & Canaanite Tribes', note: 'Mizraim is the Hebrew name for Egypt; Canaan’s sons settled Sidon, Jebus (Jerusalem) & Gaza.', scriptureRef: 'Genesis 10:13–19', bookIdx: 0, chapter: 10, verse: 15 },
            { id: 'ton-eber', parentId: 'ton-shem', generation: 2, branchLabel: 'Shem', name: 'Arpachshad → Eber', role: 'Ancestor of the Hebrews (Ivri)', ageOrSpan: 'Eber lived 464 yrs', note: 'Father of Peleg (covenant line to Abraham) and Joktan (13 Arabian tribes).', scriptureRef: 'Genesis 10:24–25', bookIdx: 0, chapter: 10, verse: 25, highlight: true },
        ],
    },
    {
        id: 'twelve-tribes-mothers',
        title: 'The 12 Tribes of Israel (All 12 Sons + Dinah)',
        category: 'Tribes & Priesthood',
        subtitle: 'Click ANY individual son of Jacob to inspect his mother, birth order, tribal blessing, and legacy!',
        scriptureSpan: 'Genesis 29:31–30:24; 35:16–26; 49',
        scholarlyNote: 'Joseph received the double-portion birthright through Ephraim & Manasseh, while Levi received no land territory because "the LORD is their inheritance."',
        members: [
            { id: 't-jacob', generation: 0, name: 'Jacob (Israel)', role: 'Father of the 12 Tribes', ageOrSpan: 'Lived 147 yrs', spouse: 'Leah, Rachel, Bilhah & Zilpah', note: 'Renamed Israel after wrestling with God at Peniel (Gen 32:28).', scriptureRef: 'Genesis 35:22–26', bookIdx: 0, chapter: 35, verse: 23, highlight: true },
            // Leah's children
            { id: 't-reuben', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Leah', name: '1. Reuben', role: 'Firstborn ("See, a Son!")', note: 'Settled east of the Jordan; forfeited birthright double-portion (1 Chr 5:1).', scriptureRef: 'Genesis 29:32; 49:3', bookIdx: 0, chapter: 29, verse: 32 },
            { id: 't-simeon', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Leah', name: '2. Simeon', role: '2nd Son ("Heard")', note: 'Allotted enclaves inside Judah’s southern Negev territory around Beersheba.', scriptureRef: 'Genesis 29:33; Josh 19:1', bookIdx: 0, chapter: 29, verse: 33 },
            { id: 't-levi', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Leah', name: '3. Levi', role: '3rd Son · Priestly Tribe', ageOrSpan: 'Lived 137 yrs', note: 'Ancestor of Moses, Aaron & Miriam; served the Tabernacle across 48 Levitical cities.', scriptureRef: 'Genesis 29:34; Exod 6:16', bookIdx: 0, chapter: 29, verse: 34, highlight: true },
            { id: 't-judah', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Leah', name: '4. Judah', role: '4th Son · Royal Messianic Tribe', note: 'Received Jacob’s scepter prophecy (Gen 49:10) — tribe of King David and Jesus Messiah!', scriptureRef: 'Genesis 29:35; 49:10', bookIdx: 0, chapter: 49, verse: 10, highlight: true },
            { id: 't-issachar', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Leah', name: '9. Issachar', role: '9th Son ("Reward")', note: 'Fertile Jezreel Valley; famed for "men who understood the times" (1 Chr 12:32).', scriptureRef: 'Genesis 30:18; 1 Chr 12:32', bookIdx: 0, chapter: 30, verse: 18 },
            { id: 't-zebulun', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Leah', name: '10. Zebulun', role: '10th Son ("Dwelling")', note: 'Lower Galilee (including Nazareth!); illuminated by Messiah’s ministry (Isa 9:1; Matt 4:15).', scriptureRef: 'Genesis 30:20; Matt 4:15', bookIdx: 0, chapter: 30, verse: 20 },
            { id: 't-dinah', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Leah', name: 'Dinah', role: 'Named Daughter of Jacob', note: 'Accompanied Jacob’s household to Egypt (Gen 46:15).', scriptureRef: 'Genesis 30:21', bookIdx: 0, chapter: 30, verse: 21 },
            // Bilhah's children
            { id: 't-dan', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Bilhah', name: '5. Dan', role: '5th Son ("Judge")', note: 'Tribe of Samson; migrated north to Tel Dan at Israel’s northernmost border.', scriptureRef: 'Genesis 30:6; Judg 18', bookIdx: 0, chapter: 30, verse: 6 },
            { id: 't-naphtali', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Bilhah', name: '6. Naphtali', role: '6th Son ("Wrestled")', note: 'Tribe of Barak & northwestern Sea of Galilee (Capernaum, Chorazin).', scriptureRef: 'Genesis 30:8; Matt 4:13', bookIdx: 0, chapter: 30, verse: 8 },
            // Zilpah's children
            { id: 't-gad', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Zilpah', name: '7. Gad', role: '7th Son ("Good Fortune")', note: 'Valiant Transjordan warriors of Gilead (1 Chr 12:8).', scriptureRef: 'Genesis 30:11; Gen 49:19', bookIdx: 0, chapter: 30, verse: 11 },
            { id: 't-asher', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Zilpah', name: '8. Asher', role: '8th Son ("Happy/Blessed")', note: 'Rich olive groves along the Phoenician coast; Prophetess Anna (Luke 2:36) was of Asher!', scriptureRef: 'Genesis 30:13; Luke 2:36', bookIdx: 0, chapter: 30, verse: 13 },
            // Rachel's children
            { id: 't-joseph', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Rachel', name: '11. Joseph', role: '11th Son · Double Birthright', ageOrSpan: 'Lived 110 yrs', spouse: 'Asenath', note: 'Vizier of Egypt who saved Israel from famine; received double portion via Ephraim & Manasseh!', scriptureRef: 'Genesis 30:24; 48:5', bookIdx: 0, chapter: 48, verse: 5, highlight: true },
            { id: 't-ephraim-manasseh', parentId: 't-joseph', generation: 2, branchLabel: 'Joseph’s Sons', name: 'Ephraim & Manasseh', role: 'Two Half-Tribes Adopted by Jacob', note: 'Joshua came from Ephraim; Gideon came from Manasseh.', scriptureRef: 'Genesis 48:14–20', bookIdx: 0, chapter: 48, verse: 14 },
            { id: 't-benjamin', parentId: 't-jacob', generation: 1, branchLabel: 'Mother: Rachel', name: '12. Benjamin', role: '12th Son ("Son of My Right Hand")', note: 'Tribe of Ehud, King Saul, Mordecai, Queen Esther, and Apostle Paul!', scriptureRef: 'Genesis 35:18; Phil 3:5', bookIdx: 0, chapter: 35, verse: 18, highlight: true },
        ],
    },
    {
        id: 'priesthood-line',
        title: 'Aaronic High Priesthood → Order of Melchizedek',
        category: 'Tribes & Priesthood',
        subtitle: 'Every individual High Priest milestone from Levi (137 yrs) & Aaron (123 yrs) to Jesus’ eternal priesthood.',
        scriptureSpan: 'Exodus 6:16–25; 1 Chronicles 6; Ezra 7; Hebrews 7',
        scholarlyNote: 'After Eli’s house (Ithamar branch) fell under judgment (1 Sam 2:35), Solomon installed Zadok (Eleazar branch) — honored again in Ezekiel 44:15.',
        members: [
            { id: 'pr-levi', generation: 0, name: 'Levi', role: 'Patriarch of Levites', ageOrSpan: 'Lived 137 yrs', note: 'Third son of Jacob & Leah; set apart for sanctuary service.', scriptureRef: 'Exodus 6:16', bookIdx: 1, chapter: 6, verse: 16 },
            { id: 'pr-kohath', parentId: 'pr-levi', generation: 1, name: 'Kohath', role: 'Custodians of Sacred Furnishings', ageOrSpan: 'Lived 133 yrs', note: 'Kohathites carried the Ark, Menorah, and Tables on their shoulders.', scriptureRef: 'Exodus 6:18', bookIdx: 1, chapter: 6, verse: 18 },
            { id: 'pr-amram', parentId: 'pr-kohath', generation: 2, name: 'Amram', role: 'Father of Miriam, Aaron & Moses', ageOrSpan: 'Lived 137 yrs', spouse: 'Jochebed', note: 'Raised Israel’s three Exodus leaders under Pharaoh’s decree.', scriptureRef: 'Exodus 6:20', bookIdx: 1, chapter: 6, verse: 20 },
            { id: 'pr-moses', parentId: 'pr-amram', generation: 3, branchLabel: 'Prophet', name: 'Moses & Miriam', role: 'Lawgiver & Prophetess', ageOrSpan: 'Moses lived 120 yrs', note: 'Moses mediated the Sinai Covenant; Miriam led Israel’s song at the Red Sea.', scriptureRef: 'Deuteronomy 34:7', bookIdx: 4, chapter: 34, verse: 7 },
            { id: 'pr-aaron', parentId: 'pr-amram', generation: 3, branchLabel: 'High Priest', name: 'Aaron', role: 'First High Priest of Israel', ageOrSpan: 'Lived 123 yrs', spouse: 'Elisheba', note: 'Wore the 12-stone Breastpiece; fathered Nadab, Abihu, Eleazar, and Ithamar.', scriptureRef: 'Numbers 33:39', bookIdx: 3, chapter: 33, verse: 39, highlight: true },
            { id: 'pr-eleazar', parentId: 'pr-aaron', generation: 4, branchLabel: 'Eleazar Branch', name: 'Eleazar', role: '2nd High Priest', note: 'Succeeded Aaron on Mount Hor and divided Canaan alongside Joshua.', scriptureRef: 'Numbers 20:28', bookIdx: 3, chapter: 20, verse: 28 },
            { id: 'pr-ithamar', parentId: 'pr-aaron', generation: 4, branchLabel: 'Ithamar Branch', name: 'Ithamar → Eli', role: 'Shiloh High Priest & Judge', ageOrSpan: 'Eli lived 98 yrs', note: 'Eli judged 40 years at Shiloh; his descendant Abiathar served King David.', scriptureRef: '1 Samuel 4:15–18', bookIdx: 8, chapter: 4, verse: 15 },
            { id: 'pr-phinehas', parentId: 'pr-eleazar', generation: 5, branchLabel: 'Eleazar Branch', name: 'Phinehas', role: 'Covenant of Perpetual Priesthood', note: 'Zeal at Peor earned God’s covenant of peace (Num 25:13).', scriptureRef: 'Numbers 25:11–13', bookIdx: 3, chapter: 25, verse: 13 },
            { id: 'pr-zadok', parentId: 'pr-phinehas', generation: 6, branchLabel: 'First Temple', name: 'Zadok', role: 'High Priest of David & Solomon', note: 'Anointed King Solomon at Gihon Spring; founded the enduring Zadokite line.', scriptureRef: '1 Kings 1:39; 2:35', bookIdx: 10, chapter: 1, verse: 39, highlight: true },
            { id: 'pr-jehoiada', parentId: 'pr-zadok', generation: 7, branchLabel: 'First Temple', name: 'Jehoiada & Hilkiah', role: 'Preserver of Joash & Finder of Torah', ageOrSpan: 'Jehoiada lived 130 yrs', note: 'Jehoiada hid boy-king Joash 6 yrs; Hilkiah rediscovered the Torah under Josiah (622 BC).', scriptureRef: '2 Chronicles 24:15; 2 Kgs 22:8', bookIdx: 13, chapter: 24, verse: 15 },
            { id: 'pr-ezra', parentId: 'pr-jehoiada', generation: 8, branchLabel: 'Second Temple', name: 'Joshua (Jeshua) & Ezra', role: 'Post-Exilic Restorers', note: 'Joshua rebuilt the altar (Zech 3); Ezra traced his lineage directly back to Aaron (Ezra 7:5).', scriptureRef: 'Ezra 7:1–5; Zech 3:1', bookIdx: 14, chapter: 7, verse: 5 },
            { id: 'pr-caiaphas', parentId: 'pr-ezra', generation: 9, branchLabel: '1st Century AD', name: 'Annas & Caiaphas', role: 'NT High Priests (AD 6–36)', note: 'Presided over Jesus’ trial; Caiaphas unwittingly prophesied Jesus would die for the nation.', scriptureRef: 'John 11:49–52; 18:13', bookIdx: 42, chapter: 11, verse: 51 },
            { id: 'pr-christ', generation: 10, branchLabel: 'Eternal Fulfillment', name: 'Jesus Christ (Order of Melchizedek)', role: 'Eternal Great High Priest (Judah)', ageOrSpan: 'Forever (Heb 7:24)', note: 'By an indestructible life rather than Levitical descent, Jesus entered heaven once for all!', scriptureRef: 'Hebrews 7:14–25', bookIdx: 57, chapter: 7, verse: 24, highlight: true },
        ],
    },
    {
        id: 'ishmael-keturah-esau',
        title: 'Ishmael’s 12 Princes, Keturah (Midian) & Esau (Edom)',
        category: 'Primeval & Patriarchs',
        subtitle: 'Abrahamic cousin nations woven throughout Israel’s story.',
        scriptureSpan: 'Genesis 25:1–18; 36:1–43',
        scholarlyNote: 'Scripture faithfully honors God’s temporal blessings to Ishmael (12 princes, 137 years) and Esau (8 Edomite kings before Israel had a king).',
        members: [
            { id: 'ike-abraham', generation: 0, name: 'Abraham', role: 'Father of Many Nations', ageOrSpan: 'Lived 175 yrs', spouse: 'Sarah, Hagar & Keturah', note: 'Patriarch of Israel, Ishmaelites, Midianites, and Edomites.', scriptureRef: 'Genesis 17:5', bookIdx: 0, chapter: 17, verse: 5, highlight: true },
            { id: 'ike-ishmael', parentId: 'ike-abraham', generation: 1, branchLabel: 'Via Hagar', name: 'Ishmael', role: 'Father of 12 Arab Princes', ageOrSpan: 'Lived 137 yrs', note: 'Nebaioth, Kedar, Adbeel, Mibsam, Mishma, Dumah, Massa, Hadad, Tema, Jetur, Naphish, Kedemah.', scriptureRef: 'Genesis 25:12–18', bookIdx: 0, chapter: 25, verse: 17, highlight: true },
            { id: 'ike-midian', parentId: 'ike-abraham', generation: 1, branchLabel: 'Via Keturah', name: 'Midian (Keturah’s 6 Sons)', role: 'Zimran, Jokshan, Medan, Midian, Ishbak, Shuah', note: 'Midian became the people of Moses’ father-in-law Jethro; Shuah links to Job’s friend Bildad.', scriptureRef: 'Genesis 25:1–6', bookIdx: 0, chapter: 25, verse: 2 },
            { id: 'ike-isaac', parentId: 'ike-abraham', generation: 1, branchLabel: 'Via Sarah', name: 'Isaac', role: 'Child of Promise', ageOrSpan: 'Lived 180 yrs', spouse: 'Rebekah', note: 'Father of twins Esau and Jacob.', scriptureRef: 'Genesis 25:19–26', bookIdx: 0, chapter: 25, verse: 26 },
            { id: 'ike-esau', parentId: 'ike-isaac', generation: 2, branchLabel: 'Edom / Seir', name: 'Esau (Edom)', role: 'Ancestor of Edomites & Idumeans', note: 'Established 8 kings of Edom before Israel’s monarchy; Herod the Great hailed from Idumea (Edom)!', scriptureRef: 'Genesis 36:1–39', bookIdx: 0, chapter: 36, verse: 31 },
            { id: 'ike-amalek', parentId: 'ike-esau', generation: 3, branchLabel: 'Via Eliphaz', name: 'Eliphaz → Teman & Amalek', role: 'Chiefs of Edom & Amalekites', note: 'Teman was home of Job’s friend Eliphaz; Amalek battled Israel from Rephidim to Esther’s day.', scriptureRef: 'Genesis 36:11–12', bookIdx: 0, chapter: 36, verse: 12 },
        ],
    },
    {
        id: 'twelve-judges',
        title: 'All 12 Judges of Israel + Samuel (Individually Clickable)',
        category: 'Judges & Monarchy',
        subtitle: 'Over ~300+ years of Sin → Oppression → Cry → Deliverance → Rest across Israel’s tribes.',
        scriptureSpan: 'Judges 3–16; 1 Samuel 1–8',
        scholarlyNote: 'Many scholars recognize regional overlaps between northern, southern, and eastern judges rather than strictly sequential addition.',
        members: [
            { id: 'j-othniel', generation: 0, name: '1. Othniel (Judah)', role: '40 yrs rest · Oppressor: Aram', note: 'Caleb’s nephew/son-in-law; model first judge empowered by God’s Spirit.', scriptureRef: 'Judges 3:9–11', bookIdx: 6, chapter: 3, verse: 9 },
            { id: 'j-ehud', generation: 1, name: '2. Ehud (Benjamin)', role: '80 yrs rest · Oppressor: Moab', note: 'Left-handed deliverer who forged a 1-cubit dagger to defeat King Eglon.', scriptureRef: 'Judges 3:15–30', bookIdx: 6, chapter: 3, verse: 15 },
            { id: 'j-shamgar', generation: 1, name: '3. Shamgar', role: 'Oppressor: Philistines', note: 'Routed 600 Philistines with an oxgoad to save Israel.', scriptureRef: 'Judges 3:31', bookIdx: 6, chapter: 3, verse: 31 },
            { id: 'j-deborah', generation: 2, name: '4. Deborah & Barak', role: '40 yrs rest · Ephraim & Naphtali', note: 'Prophetess-judge led victory over Sisera at Mt. Tabor & Wadi Kishon; Jael struck Sisera.', scriptureRef: 'Judges 4:4–5:31', bookIdx: 6, chapter: 4, verse: 4, highlight: true },
            { id: 'j-gideon', generation: 3, name: '5. Gideon (Manasseh)', role: '40 yrs rest · Oppressor: Midian', note: '300 men with torches & trumpets routed 135,000; refused kingship ("The LORD will rule over you").', scriptureRef: 'Judges 6–8', bookIdx: 6, chapter: 7, verse: 7, highlight: true },
            { id: 'j-tola', generation: 4, name: '6. Tola (Issachar)', role: '23 yrs judging', note: 'Restored peace after Abimelech’s coup.', scriptureRef: 'Judges 10:1–2', bookIdx: 6, chapter: 10, verse: 1 },
            { id: 'j-jair', generation: 4, name: '7. Jair (Gilead)', role: '22 yrs judging', note: '30 sons ruling 30 towns (Havvoth-jair).', scriptureRef: 'Judges 10:3–5', bookIdx: 6, chapter: 10, verse: 3 },
            { id: 'j-jephthah', generation: 5, name: '8. Jephthah (Gilead)', role: '6 yrs · Oppressor: Ammon', note: 'Mighty outcast recalled to deliver Israel; made a tragic rash vow.', scriptureRef: 'Judges 11–12', bookIdx: 6, chapter: 11, verse: 30 },
            { id: 'j-ibzan', generation: 6, name: '9. Ibzan (Bethlehem)', role: '7 yrs judging', note: 'Civil judge maintaining order (scholars debate Bethlehem of Zebulun [Josh 19:15] vs. Judah).', scriptureRef: 'Judges 12:8–10', bookIdx: 6, chapter: 12, verse: 8 },
            { id: 'j-elon', generation: 6, name: '10. Elon (Zebulun)', role: '10 yrs judging', note: 'Northern tribal judge in Aijalon of Zebulun.', scriptureRef: 'Judges 12:11–12', bookIdx: 6, chapter: 12, verse: 11 },
            { id: 'j-abdon', generation: 6, name: '11. Abdon (Ephraim)', role: '8 yrs judging', note: '40 sons and 30 grandsons maintaining central-hill stability.', scriptureRef: 'Judges 12:13–15', bookIdx: 6, chapter: 12, verse: 13 },
            { id: 'j-samson', generation: 7, name: '12. Samson (Dan)', role: '20 yrs · Oppressor: Philistines', note: 'Nazirite from the womb of unmatched strength; brought down Dagon’s temple in Gaza.', scriptureRef: 'Judges 13–16', bookIdx: 6, chapter: 16, verse: 28, highlight: true },
            { id: 'j-samuel', generation: 8, name: 'Samuel (Final Judge & Prophet)', role: 'Bridge to Monarchy', parentOrLink: 'Elkanah & Hannah', note: 'Called as a boy at Shiloh; anointed both King Saul and King David.', scriptureRef: '1 Samuel 3:19–21; 7:15', bookIdx: 8, chapter: 7, verse: 15, highlight: true },
        ],
    },
    {
        id: 'saul-benjamin',
        title: 'House of Saul & Benjamite Legacy (Esther & Paul)',
        category: 'Judges & Monarchy',
        subtitle: 'From Israel’s first king through loyal Jonathan & Mephibosheth to Queen Esther and Apostle Paul.',
        scriptureSpan: '1 Samuel 9; 2 Samuel 9; Esther 2:5; Philippians 3:5',
        scholarlyNote: 'Esther 2:5 explicitly traces Mordecai back to Kish of Benjamin — the same clan as King Saul (reversing Saul’s failure with Agag against Haman the Agagite!).',
        members: [
            { id: 'sb-kish', generation: 0, name: 'Kish (Benjamin)', role: 'Wealthy Benjamite Patriarch', note: 'Father of King Saul and ancestor of Mordecai’s clan (Esth 2:5).', scriptureRef: '1 Samuel 9:1', bookIdx: 8, chapter: 9, verse: 1 },
            { id: 'sb-saul', parentId: 'sb-kish', generation: 1, name: 'King Saul', role: 'First King of Israel (40 yrs)', note: 'Tallest man in Israel; victorious early reign marred by disobedience and jealousy.', scriptureRef: '1 Samuel 9:2; Acts 13:21', bookIdx: 8, chapter: 9, verse: 2 },
            { id: 'sb-jonathan', parentId: 'sb-saul', generation: 2, branchLabel: 'Royal Heir', name: 'Jonathan', role: 'Covenant Friend of David', note: 'Selflessly gave David his royal robe, sword, and bow — died heroically on Mt. Gilboa.', scriptureRef: '1 Samuel 18:1–4', bookIdx: 8, chapter: 18, verse: 4, highlight: true },
            { id: 'sb-michal', parentId: 'sb-saul', generation: 2, branchLabel: 'Princess', name: 'Michal', role: 'Daughter of Saul · Wife of David', note: 'Helped David escape Saul’s assassins through a window.', scriptureRef: '1 Samuel 19:11–12', bookIdx: 8, chapter: 19, verse: 12 },
            { id: 'sb-mephibosheth', parentId: 'sb-jonathan', generation: 3, name: 'Mephibosheth', role: 'Son of Jonathan', note: 'Crippled at age 5; honored forever at King David’s royal table in covenant grace.', scriptureRef: '2 Samuel 9:6–13', bookIdx: 9, chapter: 9, verse: 7 },
            { id: 'sb-esther', parentId: 'sb-kish', generation: 3, branchLabel: 'Persian Exile Clan', name: 'Mordecai & Queen Esther', role: 'Benjamite Deliverers in Susa', note: 'Defeated Haman the Agagite (~473 BC), instituting the Feast of Purim.', scriptureRef: 'Esther 2:5–7', bookIdx: 16, chapter: 2, verse: 5, highlight: true },
            { id: 'sb-paul', parentId: 'sb-kish', generation: 4, branchLabel: '1st Century AD', name: 'Saul / Apostle Paul', role: '"Of the Tribe of Benjamin"', note: 'Named after Israel’s first Benjamite king; transformed into the apostle to the Gentiles.', scriptureRef: 'Philippians 3:5; Rom 11:1', bookIdx: 49, chapter: 3, verse: 5, highlight: true },
        ],
    },
    {
        id: 'messianic-dual-lines',
        title: 'Dual Messianic Genealogies: Matthew 1 vs. Luke 3',
        category: 'Messiah & NT Families',
        subtitle: 'Visual fork from King David into Joseph’s Royal Legal Line (Solomon) & Mary’s Biological Line (Nathan) converging at Jesus!',
        scriptureSpan: 'Matthew 1:1–17; Luke 3:23–38',
        scholarlyNote: 'Historic reconciliation: Matthew traces Joseph’s legal Davidic title via Solomon (bypassing Jeconiah’s blood curse via the Virgin Birth), while Luke traces Mary’s biological Davidic descent via Nathan all the way back to Adam.',
        members: [
            { id: 'ml-abraham', generation: 0, name: 'Abraham → Isaac → Jacob', role: 'Covenant Patriarchs', note: 'Both Matthew 1 and Luke 3 match identically from Abraham to David.', scriptureRef: 'Matthew 1:2; Luke 3:34', bookIdx: 39, chapter: 1, verse: 2 },
            { id: 'ml-judah', parentId: 'ml-abraham', generation: 1, name: 'Judah (× Tamar) → Boaz (× Ruth)', role: 'Grace-Filled Royal Lineage', note: 'Matthew remarkably highlights Tamar, Rahab, Ruth, Bathsheba, and Mary!', scriptureRef: 'Matthew 1:3–6', bookIdx: 39, chapter: 1, verse: 5, highlight: true },
            { id: 'ml-david', parentId: 'ml-judah', generation: 2, name: 'King David', role: 'Covenant King (2 Sam 7)', spouse: 'Bathsheba', note: 'Here the royal line forks into two sons of David & Bathsheba: Solomon (Matt 1) and Nathan (Luke 3)!', scriptureRef: '2 Samuel 7:16; 1 Chr 3:5', bookIdx: 9, chapter: 7, verse: 16, highlight: true },
            { id: 'ml-solomon', parentId: 'ml-david', generation: 3, branchLabel: 'Matthew 1 (Royal Legal)', name: 'King Solomon → Kings of Judah', role: 'Royal Throne Succession', note: 'Rehoboam → Hezekiah → Josiah → Jeconiah (Exile).', scriptureRef: 'Matthew 1:6–11', bookIdx: 39, chapter: 1, verse: 6 },
            { id: 'ml-nathan', parentId: 'ml-david', generation: 3, branchLabel: 'Luke 3 (Biological)', name: 'Nathan (Son of David)', role: 'Non-Reigning Davidic Line', note: 'Traces down through Levi, Matthat, and Heli — bypassing Jeconiah’s curse!', scriptureRef: 'Luke 3:31', bookIdx: 41, chapter: 3, verse: 31 },
            { id: 'ml-joseph', parentId: 'ml-solomon', generation: 4, branchLabel: 'Matthew 1 (Legal Father)', name: 'Zerubbabel → Jacob → Joseph', role: 'Legal Adoptive Father of Jesus', spouse: 'Mary', note: 'Confers full legal right to David’s throne upon Jesus.', scriptureRef: 'Matthew 1:12–16', bookIdx: 39, chapter: 1, verse: 16 },
            { id: 'ml-mary', parentId: 'ml-nathan', generation: 4, branchLabel: 'Luke 3 (Biological Mother)', name: 'Heli → Mary of Nazareth', role: 'Biological Mother of Messiah', spouse: 'Joseph', note: 'Conceived by the Holy Spirit — fulfilling Genesis 3:15 ("offspring of the woman") & Isaiah 7:14.', scriptureRef: 'Luke 1:31–35; 3:23', bookIdx: 41, chapter: 1, verse: 35 },
            { id: 'ml-jesus', parentId: 'ml-mary', generation: 5, branchLabel: 'Fulfillment', name: 'Jesus Christ (Yeshua HaMashiach)', role: 'Son of David · Son of Abraham · Son of God', note: 'Legal Heir (Matt 1) + Biological Son of David (Luke 3) + Eternal Son of God!', scriptureRef: 'Matthew 1:16; Luke 3:23', bookIdx: 39, chapter: 1, verse: 16, highlight: true },
        ],
    },
    {
        id: 'herodian-dynasty',
        title: 'NT Herodian Dynasty — All 5 Herods Clarified',
        category: 'Messiah & NT Families',
        subtitle: 'Branching family tree of the 5 Herods in the Gospels & Acts so you never confuse them again!',
        scriptureSpan: 'Matthew 2; Luke 3, 23; Acts 12, 25–26',
        scholarlyNote: 'Idumean (Edomite) client dynasty appointed by Rome across four generations.',
        members: [
            { id: 'h-great', generation: 0, name: '1. Herod the Great', role: 'King of Judaea (37–4 BC)', ageOrSpan: 'Died 4 BC', note: 'Rebuilt the Second Temple; met the Magi and ordered Bethlehem’s massacre.', scriptureRef: 'Matthew 2:1–19', bookIdx: 39, chapter: 2, verse: 1, highlight: true },
            { id: 'h-archelaus', parentId: 'h-great', generation: 1, branchLabel: 'Judaea', name: '2. Herod Archelaus', role: 'Ethnarch of Judaea (4 BC–AD 6)', note: 'So cruel that Joseph bypassed Judaea returning from Egypt and moved to Nazareth.', scriptureRef: 'Matthew 2:22', bookIdx: 39, chapter: 2, verse: 22 },
            { id: 'h-antipas', parentId: 'h-great', generation: 1, branchLabel: 'Galilee', name: '3. Herod Antipas', role: 'Tetrarch of Galilee (4 BC–AD 39)', spouse: 'Herodias', note: 'Beheaded John the Baptist; called "that fox" by Jesus; mocked Jesus during His trial.', scriptureRef: 'Mark 6:14–29; Luke 23:7', bookIdx: 41, chapter: 23, verse: 7, highlight: true },
            { id: 'h-aristobulus', parentId: 'h-great', generation: 1, branchLabel: 'Agrippa Line', name: 'Aristobulus IV', role: 'Executed Prince', note: 'Son of Herod & Mariamne; father of Herodias and Herod Agrippa I.', scriptureRef: 'Historical Bridge', bookIdx: 43, chapter: 12, verse: 1 },
            { id: 'h-agrippa1', parentId: 'h-aristobulus', generation: 2, branchLabel: 'Acts 12', name: '4. Herod Agrippa I', role: 'King of Judaea (AD 41–44)', note: 'Executed Apostle James, jailed Peter, accepted divine praise in Caesarea and died suddenly.', scriptureRef: 'Acts 12:1–23', bookIdx: 43, chapter: 12, verse: 21 },
            { id: 'h-agrippa2', parentId: 'h-agrippa1', generation: 3, branchLabel: 'Acts 25–26', name: '5. Herod Agrippa II', role: 'Last Herodian King (AD 50–93)', note: 'Heard Paul’s eloquent defense at Caesarea ("Almost thou persuadest me!").', scriptureRef: 'Acts 25:13–26:32', bookIdx: 43, chapter: 26, verse: 28, highlight: true },
            { id: 'h-drusilla', parentId: 'h-agrippa1', generation: 3, branchLabel: 'Acts 24', name: 'Bernice & Drusilla', role: 'Sisters of Agrippa II', spouse: 'Drusilla × Gov. Felix', note: 'Drusilla heard Paul reason about righteousness, self-control, and coming judgment.', scriptureRef: 'Acts 24:24', bookIdx: 43, chapter: 24, verse: 24 },
        ],
    },
    {
        id: 'apostolic-families',
        title: 'John the Baptist, Jesus’ Family & Apostolic Households',
        category: 'Messiah & NT Families',
        subtitle: 'Interwoven kinship networks behind the Gospels and Epistles.',
        scriptureSpan: 'Luke 1; Mark 6:3; Acts 16:1; 2 Timothy 1:5',
        scholarlyNote: 'Many of the Twelve were brothers or cousins — grounding the early church in tight-knit Galilean fishing and priestly families.',
        members: [
            { id: 'af-zechariah', generation: 0, branchLabel: 'Priestly Line', name: 'Zechariah & Elizabeth', role: 'Division of Abijah · Mary’s Kinswoman', note: 'Elderly faithful couple visited by Gabriel in the Temple.', scriptureRef: 'Luke 1:5–41', bookIdx: 41, chapter: 1, verse: 5 },
            { id: 'af-johnbap', parentId: 'af-zechariah', generation: 1, branchLabel: 'Forerunner', name: 'John the Baptist', role: 'Voice Crying in the Wilderness', note: 'Baptized Jesus at the Jordan and declared "Behold the Lamb of God!"', scriptureRef: 'John 1:29', bookIdx: 42, chapter: 1, verse: 29, highlight: true },
            { id: 'af-holyfam', generation: 0, branchLabel: 'Nazareth', name: 'Joseph & Mary', role: 'Household of Nazareth', note: 'Raised Jesus along with brothers James, Joses, Judas (Jude), Simon & sisters.', scriptureRef: 'Mark 6:3', bookIdx: 40, chapter: 6, verse: 3 },
            { id: 'af-jamesjude', parentId: 'af-holyfam', generation: 1, branchLabel: 'NT Authors', name: 'James & Jude (Brothers of Jesus)', role: 'Jerusalem Pillar & Epistle Authors', note: 'Came to faith after the Resurrection (1 Cor 15:7); authored Epistles of James & Jude.', scriptureRef: 'James 1:1; Jude 1; Gal 1:19', bookIdx: 58, chapter: 1, verse: 1, highlight: true },
            { id: 'af-peterandrew', generation: 0, branchLabel: 'Bethsaida', name: 'Simon Peter & Andrew', role: 'Sons of Jonah (Fishermen)', note: 'Andrew brought his brother Simon straight to Jesus ("We have found the Messiah!").', scriptureRef: 'John 1:40–42', bookIdx: 42, chapter: 1, verse: 41 },
            { id: 'af-zebedee', generation: 0, branchLabel: 'Galilee', name: 'James & John (Sons of Zebedee)', role: 'Sons of Thunder (× Salome)', note: 'James was first apostolic martyr (AD 44); John authored Gospel, 3 Epistles & Revelation.', scriptureRef: 'Mark 1:19–20; 15:40', bookIdx: 40, chapter: 1, verse: 19 },
            { id: 'af-timothy', generation: 1, branchLabel: 'Lystra', name: 'Lois → Eunice → Timothy', role: '3 Generations of Sincere Faith', note: 'Taught the Holy Scriptures from infancy; became Paul’s beloved pastoral co-worker.', scriptureRef: '2 Timothy 1:5; 3:15', bookIdx: 54, chapter: 1, verse: 5, highlight: true },
        ],
    },
];

/**
 * Individual Clickable Monarchs for the Dynastic Tree View:
 *  - Judah: 1 unbroken Davidic trunk (20 rulers + Athaliah usurpation highlighted)
 *  - Israel: 19 kings across 9 severed dynasties (violent coups clearly marked!)
 */
export const INDIVIDUAL_JUDAH_KINGS: MonarchEntry[] = [
    { id: 'jk-1', name: '1. Rehoboam', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '930–913 BC', yearsReigned: '17 yrs', moralVerdict: 'Evil', prophets: ['Shemaiah'], highlight: 'Harsh taxation triggered split; Pharaoh Shishak plundered Temple.', scriptureRef: '1 Kings 12–14', bookIdx: 10, chapter: 12, verse: 16, mapBattleId: 'shishak-invasion' },
    { id: 'jk-2', name: '2. Abijah', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '913–910 BC', yearsReigned: '3 yrs', moralVerdict: 'Evil', prophets: ['Iddo'], highlight: 'Defeated Jeroboam I at Mt. Zemaraim despite mixed faithfulness.', scriptureRef: '2 Chronicles 13', bookIdx: 13, chapter: 13, verse: 15 },
    { id: 'jk-3', name: '3. Asa', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '910–869 BC', yearsReigned: '41 yrs', moralVerdict: 'Good', prophets: ['Azariah', 'Hanani'], highlight: 'Tore down idols & defeated Zerah the Cushite in prayer.', scriptureRef: '2 Chronicles 14–16', bookIdx: 13, chapter: 14, verse: 11 },
    { id: 'jk-4', name: '4. Jehoshaphat', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '872–848 BC', yearsReigned: '25 yrs', moralVerdict: 'Good', prophets: ['Jahaziel'], highlight: 'Sent Torah teachers across Judah; won Valley of Beracah via praise choir.', scriptureRef: '2 Chronicles 17–20', bookIdx: 13, chapter: 20, verse: 21, mapBattleId: 'valley-beracah' },
    { id: 'jk-5', name: '5. Jehoram', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '848–841 BC', yearsReigned: '8 yrs', moralVerdict: 'Evil', prophets: ['Elijah (letter)'], highlight: 'Married Ahab’s daughter Athaliah; murdered his own brothers.', scriptureRef: '2 Chronicles 21', bookIdx: 13, chapter: 21, verse: 12 },
    { id: 'jk-6', name: '6. Ahaziah', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '841 BC', yearsReigned: '1 yr', moralVerdict: 'Evil', prophets: ['Elisha'], highlight: 'Killed during Jehu’s purge of Ahab’s house.', scriptureRef: '2 Kings 9:27', bookIdx: 11, chapter: 9, verse: 27 },
    { id: 'jk-7', name: '7. Queen Athaliah (Usurper)', kingdom: 'Judah', dynasty: 'Omride Interruption!', dynastyNum: 0, reignDates: '841–835 BC', yearsReigned: '6 yrs', moralVerdict: 'Evil', prophets: ['Jehoiada'], highlight: 'Nearly extinguished David’s line — baby Joash hidden 6 yrs in Temple!', scriptureRef: '2 Kings 11:1–16', bookIdx: 11, chapter: 11, verse: 3 },
    { id: 'jk-8', name: '8. Joash (Age 7)', kingdom: 'Judah', dynasty: 'Davidic Restored', dynastyNum: 1, reignDates: '835–796 BC', yearsReigned: '40 yrs', moralVerdict: 'Good', prophets: ['Jehoiada', 'Zechariah'], highlight: 'Repaired Solomon’s Temple under mentor Jehoiada; faltered after his death.', scriptureRef: '2 Kings 12', bookIdx: 11, chapter: 12, verse: 2 },
    { id: 'jk-9', name: '9. Amaziah', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '796–767 BC', yearsReigned: '29 yrs', moralVerdict: 'Mixed', prophets: ['Unnamed prophet'], highlight: 'Defeated Edom in Valley of Salt then stumbled into Edomite idols.', scriptureRef: '2 Chronicles 25', bookIdx: 13, chapter: 25, verse: 2 },
    { id: 'jk-10', name: '10. Uzziah (Azariah)', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '792–740 BC', yearsReigned: '52 yrs', moralVerdict: 'Good', prophets: ['Isaiah (Isa 6:1!)'], highlight: '52 years of prosperity & military engineering; struck with leprosy for burning incense.', scriptureRef: '2 Chronicles 26; Isa 6:1', bookIdx: 22, chapter: 6, verse: 1 },
    { id: 'jk-11', name: '11. Jotham', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '750–732 BC', yearsReigned: '16 yrs', moralVerdict: 'Good', prophets: ['Isaiah', 'Micah'], highlight: 'Rebuilt Upper Temple Gate; walked faithfully before God.', scriptureRef: '2 Chronicles 27', bookIdx: 13, chapter: 27, verse: 6 },
    { id: 'jk-12', name: '12. Ahaz', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '735–715 BC', yearsReigned: '16 yrs', moralVerdict: 'Evil', prophets: ['Isaiah', 'Micah'], highlight: 'Shut Temple doors; received the Immanuel virgin-birth prophecy (Isa 7:14)!', scriptureRef: 'Isaiah 7:10–14', bookIdx: 22, chapter: 7, verse: 14 },
    { id: 'jk-13', name: '13. Hezekiah', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '715–686 BC', yearsReigned: '29 yrs', moralVerdict: 'Good', prophets: ['Isaiah', 'Micah'], highlight: 'Dug Siloam Tunnel; trusted God when Sennacherib besieged Jerusalem (701 BC)!', scriptureRef: '2 Kings 18–20', bookIdx: 11, chapter: 19, verse: 15, mapBattleId: 'sennacherib-lachish-jerusalem' },
    { id: 'jk-14', name: '14. Manasseh', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '697–642 BC', yearsReigned: '55 yrs', moralVerdict: 'Evil', prophets: ['Nahum'], highlight: 'Longest & darkest reign — yet humbly repented in Assyrian chains at Babylon (2 Chr 33:11–12)!', scriptureRef: '2 Chronicles 33:1–16', bookIdx: 13, chapter: 33, verse: 12 },
    { id: 'jk-15', name: '15. Amon', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '642–640 BC', yearsReigned: '2 yrs', moralVerdict: 'Evil', prophets: ['Zephaniah'], highlight: 'Assassinated by court conspirators; people enthroned 8-yr-old Josiah.', scriptureRef: '2 Kings 21:19–26', bookIdx: 11, chapter: 21, verse: 23 },
    { id: 'jk-16', name: '16. Josiah (Age 8)', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '640–609 BC', yearsReigned: '31 yrs', moralVerdict: 'Good', prophets: ['Jeremiah', 'Zephaniah', 'Huldah'], highlight: 'Rediscovered Book of the Law (622 BC) & held unmatched Passover before falling at Megiddo.', scriptureRef: '2 Kings 22–23', bookIdx: 11, chapter: 22, verse: 8, mapBattleId: 'megiddo-josiah-609' },
    { id: 'jk-17', name: '17. Jehoahaz', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '609 BC', yearsReigned: '3 mos', moralVerdict: 'Evil', prophets: ['Jeremiah'], highlight: 'Deposed and exiled to Egypt by Pharaoh Neco.', scriptureRef: '2 Kings 23:31–34', bookIdx: 11, chapter: 23, verse: 31 },
    { id: 'jk-18', name: '18. Jehoiakim', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '609–598 BC', yearsReigned: '11 yrs', moralVerdict: 'Evil', prophets: ['Jeremiah', 'Habakkuk'], highlight: 'Sliced & burned Jeremiah’s scroll; Daniel deported in 605 BC.', scriptureRef: 'Jeremiah 36:23', bookIdx: 23, chapter: 36, verse: 23 },
    { id: 'jk-19', name: '19. Jehoiachin (Jeconiah)', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '598–597 BC', yearsReigned: '3 mos', moralVerdict: 'Evil', prophets: ['Jeremiah', 'Ezekiel'], highlight: 'Exiled to Babylon (597 BC); later released (2 Kgs 25:27) keeping David’s royal line alive!', scriptureRef: '2 Kings 25:27–30', bookIdx: 11, chapter: 25, verse: 27 },
    { id: 'jk-20', name: '20. Zedekiah (Final King)', kingdom: 'Judah', dynasty: 'Davidic', dynastyNum: 1, reignDates: '597–586 BC', yearsReigned: '11 yrs', moralVerdict: 'Evil', prophets: ['Jeremiah', 'Ezekiel'], highlight: 'Ignored Jeremiah’s warnings; Jerusalem & First Temple burned in 586 BC.', scriptureRef: '2 Kings 25:1–11', bookIdx: 11, chapter: 25, verse: 9, mapBattleId: 'fall-jerusalem-586' },
];

export const INDIVIDUAL_ISRAEL_KINGS: MonarchEntry[] = [
    { id: 'ik-1', name: '1. Jeroboam I', kingdom: 'Israel', dynasty: 'Dynasty 1 (Nebat)', dynastyNum: 1, reignDates: '930–909 BC', yearsReigned: '22 yrs', moralVerdict: 'Evil', prophets: ['Ahijah'], highlight: 'Set up rival golden calves at Bethel & Dan.', scriptureRef: '1 Kings 12:28', bookIdx: 10, chapter: 12, verse: 28 },
    { id: 'ik-2', name: '2. Nadab', kingdom: 'Israel', dynasty: 'Dynasty 1 (Nebat)', dynastyNum: 1, reignDates: '909–908 BC', yearsReigned: '2 yrs', moralVerdict: 'Evil', prophets: ['Ahijah'], highlight: 'Assassinated by Baasha during Philistine siege.', scriptureRef: '1 Kings 15:25–28', bookIdx: 10, chapter: 15, verse: 27 },
    { id: 'ik-3', name: '3. Baasha', kingdom: 'Israel', dynasty: 'Dynasty 2 (Issachar)', dynastyNum: 2, reignDates: '908–886 BC', yearsReigned: '24 yrs', moralVerdict: 'Evil', prophets: ['Jehu'], highlight: 'Usurped throne by wiping out Jeroboam’s entire house.', scriptureRef: '1 Kings 15:33', bookIdx: 10, chapter: 15, verse: 33 },
    { id: 'ik-4', name: '4. Elah', kingdom: 'Israel', dynasty: 'Dynasty 2 (Issachar)', dynastyNum: 2, reignDates: '886–885 BC', yearsReigned: '2 yrs', moralVerdict: 'Evil', prophets: ['Jehu'], highlight: 'Assassinated while drunk by chariot commander Zimri.', scriptureRef: '1 Kings 16:8–10', bookIdx: 10, chapter: 16, verse: 9 },
    { id: 'ik-5', name: '5. Zimri (7 Days!)', kingdom: 'Israel', dynasty: 'Dynasty 3 (7-Day Coup)', dynastyNum: 3, reignDates: '885 BC', yearsReigned: '7 days', moralVerdict: 'Evil', prophets: ['—'], highlight: 'Shortest reign in Israel’s history; burned palace around himself.', scriptureRef: '1 Kings 16:15–18', bookIdx: 10, chapter: 16, verse: 15 },
    { id: 'ik-6', name: '6. Omri', kingdom: 'Israel', dynasty: 'Dynasty 4 (House of Omri)', dynastyNum: 4, reignDates: '885–874 BC', yearsReigned: '12 yrs', moralVerdict: 'Evil', prophets: ['—'], highlight: 'Built northern capital Samaria; Assyrians called Israel "Land of Omri" for a century.', scriptureRef: '1 Kings 16:23–28', bookIdx: 10, chapter: 16, verse: 24 },
    { id: 'ik-7', name: '7. Ahab (× Jezebel)', kingdom: 'Israel', dynasty: 'Dynasty 4 (House of Omri)', dynastyNum: 4, reignDates: '874–853 BC', yearsReigned: '22 yrs', moralVerdict: 'Evil', prophets: ['Elijah', 'Micaiah'], highlight: 'Promoted Baal worship; confronted by Elijah on Mt. Carmel; killed at Ramoth-gilead.', scriptureRef: '1 Kings 18:17–40', bookIdx: 10, chapter: 18, verse: 21, mapJourneyId: 'elijah-prophet' },
    { id: 'ik-8', name: '8. Ahaziah', kingdom: 'Israel', dynasty: 'Dynasty 4 (House of Omri)', dynastyNum: 4, reignDates: '853–852 BC', yearsReigned: '2 yrs', moralVerdict: 'Evil', prophets: ['Elijah'], highlight: 'Consulted Baal-zebub after balcony fall; rebuked by Elijah.', scriptureRef: '2 Kings 1:2–17', bookIdx: 11, chapter: 1, verse: 3 },
    { id: 'ik-9', name: '9. Joram (Jehoram)', kingdom: 'Israel', dynasty: 'Dynasty 4 (House of Omri)', dynastyNum: 4, reignDates: '852–841 BC', yearsReigned: '12 yrs', moralVerdict: 'Evil', prophets: ['Elisha'], highlight: 'Slain by Jehu on Naboth’s vineyard plot fulfilling Elijah’s prophecy.', scriptureRef: '2 Kings 9:24–26', bookIdx: 11, chapter: 9, verse: 24 },
    { id: 'ik-10', name: '10. Jehu', kingdom: 'Israel', dynasty: 'Dynasty 5 (House of Jehu)', dynastyNum: 5, reignDates: '841–814 BC', yearsReigned: '28 yrs', moralVerdict: 'Evil', prophets: ['Elisha'], highlight: 'Anointed by Elisha’s messenger to wipe out Baal & Ahab’s house; shown on Black Obelisk.', scriptureRef: '2 Kings 9–10', bookIdx: 11, chapter: 10, verse: 28 },
    { id: 'ik-11', name: '11. Jehoahaz', kingdom: 'Israel', dynasty: 'Dynasty 5 (House of Jehu)', dynastyNum: 5, reignDates: '814–798 BC', yearsReigned: '17 yrs', moralVerdict: 'Evil', prophets: ['Elisha'], highlight: 'Oppressed by Aram until crying out to God.', scriptureRef: '2 Kings 13:1–9', bookIdx: 11, chapter: 13, verse: 4 },
    { id: 'ik-12', name: '12. Jehoash', kingdom: 'Israel', dynasty: 'Dynasty 5 (House of Jehu)', dynastyNum: 5, reignDates: '798–782 BC', yearsReigned: '16 yrs', moralVerdict: 'Evil', prophets: ['Elisha'], highlight: 'Visited dying Elisha & struck arrows 3 times for victories over Aram.', scriptureRef: '2 Kings 13:14–25', bookIdx: 11, chapter: 13, verse: 18 },
    { id: 'ik-13', name: '13. Jeroboam II', kingdom: 'Israel', dynasty: 'Dynasty 5 (House of Jehu)', dynastyNum: 5, reignDates: '793–753 BC', yearsReigned: '41 yrs', moralVerdict: 'Evil', prophets: ['Jonah', 'Amos', 'Hosea'], highlight: 'Peak territorial wealth masking injustice; Amos & Hosea prophesied judgment.', scriptureRef: '2 Kings 14:23–29', bookIdx: 11, chapter: 14, verse: 25, mapJourneyId: 'jonah-nineveh' },
    { id: 'ik-14', name: '14. Zechariah', kingdom: 'Israel', dynasty: 'Dynasty 5 (Last of Jehu)', dynastyNum: 5, reignDates: '753–752 BC', yearsReigned: '6 mos', moralVerdict: 'Evil', prophets: ['Hosea'], highlight: '4th generation of Jehu; assassinated publicly by Shallum.', scriptureRef: '2 Kings 15:8–12', bookIdx: 11, chapter: 15, verse: 10 },
    { id: 'ik-15', name: '15. Shallum', kingdom: 'Israel', dynasty: 'Dynasty 6 (1-Month Coup)', dynastyNum: 6, reignDates: '752 BC', yearsReigned: '1 mo', moralVerdict: 'Evil', prophets: ['Hosea'], highlight: 'Reigned just 1 month before Menahem killed him.', scriptureRef: '2 Kings 15:13–15', bookIdx: 11, chapter: 15, verse: 13 },
    { id: 'ik-16', name: '16. Menahem', kingdom: 'Israel', dynasty: 'Dynasty 7 (Gadi)', dynastyNum: 7, reignDates: '752–742 BC', yearsReigned: '10 yrs', moralVerdict: 'Evil', prophets: ['Hosea'], highlight: 'Paid 1,000 talents of silver tribute to Assyria’s Tiglath-pileser III.', scriptureRef: '2 Kings 15:17–22', bookIdx: 11, chapter: 15, verse: 19 },
    { id: 'ik-17', name: '17. Pekahiah', kingdom: 'Israel', dynasty: 'Dynasty 7 (Gadi)', dynastyNum: 7, reignDates: '742–740 BC', yearsReigned: '2 yrs', moralVerdict: 'Evil', prophets: ['Hosea'], highlight: 'Assassinated in Samaria’s citadel by his captain Pekah.', scriptureRef: '2 Kings 15:23–26', bookIdx: 11, chapter: 15, verse: 25 },
    { id: 'ik-18', name: '18. Pekah', kingdom: 'Israel', dynasty: 'Dynasty 8 (Remaliah)', dynastyNum: 8, reignDates: '740–732 BC', yearsReigned: '20 yrs', moralVerdict: 'Evil', prophets: ['Oded', 'Isaiah'], highlight: 'Attacked Judah (Isa 7); lost Galilee & Gilead to Assyria.', scriptureRef: '2 Kings 15:27–31', bookIdx: 11, chapter: 15, verse: 29 },
    { id: 'ik-19', name: '19. Hoshea (Final King)', kingdom: 'Israel', dynasty: 'Dynasty 9 (Elah)', dynastyNum: 9, reignDates: '732–722 BC', yearsReigned: '9 yrs', moralVerdict: 'Evil', prophets: ['Hosea'], highlight: 'Samaria fell to Assyria in 722 BC — Northern Kingdom ended after 208 yrs.', scriptureRef: '2 Kings 17:1–23', bookIdx: 11, chapter: 17, verse: 6, mapBattleId: 'fall-samaria-722' },
];

/**
 * Synchronized Dual-Track Board: United Kingdom → 20 Kings of Judah & 19 Kings of Israel + Prophets
 */
export const SYNCHRONIZED_KINGS_BOARD: SynchronizedKingdomRow[] = [
    {
        eraLabel: 'United Monarchy',
        approxPeriod: '~1050–930 BC',
        judah: { name: 'Saul · David · Solomon', kingdom: 'United', dynasty: 'Saul (1) → House of David', reignDates: '1050 / 1010 / 970 BC', yearsReigned: '40 + 40 + 40 yrs', moralVerdict: 'Mixed', prophets: ['Samuel', 'Nathan', 'Gad', 'Ahijah'], highlight: 'United 12 tribes; Jerusalem capital & First Temple built; kingdom splits after Solomon’s idolatry.', scriptureRef: '1 Sam 10–1 Kgs 11', bookIdx: 10, chapter: 11, verse: 11, mapJourneyId: 'david-fugitive' },
        israel: null,
        prophetsActive: 'Samuel · Nathan · Gad · Ahijah',
    },
    {
        eraLabel: 'Kingdom Divides',
        approxPeriod: '930–910 BC',
        judah: { name: '1. Rehoboam · 2. Abijah', kingdom: 'Judah', dynasty: 'Davidic', reignDates: '930–913 · 913–910 BC', yearsReigned: '17 · 3 yrs', moralVerdict: 'Evil', prophets: ['Shemaiah', 'Iddo'], highlight: 'Harsh taxation triggers split; Pharaoh Shishak plunders Temple gold (925 BC).', scriptureRef: '1 Kings 12–15', bookIdx: 10, chapter: 12, verse: 16, mapBattleId: 'shishak-invasion' },
        israel: { name: '1. Jeroboam I · 2. Nadab', kingdom: 'Israel', dynasty: 'Dynasty 1 (Ephraim)', reignDates: '930–909 · 909–908 BC', yearsReigned: '22 · 2 yrs', moralVerdict: 'Evil', prophets: ['Ahijah'], highlight: 'Sets up rival golden calves at Bethel & Dan — "the sin of Jeroboam."', scriptureRef: '1 Kings 12:25–15:28', bookIdx: 10, chapter: 12, verse: 28 },
        prophetsActive: 'Ahijah · Shemaiah · Man of God from Judah',
    },
    {
        eraLabel: 'Early Reform & Coups',
        approxPeriod: '910–870 BC',
        judah: { name: '3. Asa', kingdom: 'Judah', dynasty: 'Davidic', reignDates: '910–869 BC', yearsReigned: '41 yrs', moralVerdict: 'Good', prophets: ['Azariah', 'Hanani'], highlight: 'Tore down idols and defeated Zerah the Cushite; stumbled late by relying on Aram.', scriptureRef: '1 Kings 15:9–24; 2 Chr 14–16', bookIdx: 13, chapter: 14, verse: 11 },
        israel: { name: '3. Baasha · 4. Elah · 5. Zimri (7d) · 6. Omri', kingdom: 'Israel', dynasty: 'Dynasties 2, 3 & 4 (Omride)', reignDates: '908–874 BC', yearsReigned: '24 · 2 · 7d · 12 yrs', moralVerdict: 'Evil', prophets: ['Jehu son of Hanani'], highlight: 'Three violent coups in 25 years; Omri builds new capital Samaria.', scriptureRef: '1 Kings 15:33–16:28', bookIdx: 10, chapter: 16, verse: 24 },
        prophetsActive: 'Azariah · Hanani · Jehu',
    },
    {
        eraLabel: 'Era of Elijah & Elisha',
        approxPeriod: '874–841 BC',
        judah: { name: '4. Jehoshaphat · 5. Jehoram · 6. Ahaziah', kingdom: 'Judah', dynasty: 'Davidic', reignDates: '872–848 · 848–841 BC', yearsReigned: '25 · 8 · 1 yrs', moralVerdict: 'Mixed', prophets: ['Jahaziel', 'Eliezer'], highlight: 'Jehoshaphat won Valley of Beracah via praise choir, but allied by marriage to Ahab’s daughter Athaliah.', scriptureRef: '2 Chronicles 17–22', bookIdx: 13, chapter: 20, verse: 21, mapBattleId: 'valley-beracah' },
        israel: { name: '7. Ahab · 8. Ahaziah · 9. Joram', kingdom: 'Israel', dynasty: 'Dynasty 4 (House of Omri)', reignDates: '874–853 · 853–841 BC', yearsReigned: '22 · 2 · 12 yrs', moralVerdict: 'Evil', prophets: ['Elijah', 'Micaiah', 'Elisha'], highlight: 'Ahab & Jezebel promote Baal; Mt. Carmel fire showdown; Ahab dies at Ramoth-gilead.', scriptureRef: '1 Kings 16:29–2 Kings 9', bookIdx: 10, chapter: 18, verse: 21, mapJourneyId: 'elijah-prophet' },
        prophetsActive: 'Elijah · Elisha · Micaiah · Obadiah?',
    },
    {
        eraLabel: 'Athaliah & House of Jehu',
        approxPeriod: '841–790 BC',
        judah: { name: '7. Queen Athaliah (Usurper) · 8. Joash · 9. Amaziah', kingdom: 'Judah', dynasty: 'Davidic (Boy-King Joash age 7!)', reignDates: '841–835 · 835–796 · 796–767 BC', yearsReigned: '6 · 40 · 29 yrs', moralVerdict: 'Mixed', prophets: ['Jehoiada', 'Zechariah', 'Joel'], highlight: 'Jehoiada hides baby Joash 6 yrs in Temple to preserve Messiah’s line; Joash repairs the Temple.', scriptureRef: '2 Kings 11–14', bookIdx: 11, chapter: 11, verse: 12 },
        israel: { name: '10. Jehu · 11. Jehoahaz · 12. Jehoash', kingdom: 'Israel', dynasty: 'Dynasty 5 (House of Jehu)', reignDates: '841–814 · 814–798 · 798–782 BC', yearsReigned: '28 · 17 · 16 yrs', moralVerdict: 'Evil', prophets: ['Elisha', 'Jonah'], highlight: 'Jehu wipes out Baal & Ahab’s house (depicted kneeling on Black Obelisk of Shalmaneser III!).', scriptureRef: '2 Kings 9–13', bookIdx: 11, chapter: 10, verse: 28 },
        prophetsActive: 'Elisha · Joel · Jonah',
    },
    {
        eraLabel: '8th-Century Golden Boom & Prophetic Warning',
        approxPeriod: '790–735 BC',
        judah: { name: '10. Uzziah (Azariah) · 11. Jotham', kingdom: 'Judah', dynasty: 'Davidic', reignDates: '792–740 · 750–732 BC', yearsReigned: '52 · 16 yrs', moralVerdict: 'Good', prophets: ['Isaiah (Isa 6:1!)', 'Micah'], highlight: '52 years of prosperity & military innovation until Uzziah’s pride; Isaiah’s throne vision year Uzziah died.', scriptureRef: '2 Chronicles 26–27; Isaiah 6:1', bookIdx: 22, chapter: 6, verse: 1 },
        israel: { name: '13. Jeroboam II · 14. Zechariah · 15. Shallum · 16. Menahem · 17. Pekahiah', kingdom: 'Israel', dynasty: 'Dynasties 5, 6 & 7', reignDates: '793–753 · 753–740 BC', yearsReigned: '41 · 6m · 1m · 10 · 2 yrs', moralVerdict: 'Evil', prophets: ['Jonah', 'Amos', 'Hosea'], highlight: 'Peak northern wealth masks deep injustice; Amos & Hosea warn Assyria is coming.', scriptureRef: '2 Kings 14:23–15:26', bookIdx: 11, chapter: 14, verse: 25, mapJourneyId: 'jonah-nineveh' },
        prophetsActive: 'Jonah · Amos · Hosea · Isaiah · Micah',
    },
    {
        eraLabel: 'Fall of Samaria (722 BC) & Hezekiah’s Miracle',
        approxPeriod: '735–686 BC',
        judah: { name: '12. Ahaz · 13. Hezekiah', kingdom: 'Judah', dynasty: 'Davidic', reignDates: '735–715 · 715–686 BC', yearsReigned: '16 · 29 yrs', moralVerdict: 'Mixed', prophets: ['Isaiah', 'Micah'], highlight: 'Ahaz receives Immanuel sign (Isa 7:14); Hezekiah digs Siloam Tunnel, prays with Isaiah, and God spares Jerusalem from Sennacherib (701 BC)!', scriptureRef: '2 Kings 18–20; Isaiah 36–39', bookIdx: 11, chapter: 19, verse: 15, mapBattleId: 'sennacherib-lachish-jerusalem' },
        israel: { name: '18. Pekah · 19. Hoshea (FINAL KING)', kingdom: 'Israel', dynasty: 'Dynasties 8 & 9', reignDates: '740–732 · 732–722 BC', yearsReigned: '20 · 9 yrs', moralVerdict: 'Evil', prophets: ['Hosea', 'Oded'], highlight: 'Samaria falls to Shalmaneser V & Sargon II in 722 BC — Northern Kingdom ends after 208 yrs.', scriptureRef: '2 Kings 17:1–23', bookIdx: 11, chapter: 17, verse: 6, mapBattleId: 'fall-samaria-722' },
        prophetsActive: 'Isaiah · Micah · Hosea',
    },
    {
        eraLabel: 'Darkest Apostasy & Josiah’s Great Revival',
        approxPeriod: '686–609 BC',
        judah: { name: '14. Manasseh · 15. Amon · 16. Josiah (Age 8!)', kingdom: 'Judah', dynasty: 'Davidic', reignDates: '697–642 · 642–640 · 640–609 BC', yearsReigned: '55 · 2 · 31 yrs', moralVerdict: 'Mixed', prophets: ['Nahum', 'Zephaniah', 'Jeremiah', 'Huldah'], highlight: 'Manasseh’s 55-yr wicked reign (repented in Assyrian chains at Babylon, 2 Chr 33); boy-king Josiah rediscovers Torah (622 BC) & leads unmatched Passover before falling at Megiddo.', scriptureRef: '2 Kings 21–23; 2 Chr 33–35', bookIdx: 11, chapter: 22, verse: 8, mapBattleId: 'megiddo-josiah-609' },
        israel: null,
        prophetsActive: 'Nahum · Zephaniah · Huldah · Jeremiah · Habakkuk',
    },
    {
        eraLabel: 'Final 4 Kings & Babylonian Exile (586 BC)',
        approxPeriod: '609–586 BC',
        judah: { name: '17. Jehoahaz · 18. Jehoiakim · 19. Jehoiachin · 20. Zedekiah', kingdom: 'Judah', dynasty: 'Davidic (Exile & Promise)', reignDates: '609 · 609–598 · 598 · 597–586 BC', yearsReigned: '3m · 11y · 3m · 11y', moralVerdict: 'Evil', prophets: ['Jeremiah', 'Habakkuk', 'Daniel', 'Ezekiel'], highlight: 'Deportations in 605 (Daniel), 597 (Ezekiel & Jehoiachin), and 586 BC (Temple burned); Jehoiachin later released in Babylon keeping David’s royal line alive (2 Kgs 25:27)!', scriptureRef: '2 Kings 24–25; Jeremiah 52', bookIdx: 11, chapter: 25, verse: 27, mapBattleId: 'fall-jerusalem-586' },
        israel: null,
        prophetsActive: 'Jeremiah · Habakkuk · Daniel · Ezekiel · Obadiah',
    },
];
