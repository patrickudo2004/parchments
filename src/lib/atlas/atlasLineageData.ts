/**
 * atlasLineageData — Complete Biblical Genealogies (with Ages), Lifespan Overlap Data,
 * Priesthood Succession, 12 Judges, Synchronized Kings of Judah (20) & Israel (19 / 9 Dynasties)
 * with Contemporary Prophets, Dual Messianic Lines (Matt 1 vs Luke 3), and NT Herodian Dynasty.
 *
 * Scholarly Sources & Attribution:
 *  - Primary text: Masoretic Hebrew & Greek NT Scriptures (with MT vs LXX Genesis chronology noted transparently).
 *  - Cross-checked against open-licensed Theographic Bible Metadata (CC BY-SA 4.0) & Edwin Thiele's
 *    Mysterious Numbers of the Hebrew Kings for divided-kingdom co-regencies.
 */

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
    name: string;
    role: string;
    ageOrSpan?: string;
    parentOrLink?: string;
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
    name: string;
    kingdom: 'United' | 'Judah' | 'Israel';
    dynasty: string;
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
    { id: 'joseph', name: 'Joseph', era: 'Patriarchs (Gen 12–50)', birthAM: 2199, ageAtSon: 34, lifespan: 110, deathAM: 2309, specialNote: 'Sold at 17; Vizier at 30; lived to 110 (the ideal Egyptian blessed lifespan!).', scriptureRef: 'Genesis 50:26', bookIdx: 0, chapter: 50, verse: 26 },
];

/**
 * All Major Biblical Genealogies & Dynastic Lines (Genesis to NT!)
 */
