#!/usr/bin/env node
// run.mjs - run one Arborea persona with Pi (earendil-works/pi coding agent) on NVIDIA NIM: the second alternative
// to `opencode run`, next to scripts/ai-runner.
//
//   node scripts/pi-runner/run.mjs --agent <name> [--dir <workdir>] [--log <file.jsonl>] [--models a,b,c]
//        [--steps N] [--dry-run] [--chat] <brief | @file>
//   --chat: Pi's interactive UI instead of a one-shot run (the brief, if any, is the first message; Ctrl+P cycles models).
//
// Pi brings its own agent loop, tools and TUI; what it lacks is opencode's guard rails, so this wrapper adds them:
// the persona prompt (--system-prompt), an isolated agent dir with a NIM provider in models.json, gate.mjs (permission
// rules from .opencode/agents/<name>.md, a cwd fence, a tool-call budget and a loop guard), and model fail-over
// between runs (a quarantinable failure restarts on the next healthy model with a note about the earlier attempt).
// Not supported: the typescript MCP server (use scripts/ai-runner for that). Needs NVIDIA_API_KEY.
// Exit: 0 done or budget-summary, 3 stuck, 2 failed.
import { spawn, execFile } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { parseAgentFile, parseJsonc, rulesFor } from "../ai-runner/perms.mjs";

const exec = promisify(execFile);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const NIM_URL = process.env.NVIDIA_BASE_URL ?? "https://integrate.api.nvidia.com/v1";
const BATCH_AGENTS = new Set(["lore-writer", "docs-worker"]);
const STALL_MS = Number(process.env.PI_STALL_MS ?? 240_000);
/** How a failed run should be treated: switch model (quarantining a sick one), or stop for good. */
export function classify(text) {
  if (/unknown option|\b40[13]\b|unauthori[sz]ed|invalid api key|forbidden/i.test(text)) return { fatal: true, quarantine: false, reason: /unknown option/i.test(text) ? text.trim().slice(0, 120) : "auth error" };
  if (/\b(429|408|425|5\d\d)\b|stalled|abort|timed? ?out|ETIMEDOUT|ECONNRESET|ECONNREFUSED|fetch failed|socket|overloaded|rate.?limit|too many requests/i.test(text))
    return { fatal: false, quarantine: true, reason: text.trim().slice(0, 120) || "timeout" };
  return { fatal: false, quarantine: false, reason: text.trim().slice(0, 160) || "unknown error" };
}
export const nimId = (id) => id.replace(/^nvidia\//, "");

export function parseArgs(argv) {
  const o = { dir: process.cwd() };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--agent") o.agent = argv[++i];
    else if (a === "--dir") o.dir = resolve(argv[++i]);
    else if (a === "--log") o.log = argv[++i];
    else if (a === "--models") o.models = argv[++i].split(",").map((s) => nimId(s.trim())).filter(Boolean);
    else if (a === "--steps") o.steps = Number(argv[++i]);
    else if (a === "--dry-run") o.dryRun = true;
    else if (a === "--chat") o.chat = true;
    else rest.push(a);
  }
  o.brief = rest.join(" ");
  if (o.brief.startsWith("@")) o.brief = readFileSync(o.brief.slice(1), "utf8");
  return o;
}

/** models.json for an isolated Pi agent dir: NIM as an OpenAI-compatible provider (the key is read from the env). */
export function modelsJson(models) {
  return {
    providers: {
      nim: {
        baseUrl: NIM_URL,
        api: "openai-completions",
        apiKey: "NVIDIA_API_KEY",
        compat: { supportsDeveloperRole: false, supportsReasoningEffort: false },
        models: models.map((id) => ({ id })),
      },
    },
  };
}

/** Fold Pi's JSONL events into a result: final text, tool-call count and any provider error. */
export function summarize(lines) {
  const r = { text: "", tools: 0, error: null, settled: false, lastModel: null };
  for (const line of lines) {
    let ev;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }
    if (ev.type === "tool_execution_start") r.tools += 1;
    if (ev.type === "message_end" && ev.message?.role === "assistant") {
      const m = ev.message;
      r.lastModel = m.model ?? r.lastModel;
      const text = (Array.isArray(m.content) ? m.content : []).filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
      if (m.stopReason === "error" || m.errorMessage) r.error = m.errorMessage ?? "model error";
      else {
        r.error = null;
        if (text) r.text = text;
      }
    }
    if (ev.type === "auto_retry_end" && ev.success === false) r.error = ev.finalError ?? r.error ?? "retries exhausted";
    if (ev.type === "agent_end" || ev.type === "agent_settled") r.settled = true; // older Pi versions emit no agent_settled
  }
  return r;
}

