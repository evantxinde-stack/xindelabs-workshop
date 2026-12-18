#!/usr/bin/env python3
"""
Slices the 3 Dual-View Rigging Model Sheets (Stage 1, Stage 2, Stage 3; 1024x768 4x3 grid)
into:
  - 36 clean FRONT views  -> scripts/rig-refs/{shio}-s{1|2|3}-front.png (512x512)
  - 36 clean 3/4 views    -> scripts/rig-refs/{shio}-s{1|2|3}-side.png  (512x512)
  - 36 crisp 2D WebP cards -> public/pets/{shio}-s{1|2|3}.webp (3/4 view, 512x512)
"""
from pathlib import Path
from PIL import Image

SHEETS = {
    1: Path("/Users/evantvant/.gemini/antigravity/brain/2c1ad4a3-0c33-40fb-932f-8e6162a2c978/.user_uploaded/media_1797525573883_122101c7.jpg"),
    2: Path("/Users/evantvant/.gemini/antigravity/brain/2c1ad4a3-0c33-40fb-932f-8e6162a2c978/.user_uploaded/media_1797525573879_34574f6d.jpg"),
    3: Path("/Users/evantvant/.gemini/antigravity/brain/2c1ad4a3-0c33-40fb-932f-8e6162a2c978/.user_uploaded/media_1797525573875_6331de6a.jpg"),
}

GRID_SHIOS = [
    ["tikus", "kerbau", "macan", "kelinci"],
    ["naga", "ular", "kuda", "kambing"],
    ["monyet", "ayam", "anjing", "babi"],
]

# Exact inner card coordinates (excluding outer neon borders & bottom FRONT / 3/4 text)
COLS = [(46, 256), (286, 496), (526, 736), (766, 976)]
ROWS = [(128, 270), (343, 486), (560, 702)]

REF_DIR = Path("scripts/rig-refs")
PUB_DIR = Path("public/pets")
REF_DIR.mkdir(parents=True, exist_ok=True)
PUB_DIR.mkdir(parents=True, exist_ok=True)


def pad_to_square(crop: Image.Image, target: int = 512) -> Image.Image:
    # Sample top-center dark background pixel (avoids any corner neon frame glow)
    w, h = crop.size
    samples = [crop.getpixel((x, 3)) for x in range(max(4, w // 4), min(w - 4, 3 * w // 4), 4)]
    bg_px = tuple(sorted(c)[len(c) // 2] for c in zip(*samples)) if samples else (8, 26, 22)
    bg = Image.new("RGB", (target, target), bg_px)
    margin = int(target * 0.06)
    avail = target - margin * 2
    scale = min(avail / w, avail / h)
    nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    bg.paste(resized, ((target - nw) // 2, (target - nh) // 2))
    return bg


def main():
    count_refs = 0
    count_webp = 0
    for stage, sheet_path in SHEETS.items():
        if not sheet_path.exists():
            raise FileNotFoundError(f"Missing sheet: {sheet_path}")
        im = Image.open(sheet_path).convert("RGB")
        for r_idx, (y0, y1) in enumerate(ROWS):
            for c_idx, (x0, x1) in enumerate(COLS):
                shio = GRID_SHIOS[r_idx][c_idx]
                mid_x = (x0 + x1) // 2
                # Front view (left half) & 3/4 view (right half), trimming outer green frame brackets cleanly
                front_crop = im.crop((x0 + 10, y0 + 2, mid_x - 1, y1))
                side_crop = im.crop((mid_x + 1, y0 + 2, x1 - 10, y1))

                front_sq = pad_to_square(front_crop, 512)
                side_sq = pad_to_square(side_crop, 512)

                front_sq.save(REF_DIR / f"{shio}-s{stage}-front.png", optimize=True)
                side_sq.save(REF_DIR / f"{shio}-s{stage}-side.png", optimize=True)
                count_refs += 2

                # Update crisp 2D preview WebP using the dynamic 3/4 pose!
                side_sq.save(PUB_DIR / f"{shio}-s{stage}.webp", format="WEBP", quality=90, method=6)
                count_webp += 1

    print(f"Done! Generated {count_refs} dual-view ref PNGs in {REF_DIR} and {count_webp} WebP sprites in {PUB_DIR}.")


if __name__ == "__main__":
    main()
