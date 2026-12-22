# Arborea Development Roadmap

Stage-by-stage plan for the Vesper Chain dungeon crawler. Every stage pairs
**visual milestones** (something you can see in the browser) with **technical
milestones** (something the codebase gains). A stage is done only when both
tracks are complete and verified (`npm test`, `npm run test:bdd`, `npm run build`
all green).

Stages are executed in order. Do not start stage N+1 until stage N is committed
and pushed.

---

## How to read this roadmap

| Column | Meaning |
|--------|---------|
| **Stage** | Name and one-sentence player-visible outcome. |
| **Visual** | What a human can see in the browser at the end of the stage. |
| **Technical** | What the codebase gains (modules, systems, tests, assets). |
| **Work IDs** | Related entries from `docs/work-tracker.md`. |
| **Status** | `planned` | `in-progress` | `done` | `blocked` |

---

## Stage 0 — Foundation (done)

**Outcome:** The game boots to a first-person raycaster view in Saltwatch with movement, turning, collision, a party strip HUD, compass, and a procedural sprite atlas with one enemy and one pickup.

| Track | Milestone |
|-------|-----------|
| Visual | First-person grid view, walls, floor, ceiling; movement W/A/S/D; turning; wall collision; Saltwatch signal-room layout |
| Visual | Five-slot party strip with one active portrait (Wayfarer) |
| Visual | Compass ribbon, area name, time-of-day label |
| Visual | Wretch billboard sprite, Saltglass shard pickup sprite |
| Technical | `src/gameplay/movement.ts` — grid step, entity collision |
| Technical | `src/ui/hud.ts` — party strip, compass, command rail |
| Technical | `src/systems/assets.ts` — base-path-aware asset loading |
| Technical | Sprite atlas pipeline (`public/sprites/atlas.png` + `.json`) |
| Technical | 55 Vitest + 34 Playwright-BDD tests passing; Vite build green |

**Work IDs:** HUD-01, CMB-01, CMB-02, ISL-01, AUD-01, AUD-02, CNT-01, TOL-01..TOL-05

**Status:** done

---

## Stage 1 — Title Screen & Save/Load (planned)

**Outcome:** The game opens on a title screen with Play/Load. Play starts the run with intro music. Load restores a saved run when one exists.

| Track | Milestone |
|-------|-----------|
| Visual | Title screen overlay (DOM/CSS, not canvas) with Play and Load buttons |
| Visual | Intro score plays on title load (gesture-gated unlock) |
| Visual | Load button hidden/disabled when no save exists |
| Visual | Save confirmation after key events (recruitment, item pickup, island transition) |
| Technical | `src/systems/save.ts` — versioned localStorage serialize/deserialize |
| Technical | `src/ui/title.ts` — Play/Load overlay, arrow/Enter nav, focus + aria |
| Technical | `src/main.ts` — gate input/render behind title state |
| Technical | Audio eager-unlock on title; intro → exploration score chain |
| Technical | Gherkin scenarios for title → Play → run start, load/restore, graceful degradation |

**Work IDs:** HUD-02, GPL-01, GPL-02, AUD-03

**Status:** planned

**Cut list:** Multiple save slots, save-naming UI, settings screen, touch controls, cinematic intro.

---

## Stage 2 — Island Travel & World Chart (planned)

**Outcome:** The player can leave Saltwatch and travel to another island via a world chart / map screen.

| Track | Milestone |
|-------|-----------|
| Visual | Archipelago map with discovered islands, player marker, undecovered fog |
| Visual | Island selection opens a new island slice (start at Thornhollow) |
| Visual | Day/night tinting on the world and in the island view |
| Technical | `docs/lore/islands.md` — per-island scenario data loaded into the game |
| Technical | Island transition state in `src/main.ts` or a new `src/gameplay/island.ts` |
| Technical | Save/load includes discovered islands and current island |
| Technical | Map overlay pause behavior during travel |

**Work IDs:** ISL-02, ISL-03, ISL-04, ISL-05, ISL-06, ISL-07, GPL-03, GPL-04, AUD-03

**Status:** planned

**Cut list:** City interiors (shops/inns), recruitment on new islands, combat on new islands.

---

## Stage 3 — Real-Time Combat (planned)

**Outcome:** Combat starts in real time when the player encounters an enemy; party members attack, take damage, and can use pack items.

