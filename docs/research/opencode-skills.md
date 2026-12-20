# OpenCode skills research

Date: 2026-12-20

## Question

Which OpenCode skills and persona skills are useful for an Ishar 2-inspired browser dungeon crawler, and which should be added to this project?

## Sources

- [OpenCode skills documentation](https://opencode.ai/docs/skills/) — authoritative format, discovery paths (` .opencode/skills/<id>/SKILL.md`), frontmatter, permissions, and loading behavior.
- [GameSkill OpenCode game-development catalog](https://gameskill.dev/agents/opencode) — large community catalog covering web games, game feel, UI, and asset workflows.
- [awesome-gamedev-agent-skills](http://github.com/gamedev-skills/awesome-gamedev-agent-skills) — discipline catalog with workflows such as `prototype-fast`, `game-feel`, `game-ui-ux`, `camera-systems`, and `performance-optimization`.
- [OpenCode Game Studios](https://github.com/striderZA/OpenCodeGameStudios) — example of a multi-role game studio configuration with agents, skills, and commands.

## Findings

OpenCode advertises a skill to a model using only its `name` and `description`; the body loads on demand through the `skill` tool. That makes skills ideal for repeatable procedures we do not want in every prompt.

Project skills are auto-discovered from `.opencode/skills/<id>/SKILL.md`. A skill directory can also contain `references/` and `scripts/`, but paths inside the skill are relative to that directory.

OpenCode has no first-class "persona" primitive. A persona is represented as a skill whose body is a role profile: scope, workflow, and report format. It is advertised by `description` and loaded on demand, so one `build` session can switch disciplines without custom agents or subagent context switching.

Bulk-installing third-party catalogs was not chosen: it would add hundreds of unrelated files, mixed licenses, and unreviewed instructions. Instead, this project uses a curated local set informed by the catalogs above.

## Skills added

| Skill | Why |
| --- | --- |
| `persona-director` | Default role for scoping, sequencing personas, integration, and docs. |
| `persona-developer` | Gameplay, systems, raycasting, lighting, and performance role. |
| `persona-ui` | HUD, menus, party panel, and accessibility role. |
| `persona-content` | Maps, encounters, lore, items, and dialogue role. |
| `persona-sound` | Procedural Web Audio role. |
| `persona-qa` | Builds, tests, Playwright smoke tests, and bug reports role. |
| `persona-tooling` | Devcontainer, scripts, TypeScript/Vite, and OpenCode config role. |
| `adr` | Keeps architecture decisions consistent with `docs/adr/`. |
| `changelog` | Keeps `CHANGELOG.md` aligned with Keep a Changelog. |
| `game-slice` | Scopes requests to the smallest browser-testable slice. |
| `game-feel` | Adds bounded juice: hit-stop, trauma shake, easing, knockback. |
| `game-ui-ux` | HUD/menu, focus, contrast, and responsive rules. |
| `web-audio` | Procedural Web Audio, autoplay unlock, buses, and cleanup. |
| `raycaster` | Grid raycasting, fisheye correction, shading, sprite hooks. |
| `playtest` | Repeatable Playwright smoke test workflow. |
| `content-originality` | Keeps Ishar 2 inspiration original rather than copied. |

## Deferred

- Full third-party game skill packs.
- Blender/GLB asset pipelines.
- Engine-specific skills (Godot, Unity, Unreal) — not relevant to the browser Canvas stack.
- Dedicated `performance-optimization` skill; performance guidance is currently folded into `raycaster` and `game-feel`.
