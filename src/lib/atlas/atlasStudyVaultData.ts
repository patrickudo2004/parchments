/**
 * atlasStudyVaultData — Comprehensive Biblical Study Vault Data:
 *  - 18 Names & Titles of God & Jesus (wired to Strong's Lexicon & Spoken Pronunciation Audio!)
 *  - 13 Messianic Prophecies & NT Fulfillments (live AES-GCM decrypted side-by-side verses!)
 *  - 7 Gospel Harmony Events across Matthew · Mark · Luke · John (live decrypted!)
 *  - 7 Biblical Covenants Spine
 *  - 8 Biblical Musical Instruments
 *  - 15 Filterable Parables & Miracles of Jesus (cross-linked to Map & Threads)
 *  - 12 Landmark Archaeology & Manuscript Witnesses (opt-in Met CC0 & Wikimedia museum photos with citations)
 */

export interface DivineNameEntry {
    id: string;
    name: string;
    originalScript: string;
    transliteration: string;
    pronunciation: string;
    spokenPhonetic: string;
    usesYhwhPrefix?: boolean;
    yhwhSuffixPhonetic?: string;
    strongsId: string;
    testament: 'OT' | 'NT';
    meaning: string;
    firstOrKeyRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    devotionalNote: string;
}

export interface MessianicProphecyEntry {
    id: string;
    theme: string;
    category: 'Birth & Lineage' | 'Ministry' | 'Passion & Cross' | 'Resurrection & Reign';
    otRef: string;
    otBook: string;
    otBookIdx: number;
    otChapter: number;
    otVerse: number;
    ntRef: string;
    ntBook: string;
    ntBookIdx: number;
    ntChapter: number;
    ntVerse: number;
    summary: string;
}

export interface GospelParallelSlot {
    gospel: 'Matthew' | 'Mark' | 'Luke' | 'John';
    bookIdx: number;
    chapter: number;
    verse: number;
    refLabel: string;
}

export interface GospelHarmonyEvent {
    id: string;
    phase: string;
    title: string;
    location: string;
    summary: string;
    parallels: GospelParallelSlot[];
}

export interface BiblicalCovenantEntry {
    id: string;
    name: string;
    mediator: string;
    parties: string;
    nature: 'Unconditional (Promissory)' | 'Conditional (Bilateral)' | 'Unconditional & Eternal';
    sign: string;
    ratificationCeremony: string;
    obligationsAndClauses: string;
    keyCrossRefs: string[];
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    corePromise: string;
    christFulfillment: string;
    color: string;
}

export interface BiblicalInstrumentEntry {
    id: string;
    name: string;
    family: 'Strings' | 'Wind & Brass' | 'Percussion';
    originalScript: string;
    transliteration: string;
    spokenPhonetic: string;
    strongsId: string;
    materials: string;
    biblicalRole: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    highlight: string;
}

export interface ParableMiracleEntry {
    id: string;
    kind: 'Parable' | 'Miracle';
    title: string;
    theme: string;
    location: string;
    gospels: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    takeaway: string;
}

export interface ArchaeologyWitnessEntry {
    id: string;
    name: string;
    dateApprox: string;
    category: 'OT Archaeology' | 'NT Archaeology' | 'Biblical Manuscripts';
    discoveredAt: string;
    museum: string;
    scriptureLink: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    significance: string;
    wikiTopic: string;
    commonsFile?: string;
    metObjectId?: number;
    licenseNote: string;
    wikiUrl: string;
}

