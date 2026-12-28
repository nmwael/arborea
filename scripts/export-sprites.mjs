// Deterministic sprite atlas exporter for the first Saltwatch slice.
// Source art is authored as palette-indexed pixel drawing code in this script.
// Run with: npm run sprites:export

import { deflateSync, inflateSync } from "node:zlib";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "public/sprites");
const SPRITES_DIR = resolve(root, "art/generated/sprites");

const PALETTE = [
  "#0e0d0c", "#111827", "#161b26", "#1b1f2a", "#2b2f3a", "#3d4352", "#586073", "#7d8696",
  "#28231e", "#3a3027", "#5b4a3a", "#7e6c54", "#a8916c", "#d1bd93", "#d8d2c2", "#f0ead8",
  "#163033", "#1f3a3d", "#2c5458", "#4f8585", "#8ab8b2", "#c7e0d8",
  "#1d2b22", "#2f4a35", "#56724a", "#8a9a63",
  "#6e5326", "#a8823a", "#d6b25e",
  "#6b231c", "#a33a2a", "#d1543c",
].map((hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]);

const C = {
  void: 0, pitch: 1, slate950: 2, slate900: 3, slate800: 4, slate700: 5, slate600: 6, slate500: 7,
  umber900: 8, umber800: 9, umber700: 10, umber600: 11, umber500: 12, parchment: 13, bone200: 14, bone100: 15,
  tide900: 16, tide800: 17, tide700: 18, tide500: 19, tide300: 20, salt100: 21,
  moss900: 22, moss700: 23, moss500: 24, moss300: 25,
  brass700: 26, brass500: 27, brass300: 28,
  blood700: 29, blood500: 30, blood300: 31,
};

function createCanvas(width, height) {
  return { width, height, data: new Uint8Array(width * height * 4) };
}

function setPixel(canvas, x, y, color, alpha = 255) {
  const px = Math.round(x);
  const py = Math.round(y);
  if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) return;
  const [r, g, b] = PALETTE[color];
  const index = (py * canvas.width + px) * 4;
  canvas.data[index] = r;
  canvas.data[index + 1] = g;
  canvas.data[index + 2] = b;
  canvas.data[index + 3] = alpha;
}

function fillRect(canvas, x, y, width, height, color) {
  for (let py = Math.round(y); py < Math.round(y + height); py++) {
    for (let px = Math.round(x); px < Math.round(x + width); px++) {
      setPixel(canvas, px, py, color);
    }
  }
}

function fillEllipse(canvas, cx, cy, rx, ry, color) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) setPixel(canvas, x, y, color);
    }
  }
}

function fillPolygon(canvas, points, color, offsetX = 0, offsetY = 0) {
  const translated = points.map(([x, y]) => [x + offsetX, y + offsetY]);
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of translated) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
    const sampleY = y + 0.5;
    const intersections = [];
    for (let i = 0; i < translated.length; i++) {
      const [x1, y1] = translated[i];
      const [x2, y2] = translated[(i + 1) % translated.length];
      if ((y1 <= sampleY && y2 > sampleY) || (y2 <= sampleY && y1 > sampleY)) {
        const t = (sampleY - y1) / (y2 - y1);
        intersections.push(x1 + t * (x2 - x1));
      }
    }
    intersections.sort((a, b) => a - b);
    for (let i = 0; i + 1 < intersections.length; i += 2) {
      for (let x = Math.ceil(intersections[i] - 0.5); x <= Math.floor(intersections[i + 1] - 0.5); x++) {
        setPixel(canvas, x, y, color);
      }
    }
  }
}

function strokeLine(canvas, x0, y0, x1, y1, color) {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const tx = Math.round(x1);
  const ty = Math.round(y1);
  const dx = Math.abs(tx - x);
  const dy = -Math.abs(ty - y);
  const sx = x < tx ? 1 : -1;
  const sy = y < ty ? 1 : -1;
  let error = dx + dy;
  for (;;) {
    setPixel(canvas, x, y, color);
    if (x === tx && y === ty) break;
    const doubled = 2 * error;
    if (doubled >= dy) {
      error += dy;
      x += sx;
    }
    if (doubled <= dx) {
      error += dx;
      y += sy;
    }
  }
}

function addOutline(canvas, color = C.void) {
  const source = canvas.data.slice();
  const isOpaque = (x, y) => {
    if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return false;
    return source[(y * canvas.width + x) * 4 + 3] > 0;
  };
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (isOpaque(x, y)) continue;
      if (isOpaque(x - 1, y) || isOpaque(x + 1, y) || isOpaque(x, y - 1) || isOpaque(x, y + 1)) {
        setPixel(canvas, x, y, color);
      }
    }
  }
}

