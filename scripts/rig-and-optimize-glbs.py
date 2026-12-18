#!/usr/bin/env python3
"""
XindeLabs Cyber Pets — Standardized Anatomical 3D Skeleton Auto-Rigger + Mobile Texture Optimizer
================================================================================================
Injects a real glTF 2.0 Skeleton (THREE.SkinnedMesh + THREE.Bone hierarchy + JOINTS_0 + WEIGHTS_0
+ inverseBindMatrices) into static 3D .glb pet meshes AND compresses embedded RGB textures to
crisp 1024x1024 JPEG (q=88) for ultra-fast mobile WebGL loading.

Zero heavy dependencies (pure Python stdlib + Pillow) — runs identically on macOS & Google Colab!

Usage:
  python3 scripts/rig-and-optimize-glbs.py public/pets
  python3 scripts/rig-and-optimize-glbs.py /content/generated_glbs --out /content/rigged_glbs
"""
import argparse
import io
import json
import math
import re
import struct
from pathlib import Path
from PIL import Image

BIPED_SPECIES = {"tikus", "kelinci", "monyet", "naga", "ayam"}
SERPENT_SPECIES = {"ular"}
WINGED_SPECIES_STAGES = {
    ("naga", 1), ("naga", 2), ("naga", 3),
    ("ayam", 1), ("ayam", 2), ("ayam", 3),
    ("babi", 1), ("babi", 2), ("babi", 3),
    ("kuda", 3),
    ("kelinci", 3),
}
LONG_EAR_SPECIES = {"kelinci", "tikus", "anjing", "kambing", "kerbau", "naga"}


def parse_species_stage(filename: str):
    m = re.match(r"^([a-z]+)-s([123])\.glb$", filename.lower())
    if not m:
        return "naga", 1
    return m.group(1), int(m.group(2))


