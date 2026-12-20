# Recruitable characters research

Status: planning draft — none of these characters are implemented in the slice yet. Date: 2026-12-20. Scope: a 40-person recruitable roster for The Vesper Chain, spread across all ten islands, with most islands built as outdoor maps and only small inn interiors and dungeon pockets.

## Goals

- **40 unique companions**, 8 of each class from [`spells-and-classes.md`](spells-and-classes.md): Wayfarer, Bellwright, Saltwarden, Reedseer, Emberkeeper.
- **Mixed recruitment sites:** 6 in inns, 24 outdoors on island maps, 10 in dungeons or interior pockets.
- **Every island represented:** 3–5 recruits per island, scaled to the island's role in the three-act progression.
- **Outdoor-first islands:** every island's main explorable layer is outdoors. Cities are outdoor street/ward maps with enterable inns and shops; dungeons are short, single-purpose pockets attached to an outdoor landmark.
- **No missable recruits:** inn and outdoor recruits stay available at their site; dungeon recruits can be revisited. No recruit is locked out by a one-time event.
- **Original names, places, and voices** consistent with the dark, restrained Vesper Chain tone. No Ishar 2 names, story, or text.

## Outdoor-first island layout

The primary exploration surface is always outside. Inns are small interior rooms entered from the city street; dungeon pockets are attached to a landmark named in `src/content/lore/islands.ts`.

| Island | Primary outdoor layer | Inn interiors | Dungeon / interior pockets | Recruits |
| --- | --- | --- | --- | --- |
| Saltwatch | Beacon stumps, mirror tide pools, open rock shelves | — | The drowned signal room | 3 outdoor · 1 dungeon |
| Briarwick | Wick Green, Forager's Ditch, old hedgerow, burnt fence | The Hedge Inn | — | 2 outdoor · 2 inn |
| Thornhollow | Glasshouse spine, old growing beds, briar maze | — | The sunken still | 3 outdoor · 1 dungeon |
| Highmarch | Three Gates, staircase lanes, Foundry Terrace | The Lantern Rest, The Boar and Bell | The Ledger Hall stacks | 2 outdoor · 2 inn · 1 interior |
| Emberfall | Glass stair, cooling chains, ash fields | — | The open forge | 3 outdoor · 1 dungeon |
| Stillmere | Floating nave, Late reflection pool, cloister edge | — | Altar stair | 3 outdoor · 1 dungeon |
| Lumenfall | Glass Bridge Row, Lantern Market, Slow Canal quay | The Drifting Oar, The Candle Court | Slow Canal undercroft | 2 outdoor · 2 inn · 1 interior |
| Bonegate | Surname terraces, wind-cut gates, ridge paths | — | The empty ossuary | 3 outdoor · 1 dungeon |
| Glassharbor | Fused quay, suspended hulls, drained harbour floor | — | The customs house | 2 outdoor · 1 interior |
| Mournhaven | Basalt ring, folded horizon path | — | Windowless keep threshold and hearth | 1 outdoor · 2 dungeon |

Totals: **24 outdoor, 6 inn, 10 dungeon/interior** recruits. Six of ten islands have no inn at all and are entirely outdoor plus one landmark pocket.

### Day/night and weather

- Outdoor recruits follow the existing day/night moods. Dusk/night recruits appear only when the island is dark, which gives the watch system a recruitment use.
- A few outdoor hooks use an island hazard rather than combat: vent bursts on Emberfall, closing vines on Thornhollow, late reflections on Stillmere, sealed gates on Bonegate, and the folding horizon on Mournhaven.
- Inn recruits are found inside; the Hedge Inn locks its yard at night but the common room stays open, so Corin Brack can still be met there.

## Recruitment rules

