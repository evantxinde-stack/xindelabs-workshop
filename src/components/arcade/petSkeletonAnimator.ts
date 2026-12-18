import * as THREE from "three";

export type BoneEntry = {
  bone: THREE.Bone;
  rest: THREE.Euler;
};

export type PetRig = {
  hasBones: boolean;
  archetype: "biped" | "quadruped" | "serpent";
  bones: Record<string, BoneEntry>;
};

/**
 * Discovers standardized anatomical bones embedded in rigged Cyber Pet .glb files
 * (root, spine, chest, head, ear_L/R, arm_L/R, leg_L/R, front_leg_L/R, back_leg_L/R,
 * wing_L/R, tail, coil_base, body_mid, hood_chest).
 */
export function extractPetRig(model: THREE.Object3D): PetRig {
  const bones: Record<string, BoneEntry> = {};
  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      const b = obj as THREE.Bone;
      const key = b.name.trim();
      if (key && !bones[key]) {
        bones[key] = { bone: b, rest: b.rotation.clone() };
      }
    }
  });

  const keys = Object.keys(bones);
  const archetype: PetRig["archetype"] = bones.coil_base
    ? "serpent"
    : bones.front_leg_L || bones.back_leg_L
      ? "quadruped"
      : "biped";

  return {
    hasBones: keys.length >= 3,
    archetype,
    bones,
  };
}

/**
 * Converts noisy AI-baked .glb textures into 100% SOLID, ZERO-SPECKLE, clean-edged
 * mecha / vinyl-toy color regions:
 * 1) Classifies every texel into 4 clean Bio-Mech materials (Pearl White Armor, Titanium Gray,
 *    Obsidian Gunmetal Joints, Cyber Emerald Glow)
 * 2) Runs 3 passes of 5x5 Majority-Vote (Mode) Denoising on the class map to completely erase
 *    all edge speckles, watercolor blotches, and marbled fringes!
 * 3) Renders pure solid flat colors with a crisp 1px anti-aliased edge + selective neon emissive.
 */
