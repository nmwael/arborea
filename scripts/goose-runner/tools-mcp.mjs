#!/usr/bin/env node
// tools-mcp.mjs - a tiny stdio MCP server that gives Goose the same guarded coding tools the other runtimes use
// (read, glob, grep, edit, write, bash from scripts/ai-runner/tools.mjs). Goose has no per-path permission system for
// headless runs, so this server is its ONLY extension: every call goes through the persona's permission rules, the
// working-directory fence, a tool-call budget and a repeat-call guard (createGate, shared with the Pi runner).
//   node tools-mcp.mjs --rules <rules.json> --root <dir> --steps <n>
// Speaks newline-delimited JSON-RPC (MCP stdio transport, protocol 2024-11-05).
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { z } from "zod";
import { createGate } from "../pi-runner/gate.mjs";
import { loadExtras } from "../ai-runner/extras.mjs";
import { makeTools } from "../ai-runner/tools.mjs";

export function buildServer({ rules, root, steps, opencodeDir }) {
  const tools = makeTools({ cwd: root, rules, extras: opencodeDir ? loadExtras(opencodeDir) : undefined });
  const gate = createGate({ rules, root, steps });
  const list = Object.entries(tools).map(([name, t]) => ({
    name,
    description: t.description,
    inputSchema: z.toJSONSchema(t.inputSchema),
  }));

  async function call(name, args) {
    const t = tools[name];
    if (!t) return { isError: true, content: [{ type: "text", text: `DENIED: unknown tool "${name}".` }] };
    const blocked = gate(name, args ?? {});
    if (blocked) return { isError: false, content: [{ type: "text", text: blocked.reason }] };
    const parsed = t.inputSchema.safeParse(args ?? {});
    if (!parsed.success) return { isError: true, content: [{ type: "text", text: `ERROR: bad arguments: ${parsed.error.message.slice(0, 300)}` }] };
    try {
      return { content: [{ type: "text", text: String(await t.execute(parsed.data)) }] };
    } catch (error) {
      return { isError: true, content: [{ type: "text", text: `ERROR: ${error instanceof Error ? error.message : String(error)}` }] };
    }
  }

  /** Handle one JSON-RPC message; returns the response object, or null for notifications. */
  return async function handle(msg) {
    const { id, method, params } = msg;
    if (id === undefined) return null; // notification
    const ok = (result) => ({ jsonrpc: "2.0", id, result });
    if (method === "initialize")
      return ok({ protocolVersion: params?.protocolVersion ?? "2024-11-05", capabilities: { tools: {} }, serverInfo: { name: "arborea-tools", version: "1.0.0" } });
    if (method === "tools/list") return ok({ tools: list });
    if (method === "tools/call") return ok(await call(params?.name, params?.arguments));
    if (method === "ping") return ok({});
    return { jsonrpc: "2.0", id, error: { code: -32601, message: `method not found: ${method}` } };
  };
}

function argOf(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const handle = buildServer({
    rules: JSON.parse(readFileSync(argOf("--rules"), "utf8")),
    root: resolve(argOf("--root") ?? process.cwd()),
    steps: Number(argOf("--steps") ?? 60),
    opencodeDir: argOf("--opencode"),
  });
  const rl = createInterface({ input: process.stdin });
  let chain = Promise.resolve();
  rl.on("line", (line) => {
    chain = chain.then(async () => {
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        return;
      }
      const res = await handle(msg);
      if (res) process.stdout.write(`${JSON.stringify(res)}\n`);
    });
  });
}
