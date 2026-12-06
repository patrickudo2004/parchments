/**
 * atlasTimelineCalendarData — Master BC → AD Biblical Timeline (Creation → AD 95),
 * Live Offline Today-to-Biblical/Hebrew/Jewish/Ancient-Greek Calendar Converter,
 * 7 Biblical Feasts (Leviticus 23), and 5 Levitical Offerings (Leviticus 1–7).
 *
 * Uses built-in browser `Intl.DateTimeFormat('en-US-u-ca-hebrew')` for exact 100% offline
 * Hebrew calendar date calculation with zero external calendar libraries!
 */

export interface TimelineEpoch {
    id: string;
    order: number;
    title: string;
    dateLabel: string;
    scholarlyRangeNote?: string;
    color: string;
    testament: 'OT' | 'Intertestamental' | 'NT';
    summary: string;
    worldHistorySync: string;
    keyEvents: Array<{
        year: string;
        event: string;
        scriptureRef: string;
        bookIdx: number;
        chapter: number;
        verse: number;
    }>;
    mapJourneyId?: string;
    mapBattleId?: string;
    jumpWing?: 'lineage' | 'scale';
}

export interface BiblicalDatedEvent {
    day: number; // 1..30
    title: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    kind: 'feast' | 'history' | 'fast';
}

export interface BiblicalMonthDef {
    sacredNumber: number; // 1 = Nisan (Exod 12:2) ... 12 = Adar
    civilNumber: number;  // 1 = Tishrei ... 12 = Elul
    daysCount: 29 | 30;
    hebrewName: string;
    hebrewScript: string;
    biblicalOldName?: string; // Abib, Ziv, Ethanim, Bul
    gregorianOverlap: string;
    atticGreekMonth: string; // Classical Athens lunar calendar
    atticGreekScript: string;
    macedonianKoineMonth: string; // Hellenistic / LXX / 1–2 Maccabees / Josephus
    agriculturalSeason: string;
    climateNote: string;
    biblicalEvents: string[];
    feastsInMonth: string[];
    datedEvents: BiblicalDatedEvent[];
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
}

export interface BiblicalFeastDef {
    id: string;
    name: string;
    hebrewName: string;
    hebrewScript: string;
    season: 'Spring Feasts' | 'Fall Feasts';
    sacredMonth: number;
    hebrewDay: number;
    dateDisplay: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    historicalMeaning: string;
    messianicFulfillment: string;
    color: string;
    mapJourneyId?: string;
}

export interface LeviticalOfferingDef {
    name: string;
    hebrewName: string;
    hebrewScript: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    kind: 'Voluntary (Sweet Aroma)' | 'Mandatory (Expiation)';
    elements: string;
    purpose: string;
    ntFulfillment: string;
}

