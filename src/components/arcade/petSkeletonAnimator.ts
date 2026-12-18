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
 * Generates polished hard-surface PBR maps directly from a generated .glb albedo texture:
 * 1) Solidified Albedo (removes watercolor blotches on white armor, deepens gunmetal joints,
 *    saturates cyber-emerald accents, and applies subtle unsharp-mask edge crispness)
 * 2) Selective Neon Emissive Map (ONLY glowing green eyes/cores/wings emit light; armor stays solid!)
 * 3) Luminance-derived Roughness & Panel-Seam Bump Map for crisp clearcoated ceramic-metal finish!
 */
function buildPolishedPetMaps(srcMap: THREE.Texture, maxAnisotropy: number): {
  albedoMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} | null {
  if (typeof document === "undefined") return null;
  const img = srcMap.image as HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined;
  if (!img) return null;

  const w = Math.min(1024, (img as HTMLImageElement).naturalWidth || (img as HTMLCanvasElement).width || 0);
  const h = Math.min(1024, (img as HTMLImageElement).naturalHeight || (img as HTMLCanvasElement).height || 0);
  if (!w || !h) return null;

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
  const src = srcData.data;

  // Step 1: Mild 3x3 unsharp mask to crisp up soft AI-baked panel seams & eyes
  const sharp = new Uint8ClampedArray(src.length);
  const rowStride = w * 4;
  for (let y = 0; y < h; y++) {
    const ym = Math.max(0, y - 1) * rowStride;
    const y0 = y * rowStride;
    const yp = Math.min(h - 1, y + 1) * rowStride;
    for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1) * 4;
      const x0 = x * 4;
      const xp = Math.min(w - 1, x + 1) * 4;
      const i = y0 + x0;
      for (let c = 0; c < 3; c++) {
        const center = src[i + c];
        const avg =
          (src[ym + x0 + c] + src[yp + x0 + c] + src[y0 + xm + c] + src[y0 + xp + c]) * 0.25;
        sharp[i + c] = Math.max(0, Math.min(255, Math.round(center + (center - avg) * 0.55)));
      }
      sharp[i + 3] = src[i + 3];
    }
  }

  // Step 2: Color Solidification + Selective Emissive / Roughness / Bump extraction
  const emCanvas = makeCanvas();
  const rCanvas = makeCanvas();
  const bCanvas = makeCanvas();
  const emCtx = emCanvas.getContext("2d")!;
  const rCtx = rCanvas.getContext("2d")!;
  const bCtx = bCanvas.getContext("2d")!;
  const emImg = emCtx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);
  const outA = srcData.data;
  const outE = emImg.data;
  const outR = rImg.data;
  const outB = bImg.data;

  for (let i = 0; i < sharp.length; i += 4) {
    let r = sharp[i];
    let g = sharp[i + 1];
    let b = sharp[i + 2];

    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    const greenExcess = g - Math.max(r, b);

    // Detect glowing cyber-emerald / neon-cyan energy accents (eyes, inner ears, cores, wings)
    const isNeonGreen = greenExcess > 16 && g > 78 && sat > 0.2;

    if (isNeonGreen) {
      // Rich vibrant cyber emerald — NO pale washed-out mint!
      const boost = Math.min(1, (greenExcess - 12) / 55);
      r = Math.round(r * (1 - boost * 0.58));
      g = Math.min(255, Math.round(g * (1.06 + boost * 0.18)));
      b = Math.min(255, Math.round(b * (0.82 + boost * 0.08) + boost * 22));

      // Selective emissive: ONLY neon energy glows!
      outE[i] = Math.round(r * 0.35);
      outE[i + 1] = Math.min(255, Math.round(g * (0.45 + boost * 0.55)));
      outE[i + 2] = Math.min(255, Math.round(b * (0.4 + boost * 0.45)));
      outE[i + 3] = 255;

      // Glossy glass/LED finish on neon lenses & cores
      const roughByte = 52;
      outR[i] = outR[i + 1] = outR[i + 2] = roughByte;
      outR[i + 3] = 255;
    } else {
      // Non-neon surfaces: solidify S-curve contrast & remove muddy green tint from white/silver armor!
      // Gentle S-curve contrast around mid-point (deepens dark joints, makes white armor crisp & clean)
      const sc = lum < 0.5 ? 0.5 * Math.pow(lum * 2, 1.24) : 1 - 0.5 * Math.pow((1 - lum) * 2, 1.18);
      const gain = lum > 0.01 ? sc / lum : 1;

      r = Math.max(0, Math.min(255, Math.round(r * gain)));
      g = Math.max(0, Math.min(255, Math.round(g * gain)));
      b = Math.max(0, Math.min(255, Math.round(b * gain)));

      if (lum > 0.56) {
        // Clean pearl-white / cool-titanium armor: neutralize stray greenish smudge bleeding!
        const avg = (r + g + b) / 3;
        const cleanBlend = Math.min(0.72, (lum - 0.54) * 1.65);
        r = Math.round(r * (1 - cleanBlend) + Math.min(242, avg * 1.01) * cleanBlend);
        g = Math.round(g * (1 - cleanBlend) + Math.min(246, avg * 1.02) * cleanBlend);
        b = Math.round(b * (1 - cleanBlend) + Math.min(250, avg * 1.04) * cleanBlend);
      } else if (lum < 0.36) {
        // Deep solid gunmetal mechanical joints & dark eye mask!
        const deepen = 0.82;
        r = Math.round(r * deepen);
        g = Math.round(g * deepen * 0.98);
        b = Math.round(b * deepen * 1.04);
      }

      // Zero emissive on solid armor & dark joints so shadows stay crisp & realistic!
      outE[i] = outE[i + 1] = outE[i + 2] = 0;
      outE[i + 3] = 255;

      // Armor plates = sleek glossy ceramic-metal (~0.28), dark joints = satin matte (~0.58)
      const roughByte = lum > 0.48 ? 72 : 148;
      outR[i] = outR[i + 1] = outR[i + 2] = roughByte;
      outR[i + 3] = 255;
    }

    outA[i] = r;
    outA[i + 1] = g;
    outA[i + 2] = b;
    outA[i + 3] = 255;

    // Panel-seam bump height from solidified luminance (dark seams recess, armor plates pop!)
    const bumpByte = Math.max(0, Math.min(255, Math.round(lum * 255)));
    outB[i] = outB[i + 1] = outB[i + 2] = bumpByte;
    outB[i + 3] = 255;
  }

  aCtx.putImageData(srcData, 0, 0);
  emCtx.putImageData(emImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const setupTex = (canvas: HTMLCanvasElement, isSRGB: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = srcMap.flipY;
    tex.wrapS = srcMap.wrapS;
    tex.wrapT = srcMap.wrapT;
    tex.repeat.copy(srcMap.repeat);
    tex.offset.copy(srcMap.offset);
    tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.needsUpdate = true;
    return tex;
  };

  return {
    albedoMap: setupTex(albedoCanvas, true),
    emissiveMap: setupTex(emCanvas, true),
    roughnessMap: setupTex(rCanvas, false),
    bumpMap: setupTex(bCanvas, false),
  };
}

/**
 * Upgrades Hunyuan3D-2 baked textures into crisp, solid, clearcoated AAA bio-mech PBR materials
 * (MeshPhysicalMaterial with ceramic clearcoat, solid pearl armor, deep gunmetal joints,
 * panel-seam bump relief, and selective glowing emerald energy!).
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
      const phys = new THREE.MeshPhysicalMaterial({
        name: mat.name,
        color: new THREE.Color(0xffffff),
        map: polished ? polished.albedoMap : mat.map,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: polished ? polished.emissiveMap : null,
        emissiveIntensity: polished ? 1.15 : 0,
        roughness: 1.0, // modulated by roughnessMap (0.28 glossy armor / 0.58 satin joints)
        roughnessMap: polished ? polished.roughnessMap : null,
        metalness: 0.24,
        clearcoat: 0.68,
        clearcoatRoughness: 0.2,
        bumpMap: polished ? polished.bumpMap : null,
        bumpScale: 0.014,
        envMapIntensity: 0.92,
        side: mat.side,
      });

      if (!polished) {
        phys.roughness = 0.34;
      }
      mat.dispose();
      return phys;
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
