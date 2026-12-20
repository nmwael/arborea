# Early alpha release plan — GitHub Pages

Status: infrastructure in place; awaiting first version tag. Target URL: **https://nmwael.github.io/arborea/** (repo `nmwael/arborea`, branch `main`).

## Decisions

- **Licence:** MIT (`LICENSE`, `package.json`).
- **Deploy trigger:** version tags only (`v*`). Pushing to `main` does not deploy.
- **First tag:** `v0.1.0-alpha.1`, matching `package.json` version `0.1.0-alpha.1`. The workflow fails if the pushed tag does not equal `v` + `package.json` version.
- **Base path:** production build and preview use `/arborea/`; local dev and BDD tests use `/`.

## Alpha scope

### Included at first release

- Saltwatch signal-room slice: first-person movement, turning, strafing, and wall collision.
- Procedural sprite atlas with billboard rendering, depth sorting, and wall occlusion (wretch, Saltglass shard, hidden bell-stump).
- Keyboard-first HUD: area line, compass, time label, five-slot party strip, command rail.
- Map overlay with discovered tiles, pack overlay, Saltglass pickup interaction, Escape-to-close, paused world while overlays are open.
- Full-screen canvas with resize handling and no scrollbars.
- Unit tests, Gherkin scenarios, and production build passing.

### Explicitly out of scope for the first alpha

- Island travel, the world chart UI, and city interiors (planned in `docs/lore/archipelago-map.md`).
- Combat, enemy AI, damage, and real First Aid healing.
- Save/load, audio, touch controls, gamepad support, and settings.
- Mobile-first layout; desktop keyboard is the supported alpha input.

## Implemented changes

### 1. Base-path-aware assets

- `src/systems/assets.ts` exports `assetUrl(path, base = import.meta.env.BASE_URL)`, tested in `tests/assets.test.ts` for `/`, `/arborea/`, missing trailing slash, empty base, and full URL base.
- `src/main.ts` builds the atlas image URL and loader base through `assetUrl`.
- `src/render/spriteAtlas.ts` defaults `loadSpriteAtlas` to `assetUrl("sprites/")`.
- `vite.config.ts` sets `base` to `/arborea/` for `build` and `preview`, and `/` for dev/tests.
- Verified: built `dist/index.html` references `/arborea/assets/...`; `npm run preview` serves the app at `http://localhost:4173/arborea/` with `atlasReady === true` and no console/network errors.

### 2. Pages workflow

`.github/workflows/deploy.yml` runs on pushed tags matching `v*` only:

1. Verify the tag equals `v` + `package.json` version.
2. `npm ci`.
3. `npm run sprites:export` + `git diff --exit-code -- public/sprites`.
4. `npm test`.
5. Install Chromium and run `npm run test:bdd`.
6. Build for `/arborea/`.
7. Upload `dist` and deploy to GitHub Pages via `actions/deploy-pages@v4`.

No repository secrets are needed; the workflow uses the default `GITHUB_TOKEN` with `pages: write` and `id-token: write`.

### 3. Repository setup still required once

- GitHub → repository Settings → Pages → Build and deployment → Source: **GitHub Actions**.
- Ensure Actions are enabled and the `github-pages` environment is allowed for tags.
- Confirm HTTPS is enforced.

## Verification

### Local pre-flight

```bash
npm test
npm run test:bdd
npm run build
npm run preview
```

Open `http://localhost:4173/arborea/` and verify:

- No console or network errors, especially no 404s for `atlas.json` or `atlas.png`.
- `window.__arborea.snapshot().atlasReady === true`.
- Movement, turning, collision, Saltglass pickup, map overlay, pack overlay, Escape, and resize all work.

### Post-deploy smoke test

1. Confirm `https://nmwael.github.io/arborea/` returns HTTP 200 and serves the built app.
2. Confirm `https://nmwael.github.io/arborea/sprites/atlas.json` and `atlas.png` return 200.
3. Load the live URL in Playwright, wait for `atlasReady`, press `W`, open the map with `M`, press `Escape`, and fail on any console or page error.
4. Check that assets under `/arborea/assets/` load and the canvas fills a 1280×720 viewport.

## Release checklist

- [x] Licence set to MIT.
- [x] Base-path helper and tests added; production build and `/arborea/` preview verified.
- [x] `package.json` version set to `0.1.0-alpha.1`.
- [x] `.github/workflows/deploy.yml` added with tag-only trigger and version check.
- [ ] Commit the release changes and push tag `v0.1.0-alpha.1`.
- [ ] Pages source set to GitHub Actions; workflow succeeds for `v0.1.0-alpha.1`.
- [ ] Post-deploy smoke test passes against the live URL.
- [ ] Live URL and known limitations posted for testers.

## Rollback and cadence

- Deploys happen only when a version tag `v*` is pushed. Bump `package.json` version, update `CHANGELOG.md`, commit, then push the matching tag.
- To roll back, re-run the deploy workflow from a previous known-good tag (or delete the bad release and move/re-push the tag before sharing it), or revert the bad commit and tag a new patch alpha.
- As a last resort, disable GitHub Pages in repository settings.
- Revisit hosting if the build outgrows static files, needs server APIs, or if Pages asset caching causes stale sprite atlases for testers.
