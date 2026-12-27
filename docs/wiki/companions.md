# Companions

Forty original companions can be recruited across the ten islands — eight per class. Press `j` to recruit the next available companion into the first empty party slot.

## Roster by island

Companions are distributed across the islands:

- **Saltwatch** — starting coast companions
- **Thornhollow** — briar and glasshouse dwellers
- **Emberfall** — forge and vent-wardens
- **Stillmere, Bonegate, Glassharbor, Mournhaven** — wild island companions
- **Highmarch, Lumenfall, Briarwick** — city companions (inns, shops, markets)

Six companions are met in inns, twenty-four outdoors, and ten in dungeon or interior pockets.

## Recruitment

Walk up to a companion and press `j`. They join the first empty party slot (slots 1–5), their portrait appears in the party strip, and a confirm/deny audio cue plays. Only slot 1 is active in combat; the rest wait in reserve.

## Classes

Five classes, eight companions each (40 total). Class sets a companion's role, starting Resonance pool, armor and weapon families, and signature spells. Resonance is the shared casting pool; Ward and Guard are the defense model.

### Wayfarer — Scout and flexible fighter

Light clothing; light or one-handed weapons. Resonance 40. Starting spells: `Keen Eye`, `Steady Breath`.

A jack-of-all-trades who moves lightly and sees farther than most. Good in the early game when you need a combatant who can also hold a line or scout ahead without spending much Resonance.

### Bellwright — Support artificer; signal bells

Light armor; one-handed weapons and tools. Resonance 60. Starting spells: `Keen Toll`, `Dissonant Clap`.

A signal-and-sound specialist. Bells and dissonance disrupt enemies and aid allies; the Bellwright is the party's utility and control caster.

### Saltwarden — Defender; holds the line

Medium/heavy armor; shield, one-handed or heavy weapons. Resonance 25. Starting spells: `Bellward`, `Anchor`.

The tank. Low Resonance but high durability; Saltwardens stand in the front rank and keep enemies off the squishier casters.

### Reedseer — Tide-reader and healer

Light clothing; staves or reach weapons. Resonance 80. Starting spells: `Bind Wound`, `Brine Veil`.

The healer. The largest Resonance pool of any class, spent on mending wounds and veiling allies in brine. Essential for longer delves.

### Emberkeeper — Risky damage caster; kiln and ash

Light armor; one-handed weapons. Resonance 70. Starting spells: `Cinder Dart`, `Ash Cloak`.

A glass-cannon caster. High Resonance and heavy damage at the cost of durability; Emberkeepers burn fast and can overreach.

## Class balance

| Class | Count |
| --- | --- |
| Wayfarer | 8 |
| Bellwright | 8 |
| Saltwarden | 8 |
| Reedseer | 8 |
| Emberkeeper | 8 |

Each island's roster includes at least one Wayfarer or Saltwarden and one caster or healer, so you can always rebuild a balanced party after losses. No companion is required for the critical path — any five can finish the chain.

The full roster, with one file per companion covering lore, portrait brief, starting equipment, bonds, and recruitment hook, lives in `docs/lore/characters/` (folders per island) and is indexed in `docs/lore/characters/README.md`.

## Design note

Companions and their portraits are content data. Portraits are generated through the GPU portrait pipeline and stored at `public/portraits/<slug>.png`, resolved in-game through the `PORTRAIT_URLS` map in `src/content/slice.ts`.
