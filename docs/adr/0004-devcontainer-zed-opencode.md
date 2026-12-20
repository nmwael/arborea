# 0004: Zed devcontainer with pinned OpenCode CLI

- Date: 2026-12-20
- Status: Accepted

## Context

Development happens in Zed on Windows with Docker Desktop. The container must provide Node 22, Chromium for Playwright, and OpenCode. Windows bind mounts rejected `chmod`/`mkdir` operations when npm ran as the `node` user, and a `node_modules` named volume did not resolve the ownership mismatch.

## Decision

We will use `mcr.microsoft.com/devcontainers/typescript-node:1-22-bookworm`, run the container as `root`, install OpenCode via the `ghcr.io/devcontainers-extra/features/npm-package` feature pinned to `@opencode/cli` 2.6.6, and expose Vite port 5173 through both `forwardPorts` and `appPort`.

## Consequences

### Positive

- `npm install` works reliably on Windows bind mounts.
- Zed and VS Code both recognize the container configuration.
- OpenCode version is reproducible across machines.

### Negative

- Running as root is less minimal than a non-root dev user.
- OpenCode must be upgraded by editing the feature pin and changelog.

## Alternatives considered

- Non-root `node` user — failed with `EPERM`/`EACCES` on Windows mounts.
- Named `node_modules` volume — still failed with root-owned volume contents.

## Validation

Re-test `docker build` and `npm install && npm run build` after any devcontainer or version-pin change.
