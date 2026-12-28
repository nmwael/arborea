#!/usr/bin/env node
// run.mjs - run one Arborea persona with Goose (aaif-goose/goose) on NVIDIA NIM: the fourth runtime, next to
// opencode, scripts/ai-runner and scripts/pi-runner.
//
//   node scripts/goose-runner/run.mjs --agent <name> [--dir <workdir>] [--log <file.jsonl>] [--models a,b,c]
//        [--steps N] [--dry-run] [--chat] <brief | @file>
//   --chat: Goose's interactive `goose session` (same guarded tools, no step budget) instead of a one-shot run.
//
// `goose run --no-profile --no-session` with ONE extension: tools-mcp.mjs, a stdio MCP server that exposes the guarded
// coding tools (persona permission rules, cwd fence, tool-call budget, loop guard). Goose's own developer tools are not
// loaded, so nothing can bypass the rules. NIM is reached as Goose's OpenAI provider (OPENAI_HOST/OPENAI_BASE_PATH).
// Models are tried in health order; a stall, 429 or 5xx restarts on the next with a note to resume from the working tree.
// Needs the `goose` CLI (GOOSE_BIN, PATH, or ~/.local/bin) and NVIDIA_API_KEY. Exit: 0 done, 3 stuck, 2 failed.
import { execFile, spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { catalog, loadExtras } from "../ai-runner/extras.mjs";
import { parseAgentFile, parseJsonc, rulesFor } from "../ai-runner/perms.mjs";
import { chatSystem, classify, modelChain, parseArgs } from "../pi-runner/run.mjs";

const exec = promisify(execFile);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const NIM_HOST = (process.env.NVIDIA_BASE_URL ?? "https://integrate.api.nvidia.com/v1").replace(/\/v1\/?$/, "");
const STALL_MS = Number(process.env.GOOSE_STALL_MS ?? 240_000);

/** The `--with-extension` value that starts our guarded tool server. */
export const gooseExt = (rules, root, steps) => `arborea:node ${join(ROOT, "scripts", "goose-runner", "tools-mcp.mjs")} --rules ${rules} --root ${root} --steps ${steps} --opencode ${join(ROOT, ".opencode")}`;

/** argv for an interactive `goose session` that has only our guarded tools. */
export const gooseChatArgs = ({ ext, system }) => ["session", "--no-profile", "--with-extension", ext, "--system", system, "--max-turns", "200"];

export function gooseCommand() {
  if (process.env.GOOSE_BIN) return process.env.GOOSE_BIN;
  const local = join(homedir(), ".local", "bin", process.platform === "win32" ? "goose.exe" : "goose");
  return existsSync(local) ? local : "goose";
}

/** Fold Goose's `--output-format stream-json` lines into the final text, tool-call count and token usage. */
export function summarize(lines) {
  const r = { text: "", tools: 0, tokens: 0, complete: false };
  let chunk = "";
  for (const line of lines) {
    let ev;
    try {
      ev = JSON.parse(line);
    } catch {
      continue;
    }
    if (ev.type === "complete") {
      r.complete = true;
      r.tokens = ev.total_tokens ?? 0;
    }
    if (ev.type !== "message") continue;
    const m = ev.message ?? {};
    for (const c of m.content ?? []) {
      if (c.type === "toolRequest") {
        r.tools += 1;
        chunk = "";
      } else if (c.type === "text" && m.role === "assistant") chunk += c.text ?? "";
    }
  }
  r.text = chunk.trim();
  return r;
}

function runGoose({ args, env, cwd, onLine }) {
  return new Promise((done) => {
    const child = spawn(gooseCommand(), args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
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
    console.error("goose-runner: NVIDIA_API_KEY is not set");
    return 2;
  }
  const agentFile = [join(opts.dir, ".opencode", "agents", `${opts.agent}.md`), join(ROOT, ".opencode", "agents", `${opts.agent}.md`)].find(existsSync);
  if (!agentFile) {
    console.error(`goose-runner: no agent file for "${opts.agent}"`);
    return 2;
  }
  const { meta, body } = parseAgentFile(agentFile);
  const configPath = join(ROOT, ".opencode", "opencode.jsonc");
  const config = existsSync(configPath) ? parseJsonc(readFileSync(configPath, "utf8")) : {};
  const rules = rulesFor(config, meta);
  const models = opts.models ?? (await modelChain(opts.agent, meta.model));
  if (models.length === 0) {
    console.error("goose-runner: no model to run on");
    return 2;
  }
  const steps = opts.steps ?? Number(meta.steps ?? 60);
  if (opts.dryRun) {
    console.log(`agent ${opts.agent} (${agentFile})\nmodels ${models.join(", ")}\nsteps ${steps}\nrules ${rules.length}\ntools read, glob, grep, edit, write, bash (arborea MCP only)\ngoose ${gooseCommand()}`);
    return 0;
  }

  const work = mkdtempSync(join(tmpdir(), "goose-runner-"));
  const log = (event) => opts.log && appendFileSync(opts.log, `${JSON.stringify({ t: new Date().toISOString(), agent: opts.agent, ...event })}\n`);
  try {
    if (opts.log) writeFileSync(opts.log, "");
    writeFileSync(join(work, "rules.json"), JSON.stringify(rules));
    const system =
      `${body}\n\n---\nRuntime notes: you work in ${opts.dir} (all paths are relative to it). Use only the arborea tools: read, glob, grep, edit, write, bash, skill, command. ` +
      `You never run git add/commit/push. You have a budget of ${steps} tool calls; when it is spent further calls are refused and you must write a final report.${catalog(loadExtras(join(ROOT, ".opencode")))}`;

    const env = { ...process.env, GOOSE_PATH_ROOT: join(work, "goose"), GOOSE_PROVIDER: "openai", GOOSE_MODE: "auto", GOOSE_TELEMETRY_OFF: "1", OPENAI_HOST: NIM_HOST, OPENAI_BASE_PATH: "v1/chat/completions", OPENAI_API_KEY: process.env.NVIDIA_API_KEY };
    if (opts.chat) {
      const { spawnSync } = await import("node:child_process");
      const r = spawnSync(gooseCommand(), gooseChatArgs({ ext: `${gooseExt(join(work, "rules.json"), opts.dir, 100000)}`, system: chatSystem(system) }), { cwd: opts.dir, stdio: "inherit", env: { ...env, GOOSE_MODEL: models[0] } });
      return r.status ?? 2;
    }

    let prompt = opts.brief;
    let result = null;
    let used = 0;
    for (const [i, id] of models.entries()) {
      log({ type: "attempt", model: id, attempt: i + 1 });
      console.error(`[${opts.agent}] goose on ${id} (attempt ${i + 1}/${models.length})`);
      const ext = gooseExt(join(work, "rules.json"), opts.dir, Math.max(1, steps - used));
      result = await runGoose({
        cwd: opts.dir,
        env: {
          ...process.env,
          GOOSE_PATH_ROOT: join(work, "goose"),
          GOOSE_PROVIDER: "openai",
          GOOSE_MODEL: id,
          GOOSE_MODE: "auto",
          GOOSE_TELEMETRY_OFF: "1",
          OPENAI_HOST: NIM_HOST,
          OPENAI_BASE_PATH: "v1/chat/completions",
          OPENAI_API_KEY: process.env.NVIDIA_API_KEY,
        },
        args: ["run", "--no-profile", "--no-session", "--output-format", "stream-json", "--max-turns", String(steps + 5), "--with-extension", ext, "--system", system, "-t", prompt],
        onLine: (line) => {
          try {
            const ev = JSON.parse(line);
            for (const c of ev.message?.content ?? []) {
              if (c.type !== "toolRequest") continue;
              const call = c.toolCall?.value ?? c.toolCall ?? {};
              console.error(`[${opts.agent} ${id}] ${String(call.name ?? "tool").replace(/^arborea__/, "")}(${JSON.stringify(call.arguments ?? {}).slice(0, 80)})`);
              log({ type: "tool", model: id, tool: call.name, args: call.arguments });
            }
          } catch {}
        },
      });
      used += result.tools;
      const failed = result.stalled || result.code !== 0 || !result.complete || !result.text;
      if (!failed) break;
      const why = classify(result.stalled ? "stalled: no output" : `${result.stderr} ${result.code !== 0 ? `exit ${result.code}` : "no final answer"}`);
      log({ type: "attempt_failed", model: id, reason: why.reason, tools: result.tools });
      console.error(`[${opts.agent}] ${id} failed: ${why.reason}`);
      if (why.fatal) break;
      if (why.quarantine) await exec("node", [join(ROOT, "scripts", "nim-models.mjs"), "--down", `nvidia/${id}`], { timeout: 60_000 }).catch(() => undefined);
      prompt = `${opts.brief}\n\nNOTE: an earlier attempt on another model stopped partway (${why.reason}) after ${used} tool calls. Check the working tree (git status, git diff) to see what is already done and continue from there; do not redo finished work.`;
      result = { ...result, failed: true };
    }

    const ok = result && !result.failed && result.complete && result.text;
    const stuck = /\bLOOP:/.test(result?.text ?? "");
    console.log(result?.text ?? "");
    console.error(`goose-runner: ${opts.agent} ${ok ? "done" : "failed"} after ${used} tool calls`);
    log({ type: "end", status: ok ? "done" : "failed", tools: used, tokens: result?.tokens });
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
