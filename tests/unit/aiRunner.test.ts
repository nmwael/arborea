// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs modules without type declarations
import { classify, fixJson, runAgent, WRAP_UP } from "../../scripts/ai-runner/loop.mjs";
// @ts-expect-error plain .mjs modules without type declarations
import { evaluate, globToRegExp, parseAgentText, parseJsonc, rulesFor } from "../../scripts/ai-runner/perms.mjs";
// @ts-expect-error plain .mjs modules without type declarations
import { makeTools } from "../../scripts/ai-runner/tools.mjs";

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 5, text: 5, reasoning: 0 },
};
const text = (t: string) => ({ content: [{ type: "text", text: t }], finishReason: { unified: "stop", raw: "stop" }, usage, warnings: [] });
const call = (name: string, input: unknown, id = `c${Math.random()}`) => ({
  content: [{ type: "tool-call", toolCallId: id, toolName: name, input: typeof input === "string" ? input : JSON.stringify(input) }],
  finishReason: { unified: "tool-calls", raw: "tool_calls" },
  usage,
  warnings: [],
});
/** A model that plays back scripted turns, then records the prompts it saw. */
const scripted = (turns: unknown[]) => {
  let i = 0;
  return new MockLanguageModelV4({
    doGenerate: async () => {
      const turn = turns[Math.min(i++, turns.length - 1)];
      if (turn instanceof Error) throw turn;
      return turn as never;
    },
  });
};

describe("perms", () => {
  it("parses agent frontmatter and body", () => {
    const { meta, body } = parseAgentText('---\nmodel: nvidia/x\nsteps: 12\npermissions:\n  - action: edit\n    resource: "*"\n    effect: deny\n---\nYou are a test agent.\n');
    expect(meta.model).toBe("nvidia/x");
    expect(meta.steps).toBe(12);
    expect(meta.permissions).toHaveLength(1);
    expect(body).toBe("You are a test agent.");
  });

  it("strips JSONC comments and trailing commas but not strings", () => {
    const cfg = parseJsonc('{\n // c\n "a": "http://x // not a comment", /* b */ "b": [1, 2,],\n}');
    expect(cfg).toEqual({ a: "http://x // not a comment", b: [1, 2] });
  });

  it("globs: * and ** cross slashes, regex characters are literal", () => {
    expect(globToRegExp("src/content/**").test("src/content/islands/a.json")).toBe(true);
    expect(globToRegExp("git status*").test("git status -s")).toBe(true);
    expect(globToRegExp("a.b").test("axb")).toBe(false);
  });

  it("the last matching rule wins; ask counts as deny; no rule allows", () => {
    const rules = [
      { action: "edit", resource: "*", effect: "deny" },
      { action: "edit", resource: "src/content/**", effect: "allow" },
      { action: "shell", resource: "git *", effect: "deny" },
      { action: "shell", resource: "git status*", effect: "allow" },
      { action: "shell", resource: "rm -rf *", effect: "ask" },
    ];
    expect(evaluate(rules, "edit", "docs/a.md")).toBe("deny");
    expect(evaluate(rules, "edit", "src/content/a.json")).toBe("allow");
    expect(evaluate(rules, "shell", "git push origin main")).toBe("deny");
    expect(evaluate(rules, "shell", "git status -s")).toBe("allow");
    expect(evaluate(rules, "shell", "rm -rf /")).toBe("deny");
    expect(evaluate(rules, "shell", "ls")).toBe("allow");
    expect(evaluate(rules, "read", "x")).toBe("allow");
  });

  it("evaluates global rules before the agent's", () => {
    const rules = rulesFor({ permissions: [{ action: "shell", resource: "git push *", effect: "deny" }] }, { permissions: [{ action: "shell", resource: "*", effect: "allow" }] });
    expect(evaluate(rules, "shell", "git push origin")).toBe("allow"); // the agent's later blanket allow wins, as in opencode
    expect(rules).toHaveLength(2);
  });
});

describe("fixJson and classify", () => {
  it("repairs fenced, prose-wrapped and trailing-comma tool input", () => {
    expect(fixJson('```json\n{"path":"a.ts"}\n```')).toBe('{"path":"a.ts"}');
    expect(fixJson('Sure! {"path": "a.ts",} hope that helps')).toBe('{"path": "a.ts"}');
    expect(fixJson("no json here")).toBeNull();
    expect(fixJson('{"unclosed": ')).toBeNull();
  });

  it("classifies failures", () => {
    expect(classify({ statusCode: 429 })).toMatchObject({ fatal: false, quarantine: true });
    expect(classify({ statusCode: 503 })).toMatchObject({ quarantine: true });
    expect(classify({ statusCode: 401 })).toMatchObject({ fatal: true });
    expect(classify(new Error("no step finished in 240s (timed out)"))).toMatchObject({ quarantine: true });
    expect(classify(new Error("fetch failed"))).toMatchObject({ quarantine: true });
    expect(classify(new Error("bad request"))).toMatchObject({ fatal: false, quarantine: false });
  });
});

