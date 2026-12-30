#!/usr/bin/env node
// nim-models.mjs - live NVIDIA NIM health -> model suggestions per task profile
//
// Reads the public fleet table from https://nimstats.aathil.com (Markdown view,
// no auth), joins it with the model IDs OpenCode knows (`opencode models`),
// ranks usable models per task profile, and checks the models pinned in
// .opencode/agents/*.md. Built for the thin-delegator `build` agent: compact
// output, cached per the site's guidance (probes run ~every 10 minutes).
//
// Usage:
//   node scripts/nim-models.mjs                 summary + suggestions + pin check
//   node scripts/nim-models.mjs --profile code  top 5 for one profile
//   node scripts/nim-models.mjs --agent qa      best model for one agent
//   node scripts/nim-models.mjs --check         pin check only; exit 1 if a pin is not Healthy
//   node scripts/nim-models.mjs --json          machine-readable result
//   node scripts/nim-models.mjs --plan          balanced model per agent (spreads load across healthy models)
//   node scripts/nim-models.mjs --apply         re-pin personas to the first healthy model in their preference list
//                                               (agent files hot-reload, so a running session picks it up; --dry-run to preview)
//   node scripts/nim-models.mjs --down <id|agent> [min]  quarantine a model locally after a 429/timeout (default 20 min)
//   node scripts/nim-models.mjs --refresh       ignore caches
//
// Profiles: orchestrator (build), code (persona subagents), batch (lore-writer,
// docs-worker), fast (explore). Scores are heuristics; see PROFILE_WEIGHTS.

import { execFile } from "node:child_process";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const FLEET_URL = "https://nimstats.aathil.com/.md";
const FLEET_TTL_MS = 5 * 60 * 1000;
const MODELS_TTL_MS = 24 * 60 * 60 * 1000;
const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const AGENT_DIR = join(REPO_ROOT, ".opencode", "agents");
const CACHE_DIR = join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "arborea");

// Endpoints that are not general chat/coding models.
const NON_CHAT = /translate|safety|guard|calibration|embed|rerank|asr|tts/i;

const PROFILE_WEIGHTS = {
  // size = parameter-count proxy for capability; ttft = responsiveness;
  // tps = sustained throughput; uptime = recent reliability.
  orchestrator: { size: 0.5, ttft: 0.2, tps: 0.1, uptime: 0.2 },
  code: { size: 0.45, ttft: 0.1, tps: 0.25, uptime: 0.2 },
  batch: { size: 0.15, ttft: 0.1, tps: 0.45, uptime: 0.3 },
  fast: { size: 0.1, ttft: 0.5, tps: 0.2, uptime: 0.2 },
};

const AGENT_PROFILE = {
  build: "orchestrator",
  plan: "orchestrator",
  explore: "fast",
  "lore-writer": "batch",
  "docs-worker": "batch",
};
const profileFor = (agent) => AGENT_PROFILE[agent] ?? "code";

// Ordered preference per pinned persona; --apply picks the first one that is currently usable.
// build is not listed: it inherits the session model. Every persona carries a pin so none falls back to a stale default.
const Q4 = "nvidia/qwen/qwen4-35b-a3b";
const SUPER = "nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b";
const LIGHT = "nvidia/nvidia/nemotron-3.5-lightning-30b-a3b";
const NANO = "nvidia/nvidia/nemotron-3-nano-omni-30b-a3b-reasoning";
const PREFERENCES = {
  developer: [Q4, SUPER, LIGHT, NANO],
  ui: [Q4, SUPER, LIGHT, NANO],
  qa: [Q4, SUPER, LIGHT, NANO],
  tooling: [LIGHT, Q4, NANO, SUPER],
  sound: [LIGHT, Q4, NANO, SUPER],
  "lore-writer": [LIGHT, Q4, SUPER, NANO],
  "docs-worker": [LIGHT, Q4, SUPER, NANO],
};

const STATUS_FACTOR = { Healthy: 1, Busy: 0.6 };

// ---------- args ----------
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const refresh = flag("--refresh");

