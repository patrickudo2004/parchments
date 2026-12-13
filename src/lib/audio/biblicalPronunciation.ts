/**
 * biblicalPronunciation.ts
 * Comprehensive Biblical Pronunciation Lexicon + Steady Punctuation Cadence Normalizer.
 *
 * Ensures both Kokoro-82M (espeak-ng IPA phonemizer) and Native OS SpeechSynthesis
 * read hard OT/NT names, places, theological terms, KJV archaisms, and Scripture references
 * cleanly, reverently, and without choppy punctuation errors — never altering displayed text.
 */

export interface PronunciationEntry {
    word: string;
    spoken: string;
    category?: 'ot-name' | 'nt-name' | 'place' | 'book' | 'theology' | 'kjv-archaic' | 'custom';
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
 * Curated built-in Biblical pronunciation dictionary (175+ high-friction names, places,
 * theological terms, and KJV archaisms tuned for both Kokoro espeak-ng and OS TTS).
 */
export const BUILTIN_BIBLICAL_PRONUNCIATIONS: PronunciationEntry[] = [
    // --- Hard OT Personal Names & Genealogies ---
    { word: 'Maher-shalal-hash-baz', spoken: 'May-her shah-lahl hash-baz', category: 'ot-name' },
    { word: 'Mahershalalhashbaz', spoken: 'May-her shah-lahl hash-baz', category: 'ot-name' },
    { word: 'Chedorlaomer', spoken: 'Ked-or-lay-oh-mer', category: 'ot-name' },
    { word: 'Melchizedek', spoken: 'Mel-kiz-eh-dek', category: 'ot-name' },
    { word: 'Melchisedec', spoken: 'Mel-kiz-eh-dek', category: 'ot-name' },
    { word: 'Mephibosheth', spoken: 'Meh-fib-oh-sheth', category: 'ot-name' },
    { word: 'Nebuchadnezzar', spoken: 'Neb-yoo-kad-nez-er', category: 'ot-name' },
    { word: 'Nebuchadrezzar', spoken: 'Neb-yoo-kad-rez-er', category: 'ot-name' },
    { word: 'Belteshazzar', spoken: 'Bel-teh-shaz-er', category: 'ot-name' },
    { word: 'Belshazzar', spoken: 'Bel-shaz-er', category: 'ot-name' },
    { word: 'Abednego', spoken: 'Ah-bed-nee-go', category: 'ot-name' },
    { word: 'Abed-nego', spoken: 'Ah-bed-nee-go', category: 'ot-name' },
    { word: 'Shadrach', spoken: 'Shay-drak', category: 'ot-name' },
    { word: 'Meshach', spoken: 'Mee-shak', category: 'ot-name' },
    { word: 'Jehoshaphat', spoken: 'Jeh-hosh-ah-fat', category: 'ot-name' },
    { word: 'Sennacherib', spoken: 'Seh-nak-er-ib', category: 'ot-name' },
    { word: 'Tiglath-pileser', spoken: 'Tig-lath pie-lee-zer', category: 'ot-name' },
    { word: 'Artaxerxes', spoken: 'Ar-tah-zurk-seez', category: 'ot-name' },
    { word: 'Ahasuerus', spoken: 'Ah-haz-yoo-ee-rus', category: 'ot-name' },
    { word: 'Zerubbabel', spoken: 'Zeh-rub-ah-bel', category: 'ot-name' },
    { word: 'Methuselah', spoken: 'Meh-thoo-zeh-lah', category: 'ot-name' },
    { word: 'Lamech', spoken: 'Lay-mek', category: 'ot-name' },
    { word: 'Mahalalel', spoken: 'Mah-hay-lah-lel', category: 'ot-name' },
    { word: 'Mahalaleel', spoken: 'Mah-hay-lah-leel', category: 'ot-name' },
    { word: 'Enoch', spoken: 'Ee-nok', category: 'ot-name' },
    { word: 'Enosh', spoken: 'Ee-nosh', category: 'ot-name' },
    { word: 'Eliezer', spoken: 'El-ee-ee-zer', category: 'ot-name' },
    { word: 'Bezalel', spoken: 'Beh-zal-el', category: 'ot-name' },
    { word: 'Bezaleel', spoken: 'Beh-zal-ee-el', category: 'ot-name' },
    { word: 'Oholiab', spoken: 'Oh-hoh-lee-ab', category: 'ot-name' },
    { word: 'Aholiab', spoken: 'Ah-hoh-lee-ab', category: 'ot-name' },
    { word: 'Ahithophel', spoken: 'Ah-hith-oh-fel', category: 'ot-name' },
    { word: 'Abimelech', spoken: 'Ah-bim-eh-lek', category: 'ot-name' },
    { word: 'Adonijah', spoken: 'Ad-oh-nye-jah', category: 'ot-name' },
    { word: 'Adoni-bezek', spoken: 'Ad-oh-nye bee-zek', category: 'ot-name' },
    { word: 'Adoni-zedek', spoken: 'Ad-oh-nye zee-dek', category: 'ot-name' },
    { word: 'Hezekiah', spoken: 'Hez-eh-kye-ah', category: 'ot-name' },
    { word: 'Josiah', spoken: 'Joh-sye-ah', category: 'ot-name' },
    { word: 'Jehoiakim', spoken: 'Jeh-hoy-ah-kim', category: 'ot-name' },
    { word: 'Jehoiachin', spoken: 'Jeh-hoy-ah-kin', category: 'ot-name' },
    { word: 'Zedekiah', spoken: 'Zed-eh-kye-ah', category: 'ot-name' },
    { word: 'Rehoboam', spoken: 'Ree-oh-boh-am', category: 'ot-name' },
    { word: 'Jeroboam', spoken: 'Jair-oh-boh-am', category: 'ot-name' },
    { word: 'Manasseh', spoken: 'Mah-nas-eh', category: 'ot-name' },
    { word: 'Ephraim', spoken: 'Ee-fray-im', category: 'ot-name' },
    { word: 'Issachar', spoken: 'Is-ah-kar', category: 'ot-name' },
    { word: 'Zebulun', spoken: 'Zeb-yoo-lun', category: 'ot-name' },
    { word: 'Naphtali', spoken: 'Naf-tah-lye', category: 'ot-name' },
    { word: 'Barzillai', spoken: 'Bar-zil-ay-eye', category: 'ot-name' },
    { word: 'Shimei', spoken: 'Shim-ee-eye', category: 'ot-name' },
    { word: 'Benaiah', spoken: 'Beh-nye-ah', category: 'ot-name' },
    { word: 'Uzziah', spoken: 'Uh-zye-ah', category: 'ot-name' },
    { word: 'Naaman', spoken: 'Nay-ah-man', category: 'ot-name' },
    { word: 'Gehazi', spoken: 'Geh-hay-zye', category: 'ot-name' },
    { word: 'Balaam', spoken: 'Bay-lam', category: 'ot-name' },
    { word: 'Balak', spoken: 'Bay-lak', category: 'ot-name' },
    { word: 'Phinehas', spoken: 'Fin-ee-has', category: 'ot-name' },
    { word: 'Hophni', spoken: 'Hof-nye', category: 'ot-name' },
    { word: 'Ichabod', spoken: 'Ik-ah-bod', category: 'ot-name' },
    { word: 'Mordecai', spoken: 'Mor-deh-kye', category: 'ot-name' },
    { word: 'Vashti', spoken: 'Vash-tye', category: 'ot-name' },
    { word: 'Bathsheba', spoken: 'Bath-shee-bah', category: 'ot-name' },
    { word: 'Uriah', spoken: 'Yoo-rye-ah', category: 'ot-name' },
    { word: 'Jehoiada', spoken: 'Jeh-hoy-ah-dah', category: 'ot-name' },
    { word: 'Athaliah', spoken: 'Ath-ah-lye-ah', category: 'ot-name' },
    { word: 'Jehoash', spoken: 'Jeh-hoh-ash', category: 'ot-name' },
    { word: 'Amoz', spoken: 'Ay-moz', category: 'ot-name' },
    { word: 'Baruch', spoken: 'Bah-rook', category: 'ot-name' },
    { word: 'Gedaliah', spoken: 'Ged-ah-lye-ah', category: 'ot-name' },
    { word: 'Sanballat', spoken: 'San-bal-at', category: 'ot-name' },
    { word: 'Tobiah', spoken: 'Toh-bye-ah', category: 'ot-name' },
    { word: 'Elihu', spoken: 'Eh-lye-hyoo', category: 'ot-name' },
    { word: 'Eliphaz', spoken: 'El-ih-faz', category: 'ot-name' },
    { word: 'Zophar', spoken: 'Zoh-far', category: 'ot-name' },
    { word: 'Bildad', spoken: 'Bil-dad', category: 'ot-name' },

    // --- Biblical Books & Prophets ---
    { word: 'Habakkuk', spoken: 'Hah-bak-kuk', category: 'book' },
    { word: 'Zephaniah', spoken: 'Zef-ah-nye-ah', category: 'book' },
    { word: 'Zechariah', spoken: 'Zek-ah-rye-ah', category: 'book' },
    { word: 'Haggai', spoken: 'Hag-eye', category: 'book' },
    { word: 'Malachi', spoken: 'Mal-ah-kye', category: 'book' },
    { word: 'Obadiah', spoken: 'Oh-bah-dye-ah', category: 'book' },
    { word: 'Micah', spoken: 'My-kah', category: 'book' },
    { word: 'Nahum', spoken: 'Nay-hum', category: 'book' },
    { word: 'Hosea', spoken: 'Hoh-zay-ah', category: 'book' },
    { word: 'Ezekiel', spoken: 'Eh-zee-kee-el', category: 'book' },
    { word: 'Ecclesiastes', spoken: 'Eh-klee-zee-as-teez', category: 'book' },
    { word: 'Deuteronomy', spoken: 'Doo-ter-on-oh-mee', category: 'book' },
    { word: 'Leviticus', spoken: 'Leh-vit-ih-kus', category: 'book' },
    { word: 'Philemon', spoken: 'Fye-lee-mon', category: 'book' },
    { word: 'Colossians', spoken: 'Koh-losh-unz', category: 'book' },
    { word: 'Thessalonians', spoken: 'Thes-ah-loh-nee-unz', category: 'book' },
    { word: 'Philippians', spoken: 'Fih-lip-ee-unz', category: 'book' },

    // --- NT Names, Leaders & Groups ---
    { word: 'Nicodemus', spoken: 'Nik-oh-dee-mus', category: 'nt-name' },
    { word: 'Zacchaeus', spoken: 'Zah-kee-us', category: 'nt-name' },
    { word: 'Zaccheus', spoken: 'Zah-kee-us', category: 'nt-name' },
    { word: 'Bartholomew', spoken: 'Bar-thol-oh-myoo', category: 'nt-name' },
    { word: 'Thaddaeus', spoken: 'Thad-ee-us', category: 'nt-name' },
    { word: 'Matthias', spoken: 'Mah-thye-us', category: 'nt-name' },
    { word: 'Onesimus', spoken: 'Oh-nes-ih-mus', category: 'nt-name' },
    { word: 'Epaphras', spoken: 'Ep-ah-fras', category: 'nt-name' },
    { word: 'Epaphroditus', spoken: 'Eh-paf-roh-dye-tus', category: 'nt-name' },
    { word: 'Tychicus', spoken: 'Tik-ih-kus', category: 'nt-name' },
    { word: 'Aristarchus', spoken: 'Air-is-tar-kus', category: 'nt-name' },
    { word: 'Gamaliel', spoken: 'Gah-may-lee-el', category: 'nt-name' },
    { word: 'Caiaphas', spoken: 'Kye-ah-fas', category: 'nt-name' },
    { word: 'Herodias', spoken: 'Heh-roh-dee-as', category: 'nt-name' },
    { word: 'Salome', spoken: 'Sah-loh-mee', category: 'nt-name' },
    { word: 'Archelaus', spoken: 'Ar-keh-lay-us', category: 'nt-name' },
    { word: 'Quirinius', spoken: 'Kwih-rin-ee-us', category: 'nt-name' },
    { word: 'Cyrenius', spoken: 'Sye-ree-nee-us', category: 'nt-name' },
    { word: 'Eutychus', spoken: 'Yoo-tih-kus', category: 'nt-name' },
    { word: 'Phoebe', spoken: 'Fee-bee', category: 'nt-name' },
    { word: 'Phebe', spoken: 'Fee-bee', category: 'nt-name' },
    { word: 'Aquila', spoken: 'Ah-kwil-ah', category: 'nt-name' },
    { word: 'Stephanas', spoken: 'Stef-ah-nas', category: 'nt-name' },
    { word: 'Trophimus', spoken: 'Trof-ih-mus', category: 'nt-name' },
    { word: 'Phygelus', spoken: 'Fye-jee-lus', category: 'nt-name' },
    { word: 'Hermogenes', spoken: 'Her-moj-eh-neez', category: 'nt-name' },
    { word: 'Onesiphorus', spoken: 'On-eh-sif-oh-rus', category: 'nt-name' },
    { word: 'Diotrephes', spoken: 'Dye-ot-reh-feez', category: 'nt-name' },
    { word: 'Pharisee', spoken: 'Fair-ih-see', category: 'nt-name' },
    { word: 'Pharisees', spoken: 'Fair-ih-seez', category: 'nt-name' },
    { word: 'Sadducee', spoken: 'Sad-yoo-see', category: 'nt-name' },
    { word: 'Sadducees', spoken: 'Sad-yoo-seez', category: 'nt-name' },
    { word: 'Sanhedrin', spoken: 'San-hee-drin', category: 'nt-name' },
    { word: 'Barabbas', spoken: 'Bah-rab-as', category: 'nt-name' },
    { word: 'Bartimaeus', spoken: 'Bar-tih-mee-us', category: 'nt-name' },
    { word: 'Jairus', spoken: 'Jye-rus', category: 'nt-name' },

    // --- Biblical Places & Geography ---
    { word: 'Gethsemane', spoken: 'Geth-sem-ah-nee', category: 'place' },
    { word: 'Golgotha', spoken: 'Gol-goth-ah', category: 'place' },
    { word: 'Capernaum', spoken: 'Kah-per-nay-um', category: 'place' },
    { word: 'Bethsaida', spoken: 'Beth-say-ih-dah', category: 'place' },
    { word: 'Chorazin', spoken: 'Koh-ray-zin', category: 'place' },
    { word: 'Decapolis', spoken: 'Deh-kap-oh-lis', category: 'place' },
    { word: 'Caesarea', spoken: 'Ses-ah-ree-ah', category: 'place' },
    { word: 'Cesarea', spoken: 'Ses-ah-ree-ah', category: 'place' },
    { word: 'Thessalonica', spoken: 'Thes-ah-loh-nye-kah', category: 'place' },
    { word: 'Areopagus', spoken: 'Air-ee-op-ah-gus', category: 'place' },
    { word: 'Laodicea', spoken: 'Lay-od-ih-see-ah', category: 'place' },
    { word: 'Thyatira', spoken: 'Thye-ah-tye-rah', category: 'place' },
    { word: 'Pergamum', spoken: 'Per-gah-mum', category: 'place' },
    { word: 'Pergamos', spoken: 'Per-gah-mos', category: 'place' },
    { word: 'Smyrna', spoken: 'Smur-nah', category: 'place' },
    { word: 'Cenchreae', spoken: 'Sen-kree-ee', category: 'place' },
    { word: 'Cenchrea', spoken: 'Sen-kree-ah', category: 'place' },
    { word: 'Siloam', spoken: 'Sye-loh-am', category: 'place' },
    { word: 'Bethesda', spoken: 'Beh-thez-dah', category: 'place' },
    { word: 'Gabbatha', spoken: 'Gab-ah-thah', category: 'place' },
    { word: 'Emmaus', spoken: 'Eh-may-us', category: 'place' },
    { word: 'Sychar', spoken: 'Sye-kar', category: 'place' },
    { word: 'Gadarenes', spoken: 'Gad-ah-reenz', category: 'place' },
    { word: 'Gerasenes', spoken: 'Gair-ah-seenz', category: 'place' },
    { word: 'Beersheba', spoken: 'Beer-shee-bah', category: 'place' },
    { word: 'Beer-sheba', spoken: 'Beer-shee-bah', category: 'place' },
    { word: 'Bethel', spoken: 'Beth-el', category: 'place' },
    { word: 'Beth-el', spoken: 'Beth-el', category: 'place' },
    { word: 'Shechem', spoken: 'Shek-em', category: 'place' },
    { word: 'Kadesh-barnea', spoken: 'Kay-desh bar-nee-ah', category: 'place' },
    { word: 'Euphrates', spoken: 'Yoo-fray-teez', category: 'place' },
    { word: 'Canaan', spoken: 'Kay-nan', category: 'place' },
    { word: 'Canaanite', spoken: 'Kay-nan-ite', category: 'place' },
    { word: 'Canaanites', spoken: 'Kay-nan-ites', category: 'place' },
    { word: 'Sinai', spoken: 'Sye-nye', category: 'place' },
    { word: 'Horeb', spoken: 'Hoh-reb', category: 'place' },
    { word: 'Moriah', spoken: 'Moh-rye-ah', category: 'place' },
    { word: 'Kidron', spoken: 'Kid-ron', category: 'place' },
    { word: 'Gehenna', spoken: 'Geh-hen-ah', category: 'place' },
    { word: 'Chaldea', spoken: 'Kal-dee-ah', category: 'place' },
    { word: 'Chaldeans', spoken: 'Kal-dee-unz', category: 'place' },
    { word: 'Ephratah', spoken: 'Ef-rah-tah', category: 'place' },
    { word: 'Ephrathah', spoken: 'Ef-rah-thah', category: 'place' },
    { word: 'Paddan-aram', spoken: 'Pad-an ay-ram', category: 'place' },
    { word: 'Padan-aram', spoken: 'Pay-dan ay-ram', category: 'place' },

    // --- Sacred / Liturgical / Theological Terms ---
    { word: 'Yahweh', spoken: 'Yah-way', category: 'theology' },
    { word: 'Yeshua', spoken: 'Yeh-shoo-ah', category: 'theology' },
    { word: 'Elohim', spoken: 'El-oh-heem', category: 'theology' },
    { word: 'Adonai', spoken: 'Ad-oh-nye', category: 'theology' },
    { word: 'Sabaoth', spoken: 'Sab-ay-oth', category: 'theology' },
    { word: 'Shaddai', spoken: 'Shah-dye', category: 'theology' },
    { word: 'Sheol', spoken: 'Shee-ohl', category: 'theology' },
    { word: 'Abaddon', spoken: 'Ah-bad-on', category: 'theology' },
    { word: 'Apollyon', spoken: 'Ah-pol-yon', category: 'theology' },
    { word: 'Cherubim', spoken: 'Chair-oo-bim', category: 'theology' },
    { word: 'Seraphim', spoken: 'Sair-ah-fim', category: 'theology' },
    { word: 'Nephilim', spoken: 'Nef-ih-lim', category: 'theology' },
    { word: 'Leviathan', spoken: 'Leh-vye-ah-than', category: 'theology' },
    { word: 'Behemoth', spoken: 'Beh-hee-moth', category: 'theology' },
    { word: 'Urim', spoken: 'Oo-rim', category: 'theology' },
    { word: 'Thummim', spoken: 'Thum-im', category: 'theology' },
    { word: 'Ephod', spoken: 'Ee-fod', category: 'theology' },
    { word: 'Shofar', spoken: 'Shoh-far', category: 'theology' },
    { word: 'Maranatha', spoken: 'Mair-ah-nath-ah', category: 'theology' },
    { word: 'Higgaion', spoken: 'Hig-ay-on', category: 'theology' },
    { word: 'Maschil', spoken: 'Mas-keel', category: 'theology' },
    { word: 'Michtam', spoken: 'Mik-tam', category: 'theology' },
    { word: 'Neginoth', spoken: 'Neg-ih-noth', category: 'theology' },
    { word: 'Sheminith', spoken: 'Shem-ih-nith', category: 'theology' },
    { word: 'Shiggaion', spoken: 'Shig-ay-on', category: 'theology' },
    { word: 'Gittith', spoken: 'Git-tith', category: 'theology' },
    { word: 'Alamoth', spoken: 'Al-ah-moth', category: 'theology' },
    { word: 'Tetrarch', spoken: 'Tet-rark', category: 'theology' },
    { word: 'Praetorium', spoken: 'Pree-tor-ee-um', category: 'theology' },

    // --- KJV / Early Modern English Archaisms ---
    { word: 'saith', spoken: 'seth', category: 'kjv-archaic' },
    { word: 'shew', spoken: 'show', category: 'kjv-archaic' },
    { word: 'shewed', spoken: 'showed', category: 'kjv-archaic' },
    { word: 'sheweth', spoken: 'showeth', category: 'kjv-archaic' },
    { word: 'shewing', spoken: 'showing', category: 'kjv-archaic' },
    { word: 'shewbread', spoken: 'show-bread', category: 'kjv-archaic' },
    { word: 'victuals', spoken: 'vittles', category: 'kjv-archaic' },
    { word: 'draught', spoken: 'draft', category: 'kjv-archaic' },
    { word: 'sepulchre', spoken: 'sep-ul-ker', category: 'kjv-archaic' },
    { word: 'sepulchres', spoken: 'sep-ul-kers', category: 'kjv-archaic' },
    { word: 'eschew', spoken: 'es-choo', category: 'kjv-archaic' },
    { word: 'eschewed', spoken: 'es-chood', category: 'kjv-archaic' },
    { word: 'escheweth', spoken: 'es-choo-eth', category: 'kjv-archaic' },
    { word: 'bewrayeth', spoken: 'be-ray-eth', category: 'kjv-archaic' },
    { word: 'bruit', spoken: 'broot', category: 'kjv-archaic' },
    { word: 'cruse', spoken: 'krooz', category: 'kjv-archaic' },
    { word: 'habergeon', spoken: 'hab-er-jun', category: 'kjv-archaic' },
    { word: 'hough', spoken: 'hock', category: 'kjv-archaic' },
    { word: 'houghed', spoken: 'hocked', category: 'kjv-archaic' },
    { word: 'knop', spoken: 'nop', category: 'kjv-archaic' },
    { word: 'knops', spoken: 'nops', category: 'kjv-archaic' },
    { word: 'laver', spoken: 'lay-ver', category: 'kjv-archaic' },
    { word: 'mitre', spoken: 'my-ter', category: 'kjv-archaic' },
    { word: 'ouches', spoken: 'ow-chez', category: 'kjv-archaic' },
    { word: 'psaltery', spoken: 'sawl-ter-ee', category: 'kjv-archaic' },
    { word: 'rereward', spoken: 'rear-ward', category: 'kjv-archaic' },
    { word: 'savour', spoken: 'say-ver', category: 'kjv-archaic' },
    { word: 'savoury', spoken: 'say-ver-ee', category: 'kjv-archaic' },
    { word: 'stacte', spoken: 'stak-tee', category: 'kjv-archaic' },
    { word: 'taches', spoken: 'tatch-ez', category: 'kjv-archaic' },
    { word: 'trow', spoken: 'troh', category: 'kjv-archaic' },
    { word: 'usury', spoken: 'yoo-zhur-ee', category: 'kjv-archaic' },
    { word: 'wont', spoken: 'wohnt', category: 'kjv-archaic' },
    { word: 'yea', spoken: 'yay', category: 'kjv-archaic' },
    { word: 'choler', spoken: 'kol-er', category: 'kjv-archaic' },
    { word: 'kine', spoken: 'kyne', category: 'kjv-archaic' },
];

function escapeRegex(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Expands scripture references inside prose (e.g. "Rom 8:28-30" -> "Romans, chapter 8, verses 28 through 30")
 * so neural TTS never misreads "3:16" as a clock time ("three sixteen").
 */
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

function expandInlineScriptureRefsForSpeech(text: string): string {
    return text.replace(
        /\b((?:[123]\s*)?[A-Za-z]+)\.?\s+(\d+):(\d+)(?:[-–—](\d+))?\b/g,
        (_full, rawBook, ch, v1, v2) => {
            const key = rawBook.trim().toLowerCase().replace(/\s+/g, ' ');
            const expandedBook = BOOK_ABBREV_EXPANSIONS[key] || rawBook
                .replace(/^1\s+/, 'First ')
                .replace(/^2\s+/, 'Second ')
                .replace(/^3\s+/, 'Third ');
            if (expandedBook === 'Psalm' || expandedBook === 'Psalms') {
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
        // Remove pilcrows, Strong's tags, footnote superscripts/brackets
        .replace(/¶/g, ' ')
        .replace(/<[HG]\d+>/gi, '')
        .replace(/\[\s*[a-z0-9]{1,3}\s*\]/gi, '')
        .replace(/\{[^}]*\}/g, '')
        .replace(/[¹²³⁴⁵⁶⁷⁸⁹⁰]+/g, '')
        // Remove clickable timestamp glyphs from sermon notes
        .replace(/⏱\s*\d{1,2}:\d{2}(?::\d{2})?/g, '')
        // Normalize curly quotes & dashes
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/\s*—\s*/g, ', ')
        .replace(/\s*--\s*/g, ', ')
        // Normalize all-caps divine names / headings so TTS doesn't spell out L-O-R-D or shout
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
        .replace(/\bMENE, MENE, TEKEL, UPHARSIN\b/g, 'Mee-nee, Mee-nee, Tee-kel, Yoo-far-sin');

    // Handle Selah liturgically
    if (selahMode === 'skip') {
        text = text.replace(/\bSelah\.?/gi, '');
    } else if (selahMode === 'pause') {
        text = text.replace(/\s*\bSelah\.?/gi, ' ...');
    } else {
        text = text.replace(/\s*\bSelah\.?/gi, ' ... Say-lah.');
    }

    if (options.expandScriptureRefs) {
        text = expandInlineScriptureRefsForSpeech(text);
    }

    // Build merged lookup map: User Custom Pronunciations override Built-In entries!
    const mergedMap = new Map<string, string>();
    for (const entry of BUILTIN_BIBLICAL_PRONUNCIATIONS) {
        if (entry.word && entry.spoken) {
            mergedMap.set(entry.word.toLowerCase(), entry.spoken);
        }
    }
    if (options.customPronunciations) {
        for (const entry of options.customPronunciations) {
            const w = entry.word?.trim();
            const s = entry.spoken?.trim();
            if (w && s) {
                mergedMap.set(w.toLowerCase(), s);
            }
        }
    }

    // Sort longest terms first so compound hyphenated names match before substrings
    const sortedWords = Array.from(mergedMap.keys()).sort((a, b) => b.length - a.length);
    if (sortedWords.length > 0) {
        const pattern = new RegExp(`\\b(${sortedWords.map(escapeRegex).join('|')})('s)?\\b`, 'gi');
        text = text.replace(pattern, (match, baseWord, possessive) => {
            const replacement = mergedMap.get(String(baseWord).toLowerCase());
            if (!replacement) return match;
            return possessive ? `${replacement}'s` : replacement;
        });
    }

    // Punctuation cadence polish: clean spacing after punctuation, collapse whitespace
    text = text
        .replace(/\s+([,.;:!?])/g, '$1')
        .replace(/([,;:])(?=[A-Za-z])/g, '$1 ')
        .replace(/\s{2,}/g, ' ')
        .trim();

    return text;
}

/**
 * Formats a chapter announcement naturally ("Psalm 23", "First Corinthians, Chapter 13").
 */
export function formatChapterAnnouncement(book: string, chapter: number): string {
    const spokenBook = book
        .replace(/^1\s+/, 'First ')
        .replace(/^2\s+/, 'Second ')
        .replace(/^3\s+/, 'Third ');
    if (spokenBook === 'Psalms' || spokenBook === 'Psalm') {
        return `Psalm ${chapter}.`;
    }
    return `${spokenBook}, chapter ${chapter}.`;
}

/**
 * Prepares a single Bible verse with sentence-aware breathing pause metadata so
 * multi-verse Paul sentences flow seamlessly while completed sentences & paragraphs breathe calmly.
 */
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

    let pauseAfterMs = 130; // Smooth open-clause continuation (e.g. Ephesians 1:3-14)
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

/**
 * Converts a Tiptap Sermon Note (HTML + title) into clean, ordered spoken segments for
 * Sermon Proof-Listening, distinguishing Scripture blockquotes from preacher prose and
 * calculating estimated preach duration (~135 words per minute).
 */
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

    // Parse HTML safely in browser DOM (or regex fallback in Node test harness)
    if (typeof document !== 'undefined') {
        const container = document.createElement('div');
        container.innerHTML = html || '';

        const blocks = container.querySelectorAll('h1, h2, h3, h4, p, li, blockquote');
        const visited = new Set<Element>();

        blocks.forEach((el) => {
            // Skip nested <p> inside <blockquote> or <li> already captured by parent blockquote
            if (el.closest('blockquote') && el.tagName !== 'BLOCKQUOTE') return;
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

/**
 * Standard "Biblical Pronunciation Torture Test" sentences for live user audition & E2E verification.
 */
export const BIBLICAL_AUDITION_GAUNTLET = [
    {
        label: 'Psalm 23 (Cadence & LORD)',
        text: 'The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters.',
    },
    {
        label: 'Hard OT Names (Isaiah 8:1 & Gen 14)',
        text: 'And the LORD said unto me, Call his name Maher-shalal-hash-baz, as in the days of Chedorlaomer and Melchizedek king of Salem.',
    },
    {
        label: 'NT Names & KJV Archaisms',
        text: 'Then saith Nicodemus unto him at Gethsemane, shew us the sepulchre near Capernaum, and remember Habakkuk, Philemon, and Mephibosheth. Selah.',
    },
];