export const DIVINE_NAMES: DivineNameEntry[] = [
    { id: 'yhwh', name: 'YHWH (The LORD)', originalScript: 'יְהוָה', transliteration: 'YHWH / Yahweh', pronunciation: 'yah-weh', spokenPhonetic: 'yahweh', usesYhwhPrefix: true, yhwhSuffixPhonetic: '', strongsId: 'H3068', testament: 'OT', meaning: 'I AM WHO I AM — Self-Existent, Eternal Covenant God', firstOrKeyRef: 'Exodus 3:14–15', bookIdx: 1, chapter: 3, verse: 14, devotionalNote: 'Revealed at the Burning Bush (~6,800 times in the OT); translated LORD in small caps.' },
    { id: 'elohim', name: 'Elohim', originalScript: 'אֱלֹהִים', transliteration: 'Elohim', pronunciation: 'eh-lo-heem', spokenPhonetic: 'elohim', strongsId: 'H430', testament: 'OT', meaning: 'Creator God of Supreme Majesty & Plurality of Might', firstOrKeyRef: 'Genesis 1:1', bookIdx: 0, chapter: 1, verse: 1, devotionalNote: 'First divine name in Scripture — plural in form yet paired with singular verbs ("In the beginning Elohim created").' },
    { id: 'el-elyon', name: 'El Elyon', originalScript: 'אֵל עֶלְיוֹן', transliteration: 'El Elyon', pronunciation: 'el el-yohn', spokenPhonetic: 'ell ellyohn', strongsId: 'H5945', testament: 'OT', meaning: 'God Most High — Possessor of Heaven and Earth', firstOrKeyRef: 'Genesis 14:18–20', bookIdx: 0, chapter: 14, verse: 18, devotionalNote: 'Spoken by Melchizedek priest of Salem blessing Abraham after rescuing Lot.' },
    { id: 'el-roi', name: 'El Roi', originalScript: 'אֵל רֳאִי', transliteration: 'El Roi', pronunciation: 'el ro-ee', spokenPhonetic: 'ell rohee', strongsId: 'H7210', testament: 'OT', meaning: 'The God Who Sees Me', firstOrKeyRef: 'Genesis 16:13', bookIdx: 0, chapter: 16, verse: 13, devotionalNote: 'Named by Hagar — an Egyptian servant woman in the desert — proving God sees the overlooked.' },
    { id: 'el-shaddai', name: 'El Shaddai', originalScript: 'אֵל שַׁדַּי', transliteration: 'El Shaddai', pronunciation: 'el shah-dye', spokenPhonetic: 'ell shahdye', strongsId: 'H7706', testament: 'OT', meaning: 'God Almighty — All-Sufficient Covenant Sustainer', firstOrKeyRef: 'Genesis 17:1', bookIdx: 0, chapter: 17, verse: 1, devotionalNote: 'Spoken to 99-year-old Abram promising nations and kings from a barren couple.' },
    { id: 'adonai', name: 'Adonai', originalScript: 'אֲדֹנָי', transliteration: 'Adonai', pronunciation: 'ah-doh-nye', spokenPhonetic: 'adonai', strongsId: 'H136', testament: 'OT', meaning: 'Sovereign Lord & Master', firstOrKeyRef: 'Genesis 15:2; Isaiah 6:1', bookIdx: 22, chapter: 6, verse: 1, devotionalNote: 'Reverently spoken aloud whenever Jewish readers encounter the sacred Tetragrammaton YHWH.' },
    { id: 'yhwh-jireh', name: 'YHWH-Jireh', originalScript: 'יְהוָה יִרְאֶה', transliteration: 'YHWH-Yireh', pronunciation: 'yah-weh yir-eh', spokenPhonetic: 'yahweh yeereh', usesYhwhPrefix: true, yhwhSuffixPhonetic: 'yeereh', strongsId: 'H3070', testament: 'OT', meaning: 'The LORD Will See / Provide', firstOrKeyRef: 'Genesis 22:14', bookIdx: 0, chapter: 22, verse: 14, devotionalNote: 'Declared by Abraham on Mount Moriah when God provided a ram in Isaac’s place.' },
    { id: 'yhwh-rapha', name: 'YHWH-Rapha', originalScript: 'יְהוָה רֹפְאֶךָ', transliteration: 'YHWH-Ropheka', pronunciation: 'yah-weh rah-fah', spokenPhonetic: 'yahweh rahfah', usesYhwhPrefix: true, yhwhSuffixPhonetic: 'rahfah', strongsId: 'H7495', testament: 'OT', meaning: 'The LORD Who Heals You', firstOrKeyRef: 'Exodus 15:26', bookIdx: 1, chapter: 15, verse: 26, devotionalNote: 'Revealed at Marah when bitter wilderness waters were turned sweet by the wood.' },
    { id: 'yhwh-nissi', name: 'YHWH-Nissi', originalScript: 'יְהוָה נִסִּי', transliteration: 'YHWH-Nissi', pronunciation: 'yah-weh nee-see', spokenPhonetic: 'yahweh neesee', usesYhwhPrefix: true, yhwhSuffixPhonetic: 'neesee', strongsId: 'H3071', testament: 'OT', meaning: 'The LORD Is My Banner', firstOrKeyRef: 'Exodus 17:15', bookIdx: 1, chapter: 17, verse: 15, devotionalNote: 'Altar built by Moses after victory over Amalek at Rephidim.' },
    { id: 'yhwh-shalom', name: 'YHWH-Shalom', originalScript: 'יְהוָה שָׁלוֹם', transliteration: 'YHWH-Shalom', pronunciation: 'yah-weh shah-lohm', spokenPhonetic: 'yahweh shalom', usesYhwhPrefix: true, yhwhSuffixPhonetic: 'shalom', strongsId: 'H3073', testament: 'OT', meaning: 'The LORD Is Peace (Wholeness)', firstOrKeyRef: 'Judges 6:24', bookIdx: 6, chapter: 6, verse: 24, devotionalNote: 'Named by Gideon at Ophrah when the Angel of the LORD spoke peace to his trembling heart.' },
    { id: 'yhwh-rohi', name: 'YHWH-Rohi', originalScript: 'יְהוָה רֹעִי', transliteration: 'YHWH-Ro‘i', pronunciation: 'yah-weh roh-ee', spokenPhonetic: 'yahweh rohee', usesYhwhPrefix: true, yhwhSuffixPhonetic: 'rohee', strongsId: 'H7462', testament: 'OT', meaning: 'The LORD Is My Shepherd', firstOrKeyRef: 'Psalm 23:1', bookIdx: 18, chapter: 23, verse: 1, devotionalNote: 'David’s beloved pastoral confession — directly claimed by Jesus in John 10:11 ("I am the Good Shepherd").' },
    { id: 'yhwh-sabaoth', name: 'YHWH-Sabaoth', originalScript: 'יְהוָה צְבָאוֹת', transliteration: 'YHWH-Tseva’ot', pronunciation: 'yah-weh tseh-vah-oht', spokenPhonetic: 'yahweh tsehvahoht', usesYhwhPrefix: true, yhwhSuffixPhonetic: 'tsehvahoht', strongsId: 'H6635', testament: 'OT', meaning: 'The LORD of Hosts (Heavenly Armies)', firstOrKeyRef: '1 Samuel 1:3; Isaiah 6:3', bookIdx: 22, chapter: 6, verse: 3, devotionalNote: 'Occurs ~285 times across Samuel, Psalms & the Prophets — sung by the seraphim in Isaiah 6:3.' },
    { id: 'yhwh-tsidkenu', name: 'YHWH-Tsidkenu', originalScript: 'יְהוָה צִדְקֵנוּ', transliteration: 'YHWH-Tsidkenu', pronunciation: 'yah-weh tsid-kay-noo', spokenPhonetic: 'yahweh tsidkaynoo', usesYhwhPrefix: true, yhwhSuffixPhonetic: 'tsidkaynoo', strongsId: 'H3072', testament: 'OT', meaning: 'The LORD Our Righteousness', firstOrKeyRef: 'Jeremiah 23:6', bookIdx: 23, chapter: 23, verse: 6, devotionalNote: 'Prophetic royal title of the coming Righteous Branch of David (fulfilled in 1 Cor 1:30).' },
    { id: 'yhwh-shammah', name: 'YHWH-Shammah', originalScript: 'יְהוָה שָׁמָּה', transliteration: 'YHWH-Shammah', pronunciation: 'yah-weh shahm-mah', spokenPhonetic: 'yahweh shahmmah', usesYhwhPrefix: true, yhwhSuffixPhonetic: 'shahmmah', strongsId: 'H3074', testament: 'OT', meaning: 'The LORD Is There', firstOrKeyRef: 'Ezekiel 48:35', bookIdx: 25, chapter: 48, verse: 35, devotionalNote: 'The culminating final words of Ezekiel naming the future 12-gate city of God’s abiding presence.' },
    { id: 'immanuel', name: 'Immanuel', originalScript: 'עִמָּנוּאֵל', transliteration: 'Immanuel', pronunciation: 'im-mah-noo-el', spokenPhonetic: 'eemmahnooell', strongsId: 'H6005', testament: 'OT', meaning: 'God With Us', firstOrKeyRef: 'Isaiah 7:14; Matthew 1:23', bookIdx: 39, chapter: 1, verse: 23, devotionalNote: 'Bridges Old and New Testaments — the Incarnation in a single Hebrew name.' },
    { id: 'yeshua-jesus', name: 'Yeshua / Jesus', originalScript: 'Ἰησοῦς / יֵשׁוּעַ', transliteration: 'Iēsous / Yeshua', pronunciation: 'yeh-shoo-ah / ee-ay-soos', spokenPhonetic: 'yehshooah, eeaysoos', strongsId: 'G2424', testament: 'NT', meaning: 'YHWH Saves', firstOrKeyRef: 'Matthew 1:21', bookIdx: 39, chapter: 1, verse: 21, devotionalNote: '"You shall call His name Jesus, for He will save His people from their sins."' },
    { id: 'logos', name: 'Ho Logos (The Word)', originalScript: 'ὁ Λόγος', transliteration: 'Ho Logos', pronunciation: 'ho loh-goss', spokenPhonetic: 'ho lohgoss', strongsId: 'G3056', testament: 'NT', meaning: 'Eternal Creative Word, Wisdom & Self-Expression of God', firstOrKeyRef: 'John 1:1, 14', bookIdx: 42, chapter: 1, verse: 1, devotionalNote: 'Unites Genesis 1 ("God spoke") with the eternal Son who became flesh and dwelt among us.' },
    { id: 'alpha-omega', name: 'Alpha & Omega (First & Last)', originalScript: 'τὸ Ἄλφα καὶ τὸ Ὦ', transliteration: 'Alpha kai Omega', pronunciation: 'ahl-fah kye oh-meh-gah', spokenPhonetic: 'alpha kye omega', strongsId: 'G1', testament: 'NT', meaning: 'Sovereign Beginning & Goal of All Creation and History', firstOrKeyRef: 'Revelation 1:8; 22:13', bookIdx: 65, chapter: 22, verse: 13, devotionalNote: 'Echoes Isaiah 44:6 ("I am the first and I am the last") — explicitly spoken by both the Father and the risen Christ.' },
];

