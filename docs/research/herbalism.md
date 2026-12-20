# Herbalism and preparation research

Status: planning notes only — nothing here is implemented or wired into the slice. Date: 2026-12-20. Scope: a small foraging and preparation system that connects the island reagent lists, the pack overlay, and the existing First Aid command.

## What the genre already does

- **Foraging:** gather herbs/minerals by biome, often with a skill check, time cost, rarity tiers, and day/night or season gating. Common ingredients are plentiful; rare ones need specific places or times.
- **Preparation forms:** poultices and salves are applied to wounds/skin; tinctures and elixirs are concentrated liquids; infusions are brewed or inhaled; oils coat weapons. Different forms justify different effects and inventory items.
- **Recipe discovery:** some games hide recipes until the player experiments with combinations, keeping a journal of discovered results; others sell recipes in cities.
- **Economy:** herbalists buy/sell raw ingredients and finished remedies, with stock limited by rarity.

What we take: biome- and time-gated foraging, a handful of preparation forms with clear uses, and a discovery journal. What we do not take: any specific herb names, tables, or descriptions from existing games.

## Arborea direction

Herbalism should make the Vesper Chain feel lived-in and make each island's reagent list matter. It also gives the existing **First Aid** command (`F`) something real to consume. Keep it small: six herbs, one mineral reagent already in the game (Saltglass), and four preparation forms.

### Reagents

Names are original. Availability ties to the island descriptions in `src/content/lore/islands.ts` and the world map in `docs/lore/archipelago-map.md`.

| Reagent | Where it grows | When | Primary use |
| --- | --- | --- | --- |
| **Saltglass** | Saltwatch, coastal ruins, Glassharbor | Any | Mineral base for tinctures and Hush preparations |
| **Duskbell** | Saltwatch walls, Briarwick hedges | Dusk/night only | Wound poultice; mild calming tincture |
| **Tidewort** | Briarwick marsh, Glassharbor shore | Day, low tide | Anti-poison tincture; brine salve |
| **Emberleaf** | Emberfall slopes, warm ruins | Day | Stimulating infusion; burn salve |
| **Ashroot** | Emberfall ash fields, kiln ruins | Any | Bitter base for warmth salve; trade good |
| **Marrowmoss** | Bonegate, Stillmere crypts | Any (dark) | Numbing poultice; Grave-chill reagent |
| **Hushcap** | Stillmere caves, damp cellars | Night/underground | Quiet-step infusion; sleep tincture |

Foraging should be deterministic per node (no repeated failed rolls): the node is either ready or picked clean and respawns after travel or a day/night change. A high Botany rank can yield an extra dose, never gate basic healing.

### Preparation forms

Four forms, each with a clear place:

| Form | Made with | Use | Example recipes |
| --- | --- | --- | --- |
| **Poultice** | Herb + cloth/bandage | Applied immediately by First Aid; heals wounds over a short time | `Duskbell + cloth` → **Dusk Poultice** (restores 25 health over 10 s); `Marrowmoss + cloth` → **Numbing Poultice** (delays pain/poison 15 s) |
| **Tincture** | Herb + Saltglass + water | Drunk; cures a condition or gives a short buff | `Tidewort + Saltglass` → **Tide Tincture** (cures poison); `Hushcap + Saltglass` → **Hush Tincture** (quiet movement 20 s) |
| **Salve** | Herb + fat/oil | Applied before a fight; short resistance buff | `Emberleaf + Ashroot` → **Kiln Salve** (+20% fire resistance 60 s); `Tidewort + Ashroot` → **Brine Salve** (+20% cold/water resistance 60 s) |
| **Infusion** | Herb + hot water (inn/camp) | Drunk; restores stamina/Resonance recovery | `Emberleaf + water` → **Ember Infusion** (+25% stamina recovery 60 s); `Duskbell + water` → **Dusk Infusion** (calm; reduces fear 60 s) |

Wrong combinations produce a harmless **bitter paste** that can be discarded; no punishing traps. First successful combine adds the recipe to the journal. City herbalists (Briarwick herb-wife, Lumenfall night market) also teach one recipe each.

