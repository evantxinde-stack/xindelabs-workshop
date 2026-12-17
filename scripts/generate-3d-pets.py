#!/usr/bin/env python3
"""
Automated Open-Source Image -> 3D Textured GLB -> Auto-Rigged GLB pipeline for XindeLabs Cyber Pets.
Uses official Cloud GPU Hugging Face Spaces (Zero local NVIDIA GPU required):
  - Engine 1 (default): microsoft/TRELLIS.2 (/preprocess_image -> /generate_glb)
  - Engine 2 (fallback): trellis-community/TRELLIS (/preprocess_image -> /generate_and_extract_glb)
  - Engine 3 (fallback): tencent/Hunyuan3D-2.1 (/generation_all)
  - Auto-Rigger:        jasongzy/UniRig (/process_pipeline, glb)

Usage:
  python3 scripts/generate-3d-pets.py --species kelinci --stage 1
"""

import argparse
import os
import shutil
import sys
import tempfile
from pathlib import Path

from PIL import Image
from gradio_client import Client, handle_file


def extract_filepath(val):
    if isinstance(val, str) and os.path.exists(val):
        return val
    if isinstance(val, dict):
        for k in ("path", "value", "url"):
            v = val.get(k)
            if isinstance(v, str) and os.path.exists(v):
                return v
    return None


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


def run_trellis2(png_path: Path, hf_token: str | None) -> str:
    print("[2/3] Calling microsoft/TRELLIS.2 on Cloud GPU...")
    client = Client("microsoft/TRELLIS.2", token=hf_token)
    client.predict(api_name="/start_session")
    prep = client.predict(input=handle_file(str(png_path)), api_name="/preprocess_image")
    prep_path = extract_filepath(prep) or str(png_path)
    print(f"      Background removed OK: {prep_path}")

    glb = client.predict(
        image=handle_file(prep_path),
        seed=42,
        resolution="512",
        ss_guidance_strength=7.5,
        ss_guidance_rescale=0.7,
        ss_sampling_steps=12,
        ss_rescale_t=5.0,
        shape_slat_guidance_strength=7.5,
        shape_slat_guidance_rescale=0.5,
        shape_slat_sampling_steps=12,
        shape_slat_rescale_t=3.0,
        tex_slat_guidance_strength=1.0,
        tex_slat_guidance_rescale=0.0,
        tex_slat_sampling_steps=12,
        tex_slat_rescale_t=3.0,
        decimation_target=100000,
        texture_size=1024,
        api_name="/generate_glb",
    )
    glb_path = extract_filepath(glb)
    if not glb_path:
        raise RuntimeError(f"TRELLIS.2 returned unexpected output: {glb}")
    print(f"      TRELLIS.2 PBR GLB ready ({os.path.getsize(glb_path) / 1024:.1f} KB)")
    return glb_path


