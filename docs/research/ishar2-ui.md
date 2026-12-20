# Ishar 2 UI reference analysis

Date: 2026-12-20

## Question

How did the original *Ishar 2: Messengers of Doom* (Silmarils, 1993) structure its interface, and which genre conventions should Arborea adopt as its own original UI — without copying its art, layout, or trade dress?

Companion to [sprite-pipeline.md](sprite-pipeline.md).

## Sources

- [Amiga Reviews: Ishar 2: Messengers of Doom](https://amigareviews.leveluphost.com/ishar2.htm) — control-panel rearrangement from Ishar 1, right-side fight icons, small compass, character sub-menus, five-option action menu, map.
- [ST Format review (Everygamegoing)](https://everygamegoing.com/larticle/ishar-2-messengers-of-doom-000/49364) — mouse-controlled menus, inventory and character screens without leaving the main view.
- [GameFabrique review](https://gamefabrique.com/games/ishar-2-messengers-of-doom) — portrait on main screen opens stats, inventory, spells, and team actions; "Identify Object" icon.
- [Ishar: Legend of the Fortress manual (gamesdatabase)](https://gamesdatabase.org/Media/SYSTEM/Commodore_Amiga/Manual/formated/Ishar-_Legend_of_the_Fortress_-_1992_-_Silmarils.htm) — numbered control-panel anatomy: portrait medallions, name, hit-point bar, tactical symbol, spell/item slots, 5×5 tactics board.
- [Old-school games hotkey list](https://oldschoolgames.eu/ishar-2-messengers-of-doom) — F1–F5 action icons, F6–F10 fight icons, Ctrl+numpad tactical panel and save.
- [Old-games.com: Ishar 2](https://old-games.com/download/3971/ishar-2) — day/night cycle and on-screen time indicator.
- [Wikipedia: Ishar 2: Messengers of Doom](https://en.wikipedia.org/wiki/Ishar_2:_Messengers_of_Doom) — five-person party, streamlined mouse-only interface, real-time combat.

## What Ishar 2's UI actually did

- **Viewport first.** A large first-person view occupies most of the screen. The interface is a frame of controls around it, not a separate mode.
- **Five persistent party portraits.** Each character has a face medallion on the main screen with name and hit-point bar. Empty slots show a placeholder face; a dead character shows a skull. Clicking a portrait opens sub-menus (carried items, health/stats, character info, and spells when the class has them) without leaving the view.
- **Compact action set.** Ishar 2 cut the action menu to five options: recruit, dismiss, murder, first aid/heal, and map. It replaced Ishar 1's large compass with a small indicator and kept large icons only for frequent or urgent actions such as movement.
- **Combat grouped by character.** The five fight icons sit together on the right side (a quincunx), each tied to one party member and their active weapon. Clicking an icon attacks in real time; hits appear as blood patches with damage numbers on the enemy.
- **Item interaction through the cursor and portraits.** Clicking a world item turns the cursor into that item; clicking a portrait or name stores it. Items are used on the world by selecting them on the sheet and clicking the target.
- **Map as the navigation core.** A full map shows the archipelago, explored detail, and a flashing current-position marker; it was the headline quality-of-life fix over Ishar 1.
- **Small persistent indicators.** Area name, time of day, and compass sit around the edges of the view.
- **Input.** Fully mouse-driven (left select, right cancel/close), with keyboard alternatives: numpad pointer, F1–F5 actions, F6–F10 fight icons, and shortcuts for tactics and save.

## What to borrow, what to avoid

**Borrow as genre conventions (mechanics and information architecture):**

- Viewport-first composition with party status always visible.
- One portrait per party member that opens inventory, stats, and abilities in place.
- Small, grouped action set; keep big controls for frequent actions.
- Real-time combat initiated from per-character actions.
- Discovered-only map with an explicit player marker.
- Direct manipulation for pickups and item use.

**Avoid (Ishar 2's specific expression):**

- Its panel geometry, icon drawings, portrait style, parchment-scroll frames, rock-face empty slot, skull death badge, blood-splat damage display, Roman-numeral fight icons, fonts, and exact wording.
- Its mouse-only control scheme. Arborea is keyboard-first with optional mouse; Ishar 2's lack of hotkeys for attacks and spells was a known weakness.
- Its colour-only or icon-only status cues.

## Proposed Arborea UI direction

Visual language comes from the Vesper Chain, not Kendoria: dark iron, salt-stained brass, tide-glass, and bell motifs; thin line work and the shared 24–32 colour sprite palette.

### Layout (1280×720 baseline, responsive)

- **Viewport:** full-bleed raycaster canvas behind everything; HUD sits in CSS overlays, never inside renderer code.
- **Bottom party strip:** five slots. Each shows a portrait (64×64), short name, HP bar with numeric value, and up to two status glyphs paired with text or shape. Selected member has a clear focus ring and hotkey badge (`1`–`5`). Empty slot is a carved bell/blank token; fallen member is a distinct icon plus the word "Fallen" (not colour alone).
- **Right command rail:** compact vertical cluster for the frequent actions — Interact/Attack, First Aid, Map, Pack (inventory), Wait. Keyboard hints are printed on each control.
- **Top status line:** area name, compact compass ribbon, day/night indicator with text label ("Dusk"). No large always-on compass.
- **Overlays:** character sheet (portrait, stats, equipment slots, inventory grid, spells), party map (discovered tiles only, player marker, area label), loot/pickup prompt. Overlays open over the viewport; the world pauses while a full sheet or map is open unless a later design decision says otherwise.

### Keyboard-first interaction

| Input | Action |
| --- | --- |
| `W A S D` / arrows | Move and turn (existing scheme) |
| `1`–`5` | Select party member |
| `Tab` / `Shift+Tab` | Cycle party member |
| `Enter` or `Space` | Interact / attack with selected member |
| `F` | First aid / heal |
| `I` | Pack / inventory |
| `M` | Map |
| `C` | Character sheet |
| `E` | Use / interact with item or door |
| `Esc` | Cancel / close overlay |

Every pointer action has a keyboard path. Focus states are always visible, and the same actions work with mouse clicks on the rail and portraits.

### Sprite and icon assets this adds

Extend the sprite pipeline with a small UI class, using the same palette:

- Party portraits: 64×64 (or 96×96 for the sheet), five slots; one alternate "fallen" state.
- Item icons: 32×32, legible at 1× (used in inventory grid and pickup prompts).
- Action and spell glyphs: 24×24, simple two-tone silhouettes.
- Cursor: 16×16 (default, interact, use-item states).
- Panel frame pieces: 9-slice PNG or CSS borders drawn with the same palette; prefer CSS for layout and pixel art only for ornament.
- Map markers: 8×8/16×16 player, landmark, and undiscovered-edge glyphs.

Add these to the first-slice cut only as needed: one portrait, one pickup icon, three action glyphs, and a plain CSS frame are enough to prove the HUD.

### First-slice impact

Keep the sprite slice (one enemy, one pickup, one prop) and add: the bottom party strip with one active portrait slot, a minimal command rail (Interact, Map, Pack), and the existing movement keys. Defer full character sheet, multi-member party, spells, tactical formation, and day/night tinting.

## Open questions

1. Should the HUD be DOM/CSS overlays (recommended for accessibility and focus) with canvas only for portraits/icons, or drawn into the canvas?
2. Does opening the map or pack pause real-time combat, or keep the world running as Ishar 2 did?
3. How many party members in the first playable slice — one (like Ishar 2's start) or a full five-slot strip from the start?
