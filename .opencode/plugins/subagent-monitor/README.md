# subagent-monitor

OpenCode TUI plugin that shows subagent activity at a glance.

- **Footer status** (`prompt.footer.status`): `◉ 2/3 subagents: Saltwatch scenarios, sprite registry…`
  — working count over total, with up to three task titles.
- **`/subagents`** (also in the Ctrl+P palette): lists this session's child
  sessions with working state; selecting one jumps to that session's tab.

Children are detected as sessions whose `parentID` points at the current
session; working state comes from `session.status`. Recompute is throttled
(400 ms) over `session.*` / `message.*` events.

## Compatibility

Targets the OpenCode V2 plugin API (`@opencode/plugin`, `@opencode/plugin/tui`),
tested against CLI `2.6.6` (the version pinned in this repo's devcontainer).
Local plugins under `.opencode/plugins/` autoload with their server part;
the TUI part loads with it.

## Load / verify

Plugins reload on save; restart `opencode` (or run `/reload`) if the footer
does not appear. The status shows only while at least one subagent session
exists for the current session.
