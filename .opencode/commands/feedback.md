---
description: Give feedback on how the game looks or feels; the AI shows the current state, asks a few numbered questions, and turns it into concrete work
---

Feedback: $ARGUMENTS

Load `feedback-shaping` and follow it:

1. Restate the feedback in one line; if it is a bug or a precise change, say so and route it (`/idea` line or tracker item) without shaping.
2. Otherwise capture the current state with `node scripts/snap.mjs` (choose the view) and give the human the PNG paths.
3. Ask at most 3 numbered questions with concrete, visible options, including "what must stay as it is". Wait for the answers.
4. If it is visual and the answers still leave room, offer: 1) build 2–3 variants to compare (via `ui`, behind `?look=` flags), 2) go straight to a tracker item, 3) just capture it in the Ideas inbox for later.
5. Write the result as tracker item(s) with a concrete Done when and `sign-off: visual`, in the human's words plus the chosen options. Commit as `chore(tracker): shape feedback into items` and push. Offer to start it now with `/next <id>`.