def run_trellis_community(png_path: Path, hf_token: str | None) -> str:
    print("[2/3] Calling trellis-community/TRELLIS on Cloud GPU...")
    client = Client("trellis-community/TRELLIS", token=hf_token)
    client.predict(api_name="/start_session")
    prep = client.predict(image=handle_file(str(png_path)), api_name="/preprocess_image")
    prep_path = extract_filepath(prep) or str(png_path)
    res = client.predict(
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
    if not glb_path:
        raise RuntimeError(f"trellis-community/TRELLIS returned unexpected output: {res}")
    print(f"      TRELLIS GLB ready ({os.path.getsize(glb_path) / 1024:.1f} KB)")
    return glb_path


def run_hunyuan21(png_path: Path, hf_token: str | None) -> str:
    print("[2/3] Calling tencent/Hunyuan3D-2.1 on Cloud GPU...")
    client = Client("tencent/Hunyuan3D-2.1", token=hf_token)
    res = client.predict(
        image=handle_file(str(png_path)),
        mv_image_front=None,
        mv_image_back=None,
        mv_image_left=None,
        mv_image_right=None,
        steps=20,
        guidance_scale=5.0,
        seed=1234,
        octree_resolution=256,
        check_box_rembg=True,
        num_chunks=8000,
        randomize_seed=False,
        api_name="/generation_all",
    )
    glb_path = None
    if isinstance(res, (list, tuple)) and len(res) >= 2:
        glb_path = extract_filepath(res[1]) or extract_filepath(res[0])
    else:
        glb_path = extract_filepath(res)
    if not glb_path:
        raise RuntimeError(f"Hunyuan3D-2.1 returned unexpected output: {res}")
    print(f"      Hunyuan3D-2.1 GLB ready ({os.path.getsize(glb_path) / 1024:.1f} KB)")
    return glb_path


def generate_3d_pet(species: str, stage: int, skip_rig: bool = False):
    root = Path(__file__).resolve().parent.parent
    src_webp = root / "public" / "pets" / f"{species}-s{stage}.webp"
    out_glb = root / "public" / "pets" / f"{species}-s{stage}.glb"

    if not src_webp.exists():
        print(f"ERROR: Source image not found: {src_webp}", file=sys.stderr)
        sys.exit(1)

    hf_token = load_hf_token(root)

    with tempfile.TemporaryDirectory() as tmpdir:
        png_path = Path(tmpdir) / f"{species}-s{stage}.png"
        im = Image.open(src_webp).convert("RGBA")
        if im.width < 512:
            scale = max(2, 512 // im.width)
            im = im.resize((im.width * scale, im.height * scale), Image.Resampling.LANCZOS)
        im.save(png_path, "PNG")
        print(f"[1/3] Prepared input PNG: {png_path} ({im.size})")

        glb_path = None
        last_err = None
        for runner in (run_trellis2, run_trellis_community, run_hunyuan21):
            try:
                glb_path = runner(png_path, hf_token)
                break
            except Exception as exc:
                last_err = exc
                print(f"      WARN: {runner.__name__} failed ({type(exc).__name__}: {exc})")

        if not glb_path:
            print(f"ERROR: All 3D generation engines failed. Last error: {last_err}", file=sys.stderr)
            sys.exit(1)

        raw_glb = Path(tmpdir) / "textured.glb"
        shutil.copyfile(glb_path, raw_glb)
        out_glb.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(raw_glb, out_glb)
        print(f"      Saved textured 3D GLB -> {out_glb} ({out_glb.stat().st_size / 1024:.1f} KB)")

        if not skip_rig:
            print("[3/3] Calling jasongzy/UniRig (/process_pipeline) with 90s timeout...")
            try:
                unirig = Client("jasongzy/UniRig", token=hf_token)
                job = unirig.submit(
                    input_path=handle_file(str(raw_glb)),
                    output_format="glb",
                    api_name="/process_pipeline",
                )
                rig_res = job.result(timeout=90)
                rigged_path = extract_filepath(rig_res)
                if rigged_path and os.path.getsize(rigged_path) > 1024:
                    shutil.copyfile(rigged_path, out_glb)
                    print(f"      UniRig rigged GLB updated -> {out_glb} ({out_glb.stat().st_size / 1024:.1f} KB)!")
                else:
                    print("      WARN: UniRig returned empty path, keeping textured GLB.")
            except Exception as exc:
                print(f"      WARN: UniRig skipped ({type(exc).__name__}: {exc}), keeping textured GLB.")
        else:
            print("[3/3] Skipped UniRig (--skip-rig).")

        print(f"SUCCESS: Final 3D pet model -> {out_glb} ({out_glb.stat().st_size / 1024:.1f} KB)")


def main():
    parser = argparse.ArgumentParser(description="Generate & auto-rig 3D Cyber Pet GLB models")
    parser.add_argument("--species", required=True, help="Pet species id (e.g. kelinci, naga, macan)")
    parser.add_argument("--stage", type=int, default=1, choices=[1, 2, 3], help="Evolution stage (1..3)")
    parser.add_argument("--skip-rig", action="store_true", help="Skip UniRig step")
    args = parser.parse_args()
    generate_3d_pet(args.species, args.stage, skip_rig=args.skip_rig)


if __name__ == "__main__":
    main()
