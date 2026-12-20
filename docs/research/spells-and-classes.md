# Spells and classes research

Status: planning notes only — nothing here is implemented or wired into the slice. Date: 2026-12-20. Scope: a small, original magic and class system that fits a real-time first-person party crawler and the dark Vesper Chain tone.

## What the genre already does

- **Limiters:** tabletop and computer RPGs usually limit casting with one or more of: a regenerating mana pool, per-spell cooldowns, consumable reagents, or prepared spell slots (Vancian magic). Mana rewards resource management; cooldowns pace strong effects; reagents make powerful magic depend on exploration and economy; slots encourage resting and planning.
- **Schools/traditions:** most fantasy RPGs group spells into schools (fire, healing, divination, etc.) so classes and loot can share a vocabulary.
- **Class archetypes:** fighter/defender, rogue/scout, healer/caster, support/artificer, and a risky damage caster are common because they map cleanly to party roles and to simple AI/controls.
- **Real-time party play:** with up to five party members but one keyboard, the player usually controls the active character directly and lets companions act on simple priorities, or switches active slots with number keys (already present: `1`–`5`).

What we take: resource pacing, clear roles, party switching, data-driven spells. What we do not take: any names, schools, or spell lists from existing games.

## Arborea direction: resonance magic

Magic in the Vesper Chain is not scholarly wizardry. It is **resonance** — the belief that bells, salt, breath, and true names can be made to answer each other across the Hush. Practitioners are practical people: bell-ringers, tide-readers, wound-binders, kiln-keepers. The tone stays quiet and costly, not flashy.

### Resource model

Keep one pool per character for the alpha:

- **Resonance** (0–100): spent on spells, regenerates slowly out of combat, faster when standing still or resting at an inn. Not restored by walking.
- Some stronger spells also consume a **reagent** from the pack (for example Saltglass or a herbal tincture).
- Spells have short **cooldowns** (2–12 s) so the player cannot spam the strongest effect.

This is easy to show in the party strip as a thin second bar and easy to test with pure functions.

### Casting in real time

- Spells are bound to the active party member's quick slots: `Q`, `E`, `R` (movement stays on `WASD`/arrows; `F` stays First Aid; `Space` stays Interact).
- Casting starts a short cast bar (0.4–1.5 s). Taking damage interrupts long casts; short "instant" spells do not interrupt.
- Targeting defaults to the nearest visible enemy in front of the party, with a highlighted target marker in the viewport. No mouse aiming required.
- A small spell strip appears next to the party strip only for casters, so non-casters keep the current HUD.

### Classes (five party archetypes)

Each class has a role, starting gear leanings, Resonance size, and two starting spells. Class names are original to Arborea.

| Class | Role | Resonance | Armor / weapons | Starting spells |
| --- | --- | --- | --- | --- |
| **Wayfarer** | Scout and flexible fighter; current default slot | 40 | Light clothing, light or one-handed weapons | `Keen Eye` (mark hidden exits/reagents), `Steady Breath` (small Resonance recovery) |
| **Bellwright** | Support artificer; rings signal bells to reveal, ward, disrupt | 60 | Light armor, one-handed, tools | `Keen Toll` (reveals nearby secrets), `Dissonant Clap` (interrupts an enemy cast) |
| **Saltwarden** | Defender; holds corridors and guards allies | 25 | Medium/heavy armor, shields, one-handed/heavy | `Bellward` (short damage ward on self or ally), `Anchor` (root self, taunt adjacent foes) |
| **Reedseer** | Tide-reader and healer; keeps the party standing | 80 | Light clothing, staves/reach | `Bind Wound` (heal over time), `Brine Veil` (blur/evasion) |
| **Emberkeeper** | Risky damage caster; kiln and ash | 70 | Light armor, one-handed | `Cinder Dart` (short fire bolt), `Ash Cloak` (smoke cloud, breaks line of sight) |

A companion's class should be visible on the party slot (name + role glyph), and switching slots with `1`–`5` changes which quick spells `Q`/`E`/`R` trigger.

### Traditions and sample spells

Five small traditions replace schools. Each has a clear mechanical identity and a cost.

