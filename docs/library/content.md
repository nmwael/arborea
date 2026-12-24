# Content best practices — Arborea

Date: 2026-12-24

Status: drafted

Advice for the content designer persona. Covers lore, items, dialogue, maps, and originality. Owns `src/content/**`, `docs/lore/**`, `art/generated/{sprites,textures,portraits}/**`.

## TL;DR

- Borrow mechanics and mood from *Ishar 2*, never names, story, maps, or assets.
- Describe intended genre function, not borrowed detail ("a cursed healing relic" not a specific named item).
- Create new names, places, and history fitting Arborea's dark restrained tone; keep strings short and data-shaped.
- No *Ishar 2* character/item/place/faction/quest names; no copied text.
- Content lives in `src/content/**`; lore drafts live in `docs/lore/**`; generated art lives in `art/generated/{sprites,textures,portraits}/**`.
- Run the content-originality check before committing; gate before any commit.

## Lore

Arborea's setting is **The Vesper Chain**, an original archipelago of wild and city islands joined by slow travel and a shared Hush. Everything below is owned by Arborea; nothing is imported from *Ishar 2*'s Kendoria or any other setting.

| Rule | Detail |
|---|---|
| Original setting | All locations, history, factions, islands, city wards, routes, and hooks belong to The Vesper Chain. Existing original names (Saltwatch, Thornhollow, Emberfall, Stillmere, Bonegate, Glassharbor, Mournhaven, Highmarch, Lumenfall, Briarwick) are Arborea's own. |
| Dark restrained tone | Mood is quiet, patient, and original — a place where bells ring from towers that fell and the horizon folds inward. Avoid epic bombast, chosen-one language, and *Ishar 2*'s specific expression. |
| Genre function over borrowed detail | Describe what a place or faction does in the game ("a drowned cloister whose bells answer from different depths"), not which borrowed setting it resembles. The genre function is exploration, discovery, and hazard; the detail is Arborea's own. |
| Short, data-shaped strings | Lore entries are concise scene text stored as data in `src/content/lore/` (islands.ts, cities.ts), not long prose blocks. Each entry carries a short evocative line, day/night moods, landmarks, discovery, hazard, reagent, and tags. |
| Tone examples | Good: "Bells ring from towers that no longer stand." Bad: a dark lord, a chosen hero, a prophecy, or any *Ishar 2* faction name. |

### Reasoning

Genre function over borrowed detail means the writer answers "what does this place do for the player?" before "what does it look like?" A beacon coast provides navigation hooks and fog hazards; a drowned cloister provides water hazards and late reflections; a necropolis provides threshold gates and surname landmarks. Each island's function feeds a specific play loop — navigation, foraging, recruitment, or hazard survival — so the content stays purposeful rather than decorative.

Dark restrained tone means quiet, patient, and original. A bell that rings from a fallen tower is Arborea's own image; a dark lord, a chosen hero, a prophecy, or a "forgotten empire" is borrowed detail and should be avoided. Tone shows through small, specific details (tide gauges pointing inland, dust sorted into surnames, reflections arriving half a second late) not through epic declarations.

Short data-shaped strings exist because the UI is keyboard-first and space-constrained: a HUD line, a party-slot quote, a journal entry, a shop stock list. Long prose blocks cannot be read at a glance and do not survive translation into data fields. Every lore string should fit one breath and one UI line.

### Lore data shape

Lore scenes are stored as pure data so the map renderer and journal can consume them without parsing prose. The islands file (`src/content/lore/islands.ts`) is the reference shape; city entries follow the same pattern in `src/content/lore/cities.ts`.

```ts
export type IslandScene = {
  id: string;
  name: string;          // original Arborea name, e.g. "Saltwatch"
  kind: "wild" | "city";
  evocativeLine: string; // short, data-shaped, shown on arrival
  mood: {
    day: string;         // one short sentence
    night: string;       // one short sentence
  };
  landmarks: readonly string[]; // short names only
  discovery: string;     // what the party finds here
  hazard: string;        // what can go wrong
  reagent?: string;      // forage reagent found here, if any
  tags: readonly string[]; // navigation, fog, coast, depth, tide, etc.
};
```