describe("tools", () => {
  const setup = () => {
    const dir = mkdtempSync(join(tmpdir(), "airunner-"));
    mkdirSync(join(dir, "src", "content"), { recursive: true });
    mkdirSync(join(dir, "docs"), { recursive: true });
    writeFileSync(join(dir, "src", "content", "a.json"), '{"x":1}\n');
    const rules = [
      { action: "edit", resource: "*", effect: "deny" },
      { action: "edit", resource: "src/content/**", effect: "allow" },
      { action: "shell", resource: "git *", effect: "deny" },
    ];
    return { dir, tools: makeTools({ cwd: dir, rules }) };
  };
  const exec = (t: { execute: (i: unknown, o: unknown) => unknown }, input: unknown) => t.execute(input, { toolCallId: "t", messages: [] }) as Promise<string>;

  it("reads with line numbers and refuses to leave the working directory", async () => {
    const { tools } = setup();
    expect(await exec(tools.read, { path: "src/content/a.json" })).toContain('1\t{"x":1}');
    expect(await exec(tools.read, { path: "../outside.txt" })).toMatch(/outside the working directory/);
  });

  it("edits where allowed, denies elsewhere, and explains a failed match", async () => {
    const { dir, tools } = setup();
    expect(await exec(tools.edit, { path: "src/content/a.json", oldString: '"x":1', newString: '"x":2' })).toMatch(/edited/);
    expect(readFileSync(join(dir, "src", "content", "a.json"), "utf8")).toBe('{"x":2}\n');
    expect(await exec(tools.write, { path: "docs/n.md", content: "hi" })).toMatch(/^DENIED/);
    expect(await exec(tools.edit, { path: "src/content/a.json", oldString: "nope", newString: "y" })).toMatch(/not found/);
    expect(await exec(tools.write, { path: "src/content/new/b.json", content: "{}" })).toMatch(/wrote/);
  });

  it("runs allowed shell commands and denies the rest", async () => {
    const { tools } = setup();
    expect(await exec(tools.bash, { command: "echo hello" })).toMatch(/hello[\s\S]*exit 0/);
    expect(await exec(tools.bash, { command: "git commit -m x" })).toMatch(/^DENIED/);
  });

  it("kills a command that outlives its timeout", async () => {
    const { tools } = setup();
    expect(await exec(tools.bash, { command: "sleep 5", timeoutSec: 1 })).toMatch(/TIMED OUT/);
  }, 10_000);
});

describe("runAgent", () => {
  const tools = {} as never;
  const base = { system: "sys", brief: "do it", tools, steps: 10 };

  it("returns the final text when the model just answers", async () => {
    const r = await runAgent({ ...base, models: ["m1"], createModel: () => scripted([text("all done")]) });
    expect(r).toMatchObject({ status: "done", text: "all done", model: "m1" });
  });

  it("forces a summary turn without tools when the budget runs low", async () => {
    const seen: unknown[] = [];
    const model = new MockLanguageModelV4({
      doGenerate: async (opts) => {
        seen.push(opts);
        const last = JSON.stringify(opts.prompt.at(-1));
        return (last.includes("almost out of steps") ? text("report: half done") : call("nothing", {})) as never;
      },
    });
    const r = await runAgent({ ...base, steps: 5, models: ["m1"], createModel: () => model });
    expect(r.status).toBe("budget");
    expect(r.text).toBe("report: half done");
    expect(JSON.stringify(seen.at(-1))).toContain(WRAP_UP.slice(0, 30));
    expect((seen.at(-1) as { toolChoice?: { type: string } }).toolChoice).toEqual({ type: "none" });
  });

  it("stops a model that repeats the same call", async () => {
    const model = new MockLanguageModelV4({
      doGenerate: async (opts) => {
        const last = JSON.stringify(opts.prompt.at(-1));
        return (last.includes("repeated the same tool call") ? text("blocked on X") : call("nothing", { a: 1 })) as never;
      },
    });
    const r = await runAgent({ ...base, steps: 30, loopLimit: 3, models: ["m1"], createModel: () => model });
    expect(r.status).toBe("stuck");
    expect(r.text).toBe("blocked on X");
    expect(r.steps).toBeLessThan(10);
  });

  it("fails over to the next model, quarantines the first, and keeps the conversation", async () => {
    const down: string[] = [];
    const echo = {
      description: "echo",
      inputSchema: { type: "object", properties: { a: { type: "number" } }, additionalProperties: false },
      execute: async () => "echoed",
    };
    const { tool, jsonSchema } = await import("ai");
    const real = { echo: tool({ description: echo.description, inputSchema: jsonSchema(echo.inputSchema as never), execute: echo.execute }) };
    const prompts: string[] = [];
    const flaky = scripted([call("echo", { a: 1 }, "k1"), Object.assign(new Error("Too Many Requests"), { statusCode: 429 })]);
    const steady = new MockLanguageModelV4({
      doGenerate: async (opts) => {
        prompts.push(JSON.stringify(opts.prompt));
        return text("finished on the second model") as never;
      },
    });
    const r = await runAgent({
      ...base,
      tools: real as never,
      models: ["flaky", "steady"],
      createModel: (id: string) => (id === "flaky" ? flaky : steady),
      markDown: async (id: string) => void down.push(id),
    });
    expect(r).toMatchObject({ status: "done", model: "steady" });
    expect(down).toEqual(["flaky"]);
    expect(r.attempts.map((a: { ok: boolean }) => a.ok)).toEqual([false, true]);
    // the second model saw the first model's tool call and its result
    expect(prompts[0]).toContain("echoed");
    expect(prompts[0]).toContain("k1");
  });

  it("stops at once on an auth failure instead of trying more models", async () => {
    const r = await runAgent({
      ...base,
      models: ["a", "b"],
      createModel: () => scripted([Object.assign(new Error("Unauthorized"), { statusCode: 401 })]),
    });
    expect(r.status).toBe("failed");
    expect(r.attempts).toHaveLength(1);
  });

  it("reports failed when every model fails", async () => {
    const r = await runAgent({ ...base, models: ["a", "b"], createModel: () => scripted([new Error("boom")]) });
    expect(r.status).toBe("failed");
    expect(r.attempts).toHaveLength(2);
  });
});