- The party keeps **5 active slots** (`1`–`5`, already in the HUD). Everyone else waits on a **reserve roster** in the pack/party overlay, and dismissed companions return to their home inn or the nearest known camp.
- Every companion has a fixed class, a short role line, a home site, an availability window, a recruitment hook, a signature spell, and one voice line.
- Hooks reuse verbs the slice already has or will have: talk/interact, give a reagent, show a discovery, share a meal or ale, free someone from a sealed room, or survive a hazard.
- No companion is required for the critical path; any five can finish the chain. Each island's roster includes at least one Wayfarer or Saltwarden and one caster or healer so a player can rebuild a balanced party after losses.
- Recruited companions appear in the party strip with name, class, and role glyph. The active character's quick spells follow `Q`/`E`/`R` from the spells research.

## Class balance

| Class | Count | Island spread |
| --- | --- | --- |
| Wayfarer | 8 | Saltwatch, Briarwick, Thornhollow, Highmarch, Emberfall, Stillmere, Lumenfall, Bonegate |
| Bellwright | 8 | Saltwatch, Briarwick, Highmarch, Emberfall, Stillmere, Lumenfall, Bonegate, Glassharbor |
| Saltwarden | 8 | Saltwatch, Thornhollow, Highmarch, Emberfall, Stillmere, Lumenfall, Bonegate, Mournhaven |
| Reedseer | 8 | Saltwatch, Briarwick, Thornhollow, Highmarch, Stillmere, Lumenfall, Bonegate, Mournhaven |
| Emberkeeper | 8 | Briarwick, Thornhollow, Highmarch, Emberfall, Lumenfall, Glassharbor (2), Mournhaven |

## Roster summary

| # | Name | Class | Island | Site | Location | When |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Brannoc Tull | Wayfarer | Saltwatch | Outdoor | Beacon stumps | Day |
| 2 | Edda Vane | Reedseer | Saltwatch | Outdoor | Mirror tide pools | Dusk / night |
| 3 | Ospra Kell | Bellwright | Saltwatch | Outdoor | The lowest bell | Night |
| 4 | Dain Harrow | Saltwarden | Saltwatch | Dungeon | The drowned signal room | Any |
| 5 | Maud Wick | Reedseer | Briarwick | Inn | The Hedge Inn | Day / dusk |
| 6 | Corin Brack | Wayfarer | Briarwick | Inn | The Hedge Inn | Night |
| 7 | Tessle Orr | Bellwright | Briarwick | Outdoor | The Wick Green | Day |
| 8 | Fenlow | Emberkeeper | Briarwick | Outdoor | Burnt fence / old hedgerow | Dusk / night |
| 9 | Ivo Marrow | Wayfarer | Thornhollow | Outdoor | The glasshouse spine | Day |
| 10 | Sella Quince | Reedseer | Thornhollow | Outdoor | The old growing beds | Day |
| 11 | Rook Tallow | Emberkeeper | Thornhollow | Outdoor | Briar maze | Dusk / night |
| 12 | Holloway | Saltwarden | Thornhollow | Dungeon | The sunken still | Any |
| 13 | Vera Stell | Saltwarden | Highmarch | Inn | The Lantern Rest | Night |
| 14 | Bram Coalfoot | Bellwright | Highmarch | Inn | The Boar and Bell | Night |
| 15 | Jessa Ironhand | Emberkeeper | Highmarch | Outdoor | Foundry Terrace | Day |
| 16 | Lorcan Pike | Wayfarer | Highmarch | Outdoor | The Three Gates | Dusk / night |
| 17 | Archivist Noll | Reedseer | Highmarch | Interior | The Ledger Hall stacks | Day |
| 18 | Kesh Varn | Wayfarer | Emberfall | Outdoor | The glass stair | Day |
| 19 | Orla Cinder | Emberkeeper | Emberfall | Outdoor | Cooling chains | Any |
| 20 | Holt Ashby | Saltwarden | Emberfall | Outdoor | Ash fields near the open forge | Dusk / night |
| 21 | The Unhammered | Bellwright | Emberfall | Dungeon | The open forge | Night |
| 22 | Nerissa Vale | Reedseer | Stillmere | Outdoor | The floating nave | Day |
| 23 | Tobin Marsh | Wayfarer | Stillmere | Outdoor | Late reflection pool | Any |
| 24 | Brother Calden | Bellwright | Stillmere | Dungeon | Altar stair | Any |
| 25 | Mira Latewater | Saltwarden | Stillmere | Outdoor | Late reflection pool | Night |
| 26 | Dario Voss | Emberkeeper | Lumenfall | Inn | The Drifting Oar | Day |
| 27 | Pella Sly | Wayfarer | Lumenfall | Inn | The Candle Court | Night |
| 28 | Master Quill | Bellwright | Lumenfall | Outdoor | Glass Bridge Row | Day |
| 29 | Isolde Fen | Reedseer | Lumenfall | Outdoor | Lantern Market | Night |
| 30 | Garrick Dune | Saltwarden | Lumenfall | Dungeon | Slow Canal undercroft | Any |
| 31 | Ysolde Sarn | Wayfarer | Bonegate | Outdoor | Surname terraces | Day |
| 32 | Anselm Crowe | Reedseer | Bonegate | Outdoor | Wind-cut gates | Any |
| 33 | Rill | Bellwright | Bonegate | Outdoor | Wind-cut gates | Night |
| 34 | Voss Gravewarden | Saltwarden | Bonegate | Dungeon | The empty ossuary | Any |
| 35 | Juniper Sable | Emberkeeper | Glassharbor | Outdoor | Suspended hulls | Day |
| 36 | Lucien Marr | Bellwright | Glassharbor | Outdoor | Fused quay | Night |
| 37 | Maren Thea | Emberkeeper | Glassharbor | Interior | The customs house | Day |
| 38 | Cael Oss | Saltwarden | Mournhaven | Outdoor | Basalt ring | Any |
| 39 | Sister Morrow | Reedseer | Mournhaven | Dungeon | Windowless keep threshold | Any |
| 40 | Nadia Vey | Emberkeeper | Mournhaven | Dungeon | Windowless keep hearth | Night |