export const MESSIANIC_PROPHECIES: MessianicProphecyEntry[] = [
    { id: 'seed-woman', theme: 'Offspring of the Woman Crushes the Serpent', category: 'Birth & Lineage', otRef: 'Genesis 3:15', otBook: 'Genesis', otBookIdx: 0, otChapter: 3, otVerse: 15, ntRef: 'Galatians 4:4', ntBook: 'Galatians', ntBookIdx: 47, ntChapter: 4, ntVerse: 4, summary: 'The first gospel promise in Eden fulfilled when Messiah is born of a woman to undo sin and death.' },
    { id: 'scepter-judah', theme: 'Royal Scepter from the Tribe of Judah', category: 'Birth & Lineage', otRef: 'Genesis 49:10', otBook: 'Genesis', otBookIdx: 0, otChapter: 49, otVerse: 10, ntRef: 'Revelation 5:5', ntBook: 'Revelation', ntBookIdx: 65, ntChapter: 5, ntVerse: 5, summary: 'Jacob blesses Judah with everlasting kingship — fulfilled in the Lion of the Tribe of Judah.' },
    { id: 'david-throne', theme: 'Eternal Throne of David', category: 'Birth & Lineage', otRef: '2 Samuel 7:12–13', otBook: '2 Samuel', otBookIdx: 9, otChapter: 7, otVerse: 12, ntRef: 'Luke 1:32–33', ntBook: 'Luke', ntBookIdx: 41, ntChapter: 1, ntVerse: 32, summary: 'Gabriel announces that Mary’s son will receive the throne of His father David forever.' },
    { id: 'virgin-birth', theme: 'Immanuel Born of a Virgin', category: 'Birth & Lineage', otRef: 'Isaiah 7:14', otBook: 'Isaiah', otBookIdx: 22, otChapter: 7, otVerse: 14, ntRef: 'Matthew 1:23', ntBook: 'Matthew', ntBookIdx: 39, ntChapter: 1, ntVerse: 23, summary: 'Sign of the child named "God With Us" explicitly cited at Jesus’ conception.' },
    { id: 'bethlehem', theme: 'Ruler Born in Bethlehem Ephrathah', category: 'Birth & Lineage', otRef: 'Micah 5:2', otBook: 'Micah', otBookIdx: 32, otChapter: 5, otVerse: 2, ntRef: 'Matthew 2:6', ntBook: 'Matthew', ntBookIdx: 39, ntChapter: 2, ntVerse: 6, summary: 'Prophesied 700 years prior — pinpoint village of the eternal ruler’s birth.' },
    { id: 'galilee-light', theme: 'Great Light Shines in Galilee of the Nations', category: 'Ministry', otRef: 'Isaiah 9:1–2', otBook: 'Isaiah', otBookIdx: 22, otChapter: 9, otVerse: 1, ntRef: 'Matthew 4:15–16', ntBook: 'Matthew', ntBookIdx: 39, ntChapter: 4, ntVerse: 16, summary: 'Zebulun and Naphtali — first regions devastated by Assyria — are first illuminated by Jesus’ ministry.' },
    { id: 'anointed-poor', theme: 'Spirit-Anointed to Preach Good News & Heal', category: 'Ministry', otRef: 'Isaiah 61:1', otBook: 'Isaiah', otBookIdx: 22, otChapter: 61, otVerse: 1, ntRef: 'Luke 4:18', ntBook: 'Luke', ntBookIdx: 41, ntChapter: 4, ntVerse: 18, summary: 'Jesus reads Isaiah 61 in Nazareth’s synagogue and declares: "Today this Scripture has been fulfilled."' },
    { id: 'donkey-king', theme: 'Humble King Riding into Jerusalem on a Colt', category: 'Passion & Cross', otRef: 'Zechariah 9:9', otBook: 'Zechariah', otBookIdx: 37, otChapter: 9, otVerse: 9, ntRef: 'Matthew 21:5', ntBook: 'Matthew', ntBookIdx: 39, ntChapter: 21, ntVerse: 5, summary: 'Palm Sunday triumphal entry fulfilling Zechariah’s portrait of the righteous, gentle King.' },
    { id: 'thirty-silver', theme: 'Valued & Betrayed for 30 Pieces of Silver', category: 'Passion & Cross', otRef: 'Zechariah 11:12–13', otBook: 'Zechariah', otBookIdx: 37, otChapter: 11, otVerse: 12, ntRef: 'Matthew 26:15', ntBook: 'Matthew', ntBookIdx: 39, ntChapter: 26, ntVerse: 15, summary: 'Thirty shekels weighed out for the Good Shepherd and cast to the potter in the Temple.' },
    { id: 'pierced-ps22', theme: 'Pierced Hands & Feet · Casting Lots for Garments', category: 'Passion & Cross', otRef: 'Psalm 22:16–18', otBook: 'Psalms', otBookIdx: 18, otChapter: 22, otVerse: 16, ntRef: 'John 19:24', ntBook: 'John', ntBookIdx: 42, ntChapter: 19, ntVerse: 24, summary: 'Written centuries before Roman crucifixion — Roman soldiers divide Jesus’ robe and cast lots.' },
    { id: 'suffering-servant', theme: 'Pierced for Our Transgressions & Silent Like a Lamb', category: 'Passion & Cross', otRef: 'Isaiah 53:5', otBook: 'Isaiah', otBookIdx: 22, otChapter: 53, otVerse: 5, ntRef: '1 Peter 2:24', ntBook: '1 Peter', ntBookIdx: 59, ntChapter: 2, ntVerse: 24, summary: 'The centerpiece substitutionary atonement chapter echoed across Acts 8, Romans 4, and 1 Peter 2.' },
    { id: 'resurrection-ps16', theme: 'Holy One Not Abandoned to Decay', category: 'Resurrection & Reign', otRef: 'Psalm 16:10', otBook: 'Psalms', otBookIdx: 18, otChapter: 16, otVerse: 10, ntRef: 'Acts 2:27', ntBook: 'Acts', ntBookIdx: 43, ntChapter: 2, ntVerse: 27, summary: 'Peter’s Pentecost sermon proves David foresaw the bodily resurrection of Messiah.' },
    { id: 'priest-king-ps110', theme: 'Seated at God’s Right Hand · Priest Forever (Melchizedek)', category: 'Resurrection & Reign', otRef: 'Psalm 110:1', otBook: 'Psalms', otBookIdx: 18, otChapter: 110, otVerse: 1, ntRef: 'Hebrews 1:13', ntBook: 'Hebrews', ntBookIdx: 57, ntChapter: 1, ntVerse: 13, summary: 'The single most frequently quoted Old Testament verse in the entire New Testament!' },
];

