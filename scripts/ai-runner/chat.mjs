#!/usr/bin/env node
// chat.mjs - an interactive terminal session with one Arborea persona on the AI SDK runtime (the counterpart of
// opencode's TUI): you type, the persona answers and uses its tools, the conversation carries over between turns.
//
//   node scripts/ai-runner/chat.mjs [--agent developer] [--dir <workdir>] [--models a,b] [--steps N] [--no-mcp] [first message]
//
// Same persona file, permission rules, cwd fence and typescript MCP as `run.mjs`; the step budget applies per turn,
// the loop guard per repeated call. A failing model (429, timeout) is swapped for the next healthy one mid-session.
// Chat commands: /models  /model <id>  /reset  /exit; the project's own slash commands (/feedback, /gate, ...) and skills work too.   Needs NVIDIA_API_KEY and a terminal.
import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { generateText, stepCountIs } from "ai";
import { catalog, expandCommand, loadExtras } from "./extras.mjs";
import { classify, repairToolCall } from "./loop.mjs";
import { parseAgentFile, parseJsonc, rulesFor } from "./perms.mjs";
import { makeTools } from "./tools.mjs";

const exec = promisify(execFile);
const nimId = (id) => id.replace(/^nvidia\//, "");
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const NIM_URL = process.env.NVIDIA_BASE_URL ?? "https://integrate.api.nvidia.com/v1";

export function parseChatArgs(argv) {
  const o = { agent: "developer", dir: process.cwd(), mcp: true, steps: 40 };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--agent") o.agent = argv[++i];
    else if (a === "--dir") o.dir = resolve(argv[++i]);
    else if (a === "--models") o.models = argv[++i].split(",").map((s) => nimId(s.trim())).filter(Boolean);
    else if (a === "--steps") o.steps = Number(argv[++i]);
    else if (a === "--no-mcp") o.mcp = false;
    else rest.push(a);
  }
  o.first = rest.join(" ").trim();
  return o;
}

/** Interpret a /command typed in the chat. `models` may grow (a new /model id is appended). */
export function slashCommand(line, { models, current }) {
  if (line === "/exit" || line === "/quit") return { handled: true, exit: true };
  if (line === "/reset") return { handled: true, reset: true, say: "conversation cleared" };
  if (line === "/models") return { handled: true, say: models.map((m, i) => `${i === current ? "*" : " "} ${m}`).join("\n") };
  if (line.startsWith("/model ")) {
    const id = nimId(line.slice(7).trim());
    if (!models.includes(id)) models.push(id);
    return { handled: true, current: models.indexOf(id), say: `model ${id}` };
  }
  return { handled: false };
}

/** One user turn: run the model until it answers, failing over to the next model on a transient error. */
export async function takeTurn({ messages, models, start, system, tools, steps, createModel, markDown, out = console }) {
  let idx = start;
  for (;;) {
    const id = models[idx];
    try {
      const result = await generateText({
        model: createModel(id),
        system,
        messages,
        tools,
        stopWhen: stepCountIs(steps),
        maxRetries: 1,
        repairToolCall,
        onStepFinish: (step) => {
          for (const c of step.toolCalls ?? []) out.error(`  \u2192 ${c.toolName}(${JSON.stringify(c.input ?? {}).slice(0, 100)})`);
        },
      });
      return { text: result.text, produced: result.response.messages, idx };
    } catch (error) {
      const why = classify(error);
      out.error(`  ! ${id}: ${why.reason}`);
      if (why.fatal || idx + 1 >= models.length) throw error;
      if (why.quarantine) await markDown(id).catch(() => undefined);
      idx += 1;
      out.error(`  switching to ${models[idx]}`);
    }
  }
}

async function main() {
  const { modelChain, startMcp } = await import("./run.mjs"); // only when a chat really starts (run.mjs is the one-shot entry point)
  const opts = parseChatArgs(process.argv.slice(2));
  if (!process.env.NVIDIA_API_KEY) return void console.error("ai-runner chat: NVIDIA_API_KEY is not set") ?? 2;
  const agentFile = [join(opts.dir, ".opencode", "agents", `${opts.agent}.md`), join(ROOT, ".opencode", "agents", `${opts.agent}.md`)].find(existsSync);
  if (!agentFile) return void console.error(`ai-runner chat: no agent file for "${opts.agent}"`) ?? 2;
  const { meta, body } = parseAgentFile(agentFile);
  const config = existsSync(join(ROOT, ".opencode", "opencode.jsonc")) ? parseJsonc(readFileSync(join(ROOT, ".opencode", "opencode.jsonc"), "utf8")) : {};
  const rules = rulesFor(config, meta);
  const models = opts.models ?? (await modelChain(opts.agent, meta.model));
  if (models.length === 0) return void console.error("ai-runner chat: no model to run on") ?? 2;

  const mcp = opts.mcp ? await startMcp(config, rules) : { tools: {}, close: async () => undefined };
  const extras = loadExtras(join(ROOT, ".opencode"));
  const tools = { ...makeTools({ cwd: opts.dir, rules, extras }), ...mcp.tools };
  const provider = createOpenAICompatible({ name: "nim", baseURL: NIM_URL, apiKey: process.env.NVIDIA_API_KEY });
  const system = `${body}\n\n---\nRuntime notes: you work in ${opts.dir} (all paths are relative to it). Tools: ${Object.keys(tools).join(", ")}. You never run git add/commit/push. This is an interactive session: answer the user, use tools when needed, keep replies short.${catalog(extras)}`;
  const markDown = (id) => exec("node", [join(ROOT, "scripts", "nim-models.mjs"), "--down", `nvidia/${id}`], { timeout: 60_000 });

  let messages = [];
  let current = 0;
  console.error(`ai-runner chat: ${opts.agent} on ${models[current]} in ${opts.dir}\n/models /model <id> /reset /exit`);
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  let line = opts.first;
  try {
    for (;;) {
      if (!line) line = (await rl.question("\n> ").catch(() => "/exit")).trim();
      if (!line) continue;
      const cmd = slashCommand(line, { models, current });
      if (cmd.exit) break;
      if (cmd.handled) {
        if (cmd.reset) messages = [];
        current = cmd.current ?? current;
        if (cmd.say) console.error(cmd.say);
        line = "";
        continue;
      }
      const expanded = expandCommand(extras.commands, line);
      if (expanded) console.error(`  (${line.split(/\s/)[0]} expanded)`);
      messages.push({ role: "user", content: expanded ?? line });
      line = "";
      try {
        const turn = await takeTurn({ messages, models, start: current, system, tools, steps: opts.steps, createModel: (id) => provider.chatModel(id), markDown });
        messages.push(...turn.produced);
        current = turn.idx;
        console.log(`\n${turn.text}`);
      } catch (error) {
        messages.pop();
        console.error(`turn failed: ${String(error.message ?? error).split("\n")[0]}`);
      }
    }
  } finally {
    rl.close();
    await mcp.close();
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then((code) => process.exit(code ?? 0), (error) => { console.error(error); process.exit(2); });
}