export const BIBLICAL_LINEAGE_TREES: LineageTreeDef[] = [
    {
        id: 'line-of-cain',
        title: 'Line of Cain (Origins of Cities, Music & Metallurgy)',
        category: 'Primeval & Patriarchs',
        subtitle: 'Seven generations from Adam through Cain — technical brilliance alongside escalating violence.',
        scriptureSpan: 'Genesis 4:17–24',
        scholarlyNote: 'Notice the dramatic contrast between the 7th from Adam in Seth’s line (Enoch, who walked with God) and the 7th in Cain’s line (Lamech, who boasted of 77-fold vengeance).',
        members: [
            { name: 'Cain', role: 'Firstborn of Adam & Eve', parentOrLink: 'Adam → Cain', note: 'Built the first city, named Enoch after his son.', scriptureRef: 'Genesis 4:17', bookIdx: 0, chapter: 4, verse: 17 },
            { name: 'Enoch → Irad → Mehujael → Methushael', role: 'Generations 3–6', parentOrLink: 'Cain → Methushael', note: 'Bridge generations in the land of Nod east of Eden.', scriptureRef: 'Genesis 4:18', bookIdx: 0, chapter: 4, verse: 18 },
            { name: 'Lamech (Cainite)', role: '7th from Adam (First Polygamist)', parentOrLink: 'Wives: Adah & Zillah', note: 'Composed the "Song of the Sword" boasting 77-fold vengeance.', scriptureRef: 'Genesis 4:19–24', bookIdx: 0, chapter: 4, verse: 23 },
            { name: 'Jabal', role: 'Father of Nomadic Herdsmen', parentOrLink: 'Son of Lamech & Adah', note: 'Pioneered tent-dwelling and livestock husbandry.', scriptureRef: 'Genesis 4:20', bookIdx: 0, chapter: 4, verse: 20, highlight: true },
            { name: 'Jubal', role: 'Father of Musicians', parentOrLink: 'Son of Lamech & Adah', note: 'Father of all who play the lyre (kinnor) and pipe.', scriptureRef: 'Genesis 4:21', bookIdx: 0, chapter: 4, verse: 21, highlight: true },
            { name: 'Tubal-cain & Naamah', role: 'Master Forger of Bronze & Iron', parentOrLink: 'Children of Lamech & Zillah', note: 'Pioneered bronze and iron tool/weapon smithing; sister Naamah specifically named.', scriptureRef: 'Genesis 4:22', bookIdx: 0, chapter: 4, verse: 22, highlight: true },
        ],
    },
    {
        id: 'table-of-nations',
        title: 'Table of Nations — Japheth, Ham & Shem (70 Peoples)',
        category: 'Primeval & Patriarchs',
        subtitle: 'Post-Flood dispersion of Noah’s three sons across Europe, Africa, Arabia, and the Near East.',
        scriptureSpan: 'Genesis 10:1–32; 1 Chronicles 1:4–23',
        scholarlyNote: 'Totals exactly 70 nations in the Masoretic text — echoed in Israel’s 70 elders (Num 11) and Jesus sending out the 70/72 disciples (Luke 10).',
        members: [
            { name: 'Japheth (14 Nations)', role: 'Northern & Mediterranean Coastlands', parentOrLink: 'Gomer, Magog, Madai, Javan, Tubal, Meshech, Tiras', note: 'Ancestors of Medes (Madai), Ionian Greeks (Javan), Anatolians, and maritime coastlands.', scriptureRef: 'Genesis 10:2–5', bookIdx: 0, chapter: 10, verse: 2 },
            { name: 'Ham (30 Nations)', role: 'Africa, Egypt, Canaan & Early Mesopotamia', parentOrLink: 'Cush, Mizraim (Egypt), Put, Canaan', note: 'Includes Nimrod ("mighty hunter before the LORD", founder of Babel & Nineveh), Philistines, and Canaanite tribes.', scriptureRef: 'Genesis 10:6–20', bookIdx: 0, chapter: 10, verse: 6, highlight: true },
            { name: 'Shem (26 Nations)', role: 'Semitic Peoples & Covenant Line', parentOrLink: 'Elam, Asshur, Arpachshad, Lud, Aram', note: 'Ancestors of Hebrews (via Eber), Arameans, Assyrians, and Arabian tribes (Joktan).', scriptureRef: 'Genesis 10:21–31', bookIdx: 0, chapter: 10, verse: 21, highlight: true },
        ],
    },
    {
        id: 'ishmael-keturah-esau',
        title: 'Ishmael’s 12 Princes, Keturah (Midian) & Esau (Edom)',
        category: 'Primeval & Patriarchs',
        subtitle: 'Non-Israelite Abrahamic cousin nations woven throughout biblical history.',
        scriptureSpan: 'Genesis 25:1–18; 36:1–43',
        scholarlyNote: 'Scripture faithfully records God’s temporal blessings to Ishmael (12 princes, lived 137 years) and Esau (chiefs & kings of Edom before Israel had a king).',
        members: [
            { name: 'Ishmael (12 Princes)', role: 'Son of Abraham & Hagar', ageOrSpan: 'Lived 137 yrs', parentOrLink: 'Nebaioth, Kedar, Adbeel, Mibsam, Mishma, Dumah, Massa, Hadad, Tema, Jetur, Naphish, Kedemah', note: 'Fulfilled God’s promise in Gen 17:20; settled from Havilah to Shur; joined Isaac to bury Abraham.', scriptureRef: 'Genesis 25:12–18', bookIdx: 0, chapter: 25, verse: 17, highlight: true },
            { name: 'Sons of Keturah (incl. Midian)', role: 'Abraham’s Later Sons', parentOrLink: 'Zimran, Jokshan, Medan, Midian, Ishbak, Shuah', note: 'Midian became the people of Moses’ father-in-law Jethro (Reuel); Shuah linked to Job’s friend Bildad.', scriptureRef: 'Genesis 25:1–6', bookIdx: 0, chapter: 25, verse: 2 },
            { name: 'Esau (Edom) & Kings of Seir', role: 'Twin Brother of Jacob', parentOrLink: 'Eliphaz (→ Teman, Amalek), Reuel, Jeush, Jalam, Korah', note: 'Established 8 kings in Edom before any king reigned in Israel; later Herod the Great hailed from Idumea (Edom)!', scriptureRef: 'Genesis 36:1–39', bookIdx: 0, chapter: 36, verse: 31 },
        ],
    },
    {
        id: 'twelve-tribes-mothers',
        title: 'The 12 Tribes of Israel (Organized by Four Mothers)',
        category: 'Tribes & Priesthood',
        subtitle: 'Jacob’s 12 sons and daughter Dinah — showing birth order, mother, and prophetic destiny.',
        scriptureSpan: 'Genesis 29:31–30:24; 35:16–26; 49',
        scholarlyNote: 'Joseph received the double-portion birthright through his two sons Ephraim & Manasseh, while Levi received no land inheritance because "the LORD is their inheritance."',
        members: [
            { name: 'Leah’s 6 Sons + Dinah', role: 'Reuben (1), Simeon (2), Levi (3), Judah (4), Issachar (9), Zebulun (10), Dinah', parentOrLink: 'Jacob × Leah', note: 'Leah bore BOTH the Priestly tribe (Levi) AND the Royal Messianic tribe (Judah)!', scriptureRef: 'Genesis 29:32–35; 30:17–21', bookIdx: 0, chapter: 29, verse: 35, highlight: true },
            { name: 'Bilhah’s 2 Sons', role: 'Dan (5), Naphtali (6)', parentOrLink: 'Jacob × Bilhah (Rachel’s maid)', note: 'Dan produced Samson; Naphtali produced Barak and Galilee’s northern shore.', scriptureRef: 'Genesis 30:5–8', bookIdx: 0, chapter: 30, verse: 6 },
            { name: 'Zilpah’s 2 Sons', role: 'Gad (7), Asher (8)', parentOrLink: 'Jacob × Zilpah (Leah’s maid)', note: 'Gad settled Gilead east of Jordan; Prophetess Anna in Luke 2:36 belonged to Asher!', scriptureRef: 'Genesis 30:10–13', bookIdx: 0, chapter: 30, verse: 11 },
            { name: 'Rachel’s 2 Sons', role: 'Joseph (11 → Ephraim & Manasseh), Benjamin (12)', parentOrLink: 'Jacob × Rachel', note: 'Joseph saved Israel in Egypt (lived 110); Benjamin produced Ehud, King Saul, Esther, and Apostle Paul.', scriptureRef: 'Genesis 30:24; 35:18', bookIdx: 0, chapter: 35, verse: 18, highlight: true },
        ],
    },
    {
        id: 'priesthood-line',
        title: 'Levi & Aaronic High Priesthood → Order of Melchizedek',
        category: 'Tribes & Priesthood',
        subtitle: 'From Levi (137 yrs) and Aaron (123 yrs) through Zadok & Ezra to Jesus’ eternal priesthood.',
        scriptureSpan: 'Exodus 6:16–25; 1 Chronicles 6; Ezra 7; Hebrews 7',
        scholarlyNote: 'After Eli’s house fell under judgment (1 Sam 2:35), Solomon installed Zadok of Eleazar’s line — honored again in Ezekiel 44:15.',
        members: [
            { name: 'Levi → Kohath → Amram', role: 'Patriarchs of the Levites', ageOrSpan: 'Levi 137 · Kohath 133 · Amram 137', parentOrLink: 'Amram × Jochebed', note: 'Parents of Miriam, Aaron, and Moses (Moses lived 120 yrs — Deut 34:7).', scriptureRef: 'Exodus 6:16–20', bookIdx: 1, chapter: 6, verse: 20 },
            { name: 'Aaron (1st High Priest)', role: 'Anointed at Sinai', ageOrSpan: 'Lived 123 yrs (Num 33:39)', parentOrLink: 'Sons: Nadab, Abihu, Eleazar, Ithamar', note: 'Nadab & Abihu died offering unauthorized fire; Eleazar and Ithamar carried the priesthood.', scriptureRef: 'Numbers 33:39', bookIdx: 3, chapter: 33, verse: 39, highlight: true },
            { name: 'Eleazar → Phinehas', role: 'Covenant of Perpetual Priesthood', parentOrLink: 'Line of Eleazar', note: 'Phinehas’ zeal at Peor earned an everlasting covenant of peace (Num 25:13).', scriptureRef: 'Numbers 25:11–13', bookIdx: 3, chapter: 25, verse: 13 },
            { name: 'Eli → Ahimelech → Abiathar', role: 'Shiloh & Early Monarchy (Ithamar branch)', ageOrSpan: 'Eli lived 98 yrs (1 Sam 4:15)', parentOrLink: 'Line of Ithamar', note: 'Eli judged Israel 40 years; Abiathar served David faithfully before dismissal under Solomon.', scriptureRef: '1 Samuel 4:15–18', bookIdx: 8, chapter: 4, verse: 15 },
            { name: 'Zadok → Jehoiada → Hilkiah → Seraiah', role: 'First Temple High Priests (Solomon → Exile)', ageOrSpan: 'Jehoiada lived 130 yrs (2 Chr 24:15)', parentOrLink: 'Line of Eleazar', note: 'Jehoiada preserved boy-king Joash; Hilkiah rediscovered the Book of the Law under Josiah (622 BC).', scriptureRef: '1 Chronicles 6:8–15', bookIdx: 12, chapter: 6, verse: 14, highlight: true },
            { name: 'Joshua (Jeshua) & Ezra the Scribe', role: 'Second Temple Restoration', parentOrLink: 'Jehozadak → Joshua / Seraiah → Ezra', note: 'Joshua rebuilt the altar with Zerubbabel (Zech 3); Ezra taught Torah in Jerusalem (458 BC).', scriptureRef: 'Ezra 7:1–5; Zechariah 3:1', bookIdx: 14, chapter: 7, verse: 5 },
            { name: 'Annas & Caiaphas (NT Era)', role: 'Roman-Appointed High Priests', ageOrSpan: 'AD 6–36', parentOrLink: 'Father-in-law & Son-in-law', note: 'Presided over Jesus’ Sanhedrin trial — Caiaphas unwittingly prophesied Jesus would die for the nation.', scriptureRef: 'John 11:49–52; 18:13', bookIdx: 42, chapter: 11, verse: 51 },
            { name: 'Jesus Christ — Order of Melchizedek', role: 'Eternal Great High Priest (Tribe of Judah)', ageOrSpan: 'Forever (Heb 7:24)', parentOrLink: 'Psalm 110:4; Hebrews 7', note: 'By indestructible life rather than Levitical descent, Jesus entered heaven once for all as King-Priest.', scriptureRef: 'Hebrews 7:14–25', bookIdx: 57, chapter: 7, verse: 24, highlight: true },
        ],
    },
    {
        id: 'twelve-judges',
        title: 'Cycle of the 12 Judges + Eli & Samuel',
        category: 'Judges & Monarchy',
        subtitle: 'Over ~300+ years of Sin → Oppression → Cry → Deliverance → Rest across Israel’s tribes.',
        scriptureSpan: 'Judges 3–16; 1 Samuel 1–8',
        scholarlyNote: 'Many scholars recognize regional overlaps between northern, southern, and eastern judges rather than strictly sequential addition.',
        members: [
            { name: '1. Othniel (Judah)', role: '40 yrs rest · Oppressor: Cushan-rishathaim', parentOrLink: 'Caleb’s nephew/son-in-law', note: 'Model first judge empowered by the Spirit of the LORD.', scriptureRef: 'Judges 3:9–11', bookIdx: 6, chapter: 3, verse: 9 },
            { name: '2. Ehud (Benjamin) & 3. Shamgar', role: '80 yrs rest · Oppressor: Moab & Philistines', note: 'Left-handed deliverer Ehud slew King Eglon; Shamgar routed 600 Philistines with an oxgoad.', scriptureRef: 'Judges 3:15–31', bookIdx: 6, chapter: 3, verse: 15 },
            { name: '4. Deborah (Ephraim) & Barak (Naphtali)', role: '40 yrs rest · Oppressor: Jabin & Sisera', note: 'Prophetess-judge led victory at Mount Tabor & Wadi Kishon; Jael struck Sisera.', scriptureRef: 'Judges 4:4–5:31', bookIdx: 6, chapter: 4, verse: 4, highlight: true },
            { name: '5. Gideon (Manasseh)', role: '40 yrs rest · Oppressor: Midianites', note: '300 men with torches, jars, and trumpets routed 135,000; refused kingship ("The LORD will rule over you").', scriptureRef: 'Judges 6–8', bookIdx: 6, chapter: 7, verse: 7, highlight: true },
            { name: '6. Tola (23 yrs) & 7. Jair (22 yrs)', role: 'Issachar & Gilead', note: 'Minor judges maintaining stability after Abimelech’s disastrous coup.', scriptureRef: 'Judges 10:1–5', bookIdx: 6, chapter: 10, verse: 1 },
            { name: '8. Jephthah (Gilead / Manasseh)', role: '6 yrs · Oppressor: Ammonites', note: 'Mighty outcast recalled to deliver Israel; made a tragic rash vow.', scriptureRef: 'Judges 11–12', bookIdx: 6, chapter: 11, verse: 30 },
            { name: '9. Ibzan (7) · 10. Elon (10) · 11. Abdon (8)', role: 'Bethlehem, Zebulun & Ephraim', note: 'Three civil judges preserving order across northern and central tribes.', scriptureRef: 'Judges 12:8–15', bookIdx: 6, chapter: 12, verse: 8 },
            { name: '12. Samson (Dan)', role: '20 yrs · Oppressor: Philistines', note: 'Nazirite from the womb of unmatched strength; brought down Dagon’s temple in Gaza.', scriptureRef: 'Judges 13–16', bookIdx: 6, chapter: 16, verse: 28, highlight: true },
            { name: 'Samuel (Final Judge & First Major Prophet)', role: 'Bridge to Monarchy', parentOrLink: 'Elkanah & Hannah', note: 'Called as a boy at Shiloh; anointed both King Saul and King David.', scriptureRef: '1 Samuel 3:19–21; 7:15', bookIdx: 8, chapter: 7, verse: 15, highlight: true },
        ],
    },
    {
        id: 'saul-benjamin',
        title: 'House of Saul & Benjamite Legacy (Esther & Paul)',
        category: 'Judges & Monarchy',
        subtitle: 'From Israel’s first king through loyal Jonathan & Mephibosheth to Queen Esther and Apostle Paul.',
        scriptureSpan: '1 Samuel 9; 2 Samuel 9; Esther 2:5; Philippians 3:5',
        scholarlyNote: 'Esther 2:5 explicitly traces Mordecai back to Kish of Benjamin — the same clan as King Saul (reversing Saul’s failure with Agag the Amalekite against Haman the Agagite!).',
        members: [
            { name: 'Kish → King Saul', role: 'First King of Israel (40 yrs — Acts 13:21)', parentOrLink: 'Tribe of Benjamin', note: 'Tallest man in Israel; victorious early reign marred by disobedience and jealousy of David.', scriptureRef: '1 Samuel 9:1–2', bookIdx: 8, chapter: 9, verse: 2 },
            { name: 'Jonathan & Michal', role: 'Prince & Princess of Israel', parentOrLink: 'Children of Saul', note: 'Jonathan made a selfless covenant of friendship with David, surrendering his royal robe and sword.', scriptureRef: '1 Samuel 18:1–4', bookIdx: 8, chapter: 18, verse: 4, highlight: true },
            { name: 'Mephibosheth', role: 'Son of Jonathan', note: 'Crippled at age 5 when Saul & Jonathan fell; welcomed forever at King David’s table in grace.', scriptureRef: '2 Samuel 9:6–13', bookIdx: 9, chapter: 9, verse: 7 },
            { name: 'Mordecai & Queen Esther', role: 'Benjamite Deliverers in Persia', parentOrLink: 'Line of Kish / Shimei', note: 'Defeated Haman the Agagite (~473 BC), instituting the Feast of Purim.', scriptureRef: 'Esther 2:5–7', bookIdx: 16, chapter: 2, verse: 5, highlight: true },
            { name: 'Saul / Apostle Paul of Tarsus', role: '"Of the tribe of Benjamin"', note: 'Named after Israel’s first Benjamite king; transformed into the apostle to the Gentiles.', scriptureRef: 'Philippians 3:5; Romans 11:1', bookIdx: 49, chapter: 3, verse: 5, highlight: true },
        ],
    },
    {
        id: 'messianic-dual-lines',
        title: 'Dual Messianic Genealogies: Matthew 1 vs. Luke 3',
        category: 'Messiah & NT Families',
        subtitle: 'Side-by-side comparison of Jesus’ Royal Legal Line (Matthew) & Biological Descent back to Adam (Luke).',
        scriptureSpan: 'Matthew 1:1–17; Luke 3:23–38',
        scholarlyNote: 'The historic Christian reconciliation holds that Matthew traces Joseph’s royal Davidic legal right to the throne (via Solomon), while Luke traces Mary’s biological Davidic descent (via David’s son Nathan, with Joseph as Heli’s son-in-law) all the way back to Adam — Savior of all humanity.',
        members: [
            { name: 'Abraham → Isaac → Jacob → Judah', role: 'Shared Covenant Foundation', note: 'Both Matthew & Luke converge identically from Abraham to King David.', scriptureRef: 'Matthew 1:2; Luke 3:34', bookIdx: 39, chapter: 1, verse: 2 },
            { name: 'Five Named Women in Matthew 1', role: 'Tamar · Rahab · Ruth · Bathsheba · Mary', note: 'Remarkably includes outsiders and broken stories — displaying sovereign grace in Messiah’s family tree!', scriptureRef: 'Matthew 1:3–16', bookIdx: 39, chapter: 1, verse: 5, highlight: true },
            { name: 'David → Solomon → Kings of Judah (Matthew 1)', role: 'Royal Legal Throne Line (3 × 14 Generations)', parentOrLink: 'Via Solomon → Jeconiah → Zerubbabel → Jacob → Joseph', note: 'Establishes Jesus’ legal Messianic title as "Son of David" while bypassing Jeconiah’s bloodline curse (Jer 22:30) through the Virgin Birth!', scriptureRef: 'Matthew 1:6–16', bookIdx: 39, chapter: 1, verse: 16, highlight: true },
            { name: 'David → Nathan → Heli → Mary → Jesus (Luke 3)', role: 'Biological Line Back to Adam (77 Names)', parentOrLink: 'Via Nathan → Shealtiel/Zerubbabel → Heli → Mary', note: 'Traces backward from Jesus’ baptism to "Adam, the son of God" — proclaiming a universal Savior.', scriptureRef: 'Luke 3:23–38', bookIdx: 41, chapter: 3, verse: 31, highlight: true },
        ],
    },
    {
        id: 'herodian-dynasty',
        title: 'NT Herodian Dynasty — All 5 Herods Clarified',
        category: 'Messiah & NT Families',
        subtitle: 'Never confuse the Herods of the Gospels and Acts again — every Herod mapped to his exact NT role.',
        scriptureSpan: 'Matthew 2; Luke 3, 23; Acts 12, 25–26',
        scholarlyNote: 'Idumean (Edomite) client dynasty appointed by Rome. Knowing which Herod is which instantly unlocks the political timeline of the entire New Testament.',
        members: [
            { name: '1. Herod the Great', role: 'King of Judaea (37–4 BC)', ageOrSpan: 'Died 4 BC', note: 'Rebuilt the Second Temple; met the Magi and ordered the Massacre of Bethlehem’s infants.', scriptureRef: 'Matthew 2:1–19', bookIdx: 39, chapter: 2, verse: 1, highlight: true },
            { name: '2. Herod Archelaus', role: 'Ethnarch of Judaea & Samaria (4 BC–AD 6)', parentOrLink: 'Son of Herod the Great', note: 'So brutal that Joseph bypassed Judaea on returning from Egypt and settled in Nazareth.', scriptureRef: 'Matthew 2:22', bookIdx: 39, chapter: 2, verse: 22 },
            { name: '3. Herod Antipas', role: 'Tetrarch of Galilee & Perea (4 BC–AD 39)', parentOrLink: 'Son of Herod the Great · Married Herodias', note: 'Called "that fox" by Jesus; beheaded John the Baptist and mocked Jesus during His trial.', scriptureRef: 'Mark 6:14–29; Luke 23:7–12', bookIdx: 41, chapter: 23, verse: 7, highlight: true },
            { name: '4. Herod Agrippa I', role: 'King of Judaea (AD 41–44)', parentOrLink: 'Grandson of Herod the Great', note: 'Executed Apostle James, imprisoned Peter, accepted divine praise in Caesarea and died suddenly.', scriptureRef: 'Acts 12:1–23', bookIdx: 43, chapter: 12, verse: 21 },
            { name: '5. Herod Agrippa II (with Bernice & Drusilla)', role: 'Last Herodian King (AD 50–93)', parentOrLink: 'Great-grandson of Herod the Great', note: 'Heard Paul’s eloquent defense at Caesarea; sister Drusilla married Governor Felix.', scriptureRef: 'Acts 25:13–26:32', bookIdx: 43, chapter: 26, verse: 28, highlight: true },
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
            { name: 'Zechariah & Elizabeth → John the Baptist', role: 'Priestly Lineage (Division of Abijah & Daughters of Aaron)', note: 'Elizabeth was Mary’s kinswoman; John leaped in the womb at Mary’s greeting.', scriptureRef: 'Luke 1:5–41', bookIdx: 41, chapter: 1, verse: 5 },
            { name: 'Mary & Joseph → Jesus + James, Joses, Judas (Jude), Simon', role: 'Holy Family of Nazareth', note: 'James became pillar of the Jerusalem church (Epistle of James); Jude authored the Epistle of Jude.', scriptureRef: 'Mark 6:3; Galatians 1:19', bookIdx: 40, chapter: 6, verse: 3, highlight: true },
            { name: 'Jonah (John) → Simon Peter & Andrew', role: 'Fishermen of Bethsaida / Capernaum', note: 'Andrew brought his brother Simon straight to Jesus ("We have found the Messiah!").', scriptureRef: 'John 1:40–42', bookIdx: 42, chapter: 1, verse: 41 },
            { name: 'Zebedee & Salome → James & John', role: 'Sons of Thunder (Boanerges)', note: 'Business partners with Peter; James was first apostolic martyr (AD 44); John lived to write Revelation.', scriptureRef: 'Mark 1:19–20; 15:40', bookIdx: 40, chapter: 1, verse: 19 },
            { name: 'Lois (Grandmother) → Eunice (Mother) → Timothy', role: 'Three Generations of Faith in Lystra', note: 'Praised by Paul for sincere faith passed down through Scripture from infancy.', scriptureRef: '2 Timothy 1:5; 3:15', bookIdx: 54, chapter: 1, verse: 5, highlight: true },
        ],
    },
];

