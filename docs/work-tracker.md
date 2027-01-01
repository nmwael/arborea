# Arborea Work Tracker

⚠️ DEPRECATED: This file is no longer the source of truth for new work.

Use GitHub issues instead:
- Create an issue with label `agent:run` to propose work
- The AI worker reviews it and implements it via the automated loop
- Issues are the source of truth; this tracker is kept for historical reference only

---

Single source of truth for what work exists across all systems. Updated by humans
and agents at the start and end of each session. Read alongside `HANDOFF.md`
(the AI's rolling, machine-local session state).

Status values: `backlog` | `planned` | `in-progress` | `done` | `blocked`
Owner values: `human` | `ai` | `unclaimed`

## How to use

- **Human plans work:** create a GitHub issue with label `agent:run` — the AI
  worker reviews it and implements it via the automated loop. Use
  `/groom-from-issue <issue-number>` to bring an issue into this tracker.
  Do not add new ideas to the Ideas inbox below (deprecated).
- **Grooming process** (`/groom-from-issue <n>`):
  1. Fetch GitHub issue #n (title, body, labels).
  2. Assign next free ID in the right system (HUD, CMB, GPL, ISL, AUD, CNT, ASSET, PLN, TOL).
  3. Determine active agent personas from file paths the issue touches (see table below).
  4. Determine tier: Tier 1 = session model (code/UI/content/sound/qa/tooling/integrator),
     Tier 2 = cheap NIM model (docs/lore content).
  5. Set status `backlog`, owner `unclaimed`.
  6. Add a one-line **Done when** (player-visible where possible) in Links.
  7. Apply labels `agent:run`, `status:backlog`, `persona:<name>`, `tier:<n>` to the issue.
  8. Edit the tracker, commit, push.
- **`planned` vs `backlog`:** `/next` takes `planned` items first. Promote an
  item to `planned` when it is ready to build (clear "done when").
- **AI picks up work:** only take items with owner `unclaimed` or `ai`. Never take
  an item owned by `human` unless the human explicitly releases it.
- **GitHub issues + backlog→active gating:** tracker items are mirrored as GitHub
  issues (labels `agent:run` + `status:backlog|active|done|blocked`). The AI worker
  only implements an issue once it is moved from `backlog` to `active` — i.e. the
  `status:active` label is present together with `agent:run`. A `status:backlog`
  issue is never touched by the AI.
- **Claim an item:** run `scripts/work.sh claim <id> human` (or `ai`) and commit.

## Persona assignment (deterministic, by file path)

| Persona | Tier | Owns (file paths) |
|---------|------|-------------------|
| developer | 1 | src/gameplay/**, src/systems/**, src/render/**, art/generated/effects/** |
| ui | 1 | src/ui/**, src/styles/**, index.html, art/generated/items/** |
| content | 1/2 | src/content/**, docs/lore/**, art/generated/{sprites,textures,portraits}/** |
| sound | 1 | src/audio/**, public/audio/**, dev/audio.* |
| qa | 1 | tests/**, e2e/**, playwright.config.ts |
| tooling | 1 | .devcontainer/**, .zed/**, .opencode/**, scripts/**, .gitignore, .github/workflows/** |
| integrator | 1 | src/main.ts, README.md, CHANGELOG.md, AGENTS.md, docs/** (not docs/lore/) |

Tier 2 personas (lore-writer, docs-worker) run on cheap pinned NIM models; all others run on the session model.
- **Session start:** agents read `HANDOFF.md`, then this file, starting with
  "Next session" below.

## Next session (human plans)

Edited by the human between sessions and committed; agents read it first and
honor it before picking items on their own. Keep it short.

- **Plans:** none — AI may pick `ai`/`unclaimed` items (e.g. "start ISL-02")
- **Blocked:** none
- **Notes for the AI:** none

## Ideas inbox (deprecated)

Raw ideas, unsorted, one line each. This section is deprecated — create a
GitHub issue with label `agent:run` instead, then use `/groom-from-issue
<issue-number>` to bring it into the tracker. Existing inbox lines are kept
for reference; nothing here is worked on directly.

- Saltwater textures — seamless water texture generation via GPU API (outside scope this session; do not build)
- 2026-12-28 get textures from minecraft opensource mods (by human)
- 2026-12-28 do real music using the AI GPU composer endpoint (by human)
- 2026-12-28 more devtools, could also be helpful for playwright testing (by human)
- 2026-12-28 character formation management (by human)
- 2026-12-28 a foggy marsh island with reed hazards that slow movement (by human)
- 2026-12-28 shops and inns on Highmarch with buy/sell flows (by human)
- 2026-12-28 distinct ambient bed per island (marsh, volcanic, pine forest) (by human)
- 2026-12-28 dev command to teleport to any island for Playwright testing (by human)
- 2026-12-28 debug overlay showing grid coordinates and collision boxes (by human)
- 2026-12-28 dev map viewer (by human)
- 2026-12-28 minimap with fog of war — a corner minimap that reveals explored tiles and marks nearby creatures, graying out the unseen (by human)
- 2026-12-28 shared party experience — companions gain XP together when any member acts; party screen shows everyone's stats and gear side by side (by human)
- 2026-12-28 puzzle doors and pressure plates — grid puzzles that block progress until solved with levers, weighted plates, and key items (by human)
- 2026-12-28 rest and recover — safe resting spots that heal the party but advance the day/night clock and may trigger wandering encounters (by human)
- 2026-12-28 lockpicking and trapped chests — a mini-game or risk/reward when opening chests in dungeons (by human)
- 2026-12-28 per-island weather — Saltwatch volcanic ash, Thornhollow briar pollen, Emberfall embers, with visual and movement effects (by human)
- 2026-12-28 square dance real-time combat — enemies and player strafe around each other on the grid in real time; positioning, timing, and reach decide the fight (by human)
- 2026-12-28 night brings different enemies — some monsters only spawn after dark; night is more dangerous and changes what is safe to explore (by human)
- 2026-12-28 tile-grid symbol puzzle — align symbols on a tile grid to open a door or disable a trap (by human)
- 2026-12-28 mirrored room — actions in one chamber affect a mirrored counterpart elsewhere; solve by coordinating both sides (by human)
- 2026-12-28 shifting maze — a dungeon area that rearranges itself; navigate by spatial reasoning and landmarks (by human)
- 2026-12-28 time-gated NPC schedules — shops close at night, companions have routines, certain encounters only happen at specific times (by human)

---

## HUD (src/ui/hud.ts, src/styles/)

| ID | Title | System | Status | Owner | Personas | Links |
|----|-------|--------|--------|-------|-------|
| HUD-01 | Party strip portrait rendering | HUD | done | ai | ui | `src/ui/hud.ts`, `src/styles/hud.css` |
| HUD-02 | Title screen overlay (Play/Load) | HUD | done | ai | integrator, ui | `docs/plans/intro-screen.md`, `src/ui/title.ts` |
| HUD-03 | Compass and map overlay | HUD | done | ai | ui | `src/ui/hud.ts` |
| HUD-04 | Pack overlay (inventory display) | HUD | done | ai | ui | `src/ui/hud.ts` |
| HUD-05 | Portrait registry — character ID → `/portraits/*.png` for all companions | HUD | done | ai | `src/ui/hud.ts`, `src/main.ts`, `e2e/features/hud.feature` |
| HUD-06 | Fuller HUD: carved brass/stone frame around viewport + party strip, idle portrait breathe, torch flicker, warm umber UI tint (same footprint, no contrast loss) | HUD | done | unclaimed | ui | `src/ui/hud.ts`, `src/styles/hud.css` · sign-off: visual · Done when: party strip and viewport wrapped in carved frame; portraits breathe at idle; torch flicker on frame; warm day/night tint on panels; HUD footprint unchanged; readability/contrast preserved |
| HUD-07 | Right side of HUD as a full-height panel filling the side completely: single bordered panel wrapping command rail with breathing room, containing commands + compass + time + sound + area name + party HP summary (opt-in via `?look=f`) | HUD | done | unclaimed | ui | `src/ui/hud.ts`, `src/styles/hud.css`, `index.html` · sign-off: visual · Done when: right side is a full-height panel; command buttons grouped with breathing room; compass/time/sound/area name/party HP summary inside the panel; viewport rendering unchanged; keyboard shortcuts (Space/Enter/R/F/M/I) unchanged; readability/contrast preserved; default look pixel-identical |
| HUD-08 | Saltwatch Canary Islands HUD variants — cliff & roque (g), barranco ravine (h), pine forest & clearing (i): carved stone/wood frames around viewport + party strip, earthy umber/ochre/slate palette, deep inset shadows, textured panel backgrounds (opt-in via `?look=g/h/i`) | HUD | done | unclaimed | ui | `src/ui/hud.ts`, `src/styles/hud.css` · sign-off: visual · Done when: three HUD variants built behind ?look=g/h/i; each variant applies carved frame + textured panels + material-specific accents; default look unchanged; readability/contrast preserved; human picks one variant as default |
| HUD-09 | Character sheet overlay — click a party portrait to open that character's full stats (HP, Resonance, Guard/Ward, class, role, equipment, spells) and personal inventory; switch characters inside the sheet; close with Esc | HUD | done | ui | ui | `src/ui/hud.ts`, `src/styles/hud.css` · sign-off: visual · Done when: clicking a party portrait opens a sheet for that character; sheet shows stats + equipped gear + spells + personal pack; character switching works inside the sheet; Esc closes; keyboard shortcuts unchanged; readability/contrast preserved; human signs off visually |

## Combat (src/gameplay/, src/systems/)

| ID | Title | System | Status | Owner | Personas | Links |
|----|-------|--------|--------|-------|-------|
| CMB-01 | Grid step movement (one press = one tile) | Combat | done | ai | developer | `src/gameplay/movement.ts` |
| CMB-02 | Entity collision (no walking through monsters) | Combat | done | ai | developer | `src/gameplay/movement.ts` |
| CMB-03 | Real-time combat loop (attacks, damage, pack item use) | Combat | done | ai | developer | `src/gameplay/`, `src/systems/` |
| CMB-04 | Monster movement and range combat | Combat | done | ai | developer | `src/gameplay/` |
| CMB-05 | Combat reach and hit detection tuning | Combat | done | ai | integrator | `docs/plans/first-attack-slots.md` |
| CMB-06 | Saltwatch mobs & enemy definitions (wretch, drowned, tide-husk, brine-crawler) | Combat | done | ai | content | `src/content/slice.ts` |
| CMB-08 | Shoreline rendering fixes — anti-aliased water/land edges (no jagged pixels), wet-sand → foam → water transition bands, irregular non-repeating acantilado coastline shapes | Combat | done | ai | developer, qa | `src/render/raycaster.ts`, `src/render/sprites.ts`, `public/textures/saltwatch-shore-*` · Done when: coastline edges are smooth not jagged; shore water/sand/foam bands render smoothly; coastline is irregular not straight; `tests/render/` green |
| CMB-07 | Per-character inventory & stats data model — separate pack per character (distinct from party shared pack), equipped weapon/torso/cloak, equipped spells, Resonance + regen rate per character | Combat | done | ai | developer | `src/gameplay/`, `src/systems/` · Done when: each companion has a personal pack + equipped slots + stats; data shape defined and covered by unit tests; party shared pack still works for shared consumables |
| CMB-09 | Resonance magic system (spells, cast bars, quick slots Q/E/R) | Combat | done | ai |  | spells, cast bars, quick slots Q/E/R; builds on CMB-07 data model |

## Gameplay (src/gameplay/, src/systems/, src/main.ts)

| ID | Title | System | Status | Owner | Personas | Links |
|----|-------|--------|--------|-------|-------|
| GPL-01 | Save/load system (localStorage, versioned schema) | Gameplay | done | unclaimed | developer, integrator | `src/systems/save.ts`, `docs/plans/intro-screen.md` |
| GPL-02 | Main.ts wiring — gate input/render behind title state | Gameplay | done | unclaimed | integrator | `src/main.ts`, `docs/plans/intro-screen.md` |
| GPL-03 | Day/night cycle and atmosphere | Gameplay | done | ai | developer, integrator | `src/main.ts`, `src/render/` |
| GPL-04 | Map discovery / fog of war | Gameplay | done | ai | developer | `src/render/` |
| GPL-05 | Saltwatch island map 60×61 (15 rooms, corridors, alcoves, all reachable) | Gameplay | done | ai | content | `src/content/slice.ts` |
| GPL-06 | Raycaster wall/floor texture support + main.ts loadTextures() wiring | Gameplay | done | ai | developer, integrator | `src/render/raycaster.ts`, `src/main.ts`, `public/textures/` |
| GPL-07 | Raycaster outdoor areas: sky panorama above the horizon (scrolls with view angle, wraps), per-cell wall textures (forest/cliff faces next to dungeon walls), ground-anchored billboard props (trees, bushes, rocks) | Gameplay | done | ai | developer | `src/render/raycaster.ts`, `src/render/sprites.ts` · Done when: an outdoor test map shows a wrapping sky band, forest wall faces at the edge, grass floor and depth-sorted tree billboards; dungeon maps unchanged · Assets: ASSET-06 |
| GPL-08 | Saltwatch Canary Islands outdoor map variants (g/h/i) + raycaster outdoor rendering: Gran Canaria-inspired cliffs, roque formations, barranco ravines, pine forests (inspired by Gran Canaria epic landscape, outdoor); sky panorama wraps horizontally; per-cell wall textures (cliff/forest/grass); tree/bush/rock billboards ground-anchored on floor cells (opt-in via `?look=g/h/i`) | Gameplay | done | ai | content, developer, integrator | `src/content/slice.ts`, `src/render/raycaster.ts`, `src/main.ts`, `public/textures/` · sign-off: visual · Done when: three outdoor map variants (60×61 each) behind ?look=g/h/i; sky band wraps with view angle; cliff/forest wall faces render at edges; grass floor with depth-sorted billboard props; default dungeon map unchanged; human picks one variant as default |
| GPL-09 | Performance metrics recording (PerformanceObserver long-animation-frame, mark/measure ring buffer, drawImage counter) hooked into src/main.ts loop; 16.67ms @60Hz budget; exposed via window.__arborea.metrics behind ?perf | Gameplay | done | ai | developer, integrator, qa | `src/main.ts`, `src/render/raycaster.ts`, `src/render/sprites.ts`, `tests/perf.test.ts` · Done when: window.__arborea.metrics() returns PerfSnapshot with frameMs/avgFrameMs/fps/budgetMs/budgetMiss/longFrames/updateMs/renderMs/drawImageCalls; build + coverage green |
| GPL-10 | Saltwatch day/night tinting & heat haze — darker warmer color grading at night on volcanic surfaces, heat shimmer over ash/rock; day/night cycle visible on Saltwatch | Gameplay | done | ai | developer, integrator, qa | `src/main.ts`, `src/render/raycaster.ts`, `src/gameplay/timeOfDay.ts` · Done when: night tint is darker and warmer on Saltwatch; heat haze visible on volcanic surfaces; `tests/game/timeOfDay.test.ts` green |
| GPL-11 | Per-island loading & transitions — load each island (Saltwatch, Thornhollow, Emberfall, …) separately from data on transition; supports progression, loot, and other per-island data | Gameplay | done | ai | content, developer | `src/content/islands/*.json`, `src/content/slice.ts`, `src/systems/save.ts` · Done when: each island loads from its own JSON on transition; island data includes progression, loot, and per-island state; gate green |

## Islands (docs/lore/islands.md, docs/lore/scenarios/, docs/lore/characters/)

| ID | Title | System | Status | Owner | Personas | Links |
|----|-------|--------|--------|-------|-------|
| ISL-01 | Saltwatch slice — scenario, landmarks, hazard, reagent | Islands | done | ai | content | `docs/lore/islands.md`, `docs/lore/scenarios/saltwatch.md` |
| ISL-01R | Saltwatch volcanic retheme — heavily Gran Canaria-inspired: roque monoliths, barranco ravines, caldera hints, canary pine, acantilado cliffs meeting the sea, ash/dark volcanic rock palette, heat shimmer; soul from ambient detail, day/night contrast, landmark focal points, darker warmer color grading | Islands | done | ai | content, qa | `src/content/slice.ts`, `src/content/islands/saltwatch.json`, `public/textures/saltwatch-*` · sign-off: visual · Done when: Saltwatch reads as volcanic Gran Canaria (roques, barrancos, acantilados, pine), not just coastal beacon; shorelines irregular with wet-sand/foam transition; night tint darker/warmer; `tests/content/islands.test.ts` still green; human signs off visually |
| ISL-02 | Thornhollow slice — greenhouse island gone feral: briar maze closing after the second bell, warmth-exhaling growing beds, the sunken still, the copper seeding needle discovery, and the briar-resin reagent | Islands | done | ai | content | `docs/lore/scenarios/thornhollow.md`, `src/content/islands/thornhollow.json`, `src/content/slice.ts`, `docs/lore/characters/thornhollow/` · Done when: Thornhollow loads from its own JSON on transition; landmarks, the vine-closure hazard (after the second bell), turning-flowers, the copper-seedling-needle discovery, and briar-resin pickup are defined in island data/slice.ts; island data carries progression, loot, and per-island state; gate green |
| ISL-03 | Emberfall slice — scenario and content | Islands | done | ai | content | `docs/lore/islands.md`, `docs/lore/scenarios/emberfall.md`, `src/content/slice.ts` (mobs/map/sprites), `src/main.ts` (?island=emberfall wiring) |
| ISL-04 | Stillmere slice — scenario and content | Islands | done | ai | content | `docs/lore/islands.md`, `docs/lore/scenarios/stillmere.md` |
| ISL-05 | Bonegate slice — scenario and content | Islands | done | ai | content | `docs/lore/islands.md`, `docs/lore/scenarios/bonegate.md` |
| ISL-06 | Glassharbor slice — scenario and content | Islands | done | ai | content | `docs/lore/islands.md`, `docs/lore/scenarios/glassharbor.md` |
| ISL-07 | Mournhaven slice — scenario and content | Islands | done | ai | content | `docs/lore/islands.md`, `docs/lore/scenarios/mournhaven.md` |
| ISL-08 | Highmarch city slice — shops, inns, commerce | Islands | done | ai | content | `docs/lore/islands.md#highmarch` |
| ISL-09 | Lumenfall city slice — night market, canals | Islands | done | ai | content | `docs/lore/islands.md#lumenfall` |
| ISL-10 | Briarwick town slice — forage, market | Islands | done | ai | content | `docs/lore/islands.md#briarwick` |
| ISL-11 | Archipelago map and routes | Islands | done | ai | content | `docs/lore/archipelago-map.md` |
| ISL-12 | Saltwater island/biome lore | Islands | done | ai | content | `docs/lore/islands.md`, `docs/lore/scenarios/saltwater.md` · GitHub issue: #58 (closed, PR #64 merged) · Done when: Saltwater region lore documented (landmarks, hazards, reagents), original names/story/assets per content-originality |
| ISL-13 | Foggy marsh island biome — fog reduces visibility, reed hazards slow movement, marsh ambience | Islands | backlog | unclaimed | content | `docs/lore/islands.md`, `docs/lore/scenarios/marsh.md` · GitHub issue: #65 · Done when: marsh island loads from its own JSON, fog reduces visibility range, reed tiles slow movement, gate green |

## Audio (src/audio/, public/audio/)

| ID | Title | System | Status | Owner | Personas | Links |
|----|-------|--------|--------|-------|-------|
| AUD-01 | Web Audio engine with gesture-gated unlock | Audio | done | ai | sound | `src/audio/engine.ts` |
| AUD-02 | Intro + exploration music scores (Morricone palette) | Audio | done | ai | sound | `src/audio/scores.ts` |
| AUD-03 | Ambience and mute controls | Audio | done | ai | sound | `src/audio/` |
| AUD-04 | Saltwatch ambient bed — distant bell tolls, fog, wind through barrancos, volcanic vent crackle; gesture-gated, mute-controllable | Audio | done | ai | qa, sound | `src/audio/engine.ts`, `src/audio/specs.ts` · Done when: Saltwatch has a distinct ambient bed (bells, fog, barranco wind, vent crackle) distinct from other islands; gesture-gated unlock; `e2e/features/audio.feature` green |

## Content (src/content/lore/, items, dialogue)

| ID | Title | System | Status | Owner | Personas | Links |
|----|-------|--------|--------|-------|-------|
| CNT-01 | Island scenario content (slice.ts) | Content | done | ai | content | `src/content/lore/slice.ts` |
| CNT-02 | Character roster (40 companions by island) | Content | done | ai | content | `docs/lore/characters/README.md`, `docs/lore/characters/*/` (40 companion files across all 10 islands) |
| CNT-03 | Item and reagent definitions | Content | done | ai | content | `src/content/lore/` |
| CNT-04 | Generalise island content into per-island JSON data files (maps, mobs/enemies, props/reagents); game begins on Saltwatch | Content | done | ai | content | `src/content/islands/saltwatch.json`, `src/content/islands/thornhollow.json`, `src/content/islands/emberfall.json`, `src/content/slice.ts` (refactor) · Done when: Saltwatch, Thornhollow, Emberfall island content in per-island JSON; raycaster/main.ts load island data from JSON; gate green · sign-off: visual |
| CNT-05 | Wire companion recruitment ("j" key) into main.ts — recruit next available companion into first empty party slot, show portrait, confirm/deny audio | Content | done | ai | developer, integrator, ui | `src/main.ts`, `src/gameplay/recruitment.ts`, `src/ui/hud.ts` |
| CNT-06 | Item & stat definitions per class — starting equipment (weapon/torso/cloak), starting spells, stat bands per class to feed the character sheet | Content | done | content | content | `src/content/` · Done when: each class has defined starting equipment, spells, and stat bands; data loads into the character sheet; island Validator / islands.test.ts still green |
| CNT-07 | Base monsters and NPCs on Canarian lore — original names and content from Spanish regional lore per content-originality (borrow mood, not names/story/assets); monster and companion definitions for wild islands | Content | done | ai | content | `docs/lore/characters/*/`, `src/content/lore/` · Done when: monster/NPC definitions use original Canarian-inspired names; content-originality check passes; data loads into island JSONs |
| CNT-08 | Original dungeon puzzle and riddle designs (tile-grid symbol alignment, pressure plates, mirrored chamber) — setup, rules, hints, solutions and rewards in Arborea tone; from Ideas inbox item "research and develop more puzzle and escape room riddles / puzzles" | Content | done | ai | content | `docs/lore/dungeon-puzzles.md` · GitHub issue: #59 (closed) · Done when: three original, self-contained puzzle designs are written with rules, hints, solutions and rewards; content-originality check passes (no Ishar 2 names/text); no runtime code changes; CI gate green · TOL-10 live loop test |

## Economy (src/ui/, src/gameplay/, src/systems/, src/content/)

| ID | Title | System | Status | Owner | Personas | Links |
|----|-------|--------|--------|-------|-------|
| ECON-01 | Coin & currency counter — HUD and pack overlay show carried coin, shells, and reagent counts; prices shown before buying | Economy | done | ui | ui | `src/ui/hud.ts`, `src/styles/hud.css` · sign-off: visual · Done when: HUD/pack shows coin + shells + reagent counts; buy/sell screens show prices; no colour-only status |
| ECON-02 | Economy data model — mixed currency (coin/shells), encumbrance bands (Light/Loaded/Heavy affecting movement), item condition (0–100, degrades on heavy hits, repaired at smith), buy/sell/craft rules | Economy | done | developer | developer | `src/gameplay/`, `src/systems/` · Done when: currency, encumbrance bands, and item condition defined; covered by unit tests; shared pack still works for consumables |
| ECON-03 | Shop & inn trade data — per-island shop/inn inventories and prices; reagent & combat loot tables; buy/sell interactions at both shops and inns/herbalists | Economy | done | content | content | `src/content/` · Done when: each island with shops/inns has priced inventories; combat loot and reagents are trade goods; buy/sell flows work end-to-end |

## Asset Generation — GPU (agents when the server is up, else the human on host)

Agents generate directly when `$VGI_API_BASE/health` is up (`gpu-inference`
skill, routed to `content`). Game assets (mobs, props, textures, outdoor kit)
use `python3 scripts/asset-recipes.py run <job>`; companion portraits use
`arborea-portrait.py`. When the server is down, hand the job to the human with
`/asset-gen <slug|job>` (`scripts/request-asset-gen.sh`). The portrait endpoint
is only for companion faces, never for mobs or props.

| ID | Title | System | Status | Owner | Personas | Links |
|----|-------|--------|--------|-------|-------|
| ASSET-01 | Portrait pipeline — generate all 40 companion portraits | Asset Gen | done | unclaimed | content, tooling | `.devcontainer/arborea-portrait.py`, `docs/lore/characters/` |
| ASSET-02 | Sprite exports for UI elements (icons, atlas frames) | Asset Gen | done | ai | developer, tooling | `scripts/export-portraits.mjs`, `src/systems/assets.ts` |
| ASSET-03 | Saltwatch wall/floor textures (96×96 seamless, palette-locked, recipes + seam previews) | Asset Gen | done | ai | content | `art/generated/textures/saltwatch-wall/`, `art/generated/textures/saltwatch-floor/`, `public/textures/` |
| ASSET-04 | Regenerate Saltwatch mob sprites with `gpu-api.py sprite` (drowned, tide-husk, brine-crawler, wretch). The current `art/generated/sprites/*.png` were made with `/v1/images/generate` at 256×384, where SDXL breaks down: opaque, unpaletted, no creature. They are wired into the atlas (ad3899c) and must be replaced. 3a06f8c replaced them again through `/v1/portraits/generate` (opaque bust crops, no cut-out, no animation): still wrong. Run `asset-recipes.py run group:mobs`, then `install mob:<name> --variant N` per mob | Asset Gen | done | unclaimed | content, tooling | `art/generated/sprites/`, `scripts/export-sprites.mjs`, `public/sprites/` · Done when: each mob is a 96×96 RGBA sprite with binary alpha, locked to `arborea.gpl`, `--outline "#0e0d0c"`, recipe committed, picked from `--count 3`+ with no edge warning; frames from `--animation idle=2,attack=3,hurt=1 --flash "#d1543c"` (idle0/idle1 become `saltwatch-<mob>-0/-1.png`, attack/hurt added to the atlas anims); `npm run sprites:export` re-run; atlas checked in game | · 2026-12-23: regenerated via asset-recipes (picked wretch 2, drowned 1, tide-husk 1, brine-crawler 0), installed in `art/generated/sprites/`; remaining: `npm run sprites:export` + atlas check in game, exporter does not read attack/hurt frames yet · UPDATE: the sprites committed in a6071ab are dark and hooded (face, eyes, hands unreadable). The recipes now use `kind humanoid` / `creature` (visible face, eyes, hands, brightened): rerun `asset-recipes.py run group:mobs`, pick by looking at the 3x enlargement, `install` |
| ASSET-05 | Regenerate the six Saltwatch textures with the new texture standard (crisp, bevel, 8-shade ramps, visible dither: the AGA wall look) | Asset Gen | review | human | content | `art/generated/textures/`, `public/textures/` · Done when: `asset-recipes.py run group:textures texture:sky` (sky becomes a 384×128 `--tiling x` strip), seam previews checked, human approves before copying to `public/textures/` | · 2026-12-23: regenerated via asset-recipes (GPU endpoints), installed in `art/generated/`; remaining: human approval, `npm run sprites:export` (and copy approved textures to `public/textures/`) · UPDATE: textures are now variant sets (one seed + rolled copies, 4 per wall/floor/ground; structure guides were tried and made it worse): rerun `run group:textures group:outdoor`, `preview` each, check the mix is not a patchwork; shallow/deep water still need a better pick |
| ASSET-06 | Outdoor asset kit for an open-air island: sky panorama, grass/dirt/sand ground tiles, forest and cliff wall faces, tree/bush/rock billboards | Asset Gen | done | ai |  | `gpu-inference` skill "Outdoor areas", `asset-recipes.py run group:outdoor` (wall-forest/wall-cliff must be `--tiling x`; the 74dcfff ones are not) · Done when: one set per biome, palette-locked, recipes committed; renderer side is GPL-07 |
| ASSET-07 | Weapon and equipment icons for the pack (Saltwatch starter kit: `asset-recipes.py run group:items`, 48×48): pick, install, wire into the pack overlay | Asset Gen | done | ai | ui | `ui` · `art/generated/items/`, `src/ui/**`, `gpu-items-fx` skill · Done when: each item in `src/content` has an icon, chosen variant has the whole item and no backing, recipes committed |
| ASSET-08 | Attack effects (slash, impact, fire, heal, tide-burst: `asset-recipes.py run group:effects`, 4 frames each) played over the target in combat | Asset Gen | done | ai | developer | `developer` · `art/generated/effects/`, `src/render/**`, `gpu-items-fx` skill · Done when: an attack plays its effect frames for a few ticks over the enemy, readable against dark walls |
| GPL-08 | Renderer picks a wall/floor texture variant per cell (hash of x,y) from the `-0..N` sets, so corridors do not repeat one tile | Gameplay | done | ai | developer | `developer` · `src/render/**` · Assets: ASSET-05 variant sets · Done when: a long corridor shows at least 3 distinct wall variants, deterministic per cell, single-tile fallback kept |

---

## Planning (docs/plans/roadmap.md, stage sequencing)

| ID | Title | System | Status | Owner | Personas | Links |
|----|-------|--------|--------|-------|-------|
| PLN-01 | Roadmap stages 0–7 defined and committed | Planning | done | ai | integrator | `docs/plans/roadmap.md` |
| PLN-02 | Stage 1 — Title Screen & Save/Load | Planning | done | unclaimed | integrator | `docs/plans/roadmap.md#stage-1` |
| PLN-03 | Stage 2 — Island Travel & World Chart | Planning | done | unclaimed | integrator | `docs/plans/roadmap.md#stage-2` |
| PLN-04 | Stage 3 — Real-Time Combat | Planning | done | unclaimed | integrator | `docs/plans/roadmap.md#stage-3` |
| PLN-05 | Stage 4 — Companions & Recruitment | Planning | done | unclaimed | integrator | `docs/plans/roadmap.md#stage-4` |
| PLN-06 | Stage 5 — Magic & Resonance System | Planning | done | unclaimed | integrator | `docs/plans/roadmap.md#stage-5` |
| PLN-07 | Stage 6 — Equipment & Armor | Planning | done | unclaimed | integrator | `docs/plans/roadmap.md#stage-6` |
| PLN-08 | Stage 7 — Polish & Alpha Release | Planning | done | unclaimed | integrator | `docs/plans/roadmap.md#stage-7` |

## Tooling (.devcontainer/, scripts/, opencode.jsonc)

| ID | Title | System | Status | Owner | Personas | Links |
|----|-------|--------|--------|-------|-------|
| TOL-01 | Opcode harness scripts (help, diagnose, wt, issue) | Tooling | done | ai | tooling | `scripts/` |
| TOL-02 | Pre-commit verification gate | Tooling | done | ai | tooling | `scripts/pre-commit.sh`, `.git/hooks/` |
| TOL-03 | Post-commit HANDOFF.md auto-update | Tooling | done | ai | tooling | `scripts/post-commit.sh`, `.git/hooks/` |
| TOL-04 | gh CLI in devcontainer | Tooling | done | ai | tooling | `.devcontainer/Dockerfile` |
| TOL-05 | Numbered menu + asset generation request scripts | Tooling | done | ai | tooling | `scripts/menu.sh`, `scripts/request-asset-gen.sh` |
| TOL-06 | Web search + devcontainer CLI (lynx, @devcontainers/cli) | Tooling | done | ai | tooling | `scripts/web-search.sh`, `.devcontainer/Dockerfile` |
| TOL-07 | Test coverage wired into verification gate (`test:coverage` script, gate unit step runs `vitest run --coverage`, thresholds in vitest.config.ts) | Tooling | done | ai | tooling | `package.json`, `scripts/gate.sh`, `vitest.config.ts` |
| TOL-08 | Devcontainer image CI — build & push prebuilt image to ghcr.io so devcontainers pull instead of building locally | Tooling | done | ai | integrator, tooling | `.devcontainer/Dockerfile`, `.devcontainer/devcontainer.json`, `.devcontainer/.dockerignore`, `.github/workflows/devcontainer.yml`, `CHANGELOG.md` |
| TOL-09 | Disposable agent container — gh issue triggers OpenCode CLI agent in a throwaway container; agent commits to a branch and a PR is opened for review | Tooling | done | ai | integrator, tooling | `.devcontainer/Dockerfile.agent`, `.github/workflows/agent-image.yml`, `.github/workflows/agent-run.yml`, `CHANGELOG.md` |
| TOL-10 | Live end-to-end test run of the issue→agent→PR→review→fix/merge loop using one real groomed idea from the Ideas inbox (after `/groom` promotes a small, well-scoped item): open a GitHub issue referencing its ID, verify the container build agent implements it, the review agent either approves and merges (deleting the branch) or requests changes and spawns a fix agent until merged with green CI, and close the tracker item when the PR lands | Tooling | planned | ai | tooling | `.github/workflows/agent-run.yml`, `.github/workflows/agent-review.yml` · GitHub issue: #60 · Done when: a real groomed tracker item is delivered by the automated loop with green CI, merged PR, deleted head branch, closed GitHub issue, and closed tracker item |

---

## Rules

1. **One owner per item.** If a human wants to work on something, they set owner
   to `human`. The AI must not touch it until the owner is changed back to
   `unclaimed` or `ai`.
2. **Status changes require a commit.** Edit this file, then `git commit` so the
   change is visible to all sessions.
3. **Cross-system items** (e.g., title screen touches HUD + Gameplay + Audio)
   belong to the system that drives the change; note the other systems in Links.
4. **Size cap:** if a cluster grows past ~10 files, split it into sub-items.
