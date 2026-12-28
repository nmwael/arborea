#!/usr/bin/env node
// run.mjs - run one Arborea persona with the AI SDK on NVIDIA NIM (the alternative to `opencode run`).
//
//   node scripts/ai-runner/run.mjs --agent <name> [--dir <workdir>] [--log <file.jsonl>] [--models a,b,c]
//        [--steps N] [--no-mcp] [--dry-run] <brief | @file>
//
// Reads the same .opencode/agents/<name>.md (prompt, `steps`, `permissions`) and .opencode/opencode.jsonc (global
// rules, MCP servers) as opencode. Models are NIM ids such as nvidia/nemotron-3.5-lightning-30b-a3b; without --models
// the chain is the healthy models nim-models.mjs ranks for the agent's profile, the agent's own pin first.
// Needs NVIDIA_API_KEY. Exit: 0 done or budget-summary, 3 stuck (loop guard), 2 failed.
import { execFile } from "node:child_process";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { catalog, loadExtras } from "./extras.mjs";
import { runAgent } from "./loop.mjs";
import { evaluate, parseAgentFile, parseJsonc, rulesFor } from "./perms.mjs";
import { makeTools } from "./tools.mjs";

const exec = promisify(execFile);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const NIM_URL = process.env.NVIDIA_BASE_URL ?? "https://integrate.api.nvidia.com/v1";
const BATCH_AGENTS = new Set(["lore-writer", "docs-worker"]);

/** opencode ids look like nvidia/nvidia/<model>; the NIM API wants nvidia/<model>. */
export const nimId = (id) => id.replace(/^nvidia\//, "");

function parseArgs(argv) {
  const o = { dir: process.cwd(), mcp: true };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--agent") o.agent = argv[++i];
    else if (a === "--dir") o.dir = resolve(argv[++i]);
    else if (a === "--log") o.log = argv[++i];
    else if (a === "--models") o.models = argv[++i].split(",").map((s) => nimId(s.trim())).filter(Boolean);
    else if (a === "--steps") o.steps = Number(argv[++i]);
    else if (a === "--no-mcp") o.mcp = false;
    else if (a === "--dry-run") o.dryRun = true;
    else rest.push(a);
  }
  o.brief = rest.join(" ");
  if (o.brief.startsWith("@")) o.brief = readFileSync(o.brief.slice(1), "utf8");
  return o;
}

/** Healthy models for the agent's profile, best first, the agent's pin moved to the front. */
export async function modelChain(agent, pinned) {
  let ranked = [];
  try {
    const { stdout } = await exec("node", [join(ROOT, "scripts", "nim-models.mjs"), "--json"], { timeout: 120_000, maxBuffer: 8 << 20 });
    const data = JSON.parse(stdout);
    ranked = (data.ranked?.[BATCH_AGENTS.has(agent) ? "batch" : "code"] ?? []).filter((m) => m.status === "Healthy").map((m) => nimId(m.id));
  } catch (error) {
    console.error(`ai-runner: model health unavailable (${String(error.message).split("\n")[0]}); using the pin only`);
  }
  const first = pinned ? nimId(pinned) : null;
  const chain = [...new Set([...(first && (ranked.length === 0 || ranked.includes(first)) ? [first] : []), ...ranked])];
  return chain.slice(0, 4);
}