export const MASTER_TIMELINE_EPOCHS: TimelineEpoch[] = [
    {
        id: 'creation-flood',
        order: 1,
        title: 'Creation, Fall, Flood & Babel',
        dateLabel: 'Beginnings → ~2100 BC',
        scholarlyRangeNote: 'Scripture records 10 generations Adam→Noah (Flood at AM 1656 MT) and dispersion from Shinar/Babel; scholars hold varied views on exact BC year.',
        color: '#38bdf8',
        testament: 'OT',
        summary: 'God creates the cosmos good; humanity falls in Eden; Noah’s Ark preserves life through the Flood; nations disperse from Babel across the earth.',
        worldHistorySync: 'Rise of Sumerian city-states (Ur, Uruk), cuneiform writing, and Early Bronze Age Mesopotamia & Egypt.',
        keyEvents: [
            { year: 'Beginning', event: 'Creation of heavens, earth & humanity in God’s image', scriptureRef: 'Genesis 1:1', bookIdx: 0, chapter: 1, verse: 1 },
            { year: 'Eden', event: 'Fall & first Gospel promise (Protoevangelium)', scriptureRef: 'Genesis 3:15', bookIdx: 0, chapter: 3, verse: 15 },
            { year: 'AM 1656', event: 'The Great Flood & Rainbow Covenant with Noah', scriptureRef: 'Genesis 7–9', bookIdx: 0, chapter: 8, verse: 4 },
            { year: 'Post-Flood', event: 'Tower of Babel & Table of 70 Nations', scriptureRef: 'Genesis 11:1–9', bookIdx: 0, chapter: 11, verse: 9 },
        ],
        mapJourneyId: 'noah-ark',
        jumpWing: 'scale',
    },
    {
        id: 'patriarchs',
        order: 2,
        title: 'Age of the Patriarchs',
        dateLabel: '~2100 – 1800 BC',
        color: '#f59e0b',
        testament: 'OT',
        summary: 'God calls Abraham out of Ur to bless all families of the earth; covenant passes through Isaac, Jacob (Israel), and Joseph preserving the 12 tribes in Egypt.',
        worldHistorySync: 'Middle Kingdom Egypt, Ur III Dynasty, Amorite migrations, and Law Code of Hammurabi (~1755 BC).',
        keyEvents: [
            { year: '~2091 BC', event: 'Call of Abraham from Ur & Haran to Canaan', scriptureRef: 'Genesis 12:1–3', bookIdx: 0, chapter: 12, verse: 1 },
            { year: '~2066 BC', event: 'Birth of Isaac & testing on Mount Moriah', scriptureRef: 'Genesis 22:2', bookIdx: 0, chapter: 22, verse: 2 },
            { year: '~1929 BC', event: 'Jacob wrestles God at Peniel, renamed Israel', scriptureRef: 'Genesis 32:28', bookIdx: 0, chapter: 32, verse: 28 },
            { year: '~1876 BC', event: 'Joseph rises to Vizier; Israel settles in Goshen', scriptureRef: 'Genesis 45:7', bookIdx: 0, chapter: 45, verse: 7 },
        ],
        mapJourneyId: 'abraham-call',
        jumpWing: 'lineage',
    },
    {
        id: 'exodus-sinai',
        order: 3,
        title: 'The Exodus, Mount Sinai & Wilderness',
        dateLabel: '~1446 BC (Early) / ~1260 BC (Late)',
        scholarlyRangeNote: 'Early Date (~1446 BC) follows 1 Kgs 6:1 literally (480 yrs before Solomon’s Temple in 966 BC); Late Date (~1260 BC) aligns Rameses (Exod 1:11) with Pharaoh Ramesses II.',
        color: '#ef4444',
        testament: 'OT',
        summary: 'Passover lamb, parting of the Red Sea, Ten Commandments and Wilderness Tabernacle at Mount Sinai, and 40 years of wilderness formation.',
        worldHistorySync: 'Egyptian 18th–19th Dynasties (Thutmose III / Ramesses II), Hittite Empire, and Mycenaean Greece.',
        keyEvents: [
            { year: 'Month 1, Day 14', event: 'First Passover & Exodus from Egypt', scriptureRef: 'Exodus 12:1–37', bookIdx: 1, chapter: 12, verse: 37 },
            { year: 'Red Sea', event: 'Miraculous crossing & Song of Moses', scriptureRef: 'Exodus 14:21', bookIdx: 1, chapter: 14, verse: 21 },
            { year: 'Month 3', event: 'Ten Commandments & Tabernacle pattern at Sinai', scriptureRef: 'Exodus 19–25', bookIdx: 1, chapter: 20, verse: 1 },
            { year: 'Year 40', event: 'Moses’ Deuteronomy speeches & Mount Nebo', scriptureRef: 'Deuteronomy 34:1', bookIdx: 4, chapter: 34, verse: 1 },
        ],
        mapJourneyId: 'exodus-moses',
    },
    {
        id: 'conquest-judges',
        order: 4,
        title: 'Conquest of Canaan & Era of Judges',
        dateLabel: '~1406 / ~1220 – 1050 BC',
        color: '#f97316',
        testament: 'OT',
        summary: 'Joshua leads Israel across the Jordan into Canaan; twelve tribal territories allotted; 12 Judges rise amid recurring cycles of apostasy and deliverance; Ruth joins Judah’s line.',
        worldHistorySync: 'Late Bronze Age Collapse (~1200 BC), Trojan War, arrival of Sea Peoples (Philistines), and Merneptah Stele (~1208 BC — earliest extrabiblical mention of "Israel"!).',
        keyEvents: [
            { year: 'Entry', event: 'Jordan parted & Fall of Jericho', scriptureRef: 'Joshua 6:20', bookIdx: 5, chapter: 6, verse: 20 },
            { year: 'Judges', event: 'Deborah, Gideon’s 300, Jephthah & Samson', scriptureRef: 'Judges 4–16', bookIdx: 6, chapter: 7, verse: 20 },
            { year: 'Bethlehem', event: 'Ruth & Boaz — kinsman-redeemer lineage of David', scriptureRef: 'Ruth 4:13–22', bookIdx: 7, chapter: 4, verse: 17 },
            { year: '~1070 BC', event: 'Samuel called at Shiloh; bridge to monarchy', scriptureRef: '1 Samuel 3:10', bookIdx: 8, chapter: 3, verse: 10 },
        ],
        mapJourneyId: 'joshua-conquest',
        mapBattleId: 'jericho-fall',
    },
    {
        id: 'united-monarchy',
        order: 5,
        title: 'United Kingdom (Saul, David & Solomon)',
        dateLabel: '~1050 – 930 BC',
        color: '#fbbf24',
        testament: 'OT',
        summary: 'Saul unites the tribes; David captures Jerusalem and receives the eternal Messianic Covenant (2 Sam 7); Solomon builds the First Temple and authors wisdom literature.',
        worldHistorySync: 'Phoenician maritime zenith (Tyre & Sidon), early Iron Age alphabet spread, and Zhou Dynasty in China.',
        keyEvents: [
            { year: '~1050 BC', event: 'Saul anointed Israel’s first king', scriptureRef: '1 Samuel 10:1', bookIdx: 8, chapter: 10, verse: 1 },
            { year: '~1003 BC', event: 'David captures Jerusalem & brings up the Ark', scriptureRef: '2 Samuel 5–6', bookIdx: 9, chapter: 5, verse: 7 },
            { year: '~995 BC', event: 'Davidic Covenant: an eternal throne promised', scriptureRef: '2 Samuel 7:16', bookIdx: 9, chapter: 7, verse: 16 },
            { year: '~966–959 BC', event: 'Solomon builds & dedicates the First Temple', scriptureRef: '1 Kings 6–8', bookIdx: 10, chapter: 8, verse: 10 },
        ],
        mapJourneyId: 'david-fugitive',
        jumpWing: 'scale',
    },
    {
        id: 'divided-kingdom',
        order: 6,
        title: 'Divided Kingdom (Israel & Judah) & Classical Prophets',
        dateLabel: '930 – 586 BC',
        color: '#eab308',
        testament: 'OT',
        summary: 'Kingdom splits into North (Israel, 19 kings, 9 dynasties) & South (Judah, 20 rulers, Davidic line). Elijah, Elisha, Isaiah, Amos, Hosea, Micah & Jeremiah call the nation back; Assyria takes Samaria (722 BC).',
        worldHistorySync: 'First Olympic Games in Greece (776 BC), Founding of Rome (753 BC), Homer’s Iliad & Odyssey, rise of Assyria & Babylon.',
        keyEvents: [
            { year: '930 BC', event: 'Kingdom splits under Rehoboam & Jeroboam I', scriptureRef: '1 Kings 12:16', bookIdx: 10, chapter: 12, verse: 16 },
            { year: '~860 BC', event: 'Elijah’s Mount Carmel fire showdown', scriptureRef: '1 Kings 18:38', bookIdx: 10, chapter: 18, verse: 38 },
            { year: '722 BC', event: 'Assyria conquers Samaria; Northern Kingdom exiled', scriptureRef: '2 Kings 17:6', bookIdx: 11, chapter: 17, verse: 6 },
            { year: '701 BC', event: 'Hezekiah & Isaiah pray; Jerusalem spared from Sennacherib', scriptureRef: '2 Kings 19:35', bookIdx: 11, chapter: 19, verse: 35 },
            { year: '622 BC', event: 'King Josiah’s Torah rediscovery & revival', scriptureRef: '2 Kings 22:8', bookIdx: 11, chapter: 22, verse: 8 },
        ],
        mapBattleId: 'sennacherib-lachish-jerusalem',
        jumpWing: 'lineage',
    },
    {
        id: 'babylonian-exile',
        order: 7,
        title: 'Babylonian Exile (70 Years)',
        dateLabel: '605 – 539 BC',
        color: '#d97706',
        testament: 'OT',
        summary: 'Nebuchadnezzar deports Daniel (605), Ezekiel (597), and destroys Solomon’s Temple (586 BC). In exile, synagogues take root and Ezekiel & Daniel receive sweeping Messianic visions.',
        worldHistorySync: 'Nebuchadnezzar’s Ishtar Gate & Hanging Gardens, Solon of Athens, and birth of Confucius & Buddha (~560–550 BC).',
        keyEvents: [
            { year: '605 BC', event: 'Battle of Carchemish & Daniel taken to Babylon', scriptureRef: 'Daniel 1:1', bookIdx: 26, chapter: 1, verse: 1 },
            { year: '586 BC', event: 'Jerusalem & First Temple destroyed (9th of Av)', scriptureRef: '2 Kings 25:9', bookIdx: 11, chapter: 25, verse: 9 },
            { year: '573 BC', event: 'Ezekiel’s Vision Temple & Healing River', scriptureRef: 'Ezekiel 40–47', bookIdx: 25, chapter: 40, verse: 1 },
            { year: '539 BC', event: 'Handwriting on the wall; Cyrus takes Babylon', scriptureRef: 'Daniel 5:30', bookIdx: 26, chapter: 5, verse: 30 },
        ],
        mapJourneyId: 'babylon-exile',
    },
    {
        id: 'persian-return',
        order: 8,
        title: 'Persian Return, Second Temple & Queen Esther',
        dateLabel: '538 – 430 BC',
        color: '#10b981',
        testament: 'OT',
        summary: 'Cyrus issues the Return Decree; Zerubbabel completes the Second Temple (516 BC); Esther saves the Jewish people in Susa (473 BC); Ezra restores Torah and Nehemiah rebuilds Jerusalem’s walls in 52 days; Malachi closes the OT.',
        worldHistorySync: 'Persian Wars (Marathon 490 BC, Thermopylae 480 BC), Parthenon built in Athens, and Socrates.',
        keyEvents: [
            { year: '538 BC', event: 'Cyrus’ Decree fulfills Isaiah 44–45 & Jeremiah’s 70 years', scriptureRef: 'Ezra 1:1–4', bookIdx: 14, chapter: 1, verse: 1 },
            { year: '516 BC', event: 'Second Temple completed (Haggai & Zechariah)', scriptureRef: 'Ezra 6:15', bookIdx: 14, chapter: 6, verse: 15 },
            { year: '~473 BC', event: 'Esther & Mordecai foil Haman; Feast of Purim', scriptureRef: 'Esther 4:14', bookIdx: 16, chapter: 4, verse: 14 },
            { year: '445 BC', event: 'Nehemiah rebuilds Jerusalem’s walls in 52 days', scriptureRef: 'Nehemiah 6:15', bookIdx: 15, chapter: 6, verse: 15 },
        ],
        mapJourneyId: 'ezra-nehemiah-return',
    },
    {
        id: 'intertestamental',
        order: 9,
        title: '400 Intertestamental Years (Between Malachi & Matthew)',
        dateLabel: '430 – 4 BC',
        color: '#a855f7',
        testament: 'Intertestamental',
        summary: 'Alexander the Great spreads Koine Greek; the OT is translated into Greek (Septuagint, ~250 BC); the Maccabees rededicate the Temple (Hanukkah, 164 BC); Dead Sea Scrolls copied at Qumran; Rome enters Jerusalem (63 BC).',
        worldHistorySync: 'Alexander the Great (332 BC), Punic Wars (Hannibal), Julius Caesar (44 BC), and Caesar Augustus (27 BC).',
        keyEvents: [
            { year: '332 BC', event: 'Alexander conquers Persia — Koine Greek unites the world', scriptureRef: 'Daniel 8:21', bookIdx: 26, chapter: 8, verse: 21 },
            { year: '~250 BC', event: 'Septuagint (LXX) Greek OT translated in Alexandria', scriptureRef: 'Luke 4:18 (LXX echo)', bookIdx: 41, chapter: 4, verse: 18 },
            { year: '164 BC', event: 'Maccabean Temple rededication — Feast of Dedication (Hanukkah)', scriptureRef: 'John 10:22', bookIdx: 42, chapter: 10, verse: 22 },
            { year: '63 BC', event: 'Roman General Pompey enters Jerusalem; Herodian rise', scriptureRef: 'Daniel 2:40', bookIdx: 26, chapter: 2, verse: 40 },
        ],
    },
    {
        id: 'life-of-christ',
        order: 10,
        title: 'Life, Crucifixion & Resurrection of Jesus Christ',
        dateLabel: '~6/4 BC – AD 30/33',
        scholarlyRangeNote: 'Jesus’ birth predates Herod the Great’s death in 4 BC; scholarly consensus places the Crucifixion on Friday, Nisan 14 in either AD 30 or AD 33.',
        color: '#f59e0b',
        testament: 'NT',
        summary: 'In the fullness of time, the Word becomes flesh in Bethlehem, proclaims the Kingdom across Galilee and Judaea, dies as our Passover Lamb on Golgotha, rises the third day, and ascends.',
        worldHistorySync: 'Reigns of Roman Emperors Caesar Augustus (27 BC–AD 14) & Tiberius (AD 14–37); Pontius Pilate prefect of Judaea (AD 26–36).',
        keyEvents: [
            { year: '~6–4 BC', event: 'Nativity in Bethlehem, Shepherds & Eastern Magi', scriptureRef: 'Luke 2:1–20', bookIdx: 41, chapter: 2, verse: 11 },
            { year: '~AD 26/27', event: 'Baptism by John at the Jordan & Galilean ministry', scriptureRef: 'Matthew 3:16', bookIdx: 39, chapter: 3, verse: 16 },
            { year: 'AD 30 / 33', event: 'Last Supper, Crucifixion, Empty Tomb & Ascension', scriptureRef: 'Luke 24:6; 1 Cor 15:4', bookIdx: 41, chapter: 24, verse: 6 },
        ],
        mapJourneyId: 'jesus-ministry',
    },
    {
        id: 'early-church',
        order: 11,
        title: 'Pentecost, Acts & Apostolic Epistles',
        dateLabel: 'AD 30/33 – AD 68',
        color: '#3b82f6',
        testament: 'NT',
        summary: 'The Holy Spirit falls at Pentecost; gospel spreads to Samaria, Ethiopia, Antioch, Asia Minor, Greece, and Rome; Paul, Peter, James, Mark, Luke & Matthew author core New Testament books.',
        worldHistorySync: 'Emperors Claudius (AD 41–54, expulsion of Jews in Acts 18:2) & Nero (AD 54–68, Great Fire of Rome AD 64).',
        keyEvents: [
            { year: 'AD 30/33', event: 'Pentecost outpouring of the Spirit — 3,000 baptized', scriptureRef: 'Acts 2:1–41', bookIdx: 43, chapter: 2, verse: 4 },
            { year: '~AD 34', event: 'Conversion of Saul of Tarsus on the Damascus Road', scriptureRef: 'Acts 9:3–6', bookIdx: 43, chapter: 9, verse: 4 },
            { year: 'AD 46–62', event: 'Paul’s 3 Missionary Journeys & Voyage to Rome', scriptureRef: 'Acts 13–28', bookIdx: 43, chapter: 16, verse: 9 },
            { year: '~AD 64–67', event: 'Martyrdom of Peter & Paul in Rome under Nero', scriptureRef: '2 Timothy 4:6–8', bookIdx: 54, chapter: 4, verse: 7 },
        ],
        mapJourneyId: 'paul-2nd',
    },
    {
        id: 'ad70-patmos',
        order: 12,
        title: 'Fall of Jerusalem (AD 70) & John on Patmos (AD 95)',
        dateLabel: 'AD 70 – AD 95',
        color: '#f43f5e',
        testament: 'NT',
        summary: 'Roman legions under Titus destroy Herod’s Temple just as Jesus foretold (AD 70); Apostle John writes his Gospel, Epistles, and the Book of Revelation on Patmos closing the biblical canon.',
        worldHistorySync: 'Eruption of Mount Vesuvius & Pompeii (AD 79), Colosseum completed (AD 80), reign of Emperor Domitian (AD 81–96).',
        keyEvents: [
            { year: 'AD 70', event: 'Roman siege destroys Jerusalem & Second Temple', scriptureRef: 'Luke 21:20–24', bookIdx: 41, chapter: 21, verse: 20 },
            { year: '~AD 85–95', event: 'Gospel & Epistles of John in Ephesus', scriptureRef: 'John 20:31', bookIdx: 42, chapter: 20, verse: 31 },
            { year: '~AD 95', event: 'John exiled to Patmos; Book of Revelation & New Jerusalem', scriptureRef: 'Revelation 1:9; 21:2', bookIdx: 65, chapter: 1, verse: 9 },
        ],
        mapBattleId: 'siege-jerusalem-ad70',
    },
];

