import { readFile, readdir, writeFile, mkdir, rm } from "fs/promises";
import { join, basename, extname } from "path";
import { marked } from "marked";

const SRC = "docs/wiki";
const OUT = process.argv[2] || "dist/wiki";

const NAV = [
  { href: "index.html", title: "Home" },
  { href: "how-it-s-made.html", title: "How it’s made" },
  { href: "islands.html", title: "Islands" },
  { href: "creatures.html", title: "Creatures" },
  { href: "companions.html", title: "Companions" },
  { href: "items.html", title: "Items & reagents" },
  { href: "spells.html", title: "Spells & Resonance" },
  { href: "progression.html", title: "Progression" },
];

const CSS = `
* { box-sizing: border-box; }
html { background: #161411; color: #e8dcc8; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
body { margin: 0; line-height: 1.6; }
.wrap { max-width: 820px; margin: 0 auto; padding: 0 20px; }
header { background: #0e0d0c; border-bottom: 1px solid #3a352f; padding: 18px 0; }
header .wrap { display: flex; align-items: center; gap: 12px; }
.logo { color: #d9b26b; text-decoration: none; font-weight: bold; font-size: 1.25rem; letter-spacing: 0.05em; }
.logo span { color: #8a9ea3; font-weight: normal; }
nav { background: #161411; border-bottom: 1px solid #3a352f; }
nav ul { display: flex; flex-wrap: wrap; gap: 0; margin: 0; padding: 0; list-style: none; }
nav li { flex: 1; min-width: 130px; text-align: center; border-right: 1px solid #3a352f; }
nav li:last-child { border-right: none; }
nav a { display: block; padding: 12px 4px; color: #b9ad93; text-decoration: none; font-size: 0.85rem; border-bottom: 2px solid transparent; }
nav a:hover, nav a:focus { color: #e8dcc8; border-bottom-color: #d9b26b; background: #1f1c17; }
nav a.active { color: #d9b26b; border-bottom-color: #d9b26b; }
main { padding: 28px 0 60px; }
h1 { font-size: 1.75rem; margin: 0 0 8px; letter-spacing: 0.03em; border-bottom: 1px solid #3a352f; padding-bottom: 8px; }
h2 { font-size: 1.25rem; margin: 30px 0 10px; color: #d9b26b; }
h3 { font-size: 1.05rem; margin: 22px 0 8px; color: #b9ad93; }
p { margin: 0 0 14px; }
a { color: #8a9ea3; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: 2px; }
a:hover { color: #d9b26b; }
ul, ol { margin: 8px 0 16px; padding-left: 22px; }
li { margin: 4px 0; }
table { border-collapse: collapse; width: 100%; margin: 14px 0; font-size: 0.9rem; }
th, td { border: 1px solid #3a352f; padding: 6px 8px; text-align: left; }
th { background: #1f1c17; color: #d9b26b; }
blockquote { border-left: 3px solid #5a4a3c; margin: 14px 0; padding: 8px 16px; font-style: italic; color: #b9ad93; }
code { background: #24211c; color: #8a9ea3; padding: 1px 6px; border-radius: 3px; font-size: 0.9em; }
pre { background: #24211c; border: 1px solid #3a352f; padding: 12px; overflow-x: auto; }
pre code { background: transparent; color: #e8dcc8; padding: 0; }
hr { border: none; border-top: 1px solid #3a352f; margin: 26px 0; }
footer { color: #8a9ea3; font-size: 0.8rem; padding: 26px 0 40px; border-top: 1px solid #3a352f; }
footer a { color: #b9ad93; }
blockquote > p { margin: 0; }
`;

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function addAnchorIds(html) {
  // marked doesn't add ids to headings; we add them for in-page linking
  return html.replace(/<h([1-3])>(.*?)<\/h[1-3]>/g, (m, level, inner) => {
    const id = slugify(inner.replace(/<[^>]*>/g, ""));
    return `<h${level} id="${id}">${inner}<a class="anchor" href="#${id}">#</a></h${level}>`;
  });
}

function pageHtml(title, body, active) {
  const nav = NAV.map((n) => {
    const a = n.href === active ? ' class="active"' : "";
    return `<li><a${a} href="${n.href}">${n.title}</a></li>`;
  }).join("");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — Arborea Wiki</title>
<style>${CSS}</style>
</head>
<body>
<header><div class="wrap"><a class="logo" href="index.html">Arborea <span>Wiki</span></a></div></header>
<nav><ul>${nav}</ul></nav>
<main class="wrap">${body}</main>
<footer class="wrap"><p>Part of <a href="https://nmwael.github.io/arborea/">Arborea</a> — original dungeon crawler inspired by <em>Ishar 2</em>. All art, text, and audio original.</p></footer>
</body>
</html>`;
}

(async () => {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  const files = (await readdir(SRC)).filter((f) => extname(f) === ".md").sort();

  for (const file of files) {
    const srcPath = join(SRC, file);
    const md = await readFile(srcPath, "utf8");
    const name = basename(file, ".md");
    const outName = name === "index" ? "index.html" : `${name}.html`;
    const active = outName;
    const displayName = name === "index" ? "Home" : name.replace(/-/g, " ");

    const htmlBody = marked.parse(md);
    const outHtml = pageHtml(displayName, addAnchorIds(htmlBody), active);

    await writeFile(join(OUT, outName), outHtml);
    console.log(`built ${outName}`);
  }

  console.log(`wiki written to ${OUT}/ (${files.length} pages)`);
})();
