# Negative Prompt Guide for AI Portraits

The GPU API at `host.docker.internal:8188` supports negative prompts via the `--negative` flag.
Add this to your character `*.md` file under `## Portrait`, or use it directly with the portrait script.

## Format

```bash
python3 .devcontainer/arborea-portrait.py \
  --character saltwatch/bram-coalfoot \
  --out art/generated/portraits/bram-coalfoot.png \
  --negative "no sunglasses, no eyeglasses, no glasses, no eyewear, no hat, no helmet, no mask"
```

## Recommended Negative Prompts by Feature

### To avoid sunglasses/eyeglasses:
```
no sunglasses, no eyeglasses, no glasses, no eyewear, no frame around eyes
```

### To avoid hats/helmets:
```
no hat, no helmet, no headwear, no crown, no hood
```

### To avoid specific unwanted elements:
```
no text, no watermark, no signature, no blurry, no lowres, no deformed
```

### Full recommended negative for companion portraits:
```
no sunglasses, no eyeglasses, no glasses, no eyewear, no hat, no helmet,
no headwear, no text, no watermark, no signature, no blurry, no lowres,
no deformed, no bad anatomy, no extra limbs
```

## How It Works

The `--negative` parameter is sent to the Stable Diffusion XL backend at `host.docker.internal:8188`.
The model learns to avoid the specified concepts during generation.

## Adding to Character Files

Edit `docs/lore/characters/<island>/<slug>.md` and add a `## Negative Prompt` section:

```markdown
## Portrait
...

## Negative Prompt
no sunglasses, no eyeglasses, no glasses, no eyewear
```

The `arborea-portrait.py` script can be extended to read this section and auto-pass it as `--negative`, but for now use the command-line flag directly.