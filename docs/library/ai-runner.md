# AI runner: the alternative to opencode (onboarding)

`scripts/ai-runner/` runs the same personas as `opencode run --agent X`, but on the [Vercel AI SDK](https://ai-sdk.dev)
with NVIDIA NIM as the model provider. opencode stays the default; this is the second runtime you can pick per run.
The decision and the alternatives we looked at are in [ADR 0023](../adr/0023-ai-sdk-agent-runner.md).

## Why it exists

| Problem with a plain `opencode run`                                | What the runner does                                                                                  |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| A 429 or timeout in the middle of a task loses the run             | Fails over to the next healthy NIM model **inside** the run and hands it the whole conversation so far |
| The step limit stops the agent mid-task with nothing to show       | Two steps before the limit it takes the tools away and asks for a report: done, not done, next step   |
| A weak model repeats one failing call until the budget is gone     | Loop guard: the same call 4 times forces the report and the run ends as `stuck` (exit 3)              |
| Small models emit slightly broken tool-call JSON (fences, commas)  | `repairToolCall` fixes the JSON before the call is rejected                                           |
| A model that hangs                                                 | Watchdog: no finished step in 240 s aborts that model and moves on                                    |
| Hard to audit                                                      | One JSONL line per step (model, tool calls, results, tokens) plus attempt and end records             |

## Set up (once)

1. `npm install` (the SDK packages are dev dependencies: `ai`, `@ai-sdk/openai-compatible`, `@ai-sdk/mcp`, `zod`, `yaml`).
2. Export your NIM key where you run it: `NVIDIA_API_KEY` (create it at build.nvidia.com). Inside the devcontainer, put it
   in the host environment so the container inherits it; the runner never writes it anywhere.
3. Optional: `NVIDIA_BASE_URL` to point at another OpenAI-compatible endpoint (default `https://integrate.api.nvidia.com/v1`).

## Run a persona

```bash
# the usual way: the wrapper, with the AI runtime selected
scripts/agent-run.sh content "Add three barrancos to Saltwatch" --dir /tmp/wt-content --runtime ai
AGENT_RUNTIME=ai scripts/agent-run.sh qa @brief.md          # or set it for the whole shell

# directly
node scripts/ai-runner/run.mjs --agent developer --dir /tmp/wt-dev --log /tmp/dev.jsonl "Fix the bug in ..."
node scripts/ai-runner/run.mjs --agent qa --dry-run         # print models, step budget, rules and tools; no model call
```

Flags: `--agent` (required), `--dir` (working directory, default cwd), `--log` (JSONL audit file), `--models a,b,c` (force an
ordered chain; ids like `nvidia/nemotron-3.5-lightning-30b-a3b`), `--steps N` (override the agent file), `--no-mcp`, `--dry-run`.
Without `--models` the chain is the **Healthy** models `scripts/nim-models.mjs` ranks for the agent's profile (the agent's own
`model:` pin first when it is healthy), at most four. A model that fails with 429/5xx/timeout is quarantined with
`nim-models.mjs --down`, exactly like the opencode wrapper does.

Exit codes: `0` finished (or the budget ran out and the agent reported what is left; read its report), `3` stuck in a loop,
`2` failed (no key, no model, auth error, or every model failed). The final report is on stdout; progress and the audit trail go to stderr and `--log`.

## What it reads (nothing new to maintain)

- `.opencode/agents/<name>.md`: the prompt body, `steps:` (default 60) and `permissions:`.
- `.opencode/opencode.jsonc`: the global `permissions:` and the `mcp.servers` (the `typescript` server).
- Rules use opencode's semantics: global rules first, then the agent's, **the last matching rule wins**, `ask` counts as deny
  (nobody can answer a prompt headless), no matching rule allows. Actions: `edit` (write and edit tools, resource = path
  relative to the working directory), `shell` (bash tool, resource = the command), `read`, and each MCP tool by its opencode name
  such as `typescript_find_references`. The refactoring tools are denied by the global rules, as in opencode.
- Tools a persona gets: `read`, `glob`, `grep`, `edit` (exact text replace), `write`, `bash`, plus the MCP tools. Paths cannot
  leave the working directory (`/tmp/opencode` is allowed as scratch). A denied or failed call returns an explanatory message
  to the model instead of throwing, so it can change course.

## Reading a log

```bash
jq -c 'select(.type=="step") | {step, model, calls: [.calls[].name]}' /tmp/dev.jsonl     # what it did
jq -c 'select(.type=="attempt-failed" or .type=="end")' /tmp/dev.jsonl                     # fail-overs and the outcome
```

## Differences from opencode to know about

- No sub-agents and no todo list: one persona, one brief, one worktree (`build` still delegates; it just launches runs).
- Skills are not auto-loaded; the persona prompt body is what the model gets. If a persona depends on a `persona-*` skill,
  paste the key rules into the brief or the agent file.
- The step budget counts model turns, tool calls inside one turn included. `steps:` in the agent file applies to both runtimes.
- Commits stay with the human or `build`: the runner's system note and the global rules both forbid `git add/commit/push`.

## When to use which

Use **opencode** for interactive sessions and for `build`. Use **`--runtime ai`** for unattended persona runs where a 429 or a
looping model would otherwise waste the run, or when you want the JSONL audit trail.

## Tests

`tests/unit/aiRunner.test.ts` covers the rules engine, the tools (permissions, path confinement, timeouts) and the loop
(budget summary, loop guard, fail-over keeping the conversation, auth stop) with a scripted mock model, so it runs offline in the gate.
A live smoke test: `node scripts/ai-runner/run.mjs --agent docs-worker --dir . "Create docs/research/smoke.md with one line: smoke ok, then read it back."`
