# 0005: Forward only OpenCode and NVIDIA credentials

- Date: 2026-12-20
- Status: Accepted

## Context

OpenCode can read credentials from many provider environment variables. Forwarding all of them into the devcontainer unnecessarily widens secret exposure and creates configuration churn. This project uses OpenCode Console/Go (`opencode/...` models) and NVIDIA NIM (`nvidia/...` models).

## Decision

We will forward only `OPENCODE_API_KEY` and `NVIDIA_API_KEY` from the host into the container via `containerEnv` references. No key values are committed, and the container is recreated when host values change.

## Consequences

### Positive

- Minimal secret surface inside the devcontainer.
- Built-in OpenCode and NVIDIA providers recognize the standard variable names without extra provider code.
- Setup is reproducible from host environment variables alone.

### Negative

- Adding another provider requires a devcontainer change and container recreate.
- Keys changed after OpenCode's shared service starts need `opencode service set env NAME value` or `opencode --standalone`.

## Alternatives considered

- Forward every known provider key — broader exposure and more maintenance.
- Store keys in `opencode.jsonc` — would either commit secrets or add secret-file plumbing.
- Require `/connect` for every provider — interactive and not reusable when the container is recreated.

## Validation

- `devcontainer.json` parses and contains only the two `localEnv` references.
- `opencode auth list` shows environment connections for both integrations when the host variables are set.
- `/models` shows `opencode/...` and `nvidia/...` models when their keys are present.