export const GOSPEL_HARMONY_EVENTS: GospelHarmonyEvent[] = [
    {
        id: 'gh-baptism', phase: 'Beginning of Ministry', title: 'Baptism of Jesus by John at the Jordan', location: 'Bethany beyond the Jordan',
        summary: 'All four Gospels testify to John’s witness and the Spirit descending like a dove upon Jesus.',
        parallels: [
            { gospel: 'Matthew', bookIdx: 39, chapter: 3, verse: 16, refLabel: 'Matt 3:16' },
            { gospel: 'Mark', bookIdx: 40, chapter: 1, verse: 10, refLabel: 'Mark 1:10' },
            { gospel: 'Luke', bookIdx: 41, chapter: 3, verse: 22, refLabel: 'Luke 3:22' },
            { gospel: 'John', bookIdx: 42, chapter: 1, verse: 32, refLabel: 'John 1:32' },
        ],
    },
    {
        id: 'gh-feed-5000', phase: 'Galilean Ministry', title: 'Feeding of the 5,000 (Five Loaves & Two Fish)', location: 'Near Bethsaida / Sea of Galilee',
        summary: 'The ONLY miracle (besides the Resurrection) recorded in all four Gospels!',
        parallels: [
            { gospel: 'Matthew', bookIdx: 39, chapter: 14, verse: 19, refLabel: 'Matt 14:19' },
            { gospel: 'Mark', bookIdx: 40, chapter: 6, verse: 41, refLabel: 'Mark 6:41' },
            { gospel: 'Luke', bookIdx: 41, chapter: 9, verse: 16, refLabel: 'Luke 9:16' },
            { gospel: 'John', bookIdx: 42, chapter: 6, verse: 11, refLabel: 'John 6:11' },
        ],
    },
    {
        id: 'gh-peter-confession', phase: 'Turning Point', title: 'Peter’s Great Confession of Christ', location: 'Caesarea Philippi / Galilee',
        summary: 'Peter declares Jesus to be the Christ, the Son of the living God.',
        parallels: [
            { gospel: 'Matthew', bookIdx: 39, chapter: 16, verse: 16, refLabel: 'Matt 16:16' },
            { gospel: 'Mark', bookIdx: 40, chapter: 8, verse: 29, refLabel: 'Mark 8:29' },
            { gospel: 'Luke', bookIdx: 41, chapter: 9, verse: 20, refLabel: 'Luke 9:20' },
            { gospel: 'John', bookIdx: 42, chapter: 6, verse: 69, refLabel: 'John 6:69' },
        ],
    },
    {
        id: 'gh-triumphal-entry', phase: 'Passion Week', title: 'Triumphal Entry into Jerusalem (Palm Sunday)', location: 'Mount of Olives → Jerusalem',
        summary: 'Crowds shout "Hosanna! Blessed is He who comes in the name of the Lord!"',
        parallels: [
            { gospel: 'Matthew', bookIdx: 39, chapter: 21, verse: 9, refLabel: 'Matt 21:9' },
            { gospel: 'Mark', bookIdx: 40, chapter: 11, verse: 9, refLabel: 'Mark 11:9' },
            { gospel: 'Luke', bookIdx: 41, chapter: 19, verse: 38, refLabel: 'Luke 19:38' },
            { gospel: 'John', bookIdx: 42, chapter: 12, verse: 13, refLabel: 'John 12:13' },
        ],
    },
    {
        id: 'gh-last-supper', phase: 'Passion Week', title: 'The Last Supper & Betrayal Foretold', location: 'Upper Room, Jerusalem',
        summary: 'Jesus institutes the New Covenant meal in His body and blood on Passover eve.',
        parallels: [
            { gospel: 'Matthew', bookIdx: 39, chapter: 26, verse: 26, refLabel: 'Matt 26:26' },
            { gospel: 'Mark', bookIdx: 40, chapter: 14, verse: 22, refLabel: 'Mark 14:22' },
            { gospel: 'Luke', bookIdx: 41, chapter: 22, verse: 19, refLabel: 'Luke 22:19' },
            { gospel: 'John', bookIdx: 42, chapter: 13, verse: 21, refLabel: 'John 13:21' },
        ],
    },
    {
        id: 'gh-crucifixion', phase: 'Passion Week', title: 'Crucifixion at Golgotha', location: 'Golgotha outside Jerusalem',
        summary: 'The King of the Jews bears the sin of the world between two criminals.',
        parallels: [
            { gospel: 'Matthew', bookIdx: 39, chapter: 27, verse: 35, refLabel: 'Matt 27:35' },
            { gospel: 'Mark', bookIdx: 40, chapter: 15, verse: 25, refLabel: 'Mark 15:25' },
            { gospel: 'Luke', bookIdx: 41, chapter: 23, verse: 33, refLabel: 'Luke 23:33' },
            { gospel: 'John', bookIdx: 42, chapter: 19, verse: 18, refLabel: 'John 19:18' },
        ],
    },
    {
        id: 'gh-resurrection', phase: 'Resurrection', title: 'The Empty Tomb & Resurrection Morning', location: 'Rock-Hewn Tomb in a Garden near Golgotha, Jerusalem (John 19:41)',
        summary: 'At dawn on the first day of the week, the stone is rolled away — "He is not here, for He has risen!"',
        parallels: [
            { gospel: 'Matthew', bookIdx: 39, chapter: 28, verse: 6, refLabel: 'Matt 28:6' },
            { gospel: 'Mark', bookIdx: 40, chapter: 16, verse: 6, refLabel: 'Mark 16:6' },
            { gospel: 'Luke', bookIdx: 41, chapter: 24, verse: 6, refLabel: 'Luke 24:6' },
            { gospel: 'John', bookIdx: 42, chapter: 20, verse: 1, refLabel: 'John 20:1' },
        ],
    },
];

