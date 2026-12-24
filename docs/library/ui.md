# UI best practices — Arborea

Date: 2026-12-24

Status: drafted

Advice for the UI/UX designer persona. Covers HUD, menus, overlays, typography, focus, readability, and accessibility. Owns `src/ui/**`, `src/styles/**`, `index.html`, `art/generated/items**`.

This is the reference page for how Arborea's interface should look and behave. It is advice, not code: ownership and permissions live in `AGENTS.md`, and the architectural decision is ADR 0008 (DOM/CSS overlays, viewport-first, original visual language). Every section keeps the library format — TL;DR first, rule tables, then reasoning — and ends with Sources.

## TL;DR

- **Viewport first.** The first-person raycaster canvas fills most of the screen; HUD lives in CSS overlays around it and never inside renderer code. Renderer stays free of HUD code.
- **Restraint.** Every HUD element competes for the player's attention and obscures the world. Show only what the player needs right now; persistent info on screen, contextual info in on-demand overlays.
- **Minimal HUD.** Bottom five-slot party strip, right command rail for frequent actions, top status line (area name, compact compass ribbon, day/night label). Keyboard hints printed on each control.
- **Status never colour alone.** Fallen, low health, and selected states are always paired with a shape, icon, or text label — never colour only.
- **Keyboard-first, stable focus.** `WASD`/arrows move/turn; `1`–`5` select party member; `Tab`/`Shift+Tab` cycle; `Enter`/`Space` interact/attack; `F` first aid; `I` pack; `M` map; `C` character sheet; `E` use; `Esc` cancel. Every pointer action has a keyboard path; focus states are always visible.
- **Accessibility.** XAG 102 contrast for HUD elements vs background (health meters, text, minimap), screen-reader labels on buttons, `role="switch"` mute toggle, contrast preserved in all themes and at all times of day.

## HUD

### Layout principle — viewport first

The raycaster canvas occupies most of the screen and is behind everything else. HUD panels sit in DOM/CSS overlays around the canvas: bottom party strip, right command rail, top status line. The renderer (`src/render/**`) never draws HUD, and UI updates only on state changes (ADR 0008). Overlays open over the viewport; while a full sheet or map is open the world pauses unless a later design decision says otherwise.

### Persistent vs contextual information

| Kind | What it is | Where it lives |
|---|---|---|
| Persistent | Party HP summary, area name, compact compass ribbon, day/night label | Always visible — bottom strip / top line / right rail |
| Contextual | Inventory grid, character sheet, discovered map, spells, pickup prompt | Overlays opened on demand (`I`, `C`, `M`, `E`) |

Persistent information stays on screen because the player needs it constantly in a real-time game. Contextual information lives in overlays so it never clutters the exploration view. Opening an overlay must not lose the player's place: focus returns to the element that opened it when the overlay closes.

### Minimal HUD anatomy

| Element | Content | Behaviour |
|---|---|---|
| Bottom party strip | Five slots. Each: portrait, short name, HP bar + numeric value, up to two status glyphs paired with text/shape, hotkey badge `1`–`5` | Selected member gets a visible focus ring. Empty slot shows a carved bell/blank token (not colour alone). Fallen member shows a distinct icon plus the word "Fallen". |
| Right command rail | Frequent actions: Interact/Attack, First Aid, Map, Pack, Wait | Compact vertical cluster. Keyboard hints printed on each control. Opt-in full-height panel variant (`?look=f`) wraps command rail + compass + time + sound + area name + party HP summary in a single bordered panel. |
| Top status line | Area name, compact compass ribbon, day/night label with text (e.g. "Dusk") | No large always-on compass. Time shown as text + icon, not colour only. |

### HUD variants (?look=f/g/h/i)

Arborea ships one default HUD look plus named variants selected through the `?look=` URL parameter. Variants change frame material, panel texture, and accent colour while keeping identical footprint, keyboard shortcuts, and contrast:

