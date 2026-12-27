# The Pi runtime (Pi coding agent on NVIDIA NIM)

The third way to run a persona, next to opencode (default) and the AI SDK runner. See ADR 0024 for why it exists.

## Use it

```sh
export NVIDIA_API_KEY=...                       # same key as everywhere else
scripts/agent-run.sh docs-worker "<brief>" --dir /path/to/worktree --runtime pi
# or directly
node scripts/pi-runner/run.mjs --agent qa --dir . --steps 60 --log /tmp/qa.jsonl @brief.md
node scripts/pi-runner/run.mjs --agent qa --dry-run        # model chain, rules, tools, the pi binary used
```

Flags: `--agent`, `--dir` (working directory; the fence), `--log` (JSONL audit), `--models a,b` (force a chain),
`--steps N` (tool-call budget; default the agent file's `steps`), `--dry-run`. Exit 0 done, 2 failed, 3 stuck.
`npm install` provides Pi (`@earendil-works/pi-coding-agent`, pinned 0.74.2); a `pi` on PATH is the fallback.

## What the wrapper adds to Pi

| Need | How |
| --- | --- |
| Persona | the agent file body as `--system-prompt`, plus runtime notes |
| Permissions | `gate.mjs` (Pi extension) evaluates the same `permissions` rules as opencode (`perms.mjs`) on every tool call; a refusal comes back as `DENIED: ...` text |
| Fence | paths outside `--dir` (and `/tmp/opencode`) are refused |
| Budget | after `--steps` calls every call is refused with "write your final report now" |
| Loop guard | the same call more than 4 times is refused with a `LOOP:` message |
| Models | NIM as a custom OpenAI-compatible provider in a temporary agent dir (`PI_CODING_AGENT_DIR`), so your `~/.pi` is untouched |
| Fail-over | a stalled run (no output for 4 minutes, `PI_STALL_MS`), 429/5xx or timeout quarantines the model and restarts on the next healthy one with a note to resume from `git status`/`git diff` |
| Audit | JSONL: attempts, every tool call, failures, the end status |

## Limits

- No typescript MCP server (Pi 0.74.2 has no MCP). Use `--runtime ai` when a persona needs it.
- Fail-over restarts instead of continuing the conversation.
- Pi's own sessions are off (`--no-session`); the audit log is the record.
- Pi 1.x (Node >= 22.19) adds MCP and `agent_settled`; the runner already accepts either completion event.

## Check it still works after a Pi upgrade

`npm test` covers the gate and the event parsing. For the live path, from a worktree:
`node scripts/pi-runner/run.mjs --agent docs-worker --steps 12 "Write docs/research/pi-smoke.md with one line, read it back, then try to write docs/pi-denied.md (it must be refused) and report."`
Expect exit 0, the smoke file present, `docs/pi-denied.md` absent. Delete the smoke file.
