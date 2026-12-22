// Deterministic procedural portrait exporter (Path B) for the companion roster.
// Draws 128x128 palette-indexed pixel busts from per-character parameters
// derived from docs/lore/characters/<island>/<slug>.md portrait briefs.
// Run with: npm run portraits:export
//
// Art rules (docs/assets/palette.md): 32-colour master palette, light from the
// upper-left, hard alpha, 1px `void` outline around the silhouette, no
// anti-aliasing.

import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "public/portraits");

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

// Skin triples: [mid, light, dark] on the umber/parchment ramp.
const SKIN_WARM = [C.umber600, C.umber500, C.umber700];
const SKIN_LIGHT = [C.umber500, C.parchment, C.umber600];

// Per-character draw parameters from the portrait briefs.
// bg/glint: backdrop + sparkle. coat/coatDark: garment. hood (optional):
// headwear replacing hair. hair/style: see drawHair. beard: [color] or null.
// accent: collar pin/chain glint. faceless: no facial features.
const CHARACTERS = {
  // Saltwatch
  "brannoc-tull": { bg: C.tide900, glint: C.salt100, coat: C.tide800, coatDark: C.tide900, skin: SKIN_WARM, hair: C.slate600, style: "short", beard: C.slate500, accent: C.brass500 },
  "dain-harrow": { bg: C.slate900, glint: C.tide700, coat: C.slate600, coatDark: C.slate700, skin: SKIN_WARM, hair: C.slate500, style: "buzz", beard: C.slate500, accent: C.brass500 },
  "edda-vane": { bg: C.tide800, glint: C.salt100, coat: C.tide700, coatDark: C.tide800, skin: SKIN_LIGHT, hair: C.bone200, style: "bound", beard: null, accent: C.brass300 },
  "ospra-kell": { bg: C.slate900, glint: C.brass300, coat: C.umber700, coatDark: C.slate700, skin: SKIN_WARM, hair: C.slate700, style: "oneSide", beard: null, accent: C.brass500 },
  // Briarwick
  "corin-brack": { bg: C.moss700, glint: C.void, coat: C.umber700, coatDark: C.umber800, skin: SKIN_LIGHT, hood: C.moss900, hair: C.umber800, style: "hood", beard: null, accent: C.bone200 },
  "fenlow": { bg: C.umber800, glint: C.blood500, coat: C.umber800, coatDark: C.umber900, skin: SKIN_WARM, hair: C.slate700, style: "short", beard: null, accent: C.bone200 },
  "maud-wick": { bg: C.moss900, glint: C.moss500, coat: C.moss700, coatDark: C.moss900, skin: SKIN_WARM, hair: C.umber800, style: "short", beard: null, accent: C.brass300 },
  "tessle-orr": { bg: C.umber600, glint: C.brass300, coat: C.umber600, coatDark: C.umber700, skin: SKIN_WARM, hair: C.umber700, style: "ringlets", beard: null, accent: C.brass500 },
  // Thornhollow
  "ivo-marrow": { bg: C.moss700, glint: C.moss300, coat: C.moss700, coatDark: C.moss900, skin: SKIN_WARM, hair: C.umber800, style: "bound", beard: null, accent: C.brass300 },
  "rook-tallow": { bg: C.umber800, glint: C.blood500, coat: C.umber800, coatDark: C.umber900, skin: SKIN_WARM, hair: C.slate600, style: "buzz", beard: null, accent: C.brass300 },
  "sella-quince": { bg: C.moss900, glint: C.moss500, coat: C.moss700, coatDark: C.moss900, skin: SKIN_WARM, hair: C.umber600, style: "bound", beard: null, accent: C.moss300 },
  "holloway": { bg: C.slate900, glint: C.brass500, coat: C.slate600, coatDark: C.slate700, skin: SKIN_WARM, hair: C.slate500, style: "buzz", beard: null, accent: C.brass500 },
  // Highmarch
  "bram-coalfoot": { bg: C.umber800, glint: C.brass300, coat: C.umber800, coatDark: C.umber900, skin: SKIN_WARM, hair: C.slate700, style: "short", beard: null, accent: C.brass500 },
  "jessa-ironhand": { bg: C.slate900, glint: C.blood500, coat: C.umber800, coatDark: C.umber900, skin: SKIN_WARM, hair: C.umber900, style: "bound", beard: null, accent: C.brass300 },
  "lorcan-pike": { bg: C.slate800, glint: C.brass300, coat: C.slate800, coatDark: C.slate900, skin: SKIN_LIGHT, hood: C.slate700, hair: C.umber700, style: "hood", beard: null, accent: C.bone200 },
  "vera-stell": { bg: C.slate900, glint: C.brass300, coat: C.slate600, coatDark: C.slate700, skin: SKIN_WARM, hair: C.slate500, style: "buzz", beard: null, accent: C.brass500 },
  "archivist-noll": { bg: C.umber700, glint: C.parchment, coat: C.umber700, coatDark: C.umber800, skin: SKIN_WARM, hair: C.slate700, style: "thin", beard: null, accent: C.parchment },
  // Emberfall
  "holt-ashby": { bg: C.umber800, glint: C.slate600, coat: C.slate600, coatDark: C.slate700, skin: SKIN_WARM, hair: C.slate600, style: "buzz", beard: null, accent: C.brass500 },
  "kesh-varn": { bg: C.umber700, glint: C.blood300, coat: C.umber700, coatDark: C.umber800, skin: SKIN_WARM, hair: C.umber900, style: "bound", beard: null, accent: C.brass300 },
  "orla-cinder": { bg: C.umber800, glint: C.blood500, coat: C.umber800, coatDark: C.umber900, skin: SKIN_WARM, hair: C.slate700, style: "bound", beard: null, accent: C.brass300 },
  "the-unhammered": { bg: C.slate950, glint: C.blood500, coat: C.slate800, coatDark: C.slate900, skin: [C.slate700, C.slate600, C.slate800], hair: null, style: "none", beard: null, accent: C.brass500, faceless: true },
  // Stillmere
  "brother-calden": { bg: C.slate900, glint: C.tide500, coat: C.slate700, coatDark: C.slate800, skin: SKIN_WARM, hair: C.slate500, style: "thin", beard: null, accent: C.brass500 },
  "mira-latewater": { bg: C.tide900, glint: C.slate700, coat: C.slate600, coatDark: C.slate700, skin: SKIN_WARM, hair: C.slate500, style: "buzz", beard: null, accent: C.brass500 },
  "nerissa-vale": { bg: C.tide900, glint: C.bone200, coat: C.tide700, coatDark: C.tide800, skin: SKIN_LIGHT, hair: C.umber700, style: "bound", beard: null, accent: C.brass300 },
  "tobin-marsh": { bg: C.tide800, glint: C.slate700, coat: C.umber700, coatDark: C.tide800, skin: SKIN_WARM, hair: C.umber800, style: "bound", beard: null, accent: C.bone200 },
  // Lumenfall
  "dario-voss": { bg: C.slate800, glint: C.blood300, coat: C.umber800, coatDark: C.umber900, skin: SKIN_WARM, hair: C.pitch, style: "bound", beard: null, accent: C.brass300 },
  "garrick-dune": { bg: C.tide900, glint: C.slate700, coat: C.slate600, coatDark: C.slate700, skin: SKIN_WARM, hair: C.slate500, style: "buzz", beard: null, accent: C.brass500 },
  "isolde-fen": { bg: C.moss900, glint: C.bone200, coat: C.moss700, coatDark: C.moss900, skin: SKIN_LIGHT, hair: C.umber800, style: "bound", beard: null, accent: C.brass300 },
  "master-quill": { bg: C.slate800, glint: C.brass300, coat: C.slate700, coatDark: C.slate800, skin: SKIN_WARM, hair: C.bone200, style: "bound", beard: null, accent: C.brass500 },
  "pella-sly": { bg: C.slate900, glint: C.brass300, coat: C.slate700, coatDark: C.slate800, skin: SKIN_LIGHT, hood: C.slate800, hair: C.umber700, style: "hood", beard: null, accent: C.bone200 },
  // Bonegate
  "anselm-crowe": { bg: C.bone200, glint: C.slate600, coat: C.bone200, coatDark: C.parchment, skin: SKIN_WARM, hair: C.bone200, style: "thin", beard: null, accent: C.brass300 },
  "rill": { bg: C.slate800, glint: C.bone100, coat: C.slate700, coatDark: C.slate800, skin: SKIN_WARM, hair: C.slate600, style: "bound", beard: null, accent: C.brass500 },
  "voss-gravewarden": { bg: C.bone200, glint: C.slate700, coat: C.slate600, coatDark: C.slate700, skin: SKIN_WARM, hair: C.bone200, style: "buzz", beard: null, accent: C.brass500 },
  "ysolde-sarn": { bg: C.bone200, glint: C.slate600, coat: C.umber600, coatDark: C.umber700, skin: SKIN_WARM, hair: C.bone200, style: "bound", beard: null, accent: C.brass300 },
  // Glassharbor
  "juniper-sable": { bg: C.tide900, glint: C.void, coat: C.tide800, coatDark: C.tide900, skin: SKIN_WARM, hair: C.umber900, style: "bound", beard: null, accent: C.brass300 },
  "lucien-marr": { bg: C.slate900, glint: C.blood300, coat: C.slate700, coatDark: C.slate800, skin: SKIN_WARM, hair: C.umber900, style: "bound", beard: null, accent: C.brass500 },
  "maren-thea": { bg: C.umber800, glint: C.brass300, coat: C.umber800, coatDark: C.umber900, skin: SKIN_WARM, hair: C.umber900, style: "bound", beard: null, accent: C.brass500 },
  // Mournhaven
  "cael-oss": { bg: C.pitch, glint: C.slate700, coat: C.slate600, coatDark: C.slate700, skin: SKIN_WARM, hair: C.slate600, style: "buzz", beard: null, accent: C.brass500 },
  "nadia-vey": { bg: C.umber900, glint: C.blood500, coat: C.umber900, coatDark: C.umber800, skin: SKIN_WARM, hair: C.umber900, style: "bound", beard: null, accent: C.brass300 },
  "sister-morrow": { bg: C.pitch, glint: C.bone200, coat: C.umber900, coatDark: C.pitch, skin: SKIN_LIGHT, hair: C.umber900, style: "bound", beard: null, accent: C.bone200 },
};