| Variant | Visual theme | Palette source | Selection |
|---|---|---|---|
| default | Dark iron, salt-stained brass, tide-glass, bell motifs; thin line work | Arborea shared palette (`art/palette/arborea.gpl`) | No parameter |
| `?look=f` | Full-height right panel — single bordered panel wrapping command rail with breathing room, containing commands + compass + time + sound + area name + party HP summary | Same shared palette; opt-in | `?look=f` |
| `?look=g` | Carved stone/wood frame — cliff & roque (Gran Canaria-inspired); deep inset shadows, textured panel backgrounds | Earthy umber/ochre/slate | `?look=g` |
| `?look=h` | Carved stone/wood frame — barranco ravine; deep inset shadows, textured panel backgrounds | Earthy umber/ochre/slate | `?look=h` |
| `?look=i` | Carved stone/wood frame — pine forest & clearing; deep inset shadows, textured panel backgrounds | Earthy umber/ochre/slate | `?look=i` |

Variant rules:
- Each variant applies carved frame + textured panels + material-specific accents; default look is unchanged.
- Readability and contrast are preserved in every variant (no variant may reduce contrast below XAG 102).
- Only one variant is the default; the human picks which after visual sign-off.
- Variants are opt-in via URL parameter, never forced on the player.
- Keyboard shortcuts (Space/Enter/R/F/M/I) and HUD footprint are unchanged in every variant; viewport rendering is unchanged.

Variant anti-examples:
- Do not let a variant's textured panel background sit behind UI text without a contrast-safe backing layer.
- Do not change the party strip's five-slot count or the command rail's keyboard hints in a variant.
- Do not make the default look depend on `?look=`; the default must stand alone with no parameter.

### Restraint and anti-examples

| Rule | Reasoning | Anti-example (do not do) |
|---|---|---|
| Show only what the player needs now | Every element competes for attention and obscures the world | A permanently visible minimap, a ticking clock, and a scrolling combat log all on screen at once |
| Persistent info on screen, contextual in overlays | Real-time play needs HP/area/compass at a glance; inventory is rare | Opening the pack overlay covers half the viewport but never pauses — player dies while reading |
| No colour alone for status | Colour-blind players cannot rely on hue; low contrast disappears in dark dungeons | A red HP bar that means "low health" with no text, glyph, or shape |
| Stable, always-visible focus | Keyboard players must never lose their place | Focus trapped inside a closed overlay, or a focus ring hidden behind a panel |
| Keyboard hints on controls | Players learn keys by looking at the UI | Command buttons with no key printed, forcing memorisation |

## Menus & overlays

| Rule | Detail | Reasoning |
|---|---|---|
| Overlays open over viewport | Character sheet, party map, loot/pickup prompt open over the raycaster view | Keeps the world visible as context; player never leaves the exploration mode |
| Pause on full sheet/map | The world pauses while a full character sheet or map is open | Real-time combat and movement should not progress while the player reads inventory |
| Direct manipulation | Pickups and item use: select an item on the sheet, then click/activate the target | Mirrors Ishar 2's item interaction but keyboard-first; every pointer action has a keyboard path |
| Consistent exit | `Esc` cancels/closes overlays; focus returns to the element that opened it | Predictable escape hatch; no dead ends where the player is stuck in a menu |
| Dark restrained visual language | Dark iron, salt-stained brass, tide-glass, bell motifs; thin line work; shared 24–32 colour palette (Vesper Chain, not Kendoria) | Original identity, not a copy of Ishar 2's parchment-scroll frames or rock-face slots |
| Keyboard-first menus | Every menu action reachable by keyboard; hotkey badges `1`–`5` on party slots | Arborea is keyboard-first with optional mouse; Ishar 2's lack of attack/spell hotkeys was a known weakness |

Overlay focus contract:
1. Opening an overlay moves focus to the overlay's first focusable element (or a clearly labelled "close" control).
2. While open, `Tab` cycles within the overlay; `Esc` closes it.
3. Closing returns focus to the element that opened the overlay (party slot, rail button, or world canvas).
4. Screen-reader users hear the overlay's title and current focus via `aria-label` / `aria-labelledby`; live-region messages announce state changes (e.g. "Muted", "First aid used").

## Typography, focus, readability

### Legibility vs busyness

Text must be legible against dark backgrounds. Avoid busy textures behind UI text; panel backgrounds should be flat or subtly textured with sufficient contrast. Day/night tinting (warm umber on panels) must not reduce contrast below XAG 102.

### Stable focus