function drawWretch(frame) {
  const canvas = createCanvas(64, 96);
  const sway = frame === 0 ? 0 : 1;
  const bellX = frame === 0 ? 0 : 1;
  const bellY = frame === 0 ? 0 : 1;

  // Cloak silhouette with a ragged hem.
  const cloak = [
    [23, 35], [41, 35], [46, 48], [49, 68], [51, 86],
    [47, 92], [43, 88], [39, 94], [35, 89], [31, 95], [27, 89],
    [23, 94], [19, 88], [15, 93], [13, 86], [14, 68], [17, 50],
  ];
  fillPolygon(canvas, cloak, C.tide800);
  fillPolygon(canvas, [[23, 35], [17, 50], [14, 68], [13, 86], [15, 93], [19, 88], [20, 64], [26, 46]], C.tide700);
  fillPolygon(canvas, [[41, 35], [46, 48], [49, 68], [51, 86], [47, 92], [43, 88], [41, 64], [36, 44]], C.tide900);
  // Rim light and folds.
  for (const [x, y] of [[22, 38], [21, 41], [19, 48], [18, 53], [17, 60], [16, 68], [16, 76], [15, 84]]) {
    setPixel(canvas, x, y, C.tide500);
  }
  strokeLine(canvas, 26, 56, 25, 88, C.tide900);
  strokeLine(canvas, 33, 50, 32, 86, C.tide900);
  strokeLine(canvas, 39, 58, 40, 88, C.tide900);
  strokeLine(canvas, 29, 62, 28, 84, C.tide700);
  strokeLine(canvas, 36, 64, 37, 86, C.tide700);
  // Moss and salt growth on the lower cloak.
  fillEllipse(canvas, 24, 79, 4, 6, C.moss700);
  fillEllipse(canvas, 23, 77, 2, 3, C.moss500);
  for (const [x, y] of [[18, 72], [22, 86], [29, 78], [41, 82], [45, 74]]) {
    setPixel(canvas, x, y, C.salt100);
  }
  for (const [x, y] of [[19, 73], [30, 79], [42, 83], [44, 75]]) {
    setPixel(canvas, x + 1, y, C.tide300);
  }

  // Shoulder collar under the bell head.
  fillEllipse(canvas, 32, 38, 14, 6, C.tide800);
  fillEllipse(canvas, 29, 36, 10, 3, C.tide700);
  for (const [x, y] of [[20, 38], [24, 40], [36, 40], [43, 38]]) {
    setPixel(canvas, x, y, C.tide500);
  }

  // Left sleeve and clawed hand.
  fillPolygon(canvas, [[21, 40], [16, 52], [11, 66], [9, 70], [14, 70], [19, 58], [24, 46]], C.tide800, -sway, 0);
  fillPolygon(canvas, [[21, 40], [16, 52], [12, 64], [14, 66], [19, 55], [23, 45]], C.tide700, -sway, 0);
  for (let finger = 0; finger < 3; finger++) {
    fillRect(canvas, 9 - sway + finger * 2, 70, 1, 4 + (finger === 1 ? 1 : 0), C.bone200);
  }
  setPixel(canvas, 10 - sway, 71, C.parchment);

  // Right sleeve and trailing kelp.
  fillPolygon(canvas, [[43, 40], [48, 52], [53, 64], [52, 68], [47, 66], [43, 54], [40, 44]], C.tide900);
  fillPolygon(canvas, [[44, 42], [48, 52], [51, 62], [49, 62], [45, 52], [41, 44]], C.tide700);
  strokeLine(canvas, 51 + sway, 66, 52 + sway, 82, C.moss700);
  strokeLine(canvas, 49 + sway, 66, 48 + sway, 80, C.moss500);
  strokeLine(canvas, 53 + sway, 67, 54 + sway, 78, C.moss700);
  for (const [x, y] of [[52 + sway, 78], [48 + sway, 76], [54 + sway, 74]]) {
    setPixel(canvas, x, y, C.moss300);
  }

  // Corroded bell head.
  const bell = [
    [31, 9], [33, 9], [36, 13], [38, 19], [39, 27], [40, 35], [44, 38], [45, 42],
    [19, 42], [20, 38], [24, 35], [25, 27], [26, 19], [28, 13],
  ];
  fillPolygon(canvas, bell, C.brass700, bellX, bellY);
  fillPolygon(canvas, [[31, 10], [28, 14], [26, 20], [25, 28], [24, 35], [22, 38], [23, 36], [27, 27], [28, 19], [30, 14]], C.brass500, bellX, bellY);
  for (const [x, y] of [[31, 10], [30, 12], [29, 14], [28, 17], [27, 20], [26, 24], [25, 28]]) {
    setPixel(canvas, x + bellX, y + bellY, C.brass300);
  }
  // Rim band and highlights.
  fillRect(canvas, 20 + bellX, 38 + bellY, 24, 4, C.brass500);
  fillRect(canvas, 21 + bellX, 38 + bellY, 11, 2, C.brass300);
  fillRect(canvas, 33 + bellX, 40 + bellY, 11, 2, C.brass700);
  fillRect(canvas, 19 + bellX, 42 + bellY, 26, 1, C.umber700);
  // Hollow slit and crack.
  fillRect(canvas, 31 + bellX, 21 + bellY, 3, 15, C.void);
  fillRect(canvas, 30 + bellX, 23 + bellY, 1, 11, C.umber900);
  setPixel(canvas, 32 + bellX, 23 + bellY, C.tide300);
  for (const [x, y] of [[36, 14], [37, 16], [36, 18], [38, 20], [37, 22]]) {
    setPixel(canvas, x + bellX, y + bellY, C.void);
  }
  // Barnacles and patina.
  for (const [x, y, color] of [
    [24, 30, C.salt100], [25, 31, C.tide300], [39, 27, C.tide300], [40, 28, C.tide500],
    [22, 39, C.salt100], [41, 39, C.tide500], [35, 29, C.tide500], [27, 34, C.tide300],
  ]) {
    setPixel(canvas, x + bellX, y + bellY, color);
  }

  addOutline(canvas);
  return canvas;
}

function drawSaltglass(frame) {
  const canvas = createCanvas(32, 32);
  // Left shard.
  fillPolygon(canvas, [[6, 27], [10, 14], [14, 21], [14, 27]], C.tide700);
  fillPolygon(canvas, [[10, 14], [11, 16], [9, 26], [7, 27]], C.tide300);
  setPixel(canvas, 10, 15, C.salt100);
  // Right shard.
  fillPolygon(canvas, [[19, 27], [23, 13], [27, 27]], C.tide500);
  fillPolygon(canvas, [[23, 13], [23, 20], [22, 27], [21, 27]], C.tide300);
  fillPolygon(canvas, [[23, 20], [26, 27], [23, 27]], C.tide700);
  setPixel(canvas, 23, 14, C.salt100);
  // Centre shard.
  fillPolygon(canvas, [[12, 27], [16, 7], [20, 16], [20, 27]], C.tide500);
  fillPolygon(canvas, [[16, 7], [16, 20], [13, 26], [12, 27]], C.tide300);
  fillPolygon(canvas, [[16, 7], [17, 8], [14, 24], [13, 25]], C.salt100);
  fillPolygon(canvas, [[16, 20], [20, 16], [20, 27], [16, 27]], C.tide700);
  fillRect(canvas, 13, 27, 8, 1, C.tide900);
  addOutline(canvas);

  if (frame === 0) {
    for (const [x, y, color] of [[24, 4, C.bone100], [24, 5, C.bone100], [23, 5, C.salt100], [25, 5, C.salt100], [24, 6, C.bone100], [24, 3, C.tide300]]) {
      setPixel(canvas, x, y, color);
    }
  } else {
    for (const [x, y, color] of [[8, 8, C.bone100], [8, 9, C.bone100], [7, 9, C.salt100], [9, 9, C.salt100], [8, 10, C.bone100], [25, 6, C.salt100], [25, 7, C.tide300]]) {
      setPixel(canvas, x, y, color);
    }
  }
  return canvas;
}