def build_bone_spec(species: str, stage: int, mn, mx):
    """
    Returns ordered list of dicts:
      { name, parent (index or None), pos: (x, y, z), sigma: (sx, sy, sz), hemi: -1|0|+1 }
    in the mesh's local coordinate system.
    """
    cx = (mn[0] + mx[0]) * 0.5
    cz = (mn[2] + mx[2]) * 0.5
    dx = max(0.05, mx[0] - mn[0])
    dy = max(0.05, mx[1] - mn[1])
    dz = max(0.05, mx[2] - mn[2])
    y0 = mn[1]

    def pt(nx, ny, nz):
        return (cx + nx * dx, y0 + ny * dy, cz + nz * dz)

    has_wings = (species, stage) in WINGED_SPECIES_STAGES
    has_ears = species in LONG_EAR_SPECIES

    if species in SERPENT_SPECIES:
        return [
            {"name": "root",       "parent": None, "pos": pt(0.0, 0.10, 0.0),  "sigma": (dx*0.45, dy*0.18, dz*0.45), "hemi": 0},
            {"name": "coil_base",  "parent": 0,    "pos": pt(0.0, 0.28, 0.0),  "sigma": (dx*0.42, dy*0.18, dz*0.42), "hemi": 0},
            {"name": "body_mid",   "parent": 1,    "pos": pt(0.0, 0.48, 0.02), "sigma": (dx*0.36, dy*0.18, dz*0.36), "hemi": 0},
            {"name": "hood_chest", "parent": 2,    "pos": pt(0.0, 0.68, 0.05), "sigma": (dx*0.38, dy*0.18, dz*0.32), "hemi": 0},
            {"name": "head",       "parent": 3,    "pos": pt(0.0, 0.86, 0.10), "sigma": (dx*0.30, dy*0.16, dz*0.30), "hemi": 0},
        ]

    if species in BIPED_SPECIES:
        bones = [
            {"name": "root",  "parent": None, "pos": pt(0.0, 0.36, 0.0),   "sigma": (dx*0.26, dy*0.16, dz*0.26), "hemi": 0},
            {"name": "spine", "parent": 0,    "pos": pt(0.0, 0.50, 0.0),   "sigma": (dx*0.24, dy*0.15, dz*0.24), "hemi": 0},
            {"name": "chest", "parent": 1,    "pos": pt(0.0, 0.64, 0.02),  "sigma": (dx*0.24, dy*0.15, dz*0.24), "hemi": 0},
            {"name": "head",  "parent": 2,    "pos": pt(0.0, 0.80, 0.04),  "sigma": (dx*0.24, dy*0.16, dz*0.26), "hemi": 0},
        ]
        head_idx = 3
        chest_idx = 2
        if has_ears:
            bones.append({"name": "ear_L", "parent": head_idx, "pos": pt(+0.18, 0.93, 0.0), "sigma": (dx*0.15, dy*0.14, dz*0.18), "hemi": +1})
            bones.append({"name": "ear_R", "parent": head_idx, "pos": pt(-0.18, 0.93, 0.0), "sigma": (dx*0.15, dy*0.14, dz*0.18), "hemi": -1})
        bones.append({"name": "arm_L", "parent": chest_idx, "pos": pt(+0.30, 0.58, 0.02), "sigma": (dx*0.18, dy*0.16, dz*0.20), "hemi": +1})
        bones.append({"name": "arm_R", "parent": chest_idx, "pos": pt(-0.30, 0.58, 0.02), "sigma": (dx*0.18, dy*0.16, dz*0.20), "hemi": -1})
        if has_wings:
            bones.append({"name": "wing_L", "parent": chest_idx, "pos": pt(+0.38, 0.74, -0.14), "sigma": (dx*0.22, dy*0.20, dz*0.20), "hemi": +1})
            bones.append({"name": "wing_R", "parent": chest_idx, "pos": pt(-0.38, 0.74, -0.14), "sigma": (dx*0.22, dy*0.20, dz*0.20), "hemi": -1})
        bones.append({"name": "leg_L", "parent": 0, "pos": pt(+0.15, 0.18, 0.02), "sigma": (dx*0.16, dy*0.20, dz*0.22), "hemi": +1})
        bones.append({"name": "leg_R", "parent": 0, "pos": pt(-0.15, 0.18, 0.02), "sigma": (dx*0.16, dy*0.20, dz*0.22), "hemi": -1})
        bones.append({"name": "tail",  "parent": 0, "pos": pt(0.0, 0.30, -0.34),  "sigma": (dx*0.20, dy*0.18, dz*0.22), "hemi": 0})
        return bones

    # Quadruped archetype (kerbau, macan, kuda, kambing, anjing, babi)
    bones = [
        {"name": "root",  "parent": None, "pos": pt(0.0, 0.48, 0.0),   "sigma": (dx*0.28, dy*0.18, dz*0.22), "hemi": 0},
        {"name": "spine", "parent": 0,    "pos": pt(0.0, 0.56, 0.12),  "sigma": (dx*0.26, dy*0.18, dz*0.20), "hemi": 0},
        {"name": "chest", "parent": 1,    "pos": pt(0.0, 0.62, 0.24),  "sigma": (dx*0.26, dy*0.18, dz*0.20), "hemi": 0},
        {"name": "head",  "parent": 2,    "pos": pt(0.0, 0.78, 0.34),  "sigma": (dx*0.26, dy*0.18, dz*0.22), "hemi": 0},
    ]
    head_idx = 3
    chest_idx = 2
    if has_ears:
        bones.append({"name": "ear_L", "parent": head_idx, "pos": pt(+0.18, 0.90, 0.32), "sigma": (dx*0.16, dy*0.14, dz*0.18), "hemi": +1})
        bones.append({"name": "ear_R", "parent": head_idx, "pos": pt(-0.18, 0.90, 0.32), "sigma": (dx*0.16, dy*0.14, dz*0.18), "hemi": -1})
    bones.append({"name": "front_leg_L", "parent": chest_idx, "pos": pt(+0.18, 0.20, 0.22),  "sigma": (dx*0.17, dy*0.22, dz*0.20), "hemi": +1})
    bones.append({"name": "front_leg_R", "parent": chest_idx, "pos": pt(-0.18, 0.20, 0.22),  "sigma": (dx*0.17, dy*0.22, dz*0.20), "hemi": -1})
    if has_wings:
        bones.append({"name": "wing_L", "parent": chest_idx, "pos": pt(+0.36, 0.76, -0.02), "sigma": (dx*0.22, dy*0.20, dz*0.22), "hemi": +1})
        bones.append({"name": "wing_R", "parent": chest_idx, "pos": pt(-0.36, 0.76, -0.02), "sigma": (dx*0.22, dy*0.20, dz*0.22), "hemi": -1})
    bones.append({"name": "back_leg_L", "parent": 0, "pos": pt(+0.18, 0.20, -0.24), "sigma": (dx*0.17, dy*0.22, dz*0.20), "hemi": +1})
    bones.append({"name": "back_leg_R", "parent": 0, "pos": pt(-0.18, 0.20, -0.24), "sigma": (dx*0.17, dy*0.22, dz*0.20), "hemi": -1})
    bones.append({"name": "tail",       "parent": 0, "pos": pt(0.0, 0.44, -0.40),   "sigma": (dx*0.18, dy*0.18, dz*0.20), "hemi": 0})
    return bones