/**
 * All 12 Sacred / Civil Hebrew Months mapped to Older Biblical Names, Ancient Greek Attic & Macedonian/Koine Months,
 * Israel Agricultural Seasons & Biblical Events!
 */
export const BIBLICAL_MONTHS: BiblicalMonthDef[] = [
    {
        sacredNumber: 1, civilNumber: 7, daysCount: 30, hebrewName: 'Nisan', hebrewScript: 'נִיסָן', biblicalOldName: 'Abib ("Green Ears")',
        gregorianOverlap: 'Mar – Apr', atticGreekMonth: 'Mounichion', atticGreekScript: 'Μουνυχιών', macedonianKoineMonth: 'Xanthikos (Ξανθικός)',
        agriculturalSeason: 'Latter Rains & Barley Harvest', climateNote: 'Jordan River overflows its banks; warm spring blossoms.',
        biblicalEvents: ['Exodus from Egypt (Exod 12)', 'Tabernacle erected (Exod 40:2)', 'Israel crosses the Jordan (Josh 4:19)', 'Crucifixion & Resurrection of Christ (Nisan 14–16)'],
        feastsInMonth: ['Passover (14)', 'Unleavened Bread (15–21)', 'Firstfruits (16)'],
        datedEvents: [
            { day: 1, title: 'Sacred New Year · Tabernacle Erected at Sinai', scriptureRef: 'Exod 40:2; Ezra 7:9', bookIdx: 1, chapter: 40, verse: 2, kind: 'history' },
            { day: 10, title: 'Passover Lamb Selected · Israel Crosses Jordan · Palm Sunday', scriptureRef: 'Exod 12:3; Josh 4:19', bookIdx: 5, chapter: 4, verse: 19, kind: 'history' },
            { day: 14, title: 'Passover (Pesach) · Christ Crucified as Passover Lamb', scriptureRef: 'Exod 12:6; John 19:14', bookIdx: 1, chapter: 12, verse: 6, kind: 'feast' },
            { day: 15, title: 'Feast of Unleavened Bread Begins (Exodus Night!)', scriptureRef: 'Lev 23:6; Num 33:3', bookIdx: 2, chapter: 23, verse: 6, kind: 'feast' },
            { day: 16, title: 'Firstfruits Sheaf Waved · Resurrection Morning!', scriptureRef: 'Lev 23:10; 1 Cor 15:20', bookIdx: 2, chapter: 23, verse: 10, kind: 'feast' },
            { day: 21, title: '7th Day of Unleavened Bread (Red Sea Crossing Tradition)', scriptureRef: 'Exod 12:16; 14:21', bookIdx: 1, chapter: 14, verse: 21, kind: 'feast' },
        ],
        scriptureRef: 'Exodus 12:2; Nehemiah 2:1', bookIdx: 1, chapter: 12, verse: 2,
    },
    {
        sacredNumber: 2, civilNumber: 8, daysCount: 29, hebrewName: 'Iyyar', hebrewScript: 'אִיָּר', biblicalOldName: 'Ziv ("Radiance/Blossoms")',
        gregorianOverlap: 'Apr – May', atticGreekMonth: 'Thargelion', atticGreekScript: 'Θαργηλιών', macedonianKoineMonth: 'Artemisios (Ἀρτεμίσιος)',
        agriculturalSeason: 'Dry Season Begins · Barley Finishing, Wheat Ripening', climateNote: 'Clear dry skies; morning dew sustains crops.',
        biblicalEvents: ['Solomon begins building First Temple (1 Kgs 6:1)', 'Second Passover provision (Num 9:11)', 'Noah enters the Ark (Gen 7:11 — 2nd month, 17th day)'],
        feastsInMonth: ['Pesach Sheni / Second Passover (14)'],
        datedEvents: [
            { day: 1, title: 'First Wilderness Census Taken at Sinai', scriptureRef: 'Numbers 1:1–2', bookIdx: 3, chapter: 1, verse: 1, kind: 'history' },
            { day: 2, title: 'Solomon Begins Building First Temple (Month of Ziv)', scriptureRef: '1 Kings 6:1; 2 Chr 3:2', bookIdx: 10, chapter: 6, verse: 1, kind: 'history' },
            { day: 14, title: 'Second Passover (Pesach Sheni — Mercy Provision)', scriptureRef: 'Numbers 9:10–11', bookIdx: 3, chapter: 9, verse: 11, kind: 'feast' },
            { day: 17, title: 'Flood Begins — Fountains of the Deep Burst Open!', scriptureRef: 'Genesis 7:11', bookIdx: 0, chapter: 7, verse: 11, kind: 'history' },
            { day: 20, title: 'Cloud Lifts from Sinai — Israel Marches Toward Promised Land', scriptureRef: 'Numbers 10:11', bookIdx: 3, chapter: 10, verse: 11, kind: 'history' },
            { day: 27, title: 'Earth Fully Dry — Noah Exits the Ark & Builds Altar!', scriptureRef: 'Genesis 8:14–20', bookIdx: 0, chapter: 8, verse: 14, kind: 'history' },
        ],
        scriptureRef: '1 Kings 6:1', bookIdx: 10, chapter: 6, verse: 1,
    },
    {
        sacredNumber: 3, civilNumber: 9, daysCount: 30, hebrewName: 'Sivan', hebrewScript: 'סִיוָן',
        gregorianOverlap: 'May – Jun', atticGreekMonth: 'Skirophorion', atticGreekScript: 'Σκιροφοριών', macedonianKoineMonth: 'Daisios (Δαίσιος)',
        agriculturalSeason: 'Wheat Harvest & Early Figs', climateNote: 'Warm sunny summer days; threshing floors active.',
        biblicalEvents: ['Israel arrives at Mount Sinai & receives Torah (Exod 19:1)', 'Holy Spirit poured out at Pentecost (Acts 2)', 'Mordecai’s counter-decree issued (Esth 8:9)'],
        feastsInMonth: ['Feast of Weeks / Pentecost / Shavuot (6)'],
        datedEvents: [
            { day: 1, title: 'Israel Arrives at Mount Sinai Wilderness', scriptureRef: 'Exodus 19:1', bookIdx: 1, chapter: 19, verse: 1, kind: 'history' },
            { day: 6, title: 'Feast of Weeks (Shavuot / Pentecost) · Torah at Sinai & Spirit in Acts 2!', scriptureRef: 'Lev 23:16; Acts 2:1–4', bookIdx: 43, chapter: 2, verse: 1, kind: 'feast' },
            { day: 23, title: 'Mordecai’s Royal Counter-Decree Saves Israel in Persia', scriptureRef: 'Esther 8:9', bookIdx: 16, chapter: 8, verse: 9, kind: 'history' },
        ],
        scriptureRef: 'Esther 8:9; Exodus 19:1', bookIdx: 16, chapter: 8, verse: 9,
    },
    {
        sacredNumber: 4, civilNumber: 10, daysCount: 29, hebrewName: 'Tammuz', hebrewScript: 'תַּמּוּז',
        gregorianOverlap: 'Jun – Jul', atticGreekMonth: 'Hekatombaion (New Year)', atticGreekScript: 'Ἑκατομβαιών', macedonianKoineMonth: 'Panemos (Πάνημος)',
        agriculturalSeason: 'First Grapes & Summer Heat', climateNote: 'Dry Mediterranean summer; Attica’s Olympic/civil New Year begins after summer solstice.',
        biblicalEvents: ['Ezekiel receives throne-chariot vision by Chebar Canal (Ezek 1:1)', 'Jerusalem’s walls breached by Babylon (586 BC, Jer 39:2) & Rome (AD 70)'],
        feastsInMonth: ['Fast of 17th Tammuz (historic wall breach)'],
        datedEvents: [
            { day: 5, title: 'Ezekiel’s Throne-Chariot Vision by the Chebar Canal', scriptureRef: 'Ezekiel 1:1–4', bookIdx: 25, chapter: 1, verse: 1, kind: 'history' },
            { day: 9, title: 'Babylon Breaches Jerusalem’s Wall (586 BC)', scriptureRef: 'Jeremiah 39:2; 2 Kgs 25:3', bookIdx: 23, chapter: 39, verse: 2, kind: 'fast' },
            { day: 17, title: 'Fast of 17th Tammuz (Golden Calf Tablets & AD 70 Wall Breach)', scriptureRef: 'Zechariah 8:19', bookIdx: 37, chapter: 8, verse: 19, kind: 'fast' },
        ],
        scriptureRef: 'Jeremiah 39:2; Ezekiel 1:1', bookIdx: 23, chapter: 39, verse: 2,
    },
    {
        sacredNumber: 5, civilNumber: 11, daysCount: 30, hebrewName: 'Av', hebrewScript: 'אָב',
        gregorianOverlap: 'Jul – Aug', atticGreekMonth: 'Metageitnion', atticGreekScript: 'Μεταγειτνιών', macedonianKoineMonth: 'Loios (Λῷος)',
        agriculturalSeason: 'Peak Grape, Fig & Pomegranate Harvest', climateNote: 'Hottest month in Israel; watchmen guard vineyards.',
        biblicalEvents: ['Aaron dies on Mount Hor (Num 33:38)', 'Ezra arrives safely in Jerusalem (Ezra 7:8)', 'Both Solomon’s Temple (586 BC) & Herod’s Temple (AD 70) burned on 9th of Av'],
        feastsInMonth: ['Tisha B’Av (9th of Av solemn remembrance)'],
        datedEvents: [
            { day: 1, title: 'High Priest Aaron Passes on Mount Hor (Age 123) · Ezra Arrives in Jerusalem', scriptureRef: 'Num 33:38; Ezra 7:9', bookIdx: 3, chapter: 33, verse: 38, kind: 'history' },
            { day: 7, title: 'Nebuzaradan Enters Jerusalem to Burn the Temple', scriptureRef: '2 Kings 25:8–9', bookIdx: 11, chapter: 25, verse: 8, kind: 'fast' },
            { day: 9, title: 'Tisha B’Av — Traditional Fast for First (586 BC, 2 Kgs 25:8 / Jer 52:12) & Second (AD 70) Temples', scriptureRef: 'Jer 52:12; Zech 7:3', bookIdx: 23, chapter: 52, verse: 12, kind: 'fast' },
            { day: 15, title: 'Tu B’Av — Ancient Joyful Vineyard Festival', scriptureRef: 'Judges 21:19–21', bookIdx: 6, chapter: 21, verse: 21, kind: 'feast' },
        ],
        scriptureRef: 'Ezra 7:8–9; 2 Kings 25:8', bookIdx: 14, chapter: 7, verse: 9,
    },
    {
        sacredNumber: 6, civilNumber: 12, daysCount: 29, hebrewName: 'Elul', hebrewScript: 'אֱלוּל',
        gregorianOverlap: 'Aug – Sep', atticGreekMonth: 'Boedromion', atticGreekScript: 'Βοηδρομιών', macedonianKoineMonth: 'Gorpiaios (Γορπιαῖος)',
        agriculturalSeason: 'Late Grapes, Dates & Summer Fruit', climateNote: 'Month of spiritual preparation ahead of the Fall High Holy Days.',
        biblicalEvents: ['Nehemiah completes Jerusalem’s walls in 52 days (Neh 6:15 — 25th of Elul)', 'Haggai stirs Zerubbabel to resume Temple rebuilding (Hag 1:1)'],
        feastsInMonth: ['Season of Repentance (Shofar sounded daily)'],
        datedEvents: [
            { day: 1, title: 'Haggai Prophesies to Zerubbabel: "Consider Your Ways & Rebuild!"', scriptureRef: 'Haggai 1:1–8', bookIdx: 36, chapter: 1, verse: 1, kind: 'history' },
            { day: 24, title: 'Remnant Resumes Work on the Second Temple (520 BC)', scriptureRef: 'Haggai 1:14–15', bookIdx: 36, chapter: 1, verse: 15, kind: 'history' },
            { day: 25, title: 'Nehemiah Completes Jerusalem’s Walls in 52 Days!', scriptureRef: 'Nehemiah 6:15', bookIdx: 15, chapter: 6, verse: 15, kind: 'history' },
        ],
        scriptureRef: 'Nehemiah 6:15', bookIdx: 15, chapter: 6, verse: 15,
    },
    {
        sacredNumber: 7, civilNumber: 1, daysCount: 30, hebrewName: 'Tishrei', hebrewScript: 'תִּשְׁרֵי', biblicalOldName: 'Ethanim ("Perennial Streams")',
        gregorianOverlap: 'Sep – Oct', atticGreekMonth: 'Pyanepsion', atticGreekScript: 'Πυανεψιών', macedonianKoineMonth: 'Hyperberetaios (Ὑπερβερεταῖος)',
        agriculturalSeason: 'Olive Harvest & Autumn Ingathering', climateNote: 'Civil New Year; first hints of autumn coolness; busiest feast month of Scripture!',
        biblicalEvents: ['Solomon dedicates the First Temple (1 Kgs 8:2)', 'Ezra reads Torah at the Water Gate (Neh 8)', 'Jesus cries "If anyone thirsts, come to Me!" on the Great Day of Tabernacles (John 7:37)'],
        feastsInMonth: ['Trumpets / Rosh Hashanah (1)', 'Day of Atonement / Yom Kippur (10)', 'Tabernacles / Sukkot (15–22)'],
        datedEvents: [
            { day: 1, title: 'Feast of Trumpets (Rosh Hashanah) · Ezra Reads Torah at Water Gate', scriptureRef: 'Lev 23:24; Neh 8:1–2', bookIdx: 2, chapter: 23, verse: 24, kind: 'feast' },
            { day: 10, title: 'Day of Atonement (Yom Kippur) · Jubilee Trumpet Sounded!', scriptureRef: 'Lev 16:29; 25:9', bookIdx: 2, chapter: 16, verse: 30, kind: 'feast' },
            { day: 15, title: 'Feast of Tabernacles (Sukkot) · Solomon Dedicates First Temple!', scriptureRef: 'Lev 23:34; 1 Kgs 8:2', bookIdx: 2, chapter: 23, verse: 34, kind: 'feast' },
            { day: 17, title: 'Noah’s Ark Rests on the Mountains of Ararat (7th Month, 17th Day)', scriptureRef: 'Genesis 8:4', bookIdx: 0, chapter: 8, verse: 4, kind: 'history' },
            { day: 21, title: 'Hoshana Rabbah — Jesus Cries "Come to Me and Drink!" (Living Water)', scriptureRef: 'John 7:37–38', bookIdx: 42, chapter: 7, verse: 37, kind: 'feast' },
            { day: 22, title: 'Eighth Day Sacred Assembly (Shemini Atzeret)', scriptureRef: 'Leviticus 23:36', bookIdx: 2, chapter: 23, verse: 36, kind: 'feast' },
        ],
        scriptureRef: '1 Kings 8:2; Leviticus 23:24–34', bookIdx: 2, chapter: 23, verse: 24,
    },
    {
        sacredNumber: 8, civilNumber: 2, daysCount: 29, hebrewName: 'Cheshvan', hebrewScript: 'חֶשְׁוָן', biblicalOldName: 'Bul ("Rain / Produce")',
        gregorianOverlap: 'Oct – Nov', atticGreekMonth: 'Maimakterion', atticGreekScript: 'Μαιμακτηριών', macedonianKoineMonth: 'Dios (Δῖος)',
        agriculturalSeason: 'Early (Former) Rains & Autumn Plowing', climateNote: 'Ground softens under former rains; wheat & barley sown.',
        biblicalEvents: ['Solomon completes the First Temple after 7 years (1 Kgs 6:38)', 'Jeroboam I institutes unauthorized rival feast in Israel (1 Kgs 12:32)'],
        feastsInMonth: ['No biblical festivals (quiet agricultural sowing)'],
        datedEvents: [
            { day: 1, title: 'Solomon Completes the First Temple (Month of Bul — exact day unspecified in 1 Kgs 6:38)', scriptureRef: '1 Kings 6:38', bookIdx: 10, chapter: 6, verse: 38, kind: 'history' },
            { day: 15, title: 'Jeroboam I Sets Up Unauthorized Counterfeit Feast at Bethel', scriptureRef: '1 Kings 12:32–33', bookIdx: 10, chapter: 12, verse: 32, kind: 'history' },
        ],
        scriptureRef: '1 Kings 6:38', bookIdx: 10, chapter: 6, verse: 38,
    },
    {
        sacredNumber: 9, civilNumber: 3, daysCount: 30, hebrewName: 'Kislev', hebrewScript: 'כִּסְלֵו',
        gregorianOverlap: 'Nov – Dec', atticGreekMonth: 'Poseideon', atticGreekScript: 'Ποσειδεών', macedonianKoineMonth: 'Apellaios (Ἀπελλαῖος)',
        agriculturalSeason: 'Winter Sowing & Heavy Rains', climateNote: 'Chilly rainstorms; Jerusalem hill country turns cool.',
        biblicalEvents: ['Nehemiah hears of Jerusalem’s broken walls & weeps in Susa (Neh 1:1)', 'King Jehoiakim burns Jeremiah’s scroll in winter firepot (Jer 36:22)', 'Jesus walks in Solomon’s Colonnade during Feast of Dedication / Hanukkah (John 10:22)'],
        feastsInMonth: ['Feast of Dedication / Hanukkah (starts Kislev 25 — John 10:22)'],
        datedEvents: [
            { day: 4, title: 'Zechariah Answers Delegation on Exilic Fasts & Justice', scriptureRef: 'Zechariah 7:1–10', bookIdx: 37, chapter: 7, verse: 1, kind: 'history' },
            { day: 20, title: 'Ezra’s Rainy Assembly in Jerusalem for Covenant Renewal', scriptureRef: 'Ezra 10:9', bookIdx: 14, chapter: 10, verse: 9, kind: 'history' },
            { day: 24, title: 'Second Temple Foundation Laid ("From This Day On I Will Bless You!")', scriptureRef: 'Haggai 2:18–19', bookIdx: 36, chapter: 2, verse: 18, kind: 'history' },
            { day: 25, title: 'Feast of Dedication (Hanukkah · 164 BC) — Jesus in Solomon’s Colonnade!', scriptureRef: 'John 10:22–23', bookIdx: 42, chapter: 10, verse: 22, kind: 'feast' },
        ],
        scriptureRef: 'Nehemiah 1:1; John 10:22', bookIdx: 15, chapter: 1, verse: 1,
    },
    {
        sacredNumber: 10, civilNumber: 4, daysCount: 29, hebrewName: 'Tevet', hebrewScript: 'טֵבֵת',
        gregorianOverlap: 'Dec – Jan', atticGreekMonth: 'Gamelion', atticGreekScript: 'Γαμηλιών', macedonianKoineMonth: 'Audynaios (Αὐδυναῖος)',
        agriculturalSeason: 'Deep Winter · Coldest Month', climateNote: 'Snow occasionally falls on Jerusalem & Mt. Hermon; green winter valleys.',
        biblicalEvents: ['Esther taken to King Ahasuerus’ royal palace (Esth 2:16)', 'Nebuchadnezzar begins final siege of Jerusalem (2 Kgs 25:1 — Tevet 10)'],
        feastsInMonth: ['Fast of 10th of Tevet'],
        datedEvents: [
            { day: 1, title: 'Mountain Tops Become Visible Above Receding Floodwaters · Esther Enters Palace', scriptureRef: 'Gen 8:5; Esth 2:16', bookIdx: 16, chapter: 2, verse: 16, kind: 'history' },
            { day: 5, title: 'Fugitive Reaches Ezekiel in Babylon: "The City Has Fallen!"', scriptureRef: 'Ezekiel 33:21', bookIdx: 25, chapter: 33, verse: 21, kind: 'history' },
            { day: 10, title: 'Fast of 10th Tevet — Nebuchadnezzar Begins Final Siege of Jerusalem (588 BC)', scriptureRef: '2 Kings 25:1; Ezek 24:1', bookIdx: 11, chapter: 25, verse: 1, kind: 'fast' },
        ],
        scriptureRef: 'Esther 2:16; 2 Kings 25:1', bookIdx: 16, chapter: 2, verse: 16,
    },
    {
        sacredNumber: 11, civilNumber: 5, daysCount: 30, hebrewName: 'Shevat', hebrewScript: 'שְׁבָט',
        gregorianOverlap: 'Jan – Feb', atticGreekMonth: 'Anthesterion', atticGreekScript: 'Ἀνθεστηριών', macedonianKoineMonth: 'Peritios (Περίτιος)',
        agriculturalSeason: 'Almond Trees Blossom (First Sign of Spring!)', climateNote: 'Winter rains nourish orchards; almond blossoms herald renewal (Jer 1:11).',
        biblicalEvents: ['Moses delivers the Book of Deuteronomy on the 1st of Shevat (Deut 1:3)', 'Zechariah’s Eight Night Visions among the myrtle trees (Zech 1:7)'],
        feastsInMonth: ['Tu BiShvat (New Year for Trees — 15)'],
        datedEvents: [
            { day: 1, title: 'Moses Delivers the Book of Deuteronomy Across the Jordan', scriptureRef: 'Deuteronomy 1:3', bookIdx: 4, chapter: 1, verse: 3, kind: 'history' },
            { day: 15, title: 'Tu BiShvat (New Year for Trees — Almond Blossoms Awake!)', scriptureRef: 'Jeremiah 1:11–12', bookIdx: 23, chapter: 1, verse: 11, kind: 'feast' },
            { day: 24, title: 'Zechariah’s Eight Night Visions Among the Myrtle Trees', scriptureRef: 'Zechariah 1:7–8', bookIdx: 37, chapter: 1, verse: 7, kind: 'history' },
        ],
        scriptureRef: 'Zechariah 1:7; Deuteronomy 1:3', bookIdx: 37, chapter: 1, verse: 7,
    },
    {
        sacredNumber: 12, civilNumber: 6, daysCount: 29, hebrewName: 'Adar', hebrewScript: 'אֲדָר',
        gregorianOverlap: 'Feb – Mar', atticGreekMonth: 'Elaphebolion', atticGreekScript: 'Ἐλαφηβολιών', macedonianKoineMonth: 'Dystros (Δύστρος)',
        agriculturalSeason: 'Latter Rains · Citrus & Early Flax', climateNote: 'Wildflowers carpet Galilee; leap years add Adar II (7 times in 19 years) so Passover always stays in Spring!',
        biblicalEvents: ['Second Temple finished on Adar 3, 516 BC (Ezra 6:15)', 'Deliverance of Israel in Persia — Feast of Purim (Esth 9:21)'],
        feastsInMonth: ['Purim (Adar 14–15)'],
        datedEvents: [
            { day: 3, title: 'Second Temple Completed in Jerusalem (516 BC)!', scriptureRef: 'Ezra 6:15', bookIdx: 14, chapter: 6, verse: 15, kind: 'history' },
            { day: 13, title: 'Fast of Esther & Victory Over Haman’s Decree', scriptureRef: 'Esther 9:1', bookIdx: 16, chapter: 9, verse: 1, kind: 'fast' },
            { day: 14, title: 'Feast of Purim — Joyful Deliverance Across All Provinces!', scriptureRef: 'Esther 9:17–21', bookIdx: 16, chapter: 9, verse: 21, kind: 'feast' },
            { day: 15, title: 'Shushan Purim — Walled Cities Celebration', scriptureRef: 'Esther 9:18', bookIdx: 16, chapter: 9, verse: 18, kind: 'feast' },
        ],
        scriptureRef: 'Ezra 6:15; Esther 9:21', bookIdx: 16, chapter: 9, verse: 21,
    },
];

