#!/usr/bin/env node
// ab-compare.mjs - screenshot the game once per A/B texture set and build a side-by-side sheet
//
// Variants are texture sets built by `python3 scripts/asset-recipes.py ab-apply <name>` and loaded through
// ?ab=<name> (src/systems/assets.ts). `base` is the shipped set (no ?ab). Each variant is captured with
// scripts/snap.mjs (same boot as the BDD steps, title screen dismissed), then composed into one PNG with the
// variant name on each panel and a "noise" figure: mean neighbouring-pixel difference over the upper half of the
// 3D view (sky and far walls). It is a heuristic for the dither/aliasing shimmer, lower is calmer; it does not
// replace looking at the sheet.
//
// Usage:
//   node scripts/ab-compare.mjs --variants base,nodither
//   node scripts/ab-compare.mjs --variants base,a,b --size 960x540 --out /tmp/ab
//   node scripts/ab-compare.mjs --variants base,nodither --url http://localhost:5173 --extra "island=thornhollow"

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const args = process.argv.slice(2);
const opt = (n, d) => (args.includes(n) && args[args.indexOf(n) + 1] ? args[args.indexOf(n) + 1] : d);
const variants = opt("--variants", "").split(",").filter(Boolean);
if (variants.length < 2) {
  console.error("usage: node scripts/ab-compare.mjs --variants base,<name>[,<name>...] [--size WxH] [--url U] [--extra q=v] [--out DIR]");
  process.exit(2);
}
const size = opt("--size", "1280x720");
const outDir = resolve(opt("--out", join(process.env.TMPDIR || "/tmp", "arborea-ab")));
const extra = opt("--extra", "");
const url = opt("--url", "");
mkdirSync(outDir, { recursive: true });

const shots = [];
for (const v of variants) {
  const query = [v === "base" ? "" : `ab=${v}`, extra].filter(Boolean).join("&");
  const snapArgs = ["scripts/snap.mjs", "--size", size, "--label", `ab-${v}`, "--out", outDir];
  if (query) snapArgs.push("--query", query);
  if (url) snapArgs.push("--url", url);
  const out = execFileSync("node", snapArgs, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });
  const file = out.trim().split("\n").pop();
  shots.push({ name: v, file, b64: readFileSync(file).toString("base64") });
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const result = await page.evaluate(async (items) => {
    const imgs = await Promise.all(
      items.map(
        (s) =>
          new Promise((ok, fail) => {
            const i = new Image();
            i.onload = () => ok(i);
            i.onerror = () => fail(new Error(`cannot decode ${s.name}`));
            i.src = `data:image/png;base64,${s.b64}`;
          }),
      ),
    );
    const w = imgs[0].width;
    const h = imgs[0].height;
    const cols = Math.min(imgs.length, 2);
    const rows = Math.ceil(imgs.length / cols);
    const pad = 28;
    const c = document.createElement("canvas");
    c.width = cols * w;
    c.height = rows * (h + pad);
    const g = c.getContext("2d");
    g.fillStyle = "#111";
    g.fillRect(0, 0, c.width, c.height);
    g.font = "bold 16px sans-serif";
    const noise = [];
    imgs.forEach((img, k) => {
      const x = (k % cols) * w;
      const y = Math.floor(k / cols) * (h + pad);
      g.drawImage(img, x, y + pad);
      // upper half of the 3D view: x 16..1030, y 12..(h*0.45) at 1280x720, scaled
      const rx = Math.round(w * 0.0125), ry = Math.round(h * 0.017);
      const rw = Math.round(w * 0.79), rh = Math.round(h * 0.45);
      const t = document.createElement("canvas");
      t.width = rw; t.height = rh;
      const tg = t.getContext("2d");
      tg.drawImage(img, rx, ry, rw, rh, 0, 0, rw, rh);
      const d = tg.getImageData(0, 0, rw, rh).data;
      let sum = 0, n = 0;
      for (let yy = 0; yy < rh - 1; yy++)
        for (let xx = 0; xx < rw - 1; xx++) {
          const i = (yy * rw + xx) * 4;
          const r = i + 4, b = i + rw * 4;
          sum += Math.abs(d[i] - d[r]) + Math.abs(d[i + 1] - d[r + 1]) + Math.abs(d[i + 2] - d[r + 2]);
          sum += Math.abs(d[i] - d[b]) + Math.abs(d[i + 1] - d[b + 1]) + Math.abs(d[i + 2] - d[b + 2]);
          n += 6;
        }
      const score = sum / n;
      noise.push(score);
      g.fillStyle = "#e8d9a8";
      g.fillText(`${items[k].name}   noise ${score.toFixed(2)}`, x + 8, y + 19);
    });
    return { png: c.toDataURL("image/png").split(",")[1], noise };
  }, shots.map(({ name, b64 }) => ({ name, b64 })));
  const sheet = join(outDir, `ab-${variants.join("-vs-")}.png`);
  writeFileSync(sheet, Buffer.from(result.png, "base64"));
  variants.forEach((v, i) => console.log(`${v.padEnd(16)} noise ${result.noise[i].toFixed(2)}  ${shots[i].file}`));
  console.log(`sheet ${sheet}`);
} finally {
  await browser.close();
}
