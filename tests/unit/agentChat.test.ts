// The interactive modes: the ai chat turn (history + fail-over) and the --chat flag of the pi/goose runners.
import { MockLanguageModelV4 } from "ai/test";
import { describe, expect, it } from "vitest";

// @ts-expect-error plain .mjs
import { parseChatArgs, slashCommand, takeTurn } from "../../scripts/ai-runner/chat.mjs";
// @ts-expect-error plain .mjs
import { chatSystem, parseArgs, piChatArgs } from "../../scripts/pi-runner/run.mjs";
// @ts-expect-error plain .mjs
import { gooseChatArgs, gooseExt } from "../../scripts/goose-runner/run.mjs";

const usage = { inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 1, text: 1, reasoning: 0 } };
const answer = (text: string) => ({ content: [{ type: "text", text }], finishReason: { unified: "stop", raw: "stop" }, usage, warnings: [] });
const quiet = { error: () => undefined, log: () => undefined };

describe("agent chat", () => {
  it("parses the CLI with a developer default", () => {
    expect(parseChatArgs(["--agent", "qa", "--models", "nvidia/a,b", "--steps", "7", "hello", "there"])).toMatchObject({ agent: "qa", models: ["a", "b"], steps: 7, first: "hello there" });
    expect(parseChatArgs([])).toMatchObject({ agent: "developer", steps: 40, first: "" });
  });

  it("answers a turn and returns the messages to keep", async () => {
    const model = new MockLanguageModelV4({ doGenerate: async () => answer("hi") as never });
    const turn = await takeTurn({ messages: [{ role: "user", content: "hello" }], models: ["m1"], start: 0, system: "s", tools: {}, steps: 5, createModel: () => model, markDown: async () => undefined, out: quiet });
    expect(turn.text).toBe("hi");
    expect(turn.produced.at(-1).role).toBe("assistant");
  });

  it("fails over to the next model on a 429 and quarantines the sick one", async () => {
    const down: string[] = [];
    const sick = new MockLanguageModelV4({ doGenerate: async () => { throw Object.assign(new Error("rate limited"), { statusCode: 429 }); } });
    const well = new MockLanguageModelV4({ doGenerate: async () => answer("ok") as never });
    const turn = await takeTurn({ messages: [{ role: "user", content: "x" }], models: ["sick", "well"], start: 0, system: "s", tools: {}, steps: 5, createModel: (id: string) => (id === "sick" ? sick : well), markDown: async (id: string) => void down.push(id), out: quiet });
    expect(turn).toMatchObject({ text: "ok", idx: 1 });
    expect(down).toEqual(["sick"]);
  });

  it("stops on an auth error instead of cycling models", async () => {
    const bad = new MockLanguageModelV4({ doGenerate: async () => { throw Object.assign(new Error("nope"), { statusCode: 401 }); } });
    await expect(takeTurn({ messages: [{ role: "user", content: "x" }], models: ["a", "b"], start: 0, system: "s", tools: {}, steps: 5, createModel: () => bad, markDown: async () => undefined, out: quiet })).rejects.toThrow();
  });

  it("pi/goose runners accept --chat without a brief", () => {
    expect(parseArgs(["--chat", "--agent", "developer"])).toMatchObject({ chat: true, agent: "developer", brief: "" });
  });
});

describe("chat helpers", () => {
  it("interprets slash commands", () => {
    const models = ["a", "b"];
    expect(slashCommand("/exit", { models, current: 0 })).toMatchObject({ exit: true });
    expect(slashCommand("/reset", { models, current: 0 })).toMatchObject({ reset: true });
    expect(slashCommand("/models", { models, current: 1 }).say).toBe("  a\n* b");
    expect(slashCommand("/model nvidia/c", { models, current: 0 })).toMatchObject({ handled: true, current: 2 });
    expect(models).toEqual(["a", "b", "c"]);
    expect(slashCommand("fix the bug", { models, current: 0 }).handled).toBe(false);
  });

  it("builds the interactive argv for pi and goose, without the one-shot budget text", () => {
    const args = piChatArgs({ models: ["a", "b"], tools: ["read", "bash"], system: "/s.md", brief: "hi" });
    expect(args).toEqual(expect.arrayContaining(["--model", "a", "--models", "nim/a,nim/b", "--tools", "read,bash", "--system-prompt", "/s.md"]));
    expect(args.at(-1)).toBe("hi");
    expect(args).not.toContain("json");
    expect(piChatArgs({ models: ["a"], tools: [], system: "/s.md", brief: "" }).at(-1)).toBe("/s.md");
    const g = gooseChatArgs({ ext: gooseExt("/r.json", "/w", 100000), system: "sys" });
    expect(g.slice(0, 3)).toEqual(["session", "--no-profile", "--with-extension"]);
    expect(g[3]).toMatch(/^arborea:node .*tools-mcp\.mjs --rules \/r\.json --root \/w --steps 100000$/);
    expect(chatSystem("Persona.\n\nYou have a budget of 60 tool calls; stop.")).toBe("Persona.\n\nThis is an interactive session: answer the user and use tools when needed.");
  });
});
