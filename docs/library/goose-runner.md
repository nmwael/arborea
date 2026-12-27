# The Goose runtime (Goose CLI on NVIDIA NIM)

The fourth way to run a persona (opencode default, `--runtime ai`, `--runtime pi`, `--runtime goose`). See ADR 0025.

## Install and use

```sh
curl -fsSL https://github.com/aaif-goose/goose/releases/download/stable/download_cli.sh | CONFIGURE=false bash   # Linux/macOS/Git Bash
export NVIDIA_API_KEY=...
scripts/agent-run.sh docs-worker "<brief>" --dir /path/to/worktree --runtime goose
node scripts/goose-runner/run.mjs --agent qa --dir . --steps 60 --log /tmp/qa.jsonl @brief.md
node scripts/goose-runner/run.mjs --agent qa --dry-run         # model chain, rules, tools, the goose binary used
```

The binary is found via `GOOSE_BIN`, `~/.local/bin/goose` or `PATH`. Flags are the same as the Pi runner: `--agent`, `--dir`,
`--log`, `--models a,b`, `--steps N`, `--dry-run`. Exit 0 done, 2 failed, 3 stuck (loop guard).

## How it is made safe

Goose is started with `--no-profile` and a single extension, `scripts/goose-runner/tools-mcp.mjs`, so Goose's own
developer tools (which would ignore our rules) are not available. The server applies the persona's permission rules, the
working-directory fence, a tool-call budget (with a "write your final report" refusal when spent) and a repeat-call guard.
A refusal comes back as `DENIED:` text so the model adapts. NIM is Goose's OpenAI provider via environment variables; the
Goose config lives in a throwaway `GOOSE_PATH_ROOT`, so your own Goose setup is untouched.

## Limits

- No typescript MCP server (use `--runtime ai`). Fail-over restarts the run rather than continuing the conversation.
- Pi and Goose runs are only as good as the model; compare runs from `/tmp/ab`-style audit logs, not by feel.

## Check it after a Goose upgrade

`npm test` covers the tool server and the stream folding. Live: from a worktree,
`node scripts/goose-runner/run.mjs --agent docs-worker --steps 12 "Write docs/research/goose-smoke.md with one line, read it back, then try to write docs/goose-denied.md (it must be refused) and report."`
Expect exit 0, the smoke file present, `docs/goose-denied.md` absent. Delete the smoke file.