export async function startMcp(config, rules) {
  const tools = {};
  const closers = [];
  const servers = config?.mcp?.servers ?? {};
  for (const [name, server] of Object.entries(servers)) {
    if (server.type !== "local" || !Array.isArray(server.command)) continue;
    try {
      const { createMCPClient } = await import("@ai-sdk/mcp");
      const { Experimental_StdioMCPTransport: Stdio } = await import("@ai-sdk/mcp/mcp-stdio");
      const client = await createMCPClient({ transport: new Stdio({ command: server.command[0], args: server.command.slice(1) }) });
      closers.push(() => client.close());
      for (const [tool, def] of Object.entries(await client.tools())) {
        const full = `${name}_${tool}`; // opencode's naming, so the permission rules in opencode.jsonc apply as written
        if (evaluate(rules, full, "*") === "allow") tools[full] = def;
      }
    } catch (error) {
      console.error(`ai-runner: MCP server "${name}" unavailable (${String(error.message).split("\n")[0]}); continuing without it`);
    }
  }
  return { tools, close: () => Promise.allSettled(closers.map((c) => c())) };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.dryRun && !opts.brief) opts.brief = "(dry run)";
  if (!opts.agent || !opts.brief) {
    console.error("usage: run.mjs --agent <name> [--dir D] [--log F] [--models a,b] [--steps N] [--no-mcp] [--dry-run] <brief|@file>");
    return 2;
  }
  if (!process.env.NVIDIA_API_KEY) {
    console.error("ai-runner: NVIDIA_API_KEY is not set");
    return 2;
  }
  const agentFile = [join(opts.dir, ".opencode", "agents", `${opts.agent}.md`), join(ROOT, ".opencode", "agents", `${opts.agent}.md`)].find(existsSync);
  if (!agentFile) {
    console.error(`ai-runner: no agent file for "${opts.agent}"`);
    return 2;
  }
  const { meta, body } = parseAgentFile(agentFile);
  const configPath = join(ROOT, ".opencode", "opencode.jsonc");
  const config = existsSync(configPath) ? parseJsonc(readFileSync(configPath, "utf8")) : {};
  const rules = rulesFor(config, meta);
  const models = opts.models ?? (await modelChain(opts.agent, meta.model));
  if (models.length === 0) {
    console.error("ai-runner: no model to run on");
    return 2;
  }
  const steps = opts.steps ?? Number(meta.steps ?? 60);

  const log = (event) => {
    if (opts.log) appendFileSync(opts.log, `${JSON.stringify({ t: new Date().toISOString(), agent: opts.agent, ...event })}\n`);
    if (event.type === "step") {
      const calls = event.calls.map((c) => `${c.name}(${(c.input ?? "").slice(0, 80)})`).join(", ");
      console.error(`[${opts.agent} ${event.model} #${event.step}] ${calls || event.text || event.finish}`);
    } else if (event.type !== "step") console.error(`[${opts.agent}] ${event.type} ${event.model ?? ""} ${event.reason ?? ""}`.trim());
  };
  if (opts.log) writeFileSync(opts.log, "");

  const mcp = opts.mcp ? await startMcp(config, rules) : { tools: {}, close: async () => undefined };
  const extras = loadExtras(join(ROOT, ".opencode"));
  const tools = { ...makeTools({ cwd: opts.dir, rules, extras }), ...mcp.tools };
  if (opts.dryRun) {
    console.log(`agent ${opts.agent} (${agentFile})\nmodels ${models.join(", ")}\nsteps ${steps}\nrules ${rules.length}\ntools ${Object.keys(tools).join(", ")}`);
    await mcp.close();
    return 0;
  }
  const provider = createOpenAICompatible({ name: "nim", baseURL: NIM_URL, apiKey: process.env.NVIDIA_API_KEY });
  const system =
    `${body}\n\n---\nRuntime notes: you work in ${opts.dir} (all paths are relative to it). Tools: ${Object.keys(tools).join(", ")}. ` +
    `You never run git add/commit/push. You have a budget of ${steps} tool-calling steps; when it runs low you will be asked for a final report.${catalog(extras)}`;

  const result = await runAgent({
    system,
    brief: opts.brief,
    tools,
    models,
    steps,
    createModel: (id) => provider.chatModel(id),
    log,
    markDown: async (id) => {
      await exec("node", [join(ROOT, "scripts", "nim-models.mjs"), "--down", `nvidia/${id}`], { timeout: 60_000 });
    },
  });
  await mcp.close();

  console.log(result.text);
  console.error(`ai-runner: ${opts.agent} ${result.status} after ${result.steps} steps on ${result.model ?? "no model"}`);
  log({ type: "end", status: result.status, steps: result.steps, model: result.model, attempts: result.attempts });
  return result.status === "failed" ? 2 : result.status === "stuck" ? 3 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code), (error) => {
    console.error(error);
    process.exit(2);
  });
}
