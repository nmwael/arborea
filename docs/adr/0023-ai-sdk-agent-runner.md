# ADR 0023: A second agent runtime on the Vercel AI SDK, still on NVIDIA NIM

- Status: accepted
- Date: 2026-12-26

## Context

Personas run through `opencode run --agent X` on NIM models. Three failure modes cost real work: a 429 or timeout mid-run
loses the run (the wrapper only retries a whole run once), small models repeat a failing call until the step budget is gone,
and hitting the step limit stops the agent with nothing summarised. Two of the early runs ended that way. (Part of the step
problem was our own `steps: 40` setting, which we have since raised; opencode itself defaults to no limit.)

## Options considered (researched 2026-12-26)

| Option | Verdict |
| --- | --- |
| Stay on opencode and add retries | Cheap, kept as the default, but no in-run fail-over or loop guard is possible from outside |
| Pi coding agent (`@earendil-works/pi-*`) | MIT, very active, scriptable (JSON/RPC/SDK), `pi-ai` has NIM built in and cross-model hand-off. Pre-1.0; deliberately no MCP, sub-agents or permissions in core (third-party add-ons); no documented turn limit or fallback |
| Goose recipes | `max_turns`, recipes, MCP, headless. 5-minute headless timeout; behaviour with weak NIM models unproven |
| Kilo CLI (opencode fork), Qwen Code, Crush | Same shape as opencode, same gaps; Crush's licence is FSL |
| Codex CLI | Custom providers need the Responses API; hosted NIM support unverified |
| Aider | Maintenance slowing; no MCP or roles |
| OpenHands | Heavy, sandbox-oriented |
| Claude Agent SDK | Not usable with non-Claude models |
| **Thin runner on the Vercel AI SDK** | **Chosen.** `generateText` with `stopWhen`, `prepareStep`, `repairToolCall`, an MCP client and an OpenAI-compatible provider cover the loop; we add the coding tools, permissions, fail-over and audit log (about 500 lines) |

The AI SDK over `pi-ai`: it ships the MCP client we need for the typescript server, tool-call repair and step control in
one maintained package (Apache-2.0, v7), where `pi-ai` is pre-1.0. `pi-ai`'s mid-session model hand-off is reproduced by
simply passing the accumulated messages to the next model.

## Decision

Add `scripts/ai-runner/` (`run.mjs` CLI, `loop.mjs`, `tools.mjs`, `perms.mjs`) as an opt-in runtime selected with
`scripts/agent-run.sh --runtime ai`. It reads the existing agent files and `opencode.jsonc` (same permission semantics), so
there is one place to maintain personas. opencode remains the default and the interactive runtime. See
[docs/library/ai-runner.md](../library/ai-runner.md).

## Consequences

- Unattended runs survive 429s, loops and spent budgets; every step is in a JSONL audit log.
- We own ~500 lines of runner code and the file/shell tools; the SDK is pre-existing but moves fast (v7 today), so pin it.
- Persona skills are not auto-loaded in this runtime.
- Revisit if Pi reaches 1.0 with MCP and turn limits in core, or if opencode gains in-run model fail-over.
