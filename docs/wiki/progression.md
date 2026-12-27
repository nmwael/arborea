# Progression

How the party grows stronger across the Vesper Chain — not through grind-heavy XP, but through island milestones, gear, spells, and preparation.

*Most of this is planned, not yet implemented.*

## Island milestones (Keepsakes)

Characters gain **Keepsakes** — milestone tokens — for clearing an island's main hazard or discovery:

- Saltwatch: the salt-stiff map fragment from the lowest bell
- Thornhollow: the copper seeding needle from the central still
- Emberfall: the slag tile from the open forge
- Stillmere, Bonegate, Glassharbor, Mournhaven: each island's main discovery

A Keepsake raises one stat band **or** unlocks one spell taught by a city trainer:

| Trainer | Location | Teaches |
| --- | --- | --- |
| Highmarch archives | Highmarch | Signal tradition spells |
| Lumenfall night market | Lumenfall | Hush / Ember tradition spells |
| Briarwick herb-wife | Briarwick | Tide / Marrow tradition spells |
| Island shrines | per island | island-specific discoveries |

## The seven roadmap stages

Progression is gated by development stage. Each stage pairs a visual milestone with a technical one, and a stage is done only when both tracks are complete and verified.

| Stage | Outcome | Status |
| --- | --- | --- |
| **0 — Foundation** | First-person view, movement, collision, party strip, one enemy (wretch), one pickup (Saltglass) | done |
| **1 — Title Screen & Save/Load** | Title overlay with Play/Load, intro music, versioned save in localStorage | planned |
| **2 — Island Travel & World Chart** | Leave Saltwatch; archipelago map; travel to Thornhollow and beyond | planned |
| **3 — Real-Time Combat** | Enemies approach in real time; party attacks, takes damage, uses pack items | planned |
| **4 — Companions & Recruitment** | Recruit companions, five-slot party, portraits, character sheet | planned |
| **5 — Magic & Resonance** | Cast spells from Resonance; cast bars; Q/E/R quick slots | planned |
| **6 — Equipment & Armor** | Equip weapons/armor; Guard/Ward damage reduction; character sheet gear slots | planned |
| **7 — Polish & Alpha Release** | Full game loop deployed and smoke-tested on GitHub Pages | planned |

Stages run in order; nothing from a later stage sneaks into an earlier one.

## Combat & damage progression

Combat is real-time: enemies move toward the player on an interval and deal damage at melee reach. The player can melee-attack (`Enter`, 1.5 tiles) or ranged-attack (`R`, 6 tiles).

Damage uses a two-number defense model:

- **Guard** — small evasion/deflection chance (0–30%) to avoid a hit entirely.
- **Ward** — damage reduction using a rational curve (`ward / (ward + 20)`), never reaching 100%. Ward 20 blocks 50%, Ward 60 blocks 75%.

Armor condition drops on heavy hits; below 25 condition, Ward is halved until repaired at a smith or by a Bellwright's kit.

## Herbalism & preparation (planned)

First Aid (`F`) becomes a real resource loop:

1. **Forage** — harvest reagents from island nodes (`Space` when adjacent). Saltglass, Duskbell, Tidewort, Emberleaf, Ashroot, Marrowmoss, Hushcap — each tied to islands and day/night.
2. **Prepare** — craft poultices, tinctures, salves, and infusions from known recipes in the Pack overlay.
3. **Use** — First Aid consumes the best poultice when hurt; tinctures/salves/infusions used from Pack.

Wrong combinations yield a harmless bitter paste; first successful combine adds the recipe to the journal. City herbalists teach shortcut recipes.

## Companion progression

- 40 companions across 10 islands, 8 per class (Wayfarer, Bellwright, Saltwarden, Reedseer, Emberkeeper).
- Companions join with fixed classes; no class changes planned.
- Each class has starting Resonance, armor/weapon leanings, and two starting spells.
- Companions appear in the party strip; `1`–`5` selects the active member; reserve members wait on the roster.

## What is *not* in the alpha

- Multiple save slots, save-naming UI, settings screen
- Per-companion spell lists beyond starting spells
- Complex spell interactions / combo spells
- Item crafting beyond remedies, enchanting, durability
- Gamepad, mobile, touch controls

These live in the stage cut lists and can be proposed after Stage 7.
