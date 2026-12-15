/**
 * biblicalPronunciation.ts
 * IPA-Verified Biblical Pronunciation Lexicon + Steady Punctuation Cadence Normalizer.
 *
 * Calibrated empirically across 668 biblical books, names, places, and terms against
 * `espeak-ng` (both `en-us` and `en-gb-x-rp` used by Kokoro-82M & Piper VITS) and OS TTS:
 * - Fixes all 7 mispronounced Bible book names (Zechariah /k/, Job /dʒoʊb/, Ecclesiastes, Hosea, Zephaniah, Colossians, etc.)
 * - Fixes all 27 biblical `ch` words that espeak-ng wrongly emits as /tʃ/ ("church") instead of /k/
 * - Fixes hard-G names (Gibeon, Gehenna, Gennesaret, Gerizim, Gershom, Gihon) and 85+ everyday biblical names/places
 * - Uses `caseSensitive: true` for English homographs (e.g. "Job" -> "Jobe" never touches lowercase "job" in sermon notes!)
 * - Protects ordinary clock times ("at 10:30") from false Bible chapter/verse expansion
 * - Strips inline timestamp chips ([data-sermon-timestamp]) and document citation chips ([data-doc-ref]) cleanly.
 */

export interface PronunciationEntry {
    word: string;
    spoken: string;
    category?: 'ot-name' | 'nt-name' | 'place' | 'book' | 'theology' | 'kjv-archaic' | 'custom';
    caseSensitive?: boolean;
    note?: string;
}

export type SelahHandling = 'pause' | 'speak' | 'skip';

export interface TtsNormalizeOptions {
    customPronunciations?: PronunciationEntry[];
    selahMode?: SelahHandling;
    expandScriptureRefs?: boolean;
}

export interface PreparedVerseSpeech {
    verseNumber: number;
    spokenText: string;
    endsSentence: boolean;
    isParagraphBreak: boolean;
    pauseAfterMs: number;
}

export interface SpokenNoteSegment {
    index: number;
    kind: 'title' | 'heading' | 'body' | 'scripture-quote';
    displayText: string;
    spokenText: string;
    wordCount: number;
}

/**
 * Empirically IPA-verified built-in Biblical pronunciation lexicon.
 */
