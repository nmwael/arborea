# 0010: Host the early alpha on GitHub Pages under /arborea/

- Date: 2026-12-20
- Status: Accepted

## Context

Arborea is a static Vite + TypeScript browser game with no server-side runtime. We want testers to play an early alpha at `https://nmwael.github.io/arborea/` from the existing `nmwael/arborea` repository without installing anything. The build previously assumed root-relative asset paths and had no deployment workflow. See `docs/plans/early-alpha-release.md`.

## Decision

We will publish alpha builds as static GitHub Pages deployments under the `/arborea/` base path, using a GitHub Actions workflow triggered only by version tags (`v*`) whose tag matches the `package.json` version. Production builds and previews use `/arborea/`; dev and BDD runs stay at `/`. All runtime asset URLs go through the base-aware `assetUrl` helper. The project is MIT-licensed.

## Consequences

### Positive

- Zero-cost hosting with no extra accounts or server maintenance.
- Only explicitly tagged versions deploy, so normal pushes to `main` cannot accidentally publish.
- The workflow runs the sprite export check, unit tests, BDD scenarios, and production build before deploying.
- Static deployment keeps the game fully client-side and easy to fork or preview locally.

### Negative

- The `/arborea/` base path must be respected by every runtime asset URL, adding a small amount of configuration code.
- GitHub Pages has no server-side redirects or custom headers; the app must stay single-page.
- Each alpha release requires a version bump, changelog update, commit, and matching tag push.

## Alternatives considered

- Deploying every push to `main` — simpler, but publishes unreviewed work; rejected in favor of tag-only releases.
- Deploying to a branch like `gh-pages` manually — fewer Actions, but easy to forget test gates and drift from source; rejected.
- Netlify or Vercel — good previews and headers, but adds a third-party account and configuration for a static app; deferred.

## Validation

The first deploy must pass all CI gates for tag `v0.1.0-alpha.1`, load `https://nmwael.github.io/arborea/` without console or network errors, report `atlasReady === true`, and pass a keyboard smoke check on the live URL. Revisit if the game needs server APIs, custom headers, or preview deployments per pull request.