export const BIBLICAL_COVENANTS: BiblicalCovenantEntry[] = [
    {
        id: 'cov-adamic', name: 'Edenic & Adamic Promise', mediator: 'Adam & Eve', parties: 'Creator God & All Humanity',
        nature: 'Unconditional (Promissory)', sign: 'Tree of Life / Garments of Skin',
        ratificationCeremony: 'God personally clothes Adam & Eve in garments of animal skin (Gen 3:21) — the first substitutionary shedding of blood!',
        obligationsAndClauses: 'Steward creation, be fruitful, guard Eden; after the Fall, promise of the coming Seed (Gen 3:15) amid toil until redemption.',
        keyCrossRefs: ['Gen 1:28', 'Gen 3:15', 'Gen 3:21', 'Rom 5:12–19', '1 Cor 15:45'],
        scriptureRef: 'Genesis 1:28; 3:15', bookIdx: 0, chapter: 3, verse: 15,
        corePromise: 'Dominion over creation & the woman’s Seed who will crush the serpent’s head.',
        christFulfillment: 'Jesus is the Last Adam restoring creation and defeating death (1 Cor 15:45).', color: '#10b981',
    },
    {
        id: 'cov-noahic', name: 'Noahic Covenant', mediator: 'Noah & All Living Creatures', parties: 'God, Noah’s Family & Every Living Creature',
        nature: 'Unconditional & Eternal', sign: 'The Rainbow (War-Bow Hung in the Clouds)',
        ratificationCeremony: 'Noah offers clean burnt offerings upon exiting the Ark (Gen 8:20); God hangs His "bow" (qeshet) pointing away from earth!',
        obligationsAndClauses: 'Sanctity of human life in God’s image (Gen 9:6); seasons, seedtime, and harvest guaranteed as long as earth endures.',
        keyCrossRefs: ['Gen 8:20–22', 'Gen 9:8–17', 'Isa 54:9', '2 Pet 3:5–9'],
        scriptureRef: 'Genesis 9:8–17', bookIdx: 0, chapter: 9, verse: 13,
        corePromise: 'Never again will floodwaters destroy all flesh; seasons and seedtime endure.',
        christFulfillment: 'Preserves the stage of human history until redemption is completed in Christ (2 Pet 3:9).', color: '#38bdf8',
    },
    {
        id: 'cov-abrahamic', name: 'Abrahamic Covenant', mediator: 'Abraham', parties: 'God & Abraham (plus his Seed)',
        nature: 'Unconditional & Eternal', sign: 'Circumcision (Gen 17:11)',
        ratificationCeremony: 'Smoking firepot & flaming torch (God alone!) passes between halved sacrificial animals while Abram sleeps (Gen 15:17) — proving God Himself bears the covenant curse!',
        obligationsAndClauses: 'Walk before God blamelessly & circumcise every male (Gen 17); God unconditionally swears Land, Offspring & Worldwide Blessing.',
        keyCrossRefs: ['Gen 12:1–3', 'Gen 15:6–18', 'Gen 17:7–11', 'Gal 3:8–16', 'Heb 6:13–18'],
        scriptureRef: 'Genesis 12:1–3; 15:18', bookIdx: 0, chapter: 12, verse: 3,
        corePromise: 'Land, countless offspring, and universal blessing to all nations of the earth.',
        christFulfillment: 'Christ is the singular Seed of Abraham blessing every nation by faith (Gal 3:16).', color: '#f59e0b',
    },
    {
        id: 'cov-mosaic', name: 'Mosaic / Sinai Covenant', mediator: 'Moses & Israel', parties: 'YHWH Suzerain King & Redeemed Nation of Israel',
        nature: 'Conditional (Bilateral)', sign: 'The Sabbath (Exod 31:13)',
        ratificationCeremony: 'Blood of young bulls dashed half on Sinai’s altar and half sprinkled over Israel ("Behold the blood of the covenant", Exod 24:8), followed by 70 elders eating before God on sapphire pavement!',
        obligationsAndClauses: 'Ten Commandments + Civil & Ceremonial Torah; structured like Ancient Near Eastern Suzerain-Vassal treaties with Deuteronomic blessings & curses (Deut 28).',
        keyCrossRefs: ['Exod 19:5–6', 'Exod 24:3–11', 'Deut 28', 'Matt 5:17', 'Gal 3:13–24'],
        scriptureRef: 'Exodus 19–24', bookIdx: 1, chapter: 19, verse: 5,
        corePromise: 'Israel called to be a kingdom of priests and holy nation through Torah obedience.',
        christFulfillment: 'Jesus fulfilled every jot of the Law perfectly and bore its curse on the cross (Matt 5:17; Gal 3:13).', color: '#ef4444',
    },
    {
        id: 'cov-priestly', name: 'Covenant of Perpetual Priesthood', mediator: 'Phinehas (House of Aaron)', parties: 'God & Phinehas / Faithful Priestly Line',
        nature: 'Unconditional (Promissory)', sign: 'Covenant of Peace & Sanctuary Service',
        ratificationCeremony: 'Pronounced directly by YHWH after Phinehas’ jealous intervention turned back the plague at Baal-Peor (Num 25:11–13).',
        obligationsAndClauses: 'Guard sanctuary holiness, teach Torah faithfully (Mal 2:5–7), and make atonement for Israel.',
        keyCrossRefs: ['Num 25:11–13', 'Ps 106:30–31', 'Mal 2:4–7', 'Heb 7:23–28'],
        scriptureRef: 'Numbers 25:12–13', bookIdx: 3, chapter: 25, verse: 13,
        corePromise: 'An enduring covenant of peace and faithful priestly mediation.',
        christFulfillment: 'Surpassed and perfected in Jesus’ eternal intercession after the order of Melchizedek (Heb 7:25).', color: '#a855f7',
    },
    {
        id: 'cov-davidic', name: 'Davidic Royal Covenant', mediator: 'King David', parties: 'YHWH & House of David',
        nature: 'Unconditional & Eternal', sign: 'Throne & City of Jerusalem (Zion)',
        ratificationCeremony: 'Spoken by Prophet Nathan in a night oracle (2 Sam 7); David sits before the Ark in awe ("Who am I, O Lord GOD?") and Psalm 89 seals it by divine oath.',
        obligationsAndClauses: 'Individual disobedient kings face fatherly discipline, yet God’s steadfast love (chesed) will NEVER depart from David’s royal throne.',
        keyCrossRefs: ['2 Sam 7:12–16', 'Ps 89:3–4, 28–37', 'Isa 9:6–7', 'Luke 1:32–33', 'Rev 22:16'],
        scriptureRef: '2 Samuel 7:12–16; Psalm 89', bookIdx: 9, chapter: 7, verse: 16,
        corePromise: 'David’s house, kingdom, and throne established forever before the LORD.',
        christFulfillment: 'Jesus the Son of David reigns forever as King of kings (Luke 1:32–33; Rev 19:16).', color: '#fbbf24',
    },
    {
        id: 'cov-new', name: 'The New Covenant in Christ', mediator: 'Jesus Messiah', parties: 'Triune God & All Redeemed Believers (Jew & Gentile)',
        nature: 'Unconditional & Eternal', sign: 'The Lord’s Cup & Indwelling Holy Spirit',
        ratificationCeremony: 'Instituted at the Last Supper ("This cup is the new covenant in My blood", Luke 22:20) and ratified permanently by Jesus’ death & resurrection at Calvary!',
        obligationsAndClauses: 'God Himself writes Torah onto regenerated hearts, pours out His Spirit (Ezek 36:26–27), and remembers our sins no more — received solely through faith in Christ.',
        keyCrossRefs: ['Jer 31:31–34', 'Ezek 36:26–27', 'Luke 22:20', '2 Cor 3:6', 'Heb 8:6–13'],
        scriptureRef: 'Jeremiah 31:31–34; Luke 22:20', bookIdx: 23, chapter: 31, verse: 31,
        corePromise: 'God’s Law written on human hearts, complete forgiveness of sins, and intimate knowledge of God.',
        christFulfillment: 'Ratified in Jesus’ blood at Calvary — open to Jew and Gentile alike (Heb 8:6–13).', color: '#ec4899',
    },
];

