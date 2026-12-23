---
name: Session handoff
description: "Keep the agent session light: write or update a rolling HANDOFF.md capturing mission, state, decisions, and next steps, then suggest clearing (/new) or compacting. Use proactively when the session grows long, after finishing a committed work cluster, when switching to an unrelated task, or when the user says wrap up, hand off, summarize, pause, clear, or start fresh. Also use when resuming work: read HANDOFF.md first."
---

# Session handoff

## Why

Long sessions bloat context with stale reads, dead ends, and superseded plans.
A short `HANDOFF.md` distills the session to what the next session needs, so
the user can `/new` (or let compaction run) without losing state.

## When this skill self-activates

Suggest a handoff + clear proactively when any of these happen:

1. **Cluster boundary** — a work cluster from `docs/commit-protocol.md` was
   just committed (checklist §9 done). This is the cleanest moment.
2. **Task switch** — the user raises a request unrelated to the current task.
3. **User signal** — the user says wrap up, hand off, summarize, pause, clear,
   context is heavy, or wants to start fresh.
4. **Heaviness proxies** — since the last handoff: 2+ completed clusters,
   5+ large file reads, several long build/test outputs, or 3+ persona loads.
5. **After a tricky fix** — snapshot the diagnosis and fix before moving on.

Do not clear mid-cluster with uncommitted work unless the handoff records the
in-flight state precisely (files + gate status); prefer committing the cluster
first.

## The handoff file

- Path: `HANDOFF.md` at the repo root. **Rolling**: overwrite it each time,
  never append. Gitignored working state — do not commit it.
- Size: under ~60 lines. Distill; never paste transcripts, file contents, or
  logs. Never include secrets or keys.
- Optional history: only if the user asks, save dated copies to
  `docs/handoffs/`.

### Template

```md
# Handoff — YYYY-MM-DD HH:MM
> Rolling handoff. A new session reads this first. Keep under 60 lines.

## Mission
One or two sentences: what we are building or fixing right now.

## Done (committed)
- `abc1234` feat(scope): one-line summary

## In flight (uncommitted)
- Cluster name — files — gate status (tests/build green?)

## Decisions
- Key choices made; ADR refs (`docs/adr/NNNN-...`)

## Next steps (ordered)
1. Concrete, resumable action

## Open questions / risks
- Anything the next session must not forget

## Pointers
- Key files, exported APIs, commands the next session needs
```

## Steps

1. Gather state: `git status --short`, `git log --oneline -5`, and recall the
   session's decisions. Do not re-read large files just to summarize them.
2. Write `HANDOFF.md` from the template above.
3. Push committed clusters (`git push`) so the remote matches the handoff —
   commit-protocol §5 forbids a branch sitting ahead at a boundary.
4. Suggest how to clear, e.g.:

   > Handoff written to `HANDOFF.md`. To keep this session light:
   > - **`/new`** — start fresh; first message: *"Read HANDOFF.md and continue."*
   > - **Keep going** — OpenCode auto-compacts near the context limit; for a
   >   manual compaction use the command palette (Ctrl+P).

5. Wait for the user; do not run `/new` yourself.

## Resuming in a new session

1. If `HANDOFF.md` exists, read it before anything else.
2. Reconcile with reality: `git status --short` and `git log --oneline -5`.
   Git wins on conflicts; update `HANDOFF.md` if it drifted.
3. Continue from **Next steps**; update the handoff at the next trigger.

## Success criteria

- `HANDOFF.md` exists, is under ~60 lines, and matches the repo state.
- The user was offered `/new` (or compaction) at a cluster boundary or task
  switch, without being nagged mid-task.
- A fresh session can resume from `HANDOFF.md` alone, verified against git.