## Detailed roster by island

Each entry lists class and role, site and availability, the recruitment hook, signature spell (from the traditions in [`spells-and-classes.md`](spells-and-classes.md)), and a sample voice line.

### Saltwatch — the bell coast

**1. Brannoc Tull** — Wayfarer, tide-gauge keeper. Outdoor, beacon stumps, day.
Hook: show him the Saltglass shard and he asks to walk the gauges with you.
Signature spell: `Keen Eye`. Quote: "The tide says inland. I stopped arguing with it years ago."

**2. Edda Vane** — Reedseer, bell infirmarian. Outdoor, mirror tide pools, dusk or night.
Hook: help her carry a wounded gull back to the pools, or bring a Duskbell.
Signature spell: `Bind Wound`. Quote: "Hold still. The sea can wait for one more stitch."

**3. Ospra Kell** — Bellwright, stump listener. Outdoor, the lowest bell, night.
Hook: once you hold the Saltwatch map fragment, she wants to hear the lowest bell answer.
Signature spell: `Keen Toll`. Quote: "They ring from towers that fell. That's not a trick — that's a message."

**4. Dain Harrow** — Saltwarden, drowned-room watchman. Dungeon, the drowned signal room, any time.
Hook: free him from the jammed signal room door.
Signature spell: `Anchor`. Quote: "Twenty years I kept this door. It can keep itself now."

### Briarwick — the hedge market

**5. Maud Wick** — Reedseer, hedge-wife's apprentice. Inn, The Hedge Inn, day or dusk.
Hook: share a meal with her, or bring a Mooncap mushroom.
Signature spell: `Bind Wound`. Quote: "Eat first. The brambles can hear an empty stomach."

**6. Corin Brack** — Wayfarer, ditch runner. Inn, The Hedge Inn, night.
Hook: buy him a bed for the night, or show him the buyer's tally from the Wick.
Signature spell: `Quiet Step`. Quote: "I know every gap in the hedge. Most of them only open once."

