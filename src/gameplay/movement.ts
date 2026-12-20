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

export function movePlayer(
  map: readonly string[],
  position: { x: number; y: number },
  deltaX: number,
  deltaY: number,
): { x: number; y: number } {
  let { x, y } = position;
  const nextX = x + deltaX;
  if (!isWallAt(map, Math.floor(nextX), Math.floor(y))) x = nextX;
  const nextY = y + deltaY;
  if (!isWallAt(map, Math.floor(x), Math.floor(nextY))) y = nextY;
  return { x, y };
}

export function stepPlayer(
  map: readonly string[],
  pose: PlayerPose,
  input: MoveInput,
  speed: number,
  deltaSeconds: number,
): PlayerPose {
  const dir = pose.dir + input.turn * speed * deltaSeconds;
  const distance = speed * deltaSeconds;
  const forwardX = Math.cos(dir) * input.forward * distance;
  const forwardY = Math.sin(dir) * input.forward * distance;
  const strafeX = -Math.sin(dir) * input.strafe * distance;
  const strafeY = Math.cos(dir) * input.strafe * distance;
  const moved = movePlayer(map, pose, forwardX + strafeX, forwardY + strafeY);
  return { x: moved.x, y: moved.y, dir };
}