### Foraging and crafting flow

1. **Find:** a small world sprite (forage node) sits on a wall/floor tile. `Space` harvests when adjacent, plays `pickup:saltglass` or a softer variant, and adds the reagent to the pack. Nodes are placed in map data, not random per frame.
2. **Carry:** pack overlay lists reagents with counts in a **Reagents** section and known recipes in a **Recipes** section.
3. **Prepare:** out of combat and not in an overlay, open Pack and select a known recipe with `Enter`. Crafting is instant for the alpha (later: a short rest at a camp or inn). It consumes ingredients and adds the finished remedy.
4. **Use:** `F` (First Aid) consumes the best poultice in the pack when the active member is hurt; if none, the HUD says `No poultice in pack.` and plays `ui:deny`. At full health it keeps the current `Nothing to treat.` line. Tinctures/salves/infusions are used from the Pack overlay.

This makes First Aid a real resource loop without adding new keys.

### Proposed data shapes

```ts
export type RemedyForm = "poultice" | "tincture" | "salve" | "infusion";

export interface ReagentDef {
  id: string;
  name: string;
  description: string;
  islands: readonly string[];
  timeOfDay?: "day" | "dusk" | "night";
  rarity: "common" | "uncommon" | "rare";
}

export interface RecipeDef {
  id: string;
  name: string;
  form: RemedyForm;
  ingredients: readonly { reagentId: string; count: number }[];
  effect:
    | { kind: "healOverTime"; total: number; seconds: number }
    | { kind: "cure"; condition: "poison" | "fear" }
    | { kind: "resist"; damage: "fire" | "cold"; percent: number; seconds: number }
    | { kind: "buff"; stat: "staminaRegen" | "resonanceRegen" | "stealth"; percent: number; seconds: number }
    | { kind: "delay"; condition: "pain" | "poison"; seconds: number };
  taughtBy?: string;
}

export interface ForageNodeDef {
  id: string;
  reagentId: string;
  x: number;
  y: number;
  timeOfDay?: "day" | "dusk" | "night";
}
```

### UI and accessibility

- Pack overlay sections: **Pack**, **Reagents**, **Recipes**, **Gear** (once equipment exists). All keyboard navigable with visible focus.
- Recipe rows read as text: name, ingredients, effect, and whether you can craft it now (`Craft` / `Missing Tidewort`). No colour-only status.
- The HUD message reports harvests and crafting in short sentences, matching the existing `Picked up Saltglass.` style.

### Implementation order and open questions

1. Data + pure rules: `ReagentDef`, `RecipeDef`, inventory counts, `canCraft`/`craft` with unit tests.
2. Forage node sprites and harvesting in the Saltwatch slice (Duskbell on a wall tile; Saltglass already exists).
3. Pack overlay Reagents/Recipes sections and keyboard crafting.
4. First Aid consuming poultices; HUD messages and `ui:deny`/`pickup` sounds.
5. Island forage tables, day/night gating, and city recipe teachers.

Open questions: Should recipes be discovered by free experimentation or only taught? (Current recommendation: start with two known recipes, discover the rest by combining, and let city herbalists teach shortcuts.) Should reagents spoil or have carry limits? (Recommendation: no spoilage for the alpha; stack limits of 9 per reagent.) Do salves/tinctures compete with spell buffs? (Keep their bonuses modest and non-stacking with the same effect.)

## Sources

- Dungeons & Horses, "Potions & Herbalism" (foraging, ingredient rarity, poultice/salve/tincture/infusion/oil forms, recipe journal): https://dungeonsandhorses.wordpress.com/herbalism-system/
- rpg.stackexchange, "Resources for creating a home-brewed alchemy system": https://rpg.stackexchange.com/questions/36312/resources-for-creating-a-home-brewed-alchemy-system-using-real-world-herbs
- r/RPGdesign, "Brainstorming an alchemy system": https://www.reddit.com/r/RPGdesign/comments/juo1o5/brainstorming_an_alchemy_system/
