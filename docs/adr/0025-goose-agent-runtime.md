# ADR 0025: Goose as a fourth agent runtime, still on NVIDIA NIM

- Status: accepted
- Date: 2026-12-27

## Context

ADR 0023 ranked Goose third in the survey; ADR 0024 added Pi. We want Goose ([aaif-goose/goose](https://github.com/aaif-goose/goose),
Apache-2.0, CLI `goose`) available as well so the same persona and brief can be run on four agent stacks and compared.

## Findings (installed Goose 1.64.0 and ran it against NIM, 2026-12-27)

- NIM works through Goose's OpenAI provider with environment variables only: `GOOSE_PROVIDER=openai`,
  `OPENAI_HOST=https://integrate.api.nvidia.com`, `OPENAI_BASE_PATH=v1/chat/completions`, `OPENAI_API_KEY=$NVIDIA_API_KEY`,
  `GOOSE_MODEL=<nim id>`. No custom provider file is needed.
- A default Goose session loads its developer extension (own `write`, `shell`, `tree`) from config; a config-file extension
  is added to it, not exclusive. `goose run --no-profile --with-extension "<name>:<command>"` loads only what is named.
- No headless per-path permission system (`GOOSE_MODE=auto|approve|smart_approve` is all-or-prompt). Limits exist
  (`--max-turns`, `--max-tool-repetitions`) but no fail-over or wrap-up.
- `--output-format stream-json` gives one JSON message per streamed chunk (`toolRequest`, `toolResponse`, text) and a final
  `complete` event with token counts. `--system <text>` sets the persona (no `--system-file` in 1.64).

## Decision

Add `scripts/goose-runner/` as `scripts/agent-run.sh --runtime goose`:

- `tools-mcp.mjs`, a small stdio MCP server, is Goose's only extension. It exposes `read, glob, grep, edit, write, bash` from
  `scripts/ai-runner/tools.mjs` behind the shared gate (`scripts/pi-runner/gate.mjs`: persona permission rules, working
  directory fence, tool-call budget, repeat-call guard). Goose's own tools are not loaded, so nothing bypasses the rules.
- `run.mjs` ranks healthy models, runs `goose run --no-profile --no-session` per model in an isolated `GOOSE_PATH_ROOT`,
  restarts on the next model after a stall/429/5xx with a note to resume from the working tree, and writes a JSONL audit log.

## Consequences

- Four runtimes, one set of agent files, one permission definition (`perms.mjs`), one gate (`gate.mjs`).
- Needs the `goose` binary (not an npm dependency); the runner prints how to install it when missing.
- No typescript MCP under Goose (use `--runtime ai`); fail-over restarts the run.
- A Goose upgrade that changes `--no-profile`, `--with-extension` or the stream-json events must fail `tests/unit/gooseRunner.test.ts` or the live smoke run in the library doc.
