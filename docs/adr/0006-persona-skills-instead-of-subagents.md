# 0006: Persona skills instead of subagents

- Date: 2026-12-20
- Status: Partly superseded by ADR-0014 and ADR-0016

## Context

ADR 0003 created nine custom OpenCode agents for gameplay, rendering, UI, level design, sound, narrative, QA, tooling, and direction. Each subagent adds a separate session, permission set, and integration handoff. For a small browser prototype this is heavier than needed and makes the director a bottleneck.

OpenCode has no first-class persona primitive, but skills are advertised by description and loaded on demand. A skill can therefore act as a lightweight role profile without a custom agent or child session.

## Decision

We will remove custom OpenCode agents, use the built-in `build` agent as the default, deny subagent use in configuration, and represent disciplines as on-demand persona skills under `.opencode/skills/persona-*`. One persona is loaded at a time in the primary session; technical skills remain separate and task-scoped.

## Consequences

### Positive

- Fewer files and no per-agent permission/model/step configuration.
- No subagent context switching or background handoff latency.
- Personas load only when relevant, keeping normal prompts small.
- Ownership stays explicit in `AGENTS.md`.

### Negative

- Less parallelism than real subagents.
- No hard permission isolation between roles; discipline relies on instructions.
- Switching personas mid-task adds a small skill load step.

## Alternatives considered

- Keep nine subagents — clear isolation, but heavy for a prototype.
- Put every persona in `AGENTS.md` — always loaded, bloating every prompt.
- One general agent with no personas — simplest, but loses discipline focus.

## Validation

- No `.opencode/agents` directory remains.
- `default_agent` is `build` and subagent use is denied.
- `/persona <role>` loads the matching `persona-*` skill.
- `npm run build` passes after the refactor.