Keep each field under ~40 words. The arrival line is the only text the player reads when entering an area; it must be short enough to sit in a HUD line alongside the area name.

## Items

Every item, reagent, piece of gear, and consumable in The Vesper Chain is original. Item content supports gameplay first; story detail is secondary and delivered through short, data-shaped strings.

| Rule | Detail |
|---|---|
| Original names | Every item has a new Arborea name; no *Ishar 2* item names, no borrowed proper nouns. |
| Genre function | Describe the item's game function ("a cursed healing relic", "a bell-metal shield that rings on block"), not a borrowed specific named item from another game. |
| Data-shaped | Item stats, effects, and descriptions are structured data, not embedded narrative text. Each definition carries id, name, category, stats, effects, and description as separate fields. |
| Original icons | Item icons are generated for Arborea (32×32, legible at 1×, shared palette), never copied. Item icons live in `art/generated/items/`; ownership is `ui` per AGENTS.md. |
| Palette-locked | All generated item art is locked to `art/palette/arborea.gpl`. |

### Anti-examples (items)

- "Longsword of Kendoria" — borrowed proper noun and setting name.
- A description like "This sword was forged by the ancient smiths of Ishar" — copied setting detail, not Arborea's history.
- Stats embedded in prose: "it hits hard and feels heavy" instead of `damage: [8, 14]`.
- Reusing another game's potion icon or item silhouette; even a healing vial should be Arborea's own shape.

### Item data shape

Item definitions live in `src/content/lore/` (referenced by CNT-03 in the tracker) and follow these shapes. These are conventions, not committed APIs — describe the shape, do not invent a module that does not exist yet.

```ts
export type ItemKind = "weapon" | "armor" | "reagent" | "remedy" | "consumable" | "quest";

export interface ItemDef {
  id: string;            // stable, kebab-case, e.g. "saltglass-vial"
  name: string;          // original Arborea name, short, display-safe
  kind: ItemKind;
  description: string;   // one short sentence, genre function forward
  icon?: string;         // reference to art/generated/items/<slug>.png (ui-owned)
  weight: number;        // contributes to Light / Loaded / Heavy band
  value: number;         // shop price in coin
  stackLimit?: number;   // default 1, e.g. reagents stack to 9
  effects?: readonly string[]; // effect ids, applied when used/equipped
}
```

### Reasoning

Genre function for an item means describing what it does in play ("a cursed healing relic that heals at a cost", "a bell-metal shield that rings on block") rather than naming it after a borrowed artifact. The function drives the stat block; the name and description follow from it. A healing relic that curses the user tells a story through mechanics, not through lore text.

Data-shaped stats keep item logic testable and localisable: damage bands, ward values, swing times, and effect ids are numbers and references the combat and pack systems can import directly. Embedding narrative text inside stats makes items impossible to balance and impossible to display in a compact inventory grid.

Original icons reinforce that every item is Arborea's own. Item icons are 32×32, legible at 1×, drawn from the shared palette, and owned by `ui` (they live in `art/generated/items/`). Never copy an item icon or item name from another game; even a "potion" shape should be Arborea's own vial or salve jar.

Palette-locking to `art/palette/arborea.gpl` keeps every item readable against dark dungeon walls and consistent with the generated mob, texture, and portrait art.

Weapon and armor shapes follow `docs/research/weapons-and-armor.md` (WeaponDef with family, damage band, reachTiles, swingSeconds, staminaCost, weight, noise; ArmorDef with layer, slot, ward, guardPenalty, condition, maxCondition). Reagent and remedy shapes follow `docs/research/herbalism.md` (ReagentDef, RecipeDef with form, ingredients, effect). Companion gear references follow `docs/research/recruitable-characters.md` (CompanionDef with startingGear).

Anti-examples to avoid:
- "Longsword of Kendoria" — borrowed name and proper noun.
- A description like "This sword was forged by the ancient smiths of Ishar" — copied setting detail.
- Stats embedded in prose: "it hits hard and feels heavy" instead of `damage: [8, 14]`.