| Tradition | Theme | Sample spells |
| --- | --- | --- |
| **Signal** | Bells, sound, light, interruption | `Keen Toll` — reveal secret doors/reagents in the room, 15 Resonance, 1.0 s cast, 8 s cooldown. `Dissonant Clap` — interrupt one enemy cast in front, 20 Resonance, instant, 10 s cooldown. `Bellward` — absorb 20 damage for 8 s, 25 Resonance, 0.5 s cast, 12 s cooldown. |
| **Tide** | Salt, water, weather, evasion | `Brine Veil` — +25% evasion for 6 s, 20 Resonance, instant, 10 s cooldown. `Tide Step` — short dash through shallow water or one clear tile, 15 Resonance, instant, 4 s cooldown. `Salt Draw` — pull one dropped or embedded reagent to the pack, 10 Resonance, 0.8 s cast, once per room. |
| **Marrow** | Body, wounds, endurance | `Bind Wound` — restore 6 health per second for 5 s, 25 Resonance, 0.8 s cast, 6 s cooldown. `Steady Pulse` — restore 25 Resonance over 5 s, 10 Resonance, instant, 20 s cooldown. `Numb` — delay poison/wound effects for 10 s, 15 Resonance + one poultice, instant. |
| **Ember** | Fire, ash, kiln heat | `Cinder Dart` — 12–18 fire damage to nearest visible target, 15 Resonance, 0.5 s cast, 2 s cooldown. `Ash Cloak` — smoke for 5 s, enemies lose sight beyond 2 tiles, 20 Resonance, instant, 12 s cooldown. `Kiln Heart` — +20% damage for 10 s, then −10% for 5 s, 30 Resonance, 0.6 s cast, 18 s cooldown. |
| **Hush** | Silence, shadow, the dead | `Quiet Step` — movement noise suppressed for 8 s, 15 Resonance, instant, 10 s cooldown. `Grave Chill` — slow one target for 5 s, 20 Resonance, 0.7 s cast, 8 s cooldown. `Hollow Call` — fear weak enemies in a corridor, 35 Resonance + Saltglass, 1.5 s cast, 25 s cooldown. |

Numbers are first-pass placeholders; the point is a small shared vocabulary with obvious costs and counters. Hush magic is deliberately costly and uncommon, matching the Bonegate/Mournhaven tone.

### Learning and progression

- No grind-heavy XP. Characters gain **Keepsakes** (milestone tokens) for clearing an island's main hazard or discovery.
- A Keepsake raises one stat band or unlocks one spell taught by a city trainer: Highmarch archives, Lumenfall night market, Briarwick herb-wife, or island shrines.
- Spells are listed in `src/content/` data and shown in the pack overlay's Spells tab (text list, no animation required).
- Class changes are not planned; new companions join with fixed classes.

### Proposed data shape

```ts
export type Tradition = "signal" | "tide" | "marrow" | "ember" | "hush";

export interface SpellDef {
  id: string;
  name: string;
  tradition: Tradition;
  description: string;
  resonanceCost: number;
  castSeconds: number;
  cooldownSeconds: number;
  reagentId?: string;
  effect:
    | { kind: "damage"; amount: [number, number]; target: "nearest" }
    | { kind: "heal"; perSecond: number; seconds: number }
    | { kind: "ward"; amount: number; seconds: number }
    | { kind: "buff"; stat: "evasion" | "damage" | "resonance"; amount: number; seconds: number }
    | { kind: "interrupt" }
    | { kind: "reveal" };
}

export interface ClassDef {
  id: string;
  name: string;
  role: string;
  maxResonance: number;
  armorLean: "clothing" | "light" | "medium" | "heavy";
  weaponLean: "light" | "one-handed" | "heavy" | "reach";
  startingSpells: readonly string[];
}
```

### Implementation order and open questions

1. Pure data and rules: `ClassDef`/`SpellDef`, Resonance spend/regen, cooldown timers, unit tests.
2. Add Resonance to the party strip and active-slot switching behaviour.
3. One damage spell (`Cinder Dart`) and one heal (`Bind Wound`) with the general `combat:*` sounds.
4. Cast bar, interruption, targeting marker, quick-slot strip.
5. Remaining traditions, trainers, and pack Spells tab.

Open questions: Should companions auto-cast or only act when selected? Should Resonance regenerate while an overlay is open (world is paused, so probably not)? Do we want one shared party Resonance pool instead of per-character pools for a simpler HUD? (Current recommendation: per-character, shown only for the active member and as thin bars for companions.)

## Sources

- Tabletop RPG Authority, overview of magic schools and traditions: https://tabletoprpgauthority.com/tabletop-rpg-magic-systems/
- rpg.stackexchange, "Mana, Backlash and Slots: how to limit a magic system": https://rpg.stackexchange.com/questions/184721/mana-backlash-and-slots-how-to-limit-a-magic-system
- r/RPGdesign discussions on mana vs reagents and resource cost balancing: https://www.reddit.com/r/RPGdesign/comments/mywbfp/mana_vs_item_requirements_for_magic/ and https://www.reddit.com/r/RPGdesign/comments/9vasa7/how_do_you_balance_resource_costs_for_spells_and/
