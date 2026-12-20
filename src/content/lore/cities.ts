import type { CityIsland } from "./cities";
import type { IslandScene } from "./islands";

export interface CityIsland extends IslandScene {
  kind: "city";
  size: "large" | "small";
  shops: readonly Shop[];
  inns: readonly Inn[];
  forage: readonly ForageResource[];
  scenarioId?: string;
}