## Dialogue

All NPCs, companions, and speakers have original Arborea names and voices. Dialogue supports the party strip, recruitment hooks, barks, and journal entries.

| Rule | Detail |
|---|---|
| Original characters | All NPCs, companions, and speakers have new Arborea names and voices (see the 40-companion roster in `docs/research/recruitable-characters.md`). |
| No copied text | No dialogue or flavour text copied from *Ishar 2* or any other source. No borrowed quotes, taglines, or catchphrases. |
| Short strings | Keep UI-facing dialogue strings short and data-shaped; avoid long cutscene text. Each line is one short sentence stored under the speaker's id. |
| Dark restrained tone | Dialogue matches Arborea's dark, restrained voice — quiet, practical, costly. Avoid exposition dumps and heroic speech. |

### Reasoning

Dialogue supports the party strip, recruitment hooks, barks, and journal entries — all small surfaces. A recruitment hook must sell a companion in one sentence ("Show him the Saltglass shard and he asks to walk the gauges with you"). A quote must establish voice in one line ("The tide says inland. I stopped arguing with it years ago."). Long cutscene text does not fit a keyboard-first first-person crawler and cannot be read while moving.

No copied text means no borrowed quotes, taglines, or catchphrases from *Ishar 2* or any other source. Even a single lifted line breaks the originality contract. Every speaker's voice should be distinct through word choice and rhythm, not through accent or borrowed speech patterns.

Dark restrained tone means quiet, practical, and costly. Companions are bell-ringers, tide-readers, wound-binders, and kiln-keepers — practical people, not heroes. Their lines reflect the world's patience and its hazards.

### Dialogue data shape

Dialogue strings live alongside content data, keyed by speaker id:

```ts
export interface SpeakerLines {
  id: string;               // companion or npc id, e.g. "brannoc-tull"
  recruitmentHook: string;  // short, one sentence, shown when the party meets them
  quote: string;            // one voice line, data-shaped, shown in the party strip
  bark?: string;            // short combat or movement utterance, optional
  journalEntry?: string;    // one sentence added to the pack journal on recruit
}
```

Example of good tone (from the recruitable-characters research, original to Arborea): "The tide says inland. I stopped arguing with it years ago." Example to avoid: any line that sounds like it was lifted from another game's script, or any line longer than one breath.

## Maps

Maps are the navigation core of the game. Every dungeon level, outdoor area, landmark, and region name is original to The Vesper Chain.

| Rule | Detail |
|---|---|
| Original geography | All dungeon levels, outdoor areas, landmarks, and region names are original to Arborea. No copied layouts from *Ishar 2* or any other game. |
| Discovered-only map | Map reveals explored tiles with an explicit player marker; the map is the navigation core. Undiscovered tiles stay hidden. |
| No copied layouts | No *Ishar 2* maps, floor plans, or level geometry. Island geometry comes from `src/content/` (slice.ts per island) and `docs/lore/archipelago-map.md`. |
| HUD-safe arrival | Area arrival lines are short and UI-safe, not long text dumps. The evocative line from the island scene fits one HUD line beside the area name. |
| Day/night aware | Outdoor maps reflect day/night moods from the island scene; hazards and recruit availability follow time of day. |

### Reasoning

The map is the navigation core, not decoration. A discovered-only map with an explicit player marker gives the party a reason to explore and a way to orient after a long real-time delve. Undiscovered tiles stay hidden so exploration remains meaningful.

Original geography means every dungeon level, outdoor area, landmark, and region name belongs to The Vesper Chain. No copied layouts from *Ishar 2* or any other game — not even a single floor plan or corridor sequence. Island geometry comes from `src/content/` (slice.ts per island) and `docs/lore/archipelago-map.md`.

Day/night awareness connects maps to the world cycle: outdoor maps shift mood between day and night, hazards change (vent bursts on Emberfall, closing vines on Thornhollow), and recruit availability follows time of day. This makes the same island feel different on a second visit.

