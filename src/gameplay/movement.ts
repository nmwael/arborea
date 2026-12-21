export interface PlayerPose {
  x: number;
  y: number;
  dir: number;
}

export interface MoveInput {
  forward: number;
  strafe: number;
  turn: number;
}

export function isWallAt(map: readonly string[], x: number, y: number): boolean {
  const row = map[y];
  if (row === undefined) return true;
  const cell = row[x];
  return cell === undefined || cell === "1";
}

// Minimum distance between the player and another entity before movement is
// blocked. Entities act as solid obstacles the player cannot pass through.
export const ENTITY_COLLISION_RADIUS = 0.35;

export function isEntityAt(
  entities: readonly { x: number; y: number }[],
  x: number,
  y: number,
): boolean {
  return entities.some((e) => Math.hypot(x - e.x, y - e.y) < ENTITY_COLLISION_RADIUS);
}

export function movePlayer(
  map: readonly string[],
  position: { x: number; y: number },
  deltaX: number,
  deltaY: number,
  entities: readonly { x: number; y: number }[] = [],
): { x: number; y: number } {
  let { x, y } = position;
  const nextX = x + deltaX;
  if (!isWallAt(map, Math.floor(nextX), Math.floor(y))) x = nextX;
  const nextY = y + deltaY;
  if (!isWallAt(map, Math.floor(x), Math.floor(nextY))) y = nextY;

  // Entities are solid obstacles: block the move if it would put the player
  // inside another entity.
  if (isEntityAt(entities, x, y)) {
    return { x: position.x, y: position.y };
  }
  return { x, y };
}

export function stepPlayer(
  map: readonly string[],
  pose: PlayerPose,
  input: MoveInput,
  speed: number,
  deltaSeconds: number,
  entities: readonly { x: number; y: number }[] = [],
): PlayerPose {
  const dir = pose.dir + input.turn * speed * deltaSeconds;
  const distance = speed * deltaSeconds;
  const forwardX = Math.cos(dir) * input.forward * distance;
  const forwardY = Math.sin(dir) * input.forward * distance;
  const strafeX = -Math.sin(dir) * input.strafe * distance;
  const strafeY = Math.cos(dir) * input.strafe * distance;
  const moved = movePlayer(map, pose, forwardX + strafeX, forwardY + strafeY, entities);
  return { x: moved.x, y: moved.y, dir };
}
