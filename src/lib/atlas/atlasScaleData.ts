/**
 * atlasScaleData v2 — Complete Historical & Prophesied Biblical Dimensions, Bespoke Cutaway Art,
 * Orthographic Multi-Views, Sacred Objects (Ark of the Covenant, Aaron's Garments, Armor of God,
 * Daniel 2 Prophetic Statue, Tabernacle 4-Layer Roof), and Clickable Strong's Units!
 */

export type CubitStandard = 'standard' | 'royal';
export type UnitSystem = 'imperial' | 'metric';
export type ScaleViewAngle = 'illustrated' | 'top' | 'side' | 'front' | 'iso' | 'section';

export interface DimensionHotspot {
    id: string;
    label: string;
    x: number; // SVG viewBox 0..640
    y: number; // SVG viewBox 0..340
    w: number;
    h: number;
    anchorX?: number; // Exact target point on object for leader line
    anchorY?: number;
    badgeX?: number;  // Exact numbered badge (1, 2, 3...) placement
    badgeY?: number;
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
    strongsId?: string;
}

export interface BiblicalStructureDef {
    id: string;
    name: string;
    category: 'Historical Structures' | 'Sacred Objects & Garments' | 'Prophesied & Visionary' | 'People & Artifacts';
    era: string;
    defaultCubit: CubitStandard;
    illustrationUrl?: string;
    illustrationCredit?: string;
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
    materialsBreakdown?: Array<{ layer: string; material: string; scripture: string; meaning: string }>;
    blueprintKind:
        | 'ark'
        | 'tabernacle'
        | 'ark-covenant'
        | 'aarons-garments'
        | 'solomon-temple'
        | 'herod-temple'
        | 'ezekiel-temple'
        | 'ezekiel-river'
        | 'new-jerusalem'
        | 'flying-scroll'
        | 'armor-of-god'
        | 'daniel-statue'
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
        era: 'Primeval / Flood Era (Flood Depth: 15 Cubits Above Peaks, Gen 7:20)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/noahs-ark.jpg',
        illustrationCredit: 'Original Parchments Editorial Architectural Cutaway',
        scriptureRef: 'Genesis 6:14–16',
        bookIdx: 0,
        chapter: 6,
        verse: 15,
        biblicalHeadline: '300 × 50 × 30 cubits (3 Decks · Gopher Wood & Pitch)',
        cubitsDims: { l: 300, w: 50, h: 30 },
        modernComparison: '1.5× an American Football Field (450 ft) & nearly 2× longer than a Boeing 747 Jumbo Jet (231 ft)!',
        modernBadge: '1.5× Football Field · 6:1 Naval Ratio',
        summary: 'A massive pitch-sealed gopher-wood barge engineered with a 6:1 length-to-beam ratio — remarkably close to modern ocean cargo vessels for maximum wave stability.',
        scholarlyNote: 'A 1993 KRISO naval architecture study confirmed the 300×50×30 proportion achieves an optimal balance of hull strength, overturning stability, and comfort in heavy seas. Genesis 7:20 records floodwaters rising 15 cubits (~22.5 ft) above the peaks (the Ark’s loaded draft — half its 30-cubit hull height!).',
        materialsBreakdown: [
            { layer: 'Frame & Planking', material: 'Gopher Wood (Hebrew gopher — cypress/cedar resinous timber)', scripture: 'Gen 6:14', meaning: 'Water-resistant structural hull.' },
            { layer: 'Waterproofing', material: 'Pitch (kopher — bitumen) inside & out', scripture: 'Gen 6:14', meaning: 'Same Hebrew root as "atonement/covering" (kippur)!' },
            { layer: 'Interior', material: '3 Stacked Decks & Divided Rooms (qinnim / "nests")', scripture: 'Gen 6:14, 16', meaning: '~101,000 sq ft deck area.' },
        ],
        blueprintKind: 'ark',
        hotspots: [
            { id: 'ark-hull', label: 'Main Hull (300 × 50 × 30 cubits)', x: 64, y: 112, w: 512, h: 112, anchorX: 162, anchorY: 164, badgeX: 102, badgeY: 132, biblicalMeasure: '300 × 50 × 30 cubits', cubitsLength: 300, cubitsWidth: 50, cubitsHeight: 30, scriptureRef: 'Genesis 6:15', bookIdx: 0, chapter: 6, verse: 15, description: 'Internal deck area across 3 levels ≈ 95,000–101,000 sq ft (~450 standard livestock railcars of volume).', color: '#f59e0b' },
            { id: 'ark-roof', label: '1-Cubit Upper Skylight / Ventilation Strip', x: 104, y: 95, w: 432, h: 18, anchorX: 500, anchorY: 104, badgeX: 552, badgeY: 94, biblicalMeasure: '1 cubit below roof', cubitsHeight: 1, scriptureRef: 'Genesis 6:16', bookIdx: 0, chapter: 6, verse: 16, description: 'Hebrew tsohar ("light/roof opening") ran around the top below the overhanging roof for light and airflow.', color: '#38bdf8' },
            { id: 'ark-decks', label: 'Three Internal Decks', x: 76, y: 146, w: 488, h: 74, anchorX: 432, anchorY: 184, badgeX: 472, badgeY: 204, biblicalMeasure: 'Lower, Second & Third Decks', cubitsHeight: 10, scriptureRef: 'Genesis 6:16', bookIdx: 0, chapter: 6, verse: 16, description: 'Each deck stood ~10 cubits (~15 ft) tall, divided into interior compartments sealed inside and out with pitch.', color: '#fb923c' },
            { id: 'ark-door', label: 'Single Side Door', x: 294, y: 164, w: 44, h: 54, anchorX: 334, anchorY: 190, badgeX: 358, badgeY: 190, biblicalMeasure: 'Set in the side of the Ark', scriptureRef: 'Genesis 6:16; 7:16', bookIdx: 0, chapter: 7, verse: 16, description: 'One entrance into safety — "and the LORD shut him in" (Gen 7:16).', color: '#10b981' },
        ],
    },
    {
        id: 'wilderness-tabernacle',
        name: 'Wilderness Tabernacle, 4-Layer Roof & 6 Furnishings',
        category: 'Historical Structures',
        era: 'Exodus / Sinai (~1446 / ~1260 BC)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/tabernacle.jpg',
        illustrationCredit: 'Original Parchments Editorial Architectural Cutaway',
        scriptureRef: 'Exodus 25–27; 30',
        bookIdx: 1,
        chapter: 25,
        verse: 8,
        biblicalHeadline: 'Courtyard 100 × 50 cubits · Tent 30 × 10 × 10 cubits · 4 Roof Layers',
        cubitsDims: { l: 100, w: 50, h: 10 },
        modernComparison: 'Courtyard ≈ half a football field (150 × 75 ft); Sanctuary tent ≈ a 45 × 15 ft chapel!',
        modernBadge: 'Portable Sanctuary · 4-Layer Roof & 6 Furnishings',
        summary: 'Israel’s portable dwelling place of God crafted at Mount Sinai from acacia wood, gold, 100 talents of silver bases, bronze sockets, and 4 layered roof coverings.',
        scholarlyNote: 'Notice the metal progression moving inward toward God’s Presence: Bronze in the Outer Court → Silver sockets & pillars → Pure Gold inside the Holy & Most Holy Places!',
        materialsBreakdown: [
            { layer: 'Layer 1 (Innermost Ceiling)', material: 'Fine Twined Linen with Tekhelet Blue, Purple & Scarlet Yarn + Embroidered Cherubim', scripture: 'Exod 26:1', meaning: 'Heavenly throne canopy seen only by priests inside.' },
            { layer: 'Layer 2 (Insulating Tent)', material: '11 Curtains of Woven Goat’s Hair joined with 50 Bronze Clasps', scripture: 'Exod 26:7', meaning: 'Dark protective tent cover extending over the linen.' },
            { layer: 'Layer 3 (Weather Barrier)', material: 'Ram Skins Dyed Red', scripture: 'Exod 26:14', meaning: 'Rich crimson covering echoing atoning substitution.' },
            { layer: 'Layer 4 (Outermost Weatherproof)', material: 'Tachash (Durable Fine Leather / Dugong or Badger Skins)', scripture: 'Exod 26:14', meaning: 'Weathered desert exterior concealing glorious gold & cherubim within!' },
            { layer: 'Curtains, Veil & Frames', material: '48 Acacia Wood Frames overlaid in Gold resting on 100 Silver Bases; 4-color Cherubim Veil', scripture: 'Exod 26:15–33', meaning: 'Veil torn top-to-bottom at Calvary (Matt 27:51).' },
        ],
        blueprintKind: 'tabernacle',
        hotspots: [
            { id: 'tab-courtyard', label: 'Outer Courtyard Perimeter (100 × 50 cubits)', x: 44, y: 48, w: 552, h: 242, anchorX: 556, anchorY: 66, badgeX: 572, badgeY: 64, biblicalMeasure: '100 × 50 × 5 cubits white linen fence', cubitsLength: 100, cubitsWidth: 50, cubitsHeight: 5, scriptureRef: 'Exodus 27:9–18', bookIdx: 1, chapter: 27, verse: 18, description: '60 bronze-socketed pillars draped with fine white linen 5 cubits (7.5 ft) high; single 20-cubit eastern gate.', color: '#94a3b8' },
            { id: 'tab-altar', label: 'Bronze Altar of Burnt Offering', x: 460, y: 138, w: 60, h: 60, anchorX: 490, anchorY: 168, badgeX: 490, badgeY: 118, biblicalMeasure: '5 × 5 × 3 cubits', cubitsLength: 5, cubitsWidth: 5, cubitsHeight: 3, scriptureRef: 'Exodus 27:1–8', bookIdx: 1, chapter: 27, verse: 1, description: 'Acacia wood overlaid with bronze, four corner horns, and bronze grate — first stop for atonement upon entering.', color: '#ef4444' },
            { id: 'tab-laver', label: 'Bronze Laver (Basin)', x: 382, y: 146, w: 44, h: 44, anchorX: 404, anchorY: 168, badgeX: 404, badgeY: 122, biblicalMeasure: 'Crafted from women’s bronze mirrors', scriptureRef: 'Exodus 30:17–21; 38:8', bookIdx: 1, chapter: 30, verse: 18, description: 'Filled with water between the Bronze Altar and Tent for priestly hand & foot washing.', color: '#38bdf8' },
            { id: 'tab-showbread', label: 'Table of Showbread (North)', x: 258, y: 114, w: 44, h: 24, anchorX: 280, anchorY: 126, badgeX: 344, badgeY: 82, biblicalMeasure: '2 × 1 × 1.5 cubits', cubitsLength: 2, cubitsWidth: 1, cubitsHeight: 1.5, scriptureRef: 'Exodus 25:23–30', bookIdx: 1, chapter: 25, verse: 23, description: 'Gold-overlaid acacia table on the north side holding 12 fresh loaves representing Israel’s 12 tribes.', color: '#f59e0b' },
            { id: 'tab-menorah', label: 'Golden Lampstand / Menorah (South)', x: 258, y: 198, w: 44, h: 24, anchorX: 280, anchorY: 210, badgeX: 308, badgeY: 258, biblicalMeasure: '1 talent (~75 lb / 34.2 kg) pure gold', customImperial: '~75 lb hammered gold', customMetric: '~34.2 kg hammered gold', scriptureRef: 'Exodus 25:31–40', bookIdx: 1, chapter: 25, verse: 31, description: 'Hammered from a single talent of pure gold (worth ~$3M+ today!) with seven almond-blossom oil lamps.', color: '#eab308' },
            { id: 'tab-incense', label: 'Golden Altar of Incense (Before Veil)', x: 204, y: 154, w: 28, h: 28, anchorX: 218, anchorY: 168, badgeX: 230, badgeY: 258, biblicalMeasure: '1 × 1 × 2 cubits', cubitsLength: 1, cubitsWidth: 1, cubitsHeight: 2, scriptureRef: 'Exodus 30:1–10', bookIdx: 1, chapter: 30, verse: 1, description: 'Stood directly before the Veil; fragrant incense burned morning and evening symbolizing prayer ascending to God.', color: '#a855f7' },
            { id: 'tab-ark', label: 'Ark of the Covenant & Mercy Seat', x: 118, y: 146, w: 50, h: 42, anchorX: 143, anchorY: 168, badgeX: 72, badgeY: 168, biblicalMeasure: '2.5 × 1.5 × 1.5 cubits', cubitsLength: 2.5, cubitsWidth: 1.5, cubitsHeight: 1.5, scriptureRef: 'Exodus 25:10–22', bookIdx: 1, chapter: 25, verse: 10, description: 'Housed inside the 10×10×10 cubit Most Holy Place; topped by solid gold cherubim overshadowing the Mercy Seat.', color: '#fbbf24' },
        ],
    },

    // ================= DEDICATED SACRED OBJECTS & GARMENTS =================
    {
        id: 'ark-of-the-covenant',
        name: 'Ark of the Covenant & Mercy Seat',
        category: 'Sacred Objects & Garments',
        era: 'Mount Sinai → Solomon’s Temple (Exod 25; Heb 9:4)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/ark-covenant.jpg',
        illustrationCredit: 'Original Parchments Editorial Museum Illustration',
        scriptureRef: 'Exodus 25:10–22; Hebrews 9:4',
        bookIdx: 1,
        chapter: 25,
        verse: 10,
        biblicalHeadline: '2.5 × 1.5 × 1.5 cubits · Solid Gold Mercy Seat & Cherubim',
        cubitsDims: { l: 2.5, w: 1.5, h: 1.5 },
        modernComparison: 'Chest size ≈ 3.75 ft × 2.25 ft × 2.25 ft (1.14 × 0.69 × 0.69 m) — portable throne-footstool of God carried on priests’ shoulders!',
        modernBadge: 'Earthly Throne of God · 3 Sacred Contents Inside',
        summary: 'Crafted by Bezalel from incorruptible acacia wood overlaid inside and out with pure gold, ringed with gold crown molding, carried on permanent poles, and topped by the solid-gold Mercy Seat (kapporet) between two cherubim.',
        scholarlyNote: 'In Romans 3:25, Paul uses the exact Greek Septuagint word for the Mercy Seat — hilastērion (G2435) — declaring Jesus Himself to be our living Mercy Seat!',
        materialsBreakdown: [
            { layer: 'Chest Structure', material: 'Acacia Wood (Shittim) overlaid inside & out with Pure Gold + Gold Crown Molding', scripture: 'Exod 25:10–11', meaning: 'Humanity (wood) united with Deity (pure gold).' },
            { layer: 'Mercy Seat (Kapporet)', material: 'Pure Solid Hammered Gold + Two Facing Winged Cherubim of one piece', scripture: 'Exod 25:17–22', meaning: 'Where God spoke with Moses & blood was sprinkled on Yom Kippur.' },
            { layer: 'Carrying Hardware', material: '4 Cast-Gold Corner Rings + 2 Permanent Gold-Overlaid Acacia Poles', scripture: 'Exod 25:12–15', meaning: 'Poles never removed; carried reverently on Levites’ shoulders.' },
            { layer: '3 Sacred Contents Inside', material: 'Two Stone Tablets of the Ten Commandments · Golden Jar of Manna · Aaron’s Budding Almond Rod', scripture: 'Heb 9:4', meaning: 'God’s Word, God’s Provision & God’s Chosen Priesthood.' },
        ],
        blueprintKind: 'ark-covenant',
        hotspots: [
            { id: 'ac-mercy', label: 'Solid Gold Mercy Seat & Two Cherubim', x: 168, y: 74, w: 304, h: 78, anchorX: 392, anchorY: 112, badgeX: 462, badgeY: 100, biblicalMeasure: '2.5 × 1.5 cubits solid hammered gold', cubitsLength: 2.5, cubitsWidth: 1.5, scriptureRef: 'Exodus 25:17–22', bookIdx: 1, chapter: 25, verse: 17, description: '"There I will meet with you, and from above the mercy seat, from between the two cherubim, I will speak with you."', color: '#fbbf24', strongsId: 'H3727' },
            { id: 'ac-chest', label: 'Gold-Overlaid Acacia Chest & Molding', x: 176, y: 152, w: 288, h: 114, anchorX: 196, anchorY: 184, badgeX: 138, badgeY: 180, biblicalMeasure: '2.5 × 1.5 × 1.5 cubits (~45 × 27 × 27 in)', cubitsLength: 2.5, cubitsWidth: 1.5, cubitsHeight: 1.5, scriptureRef: 'Exodus 25:10–11', bookIdx: 1, chapter: 25, verse: 10, description: 'Contained the Stone Tablets of the Covenant, Golden Jar of Manna, and Aaron’s budding rod (Heb 9:4).', color: '#f59e0b', strongsId: 'H727' },
            { id: 'ac-poles', label: 'Four Gold Rings & Carrying Poles', x: 48, y: 220, w: 544, h: 32, anchorX: 500, anchorY: 234, badgeX: 550, badgeY: 204, biblicalMeasure: 'Poles remain permanently in the rings', scriptureRef: 'Exodus 25:12–15', bookIdx: 1, chapter: 25, verse: 14, description: 'Kept priests from ever touching the holy Ark directly during Israel’s wilderness marches.', color: '#38bdf8' },
        ],
    },
    {
        id: 'aarons-high-priestly-garments',
        name: 'High Priest Aaron’s Sacred Garments (8 Pieces & 12 Stones)',
        category: 'Sacred Objects & Garments',
        era: 'Mount Sinai → Second Temple (Exodus 28 & 39)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/aarons-garments.jpg',
        illustrationCredit: 'Original Parchments Editorial Museum Illustration',
        scriptureRef: 'Exodus 28:1–43; 39:1–31',
        bookIdx: 1,
        chapter: 28,
        verse: 2,
        biblicalHeadline: '"For Glory and for Beauty" · Breastpiece 1×1 Span (9×9 in) · 12 Engraved Gems',
        customDims: { imperial: 'Breastpiece: 9 × 9 in square · 12 Tribe Gems + 2 Onyx Shoulder Stones', metric: 'Breastpiece: 22.9 × 22.9 cm square · 12 Tribe Gems + 2 Onyx Shoulder Stones' },
        modernComparison: 'Woven with beaten gold leaf cut into fine threads alongside royal Tyrian purple, crimson scarlet, tekhelet blue, and Egyptian linen!',
        modernBadge: '8 Sacred Pieces · 12 Tribes on Heart & Shoulders',
        summary: 'Every single thread and stone of the High Priest’s vestments preached a living visual theology — carrying all 12 Tribes of Israel on his shoulders (strength) and over his heart (intercession) before God.',
        scholarlyNote: 'Notice how Jesus our Great High Priest fulfills every piece in Hebrews 4–9 and Revelation 1:13 (golden sash across His chest)!',
        materialsBreakdown: [
            { layer: '1. Linen Undergarments & Woven White Tunic', material: 'Checkered Fine White Linen (Ketonet)', scripture: 'Exod 28:39–42', meaning: 'Foundational spotless holiness.' },
            { layer: '2. Blue Robe of the Ephod', material: 'Seamless All-Blue Wool/Linen (Tekhelet) with Golden Bells & Blue/Purple/Scarlet Pomegranates on the hem', scripture: 'Exod 28:31–35', meaning: 'Heavenly blue; bells sounded audibly as he ministered inside the Holy Place!' },
            { layer: '3. The Ephod & 2 Onyx Shoulder Stones', material: 'Gold Thread, Blue, Purple, Scarlet & Linen · 2 Engraved Onyx Stones (6 tribes each)', scripture: 'Exod 28:6–14', meaning: 'Bearing Israel’s weight upon his shoulders before the LORD.' },
            { layer: '4. Breastpiece of Judgment & Urim/Thummim', material: 'Doubled 1×1 Span (9×9 in) Pouch set with 12 Engraved Precious Stones in Gold Filigree', scripture: 'Exod 28:15–30', meaning: 'Carrying all 12 tribes over his heart + Urim & Thummim ("Lights & Perfections") for divine guidance.' },
            { layer: '5. Turban & Pure Gold Forehead Plate', material: 'Fine Linen Turban (Mitre) + Pure Gold Crown engraved "HOLINESS TO THE LORD" (קֹדֶשׁ לַיהוָה)', scripture: 'Exod 28:36–38', meaning: 'Consecrated mind & representation before God.' },
        ],
        blueprintKind: 'aarons-garments',
        hotspots: [
            { id: 'ag-crown', label: 'Turban & Gold Plate ("HOLINESS TO THE LORD")', x: 266, y: 26, w: 108, h: 42, anchorX: 356, anchorY: 50, badgeX: 432, badgeY: 48, biblicalMeasure: 'Pure gold engraved like a signet (קֹדֶשׁ לַיהוָה)', scriptureRef: 'Exodus 28:36–38', bookIdx: 1, chapter: 28, verse: 36, description: 'Fastened on the front of the linen turban with a blue cord — bearing Israel’s holy offerings for acceptance.', color: '#fbbf24', strongsId: 'H6731' },
            { id: 'ag-onyx', label: 'Two Engraved Onyx Shoulder Stones', x: 236, y: 78, w: 168, h: 28, anchorX: 244, anchorY: 90, badgeX: 168, badgeY: 88, biblicalMeasure: '6 tribal names engraved on each shoulder', scriptureRef: 'Exodus 28:9–12', bookIdx: 1, chapter: 28, verse: 9, description: 'Birth-order names of Jacob’s 12 sons carried on the High Priest’s shoulders as stones of remembrance.', color: '#94a3b8', strongsId: 'H7718' },
            { id: 'ag-breastpiece', label: 'Breastpiece of Judgment (12 Precious Stones)', x: 270, y: 118, w: 100, h: 78, anchorX: 364, anchorY: 154, badgeX: 444, badgeY: 154, biblicalMeasure: '1 span × 1 span (~9 × 9 in) · 4 rows × 3 gems', customImperial: '9 × 9 in (22.9 × 22.9 cm)', customMetric: '22.9 × 22.9 cm square', scriptureRef: 'Exodus 28:15–30', bookIdx: 1, chapter: 28, verse: 15, description: 'Sardius, Topaz, Carbuncle | Emerald, Sapphire, Diamond | Ligure, Agate, Amethyst | Beryl, Onyx, Jasper — holding Urim & Thummim over his heart!', color: '#10b981', strongsId: 'H2833' },
            { id: 'ag-ephod', label: 'Embroidered Ephod & Woven Sash', x: 242, y: 196, w: 156, h: 48, anchorX: 248, anchorY: 214, badgeX: 168, badgeY: 214, biblicalMeasure: 'Gold thread, Tekhelet blue, Tyrian purple & scarlet', scriptureRef: 'Exodus 28:6–8', bookIdx: 1, chapter: 28, verse: 6, description: 'Royal apron-vestment skillfully woven with hammered gold wire and richly dyed yarns.', color: '#a855f7', strongsId: 'H646' },
            { id: 'ag-hem', label: 'Blue Robe Hem: Golden Bells & Pomegranates', x: 212, y: 248, w: 216, h: 52, anchorX: 400, anchorY: 280, badgeX: 472, badgeY: 272, biblicalMeasure: 'Alternating solid gold bells & woven pomegranates', scriptureRef: 'Exodus 28:33–35', bookIdx: 1, chapter: 28, verse: 34, description: 'All-blue seamless robe whose golden bells rang audibly whenever Aaron entered and exited the Holy Place.', color: '#38bdf8', strongsId: 'H6472' },
        ],
    },
    {
        id: 'armor-of-god',
        name: 'The Full Armor of God (Ephesians 6:10–17)',
        category: 'Sacred Objects & Garments',
        era: '1st Century AD (Roman Prison Epistle, c. AD 60–62)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/armor-of-god.jpg',
        illustrationCredit: 'Original Parchments Editorial Museum Illustration',
        scriptureRef: 'Ephesians 6:10–17',
        bookIdx: 48,
        chapter: 6,
        verse: 11,
        biblicalHeadline: '6 Pieces of Roman Legionary Panoply · Rooted in Isaiah 59:17',
        customDims: { imperial: 'Scutum Shield: ~4 × 2.5 ft · Machaira Sword: ~20–24 in', metric: 'Scutum Shield: ~1.2 × 0.75 m · Machaira Sword: ~50–60 cm' },
        modernComparison: 'Chained to a Roman Praetorian guard in Rome, Paul looked right at his guard’s 6-piece armor and connected it to Isaiah 59:17 where God Himself wears righteousness & salvation!',
        modernBadge: '6 Clickable Pieces · Greek Strong’s & Isaiah 59 Roots',
        summary: 'Every piece of the Roman panoplia (full armor) corresponded to a specific frontline survival function in close-quarters combat — re-framed by Paul as spiritual resilience in Christ.',
        scholarlyNote: 'Paul’s imagery comes simultaneously from the 1st-century Roman legionary beside him AND the Old Testament portrait of Messiah-Warrior in Isaiah 11:5 & 59:17!',
        blueprintKind: 'armor-of-god',
        hotspots: [
            { id: 'arm-helmet', label: 'Helmet of Salvation (Galea / Perikephalaia)', x: 278, y: 32, w: 84, h: 48, anchorX: 348, anchorY: 54, badgeX: 396, badgeY: 46, biblicalMeasure: 'Bronze/iron legionary helmet with cheek guards', scriptureRef: 'Ephesians 6:17; Isaiah 59:17', bookIdx: 48, chapter: 6, verse: 17, description: 'Protects the mind against doubt and despair through confident assurance of salvation in Christ.', color: '#fbbf24', strongsId: 'G4030' },
            { id: 'arm-breastplate', label: 'Breastplate of Righteousness (Lorica / Thōrax)', x: 256, y: 82, w: 128, h: 82, anchorX: 368, anchorY: 118, badgeX: 416, badgeY: 96, biblicalMeasure: 'Segmented iron/bronze chest armor', scriptureRef: 'Ephesians 6:14; Isaiah 59:17', bookIdx: 48, chapter: 6, verse: 14, description: 'Guards the heart and vital organs — both Christ’s imputed righteousness and upright daily living.', color: '#ef4444', strongsId: 'G2382' },
            { id: 'arm-belt', label: 'Belt of Truth (Cingulum / Zōnē)', x: 262, y: 164, w: 116, h: 28, anchorX: 270, anchorY: 178, badgeX: 232, badgeY: 198, biblicalMeasure: 'Studded heavy leather military belt', scriptureRef: 'Ephesians 6:14; Isaiah 11:5', bookIdx: 48, chapter: 6, verse: 14, description: 'Held the tunic tight and anchored the sword scabbard — truthfulness holds every other virtue together.', color: '#f59e0b', strongsId: 'G2223' },
            { id: 'arm-shield', label: 'Shield of Faith (Scutum / Thyreos)', x: 118, y: 94, w: 104, h: 160, anchorX: 146, anchorY: 122, badgeX: 90, badgeY: 122, biblicalMeasure: '~4 × 2.5 ft door-shaped curved tower shield', customImperial: '~4.0 × 2.5 ft leather-covered', customMetric: '~1.2 × 0.75 m', scriptureRef: 'Ephesians 6:16', bookIdx: 48, chapter: 6, verse: 16, description: 'Greek thyreos ("door-shield") — soaked in water before battle to extinguish pitch-dipped flaming arrows!', color: '#38bdf8', strongsId: 'G2375' },
            { id: 'arm-sword', label: 'Sword of the Spirit (Machaira)', x: 438, y: 104, w: 72, h: 152, anchorX: 484, anchorY: 148, badgeX: 544, badgeY: 148, biblicalMeasure: '~20–24 in double-edged short thrusting blade', customImperial: '~20–24 in close-combat blade', customMetric: '~50–60 cm', scriptureRef: 'Ephesians 6:17; Hebrews 4:12', bookIdx: 48, chapter: 6, verse: 17, description: 'The spoken Word (rhēma) of God — exactly how Jesus answered every wilderness temptation ("It is written!").', color: '#a855f7', strongsId: 'G3162' },
            { id: 'arm-shoes', label: 'Shoes of the Gospel of Peace (Caligae)', x: 262, y: 254, w: 116, h: 42, anchorX: 372, anchorY: 274, badgeX: 416, badgeY: 274, biblicalMeasure: 'Hobnailed leather legionary marching boots', scriptureRef: 'Ephesians 6:15; Isaiah 52:7', bookIdx: 48, chapter: 6, verse: 15, description: 'Iron hobnails gripped steep terrain so soldiers could stand firm without slipping during assault.', color: '#10b981', strongsId: 'G5265' },
        ],
    },

    // ================= SOLOMON & HEROD TEMPLES =================
    {
        id: 'solomons-temple',
        name: 'Solomon’s First Temple, Pillars, Bronze Sea & Ivory Throne',
        category: 'Historical Structures',
        era: 'United Monarchy (~966–959 BC)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/solomons-temple.jpg',
        illustrationCredit: 'Original Parchments Editorial Architectural Cutaway',
        scriptureRef: '1 Kings 6–7; 10:18; 2 Chronicles 3–4',
        bookIdx: 10,
        chapter: 6,
        verse: 2,
        biblicalHeadline: 'Temple 60 × 20 × 30 cubits · Jachin & Boaz (23c) · Bronze Sea (10c Ø)',
        cubitsDims: { l: 60, w: 20, h: 30 },
        modernComparison: 'Double every linear dimension of the Tabernacle (90 × 30 × 45 ft — 4.5 stories tall!), flanked by 34.5-ft bronze pillars & a 15-ft wide Bronze Sea!',
        modernBadge: '2× Tabernacle Scale · 7 Years Construction',
        summary: 'Built on Mount Moriah with silent pre-quarried Jerusalem limestone, fragrant Lebanon cedar, and 600 talents of fine gold; flanked by twin cast-bronze pillars Jachin & Boaz and the 12-oxen Molten Sea.',
        scholarlyNote: '1 Kings 6:2 gives the sanctuary height as 30 cubits (~45 ft), while 2 Chronicles 3:4 records the porch tower rising to 120 cubits. Nearby stood Solomon’s House of the Forest of Lebanon (100×50×30 cubits) and his famous 6-step Ivory & Gold Throne flanked by 14 lions (1 Kgs 10:18–20).',
        blueprintKind: 'solomon-temple',
        hotspots: [
            { id: 'sol-hoh', label: 'Most Holy Place (Oracle / Debir)', x: 88, y: 112, w: 116, h: 112, anchorX: 146, anchorY: 132, badgeX: 112, badgeY: 74, biblicalMeasure: '20 × 20 × 20 cubit cube (600 talents gold!)', cubitsLength: 20, cubitsWidth: 20, cubitsHeight: 20, scriptureRef: '1 Kings 6:20; 2 Chr 3:8', bookIdx: 10, chapter: 6, verse: 20, description: 'Overlaid inside with 600 talents of pure gold (worth ~$1.8B+ today!); housed two giant 10-cubit olivewood cherubim.', color: '#fbbf24' },
            { id: 'sol-nave', label: 'Holy Place (Main Nave)', x: 204, y: 112, w: 206, h: 112, anchorX: 306, anchorY: 132, badgeX: 290, badgeY: 74, biblicalMeasure: '40 × 20 × 30 cubits', cubitsLength: 40, cubitsWidth: 20, cubitsHeight: 30, scriptureRef: '1 Kings 6:17', bookIdx: 10, chapter: 6, verse: 17, description: 'Ten golden lampstands, ten tables of showbread, and Lebanon cedar paneling carved with gourds and open flowers.', color: '#f59e0b' },
            { id: 'sol-pillars', label: 'Twin Bronze Pillars: Jachin & Boaz (Porch)', x: 410, y: 106, w: 54, h: 124, anchorX: 446, anchorY: 132, badgeX: 446, badgeY: 74, biblicalMeasure: '18 cubits shaft + 5 cubits capital (12 cubits around)', cubitsHeight: 23, scriptureRef: '1 Kings 7:15–22', bookIdx: 10, chapter: 7, verse: 15, description: 'Hollow cast-bronze pillars ~34.5 ft total height flanking the Porch: Jachin ("He Establishes") & Boaz ("In Him is Strength").', color: '#fb923c' },
            { id: 'sol-sea', label: 'Molten Bronze Sea (12 Cast-Bronze Oxen)', x: 494, y: 126, w: 88, h: 92, anchorX: 538, anchorY: 138, badgeX: 582, badgeY: 122, biblicalMeasure: '10 cubits Ø × 5 cubits tall (2,000–3,000 baths)', cubitsLength: 10, cubitsHeight: 5, scriptureRef: '1 Kings 7:23–26; 2 Chr 4:5', bookIdx: 10, chapter: 7, verse: 23, description: 'Held ~11,500–17,000 gallons of water for priestly washings, resting on 12 cast-bronze oxen facing N, S, E, W.', color: '#38bdf8' },
            { id: 'sol-altar', label: 'Great Bronze Altar (2 Chr 4:1)', x: 486, y: 54, w: 68, h: 52, anchorX: 520, anchorY: 80, badgeX: 580, badgeY: 66, biblicalMeasure: '20 × 20 × 10 cubits cast bronze', cubitsLength: 20, cubitsWidth: 20, cubitsHeight: 10, scriptureRef: '2 Chronicles 4:1', bookIdx: 13, chapter: 4, verse: 1, description: 'Four times wider than the Wilderness Tabernacle altar — erected in the Temple court alongside Solomon’s adjacent Royal Ivory Throne palace (1 Kgs 10:18).', color: '#ef4444' },
        ],
    },
    {
        id: 'herods-temple',
        name: 'Zerubbabel & Herod’s Second Temple Complex',
        category: 'Historical Structures',
        era: '516 BC (Zerubbabel) · 20 BC–AD 70 (Herod)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/herods-temple.jpg',
        illustrationCredit: 'Original Parchments Editorial Architectural Cutaway',
        scriptureRef: 'Ezra 6:3; John 2:20; Mark 13:1',
        bookIdx: 42,
        chapter: 2,
        verse: 20,
        biblicalHeadline: '36-Acre Platform (~1,550 × 980 ft) · Facade 100 × 100 cubits',
        customDims: { imperial: '1,550 × 980 ft platform (~36 acres); Sanctuary ~150 ft tall', metric: '472 × 300 m platform (~14.4 ha); Sanctuary ~46 m tall' },
        modernComparison: 'Nearly 27 American football fields fit inside Herod’s Temple Mount esplanade — larger than the Roman Colosseum footprint!',
        modernBadge: '36-Acre Complex · 46 Years Building (John 2:20)',
        summary: 'Cyrus’ decree authorized Zerubbabel’s house (up to 60×60 cubits, Ezra 6:3); centuries later Herod the Great doubled the Temple Mount platform and raised a gleaming white-marble and gold sanctuary.',
        scholarlyNote: 'Platform & portico measurements come from direct archaeology (Western Wall Tunnel megaliths up to 44.6 ft / 570 tons!) and 1st-century eyewitness Flavius Josephus (Antiquities 15.11; Jewish War 5.5).',
        blueprintKind: 'herod-temple',
        hotspots: [
            { id: 'herod-mount', label: 'Temple Mount Platform & Colonnades (Royal Stoa South · Solomon East)', x: 56, y: 46, w: 528, h: 236, anchorX: 558, anchorY: 108, badgeX: 598, badgeY: 108, biblicalMeasure: '~36 acres · Royal & Solomon’s Porticoes', customImperial: '~1,550 × 980 ft (~36 acres)', customMetric: '~472 × 300 m (~14.4 ha)', scriptureRef: 'John 10:23; Acts 3:11', bookIdx: 42, chapter: 10, verse: 23, description: 'Supported by massive Herodian retaining walls; Jesus taught beneath Solomon’s Colonnade (East side) & inspected moneychangers near the Royal Stoa (South).', color: '#94a3b8' },
            { id: 'herod-sanctuary', label: 'Gleaming White-Marble & Gold Sanctuary', x: 242, y: 122, w: 124, h: 92, anchorX: 304, anchorY: 132, badgeX: 304, badgeY: 84, biblicalMeasure: '100 × 100 cubits front facade (Josephus)', cubitsLength: 100, cubitsHeight: 100, scriptureRef: 'Mark 13:1–2', bookIdx: 40, chapter: 13, verse: 1, description: 'Clad in white marble and gold plates that shone "like a snow-capped mountain" (Josephus, War 5.5.6).', color: '#fbbf24' },
            { id: 'herod-stones', label: 'Western Wall Foundation Megaliths', x: 54, y: 112, w: 28, h: 136, anchorX: 64, anchorY: 184, badgeX: 32, badgeY: 184, biblicalMeasure: 'Up to 44.6 ft long × 11 ft high (~570 tons)', customImperial: '44.6 × 11 × 14 ft single stone', customMetric: '13.6 × 3.3 × 4.3 m single stone', scriptureRef: 'Mark 13:1 ("What wonderful stones!")', bookIdx: 40, chapter: 13, verse: 1, description: 'The "Western Stone" discovered in the Western Wall Tunnel confirms the disciples’ awe at Herod’s massive masonry along the west retaining wall.', color: '#38bdf8' },
        ],
    },

    // ================= PROPHESIED & VISIONARY STRUCTURES =================
    {
        id: 'ezekiels-vision-temple',
        name: 'Ezekiel’s Vision Temple, Inner Court, Altar & Sacred City',
        category: 'Prophesied & Visionary',
        era: 'Exilic Vision (573 BC · 25th Year of Exile)',
        defaultCubit: 'royal',
        illustrationUrl: '/data/atlas/art/ezekiels-temple.jpg',
        illustrationCredit: 'Original Parchments Editorial Architectural Illustration (Stylized Vision)',
        scriptureRef: 'Ezekiel 40–48',
        bookIdx: 25,
        chapter: 40,
        verse: 5,
        biblicalHeadline: '500 × 500 Royal Cubits Wall · 100×100 Inner Court · 25,000c District',
        cubitsDims: { l: 500, w: 500, h: 100 },
        modernComparison: 'Measured with a 6-Royal-Cubit Reed (~10.2 ft / 3.1 m); 500 × 500 Royal Cubits = ~850 × 850 ft (~16.6 acres), set inside a ~8 × 8 mile Sacred Allotment!',
        modernBadge: 'Prophesied Vision · Royal Cubit (Ezek 40:5)',
        summary: 'Guided by a bronze-gleaming man holding a 6-Royal-Cubit measuring reed, Ezekiel maps the Outer Court, 3 Monumental Gateways (N/E/S), Inner Court, Stepped Altar, and the Central Sanctuary (Porch, Holy Place & Most Holy Place) where the Glory of the LORD returns!',
        scholarlyNote: 'Ezekiel 40:5 defines the Royal Cubit ("a cubit and a handbreadth" ≈ 20.4 in / 51.8 cm). Ezekiel 40 describes gateways on the North, East, and South sides (the western rear wall has no outer gate).',
        blueprintKind: 'ezekiel-temple',
        hotspots: [
            { id: 'ez-outer', label: 'Outer Square Court (500 × 500 Royal Cubits)', x: 78, y: 42, w: 484, h: 256, anchorX: 120, anchorY: 56, badgeX: 58, badgeY: 56, biblicalMeasure: '500 × 500 Royal Cubits (MT 42:16: 500 reeds)', cubitsLength: 500, cubitsWidth: 500, scriptureRef: 'Ezekiel 42:15–20', bookIdx: 25, chapter: 42, verse: 20, description: 'Perfectly symmetrical square separating the holy from the common; 6-cubit thick × 6-cubit high perimeter wall with N/E/S gates only.', color: '#a855f7' },
            { id: 'ez-east-gate', label: 'Monumental East Gate (Glory Enters Here)', x: 476, y: 138, w: 86, h: 64, anchorX: 520, anchorY: 146, badgeX: 590, badgeY: 146, biblicalMeasure: '50 × 25 Royal Cubits (7 steps up)', cubitsLength: 50, cubitsWidth: 25, scriptureRef: 'Ezekiel 40:6–16; 43:1–4', bookIdx: 25, chapter: 43, verse: 4, description: 'Three guard chambers on each side; sealed shut after the Glory of Israel’s God enters from the east (44:2).', color: '#fbbf24' },
            { id: 'ez-altar', label: 'Stepped Vision Altar (Center of Inner Court)', x: 330, y: 144, w: 50, h: 50, anchorX: 355, anchorY: 156, badgeX: 416, badgeY: 90, biblicalMeasure: '18 × 18 Royal Cubits base · 12 × 12 hearth', cubitsLength: 18, cubitsWidth: 18, cubitsHeight: 11, scriptureRef: 'Ezekiel 43:13–17', bookIdx: 25, chapter: 43, verse: 13, description: 'Centered squarely inside the 100×100 Inner Court directly in front of the Temple Porch.', color: '#ef4444' },
            { id: 'ez-sanctuary', label: 'Central Temple Sanctuary (Porch · Holy · Most Holy)', x: 116, y: 116, w: 174, h: 106, anchorX: 196, anchorY: 122, badgeX: 196, badgeY: 88, biblicalMeasure: '100 × 50 Royal Cubits footprint (Most Holy 20×20)', cubitsLength: 100, cubitsWidth: 50, scriptureRef: 'Ezekiel 41:1–15', bookIdx: 25, chapter: 41, verse: 4, description: 'Directly west (behind) the Altar: Vestibule Porch → 40×20 Holy Place → 20×20 Most Holy Place flanked by 3-story side chambers!', color: '#10b981' },
        ],
    },
    {
        id: 'ezekiels-healing-river',
        name: 'Ezekiel’s 4,000-Cubit Healing River',
        category: 'Prophesied & Visionary',
        era: 'Prophesied Vision (Ezekiel 47)',
        defaultCubit: 'royal',
        illustrationUrl: '/data/atlas/art/ezekiels-healing-river.jpg',
        illustrationCredit: 'Original Parchments Editorial Architectural Cutaway',
        scriptureRef: 'Ezekiel 47:1–12',
        bookIdx: 25,
        chapter: 47,
        verse: 3,
        biblicalHeadline: '4 × 1,000 Royal Cubits Progressive Depths (Ankle → Knee → Waist → Swim)',
        cubitsDims: { l: 4000 },
        modernComparison: '4,000 Royal Cubits ≈ 1.29 miles / 2.07 km — deepening supernaturally from a trickle to an uncrossable river with zero tributaries!',
        modernBadge: 'Prophesied Vision · 4 Human-Scale Depth Stages',
        summary: 'Trickling from beneath the Temple’s south threshold, the angelic guide measures four consecutive 1,000-cubit stretches as Ezekiel wades deeper and deeper — transforming the Dead Sea into fresh living waters!',
        scholarlyNote: 'Echoed directly in Zechariah 14:8 and Revelation 22:1–2 (the River of the Water of Life lined with fruit-bearing healing trees).',
        blueprintKind: 'ezekiel-river',
        hotspots: [
            { id: 'riv-1', label: 'Stage 1 · 1,000 Cubits (Ankle-Deep)', x: 65, y: 152, w: 118, h: 120, anchorX: 122, anchorY: 252, badgeX: 122, badgeY: 132, biblicalMeasure: '1,000 Royal Cubits', cubitsLength: 1000, scriptureRef: 'Ezekiel 47:3', bookIdx: 25, chapter: 47, verse: 3, description: 'Measured eastward from the threshold; water reaches Ezekiel’s ankles.', color: '#7dd3fc' },
            { id: 'riv-2', label: 'Stage 2 · 2,000 Cubits (Knee-Deep)', x: 195, y: 152, w: 118, h: 120, anchorX: 252, anchorY: 228, badgeX: 252, badgeY: 132, biblicalMeasure: '2,000 Royal Cubits', cubitsLength: 2000, scriptureRef: 'Ezekiel 47:4', bookIdx: 25, chapter: 47, verse: 4, description: 'Another 1,000 cubits measured; living water deepens to the knees.', color: '#38bdf8' },
            { id: 'riv-3', label: 'Stage 3 · 3,000 Cubits (Waist-Deep)', x: 325, y: 122, w: 118, h: 150, anchorX: 384, anchorY: 194, badgeX: 384, badgeY: 100, biblicalMeasure: '3,000 Royal Cubits', cubitsLength: 3000, scriptureRef: 'Ezekiel 47:4', bookIdx: 25, chapter: 47, verse: 4, description: 'Third 1,000-cubit measure; rushing current rises to the waist.', color: '#0284c7' },
            { id: 'riv-4', label: 'Stage 4 · 4,000 Cubits (Waters to Swim In)', x: 455, y: 92, w: 135, h: 180, anchorX: 524, anchorY: 146, badgeX: 524, badgeY: 74, biblicalMeasure: '4,000 Royal Cubits', cubitsLength: 4000, scriptureRef: 'Ezekiel 47:5–9', bookIdx: 25, chapter: 47, verse: 5, description: 'A river too deep to ford — flows east into the Dead Sea making salt waters fresh, lined with monthly healing fruit trees.', color: '#10b981' },
        ],
    },
    {
        id: 'daniel-2-statue',
        name: 'Nebuchadnezzar’s Multi-Metal Prophetic Statue (Daniel 2)',
        category: 'Prophesied & Visionary',
        era: 'Babylonian Exile (603 BC · 2nd Year of Nebuchadnezzar)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/daniel-statue.jpg',
        illustrationCredit: 'Original Parchments Editorial Museum Illustration',
        scriptureRef: 'Daniel 2:31–45',
        bookIdx: 26,
        chapter: 2,
        verse: 31,
        biblicalHeadline: 'Gold → Silver → Bronze → Iron → Iron & Clay · Uncut Stone Kingdom',
        customDims: { imperial: '4 Successive World Empires → Eternal Kingdom of God', metric: 'Babylon → Medo-Persia → Greece → Rome → Messiah’s Kingdom' },
        modernComparison: 'Notice how each metal decreases in value (Gold → Silver → Bronze → Iron) while increasing in tensile hardness — until a Stone cut without human hands becomes a mountain filling the whole earth!',
        modernBadge: 'Prophetic Empire Map · Cross-Linked to Daniel 7',
        summary: 'In one breathtaking dream interpreted by young Daniel, God unveiled the entire sweep of Gentile world empires from Babylon to Rome culminating in Christ’s unshakeable Kingdom.',
        scholarlyNote: 'Pairs directly with Daniel 7’s Four Beasts (Winged Lion = Babylon, Bear = Medo-Persia, 4-Winged Leopard = Greece, Iron-Toothed Beast = Rome) and the Shifting Empires layer on our Bible Map!',
        blueprintKind: 'daniel-statue',
        hotspots: [
            { id: 'dan-gold', label: 'Head of Fine Gold — Babylon (626–539 BC)', x: 274, y: 30, w: 92, h: 50, anchorX: 296, anchorY: 54, badgeX: 242, badgeY: 54, biblicalMeasure: 'Fine Gold ("You are the head of gold!")', scriptureRef: 'Daniel 2:32, 38', bookIdx: 26, chapter: 2, verse: 38, description: 'Nebuchadnezzar II’s absolute imperial splendor centered at Babylon.', color: '#fbbf24' },
            { id: 'dan-silver', label: 'Chest & Arms of Silver — Medo-Persia (539–331 BC)', x: 256, y: 82, w: 128, h: 56, anchorX: 264, anchorY: 110, badgeX: 214, badgeY: 110, biblicalMeasure: 'Two arms of Silver (Medes & Persians)', scriptureRef: 'Daniel 2:32, 39', bookIdx: 26, chapter: 2, verse: 39, description: 'Cyrus the Great conquers Babylon and issues the decree rebuilding Jerusalem’s Temple.', color: '#cbd5e1' },
            { id: 'dan-bronze', label: 'Belly & Thighs of Bronze — Greece (331–168 BC)', x: 268, y: 138, w: 104, h: 58, anchorX: 276, anchorY: 168, badgeX: 224, badgeY: 168, biblicalMeasure: 'Bronze (Alexander’s bronze-clad phalanxes)', scriptureRef: 'Daniel 2:32, 39', bookIdx: 26, chapter: 2, verse: 39, description: 'Alexander the Great spreads Koine Greek across the known world — paving the language of the NT.', color: '#d97706' },
            { id: 'dan-iron', label: 'Legs of Iron & Clay Feet — Rome & Divided Kingdoms', x: 266, y: 196, w: 108, h: 90, anchorX: 356, anchorY: 242, badgeX: 404, badgeY: 242, biblicalMeasure: 'Iron legs + brittle iron-and-clay feet', scriptureRef: 'Daniel 2:33, 40–43', bookIdx: 26, chapter: 2, verse: 40, description: 'Crushing Roman legions — during whose rule Christ was born, crucified, and rose again!', color: '#94a3b8' },
            { id: 'dan-stone', label: 'Stone Cut Without Hands — God’s Eternal Kingdom', x: 112, y: 212, w: 110, h: 74, anchorX: 164, anchorY: 230, badgeX: 130, badgeY: 196, biblicalMeasure: 'Fills the whole earth & stands forever', scriptureRef: 'Daniel 2:34–35, 44', bookIdx: 26, chapter: 2, verse: 44, description: 'Messiah’s everlasting Kingdom shattering earthly arrogance and enduring forever!', color: '#10b981' },
        ],
    },
    {
        id: 'zechariahs-flying-scroll',
        name: 'Zechariah’s Flying Scroll',
        category: 'Prophesied & Visionary',
        era: 'Post-Exilic Vision (519 BC)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/zechariahs-flying-scroll.jpg',
        illustrationCredit: 'Original Parchments Editorial Visionary Illustration',
        scriptureRef: 'Zechariah 5:1–4',
        bookIdx: 37,
        chapter: 5,
        verse: 2,
        biblicalHeadline: '20 cubits long × 10 cubits wide (Unrolled Parchment)',
        cubitsDims: { l: 20, w: 10 },
        modernComparison: '30 × 15 feet (9.1 × 4.6 m) — the exact size of a highway billboard unrolled across the sky!',
        modernBadge: 'Prophesied Vision · Exact Holy Place Footprint',
        summary: 'Zechariah lifts his eyes and sees a colossal unfurled parchment scroll gliding over the land inscribed on both sides with covenant justice against theft and false oaths.',
        scholarlyNote: '20 × 10 cubits is the EXACT footprint of both the Tabernacle’s Holy Place (Exod 26) and Solomon’s Temple Porch (1 Kgs 6:3) — signifying judgment going forth directly from God’s Sanctuary.',
        blueprintKind: 'flying-scroll',
        hotspots: [
            { id: 'scroll-body', label: 'Unrolled Parchment Sheet (20 × 10 cubits)', x: 134, y: 80, w: 372, h: 174, anchorX: 452, anchorY: 108, badgeX: 556, badgeY: 88, biblicalMeasure: '20 × 10 cubits', cubitsLength: 20, cubitsWidth: 10, scriptureRef: 'Zechariah 5:2', bookIdx: 37, chapter: 5, verse: 2, description: 'Inscribed on both front and back (like the two stone tablets of Sinai) — judgment against false oaths (Exod 20:7) and theft (Exod 20:15).', color: '#f59e0b' },
            { id: 'scroll-rollers', label: 'Walnut Scroll Rollers & Holy Place Match', x: 500, y: 54, w: 28, h: 226, anchorX: 514, anchorY: 224, badgeX: 556, badgeY: 224, biblicalMeasure: '10 cubits (~15 ft) tall rollers · Exact Holy Place 20×10c area', cubitsHeight: 10, scriptureRef: 'Zechariah 5:1–4; Exod 26', bookIdx: 37, chapter: 5, verse: 4, description: 'The scroll enters the house of the thief and perjurer — sharing the exact 20×10 cubit dimensions of the Tabernacle Holy Place.', color: '#38bdf8' },
        ],
    },
    {
        id: 'new-jerusalem-revelation',
        name: 'New Jerusalem, 144-Cubit Wall & 1,600-Stadia Winepress',
        category: 'Prophesied & Visionary',
        era: 'Apocalyptic Vision (~AD 95)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/new-jerusalem.jpg',
        illustrationCredit: 'Original Parchments Editorial Visionary Illustration',
        scriptureRef: 'Revelation 21:15–21; 14:20',
        bookIdx: 65,
        chapter: 21,
        verse: 16,
        biblicalHeadline: '12,000 × 12,000 × 12,000 Stadia Cube · 144-Cubit Jasper Wall',
        customDims: {
            imperial: 'Cube: ~1,380–1,500 mi/side (~2.2M sq mi base) · Wall: 216 ft · Winepress: ~184 mi',
            metric: 'Cube: ~2,220 km/side (~4.9M km² base) · Wall: 65.8 m · Winepress: ~296 km',
        },
        modernComparison: 'Base spans London → Athens (or half the US) AND towers ~1,400 miles high — over 5× higher than the International Space Station orbit!',
        modernBadge: 'Prophesied Vision · 12 × 1,000 Cubic Holy of Holies',
        summary: 'An angel with a golden measuring rod measures the descending New Jerusalem as an immense transparent-gold cube on 12 precious-gemstone foundations — echoing the cubic Holy of Holies expanded to hold all the redeemed.',
        scholarlyNote: '12,000 stadia (12 tribes × 1,000) and 144 cubits (12 × 12) fuse exact measurement terminology with covenant perfection. Revelation 14:20’s 1,600 stadia (~184 mi / 296 km) mirrors Israel’s Dan-to-Beersheba length.',
        blueprintKind: 'new-jerusalem',
        hotspots: [
            { id: 'nj-cube', label: '12,000-Stadia Cubic Golden City', x: 178, y: 48, w: 254, h: 208, anchorX: 305, anchorY: 64, badgeX: 432, badgeY: 66, biblicalMeasure: '12,000 × 12,000 × 12,000 stadia', customImperial: '~1,380 × 1,380 × 1,380 miles', customMetric: '~2,220 × 2,220 × 2,220 km', scriptureRef: 'Revelation 21:16', bookIdx: 65, chapter: 21, verse: 16, description: 'Like the Most Holy Place (10³ cubits in Tabernacle, 20³ in Solomon’s Temple), the entire city is a perfect cube filled with God’s glory.', color: '#fbbf24' },
            { id: 'nj-wall', label: '144-Cubit Jasper Wall & 12 Jewel Foundations', x: 178, y: 200, w: 254, h: 58, anchorX: 204, anchorY: 222, badgeX: 126, badgeY: 226, biblicalMeasure: '144 cubits · 12 Precious Stone Tiers + 12 Pearl Gates', cubitsHeight: 144, scriptureRef: 'Revelation 21:17–21', bookIdx: 65, chapter: 21, verse: 17, description: '144 cubits (12 × 12) anchored on 12 gemstone tiers bearing the names of the 12 Apostles, pierced by 12 pearly gates.', color: '#38bdf8' },
            { id: 'nj-winepress', label: 'Rev 14:20 · 1,600-Stadia Winepress', x: 476, y: 122, w: 122, h: 114, anchorX: 537, anchorY: 132, badgeX: 590, badgeY: 102, biblicalMeasure: '1,600 stadia (4² × 10²)', customImperial: '~184 miles (Dan → Beersheba)', customMetric: '~296 km', scriptureRef: 'Revelation 14:20', bookIdx: 65, chapter: 14, verse: 20, description: '1,600 stadia outside the city symbolizes comprehensive final judgment across the entire land.', color: '#ef4444' },
        ],
    },

    // ================= PEOPLE, GIANTS & MONUMENTS =================
    {
        id: 'nebuchadnezzar-haman',
        name: 'Nebuchadnezzar’s 60-Cubit Image & Haman’s 50-Cubit Gallows',
        category: 'People & Artifacts',
        era: 'Babylonian & Persian Empires (6th–5th c. BC)',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/nebuchadnezzar-haman.jpg',
        illustrationCredit: 'Original Parchments Editorial Comparison Plate',
        scriptureRef: 'Daniel 3:1; Esther 5:14',
        bookIdx: 26,
        chapter: 3,
        verse: 1,
        biblicalHeadline: 'Golden Image: 60 × 6 cubits · Haman’s Pole: 50 cubits',
        cubitsDims: { l: 6, h: 60 },
        modernComparison: 'Nebuchadnezzar’s statue stood ~90 ft (9-story building!); Haman’s pole stood ~75 ft (7 stories)!',
        modernBadge: '9-Story Statue vs. 7-Story Gallows',
        summary: 'Side-by-side architectural elevation comparing two arrogant imperial monuments in Exile — both humbled by God’s faithfulness to Shadrach, Meshach, Abednego, and Mordecai.',
        scholarlyNote: 'Babylon used a base-60 number system — explaining Nebuchadnezzar’s striking 60×6 cubit (10:1) monument proportion.',
        blueprintKind: 'tall-monument',
        hotspots: [
            { id: 'mon-neb', label: 'Nebuchadnezzar’s Golden Image (10:1 Proportion)', x: 170, y: 42, w: 50, h: 248, anchorX: 194, anchorY: 120, badgeX: 256, badgeY: 112, biblicalMeasure: '60 cubits high × 6 cubits wide', cubitsHeight: 60, cubitsWidth: 6, scriptureRef: 'Daniel 3:1', bookIdx: 26, chapter: 3, verse: 1, description: 'Erected on the Plain of Dura with a sleek 10:1 height-to-width ratio; three Hebrew youths refused to bow even facing the fiery furnace.', color: '#fbbf24' },
            { id: 'mon-haman', label: 'Haman’s Gallows / Impaling Pole', x: 368, y: 84, w: 56, h: 206, anchorX: 396, anchorY: 140, badgeX: 446, badgeY: 132, biblicalMeasure: '50 cubits high', cubitsHeight: 50, scriptureRef: 'Esther 5:14; 7:10', bookIdx: 16, chapter: 5, verse: 14, description: 'Built in Haman’s courtyard for Mordecai so all Susa could see — ironically where Haman met his end.', color: '#ef4444' },
        ],
    },
    {
        id: 'goliath-og-absalom',
        name: 'Goliath, Benaiah’s 5-Cubit Giant, Og’s Bed & Ehud’s Dagger',
        category: 'People & Artifacts',
        era: 'Exodus · Judges · United Monarchy',
        defaultCubit: 'standard',
        illustrationUrl: '/data/atlas/art/goliath-og.jpg',
        illustrationCredit: 'Original Parchments Editorial Scale Plate',
        scriptureRef: '1 Sam 17:4; 1 Chr 11:23; Deut 3:11; Judg 3:16',
        bookIdx: 8,
        chapter: 17,
        verse: 4,
        biblicalHeadline: 'Goliath: 6c+1s (MT) / 4c+1s (DSS) · Egyptian Giant: 5c · Og’s Bed: 9×4c',
        customDims: {
            imperial: 'Goliath: 9′9″ (MT) / 6′9″ (DSS) · 5-Cubit Egyptian Giant: 7′6″ · Og’s Bed: 13.5×6 ft · Ehud’s Dagger: 1 gomed (~13–15 in)',
            metric: 'Goliath: 2.97m (MT) / 2.06m (DSS) · 5-Cubit Egyptian Giant: 2.29m · Og’s Bed: 4.1×1.8m · Ehud’s Dagger: ~34–38 cm',
        },
        modernComparison: 'Scaled cleanly beside an average 6′0″ human! Compare the tallest Philistine champion against the 5-cubit Egyptian giant and King Og’s 13.5-ft iron bedstead.',
        modernBadge: 'Includes MT vs. Dead Sea Scrolls Text Note',
        summary: 'Complete whole-Bible comparison of Scripture’s recorded giants, royal bedstead, and concealed weapon — with honest Masoretic vs. Dead Sea Scrolls textual transparency.',
        scholarlyNote: 'Masoretic Hebrew reads Goliath’s height as "six cubits and a span" (~9′9″), while Dead Sea Scroll 4QSamᵃ, Septuagint (LXX), and Josephus read "four cubits and a span" (~6′9″). Separately, 1 Chronicles 11:23 records a 5-cubit (~7′6″) Egyptian champion slain by David’s warrior Benaiah!',
        blueprintKind: 'goliath-og',
        hotspots: [
            { id: 'gol-mt', label: 'Goliath (MT: 6 cubits & a span)', x: 66, y: 46, w: 68, h: 244, anchorX: 100, anchorY: 112, badgeX: 52, badgeY: 94, biblicalMeasure: '6 cubits + 1 span (~9 ft 9 in / 2.97 m)', customImperial: '9 ft 9 in · Armor 125 lb', customMetric: '2.97 m · Armor 57 kg', scriptureRef: '1 Samuel 17:4–7', bookIdx: 8, chapter: 17, verse: 4, description: 'Bronze scale armor weighed 5,000 shekels (~125 lb / 57 kg) and iron spearhead 600 shekels (~15 lb / 6.8 kg).', color: '#ef4444' },
            { id: 'gol-egypt', label: 'Benaiah’s 5-Cubit Egyptian Giant', x: 156, y: 102, w: 58, h: 188, anchorX: 185, anchorY: 148, badgeX: 150, badgeY: 140, biblicalMeasure: '5 cubits tall (1 Chr 11:23)', cubitsHeight: 5, scriptureRef: '1 Chronicles 11:23', bookIdx: 12, chapter: 11, verse: 23, description: 'Armed with a spear like a weaver’s beam; David’s bodyguard Benaiah disarmed him with only a staff!', color: '#a855f7' },
            { id: 'gol-dss', label: 'Goliath (DSS 4QSamᵃ / LXX: 4c + 1s)', x: 242, y: 122, w: 56, h: 168, anchorX: 270, anchorY: 164, badgeX: 234, badgeY: 154, biblicalMeasure: '4 cubits + 1 span (~6 ft 9 in / 2.06 m)', customImperial: '6 ft 9 in (NBA center height!)', customMetric: '2.06 m', scriptureRef: '1 Samuel 17:4 (4QSamᵃ / LXX)', bookIdx: 8, chapter: 17, verse: 4, description: 'Oldest Hebrew scroll from Qumran & Septuagint — towering over a ~5′5″ Iron Age soldier.', color: '#f59e0b' },
            { id: 'og-bed', label: 'King Og’s Iron Bedstead (Deut 3:11)', x: 374, y: 212, w: 232, h: 78, anchorX: 490, anchorY: 228, badgeX: 582, badgeY: 196, biblicalMeasure: '9 × 4 cubits iron frame', cubitsLength: 9, cubitsWidth: 4, scriptureRef: 'Deuteronomy 3:11', bookIdx: 4, chapter: 3, verse: 11, description: 'Og’s massive iron royal bedstead was preserved as a public trophy in Rabbah of the Ammonites (modern Amman, Jordan).', color: '#38bdf8' },
            { id: 'ehud-dagger', label: 'Ehud’s 1-Gomed Double-Edged Dagger (Judg 3:16)', x: 432, y: 122, w: 112, h: 52, anchorX: 520, anchorY: 147, badgeX: 562, badgeY: 147, biblicalMeasure: '1 gomed (short cubit ~13–15 in · KJV "cubit")', customImperial: '~13–15 in concealed short blade', customMetric: '~34–38 cm concealed blade', scriptureRef: 'Judges 3:16', bookIdx: 6, chapter: 3, verse: 16, description: 'Hebrew gomed (H1574) denotes a shorter forearm-to-knuckles dagger length (~13–15 in, KJV "cubit") strapped to left-handed Ehud’s right thigh.', color: '#10b981', strongsId: 'H1574' },
        ],
    },
];

