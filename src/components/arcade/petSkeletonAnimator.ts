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
 * Polishes AI-generated .glb textures into clean, SOLID, designer-toy / Bandai mecha colors:
 * 1) Edge-preserving Bilateral Filter irons out watercolor/alien marbling while keeping crisp edges
 * 2) Soft 3-Zone Bio-Mech Solidification (Solid Pearl-White Armor, Solid Gunmetal Joints,
 *    Solid Vibrant Cyber-Emerald Eyes/Cores) — ZERO blotches, ZERO wet slime!
 * 3) Selective Neon Emissive Map so ONLY emerald energy cores & eyes glow cleanly.
 */
function buildPolishedPetMaps(srcMap: THREE.Texture, maxAnisotropy: number): {
  albedoMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} | null {
  if (typeof document === "undefined") return null;
  const img = srcMap.image as HTMLImageElement | ImageBitmap | HTMLCanvasElement | undefined;
  if (!img) return null;

  // Work at 512x512 for fast (~15ms) crisp bilateral smoothing without blocking UI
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
  let cur = new Uint8ClampedArray(srcData.data);
  let nxt = new Uint8ClampedArray(srcData.data.length);

  // Step 1: 2-pass Edge-Preserving Bilateral Filter (radius=2) -> removes blotchy AI marbling
  // while keeping dark panel seams & eye borders razor-sharp!
  const offsets: Array<[number, number, number]> = [
    [-2, 0, 0.5], [2, 0, 0.5], [0, -2, 0.5], [0, 2, 0.5],
    [-1, -1, 0.75], [1, -1, 0.75], [-1, 1, 0.75], [1, 1, 0.75],
    [-1, 0, 1.0], [1, 0, 1.0], [0, -1, 1.0], [0, 1, 1.0],
  ];
  const colorSigmaSq = 42 * 42;
  const rowStride = w * 4;

  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * rowStride + x * 4;
        const cr = cur[i];
        const cg = cur[i + 1];
        const cb = cur[i + 2];
        let sr = cr * 1.4;
        let sg = cg * 1.4;
        let sb = cb * 1.4;
        let sw = 1.4;

        for (let k = 0; k < offsets.length; k++) {
          const nx = x + offsets[k][0];
          const ny = y + offsets[k][1];
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          const j = ny * rowStride + nx * 4;
          const dr = cur[j] - cr;
          const dg = cur[j + 1] - cg;
          const db = cur[j + 2] - cb;
          const distSq = dr * dr + dg * dg + db * db;
          if (distSq > colorSigmaSq * 3.5) continue;
          const weight = offsets[k][2] * Math.exp(-distSq / (2 * colorSigmaSq));
          sr += cur[j] * weight;
          sg += cur[j + 1] * weight;
          sb += cur[j + 2] * weight;
          sw += weight;
        }
        nxt[i] = Math.round(sr / sw);
        nxt[i + 1] = Math.round(sg / sw);
        nxt[i + 2] = Math.round(sb / sw);
        nxt[i + 3] = cur[i + 3];
      }
    }
    const tmp = cur;
    cur = nxt;
    nxt = tmp;
  }

  // Step 2: Solid Designer-Toy 3-Zone Color Cleanup + Selective Neon Emissive
  const emCanvas = makeCanvas();
  const emCtx = emCanvas.getContext("2d")!;
  const emImg = emCtx.createImageData(w, h);
  const outA = srcData.data;
  const outE = emImg.data;

  for (let i = 0; i < cur.length; i += 4) {
    let r = cur[i];
    let g = cur[i + 1];
    let b = cur[i + 2];

    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
    const greenExcess = g - Math.max(r, b);

    // Pure vibrant emerald/neon parts (eyes, inner ears, glowing cores, wings)
    const isNeonGreen = greenExcess > 15 && g > 76 && sat > 0.19;

    if (isNeonGreen) {
      // Pull into crisp, solid cyber emerald (#00F080 .. #10B981)
      const t = Math.min(1, (greenExcess - 12) / 48);
      const targetR = 16;
      const targetG = Math.min(255, Math.max(175, Math.round(g * 1.15)));
      const targetB = Math.min(180, Math.max(105, Math.round(b * 0.95 + 32)));
      r = Math.round(r * (1 - t * 0.8) + targetR * (t * 0.8));
      g = Math.round(g * (1 - t * 0.8) + targetG * (t * 0.8));
      b = Math.round(b * (1 - t * 0.8) + targetB * (t * 0.8));

      outE[i] = Math.round(r * 0.25);
      outE[i + 1] = Math.min(255, Math.round(g * (0.45 + t * 0.5)));
      outE[i + 2] = Math.min(200, Math.round(b * (0.4 + t * 0.45)));
      outE[i + 3] = 255;
    } else if (lum >= 0.48) {
      // SOLID CRISP WHITE / PEARL-TITANIUM ARMOR (eliminates gray/green alien marbling!)
      const t = Math.min(1, (lum - 0.46) / 0.28);
      // Map [0.48..1.0] cleanly onto solid light-silver..pearl-white [208..244]
      const base = Math.round(206 + t * 38);
      const blend = 0.65 + t * 0.25;
      r = Math.round(r * (1 - blend) + base * blend);
      g = Math.round(g * (1 - blend) + Math.min(246, base + 2) * blend);
      b = Math.round(b * (1 - blend) + Math.min(250, base + 5) * blend);
      outE[i] = outE[i + 1] = outE[i + 2] = 0;
      outE[i + 3] = 255;
    } else if (lum <= 0.32) {
      // SOLID DEEP CHARCOAL / GUNMETAL MECHANICAL JOINTS & VISOR MASK!
      const t = Math.min(1, (0.34 - lum) / 0.22);
      const base = Math.round(48 - t * 24); // clean solid #182028 .. #303A44
      const blend = 0.72;
      r = Math.round(r * (1 - blend) + base * blend);
      g = Math.round(g * (1 - blend) + (base + 4) * blend);
      b = Math.round(b * (1 - blend) + (base + 10) * blend);
      outE[i] = outE[i + 1] = outE[i + 2] = 0;
      outE[i + 3] = 255;
    } else {
      // Clean solid mid-tone metallic silver transition (strips muddy green cast!)
      const avg = Math.round((r * 0.34 + g * 0.33 + b * 0.33) * 0.96);
      r = Math.round(r * 0.25 + avg * 0.75);
      g = Math.round(g * 0.25 + Math.min(255, avg + 3) * 0.75);
      b = Math.round(b * 0.25 + Math.min(255, avg + 8) * 0.75);
      outE[i] = outE[i + 1] = outE[i + 2] = 0;
      outE[i + 3] = 255;
    }

    outA[i] = r;
    outA[i + 1] = g;
    outA[i + 2] = b;
    outA[i + 3] = 255;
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
