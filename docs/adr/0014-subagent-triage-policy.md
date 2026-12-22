# 0014: Sub-agent triage policy

- Date: 2026-12-21
- Status: Accepted, amended by ADR-0016

## Context

The commit protocol and tooling clusters now include a work triage skill (`work-triage`) and two scoped sub-agents (`lore-writer`, `docs-worker`) on the `nemotron-3.5-bolt-e4b` model. The primary session (`build`) retains ownership of all code, design, BDD scenarios, integration, and commits. The question is whether to formalize the tiered delegation model, codify the scoring axes and routing rules, and add the agent permissions to `opencode.jsonc`.

## Decision

We will formalize the work triage policy as a standing team practice:

1. **Tier 1** (primary session) owns all code (`src/**`), BDD scenario design, game feel, UI/UX, integration, commits, pushes, and any ambiguous or high-judgment work.

2. **Tier 2** sub-agents (`lore-writer`, `docs-worker`) run on `nvidia/nvidia/nemotron-3.5-bolt-e4b` with hard path-scoped edit permissions:
   - `lore-writer`: `docs/lore/**`, `src/content/**` — brief-driven original content only
   - `docs-worker`: `docs/research/**`, `docs/assets/**`, `docs/plans/**` — mechanical chores only (cross-links, registries, formatting)
   - Both require a self-contained brief with: unit, files, template, acceptance criteria (palette, originality, links). Children never commit or push; the director reviews diffs, runs gates (`npm test`, `npm run test:bdd`, link checks), and commits per the commit protocol.

3. **Tier 3** (built-in `explore` subagent) for read-only sweeps, codebase mapping, and search.

4. **Routing rule**: A work unit is Tier 2 only if all four axes are favorable:
   - Spec clarity: a brief/template exists
   - Judgment load: mechanical, not design/aesthetic/architectural
   - Risk area: docs/lore only, does not touch `src/**`, UI, or audio
   - Independence: disjoint ownership from other units
   If any axis is unfavorable, the unit defaults to Tier 1.

5. **Escalation**: A child reporting it cannot follow the brief → fix the brief or take the unit into Tier 1; never let it improvise scope. Permission errors in a child's report mean a routing mistake; do not widen permissions.

6. **ADR amendment**: This ADR replaces the informal policy from ADR 0006 (section "Less parallelism than real subagents"). The earlier no-subagents directive is superseded by the new tiered model with hard path scoping.

## Consequences

### Positive

- Controlled parallelism: low-risk, well-specified units can be farmed out without risking scope creep.
- Clear ownership: Tier 1 always owns code, design, and integration; Tier 2 is strictly limited to documented, low-risk content.
- Quality gates preserved: the director still runs all verification steps before committing; children never bypass the gate.
- The subagent statusline plugin (`opencode-subagent-statusline`) provides live visibility into child activity in the TUI sidebar.

### Negative

- Additional overhead: every delegation requires a brief, scoring, and review step.
- Two new agents and permissions to maintain in `opencode.jsonc`.
- If briefs are poorly scoped, the policy degenerates into Tier 1 only, adding friction without benefit.

## Alternatives considered

- Keep the informal "no subagents" policy from ADR 0006 — simplest, but loses the efficiency of delegating well-specified content batches.
- One general agent with no personas — loses discipline focus and explicit ownership in `AGENTS.md`.
- Unrestricted sub-agents — risks scope creep and the "Monday dump" anti-pattern the commit protocol was designed to prevent.

## Validation

- No `.opencode/agents` directory with unrestricted agents; only the two path-scoped agents defined in `AGENTS.md`.
- `opencode.jsonc` lists only `lore-writer` and `docs-worker` under `agents`, both with `mode: subagent` and path-scoped `permissions`.
- Every delegation is recorded in `HANDOFF.md` (session-handoff skill) with brief, scoring, and outcome.
- `npm test` and `npm run test:bdd` pass unchanged after any delegation session.

## Alternatives for future revision

- If the tiered model proves overhead-heavy, revert to Tier 1 only and remove the agents/permissions.
- If more agent types are needed, create a new ADR amending this one.