**7. Tessle Orr** — Bellwright, Wick scale caller. Outdoor, The Wick Green, day.
Hook: return the scale weight she lost in Forager's Ditch.
Signature spell: `Dissonant Clap`. Quote: "Market opens at the third bell. The fourth bell is when things go missing."

**8. Fenlow** — Emberkeeper, burnt-fence charcoal burner. Outdoor, the burnt fence and old hedgerow, dusk or night.
Hook: bring an Ashbark strip so he can bank his fire.
Signature spell: `Cinder Dart`. Quote: "Fire's not angry. It's just honest about what it wants."

### Thornhollow — the overgrown glasshouse

**9. Ivo Marrow** — Wayfarer, glasshouse runner. Outdoor, the glasshouse spine, day.
Hook: show him the copper seeding needle so he trusts you know the route.
Signature spell: `Keen Eye`. Quote: "The roof fell in and the garden won. I just walk where it lets me."

**10. Sella Quince** — Reedseer, growing-bed tender. Outdoor, the old growing beds, day.
Hook: help her clear one choked growing bed.
Signature spell: `Bind Wound`. Quote: "These beds still breathe warm. I take that as a promise."

**11. Rook Tallow** — Emberkeeper, resin distiller. Outdoor, the briar maze, dusk or night.
Hook: bring him Briar resin without letting the closing vines catch you.
Signature spell: `Ash Cloak`. Quote: "Resin burns clean if you respect it. Most people don't."

**12. Holloway** — Saltwarden, still-house doorkeeper. Dungeon, the sunken still, any time.
Hook: open the still seal with the seeding needle.
Signature spell: `Bellward`. Quote: "I kept the still sealed. Sealed things should stay sealed — unless you're here to open it right."

### Highmarch — the terrace city

**13. Vera Stell** — Saltwarden, gatewatch captain. Inn, The Lantern Rest, night.
Hook: show her the Saltwatch map fragment; she wants to know what walks out the gate.
Signature spell: `Bellward`. Quote: "Three walls, one gate. I've watched that gate long enough to know what walks out."

**14. Bram Coalfoot** — Bellwright, foundry bell-founder. Inn, The Boar and Bell, night.
Hook: share a rumor and promise him the open forge on Emberfall.
Signature spell: `Keen Toll`. Quote: "I cast bells for a city that stopped listening. I'd like to hear one answer."

**15. Jessa Ironhand** — Emberkeeper, foundry kiln-keeper. Outdoor, Foundry Terrace, day.
Hook: bring Red iron filings.
Signature spell: `Kiln Heart`. Quote: "Kiln's been cold since the council took the coal. Give me a reason to relight it."

**16. Lorcan Pike** — Wayfarer, staircase cutpurse. Outdoor, The Three Gates, dusk or night.
Hook: catch his hand in your pack and let him go.
Signature spell: `Quiet Step`. Quote: "You saw my hand before it moved. That's a first."

**17. Archivist Noll** — Reedseer, Ledger Hall mender. Interior, the Ledger Hall stacks, day.
Hook: show the guild-seal discovery, then help sort a shelf of sealed records.
Signature spell: `Steady Pulse`. Quote: "The Ledger remembers every debt. I only mend what the ink tore."

### Emberfall — the warm mountain

**18. Kesh Varn** — Wayfarer, glass-stair guide. Outdoor, the glass stair, day.
Hook: wait out a vent burst with her instead of running.
Signature spell: `Tide Step`. Quote: "Count three breaths between bursts. Run on the fourth, not before."

**19. Orla Cinder** — Emberkeeper, vent watcher. Outdoor, the cooling chains, any time.
Hook: bring Cinder salt.
Signature spell: `Cinder Dart`. Quote: "The mountain keeps its own heartbeat. I've learned to keep mine slower."

**20. Holt Ashby** — Saltwarden, forge-ash smelter. Outdoor, the ash fields near the open forge, dusk or night.
Hook: show him a cooled slag tile.
Signature spell: `Anchor`. Quote: "I've pulled better steel out of ash than the city ever pulled from ore."