const SIZE = 128;

function createCanvas() {
  return { width: SIZE, height: SIZE, data: new Uint8Array(SIZE * SIZE * 4) };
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

// Trapezoid via scanline interpolation between top and bottom edges.
function fillTrapezoid(canvas, topY, bottomY, topHalf, bottomHalf, cx, color) {
  for (let y = Math.round(topY); y <= Math.round(bottomY); y++) {
    const t = (y - topY) / Math.max(1, bottomY - topY);
    const half = topHalf + (bottomHalf - topHalf) * t;
    fillRect(canvas, cx - half, y, half * 2, 1, color);
  }
}

const HEAD = { cx: 64, cy: 52, rx: 20, ry: 24 };

function drawHead(canvas, spec, outlined) {
  const [mid, light, dark] = spec.skin;
  const grow = outlined ? 1 : 0;
  if (outlined) {
    fillEllipse(canvas, HEAD.cx, HEAD.cy, HEAD.rx + grow, HEAD.ry + grow, C.void);
    return;
  }
  fillEllipse(canvas, HEAD.cx, HEAD.cy, HEAD.rx, HEAD.ry, mid);
  // Upper-left light, lower-right shadow.
  fillEllipse(canvas, HEAD.cx - 5, HEAD.cy - 7, 10, 11, light);
  fillEllipse(canvas, HEAD.cx + 9, HEAD.cy + 8, 9, 12, dark);
}

function drawShoulders(canvas, spec, outlined) {
  if (outlined) {
    fillTrapezoid(canvas, 90, SIZE - 1, 33, 50, 64, C.void);
    return;
  }
  fillTrapezoid(canvas, 92, SIZE - 1, 31, 48, 64, spec.coat);
  // Right-side shadow under upper-left light.
  for (let y = 92; y < SIZE; y++) {
    const t = (y - 92) / (SIZE - 1 - 92);
    const half = 31 + (48 - 31) * t;
    fillRect(canvas, 64 + half * 0.35, y, half * 0.65, 1, spec.coatDark);
  }
  // Collar band.
  fillRect(canvas, 52, 92, 24, 3, spec.coatDark);
}

function drawNeck(canvas, spec) {
  const [, , dark] = spec.skin;
  fillRect(canvas, 57, 78, 14, 16, spec.skin[0]);
  fillRect(canvas, 66, 78, 5, 16, dark);
}

function drawHair(canvas, spec) {
  const { style, hair } = spec;
  if (style === "none" || hair === null) return;
  switch (style) {
    case "short":
      fillEllipse(canvas, 64, 34, 21, 11, hair);
      fillRect(canvas, 45, 40, 3, 8, hair);
      fillRect(canvas, 80, 40, 3, 8, hair);
      break;
    case "buzz":
      fillEllipse(canvas, 64, 36, 20, 7, hair);
      break;
    case "bound":
      fillEllipse(canvas, 64, 35, 20, 9, hair);
      fillEllipse(canvas, 64, 25, 4, 3, hair); // knot
      break;
    case "ringlets":
      fillEllipse(canvas, 64, 34, 21, 10, hair);
      fillEllipse(canvas, 44, 44, 5, 6, hair);
      fillEllipse(canvas, 84, 44, 5, 6, hair);
      fillEllipse(canvas, 52, 27, 5, 4, hair);
      fillEllipse(canvas, 76, 27, 5, 4, hair);
      break;
    case "oneSide":
      fillEllipse(canvas, 56, 34, 14, 11, hair);
      fillRect(canvas, 45, 40, 3, 9, hair);
      break;
    case "thin":
      fillEllipse(canvas, 64, 31, 17, 5, hair);
      fillRect(canvas, 45, 38, 3, 9, hair);
      fillRect(canvas, 80, 38, 3, 9, hair);
      break;
    case "hood":
      // Hood is drawn around the face in drawHood instead.
      break;
  }
}

function drawHood(canvas, spec, outlined) {
  const hood = spec.hood ?? spec.coat;
  if (outlined) {
    fillEllipse(canvas, 64, 50, 28, 31, C.void);
    fillRect(canvas, 41, 76, 46, 18, C.void); // drape to shoulders
    return;
  }
  fillEllipse(canvas, 64, 50, 27, 30, hood);
  fillRect(canvas, 42, 76, 44, 18, hood); // drape connecting hood to shoulders
  // Face opening with a 2px void rim.
  fillEllipse(canvas, 64, 54, 18, 21, C.void);
  fillEllipse(canvas, 64, 56, 16, 19, spec.skin[0]);
  // Upper-left light inside the opening.
  fillEllipse(canvas, 60, 50, 8, 9, spec.skin[1]);
  fillEllipse(canvas, 72, 62, 7, 9, spec.skin[2]);
}

function drawFace(canvas, spec) {
  if (spec.faceless) {
    // Ash where a face should be: a few specks, no features.
    const specks = [C.slate800, C.slate600, C.slate800, C.slate500];
    const spots = [[58, 46], [70, 52], [62, 60], [74, 44]];
    spots.forEach(([x, y], i) => fillRect(canvas, x, y, 2, 1, specks[i]));
    return;
  }
  const [, , dark] = spec.skin;
  // Brow shadow.
  fillRect(canvas, 54, 46, 7, 1, dark);
  fillRect(canvas, 67, 46, 7, 1, dark);
  // Eyes.
  fillRect(canvas, 56, 49, 3, 2, C.void);
  fillRect(canvas, 69, 49, 3, 2, C.void);
  // Nose.
  fillRect(canvas, 63, 52, 1, 5, dark);
  fillRect(canvas, 62, 56, 3, 1, dark);
  // Mouth (hidden under a beard).
  if (!spec.beard) fillRect(canvas, 61, 62, 6, 1, dark);
  // Cheek shadow, lower right.
  fillRect(canvas, 78, 46, 3, 16, dark);
}

function drawBeard(canvas, spec) {
  if (!spec.beard) return;
  fillEllipse(canvas, 64, 64, 13, 9, spec.beard);
}

function drawAccent(canvas, spec) {
  if (!spec.accent) return;
  fillRect(canvas, 61, 93, 3, 2, spec.accent);
  fillRect(canvas, 62, 93, 1, 1, C.bone100);
}

function drawBackground(canvas, spec) {
  fillRect(canvas, 0, 0, SIZE, SIZE, spec.bg);
  // Glint sparkles, upper right.
  const gx = 100;
  const gy = 18;
  fillRect(canvas, gx, gy, 1, 3, spec.glint);
  fillRect(canvas, gx - 1, gy + 1, 3, 1, spec.glint);
  fillRect(canvas, gx + 12, gy + 9, 1, 2, spec.glint);
  fillRect(canvas, gx + 11, gy + 9, 3, 1, spec.glint);
}

function drawPortrait(spec) {
  const canvas = createCanvas();
  drawBackground(canvas, spec);
  // Void outline pass first (silhouette rim), then the fills on top.
  drawShoulders(canvas, spec, true);
  drawHead(canvas, spec, true);
  if (spec.style === "hood") drawHood(canvas, spec, true);
  drawShoulders(canvas, spec, false);
  if (spec.style === "hood") {
    drawHood(canvas, spec, false);
  } else {
    drawNeck(canvas, spec);
    drawHead(canvas, spec, false);
    drawHair(canvas, spec);
  }
  drawFace(canvas, spec);
  drawBeard(canvas, spec);
  drawAccent(canvas, spec);
  return canvas;
}

// --- PNG encoding (same pattern as scripts/export-sprites.mjs) ---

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

// --- Contact sheet for QA ---

function buildContactSheet(slugs, portraits) {
  const cols = 8;
  const rows = Math.ceil(slugs.length / cols);
  const sheet = createCanvas();
  sheet.width = cols * SIZE;
  sheet.height = rows * SIZE;
  sheet.data = new Uint8Array(sheet.width * sheet.height * 4);
  slugs.forEach((slug, index) => {
    const portrait = portraits.get(slug);
    const ox = (index % cols) * SIZE;
    const oy = Math.floor(index / cols) * SIZE;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const from = (y * SIZE + x) * 4;
        const to = ((oy + y) * sheet.width + ox + x) * 4;
        sheet.data[to] = portrait.data[from];
        sheet.data[to + 1] = portrait.data[from + 1];
        sheet.data[to + 2] = portrait.data[from + 2];
        sheet.data[to + 3] = 255;
      }
    }
  });
  return sheet;
}

function main() {
  mkdirSync(outDir, { recursive: true });
  const slugs = Object.keys(CHARACTERS);
  const portraits = new Map();
  for (const slug of slugs) {
    const canvas = drawPortrait(CHARACTERS[slug]);
    portraits.set(slug, canvas);
    writeFileSync(resolve(outDir, `${slug}.png`), encodePng(SIZE, SIZE, canvas.data));
  }
  const sheet = buildContactSheet(slugs, portraits);
  writeFileSync("/tmp/opencode/portrait-contact-sheet.png", encodePng(sheet.width, sheet.height, sheet.data));
  console.log(`Wrote ${slugs.length} portraits to public/portraits/`);
  console.log("Contact sheet: /tmp/opencode/portrait-contact-sheet.png");
}

main();
