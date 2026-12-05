/**
 * Canonical metadata, literary color palette (Dark Cosmic Astrolabe & Light Illuminated Manuscript),
 * Hebrew Tanakh / Chronological ordering, and curated historical Wikimedia topics for all 66 Bible books.
 */

export type CanonOrder = 'christian' | 'tanakh' | 'chronological';
export type AtlasGenreId =
    | 'law'
    | 'history'
    | 'poetry'
    | 'major_prophets'
    | 'minor_prophets'
    | 'gospels'
    | 'acts'
    | 'pauline'
    | 'general_rev';

export type TanakhSectionId = 'torah' | 'neviim' | 'ketuvim' | 'nt';

export interface AtlasBookMeta {
    idx: number;
    name: string;
    shortName: string;
    slug: string;
    chapters: number;
    chapterOffset: number;
    testament: 'OT' | 'NT';
    genre: AtlasGenreId;
    tanakhSection: TanakhSectionId;
    /** 1-based position in traditional Hebrew Tanakh order (1..39 for OT, 40..66 for NT) */
    tanakhOrder: number;
    /** 1-based position in approximate historical / chronological era order */
    chronologicalOrder: number;
    chronologicalEra: string;
    author: string;
    dateRange: string;
    keyTheme: string;
    summary: string;
    /** Verified Wikipedia page titles for opt-in historical context (maps, manuscripts, archaeology, art) */
    wikiTopics: string[];
}

export interface GenrePalette {
    id: AtlasGenreId;
    label: string;
    tanakhLabel?: string;
    dark: string;
    darkGlow: string;
    light: string;
    lightSoft: string;
}

export const GENRE_PALETTES: Record<AtlasGenreId, GenrePalette> = {
    law: {
        id: 'law',
        label: 'Law (Torah)',
        dark: '#f5b841',
        darkGlow: '#ffd77a',
        light: '#b47814',
        lightSoft: '#f5e6c8',
    },
    history: {
        id: 'history',
        label: 'History',
        dark: '#e07a5f',
        darkGlow: '#f6a289',
        light: '#b34c32',
        lightSoft: '#f5ddd6',
    },
    poetry: {
        id: 'poetry',
        label: 'Poetry & Wisdom',
        dark: '#34d399',
        darkGlow: '#6ee7b7',
        light: '#147a57',
        lightSoft: '#d3f2e6',
    },
    major_prophets: {
        id: 'major_prophets',
        label: 'Major Prophets',
        dark: '#818cf8',
        darkGlow: '#a5b4fc',
        light: '#434bb0',
        lightSoft: '#dfe2fa',
    },
    minor_prophets: {
        id: 'minor_prophets',
        label: 'Minor Prophets',
        dark: '#c084fc',
        darkGlow: '#d8b4fe',
        light: '#7b3fb3',
        lightSoft: '#eedffa',
    },
    gospels: {
        id: 'gospels',
        label: 'Gospels',
        dark: '#fb7185',
        darkGlow: '#fda4af',
        light: '#be1e3c',
        lightSoft: '#fadce2',
    },
    acts: {
        id: 'acts',
        label: 'Acts',
        dark: '#2dd4bf',
        darkGlow: '#5eead4',
        light: '#0e7c71',
        lightSoft: '#d1f3ef',
    },
    pauline: {
        id: 'pauline',
        label: 'Pauline Epistles',
        dark: '#38bdf8',
        darkGlow: '#7dd3fc',
        light: '#0d6ea6',
        lightSoft: '#d5eefb',
    },
    general_rev: {
        id: 'general_rev',
        label: 'General Epistles & Revelation',
        dark: '#f472b6',
        darkGlow: '#f9a8d4',
        light: '#a82268',
        lightSoft: '#f9dbe9',
    },
};

export const TANAKH_SECTION_META: Record<TanakhSectionId, { label: string; hebrew: string; subtitle: string; dark: string; light: string }> = {
    torah: {
        label: 'Torah (The Law)',
        hebrew: 'תּוֹרָה',
        subtitle: 'Five Books of Moses — Creation, Covenant, Deliverance & Law',
        dark: '#f5b841',
        light: '#b47814',
    },
    neviim: {
        label: "Nevi'im (The Prophets)",
        hebrew: 'נְבִיאִים',
        subtitle: 'Former Prophets (Joshua–Kings) & Latter Prophets (Isaiah–Malachi)',
        dark: '#818cf8',
        light: '#434bb0',
    },
    ketuvim: {
        label: 'Ketuvim (The Writings)',
        hebrew: 'כְּתוּבִים',
        subtitle: 'Psalms, Wisdom, Five Scrolls, Daniel, Ezra–Nehemiah & Chronicles',
        dark: '#34d399',
        light: '#147a57',
    },
    nt: {
        label: 'New Testament (Brit Chadashah)',
        hebrew: 'הַבְּרִית הַחֲדָשָׁה',
        subtitle: 'Gospels, Acts, Epistles & Revelation',
        dark: '#fb7185',
        light: '#be1e3c',
    },
};