export const BIBLICAL_FEASTS: BiblicalFeastDef[] = [
    { id: 'passover', name: 'Passover', hebrewName: 'Pesach', hebrewScript: 'פֶּסַח', season: 'Spring Feasts', sacredMonth: 1, hebrewDay: 14, dateDisplay: 'Nisan 14 (Spring)', scriptureRef: 'Leviticus 23:5', bookIdx: 2, chapter: 23, verse: 5, historicalMeaning: 'Commemorates the lamb’s blood on Israel’s doorposts sparing the firstborn in Egypt.', messianicFulfillment: 'Christ our Passover Lamb sacrificed on Nisan 14 (1 Cor 5:7; John 19:14).', color: '#ef4444', mapJourneyId: 'exodus-moses' },
    { id: 'unleavened-bread', name: 'Unleavened Bread', hebrewName: 'Chag HaMatzot', hebrewScript: 'חַג הַמַּצּוֹת', season: 'Spring Feasts', sacredMonth: 1, hebrewDay: 15, dateDisplay: 'Nisan 15–21 (7 Days)', scriptureRef: 'Leviticus 23:6–8', bookIdx: 2, chapter: 23, verse: 6, historicalMeaning: 'Israel’s hurried departure from Egypt without waiting for bread to rise.', messianicFulfillment: 'Jesus’ sinless body laid in the tomb — "the Bread of Life" free from the leaven of sin (1 Cor 5:8).', color: '#f97316' },
    { id: 'firstfruits', name: 'Firstfruits', hebrewName: 'Yom HaBikkurim', hebrewScript: 'בִּכּוּרִים', season: 'Spring Feasts', sacredMonth: 1, hebrewDay: 16, dateDisplay: 'Day after Passover Sabbath', scriptureRef: 'Leviticus 23:9–14', bookIdx: 2, chapter: 23, verse: 10, historicalMeaning: 'Priests wave the first sheaf of the new barley harvest before the LORD.', messianicFulfillment: 'Jesus rises on Sunday morning as "the Firstfruits of those who have fallen asleep" (1 Cor 15:20)!', color: '#fbbf24' },
    { id: 'pentecost', name: 'Feast of Weeks (Pentecost)', hebrewName: 'Shavuot', hebrewScript: 'שָׁבוּעוֹת', season: 'Spring Feasts', sacredMonth: 3, hebrewDay: 6, dateDisplay: 'Sivan 6 (50 Days after Firstfruits)', scriptureRef: 'Leviticus 23:15–22', bookIdx: 2, chapter: 23, verse: 16, historicalMeaning: 'Wheat harvest celebration & Jewish tradition of the giving of the Law at Mount Sinai.', messianicFulfillment: 'Outpouring of the Holy Spirit & birth of the Church in Jerusalem — 3,000 harvested (Acts 2)!', color: '#10b981' },
    { id: 'trumpets', name: 'Feast of Trumpets', hebrewName: 'Yom Teruah / Rosh Hashanah', hebrewScript: 'יוֹם תְּרוּעָה', season: 'Fall Feasts', sacredMonth: 7, hebrewDay: 1, dateDisplay: 'Tishrei 1 (Autumn)', scriptureRef: 'Leviticus 23:23–25', bookIdx: 2, chapter: 23, verse: 24, historicalMeaning: 'Sacred blowing of shofar trumpets announcing the Civil New Year & Ten Days of Awe.', messianicFulfillment: 'Points forward to the sound of the last trumpet & gathering of God’s people (1 Thess 4:16; Matt 24:31).', color: '#38bdf8' },
    { id: 'atonement', name: 'Day of Atonement', hebrewName: 'Yom Kippur', hebrewScript: 'יוֹם כִּפּוּר', season: 'Fall Feasts', sacredMonth: 7, hebrewDay: 10, dateDisplay: 'Tishrei 10 (Holiest Day)', scriptureRef: 'Leviticus 16; 23:26–32', bookIdx: 2, chapter: 16, verse: 30, historicalMeaning: 'Only day the High Priest entered the Most Holy Place with atoning blood & released the scapegoat.', messianicFulfillment: 'Jesus entered the heavenly Most Holy Place once for all by His own blood (Heb 9:12) & future national restoration (Zech 12:10).', color: '#a855f7' },
    { id: 'tabernacles', name: 'Feast of Tabernacles (Booths)', hebrewName: 'Sukkot', hebrewScript: 'סֻכּוֹת', season: 'Fall Feasts', sacredMonth: 7, hebrewDay: 15, dateDisplay: 'Tishrei 15–22 (Joyful Harvest)', scriptureRef: 'Leviticus 23:33–43', bookIdx: 2, chapter: 23, verse: 34, historicalMeaning: 'Israel dwells in leafy booths remembering God’s wilderness shelter & celebrating the autumn harvest.', messianicFulfillment: '"The Word tabernacled among us" (John 1:14) & God dwelling forever with redeemed humanity (Rev 21:3; Zech 14:16)!', color: '#ec4899' },
];

