/**
 * atlasScaleData — Complete Historical & Prophesied Biblical Dimensions, Interactive Hotspots,
 * Modern Scale Comparisons, and Biblical Weights/Measures/Currency Converter.
 *
 * Scholarly Measurement Standards:
 *  - Standard Hebrew Cubit (ammah): ~18 inches / 45.72 cm (45 cm conservative range)
 *  - Royal / Long Cubit (Ezekiel 40:5 — "a cubit and a handbreadth"): ~20.4 inches / 51.8 cm
 *  - Greek Stadion (Rev 14:20; 21:16): ~607 ft / 185 meters (~0.115 miles)
 *  - Where manuscripts differ (e.g. Goliath MT vs. 4QSamᵃ/LXX), both readings are displayed transparently.
 */

export type CubitStandard = 'standard' | 'royal';
export type UnitSystem = 'imperial' | 'metric';

export interface DimensionHotspot {
    id: string;
    label: string;
    x: number; // SVG viewBox 0..640
    y: number; // SVG viewBox 0..340
    w: number;
    h: number;
    biblicalMeasure: string;
    cubitsLength?: number;
    cubitsWidth?: number;
    cubitsHeight?: number;
    customImperial?: string;
    customMetric?: string;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    description: string;
    color: string;
}

export interface BiblicalStructureDef {
    id: string;
    name: string;
    category: 'Historical Structures' | 'Prophesied & Visionary' | 'People & Artifacts';
    era: string;
    defaultCubit: CubitStandard;
    scriptureRef: string;
    bookIdx: number;
    chapter: number;
    verse: number;
    biblicalHeadline: string;
    cubitsDims?: { l: number; w?: number; h?: number };
    customDims?: { imperial: string; metric: string };
    modernComparison: string;
    modernBadge: string;
    summary: string;
    scholarlyNote: string;
    blueprintKind:
        | 'ark'
        | 'tabernacle'
        | 'solomon-temple'
        | 'herod-temple'
        | 'ezekiel-temple'
        | 'ezekiel-river'
        | 'new-jerusalem'
        | 'flying-scroll'
        | 'tall-monument'
        | 'goliath-og';
    hotspots: DimensionHotspot[];
}

