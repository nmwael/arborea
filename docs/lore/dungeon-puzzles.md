# Dungeon puzzles

> *The door does not ask for strength. It asks that you remember the shape of your own patience.*

Original dungeon puzzle designs for Arborea. Each design is self-contained: a location mood, a setup, the mechanics, two progressive hints, an exact solution, and the reward or consequence of solving (or failing) it. No names, places, or text from any other work are used here.

---

## Puzzle 1 — The Hollow Court (tile-grid symbol alignment)

**Id:** `puzzle.hollow-court`

| Field | Value |
| --- | --- |
| Location mood | A sealed antechamber beneath a nameless chapel. Nine stone tiles are set in a 3×3 grid in the floor, each bearing a faded glyph pressed into the stone. At the far wall, a mural shows the same glyphs in a fixed pattern. The air smells of old chalk and wet stone; the only sound is the party's own footfall. |
| Kind | Tile-grid alignment |

### Setup

The exit door is sealed by a silent mechanism. On the far wall, the mural displays the required alignment: four glyphs in a turning cycle — Hollow, Mark, Seal, Sigil — arranged in a 3×3 pattern. Each floor tile shows one faded glyph and turns underfoot. Nothing happens until every tile matches the mural exactly; the door has no handle, no keyhole, and no lock visible from this side.

### Rules / mechanics

- The four glyphs form a fixed cycle: **Hollow → Mark → Seal → Sigil → Hollow**.
- Stepping on a tile advances that tile **and its orthogonally adjacent tiles** (above, below, left, right) by one step in the cycle. Diagonal neighbours are unaffected.
- Stepping on the same tile repeatedly accumulates; each press is another step in the cycle for the tile and its neighbours.
- Tiles do not reset on their own. The party may step off the grid and return; the glyphs remain where they were left.
- The door opens only when the 3×3 floor matches the mural exactly, all nine tiles at once.

Initial state of the grid (reading order, left to right, top to bottom):

| | | |
|---|---|---|
| Mark | Seal | Hollow |
| Hollow | Mark | Seal |
| Seal | Hollow | Mark |

Required mural pattern:

| | | |
|---|---|---|
| Seal | Hollow | Mark |
| Mark | Seal | Hollow |
| Hollow | Mark | Seal |

Tiles are numbered 1–9 in reading order (1 top-left, 9 bottom-right).

### Hints

**Hint 1 (gentle):** A single press changes five tiles at most — the tile underfoot and its neighbours — so pressing every tile once will not solve it. Corners are changed by three tiles (themselves plus two neighbours); the centre is changed by five.

**Hint 2 (direct):** Some tiles must be pressed three times. Three presses of a tile advance it and its neighbours by three steps — the same as stepping back one step in the cycle. Work the corners first, then finish with the centre.

### Exact solution

Step on the tiles in this exact order (1–9, reading order):

**1, 2, 3, 3, 3, 4, 4, 4, 5, 6, 8, 8, 8, 9**

That is: tile 1 once, tile 2 once, tile 3 three times, tile 4 three times, tile 5 once, tile 6 once, tile 8 three times, tile 9 once. After the fourteenth step the floor matches the mural and the door opens soundlessly.

### Reward / consequence

- **Reward:** The antechamber door opens onto a short stair down. On a plinth beside the stair lies a single unmarked vial of clear liquid and a scrap of vellum with no writing — the reward is passage, not treasure.
- **Consequence:** If the party forces the door or leaves the grid mismatched, the seals engage and the chamber fills with cold black water to waist depth over one watch. The water is harmless but foul; the party must wait for it to drain or backtrack through the water, losing time and any dry rations carried low in the pack.

---

## Puzzle 2 — The Weighing Gate (pressure-plate / weighted-plate door)

**Id:** `puzzle.weighing-gate`

| Field | Value |
| --- | --- |
| Location mood | A sally-port gatehouse of iron and black stone. A heavy portcullis blocks the exit. In the floor are five pressure plates of different sizes and kinds, set before the door like an offering. The chamber is dim, unguarded, and very still. |
| Kind | Weighted simultaneous pressure plates |

### Setup

The portcullis rises only when all five plates are depressed **at the same instant**, and each plate demands a different kind of weight. The plates reset the moment weight shifts: if a bearer steps off, a barrel tips, or an object is removed, every plate releases and the portcullis drops with a groan. The party enters with four members and may carry what they brought; two empty water barrels stand in the chamber, and a heavy iron chest (too heavy to lift, draggable) sits against the far wall.

### Rules / mechanics

| Plate | Size / kind | Required weight |
| --- | --- | --- |
| A | Small, foot-wide | One bearer standing still |
| B | Medium, two paces across | Two bearers standing still (simultaneously) |
| C | Large, dais-sized | The iron chest, dragged fully onto the plate |
| D | Basin plate, stone-rimmed | One water barrel, filled to the brim |
| E | Basin plate, stone-rimmed | One water barrel, filled to the brim |

- All five plates must be depressed simultaneously. There is no lever; the plates themselves are the lock.
- Plates register only steady weight. A bearer stepping on and off, or a barrel sloshing below the brim, does not hold.
- The iron chest counts for plate C only while it rests fully on it; dragging it off releases C.
- Water barrels can be filled at a stagnant pool in the chamber; a filled barrel is heavy enough to hold a basin plate down. A barrel carried onto a plate and set down holds it until moved.
- Party members are bearers; four exist. Plate A takes one, plate B takes two — that is three bearers, leaving one bearer free. Plates C, D, E are held by objects.
- If weight shifts on any plate, all five reset and the portcullis drops. The mechanism has no memory of previous attempts.