export const LEVITICAL_OFFERINGS: LeviticalOfferingDef[] = [
    { name: 'Burnt Offering', hebrewName: 'Olah ("Ascending")', hebrewScript: 'עֹלָה', scriptureRef: 'Leviticus 1:1–17', bookIdx: 2, chapter: 1, verse: 3, kind: 'Voluntary (Sweet Aroma)', elements: 'Unblemished bull, ram, male goat, or turtledove — wholly consumed on altar', purpose: 'Complete consecration & surrender to God.', ntFulfillment: 'Christ offered Himself wholly without blemish to God (Eph 5:2; Heb 10:7).' },
    { name: 'Grain (Meal) Offering', hebrewName: 'Minchah ("Gift")', hebrewScript: 'מִנְחָה', scriptureRef: 'Leviticus 2:1–16', bookIdx: 2, chapter: 2, verse: 1, kind: 'Voluntary (Sweet Aroma)', elements: 'Fine flour, olive oil, frankincense & salt (never leaven or honey)', purpose: 'Thanksgiving & dedicating the fruit of daily labor to God.', ntFulfillment: 'Sinless perfection of Jesus’ humanity — the true Bread from Heaven (John 6:35).' },
    { name: 'Peace / Fellowship Offering', hebrewName: 'Shelamim ("Wholeness")', hebrewScript: 'שְׁלָמִים', scriptureRef: 'Leviticus 3:1–17', bookIdx: 2, chapter: 3, verse: 1, kind: 'Voluntary (Sweet Aroma)', elements: 'Unblemished cattle, sheep, or goat — shared meal with God, priest & family!', purpose: 'Joyful fellowship, vow-fulfillment & shared covenant table.', ntFulfillment: 'Christ Himself is our peace, reconciling us to God (Rom 5:1; Eph 2:14).' },
    { name: 'Sin (Purification) Offering', hebrewName: 'Chattat', hebrewScript: 'חַטָּאת', scriptureRef: 'Leviticus 4:1–5:13', bookIdx: 2, chapter: 4, verse: 2, kind: 'Mandatory (Expiation)', elements: 'Scaled by status: bull (priest/nation), goat/lamb (individual), or flour (poor)', purpose: 'Cleansing unintentional sin & purifying the Sanctuary.', ntFulfillment: 'God made Him who knew no sin to be a sin offering for us (2 Cor 5:21).' },
    { name: 'Guilt / Trespass Offering', hebrewName: 'Asham ("Restitution")', hebrewScript: 'אָשָׁם', scriptureRef: 'Leviticus 5:14–6:7', bookIdx: 2, chapter: 5, verse: 15, kind: 'Mandatory (Expiation)', elements: 'Unblemished ram + full restitution + 20% penalty to the wronged party', purpose: 'Making right breach of sacred trust or harm against a neighbor.', ntFulfillment: 'Messiah’s soul made an asham (guilt offering) paying our debt in full (Isaiah 53:10!).' },
];

