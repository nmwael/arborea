// @vitest-environment node
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs modules without type declarations
import { buildServer } from "../../scripts/goose-runner/tools-mcp.mjs";
// @ts-expect-error plain .mjs modules without type declarations
import { summarize } from "../../scripts/goose-runner/run.mjs";

const rules = [
  { action: "*", resource: "*", effect: "deny" },
  { action: "read", resource: "*", effect: "allow" },
  { action: "edit", resource: "ok/**", effect: "allow" },
];
const rpc = (id: number, method: string, params?: unknown) => ({ jsonrpc: "2.0", id, method, params });

describe("goose tools MCP server", () => {
  const root = mkdtempSync(join(tmpdir(), "goose-mcp-"));
  writeFileSync(join(root, "a.txt"), "hello\n");
  const server = (steps = 20) => buildServer({ rules, root, steps });

  it("speaks MCP: initialize, tools/list with JSON schemas, ignores notifications", async () => {
    const h = server();
    expect((await h(rpc(1, "initialize", {}))).result.serverInfo.name).toBe("arborea-tools");
    expect(await h({ jsonrpc: "2.0", method: "notifications/initialized" })).toBeNull();
    const tools = (await h(rpc(2, "tools/list"))).result.tools;
    expect(tools.map((t: { name: string }) => t.name).sort()).toEqual(["bash", "edit", "glob", "grep", "read", "write"]);
    expect(tools[0].inputSchema.type).toBe("object");
    expect((await h(rpc(3, "nope"))).error.code).toBe(-32601);
  });

  it("runs allowed calls and refuses the rest with a DENIED text, not an error", async () => {
    const h = server();
    const text = (r: { result: { content: { text: string }[] } }) => r.result.content[0].text;
    expect(text(await h(rpc(1, "tools/call", { name: "read", arguments: { path: "a.txt" } })))).toContain("hello");
    expect(text(await h(rpc(2, "tools/call", { name: "write", arguments: { path: "ok/b.txt", content: "x" } })))).toContain("wrote ok/b.txt");
    expect(text(await h(rpc(3, "tools/call", { name: "write", arguments: { path: "no/b.txt", content: "x" } })))).toMatch(/^DENIED: edit/);
    expect(text(await h(rpc(4, "tools/call", { name: "read", arguments: { path: "../x" } })))).toMatch(/outside the working directory/);
    expect(text(await h(rpc(5, "tools/call", { name: "bash", arguments: { command: "echo hi" } })))).toMatch(/^DENIED: shell/);
  });

  it("enforces the budget and rejects bad arguments", async () => {
    const h = server(1);
    await h(rpc(1, "tools/call", { name: "read", arguments: { path: "a.txt" } }));
    const over = await h(rpc(2, "tools/call", { name: "read", arguments: { path: "a.txt" } }));
    expect(over.result.content[0].text).toMatch(/^BUDGET SPENT/);
    const bad = await server()(rpc(3, "tools/call", { name: "read", arguments: {} }));
    expect(bad.result.isError).toBe(true);
  });
});

describe("goose stream folding", () => {
  const msg = (role: string, content: unknown[]) => JSON.stringify({ type: "message", message: { role, content } });
  it("keeps the text after the last tool call and counts calls and tokens", () => {
    const r = summarize([
      msg("assistant", [{ type: "text", text: "plan " }]),
      msg("assistant", [{ type: "toolRequest", id: "1", toolCall: { value: { name: "arborea__read" } } }]),
      msg("user", [{ type: "toolResponse", id: "1" }]),
      msg("assistant", [{ type: "thinking", thinking: "x" }]),
      msg("assistant", [{ type: "text", text: "all " }]),
      msg("assistant", [{ type: "text", text: "done" }]),
      "banner line",
      JSON.stringify({ type: "complete", total_tokens: 42 }),
    ]);
    expect(r).toMatchObject({ text: "all done", tools: 1, tokens: 42, complete: true });
  });
  it("reports an unfinished run", () => {
    expect(summarize([msg("assistant", [{ type: "text", text: "half" }])]).complete).toBe(false);
  });
});