function drawBellStump() {
  const canvas = createCanvas(64, 64);

  // Broken stone plinth.
  const base = [[10, 59], [10, 46], [18, 42], [28, 45], [38, 41], [48, 44], [54, 47], [54, 59]];
  fillPolygon(canvas, base, C.slate700);
  fillPolygon(canvas, [[12, 46], [20, 42], [30, 45], [40, 41], [50, 45], [52, 48], [30, 50], [12, 48]], C.slate600);
  fillPolygon(canvas, [[30, 50], [52, 48], [54, 59], [30, 59]], C.slate800);
  fillPolygon(canvas, [[10, 48], [30, 50], [30, 59], [10, 59]], C.slate700);
  for (const [x, y] of [[12, 47], [14, 46], [17, 44], [20, 44], [24, 46], [27, 47], [40, 43], [44, 44]]) {
    setPixel(canvas, x, y, C.slate500);
  }
  // Masonry cracks and joints.
  strokeLine(canvas, 30, 50, 30, 59, C.slate900);
  strokeLine(canvas, 14, 52, 29, 52, C.slate900);
  strokeLine(canvas, 31, 54, 52, 54, C.slate900);
  strokeLine(canvas, 18, 54, 18, 58, C.slate900);
  strokeLine(canvas, 42, 50, 42, 54, C.slate900);
  strokeLine(canvas, 37, 47, 36, 52, C.void);
  strokeLine(canvas, 24, 46, 23, 50, C.void);
  // Moss, salt, and rubble.
  fillEllipse(canvas, 15, 57, 4, 2, C.moss700);
  fillEllipse(canvas, 14, 56, 2, 1, C.moss500);
  fillEllipse(canvas, 49, 57, 4, 2, C.moss700);
  for (const [x, y] of [[19, 48], [34, 49], [47, 50], [51, 55], [22, 58]]) {
    setPixel(canvas, x, y, C.salt100);
  }
  for (const [x, y] of [[20, 49], [35, 50], [48, 51]]) {
    setPixel(canvas, x, y, C.tide300);
  }
  fillEllipse(canvas, 6, 58, 3, 2, C.slate600);
  fillEllipse(canvas, 58, 57, 3, 2, C.slate600);
  setPixel(canvas, 5, 57, C.slate500);
  setPixel(canvas, 57, 56, C.slate500);

  // Cracked signal bell fused into the stone.
  const bell = [[24, 42], [24, 30], [26, 22], [29, 16], [32, 13], [35, 16], [38, 22], [40, 30], [40, 42]];
  fillPolygon(canvas, bell, C.brass700);
  fillPolygon(canvas, [[26, 24], [27, 20], [30, 15], [31, 14], [29, 20], [27, 28], [26, 34]], C.brass500);
  for (const [x, y] of [[31, 14], [30, 16], [29, 18], [28, 21], [27, 25], [26, 29], [26, 33]]) {
    setPixel(canvas, x, y, C.brass300);
  }
  // Patina streaks on the right side.
  for (const [x, y] of [[35, 20], [36, 23], [36, 27], [37, 31], [38, 35], [37, 37], [39, 29]]) {
    setPixel(canvas, x, y, C.tide500);
  }
  for (const [x, y] of [[36, 25], [37, 33], [38, 38]]) {
    setPixel(canvas, x, y, C.moss700);
  }
  // Rim and opening.
  fillRect(canvas, 21, 40, 22, 4, C.brass500);
  fillRect(canvas, 22, 40, 10, 2, C.brass300);
  fillRect(canvas, 35, 42, 8, 2, C.brass700);
  fillRect(canvas, 21, 43, 22, 1, C.umber700);
  fillRect(canvas, 30, 37, 4, 4, C.void);
  // Crack down the bell.
  for (const [x, y] of [[34, 17], [35, 19], [34, 21], [35, 23], [34, 25], [35, 27], [34, 29]]) {
    setPixel(canvas, x, y, C.void);
  }
  // Hanging kelp from the rim.
  strokeLine(canvas, 22, 44, 20, 52, C.moss700);
  strokeLine(canvas, 43, 44, 45, 51, C.moss500);
  setPixel(canvas, 20, 52, C.moss300);
  setPixel(canvas, 45, 51, C.moss300);

  addOutline(canvas);
  return canvas;
}

function drawWayfarerPortrait() {
  const canvas = createCanvas(64, 64);
  // Dark backdrop with a subtle cool lower band.
  fillRect(canvas, 0, 0, 64, 64, C.slate900);
  fillRect(canvas, 0, 48, 64, 16, C.slate950);
  fillRect(canvas, 0, 0, 64, 2, C.slate800);

  // Cloak and shoulders.
  fillPolygon(canvas, [[4, 64], [8, 53], [18, 46], [26, 42], [38, 42], [46, 46], [56, 53], [60, 64]], C.tide900);
  fillPolygon(canvas, [[8, 53], [18, 46], [24, 44], [22, 52], [18, 64], [4, 64]], C.tide800);
  fillPolygon(canvas, [[46, 46], [56, 53], [60, 64], [44, 64], [42, 50]], C.slate950);
  for (const [x, y] of [[10, 55], [12, 58], [14, 61], [18, 49], [20, 47]]) {
    setPixel(canvas, x, y, C.tide700);
  }

  // Hood.
  fillEllipse(canvas, 32, 28, 21, 24, C.tide800);
  fillEllipse(canvas, 26, 24, 11, 16, C.tide700);
  fillEllipse(canvas, 32, 31, 15, 18, C.tide900);
  for (const [x, y] of [[15, 26], [14, 31], [15, 36], [18, 43], [22, 47], [17, 40], [16, 22]]) {
    setPixel(canvas, x, y, C.tide500);
  }
  fillEllipse(canvas, 44, 34, 8, 16, C.tide900);
  for (const [x, y] of [[46, 20], [48, 26], [49, 32], [48, 38]]) {
    setPixel(canvas, x, y, C.slate900);
  }

  // Scarf at the neck.
  fillPolygon(canvas, [[18, 44], [46, 44], [50, 51], [40, 54], [24, 54], [14, 51]], C.slate600);
  fillPolygon(canvas, [[20, 45], [44, 45], [45, 48], [19, 48]], C.slate500);
  strokeLine(canvas, 16, 51, 48, 51, C.slate800);
  for (const [x, y] of [[23, 49], [31, 49], [39, 49]]) {
    setPixel(canvas, x, y, C.slate800);
  }
  // Brass clasp.
  for (const [x, y, color] of [[31, 49, C.brass500], [32, 49, C.brass300], [31, 50, C.brass300], [32, 50, C.brass700], [32, 48, C.brass300]]) {
    setPixel(canvas, x, y, color);
  }

  // Face inside the hood.
  fillEllipse(canvas, 33, 32, 10, 12, C.umber500);
  fillEllipse(canvas, 30, 28, 6, 5, C.parchment);
  fillEllipse(canvas, 38, 37, 5, 6, C.umber700);
  fillRect(canvas, 25, 31, 2, 8, C.umber900);
  fillRect(canvas, 24, 35, 2, 6, C.umber900);
  // Eyes, brows, nose, mouth.
  fillRect(canvas, 28, 32, 3, 1, C.void);
  fillRect(canvas, 36, 32, 3, 1, C.void);
  setPixel(canvas, 29, 32, C.bone100);
  setPixel(canvas, 37, 32, C.bone100);
  fillRect(canvas, 27, 30, 4, 1, C.umber900);
  fillRect(canvas, 36, 30, 4, 1, C.umber900);
  strokeLine(canvas, 33, 33, 34, 38, C.umber700);
  setPixel(canvas, 34, 39, C.umber900);
  setPixel(canvas, 35, 39, C.umber900);
  fillRect(canvas, 31, 41, 5, 1, C.umber900);
  setPixel(canvas, 30, 42, C.umber700);
  setPixel(canvas, 36, 42, C.umber700);
  // Cheek highlight and chin.
  setPixel(canvas, 29, 36, C.parchment);
  setPixel(canvas, 28, 37, C.parchment);
  fillRect(canvas, 32, 43, 3, 1, C.umber700);
  // Hood shadow over the brow.
  fillPolygon(canvas, [[23, 24], [42, 24], [40, 28], [34, 26], [26, 28]], C.tide900);
  // Stray hair at the temples.
  for (const [x, y] of [[25, 27], [26, 28], [41, 28], [42, 29], [41, 31]]) {
    setPixel(canvas, x, y, C.umber900);
  }
  return canvas;
}

