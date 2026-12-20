---
name: ADR
description: Write or update an Architecture Decision Record in docs/adr. Use when a significant technical or product choice is made, revised, or superseded.
---

# Architecture Decision Record

## When to use

Use this skill when the team chooses a stack, architecture, rendering approach, workflow, or dev-environment setup that future contributors will need to understand.

## Steps

1. Read `../../../docs/adr/README.md` and find the next available four-digit number.
2. Check whether an existing ADR already covers the decision. If it does, propose a new ADR that supersedes it instead of silently rewriting history.
3. Copy `../../../docs/adr/0000-template.md` to `../../../docs/adr/NNNN-short-slug.md`.
4. Fill in Context, Decision, Consequences, Alternatives considered, and Validation. Keep one decision per ADR.
5. Use status `Accepted` only when the decision is actually in force; otherwise use `Proposed`.
6. Add a row to the index table in `../../../docs/adr/README.md`.
7. Add a short entry to `../../../CHANGELOG.md` under `Unreleased` when the decision changes the delivered project.

## Success criteria

- Filename matches `NNNN-slug.md`.
- No unresolved placeholders remain.
- The index links to the new ADR.
- The decision is stated in one or two active-voice sentences.