**21. The Unhammered** — Bellwright, forge-haunt. Dungeon, the open forge, night.
Hook: take up a hammer beside them and finish one strike.
Signature spell: `Dissonant Clap`. Quote: "The hammer starts without me. I stay to make sure it remembers who it belonged to."

### Stillmere — the drowned cloister

**22. Nerissa Vale** — Reedseer, nave candle-keeper. Outdoor, the floating nave, day.
Hook: bring Drowned ink.
Signature spell: `Brine Veil`. Quote: "The candles burn under the water. I stopped asking how, and started asking why."

**23. Tobin Marsh** — Wayfarer, pew-raft poler. Outdoor, Late reflection pool, any time.
Hook: keep your eyes off the water while he poles you across.
Signature spell: `Tide Step`. Quote: "Don't stare at the water. It'll step out and take your place."

**24. Brother Calden** — Bellwright, submerged bell-ringer. Dungeon, Altar stair, any time.
Hook: learn the wet psalm discovery and ring the right bell with him.
Signature spell: `Keen Toll`. Quote: "Three doors, three answers. I only know which one to ring for."

**25. Mira Latewater** — Saltwarden, reflection warden. Outdoor, Late reflection pool, night.
Hook: survive the reflection hazard without letting it step out of the water.
Signature spell: `Bellward`. Quote: "The water wears my face better than I do. One of us has to leave."

### Lumenfall — the canal city

**26. Dario Voss** — Emberkeeper, glass-bridge lamplighter. Inn, The Drifting Oar, day.
Hook: hire a boat or share a meal with him.
Signature spell: `Ash Cloak`. Quote: "I light lamps the canals haven't reflected yet. Someone has to be early."

**27. Pella Sly** — Wayfarer, night-market cutpurse. Inn, The Candle Court, night.
Hook: show her the canal token; she wants to see the glasswright store.
Signature spell: `Quiet Step`. Quote: "You're looking for the night market. It's already looking at you."

**28. Master Quill** — Bellwright, Glass Wick lens grinder. Outdoor, Glass Bridge Row, day.
Hook: bring Prism sand.
Signature spell: `Keen Toll`. Quote: "Every lens bends the truth a little. Mine are honest about it."

**29. Isolde Fen** — Reedseer, canal apothecary. Outdoor, Lantern Market, night.
Hook: bring Glowmoss or a poultice.
Signature spell: `Bind Wound`. Quote: "Night market sells cures and curses on the same table. Check the label."

**30. Garrick Dune** — Saltwarden, Slow Canal bargeman. Dungeon, Slow Canal undercroft, any time.
Hook: help him pole a barge past a reflected hazard.
Signature spell: `Anchor`. Quote: "The canal carries cargo where streets fail. It also carries things that don't pay freight."

### Bonegate — the surname necropolis

**31. Ysolde Sarn** — Wayfarer, dust-reader. Outdoor, the surname terraces, day.
Hook: show her a map fragment and read a dust pile together.
Signature spell: `Keen Eye`. Quote: "The wind sorts the dust into names. I just read the piles before it changes its mind."

**32. Anselm Crowe** — Reedseer, gate-ward priest. Outdoor, the wind-cut gates, any time.
Hook: bring Bone chalk.
Signature spell: `Bind Wound`. Quote: "Every gate here is someone's last name. Walk gently."

**33. Rill** — Bellwright, frost-gate listener. Outdoor, the wind-cut gates, night.
Hook: hear a gate breathe frost and stay to listen with her.
Signature spell: `Keen Toll`. Quote: "At night the gates breathe frost and the names change. I keep a list of what they used to be."

**34. Voss Gravewarden** — Saltwarden, ossuary keeper. Dungeon, the empty ossuary, any time.
Hook: help close a gate that sealed behind you.
Signature spell: `Bellward`. Quote: "The ossuary is empty. That's not the same as safe."

### Glassharbor — the dead port

**35. Juniper Sable** — Emberkeeper, suspended-hull cutter. Outdoor, the suspended hulls, day.
Hook: bring a Quay pearl.
Signature spell: `Cinder Dart`. Quote: "The ships hang above the quay. I've climbed three of them. None had a bottom."