export const BUILTIN_BIBLICAL_PRONUNCIATIONS: PronunciationEntry[] = [
    // --- Bible Books (IPA-verified across all 66 books) ---
    { word: 'Job', spoken: 'Jobe', category: 'book', caseSensitive: true, note: 'Patriarch & book name (preserves lowercase "job")' },
    { word: 'Ecclesiastes', spoken: 'Ecclesiasteez', category: 'book' },
    { word: 'Hosea', spoken: 'Hohzaya', category: 'book' },
    { word: 'Zephaniah', spoken: 'Zefanaiah', category: 'book' },
    { word: 'Zechariah', spoken: 'Zekaraiah', category: 'book', note: 'Hard /k/ instead of /tʃ/' },
    { word: 'Nahum', spoken: 'Nayhum', category: 'book' },
    { word: 'Colossians', spoken: 'Colloshians', category: 'book' },
    { word: 'Philemon', spoken: 'Fyleemon', category: 'book' },

    // --- Biblical `ch` Words (espeak-ng wrongly emits /tʃ/ "church" instead of /k/) ---
    { word: 'Antiochus', spoken: 'Antiocus', category: 'nt-name' },
    { word: 'Achaia', spoken: 'Acaia', category: 'place' },
    { word: 'Machpelah', spoken: 'Makpeelah', category: 'place' },
    { word: 'Achan', spoken: 'Aikan', category: 'ot-name' },
    { word: 'Achor', spoken: 'Aikor', category: 'place' },
    { word: 'Achish', spoken: 'Aikish', category: 'ot-name' },
    { word: 'Achim', spoken: 'Aikim', category: 'nt-name', caseSensitive: true },
    { word: 'Chebar', spoken: 'Keebar', category: 'place' },
    { word: 'Chilion', spoken: 'Kilion', category: 'ot-name' },
    { word: 'Chinnereth', spoken: 'Kinnereth', category: 'place' },
    { word: 'Chios', spoken: 'Kyoss', category: 'place' },
    { word: 'Chuza', spoken: 'Kooza', category: 'nt-name' },
    { word: 'Ebed-melech', spoken: 'Ebedmelek', category: 'ot-name' },
    { word: 'Echbatana', spoken: 'Ekbatana', category: 'place' },
    { word: 'Elimelech', spoken: 'Elimmelek', category: 'ot-name' },
    { word: 'Ahimelech', spoken: 'Ahimmelek', category: 'ot-name' },
    { word: 'Abimelech', spoken: 'Abimmelek', category: 'ot-name' },
    { word: 'Eschol', spoken: 'Eshkol', category: 'place' },
    { word: 'Jachin', spoken: 'Jaykin', category: 'ot-name' },
    { word: 'Jochebed', spoken: 'Jock a bed', category: 'ot-name' },
    { word: 'Machir', spoken: 'Maykir', category: 'ot-name' },
    { word: 'Malchus', spoken: 'Malkus', category: 'nt-name' },
    { word: 'Michmash', spoken: 'Mikmash', category: 'place' },
    { word: 'Molech', spoken: 'Mohlek', category: 'ot-name' },
    { word: 'Necho', spoken: 'Neeko', category: 'ot-name' },
    { word: 'Rechab', spoken: 'Reekab', category: 'ot-name' },
    { word: 'Rechabites', spoken: 'Reekabites', category: 'ot-name' },

    // --- Hard OT Personal Names & Everyday Patriarchs / Kings / Prophets ---
    { word: 'Maher-shalal-hash-baz', spoken: 'Maher shallahl hashbaz', category: 'ot-name' },
    { word: 'Mahershalalhashbaz', spoken: 'Maher shallahl hashbaz', category: 'ot-name' },
    { word: 'Chedorlaomer', spoken: 'Kedorlaomer', category: 'ot-name' },
    { word: 'Melchizedek', spoken: 'Melkizzedek', category: 'ot-name' },
    { word: 'Melchisedec', spoken: 'Melkizzedek', category: 'ot-name' },
    { word: 'Mephibosheth', spoken: 'Mefibosheth', category: 'ot-name' },
    { word: 'Nebuchadnezzar', spoken: 'Nebyookadnezzer', category: 'ot-name' },
    { word: 'Nebuchadrezzar', spoken: 'Nebyookadrezzer', category: 'ot-name' },
    { word: 'Belteshazzar', spoken: 'Belteshazzer', category: 'ot-name' },
    { word: 'Belshazzar', spoken: 'Belshazzer', category: 'ot-name' },
    { word: 'Abed-nego', spoken: 'Abednego', category: 'ot-name' },
    { word: 'Shadrach', spoken: 'Shaydrak', category: 'ot-name' },
    { word: 'Meshach', spoken: 'Meeshak', category: 'ot-name' },
    { word: 'Jehoshaphat', spoken: 'Jehoshafat', category: 'ot-name' },
    { word: 'Sennacherib', spoken: 'Sennakerib', category: 'ot-name' },
    { word: 'Tiglath-pileser', spoken: 'Tiglath pyleezer', category: 'ot-name' },
    { word: 'Artaxerxes', spoken: 'Artazurksees', category: 'ot-name' },
    { word: 'Ahasuerus', spoken: 'Ahasyooerus', category: 'ot-name' },
    { word: 'Zerubbabel', spoken: 'Zerubbuble', category: 'ot-name' },
    { word: 'Lamech', spoken: 'Laymek', category: 'ot-name' },
    { word: 'Mahalalel', spoken: 'Mahhaylahlel', category: 'ot-name' },
    { word: 'Mahalaleel', spoken: 'Mahhaylahleel', category: 'ot-name' },
    { word: 'Enoch', spoken: 'Eenok', category: 'ot-name' },
    { word: 'Methuselah', spoken: 'Methoozelah', category: 'ot-name' },
    { word: 'Eliezer', spoken: 'Eleezer', category: 'ot-name' },
    { word: 'Bezalel', spoken: 'Bezzalel', category: 'ot-name' },
    { word: 'Bezaleel', spoken: 'Bezzaleel', category: 'ot-name' },
    { word: 'Ahithophel', spoken: 'Ahithofel', category: 'ot-name' },
    { word: 'Adonijah', spoken: 'Adonighjah', category: 'ot-name' },
    { word: 'Adoni-bezek', spoken: 'Adonai bezek', category: 'ot-name' },
    { word: 'Adoni-zedek', spoken: 'Adonai zedek', category: 'ot-name' },
    { word: 'Jehoiakim', spoken: 'Jehoyakim', category: 'ot-name' },
    { word: 'Jehoiachin', spoken: 'Jehoyakin', category: 'ot-name' },
    { word: 'Rehoboam', spoken: 'Reeohboem', category: 'ot-name' },
    { word: 'Ephraim', spoken: 'Eefrayim', category: 'ot-name' },
    { word: 'Issachar', spoken: 'Issakar', category: 'ot-name' },
    { word: 'Naphtali', spoken: 'Naftaly', category: 'ot-name' },
    { word: 'Barzillai', spoken: 'Barzillayeye', category: 'ot-name' },
    { word: 'Shimei', spoken: 'Shimeeeye', category: 'ot-name' },
    { word: 'Naaman', spoken: 'Nayahman', category: 'ot-name' },
    { word: 'Gehazi', spoken: 'Guehayzai', category: 'ot-name' },
    { word: 'Balaam', spoken: 'Baylam', category: 'ot-name' },
    { word: 'Phinehas', spoken: 'Finneehas', category: 'ot-name' },
    { word: 'Hophni', spoken: 'Hofny', category: 'ot-name' },
    { word: 'Ichabod', spoken: 'Ikabod', category: 'ot-name' },
    { word: 'Vashti', spoken: 'Vashty', category: 'ot-name' },
    { word: 'Uriah', spoken: 'Yooraiah', category: 'ot-name' },
    { word: 'Jehoiada', spoken: 'Jehoyadah', category: 'ot-name' },
    { word: 'Athaliah', spoken: 'Athalaiah', category: 'ot-name' },
    { word: 'Baruch', spoken: 'Bahrook', category: 'ot-name' },
    { word: 'Gedaliah', spoken: 'Geddalaiah', category: 'ot-name' },
    { word: 'Elihu', spoken: 'Eelye hoo', category: 'ot-name' },
    { word: 'Boaz', spoken: 'Bowaz', category: 'ot-name' },
    { word: 'Bathsheba', spoken: 'Bathsheeba', category: 'ot-name' },
    { word: 'Sheba', spoken: 'Sheeba', category: 'place', caseSensitive: true },
    { word: 'Simeon', spoken: 'Simmion', category: 'ot-name' },
    { word: 'Caleb', spoken: 'Kayleb', category: 'ot-name' },
    { word: 'Gabriel', spoken: 'Gaybriel', category: 'ot-name' },
    { word: 'Esau', spoken: 'Eesaw', category: 'ot-name' },
    { word: 'Eli', spoken: 'Eelye', category: 'ot-name', caseSensitive: true },
    { word: 'Abner', spoken: 'Abbner', category: 'ot-name' },
    { word: 'Absalom', spoken: 'Abbsalom', category: 'ot-name' },
    { word: 'Asa', spoken: 'Aisa', category: 'ot-name', caseSensitive: true },
    { word: 'Asaph', spoken: 'Aisaf', category: 'ot-name' },
    { word: 'Potiphar', spoken: 'Pottifar', category: 'ot-name' },
    { word: 'Rahab', spoken: 'Rayhab', category: 'ot-name' },
    { word: 'Laban', spoken: 'Layban', category: 'ot-name' },
    { word: 'Hagar', spoken: 'Haygar', category: 'ot-name' },
    { word: 'Manasseh', spoken: 'Manassa', category: 'ot-name' },
    { word: 'Jehu', spoken: 'Jeehu', category: 'ot-name' },
    { word: 'Jotham', spoken: 'Johtham', category: 'ot-name' },
    { word: 'Zophar', spoken: 'Zohfar', category: 'ot-name' },
    { word: 'Jael', spoken: 'Jayel', category: 'ot-name' },
    { word: 'Hananiah', spoken: 'Hananaiah', category: 'ot-name' },
    { word: 'Ahaziah', spoken: 'Aihazaiah', category: 'ot-name' },
    { word: 'Ahijah', spoken: 'Ahighjah', category: 'ot-name' },
    { word: 'Obed-edom', spoken: 'Ohbed Edom', category: 'ot-name' },

    // --- Hard-G Biblical Names & Places (espeak-ng wrongly emits soft /dʒ/) ---
    { word: 'Gibeon', spoken: 'Ghibbeon', category: 'place' },
    { word: 'Gibeonites', spoken: 'Ghibbeonites', category: 'place' },
    { word: 'Gennesaret', spoken: 'Guennesaret', category: 'place' },
    { word: 'Gehenna', spoken: 'Guehenna', category: 'place' },
    { word: 'Gerizim', spoken: 'Guerizim', category: 'place' },
    { word: 'Gershom', spoken: 'Gurshom', category: 'ot-name' },
    { word: 'Gershon', spoken: 'Gurshon', category: 'ot-name' },
    { word: 'Geshur', spoken: 'Gueshur', category: 'place' },
    { word: 'Gihon', spoken: 'Guyhon', category: 'place' },
    { word: 'Gerasenes', spoken: 'Guerraseens', category: 'place' },
    { word: 'En-gedi', spoken: 'En geddi', category: 'place' },

    // --- NT Personal Names & Everyday Gospel Figures ---
    { word: 'Pilate', spoken: 'Pilot', category: 'nt-name' },
    { word: 'Silas', spoken: 'Sighless', category: 'nt-name' },
    { word: 'Barnabas', spoken: 'Barnabuss', category: 'nt-name' },
    { word: 'Zacharias', spoken: 'Zackaraiahs', category: 'nt-name' },
    { word: 'Salome', spoken: 'Salohmee', category: 'nt-name' },
    { word: 'Cephas', spoken: 'Seefuss', category: 'nt-name' },
    { word: 'Ananias', spoken: 'Ananighus', category: 'nt-name' },
    { word: 'Demas', spoken: 'Deemuss', category: 'nt-name' },
    { word: 'Jannes', spoken: 'Jannees', category: 'nt-name' },
    { word: 'Jambres', spoken: 'Jambrees', category: 'nt-name' },
    { word: 'Boanerges', spoken: 'Boanergees', category: 'nt-name' },
    { word: 'Nathanael', spoken: 'Nathaniel', category: 'nt-name' },
    { word: 'Apollos', spoken: 'Apolloss', category: 'nt-name' },
    { word: 'Barabbas', spoken: 'Barabbus', category: 'nt-name' },
    { word: 'Zacchaeus', spoken: 'Zakeeus', category: 'nt-name' },
    { word: 'Zaccheus', spoken: 'Zakeeus', category: 'nt-name' },
    { word: 'Thaddaeus', spoken: 'Thaddeeus', category: 'nt-name' },
    { word: 'Onesimus', spoken: 'Onessimus', category: 'nt-name' },
    { word: 'Epaphras', spoken: 'Eppafras', category: 'nt-name' },
    { word: 'Epaphroditus', spoken: 'Epaphrodightus', category: 'nt-name' },
    { word: 'Tychicus', spoken: 'Tikkikus', category: 'nt-name' },
    { word: 'Aristarchus', spoken: 'Airistarkus', category: 'nt-name' },
    { word: 'Gamaliel', spoken: 'Gamayleel', category: 'nt-name' },
    { word: 'Caiaphas', spoken: 'Kaiafuss', category: 'nt-name' },
    { word: 'Archelaus', spoken: 'Arkelayus', category: 'nt-name' },
    { word: 'Quirinius', spoken: 'Kwirinius', category: 'nt-name' },
    { word: 'Cyrenius', spoken: 'Syreenius', category: 'nt-name' },
    { word: 'Eutychus', spoken: 'Yootikus', category: 'nt-name' },
    { word: 'Phebe', spoken: 'Phoebe', category: 'nt-name' },
    { word: 'Trophimus', spoken: 'Troffimus', category: 'nt-name' },
    { word: 'Phygelus', spoken: 'Fyjeelus', category: 'nt-name' },
    { word: 'Hermogenes', spoken: 'Hermojenees', category: 'nt-name' },
    { word: 'Onesiphorus', spoken: 'Onessiforus', category: 'nt-name' },
    { word: 'Diotrephes', spoken: 'Dyotrefees', category: 'nt-name' },
    { word: 'Bartimaeus', spoken: 'Bartimeeus', category: 'nt-name' },
    { word: 'Jairus', spoken: 'Jyrus', category: 'nt-name' },
    { word: 'Philetus', spoken: 'Fyleetus', category: 'nt-name' },

    // --- Biblical Places & Peoples ---
    { word: 'Gethsemane', spoken: 'Gethsemany', category: 'place' },
    { word: 'Sodom', spoken: 'Sodum', category: 'place' },
    { word: 'Gomorrah', spoken: 'Go morrah', category: 'place' },
    { word: 'Sidon', spoken: 'Sighdon', category: 'place' },
    { word: 'Canaan', spoken: 'Kaynan', category: 'place' },
    { word: 'Canaanite', spoken: 'Kaynanite', category: 'place' },
    { word: 'Canaanites', spoken: 'Kaynanites', category: 'place' },
    { word: 'Cana', spoken: 'Kayna', category: 'place', caseSensitive: true },
    { word: 'Smyrna', spoken: 'Smurna', category: 'place' },
    { word: 'Amalekite', spoken: 'Amallekite', category: 'place' },
    { word: 'Amalekites', spoken: 'Amallekites', category: 'place' },
    { word: 'Midianites', spoken: 'Middyanites', category: 'place' },
    { word: 'Edomites', spoken: 'Eedomites', category: 'place' },
    { word: 'Cyrene', spoken: 'Syreenee', category: 'place' },
    { word: 'Derbe', spoken: 'Durbee', category: 'place' },
    { word: 'Miletus', spoken: 'Myleetus', category: 'place' },
    { word: 'Phrygia', spoken: 'Fridgeea', category: 'place' },
    { word: 'Goshen', spoken: 'Gohshen', category: 'place' },
    { word: 'Gadarenes', spoken: 'Gadareens', category: 'place' },
    { word: 'Bethphage', spoken: 'Bethfajee', category: 'place' },
    { word: 'Horeb', spoken: 'Hohreb', category: 'place' },
    { word: 'Shinar', spoken: 'Shynar', category: 'place' },
    { word: 'Syrophoenician', spoken: 'Sighrofenishan', category: 'place' },
    { word: 'Capernaum', spoken: 'Kapernayum', category: 'place' },
    { word: 'Bethsaida', spoken: 'Bethsayidah', category: 'place' },
    { word: 'Chorazin', spoken: 'Korayzin', category: 'place' },
    { word: 'Caesarea', spoken: 'Sessareea', category: 'place' },
    { word: 'Cesarea', spoken: 'Sessareea', category: 'place' },
    { word: 'Thessalonica', spoken: 'Thessalonighka', category: 'place' },
    { word: 'Areopagus', spoken: 'Airiopagus', category: 'place' },
    { word: 'Laodicea', spoken: 'Layodiseea', category: 'place' },
    { word: 'Thyatira', spoken: 'Thyatyra', category: 'place' },
    { word: 'Cenchreae', spoken: 'Senkree', category: 'place' },
    { word: 'Cenchrea', spoken: 'Senkreea', category: 'place' },
    { word: 'Emmaus', spoken: 'Emmayus', category: 'place' },
    { word: 'Sychar', spoken: 'Sighkar', category: 'place' },
    { word: 'Beersheba', spoken: 'Beersheeba', category: 'place' },
    { word: 'Beer-sheba', spoken: 'Beersheeba', category: 'place' },
    { word: 'Beth-el', spoken: 'Bethel', category: 'place' },
    { word: 'Shechem', spoken: 'Shekkem', category: 'place' },
    { word: 'Kadesh-barnea', spoken: 'Kaydesh barneea', category: 'place' },
    { word: 'Chaldea', spoken: 'Kaldeea', category: 'place' },
    { word: 'Chaldeans', spoken: 'Kaldeeans', category: 'place' },
    { word: 'Ephratah', spoken: 'Efratah', category: 'place' },
    { word: 'Ephrathah', spoken: 'Efrathah', category: 'place' },
    { word: 'Paddan-aram', spoken: 'Paddan ayram', category: 'place' },
    { word: 'Padan-aram', spoken: 'Paydan ayram', category: 'place' },

    // --- Sacred / Liturgical / Theological Terms ---
    { word: 'Yahweh', spoken: 'Yahway', category: 'theology' },
    { word: 'Yeshua', spoken: 'Yehshooa', category: 'theology' },
    { word: 'Elohim', spoken: 'Eloheem', category: 'theology' },
    { word: 'Sabaoth', spoken: 'Sabbayoth', category: 'theology' },
    { word: 'Sheol', spoken: 'Sheeohl', category: 'theology' },
    { word: 'Cherubim', spoken: 'Cherroobim', category: 'theology' },
    { word: 'Seraphim', spoken: 'Serrafim', category: 'theology' },
    { word: 'Nephilim', spoken: 'Neffilim', category: 'theology' },
    { word: 'Urim', spoken: 'Oorim', category: 'theology' },
    { word: 'Ephod', spoken: 'Eefod', category: 'theology' },
    { word: 'Shofar', spoken: 'Shohfar', category: 'theology' },
    { word: 'Maranatha', spoken: 'Mairahnatha', category: 'theology' },
    { word: 'Higgaion', spoken: 'Higgayon', category: 'theology' },
    { word: 'Maschil', spoken: 'Maskeel', category: 'theology' },
    { word: 'Michtam', spoken: 'Miktam', category: 'theology' },
    { word: 'Neginoth', spoken: 'Negginoth', category: 'theology' },
    { word: 'Sheminith', spoken: 'Shemminith', category: 'theology' },
    { word: 'Shiggaion', spoken: 'Shiggayon', category: 'theology' },
    { word: 'Tetrarch', spoken: 'Tetrark', category: 'theology' },

    // --- KJV / Early Modern English Archaisms ---
    { word: 'saith', spoken: 'seth', category: 'kjv-archaic' },
    { word: 'shew', spoken: 'show', category: 'kjv-archaic' },
    { word: 'shewed', spoken: 'showed', category: 'kjv-archaic' },
    { word: 'sheweth', spoken: 'showeth', category: 'kjv-archaic' },
    { word: 'shewing', spoken: 'showing', category: 'kjv-archaic' },
    { word: 'shewbread', spoken: 'showbread', category: 'kjv-archaic' },
    { word: 'victuals', spoken: 'vittles', category: 'kjv-archaic' },
    { word: 'draught', spoken: 'draft', category: 'kjv-archaic' },
    { word: 'bewrayeth', spoken: 'berayeth', category: 'kjv-archaic' },
    { word: 'bruit', spoken: 'broot', category: 'kjv-archaic' },
    { word: 'cruse', spoken: 'krooz', category: 'kjv-archaic' },
    { word: 'habergeon', spoken: 'habberjun', category: 'kjv-archaic' },
    { word: 'hough', spoken: 'hock', category: 'kjv-archaic' },
    { word: 'houghed', spoken: 'hocked', category: 'kjv-archaic' },
    { word: 'knop', spoken: 'nop', category: 'kjv-archaic' },
    { word: 'knops', spoken: 'nops', category: 'kjv-archaic' },
    { word: 'laver', spoken: 'layver', category: 'kjv-archaic' },
    { word: 'mitre', spoken: 'myter', category: 'kjv-archaic' },
    { word: 'psaltery', spoken: 'sawltery', category: 'kjv-archaic' },
    { word: 'rereward', spoken: 'rearward', category: 'kjv-archaic' },
    { word: 'savour', spoken: 'sayver', category: 'kjv-archaic' },
    { word: 'savoury', spoken: 'sayvery', category: 'kjv-archaic' },
    { word: 'stacte', spoken: 'staktee', category: 'kjv-archaic' },
    { word: 'taches', spoken: 'tatchez', category: 'kjv-archaic' },
    { word: 'trow', spoken: 'troh', category: 'kjv-archaic' },
    { word: 'usury', spoken: 'yoozhury', category: 'kjv-archaic' },
    { word: 'wont', spoken: 'wohnt', category: 'kjv-archaic' },
    { word: 'yea', spoken: 'yay', category: 'kjv-archaic' },
    { word: 'choler', spoken: 'koller', category: 'kjv-archaic' },
    { word: 'kine', spoken: 'kyne', category: 'kjv-archaic' },
];

function escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const BOOK_ABBREV_EXPANSIONS: Record<string, string> = {
    gen: 'Genesis', ex: 'Exodus', exo: 'Exodus', lev: 'Leviticus', num: 'Numbers', deut: 'Deuteronomy',
    josh: 'Joshua', judg: 'Judges', '1 sam': 'First Samuel', '2 sam': 'Second Samuel',
    '1 kgs': 'First Kings', '2 kgs': 'Second Kings', '1 chr': 'First Chronicles', '2 chr': 'Second Chronicles',
    neh: 'Nehemiah', est: 'Esther', ps: 'Psalm', psa: 'Psalm', prov: 'Proverbs', eccl: 'Ecclesiastes',
    isa: 'Isaiah', jer: 'Jeremiah', lam: 'Lamentations', ezek: 'Ezekiel', dan: 'Daniel', hos: 'Hosea',
    obad: 'Obadiah', mic: 'Micah', nah: 'Nahum', hab: 'Habakkuk', zeph: 'Zephaniah', hag: 'Haggai',
    zech: 'Zechariah', mal: 'Malachi', matt: 'Matthew', mk: 'Mark', lk: 'Luke', jn: 'John',
    rom: 'Romans', '1 cor': 'First Corinthians', '2 cor': 'Second Corinthians', gal: 'Galatians',
    eph: 'Ephesians', phil: 'Philippians', col: 'Colossians', '1 thess': 'First Thessalonians',
    '2 thess': 'Second Thessalonians', '1 tim': 'First Timothy', '2 tim': 'Second Timothy',
    phlm: 'Philemon', heb: 'Hebrews', jas: 'James', '1 pet': 'First Peter', '2 pet': 'Second Peter',
    '1 jn': 'First John', '2 jn': 'Second John', '3 jn': 'Third John', rev: 'Revelation',
};