/**
 * Synchronized Dual-Track Board: United Kingdom → 20 Kings of Judah (1 Dynasty) & 19 Kings of Israel (9 Dynasties)
 * with Contemporary Prophets aligned side-by-side!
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
        israel: { name: '3. Baasha · 4. Elah · 5. Zimri (7 days) · 6. Omri', kingdom: 'Israel', dynasty: 'Dynasties 2, 3 & 4 (Omride)', reignDates: '908–874 BC', yearsReigned: '24 · 2 · 7d · 12 yrs', moralVerdict: 'Evil', prophets: ['Jehu son of Hanani'], highlight: 'Three violent coups in 25 years; Omri builds new capital Samaria.', scriptureRef: '1 Kings 15:33–16:28', bookIdx: 10, chapter: 16, verse: 24 },
        prophetsActive: 'Azariah · Hanani · Jehu',
    },
    {
        eraLabel: 'Era of Elijah & Elisha',
        approxPeriod: '874–841 BC',
        judah: { name: '4. Jehoshaphat · 5. Jehoram · 6. Ahaziah', kingdom: 'Judah', dynasty: 'Davidic', reignDates: '872–848 · 848–841 BC', yearsReigned: '25 · 8 · 1 yrs', moralVerdict: 'Good', prophets: ['Jahaziel', 'Eliezer'], highlight: 'Jehoshaphat won Valley of Beracah via praise choir, but allied by marriage to Ahab’s daughter Athaliah.', scriptureRef: '2 Chronicles 17–22', bookIdx: 13, chapter: 20, verse: 21, mapBattleId: 'valley-beracah' },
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
        judah: { name: '10. Uzziah (Azariah) · 11. Jotham', kingdom: 'Judah', dynasty: 'Davidic', reignDates: '792–740 · 750–732 BC', yearsReigned: '52 · 16 yrs', moralVerdict: 'Good', prophets: ['Isaiah (Isa 6:1!)', 'Micah'], highlight: '52 years of prosperity & military innovation until Uzziah’s pride in burning incense; Isaiah’s throne vision year Uzziah died.', scriptureRef: '2 Chronicles 26–27; Isaiah 6:1', bookIdx: 22, chapter: 6, verse: 1 },
        israel: { name: '13. Jeroboam II · 14. Zechariah · 15. Shallum · 16. Menahem · 17. Pekahiah', kingdom: 'Israel', dynasty: 'Dynasties 5, 6 & 7', reignDates: '793–753 · 753–740 BC', yearsReigned: '41 · 6m · 1m · 10 · 2 yrs', moralVerdict: 'Evil', prophets: ['Jonah', 'Amos', 'Hosea'], highlight: 'Peak northern wealth masks deep injustice; Amos & Hosea warn Assyria is coming.', scriptureRef: '2 Kings 14:23–15:26', bookIdx: 29, chapter: 5, verse: 24, mapJourneyId: 'jonah-nineveh' },
        prophetsActive: 'Jonah · Amos · Hosea · Isaiah · Micah',
    },
    {
        eraLabel: 'Fall of Samaria (722 BC) & Hezekiah’s Miracle',
        approxPeriod: '735–686 BC',
        judah: { name: '12. Ahaz · 13. Hezekiah', kingdom: 'Judah', dynasty: 'Davidic', reignDates: '735–715 · 715–686 BC', yearsReigned: '16 · 29 yrs', moralVerdict: 'Good', prophets: ['Isaiah', 'Micah'], highlight: 'Ahaz receives Immanuel sign (Isa 7:14); Hezekiah digs Siloam Tunnel, prays with Isaiah, and God spares Jerusalem from Sennacherib (701 BC)!', scriptureRef: '2 Kings 18–20; Isaiah 36–39', bookIdx: 11, chapter: 19, verse: 15, mapBattleId: 'sennacherib-lachish-jerusalem' },
        israel: { name: '18. Pekah · 19. Hoshea (FINAL KING)', kingdom: 'Israel', dynasty: 'Dynasties 8 & 9', reignDates: '740–732 · 732–722 BC', yearsReigned: '20 · 9 yrs', moralVerdict: 'Evil', prophets: ['Hosea', 'Oded'], highlight: 'Samaria falls to Shalmaneser V & Sargon II in 722 BC — Northern Kingdom ends after 208 yrs.', scriptureRef: '2 Kings 17:1–23', bookIdx: 11, chapter: 17, verse: 6, mapBattleId: 'fall-samaria-722' },
        prophetsActive: 'Isaiah · Micah · Hosea',
    },
    {
        eraLabel: 'Darkest Apostasy & Josiah’s Great Revival',
        approxPeriod: '686–609 BC',
        judah: { name: '14. Manasseh · 15. Amon · 16. Josiah (Age 8!)', kingdom: 'Judah', dynasty: 'Davidic', reignDates: '697–642 · 642–640 · 640–609 BC', yearsReigned: '55 · 2 · 31 yrs', moralVerdict: 'Good', prophets: ['Nahum', 'Zephaniah', 'Jeremiah', 'Huldah'], highlight: 'Manasseh’s 55-yr wicked reign (repented in exile, 2 Chr 33); boy-king Josiah rediscovers Torah (622 BC) & leads unmatched Passover before falling at Megiddo.', scriptureRef: '2 Kings 21–23; 2 Chr 33–35', bookIdx: 11, chapter: 22, verse: 8, mapBattleId: 'megiddo-josiah-609' },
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