### Hints

**Hint 1 (gentle):** The bearers alone cannot hold all five plates: three bearers cover plates A and B, but plates C, D, and E need objects, not people. Everything needed is already in the room.

**Hint 2 (direct):** Two bearers stand together on plate B; the third stands on plate A. Drag the iron chest onto plate C. Fill both barrels at the pool and set one each on plates D and E. All five must be weighted within moments of each other, because the plates have no patience for delay.

### Exact solution

1. Fill both water barrels at the pool to the brim.
2. Two party members step onto plate B together and stand still.
3. The third party member steps onto plate A and stands still.
4. Drag the iron chest fully onto plate C.
5. Set one filled barrel on plate D and the other on plate E, with the fourth party member placing the last barrel while the others already hold their weight.
6. With all five plates depressed simultaneously, the portcullis rises. The party passes before anyone shifts weight.

### Reward / consequence

- **Reward:** The portcullis rises and the gatehouse opens onto the road beyond. Beneath plate C, under the iron chest, the party finds a rusted strongbox key taped to the stone — a small, unremarkable key to a lock they have not yet seen.
- **Consequence:** If any plate releases before all five are held, the portcullis drops and the seals re-engage. The chamber's vents open and a thin, cold mist fills the room for one watch, obscuring sight and chilling the party; they must either reset the puzzle or wait out the mist.

---

## Puzzle 3 — The Silvered Pair (mirrored chamber)

**Id:** `puzzle.silvered-pair`

| Field | Value |
| --- | --- |
| Location mood | Two identical rooms, East and West, divided by a wall of silvered glass from floor to ceiling. Each room contains a lever by its exit portcullis, a pressure tile before the mirror, and an empty stone pedestal. An iron key lies on the floor of the East room. The reflections show the rooms correctly — except, sometimes, for what stands directly behind the viewer. |
| Kind | Mirrored opposition across two chambers |

### Setup

The party must pass from the entrance side to a vault beyond both rooms. Each room's exit is a portcullis controlled from the *other* room: nothing in a room opens its own door. The silvered wall mirrors actions between the rooms, but not as a simple copy — some effects are mirrored (duplicated), others are opposite (reversed). The party must coordinate across both sides at once; a lone solver cannot succeed.

### Rules / mechanics

- **Levers (opposite effect):** Pulling the lever in one room raises that room's exit portcullis and simultaneously lowers the opposite room's exit portcullis. Levers are spring-loaded and return unless held down; both levers must be pulled at the same instant to keep both exits open. If pulled in sequence, the second pull closes the first door.
- **Pressure tiles (mirrored hold):** Stepping on the tile in one room holds the opposite room's exit open for as long as weight remains on the tile. Stepping off releases it. The tile in a room never affects its own room's door.
- **Pedestals (mirrored duplication):** Placing the iron key on one pedestal makes an identical key appear on the opposite pedestal. Removing the key from either pedestal removes both. The two keys exist together only while both pedestals hold them.
- **The vault lock:** Beyond both exits is a double lock requiring two keys turned at the same instant — one key inserted on each side of the door. A single key turns nothing.
- The party may split freely between rooms, but the mirror wall blocks line of sight and passage between rooms except through the exits.

### Hints

**Hint 1 (gentle):** No one room can open both exits. The East room's door is opened from the West, and the West room's door from the East. The party must divide and act together.

**Hint 2 (direct):** Use the pedestal first: place the East room's key on the East pedestal so a twin appears on the West pedestal. Then each side holds its own exit open from the other side — a member on the West tile holds the East door, a member on the East tile holds the West door — and both levers are pulled at the same instant.

### Exact solution

1. Split the party: two members in the East room, two in the West room.
2. In the East room, one member places the iron key on the East pedestal. An identical key appears on the West pedestal.
3. East room: one member stands on the East pressure tile (this holds the West room's exit open).
4. West room: one member takes the mirrored key from the West pedestal and stands on the West pressure tile (this holds the East room's exit open).
5. Both levers are pulled at the same instant, one member in each room. Both portcullises rise and stay open.
6. Both pairs carry their keys to the vault's double lock and turn them together. The vault opens.

If the levers are pulled in sequence instead of together, the second pull closes the first door and strands half the party on the wrong side; the puzzle resets only when all weights are removed and both doors are down again. If either key is lifted from its pedestal before both keys are in the double lock, its twin vanishes and the East room's key must be replaced to start again.

### Reward / consequence

- **Reward:** The vault beyond the silvered pair opens. Inside: a single lantern filled with a flame that does not consume oil, and a map case with a route sketch of the next island — supplied without explanation, as all rewards here are.
- **Consequence:** A failed coordination leaves the party split between the rooms with both portcullises down. The silvered glass reflects the rooms correctly until someone turns their back; then the reflection shows the room still occupied. The chamber locks until the weights are removed, both levers reset, and the puzzle is attempted again — or until the party retreats and finds another way.

---

## Design notes

- All three puzzles are solvable with party members and objects the party already carries or finds in the room; none requires a specific character class, spell, or item from outside the puzzle.
- Each puzzle has a failure state that costs time or resources rather than ending the run, matching Arborea's restrained tone: missteps complicate, they do not punish with instant death.
- Puzzle IDs (`puzzle.hollow-court`, `puzzle.weighing-gate`, `puzzle.silvered-pair`) are stable references for encounter wiring when these designs are implemented.