### Map content rules

- Island scenes (`src/content/lore/islands.ts`) define landmarks, discovery, hazard, reagent, and tags per island; these feed map generation and the journal.
- City islands (Highmarch, Lumenfall, Briarwick) are outdoor street/ward maps with enterable inns and shops; dungeons are short single-purpose pockets attached to a landmark.
- Each island's main explorable layer is outdoors; inns are small interiors entered from the street.
- Map data is pure content; rendering lives in `src/render/` and ownership is `developer`. Content never puts rendering logic in `src/content/`.

### Anti-examples (maps)

- Reusing an *Ishar 2* dungeon floor plan or corridor sequence, even with renamed rooms.
- Copying the archipelago layout or island positions from another game's world map.
- A long arrival text dump that covers the screen instead of a single HUD-safe line.
- Letting map data bleed into rendering code; `src/content/` must stay pure data.

## Originality

Arborea borrows genre mechanics and atmosphere from *Ishar 2: Messenger of Doom* — first-person grid exploration, party management, real-time combat, map discovery, and day/night mood. It does not reuse that game's story or expressions.

| Rule | Detail |
|---|---|
| Mechanics/mood only | Borrow mechanics and mood from *Ishar 2* (first-person grid exploration, real-time combat, party management, map discovery, day/night atmosphere) — never its names, story, maps, or assets. |
| No *Ishar 2* identifiers | No *Ishar 2* character, item, place, faction, or quest names; no copied text, art, or audio. |
| New names/places/history | Create new names, places, and history fitting Arborea's dark restrained tone. All setting content is attributed to this project. |
| Genre convention vs copy | If a genre convention is intentionally retained (viewport-first UI, five-party portraits, discovered-only map), record it as a convention in an ADR, not as copied content. |
| Content-originality check | Run the content-originality check for lore, items, dialogue, maps, and visual direction before committing. |

### Reasoning

Genre mechanics and mood are the only things Arborea borrows from *Ishar 2*: first-person grid exploration, party management, real-time combat, map discovery, and day/night atmosphere. Everything else — names, story, maps, factions, quests, text, art, audio — is original to Arborea.

The project name "Arborea" is shared with *Ishar 2*'s world, but that is where the connection ends. Arborea does not import Ishar 2's plot, peoples, locations, or characters. The Vesper Chain, Saltwatch, Thornhollow, and every other Arborea name is original.

Genre convention vs copy is a deliberate distinction. A viewport-first UI, five persistent party portraits, and a discovered-only map are genre conventions Arborea adopts as its own (recorded in ADR 0008). They are not copied expression; Arborea's visual language (dark iron, salt-stained brass, tide-glass, bell motifs) comes from the Vesper Chain, not Kendoria.

The content-originality check (the `content-originality` skill) is the gatekeeper: before committing any lore, item, dialogue, map, or visual-direction work, verify there are no Ishar 2 names, quotes, maps, or distinctive imagery. This check applies to AI-generated prompts as much as to hand-written text.

## Arborea conventions

These are the repo-wide conventions that content work must follow:

- Content lives in `src/content/**`; lore drafts live in `docs/lore/**`; generated art (sprites, textures, portraits) lives in `art/generated/{sprites,textures,portraits}/**`.
- GPU assets (mobs, props, textures, portraits, item icons, effects, audio) follow `docs/assets/gpu-assets.md` and ADR 0017; only human-approved assets are copied to `public/`. The portrait endpoint (`/v1/portraits/generate`) is only for companion faces, never mobs or props.
- Strings are short and data-shaped; art is palette-locked to `art/palette/arborea.gpl`.
- No *Ishar 2* names, story, text, maps, or assets anywhere in the repo.
- Gate before commit: `scripts/gate.sh` (`npm test`, `npm run test:bdd`, `npm run build`) must pass. Content-only changes still require a green gate because they touch shared data and may be imported by tests.
- Commit in logical work clusters per `docs/commit-protocol.md`: one intent per commit, Conventional Commit messages, never a red tree. Only `build` commits and pushes.

