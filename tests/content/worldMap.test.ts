import { describe, expect, it } from "vitest";
import { VESPER_CHAIN, getWorldNode, getLaneBetween, getVisibleLanes, getStartNode } from "../../src/content/lore/worldMap";

const NODE_IDS = new Set(VESPER_CHAIN.nodes.map((n) => n.id));

describe("world map: Vesper Chain", () => {
  it("has a start island", () => {
    const start = getStartNode();
    expect(start).toBeDefined();
    expect(start!.id).toBe("saltwatch");
    expect(start!.start).toBe(true);
  });

  it("every lane references real nodes", () => {
    for (const lane of VESPER_CHAIN.lanes) {
      expect(NODE_IDS.has(lane.from), `lane ${lane.from}->${lane.to} has unknown 'from'`).toBe(true);
      expect(NODE_IDS.has(lane.to), `lane ${lane.from}->${lane.to} has unknown 'to'`).toBe(true);
    }
  });

  it("has no duplicate lane pairs (either direction)", () => {
    const seen = new Set<string>();
    for (const lane of VESPER_CHAIN.lanes) {
      const key = [lane.from, lane.to].sort().join("|");
      expect(seen.has(key), `duplicate lane pair: ${lane.from}<->${lane.to}`).toBe(false);
      seen.add(key);
    }
  });

  it("getWorldNode returns undefined for unknown ids", () => {
    expect(getWorldNode("no-such-island")).toBeUndefined();
  });

  it("getLaneBetween works in either direction", () => {
    const a = getLaneBetween("saltwatch", "briarwick");
    const b = getLaneBetween("briarwick", "saltwatch");
    expect(a).toBeDefined();
    expect(b).toBeDefined();
    expect(a!.from).toBe("saltwatch");
    expect(a!.to).toBe("briarwick");
  });

  it("getLaneBetween returns undefined for unconnected islands", () => {
    expect(getLaneBetween("saltwatch", "mournhaven")).toBeUndefined();
  });

  it("getVisibleLanes only shows lanes with both endpoints discovered", () => {
    const lanes = getVisibleLanes(new Set(["saltwatch"]), new Set());
    expect(lanes.length).toBe(0);
  });

  it("getVisibleLanes shows primary lanes once both endpoints are known", () => {
    const lanes = getVisibleLanes(new Set(["saltwatch", "briarwick"]), new Set());
    expect(lanes.length).toBe(1);
    expect(lanes[0]!.from).toBe("saltwatch");
    expect(lanes[0]!.to).toBe("briarwick");
    expect(lanes[0]!.kind).toBe("primary");
  });

  it("getVisibleLanes hides optional lanes whose gate is not unlocked", () => {
    const lanes = getVisibleLanes(new Set(["saltwatch", "thornhollow"]), new Set());
    // saltwatch-thornhollow is optional and gated behind the map fragment.
    expect(lanes.some((l) => l.from === "saltwatch" && l.to === "thornhollow")).toBe(false);
  });

  it("getVisibleLanes shows optional lanes once the gate is unlocked", () => {
    const lanes = getVisibleLanes(new Set(["saltwatch", "thornhollow"]), new Set(["saltwatch.map-fragment"]));
    expect(lanes.some((l) => l.from === "saltwatch" && l.to === "thornhollow")).toBe(true);
  });

  it("getVisibleLanes respects time-of-day conditions", () => {
    const lanes = getVisibleLanes(
      new Set(["saltwatch", "thornhollow"]),
      new Set(["saltwatch.map-fragment"]),
      "day"
    );
    // saltwatch-thornhollow is dusk-or-night only, so hidden at day.
    expect(lanes.some((l) => l.from === "saltwatch" && l.to === "thornhollow")).toBe(false);

    const nightLanes = getVisibleLanes(
      new Set(["saltwatch", "thornhollow"]),
      new Set(["saltwatch.map-fragment"]),
      "dusk-or-night"
    );
    expect(nightLanes.some((l) => l.from === "saltwatch" && l.to === "thornhollow")).toBe(true);
  });

  it("all primary lanes form a single connected chain", () => {
    const primary = VESPER_CHAIN.lanes.filter((l) => l.kind === "primary");
    const connected = new Set<string>(["saltwatch"]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const lane of primary) {
        if (connected.has(lane.from) && !connected.has(lane.to)) {
          connected.add(lane.to);
          changed = true;
        }
        if (connected.has(lane.to) && !connected.has(lane.from)) {
          connected.add(lane.from);
          changed = true;
        }
      }
    }
    // Every node should be reachable via primary lanes.
    for (const node of VESPER_CHAIN.nodes) {
      expect(connected.has(node.id), `node ${node.id} not reachable via primary lanes`).toBe(true);
    }
  });
});