export const BIBLICAL_MUSICAL_INSTRUMENTS: BiblicalInstrumentEntry[] = [
    { id: 'inst-kinnor', name: 'Kinnor (David’s Lyre / Harp)', family: 'Strings', originalScript: 'כִּנּוֹר', transliteration: 'Kinnor', spokenPhonetic: 'keennor', strongsId: 'H3658', materials: 'Carved cypress/almug wood frame + 7–10 gut strings', biblicalRole: 'First instrument named in Scripture (Gen 4:21); David played it to soothe King Saul & lead Temple Psalms!', scriptureRef: 'Genesis 4:21; 1 Samuel 16:23; Psalm 150:3', bookIdx: 8, chapter: 16, verse: 23, highlight: 'Mentioned 42 times in the OT — bright, portable hand-lyre held while walking and singing.' },
    { id: 'inst-nevel', name: 'Nevel (10-Stringed Temple Harp)', family: 'Strings', originalScript: 'נֵבֶל', transliteration: 'Nevel / Psalterion', spokenPhonetic: 'nehvehl', strongsId: 'H5035', materials: 'Deep rounded soundbox ("skin-bottle" shape) with 10–12 bass strings', biblicalRole: 'Richer, deeper resonant counterpart to the kinnor used by Levitical choirs & Asaph’s orchestra.', scriptureRef: 'Psalm 33:2; 144:9; 150:3', bookIdx: 18, chapter: 33, verse: 2, highlight: '"Sing praises to Him with the ten-stringed harp (nevel asor)!"' },
    { id: 'inst-shofar', name: 'Shofar (Ram’s Horn Trumpet)', family: 'Wind & Brass', originalScript: 'שׁוֹפָר', transliteration: 'Shofar', spokenPhonetic: 'shofahr', strongsId: 'H7782', materials: 'Curved hollowed horn of a ram or kudu (no metallic mouthpiece)', biblicalRole: 'Sounded at Mount Sinai (Exod 19), Jericho’s falling walls (Josh 6), Year of Jubilee (Lev 25:9) & Feast of Trumpets!', scriptureRef: 'Exodus 19:16; Joshua 6:4; Leviticus 25:9', bookIdx: 5, chapter: 6, verse: 4, highlight: 'Appears 72 times in Scripture — still blown today across synagogues on Rosh Hashanah & Yom Kippur.' },
    { id: 'inst-chatsotsrah', name: 'Chatsotsrah (Twin Silver Trumpets)', family: 'Wind & Brass', originalScript: 'חֲצֹצְרָה', transliteration: 'Chatsotsrah', spokenPhonetic: 'khahtsohtsrah', strongsId: 'H2689', materials: 'Two straight ~18-inch trumpets hammered from pure silver with flared bells', biblicalRole: 'Commanded by God at Sinai for Aaron’s priests to assemble the camp, move out, sound battle alarm & announce New Moons!', scriptureRef: 'Numbers 10:1–10; 2 Chronicles 5:12', bookIdx: 3, chapter: 10, verse: 2, highlight: 'Depicted directly on the Arch of Titus in Rome carried from Herod’s Temple in AD 70!' },
    { id: 'inst-toph', name: 'Toph (Miriam’s Timbrel / Hand Drum)', family: 'Percussion', originalScript: 'תֹּף', transliteration: 'Toph', spokenPhonetic: 'tohf', strongsId: 'H8596', materials: 'Circular wooden hoop stretched tightly with goat or sheep skin', biblicalRole: 'Played by Miriam & Israel’s women celebrating the Red Sea crossing, David’s victory return & Psalm 150 praise!', scriptureRef: 'Exodus 15:20; Psalm 150:4', bookIdx: 1, chapter: 15, verse: 20, highlight: 'The rhythmic heartbeat of joyful victory dances across Israel.' },
    { id: 'inst-metsiltayim', name: 'Metsiltayim (Clashing Bronze Cymbals)', family: 'Percussion', originalScript: 'מְצִלְתַּיִם', transliteration: 'Metsiltayim', spokenPhonetic: 'mehtseeltahyeem', strongsId: 'H4700', materials: 'Paired cast bronze discs (both high-pitched & loud resonant cymbals)', biblicalRole: 'Played by Levitical choir conductors (Heman, Asaph, Ethan) to cue transitions in Temple worship!', scriptureRef: '1 Chronicles 15:19; Psalm 150:5', bookIdx: 18, chapter: 150, verse: 5, highlight: 'Psalm 150:5 distinguishes "sounding cymbals" and "loud clashing cymbals"!' },
    { id: 'inst-chalil', name: 'Chalil (Festive Reed Flute / Double Pipe)', family: 'Wind & Brass', originalScript: 'חָלִיל', transliteration: 'Chalil / Aulos', spokenPhonetic: 'khahleel', strongsId: 'H2485', materials: 'Hollowed reed, bone, or ivory double-pipe pierced with finger holes', biblicalRole: 'Accompanied joyful pilgrimage ascents to Jerusalem (Isa 30:29), royal coronations (1 Kgs 1:40) & solemn mourning (Matt 9:23).', scriptureRef: '1 Kings 1:40; Isaiah 30:29; Matthew 9:23', bookIdx: 10, chapter: 1, verse: 40, highlight: 'Played so loudly at Solomon’s coronation that "the earth split with their sound!"' },
    { id: 'inst-ugav', name: 'Ugav (Ancient Pastoral Pipe / Reed Organ)', family: 'Wind & Brass', originalScript: 'עוּגָב', transliteration: 'Ugav', spokenPhonetic: 'oogahv', strongsId: 'H5748', materials: 'Vertical pastoral flute or clustered panpipes', biblicalRole: 'Paired with the kinnor as humanity’s earliest wind instrument (Gen 4:21) and summoned in Psalm 150:4.', scriptureRef: 'Genesis 4:21; Job 21:12; Psalm 150:4', bookIdx: 0, chapter: 4, verse: 21, highlight: 'Appears in Genesis 4, Job 21 & 30, and closes the Psalter in Psalm 150:4!' },
];