| Track | Milestone |
|-------|-----------|
| Visual | Enemy billboard approaches the player in real time |
| Visual | Damage numbers and hit flashes on attack |
| Visual | Party member HP bars deplete; fallen member shows "Fallen" |
| Visual | Pack overlay usable during combat (potion, etc.) |
| Technical | `src/gameplay/combat.ts` — real-time combat loop, attack timing, damage |
| Technical | Monster AI movement toward player |
| Technical | Pack item use during combat (healing draught, etc.) |
| Technical | Combat reach tuning (melee vs ranged) |

**Work IDs:** CMB-03, CMB-04, CMB-05, CNT-03, AUD-03

**Status:** planned

**Cut list:** Multi-member party tactics, spell casting, formation, enemy AI beyond "move toward player".

---

## Stage 4 — Companions & Recruitment (planned)

**Outcome:** The player can recruit companions from islands, manage a five-slot party, and see each companion's portrait and stats.

| Track | Milestone |
|-------|-----------|
| Visual | Companion portraits (64×64) in all five party slots |
| Visual | Recruitment dialog when meeting a companion on an island |
| Visual | Character sheet overlay (portrait, stats, equipment, spells) |
| Technical | 40 companion roster loaded from `docs/lore/characters/` |
| Technical | Recruitment state (recruited / available / dismissed) in save data |
| Technical | Companion selection (1–5 hotkeys) and per-member commands |

**Work IDs:** ISL-08, ISL-09, ISL-10, CNT-02, ASSET-01, ASSET-02

**Status:** planned

**Cut list:** Bonds driving join/leave votes, reserve companion training, per-island level bands.

---

## Stage 5 — Magic & Resonance System (planned)

**Outcome:** Companions can cast spells from a shared Resonance pool; cast bars and quick slots (Q/E/R) are visible.

| Track | Milestone |
|-------|-----------|
| Visual | Cast bar overlay during spell casting |
| Visual | Quick slot glyphs (Q/E/R) on the command rail |
| Visual | Spell visual effects (simple particle or sprite) |
| Technical | `docs/research/spells-and-classes.md` — spell data loaded into game |
| Technical | Resonance pool tracking per party |
| Technical | Spell cooldown and cast-time logic |

**Work IDs:** CNT-03, AUD-03

**Status:** planned

**Cut list:** Complex spell interactions, combo spells, per-companion spell lists beyond starting spells.

---

## Stage 6 — Equipment & Armor (planned)

**Outcome:** Companions can equip weapons and armor; Guard/Ward values affect damage taken.

| Track | Milestone |
|-------|-----------|
| Visual | Equipment slots in character sheet (weapon, torso, cloak, etc.) |
| Visual | Item icons (32×32) in inventory grid |
| Technical | `docs/research/weapons-and-armor.md` — equipment data model |
| Technical | Guard/Ward calculation in combat damage |
| Technical | Equipment state in save data |

**Work IDs:** CNT-03, ASSET-02

**Status:** planned

**Cut list:** Item crafting, enchanting, item durability.

---

## Stage 7 — Polish & Alpha Release (planned)

**Outcome:** A playable alpha build deployed to GitHub Pages with all stages above integrated and verified.

| Track | Milestone |
|-------|-----------|
| Visual | Full game loop: title → Saltwatch → travel → combat → recruit → cast → equip → continue |
| Visual | Day/night cycle complete with appropriate lighting/tint |
| Visual | All 40 companion portraits generated and in-game |
| Technical | `v0.1.0-alpha.1` tag pushed; GitHub Pages deploy green |
| Technical | Post-deploy smoke test passes against live URL |
| Technical | CHANGELOG.md updated with all user-visible changes |

**Work IDs:** All remaining unclaimed items, TOL-01..TOL-05

**Status:** planned

**Cut list:** Post-alpha features (multiple save slots, settings, gamepad, mobile, etc.)

---

## Rules for the Planner

1. **One stage at a time.** Do not mark stage N+1 as `in-progress` until stage N is `done` and pushed.
2. **Visual + Technical both required.** A stage is not done if only one track is complete.
3. **Update the tracker.** When a stage starts, mark its work items as `in-progress` in `docs/work-tracker.md`. When done, mark them `done`.
4. **Record stage transitions.** Update `HANDOFF.md` and the "Next session" section of `docs/work-tracker.md` when a stage begins or ends.
5. **Cut list is sacred.** If something isn't in the current stage's milestones, it goes to a later stage — do not sneak it in.

---

## Stage transition log

| Date | From → Stage | Trigger |
|------|-------------|---------|
| 2026-12-22 | — → Stage 0 (done) | Foundation complete |
| 2026-12-22 | Stage 0 → Stage 1 | Title screen + save/load next |
