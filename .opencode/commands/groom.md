---
description: Turn Ideas inbox entries (and stale backlog) into ready-to-build tracker items
---

Groom the tracker. Focus (optional): $ARGUMENTS

1. Read the "Ideas inbox" and the `backlog` items of `docs/work-tracker.md`, plus the stage list in `docs/plans/roadmap.md` (headings only). If a focus was given, groom only matching ideas or items.
2. For each idea, draft a tracker row: next free ID in the right system (HUD, CMB, GPL, ISL, AUD, CNT, ASSET, PLN, TOL), a short title, status `backlog`, owner `unclaimed`, and Links. Add a one-line **Done when** (player-visible where possible) in Links. Split anything that would exceed ~10 files. Merge duplicates. For ideas that describe a feeling rather than a change, do not guess: load `feedback-shaping` and ask its numbered questions before drafting the row. Flag anything that conflicts with `content-originality` (no Ishar 2 names, story, or assets).
3. For ideas too large for one item, propose a plan doc instead: delegate to `integrator` (with `game-slice`) to write `docs/plans/<slug>.md` with goal, slice, units, cut list, and done criteria, and add one tracker item that links it.
4. Suggest which items are ready for `planned` (clear done-when, no open product questions) and which roadmap stage each belongs to.
5. Present the proposal compactly, then offer a numbered choice:
   1) apply all, 2) apply some (list numbers), 3) adjust, 4) discard.
6. On apply: edit the tracker (rows added, inbox lines removed), wait for any plan docs, then commit as `chore(tracker): groom ideas into items` (plan docs ride along as `docs(plans)` in their own commit first) and push.

Ask the human only about genuine product questions (what the player should experience). Decide technical details yourself.
