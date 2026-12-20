const canvas = document.querySelector<HTMLCanvasElement>("#game")!;
const ctx = canvas.getContext("2d")!;

// A tiny tile dungeon. "1" is a wall, "0" is floor.
const map = [
  "1111111111",
  "1000000001",
  "1011110101",
  "1000000101",
  "1011000001",
  "1000001111",
  "1111111111",
];

const isWall = (x: number, y: number) => map[y]?.[x] === "1" || map[y] === undefined;

let px = 1.5;
let py = 1.5;
let dir = 0;
const pressed = new Set<string>();

const movementKeys = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"]);

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (movementKeys.has(key)) event.preventDefault();
  pressed.add(key);
});

window.addEventListener("keyup", (event) => pressed.delete(event.key.toLowerCase()));

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resize);
resize();

function update(deltaSeconds: number) {
  const speed = 2.4 * deltaSeconds;

  if (pressed.has("arrowleft")) dir -= speed;
  if (pressed.has("arrowright")) dir += speed;

  let forward = 0;
  if (pressed.has("w") || pressed.has("arrowup")) forward = 1;
  if (pressed.has("s") || pressed.has("arrowdown")) forward = -1;

  if (forward !== 0) {
    const nextX = px + Math.cos(dir) * speed * forward;
    const nextY = py + Math.sin(dir) * speed * forward;

    if (!isWall(Math.floor(nextX), Math.floor(py))) px = nextX;
    if (!isWall(Math.floor(px), Math.floor(nextY))) py = nextY;
  }
}

function render() {
  const width = window.innerWidth;
  const height = window.innerHeight;

  const ceiling = ctx.createLinearGradient(0, 0, 0, height / 2);
  ceiling.addColorStop(0, "#111827");
  ceiling.addColorStop(1, "#2b2f3a");
  ctx.fillStyle = ceiling;
  ctx.fillRect(0, 0, width, height / 2);

  const floor = ctx.createLinearGradient(0, height / 2, 0, height);
  floor.addColorStop(0, "#28231e");
  floor.addColorStop(1, "#0e0d0c");
  ctx.fillStyle = floor;
  ctx.fillRect(0, height / 2, width, height / 2);

  const fov = Math.PI / 3;
  const rayCount = Math.floor(width / 2);
  const maxDistance = 20;

  for (let index = 0; index < rayCount; index++) {
    const angle = dir - fov / 2 + (index / rayCount) * fov;
    const rayX = Math.cos(angle);
    const rayY = Math.sin(angle);

    let distance = 0;
    while (distance < maxDistance && !isWall(Math.floor(px + rayX * distance), Math.floor(py + rayY * distance))) {
      distance += 0.02;
    }

    const correctedDistance = Math.max(distance * Math.cos(angle - dir), 0.01);
    const wallHeight = Math.min(height, height / correctedDistance);
    const shade = Math.max(0.15, 1 - correctedDistance / 12);
    const stripeWidth = width / rayCount + 1;

    ctx.fillStyle = `rgb(${Math.floor(126 * shade)}, ${Math.floor(108 * shade)}, ${Math.floor(84 * shade)})`;
    ctx.fillRect((index / rayCount) * width, (height - wallHeight) / 2, stripeWidth, wallHeight);
  }
}

let lastFrame = performance.now();

function loop(now: number) {
  const deltaSeconds = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  update(deltaSeconds);
  render();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
