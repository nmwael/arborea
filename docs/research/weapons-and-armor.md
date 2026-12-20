# Weapons, armor, and clothing research

Status: planning notes only — nothing here is implemented or wired into the slice. Date: 2026-12-20. Scope: a small, original equipment model for a real-time first-person party crawler.

## What the genre already does

- **Armor models:** older tabletop-derived games use armor to reduce the chance to hit (armor class / defense). Others use flat damage subtraction (`max(0, damage - armor)`), capped percentage reduction, or the modern rational curve `DR = A / (A + K)` (used by many action RPGs). Hit-chance alone creates swingy streaks; flat subtraction can reach immunity and barely matters against huge hits; the rational curve never reaches full immunity and keeps each armor point useful.
- **Weapon categories:** light/finesse, one-handed, heavy/two-handed, reach/polearm, ranged, and thrown, usually differentiated by damage, speed, reach, and damage type (blunt, edged, piercing).
- **Clothing layers:** many games separate cosmetic/social clothing from protective layers (padding, leather/hide, mail, plate), with slots for head, torso, hands, feet, and cloak.
- **Encumbrance:** often either ignored or a heavy spreadsheet. A simple banded system (light / loaded / heavy) is usually enough for a party crawler.

What we take: a rational damage-reduction curve, clear weapon families with reach/speed trade-offs, and clothing as its own layer. What we do not take: any specific item names, tables, or trade dress.

## Arborea direction

Gear in the Vesper Chain should feel worn, practical, and regional: salt-stained leather, bell-metal, kiln-fired plate, oiled wool, and mended cloth. Most people wear **clothes**; armor is expensive and mostly found in cities (Highmarch, Lumenfall) or taken from the dead.

### Defense model (recommended)

Use two simple numbers instead of one:

- **Guard** — small evasion/deflection chance from agility, light clothing, and shields. Rolled as a percentage (0–30%) to avoid a hit entirely.
- **Ward** — damage reduction from armor, using the rational curve with a fixed `K = 20`:

```ts
const reduction = ward / (ward + 20); // never reaches 100%
const taken = Math.max(1, Math.round(damage * (1 - reduction)));
```

With `K = 20`: Ward 20 blocks 50%, Ward 60 blocks 75%, Ward 180 blocks 90%. Never full immunity, and each point is worth the same effective health. Keep it capped at 75% from gear so bosses still threaten.

Optional light touch for damage types:

- **Blunt** attacks count hard armor (mail/plate) at half Ward.
- **Edged** attacks count soft armor (padded/cloth) at half Ward.
- **Piercing** attacks ignore half of Guard from shields but not armor.

This gives weapons a reason to exist beyond bigger numbers without a rock-paper-scissors chart.

### Weapon families

Weapons are described by family, damage band, reach in tiles, swing time, stamina cost, weight, and tags. The grid raycaster can support melee at 1 tile (reach 2 for polearms) and simple projectile traces for ranged.

| Family | Examples (original names) | Damage | Reach | Swing | Notes |
| --- | --- | --- | --- | --- | --- |
| Light | Belt knife, hand hatchet, cudgel | 4–8 | 1 | 0.45 s | Low stamina, can be used in off-hand later |
| One-handed | Short sword, mace, boarding axe | 8–14 | 1 | 0.7 s | Pairs with a shield or free hand |
| Heavy | Maul, great-axe, quarry hammer | 16–26 | 1 | 1.2 s | High stamina, staggers; slow to recover |
| Reach | Boathook, ash spear, bill | 10–16 | 2 | 0.9 s | Hits from the second tile; awkward in tight turns |
| Ranged | Sling, shortbow, crossbow | 6–18 | 2–6 | 1.0–1.6 s | Needs line of sight; limited by walls |
| Thrown | Salt flask, weighted net | 4–12 | 1–4 | 0.6 s | Consumable; utility (blinding, slowing) |

Tags: `blunt`, `edged`, `piercing`. A weapon's `noise` flag can feed future stealth (heavy mauls are loud; knives are quiet).

### Clothing and armor layers

