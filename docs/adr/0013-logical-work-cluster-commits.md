# 0013: Logical work cluster commits

- Date: 2026-12-21
- Status: Accepted

## Context

Arborea's history mixes several intents into single commits (for example,
"restore game slice content, rebuild island scores, fix BDD island test"), and
agent sessions produce large multi-area dumps: content, code, tooling, and
docs landing together. Such commits are hard to review, revert, and bisect,
and they give a fresh session no clean boundary to hand off at. The team also
needs a rule for when committed work leaves the machine: sessions are cleared
frequently (`/new`, compaction), and unpushed commits are invisible to other
checkouts.

## Decision

We will commit in logical work clusters: one intent per commit, discovered by
intent × area, ordered so every commit is green, messaged with Conventional
Commits, gated per commit by the matching verification, and pushed at each
cluster boundary. The full procedure lives in `docs/commit-protocol.md`;
`AGENTS.md` working rules 11–12 enforce it.

## Consequences

### Positive

- History is bisectable and revertible at feature granularity.
- Every commit is a safe handoff boundary, so sessions can be cleared without
  losing state.
- Review and QA can target single intents; anti-patterns ("Monday dumps", WIP
  on shared branches) are named and forbidden.
- The remote stays a source of truth; `HANDOFF.md` never claims work that has
  not been pushed.

### Negative

- More commits and staging discipline per session; splitting shared files
  (indexes, playbooks) across clusters takes extra care (`git add -p` or
  strip → commit → restore).
- Docs-only changes still need a link-resolution gate, so even the smallest
  change is never literally one keystroke.

## Alternatives considered

- One commit per session ("Monday dump") — simpler, but unreviewable and
  un-revertible at feature level; rejected.
- Free-form messages with occasional `feat:`/`fix:` prefixes — the previous
  state; inconsistent and ambiguous about scope; rejected.
- Squash-merge per pull request — hides the cluster structure in main history
  and breaks bisectability between clusters; rejected.
- Commit hooks enforcing message format — premature for a solo alpha; the
  protocol and playbook rules suffice; revisit if violations appear.

## Validation

- `git log --oneline` shows one intent per commit; no message needs "and" to
  be honest about what it contains.
- `git bisect` lands on meaningful units.
- No branch sits ahead of its remote across a session boundary.
- Trigger for revision: clusters regularly exceed the ~400-line soft cap, or
  gates get skipped under time pressure.