def compute_skin_buffers(positions, bones, cx):
    """
    Computes glTF 2.0 JOINTS_0 (uint8x4) and WEIGHTS_0 (float32x4) buffers using smooth
    anisotropic Gaussian falloff with hemisphere isolation so left/right limbs deform cleanly.
    """
    n_verts = len(positions)
    joints_buf = bytearray(n_verts * 4)
    weights_buf = bytearray(n_verts * 16)

    # Pre-unpack bone parameters for tight inner loop speed
    b_params = [
        (
            i,
            b["pos"][0], b["pos"][1], b["pos"][2],
            1.0 / max(1e-5, b["sigma"][0]),
            1.0 / max(1e-5, b["sigma"][1]),
            1.0 / max(1e-5, b["sigma"][2]),
            b["hemi"],
        )
        for i, b in enumerate(bones)
    ]

    pack_w = struct.Struct("<4f").pack_into
    for vi, (vx, vy, vz) in enumerate(positions):
        dx_c = vx - cx
        scores = []
        for bi, bx, by, bz, isx, isy, isz, hemi in b_params:
            ex = (vx - bx) * isx
            ey = (vy - by) * isy
            ez = (vz - bz) * isz
            d2 = ex * ex + ey * ey + ez * ez
            # Penalize cross-hemisphere bleeding (e.g. leg_L pulling right-side vertices)
            if hemi != 0 and (dx_c * hemi) < -0.02:
                d2 += 9.0
            w = math.exp(-0.5 * min(d2, 40.0))
            scores.append((w, bi))

        # Top 4 bone influences
        scores.sort(reverse=True)
        top4 = scores[:4]
        while len(top4) < 4:
            top4.append((0.0, 0))
        w_sum = top4[0][0] + top4[1][0] + top4[2][0] + top4[3][0]
        if w_sum <= 1e-12:
            j0, j1, j2, j3 = 0, 0, 0, 0
            w0, w1, w2, w3 = 1.0, 0.0, 0.0, 0.0
        else:
            inv = 1.0 / w_sum
            w0, j0 = top4[0][0] * inv, top4[0][1]
            w1, j1 = top4[1][0] * inv, top4[1][1]
            w2, j2 = top4[2][0] * inv, top4[2][1]
            w3, j3 = top4[3][0] * inv, top4[3][1]

        j_off = vi * 4
        joints_buf[j_off] = j0
        joints_buf[j_off + 1] = j1
        joints_buf[j_off + 2] = j2
        joints_buf[j_off + 3] = j3
        pack_w(weights_buf, vi * 16, w0, w1, w2, w3)

    return bytes(joints_buf), bytes(weights_buf)