function buildPolishedPetMaps(srcMap: THREE.Texture, maxAnisotropy: number): {
  albedoMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} | null {
  if (typeof document === "undefined") return null;
  const img = srcMap.image as HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined;
  if (!img) return null;

  const srcW = (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width || 0;
  const srcH = (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height || 0;
  if (!srcW || !srcH) return null;
  const w = Math.min(512, srcW);
  const h = Math.min(512, srcH);

  const makeCanvas = () => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };

  const albedoCanvas = makeCanvas();
  const aCtx = albedoCanvas.getContext("2d", { willReadFrequently: true });
  if (!aCtx) return null;
  aCtx.drawImage(img as CanvasImageSource, 0, 0, w, h);

  const srcData = aCtx.getImageData(0, 0, w, h);
  const px = srcData.data;
  const total = w * h;

  // Step 1: Segment every pixel into 4 clean solid Bio-Mech classes
  // 0 = Solid Pearl-White Armor, 1 = Solid Titanium Silver, 2 = Solid Obsidian Gunmetal, 3 = Solid Cyber Emerald
  let cls = new Uint8Array(total);
  let nxt = new Uint8Array(total);

  for (let p = 0; p < total; p++) {
    const i = p * 4;
    const r = px[i];
    const g = px[i + 1];
    const b = px[i + 2];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    const greenExcess = g - Math.max(r, b);

    if (greenExcess > 16 && g > 76 && sat > 0.2) {
      cls[p] = 3; // Solid Cyber Emerald
    } else if (lum >= 0.5) {
      cls[p] = 0; // Solid Pearl-White Armor
    } else if (lum >= 0.31) {
      cls[p] = 1; // Solid Titanium Silver-Gray
    } else {
      cls[p] = 2; // Solid Obsidian Gunmetal Joints / Eye Mask
    }
  }

  // Step 2: 3-pass 5x5 Majority-Vote (Mode) Filter -> ERASES 100% of speckled edges & blotches!
  const counts = new Int32Array(4);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      const yMin = Math.max(0, y - 2);
      const yMax = Math.min(h - 1, y + 2);
      for (let x = 0; x < w; x++) {
        const xMin = Math.max(0, x - 2);
        const xMax = Math.min(w - 1, x + 2);
        counts[0] = 0;
        counts[1] = 0;
        counts[2] = 0;
        counts[3] = 0;
        for (let ny = yMin; ny <= yMax; ny++) {
          const row = ny * w;
          for (let nx = xMin; nx <= xMax; nx++) {
            counts[cls[row + nx]]++;
          }
        }
        // Slight weight boost to dark joints (class 2) and emerald eyes (class 3) so thin crisp lines stay intact
        counts[2] = Math.round(counts[2] * 1.15);
        counts[3] = Math.round(counts[3] * 1.12);
        let best = cls[y * w + x];
        let bestCount = counts[best];
        for (let c = 0; c < 4; c++) {
          if (counts[c] > bestCount) {
            bestCount = counts[c];
            best = c;
          }
        }
        nxt[y * w + x] = best;
      }
    }
    const tmp = cls;
    cls = nxt;
    nxt = tmp;
  }

  // Pure SOLID curated Bio-Mech palette (ZERO watercolor smudges!)
  const PALETTE: Array<[number, number, number]> = [
    [238, 243, 247], // 0: Solid Pearl-White Armor (#EEF3F7)
    [138, 152, 166], // 1: Solid Titanium Silver (#8A98A6)
    [28, 36, 46],    // 2: Solid Obsidian Gunmetal (#1C242E)
    [12, 232, 128],  // 3: Solid Cyber Emerald (#0CE880)
  ];

  // Step 3: Render pure solid colors with ultra-clean 1px edge anti-aliasing + selective neon emissive
  const rawA = new Uint8ClampedArray(total * 4);
  const emCanvas = makeCanvas();
  const emCtx = emCanvas.getContext("2d")!;
  const emImg = emCtx.createImageData(w, h);
  const outE = emImg.data;

  for (let p = 0; p < total; p++) {
    const c = cls[p];
    const [pr, pg, pb] = PALETTE[c];
    const i = p * 4;
    // 94% pure solid palette + 6% subtle original luminance cue (completely solid, zero blotches!)
    rawA[i] = Math.round(pr * 0.94 + px[i] * 0.06);
    rawA[i + 1] = Math.round(pg * 0.94 + px[i + 1] * 0.06);
    rawA[i + 2] = Math.round(pb * 0.94 + px[i + 2] * 0.06);
    rawA[i + 3] = 255;

    if (c === 3) {
      outE[i] = 8;
      outE[i + 1] = 215;
      outE[i + 2] = 115;
      outE[i + 3] = 255;
    } else {
      outE[i] = outE[i + 1] = outE[i + 2] = 0;
      outE[i + 3] = 255;
    }
  }

  // Tiny 1px edge anti-aliasing ONLY on pixels adjacent to a different class (smooth crisp borders, zero jagged aliasing!)
  const outA = srcData.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const c = cls[p];
      const i = p * 4;
      const isEdge =
        (x > 0 && cls[p - 1] !== c) ||
        (x < w - 1 && cls[p + 1] !== c) ||
        (y > 0 && cls[p - w] !== c) ||
        (y < h - 1 && cls[p + w] !== c);
      if (!isEdge) {
        outA[i] = rawA[i];
        outA[i + 1] = rawA[i + 1];
        outA[i + 2] = rawA[i + 2];
        outA[i + 3] = 255;
      } else {
        let sr = rawA[i] * 2;
        let sg = rawA[i + 1] * 2;
        let sb = rawA[i + 2] * 2;
        let sw = 2;
        const nbs = [
          x > 0 ? p - 1 : -1,
          x < w - 1 ? p + 1 : -1,
          y > 0 ? p - w : -1,
          y < h - 1 ? p + w : -1,
        ];
        for (const nb of nbs) {
          if (nb < 0) continue;
          const j = nb * 4;
          sr += rawA[j];
          sg += rawA[j + 1];
          sb += rawA[j + 2];
          sw += 1;
        }
        outA[i] = Math.round(sr / sw);
        outA[i + 1] = Math.round(sg / sw);
        outA[i + 2] = Math.round(sb / sw);
        outA[i + 3] = 255;
      }
    }
  }

  aCtx.putImageData(srcData, 0, 0);
  emCtx.putImageData(emImg, 0, 0);

  const setupTex = (canvas: HTMLCanvasElement) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = srcMap.flipY;
    tex.wrapS = srcMap.wrapS;
    tex.wrapT = srcMap.wrapT;
    tex.repeat.copy(srcMap.repeat);
    tex.offset.copy(srcMap.offset);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.needsUpdate = true;
    return tex;
  };

  return {
    albedoMap: setupTex(albedoCanvas),
    emissiveMap: setupTex(emCanvas),
  };
}

/**
 * Upgrades Hunyuan3D-2 models into clean, SOLID matte-satin vinyl/mecha figures
 * (NO wet clearcoat slime, NO bumpy alien specular noise — smooth solid colors + glowing emerald cores!).
 */
