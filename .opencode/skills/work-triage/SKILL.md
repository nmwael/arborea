---
name: Work triage
description: Route work across model tiers and scoped subagents to parallelize safely. Use when a request contains multiple independent units, when deciding whether a cheaper model (Nemotron bolt-e4b) can handle part of the work, before fanning out lore or docs batches, or when grooming a backlog. Code, design, integration, and commits always stay with the primary model.
---

# Work triage

## Why

One session serializes everything. Well-specified, low-risk units (lore
batches from a brief, docs chores, read-only research) do not need the primary
model, and OpenCode V2 subagents now have hard path-scoped edit permissions,
so delegation no longer trades away isolation. Judgment-heavy work stays put.

## Tiers

| Tier | Worker | Model | Scope |
| --- | --- | --- | --- |
| 1 | Primary session (`build`) | session model | All code (`src/**`), BDD scenario design, game feel, UI/UX, integration, commits, pushes, anything ambiguous |
| 2 | `lore-writer` subagent | `nvidia/nvidia/nemotron-3.5-bolt-e4b` | `docs/lore/**`, `src/content/**` — brief-driven original content |
| 2 | `docs-worker` subagent | `nvidia/nvidia/nemotron-3.5-bolt-e4b` | `docs/research/**`, `docs/assets/**`, `docs/plans/**` — mechanical chores |
| 3 | `explore` subagent (built-in) | inherited | Read-only research sweeps, codebase mapping |

Everything not Tier 2/3 is Tier 1. When in doubt, Tier 1.

## Procedure

1. **Decompose** the request into work units, each cluster-sized per
   `docs/commit-protocol.md` §2 (one intent, describable without "and").
2. **Score** each unit on four axes:
   - *Spec clarity* — does a brief, template, or exact example exist?
   - *Judgment load* — mechanical, or design/aesthetic/architectural?
   - *Risk area* — docs/lore only, or does it touch `src/**`, UI, or audio?
   - *Independence* — disjoint ownership paths from the other units?
3. **Route**: Tier 2 requires all four favorable (clear brief, mechanical,
   low-risk area, independent). Tier 3 for read-only sweeps. Otherwise Tier 1.
4. **Brief** each Tier 2 child. Children start with fresh context, so the
   brief must be self-contained:

   ```
   BRIEF
   - Unit: <one intent, cluster-sized>
   - Files: <exact paths to create or edit>
   - Template: <existing file to copy structure from>
   - Criteria: <acceptance checklist — field shapes, tone, originality, links>
   - Report: files touched, deviations, blockers
   ```

5. **Fan out** with the `subagent` tool, at most 3 children in parallel.
   Children run in the background; collect their reports. Watch live
   progress in the subagent sidebar (`opencode-subagent-statusline`;
   `<leader>z` focuses the list).
6. **Track** running children in `HANDOFF.md` if the session might be cleared
   mid-flight (session-handoff skill).

## Quality gates (non-negotiable)

- Review every child diff before staging: read it fully; tests line by line.
- Run the full gate for the area: `npm test`, `npm run test:bdd`,
  `npm run build` for anything touching `src/**`; link resolution for docs.
- Reject and rework on: scope violations, originality violations, weakened or
  deleted tests, invented facts. Two failures on the same unit → reassign to
  Tier 1 and stop fanning out that area.
- The director alone commits and pushes, one cluster per child output, per
  `docs/commit-protocol.md`. Children never commit or push.

## Escalation and limits

- A child reporting it cannot follow the brief → fix the brief or take the
  unit into Tier 1; never let it improvise scope.
- Permission errors in a child's report mean a routing mistake: the unit
  belonged to a different area. Re-route, do not widen permissions.
- Widening an agent's path scope or adding new subagents requires an ADR
  amendment (see ADR 0014 validation criteria).

## Success criteria

- Zero out-of-scope edits (permissions enforce; anomalies get reported).
- Child outputs pass gates on integration; no quality regression is
  traceable to a downshifted batch.
- Tier 1 session time is spent on design, code, and integration — not on
  brief-driven content filling.
