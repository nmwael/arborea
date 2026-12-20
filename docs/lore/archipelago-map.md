# The Vesper Chain — high-level map plan

Status: planning draft. This chart is not wired into the game yet. Island names, arrivals, discoveries, and hazards come from `src/content/lore/islands.ts` and `src/content/lore/cities.ts`; see also [`islands.md`](islands.md).

For the public release plan, see [`../plans/early-alpha-release.md`](../plans/early-alpha-release.md).

![The Vesper Chain high-level map](archipelago-map.svg)

## Design goals

- Keep the archipelago readable as one westward-to-eastward chain with a clear critical path and a few optional shortcuts.
- Alternate wild islands with safe city islands so players can rest, resupply, sell forage, and change equipment.
- Make each island's landmark discovery unlock a route or a gate, so exploration feeds navigation.
- Keep travel and day/night legible on the existing map overlay instead of adding a separate map screen.
- Keep islands **outdoor-first**: every island's primary explorable layer is outdoors. Cities are outdoor street/ward maps with enterable inns and shops; dungeons are short landmark pockets. The recruitable roster spread lives in [`../research/recruitable-characters.md`](../research/recruitable-characters.md).
- Use only original names, places, and imagery.

## Chart overview

Map grid: 12 columns × 8 rows, origin top-left, north up. Coordinates match the planned world-map data.

```
             N
  Highmarch(3,3)        Lumenfall(7,2)      Mournhaven(10,3)
       |                     |                    |
  Thornhollow(2,5)      Stillmere(6,4) -- Bonegate(8,4)
       |                     |                    |
  Saltwatch(1,6) -- Briarwick(2,7)   Emberfall(5,5)   Glassharbor(9,6)
```

Primary chain:
`Saltwatch → Briarwick → Thornhollow → Highmarch → Emberfall → Stillmere → Lumenfall → Bonegate → Glassharbor → Mournhaven`

## Island nodes

| # | Island | Id | Kind | Grid | Role on chart | Arrival line |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Saltwatch | `saltwatch` | wild · start | (1, 6) | Tutorial coast; bell signal room; first map fragment | Bells ring from towers that no longer stand. |
| 2 | Briarwick | `briarwick` | city · small | (2, 7) | First safe harbor; forage, inn, buying shop | The town ends where the brambles begin. |
| 3 | Thornhollow | `thornhollow` | wild | (2, 5) | Alchemy wild; briar maze and resin | The green is thick enough to swallow the path. |
| 4 | Highmarch | `highmarch` | city · large | (3, 3) | Equipment hub; foundries and armories | Three walls, one gate, and a queue that never ends. |
| 5 | Emberfall | `emberfall` | wild | (5, 5) | Forge and ascent; heat hazard | The ground is warm, and the stairs are black glass. |
| 6 | Stillmere | `stillmere` | wild | (6, 4) | Drowned cloister; order-of-doors clue | A flooded cloister rings with bells under water. |
| 7 | Lumenfall | `lumenfall` | city · large | (7, 2) | Night market; glass and night-only shop | The canals reflect lamps that are not lit yet. |
| 8 | Bonegate | `bonegate` | wild | (8, 4) | Necropolis; unnamed gate clue | Every gate on the ridge is carved from someone's last name. |
| 9 | Glassharbor | `glassharbor` | wild | (9, 6) | Dead port; ledger reveals the sea route | Ships hang above the quay, reflected but not present. |
| 10 | Mournhaven | `mournhaven` | finale | (10, 3) | Windowless keep; end of the chain | The sky is stitched shut above a low ring of basalt. |

## Routes

### Primary lanes (always open once both islands are known)

| From | To | Travel beat | Notes |
| --- | --- | --- | --- |
| Saltwatch | Briarwick | Short ferry | Opening move; establishes the world chart and safe town. |
| Briarwick | Thornhollow | Hedge trail | First wild island after town; introduces closing paths at night. |
| Thornhollow | Highmarch | Cliff road | Climb to the terrace city; first large equipment stop. |
| Highmarch | Emberfall | Foundry road | Long descent into ash and heat. |
| Emberfall | Stillmere | Ash stair / flooded passage | Transition from fire to water. |
| Stillmere | Lumenfall | Canal lock | Arrives at the night-market city from below. |
| Lumenfall | Bonegate | Wind road | City-to-necropolis contrast; gates close at dusk. |
| Bonegate | Glassharbor | Cliff stair | Descent to the dead port. |
| Glassharbor | Mournhaven | Sea gate | Final approach via the ledger route. |

