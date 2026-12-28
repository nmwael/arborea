# Onboarding: working with the Arborea AI pipeline

This is a practical guide to building Arborea with OpenCode. You steer and
review; a team of AI agents plans, writes, tests, and commits. The full rules
live in `AGENTS.md`, and the design behind them is in
`docs/adr/0016-thin-delegator-build-agent.md`.

## 1. How it works in one minute

```
you ──► build (thin delegator) ──► qa ─► developer / ui / content / sound ─► integrator
          │  plans, routes, reviews            (each can edit only its own folders)
          │
          └─► scripts/gate.sh ─► commit ─► push ─► CI re-runs the gate
```

- **`build`** is the agent you talk to. It does not write game code. It
  splits your request into small units, gives each one to the agent that owns
  those files, runs the tests, reviews the diff, commits, and pushes.
- **Persona subagents** do the work. Each can edit only its own folders, and
  OpenCode enforces this. None of them can commit, push, or start other agents.

| Agent | Edits | Typical job |
| --- | --- | --- |
| `qa` | `tests/`, `e2e/` | Writes the failing scenario first, then verifies |
| `developer` | `src/gameplay/`, `src/systems/`, `src/render/` | Game logic, movement, raycaster |
| `ui` | `src/ui/`, `src/styles/`, `index.html` | HUD, menus, overlays |
| `content` | `src/content/`, `docs/lore/` | Maps, encounters, items, dialogue |
| `sound` | `src/audio/`, `public/audio/` | Web Audio SFX and music |
| `integrator` | `src/main.ts`, `docs/`, `README.md`, `CHANGELOG.md` | Wiring, ADRs, changelog, roadmap |
| `tooling` | `scripts/`, `.opencode/`, `.devcontainer/`, configs | Environment and agent setup |
| `lore-writer`, `docs-worker` | lore / docs only | Cheap-model batches from a clear brief |

## 2. First-time setup

1. **Set keys on your host** before opening the devcontainer:
   `NVIDIA_API_KEY` (NIM models), `OPENCODE_API_KEY` (OpenCode models), and
   `GH_TOKEN` (so `gh` works inside the container). Recreate the container if
   they change.
2. **Open the repo in the devcontainer** (Zed or VS Code). Post-create
   installs npm packages, Chromium for Playwright, the
   `opencode-subagent-statusline` plugin, and the git hooks.
3. **Check it worked:**
   ```bash
   npm run gate          # unit + BDD + build, one line each → GATE GREEN
   npm run nim           # which NVIDIA NIM models are healthy right now
   ls -l .git/hooks/pre-commit   # should link to scripts/pre-commit.sh
   ```
   If the hooks are missing, run `scripts/install-hooks.sh`.
4. **Start OpenCode:** `opencode`. The default agent is already `build`.

## 3. Your daily loop

1. **Tell the AI what you want.** Edit the **"Next session"** section at the
   top of `docs/work-tracker.md` (plans, blockers, notes) and commit it. The
   AI reads this first. To plan new work, see section 4.
