# 0003: OpenCode game-dev team with file ownership

- Date: 2026-12-20
- Status: Superseded by [0006](0006-persona-skills-instead-of-subagents.md)

## Context

Game development spans gameplay, rendering, UI, content, audio, QA, and tooling. A single general-purpose agent tends to blur responsibilities and create conflicting edits.

## Decision

We will use a primary `director` agent plus specialized subagents (`gameplay`, `renderer`, `ui`, `level`, `sound`, `narrative`, `qa`, `tooling`) with explicit file ownership in `AGENTS.md`. Subagents report exported APIs and integration notes; the director owns `src/main.ts` wiring.

## Consequences

### Positive

- Parallel work with fewer edit conflicts.
- Clear expectations for each discipline.
- Easier onboarding: agents read `AGENTS.md` and their own role file.

### Negative

- Integration is a bottleneck at the director.
- Ownership must be updated when new modules are introduced.

## Alternatives considered

- One general agent — simpler, but weaker separation and more accidental overwrites.
- Fully independent agents with shared `src/main.ts` — high conflict risk.

## Validation

Review ownership after each milestone; split or merge roles if conflicts or idle agents become common.
