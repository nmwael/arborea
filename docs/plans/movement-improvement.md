# Movement improvement plan — block-based grid movement

Status: planned. The current movement system uses discrete key presses
(↑/↓/←/→ / W/A/S/D) that accumulate into per-frame `MoveInput` vectors.
This produces a "blocky" feel that matches the grid-dungeon aesthetic and
keeps input simple for keyboard-first play. No analog stick or continuous
movement is needed.

## Current design (accepted)

- **Input:** Binary press/release per key. Held keys accumulate in a
  `pressed` Set; each frame the `MoveInput` is computed as:
  - `forward` = (W/arrowup) - (S/arrowdown)  ∈ {-1, 0, 1}
  - `strafe`  = (D)          - (A)          ∈ {-1, 0, 1}
  - `turn`    = (arrowright) - (arrowleft) ∈ {-1, 0, 1}
- **Physics:** `stepPlayer()` in `src/gameplay/movement.ts` turns the
  input into trigonometric displacement:
  - `dir += turn * speed * deltaSeconds`
  - `forwardX = cos(dir) * forward * distance`
  - `forwardY = sin(dir) * forward * distance`
  - `strafeX = -sin(dir) * strafe * distance`
  - `strafeY =  cos(dir) * strafe * distance`
  - Position is updated with `movePlayer()`, which does simple
    grid-aligned collision checks (`isWallAt`).
- **Why blocks are fine:**
  - Matches the Ishar 2 / classic CRPG feel — you press a key, the
    character moves one "step" in that direction.
  - No need for analog precision; keyboard directions are naturally
    discrete.
  - The `deltaSeconds` scaling makes speed consistent across frame
    rates, but input remains snap-to-grid.
  - Turning is likewise snap-to-8-compass-directions per press, which
    feels deliberate and retro.

## Refinements (optional, not required for alpha)

If the goal is to polish the "block" feel without adding analog
smoothness, consider these low-risk tweaks:

1. **Accumulated turn smoothing** — Instead of `dir` snapping to a new
   angle each frame, accumulate turn input and only update `dir` when
   the cumulative angle crosses a threshold (e.g., 45° = one compass
   quadrant). This makes turns feel more deliberate without adding
   continuous motion.

2. **Move inertia optional** — Add a tiny `velocity` variable that
   carries forward briefly when a key is released, so the character
   coasts a pixel or two. This is purely cosmetic and can be toggled
   with a config flag.

3. **Diagonal speed normalization** — The current code already handles
   this via the trigonometry, but ensure `speed * deltaSeconds` is the
   same whether moving cardinal or diagonal (it is, because cos²+sin²=1).

4. **Gameplay-relevant tweak:** Reduce `PLAYER_SPEED` from 20 to 16
   (or another value) so each "press" moves the character slightly
   fewer pixels, sharpening the block feel. This would require no code
   changes beyond the constant.

## What is NOT being changed

- No continuous analog input.
- No physics acceleration / deceleration curves.
- No momentum that persists across key releases.
- No mouse or gamepad motion controls.

## Persona + next steps

| Step | Owner | Work |
|------|-------|------|
| Document current design | Director | Add this file (`docs/plans/movement-improvement.md`) and note in `AGENTS.md` |
| Tune `PLAYER_SPEED` if needed | Developer | One-line constant change in `src/content/slice.ts` |
| Verify BDD / unit tests still pass | QA | `npm run test:bdd`, `npm test` |
| Commit as a `refactor:` cluster | Director | Keep the tree green |

## Done criteria

- Design rationale is recorded and visible to future contributors.
- No behavioral changes unless a tune constant is deliberately flipped.
- All existing tests continue to pass.

## Risks

- Over-engineering — keep changes minimal; the current design is
  intentional and matches the Ishar 2 inspiration.
- Changing `PLAYER_SPEED` may require rebalancing collision timing in
  `stepPlayer` or `movePlayer`; test after any change.