function drawDrowned(frame) {
  const canvas = createCanvas(64, 96);
  const sway = frame === 0 ? 0 : 1;
  const dripX = frame === 0 ? 2 : 0;

  // Bloated waterlogged corpse beneath a ragged burial shroud.
  const shroud = [
    [24, 34], [40, 34], [45, 46], [48, 64], [50, 84],
    [46, 92], [42, 88], [38, 94], [32, 89], [26, 95], [22, 89],
    [18, 94], [14, 88], [10, 93], [8, 84], [10, 64], [13, 50],
  ];
  fillPolygon(canvas, shroud, C.tide800);
  fillPolygon(canvas, [[24, 34], [13, 50], [10, 64], [8, 84], [10, 93], [14, 88], [16, 70], [22, 52]], C.tide900);
  fillPolygon(canvas, [[40, 34], [45, 46], [48, 64], [50, 84], [46, 92], [42, 88], [40, 68], [34, 50]], C.tide700);

  // Pale, waterlogged face and hands.
  fillEllipse(canvas, 32, 30, 11, 10, C.parchment);
  fillEllipse(canvas, 28, 26, 5, 5, C.bone200);
  fillEllipse(canvas, 36, 34, 4, 4, C.umber700);
  fillRect(canvas, 28, 30, 2, 4, C.void);
  fillRect(canvas, 34, 30, 2, 4, C.void);
  fillRect(canvas, 30, 35, 4, 1, C.umber900);

  // Left arm drifting at the side.
  fillPolygon(canvas, [[18, 44], [12, 56], [8, 70], [10, 74], [14, 72], [18, 62], [22, 52]], C.tide800, -sway, 0);
  fillPolygon(canvas, [[18, 44], [12, 56], [10, 64], [13, 66], [17, 56], [21, 50]], C.tide700, -sway, 0);
  for (let finger = 0; finger < 3; finger++) {
    fillRect(canvas, 8 - sway + finger * 2, 74, 1, 4 + (finger === 1 ? 1 : 0), C.bone100);
  }
  setPixel(canvas, 9 - sway, 75, C.parchment);

  // Right arm with trailing seaweed.
  fillPolygon(canvas, [[46, 44], [52, 56], [56, 68], [55, 72], [50, 70], [46, 60], [42, 52]], C.tide900);
  fillPolygon(canvas, [[47, 46], [52, 56], [54, 66], [52, 66], [48, 58], [44, 52]], C.tide700);
  strokeLine(canvas, 54 + sway, 72, 55 + sway, 86, C.moss700);
  strokeLine(canvas, 52 + sway, 72, 51 + sway, 84, C.moss500);
  for (const [x, y] of [[53 + sway, 82], [49 + sway, 80], [55 + sway, 78]]) {
    setPixel(canvas, x, y, C.moss300);
  }

  // Seaweed caught in the hair and on the shoulders.
  strokeLine(canvas, 22, 30, 20, 40, C.moss700);
  strokeLine(canvas, 24, 32, 26, 42, C.moss500);
  strokeLine(canvas, 42, 30, 44, 40, C.moss700);
  strokeLine(canvas, 40, 32, 38, 42, C.moss500);
  for (const [x, y] of [[20, 40], [26, 42], [44, 40], [38, 42]]) {
    setPixel(canvas, x, y, C.moss300);
  }

  // Brine drips along the shroud hem.
  for (const [x, y] of [[26 + dripX, 92], [30 + dripX, 94], [34 + dripX, 92], [38 + dripX, 94]]) {
    setPixel(canvas, x, y, C.tide300);
  }
  for (const [x, y] of [[24, 88], [32, 86], [40, 88]]) {
    setPixel(canvas, x, y, C.tide500);
  }

  addOutline(canvas);
  return canvas;
}

