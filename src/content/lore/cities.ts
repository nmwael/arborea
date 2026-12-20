import type { IslandScene } from "./islands";

export interface Shop {
  id: string;
  name: string;
  kind: "equipment" | "general" | "alchemy";
  stock: readonly string[];
  openDay: boolean;
  openNight: boolean;
  buysForage?: boolean;
}

export interface Inn {
  id: string;
  name: string;
  beds: number;
  price: number;
  services: readonly string[];
}

export interface ForageResource {
  id: string;
  name: string;
  foundIn: readonly string[];
  sellPrice: number;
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
    kind: "city",
    size: "large",
    shops: [
      {
        id: "iron-ledger",
        name: "The Iron Ledger",
        kind: "equipment",
        stock: ["iron sword", "chain shirt", "round shield", "short spear"],
        openDay: true,
        openNight: false,
      },
      {
        id: "morrow-sons",
        name: "Morrow & Sons",
        kind: "general",
        stock: ["rope", "lantern oil", "rations", "travel cloak"],
        openDay: true,
        openNight: false,
      },
      {
        id: "quiet-mortar",
        name: "The Quiet Mortar",
        kind: "alchemy",
        stock: ["healing draught", "saltglass vial", "antidote"],
        openDay: true,
        openNight: false,
      },
      {
        id: "socket-pin",
        name: "The Socket & Pin",
        kind: "equipment",
        stock: ["iron rivets", "shield boss", "gauntlet liner", "belt buckle"],
        openDay: true,
        openNight: false,
      },
    ],
    inns: [
      {
        id: "lantern-rest",
        name: "The Lantern Rest",
        beds: 12,
        price: 8,
        services: ["bed", "meal", "map counter"],
      },
      {
        id: "boar-bell",
        name: "The Boar and Bell",
        beds: 6,
        price: 5,
        services: ["bed", "ale", "rumor"],
      },
    ],
    forage: [],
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
    kind: "city",
    size: "large",
    shops: [
      {
        id: "prism-file",
        name: "Prism & File",
        kind: "equipment",
        stock: ["glass blade", "dueling dagger", "mirror shield"],
        openDay: true,
        openNight: false,
      },
      {
        id: "night-scale",
        name: "The Night Scale",
        kind: "general",
        stock: ["night lantern", "silent shoes", "cipher slate"],
        openDay: false,
        openNight: true,
      },
      {
        id: "tidewise",
        name: "Tidewise Provisions",
        kind: "general",
        stock: ["dried fish", "water skin", "reed mat"],
        openDay: true,
        openNight: false,
      },
      {
        id: "glass-wick",
        name: "The Glass Wick",
        kind: "alchemy",
        stock: ["glow vial", "lens polish", "night draught"],
        openDay: true,
        openNight: false,
      },
    ],
    inns: [
      {
        id: "drifting-oar",
        name: "The Drifting Oar",
        beds: 10,
        price: 9,
        services: ["bed", "meal", "boat hire"],
      },
      {
        id: "candle-court",
        name: "The Candle Court",
        beds: 8,
        price: 6,
        services: ["bed", "ale", "night market map"],
      },
    ],
    forage: [],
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
    kind: "city",
    size: "small",
    shops: [
      {
        id: "wick-root",
        name: "Wick & Root",
        kind: "general",
        stock: ["herb pouch", "woven basket", "travel rations", "drying cord"],
        openDay: true,
        openNight: false,
        buysForage: true,
      },
    ],
    inns: [
      {
        id: "hedge-inn",
        name: "The Hedge Inn",
        beds: 4,
        price: 4,
        services: ["bed", "stew", "drying rack"],
      },
    ],
    forage: [
      {
        id: "mooncap",
        name: "Mooncap mushroom",
        foundIn: ["Forager's Ditch", "Hedge rows"],
        sellPrice: 3,
      },
      {
        id: "reedstem",
        name: "Reedstem",
        foundIn: ["The Wick Green", "Ditch banks"],
        sellPrice: 2,
      },
      {
        id: "ashbark",
        name: "Ashbark strip",
        foundIn: ["Old hedgerow", "Burnt fence"],
        sellPrice: 5,
      },
      {
        id: "glowmoss",
        name: "Glowmoss",
        foundIn: ["Stone ditch", "Shaded roots"],
        sellPrice: 7,
      },
    ],
  },
];

export function getCityIsland(id: string): CityIsland | undefined {
  return CITY_ISLANDS.find((city) => city.id === id);
}