2. **Pick a model.** Run `/nim`. NIM endpoints come and go; it suggests a
   healthy model for the session (switch with OpenCode's model picker) and
   warns if a pinned agent's model is down.
3. **Let it work.** Use one of:
   - `/next`: picks the next tracker item owned by `ai` or `unclaimed` and
     takes it through to a reviewed, pushed commit.
   - A plain request, e.g. *"add a compass to the HUD"*. `build` splits it up
     and runs it.
   - `/team-brief <request>` if you want to see the plan before anything
     runs.
4. **Review.** Read the commits (`git log -p`), play the build
   (`npm run dev`, port 5173), and check CI on GitHub.
5. **End the session** with `/handoff`, then `/new` next time. A fresh session
   picks up from `HANDOFF.md`.

## 4. Planning work and ideas

Plans have four sizes. Use the smallest one that fits:

| You have… | Do this | Where it lands |
| --- | --- | --- |
| A feeling about how it looks or plays | `/feedback the HUD should feel fuller` | Screenshots, a few numbered questions, then concrete items with your sign-off. |
| A passing thought | `/idea add fog to the lower decks` | One line in the tracker's **Ideas inbox**. Nothing is built. |
| A pile of ideas or a stale backlog | `/groom` (or `/groom combat`) | Proper tracker items: ID, system, **done when**, suggested stage. You approve before anything is written. |
| One feature you want to see planned first | `/team-brief <request>` | A unit-by-unit plan with agents and a cut list. Run it, adjust it, or park it. |
| Direction for the next weeks | `/planner <scope>` | Stages in `docs/plans/roadmap.md`, each with visible and technical milestones. |

How an idea becomes shipped work:

```
/idea ──► Ideas inbox ──/groom──► backlog item ──(ready)──► planned ──/next──► commit
                                     │
                                     └─ big idea ─► docs/plans/<slug>.md + one item
```

- **`planned` means "ready to build":** it has a clear "done when" and no open
  product questions. `/next` takes `planned` items before `backlog` ones, so
  promoting an item is how you set priorities. Use
  `scripts/work.sh status <id> planned`, or ask in `/groom`.
- **Steer the next session** with the "Next session" section of the tracker,
  e.g. "Plans: finish Stage 1 (HUD-02, GPL-01, GPL-02)".
- **Agents don't wander:** if an agent notices something worth doing outside
  its task, it lands in the Ideas inbox for you to groom, not in the current
  change.
- **The AI decides technical details itself.** Grooming and planning ask you
  only product questions, about what the player should see or feel.

### Giving feedback on look and feel

Feedback about a *feeling* gets shaped before anything is built, so the AI
doesn't build its guess. Example:

```
/feedback the HUD should carry more of a visually full feeling
```

1. **It shows you the current state.** `scripts/snap.mjs` captures the game
   and gives you the PNG paths (`code <path>` opens one).
2. **It asks up to 3 numbered questions** with options you can see, e.g.:
   *What does "fuller" mean here?* 1) carved stone/brass frame around the
   view and strip, 2) more always-visible info (bars, quick slots, compass),
   3) subtle motion (idle portraits, torch flicker), 4) HUD takes more of
   the screen, 5) textured panels and lighting. *What must stay as it is?*
   You answer with numbers, e.g. "1 and 3, keep the viewport size".
3. **Optionally you compare variants.** The `ui` agent builds 2–3 looks
   behind `?look=a/b` flags, you get screenshots of each, and you pick one.
   The rest are thrown away.
4. **It becomes concrete work:** a tracker item whose "done when" spells out
   what you chose, marked `sign-off: visual`.
5. **You sign it off.** After the change passes the tests, you get
   before/after screenshots. The item is only marked `done` once you approve.

Precise feedback ("portraits 20% bigger") and bugs skip the questions and
go straight to the tracker. `/idea` and `/groom` will also offer
`/feedback` when an idea describes a feeling.

Take screenshots yourself any time: `npm run snap -- --view all` (views:
`game`, `map`, `pack`; `--size 960x540`; `--query look=b`).

## 5. Commands

| Command | What it does |
| --- | --- |
| `/next [hint]` | Do the next eligible tracker item from start to commit |
| `/idea <text>` | Capture an idea; nothing is started |
| `/groom [focus]` | Turn ideas and backlog into ready-to-build items |
| `/feedback <text>` | Shape look-and-feel feedback: screenshots, numbered questions, optional variants |
| `/triage <request>` | Split a big request into units and run them |
| `/persona <role> <request>` | Send one request straight to one agent |
| `/team-brief <request>` | Plan only, no changes |
| `/team-review <scope>` / `/playtest <focus>` | QA review / browser smoke test |
| `/gate [unit\|bdd\|build]` | Run the checks with compact output |
| `/nim` | Live model health and suggestions |
| `/work [list\|claim\|status ...]` | Show or update the work tracker |
| `/adr`, `/changelog`, `/planner` | Decision record, changelog, roadmap (via `integrator`) |
| `/asset-gen <slug>` | Portrait generation command for your host GPU |
| `/handoff`, `/menu`, `/search <query>` | Wrap up, numbered menu, web search |

## 6. Owning work yourself

- Claim an item so the AI leaves it alone: `scripts/work.sh claim HUD-03 human`.
- Release it later with `scripts/work.sh claim HUD-03 unclaimed` (or `ai`).
- The AI only takes items owned by `ai` or `unclaimed`. It never touches
  yours.

## 7. Running it unattended

All risky actions are blocked outright rather than prompted, so auto-approve
is reasonably safe:

```bash
opencode --auto                                  # interactive, no permission prompts
opencode run --agent build --auto "/next"        # one item, headless
opencode run --agent build --auto \
  --model "$(node scripts/nim-models.mjs --json | node -pe 'JSON.parse(require("fs").readFileSync(0)).ranked.orchestrator[0].id')" \
  "/next"                                        # same, on the healthiest NIM model
```