const RAW_BOOKS: Omit<AtlasBookMeta, 'idx' | 'chapterOffset'>[] = [
    // --- TORAH / LAW (5) ---
    { name: 'Genesis', shortName: 'Gen', slug: 'genesis', chapters: 50, testament: 'OT', genre: 'law', tanakhSection: 'torah', tanakhOrder: 1, chronologicalOrder: 1, chronologicalEra: 'Patriarchs & Beginnings', author: 'Moses (traditional)', dateRange: 'c. 1445–1405 BC', keyTheme: 'Creation, Fall & Covenant Promise', summary: 'Origins of the cosmos, humanity, sin, and God’s covenant promise to Abraham, Isaac, Jacob, and Joseph.', wikiTopics: ['Book of Genesis', 'Dead Sea Scrolls', 'Ur'] },
    { name: 'Exodus', shortName: 'Exod', slug: 'exodus', chapters: 40, testament: 'OT', genre: 'law', tanakhSection: 'torah', tanakhOrder: 2, chronologicalOrder: 3, chronologicalEra: 'Exodus & Wilderness', author: 'Moses (traditional)', dateRange: 'c. 1445–1405 BC', keyTheme: 'Redemption, Sinai Covenant & Tabernacle', summary: 'Deliverance from Egypt, Passover, the Ten Commandments at Mount Sinai, and God dwelling in the Tabernacle.', wikiTopics: ['Mount Sinai', 'Tabernacle', 'Book of Exodus'] },
    { name: 'Leviticus', shortName: 'Lev', slug: 'leviticus', chapters: 27, testament: 'OT', genre: 'law', tanakhSection: 'torah', tanakhOrder: 3, chronologicalOrder: 4, chronologicalEra: 'Exodus & Wilderness', author: 'Moses (traditional)', dateRange: 'c. 1445–1405 BC', keyTheme: 'Holiness, Atonement & Worship', summary: 'Sacrificial atonement, priestly consecration, Day of Atonement, and holiness in daily community life.', wikiTopics: ['Book of Leviticus', 'Kohen', 'Yom Kippur'] },
    { name: 'Numbers', shortName: 'Num', slug: 'numbers', chapters: 36, testament: 'OT', genre: 'law', tanakhSection: 'torah', tanakhOrder: 4, chronologicalOrder: 5, chronologicalEra: 'Exodus & Wilderness', author: 'Moses (traditional)', dateRange: 'c. 1445–1405 BC', keyTheme: 'Wilderness Testing & Faithfulness', summary: 'Israel’s forty-year desert journey from Sinai to the plains of Moab, testing unbelief against God’s steadfast guidance.', wikiTopics: ['Book of Numbers', 'Ketef Hinnom scrolls', 'Sinai Peninsula'] },
    { name: 'Deuteronomy', shortName: 'Deut', slug: 'deuteronomy', chapters: 34, testament: 'OT', genre: 'law', tanakhSection: 'torah', tanakhOrder: 5, chronologicalOrder: 6, chronologicalEra: 'Exodus & Wilderness', author: 'Moses (traditional)', dateRange: 'c. 1406 BC', keyTheme: 'Covenant Renewal & Love for God', summary: 'Moses’ farewell addresses renewing the covenant, featuring the Shema (Deut 6:4–5) and blessings of obedience.', wikiTopics: ['Book of Deuteronomy', 'Mount Nebo', 'Shema Yisrael'] },

    // --- HISTORY (12) ---
    { name: 'Joshua', shortName: 'Josh', slug: 'joshua', chapters: 24, testament: 'OT', genre: 'history', tanakhSection: 'neviim', tanakhOrder: 6, chronologicalOrder: 7, chronologicalEra: 'Conquest & Judges', author: 'Joshua (traditional)', dateRange: 'c. 1400–1370 BC', keyTheme: 'Promised Land & Covenant Rest', summary: 'Crossing the Jordan, conquest and allotment of Canaan, and Israel’s covenant pledge at Shechem.', wikiTopics: ['Book of Joshua', 'Jericho', 'Jordan River'] },
    { name: 'Judges', shortName: 'Judg', slug: 'judges', chapters: 21, testament: 'OT', genre: 'history', tanakhSection: 'neviim', tanakhOrder: 7, chronologicalOrder: 8, chronologicalEra: 'Conquest & Judges', author: 'Samuel (traditional)', dateRange: 'c. 1050 BC', keyTheme: 'Cycles of Apostasy & Deliverance', summary: 'Israel’s repeated spirals into idolatry and rescue through Spirit-empowered judges like Deborah, Gideon, and Samson.', wikiTopics: ['Book of Judges', 'Megiddo', 'Tel Dan'] },
    { name: 'Ruth', shortName: 'Ruth', slug: 'ruth', chapters: 4, testament: 'OT', genre: 'history', tanakhSection: 'ketuvim', tanakhOrder: 30, chronologicalOrder: 9, chronologicalEra: 'Conquest & Judges', author: 'Samuel (traditional)', dateRange: 'c. 1010 BC', keyTheme: 'Kinsman-Redeemer & Steadfast Loyalty', summary: 'Chesed faithfulness between Naomi, Ruth, and Boaz in Bethlehem—establishing the lineage of King David.', wikiTopics: ['Book of Ruth', 'Bethlehem'] },
    { name: '1 Samuel', shortName: '1 Sam', slug: '1-samuel', chapters: 31, testament: 'OT', genre: 'history', tanakhSection: 'neviim', tanakhOrder: 8, chronologicalOrder: 10, chronologicalEra: 'United Monarchy', author: 'Samuel, Nathan, Gad', dateRange: 'c. 930 BC', keyTheme: 'Transition to Kingship & Anointed Heart', summary: 'Prophet Samuel, rise and fall of King Saul, and God’s anointing of young shepherd David.', wikiTopics: ['Books of Samuel', 'Shiloh (biblical city)', 'Valley of Elah'] },
    { name: '2 Samuel', shortName: '2 Sam', slug: '2-samuel', chapters: 24, testament: 'OT', genre: 'history', tanakhSection: 'neviim', tanakhOrder: 9, chronologicalOrder: 11, chronologicalEra: 'United Monarchy', author: 'Nathan, Gad', dateRange: 'c. 930 BC', keyTheme: 'Davidic Covenant & Kingdom Grace', summary: 'David’s reign in Jerusalem, the eternal Messianic covenant (2 Sam 7), his sin with Bathsheba, and costly repentance.', wikiTopics: ['City of David', 'Tel Dan Stele', 'Jerusalem'] },
    { name: '1 Kings', shortName: '1 Kgs', slug: '1-kings', chapters: 22, testament: 'OT', genre: 'history', tanakhSection: 'neviim', tanakhOrder: 10, chronologicalOrder: 16, chronologicalEra: 'Divided Kingdom', author: 'Jeremiah (traditional)', dateRange: 'c. 560 BC', keyTheme: 'Solomon’s Temple & Divided Kingdom', summary: 'Solomon’s wisdom and Temple dedication, kingdom division into Israel and Judah, and Elijah’s showdown on Mount Carmel.', wikiTopics: ["Solomon's Temple", 'Mount Carmel', 'Books of Kings'] },
    { name: '2 Kings', shortName: '2 Kgs', slug: '2-kings', chapters: 25, testament: 'OT', genre: 'history', tanakhSection: 'neviim', tanakhOrder: 11, chronologicalOrder: 24, chronologicalEra: 'Divided Kingdom', author: 'Jeremiah (traditional)', dateRange: 'c. 560 BC', keyTheme: 'Prophetic Warning & Exile', summary: 'Elisha’s miracles, the fall of Samaria to Assyria, Hezekiah & Josiah’s reforms, and Jerusalem’s fall to Babylon.', wikiTopics: ['Siloam tunnel', 'Lachish reliefs', 'Babylonian captivity'] },
    { name: '1 Chronicles', shortName: '1 Chr', slug: '1-chronicles', chapters: 29, testament: 'OT', genre: 'history', tanakhSection: 'ketuvim', tanakhOrder: 38, chronologicalOrder: 35, chronologicalEra: 'Exile & Return', author: 'Ezra (traditional)', dateRange: 'c. 450–425 BC', keyTheme: 'Covenant Continuity & Temple Worship', summary: 'Redemptive genealogies from Adam to David, retelling David’s preparations for Temple worship to encourage returning exiles.', wikiTopics: ['Books of Chronicles', 'Temple Mount'] },
    { name: '2 Chronicles', shortName: '2 Chr', slug: '2-chronicles', chapters: 36, testament: 'OT', genre: 'history', tanakhSection: 'ketuvim', tanakhOrder: 39, chronologicalOrder: 36, chronologicalEra: 'Exile & Return', author: 'Ezra (traditional)', dateRange: 'c. 450–425 BC', keyTheme: 'Seeking the Lord & Cyrus’s Decree', summary: 'Final book of the Hebrew Tanakh: Solomon’s Temple through Judah’s kings, ending with Cyrus’s call to “go up” to Jerusalem.', wikiTopics: ['Cyrus Cylinder', 'Books of Chronicles'] },
    { name: 'Ezra', shortName: 'Ezra', slug: 'ezra', chapters: 10, testament: 'OT', genre: 'history', tanakhSection: 'ketuvim', tanakhOrder: 36, chronologicalOrder: 34, chronologicalEra: 'Exile & Return', author: 'Ezra', dateRange: 'c. 440 BC', keyTheme: 'Rebuilding the Temple & Torah Renewal', summary: 'Return of Jewish exiles under Zerubbabel and Ezra to rebuild the Second Temple and restore Torah obedience.', wikiTopics: ['Second Temple', 'Book of Ezra', 'Cyrus Cylinder'] },
    { name: 'Nehemiah', shortName: 'Neh', slug: 'nehemiah', chapters: 13, testament: 'OT', genre: 'history', tanakhSection: 'ketuvim', tanakhOrder: 37, chronologicalOrder: 38, chronologicalEra: 'Exile & Return', author: 'Nehemiah', dateRange: 'c. 430 BC', keyTheme: 'Rebuilding Walls & Community Revival', summary: 'Nehemiah’s prayerful leadership rebuilding Jerusalem’s walls in 52 days and public Scripture reading revival.', wikiTopics: ['Walls of Jerusalem', 'Book of Nehemiah', 'Susa'] },
    { name: 'Esther', shortName: 'Esth', slug: 'esther', chapters: 10, testament: 'OT', genre: 'history', tanakhSection: 'ketuvim', tanakhOrder: 34, chronologicalOrder: 33, chronologicalEra: 'Exile & Return', author: 'Unknown (Mordecai trad.)', dateRange: 'c. 460 BC', keyTheme: 'Unseen Providence & Deliverance', summary: 'Queen Esther risks her life in Persian Susa to save the Jewish people from Haman’s plot, establishing Purim.', wikiTopics: ['Book of Esther', 'Susa', 'Persepolis'] },

    // --- POETRY & WISDOM (5) ---
    { name: 'Job', shortName: 'Job', slug: 'job', chapters: 42, testament: 'OT', genre: 'poetry', tanakhSection: 'ketuvim', tanakhOrder: 28, chronologicalOrder: 2, chronologicalEra: 'Patriarchs & Beginnings', author: 'Unknown', dateRange: 'Patriarchal setting', keyTheme: 'Innocent Suffering & Sovereign Wisdom', summary: 'Poetic wrestling with unexplained suffering, culminating in God’s awe-inspiring answer from the whirlwind.', wikiTopics: ['Book of Job', 'Dead Sea Scrolls'] },
    { name: 'Psalms', shortName: 'Ps', slug: 'psalms', chapters: 150, testament: 'OT', genre: 'poetry', tanakhSection: 'ketuvim', tanakhOrder: 27, chronologicalOrder: 12, chronologicalEra: 'United Monarchy', author: 'David, Asaph, Sons of Korah & others', dateRange: 'c. 1410–430 BC', keyTheme: 'Prayer, Praise, Lament & Messiah', summary: 'Israel’s five-book prayer and worship hymnal—the most frequently quoted OT book in the New Testament.', wikiTopics: ['Psalms', 'Great Psalms Scroll', 'Kinnor'] },
    { name: 'Proverbs', shortName: 'Prov', slug: 'proverbs', chapters: 31, testament: 'OT', genre: 'poetry', tanakhSection: 'ketuvim', tanakhOrder: 29, chronologicalOrder: 13, chronologicalEra: 'United Monarchy', author: 'Solomon, Agur, Lemuel', dateRange: 'c. 950–700 BC', keyTheme: 'The Fear of the Lord & Practical Wisdom', summary: 'Timeless maxims contrasting the path of Lady Wisdom with folly across speech, work, family, and character.', wikiTopics: ['Book of Proverbs', 'Solomon'] },
    { name: 'Ecclesiastes', shortName: 'Eccl', slug: 'ecclesiastes', chapters: 12, testament: 'OT', genre: 'poetry', tanakhSection: 'ketuvim', tanakhOrder: 33, chronologicalOrder: 15, chronologicalEra: 'United Monarchy', author: 'Qoheleth (Solomon trad.)', dateRange: 'c. 935 BC', keyTheme: 'Meaning “Under the Sun” & Eternity', summary: 'Honest exploration of life’s vaporous brevity (hevel), pointing to joyful gratitude and reverence for God.', wikiTopics: ['Ecclesiastes'] },
    { name: 'Song of Solomon', shortName: 'Song', slug: 'song-of-solomon', chapters: 8, testament: 'OT', genre: 'poetry', tanakhSection: 'ketuvim', tanakhOrder: 31, chronologicalOrder: 14, chronologicalEra: 'United Monarchy', author: 'Solomon (traditional)', dateRange: 'c. 960 BC', keyTheme: 'Covenant Love & Beauty', summary: 'Lyrical celebration of marital love, delight, and devotion—cherished as an emblem of divine covenant love.', wikiTopics: ['Song of Songs', 'Ein Gedi'] },

    // --- MAJOR PROPHETS (5) ---
    { name: 'Isaiah', shortName: 'Isa', slug: 'isaiah', chapters: 66, testament: 'OT', genre: 'major_prophets', tanakhSection: 'neviim', tanakhOrder: 12, chronologicalOrder: 21, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Isaiah son of Amoz', dateRange: 'c. 740–680 BC', keyTheme: 'Holy One of Israel & Suffering Servant', summary: 'Sweeping vision of judgment, comfort, the Virgin-born Immanuel, the Suffering Servant (Isa 53), and New Creation.', wikiTopics: ['Isaiah Scroll', 'Book of Isaiah', 'Qumran'] },
    { name: 'Jeremiah', shortName: 'Jer', slug: 'jeremiah', chapters: 52, testament: 'OT', genre: 'major_prophets', tanakhSection: 'neviim', tanakhOrder: 13, chronologicalOrder: 28, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Jeremiah (scribed by Baruch)', dateRange: 'c. 627–580 BC', keyTheme: 'Weeping Prophet & The New Covenant', summary: 'Forty years of faithful warning to Judah before Babylon’s invasion, heralding the New Covenant written on hearts (Jer 31).', wikiTopics: ['Book of Jeremiah', 'Lachish letters', 'Babylon'] },
    { name: 'Lamentations', shortName: 'Lam', slug: 'lamentations', chapters: 5, testament: 'OT', genre: 'major_prophets', tanakhSection: 'ketuvim', tanakhOrder: 32, chronologicalOrder: 29, chronologicalEra: 'Exile & Return', author: 'Jeremiah (traditional)', dateRange: 'c. 586 BC', keyTheme: 'Grief & Morning-by-Morning Mercy', summary: 'Five acrostic funeral poems mourning Jerusalem’s ruin, anchored at center by “Great is your faithfulness” (Lam 3:22–23).', wikiTopics: ['Book of Lamentations', 'Western Wall'] },
    { name: 'Ezekiel', shortName: 'Ezek', slug: 'ezekiel', chapters: 48, testament: 'OT', genre: 'major_prophets', tanakhSection: 'neviim', tanakhOrder: 14, chronologicalOrder: 30, chronologicalEra: 'Exile & Return', author: 'Ezekiel the Priest', dateRange: 'c. 593–571 BC', keyTheme: 'Glory of God, Dry Bones & New Temple', summary: 'Exilic visions by the Kebar River: the departing glory, valley of dry bones raised to life, and river of living water.', wikiTopics: ['Book of Ezekiel', 'Ishtar Gate', 'Babylon'] },
    { name: 'Daniel', shortName: 'Dan', slug: 'daniel', chapters: 12, testament: 'OT', genre: 'major_prophets', tanakhSection: 'ketuvim', tanakhOrder: 35, chronologicalOrder: 31, chronologicalEra: 'Exile & Return', author: 'Daniel', dateRange: 'c. 605–536 BC', keyTheme: 'Sovereign Kingdom & Son of Man', summary: 'Faithful witness in Babylon’s courts paired with apocalyptic visions of empires and the eternal Son of Man (Dan 7).', wikiTopics: ['Book of Daniel', 'Ishtar Gate', 'Hanging Gardens of Babylon'] },

    // --- MINOR PROPHETS (12) ---
    { name: 'Hosea', shortName: 'Hos', slug: 'hosea', chapters: 14, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 15, chronologicalOrder: 20, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Hosea', dateRange: 'c. 755–715 BC', keyTheme: 'Relentless Redeeming Love', summary: 'Hosea’s marriage to Gomer dramatizes God’s heartbroken yet unyielding covenant love for unfaithful Israel.', wikiTopics: ['Book of Hosea', 'Samaria (ancient city)'] },
    { name: 'Joel', shortName: 'Joel', slug: 'joel', chapters: 3, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 16, chronologicalOrder: 18, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Joel', dateRange: 'c. 835 BC (or post-exilic)', keyTheme: 'Day of the Lord & Outpoured Spirit', summary: 'Locust plague turns into a call to rend hearts and the promise of the Spirit poured out on all flesh (quoted at Pentecost).', wikiTopics: ['Book of Joel'] },
    { name: 'Amos', shortName: 'Amos', slug: 'amos', chapters: 9, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 17, chronologicalOrder: 19, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Amos of Tekoa', dateRange: 'c. 760 BC', keyTheme: 'Justice Rolling Like Waters', summary: 'Shepherd-prophet confronting complacent luxury and oppression: “Let justice roll down like waters.”', wikiTopics: ['Book of Amos', 'Tekoa'] },
    { name: 'Obadiah', shortName: 'Obad', slug: 'obadiah', chapters: 1, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 18, chronologicalOrder: 17, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Obadiah', dateRange: 'c. 845 or 586 BC', keyTheme: 'Pride Humbled & Kingdom of the Lord', summary: 'Shortest Old Testament book: oracle against Edom’s betrayal and assurance that the kingdom belongs to the Lord.', wikiTopics: ['Petra', 'Edom'] },
    { name: 'Jonah', shortName: 'Jonah', slug: 'jonah', chapters: 4, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 19, chronologicalOrder: 22, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Jonah / Narrative', dateRange: 'c. 760 BC', keyTheme: 'Boundless Compassion for the Nations', summary: 'Reluctant prophet sent to Nineveh discovers God’s radical mercy toward Israel’s fiercest enemies.', wikiTopics: ['Nineveh', 'Book of Jonah'] },
    { name: 'Micah', shortName: 'Mic', slug: 'micah', chapters: 7, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 20, chronologicalOrder: 23, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Micah of Moresheth', dateRange: 'c. 735–700 BC', keyTheme: 'Justice, Mercy & Bethlehem Ruler', summary: 'Prophesies the Messiah’s birth in Bethlehem (Mic 5:2) and sums up faithful living: act justly, love mercy, walk humbly.', wikiTopics: ['Book of Micah', 'Bethlehem'] },
    { name: 'Nahum', shortName: 'Nah', slug: 'nahum', chapters: 3, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 21, chronologicalOrder: 25, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Nahum', dateRange: 'c. 650–612 BC', keyTheme: 'Comfort to the Oppressed & Nineveh’s Fall', summary: 'Poetic announcement of Nineveh’s fall—reassuring oppressed Judah that the Lord is a stronghold in distress.', wikiTopics: ['Nineveh', 'Book of Nahum'] },
    { name: 'Habakkuk', shortName: 'Hab', slug: 'habakkuk', chapters: 3, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 22, chronologicalOrder: 26, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Habakkuk', dateRange: 'c. 607 BC', keyTheme: 'The Righteous Shall Live by Faith', summary: 'Candid dialogue with God about injustice, yielding the cornerstone verse of Romans/Galatians and a hymn of defiant trust.', wikiTopics: ['Habakkuk Commentary', 'Book of Habakkuk'] },
    { name: 'Zephaniah', shortName: 'Zeph', slug: 'zephaniah', chapters: 3, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 23, chronologicalOrder: 27, chronologicalEra: 'Prophets of Assyria & Babylon', author: 'Zephaniah', dateRange: 'c. 630 BC', keyTheme: 'Day of the Lord & God Rejoicing Over Us', summary: 'Sober warning of judgment giving way to God singing with joy over His restored remnant (Zeph 3:17).', wikiTopics: ['Book of Zephaniah'] },
    { name: 'Haggai', shortName: 'Hag', slug: 'haggai', chapters: 2, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 24, chronologicalOrder: 32, chronologicalEra: 'Exile & Return', author: 'Haggai', dateRange: '520 BC', keyTheme: 'Prioritizing God’s House', summary: 'Four dated messages stirring returned exiles to resume rebuilding the Temple with the promise “I am with you.”', wikiTopics: ['Second Temple', 'Book of Haggai'] },
    { name: 'Zechariah', shortName: 'Zech', slug: 'zechariah', chapters: 14, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 25, chronologicalOrder: 37, chronologicalEra: 'Exile & Return', author: 'Zechariah', dateRange: '520–480 BC', keyTheme: 'Night Visions & Humble Messianic King', summary: 'Eight night visions and vivid Passion prophecies: the King riding a donkey, thirty pieces of silver, and the pierced One.', wikiTopics: ['Book of Zechariah', 'Mount of Olives'] },
    { name: 'Malachi', shortName: 'Mal', slug: 'malachi', chapters: 4, testament: 'OT', genre: 'minor_prophets', tanakhSection: 'neviim', tanakhOrder: 26, chronologicalOrder: 39, chronologicalEra: 'Exile & Return', author: 'Malachi', dateRange: 'c. 430 BC', keyTheme: 'Wholehearted Worship & Elijah’s Coming', summary: 'Six covenant disputations closing the Protestant OT with the Sun of Righteousness and promise of Elijah before the Messiah.', wikiTopics: ['Book of Malachi'] },

    // --- GOSPELS (4) ---
    { name: 'Matthew', shortName: 'Matt', slug: 'matthew', chapters: 28, testament: 'NT', genre: 'gospels', tanakhSection: 'nt', tanakhOrder: 40, chronologicalOrder: 40, chronologicalEra: 'Life of Christ', author: 'Matthew (Levi)', dateRange: 'c. AD 55–65', keyTheme: 'Jesus the Messianic King & Fulfillment', summary: 'Bridges Old and New Testaments with five teaching discourses (including the Sermon on the Mount) and the Great Commission.', wikiTopics: ['Sermon on the Mount', 'Sea of Galilee', 'Capernaum'] },
    { name: 'Mark', shortName: 'Mark', slug: 'mark', chapters: 16, testament: 'NT', genre: 'gospels', tanakhSection: 'nt', tanakhOrder: 41, chronologicalOrder: 41, chronologicalEra: 'Life of Christ', author: 'John Mark (Peter’s witness)', dateRange: 'c. AD 55–65', keyTheme: 'The Suffering Servant in Action', summary: 'Fast-paced eyewitness Gospel moving urgently from Galilee miracles to the ransom of the Cross.', wikiTopics: ['Gospel of Mark', 'Capernaum', 'Sea of Galilee'] },
    { name: 'Luke', shortName: 'Luke', slug: 'luke', chapters: 24, testament: 'NT', genre: 'gospels', tanakhSection: 'nt', tanakhOrder: 42, chronologicalOrder: 42, chronologicalEra: 'Life of Christ', author: 'Luke the Physician', dateRange: 'c. AD 60–62', keyTheme: 'Savior for All Peoples & the Marginalized', summary: 'Carefully investigated history featuring the Good Samaritan, Prodigal Son, prayer, the Spirit, and Emmaus resurrection.', wikiTopics: ['Gospel of Luke', 'Nazareth', 'Bethlehem'] },
    { name: 'John', shortName: 'John', slug: 'john', chapters: 21, testament: 'NT', genre: 'gospels', tanakhSection: 'nt', tanakhOrder: 43, chronologicalOrder: 43, chronologicalEra: 'Life of Christ', author: 'John the Apostle', dateRange: 'c. AD 85–90', keyTheme: 'The Eternal Word Made Flesh & Eternal Life', summary: 'Seven miraculous signs, seven “I AM” declarations, and the Upper Room Farewell Discourse revealing the Son of God.', wikiTopics: ['Rylands Library Papyrus P52', 'Pool of Bethesda', 'Gospel of John'] },

    // --- ACTS (1) ---
    { name: 'Acts', shortName: 'Acts', slug: 'acts', chapters: 28, testament: 'NT', genre: 'acts', tanakhSection: 'nt', tanakhOrder: 44, chronologicalOrder: 44, chronologicalEra: 'Early Church & Missions', author: 'Luke the Physician', dateRange: 'c. AD 62–64', keyTheme: 'Spirit-Empowered Witness to the Ends of the Earth', summary: 'Pentecost, the birth of the Church in Jerusalem, Peter’s mission, and Paul’s journeys across the Mediterranean to Rome.', wikiTopics: ['Acts of the Apostles', 'Areopagus', 'Ephesus'] },

    // --- PAULINE EPISTLES (13) ---
    { name: 'Romans', shortName: 'Rom', slug: 'romans', chapters: 16, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 45, chronologicalOrder: 50, chronologicalEra: 'Early Church & Missions', author: 'Paul the Apostle', dateRange: 'c. AD 57', keyTheme: 'The Righteousness of God by Faith', summary: 'Paul’s fullest exposition of the Gospel: justification by faith, life in the Spirit (Rom 8), Israel’s mercy, and transformed living.', wikiTopics: ['Epistle to the Romans', 'Roman Forum', 'Papyrus 46'] },
    { name: '1 Corinthians', shortName: '1 Cor', slug: '1-corinthians', chapters: 16, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 46, chronologicalOrder: 48, chronologicalEra: 'Early Church & Missions', author: 'Paul the Apostle', dateRange: 'c. AD 55', keyTheme: 'Cross-Shaped Unity, Love & Resurrection', summary: 'Applies the wisdom of the Cross to church divisions, spiritual gifts, the Love Chapter (1 Cor 13), and bodily resurrection (1 Cor 15).', wikiTopics: ['Ancient Corinth', 'First Epistle to the Corinthians'] },
    { name: '2 Corinthians', shortName: '2 Cor', slug: '2-corinthians', chapters: 13, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 47, chronologicalOrder: 49, chronologicalEra: 'Early Church & Missions', author: 'Paul the Apostle', dateRange: 'c. AD 55–56', keyTheme: 'Strength Perfected in Weakness', summary: 'Paul’s most personal letter: treasure in jars of clay, ministry of reconciliation, generous giving, and sufficient grace.', wikiTopics: ['Ancient Corinth', 'Second Epistle to the Corinthians'] },
    { name: 'Galatians', shortName: 'Gal', slug: 'galatians', chapters: 6, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 48, chronologicalOrder: 46, chronologicalEra: 'Early Church & Missions', author: 'Paul the Apostle', dateRange: 'c. AD 48–49', keyTheme: 'Gospel Freedom & Fruit of the Spirit', summary: 'Fierce defense of justification by faith apart from works of the law, culminating in walking by the Spirit (Gal 5).', wikiTopics: ['Epistle to the Galatians', 'Galatia'] },
    { name: 'Ephesians', shortName: 'Eph', slug: 'ephesians', chapters: 6, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 49, chronologicalOrder: 52, chronologicalEra: 'Prison & Pastoral Letters', author: 'Paul the Apostle', dateRange: 'c. AD 60–62', keyTheme: 'Cosmic Unity in Christ & Spiritual Armor', summary: 'Soaring portrait of grace, Jew and Gentile reconciled into one new humanity, and standing firm in the Armor of God.', wikiTopics: ['Ephesus', 'Library of Celsus', 'Epistle to the Ephesians'] },
    { name: 'Philippians', shortName: 'Phil', slug: 'philippians', chapters: 4, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 50, chronologicalOrder: 54, chronologicalEra: 'Prison & Pastoral Letters', author: 'Paul the Apostle', dateRange: 'c. AD 61–62', keyTheme: 'Unshakeable Joy & the Humility of Christ', summary: 'Written from prison: radiant joy, the Christ Hymn (Phil 2:5–11), pressing toward the prize, and peace surpassing understanding.', wikiTopics: ['Philippi', 'Epistle to the Philippians'] },
    { name: 'Colossians', shortName: 'Col', slug: 'colossians', chapters: 4, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 51, chronologicalOrder: 51, chronologicalEra: 'Prison & Pastoral Letters', author: 'Paul the Apostle', dateRange: 'c. AD 60–62', keyTheme: 'The All-Sufficient Supremacy of Christ', summary: 'Exalts Christ as the visible image of the invisible God in whom all fullness dwells (Col 1:15–20).', wikiTopics: ['Colossae', 'Epistle to the Colossians'] },
    { name: '1 Thessalonians', shortName: '1 Thess', slug: '1-thessalonians', chapters: 5, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 52, chronologicalOrder: 47, chronologicalEra: 'Early Church & Missions', author: 'Paul the Apostle', dateRange: 'c. AD 50–51', keyTheme: 'Hope in Christ’s Return & Holy Living', summary: 'One of Paul’s earliest letters, cheering a persecuted young church with comfort about the resurrection and Christ’s return.', wikiTopics: ['Thessaloniki', 'First Epistle to the Thessalonians'] },
    { name: '2 Thessalonians', shortName: '2 Thess', slug: '2-thessalonians', chapters: 3, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 53, chronologicalOrder: 48, chronologicalEra: 'Early Church & Missions', author: 'Paul the Apostle', dateRange: 'c. AD 51', keyTheme: 'Steadfast Endurance & Day of the Lord', summary: 'Calms confusion over the Day of the Lord and encourages faithful, unhurried work while awaiting Christ.', wikiTopics: ['Thessaloniki', 'Second Epistle to the Thessalonians'] },
    { name: '1 Timothy', shortName: '1 Tim', slug: '1-timothy', chapters: 6, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 54, chronologicalOrder: 56, chronologicalEra: 'Prison & Pastoral Letters', author: 'Paul the Apostle', dateRange: 'c. AD 62–64', keyTheme: 'Sound Doctrine & Healthy Church Leadership', summary: 'Paul’s pastoral mentorship to Timothy in Ephesus on guarding the Gospel, elder/deacon character, and godliness.', wikiTopics: ['Ephesus', 'First Epistle to Timothy'] },
    { name: '2 Timothy', shortName: '2 Tim', slug: '2-timothy', chapters: 4, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 55, chronologicalOrder: 60, chronologicalEra: 'Prison & Pastoral Letters', author: 'Paul the Apostle', dateRange: 'c. AD 66–67', keyTheme: 'Preach the Word & Finish the Race', summary: 'Paul’s final testament from a Roman dungeon: all Scripture is God-breathed (2 Tim 3:16), pass the baton faithfully.', wikiTopics: ['Mamertine Prison', 'Second Epistle to Timothy'] },
    { name: 'Titus', shortName: 'Titus', slug: 'titus', chapters: 3, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 56, chronologicalOrder: 57, chronologicalEra: 'Prison & Pastoral Letters', author: 'Paul the Apostle', dateRange: 'c. AD 63–65', keyTheme: 'Grace That Trains Us for Good Works', summary: 'Blueprint for healthy churches on Crete, rooting everyday integrity in the appearing of God’s saving grace.', wikiTopics: ['Crete', 'Epistle to Titus'] },
    { name: 'Philemon', shortName: 'Phlm', slug: 'philemon', chapters: 1, testament: 'NT', genre: 'pauline', tanakhSection: 'nt', tanakhOrder: 57, chronologicalOrder: 53, chronologicalEra: 'Prison & Pastoral Letters', author: 'Paul the Apostle', dateRange: 'c. AD 60–62', keyTheme: 'Gospel Reconciliation & Brotherhood', summary: 'Brief, poignant appeal asking Philemon to welcome runaway slave Onesimus back no longer as a slave, but as a beloved brother.', wikiTopics: ['Epistle to Philemon', 'Colossae'] },

    // --- GENERAL EPISTLES & REVELATION (9) ---
    { name: 'Hebrews', shortName: 'Heb', slug: 'hebrews', chapters: 13, testament: 'NT', genre: 'general_rev', tanakhSection: 'nt', tanakhOrder: 58, chronologicalOrder: 61, chronologicalEra: 'General Epistles & Apocalypse', author: 'Unknown Apostolic Writer', dateRange: 'c. AD 64–69', keyTheme: 'Christ Our Great High Priest & Better Covenant', summary: 'Masterful sermon weaving Leviticus and Psalms to show Jesus’ superiority over angels, Moses, and old sacrifices (plus Heb 11 Hall of Faith).', wikiTopics: ['Epistle to the Hebrews', 'Papyrus 46', 'Second Temple'] },
    { name: 'James', shortName: 'Jas', slug: 'james', chapters: 5, testament: 'NT', genre: 'general_rev', tanakhSection: 'nt', tanakhOrder: 59, chronologicalOrder: 45, chronologicalEra: 'Early Church & Missions', author: 'James brother of Jesus', dateRange: 'c. AD 45–49', keyTheme: 'Living Faith Expressed in Action', summary: 'New Testament wisdom echoing Proverbs and the Sermon on the Mount: taming the tongue, caring for the vulnerable, enduring trials.', wikiTopics: ['Epistle of James', 'Jerusalem'] },
    { name: '1 Peter', shortName: '1 Pet', slug: '1-peter', chapters: 5, testament: 'NT', genre: 'general_rev', tanakhSection: 'nt', tanakhOrder: 60, chronologicalOrder: 58, chronologicalEra: 'General Epistles & Apocalypse', author: 'Peter the Apostle', dateRange: 'c. AD 62–64', keyTheme: 'Living Hope for Elect Exiles', summary: 'Encourages scattered believers facing hostility to shine with honorable lives anchored in Christ’s resurrection hope.', wikiTopics: ['First Epistle of Peter', 'Anatolia'] },
    { name: '2 Peter', shortName: '2 Pet', slug: '2-peter', chapters: 3, testament: 'NT', genre: 'general_rev', tanakhSection: 'nt', tanakhOrder: 61, chronologicalOrder: 59, chronologicalEra: 'General Epistles & Apocalypse', author: 'Peter the Apostle', dateRange: 'c. AD 64–67', keyTheme: 'Growing in Grace & Awaiting New Creation', summary: 'Peter’s farewell warning against false teachers and reassurance of the Lord’s patient timing toward a new heaven and new earth.', wikiTopics: ['Second Epistle of Peter'] },
    { name: '1 John', shortName: '1 John', slug: '1-john', chapters: 5, testament: 'NT', genre: 'general_rev', tanakhSection: 'nt', tanakhOrder: 62, chronologicalOrder: 63, chronologicalEra: 'General Epistles & Apocalypse', author: 'John the Apostle', dateRange: 'c. AD 85–95', keyTheme: 'God Is Light, God Is Love & Assurance', summary: 'Deep assurance of fellowship with God tested by truth about Christ, obedience, and sacrificial love for one another.', wikiTopics: ['First Epistle of John', 'Ephesus'] },
    { name: '2 John', shortName: '2 John', slug: '2-john', chapters: 1, testament: 'NT', genre: 'general_rev', tanakhSection: 'nt', tanakhOrder: 63, chronologicalOrder: 64, chronologicalEra: 'General Epistles & Apocalypse', author: 'John the Apostle', dateRange: 'c. AD 85–95', keyTheme: 'Walking in Truth and Love', summary: 'Concise letter balancing warm Christian hospitality with discernment against deceivers who deny the Incarnation.', wikiTopics: ['Second Epistle of John'] },
    { name: '3 John', shortName: '3 John', slug: '3-john', chapters: 1, testament: 'NT', genre: 'general_rev', tanakhSection: 'nt', tanakhOrder: 64, chronologicalOrder: 65, chronologicalEra: 'General Epistles & Apocalypse', author: 'John the Apostle', dateRange: 'c. AD 85–95', keyTheme: 'Hospitality for Gospel Workers', summary: 'Commends faithful Gaius for welcoming traveling missionaries while confronting prideful Diotrephes.', wikiTopics: ['Third Epistle of John'] },
    { name: 'Jude', shortName: 'Jude', slug: 'jude', chapters: 1, testament: 'NT', genre: 'general_rev', tanakhSection: 'nt', tanakhOrder: 65, chronologicalOrder: 62, chronologicalEra: 'General Epistles & Apocalypse', author: 'Jude brother of Jesus', dateRange: 'c. AD 65–80', keyTheme: 'Contending for the Faith & Doxology', summary: 'Urgent call to defend the faith once delivered to the saints, closing with one of Scripture’s greatest doxologies (vv. 24–25).', wikiTopics: ['Epistle of Jude'] },
    { name: 'Revelation', shortName: 'Rev', slug: 'revelation', chapters: 22, testament: 'NT', genre: 'general_rev', tanakhSection: 'nt', tanakhOrder: 66, chronologicalOrder: 66, chronologicalEra: 'General Epistles & Apocalypse', author: 'John the Apostle', dateRange: 'c. AD 95', keyTheme: 'The Lamb on the Throne & All Things New', summary: 'Apocalyptic unveiling from Patmos weaving hundreds of Old Testament echoes into the triumph of the Lamb and the New Jerusalem.', wikiTopics: ['Patmos', 'Book of Revelation', 'Seven churches of Asia'] },
];

// Build final indexed ATLAS_BOOKS with exact chapter offsets (total = 1189)
let runningOffset = 0;
export const ATLAS_BOOKS: AtlasBookMeta[] = RAW_BOOKS.map((b, idx) => {
    const meta: AtlasBookMeta = {
        ...b,
        idx,
        chapterOffset: runningOffset,
    };
    runningOffset += b.chapters;
    return meta;
});

export const TOTAL_BIBLE_CHAPTERS = runningOffset; // 1189

// Fast reverse lookup: global chapter index (0..1188) -> { book, chapter }
export const CHAPTER_INDEX_MAP: Array<{ bookIdx: number; chapter: number }> = [];
for (const b of ATLAS_BOOKS) {
    for (let c = 1; c <= b.chapters; c++) {
        CHAPTER_INDEX_MAP.push({ bookIdx: b.idx, chapter: c });
    }
}

export function getGlobalChapterIdx(bookIdx: number, chapter: number): number {
    const b = ATLAS_BOOKS[bookIdx];
    if (!b) return 0;
    const clamped = Math.max(1, Math.min(b.chapters, chapter));
    return b.chapterOffset + (clamped - 1);
}

export function findBookByName(name: string): AtlasBookMeta | undefined {
    const lower = name.trim().toLowerCase();
    return ATLAS_BOOKS.find(
        (b) => b.name.toLowerCase() === lower || b.slug === lower || b.shortName.toLowerCase() === lower
    );
}

/**
 * Returns a subtly differentiated book color within its literary genre family so adjacent books
 * are visually crisp on the Halo Ring, Arc Spine, and Threads bar in BOTH Dark and Light themes.
 */
export function getBookColor(bookIdx: number, isDark: boolean): string {
    const book = ATLAS_BOOKS[bookIdx];
    if (!book) return isDark ? '#f5b841' : '#b47814';
    const baseHex = isDark ? GENRE_PALETTES[book.genre].dark : GENRE_PALETTES[book.genre].light;
    // Slight deterministic alternating shift (+7% / -7% lightness) for neighboring books in same genre
    const shift = bookIdx % 2 === 0 ? 0 : isDark ? -18 : 16;
    return adjustHexBrightness(baseHex, shift);
}

function adjustHexBrightness(hex: string, delta: number): string {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return hex;
    const r = Math.max(0, Math.min(255, parseInt(clean.slice(0, 2), 16) + delta));
    const g = Math.max(0, Math.min(255, parseInt(clean.slice(2, 4), 16) + delta));
    const b = Math.max(0, Math.min(255, parseInt(clean.slice(4, 6), 16) + delta));
    return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Classic Harrison-Römhild / Trekhleb canonical distance rainbow color (short local arcs -> gold/amber,
 * medium arcs -> emerald/cyan, long sweeping OT<->NT arcs -> indigo/violet/magenta).
 */
export function getDistanceSpectrumColor(normDistance: number, isDark: boolean, alpha = 1): string {
    const d = Math.max(0, Math.min(1, normDistance));
    // Smooth perceptual hue sweep: 42° (gold) -> 165° (emerald/teal) -> 225° (sapphire) -> 315° (magenta/crimson)
    const hue = Math.round(42 + d * 285) % 360;
    const sat = isDark ? 88 : 74;
    const light = isDark ? 63 : 42;
    return alpha >= 1 ? `hsl(${hue}, ${sat}%, ${light}%)` : `hsla(${hue}, ${sat}%, ${light}%, ${alpha})`;
}

export function hexOrRgbWithAlpha(color: string, alpha: number): string {
    if (color.startsWith('rgb(')) {
        return color.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`);
    }
    const clean = color.replace('#', '');
    if (clean.length === 6) {
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return color;
}