Focus states are always visible and never lost in overlays. Use `:focus-visible` so keyboard users see a clear ring while mouse users do not get a distracting focus outline on click. Focus order follows the visual layout (top → bottom, left → right) and wraps within an overlay.

### Hotkey badges

Party slots show hotkey badges `1`–`5`; the command rail prints keyboard hints on each control (e.g. `[F] First aid`, `[M] Map`). Badges are small, high-contrast, and always paired with a text label — never a naked number as the only affordance.

### Full hotkey table

| Key | Action | Context |
|---|---|---|
| `W` / `A` / `S` / `D` | Move forward / turn left / move back / turn right | Exploration, combat |
| Arrow keys | Same as WASD (alternative) | Exploration, combat |
| `1`–`5` | Select party member (slots 1–5) | Party strip, combat target |
| `Tab` / `Shift+Tab` | Cycle party member forward / backward | Party strip |
| `Enter` / `Space` | Interact / attack with selected member | World, combat |
| `F` | First aid / heal | Party, combat |
| `I` | Pack / inventory overlay | Exploration |
| `M` | Map overlay | Exploration |
| `C` | Character sheet overlay | Exploration |
| `E` | Use / interact with item or door | World, overlays |
| `Esc` | Cancel / close overlay | Any open overlay |
| `N` | Toggle sound mute (HUD chip, text + `aria-label`) | HUD, any time |

### Readability checklist