export function enhancePetPBRMaterials(model: THREE.Object3D, maxAnisotropy = 4) {
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const isArray = Array.isArray(mesh.material);
    const mats: THREE.Material[] = isArray ? (mesh.material as THREE.Material[]) : [mesh.material as THREE.Material];

    const upgraded = mats.map((rawMat: THREE.Material) => {
      const mat = rawMat as THREE.MeshStandardMaterial;
      if (!mat.isMeshStandardMaterial) return rawMat;

      const polished = mat.map ? buildPolishedPetMaps(mat.map, maxAnisotropy) : null;
      const cleanMat = new THREE.MeshStandardMaterial({
        name: mat.name,
        color: new THREE.Color(0xffffff),
        map: polished ? polished.albedoMap : mat.map,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: polished ? polished.emissiveMap : null,
        emissiveIntensity: polished ? 0.95 : 0,
        // Clean matte-satin vinyl/mecha finish — NO wet slimy reflections!
        roughness: 0.74,
        metalness: 0.06,
        envMapIntensity: 0.32,
        side: mat.side,
      });

      mat.dispose();
      return cleanMat;
    });

    mesh.material = isArray ? upgraded : upgraded[0];
  });
}

function setBoneRot(
  rig: PetRig,
  name: string,
  dx: number,
  dy: number,
  dz: number,
) {
  const entry = rig.bones[name];
  if (!entry) return;
  entry.bone.rotation.set(entry.rest.x + dx, entry.rest.y + dy, entry.rest.z + dz);
}

/**
 * Returns live delta Euler rotation (relative to bind rest pose) for a bone,
 * used to lock 3D accessories (Crown/Visor/Headphones -> head, Hoodie/Jetpack -> chest)
 * without any scale distortion!
 */
export function getBoneDeltaRot(rig: PetRig, name: string): { x: number; y: number; z: number } {
  const entry = rig.bones[name];
  if (!entry) return { x: 0, y: 0, z: 0 };
  return {
    x: entry.bone.rotation.x - entry.rest.x,
    y: entry.bone.rotation.y - entry.rest.y,
    z: entry.bone.rotation.z - entry.rest.z,
  };
}

/**
 * Drives expressive, alive 60fps skeletal animation on the Dashboard 3D Pet Stage
 * (breathing spine/chest, curious head look-around, independent twitching ears,
 * wagging tail, flapping wings, waving arms & joyful tap dance!).
 */