// ---------- cache helpers ----------
async function cached(file, ttl, produce) {
  const path = join(CACHE_DIR, file);
  try {
    const s = await stat(path);
    if (!refresh && Date.now() - s.mtimeMs < ttl) return { data: await readFile(path, "utf8"), stale: false };
  } catch {}
  try {
    const data = await produce();
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(path, data);
    return { data, stale: false };
  } catch (err) {
    try {
      return { data: await readFile(path, "utf8"), stale: true, error: String(err.message || err) };
    } catch {
      return { data: "", stale: true, error: String(err.message || err) };
    }
  }
}

async function fetchFleet() {
  const res = await fetch(FLEET_URL, {
    headers: { Accept: "text/markdown", "User-Agent": "arborea-harness" },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`nimstats HTTP ${res.status}`);
  return res.text();
}

function listOpencodeModels() {
  return new Promise((ok, fail) => {
    execFile("opencode", ["models"], { timeout: 90000, maxBuffer: 4 << 20 }, (err, stdout) => {
      if (err) return fail(err);
      const ids = stdout.split("\n").map((l) => l.trim()).filter((l) => /^[\w.-]+\/\S+$/.test(l));
      if (!ids.length) return fail(new Error("opencode models returned no ids"));
      ok(ids.join("\n"));
    });
  });
}

// ---------- parsing ----------
function parseFleet(md) {
  const meta = {};
  for (const [key, re] of [
    ["state", /\*\*Fleet state:\*\*\s*(.+)/],
    ["lastProbe", /\*\*Last probe:\*\*\s*(\S+)/],
    ["recommended", /## Recommended endpoint right now\s+\*\*([^*]+)\*\*/],
  ]) {
    const m = md.match(re);
    if (m) meta[key] = m[1].trim();
  }
  const rows = [];
  const lines = md.split("\n");
  const head = lines.findIndex((l) => /^\|\s*Model\s*\|\s*Provider\s*\|\s*Status/.test(l));
  if (head >= 0) {
    const cols = lines[head].split("|").slice(1, -1).map((c) => c.trim().toLowerCase());
    for (const line of lines.slice(head + 2)) {
      if (!line.startsWith("|")) break;
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      const get = (prefix) => cells[cols.findIndex((c) => c.startsWith(prefix))] ?? "";
      const num = (s) => Number.parseFloat(String(s).replace(/[%,]/g, "")) || 0;
      rows.push({
        name: get("model"),
        provider: get("provider"),
        status: get("status"),
        uptime: num(get("uptime")),
        ttftMs: num(get("ttft")),
        tps: num(get("throughput")),
        congestion: num(get("congestion")),
      });
    }
  }
  return { meta, rows };
}

function sizeB(name) {
  // Largest "<n>b" token (e.g. 120b-a12b -> 120, e4b -> 4). Unknown -> null.
  const nums = [...name.toLowerCase().matchAll(/(?:^|[-_.e])(\d+(?:\.\d+)?)b(?=$|[-_.])/g)].map((m) => Number(m[1]));
  return nums.length ? Math.max(...nums) : null;
}

function score(row, profile) {
  const w = PROFILE_WEIGHTS[profile];
  const size = row.sizeB == null ? 0.3 : Math.log2(row.sizeB + 1) / Math.log2(551);
  const ttft = row.ttftMs > 0 ? 1 / (1 + row.ttftMs / 500) : 0;
  const tps = Math.min(row.tps / 150, 1);
  const uptime = row.uptime / 100;
  const base = w.size * size + w.ttft * ttft + w.tps * tps + w.uptime * uptime;
  return base * (STATUS_FACTOR[row.status] ?? 0) * (1 - row.congestion / 100);
}

async function readPins() {
  const pins = [];
  let files = [];
  try {
    files = (await readdir(AGENT_DIR)).filter((f) => f.endsWith(".md"));
  } catch {}
  for (const f of files) {
    const text = await readFile(join(AGENT_DIR, f), "utf8");
    const fm = text.match(/^---\n([\s\S]*?)\n---/);
    const model = fm?.[1].match(/^model:\s*(\S+)/m)?.[1];
    pins.push({ agent: f.replace(/\.md$/, ""), model: model ?? null });
  }
  return pins;
}

// ---------- main ----------
const fleetRes = await cached("nim-fleet.md", FLEET_TTL_MS, fetchFleet);
const modelsRes = await cached("opencode-models.txt", MODELS_TTL_MS, listOpencodeModels);
const { meta, rows: fleetRows } = parseFleet(fleetRes.data);
const ocIds = modelsRes.data.split("\n").filter(Boolean);
const idFor = (name) => ocIds.find((id) => id.split("/").pop() === name) ?? `nvidia/nvidia/${name}`;

const rows = fleetRows
  .filter((r) => r.name && !NON_CHAT.test(r.name))
  .map((r) => ({ ...r, id: idFor(r.name), sizeB: sizeB(r.name) }));

// Local quarantine: models that just returned a 429/timeout, whatever the fleet table says.
const DOWN_FILE = join(CACHE_DIR, "nim-down.json");
async function readDown() {
  try {
    const all = JSON.parse(await readFile(DOWN_FILE, "utf8"));
    return Object.fromEntries(Object.entries(all).filter(([, until]) => until > Date.now()));
  } catch {
    return {};
  }
}
const down = await readDown();
for (const r of rows) if (r.id && down[r.id]) r.status = "Quarantined";

const ranked = Object.fromEntries(
  Object.keys(PROFILE_WEIGHTS).map((p) => [
    p,
    rows
      .map((r) => ({ ...r, score: score(r, p) }))
      .filter((r) => r.score > 0 && r.id)
      .sort((a, b) => b.score - a.score),
  ]),
);

const pins = (await readPins()).map((p) => {
  const profile = profileFor(p.agent);
  if (!p.model) return { ...p, profile, status: "inherits session model" };
  const row = rows.find((r) => r.id === p.model || r.name === p.model.split("/").pop());
  const status = row ? row.status : p.model.startsWith("nvidia/") ? "not tracked" : "not NIM";
  const best = ranked[profile][0];
  const suggest = row && row.status === "Healthy" ? null : best && best.id !== p.model ? best.id : null;
  return { ...p, profile, status, uptime: row?.uptime, suggest };
});
const badPins = pins.filter((p) => p.model && p.status !== "Healthy" && p.status !== "not NIM");

const warnings = [];
if (fleetRes.stale) warnings.push(`nimstats unreachable (${fleetRes.error}); ${fleetRes.data ? "using stale cache" : "no data"}`);
if (modelsRes.stale) warnings.push(`opencode models unavailable (${modelsRes.error}); ${modelsRes.data ? "using stale cache" : "cannot map ids"}`);

const result = { source: FLEET_URL, ...meta, warnings, models: rows, ranked, pins, badPins };

const fmtRow = (r) =>
  `${r.id ?? r.name}  ${r.status}  up ${r.uptime.toFixed(0)}%  ttft ${r.ttftMs}ms  ${r.tps}tok/s  cong ${r.congestion}%`;

// Balanced assignment: NIM rate-limits per endpoint, so pinning every persona to one model
// produces 429s. Greedy: each agent takes the best-scoring healthy model for its profile,
// discounted 15% per agent already on that model. `build` keeps the session model, counted
// against the top orchestrator pick.
function planAssignment() {
  const load = new Map();
  const bump = (id) => load.set(id, (load.get(id) ?? 0) + 1);
  const top = ranked.orchestrator[0];
  if (top) bump(top.id);
  const agents = pins.map((p) => p.agent).filter((a) => !["build", "plan", "explore"].includes(a));
  const order = ["developer", "qa", "ui", "integrator", "content", "tooling", "sound", "docs-worker", "lore-writer"];
  agents.sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));
  const plan = [];
  for (const agent of agents) {
    const profile = profileFor(agent);
    const pick = ranked[profile]
      .filter((r) => r.status === "Healthy")
      .map((r) => ({ r, adj: r.score / (1 + 0.15 * (load.get(r.id) ?? 0)) }))
      .sort((a, b) => b.adj - a.adj)[0]?.r;
    if (!pick) continue;
    bump(pick.id);
    plan.push({ agent, profile, model: pick.id, current: pins.find((p) => p.agent === agent)?.model ?? null });
  }
  return plan;
}

