# The Vesper Chain — companion roster

Forty recruitable companions spread across all ten islands of the archipelago. Each character file lives in a folder named for their home island and gives their lore, a 64×64 portrait brief, starting equipment, starting gold, bond hooks, and recruitment details.

This roster expands the planning draft in [`../../research/recruitable-characters.md`](../../research/recruitable-characters.md). Island context comes from [`../scenarios/`](../scenarios/); class, spell, and equipment rules come from [`../../research/spells-and-classes.md`](../../research/spells-and-classes.md) and [`../../research/weapons-and-armor.md`](../../research/weapons-and-armor.md).

## How to read a character file

Every file follows the same shape:

- **Header table** — id, class, role, island, recruitment site, availability, signature spell, starting spells, starting gold.
- **Lore** — who they are, how the island's central mystery touches them, and what they want.
- **Portrait** — a 64×64 bust brief in the [`sprite-briefs`](../../assets/sprite-briefs.md) convention: backdrop, pose, silhouette, palette tokens, distinguishing features. Portraits are design briefs, not final art; export is a separate scripted step.
- **Starting equipment** — weapon, off-hand, torso, cloak, and pack, using the weapon-family and armor-layer vocabulary from the equipment research.
- **Bonds** — one or two relationship hooks to other companions (ally, rival, kin, tension) that can later drive join/leave votes and first-aid refusals.
- **Recruitment** — the hook, the condition type, and the availability window.

## The five classes

| Class | Role | Resonance | Armor / weapons | Starting spells |
| --- | --- | --- | --- | --- |
| **Wayfarer** | Scout and flexible fighter | 40 | Light clothing; light or one-handed | `Keen Eye`, `Steady Breath` |
| **Bellwright** | Support artificer; signal bells | 60 | Light armor; one-handed, tools | `Keen Toll`, `Dissonant Clap` |
| **Saltwarden** | Defender; holds the line | 25 | Medium/heavy armor; shield, one-handed/heavy | `Bellward`, `Anchor` |
| **Reedseer** | Tide-reader and healer | 80 | Light clothing; staves/reach | `Bind Wound`, `Brine Veil` |
| **Emberkeeper** | Risky damage caster; kiln and ash | 70 | Light armor; one-handed | `Cinder Dart`, `Ash Cloak` |

Class balance across the roster: **8 of each class**. Resonance is the shared casting pool; Ward and Guard are the defense model. Numbers are first-pass placeholders.

## Coin economy

One **coin** buys a simple meal or a night in a common room. Companions bring modest sums when recruited, scaled by island wealth and act:

| Act | Islands | Typical starting coin |
| --- | --- | --- |
| I — The Bell Coast | Saltwatch, Briarwick, Thornhollow, Highmarch | 6–26 |
| II — The Drowned Middle | Emberfall, Stillmere, Lumenfall, Bonegate | 9–28 |
| III — The Quiet Approach | Glassharbor, Mournhaven | 22–30 |

Cutpurses (Lorcan Pike, Pella Sly) carry more than their station suggests; keepers and hermits carry less. Gold is a flavor and early-economy hook, not a power curve.

## Bond legend

Bonds are relationship hooks, not hard-coded story. Each bond is typed:

- **Ally** — trusts and covers the other in a fight; a reason to keep them together.
- **Rival** — competes or distrusts; a reason they may refuse to fight beside each other.
- **Kin** — family or sworn bond; strong loyalty, strong grief.
- **Tension** — an unresolved friction that can block recruitment or split a party.

Bonds can later drive the cohesion dynamic from the genre references: membership votes, dismissal refusals, and first-aid refusals between incompatible companions. No companion is required for the critical path; any five can finish the chain.

## Roster index