export async function modelChain(agent, pinned) {
  let ranked = [];
  try {
    const { stdout } = await exec("node", [join(ROOT, "scripts", "nim-models.mjs"), "--json"], { timeout: 120_000, maxBuffer: 8 << 20 });
    ranked = (JSON.parse(stdout).ranked?.[BATCH_AGENTS.has(agent) ? "batch" : "code"] ?? []).filter((m) => m.status === "Healthy").map((m) => nimId(m.id));
  } catch (error) {
    console.error(`pi-runner: model health unavailable (${String(error.message).split("\n")[0]}); using the pin only`);
  }
  const first = pinned ? nimId(pinned) : null;
  return [...new Set([...(first && (ranked.length === 0 || ranked.includes(first)) ? [first] : []), ...ranked])].slice(0, 4);
}

/** Pi reads opencode's skills and slash commands natively: SKILL.md folders and $ARGUMENTS templates in the same files. */
export const extraFlags = () => ["--skill", join(ROOT, ".opencode", "skills"), "--prompt-template", join(ROOT, ".opencode", "commands")];

/** The persona's system text for an interactive session: the one-shot budget sentence is replaced. */
export const chatSystem = (text) => text.replace(/You have a budget of [^.]*\./, "This is an interactive session: answer the user and use tools when needed.");

/** Pi's argv for an interactive session: the gate extension, NIM models (Ctrl+P cycles them), the persona prompt, an optional first message. */
export function piChatArgs({ models, tools, system, brief }) {
  return ["--no-session", "--offline", "--no-extensions", "-e", join(ROOT, "scripts", "pi-runner", "gate.mjs"), "--no-skills", "--no-prompt-templates", ...extraFlags(),
    "--provider", "nim", "--model", models[0], "--models", models.map((m) => `nim/${m}`).join(","), "--tools", tools.join(","), "--system-prompt", system, ...(brief ? [brief] : [])];
}

function piCommand() {
  const bin = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "pi.cmd" : "pi");
  return existsSync(bin) ? bin : "pi";
}