async function applyPins() {
  const dry = flag("--dry-run");
  if (fleetRes.stale && !fleetRes.data) {
    console.log("no fleet data; pins unchanged");
    return;
  }
  const usable = (id, ok) => rows.find((r) => r.id === id && ok.includes(r.status));
  for (const [agent, prefs] of Object.entries(PREFERENCES)) {
    const path = join(AGENT_DIR, `${agent}.md`);
    let text;
    try {
      text = await readFile(path, "utf8");
    } catch {
      continue;
    }
    const current = text.match(/^model:[ \t]*(\S+)/m)?.[1];
    const pick = prefs.find((id) => usable(id, ["Healthy"])) ?? prefs.find((id) => usable(id, ["Healthy", "Busy"]));
    if (!pick) {
      console.log(`  ${agent.padEnd(12)} no usable model; keeping ${current ?? "session model"}`);
      continue;
    }
    if (pick === current) continue;
    if (!current) continue; // never add a pin to a persona that inherits the session model
    if (!dry) await writeFile(path, text.replace(/^(model:[ \t]*)\S+/m, `$1${pick}`));
    console.log(`  ${agent.padEnd(12)} ${current} -> ${pick}${dry ? "  (dry run)" : ""}`);
  }
  console.log("apply done" + (Object.keys(down).length ? ` (quarantined: ${Object.keys(down).join(", ")})` : ""));
}

