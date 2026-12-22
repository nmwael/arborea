---
name: Work triage
description: Route work units to the path-scoped persona subagents and the cheaper Tier 2 NIM agents. Use when a request contains multiple units, when deciding whether a cheap pinned model can take part of the work, before fanning out lore or docs batches, or when grooming a backlog. Planning, review, and commits stay with the build agent.
---

# Work triage

## Why

One session serializes everything. Well-specified, low-risk units (lore
batches from a brief, docs chores, read-only research) do not need the primary
model, and OpenCode V2 subagents now have hard path-scoped edit permissions,
so delegation no longer trades away isolation. Judgment-heavy work stays put.

## Tiers

The primary `build` agent is a thin delegator (ADR 0016): it plans, routes,
gates, reviews, and commits, but does not implement. Tier 1 work runs in
path-scoped persona subagents on the session model.

| Tier | Worker | Model | Scope |
| --- | --- | --- | --- |
| 0 | `build` (primary) | session model | Planning, routing, gate, diff review, commits, pushes, tracker, `HANDOFF.md` |
| 1 | `qa`, `developer`, `ui`, `content`, `sound`, `tooling`, `integrator` | session model | All code (`src/**`), BDD/tests, game feel, UI/UX, wiring, ADRs, anything ambiguous — each only in its own paths |
| 2 | `lore-writer` | pinned cheap NIM model | `docs/lore/**`, `src/content/**` — brief-driven original content |
| 2 | `docs-worker` | pinned cheap NIM model | `docs/research/**`, `docs/assets/**`, `docs/plans/**` — mechanical chores |
| 3 | `explore` (built-in) | session model | Read-only research sweeps, codebase mapping |

Everything not Tier 2/3 is Tier 1. When in doubt, Tier 1. Before routing to
Tier 2, confirm its pinned model is Healthy (`node scripts/nim-models.mjs
--check`); if not, route to the Tier 1 fallback (`lore-writer` → `content`,
`docs-worker` → `integrator`).

## Procedure

1. **Decompose** the request into work units, each cluster-sized per
   `docs/commit-protocol.md` §2 (one intent, describable without "and").
2. **Score** each unit on four axes:
   - *Spec clarity* — does a brief, template, or exact example exist?
   - *Judgment load* — mechanical, or design/aesthetic/architectural?
   - *Risk area* — docs/lore only, or does it touch `src/**`, UI, or audio?
   - *Independence* — disjoint ownership paths from the other units?
3. **Route**: Tier 2 requires all four favorable (clear brief, mechanical,
   low-risk area, independent). Tier 3 for read-only sweeps. Otherwise Tier 1,
   to the persona that owns the paths; a unit spanning two ownership areas is
   two units.
4. **Brief** each child (Tier 1 and Tier 2). Children start with fresh context, so the
   brief must be self-contained:

   ```
   BRIEF
   - Unit: <one intent, cluster-sized>
   - Files: <exact paths to create or edit>
   - Template: <existing file to copy structure from>
   - Criteria: <acceptance checklist — field shapes, tone, originality, links>
   - Report: files touched, deviations, blockers
   ```

5. **Fan out** with the `subagent` tool, at most 3 children in parallel,
   only when their paths are disjoint.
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
- `build` alone commits and pushes, one cluster per unit, per
  `docs/commit-protocol.md`. Children never commit, push, or stage (their
  shell permissions deny mutating git commands).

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
- The `build` session's context is spent on planning, routing, and review;
  implementation detail lives in child sessions.
