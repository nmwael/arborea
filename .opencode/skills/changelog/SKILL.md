---
name: Changelog
description: Maintain CHANGELOG.md using Keep a Changelog and SemVer. Use after user-visible, tooling, dependency, or fixed-bug changes.
---

# Changelog maintenance

## When to use

Use this skill whenever a change affects someone using, running, testing, or developing Arborea — including devcontainer and agent-config changes.

## Steps

1. Read `../../../CHANGELOG.md` and `../../../package.json`.
2. Add the change under `## [Unreleased]` in the correct subsection: `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, or `Security`.
3. Write one concise line per change, starting with a past-tense verb where natural.
4. Mention exact versions for tooling or dependency pins (for example, `@opencode/cli` 2.6.6).
5. Do not create a version section unless the user explicitly asks for a release. If asked, move `[Unreleased]` to `[X.Y.Z] - YYYY-MM-DD`, add comparison links if a remote exists, and confirm the version matches `package.json`.

## Success criteria

- No duplicate entries.
- Correct subsection.
- `[Unreleased]` remains present after normal development work.
- Release sections include an ISO date and match `package.json`.
