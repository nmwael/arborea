export const ARCHIPELAGO_NAME = "The Vesper Chain";

export interface IslandScene {
  id: string;
  name: string;
  arrival: string;
  description: string;
  daylight: string;
  nightfall: string;
  landmarks: readonly string[];
  discovery: string;
  hazard: string;
  reagent: string;
  tags: readonly string[];
  scenarioId: string;
}

export const ISLAND_SCENES: readonly IslandScene[] = [
  {
    id: "saltwatch",
    name: "Saltwatch",
    arrival: "Bells ring from towers that no longer stand.",
    description:
      "Pale shelves of rock rise out of a flat, bright sea. Between the stumps of old beacon towers, tide pools hold scraps of sky that do not match the one overhead. The bells sound whenever fog touches the stairs.",
    daylight: "Gulls wheel above white stone; the tide gauges point inland.",
    nightfall: "The broken beacons blink in sequence, as if something offshore is answering.",
    landmarks: ["Beacon stumps", "Mirror tide pools", "The drowned signal room"],
    discovery: "A salt-stiff map fragment is pinned inside the lowest bell.",
    hazard: "Fog shifts the stair ends when the bells toll.",
    reagent: "Saltglass",
    tags: ["navigation", "fog", "coast"],
    scenarioId: "saltwatch",
  },
  {
    id: "thornhollow",
    name: "Thornhollow",
    arrival: "The green is thick enough to swallow the path.",
    description:
      "A greenhouse island gone feral. Briars arch over a drowned glass roof, and the old growing beds still exhale warmth. Flowers close around anything that stops moving for too long.",
    daylight: "Pollen hangs gold in the breaks between leaves; the air tastes of resin.",
    nightfall: "The briars tighten and whisper in voices that sound almost familiar.",
    landmarks: ["The glasshouse spine", "Briar maze", "The sunken still"],
    discovery: "A copper seeding needle marks the route to the central still.",
    hazard: "Vines close across the path after the second bell.",
    reagent: "Briar resin",
    tags: ["overgrowth", "alchemy", "maze"],
    scenarioId: "thornhollow",
  },
  {
    id: "emberfall",
    name: "Emberfall",
    arrival: "The ground is warm, and the stairs are black glass.",
    description:
      "A volcanic shoulder split by vents. Black-glass steps climb a cone that never fully cools, past cooling chains and forges half-swallowed by ash. The mountain keeps its own slow heartbeat.",
    daylight: "Ash shadows lie sharp and blue; the vents breathe white.",
    nightfall: "Cracks glow orange, and the forge hammers start without hands.",
    landmarks: ["The glass stair", "Cooling chains", "The open forge"],
    discovery: "A slag tile beneath the forge shows the old road out.",
    hazard: "Vent bursts sweep the glass stair at intervals.",
    reagent: "Cinder salt",
    tags: ["heat", "forge", "ascent"],
    scenarioId: "emberfall",
  },
  {
    id: "stillmere",
    name: "Stillmere",
    arrival: "A flooded cloister rings with bells under water.",
    description:
      "The island is a drowned house of prayer. Pews float in the nave, candles burn beneath the surface, and reflections in the black water turn a half-second late. The deepest stair starts behind the altar.",
    daylight: "Light falls in pale columns; the water shows a ceiling that is not there.",
    nightfall: "The submerged bells answer each other from different depths.",
    landmarks: ["The floating nave", "Late reflection pool", "Altar stair"],
    discovery: "A wet psalm names the order of the three doors.",
    hazard: "Late reflections step out of the water when watched too long.",
    reagent: "Drowned ink",
    tags: ["water", "ruin", "reflection"],
    scenarioId: "stillmere",
  },
  {
    id: "bonegate",
    name: "Bonegate",
    arrival: "Every gate on the ridge is carved from someone's last name.",
    description:
      "A wind-cut necropolis of terraces and narrow gates. Each arch bears a different surname, and the wind sorts the dust into small, deliberate piles. The gates shut at dusk whether or not anyone passes.",
    daylight: "Dust streams along the terraces like a slow tide.",
    nightfall: "The gates breathe frost, and the names briefly change.",
    landmarks: ["The surname terraces", "Wind-cut gates", "The empty ossuary"],
    discovery: "One gate has no name and stands slightly ajar.",
    hazard: "A gate can close behind the party and seal the route.",
    reagent: "Bone chalk",
    tags: ["necropolis", "wind", "thresholds"],
    scenarioId: "bonegate",
  },
  {
    id: "glassharbor",
    name: "Glassharbor",
    arrival: "Ships hang above the quay, reflected but not present.",
    description:
      "A dead port whose paving has fused into dark glass. The customs house still weighs cargo that nobody brings, and the stranded hulls above the quay cast shadows on water that has drained away.",
    daylight: "The glass paving shows every footstep a moment before it falls.",
    nightfall: "Lanterns wake along the empty quay and point toward the old sea gate.",
    landmarks: ["Fused quay", "The customs house", "Suspended hulls"],
    discovery: "A ledger in the customs house lists routes that no longer exist.",
    hazard: "Glass paving echoes steps a beat too early, drawing pursuit.",
    reagent: "Quay pearl",
    tags: ["port", "glass", "navigation"],
    scenarioId: "glassharbor",
  },
  {
    id: "mournhaven",
    name: "Mournhaven",
    arrival: "The sky is stitched shut above a low ring of basalt.",
    description:
      "The last island is a basalt ring around a keep with no windows. The horizon folds inward here, and the stars vanish one by one as the party climbs. Whatever the keep guards is still awake.",
    daylight: "The sun hangs low and fails to cross the ring.",
    nightfall: "There are no stars, only the keep's slow, patient light.",
    landmarks: ["The basalt ring", "The windowless keep", "The folded horizon"],
    discovery: "The final map piece is set into the keep's threshold.",
    hazard: "The horizon folds closer each time the ring is crossed.",
    reagent: "Night iron",
    tags: ["finale", "keep", "sky"],
    scenarioId: "mournhaven",
  },
  {
    id: "briarwick",
    name: "Briarwick",
    arrival: "The town ends where the brambles begin.",
    description:
      "A small hedge-bound market town on the edge of the wild. Gardens and ditches yield more than the fields, and the buyer at the Wick scale pays coin for anything clean and strange. There is one inn and one shop that buys as well as sells.",
    daylight: "Foragers spread their baskets on the green; the buyer weighs them.",
    nightfall: "The hedges rustle inward; the inn locks its yard gate.",
    landmarks: ["The Wick Green", "Forager's Ditch", "The Hedge Inn"],
    discovery: "A buyer's tally inside the Wick lists the season's rare finds.",
    hazard: "Thorns creep across the ditch path after dusk.",
    reagent: "Dewpetal",
    tags: ["city", "small", "forage", "market"],
    scenarioId: "briarwick",
  },
  {
    id: "highmarch",
    name: "Highmarch",
    arrival: "Three walls, one gate, and a queue that never ends.",
    description:
      "A terrace city cut into a red cliff. Iron balconies stack above cobbled lanes, and the foundries grind day and night behind the council wall. The upper wards sell steel; the lower wards sell silence.",
    daylight: "Banners dust the market; the armories open their shutters.",
    nightfall: "Curfew bells ring; only the lamp-lit taverns keep their doors.",
    landmarks: ["The Three Gates", "Foundry Terrace", "The Ledger Hall"],
    discovery: "A guild seal in the Ledger Hall marks the armory route.",
    hazard: "Pickpockets work the staircase crowds at dusk.",
    reagent: "Red iron filings",
    tags: ["city", "large", "equipment", "commerce"],
    scenarioId: "highmarch",
  },
  {
    id: "lumenfall",
    name: "Lumenfall",
    arrival: "The canals reflect lamps that are not lit yet.",
    description:
      "A low city of glass bridges and slow water. Canals carry cargo where streets fail, and the night market hangs lanterns from every arch. Glasswrights and cutlers work behind shutters that never fully close.",
    daylight: "Canal barges pass under painted bridges; the cutlers' wheels sing.",
    nightfall: "The night market wakes; reflections walk beside their owners.",
    landmarks: ["Glass Bridge Row", "The Slow Canal", "Lantern Market"],
    discovery: "A canal token in the Lantern Market opens the glasswright store.",
    hazard: "A reflected step on the bridges can lead the party into water.",
    reagent: "Prism sand",
    tags: ["city", "large", "commerce", "night market", "glass"],
    scenarioId: "lumenfall",
  },
];

export function getIslandScene(id: string): IslandScene | undefined {
  return ISLAND_SCENES.find((scene) => scene.id === id);
}