function drawTideWretch(frame) {
  const canvas = createCanvas(64, 96);
  const sway = frame === 0 ? 0 : 1;

  // Hunched kelp-bound figure with its head bowed beneath a cowl of fronds.
  const cowl = [
    [22, 30], [42, 30], [46, 40], [49, 56], [50, 74],
    [46, 82], [42, 78], [38, 84], [32, 79], [26, 84], [22, 78],
    [18, 82], [14, 74], [15, 56], [18, 46],
  ];
  fillPolygon(canvas, cowl, C.tide900);
  fillPolygon(canvas, [[22, 30], [18, 46], [15, 56], [14, 74], [18, 82], [22, 78], [24, 64], [28, 52]], C.tide800);
  fillPolygon(canvas, [[42, 30], [46, 40], [49, 56], [50, 74], [46, 82], [42, 78], [40, 66], [36, 50]], C.tide700);

  // Pale drawn face in shadow.
  fillEllipse(canvas, 32, 36, 9, 8, C.umber500);
  fillRect(canvas, 28, 34, 2, 3, C.void);
  fillRect(canvas, 34, 34, 2, 3, C.void);
  fillRect(canvas, 29, 38, 6, 1, C.umber900);
  setPixel(canvas, 30, 40, C.bone200);
  setPixel(canvas, 34, 40, C.bone200);

  // Left arm, limp at the side.
  fillPolygon(canvas, [[18, 48], [13, 60], [9, 72], [11, 76], [15, 74], [19, 64], [23, 54]], C.tide800, -sway, 0);
  fillPolygon(canvas, [[18, 48], [13, 60], [11, 68], [14, 70], [18, 60], [22, 52]], C.tide700, -sway, 0);
  for (let finger = 0; finger < 3; finger++) {
    fillRect(canvas, 9 - sway + finger * 2, 76, 1, 4 + (finger === 1 ? 1 : 0), C.bone100);
  }
  setPixel(canvas, 10 - sway, 77, C.parchment);

  // Right arm wrapped in kelp.
  fillPolygon(canvas, [[46, 48], [52, 60], [56, 70], [55, 74], [50, 72], [46, 62], [42, 54]], C.tide900);
  fillPolygon(canvas, [[47, 50], [52, 60], [54, 68], [52, 68], [48, 60], [44, 54]], C.tide700);
  strokeLine(canvas, 54 + sway, 74, 55 + sway, 88, C.moss700);
  strokeLine(canvas, 52 + sway, 74, 51 + sway, 86, C.moss500);
  strokeLine(canvas, 56 + sway, 75, 57 + sway, 84, C.moss700);
  for (const [x, y] of [[54 + sway, 84], [50 + sway, 82], [56 + sway, 80]]) {
    setPixel(canvas, x, y, C.moss300);
  }

  // Kelp fronds across the chest and shoulders.
  for (const [x, y] of [[24, 46], [22, 52], [20, 58], [44, 46], [46, 52], [48, 58]]) {
    setPixel(canvas, x, y, C.moss700);
  }
  strokeLine(canvas, 30, 44, 28, 54, C.moss500);
  strokeLine(canvas, 34, 44, 36, 54, C.moss500);
  for (const [x, y] of [[28, 54], [36, 54]]) {
    setPixel(canvas, x, y, C.moss300);
  }

  // Salt encrustation on the hem.
  for (const [x, y] of [[24, 84], [28, 86], [32, 84], [36, 86], [40, 84]]) {
    setPixel(canvas, x, y, C.salt100);
  }

  addOutline(canvas);
  return canvas;
}

function drawCoastalHorror(frame) {
  const canvas = createCanvas(80, 80);
  const sway = frame === 0 ? 0 : 1;
  const weep = frame === 0 ? 0 : 1;

  // Bloated central mass, darker at the core.
  const mass = [
    [24, 40], [34, 32], [46, 32], [56, 40], [60, 52], [58, 64],
    [50, 72], [42, 74], [34, 72], [26, 64], [22, 52],
  ];
  fillPolygon(canvas, mass, C.slate800);
  fillPolygon(canvas, [[24, 40], [30, 34], [36, 34], [42, 40], [42, 48], [36, 52], [30, 48]], C.slate700);
  fillPolygon(canvas, [[46, 32], [52, 38], [52, 46], [46, 52], [40, 48]], C.tide900);

  // Pale, glistening underside.
  fillEllipse(canvas, 40, 52, 14, 10, C.parchment);
  fillEllipse(canvas, 36, 50, 6, 4, C.bone200);
  fillEllipse(canvas, 44, 54, 6, 4, C.bone200);

  // Lashing appendages that shift between frames.
  const left = [[20, 48], [12, 56], [8, 64], [6, 70], [10, 68], [16, 60], [22, 52]];
  const right = [[60, 48], [68, 56], [72, 64], [74, 70], [70, 68], [64, 60], [58, 52]];
  fillPolygon(canvas, left.map(([x, y]) => [x - sway, y]), C.slate900);
  fillPolygon(canvas, left.map(([x, y]) => [x - sway + 1, y + 1]), C.tide900);
  fillPolygon(canvas, right.map(([x, y]) => [x + sway, y]), C.slate900);
  fillPolygon(canvas, right.map(([x, y]) => [x + sway - 1, y + 1]), C.tide900);

  // Beady eyes and a gill slit.
  fillRect(canvas, 32, 42, 2, 1, C.void);
  fillRect(canvas, 46, 42, 2, 1, C.void);
  setPixel(canvas, 33, 42, C.bone100);
  setPixel(canvas, 47, 42, C.bone100);
  fillRect(canvas, 48, 46, 2, 8, C.void);
  fillRect(canvas, 47, 48, 1, 6, C.slate900);

  // Barnacles and salt on the mass.
  for (const [x, y] of [[28, 46], [32, 40], [48, 44], [52, 50]]) {
    setPixel(canvas, x, y, C.salt100);
  }
  fillEllipse(canvas, 30, 44, 2, 2, C.moss700);
  fillEllipse(canvas, 50, 52, 2, 2, C.moss700);

  // Brine weeping from the gill.
  for (const [x, y] of [[46 + weep, 54], [48 + weep, 56], [50 + weep, 54]]) {
    setPixel(canvas, x, y, C.tide300);
  }

  addOutline(canvas);
  return canvas;
}

function drawGlyphInteract() {
  const canvas = createCanvas(24, 24);
  // Door frame.
  fillRect(canvas, 4, 3, 10, 18, C.bone200);
  fillRect(canvas, 4, 3, 2, 18, C.bone100);
  fillRect(canvas, 12, 3, 2, 18, C.umber600);
  fillRect(canvas, 6, 5, 6, 14, C.slate900);
  fillRect(canvas, 6, 5, 1, 14, C.slate700);
  // Inward arrow.
  fillRect(canvas, 11, 11, 6, 2, C.brass300);
  fillPolygon(canvas, [[16, 8], [21, 12], [16, 16]], C.brass300);
  fillRect(canvas, 17, 10, 1, 1, C.brass500);
  setPixel(canvas, 18, 12, C.brass500);
  addOutline(canvas);
  return canvas;
}