export function animatePetRigIdle(rig: PetRig, t: number, isExcited: boolean) {
  if (!rig.hasBones) return;

  const amp = isExcited ? 2.2 : 1.0;
  const spd = isExcited ? 11.5 : 2.6;

  if (rig.archetype === "serpent") {
    setBoneRot(rig, "coil_base", 0, Math.sin(t * spd * 0.9) * 0.14 * amp, Math.cos(t * spd * 0.9) * 0.06 * amp);
    setBoneRot(rig, "body_mid", Math.sin(t * spd) * 0.06, Math.sin(t * spd * 0.9 - 0.8) * 0.2 * amp, Math.sin(t * spd * 0.9) * 0.1 * amp);
    setBoneRot(rig, "hood_chest", Math.sin(t * spd * 1.1) * 0.08 * amp, Math.sin(t * spd * 0.9 - 1.5) * 0.22 * amp, Math.cos(t * spd * 0.8) * 0.08);
    setBoneRot(rig, "head", Math.sin(t * spd * 1.2) * 0.1 * amp, Math.sin(t * (isExcited ? 9 : 1.7)) * 0.24 * amp, Math.sin(t * 2.1) * 0.06);
    return;
  }

  // Spine & Chest breathing
  const breath = Math.sin(t * 2.6);
  setBoneRot(rig, "spine", breath * 0.045 * amp, Math.sin(t * 1.4) * 0.05 * amp, Math.sin(t * 1.6) * 0.03 * amp);
  setBoneRot(rig, "chest", breath * 0.05 * amp, Math.sin(t * (isExcited ? 8 : 1.3)) * 0.07 * amp, 0);

  // Expressive head gaze + curious tilt
  setBoneRot(
    rig,
    "head",
    Math.sin(t * (isExcited ? 12 : 2.1)) * (isExcited ? 0.14 : 0.06),
    Math.sin(t * (isExcited ? 8.5 : 1.25)) * (isExcited ? 0.24 : 0.18),
    Math.sin(t * 1.9) * (isExcited ? 0.12 : 0.055),
  );

  // Independent adorable ear twitches
  setBoneRot(rig, "ear_L", Math.sin(t * spd * 1.3) * 0.12 * amp, 0, Math.sin(t * spd * 1.6) * 0.16 * amp);
  setBoneRot(rig, "ear_R", Math.cos(t * spd * 1.2) * 0.12 * amp, 0, -Math.sin(t * spd * 1.6 + 0.6) * 0.16 * amp);

  // Majestic wing flap (slow in idle, rapid flap when tapped!)
  const wingFlap = Math.sin(t * (isExcited ? 16 : 3.2)) * (isExcited ? 0.42 : 0.16);
  setBoneRot(rig, "wing_L", 0, -wingFlap * 0.45, wingFlap);
  setBoneRot(rig, "wing_R", 0, wingFlap * 0.45, -wingFlap);

  // Tail wagging
  setBoneRot(rig, "tail", Math.sin(t * 3) * 0.06, Math.sin(t * (isExcited ? 16 : 4.6)) * (isExcited ? 0.42 : 0.22), 0);

  if (rig.archetype === "biped") {
    if (isExcited) {
      // Joyful waving arms & jumping kicks!
      setBoneRot(rig, "arm_L", -0.55 + Math.sin(t * 15) * 0.38, 0, 0.35 + Math.sin(t * 15) * 0.25);
      setBoneRot(rig, "arm_R", -0.55 - Math.sin(t * 15) * 0.38, 0, -0.35 - Math.sin(t * 15) * 0.25);
      setBoneRot(rig, "leg_L", Math.sin(t * 13) * 0.28, 0, 0);
      setBoneRot(rig, "leg_R", -Math.sin(t * 13) * 0.28, 0, 0);
    } else {
      setBoneRot(rig, "arm_L", Math.sin(t * 2.6) * 0.12, 0, 0.08 + Math.sin(t * 2.2) * 0.06);
      setBoneRot(rig, "arm_R", -Math.sin(t * 2.6) * 0.12, 0, -0.08 - Math.sin(t * 2.2) * 0.06);
      setBoneRot(rig, "leg_L", Math.sin(t * 2.4) * 0.04, 0, 0);
      setBoneRot(rig, "leg_R", -Math.sin(t * 2.4) * 0.04, 0, 0);
    }
  } else {
    // Quadruped subtle stance shift or excited paw prance
    const legAmp = isExcited ? 0.32 : 0.045;
    const legSpd = isExcited ? 13 : 2.5;
    setBoneRot(rig, "front_leg_L", Math.sin(t * legSpd) * legAmp, 0, 0);
    setBoneRot(rig, "front_leg_R", -Math.sin(t * legSpd) * legAmp, 0, 0);
    setBoneRot(rig, "back_leg_L", -Math.sin(t * legSpd) * legAmp * 0.7, 0, 0);
    setBoneRot(rig, "back_leg_R", Math.sin(t * legSpd) * legAmp * 0.7, 0, 0);
  }
}

/**
 * Drives real high-energy 60fps skeletal RUNNING, JUMPING, and SLIDING inside Cyber Dash 3D!
 * - Biped: alternating leg stride + counter-pumping arms + wing flaps
 * - Quadruped: 4-legged gallop cycle + flexing spine
 * - Serpent: high-speed S-curve slither wave
 */
