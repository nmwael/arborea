import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// A mob is one creature: idle, attack and hurt frames must come from one install of one candidate. Mixing
// regenerations (idle from a new run, attack from an old one) gave a Wretch that was three different monsters.
// `asset-recipes.py install mob:<name> --variant N` copies all frames together; never write variants into
// art/generated/sprites/ by hand.
const DIR = join(process.cwd(), "art/generated/sprites");
const FRAME = /^(.*?)-(?:attack\d|hurt\d|\d)\.png$/;

function size(file: string): string {
  const d = readFileSync(join(DIR, file));
  return `${d.readUInt32BE(16)}x${d.readUInt32BE(20)}`;
}

describe("mob sprite frames", () => {
  const groups = new Map<string, string[]>();
  for (const f of readdirSync(DIR)) {
    const m = FRAME.exec(f);
    if (m) groups.set(m[1]!, [...(groups.get(m[1]!) ?? []), f]);
  }

  it("finds mobs", () => expect(groups.size).toBeGreaterThan(3));

  it("has no stray variant files (x-0-0.png)", () => {
    expect(readdirSync(DIR).filter((f) => /-\d-\d\.png$/.test(f))).toEqual([]);
  });

  for (const [mob, files] of groups) {
    it(`${mob}: every frame has one size`, () => {
      expect(new Set(files.map(size)).size, files.map((f) => `${f}=${size(f)}`).join(" ")).toBe(1);
    });
  }
});