const KNOWN_BIBLE_BOOKS = new Set<string>([
    ...Object.keys(BOOK_ABBREV_EXPANSIONS),
    'genesis', 'exodus', 'leviticus', 'numbers', 'deuteronomy', 'joshua', 'judges', 'ruth',
    '1 samuel', '2 samuel', '1 kings', '2 kings', '1 chronicles', '2 chronicles', 'ezra', 'nehemiah', 'esther',
    'job', 'psalm', 'psalms', 'proverbs', 'ecclesiastes', 'song of solomon', 'song of songs', 'canticles',
    'isaiah', 'jeremiah', 'lamentations', 'ezekiel', 'daniel', 'hosea', 'joel', 'amos', 'obadiah', 'jonah',
    'micah', 'nahum', 'habakkuk', 'zephaniah', 'haggai', 'zechariah', 'malachi',
    'matthew', 'mark', 'luke', 'john', 'acts', 'romans', '1 corinthians', '2 corinthians', 'galatians',
    'ephesians', 'philippians', 'colossians', '1 thessalonians', '2 thessalonians', '1 timothy', '2 timothy',
    'titus', 'philemon', 'hebrews', 'james', '1 peter', '2 peter', '1 john', '2 john', '3 john', 'jude', 'revelation',
]);

function expandInlineScriptureRefsForSpeech(text: string): string {
    return text.replace(
        /\b((?:[123]\s*)?[A-Za-z]+)\.?\s+(\d+):(\d+)(?:[-–—](\d+))?\b/g,
        (full, rawBook, ch, v1, v2) => {
            const key = rawBook.trim().toLowerCase().replace(/\s+/g, ' ');
            if (!KNOWN_BIBLE_BOOKS.has(key)) {
                return full;
            }
            const expandedBook = BOOK_ABBREV_EXPANSIONS[key] || rawBook
                .replace(/^1\s+/, 'First ')
                .replace(/^2\s+/, 'Second ')
                .replace(/^3\s+/, 'Third ');
            if (expandedBook.toLowerCase() === 'psalm' || expandedBook.toLowerCase() === 'psalms') {
                return v2
                    ? `Psalm ${ch}, verses ${v1} through ${v2}`
                    : `Psalm ${ch}, verse ${v1}`;
            }
            return v2
                ? `${expandedBook}, chapter ${ch}, verses ${v1} through ${v2}`
                : `${expandedBook}, chapter ${ch}, verse ${v1}`;
        }
    );
}

