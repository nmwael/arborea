# Commit Protocol: Logical Work Clusters

Every commit in this repository — made by a human or an agent — must be a
**logical work cluster**: one coherent unit of intent that is independently
reviewable, verifiable, and revertible. This protocol defines how to find
clusters, how to stage and order them, and how to message them.

## 1. What is a work cluster

A cluster is one **"why"**, not one file list:

- one feature, one bug fix, one content batch, one refactor, one tooling change
- tests belong to the cluster they verify (written first or alongside, per
  `bdd-tdd`)
- docs ride along with the change they describe; a docs-only cluster is fine
  when the docs are the work (lore, research, ADRs)

If you need the word **"and"** to describe a commit ("added scenarios *and*
fixed the BDD test"), it is at least two clusters.

## 2. Cluster discovery (before staging anything)

1. Inventory: `git status --short` and `git diff --stat` (include untracked
   files).
2. Label every file/hunk with an intent: `feat` | `fix` | `docs` | `refactor`
   | `test` | `chore` | `perf` | `style`.
3. Group by **intent × area**. Persona ownership areas (`lore`/content,
   `render`, `ui`, `audio`, `tests`, `tooling`) are a good area proxy.
4. Cross-cluster files: if one file serves two clusters (e.g. an index page),
   split it with `git add -p`, or put the shared file in the **last** commit of
   the group and say so in its body.
5. Write the cluster list down before the first `git add`. Expected output:
   1–7 clusters for a typical session; more means the session was too broad
   (split the work next time, not the commits).

## 3. Cluster ordering

Commit in dependency order so **every commit leaves the tree green**:

1. scaffolding / config / tooling
2. data and content (maps, lore, scenarios, characters)
3. logic (gameplay, systems, render)
4. tests for the above (or interleaved TDD-style: failing test commit → green
   implementation commit is also allowed, each individually green)
5. docs, indexes, ADRs, CHANGELOG updates that reference the above

If a cluster cannot stand alone green, merge it into the cluster it depends on
or reorder. Never commit a red tree "temporarily".

## 4. Message format (Conventional Commits)

```
<type>(<scope>): <subject>

<body>

<footer>
```

- **type**: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `perf`, `style`
- **scope**: the area — `lore`, `raycaster`, `ui`, `audio`, `bdd`, `tooling`,
  `adr`, etc. Omit only when truly repo-wide.
- **subject**: imperative mood, lowercase, ≤ 72 chars, no trailing period.
  Describe the cluster's intent, not the file list.
- **body** (optional, wrap at 72): *why* the cluster exists and what changed
  at cluster level. Bullets are fine. Do not enumerate every file.
- **footer** (optional): `Refs: docs/adr/XXXX-...`, `Closes #N`, and
  `BREAKING CHANGE: ...` (or `!` after type/scope) for breaking changes.

Examples:

```
docs(lore): add detailed per-island scenario pages

One scenario page per island (opening, history, keyed locations,
beats, hazards, hooks) so slice authoring has a single source of truth.
```

```
fix(bdd): stop island scenario test from reading stale ISLAND_SCENARIOS
```

## 5. Verification gate and push (per commit, not per session)

Before each `git commit`:

- **Code changed** → `npm test` and `npm run build` pass; add
  `npm run test:bdd` when gameplay or e2e behavior changed.
- **Docs/content only** → verify relative links and paths resolve; no build
  required.
- Stage exactly the cluster: `git add <paths>` or `git add -p`, commit, then
  re-run `git status --short` to confirm no cluster leftovers were smuggled in
  and nothing intended was missed.
- Never weaken a test or skip a gate (`--no-verify`) to get a commit through.

### Options numbering and tool usage
All user‑facing options presented in prompts, commands, or scripts must either
1. give numeric choices (e.g. `1‑5`) that map directly to actions, **or**
2. invoke the dedicated option tool (e.g. `/help`, `/diagnose`, `/wt`, `/issue`).
The build agent and any sub‑agents must obey this convention: when a choice is
required, it shall emit a numbered list and read the user’s numeric response, or
delegate to the option tool and surface its output. Failure to comply is flagged
as a protocol violation during the verification gate.

### Push cadence
After each commit (once the verification gate has passed), run `git push` to update the remote repository. This per‑commit push ensures the remote is always a source of truth and that unpushed work is not lost across session boundaries.

- Push at every cluster boundary: a committed cluster is green and
  single-intent, so the remote stays a source of truth and work survives
  session loss.
- Always push before suggesting a session clear (`/new`/compact) — unpushed
  commits are invisible to other checkouts, and `HANDOFF.md` would claim work
  that never left the machine.
- Verify with `git status -sb`: no `[ahead N]` may remain at a boundary.
- Rejected push (non-fast-forward): `git fetch`, rebase the unpushed clusters
  on top, push again. Never reset or force-push a shared branch;
  `--force-with-lease` only on your own branch after a deliberate local
  history rewrite.

## 6. Size and atomicity

- Soft cap: **~400 changed lines or ~10 files** per cluster. Bigger content
  batches split by sub-area (e.g. one cluster per island region).
- No drive-by refactors or reformatting mixed into logic commits — those are
  their own `refactor:` / `style:` clusters, committed before or after, never
  inside.
- No WIP/`fixup!`/`squash!` commits on shared branches; clean them up locally
  before pushing.
- Generated artifacts (built bundles, caches) are not committed unless the
  change that produced them is also committed.

## 7. Anti-patterns

- `misc`, `updates`, `fix stuff`, `WIP` commits
- one commit mixing content + code + tooling ("the Monday dump")
- amending or rebasing commits that are already pushed
- committing tests in a separate later session from the code they verify
- changelog/ADR updates detached from the change they document

## 8. Worked example

Current uncommitted tree (2026-12-21) splits into four clusters:

| # | Cluster | Files | Commit |
| --- | --- | --- | --- |
| 1 | Island scenario pages | `docs/lore/scenarios/*.md` | `docs(lore): add detailed per-island scenario pages` |
| 2 | Character roster | `docs/lore/characters/**` | `docs(lore): add recruitable character roster and profiles` |
| 3 | Portrait pipeline | `docs/assets/ai-portraits.md` | `docs(assets): document AI portrait pipeline` |
| 4 | Index wiring | `docs/lore/islandScenarios.md` | `docs(lore): link scenario and character pages from island index` |

Cluster 4's file contains hunks that belong to clusters 1 and 2; per §2.4 the
index commit goes last (or the hunks are split with `git add -p` into 1 and 2
and cluster 4 disappears).

## 9. Quick checklist

```
[ ] git status + diff reviewed, all changes inventoried
[ ] clusters listed with intent labels, each describable without "and"
[ ] ordered so every intermediate commit is green
[ ] each commit: stage exactly its files → run gates → commit → git status check
[ ] messages follow §4; refs to ADRs/issues in footers
[ ] nothing left over that belongs to a named cluster
[ ] pushed at the boundary; no `[ahead N]` left before a session clear
```
