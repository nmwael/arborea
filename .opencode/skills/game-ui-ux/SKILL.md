---
name: Game UI UX
description: Design the HUD, menus, party panel, and accessibility rules for Arborea. Use for any UI, overlay, typography, focus, or readability work.
---

# Game UI/UX

## When to use

Use this skill for HUD additions, menus, inventory, party status, message logs, key legends, or responsive/accessibility fixes.

## Steps

1. State what the player must know at a glance and remove anything else from the primary HUD.
2. Keep critical information visible without color alone: pair color with icons, labels, or shape.
3. Use CSS custom properties from `../../../src/styles/**` for palette, spacing, and typography.
4. Make keyboard and arrow-key navigation explicit; every interactive element needs a visible focus state.
5. Check small windows and fullscreen; avoid fixed pixel positions that overlap the canvas center.
6. Update the DOM from state changes or events, not every animation frame, unless a value truly animates.
7. Coordinate with `director` for `src/main.ts` wiring and report the exported UI API.

## Success criteria

- Readable at 1280x720 and a smaller window.
- Focus states are visible.
- No critical text relies on color alone.
- UI lives in `src/ui/**`/`src/styles/**` and `index.html`, not renderer code.
