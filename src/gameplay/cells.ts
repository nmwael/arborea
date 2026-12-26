/**
 * Map cell characters that block movement and sight. "1" is the default brick wall; "c" (volcanic cliff) and "f"
 * (pine forest) and "h" (sea haze, closes the map edge) are the same wall with their own textures (see `wallTextures` in the renderer). Everything else is
 * walkable floor. Off-map counts as wall.
 */
export const WALL_CELLS: ReadonlySet<string> = new Set(["1", "c", "f", "h"]);

/**
 * Floor-like cells you cannot walk onto: "o" is deep sea. It does not block sight (the sea is open to the horizon),
 * so it is not in WALL_CELLS. "w" (shallow water), "a" (sand) and the rest are walkable.
 */
export const BLOCKING_FLOOR_CELLS: ReadonlySet<string> = new Set(["o"]);

/** Cells the player and enemies cannot enter: walls plus deep water. */
export function isBlockedCell(cell: string | undefined): boolean {
  return isWallCell(cell) || BLOCKING_FLOOR_CELLS.has(cell as string);
}

export function isWallCell(cell: string | undefined): boolean {
  return cell === undefined || WALL_CELLS.has(cell);
}