export const PARABLES_AND_MIRACLES: ParableMiracleEntry[] = [
    { id: 'p-sower', kind: 'Parable', title: 'The Sower & Four Soils', theme: 'Kingdom Growth', location: 'Sea of Galilee', gospels: 'Matt · Mark · Luke', scriptureRef: 'Matthew 13:3–23', bookIdx: 39, chapter: 13, verse: 3, takeaway: 'The fruitfulness of God’s Word depends on the receptivity of the human heart.' },
    { id: 'p-mustard', kind: 'Parable', title: 'Mustard Seed & Leaven', theme: 'Kingdom Growth', location: 'Galilee', gospels: 'Matt · Mark · Luke', scriptureRef: 'Matthew 13:31–33', bookIdx: 39, chapter: 13, verse: 31, takeaway: 'God’s Kingdom starts invisibly small yet expands to shelter the nations.' },
    { id: 'p-treasure', kind: 'Parable', title: 'Hidden Treasure & Pearl of Great Price', theme: 'Kingdom Value', location: 'Galilee', gospels: 'Matthew', scriptureRef: 'Matthew 13:44–46', bookIdx: 39, chapter: 13, verse: 44, takeaway: 'Discovering Christ brings joy so overwhelming that every earthly cost feels small.' },
    { id: 'p-samaritan', kind: 'Parable', title: 'The Good Samaritan', theme: 'Mercy & Neighbor', location: 'Jerusalem–Jericho Road', gospels: 'Luke', scriptureRef: 'Luke 10:25–37', bookIdx: 41, chapter: 10, verse: 30, takeaway: 'True neighbor-love crosses ethnic and religious boundaries in costly compassion.' },
    { id: 'p-prodigal', kind: 'Parable', title: 'Lost Sheep, Lost Coin & Prodigal Son', theme: 'Father’s Grace', location: 'Perea', gospels: 'Luke', scriptureRef: 'Luke 15:11–32', bookIdx: 41, chapter: 15, verse: 20, takeaway: 'The Father runs to embrace the repentant sinner and pleads with the self-righteous older brother.' },
    { id: 'p-pharisee-tax', kind: 'Parable', title: 'Pharisee & Tax Collector', theme: 'Humility & Prayer', location: 'Perea / Temple imagery', gospels: 'Luke', scriptureRef: 'Luke 18:9–14', bookIdx: 41, chapter: 18, verse: 13, takeaway: 'Justification belongs not to self-congratulation but to humble cries for mercy.' },
    { id: 'p-unforgiving', kind: 'Parable', title: 'The Unforgiving Servant (10,000 Talents)', theme: 'Forgiveness', location: 'Capernaum', gospels: 'Matthew', scriptureRef: 'Matthew 18:23–35', bookIdx: 39, chapter: 18, verse: 24, takeaway: 'Forgiven an astronomical debt (10,000 talents ≈ 200,000 yrs’ wages!), we freely forgive others.' },
    { id: 'p-talents', kind: 'Parable', title: 'The Talents & Ten Virgins', theme: 'Stewardship & Watchfulness', location: 'Mount of Olives', gospels: 'Matthew', scriptureRef: 'Matthew 25:1–30', bookIdx: 39, chapter: 25, verse: 14, takeaway: 'Faithful expectancy invests every gift the Master entrusts until His return.' },
    { id: 'm-cana', kind: 'Miracle', title: 'Water Turned into Wine', theme: 'Creation Authority', location: 'Cana of Galilee', gospels: 'John (1st Sign)', scriptureRef: 'John 2:1–11', bookIdx: 42, chapter: 2, verse: 1, takeaway: 'Messiah brings the abundant joy of the New Covenant wedding feast.' },
    { id: 'm-storm', kind: 'Miracle', title: 'Calming the Storm on Galilee', theme: 'Nature', location: 'Sea of Galilee', gospels: 'Matt · Mark · Luke', scriptureRef: 'Mark 4:35–41', bookIdx: 40, chapter: 4, verse: 39, takeaway: 'Even wind and sea obey the voice of the Creator ("Who then is this?").' },
    { id: 'm-jairus', kind: 'Miracle', title: 'Bleeding Woman Healed & Jairus’ Daughter Raised', theme: 'Healing & Life', location: 'Capernaum', gospels: 'Matt · Mark · Luke', scriptureRef: 'Mark 5:21–43', bookIdx: 40, chapter: 5, verse: 41, takeaway: '"Talitha cumi" — faith touches His garment and death loosens its grip.' },
    { id: 'm-walk-water', kind: 'Miracle', title: 'Walking on the Sea', theme: 'Nature', location: 'Sea of Galilee', gospels: 'Matt · Mark · John', scriptureRef: 'Matthew 14:22–33', bookIdx: 39, chapter: 14, verse: 27, takeaway: '"Take heart; I AM (Ego Eimi); do not be afraid."' },
    { id: 'm-blind-born', kind: 'Miracle', title: 'Healing the Man Born Blind', theme: 'Light of the World', location: 'Pool of Siloam, Jerusalem', gospels: 'John', scriptureRef: 'John 9:1–41', bookIdx: 42, chapter: 9, verse: 25, takeaway: '"One thing I know: though I was blind, now I see!"' },
    { id: 'm-lazarus', kind: 'Miracle', title: 'Raising of Lazarus After Four Days', theme: 'Resurrection Power', location: 'Bethany', gospels: 'John (7th Sign)', scriptureRef: 'John 11:1–44', bookIdx: 42, chapter: 11, verse: 43, takeaway: '"I am the resurrection and the life" — previewing Jesus’ own triumph over the grave.' },
    { id: 'm-pentecost-lame', kind: 'Miracle', title: 'Healing at the Beautiful Gate (Apostolic)', theme: 'Name of Jesus', location: 'Jerusalem Temple', gospels: 'Acts', scriptureRef: 'Acts 3:1–10', bookIdx: 43, chapter: 3, verse: 6, takeaway: '"Silver and gold have I none, but what I have I give you: in the name of Jesus Christ, rise up and walk!"' },
];