## Data-shape guidance (companions, weapons, armor, items)

Content definitions are pure data imported by gameplay and UI systems. The referenced research files own the shapes; content.md summarises them so writers write to the right contract.

### Companions (`src/content/lore/companions.ts`, per `docs/research/recruitable-characters.md`)

- 40 companions, 8 per class (Wayfarer, Bellwright, Saltwarden, Reedseer, Emberkeeper), spread across the ten islands.
- Site kinds: `inn`, `outdoor`, `dungeon`. Availability: `any`, `day`, `dusk`, `night`.
- Recruit conditions: `talk`, `gift` (reagent), `discovery` (island), `meal` (inn), `free` (object), `hazard`.
- Shape: `id`, `name`, `classId`, `role`, `islandId`, `site { kind, place, when }`, `condition`, `hook`, `quote`, `signatureSpellId`, `startingGear`.
- Validation: 40 unique ids/names, 8 per class, 24 outdoor / 6 inn / 10 dungeon sites, every island id exists in the island scene table, every inn id exists in the city table, every signature spell id exists in the spell table.

### Weapons and armor (`docs/research/weapons-and-armor.md`)

- Weapon families: light, one-handed, heavy, reach, ranged, thrown. Each weapon carries family, damage band `[min, max]`, tag (`blunt`/`edged`/`piercing`), reachTiles, swingSeconds, staminaCost, weight, noise.
- Armor layers: clothing, light, medium, heavy. Slots: weapon, offhand, head, torso, hands, feet, cloak. Ward uses the rational curve `ward / (ward + 20)` with `K = 20`; never reaches 100% reduction.
- Weight bands: Light (≤ 40), Loaded (41–70), Heavy (71+), shown as text in the pack overlay.
- Armor condition 0–100; below 25, Ward is halved.

### Items and reagents

- Item shape per the Items section above; reagent and remedy shapes per `docs/research/herbalism.md` (ReagentDef with islands/timeOfDay/rarity; RecipeDef with form, ingredients, effect kind; ForageNodeDef with x/y/timeOfDay).
- Spell shape per `docs/research/spells-and-classes.md` (SpellDef with tradition, resonanceCost, castSeconds, cooldownSeconds, reagentId, effect union).

### Companion portraits

- 40 companion portraits (one per recruit), endpoint `/v1/portraits/generate`, output `art/generated/portraits/<slug>.bust.png`, master at `art/generated/portraits/<slug>.png`. Owned by `content`; UI consumes them in the party strip.

## Sources

- [Arborea playbook (`AGENTS.md`)](AGENTS.md) — repo-internal; originality and ownership rules.
- [Content originality skill (`content-originality`)](https://github.com/arborea/arborea) — repo-internal; originality rules.
- [Arborea research — Ishar 2 UI reference analysis](docs/research/ishar2-ui.md) (repo-internal; what to borrow vs avoid).
- [Arborea research — Recruitable characters](docs/research/recruitable-characters.md) (repo-internal; 40-companion roster and CompanionDef shape).
- [Arborea research — Weapons, armor, and clothing](docs/research/weapons-and-armor.md) (repo-internal; WeaponDef/ArmorDef shapes and defense model).
- [Arborea research — Spells and classes](docs/research/spells-and-classes.md) (repo-internal; SpellDef/ClassDef shapes and resonance magic).
- [Arborea research — Herbalism and preparation](docs/research/herbalism.md) (repo-internal; ReagentDef/RecipeDef/ForageNodeDef shapes).
- [Arborea lore — The Vesper Chain islands](docs/lore/islands.md) (repo-internal; island scenes, landmarks, hazards, reagents).
- [Arborea assets contract (`docs/assets/gpu-assets.md`)](docs/assets/gpu-assets.md) — repo-internal; GPU asset hand-off (ADR 0017).
- [ADR 0017 — GPU-generated sprites and textures](docs/adr/0017-gpu-generated-game-assets.md) — repo-internal; asset endpoint contract and provenance.
