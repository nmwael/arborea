# Prompt: Improve arborea-portrait.py to Support Negative Prompts

## Goal
Modify `.devcontainer/arborea-portrait.py` to accept and use negative prompts via the `--negative` flag, enabling the host GPU API to filter out unwanted features (sunglasses, eyeglasses, hats, etc.) from generated portraits.

## Current State
- `gpu-api.py` already supports `--negative` for image generation at `POST /v1/images/generate`
- `arborea-portrait.py` does NOT currently use or pass the `--negative` flag
- Character `*.md` files have `## Portrait` sections but no `## Negative Prompt` support

## Changes Required

### 1. Add `--negative` CLI argument to `arborea-portrait.py`
In the argument parser (around line 78-79), add:
```python
p.add_argument("--negative", default=None, 
               help="Negative prompt to avoid unwanted features (e.g. sunglasses, eyeglasses)")
```

### 2. Pass negative prompt to API payload (around line 107-117)
After the `payload` dict is constructed, add the negative prompt:
```python
# Add negative prompt if provided
if args.negative:
    payload["negative_prompt"] = args.negative
```

### 3. Optionally read negative prompt from character file
In the `main()` function, after reading the character markdown (line 91-94), optionally extract a `## Negative Prompt` section:

```python
# Read negative prompt from character file
negative_prompt = None
if "## Negative Prompt" in markdown:
    # Extract the Negative Prompt section
    lines = markdown.splitlines()
    in_negative = False
    negative_lines = []
    for line in lines:
        if line.strip().lower() == "## negative prompt":
            in_negative = True
            continue
        if in_negative:
            if line.startswith("## "):
                break
            negative_lines.append(line.strip())
    negative_prompt = " ".join(negative_lines) if negative_lines else None

# Use the negative prompt from file if not provided via CLI
if args.negative is None:
    args.negative = negative_prompt
```

### 4. Verify the payload includes negative_prompt
Ensure the final payload dict includes `negative_prompt` before sending:
```python
payload = {
    "prompt": prompt,
    "width": args.width,
    "height": args.height,
    "steps": args.steps,
    "guidance_scale": args.guidance,
    "seed": args.seed,
    "model": args.model,
    "name": f"arborea-{slug}",
    "return_base64": True,
}
# Add negative prompt if provided
if args.negative:
    payload["negative_prompt"] = args.negative
```

## Usage

### From command line:
```bash
python3 .devcontainer/arborea-portrait.py \
  --character saltwatch/wayfarer \
  --out art/generated/portraits/saltwatch/wayfarer.png \
  --negative "no sunglasses, no eyeglasses, no glasses, no eyewear"
```

### From character file (docs/lore/characters/saltwatch/wayfarer.md):
Add a `## Negative Prompt` section:
```markdown
## Portrait
...

## Negative Prompt
no sunglasses, no eyeglasses, no glasses, no eyewear
```

Then just run:
```bash
python3 .devcontainer/arborea-portrait.py --character saltwatch/wayfarer --out art/generated/portraits/saltwatch/wayfarer.png
```

## Testing

After modification, verify:
1. `python3 .devcontainer/arborea-portrait.py --help` shows `--negative` option
2. Running with `--negative "no sunglasses"` generates portraits without sunglasses
3. Running without `--negative` preserves existing behavior (backward compatible)

## Verification Steps

After modifying the script and running with a negative prompt:

1. Check the generated portrait for the absence of targeted features:
   - Pure dark pixels (r,g,b < 30): should be minimal (< 50 pixels in eye region)
   - Blue-tinted dark pixels: should be minimal (< 100 in eye region)
   - Scanlines at y=50, y=100 should show 0-2 dark pixels (vs many before)

2. Compare color ranges - should show normal skin tones (umber-600/500), clothing (tide-800/700), brass accents

3. Run the existing test suite to ensure no regressions:
   - `npm test`
   - `npm run test:bdd`

## Rationale

The host GPU API (`host.docker.internal:8188`) uses Stable Diffusion XL which supports negative prompts via its API. By passing negative prompts, we can reliably avoid unwanted features like sunglasses, eyeglasses, hats, and other artifacts without manually filtering the output.

The negative prompt is a text description of what to avoid, and the model learns to generate images that don't contain those concepts. This is more reliable than post-generation filtering.