export function animatePetRigRun(
  rig: PetRig,
  runPhase: number,
  elapsed: number,
  state: { isJumping: boolean; isSliding: boolean },
) {
  if (!rig.hasBones) return;

  if (rig.archetype === "serpent") {
    const amp = state.isJumping ? 0.18 : 0.34;
    setBoneRot(rig, "coil_base", 0, Math.sin(runPhase) * amp, Math.cos(runPhase) * 0.12);
    setBoneRot(rig, "body_mid", state.isSliding ? 0.28 : -0.1, Math.sin(runPhase - 1.1) * amp * 1.15, Math.cos(runPhase - 1.1) * 0.14);
    setBoneRot(rig, "hood_chest", state.isSliding ? 0.35 : -0.12, Math.sin(runPhase - 2.1) * amp, 0);
    setBoneRot(rig, "head", state.isJumping ? -0.22 : 0.08, Math.sin(runPhase - 2.8) * 0.2, 0);
    return;
  }

  if (state.isSliding) {
    setBoneRot(rig, "spine", -0.35, 0, 0);
    setBoneRot(rig, "chest", -0.25, 0, 0);
    setBoneRot(rig, "head", 0.32, 0, 0);
    setBoneRot(rig, "arm_L", 0.55, 0, 0.35);
    setBoneRot(rig, "arm_R", 0.55, 0, -0.35);
    setBoneRot(rig, "leg_L", -0.65, 0, 0);
    setBoneRot(rig, "leg_R", -0.45, 0, 0);
    setBoneRot(rig, "front_leg_L", -0.55, 0, 0);
    setBoneRot(rig, "front_leg_R", -0.55, 0, 0);
    setBoneRot(rig, "back_leg_L", 0.55, 0, 0);
    setBoneRot(rig, "back_leg_R", 0.55, 0, 0);
    setBoneRot(rig, "wing_L", 0, 0.25, -0.25);
    setBoneRot(rig, "wing_R", 0, -0.25, 0.25);
    return;
  }

  if (state.isJumping) {
    const flap = Math.sin(elapsed * 24) * 0.55;
    setBoneRot(rig, "spine", 0.18, 0, 0);
    setBoneRot(rig, "chest", 0.12, 0, 0);
    setBoneRot(rig, "head", -0.18, 0, 0);
    setBoneRot(rig, "ear_L", -0.32, 0, 0.12);
    setBoneRot(rig, "ear_R", -0.32, 0, -0.12);
    setBoneRot(rig, "arm_L", -0.75, 0, 0.45);
    setBoneRot(rig, "arm_R", -0.75, 0, -0.45);
    setBoneRot(rig, "leg_L", 0.52, 0, 0);
    setBoneRot(rig, "leg_R", -0.35, 0, 0);
    setBoneRot(rig, "front_leg_L", -0.65, 0, 0);
    setBoneRot(rig, "front_leg_R", -0.55, 0, 0);
    setBoneRot(rig, "back_leg_L", 0.65, 0, 0);
    setBoneRot(rig, "back_leg_R", 0.55, 0, 0);
    setBoneRot(rig, "wing_L", 0, -flap * 0.4, flap);
    setBoneRot(rig, "wing_R", 0, flap * 0.4, -flap);
    setBoneRot(rig, "tail", -0.28, Math.sin(elapsed * 16) * 0.2, 0);
    return;
  }

  // ACTIVE HIGH-SPEED RUNNING!
  const s = Math.sin(runPhase);
  const c = Math.cos(runPhase);

  // Wind-swept fluttering ears & whipping tail
  setBoneRot(rig, "ear_L", -0.22 + c * 0.12, 0, 0.12 + s * 0.08);
  setBoneRot(rig, "ear_R", -0.22 - c * 0.12, 0, -0.12 - s * 0.08);
  setBoneRot(rig, "tail", 0.12 + c * 0.14, s * 0.38, 0);

  // Dynamic wing rhythm while sprinting
  const wFlap = Math.sin(runPhase * 1.0) * 0.35;
  setBoneRot(rig, "wing_L", 0, -0.2 - wFlap * 0.35, 0.18 + wFlap);
  setBoneRot(rig, "wing_R", 0, 0.2 + wFlap * 0.35, -0.18 - wFlap);

  if (rig.archetype === "biped") {
    // Full bipedal Subway-Surfers sprint stride!
    setBoneRot(rig, "spine", 0.14 + Math.abs(c) * 0.06, s * 0.16, s * 0.07);
    setBoneRot(rig, "chest", 0.1, -s * 0.14, -s * 0.05);
    setBoneRot(rig, "head", -0.12 + c * 0.06, -s * 0.08, 0);
    setBoneRot(rig, "leg_L", s * 0.72, 0, 0);
    setBoneRot(rig, "leg_R", -s * 0.72, 0, 0);
    setBoneRot(rig, "arm_L", -s * 0.68, 0, 0.18);
    setBoneRot(rig, "arm_R", s * 0.68, 0, -0.18);
  } else {
    // Full 4-legged Quadruped Gallop Cycle!
    const sLag = Math.sin(runPhase - 0.45);
    setBoneRot(rig, "spine", c * 0.16, s * 0.08, s * 0.06);
    setBoneRot(rig, "chest", -c * 0.12, 0, 0);
    setBoneRot(rig, "head", -0.08 + c * 0.08, 0, 0);
    setBoneRot(rig, "front_leg_L", s * 0.68, 0, 0);
    setBoneRot(rig, "front_leg_R", sLag * 0.68, 0, 0);
    setBoneRot(rig, "back_leg_L", -s * 0.72, 0, 0);
    setBoneRot(rig, "back_leg_R", -sLag * 0.72, 0, 0);
  }
}
