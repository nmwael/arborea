import { isBlockedCell } from "./cells";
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
  return isBlockedCell(cell);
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

// One grid tile (one dungeon cell) per step press.
export const GRID_TILE = 1;
// One compass-point turn per press (45 degrees).
export const TURN_STEP = Math.PI / 4;

function applyMove(
  map: readonly string[],
  pose: PlayerPose,
  deltaX: number,
  deltaY: number,
  entities: readonly { x: number; y: number }[] = [],
): PlayerPose {
  const moved = movePlayer(map, pose, deltaX, deltaY, entities);
  return { ...pose, x: moved.x, y: moved.y };
}

export function stepForward(
  map: readonly string[],
  pose: PlayerPose,
  entities: readonly { x: number; y: number }[] = [],
): PlayerPose {
  return applyMove(
    map,
    pose,
    Math.cos(pose.dir) * GRID_TILE,
    Math.sin(pose.dir) * GRID_TILE,
    entities,
  );
}

export function stepBackward(
  map: readonly string[],
  pose: PlayerPose,
  entities: readonly { x: number; y: number }[] = [],
): PlayerPose {
  return applyMove(
    map,
    pose,
    -Math.cos(pose.dir) * GRID_TILE,
    -Math.sin(pose.dir) * GRID_TILE,
    entities,
  );
}

export function stepStrafeLeft(
  map: readonly string[],
  pose: PlayerPose,
  entities: readonly { x: number; y: number }[] = [],
): PlayerPose {
  return applyMove(
    map,
    pose,
    Math.sin(pose.dir) * GRID_TILE,
    -Math.cos(pose.dir) * GRID_TILE,
    entities,
  );
}

export function stepStrafeRight(
  map: readonly string[],
  pose: PlayerPose,
  entities: readonly { x: number; y: number }[] = [],
): PlayerPose {
  return applyMove(
    map,
    pose,
    -Math.sin(pose.dir) * GRID_TILE,
    Math.cos(pose.dir) * GRID_TILE,
    entities,
  );
}

export function turnLeft(pose: PlayerPose): PlayerPose {
  return { ...pose, dir: pose.dir - TURN_STEP };
}

export function turnRight(pose: PlayerPose): PlayerPose {
  return { ...pose, dir: pose.dir + TURN_STEP };
}