// ================= BIBLICAL WEIGHTS, MEASURES & CURRENCY (EVERY TERM CLICKABLE → STRONG'S!) =================
export interface BiblicalUnitDef {
    id: string;
    category: 'Length' | 'Weight' | 'Liquid' | 'Dry' | 'Currency';
    name: string;
    hebrewGreek: string;
    strongsId: string;
    baseFactor: number; // meters | grams | liters | day-wages
    baseUnitLabel: string;
    imperialNote: string;
    metricNote: string;
    scriptureExample: string;
    silverGramsPerUnit?: number;
}

export const BIBLICAL_UNITS: BiblicalUnitDef[] = [
    // Length (base = meters)
    { id: 'handbreadth', category: 'Length', name: 'Handbreadth (Tephach)', hebrewGreek: 'טֶפַח', strongsId: 'H2947', baseFactor: 0.076, baseUnitLabel: 'm', imperialNote: '~3 inches', metricNote: '~7.6 cm', scriptureExample: '1 Kings 7:26 (Bronze Sea thickness)' },
    { id: 'span', category: 'Length', name: 'Span (Zereth)', hebrewGreek: 'זֶרֶת', strongsId: 'H2239', baseFactor: 0.2286, baseUnitLabel: 'm', imperialNote: '~9 inches (½ cubit)', metricNote: '~22.9 cm', scriptureExample: '1 Samuel 17:4; Exodus 28:16' },
    { id: 'cubit', category: 'Length', name: 'Standard Cubit (Ammah)', hebrewGreek: 'אַמָּה', strongsId: 'H520', baseFactor: 0.4572, baseUnitLabel: 'm', imperialNote: '~18 inches / 1.5 ft', metricNote: '~45.7 cm', scriptureExample: 'Genesis 6:15; Exodus 25:10' },
    { id: 'royal-cubit', category: 'Length', name: 'Royal / Long Cubit', hebrewGreek: 'אַמָּה וָטֹפַח', strongsId: 'H520', baseFactor: 0.518, baseUnitLabel: 'm', imperialNote: '~20.4 inches / 1.7 ft', metricNote: '~51.8 cm', scriptureExample: 'Ezekiel 40:5 (Vision Temple)' },
    { id: 'reed', category: 'Length', name: 'Measuring Reed (Qaneh)', hebrewGreek: 'קָנֶה', strongsId: 'H7070', baseFactor: 3.108, baseUnitLabel: 'm', imperialNote: '~10.2 ft (6 Royal cubits)', metricNote: '~3.11 m', scriptureExample: 'Ezekiel 40:5; Revelation 21:15' },
    { id: 'fathom', category: 'Length', name: 'Fathom (Orgyia)', hebrewGreek: 'ὀργυιά', strongsId: 'G3712', baseFactor: 1.83, baseUnitLabel: 'm', imperialNote: '~6 ft (arm span)', metricNote: '~1.83 m', scriptureExample: 'Acts 27:28 (Shipwreck soundings)' },
    { id: 'stadion', category: 'Length', name: 'Stadion (Furlong)', hebrewGreek: 'στάδιον', strongsId: 'G4712', baseFactor: 185, baseUnitLabel: 'm', imperialNote: '~607 ft (0.115 mi)', metricNote: '~185 m', scriptureExample: 'Luke 24:13; Revelation 21:16' },
    { id: 'sabbath-journey', category: 'Length', name: 'Sabbath Day’s Journey', hebrewGreek: 'σαββάτου ὁδός', strongsId: 'G4521', baseFactor: 914, baseUnitLabel: 'm', imperialNote: '~2,000 cubits (~0.57 mi)', metricNote: '~914 m', scriptureExample: 'Acts 1:12; Numbers 35:5' },
    { id: 'roman-mile', category: 'Length', name: 'Roman Mile (Milion)', hebrewGreek: 'μίλιον', strongsId: 'G3400', baseFactor: 1479, baseUnitLabel: 'm', imperialNote: '~4,854 ft (1,000 paces)', metricNote: '~1.48 km', scriptureExample: 'Matthew 5:41 ("Go two miles")' },

    // Weight (base = grams)
    { id: 'gerah', category: 'Weight', name: 'Gerah', hebrewGreek: 'גֵּרָה', strongsId: 'H1626', baseFactor: 0.57, baseUnitLabel: 'g', imperialNote: '~0.02 oz (1/20 shekel)', metricNote: '~0.57 g', scriptureExample: 'Exodus 30:13' },
    { id: 'bekah', category: 'Weight', name: 'Bekah (Half-Shekel)', hebrewGreek: 'בֶּקַע', strongsId: 'H1235', baseFactor: 5.7, baseUnitLabel: 'g', imperialNote: '~0.2 oz (Temple poll tax)', metricNote: '~5.7 g', scriptureExample: 'Exodus 38:26' },
    { id: 'shekel', category: 'Weight', name: 'Shekel', hebrewGreek: 'שֶׁקֶל', strongsId: 'H8255', baseFactor: 11.4, baseUnitLabel: 'g', imperialNote: '~0.4 oz', metricNote: '~11.4 g', scriptureExample: 'Genesis 23:15; 1 Samuel 17:5' },
    { id: 'mina-wt', category: 'Weight', name: 'Mina (Maneh)', hebrewGreek: 'מָנֶה / μνᾶ', strongsId: 'H4488', baseFactor: 570, baseUnitLabel: 'g', imperialNote: '~1.25 lb (50–60 shekels)', metricNote: '~570 g', scriptureExample: '1 Kings 10:17; Ezekiel 45:12' },
    { id: 'talent-wt', category: 'Weight', name: 'Talent (Kikkar)', hebrewGreek: 'כִּכָּר / τάλαντον', strongsId: 'H3603', baseFactor: 34200, baseUnitLabel: 'g', imperialNote: '~75 lb (3,000 shekels)', metricNote: '~34.2 kg', scriptureExample: 'Exodus 25:39 (Menorah); Rev 16:21' },

    // Liquid (base = liters)
    { id: 'log', category: 'Liquid', name: 'Log', hebrewGreek: 'לֹג', strongsId: 'H3849', baseFactor: 0.31, baseUnitLabel: 'L', imperialNote: '~10.5 fl oz (~⅓ qt)', metricNote: '~0.31 L', scriptureExample: 'Leviticus 14:10' },
    { id: 'hin', category: 'Liquid', name: 'Hin', hebrewGreek: 'הִין', strongsId: 'H1969', baseFactor: 3.67, baseUnitLabel: 'L', imperialNote: '~1 gallon (12 logs)', metricNote: '~3.67 L', scriptureExample: 'Exodus 29:40; Ezekiel 4:11' },
    { id: 'bath', category: 'Liquid', name: 'Bath', hebrewGreek: 'בַּת', strongsId: 'H1324', baseFactor: 22.0, baseUnitLabel: 'L', imperialNote: '~5.8 gallons (6 hins)', metricNote: '~22 L', scriptureExample: '1 Kings 7:26; Luke 16:6' },
    { id: 'cor-liq', category: 'Liquid', name: 'Cor / Homer', hebrewGreek: 'כֹּר', strongsId: 'H3734', baseFactor: 220.0, baseUnitLabel: 'L', imperialNote: '~58 gallons (10 baths)', metricNote: '~220 L', scriptureExample: 'Ezekiel 45:14' },

    // Dry (base = liters)
    { id: 'omer', category: 'Dry', name: 'Omer', hebrewGreek: 'עֹמֶר', strongsId: 'H6016', baseFactor: 2.2, baseUnitLabel: 'L', imperialNote: '~2 dry quarts (daily manna)', metricNote: '~2.2 L', scriptureExample: 'Exodus 16:16 (Daily Manna)' },
    { id: 'seah', category: 'Dry', name: 'Seah', hebrewGreek: 'סְאָה / σάτον', strongsId: 'H5429', baseFactor: 7.33, baseUnitLabel: 'L', imperialNote: '~6.7 dry quarts (⅓ ephah)', metricNote: '~7.3 L', scriptureExample: 'Genesis 18:6; Matthew 13:33' },
    { id: 'ephah', category: 'Dry', name: 'Ephah', hebrewGreek: 'אֵיפָה', strongsId: 'H374', baseFactor: 22.0, baseUnitLabel: 'L', imperialNote: '~20 dry quarts (⅗ bushel)', metricNote: '~22 L', scriptureExample: 'Ruth 2:17; Zechariah 5:6' },
    { id: 'homer-dry', category: 'Dry', name: 'Homer / Cor', hebrewGreek: 'חֹמֶר', strongsId: 'H2563', baseFactor: 220.0, baseUnitLabel: 'L', imperialNote: '~6.2 bushels (10 ephahs)', metricNote: '~220 L', scriptureExample: 'Isaiah 5:10; Hosea 3:2' },

    // Currency (base = 1 Day's Labor Wage = 1 Denarius)
    { id: 'lepton', category: 'Currency', name: 'Lepton ("Widow’s Mite")', hebrewGreek: 'λεπτόν', strongsId: 'G3016', baseFactor: 0.0078, baseUnitLabel: 'day-wages', imperialNote: '1/128 denarius (~5 min wage)', metricNote: 'Smallest bronze coin', scriptureExample: 'Mark 12:42 (Two leptons)' },
    { id: 'assarion', category: 'Currency', name: 'Assarion (Farthing)', hebrewGreek: 'ἀσσάριον', strongsId: 'G787', baseFactor: 0.0625, baseUnitLabel: 'day-wages', imperialNote: '1/16 denarius (~30 min wage)', metricNote: '2 sparrows price', scriptureExample: 'Matthew 10:29' },
    { id: 'denarius', category: 'Currency', name: 'Denarius / Drachma', hebrewGreek: 'δηνάριον / δραχμή', strongsId: 'G1220', baseFactor: 1, baseUnitLabel: 'day-wages', imperialNote: '1 Full Day’s Wage (silver)', metricNote: '~3.8g silver coin', scriptureExample: 'Matthew 20:2; Luke 15:8', silverGramsPerUnit: 3.85 },
    { id: 'shekel-coin', category: 'Currency', name: 'Tyrian Shekel / Stater', hebrewGreek: 'στατήρ', strongsId: 'G4715', baseFactor: 4, baseUnitLabel: 'day-wages', imperialNote: '4 Days’ Wages (Temple tax for 2)', metricNote: '~14.2g pure silver', scriptureExample: 'Matthew 17:27; 26:15 (30 silver)', silverGramsPerUnit: 14.2 },
    { id: 'mina-coin', category: 'Currency', name: 'Mina (Pound)', hebrewGreek: 'μνᾶ', strongsId: 'G3414', baseFactor: 100, baseUnitLabel: 'day-wages', imperialNote: '100 Days’ Wages (~3.5 months)', metricNote: '~385g silver (100 drachmas)', scriptureExample: 'Luke 19:13 (Parable of Ten Minas)', silverGramsPerUnit: 385 },
    { id: 'talent-coin', category: 'Currency', name: 'Talent (Silver)', hebrewGreek: 'τάλαντον', strongsId: 'G5007', baseFactor: 6000, baseUnitLabel: 'day-wages', imperialNote: '6,000 Days’ Wages (~20 yrs’ pay!)', metricNote: '~23.1 kg Attic silver (60 minas; OT Hebrew = 34.2 kg)', scriptureExample: 'Matthew 18:24 (10,000 talents!); 25:15', silverGramsPerUnit: 23100 },
];