Review the resulting commits afterwards. CI re-checks every push.

### Choosing a runtime

Every persona runs the same agent files (`.opencode/agents/*.md`) on NVIDIA NIM; only the harness differs. Launch any of them with
`scripts/agent-run.sh <agent> "<brief>" --dir <worktree> [--runtime opencode|ai|pi|goose]`.

| Runtime | Pick it when | Fail-over | Permissions | typescript MCP | Needs |
| --- | --- | --- | --- | --- | --- |
| `opencode` (default) | interactive work, the build/director flow, anything using the typescript MCP tools | restart once per run (wrapper) | built in | yes | `opencode` |
| `ai` (AI SDK) | unattended runs that must survive 429s or loops; fastest in our trials | inside the run, conversation carried over | `tools.mjs` | yes | `NVIDIA_API_KEY` |
| `pi` | you want Pi's own agent loop and tools | restart on the next model | `gate.mjs` extension | no (0.74.2) | `NVIDIA_API_KEY` |
| `goose` | you want Goose's agent loop | restart on the next model | guarded MCP tool server | no | `goose` binary, `NVIDIA_API_KEY` |

The devcontainer installs all four (`.devcontainer/post-create.sh`: opencode and typescript-mcp globally, Pi and the AI SDK through
`npm install`, Goose 1.64.0 into `/usr/local/bin`). `scripts/check-runtimes.sh` shows what is usable in your checkout and why not.
`postCreateCommand` does that once; `postStartCommand` runs `scripts/ensure-runtimes.sh` on every start and repairs whatever is missing
(Goose, the npm packages), so a runtime that went away with a rebuilt image comes back by itself.

**Working inside a runtime** (not only one-shot briefs): in a terminal in the devcontainer,

```bash
npm run chat -- opencode                 # the opencode TUI, starting on the developer persona (Tab switches persona)
npm run chat -- ai                       # AI SDK chat: persona tools + typescript MCP, model fail-over mid-session
npm run chat -- pi --agent integrator    # Pi's own TUI behind the permission gate (Ctrl+P cycles healthy models)
npm run chat -- goose                    # `goose session` with only the guarded tool server
npm run chat -- pi "first message"       # optional first message (not for goose)
```

All four read the same `.opencode/agents/<agent>.md` (default `developer`), so the path permissions hold in every one. Options:
`--agent`, `--dir <worktree>`, `--model <nim id>`. They need a real terminal (`docker exec -it ... npm run chat -- pi` from the host) and
`NVIDIA_API_KEY`. In chat there is no step budget (the loop guard and permissions still apply); `ai` chat has `/models`, `/model <id>`, `/reset`, `/exit`.

**What carries over from opencode** (all read from the same files in `.opencode/`, nothing is duplicated):

| opencode feature | opencode | ai | pi | goose |
|---|---|---|---|---|
| Persona prompt, `steps`, path permissions | yes | yes | yes | yes |
| Global rules (no `git commit`, etc.) | yes | yes | yes | yes |
| Slash commands (`.opencode/commands`: `/feedback`, `/gate`, `/idea`, ...) | yes | yes (chat expands them; `command` tool in one-shot) | yes (native prompt templates) | via the `command` tool (the model is told to call it) |
| Skills (`.opencode/skills`) | yes | `skill` tool | native `--skill` | `skill` tool |
| typescript MCP (code intelligence) | yes | yes | no | no |
| Subagents (`build` delegating to personas) | yes | no | no | no |
| `ask` permission prompts | yes | treated as deny | treated as deny | treated as deny |
| Todo tool, TUI niceties | yes | no | Pi has its own | Goose has its own |

So `/feedback`, the skills and the persona rules behave the same everywhere; what you lose outside opencode is the `build` director that
delegates to other personas (run the persona you want with `--agent`) and the typescript MCP in Pi and Goose.

What we measured (one task each, so treat it as a hint, not a benchmark): a two-line bug fix took Pi 2 m 51 s, the AI SDK runner
3 m 48 s and opencode about 24 minutes; a 9-file refactor took 16 m, 12 m and 18 m. Pi gave the most complete refactor. opencode gave
the best fix design but ended with failing tests. Goose was added afterwards and has had a smoke test only. When a run ends
`budget`, `stuck` or `failed`, read its report and re-brief the rest; never mark the unit done. Details: `docs/library/ai-runner.md`,
`pi-runner.md`, `goose-runner.md`.

