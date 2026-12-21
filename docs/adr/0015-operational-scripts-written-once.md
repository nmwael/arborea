# 0015: Operational scripts are written once and versioned

- Date: 2026-12-21
- Status: Accepted

## Context

Recurring operational jobs — GPU portrait batch generation, audio
transcoding, asset export — have been run as inline shell one-liners
and ad-hoc loops. In the 2026-12-21 session the portrait batch loop
was written inline twice: the first version suppressed errors and
lost the failure details for 30 characters; the second version added
error logging but was itself discarded afterwards. Inline scripts are
not reviewable, not reproducible across sessions, and easy to get
wrong under time pressure.

The repository already has homes for this tooling — `scripts/` for
asset/build exporters (`export-sprites.mjs`, `export-portraits.mjs`)
and `.devcontainer/` for devcontainer/host integration
(`gpu-api.py`, `arborea-portrait.py`) — but nothing required using
them.

## Decision

We will write operational scripts once, as versioned files, and store
them where they belong: `scripts/` for asset and build tooling run
from the repository root, `.devcontainer/` for devcontainer/host
integration tools. Inline shell is reserved for genuinely one-off
commands.

Scripts should be idempotent (skip outputs that already exist), log
failures instead of swallowing them, and document usage in a header
comment. Discoverable aliases (`npm run <job>`) may wrap them.

## Consequences

### Positive

- Batch jobs are reproducible, reviewable, and survive session loss;
  failures are diagnosable after the fact.
- Future sessions and sub-agents reuse script paths (referenced from
  `HANDOFF.md`) instead of rewriting loops.
- Consistent with the existing `scripts/` and `.devcontainer/`
  precedents.

### Negative

- A small up-front cost per job; trivial one-offs stay inline by
  exception.
- Scripts must be kept in sync with pipeline changes (for example the
  per-island portrait output layout).

## Alternatives considered

- Keep rewriting inline shell each session — fastest per job, but it
  loses error detail and reproducibility; rejected.
- Put all tooling in `scripts/` — blurs the devcontainer/host
  boundary; `.devcontainer/` tools run inside the container and talk
  to the host GPU API. Rejected in favour of two clear homes.
- npm scripts only — npm covers Node jobs, but shell batch loops and
  Python API clients still need real files; aliases can wrap them
  later.

## Validation

- Future batch work references versioned script paths in commits and
  `HANDOFF.md` instead of inline loops.
- The next portrait batch runs from a versioned script under
  `scripts/` as part of the per-island layout follow-up.
- Revision trigger: a job that is genuinely one-off and clearly
  better inline is recorded as an exception in the session and kept
  inline.