/** One Pi run on one model. Kills Pi when it stalls. Resolves with the folded result plus how it ended. */
function runPi({ args, env, cwd, onLine }) {
  return new Promise((done) => {
    const child = spawn(piCommand(), args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    const lines = [];
    let buf = "";
    let stderr = "";
    let stalled = false;
    let timer;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        stalled = true;
        child.kill("SIGKILL");
      }, STALL_MS);
    };
    arm();
    child.stdout.on("data", (d) => {
      arm();
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        lines.push(line);
        onLine?.(line);
      }
    });
    child.stderr.on("data", (d) => {
      arm();
      stderr = (stderr + d).slice(-4000);
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      done({ ...summarize(lines), code: -1, stalled, stderr: `${e.message}\n${stderr}` });
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      done({ ...summarize(lines), code, stalled, stderr });
    });
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.dryRun && !opts.brief) opts.brief = "(dry run)";
  if (!opts.agent || (!opts.brief && !opts.chat)) {
    console.error("usage: run.mjs --agent <name> [--dir D] [--log F] [--models a,b] [--steps N] [--dry-run] <brief|@file>");
    return 2;
  }
  if (!process.env.NVIDIA_API_KEY) {
    console.error("pi-runner: NVIDIA_API_KEY is not set");
    return 2;
  }
  const agentFile = [join(opts.dir, ".opencode", "agents", `${opts.agent}.md`), join(ROOT, ".opencode", "agents", `${opts.agent}.md`)].find(existsSync);
  if (!agentFile) {
    console.error(`pi-runner: no agent file for "${opts.agent}"`);
    return 2;
  }
  const { meta, body } = parseAgentFile(agentFile);
  const configPath = join(ROOT, ".opencode", "opencode.jsonc");
  const config = existsSync(configPath) ? parseJsonc(readFileSync(configPath, "utf8")) : {};
  const rules = rulesFor(config, meta);
  const models = opts.models ?? (await modelChain(opts.agent, meta.model));
  if (models.length === 0) {
    console.error("pi-runner: no model to run on");
    return 2;
  }
  const steps = opts.steps ?? Number(meta.steps ?? 60);
  const tools = ["read", "grep", "find", "ls", "edit", "write", "bash"];
  if (opts.dryRun) {
    console.log(`agent ${opts.agent} (${agentFile})\nmodels ${models.join(", ")}\nsteps ${steps}\nrules ${rules.length}\ntools ${tools.join(", ")}\npi ${piCommand()}`);
    return 0;
  }

  const work = mkdtempSync(join(tmpdir(), "pi-runner-"));
  const agentDir = join(work, "agent");
  const log = (event) => opts.log && appendFileSync(opts.log, `${JSON.stringify({ t: new Date().toISOString(), agent: opts.agent, ...event })}\n`);
  try {
    if (opts.log) writeFileSync(opts.log, "");
    writeFileSync(join(work, "rules.json"), JSON.stringify(rules));
    writeFileSync(join(work, "system.md"),
      `${body}\n\n---\nRuntime notes: you work in ${opts.dir} (all paths are relative to it). Tools: ${tools.join(", ")}. ` +
      `You never run git add/commit/push. You have a budget of ${steps} tool calls; when it is spent further calls are refused and you must write a final report.`);
    const { mkdirSync } = await import("node:fs");
    mkdirSync(agentDir, { recursive: true });
    writeFileSync(join(agentDir, "models.json"), JSON.stringify(modelsJson(models), null, 2));

    if (opts.chat) {
      const { spawnSync } = await import("node:child_process");
      writeFileSync(join(work, "system.md"), chatSystem(readFileSync(join(work, "system.md"), "utf8")));
      const r = spawnSync(piCommand(), piChatArgs({ models, tools, system: join(work, "system.md"), brief: opts.brief }),
        { cwd: opts.dir, stdio: "inherit", env: { ...process.env, PI_GATE_RULES: join(work, "rules.json"), PI_GATE_ROOT: opts.dir, PI_GATE_STEPS: "100000", PI_CODING_AGENT_DIR: agentDir } });
      return r.status ?? 2;
    }

    let prompt = opts.brief;
    let result = null;
    let used = 0;
    for (const [i, id] of models.entries()) {
      log({ type: "attempt", model: id, attempt: i + 1 });
      console.error(`[${opts.agent}] pi on ${id} (attempt ${i + 1}/${models.length})`);
      result = await runPi({
        cwd: opts.dir,
        env: { ...process.env, PI_GATE_RULES: join(work, "rules.json"), PI_GATE_ROOT: opts.dir, PI_GATE_STEPS: String(Math.max(1, steps - used)), PI_CODING_AGENT_DIR: agentDir },
        args: ["--mode", "json", "--no-session", "--offline", "--no-extensions", "-e", join(ROOT, "scripts", "pi-runner", "gate.mjs"), "--no-skills", "--no-prompt-templates", ...extraFlags(),
          "--provider", "nim", "--model", id, "--tools", tools.join(","), "--system-prompt", join(work, "system.md"), prompt],
        onLine: (line) => {
          try {
            const ev = JSON.parse(line);
            if (ev.type === "tool_execution_start") console.error(`[${opts.agent} ${id}] ${ev.toolName}(${JSON.stringify(ev.args ?? {}).slice(0, 80)})`);
            if (ev.type === "tool_execution_start" || ev.type === "auto_retry_start") log({ type: ev.type, model: id, tool: ev.toolName, args: ev.args, error: ev.errorMessage });
          } catch {}
        },
      });
      used += result.tools;
      const failed = result.stalled || result.code !== 0 || (result.error && !result.text) || !result.settled;
      if (!failed) break;
      const why = classify(result.stalled ? "stalled: no output" : `${result.error ?? ""} ${result.stderr}`);
      log({ type: "attempt_failed", model: id, reason: why.reason, tools: result.tools });
      console.error(`[${opts.agent}] ${id} failed: ${why.reason}`);
      if (why.fatal) break;
      if (why.quarantine) await exec("node", [join(ROOT, "scripts", "nim-models.mjs"), "--down", `nvidia/${id}`], { timeout: 60_000 }).catch(() => undefined);
      prompt = `${opts.brief}\n\nNOTE: an earlier attempt on another model stopped partway (${why.reason}) after ${used} tool calls. Check the working tree (git status, git diff) to see what is already done and continue from there; do not redo finished work.`;
      result = { ...result, failed: true };
    }

    const stuck = /\bLOOP:/.test(result?.text ?? "");
    const ok = result && !result.failed && result.settled && result.text;
    console.log(result?.text ?? "");
    console.error(`pi-runner: ${opts.agent} ${ok ? "done" : "failed"} after ${used} tool calls on ${result?.lastModel ?? "no model"}`);
    log({ type: "end", status: ok ? "done" : "failed", tools: used, model: result?.lastModel });
    return !ok ? 2 : stuck ? 3 : 0;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code), (error) => {
    console.error(error);
    process.exit(2);
  });
}