export function formatCubitValue(
    cubits: number,
    cubitStd: CubitStandard,
    unitSys: UnitSystem
): string {
    const metersPerCubit = cubitStd === 'royal' ? 0.518 : 0.4572;
    const feetPerCubit = cubitStd === 'royal' ? 1.7 : 1.5;
    if (unitSys === 'metric') {
        const m = cubits * metersPerCubit;
        return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${m.toFixed(1)} m`;
    }
    const ft = cubits * feetPerCubit;
    return ft >= 5280 ? `${(ft / 5280).toFixed(2)} mi` : `${ft.toFixed(1)} ft`;
}

export const BIBLICAL_STRUCTURES: BiblicalStructureDef[] = [
    // ================= HISTORICAL STRUCTURES =================
    {
        id: 'noahs-ark',
        name: 'Noah’s Ark',
        category: 'Historical Structures',
        era: 'Primeval / Flood Era',
        defaultCubit: 'standard',
        scriptureRef: 'Genesis 6:14–16',
        bookIdx: 0,
        chapter: 6,
        verse: 15,
        biblicalHeadline: '300 × 50 × 30 cubits (3 Decks)',
        cubitsDims: { l: 300, w: 50, h: 30 },
        modernComparison: '1.5× an American Football Field (450 ft) & longer than two Boeing 747s nose-to-tail!',
        modernBadge: '1.5× Football Field · 6:1 Naval Ratio',
        summary: 'A massive pitch-sealed gopher-wood barge engineered with a 6:1 length-to-beam ratio — remarkably close to modern ocean cargo vessels for maximum wave stability.',
        scholarlyNote: 'A 1993 KRISO naval architecture study confirmed the 300×50×30 proportion achieves an optimal balance of hull strength, overturning stability, and comfort in heavy seas.',
        blueprintKind: 'ark',
        hotspots: [
            { id: 'ark-hull', label: 'Main Hull (300 × 50 × 30 cubits)', x: 65, y: 118, w: 510, h: 118, biblicalMeasure: '300 × 50 × 30 cubits', cubitsLength: 300, cubitsWidth: 50, cubitsHeight: 30, scriptureRef: 'Genesis 6:15', bookIdx: 0, chapter: 6, verse: 15, description: 'Internal deck area across 3 levels ≈ 95,000–101,000 sq ft (~450 standard livestock railcars of volume).', color: '#f59e0b' },
            { id: 'ark-roof', label: '1-Cubit Upper Skylight / Ventilation Strip', x: 110, y: 102, w: 420, h: 16, biblicalMeasure: '1 cubit below roof', cubitsHeight: 1, scriptureRef: 'Genesis 6:16', bookIdx: 0, chapter: 6, verse: 16, description: 'Hebrew tsohar ("light/roof opening") ran around the top below the overhanging roof for light and airflow.', color: '#38bdf8' },
            { id: 'ark-decks', label: 'Three Internal Decks', x: 90, y: 145, w: 460, h: 72, biblicalMeasure: 'Lower, Second & Third Decks', cubitsHeight: 10, scriptureRef: 'Genesis 6:16', bookIdx: 0, chapter: 6, verse: 16, description: 'Each deck stood ~10 cubits (~15 ft) tall, divided into interior "nests/rooms" (qinnim) sealed inside and out with pitch.', color: '#fb923c' },
            { id: 'ark-door', label: 'Single Side Door', x: 292, y: 170, w: 42, h: 52, biblicalMeasure: 'Set in the side of the Ark', scriptureRef: 'Genesis 6:16; 7:16', bookIdx: 0, chapter: 7, verse: 16, description: 'One entrance into safety — "and the LORD shut him in" (Gen 7:16).', color: '#10b981' },
        ],
    },
    {
        id: 'wilderness-tabernacle',
        name: 'Wilderness Tabernacle & All 6 Furnishings',
        category: 'Historical Structures',
        era: 'Exodus / Sinai (~1446 / ~1260 BC)',
        defaultCubit: 'standard',
        scriptureRef: 'Exodus 25–27; 30',
        bookIdx: 1,
        chapter: 25,
        verse: 8,
        biblicalHeadline: 'Courtyard 100 × 50 cubits · Tent 30 × 10 × 10 cubits',
        cubitsDims: { l: 100, w: 50, h: 10 },
        modernComparison: 'Courtyard ≈ half a football field (150 × 75 ft); Sanctuary tent ≈ a 45 × 15 ft chapel!',
        modernBadge: 'Portable Sanctuary · 6 Clickable Furnishings',
        summary: 'Israel’s portable dwelling place of God crafted at Mount Sinai from acacia wood, gold, bronze, and fine woven linen — click any of the 6 sacred furnishings below to inspect its exact dimensions!',
        scholarlyNote: 'Oriented East-to-West so worshipers entered from the east gate and approached the Most Holy Place (10×10×10 cubit cube) in the west.',
        blueprintKind: 'tabernacle',
        hotspots: [
            { id: 'tab-courtyard', label: 'Outer Courtyard Perimeter (100 × 50 cubits)', x: 42, y: 46, w: 556, h: 246, biblicalMeasure: '100 × 50 × 5 cubits fence', cubitsLength: 100, cubitsWidth: 50, cubitsHeight: 5, scriptureRef: 'Exodus 27:9–18', bookIdx: 1, chapter: 27, verse: 18, description: '60 bronze-socketed pillars draped with fine white linen 5 cubits (7.5 ft) high; single 20-cubit eastern gate.', color: '#94a3b8' },
            { id: 'tab-altar', label: '1. Bronze Altar of Burnt Offering', x: 458, y: 136, w: 64, h: 64, biblicalMeasure: '5 × 5 × 3 cubits', cubitsLength: 5, cubitsWidth: 5, cubitsHeight: 3, scriptureRef: 'Exodus 27:1–8', bookIdx: 1, chapter: 27, verse: 1, description: 'Acacia wood overlaid with bronze, four corner horns, and bronze grate — first stop for atonement upon entering the gate.', color: '#ef4444' },
            { id: 'tab-laver', label: '2. Bronze Laver (Basin)', x: 382, y: 146, w: 44, h: 44, biblicalMeasure: 'Crafted from women’s bronze mirrors', scriptureRef: 'Exodus 30:17–21; 38:8', bookIdx: 1, chapter: 30, verse: 18, description: 'No exact cubit size specified; filled with water between the Bronze Altar and Tent for priestly washing.', color: '#38bdf8' },
            { id: 'tab-showbread', label: '3. Table of Showbread', x: 256, y: 112, w: 46, h: 28, biblicalMeasure: '2 × 1 × 1.5 cubits', cubitsLength: 2, cubitsWidth: 1, cubitsHeight: 1.5, scriptureRef: 'Exodus 25:23–30', bookIdx: 1, chapter: 25, verse: 23, description: 'Gold-overlaid acacia table on the north side holding 12 fresh loaves representing Israel’s 12 tribes.', color: '#f59e0b' },
            { id: 'tab-menorah', label: '4. Golden Lampstand (Menorah)', x: 256, y: 196, w: 46, h: 28, biblicalMeasure: '1 talent (~75 lb / 34 kg) pure gold', customImperial: '~75 lb hammered gold', customMetric: '~34 kg hammered gold', scriptureRef: 'Exodus 25:31–40', bookIdx: 1, chapter: 25, verse: 31, description: 'Hammered from a single talent of pure gold with seven almond-blossom oil lamps illuminating the Holy Place.', color: '#eab308' },
            { id: 'tab-incense', label: '5. Golden Altar of Incense', x: 204, y: 152, w: 30, h: 32, biblicalMeasure: '1 × 1 × 2 cubits', cubitsLength: 1, cubitsWidth: 1, cubitsHeight: 2, scriptureRef: 'Exodus 30:1–10', bookIdx: 1, chapter: 30, verse: 1, description: 'Stood directly before the Veil; fragrant incense burned morning and evening symbolizing prayer ascending to God.', color: '#a855f7' },
            { id: 'tab-ark', label: '6. Ark of the Covenant & Mercy Seat', x: 118, y: 146, w: 50, h: 42, biblicalMeasure: '2.5 × 1.5 × 1.5 cubits', cubitsLength: 2.5, cubitsWidth: 1.5, cubitsHeight: 1.5, scriptureRef: 'Exodus 25:10–22', bookIdx: 1, chapter: 25, verse: 10, description: 'Housed inside the 10×10×10 cubit Most Holy Place; topped by solid gold cherubim overshadowing the Mercy Seat.', color: '#fbbf24' },
        ],
    },
    {
        id: 'solomons-temple',
        name: 'Solomon’s First Temple, Pillars & Bronze Sea',
        category: 'Historical Structures',
        era: 'United Monarchy (~966–959 BC)',
        defaultCubit: 'standard',
        scriptureRef: '1 Kings 6–7; 2 Chronicles 3–4',
        bookIdx: 10,
        chapter: 6,
        verse: 2,
        biblicalHeadline: 'Temple 60 × 20 × 30 cubits · Porch · Bronze Sea 10 cubits Ø',
        cubitsDims: { l: 60, w: 20, h: 30 },
        modernComparison: 'Double every linear dimension of the Tabernacle (90 × 30 × 45 ft — 4.5 stories tall!), flanked by 27-ft bronze pillars.',
        modernBadge: '2× Tabernacle Scale · 7 Years Construction',
        summary: 'Built on Mount Moriah in Jerusalem with quarried limestone, Lebanon cedar, and hammered gold; flanked by twin bronze pillars Jachin & Boaz and the massive 10-cubit Molten Sea.',
        scholarlyNote: '1 Kings 6:2 gives the sanctuary height as 30 cubits (~45 ft), while 2 Chronicles 3:4 records the vestibule/porch facade rising to 120 cubits (possibly a monumental tower or scribal numeral variant for 20 cubits in Syriac/LXX).',
        blueprintKind: 'solomon-temple',
        hotspots: [
            { id: 'sol-hoh', label: 'Most Holy Place (Oracle / Debir)', x: 80, y: 108, w: 120, h: 120, biblicalMeasure: '20 × 20 × 20 cubit cube', cubitsLength: 20, cubitsWidth: 20, cubitsHeight: 20, scriptureRef: '1 Kings 6:20', bookIdx: 10, chapter: 6, verse: 20, description: 'Overlaid inside with 600 talents of pure gold; housed two giant 10-cubit olivewood cherubim spanning wall to wall.', color: '#fbbf24' },
            { id: 'sol-nave', label: 'Holy Place (Main Nave)', x: 200, y: 108, w: 210, h: 120, biblicalMeasure: '40 × 20 × 30 cubits', cubitsLength: 40, cubitsWidth: 20, cubitsHeight: 30, scriptureRef: '1 Kings 6:17', bookIdx: 10, chapter: 6, verse: 17, description: 'Ten golden lampstands, ten tables of showbread, and cedar paneling carved with gourds and open flowers.', color: '#f59e0b' },
            { id: 'sol-pillars', label: 'Twin Pillars: Jachin & Boaz', x: 422, y: 95, w: 46, h: 146, biblicalMeasure: '18 cubits shaft + 5 cubits capital (12 cubits around)', cubitsHeight: 23, scriptureRef: '1 Kings 7:15–22', bookIdx: 10, chapter: 7, verse: 15, description: 'Hollow cast-bronze pillars ~34.5 ft total height named "He Establishes" (Jachin) and "In Him is Strength" (Boaz).', color: '#fb923c' },
            { id: 'sol-sea', label: 'Molten Bronze Sea (12 Oxen)', x: 492, y: 128, w: 92, h: 92, biblicalMeasure: '10 cubits Ø × 5 cubits tall (2,000–3,000 baths)', cubitsLength: 10, cubitsHeight: 5, scriptureRef: '1 Kings 7:23–26; 2 Chr 4:5', bookIdx: 10, chapter: 7, verse: 23, description: 'Held ~11,500–17,000 gallons of water for priestly washings, resting on 12 cast-bronze oxen facing N, S, E, W.', color: '#38bdf8' },
        ],
    },
    {
        id: 'herods-temple',
        name: 'Zerubbabel & Herod’s Second Temple Complex',
        category: 'Historical Structures',
        era: '516 BC (Zerubbabel) · 20 BC–AD 70 (Herod)',
        defaultCubit: 'standard',
        scriptureRef: 'Ezra 6:3; John 2:20; Mark 13:1',
        bookIdx: 42,
        chapter: 2,
        verse: 20,
        biblicalHeadline: '36-Acre Platform (~1,550 × 980 ft) · Facade 100 × 100 cubits',
        customDims: { imperial: '1,550 × 980 ft platform (~36 acres); Sanctuary ~150 ft tall', metric: '472 × 300 m platform (~14.4 hectares); Sanctuary ~46 m tall' },
        modernComparison: 'Nearly 27 American football fields fit inside Herod’s Temple Mount esplanade — larger than the Roman Colosseum footprint!',
        modernBadge: '36-Acre Complex · 46 Years Building (John 2:20)',
        summary: 'Cyrus’ decree authorized Zerubbabel’s house (up to 60×60 cubits, Ezra 6:3); centuries later Herod the Great doubled the Temple Mount platform and raised a gleaming white-and-gold sanctuary.',
        scholarlyNote: 'Platform & portico measurements come from direct archaeology (Western Wall Tunnel stones up to 44.6 ft / 570 tons!) and 1st-century eyewitness Flavius Josephus (Antiquities 15.11; Jewish War 5.5).',
        blueprintKind: 'herod-temple',
        hotspots: [
            { id: 'herod-mount', label: 'Temple Mount Platform (Court of Gentiles)', x: 45, y: 42, w: 550, h: 254, biblicalMeasure: '~36 acres surrounded by Royal & Solomon’s Porticoes', customImperial: '~1,550 × 980 ft (~36 acres)', customMetric: '~472 × 300 m (~14.4 ha)', scriptureRef: 'John 10:23; Acts 3:11', bookIdx: 42, chapter: 10, verse: 23, description: 'Supported by massive Herodian retaining walls; Jesus taught beneath Solomon’s Colonnade along the eastern rim.', color: '#94a3b8' },
            { id: 'herod-sanctuary', label: 'Gleaming Sanctuary Facade', x: 245, y: 110, w: 150, h: 118, biblicalMeasure: '100 × 100 cubits front facade (Josephus)', cubitsLength: 100, cubitsHeight: 100, scriptureRef: 'Mark 13:1–2', bookIdx: 40, chapter: 13, verse: 1, description: 'Clad in white marble and gold plates that shone "like a snow-capped mountain" (Josephus, War 5.5.6).', color: '#fbbf24' },
            { id: 'herod-stones', label: 'Western Wall Foundation Megaliths', x: 55, y: 248, w: 185, h: 36, biblicalMeasure: 'Up to 44.6 ft long × 11 ft high (~570 tons)', customImperial: '44.6 × 11 × 14 ft single stone', customMetric: '13.6 × 3.3 × 4.3 m single stone', scriptureRef: 'Mark 13:1 ("What wonderful stones!")', bookIdx: 40, chapter: 13, verse: 1, description: 'The "Western Stone" discovered in the Western Wall Tunnel confirms the disciples’ awe at Herod’s masonry.', color: '#38bdf8' },
        ],
    },

    // ================= PROPHESIED & VISIONARY STRUCTURES =================
    {
        id: 'ezekiels-vision-temple',
        name: 'Ezekiel’s Vision Temple, Altar & Sacred City',
        category: 'Prophesied & Visionary',
        era: 'Exilic Vision (573 BC · 25th Year of Exile)',
        defaultCubit: 'royal',
        scriptureRef: 'Ezekiel 40–48',
        bookIdx: 25,
        chapter: 40,
        verse: 5,
        biblicalHeadline: '500 × 500 Royal Cubits Wall · 25,000-Cubit Sacred District',
        cubitsDims: { l: 500, w: 500, h: 100 },
        modernComparison: 'Measured with a 6-Royal-Cubit Reed (~10.2 ft / 3.1 m); 500 × 500 Royal Cubits = ~850 × 850 ft (~16.6 acres), inside a ~8 × 8 mile Sacred Allotment!',
        modernBadge: 'Prophesied Vision · Royal Cubit (Ezek 40:5)',
        summary: 'In his 25th year of Babylonian exile, Ezekiel is guided by a bronze-gleaming man holding a measuring reed of 6 Royal Cubits through a symmetrical sanctuary where the Glory of the LORD returns through the East Gate.',
        scholarlyNote: 'Ezekiel 40:5 explicitly defines the Royal Cubit ("a cubit and a handbreadth" ≈ 20.4 in / 51.8 cm). Ezekiel 42:16–20 says 500 "reeds" in the Masoretic text vs. 500 "cubits" in the Septuagint — both scales are noted here!',
        blueprintKind: 'ezekiel-temple',
        hotspots: [
            { id: 'ez-outer', label: 'Outer Square Enclosure (500 × 500)', x: 75, y: 40, w: 490, h: 258, biblicalMeasure: '500 × 500 Royal Cubits (or 500 Reeds in MT 42:16)', cubitsLength: 500, cubitsWidth: 500, scriptureRef: 'Ezekiel 42:15–20', bookIdx: 25, chapter: 42, verse: 20, description: 'Perfectly symmetrical square separating the holy from the common; 6-cubit thick × 6-cubit high perimeter wall.', color: '#a855f7' },
            { id: 'ez-east-gate', label: 'Monumental East Gate (Glory Returns)', x: 465, y: 132, w: 96, h: 72, biblicalMeasure: '50 × 25 Royal Cubits', cubitsLength: 50, cubitsWidth: 25, scriptureRef: 'Ezekiel 40:6–16; 43:1–4', bookIdx: 25, chapter: 43, verse: 4, description: '7 steps up, 3 guard chambers on each side; sealed shut after the Glory of Israel’s God enters from the east (44:2).', color: '#fbbf24' },
            { id: 'ez-altar', label: 'Tiered Vision Altar (Harel / Ariel)', x: 318, y: 138, w: 60, h: 60, biblicalMeasure: '18 × 18 Royal Cubits base, 12 × 12 hearth', cubitsLength: 18, cubitsWidth: 18, cubitsHeight: 11, scriptureRef: 'Ezekiel 43:13–17', bookIdx: 25, chapter: 43, verse: 13, description: 'Stepped four-cornered altar centered in the 100×100 Inner Court directly aligned with the Sanctuary door.', color: '#ef4444' },
            { id: 'ez-city', label: '12-Gate City: YHWH-Shammah ("The LORD Is There")', x: 108, y: 116, w: 136, h: 104, biblicalMeasure: '4,500 × 4,500 cubits (18,000 perimeter)', cubitsLength: 4500, cubitsWidth: 4500, scriptureRef: 'Ezekiel 48:30–35', bookIdx: 25, chapter: 48, verse: 35, description: 'Set inside the 25,000×25,000 Sacred District with 3 tribal gates on North, East, South, and West.', color: '#10b981' },
        ],
    },
    {
        id: 'ezekiels-healing-river',
        name: 'Ezekiel’s 4,000-Cubit Healing River',
        category: 'Prophesied & Visionary',
        era: 'Prophesied Vision (Ezekiel 47)',
        defaultCubit: 'royal',
        scriptureRef: 'Ezekiel 47:1–12',
        bookIdx: 25,
        chapter: 47,
        verse: 3,
        biblicalHeadline: '4 × 1,000 Cubits Progressive Depths (Ankle → Swim)',
        cubitsDims: { l: 4000 },
        modernComparison: '4,000 Royal Cubits ≈ 1.29 miles / 2.07 km — deepening from a trickle to an uncrossable river with zero tributaries!',
        modernBadge: 'Prophesied Vision · 4 Measured Stages',
        summary: 'Trickling from beneath the Temple’s south threshold, the angelic guide measures four consecutive 1,000-cubit stretches as the waters deepen supernaturally and turn the Dead Sea fresh and teeming with fish.',
        scholarlyNote: 'Echoed directly in Zechariah 14:8 and Revelation 22:1–2 (the River of the Water of Life lined with fruit-bearing healing trees).',
        blueprintKind: 'ezekiel-river',
        hotspots: [
            { id: 'riv-1', label: 'Stage 1 · 1,000 Cubits (Ankle-Deep)', x: 65, y: 185, w: 118, h: 75, biblicalMeasure: '1,000 Royal Cubits (~1,700 ft / 518 m)', cubitsLength: 1000, scriptureRef: 'Ezekiel 47:3', bookIdx: 25, chapter: 47, verse: 3, description: 'Measured eastward from the threshold; water reaches ankle depth.', color: '#7dd3fc' },
            { id: 'riv-2', label: 'Stage 2 · 2,000 Cubits (Knee-Deep)', x: 195, y: 155, w: 118, h: 105, biblicalMeasure: '2,000 Royal Cubits (~3,400 ft / 1.04 km)', cubitsLength: 2000, scriptureRef: 'Ezekiel 47:4', bookIdx: 25, chapter: 47, verse: 4, description: 'Another 1,000 cubits measured; water deepens to the knees.', color: '#38bdf8' },
            { id: 'riv-3', label: 'Stage 3 · 3,000 Cubits (Waist-Deep)', x: 325, y: 122, w: 118, h: 138, biblicalMeasure: '3,000 Royal Cubits (~5,100 ft / 1.55 km)', cubitsLength: 3000, scriptureRef: 'Ezekiel 47:4', bookIdx: 25, chapter: 47, verse: 4, description: 'Third 1,000-cubit measure; current rises to the waist.', color: '#0284c7' },
            { id: 'riv-4', label: 'Stage 4 · 4,000 Cubits (Waters to Swim In)', x: 455, y: 78, w: 135, h: 182, biblicalMeasure: '4,000 Royal Cubits (~1.29 mi / 2.07 km)', cubitsLength: 4000, scriptureRef: 'Ezekiel 47:5–9', bookIdx: 25, chapter: 47, verse: 5, description: 'A river too deep to wade — flows into the Dead Sea making salt waters fresh, lined with monthly healing trees.', color: '#10b981' },
        ],
    },
    {
        id: 'zechariahs-flying-scroll',
        name: 'Zechariah’s Flying Scroll',
        category: 'Prophesied & Visionary',
        era: 'Post-Exilic Vision (519 BC)',
        defaultCubit: 'standard',
        scriptureRef: 'Zechariah 5:1–4',
        bookIdx: 37,
        chapter: 5,
        verse: 2,
        biblicalHeadline: '20 cubits long × 10 cubits wide',
        cubitsDims: { l: 20, w: 10 },
        modernComparison: '30 × 15 feet (9.1 × 4.6 m) — the size of a highway billboard unrolled across the sky!',
        modernBadge: 'Prophesied Vision · Exact Holy Place Footprint',
        summary: 'Zechariah lifts his eyes and sees a colossal unrolled parchment scroll flying over the land inscribed on both sides with covenant judgment against theft and false oaths.',
        scholarlyNote: 'Commentators note 20 × 10 cubits is the EXACT footprint of both the Tabernacle’s Holy Place (Exod 26) and Solomon’s Temple Porch (1 Kgs 6:3) — signifying judgment going forth directly from God’s Sanctuary.',
        blueprintKind: 'flying-scroll',
        hotspots: [
            { id: 'scroll-body', label: 'Unrolled Scroll (20 × 10 cubits)', x: 115, y: 86, w: 410, h: 168, biblicalMeasure: '20 × 10 cubits (~30 × 15 ft)', cubitsLength: 20, cubitsWidth: 10, scriptureRef: 'Zechariah 5:2', bookIdx: 37, chapter: 5, verse: 2, description: 'Written on both sides (like the two stone tablets of Sinai) — Exodus 20:7 (false oaths) & 20:15 (theft).', color: '#f59e0b' },
        ],
    },
    {
        id: 'new-jerusalem-revelation',
        name: 'New Jerusalem, 144-Cubit Wall & 1,600-Stadia Winepress',
        category: 'Prophesied & Visionary',
        era: 'Apocalyptic Vision (~AD 95)',
        defaultCubit: 'standard',
        scriptureRef: 'Revelation 21:15–21; 14:20',
        bookIdx: 65,
        chapter: 21,
        verse: 16,
        biblicalHeadline: '12,000 × 12,000 × 12,000 Stadia Cube · 144-Cubit Wall',
        customDims: {
            imperial: 'Cube: ~1,380–1,500 mi per side (~2.2M sq mi base) · Wall: 216 ft · Winepress: ~184 mi',
            metric: 'Cube: ~2,220 km per side (~4.9M km² base) · Wall: 65.8 m · Winepress: ~296 km',
        },
        modernComparison: 'Base covers half the continental United States (or London → Athens) AND towers ~1,400 miles high — over 5× higher than the International Space Station!',
        modernBadge: 'Prophesied Vision · 12 × 1,000 Symbolic Perfection',
        summary: 'An angel with a golden measuring rod measures the descending New Jerusalem as an immense crystal-gold cube — echoing the cubic Holy of Holies expanded to hold the redeemed of every nation.',
        scholarlyNote: '12,000 stadia (12 tribes × 1,000) and 144 cubits (12 × 12) combine literal measurement vocabulary with covenantal symmetry. Revelation 14:20’s 1,600 stadia (~184 mi / 296 km) mirrors the north-south length of Israel (Dan to Beersheba).',
        blueprintKind: 'new-jerusalem',
        hotspots: [
            { id: 'nj-cube', label: '12,000-Stadia Cubic City', x: 175, y: 44, w: 260, h: 210, biblicalMeasure: '12,000 × 12,000 × 12,000 stadia', customImperial: '~1,380 × 1,380 × 1,380 miles', customMetric: '~2,220 × 2,220 × 2,220 km', scriptureRef: 'Revelation 21:16', bookIdx: 65, chapter: 21, verse: 16, description: 'Like the Most Holy Place (10³ cubits in Tabernacle, 20³ in Solomon’s Temple), the whole city is a perfect cube — God’s presence fills every corner.', color: '#fbbf24' },
            { id: 'nj-wall', label: '144-Cubit Jasper Wall & 12 Jewel Foundations', x: 145, y: 244, w: 320, h: 42, biblicalMeasure: '144 cubits (by human/angelic measure)', cubitsHeight: 144, scriptureRef: 'Revelation 21:17–20', bookIdx: 65, chapter: 21, verse: 17, description: '144 cubits ≈ 216 ft / 66 m thick or high, built on 12 precious stones bearing the names of the 12 Apostles.', color: '#38bdf8' },
            { id: 'nj-winepress', label: 'Rev 14:20 · 1,600-Stadia Winepress Reference', x: 468, y: 118, w: 138, h: 120, biblicalMeasure: '1,600 stadia (4² × 10²)', customImperial: '~184 miles (Dan → Beersheba)', customMetric: '~296 km', scriptureRef: 'Revelation 14:20', bookIdx: 65, chapter: 14, verse: 20, description: '1,600 stadia outside the city represents comprehensive final judgment across the whole land.', color: '#ef4444' },
        ],
    },

    // ================= PEOPLE, GIANTS & MONUMENTS =================
    {
        id: 'nebuchadnezzar-haman',
        name: 'Nebuchadnezzar’s 60-Cubit Image & Haman’s 50-Cubit Gallows',
        category: 'People & Artifacts',
        era: 'Babylonian & Persian Empires (6th–5th c. BC)',
        defaultCubit: 'standard',
        scriptureRef: 'Daniel 3:1; Esther 5:14',
        bookIdx: 26,
        chapter: 3,
        verse: 1,
        biblicalHeadline: 'Golden Image: 60 × 6 cubits · Haman’s Pole: 50 cubits',
        cubitsDims: { l: 6, h: 60 },
        modernComparison: 'Nebuchadnezzar’s statue stood ~90 ft (9-story building, half the Statue of Liberty’s copper height); Haman’s pole stood ~75 ft (7 stories)!',
        modernBadge: '9-Story Statue vs. 7-Story Gallows',
        summary: 'Side-by-side scale comparison of two arrogant imperial monuments in Exile — both humbled by God’s faithfulness to Shadrach, Meshach, Abednego, and Mordecai.',
        scholarlyNote: 'Babylon used a base-60 (sexagesimal) number system — explaining Nebuchadnezzar’s striking 60×6 cubit proportion (10:1, likely including a tall pedestal).',
        blueprintKind: 'tall-monument',
        hotspots: [
            { id: 'mon-neb', label: 'Nebuchadnezzar’s Golden Image', x: 148, y: 36, w: 96, h: 254, biblicalMeasure: '60 cubits high × 6 cubits wide', cubitsHeight: 60, cubitsWidth: 6, scriptureRef: 'Daniel 3:1', bookIdx: 26, chapter: 3, verse: 1, description: 'Erected on the Plain of Dura; three Hebrew youths refused to bow even facing the fiery furnace.', color: '#fbbf24' },
            { id: 'mon-haman', label: 'Haman’s Gallows / Impaling Pole', x: 356, y: 78, w: 80, h: 212, biblicalMeasure: '50 cubits high (~75 ft / 23 m)', cubitsHeight: 50, scriptureRef: 'Esther 5:14; 7:10', bookIdx: 16, chapter: 5, verse: 14, description: 'Built in Haman’s courtyard for Mordecai so all Susa could see — ironically the very pole on which Haman met his end.', color: '#ef4444' },
        ],
    },
    {
        id: 'goliath-og-absalom',
        name: 'Goliath of Gath, King Og’s Bed & Absalom’s Hair',
        category: 'People & Artifacts',
        era: 'Exodus & United Monarchy',
        defaultCubit: 'standard',
        scriptureRef: '1 Samuel 17:4; Deuteronomy 3:11; 2 Samuel 14:26',
        bookIdx: 8,
        chapter: 17,
        verse: 4,
        biblicalHeadline: 'Goliath: 6c+1s (MT) / 4c+1s (DSS/LXX) · Og’s Bed: 9 × 4 cubits',
        customDims: {
            imperial: 'Goliath: 9 ft 9 in (MT) or 6 ft 9 in (DSS/LXX) · Og’s Bed: 13.5 × 6 ft · Absalom’s hair: ~5 lb',
            metric: 'Goliath: 2.97 m (MT) or 2.06 m (DSS/LXX) · Og’s Bed: 4.1 × 1.8 m · Absalom’s hair: ~2.3 kg',
        },
        modernComparison: 'Compared beside an average 5 ft 6 in ancient Israelite soldier and a modern 6 ft human!',
        modernBadge: 'Includes MT vs. Dead Sea Scrolls Text Note',
        summary: 'Visualizing Scripture’s most famous human & artifact measurements side-by-side with honest textual transparency.',
        scholarlyNote: 'Masoretic Hebrew reads Goliath’s height as "six cubits and a span" (~9′9″ / 2.97 m), while our oldest Hebrew witness (Dead Sea Scroll 4QSamᵃ), the Septuagint (LXX), and Josephus read "four cubits and a span" (~6′9″ / 2.06 m — still towering over a ~5′5″ Iron Age soldier!).',
        blueprintKind: 'goliath-og',
        hotspots: [
            { id: 'gol-mt', label: 'Goliath (MT: 6 cubits & a span)', x: 88, y: 42, w: 96, h: 248, biblicalMeasure: '6 cubits + 1 span (~9 ft 9 in / 2.97 m)', customImperial: '9 ft 9 in · Armor 125 lb', customMetric: '2.97 m · Armor 57 kg', scriptureRef: '1 Samuel 17:4–7', bookIdx: 8, chapter: 17, verse: 4, description: 'Bronze scale armor weighed 5,000 shekels (~125 lb / 57 kg) and iron spearhead 600 shekels (~15 lb / 6.8 kg).', color: '#ef4444' },
            { id: 'gol-dss', label: 'Goliath (DSS 4QSamᵃ / LXX: 4 cubits & a span)', x: 214, y: 112, w: 96, h: 178, biblicalMeasure: '4 cubits + 1 span (~6 ft 9 in / 2.06 m)', customImperial: '6 ft 9 in (NBA center height!)', customMetric: '2.06 m', scriptureRef: '1 Samuel 17:4 (4QSamᵃ / LXX)', bookIdx: 8, chapter: 17, verse: 4, description: 'Ancient textual witness from Qumran & Septuagint — over a full head taller than ancient Mediterranean men.', color: '#f59e0b' },
            { id: 'og-bed', label: 'King Og of Bashan’s Iron Bedstead', x: 356, y: 182, w: 230, h: 108, biblicalMeasure: '9 × 4 cubits (~13.5 × 6 ft)', cubitsLength: 9, cubitsWidth: 4, scriptureRef: 'Deuteronomy 3:11', bookIdx: 4, chapter: 3, verse: 11, description: 'Preserved in Rabbah of the Ammonites (modern Amman, Jordan); some scholars also note basalt royal sarcophagi.', color: '#38bdf8' },
        ],
    },
];

// ================= BIBLICAL WEIGHTS, MEASURES & CURRENCY CONVERTER =================
export interface BiblicalUnitDef {
    id: string;
    category: 'Length' | 'Weight' | 'Liquid' | 'Dry' | 'Currency';
    name: string;
    hebrewGreek: string;
    baseFactor: number; // relative to category base unit (meters | grams | liters | day-wages)
    baseUnitLabel: string;
    imperialNote: string;
    metricNote: string;
    scriptureExample: string;
}

export const BIBLICAL_UNITS: BiblicalUnitDef[] = [
    // Length (base = meters)
    { id: 'handbreadth', category: 'Length', name: 'Handbreadth (Tephach)', hebrewGreek: 'טֶפַח', baseFactor: 0.076, baseUnitLabel: 'm', imperialNote: '~3 inches', metricNote: '~7.6 cm', scriptureExample: '1 Kings 7:26 (Bronze Sea thickness)' },
    { id: 'span', category: 'Length', name: 'Span (Zereth)', hebrewGreek: 'זֶרֶת', baseFactor: 0.2286, baseUnitLabel: 'm', imperialNote: '~9 inches (½ cubit)', metricNote: '~22.9 cm', scriptureExample: '1 Samuel 17:4; Exodus 28:16' },
    { id: 'cubit', category: 'Length', name: 'Standard Cubit (Ammah)', hebrewGreek: 'אַמָּה', baseFactor: 0.4572, baseUnitLabel: 'm', imperialNote: '~18 inches / 1.5 ft', metricNote: '~45.7 cm', scriptureExample: 'Genesis 6:15; Exodus 25:10' },
    { id: 'royal-cubit', category: 'Length', name: 'Royal / Long Cubit', hebrewGreek: 'אַמָּה וָטֹפַח', baseFactor: 0.518, baseUnitLabel: 'm', imperialNote: '~20.4 inches / 1.7 ft', metricNote: '~51.8 cm', scriptureExample: 'Ezekiel 40:5 (Vision Temple)' },
    { id: 'reed', category: 'Length', name: 'Measuring Reed (Qaneh)', hebrewGreek: 'קָנֶה', baseFactor: 3.108, baseUnitLabel: 'm', imperialNote: '~10.2 ft (6 Royal cubits)', metricNote: '~3.11 m', scriptureExample: 'Ezekiel 40:5; Revelation 21:15' },
    { id: 'fathom', category: 'Length', name: 'Fathom (Orgyia)', hebrewGreek: 'ὀργυιά', baseFactor: 1.83, baseUnitLabel: 'm', imperialNote: '~6 ft (arm span)', metricNote: '~1.83 m', scriptureExample: 'Acts 27:28 (Shipwreck soundings)' },
    { id: 'stadion', category: 'Length', name: 'Stadion (Furlong)', hebrewGreek: 'στάδιον', baseFactor: 185, baseUnitLabel: 'm', imperialNote: '~607 ft (0.115 mi)', metricNote: '~185 m', scriptureExample: 'Luke 24:13; Revelation 21:16' },
    { id: 'sabbath-journey', category: 'Length', name: 'Sabbath Day’s Journey', hebrewGreek: 'σαββάτου ὁδός', baseFactor: 914, baseUnitLabel: 'm', imperialNote: '~2,000 cubits (~0.57 mi)', metricNote: '~914 m', scriptureExample: 'Acts 1:12 (Mount of Olives → Jerusalem)' },
    { id: 'roman-mile', category: 'Length', name: 'Roman Mile (Milion)', hebrewGreek: 'μίλιον', baseFactor: 1479, baseUnitLabel: 'm', imperialNote: '~4,854 ft (1,000 paces)', metricNote: '~1.48 km', scriptureExample: 'Matthew 5:41 ("Go two miles")' },

    // Weight (base = grams)
    { id: 'gerah', category: 'Weight', name: 'Gerah', hebrewGreek: 'גֵּרָה', baseFactor: 0.57, baseUnitLabel: 'g', imperialNote: '~0.02 oz (1/20 shekel)', metricNote: '~0.57 g', scriptureExample: 'Exodus 30:13' },
    { id: 'bekah', category: 'Weight', name: 'Bekah (Half-Shekel)', hebrewGreek: 'בֶּקַע', baseFactor: 5.7, baseUnitLabel: 'g', imperialNote: '~0.2 oz (Temple poll tax)', metricNote: '~5.7 g', scriptureExample: 'Exodus 38:26' },
    { id: 'shekel', category: 'Weight', name: 'Shekel', hebrewGreek: 'שֶׁקֶל', baseFactor: 11.4, baseUnitLabel: 'g', imperialNote: '~0.4 oz', metricNote: '~11.4 g', scriptureExample: 'Genesis 23:15; 1 Samuel 17:5' },
    { id: 'mina-wt', category: 'Weight', name: 'Mina (Maneh)', hebrewGreek: 'מָנֶה / μνᾶ', baseFactor: 570, baseUnitLabel: 'g', imperialNote: '~1.25 lb (50–60 shekels)', metricNote: '~570 g', scriptureExample: '1 Kings 10:17; Ezekiel 45:12' },
    { id: 'talent-wt', category: 'Weight', name: 'Talent (Kikkar)', hebrewGreek: 'כִּכָּר / τάλαντον', baseFactor: 34200, baseUnitLabel: 'g', imperialNote: '~75 lb (3,000 shekels)', metricNote: '~34.2 kg', scriptureExample: 'Exodus 25:39 (Menorah); Rev 16:21' },

    // Liquid (base = liters)
    { id: 'log', category: 'Liquid', name: 'Log', hebrewGreek: 'לֹג', baseFactor: 0.31, baseUnitLabel: 'L', imperialNote: '~10.5 fl oz (~⅓ qt)', metricNote: '~0.31 L', scriptureExample: 'Leviticus 14:10' },
    { id: 'hin', category: 'Liquid', name: 'Hin', hebrewGreek: 'הִין', baseFactor: 3.67, baseUnitLabel: 'L', imperialNote: '~1 gallon (12 logs)', metricNote: '~3.67 L', scriptureExample: 'Exodus 29:40; Ezekiel 4:11' },
    { id: 'bath', category: 'Liquid', name: 'Bath', hebrewGreek: 'בַּת', baseFactor: 22.0, baseUnitLabel: 'L', imperialNote: '~5.8 gallons (6 hins)', metricNote: '~22 L', scriptureExample: '1 Kings 7:26; Luke 16:6' },
    { id: 'cor-liq', category: 'Liquid', name: 'Cor / Homer', hebrewGreek: 'כֹּר', baseFactor: 220.0, baseUnitLabel: 'L', imperialNote: '~58 gallons (10 baths)', metricNote: '~220 L', scriptureExample: 'Ezekiel 45:14' },

    // Dry (base = liters)
    { id: 'omer', category: 'Dry', name: 'Omer', hebrewGreek: 'עֹמֶר', baseFactor: 2.2, baseUnitLabel: 'L', imperialNote: '~2 dry quarts (daily manna)', metricNote: '~2.2 L', scriptureExample: 'Exodus 16:16 (Daily Manna)' },
    { id: 'seah', category: 'Dry', name: 'Seah', hebrewGreek: 'סְאָה / σάτον', baseFactor: 7.33, baseUnitLabel: 'L', imperialNote: '~6.7 dry quarts (⅓ ephah)', metricNote: '~7.3 L', scriptureExample: 'Genesis 18:6; Matthew 13:33' },
    { id: 'ephah', category: 'Dry', name: 'Ephah', hebrewGreek: 'אֵיפָה', baseFactor: 22.0, baseUnitLabel: 'L', imperialNote: '~20 dry quarts (⅗ bushel)', metricNote: '~22 L', scriptureExample: 'Ruth 2:17; Zechariah 5:6' },
    { id: 'homer-dry', category: 'Dry', name: 'Homer / Cor', hebrewGreek: 'חֹמֶר', baseFactor: 220.0, baseUnitLabel: 'L', imperialNote: '~6.2 bushels (10 ephahs)', metricNote: '~220 L', scriptureExample: 'Isaiah 5:10; Hosea 3:2' },

    // Currency (base = 1 Day's Labor Wage = 1 Denarius)
    { id: 'lepton', category: 'Currency', name: 'Lepton ("Widow’s Mite")', hebrewGreek: 'λεπτόν', baseFactor: 0.0078, baseUnitLabel: 'day-wages', imperialNote: '1/128 denarius (~5 min wage)', metricNote: 'Smallest bronze coin', scriptureExample: 'Mark 12:42 (Two leptons)' },
    { id: 'assarion', category: 'Currency', name: 'Assarion (Farthing)', hebrewGreek: 'ἀσσάριον', baseFactor: 0.0625, baseUnitLabel: 'day-wages', imperialNote: '1/16 denarius (~30 min wage)', metricNote: '2 sparrows price', scriptureExample: 'Matthew 10:29' },
    { id: 'denarius', category: 'Currency', name: 'Denarius / Drachma', hebrewGreek: 'δηνάριον / δραχμή', baseFactor: 1, baseUnitLabel: 'day-wages', imperialNote: '1 Full Day’s Wage (silver)', metricNote: '~3.8g silver coin', scriptureExample: 'Matthew 20:2; Luke 15:8' },
    { id: 'shekel-coin', category: 'Currency', name: 'Tyrian Shekel / Stater', hebrewGreek: 'στατήρ', baseFactor: 4, baseUnitLabel: 'day-wages', imperialNote: '4 Days’ Wages (Temple tax for 2)', metricNote: '~14g pure silver', scriptureExample: 'Matthew 17:27; 26:15 (30 silver)' },
    { id: 'mina-coin', category: 'Currency', name: 'Mina (Pound)', hebrewGreek: 'μνᾶ', baseFactor: 100, baseUnitLabel: 'day-wages', imperialNote: '100 Days’ Wages (~3.5 months)', metricNote: '100 drachmas', scriptureExample: 'Luke 19:13 (Parable of Ten Minas)' },
    { id: 'talent-coin', category: 'Currency', name: 'Talent (Silver)', hebrewGreek: 'τάλαντον', baseFactor: 6000, baseUnitLabel: 'day-wages', imperialNote: '6,000 Days’ Wages (~20 years’ pay!)', metricNote: '60 minas', scriptureExample: 'Matthew 18:24 (10,000 talents!); 25:15' },
];