- Body and UI text uses a legible, original font (not Ishar 2's fonts) at a size that stays readable at 1280×720 and after resize.
- Headings and labels have clear hierarchy; no all-caps blocks for long text.
- Status glyphs are always paired with a text label or shape.
- Contrast meets XAG 102 for health meters, text, and minimap against dark environments (see Accessibility).

## Accessibility

### XAG 102 contrast

Xbox Accessibility Guideline 102: the colour of HUD elements versus their background (health meters, text, minimap) must be discernible against dark environments. Apply this to every HUD element, in every theme and at every time of day:

| Element | Contrast pair | Check |
|---|---|---|
| HP bar + numeric value | bar/text vs party strip background | XAG 102 |
| Command rail button text | text vs rail background | XAG 102 |
| Top status line (area, compass, day/night) | text vs viewport / dark background | XAG 102 |
| Hotkey badges `1`–`5` | badge text vs slot background | XAG 102 |
| Mute chip (`N`) | "on"/"off" text vs chip background | XAG 102 |
| Focus ring | ring vs whatever is beneath it | visible at all times |
| Status glyphs | glyph vs background | paired with text/shape, not colour alone |

Contrast is preserved in all themes (default and `?look=` variants) and at all times of day. Day/night tinting (warm umber on panels) must not push any element below the guideline. Textured panel backgrounds must never sit directly behind UI text without a contrast-safe backing layer.

### Status never colour alone

Status cues (fallen, low health, selected, muted) are always paired with a shape, icon, or text label. Examples:
- Low health: HP bar shortened **plus** a low-health glyph **plus** the text "Low" (not a red bar only).
- Fallen member: distinct icon **plus** the word "Fallen" (not a skull or a colour only).
- Selected member: focus ring **plus** hotkey badge highlight (not a colour shift only).
- Muted: text "off" **plus** `role="switch"` state (not a red icon only).

### Screen-reader labels

- Buttons are labelled for screen readers via visible text or `aria-label`.
- Mute toggles use `role="switch"` with an accessible label (e.g. "Sound: on / off"), announced in text, not colour alone.
- Overlays carry a title (`aria-labelledby`) and live-region messages announce state changes.
- The hotkey table above is the single source of truth for keyboard actions; document it in-game where space allows.

## Originality

Do not reuse *Ishar 2*'s specific expression. Arborea borrows mechanics and mood, never names, story, maps, or assets (content-originality rule). In UI terms, avoid:

- *Ishar 2* panel geometry (its right-side quincunx fight icons, five-option action menu layout)
- Its icon drawings, portrait style, and medallion faces
- Parchment-scroll frames, rock-face empty slot, skull death badge
- Blood-splat damage display, Roman-numeral fight icons
- Its fonts and exact wording (menu option names, status labels)
- Its mouse-only control scheme (Arborea is keyboard-first with optional mouse)
- Its colour-only or icon-only status cues

Arborea's own visual language: dark iron, salt-stained brass, tide-glass, and bell motifs; thin line work; the shared 24–32 colour sprite palette from the Vesper Chain, not Kendoria. Portraits, item icons, action glyphs, cursors, and panel frames follow the shared palette (`art/palette/arborea.gpl`).

## Implementation notes (descriptive, no new APIs)

These notes describe how the conventions above map to the codebase without inventing APIs. The UI persona owns `src/ui/**`, `src/styles/**`, and `index.html`; `src/main.ts` wiring is owned by the integrator (`build`).

- **DOM structure.** The raycaster canvas is full-bleed and behind everything. HUD panels are DOM nodes in `index.html` / `src/ui/**` positioned with CSS around the canvas: `#party-strip` (bottom), `#command-rail` (right), `#status-line` (top). Overlays (`#pack-overlay`, `#character-sheet`, `#map-overlay`) are hidden by default and shown on `I`/`C`/`M`/`E`.
- **Focus management.** Opening an overlay moves focus to its first focusable element (or a labelled close control). `Tab` cycles within the overlay; `Esc` closes it and returns focus to the opening element. Use `:focus-visible` for visible keyboard focus rings without mouse click outlines.
- **Contrast.** Health bars, text, minimap, hotkey badges, and the mute chip are checked against XAG 102 in every theme and at every time of day; day/night tinting must not push any element below the guideline.
- **No renderer HUD code.** `src/render/**` never draws HUD, portraits, icons, or frames. UI updates only on state changes (no per-frame redraw of static HUD).
- **Palette.** All UI art (portraits, item icons, action glyphs, cursors, panel frame pieces) is palette-locked to `art/palette/arborea.gpl`.
- **Gate.** `npm test`, `npm run test:bdd`, `npm run build` must all be green before any UI change is committed; never a red tree.

## Arborea conventions

| Convention | Detail |
|---|---|
| DOM/CSS overlays, not canvas | HUD is DOM/CSS on top of the raycaster canvas; renderer never draws HUD (ADR 0008) |
| Renderer never draws HUD | `src/render/**` stays free of HUD code; UI updates only on state changes |
| Shared palette | Portraits, item icons, action glyphs, cursors, panel frames follow `art/palette/arborea.gpl` |
| Keyboard-first | Every pointer action has a keyboard path; focus states are always visible |
| One portrait per party member | Opens inventory, stats, and abilities in place; empty slot = carved bell/blank token; fallen = distinct icon + "Fallen" |
| Gate before commit | `npm test`, `npm run test:bdd`, `npm run build` all green; never a red tree (AGENTS.md rule 8) |
| Docs are advice | This page is guidance for the UI persona; ownership and permissions live in `AGENTS.md` |

## Sources

- [ADR 0008 — Original viewport-first UI inspired by Ishar 2 conventions](docs/adr/0008-original-ui-direction.md) (repo-internal)
- [Arborea research — Ishar 2 UI reference analysis](docs/research/ishar2-ui.md) (repo-internal)
- [Arborea AGENTS.md — ownership, keyboard-first rules, working rules](AGENTS.md) (repo-internal)
- [Arborea work tracker — HUD table (HUD-01…HUD-08)](docs/work-tracker.md) (repo-internal)
- [Arborea HANDOFF.md — HUD-05/06/07/08 done, visual sign-off](HANDOFF.md) (repo-internal)
- [Arborea content-originality rule — borrow mechanics and mood, not names/story/assets](AGENTS.md) (repo-internal)
- [gamedesign.gg — HUD design principles](https://gamedesign.gg/articles/hud-design-principles/)
- [wandr.studio — Game HUD design](https://www.wandr.studio/blog/game-hud-design)
- [generalistprogrammer.com — Game UI design best practices](https://generalistprogrammer.com/tutorials/game-ui-design-best-practices)
- [Microsoft — Xbox Accessibility Guideline 102](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/102)
- [MDN — :focus-visible](https://developer.mozilla.org/en-US/docs/Web/CSS/:focus-visible) (focus states for keyboard users)
- [MDN — ARIA: switch role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Roles/switch_role) (mute toggle)