export interface UpcomingObservance {
    name: string;
    hebrewDateLabel: string;
    gregorianLabel: string;
    daysUntil: number;
    isToday: boolean;
    color: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
}

export interface LiveCalendarComparison {
    gregorianDate: Date;
    gregorianFormatted: string;
    weekdayName: string;
    biblicalDayName: string;
    isShabbat: boolean;
    hebrewDay: number;
    hebrewMonthRaw: string;
    hebrewYear: number;
    firstDayWeekday: number; // 0 (Sun) .. 6 (Sat) for the 1st of the active Hebrew month
    monthDef: BiblicalMonthDef;
    isLeapAdarII: boolean;
    olympiadNote: string;
    nextFeast: {
        feast: BiblicalFeastDef;
        daysUntil: number;
        isToday: boolean;
    };
    upcomingFeasts: UpcomingObservance[];
}

const HEBREW_MONTH_ALIASES: Record<string, number> = {
    nisan: 1, nisanu: 1, abib: 1,
    iyyar: 2, iyar: 2, ziv: 2,
    sivan: 3,
    tamuz: 4, tammuz: 4,
    av: 5, ab: 5,
    elul: 6,
    tishri: 7, tishrei: 7, ethanim: 7,
    heshvan: 8, cheshvan: 8, marcheshvan: 8, bul: 8,
    kislev: 9, chislev: 9,
    tevet: 10, tebeth: 10,
    shevat: 11, shvat: 11, sebat: 11,
    adar: 12, 'adar i': 12, 'adar ii': 12,
};

