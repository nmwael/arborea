/**
 * Map cell characters that block movement and sight. "1" is the default brick wall; "c" (volcanic cliff) and "f"
 * (pine forest) are the same wall with their own textures (see `wallTextures` in the renderer). Everything else is
 * walkable floor. Off-map counts as wall.
 */
export const WALL_CELLS: ReadonlySet<string> = new Set(["1", "c", "f"]);

export function isWallCell(cell: string | undefined): boolean {
  return cell === undefined || WALL_CELLS.has(cell);
}
