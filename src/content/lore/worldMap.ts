/**
 * The Vesper Chain — world map data.
 *
 * Pure data describing the archipelago chart: island nodes on a 12×8 grid,
 * travel lanes between them (primary always-open lanes and optional gated
 * lanes), and helpers for querying the map.
 *
 * Grid coordinates match docs/lore/archipelago-map.md, origin top-left,
 * north up, columns 0..11, rows 0..7.
 */

export type IslandKind = "wild" | "city" | "finale";

export type TimeOfDay = "any" | "day" | "night" | "dusk-or-night";

export interface WorldNode {
  /** Matches the island data id (e.g. "saltwatch", "briarwick"). */
  id: string;
  name: string;
  kind: IslandKind;
  col: number; // 0..11
  row: number; // 0..7
  start?: boolean;
}

export interface SeaLane {
  from: string;
  to: string;
  kind: "primary" | "optional";
  /** Discovery id or flag required to unlock this lane (optional lanes only). */
  gate?: string;
  timeOfDay?: TimeOfDay;
}

export interface WorldMap {
  id: string;
  name: string;
  columns: number;
  rows: number;
  nodes: readonly WorldNode[];
  lanes: readonly SeaLane[];
}

/** The Vesper Chain archipelago. */
export const VESPER_CHAIN: WorldMap = {
  id: "vesper-chain",
  name: "The Vesper Chain",
  columns: 12,
  rows: 8,
  nodes: [
    { id: "saltwatch", name: "Saltwatch", kind: "wild", col: 1, row: 6, start: true },
    { id: "briarwick", name: "Briarwick", kind: "city", col: 2, row: 7 },
    { id: "thornhollow", name: "Thornhollow", kind: "wild", col: 2, row: 5 },
    { id: "highmarch", name: "Highmarch", kind: "city", col: 3, row: 3 },
    { id: "emberfall", name: "Emberfall", kind: "wild", col: 5, row: 5 },
    { id: "stillmere", name: "Stillmere", kind: "wild", col: 6, row: 4 },
    { id: "lumenfall", name: "Lumenfall", kind: "city", col: 7, row: 2 },
    { id: "bonegate", name: "Bonegate", kind: "wild", col: 8, row: 4 },
    { id: "glassharbor", name: "Glassharbor", kind: "wild", col: 9, row: 6 },
    { id: "mournhaven", name: "Mournhaven", kind: "finale", col: 10, row: 3 },
  ],
  lanes: [
    // Primary lanes (always open once both islands are known).
    { from: "saltwatch", to: "briarwick", kind: "primary" },
    { from: "briarwick", to: "thornhollow", kind: "primary" },
    { from: "thornhollow", to: "highmarch", kind: "primary" },
    { from: "highmarch", to: "emberfall", kind: "primary" },
    { from: "emberfall", to: "stillmere", kind: "primary" },
    { from: "stillmere", to: "lumenfall", kind: "primary" },
    { from: "lumenfall", to: "bonegate", kind: "primary" },
    { from: "bonegate", to: "glassharbor", kind: "primary" },
    { from: "glassharbor", to: "mournhaven", kind: "primary" },
    // Optional gated lanes.
    { from: "saltwatch", to: "thornhollow", kind: "optional", gate: "saltwatch.map-fragment", timeOfDay: "dusk-or-night" },
    { from: "briarwick", to: "emberfall", kind: "optional", gate: "briarwick.buyers-tally", timeOfDay: "day" },
    { from: "stillmere", to: "bonegate", kind: "optional", gate: "stillmere.wet-psalm", timeOfDay: "any" },
    { from: "bonegate", to: "mournhaven", kind: "optional", gate: "bonegate.unnamed-gate", timeOfDay: "any" },
  ],
};

/** Returns a world node by island id, or undefined if not present. */
export function getWorldNode(id: string): WorldNode | undefined {
  return VESPER_CHAIN.nodes.find((node) => node.id === id);
}

/** Returns the lane between two islands (either direction), or undefined. */
export function getLaneBetween(from: string, to: string): SeaLane | undefined {
  return (
    VESPER_CHAIN.lanes.find(
      (lane) => (lane.from === from && lane.to === to) || (lane.from === to && lane.to === from)
    ) ?? undefined
  );
}

/** Returns lanes whose gate condition is satisfied by the given discovery flags. */
export function getVisibleLanes(
  discoveredNodes: ReadonlySet<string>,
  unlockedGates: ReadonlySet<string>,
  timeOfDay: TimeOfDay = "any"
): readonly SeaLane[] {
  return VESPER_CHAIN.lanes.filter((lane) => {
    // Both endpoints must be discovered before the lane appears.
    if (!discoveredNodes.has(lane.from) || !discoveredNodes.has(lane.to)) {
      return false;
    }
    // Primary lanes are always visible once both endpoints are known.
    if (lane.kind === "primary") {
      return true;
    }
    // Optional lanes require the gate discovery to be unlocked.
    if (lane.gate && !unlockedGates.has(lane.gate)) {
      return false;
    }
    // Optional lanes respect their time-of-day condition, but only when the
    // caller has specified a concrete time (not "any", which means no filter).
    if (lane.timeOfDay && timeOfDay !== "any" && lane.timeOfDay !== timeOfDay) {
      return false;
    }
    return true;
  });
}

/** Returns the start island node. */
export function getStartNode(): WorldNode | undefined {
  return VESPER_CHAIN.nodes.find((node) => node.start);
}