def rig_and_optimize_glb(src: Path, dst: Path, max_dim=1024, jpeg_quality=88):
    data = src.read_bytes()
    orig_size = len(data)
    magic, ver, length = struct.unpack("<4sII", data[:12])
    if magic != b"glTF" or ver != 2:
        raise ValueError(f"Not a valid glTF 2.0 binary: {src}")

    jlen, jtype = struct.unpack("<II", data[12:20])
    if jtype != 0x4E4F534A:
        raise ValueError(f"Invalid JSON chunk in {src}")
    gltf = json.loads(data[20 : 20 + jlen].decode("utf-8"))

    boff = 20 + jlen
    blen, btype = struct.unpack("<II", data[boff : boff + 8])
    if btype != 0x004E4942:
        raise ValueError(f"Invalid BIN chunk in {src}")
    bin_data = data[boff + 8 : boff + 8 + blen]

    species, stage = parse_species_stage(src.name)

    # Already rigged? Skip re-injecting skeleton, just optimize textures if needed
    already_rigged = bool(gltf.get("skins"))

    # 1. Extract all existing bufferViews (compressing embedded RGB images to crisp JPEG!)
    img_bv_map = {}
    for idx, img in enumerate(gltf.get("images", [])):
        if "bufferView" in img:
            img_bv_map[img["bufferView"]] = idx

    new_bin = bytearray()
    for bv_idx, bv in enumerate(gltf.get("bufferViews", [])):
        off = bv.get("byteOffset", 0)
        ln = bv["byteLength"]
        chunk = bin_data[off : off + ln]

        if bv_idx in img_bv_map:
            im = Image.open(io.BytesIO(chunk))
            if im.width > max_dim or im.height > max_dim:
                im = im.resize((min(im.width, max_dim), min(im.height, max_dim)), Image.Resampling.LANCZOS)
            buf = io.BytesIO()
            if im.mode in ("RGB", "L"):
                im.convert("RGB").save(buf, format="JPEG", quality=jpeg_quality, optimize=True)
                gltf["images"][img_bv_map[bv_idx]]["mimeType"] = "image/jpeg"
            else:
                im.save(buf, format="PNG", optimize=True)
                gltf["images"][img_bv_map[bv_idx]]["mimeType"] = "image/png"
            cand = buf.getvalue()
            if len(cand) < len(chunk):
                chunk = cand

        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        bv["byteOffset"] = len(new_bin)
        bv["byteLength"] = len(chunk)
        new_bin.extend(chunk)

    bone_count = 0
    if not already_rigged and gltf.get("meshes"):
        # Compute overall local bounding box across all primitives of mesh 0
        mesh0 = gltf["meshes"][0]
        all_mins = [float("inf")] * 3
        all_maxs = [float("-inf")] * 3
        prim_positions = []

        for prim in mesh0.get("primitives", []):
            pos_acc_idx = prim.get("attributes", {}).get("POSITION")
            if pos_acc_idx is None:
                prim_positions.append(None)
                continue
            acc = gltf["accessors"][pos_acc_idx]
            bv = gltf["bufferViews"][acc["bufferView"]]
            stride = bv.get("byteStride", 12)
            base_off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
            cnt = acc["count"]
            verts = []
            for i in range(cnt):
                x, y, z = struct.unpack_from("<3f", new_bin, base_off + i * stride)
                verts.append((x, y, z))
                if x < all_mins[0]: all_mins[0] = x
                if y < all_mins[1]: all_mins[1] = y
                if z < all_mins[2]: all_mins[2] = z
                if x > all_maxs[0]: all_maxs[0] = x
                if y > all_maxs[1]: all_maxs[1] = y
                if z > all_maxs[2]: all_maxs[2] = z
            prim_positions.append(verts)

        if all_mins[0] < float("inf"):
            bones = build_bone_spec(species, stage, all_mins, all_maxs)
            bone_count = len(bones)
            cx = (all_mins[0] + all_maxs[0]) * 0.5

            # Append JOINTS_0 & WEIGHTS_0 accessors for every primitive
            for prim, verts in zip(mesh0.get("primitives", []), prim_positions):
                if not verts:
                    continue
                j_bytes, w_bytes = compute_skin_buffers(verts, bones, cx)

                while len(new_bin) % 4 != 0:
                    new_bin.append(0)
                j_bv_idx = len(gltf["bufferViews"])
                gltf["bufferViews"].append({
                    "buffer": 0,
                    "byteOffset": len(new_bin),
                    "byteLength": len(j_bytes),
                    "target": 34962,
                })
                new_bin.extend(j_bytes)
                j_acc_idx = len(gltf["accessors"])
                gltf["accessors"].append({
                    "bufferView": j_bv_idx,
                    "componentType": 5121,  # UNSIGNED_BYTE
                    "count": len(verts),
                    "type": "VEC4",
                })

                while len(new_bin) % 4 != 0:
                    new_bin.append(0)
                w_bv_idx = len(gltf["bufferViews"])
                gltf["bufferViews"].append({
                    "buffer": 0,
                    "byteOffset": len(new_bin),
                    "byteLength": len(w_bytes),
                    "target": 34962,
                })
                new_bin.extend(w_bytes)
                w_acc_idx = len(gltf["accessors"])
                gltf["accessors"].append({
                    "bufferView": w_bv_idx,
                    "componentType": 5126,  # FLOAT
                    "count": len(verts),
                    "type": "VEC4",
                })

                prim["attributes"]["JOINTS_0"] = j_acc_idx
                prim["attributes"]["WEIGHTS_0"] = w_acc_idx

            # Build Inverse Bind Matrices (column-major 4x4 translation -boneWorldPos)
            ibm_bytes = bytearray()
            for b in bones:
                wx, wy, wz = b["pos"]
                ibm_bytes.extend(struct.pack(
                    "<16f",
                    1.0, 0.0, 0.0, 0.0,
                    0.0, 1.0, 0.0, 0.0,
                    0.0, 0.0, 1.0, 0.0,
                    -wx, -wy, -wz, 1.0,
                ))
            while len(new_bin) % 4 != 0:
                new_bin.append(0)
            ibm_bv_idx = len(gltf["bufferViews"])
            gltf["bufferViews"].append({
                "buffer": 0,
                "byteOffset": len(new_bin),
                "byteLength": len(ibm_bytes),
            })
            new_bin.extend(ibm_bytes)
            ibm_acc_idx = len(gltf["accessors"])
            gltf["accessors"].append({
                "bufferView": ibm_bv_idx,
                "componentType": 5126,
                "count": len(bones),
                "type": "MAT4",
            })

            # Create glTF bone nodes with local translations relative to parent
            nodes = gltf.setdefault("nodes", [])
            base_node_idx = len(nodes)
            joint_node_indices = [base_node_idx + i for i in range(len(bones))]

            for i, b in enumerate(bones):
                px, py, pz = b["pos"]
                if b["parent"] is not None:
                    ppos = bones[b["parent"]]["pos"]
                    tx, ty, tz = px - ppos[0], py - ppos[1], pz - ppos[2]
                else:
                    tx, ty, tz = px, py, pz
                node_obj = {
                    "name": b["name"],
                    "translation": [round(tx, 5), round(ty, 5), round(tz, 5)],
                }
                children = [base_node_idx + ci for ci, cb in enumerate(bones) if cb["parent"] == i]
                if children:
                    node_obj["children"] = children
                nodes.append(node_obj)

            # Attach skin 0 to the mesh node & add root bone to the same parent / scene root
            skin_idx = len(gltf.get("skins", []))
            gltf.setdefault("skins", []).append({
                "name": f"CyberPetRig_{species}_s{stage}",
                "inverseBindMatrices": ibm_acc_idx,
                "joints": joint_node_indices,
                "skeleton": joint_node_indices[0],
            })

            mesh_node_idx = None
            for ni, n in enumerate(nodes):
                if n.get("mesh") == 0:
                    mesh_node_idx = ni
                    n["skin"] = skin_idx
                    break

            # Add root bone node to the parent of mesh_node_idx (or scene root)
            attached_to_parent = False
            if mesh_node_idx is not None:
                for n in nodes:
                    if mesh_node_idx in n.get("children", []):
                        n["children"].append(joint_node_indices[0])
                        attached_to_parent = True
                        break
            if not attached_to_parent:
                scenes = gltf.setdefault("scenes", [{"nodes": []}])
                scene0 = scenes[gltf.get("scene", 0)]
                scene0.setdefault("nodes", []).append(joint_node_indices[0])

    while len(new_bin) % 4 != 0:
        new_bin.append(0)

    gltf["buffers"][0]["byteLength"] = len(new_bin)
    jbytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(jbytes) % 4 != 0:
        jbytes += b" "

    total_len = 12 + 8 + len(jbytes) + 8 + len(new_bin)
    out = struct.pack("<4sII", b"glTF", 2, total_len)
    out += struct.pack("<II", len(jbytes), 0x4E4F534A) + jbytes
    out += struct.pack("<II", len(new_bin), 0x004E4942) + bytes(new_bin)

    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_bytes(out)
    return orig_size, len(out), bone_count or len(gltf.get("skins", [{}])[0].get("joints", []))