### Optional gated lanes

| From | To | Gate / condition | Time | Purpose |
| --- | --- | --- | --- | --- |
| Saltwatch | Thornhollow | Saltwatch discovery: map fragment from the lowest bell | Dusk or night | Risky fog shortcut; skips Briarwick on a replay. |
| Briarwick | Emberfall | Briarwick discovery: buyer's tally | Day | Coast ferry that skips Highmarch and Thornhollow. |
| Stillmere | Bonegate | Stillmere discovery: wet psalm orders the three doors | Any | Shortcut across the middle, skipping Lumenfall. |
| Bonegate | Mournhaven | Bonegate discovery: the unnamed gate stands ajar | Any | Alternate final approach; converges on the keep. |

Both final approaches (`Glassharbor → Mournhaven` and `Bonegate → Mournhaven`) are valid. The keep's threshold holds the final map piece either way.

## Progression in three acts

1. **Act I — The Bell Coast:** Saltwatch, Briarwick, Thornhollow, Highmarch. Learn movement, interaction, pickup, pack, local map, foraging, and first equipment upgrades. End when the party reaches Highmarch and learns the road to the forge.
2. **Act II — The Drowned Middle:** Emberfall, Stillmere, Lumenfall, Bonegate. Introduces heat/water/wind hazards, day/night shop schedules, the order-of-doors clue, and the unnamed gate. End when the party has a route to the coast.
3. **Act III — The Quiet Approach:** Glassharbor and Mournhaven. Recover the ledger route, choose the sea gate or the unnamed gate, and reach the windowless keep.

## Day, night, and travel

- Each primary lane advances one watch: day → dusk → night → dawn.
- Shops follow their existing `openDay` / `openNight` flags. Highmarch shops are day-only; Lumenfall's Night Scale is night-only; Briarwick's Wick & Root is day-only.
- Night raises hazard pressure on wild islands (fog shifts stairs, vines close, gates frost over, reflections step out).
- Optional lanes show their time condition on the chart and are disabled with a clear reason when the condition is not met.
- Resting at an inn advances to the chosen watch and restores party resources in a later combat slice.

## World-map discovery rules

- Start with Saltwatch revealed and all other nodes shown as unnamed blanks or fog marks.
- Visiting an island reveals its node, name, arrival line, and type.
- Finding that island's landmark discovery reveals its incident optional lane and any clue-gated neighbor.
- Sea lanes appear when both endpoint nodes are known, or when a discovery explicitly reveals the lane.
- The chart shows the current island with the existing `.is-player` marker style and never shows undiscovered island details.
- The local room map stays on `M`. Add a chart toggle (`Tab` or a second `M` press) that switches between local map and world chart inside the existing `#map-overlay`.

## Proposed data shape (not yet implemented)

Future file: `src/content/lore/worldMap.ts`.

```ts
export interface WorldNode {
  id: string; // matches IslandScene.id
  name: string;
  kind: "wild" | "city" | "finale";
  col: number; // 0..11
  row: number; // 0..7
  start?: boolean;
}

export interface SeaLane {
  from: string;
  to: string;
  kind: "primary" | "optional";
  gate?: string; // discovery id or flag
  timeOfDay?: "any" | "day" | "night" | "dusk-or-night";
}

export interface WorldMap {
  id: "vesper-chain";
  name: string;
  columns: number;
  rows: number;
  nodes: readonly WorldNode[];
  lanes: readonly SeaLane[];
}
```

Planned helpers: `getWorldNode(id)`, `getLaneBetween(from, to)`, `getVisibleLanes(discoveredNodes, flags)`. Add unit tests for lane validity (every lane references real nodes, no duplicate pairs) before wiring the overlay.

## Implementation order

1. Add `worldMap.ts` and unit tests; keep the chart data pure.
2. Extend `#map-overlay` with a local/world toggle and render nodes and lanes as DOM/SVG.
3. Track discovered islands and lane flags in game state; add `snapshot()` fields for world-map tests.
4. Add Gherkin scenarios for: chart starts with only Saltwatch revealed; visiting Briarwick reveals the hedge trail; discovery reveals the optional lane; current island marker is unique.
5. Only then add travel between islands and encounter hooks.

## Open questions

- Should travel consume supplies or only time?
- Should optional lanes cost coin, a reagent, or just the discovery flag?
- Do city islands also have a small walkable room slice, or a menu-style town screen at first?
- How much of the world chart is revealed by the Saltwatch map fragment versus visiting the island?
