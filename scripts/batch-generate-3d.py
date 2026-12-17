#!/usr/bin/env python3
"""
Resume-safe batch generator for all 12 Cyber Pets x 3 Evolution Stages (36 GLB models).
Order: Stage 1 (all 12) -> Stage 2 (all 12) -> Stage 3 (all 12).
Skips any .glb already present in public/pets/.
"""

import argparse
import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

from PIL import Image
from gradio_client import Client, handle_file

SHIOS = [
    "tikus", "kerbau", "macan", "kelinci",
    "naga", "ular", "kuda", "kambing",
    "monyet", "ayam", "anjing", "babi",
]


def load_hf_token(root: Path) -> str | None:
    if os.environ.get("HF_TOKEN"):
        return os.environ["HF_TOKEN"].strip()
    env_file = root / ".env.local"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            if line.strip().startswith("HF_TOKEN="):
                val = line.split("=", 1)[1].strip().strip('"').strip("'")
                if val:
                    return val
    return None


def extract_filepath(val):
    if isinstance(val, str) and os.path.exists(val):
        return val
    if isinstance(val, dict):
        for k in ("path", "value", "url"):
            v = val.get(k)
            if isinstance(v, str) and os.path.exists(v):
                return v
    return None


def generate_one(species: str, stage: int, root: Path, trellis_client: Client, unirig_client: Client | None, try_rig: bool) -> bool:
    src_webp = root / "public" / "pets" / f"{species}-s{stage}.webp"
    out_glb = root / "public" / "pets" / f"{species}-s{stage}.glb"

    if out_glb.exists() and out_glb.stat().st_size > 10_000:
        print(f"[SKIP] {species}-s{stage}.glb already exists ({out_glb.stat().st_size/1024:.0f} KB)", flush=True)
        return True

    if not src_webp.exists():
        print(f"[MISS] Source missing: {src_webp}", flush=True)
        return False

    with tempfile.TemporaryDirectory() as tmpdir:
        png_path = Path(tmpdir) / f"{species}-s{stage}.png"
        im = Image.open(src_webp).convert("RGBA")
        if im.width < 512:
            scale = max(2, 512 // im.width)
            im = im.resize((im.width * scale, im.height * scale), Image.Resampling.LANCZOS)
        im.save(png_path, "PNG")

        print(f"[GEN ] {species}-s{stage} -> trellis-community/TRELLIS ...", flush=True)
        trellis_client.predict(api_name="/start_session")
        prep = trellis_client.predict(image=handle_file(str(png_path)), api_name="/preprocess_image")
        prep_path = extract_filepath(prep) or str(png_path)
        res = trellis_client.predict(
            image=handle_file(prep_path),
            multiimages=[],
            seed=42,
            ss_guidance_strength=7.5,
            ss_sampling_steps=12,
            slat_guidance_strength=3.0,
            slat_sampling_steps=12,
            multiimage_algo="stochastic",
            mesh_simplify=0.95,
            texture_size=1024,
            api_name="/generate_and_extract_glb",
        )
        glb_path = None
        if isinstance(res, (list, tuple)) and len(res) >= 3:
            glb_path = extract_filepath(res[2]) or extract_filepath(res[1])
        else:
            glb_path = extract_filepath(res)

        if not glb_path or os.path.getsize(glb_path) < 10_000:
            print(f"[FAIL] {species}-s{stage}: invalid GLB response", flush=True)
            return False

        shutil.copyfile(glb_path, out_glb)
        print(f"[OK  ] Saved {out_glb.name} ({out_glb.stat().st_size/1024:.1f} KB)", flush=True)

        if try_rig and unirig_client is not None:
            try:
                job = unirig_client.submit(
                    input_path=handle_file(str(out_glb)),
                    output_format="glb",
                    api_name="/process_pipeline",
                )
                rig_res = job.result(timeout=45)
                rig_path = extract_filepath(rig_res)
                if rig_path and os.path.getsize(rig_path) > 10_000:
                    shutil.copyfile(rig_path, out_glb)
                    print(f"[RIG ] Rigged {out_glb.name} ({out_glb.stat().st_size/1024:.1f} KB)!", flush=True)
            except Exception as exc:
                print(f"[RIG-] Skipped UniRig ({type(exc).__name__}), keeping textured GLB.", flush=True)
        return True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--stages", default="1,2,3", help="Comma-separated stages (e.g. 1 or 1,2,3)")
    parser.add_argument("--try-rig", action="store_true", help="Attempt UniRig with 45s timeout per model")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    token = load_hf_token(root)
    stages = [int(s.strip()) for s in args.stages.split(",") if s.strip()]

    print(f"Connecting to trellis-community/TRELLIS (token={'YES' if token else 'NO'})...", flush=True)
    trellis_client = Client("trellis-community/TRELLIS", token=token)
    unirig_client = None
    if args.try_rig:
        try:
            unirig_client = Client("jasongzy/UniRig", token=token)
        except Exception as exc:
            print(f"UniRig client unavailable: {exc}", flush=True)

    done = 0
    failed = 0
    for stg in stages:
        for sp in SHIOS:
            try:
                ok = generate_one(sp, stg, root, trellis_client, unirig_client, args.try_rig)
                if ok:
                    done += 1
                else:
                    failed += 1
            except Exception as exc:
                msg = str(exc)
                print(f"[ERR ] {sp}-s{stg}: {msg[:200]}", flush=True)
                failed += 1
                if "quota" in msg.lower() or "429" in msg:
                    print("[STOP] ZeroGPU quota reached — stopping cleanly so existing GLBs are safe.", flush=True)
                    print(f"SUMMARY: done={done}, failed={failed}", flush=True)
                    sys.exit(0)
            time.sleep(1.5)

    print(f"SUMMARY: done={done}, failed={failed}", flush=True)


if __name__ == "__main__":
    main()