### The alternative runtime (AI SDK on NIM)

For unattended persona runs that must survive a 429 or a looping model, run the persona with the AI SDK runner instead of
opencode: `scripts/agent-run.sh <agent> "<brief>" --dir <worktree> --runtime ai` (needs `NVIDIA_API_KEY`). It fails over
between healthy NIM models inside the run, ends a spent step budget with a report, and writes a JSONL audit log. Setup,
flags, exit codes and how it differs from opencode: [docs/library/ai-runner.md](docs/library/ai-runner.md) (ADR 0023).

### The Pi runtime (Pi coding agent on NIM)

A third option, for when you want [Pi](https://github.com/earendil-works/pi)'s own agent loop and tools:
`scripts/agent-run.sh <agent> "<brief>" --dir <worktree> --runtime pi` (needs `NVIDIA_API_KEY`). Pi has no permission
system, so the wrapper adds one (the persona's rules, a working-directory fence, a tool-call budget with a wrap-up, a loop
guard) and fails over to the next healthy model between runs. No typescript MCP server. Setup, flags and caveats:
[docs/library/pi-runner.md](docs/library/pi-runner.md) (ADR 0024).

### The Goose runtime (Goose CLI on NIM)

A fourth option: `scripts/agent-run.sh <agent> "<brief>" --dir <worktree> --runtime goose` (needs the `goose` binary and
`NVIDIA_API_KEY`). Goose runs with only our guarded tool server, so the persona's permissions, the directory fence, the step
budget and the loop guard apply; fail-over restarts on the next healthy model. No typescript MCP. Install, flags and limits:
[docs/library/goose-runner.md](docs/library/goose-runner.md) (ADR 0025).

## 8. Guardrails you can rely on

- Every commit passes `scripts/gate.sh` in the pre-commit hook. BDD runs when
  game files change; docs-only commits skip the gate. CI runs everything on
  every push.
- Only `build` stages, commits, and pushes. No agent can force-push,
  `git reset --hard`, or `git clean`.
- Tests are written first and never weakened to get green.
- One intent per commit, with Conventional Commit messages
  (`docs/commit-protocol.md`).
- All art, text, and audio are original. Ishar 2 inspires the mechanics and
  mood only.

## 9. When something goes wrong

| Symptom | What it means / what to do |
| --- | --- |
| An agent reports "permission denied" | The work went to the wrong agent. `build` should split it and re-route it. Don't widen permissions. |
| Timeouts, 429/5xx, empty replies | A NIM endpoint is down. Run `/nim` and switch the session model. Agents pinned to a dead model are routed around automatically. |
| `GATE RED` | The compact output names the failing step and prints the log path. `build` sends the fix to the agent that owns the files. |
| CI red on GitHub | Fixing it is the next unit of work. Logs and the Playwright report are attached to the failed run. |
| Commit fails with `gpg: signing failed: Timeout` | Your gpg-agent passphrase cache expired. Retry, or raise `default-cache-ttl` in `~/.gnupg/gpg-agent.conf`. |
| `/asset-gen` instead of an image | The host GPU service (`host.docker.internal:8188`) is down. Run the printed command on your host, then tell the AI it's ready. |
| The session feels slow or confused | `/handoff`, then `/new`. |

## 10. Where things live

- `AGENTS.md`: team rules and ownership (every agent reads this)
- `docs/work-tracker.md`: all work items plus your "Next session" plans
- `HANDOFF.md`: the AI's rolling session state (local, gitignored)
- `.opencode/agents/`: agent definitions and permissions
- `.opencode/commands/`, `.opencode/skills/`: slash commands and on-demand skills
- `scripts/`: `gate.sh`, `nim-models.mjs`, `work.sh`, hooks, and helpers
- `docs/adr/`: why things are the way they are

## 11. Adding or changing an island

Islands are data (ADR 0026). To add one, create `src/content/islands/<id>.json` (copy `saltwatch.json`: map, enemies, sprites,
pickup, containers, and an `assets` block naming its textures and sprite prefix), add its art under `public/`, and open the game
with `?island=<id>`. No TypeScript changes: `src/content/islandValidator.ts` and `tests/content/islands.test.ts` check the shape
and fail if island ids leak into generic code. Thornhollow and Emberfall currently point at Saltwatch textures until their own
art exists.