**36. Lucien Marr** — Bellwright, quay lantern-warden. Outdoor, the fused quay, night.
Hook: show him the customs-house ledger discovery.
Signature spell: `Keen Toll`. Quote: "The lanterns point to the sea gate. I follow them so others don't have to."

**37. Maren Thea** — Emberkeeper, customs-house glassblower. Interior, the customs house, day.
Hook: show her a route ledger page.
Signature spell: `Kiln Heart`. Quote: "I weigh cargo nobody brings. The weights are always right."

### Mournhaven — the windowless keep

**38. Cael Oss** — Saltwarden, ring-walker. Outdoor, the basalt ring, any time.
Hook: cross the ring without letting the horizon fold around the party.
Signature spell: `Anchor`. Quote: "The horizon folds closer each time you cross the ring. I know the shortest way back."

**39. Sister Morrow** — Reedseer, keep threshold healer. Dungeon, the windowless keep threshold, any time.
Hook: bring Night iron.
Signature spell: `Bind Wound`. Quote: "The keep has no windows. I tend the ones who still came to its door."

**40. Nadia Vey** — Emberkeeper, last hearth-keeper. Dungeon, the windowless keep hearth, night.
Hook: keep watch at the hearth with her until the keep's light settles.
Signature spell: `Kiln Heart`. Quote: "The keep has no windows, but it has a fire. I keep it so the dark remembers who invited it."

## Proposed data shape

Future file: `src/content/lore/companions.ts`.

```ts
export type CompanionClass =
  | "wayfarer"
  | "bellwright"
  | "saltwarden"
  | "reedseer"
  | "emberkeeper";

export type RecruitSiteKind = "inn" | "outdoor" | "dungeon";

export type RecruitCondition =
  | { kind: "talk" }
  | { kind: "gift"; reagentId: string }
  | { kind: "discovery"; islandId: string }
  | { kind: "meal"; innId: string }
  | { kind: "free"; objectId: string }
  | { kind: "hazard"; hazardId: string };

export interface CompanionDef {
  id: string;
  name: string;
  classId: CompanionClass;
  role: string;
  islandId: string;
  site: {
    kind: RecruitSiteKind;
    place: string;
    when: "any" | "day" | "dusk" | "night";
  };
  condition: RecruitCondition;
  hook: string;
  quote: string;
  signatureSpellId: string;
  startingGear: readonly string[];
}

export interface Roster {
  id: "vesper-chain";
  companions: readonly CompanionDef[];
  maxActive: number; // 5
}
```

Validation tests should assert: 40 unique ids and names, 8 per class, 24 outdoor / 6 inn / 10 dungeon sites, every island id exists in `ISLAND_SCENES` or `CITY_ISLANDS`, every inn id exists in `CITY_ISLANDS`, and every signature spell id exists in the spell table.

## Implementation order and open questions

1. Add `companions.ts` and unit tests for the roster invariants above; keep the data pure.
2. Add reserve roster and recruitment state to the party model; show reserve members in the pack/party overlay.
3. Build Saltwatch as an outdoor-first map and implement the first four recruits as the vertical slice (two outdoor, one night-only, one dungeon).
4. Add the inn recruitment flow in Briarwick (Maud, Corin) once inns are enterable.
5. Roll out Act I–III islands in map order, adding each island's recruits alongside its outdoor map and landmark pocket.
6. Add companion barks/banter lines and a small journal entry per recruit in the pack overlay.

Open questions: Should companions auto-act in combat or only when selected with `1`–`5`? (Current recommendation: simple role priorities when not selected.) Should reserve companions train or heal while benched? (Recommendation: they rest at inns/camps and stay at their home site.) Should any recruit be temporary or leave after their personal errand? (Recommendation: no departures for the alpha; all 40 stay once recruited.) Should the roster use per-island level bands or a shared party level? (Recommendation: shared party level with small per-class stat differences, so any five can finish.)
