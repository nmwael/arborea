---
description: Groom a GitHub issue into a tracker item (read issue → inbox → groom item)
---

Groom a GitHub issue into a work-tracker item. Focus (optional): $ARGUMENTS

Usage: /groom-from-issue <issue-number>

1. Fetch the GitHub issue (title, body, labels, state) via `gh issue view <n> --json title,body,labels,state`.
2. Add it to the "Ideas inbox" section of `docs/work-tracker.md` as `- YYYY-MM-DD <title> — <body preview> (gh:#<n>) (by human)`.
3. Run the groom logic (same as `/groom`):
   - Determine the system from the issue content/title (HUD, CMB, GPL, ISL, AUD, CNT, ASSET, PLN, TOL).
   - Assign the next free ID in that system.
   - Set status `backlog`, owner `unclaimed`.
   - Add a one-line **Done when** (player-visible where possible) in Links.
   - Split anything that would exceed ~10 files. Merge duplicates.
   - Flag anything that conflicts with `content-originality` (no Ishar 2 names, story, or assets).
4. Ensure the GitHub issue has labels `agent:run` and `status:backlog` (add if missing).
5. For ideas too large for one item, propose a plan doc instead: delegate to `integrator` (with `game-slice`) to write `docs/plans/<slug>.md`.
6. Present the proposal compactly, then offer a numbered choice:
   1) apply all, 2) apply some (list numbers), 3) adjust, 4) discard.
7. On apply: edit the tracker (rows added, inbox lines removed), update GitHub issue labels, then commit as `chore(tracker): groom issue #<n> into item` and push.

Ask the human only about genuine product questions (what the player should experience). Decide technical details yourself.