function drawGlyphFirstAid() {
  const canvas = createCanvas(24, 24);
  fillEllipse(canvas, 12, 12, 9, 9, C.blood500);
  fillEllipse(canvas, 10, 10, 5, 5, C.blood300);
  fillEllipse(canvas, 14, 14, 5, 5, C.blood700);
  fillRect(canvas, 10, 5, 4, 14, C.bone200);
  fillRect(canvas, 5, 10, 14, 4, C.bone200);
  fillRect(canvas, 10, 5, 2, 14, C.bone100);
  fillRect(canvas, 5, 10, 14, 2, C.bone100);
  addOutline(canvas);
  return canvas;
}

function drawGlyphMap() {
  const canvas = createCanvas(24, 24);
  fillPolygon(canvas, [[3, 6], [9, 4], [9, 19], [3, 21]], C.parchment);
  fillPolygon(canvas, [[9, 4], [15, 7], [15, 21], [9, 19]], C.umber500);
  fillPolygon(canvas, [[15, 7], [21, 5], [21, 19], [15, 21]], C.parchment);
  strokeLine(canvas, 9, 4, 9, 19, C.umber700);
  strokeLine(canvas, 15, 7, 15, 21, C.umber700);
  // Dotted route and marker.
  for (const [x, y] of [[5, 17], [7, 15], [10, 14], [12, 12]]) {
    setPixel(canvas, x, y, C.umber700);
  }
  fillRect(canvas, 12, 8, 3, 3, C.brass500);
  setPixel(canvas, 13, 8, C.brass300);
  addOutline(canvas);
  return canvas;
}

function drawGlyphPack() {
  const canvas = createCanvas(24, 24);
  // Strap.
  strokeLine(canvas, 8, 9, 8, 4, C.umber700);
  strokeLine(canvas, 8, 4, 16, 4, C.umber700);
  strokeLine(canvas, 16, 4, 16, 9, C.umber700);
  // Satchel body.
  fillPolygon(canvas, [[5, 9], [19, 9], [21, 13], [21, 20], [3, 20], [3, 13]], C.umber600);
  fillPolygon(canvas, [[5, 9], [19, 9], [18, 14], [12, 16], [6, 14]], C.umber500);
  fillRect(canvas, 4, 17, 16, 3, C.umber700);
  // Buckle.
  fillRect(canvas, 10, 13, 4, 5, C.brass500);
  fillRect(canvas, 11, 14, 2, 3, C.brass300);
  setPixel(canvas, 11, 15, C.umber900);
  setPixel(canvas, 12, 15, C.umber900);
  addOutline(canvas);
  return canvas;
}

function packFrames(sprites, maxWidth = 256, padding = 2) {
  const frames = [];
  for (const sprite of sprites) {
    sprite.frames.forEach((canvas, index) => {
      frames.push({ name: `${sprite.id}#${index}`, canvas });
    });
  }
  const ordered = [...frames].sort((a, b) => b.canvas.height - a.canvas.height || b.canvas.width - a.canvas.width);
  let x = padding;
  let y = padding;
  let rowHeight = 0;
  let usedWidth = 0;
  for (const frame of ordered) {
    if (x + frame.canvas.width + padding > maxWidth) {
      x = padding;
      y += rowHeight + padding;
      rowHeight = 0;
    }
    frame.x = x;
    frame.y = y;
    x += frame.canvas.width + padding;
    rowHeight = Math.max(rowHeight, frame.canvas.height);
    usedWidth = Math.max(usedWidth, frame.x + frame.canvas.width + padding);
  }
  const usedHeight = y + rowHeight + padding;
  const width = maxWidth;
  let height = 1;
  while (height < usedHeight) height *= 2;
  return { frames, width, height };
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let index = 0; index < buffer.length; index++) {
    crc ^= buffer[index];
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let row = 0; row < height; row++) {
    raw[row * (stride + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + row * stride, stride).copy(raw, row * (stride + 1) + 1);
  }
  const compressed = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk("IHDR", header),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- Minimal PNG decoder (RGBA, bitDepth 8, colorType 6, no interlace) ----
// Converts the generated 96x96 RGBA sprite PNGs into the script's canvas
// shape ({ width, height, data: Uint8Array RGBA }).

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function unfilterScanline(line, prev, filter, bpp) {
  const stride = line.length;
  if (filter === 0) return;
  for (let i = 0; i < stride; i++) {
    const left = i >= bpp ? line[i - bpp] : 0;
    const up = prev[i];
    const upperLeft = i >= bpp ? prev[i - bpp] : 0;
    let v = line[i];
    if (filter === 1) v = (v + left) & 0xff;          // Sub
    else if (filter === 2) v = (v + up) & 0xff;       // Up
    else if (filter === 3) v = (v + ((left + up) >>> 1)) & 0xff;  // Average
    else if (filter === 4) v = (v + paeth(left, up, upperLeft)) & 0xff;   // Paeth
    line[i] = v;
  }
}

function decodePng(buffer) {
  let offset = 8; // skip PNG signature
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatParts = [];
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString("ascii");
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === "IDAT") {
      idatParts.push(data);
    }
    offset += 12 + length;
  }
  if (bitDepth !== 8 || colorType !== 6) {
    throw new Error(`Unsupported PNG: bitDepth=${bitDepth} colorType=${colorType} (need 8/6 RGBA)`);
  }
  const raw = inflateSync(Buffer.concat(idatParts));
  const bpp = 4;
  const stride = width * bpp;
  const out = new Uint8Array(width * height * 4);
  const prev = new Uint8Array(stride);
  let pos = 0;
  for (let row = 0; row < height; row++) {
    const filter = raw[pos++];
    const line = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) line[i] = raw[pos++];
    unfilterScanline(line, prev, filter, bpp);
    out.set(line, row * stride);
    prev.set(line);
  }
  return { width, height, data: out };
}

function loadSpritePng(name) {
  const buffer = readFileSync(resolve(SPRITES_DIR, `${name}.png`));
  return decodePng(buffer);
}

