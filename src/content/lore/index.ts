import { ISLAND_SCENES, type IslandScene } from "./islands";
import { CITY_ISLANDS, type CityIsland } from "./cities";

export { ARCHIPELAGO_NAME, ISLAND_SCENES, getIslandScene } from "./islands";
export type { IslandScene } from "./islands";
export { CITY_ISLANDS, getCityIsland } from "./cities";
export type { CityIsland, Shop, Inn, ForageResource } from "./cities";

export const ALL_ISLANDS: readonly (IslandScene | CityIsland)[] = [
  ...ISLAND_SCENES,
  ...CITY_ISLANDS,
];
