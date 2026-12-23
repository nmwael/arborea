---
description: Hand a GPU asset job (portrait, mob sprite, texture, outdoor prop) to the human when the GPU server is down
---

First check the server once: `curl -fsS -m 5 "$VGI_API_BASE/health"`. If it answers `ok: true`, do not hand off:
load the `gpu-inference` skill and generate directly (game assets: `python3 scripts/asset-recipes.py run $ARGUMENTS`).

Otherwise run `scripts/request-asset-gen.sh $ARGUMENTS` and present the printed command to the human.
`$ARGUMENTS` is a companion slug (`brannoc-tull`) for a portrait, or a game asset job
(`mob:wretch`, `texture:wall`, `prop:pine`, `group:mobs`, `group:textures`, `group:outdoor`);
`scripts/request-asset-gen.sh list` shows both with their status. Never route mobs, props or
textures through the portrait tool.

Do not wait idle: continue with other eligible work. When the human says the asset is ready, review it (sprites:
pick a variant with no edge warning and run `python3 scripts/asset-recipes.py install <job> --variant N`, then
`npm run sprites:export`), and commit it with the tracker update.
