# ADR 0024: Pi coding agent as a third agent runtime, still on NVIDIA NIM

- Status: accepted
- Date: 2026-12-27

## Context

ADR 0023 added a thin runner on the Vercel AI SDK next to opencode and ranked the Pi coding agent
([earendil-works/pi](https://github.com/earendil-works/pi)) second. We want Pi available too: it is a maintained agent loop
with good tools, JSON/RPC modes and an extension API, and some people prefer its behaviour with small models.

## Findings (verified by installing `@earendil-works/pi-coding-agent` 0.74.2 and running it against NIM, 2026-12-27)

- NIM is reachable as an OpenAI-compatible custom provider in `models.json` (`api: "openai-completions"`, `apiKey` names an
  env var). The `NVIDIA_API_KEY` built-in listed in Pi's docs is not picked up by 0.74.2 (`--list-models` is empty), so we
  do not rely on it.
- No permission system and no step limit. Extensions can block a call: `pi.on("tool_call", ...)` returns
  `{ block: true, reason }`. That is where we enforce permissions, the budget and the loop guard.
- `--mode json` streams JSONL (`tool_execution_start`, `message_end`, `agent_end`). 0.74.2 has no `agent_settled` and no MCP.
- Pi 1.x needs Node >= 22.19; the `legacy-node20` tag (0.74.2) runs on Node 20.6+ and on our container's 22.16, so it is pinned.

## Decision

Add `scripts/pi-runner/` (`run.mjs` wrapper, `gate.mjs` extension) as `scripts/agent-run.sh --runtime pi`. The wrapper builds an
isolated agent dir (so nothing in `~/.pi` leaks in), passes the persona as `--system-prompt`, restricts tools to
`read,grep,find,ls,edit,write,bash`, loads only our gate extension, ranks healthy models like the other runtimes and restarts
on the next one after a quarantinable failure, telling it to resume from the working tree. The gate reuses
`scripts/ai-runner/perms.mjs`, so permissions have one definition for all three runtimes.

## Consequences

- Three runtimes, one set of agent files. opencode stays the default.
- Fail-over is a restart, not a continuation (Pi's session cannot be handed to another model by us); expensive runs are better on `--runtime ai`.
- No typescript MCP tools under Pi until a Pi version with MCP fits our Node.
- Pi's `tool_call` hook is our only enforcement point: a Pi upgrade that renames events must fail the tests in `tests/unit/piRunner.test.ts` and the live smoke run in the library doc.
