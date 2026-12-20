import type { IslandScene } from "./islands";

export interface Shop {
  name: string;
  goods: readonly string[];
}

export interface Inn {
  name: string;
  rooms: number;
}

export interface ForageResource {
  name: string;
  note: string;
}

export interface CityIsland extends IslandScene {
  kind: "city";
  size: "large" | "small";
  shops: readonly Shop[];
  inns: readonly Inn[];
  forage: readonly ForageResource[];
}

export const CITY_ISLANDS: readonly CityIsland[] = [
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
    kind: "city",
    size: "small",
    shops: [
      {
        name: "The Wick Scale",
        goods: ["Dewpetal", "clean rope", "foraged bundles"],
      },
    ],
    inns: [{ name: "The Hedge Inn", rooms: 6 }],
    forage: [
      {
        name: "Mooncap mushrooms",
        note: "Line Forager's Ditch at first light.",
      },
      {
        name: "Dewpetal",
        note: "Pressed between the hedges; the buyer pays by weight.",
      },
    ],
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
    kind: "city",
    size: "large",
    shops: [
      {
        name: "The Upper Wards Armory",
        goods: ["steel", "armory repair", "guild-sealed mail"],
      },
      {
        name: "Foundry Terrace Smiths",
        goods: ["iron work", "red iron filings", "blade blanks"],
      },
    ],
    inns: [
      { name: "The Lamp-Lit Tavern", rooms: 14 },
      { name: "The Council Gate Rest", rooms: 9 },
    ],
    forage: [
      {
        name: "Red iron filings",
        note: "Sifted from the foundry runoff at the terrace foot.",
      },
    ],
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
    kind: "city",
    size: "large",
    shops: [
      {
        name: "The Glasswright Store",
        goods: ["prism sand", "lens glass", "canal tokens"],
      },
      {
        name: "The Cutlers' Row",
        goods: ["blades", "whetstone oil", "cutler's wheels"],
      },
    ],
    inns: [
      { name: "The Slow Canal House", rooms: 11 },
      { name: "Lantern Market Lodgings", rooms: 8 },
    ],
    forage: [
      {
        name: "Prism sand",
        note: "Combed from the canal beds where the reflections gather.",
      },
    ],
  },
];

export function getCityIsland(id: string): CityIsland | undefined {
  return CITY_ISLANDS.find((city) => city.id === id);
}