function buildSprites() {
  return [
    {
      id: "saltwatch.wretch",
      heightTiles: 1,
      anims: {
        idle: { frames: ["saltwatch.wretch#0", "saltwatch.wretch#1"], fps: 2, loop: true },
        attack: { frames: ["saltwatch.wretch#2", "saltwatch.wretch#3", "saltwatch.wretch#4"], fps: 12, loop: false },
        hurt: { frames: ["saltwatch.wretch#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("saltwatch-wretch-0"),
        loadSpritePng("saltwatch-wretch-1"),
        loadSpritePng("saltwatch-wretch-attack0"),
        loadSpritePng("saltwatch-wretch-attack1"),
        loadSpritePng("saltwatch-wretch-attack2"),
        loadSpritePng("saltwatch-wretch-hurt0"),
      ],
    },
    {
      id: "saltwatch.drowned",
      heightTiles: 1,
      anims: {
        idle: { frames: ["saltwatch.drowned#0", "saltwatch.drowned#1"], fps: 2, loop: true },
        attack: { frames: ["saltwatch.drowned#2", "saltwatch.drowned#3", "saltwatch.drowned#4"], fps: 12, loop: false },
        hurt: { frames: ["saltwatch.drowned#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("saltwatch-drowned-0"),
        loadSpritePng("saltwatch-drowned-1"),
        loadSpritePng("saltwatch-drowned-attack0"),
        loadSpritePng("saltwatch-drowned-attack1"),
        loadSpritePng("saltwatch-drowned-attack2"),
        loadSpritePng("saltwatch-drowned-hurt0"),
      ],
    },
    {
      id: "saltwatch.tide-husk",
      heightTiles: 1,
      anims: {
        idle: { frames: ["saltwatch.tide-husk#0", "saltwatch.tide-husk#1"], fps: 2, loop: true },
        attack: { frames: ["saltwatch.tide-husk#2", "saltwatch.tide-husk#3", "saltwatch.tide-husk#4"], fps: 12, loop: false },
        hurt: { frames: ["saltwatch.tide-husk#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("saltwatch-tide-husk-0"),
        loadSpritePng("saltwatch-tide-husk-1"),
        loadSpritePng("saltwatch-tide-husk-attack0"),
        loadSpritePng("saltwatch-tide-husk-attack1"),
        loadSpritePng("saltwatch-tide-husk-attack2"),
        loadSpritePng("saltwatch-tide-husk-hurt0"),
      ],
    },
    {
      id: "saltwatch.brine-crawler",
      heightTiles: 1,
      anims: {
        idle: { frames: ["saltwatch.brine-crawler#0", "saltwatch.brine-crawler#1"], fps: 2, loop: true },
        attack: { frames: ["saltwatch.brine-crawler#2", "saltwatch.brine-crawler#3", "saltwatch.brine-crawler#4"], fps: 12, loop: false },
        hurt: { frames: ["saltwatch.brine-crawler#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("saltwatch-brine-crawler-0"),
        loadSpritePng("saltwatch-brine-crawler-1"),
        loadSpritePng("saltwatch-brine-crawler-attack0"),
        loadSpritePng("saltwatch-brine-crawler-attack1"),
        loadSpritePng("saltwatch-brine-crawler-attack2"),
        loadSpritePng("saltwatch-brine-crawler-hurt0"),
      ],
    },
    {
      id: "thornhollow.tibicena",
      heightTiles: 1,
      anims: {
        idle: { frames: ["thornhollow.tibicena#0", "thornhollow.tibicena#1"], fps: 2, loop: true },
        attack: { frames: ["thornhollow.tibicena#2", "thornhollow.tibicena#3", "thornhollow.tibicena#4"], fps: 12, loop: false },
        hurt: { frames: ["thornhollow.tibicena#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("thornhollow-tibicena-0"),
        loadSpritePng("thornhollow-tibicena-1"),
        loadSpritePng("thornhollow-tibicena-attack0"),
        loadSpritePng("thornhollow-tibicena-attack1"),
        loadSpritePng("thornhollow-tibicena-attack2"),
        loadSpritePng("thornhollow-tibicena-hurt0"),
      ],
    },
    {
      id: "thornhollow.guacancha",
      heightTiles: 1,
      anims: {
        idle: { frames: ["thornhollow.guacancha#0", "thornhollow.guacancha#1"], fps: 2, loop: true },
        attack: { frames: ["thornhollow.guacancha#2", "thornhollow.guacancha#3", "thornhollow.guacancha#4"], fps: 12, loop: false },
        hurt: { frames: ["thornhollow.guacancha#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("thornhollow-guacancha-0"),
        loadSpritePng("thornhollow-guacancha-1"),
        loadSpritePng("thornhollow-guacancha-attack0"),
        loadSpritePng("thornhollow-guacancha-attack1"),
        loadSpritePng("thornhollow-guacancha-attack2"),
        loadSpritePng("thornhollow-guacancha-hurt0"),
      ],
    },
    {
      id: "thornhollow.anaga-witch",
      heightTiles: 1,
      anims: {
        idle: { frames: ["thornhollow.anaga-witch#0", "thornhollow.anaga-witch#1"], fps: 2, loop: true },
        attack: { frames: ["thornhollow.anaga-witch#2", "thornhollow.anaga-witch#3", "thornhollow.anaga-witch#4"], fps: 12, loop: false },
        hurt: { frames: ["thornhollow.anaga-witch#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("thornhollow-anaga-witch-0"),
        loadSpritePng("thornhollow-anaga-witch-1"),
        loadSpritePng("thornhollow-anaga-witch-attack0"),
        loadSpritePng("thornhollow-anaga-witch-attack1"),
        loadSpritePng("thornhollow-anaga-witch-attack2"),
        loadSpritePng("thornhollow-anaga-witch-hurt0"),
      ],
    },
    {
      id: "emberfall.timanfaya-devil",
      heightTiles: 1,
      anims: {
        idle: { frames: ["emberfall.timanfaya-devil#0", "emberfall.timanfaya-devil#1"], fps: 2, loop: true },
        attack: { frames: ["emberfall.timanfaya-devil#2", "emberfall.timanfaya-devil#3", "emberfall.timanfaya-devil#4"], fps: 12, loop: false },
        hurt: { frames: ["emberfall.timanfaya-devil#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("emberfall-timanfaya-devil-0"),
        loadSpritePng("emberfall-timanfaya-devil-1"),
        loadSpritePng("emberfall-timanfaya-devil-attack0"),
        loadSpritePng("emberfall-timanfaya-devil-attack1"),
        loadSpritePng("emberfall-timanfaya-devil-attack2"),
        loadSpritePng("emberfall-timanfaya-devil-hurt0"),
      ],
    },
    {
      id: "emberfall.guayota",
      heightTiles: 1,
      anims: {
        idle: { frames: ["emberfall.guayota#0", "emberfall.guayota#1"], fps: 2, loop: true },
        attack: { frames: ["emberfall.guayota#2", "emberfall.guayota#3", "emberfall.guayota#4"], fps: 12, loop: false },
        hurt: { frames: ["emberfall.guayota#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("emberfall-guayota-0"),
        loadSpritePng("emberfall-guayota-1"),
        loadSpritePng("emberfall-guayota-attack0"),
        loadSpritePng("emberfall-guayota-attack1"),
        loadSpritePng("emberfall-guayota-attack2"),
        loadSpritePng("emberfall-guayota-hurt0"),
      ],
    },
    {
      id: "emberfall.cinder-wisp",
      heightTiles: 1,
      anims: {
        idle: { frames: ["emberfall.cinder-wisp#0", "emberfall.cinder-wisp#1"], fps: 2, loop: true },
        attack: { frames: ["emberfall.cinder-wisp#2", "emberfall.cinder-wisp#3", "emberfall.cinder-wisp#4"], fps: 12, loop: false },
        hurt: { frames: ["emberfall.cinder-wisp#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("emberfall-cinder-wisp-0"),
        loadSpritePng("emberfall-cinder-wisp-1"),
        loadSpritePng("emberfall-cinder-wisp-attack0"),
        loadSpritePng("emberfall-cinder-wisp-attack1"),
        loadSpritePng("emberfall-cinder-wisp-attack2"),
        loadSpritePng("emberfall-cinder-wisp-hurt0"),
      ],
    },
    {
      id: "emberfall.ash-hound",
      heightTiles: 1,
      anims: {
        idle: { frames: ["emberfall.ash-hound#0", "emberfall.ash-hound#1"], fps: 2, loop: true },
        attack: { frames: ["emberfall.ash-hound#2", "emberfall.ash-hound#3", "emberfall.ash-hound#4"], fps: 12, loop: false },
        hurt: { frames: ["emberfall.ash-hound#5"], fps: 8, loop: false },
      },
      frames: [
        loadSpritePng("emberfall-ash-hound-0"),
        loadSpritePng("emberfall-ash-hound-1"),
        loadSpritePng("emberfall-ash-hound-attack0"),
        loadSpritePng("emberfall-ash-hound-attack1"),
        loadSpritePng("emberfall-ash-hound-attack2"),
        loadSpritePng("emberfall-ash-hound-hurt0"),
      ],
    },
    {
      id: "reagent.saltglass",
      heightTiles: 0.28,
      anims: { idle: { frames: ["reagent.saltglass#0", "reagent.saltglass#1"], fps: 2, loop: true } },
      frames: [drawSaltglass(0), drawSaltglass(1)],
    },
    {
      id: "prop.bell-stump",
      heightTiles: 0.7,
      anims: { idle: { frames: ["prop.bell-stump#0"], fps: 1, loop: true } },
      frames: [drawBellStump()],
    },
    {
      id: "saltwatch.pine",
      heightTiles: 1.6,
      anims: { idle: { frames: ["saltwatch.pine#0"], fps: 1, loop: true } },
      frames: [loadSpritePng("saltwatch-pine")],
    },
    {
      id: "saltwatch.bush",
      heightTiles: 0.6,
      anims: { idle: { frames: ["saltwatch.bush#0"], fps: 1, loop: true } },
      frames: [loadSpritePng("saltwatch-bush")],
    },
    {
      id: "saltwatch.rock",
      heightTiles: 0.45,
      anims: { idle: { frames: ["saltwatch.rock#0"], fps: 1, loop: true } },
      frames: [loadSpritePng("saltwatch-rock")],
    },
    {
      id: "effect.cast",
      heightTiles: 1,
      anims: { idle: { frames: ["effect.cast#0"], fps: 1, loop: true } },
      frames: [loadSpritePng("saltwatch-cast-effect")],
    },
    {
      id: "effect.hit",
      heightTiles: 1,
      anims: { idle: { frames: ["effect.hit#0"], fps: 1, loop: true } },
      frames: [loadSpritePng("saltwatch-hit-effect")],
    },
    {
      id: "ui.portrait.wayfarer",
      heightTiles: 1,
      anims: { idle: { frames: ["ui.portrait.wayfarer#0"], fps: 1, loop: true } },
      frames: [drawWayfarerPortrait()],
    },
    ...["interact", "first-aid", "map", "pack"].map((name, index) => {
      const drawers = [drawGlyphInteract, drawGlyphFirstAid, drawGlyphMap, drawGlyphPack];
      const id = `ui.glyph.${name}`;
      return {
        id,
        heightTiles: 1,
        anims: { idle: { frames: [`${id}#0`], fps: 1, loop: true } },
        frames: [drawers[index]()],
      };
    }),
  ];
}

function exportAtlas() {
  const sprites = buildSprites();
  const { frames, width, height } = packFrames(sprites);
  const atlas = new Uint8Array(width * height * 4);
  const frameData = {};

  for (const frame of frames) {
    const { canvas } = frame;
    for (let row = 0; row < canvas.height; row++) {
      const sourceStart = row * canvas.width * 4;
      const targetStart = ((frame.y + row) * width + frame.x) * 4;
      atlas.set(canvas.data.subarray(sourceStart, sourceStart + canvas.width * 4), targetStart);
    }
    frameData[frame.name] = {
      frame: { x: frame.x, y: frame.y, w: canvas.width, h: canvas.height },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: canvas.width, h: canvas.height },
      sourceSize: { w: canvas.width, h: canvas.height },
    };
  }

  const spritesData = {};
  for (const sprite of sprites) {
    spritesData[sprite.id] = { heightTiles: sprite.heightTiles, anims: sprite.anims };
  }

  const manifest = {
    frames: frameData,
    meta: {
      app: "arborea scripts/export-sprites.mjs",
      version: "1.0",
      image: "atlas.png",
      format: "RGBA8888",
      size: { w: width, h: height },
      scale: "1",
    },
    sprites: spritesData,
  };

  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, "atlas.png"), encodePng(width, height, atlas));
  writeFileSync(resolve(outDir, "atlas.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Exported ${sprites.length} sprites (${frames.length} frames) to ${width}x${height} atlas in public/sprites/`);
}

exportAtlas();