export const ARCHAEOLOGY_WITNESSES: ArchaeologyWitnessEntry[] = [
    { id: 'dead-sea-scrolls', name: 'Great Isaiah Scroll (1QIsaᵃ — Dead Sea Scrolls)', dateApprox: '~125 BC', category: 'Biblical Manuscripts', discoveredAt: 'Qumran Cave 1, Dead Sea (1947)', museum: 'Shrine of the Book, Israel Museum', scriptureLink: 'Isaiah 1–66 (1,000 yrs older than medieval codices!)', bookIdx: 22, chapter: 53, verse: 5, significance: 'Complete 24-foot scroll of Isaiah matching our Masoretic Bible with stunning textual fidelity over a full millennium.', wikiTopic: 'Isaiah Scroll', commonsFile: 'File:Great Isaiah Scroll Ch53.jpg', licenseNote: 'Wikimedia Commons Public Domain', wikiUrl: 'https://commons.wikimedia.org/wiki/File:Great_Isaiah_Scroll_Ch53.jpg' },
    { id: 'met-ishtar-lion', name: 'Nebuchadnezzar II’s Babylon Striding Lion (Ishtar Gate)', dateApprox: '604–562 BC', category: 'OT Archaeology', discoveredAt: 'Processional Way, Babylon, Iraq', museum: 'The Metropolitan Museum of Art, New York', scriptureLink: 'Daniel 1–4; 7:4 (Babylon’s Winged Lion Empire!)', bookIdx: 26, chapter: 4, verse: 30, significance: 'Original glazed-brick relief panel lining Nebuchadnezzar’s royal Processional Way — literally seen by Daniel, Shadrach, Meshach, and Abednego in exile!', wikiTopic: 'Ishtar Gate', metObjectId: 322585, licenseNote: 'CC0 1.0 Public Domain · The Met Open Access', wikiUrl: 'https://www.metmuseum.org/art/collection/search/322585' },
    { id: 'met-nimrud-lamassu', name: 'Assyrian Winged Human-Headed Bull (Lamassu)', dateApprox: '883–859 BC', category: 'OT Archaeology', discoveredAt: 'Northwest Palace of Nimrud (Calah, Gen 10:11)', museum: 'The Metropolitan Museum of Art, New York', scriptureLink: 'Genesis 10:11; Ezekiel 1:10; Jonah 3', bookIdx: 25, chapter: 1, verse: 10, significance: 'Monumental gypsum guardian figure combining a human head, bull body, and eagle wings (paired at Nimrud doorways with winged lions) — illuminating the visual world of Assyria and Ezekiel’s cherubim imagery.', wikiTopic: 'Lamassu', metObjectId: 322608, licenseNote: 'CC0 1.0 Public Domain · The Met Open Access', wikiUrl: 'https://www.metmuseum.org/art/collection/search/322608' },
    { id: 'tel-dan-stele', name: 'Tel Dan Stele ("House of David" Inscription)', dateApprox: '~840 BC', category: 'OT Archaeology', discoveredAt: 'Tel Dan, Northern Israel (1993)', museum: 'Israel Museum, Jerusalem', scriptureLink: '2 Kings 8:28–29; 2 Sam 7:16 (Aramean stele naming bytdwd)', bookIdx: 11, chapter: 8, verse: 28, significance: 'First extrabiblical archaeological inscription explicitly naming the "House of David" (bytdwd) in connection with the battle against Israel & Judah.', wikiTopic: 'Tel Dan stele', licenseNote: 'Wikimedia Commons CC BY-SA', wikiUrl: 'https://en.wikipedia.org/wiki/Tel_Dan_stele' },
    { id: 'merneptah-stele', name: 'Merneptah Stele ("Israel" Inscription)', dateApprox: '~1208 BC', category: 'OT Archaeology', discoveredAt: 'Thebes, Egypt (1896)', museum: 'Egyptian Museum, Cairo', scriptureLink: 'Judges Era (Earliest non-biblical mention of Israel)', bookIdx: 6, chapter: 2, verse: 1, significance: 'Pharaoh Merneptah’s victory granite stele explicitly mentions "Israel" as a people already established in Canaan.', wikiTopic: 'Merneptah Stele', licenseNote: 'Wikimedia Commons Public Domain / CC BY-SA', wikiUrl: 'https://en.wikipedia.org/wiki/Merneptah_Stele' },
    { id: 'mesha-stele', name: 'Mesha Stele (Moabite Stone)', dateApprox: '~840 BC', category: 'OT Archaeology', discoveredAt: 'Dhiban, Jordan (1868)', museum: 'Louvre Museum, Paris', scriptureLink: '2 Kings 3:4–5 (King Mesha of Moab & House of Omri)', bookIdx: 11, chapter: 3, verse: 4, significance: 'Records Moab’s rebellion against Israel after Ahab’s death and includes the earliest clear Semitic/alphabetic extrabiblical occurrence of the divine name YHWH!', wikiTopic: 'Mesha Stele', licenseNote: 'Wikimedia Commons Public Domain / CC BY-SA', wikiUrl: 'https://en.wikipedia.org/wiki/Mesha_Stele' },
    { id: 'siloam-inscription', name: 'Hezekiah’s Tunnel & Siloam Inscription', dateApprox: '~701 BC', category: 'OT Archaeology', discoveredAt: 'City of David, Jerusalem (1880)', museum: 'Istanbul Archaeology Museums', scriptureLink: '2 Kings 20:20; 2 Chronicles 32:30', bookIdx: 11, chapter: 20, verse: 20, significance: 'Carved inside the 1,750-foot water tunnel dug from opposite ends to safeguard Jerusalem’s water during Sennacherib’s siege.', wikiTopic: 'Siloam inscription', licenseNote: 'Wikimedia Commons Public Domain / CC BY-SA', wikiUrl: 'https://en.wikipedia.org/wiki/Siloam_inscription' },
    { id: 'cyrus-cylinder', name: 'The Cyrus Cylinder', dateApprox: '539 BC', category: 'OT Archaeology', discoveredAt: 'Babylon, Iraq (1879)', museum: 'British Museum, London', scriptureLink: 'Ezra 1:1–4; Isaiah 45:1', bookIdx: 14, chapter: 1, verse: 2, significance: 'Confirms Cyrus the Great’s policy of repatriating displaced exiles and restoring sacred temples after taking Babylon.', wikiTopic: 'Cyrus Cylinder', licenseNote: 'Wikimedia Commons CC BY-SA 4.0', wikiUrl: 'https://en.wikipedia.org/wiki/Cyrus_Cylinder' },
    { id: 'pilate-stone', name: 'Pontius Pilate Limestone Inscription', dateApprox: 'AD 26–36', category: 'NT Archaeology', discoveredAt: 'Caesarea Maritima Theater (1961)', museum: 'Israel Museum, Jerusalem', scriptureLink: 'Luke 3:1; John 19:1', bookIdx: 42, chapter: 19, verse: 1, significance: 'Carved stone confirming Pontius Pilate’s exact historical title: "Pontius Pilatus, Prefect of Judaea."', wikiTopic: 'Pilate stone', licenseNote: 'Wikimedia Commons CC BY-SA', wikiUrl: 'https://en.wikipedia.org/wiki/Pilate_stone' },
    { id: 'caiaphas-ossuary', name: 'Caiaphas Family Ossuary', dateApprox: '1st Century AD', category: 'NT Archaeology', discoveredAt: 'Peace Forest, Jerusalem (1990)', museum: 'Israel Museum, Jerusalem', scriptureLink: 'Matthew 26:57; John 18:13', bookIdx: 39, chapter: 26, verse: 57, significance: 'Ornate limestone burial box inscribed "Joseph, son of Caiaphas" — the High Priest who presided over Jesus’ trial.', wikiTopic: 'Caiaphas ossuary', licenseNote: 'Wikimedia Commons CC BY-SA', wikiUrl: 'https://en.wikipedia.org/wiki/Caiaphas_ossuary' },
    { id: 'papyrus-p52', name: 'Rylands Library Papyrus P52 (John 18)', dateApprox: '~AD 125 (100–150)', category: 'Biblical Manuscripts', discoveredAt: 'Egypt (Published 1935)', museum: 'John Rylands Library, Manchester', scriptureLink: 'John 18:31–33, 37–38', bookIdx: 42, chapter: 18, verse: 37, significance: 'Oldest surviving New Testament manuscript fragment — copied within decades of the Apostle John’s lifetime!', wikiTopic: 'Rylands Library Papyrus P52', licenseNote: 'Wikimedia Commons Public Domain', wikiUrl: 'https://en.wikipedia.org/wiki/Rylands_Library_Papyrus_P52' },
    { id: 'codex-sinaiticus', name: 'Codex Sinaiticus', dateApprox: '~AD 330–360', category: 'Biblical Manuscripts', discoveredAt: 'St. Catherine’s Monastery, Sinai', museum: 'British Library & Partner Institutions', scriptureLink: 'Complete NT + Greek OT (LXX)', bookIdx: 42, chapter: 1, verse: 1, significance: 'Oldest surviving complete manuscript of the entire New Testament handwritten on fine parchment.', wikiTopic: 'Codex Sinaiticus', licenseNote: 'Wikimedia Commons Public Domain', wikiUrl: 'https://en.wikipedia.org/wiki/Codex_Sinaiticus' },
];