Separate **clothing** (social/weather/comfort) from **armor** (protection). Both occupy slots, and some clothing can be worn under armor.

- **Slots:** head, torso, hands, feet, cloak.
- **Clothing:** tunics, cloaks, boots, gloves, hats. Gives tiny Ward (0–2), weather protection, and city/social acceptability (for future dialogue or shop checks). This satisfies the "clothes" need without turning dress-up into a stat grind.
- **Light armor:** padded gambeson, boiled leather, hide. Ward 4–8, no Guard penalty, quiet.
- **Medium armor:** mail shirt, scale coat, brigandine. Ward 10–16, −5% Guard, some noise.
- **Heavy armor:** kiln plate, bell-metal cuirass. Ward 18–28, −15% Guard, loud, heavy, needs a Bellwright or city smith to repair.

Armor also has **condition** (0–100). It drops slightly on heavy hits/blocks; below 25 condition its Ward is halved. Repair at a smith or with a Bellwright's kit. No per-hit inventory micromanagement.

### Weight and carrying

Use three bands rather than a raw weight total:

- **Light** (≤ 40): normal speed and stamina recovery.
- **Loaded** (41–70): −10% movement speed, slower stamina recovery.
- **Heavy** (71+): −25% movement speed, no passive stamina recovery.

Only equipped weapons/armor and pack items count. Show the band as text (`Light`, `Loaded`, `Heavy`) in the pack overlay, not colour alone.

### Proposed data shapes

```ts
export type DamageTag = "blunt" | "edged" | "piercing";
export type EquipSlot = "weapon" | "offhand" | "head" | "torso" | "hands" | "feet" | "cloak";

export interface WeaponDef {
  id: string;
  name: string;
  family: "light" | "one-handed" | "heavy" | "reach" | "ranged" | "thrown";
  damage: [number, number];
  tag: DamageTag;
  reachTiles: number;
  swingSeconds: number;
  staminaCost: number;
  weight: number;
  noise: "quiet" | "normal" | "loud";
}

export interface ArmorDef {
  id: string;
  name: string;
  layer: "clothing" | "light" | "medium" | "heavy";
  slot: EquipSlot;
  ward: number;
  guardPenalty: number;
  condition: number;
  maxCondition: number;
  weight: number;
  tags: readonly DamageTag[];
}
```

### UI and controls

- Pack overlay gets two sections: **Gear** (equipped slots, keyboard-navigable) and **Pack** (items). Selecting a weapon/armor with `Enter` equips or swaps it; `Esc` closes.
- Weapon strip shows the active character's weapon name, damage band, and swing time. Attack is a dedicated key (`Space` when a hostile is in reach? No — `Space` is Interact; use `Ctrl` or `J`/left-click) — decide with combat design before implementing.
- Armor condition and weight band are shown as text, never colour alone.

### Implementation order and open questions

1. Pure rules: `effectiveWard`, `applyArmor`, weight band, unit tests with fixed `K = 20`.
2. Equipment data for the starting Wayfarer (belt knife, worn cloak, mended boots) and a few shop items.
3. Pack Gear section and equip/swap with keyboard focus.
4. Melee hit resolution and `combat:*` sound events when combat starts.
5. Ranged/thrown and condition/repair once combat and cities exist.

Open questions: Is a separate Guard roll fun in real-time, or should Guard be a flat miss chance only for shields? Should clothing have any mechanical effect at all, or stay purely descriptive? Do we want weapon durability? (Current recommendation: armor condition only, no weapon durability for the alpha.)

## Sources

- Jan Moser, "Armor damage reduction in RPGs: formulas, properties, and design parameters" (rational `A/(A+K)` model, fixed vs level-based `K`): https://www.linkedin.com/pulse/armor-damage-reduction-rpgs-formulas-properties-design-jan-moser-thtzc
- r/RPGdesign discussions on armor class vs damage reduction: https://www.reddit.com/r/RPGdesign/comments/13lwbdy/armor_damage_reduction_vs_armor_class/
- rpg.net, "Elegant Damage? Weapon and Armor Interactions": https://forum.rpg.net/index.php?threads/elegant-damage-weapon-and-armor-interactions.891912/
