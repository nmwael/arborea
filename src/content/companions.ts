export interface CompanionDef {
  characterId: string;
  name: string;
  hp: number;
  maxHp: number;
  portraitSpriteId: string;
  canCastResonance?: boolean;
}

// Companion data keyed by characterId. Name/hp/portraitSpriteId live here;
// the public portrait URL is resolved from slice.ts PORTRAIT_URLS via
// portraitUrl(). Companions are defined for every island in the roster,
// not just the starting island (Saltwatch). Each name is original, drawn
// from the dark, restrained mood of the wild isles (Canarian cadence and
// island place-words: cinder, fen, dune, tide, grave), with no borrowed
// character or place names from other works.
//
// Entries marked canCastResonance can channel resonance magic.
export const COMPANIONS: Readonly<Record<string, CompanionDef>> = {
  // Saltwatch — starting island.
  "saltwatch.brannoc-tull": {
    characterId: "saltwatch.brannoc-tull",
    name: "Brannoc Tull",
    hp: 100,
    maxHp: 100,
    portraitSpriteId: "ui.portrait.brannoc-tull",
  },
  "saltwatch.edda-vane": {
    characterId: "saltwatch.edda-vane",
    name: "Edda Vane",
    hp: 80,
    maxHp: 80,
    portraitSpriteId: "ui.portrait.edda-vane",
    canCastResonance: true,
  },
  "saltwatch.ospra-kell": {
    characterId: "saltwatch.ospra-kell",
    name: "Ospra Kell",
    hp: 70,
    maxHp: 70,
    portraitSpriteId: "ui.portrait.ospra-kell",
    canCastResonance: true,
  },
  "saltwatch.dain-harrow": {
    characterId: "saltwatch.dain-harrow",
    name: "Dain Harrow",
    hp: 110,
    maxHp: 110,
    portraitSpriteId: "ui.portrait.dain-harrow",
  },

  // Thornhollow.
  "thornhollow.ivo-marrow": {
    characterId: "thornhollow.ivo-marrow",
    name: "Sorel Marrow",
    hp: 94,
    maxHp: 94,
    portraitSpriteId: "ui.portrait.ivo-marrow",
  },
  "thornhollow.sella-quince": {
    characterId: "thornhollow.sella-quince",
    name: "Yaren Quince",
    hp: 70,
    maxHp: 70,
    portraitSpriteId: "ui.portrait.sella-quince",
    canCastResonance: true,
  },
  "thornhollow.rook-tallow": {
    characterId: "thornhollow.rook-tallow",
    name: "Halen Tallow",
    hp: 86,
    maxHp: 86,
    portraitSpriteId: "ui.portrait.rook-tallow",
  },
  "thornhollow.holloway": {
    characterId: "thornhollow.holloway",
    name: "Gavrel Holloway",
    hp: 80,
    maxHp: 80,
    portraitSpriteId: "ui.portrait.holloway",
  },

  // Emberfall.
  "emberfall.kesh-varn": {
    characterId: "emberfall.kesh-varn",
    name: "Naxen Varn",
    hp: 92,
    maxHp: 92,
    portraitSpriteId: "ui.portrait.kesh-varn",
  },
  "emberfall.orla-cinder": {
    characterId: "emberfall.orla-cinder",
    name: "Mireya Cinder",
    hp: 74,
    maxHp: 74,
    portraitSpriteId: "ui.portrait.orla-cinder",
  },
  "emberfall.holt-ashby": {
    characterId: "emberfall.holt-ashby",
    name: "Brinel Ashby",
    hp: 88,
    maxHp: 88,
    portraitSpriteId: "ui.portrait.holt-ashby",
  },
  "emberfall.the-unhammered": {
    characterId: "emberfall.the-unhammered",
    name: "Thorn the Unhammered",
    hp: 112,
    maxHp: 112,
    portraitSpriteId: "ui.portrait.the-unhammered",
  },

  // Stillmere.
  "stillmere.nerissa-vale": {
    characterId: "stillmere.nerissa-vale",
    name: "Nysa Vale",
    hp: 72,
    maxHp: 72,
    portraitSpriteId: "ui.portrait.nerissa-vale",
  },
  "stillmere.tobin-marsh": {
    characterId: "stillmere.tobin-marsh",
    name: "Halden Marsh",
    hp: 80,
    maxHp: 80,
    portraitSpriteId: "ui.portrait.tobin-marsh",
  },
  "stillmere.brother-calden": {
    characterId: "stillmere.brother-calden",
    name: "Brother Calden",
    hp: 68,
    maxHp: 68,
    portraitSpriteId: "ui.portrait.brother-calden",
    canCastResonance: true,
  },
  "stillmere.mira-latewater": {
    characterId: "stillmere.mira-latewater",
    name: "Orea Latewater",
    hp: 76,
    maxHp: 76,
    portraitSpriteId: "ui.portrait.mira-latewater",
  },

  // Bonegate.
  "bonegate.ysolde-sarn": {
    characterId: "bonegate.ysolde-sarn",
    name: "Veyra Sarn",
    hp: 76,
    maxHp: 76,
    portraitSpriteId: "ui.portrait.ysolde-sarn",
  },
  "bonegate.anselm-crowe": {
    characterId: "bonegate.anselm-crowe",
    name: "Deren Crowe",
    hp: 82,
    maxHp: 82,
    portraitSpriteId: "ui.portrait.anselm-crowe",
  },
  "bonegate.rill": {
    characterId: "bonegate.rill",
    name: "Nix Rill",
    hp: 58,
    maxHp: 58,
    portraitSpriteId: "ui.portrait.rill",
  },
  "bonegate.voss-gravewarden": {
    characterId: "bonegate.voss-gravewarden",
    name: "Tolen Gravewarden",
    hp: 102,
    maxHp: 102,
    portraitSpriteId: "ui.portrait.voss-gravewarden",
  },

  // Glassharbor.
  "glassharbor.juniper-sable": {
    characterId: "glassharbor.juniper-sable",
    name: "Lira Sable",
    hp: 68,
    maxHp: 68,
    portraitSpriteId: "ui.portrait.juniper-sable",
  },
  "glassharbor.lucien-marr": {
    characterId: "glassharbor.lucien-marr",
    name: "Derel Marr",
    hp: 86,
    maxHp: 86,
    portraitSpriteId: "ui.portrait.lucien-marr",
  },
  "glassharbor.maren-thea": {
    characterId: "glassharbor.maren-thea",
    name: "Nessa Thea",
    hp: 74,
    maxHp: 74,
    portraitSpriteId: "ui.portrait.maren-thea",
  },

  // Mournhaven.
  "mournhaven.cael-oss": {
    characterId: "mournhaven.cael-oss",
    name: "Riven Oss",
    hp: 66,
    maxHp: 66,
    portraitSpriteId: "ui.portrait.cael-oss",
  },
  "mournhaven.sister-morrow": {
    characterId: "mournhaven.sister-morrow",
    name: "Sister Morrow",
    hp: 68,
    maxHp: 68,
    portraitSpriteId: "ui.portrait.sister-morrow",
    canCastResonance: true,
  },
  "mournhaven.nadia-vey": {
    characterId: "mournhaven.nadia-vey",
    name: "Ysara Vey",
    hp: 76,
    maxHp: 76,
    portraitSpriteId: "ui.portrait.nadia-vey",
  },

  // Highmarch.
  "highmarch.vera-stell": {
    characterId: "highmarch.vera-stell",
    name: "Alara Stell",
    hp: 82,
    maxHp: 82,
    portraitSpriteId: "ui.portrait.vera-stell",
  },
  "highmarch.bram-coalfoot": {
    characterId: "highmarch.bram-coalfoot",
    name: "Barnel Coalfoot",
    hp: 96,
    maxHp: 96,
    portraitSpriteId: "ui.portrait.bram-coalfoot",
  },
  "highmarch.jessa-ironhand": {
    characterId: "highmarch.jessa-ironhand",
    name: "Kaela Ironhand",
    hp: 90,
    maxHp: 90,
    portraitSpriteId: "ui.portrait.jessa-ironhand",
  },
  "highmarch.lorcan-pike": {
    characterId: "highmarch.lorcan-pike",
    name: "Elion Pike",
    hp: 84,
    maxHp: 84,
    portraitSpriteId: "ui.portrait.lorcan-pike",
  },
  "highmarch.archivist-noll": {
    characterId: "highmarch.archivist-noll",
    name: "Oren Noll",
    hp: 58,
    maxHp: 58,
    portraitSpriteId: "ui.portrait.archivist-noll",
    canCastResonance: true,
  },

  // Lumenfall.
  "lumenfall.dario-voss": {
    characterId: "lumenfall.dario-voss",
    name: "Talen Voss",
    hp: 84,
    maxHp: 84,
    portraitSpriteId: "ui.portrait.dario-voss",
  },
  "lumenfall.pella-sly": {
    characterId: "lumenfall.pella-sly",
    name: "Ysora Sly",
    hp: 64,
    maxHp: 64,
    portraitSpriteId: "ui.portrait.pella-sly",
    canCastResonance: true,
  },
  "lumenfall.master-quill": {
    characterId: "lumenfall.master-quill",
    name: "Orin Quill",
    hp: 62,
    maxHp: 62,
    portraitSpriteId: "ui.portrait.master-quill",
  },
  "lumenfall.isolde-fen": {
    characterId: "lumenfall.isolde-fen",
    name: "Isora Fen",
    hp: 70,
    maxHp: 70,
    portraitSpriteId: "ui.portrait.isolde-fen",
  },
  "lumenfall.garrick-dune": {
    characterId: "lumenfall.garrick-dune",
    name: "Roven Dune",
    hp: 96,
    maxHp: 96,
    portraitSpriteId: "ui.portrait.garrick-dune",
  },

  // Briarwick.
  "briarwick.maud-wick": {
    characterId: "briarwick.maud-wick",
    name: "Yarela Wick",
    hp: 78,
    maxHp: 78,
    portraitSpriteId: "ui.portrait.maud-wick",
  },
  "briarwick.corin-brack": {
    characterId: "briarwick.corin-brack",
    name: "Idara Brack",
    hp: 84,
    maxHp: 84,
    portraitSpriteId: "ui.portrait.corin-brack",
  },
  "briarwick.tessle-orr": {
    characterId: "briarwick.tessle-orr",
    name: "Selyra Orr",
    hp: 66,
    maxHp: 66,
    portraitSpriteId: "ui.portrait.tessle-orr",
    canCastResonance: true,
  },
  "briarwick.fenlow": {
    characterId: "briarwick.fenlow",
    name: "Marren Fenlow",
    hp: 90,
    maxHp: 90,
    portraitSpriteId: "ui.portrait.fenlow",
  },
} as const;
