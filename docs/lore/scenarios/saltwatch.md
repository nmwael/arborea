# Saltwatch — detailed scenario

> *Bells ring from towers that no longer stand.*

| Field | Value |
| --- | --- |
| Id | `saltwatch` |
| Kind | wild · start island |
| Chart position | (1, 6) — Act I, The Bell Coast |
| Primary route | Start: Saltwatch → Briarwick (short ferry) |
| Optional lane | Saltwatch → Thornhollow (fog shortcut, dusk or night, gated by the map fragment) |
| Reagent | Saltglass (`reagent.saltglass`) |
| Transition cue | Lone whistle over a low drone, distant bell tolls |

## Opening scenario

The Vesper Chain begins with a sound that should not exist: bells ringing from beacon towers that burned down before anyone alive was born. The fog carries them, and the fog tastes of salt and old rope. The party comes ashore on pale shelves of rock between the stumps of those towers, and the first thing the island does is count their footfalls back to them.

Tide pools between the stones hold scraps of sky that do not match the one overhead — a different cloud, a different hour. The tide gauges mounted on the beacon stumps point inland. Not out to sea. Inland, toward the drowned signal room, where the bells keep ringing with no hand on the rope.

This is the tutorial coast. Everything the party will need to know — follow the sound, distrust the reflection, take what the island offers — is taught here, quietly, before the chain gets harder.

## History

Saltwatch was the first link of a warning chain: beacon towers spaced a bell-toll apart, each carrying a bell loud enough to be answered by the next. When the fog came — the chroniclers do not agree on when, only that it came all at once — the bells began to ring on their own, and the keepers walked inland and did not walk out. The towers burned. The bells did not stop. The signal room, last structure still standing, holds the lowest bell, and the lowest bell still has something to say.

## Key locations

| Id | Landmark | What it is | What happens there |
| --- | --- | --- | --- |
| `saltwatch.beacon-stumps` | Beacon stumps | Three burned towers, bell cages empty | Tide gauges point inland; fog thickens between them |
| `saltwatch.tide-pools` | Mirror tide pools | Pools holding wrong skies | The reagent gleams beneath; something watches from the deeper pools |
| `saltwatch.signal-room` | The drowned signal room | The game's first explorable slice | Corridor, bell-stump, and the wretch; the exit stair is behind the signal altar |
| `saltwatch.lowest-bell` | The lowest bell | The bell that will not stop | Holds the salt-stiff map fragment (discovery) |

## Scenario beats

1. **Arrival.** The party lands on the west shelf. The bells toll once per watch whether or not the fog moves. Footfalls echo half a beat late, as if the stone is practicing them.
2. **The signal room.** The party enters the drowned signal room (the slice). The corridor runs east; a bell-headed wretch (`saltwatch.wretch`) stands where a keeper once stood. The bell-stump (`prop.bell-stump`) lies where the rope snapped.
3. **The wretch.** The wretch does not chase. It keeps the signal: when the party passes, it rings once, soft, from where its head should be. Harmless at a distance. Fatal at arm's length. The old keepers' tale says it is still waiting for relief that will not come.
4. **The lowest bell.** Behind the signal room's altar stair, the lowest bell hangs in a cage of salt-crusted iron. Pinned inside its crown, salt-stiff and legible: a map fragment — a fog shortcut to Thornhollow, marked *dusk or night only*.
5. **Fogfall.** When the party leaves, the bells toll together and the fog shifts the stair ends. The stairs they came down are no longer where they were. The tide gauges still point inland. Follow them anyway.

## The discovery

**Salt-stiff map fragment** — pinned inside the lowest bell. Reveals the fog shortcut Saltwatch → Thornhollow (dusk or night). On the world chart, this discovery names the lane and its time condition.

## Hazards

- **Fog-shifted stairs.** When the bells toll, the stair ends move. A stair that was ten steps down is now twenty, or sideways, or up. The gauges point inland because the island wants to be crossed, not left by.
- **The watchful pools.** The deeper mirror tide pools show a sky with something standing in it. The something is standing where the party would stand, if the pools were honest.

## The reagent

**Saltglass** (`reagent.saltglass`) — glassy residue left where fog touched stone. It chimes faintly when collected. Alchemists on Briarwick pay by weight; the buyer at the Wick scale is the first to take it seriously.

## People and hooks

- **The relief.** The wretch waits for a relief keeper who never came. A later visit could find the signal room's rope re-tied and the bell-stump moved — someone is keeping the signal now.
- **The buyer's interest.** Saltglass is on the Wick scale's list. Briarwick's buyer will ask where the party got their first glass.

## Leaving

Primary: short ferry to Briarwick — the first safe harbor. The ferry master asks why the party's boots smell of fog. Optional (gated): the Thornhollow fog shortcut at dusk or night.

## Open hooks

- Who burned the beacon towers, and why the bells outlasted them.
- What the wrong skies in the tide pools are — memories, or somewhere else.
- The wretch's bell rope: the rope snapped, but the ringing continued.