const BIBLICAL_DAY_NAMES = [
    'Yom Rishon (1st Day · Lord’s Day)',
    'Yom Sheni (2nd Day)',
    'Yom Shlishi (3rd Day)',
    'Yom Revi’i (4th Day)',
    'Yom Chamishi (5th Day)',
    'Yom Shishi (6th Day · Preparation Day)',
    'Shabbat (7th Day · Sabbath Rest)',
];

/**
 * Exact 100% Offline Conversion of ANY Gregorian Date into:
 *  - Jewish / Hebrew Calendar (via native browser Intl Hebrew ICU calendar)
 *  - Biblical Sacred/Civil Calendar & Israel Agricultural Season
 *  - Ancient Greek Calendar (Attic Athenian + Macedonian/Koine LXX & Josephus + Olympiad)
 *  - Next Upcoming Biblical Feast Countdown!
 */
export function convertGregorianToBiblicalCalendars(date: Date): LiveCalendarComparison {
    const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;

    const getHebrewParts = (d: Date) => {
        try {
            const fmt = new Intl.DateTimeFormat('en-US-u-ca-hebrew', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
            });
            const parts = fmt.formatToParts(d);
            const day = parseInt(parts.find((p) => p.type === 'day')?.value || '1', 10);
            const monthRaw = parts.find((p) => p.type === 'month')?.value || 'Nisan';
            const year = parseInt(parts.find((p) => p.type === 'year')?.value || '5786', 10);
            const norm = monthRaw.toLowerCase().trim();
            const sacredNumber = HEBREW_MONTH_ALIASES[norm] || 1;
            const isLeapAdarII = norm.includes('adar ii') || norm.includes('veadar');
            return { day, monthRaw, year, sacredNumber, isLeapAdarII };
        } catch {
            // Safe fallback if a minimal JS engine lacks ICU hebrew calendar
            const approxMonth = ((safeDate.getMonth() + 9) % 12) + 1;
            return {
                day: safeDate.getDate(),
                monthRaw: BIBLICAL_MONTHS[approxMonth - 1]?.hebrewName || 'Nisan',
                year: safeDate.getFullYear() + 3760,
                sacredNumber: approxMonth,
                isLeapAdarII: false,
            };
        }
    };

    const cur = getHebrewParts(safeDate);
    const monthDef =
        BIBLICAL_MONTHS.find((m) => m.sacredNumber === cur.sacredNumber) || BIBLICAL_MONTHS[0];

    // Calculate exact days until next Biblical Feast & collect next 4 upcoming Biblical/Jewish observances!
    let nextFeast: LiveCalendarComparison['nextFeast'] = {
        feast: BIBLICAL_FEASTS[0],
        daysUntil: 0,
        isToday: false,
    };
    let foundFirstFeast = false;
    const upcomingFeasts: UpcomingObservance[] = [];
    const seenUpcoming = new Set<string>();

    const extraObservances: Array<{ sacredMonth: number; day: number; name: string; color: string; scriptureRef: string; bookIdx: number; chapter: number; verse: number }> = [
        { sacredMonth: 9, day: 25, name: 'Hanukkah (Dedication)', color: '#38bdf8', scriptureRef: 'John 10:22', bookIdx: 42, chapter: 10, verse: 22 },
        { sacredMonth: 12, day: 14, name: 'Purim (Esther)', color: '#ec4899', scriptureRef: 'Esther 9:21', bookIdx: 16, chapter: 9, verse: 21 },
    ];

    const matchFeastOn = (sacredM: number, hDay: number) =>
        BIBLICAL_FEASTS.find((f) => f.sacredMonth === sacredM && f.hebrewDay === hDay);

    for (let offset = 0; offset <= 370; offset++) {
        const probe = new Date(safeDate.getTime() + offset * 86400000);
        const hp = getHebrewParts(probe);
        const hit = matchFeastOn(hp.sacredNumber, hp.day);
        if (hit) {
            if (!foundFirstFeast) {
                nextFeast = { feast: hit, daysUntil: offset, isToday: offset === 0 };
                foundFirstFeast = true;
            }
            if (!seenUpcoming.has(hit.id) && upcomingFeasts.length < 4) {
                seenUpcoming.add(hit.id);
                upcomingFeasts.push({
                    name: hit.name,
                    hebrewDateLabel: `${hp.day} ${hp.monthRaw}`,
                    gregorianLabel: probe.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                    daysUntil: offset,
                    isToday: offset === 0,
                    color: hit.color,
                    scriptureRef: hit.scriptureRef,
                    bookIdx: hit.bookIdx,
                    chapter: hit.chapter,
                    verse: hit.verse,
                });
            }
        }
        const normProbeMonth = hp.monthRaw.toLowerCase().trim();
        const isAdarI = normProbeMonth === 'adar i' || normProbeMonth === 'adar 1';
        const extra = extraObservances.find(
            (e) =>
                e.sacredMonth === hp.sacredNumber &&
                e.day === hp.day &&
                !(e.sacredMonth === 12 && isAdarI)
        );
        if (extra && !seenUpcoming.has(extra.name) && upcomingFeasts.length < 4) {
            seenUpcoming.add(extra.name);
            upcomingFeasts.push({
                name: extra.name,
                hebrewDateLabel: `${hp.day} ${hp.monthRaw}`,
                gregorianLabel: probe.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
                daysUntil: offset,
                isToday: offset === 0,
                color: extra.color,
                scriptureRef: extra.scriptureRef,
                bookIdx: extra.bookIdx,
                chapter: extra.chapter,
                verse: extra.verse,
            });
        }
        if (foundFirstFeast && upcomingFeasts.length >= 4) break;
    }

    const dow = safeDate.getDay();
    const weekdayName = safeDate.toLocaleDateString('en-US', { weekday: 'long' });
    const gregorianFormatted = safeDate.toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });

    // Ancient Greek Olympiad calculation (1st Olympiad began Summer ~July 776 BC, 4-year cycle, no Year 0)
    const formatOrdinal = (n: number): string => {
        const mod100 = n % 100;
        if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
        const mod10 = n % 10;
        if (mod10 === 1) return `${n}st`;
        if (mod10 === 2) return `${n}nd`;
        if (mod10 === 3) return `${n}rd`;
        return `${n}th`;
    };
    const gYear = safeDate.getFullYear();
    const olympiadStartYear = safeDate.getMonth() < 6 ? gYear - 1 : gYear;
    const yearsSince776BC = Math.max(0, olympiadStartYear + 775); // no year 0: AD 1 summer = 776 yrs after 776 BC
    const olympiadNum = Math.floor(yearsSince776BC / 4) + 1;
    const olympiadYr = (yearsSince776BC % 4) + 1;

    // Exact weekday (0=Sun..6=Sat) of Day 1 of the active Hebrew month
    const firstDayWeekday = (((dow - ((cur.day - 1) % 7)) % 7) + 7) % 7;

    return {
        gregorianDate: safeDate,
        gregorianFormatted,
        weekdayName,
        biblicalDayName: BIBLICAL_DAY_NAMES[dow] || weekdayName,
        isShabbat: dow === 6,
        hebrewDay: cur.day,
        hebrewMonthRaw: cur.monthRaw,
        hebrewYear: cur.year,
        firstDayWeekday,
        monthDef,
        isLeapAdarII: cur.isLeapAdarII,
        olympiadNote: `${formatOrdinal(olympiadNum)} Olympiad, Year ${olympiadYr} (reckoned from Summer 776 BC)`,
        nextFeast,
        upcomingFeasts,
    };
}
