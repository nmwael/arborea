# 0016: Thin-delegator build agent with path-scoped persona subagents

- Date: 2026-12-22
- Status: Accepted

## Context

ADR 0006 put every discipline into the primary `build` session as persona skills, and ADR 0014 kept all code and integration there, delegating only lore and docs batches. In practice the primary session accumulated every file read, test log, and dead end, which caused looping and context creep. `opencode.jsonc` also named a `default_agent` (`thin-delegator`) that did not exist, and the global `subagent: *` allow let every child, including the cheap Tier 2 agents and built-in `explore`, spawn further agents. NVIDIA NIM endpoints used by pinned agents are unstable, so a pinned model can be down for hours without anyone noticing.

OpenCode 2.6.6 evaluates `permissions` with the last matching rule winning, matches `edit` resources against project-relative paths, and lets `.opencode/agents/build.md` override the built-in `build` agent.

## Decision

We will make `build` a thin delegator: it may edit only `HANDOFF.md` and `docs/work-tracker.md`, and it routes every implementation unit to a path-scoped persona subagent (`qa`, `developer`, `ui`, `content`, `sound`, `tooling`, `integrator`) running on the session model, plus the existing Tier 2 `lore-writer` and `docs-worker`. Only `build` may spawn subagents, and the built-in `general` agent is not delegable. Children may run tests and builds but no mutating git commands. Verification runs through `scripts/gate.sh` (compact output), and model health is checked with `scripts/nim-models.mjs` against nimstats.aathil.com; agents with an unhealthy pinned model are routed around, not re-pinned automatically.

This supersedes the "one persona at a time in the primary session" part of ADR 0006 and the "Tier 1 is the primary session" part of ADR 0014. Tiering, briefs, and quality gates from ADR 0014 still apply.

Amendment (2026-12-22): `SESSION_START.md` was folded into a committed "Next session" section of `docs/work-tracker.md`, so human plans have one home that survives across machines, and `build`'s editable files shrink to two.

## Consequences

### Positive

- The primary context holds plans, briefs, reports, and diffs, not file dumps and logs.
- Ownership in `AGENTS.md` is enforced by permissions instead of instructions.
- Independent units with disjoint paths can run in parallel.
- Dead NIM endpoints are detected at session start and routed around.

### Negative

- Every unit needs a self-contained brief; vague briefs produce weak child output.
- Cross-area units must be split, which adds a hand-off step.
- Child sessions repeat some codebase discovery.
- Model suggestions depend on a third-party site; when it is unreachable the script falls back to a stale cache and says so.

## Alternatives considered

- Keep persona skills in the primary session (ADR 0006) — simplest, but this is what caused context creep.
- A separate `thin-delegator` primary agent alongside `build` — two primaries with overlapping roles; overriding `build` keeps the default path obvious.
- Auto-repin agent models from nimstats — config churn and noisy commits as the fleet fluctuates; routing around is reversible and free.

## Validation

- `opencode debug agents` lists `build` with `edit: *` denied except the three coordination files, and `subagent` allowed only for the roster and `explore`.
- No child agent resolves `subagent` to allow, or `git commit`/`git push` to allow.
- `scripts/gate.sh` passes on the tree after the change.
- Revisit if child briefs routinely fail twice (move that area back to the primary) or if OpenCode adds per-call model selection for subagents.