if (flag("--apply")) {
  await applyPins();
} else if (opt("--down")) {
  const arg = opt("--down");
  const id = pins.find((p) => p.agent === arg)?.model ?? arg; // an agent name resolves to its current pin
  const minutes = Number(args[args.indexOf("--down") + 2]) || 20;
  if (!ocIds.includes(id)) {
    console.error(`unknown model id ${id}`);
    process.exit(2);
  }
  down[id] = Date.now() + minutes * 60000;
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(DOWN_FILE, JSON.stringify(down));
  console.log(`quarantined ${id} for ${minutes} min; run --apply to re-pin`);
} else if (flag("--plan")) {
  console.log(`NIM fleet: ${meta.state ?? "unknown"} · last probe ${meta.lastProbe ?? "?"}`);
  console.log("balanced plan (build keeps the session model):");
  for (const p of planAssignment()) {
    console.log(`  ${p.agent.padEnd(12)} ${p.profile.padEnd(8)} ${p.model}${p.current === p.model ? "  (already pinned)" : p.current ? `  (now ${p.current})` : "  (now: session model)"}`);
  }
} else if (flag("--json")) {
  console.log(JSON.stringify(result, null, 2));
} else if (opt("--agent")) {
  const agent = opt("--agent");
  const profile = profileFor(agent);
  const best = ranked[profile][0];
  const pin = pins.find((p) => p.agent === agent);
  console.log(`agent ${agent} (profile ${profile}) pinned: ${pin?.model ?? "none (session model)"}${pin?.model ? ` [${pin.status}]` : ""}`);
  console.log(best ? `best now: ${fmtRow(best)}` : "best now: no healthy NIM model for this profile");
} else if (opt("--profile")) {
  const p = opt("--profile");
  if (!ranked[p]) {
    console.error(`unknown profile ${p}; use ${Object.keys(PROFILE_WEIGHTS).join("|")}`);
    process.exit(2);
  }
  ranked[p].slice(0, 5).forEach((r, i) => console.log(`${i + 1}) ${fmtRow(r)}`));
} else {
  console.log(`NIM fleet: ${meta.state ?? "unknown"} · last probe ${meta.lastProbe ?? "?"} · site pick: ${meta.recommended ?? "?"}`);
  for (const w of warnings) console.log(`WARN ${w}`);
  if (!flag("--check")) {
    const usable = rows.filter((r) => r.status in STATUS_FACTOR);
    console.log(`usable (${usable.length}/${rows.length} chat endpoints):`);
    usable.forEach((r) => console.log(`  ${fmtRow(r)}`));
    console.log("suggested per profile:");
    for (const [p, list] of Object.entries(ranked)) {
      console.log(`  ${p.padEnd(12)} ${list.slice(0, 2).map((r) => r.id).join("  |  ") || "none healthy"}`);
    }
  }
  console.log("agent pins:");
  for (const p of pins.filter((p) => p.model)) {
    console.log(`  ${p.agent.padEnd(12)} ${p.model} [${p.status}]${p.suggest ? `  -> suggest ${p.suggest}` : ""}`);
  }
  const inheriting = pins.filter((p) => !p.model).map((p) => p.agent);
  if (inheriting.length) console.log(`  (session model: ${inheriting.join(", ")})`);
}

if (flag("--check") && (badPins.length || fleetRes.stale)) process.exit(1);