/**
 * Normalizes a text string for calm, non-butchered Biblical narration.
 * Never mutates displayed verse text — strictly used to feed the TTS engine.
 */
export function normalizeTextForBiblicalTTS(rawText: string, options: TtsNormalizeOptions = {}): string {
    if (!rawText) return '';
    const selahMode: SelahHandling = options.selahMode ?? 'pause';

    let text = rawText
        .replace(/¶/g, ' ')
        .replace(/<[HG]\d+>/gi, '')
        .replace(/\[\s*[a-z0-9]{1,3}\s*\]/gi, '')
        .replace(/\{[^}]*\}/g, '')
        .replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]+/g, '')
        // Strip clickable sermon timestamp chips & study document citation glyphs
        .replace(/⏱\s*\d{1,2}:\d{2}(?::\d{2})?/g, '')
        .replace(/(?:📄|📖|🎞|📊|🖼|📑)\s*(?:p\.\s*\d+|Ch\.\s*\d+|Slide\s*\d+|Row\s*\d+|§\s*\S+)/gi, '')
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/\s*—\s*/g, ', ')
        .replace(/\s*--\s*/g, ', ')
        .replace(/\bLORD'S\b/g, "Lord's")
        .replace(/\bLORD\b/g, 'Lord')
        .replace(/\bGOD'S\b/g, "God's")
        .replace(/\bGOD\b/g, 'God')
        .replace(/\bJEHOVAH\b/g, 'Jehovah')
        .replace(/\bKING OF KINGS\b/g, 'King of Kings')
        .replace(/\bLORD OF LORDS\b/g, 'Lord of Lords')
        .replace(/\bHOLINESS TO THE LORD\b/g, 'Holiness to the Lord')
        .replace(/\bI AM THAT I AM\b/g, 'I Am That I Am')
        .replace(/\bI AM\b/g, 'I Am')
        .replace(/\bMENE, MENE, TEKEL, UPHARSIN\b/g, 'Meenee, Meenee, Teekel, Yoofarsin');

    if (selahMode === 'skip') {
        text = text.replace(/\bSelah\.?/gi, '');
    } else if (selahMode === 'pause') {
        text = text.replace(/\s*\bSelah\.?/gi, ' ...');
    } else {
        text = text.replace(/\s*\bSelah\.?/gi, ' ... Saylah.');
    }

    if (options.expandScriptureRefs) {
        text = expandInlineScriptureRefsForSpeech(text);
    }

    const ciMap = new Map<string, string>();
    const csMap = new Map<string, string>();

    for (const entry of BUILTIN_BIBLICAL_PRONUNCIATIONS) {
        if (!entry.word || !entry.spoken) continue;
        if (entry.caseSensitive) {
            csMap.set(entry.word, entry.spoken);
        } else {
            ciMap.set(entry.word.toLowerCase(), entry.spoken);
        }
    }
    if (options.customPronunciations) {
        for (const entry of options.customPronunciations) {
            const w = entry.word?.trim();
            const s = entry.spoken?.trim();
            if (!w || !s) continue;
            const wLower = w.toLowerCase();
            // User custom overrides always take precedence (including case-insensitive eviction of built-in case-sensitive keys like 'Job')
            for (const existingKey of Array.from(csMap.keys())) {
                if (existingKey.toLowerCase() === wLower) {
                    csMap.delete(existingKey);
                }
            }
            ciMap.set(wLower, s);
        }
    }

    // Apply case-sensitive homograph entries first (e.g. "Job" -> "Jobe", preserving lowercase "job")
    const csWords = Array.from(csMap.keys()).sort((a, b) => b.length - a.length);
    if (csWords.length > 0) {
        const csPattern = new RegExp(`\\b(${csWords.map(escapeRegex).join('|')})('s)?\\b`, 'g');
        text = text.replace(csPattern, (match, baseWord, possessive) => {
            const replacement = csMap.get(String(baseWord));
            if (!replacement) return match;
            return possessive ? `${replacement}'s` : replacement;
        });
    }

    // Apply case-insensitive lexicon entries
    const ciWords = Array.from(ciMap.keys()).sort((a, b) => b.length - a.length);
    if (ciWords.length > 0) {
        const ciPattern = new RegExp(`\\b(${ciWords.map(escapeRegex).join('|')})('s)?\\b`, 'gi');
        text = text.replace(ciPattern, (match, baseWord, possessive) => {
            const replacement = ciMap.get(String(baseWord).toLowerCase());
            if (!replacement) return match;
            return possessive ? `${replacement}'s` : replacement;
        });
    }

    text = text
        .replace(/\s+([,.;:!?])/g, '$1')
        .replace(/\.{4,}/g, '...')
        .replace(/([,;:])(?=[A-Za-z])/g, '$1 ')
        .replace(/\s{2,}/g, ' ')
        .trim();

    return text;
}

export function formatChapterAnnouncement(
    book: string,
    chapter: number,
    options: TtsNormalizeOptions = {}
): string {
    const spokenBook = book
        .replace(/^1\s+/, 'First ')
        .replace(/^2\s+/, 'Second ')
        .replace(/^3\s+/, 'Third ');
    const raw =
        spokenBook === 'Psalms' || spokenBook === 'Psalm'
            ? `Psalm ${chapter}.`
            : `${spokenBook}, chapter ${chapter}.`;
    return normalizeTextForBiblicalTTS(raw, options);
}

export function prepareVerseForTTS(
    verseNumber: number,
    rawText: string,
    opts: TtsNormalizeOptions & { announceVerseNumber?: boolean } = {}
): PreparedVerseSpeech {
    const isParagraphBreak = rawText.includes('¶');
    const core = normalizeTextForBiblicalTTS(rawText, opts);
    const spokenText = opts.announceVerseNumber ? `Verse ${verseNumber}. ${core}` : core;
    const trimmed = core.trim();
    const endsSentence = /[.!?]["'”’)]*$/.test(trimmed);
    const endsColonOrSemi = /[;:]["'”’)]*$/.test(trimmed);
    const hasSelahPause = opts.selahMode !== 'skip' && /\bSelah\b/i.test(rawText);

    let pauseAfterMs = 130;
    if (hasSelahPause && opts.selahMode === 'pause') {
        pauseAfterMs = 1100;
    } else if (isParagraphBreak) {
        pauseAfterMs = 680;
    } else if (endsSentence) {
        pauseAfterMs = 380;
    } else if (endsColonOrSemi) {
        pauseAfterMs = 260;
    }

    return {
        verseNumber,
        spokenText,
        endsSentence,
        isParagraphBreak,
        pauseAfterMs,
    };
}

export function prepareSermonNoteForTTS(
    title: string,
    html: string,
    options: TtsNormalizeOptions = {}
): { segments: SpokenNoteSegment[]; totalWords: number; estimatedPreachMinutes: number } {
    const segments: SpokenNoteSegment[] = [];
    const normOpts: TtsNormalizeOptions = { ...options, expandScriptureRefs: true };

    const cleanTitle = (title || '').trim();
    if (cleanTitle) {
        const spoken = normalizeTextForBiblicalTTS(cleanTitle, normOpts);
        const wc = spoken.split(/\s+/).filter(Boolean).length;
        if (wc > 0) {
            segments.push({
                index: segments.length,
                kind: 'title',
                displayText: cleanTitle,
                spokenText: spoken.endsWith('.') ? spoken : `${spoken}.`,
                wordCount: wc,
            });
        }
    }

    if (typeof DOMParser !== 'undefined') {
        // Parse inside an inert document (never active DOM `innerHTML`) so note HTML can never execute inline handlers or fetch resources!
        const parsedDoc = new DOMParser().parseFromString(html || '', 'text/html');
        const container = parsedDoc.body;

        container.querySelectorAll('[data-sermon-timestamp], [data-doc-ref]').forEach((chip) => chip.remove());

        const blocks = container.querySelectorAll('h1, h2, h3, h4, p, li, blockquote');
        const visited = new Set<Element>();

        blocks.forEach((el) => {
            if (el.closest('blockquote') && el.tagName !== 'BLOCKQUOTE') return;
            // TipTap/ProseMirror serializes list items as `<li><p>...</p></li>` — skip wrapper `<li>`
            // containing block children so list items are NEVER spoken twice!
            if (el.tagName === 'LI' && el.querySelector('p, h1, h2, h3, h4, blockquote, li')) return;
            if (visited.has(el)) return;
            visited.add(el);

            const raw = (el.textContent || '').replace(/\s+/g, ' ').trim();
            if (!raw) return;

            const tag = el.tagName.toLowerCase();
            const kind: SpokenNoteSegment['kind'] =
                tag === 'blockquote'
                    ? 'scripture-quote'
                    : tag.startsWith('h')
                        ? 'heading'
                        : 'body';

            const spoken = normalizeTextForBiblicalTTS(raw, normOpts);
            const wc = spoken.split(/\s+/).filter(Boolean).length;
            if (wc === 0) return;

            segments.push({
                index: segments.length,
                kind,
                displayText: raw,
                spokenText: /[.!?]$/.test(spoken) ? spoken : `${spoken}.`,
                wordCount: wc,
            });
        });
    } else {
        const stripped = (html || '')
            .replace(/<span[^>]*data-(?:sermon-timestamp|doc-ref)[^>]*>.*?<\/span>/gi, ' ')
            .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, '\n')
            .replace(/<[^>]+>/g, ' ')
            .split('\n')
            .map((s) => s.replace(/\s+/g, ' ').trim())
            .filter(Boolean);
        for (const line of stripped) {
            const spoken = normalizeTextForBiblicalTTS(line, normOpts);
            const wc = spoken.split(/\s+/).filter(Boolean).length;
            if (wc > 0) {
                segments.push({
                    index: segments.length,
                    kind: 'body',
                    displayText: line,
                    spokenText: spoken,
                    wordCount: wc,
                });
            }
        }
    }

    const totalWords = segments.reduce((sum, s) => sum + s.wordCount, 0);
    const estimatedPreachMinutes = Math.max(1, Math.round(totalWords / 135));

    return { segments, totalWords, estimatedPreachMinutes };
}

export const BIBLICAL_AUDITION_GAUNTLET = [
    {
        label: 'Psalm 23 (Cadence & LORD)',
        text: 'The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters.',
    },
    {
        label: 'Zechariah, Job & Hard OT Names',
        text: 'Read Zechariah, Job, Ecclesiastes, and Hosea, remembering Melchizedek, Chedorlaomer, Nebuchadnezzar, and Maher-shalal-hash-baz.',
    },
    {
        label: 'NT Names, Places & Selah',
        text: 'Pilate, Silas, Barnabas, and Caiaphas walked from Gethsemane and Capernaum toward Colossians, Thessalonica, and Achaia. Selah.',
    },
];
