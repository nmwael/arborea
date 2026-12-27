# Spells & Resonance

Magic in the Vesper Chain is **resonance** — the belief that bells, salt, breath, and true names can be made to answer each other across the Hush. It is not scholarly wizardry. Practitioners are practical people: bell-ringers, tide-readers, wound-binders, kiln-keepers. The tone stays quiet and costly, not flashy.

*Planned for Stage 5 — nothing here is wired into the slice yet.*

## Resource model: Resonance

Each character carries one pool:

- **Resonance (0–100):** spent on spells. Regenerates slowly out of combat, faster when standing still or resting at an inn. Not restored by walking.
- Stronger spells also consume a **reagent** from the pack (for example Saltglass or a poultice).
- Spells carry short **cooldowns** (2–12 s) so the strongest effect can't be spammed.

Resonance shows as a thin second bar in the party strip, visible for the active member and as thin bars for companions.

## Casting in real time

Spells are bound to the active party member's quick slots: **`Q`**, **`E`**, **`R`**. Movement stays on `WASD`/arrows; `F` stays First Aid; `Space` stays Interact.

- Casting starts a short cast bar (0.4–1.5 s). Taking damage interrupts long casts; instant spells do not.
- Targeting defaults to the nearest visible enemy in front of the party, with a highlighted target marker in the viewport. No mouse aiming required.
- A small spell strip appears next to the party strip only for casters, so non-casters keep the current HUD.
- Switching slots with `1`–`5` changes which quick spells `Q`/`E`/`R` trigger.

## Traditions and spells

Five small traditions replace schools. Each has a clear mechanical identity and a cost.

### Signal — bells, sound, light, interruption

| Spell | Cost | Cast | Cooldown | Effect |
| --- | --- | --- | --- | --- |
| `Keen Toll` | 15 Resonance | 1.0 s | 8 s | Reveals nearby secret doors/reagents in the room |
| `Dissonant Clap` | 20 Resonance | instant | 10 s | Interrupts one enemy cast in front |
| `Bellward` | 25 Resonance | 0.5 s | 12 s | Absorbs 20 damage for 8 s (self or ally) |

### Tide — salt, water, weather, evasion

| Spell | Cost | Cast | Cooldown | Effect |
| --- | --- | --- | --- | --- |
| `Brine Veil` | 20 Resonance | instant | 10 s | +25% evasion for 6 s |
| `Tide Step` | 15 Resonance | instant | 4 s | Short dash through shallow water or one clear tile |
| `Salt Draw` | 10 Resonance | 0.8 s | once per room | Pulls one dropped reagent to the pack |

### Marrow — body, wounds, endurance

| Spell | Cost | Cast | Cooldown | Effect |
| --- | --- | --- | --- | --- |
| `Bind Wound` | 25 Resonance | 0.8 s | 6 s | Restores 6 health per second for 5 s |
| `Steady Pulse` | 10 Resonance | instant | 20 s | Restores 25 Resonance over 5 s |
| `Numb` | 15 Resonance + 1 poultice | instant | — | Delays poison/wound effects for 10 s |

### Ember — fire, ash, kiln heat

| Spell | Cost | Cast | Cooldown | Effect |
| --- | --- | --- | --- | --- |
| `Cinder Dart` | 15 Resonance | 0.5 s | 2 s | 12–18 fire damage to nearest visible target |
| `Ash Cloak` | 20 Resonance | instant | 12 s | Smoke for 5 s; enemies lose sight beyond 2 tiles |
| `Kiln Heart` | 30 Resonance | 0.6 s | 18 s | +20% damage for 10 s, then −10% for 5 s |

### Hush — silence, shadow, the dead

Deliberately costly and uncommon, matching the Bonegate/Mournhaven tone.

| Spell | Cost | Cast | Cooldown | Effect |
| --- | --- | --- | --- | --- |
| `Quiet Step` | 15 Resonance | instant | 10 s | Movement noise suppressed for 8 s |
| `Grave Chill` | 20 Resonance | 0.7 s | 8 s | Slows one target for 5 s |
| `Hollow Call` | 35 Resonance + Saltglass | 1.5 s | 25 s | Fears weak enemies in a corridor |

Numbers are first-pass placeholders; the point is a small shared vocabulary with obvious costs and counters.

## Learning and progression

- **No grind-heavy XP.** Characters gain **Keepsakes** (milestone tokens) for clearing an island's main hazard or discovery.
- A Keepsake raises one stat band or unlocks one spell taught by a city trainer: Highmarch archives, Lumenfall night market, Briarwick herb-wife, or island shrines.
- Spells are listed in `src/content/` data and shown in the pack overlay's Spells tab (text list, no animation required).
- Class changes are not planned; new companions join with fixed classes.

## Design note

Spell data (`ClassDef` / `SpellDef`) lives in `src/content/` and is loaded like everything else in Arborea — islands and characters are data, not hardcoded names in TypeScript. See `docs/research/spells-and-classes.md` for the proposed data shape and open questions (auto-cast vs selected-cast, shared vs per-character Resonance pool).