def main():
    parser = argparse.ArgumentParser(description="Auto-rig & optimize XindeLabs Cyber Pet .glb files")
    parser.add_argument("src_dir", type=Path, help="Directory containing .glb files")
    parser.add_argument("--out", type=Path, default=None, help="Output directory (defaults to in-place)")
    parser.add_argument("--max-dim", type=int, default=1024, help="Max embedded texture dimension")
    parser.add_argument("--quality", type=int, default=88, help="JPEG quality for RGB textures")
    args = parser.parse_args()

    out_dir = args.out or args.src_dir
    glbs = sorted(args.src_dir.glob("*.glb"))
    if not glbs:
        print(f"No .glb files found in {args.src_dir}")
        return

    tot_before = tot_after = 0
    for p in glbs:
        dst = out_dir / p.name
        b, a, bones = rig_and_optimize_glb(p, dst, max_dim=args.max_dim, jpeg_quality=args.quality)
        tot_before += b
        tot_after += a
        print(f"  [RIG OK] {p.name:16s} | bones={bones:2d} | {b/1024:6.0f} KB -> {a/1024:6.0f} KB")

    print(f"SELESAI! {len(glbs)} model rigged & optimized ({tot_before/1024/1024:.1f} MB -> {tot_after/1024/1024:.1f} MB)")


if __name__ == "__main__":
    main()
