// @vitest-environment node
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs modules without type declarations
import { createGate } from "../../scripts/pi-runner/gate.mjs";
// @ts-expect-error plain .mjs modules without type declarations
import { classify, modelsJson, nimId, parseArgs, summarize } from "../../scripts/pi-runner/run.mjs";

const rules = [
  { action: "*", resource: "*", effect: "deny" },
  { action: "read", resource: "*", effect: "allow" },
  { action: "edit", resource: "docs/research/**", effect: "allow" },
  { action: "shell", resource: "git status*", effect: "allow" },
];
const gate = (extra = {}) => createGate({ rules, root: "/work", steps: 5, ...extra });

describe("pi gate", () => {
  it("allows what the rules allow and denies the rest with an actionable reason", () => {
    const g = gate();
    expect(g("read", { path: "src/main.ts" })).toBeNull();
    expect(g("write", { path: "docs/research/a.md" })).toBeNull();
    expect(g("write", { path: "src/main.ts" })?.reason).toMatch(/^DENIED: edit on "src\/main\.ts"/);
    expect(g("bash", { command: "git status --short" })).toBeNull();
    expect(g("bash", { command: "rm -rf /" })?.block).toBe(true);
  });

  it("fences paths to the working directory", () => {
    const g = gate();
    expect(g("read", { path: "../secret" })?.reason).toMatch(/outside the working directory/);
    expect(g("read", { path: "/etc/passwd" })?.block).toBe(true);
    expect(g("read", { path: "/work/src/a.ts" })).toBeNull();
  });

  it("refuses unknown tools", () => {
    expect(gate()("web_fetch", { url: "x" })?.reason).toMatch(/not available/);
  });

  it("spends the budget, then asks for a final report", () => {
    const g = gate({ steps: 2 });
    expect(g("read", { path: "a" })).toBeNull();
    expect(g("read", { path: "b" })).toBeNull();
    expect(g("read", { path: "c" })?.reason).toMatch(/^BUDGET SPENT/);
  });

  it("stops an identical call that keeps repeating", () => {
    const g = gate({ steps: 50, loopLimit: 3 });
    for (let i = 0; i < 3; i++) expect(g("read", { path: "a" })).toBeNull();
    expect(g("read", { path: "a" })?.reason).toMatch(/^LOOP/);
    expect(g("read", { path: "b" })).toBeNull();
  });
});

describe("pi runner helpers", () => {
  it("folds a JSONL event stream into the final text and tool count", () => {
    const msg = (content: unknown[], extra = {}) => JSON.stringify({ type: "message_end", message: { role: "assistant", model: "m", content, ...extra } });
    const r = summarize([
      JSON.stringify({ type: "tool_execution_start", toolName: "read" }),
      msg([{ type: "thinking", thinking: "hm" }, { type: "text", text: "done" }]),
      "not json",
      JSON.stringify({ type: "agent_end", messages: [] }),
    ]);
    expect(r).toMatchObject({ text: "done", tools: 1, error: null, settled: true, lastModel: "m" });
  });

  it("keeps a provider error until a later good message clears it", () => {
    const bad = JSON.stringify({ type: "message_end", message: { role: "assistant", content: [], stopReason: "error", errorMessage: "429 too many" } });
    expect(summarize([bad]).error).toBe("429 too many");
    const good = JSON.stringify({ type: "message_end", message: { role: "assistant", content: [{ type: "text", text: "ok" }] } });
    expect(summarize([bad, good]).error).toBeNull();
  });

  it("classifies failures like the AI SDK runner", () => {
    expect(classify("HTTP 429 rate limit")).toMatchObject({ fatal: false, quarantine: true });
    expect(classify("401 unauthorized")).toMatchObject({ fatal: true });
    expect(classify("Error: Unknown option: --x")).toMatchObject({ fatal: true });
    expect(classify("weird")).toMatchObject({ fatal: false, quarantine: false });
  });

  it("builds an isolated NIM provider and normalises model ids", () => {
    expect(nimId("nvidia/nvidia/foo")).toBe("nvidia/foo");
    const cfg = modelsJson(["nvidia/foo", "qwen/bar"]);
    expect(cfg.providers.nim).toMatchObject({ api: "openai-completions", apiKey: "NVIDIA_API_KEY" });
    expect(cfg.providers.nim.models.map((m: { id: string }) => m.id)).toEqual(["nvidia/foo", "qwen/bar"]);
    expect(cfg.providers.nim.compat.supportsDeveloperRole).toBe(false);
  });

  it("parses the CLI", () => {
    const o = parseArgs(["--agent", "qa", "--steps", "9", "--models", "nvidia/nvidia/a, b", "do", "it"]);
    expect(o).toMatchObject({ agent: "qa", steps: 9, models: ["nvidia/a", "b"], brief: "do it" });
  });
});