| # | Name | Class | Island | Site | When | Gold |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | [Brannoc Tull](saltwatch/brannoc-tull.md) | Wayfarer | Saltwatch | Beacon stumps | Day | 8 |
| 2 | [Edda Vane](saltwatch/edda-vane.md) | Reedseer | Saltwatch | Mirror tide pools | Dusk / night | 6 |
| 3 | [Ospra Kell](saltwatch/ospra-kell.md) | Bellwright | Saltwatch | The lowest bell | Night | 10 |
| 4 | [Dain Harrow](saltwatch/dain-harrow.md) | Saltwarden | Saltwatch | The drowned signal room | Any | 12 |
| 5 | [Maud Wick](briarwick/maud-wick.md) | Reedseer | Briarwick | The Hedge Inn | Day / dusk | 9 |
| 6 | [Corin Brack](briarwick/corin-brack.md) | Wayfarer | Briarwick | The Hedge Inn | Night | 14 |
| 7 | [Tessle Orr](briarwick/tessle-orr.md) | Bellwright | Briarwick | The Wick Green | Day | 16 |
| 8 | [Fenlow](briarwick/fenlow.md) | Emberkeeper | Briarwick | Burnt fence / old hedgerow | Dusk / night | 7 |
| 9 | [Ivo Marrow](thornhollow/ivo-marrow.md) | Wayfarer | Thornhollow | The glasshouse spine | Day | 8 |
| 10 | [Sella Quince](thornhollow/sella-quince.md) | Reedseer | Thornhollow | The old growing beds | Day | 7 |
| 11 | [Rook Tallow](thornhollow/rook-tallow.md) | Emberkeeper | Thornhollow | Briar maze | Dusk / night | 11 |
| 12 | [Holloway](thornhollow/holloway.md) | Saltwarden | Thornhollow | The sunken still | Any | 13 |
| 13 | [Vera Stell](highmarch/vera-stell.md) | Saltwarden | Highmarch | The Lantern Rest | Night | 22 |
| 14 | [Bram Coalfoot](highmarch/bram-coalfoot.md) | Bellwright | Highmarch | The Boar and Bell | Night | 18 |
| 15 | [Jessa Ironhand](highmarch/jessa-ironhand.md) | Emberkeeper | Highmarch | Foundry Terrace | Day | 20 |
| 16 | [Lorcan Pike](highmarch/lorcan-pike.md) | Wayfarer | Highmarch | The Three Gates | Dusk / night | 26 |
| 17 | [Archivist Noll](highmarch/archivist-noll.md) | Reedseer | Highmarch | The Ledger Hall stacks | Day | 12 |
| 18 | [Kesh Varn](emberfall/kesh-varn.md) | Wayfarer | Emberfall | The glass stair | Day | 15 |
| 19 | [Orla Cinder](emberfall/orla-cinder.md) | Emberkeeper | Emberfall | Cooling chains | Any | 17 |
| 20 | [Holt Ashby](emberfall/holt-ashby.md) | Saltwarden | Emberfall | Ash fields near the open forge | Dusk / night | 19 |
| 21 | [The Unhammered](emberfall/the-unhammered.md) | Bellwright | Emberfall | The open forge | Night | 9 |
| 22 | [Nerissa Vale](stillmere/nerissa-vale.md) | Reedseer | Stillmere | The floating nave | Day | 14 |
| 23 | [Tobin Marsh](stillmere/tobin-marsh.md) | Wayfarer | Stillmere | Late reflection pool | Any | 13 |
| 24 | [Brother Calden](stillmere/brother-calden.md) | Bellwright | Stillmere | Altar stair | Any | 16 |
| 25 | [Mira Latewater](stillmere/mira-latewater.md) | Saltwarden | Stillmere | Late reflection pool | Night | 18 |
| 26 | [Dario Voss](lumenfall/dario-voss.md) | Emberkeeper | Lumenfall | The Drifting Oar | Day | 21 |
| 27 | [Pella Sly](lumenfall/pella-sly.md) | Wayfarer | Lumenfall | The Candle Court | Night | 28 |
| 28 | [Master Quill](lumenfall/master-quill.md) | Bellwright | Lumenfall | Glass Bridge Row | Day | 24 |
| 29 | [Isolde Fen](lumenfall/isolde-fen.md) | Reedseer | Lumenfall | Lantern Market | Night | 19 |
| 30 | [Garrick Dune](lumenfall/garrick-dune.md) | Saltwarden | Lumenfall | Slow Canal undercroft | Any | 17 |
| 31 | [Ysolde Sarn](bonegate/ysolde-sarn.md) | Wayfarer | Bonegate | Surname terraces | Day | 15 |
| 32 | [Anselm Crowe](bonegate/anselm-crowe.md) | Reedseer | Bonegate | Wind-cut gates | Any | 16 |
| 33 | [Rill](bonegate/rill.md) | Bellwright | Bonegate | Wind-cut gates | Night | 14 |
| 34 | [Voss Gravewarden](bonegate/voss-gravewarden.md) | Saltwarden | Bonegate | The empty ossuary | Any | 20 |
| 35 | [Juniper Sable](glassharbor/juniper-sable.md) | Emberkeeper | Glassharbor | Suspended hulls | Day | 24 |
| 36 | [Lucien Marr](glassharbor/lucien-marr.md) | Bellwright | Glassharbor | Fused quay | Night | 22 |
| 37 | [Maren Thea](glassharbor/maren-thea.md) | Emberkeeper | Glassharbor | The customs house | Day | 26 |
| 38 | [Cael Oss](mournhaven/cael-oss.md) | Saltwarden | Mournhaven | Basalt ring | Any | 28 |
| 39 | [Sister Morrow](mournhaven/sister-morrow.md) | Reedseer | Mournhaven | Windowless keep threshold | Any | 25 |
| 40 | [Nadia Vey](mournhaven/nadia-vey.md) | Emberkeeper | Mournhaven | Windowless keep hearth | Night | 30 |

## Recruitment sites by island

| Island | Outdoor | Inn | Dungeon / interior | Total |
| --- | --- | --- | --- | --- |
| Saltwatch | 3 | — | 1 | 4 |
| Briarwick | 2 | 2 | — | 4 |
| Thornhollow | 3 | — | 1 | 4 |
| Highmarch | 2 | 2 | 1 | 5 |
| Emberfall | 3 | — | 1 | 4 |
| Stillmere | 3 | — | 1 | 4 |
| Lumenfall | 2 | 2 | 1 | 5 |
| Bonegate | 3 | — | 1 | 4 |
| Glassharbor | 2 | — | 1 | 3 |
| Mournhaven | 1 | — | 2 | 3 |
| **Total** | **24** | **6** | **10** | **40** |

## Open questions

Carried forward from the roster research:

- Do companions auto-act in combat, or only when selected with `1`–`5`?
- Do reserve companions train or heal while benched, or stay at their home site?
- Does any recruit leave after a personal errand? (Current recommendation: no departures for the alpha.)
- Shared party level with small per-class stat differences, or per-island level bands?