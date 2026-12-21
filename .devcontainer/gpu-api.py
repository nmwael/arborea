#!/usr/bin/env python3
"""Call the local Arborea GPU API from inside the devcontainer.

Examples:
  python3 .devcontainer/gpu-api.py health
  python3 .devcontainer/gpu-api.py image --prompt "..." --out art/generated/example.png
  python3 .devcontainer/gpu-api.py audio --prompt "..." --out art/generated/example.wav --duration 10
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import sys
import urllib.request
from pathlib import Path

BASE = os.getenv("VGI_API_BASE", "http://host.docker.internal:8188")


def get(path: str):
    with urllib.request.urlopen(f"{BASE}{path}", timeout=60) as resp:
        return json.loads(resp.read().decode("utf-8"))


def post(path: str, payload: dict):
    req = urllib.request.Request(
        f"{BASE}{path}",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=1200) as resp:
        return json.loads(resp.read().decode("utf-8"))


def write_b64(body: dict, key: str, out: str) -> dict:
    encoded = body.get(key)
    if not encoded:
        raise RuntimeError(f"server did not return {key}: {body}")
    path = Path(out)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(base64.b64decode(encoded))
    result = {k: v for k, v in body.items() if k != key}
    result["local_path"] = str(path.resolve())
    return result


def main() -> int:
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="command", required=True)

    sub.add_parser("health", help="GET /health")
    sub.add_parser("models", help="GET /v1/models")

    img = sub.add_parser("image", help="POST /v1/images/generate")
    img.add_argument("--prompt", required=True)
    img.add_argument("--out", required=True)
    img.add_argument("--negative", default=None)
    img.add_argument("--width", type=int, default=1024)
    img.add_argument("--height", type=int, default=1024)
    img.add_argument("--steps", type=int, default=30)
    img.add_argument("--guidance", type=float, default=7.5)
    img.add_argument("--seed", type=int, default=None)
    img.add_argument("--model", default=None)

    aud = sub.add_parser("audio", help="POST /v1/audio/generate")
    aud.add_argument("--prompt", required=True)
    aud.add_argument("--out", required=True)
    aud.add_argument("--duration", type=float, default=8.0)
    aud.add_argument("--seed", type=int, default=None)
    aud.add_argument("--model", default=None)

    args = p.parse_args()
    try:
        if args.command == "health":
            result = get("/health")
        elif args.command == "models":
            result = get("/v1/models")
        elif args.command == "image":
            payload = {
                "prompt": args.prompt,
                "negative_prompt": args.negative,
                "width": args.width,
                "height": args.height,
                "steps": args.steps,
                "guidance_scale": args.guidance,
                "seed": args.seed,
                "model": args.model,
                "return_base64": True,
            }
            result = write_b64(post("/v1/images/generate", payload), "image_base64", args.out)
        elif args.command == "audio":
            payload = {
                "prompt": args.prompt,
                "duration": args.duration,
                "seed": args.seed,
                "model": args.model,
                "return_base64": True,
            }
            result = write_b64(post("/v1/audio/generate", payload), "audio_base64", args.out)
        else:
            return 2
    except Exception as e:
        print(f"error: {e}", file=sys.stderr)
        return 1

    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
