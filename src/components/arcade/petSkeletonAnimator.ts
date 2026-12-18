import * as THREE from "three";
import type { PetSpecies } from "@/lib/xindepet";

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

// Curated SOLID industrial mecha palettes (calibrated for ACES Filmic so white armor has sculptural 3D form!)
const LIGHT_CERAMIC_SPECIES = new Set<PetSpecies>(["kelinci", "kuda", "kambing", "anjing", "babi"]);

function getSolidArmorColor(species?: PetSpecies, stage?: number): [number, number, number] {
  if (!species) return [216, 226, 236];
  if (LIGHT_CERAMIC_SPECIES.has(species) || (species === "tikus" && (stage ?? 1) === 1)) {
    return [218, 228, 238]; // Sleek Ceramic-Titanium Pearl (#DAE4EE — never clips to flat white!)
  }
  return [136, 152, 168]; // Sleek Brushed Titanium-Steel (#8898A8)
}

/**
 * Connected-component area filter on a 512x512 binary mask:
 * Permanently deletes tiny isolated cow-spot blotches & shadow speckles (< minArea px)
 * while keeping real mechanical joints, eye masks, and LED panels 100% crisp & intact!
 */
function removeSmallBlobs(mask: Uint8Array, w: number, h: number, minArea: number): Uint8Array {
  const total = w * h;
  const visited = new Uint8Array(total);
  const out = new Uint8Array(total);
  const queue = new Int32Array(total);
  const comp = new Int32Array(total);

  for (let start = 0; start < total; start++) {
    if (mask[start] < 128 || visited[start]) continue;
    let qHead = 0;
    let qTail = 0;
    let cLen = 0;
    queue[qTail++] = start;
    visited[start] = 1;

    while (qHead < qTail) {
      const u = queue[qHead++];
      comp[cLen++] = u;
      const ux = u % w;
      const uy = (u - ux) / w;

      if (ux > 0) {
        const v = u - 1;
        if (mask[v] >= 128 && !visited[v]) { visited[v] = 1; queue[qTail++] = v; }
      }
      if (ux < w - 1) {
        const v = u + 1;
        if (mask[v] >= 128 && !visited[v]) { visited[v] = 1; queue[qTail++] = v; }
      }
      if (uy > 0) {
        const v = u - w;
        if (mask[v] >= 128 && !visited[v]) { visited[v] = 1; queue[qTail++] = v; }
      }
      if (uy < h - 1) {
        const v = u + w;
        if (mask[v] >= 128 && !visited[v]) { visited[v] = 1; queue[qTail++] = v; }
      }
    }

    if (cLen >= minArea) {
      for (let k = 0; k < cLen; k++) {
        out[comp[k]] = 255;
      }
    }
  }
  return out;
}

/** Fast 1D separable box blur (2 passes approximates Gaussian cleanly in ~3ms at 512x512). */
function boxBlurRGB(src: Uint8ClampedArray, w: number, h: number, radius: number): Uint8ClampedArray {
  const tmp = new Uint8ClampedArray(src.length);
  const out = new Uint8ClampedArray(src.length);
  const k = radius * 2 + 1;

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let d = -radius; d <= radius; d++) {
        const nx = x + d < 0 ? 0 : x + d >= w ? w - 1 : x + d;
        const j = (row + nx) * 4;
        r += src[j];
        g += src[j + 1];
        b += src[j + 2];
      }
      const i = (row + x) * 4;
      tmp[i] = Math.round(r / k);
      tmp[i + 1] = Math.round(g / k);
      tmp[i + 2] = Math.round(b / k);
      tmp[i + 3] = 255;
    }
  }
  // Vertical pass
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0;
      for (let d = -radius; d <= radius; d++) {
        const ny = y + d < 0 ? 0 : y + d >= h ? h - 1 : y + d;
        const j = (ny * w + x) * 4;
        r += tmp[j];
        g += tmp[j + 1];
        b += tmp[j + 2];
      }
      const i = (y * w + x) * 4;
      out[i] = Math.round(r / k);
      out[i + 1] = Math.round(g / k);
      out[i + 2] = Math.round(b / k);
      out[i + 3] = 255;
    }
  }
  return out;
}

/** Fast 1D separable morphological erode (isMax=false) or dilate (isMax=true) on binary Uint8 mask. */
function morph1D(mask: Uint8Array, w: number, h: number, radius: number, isMax: boolean): Uint8Array {
  const tmp = new Uint8Array(mask.length);
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let acc = isMax ? 0 : 255;
      for (let d = -radius; d <= radius; d++) {
        const nx = x + d < 0 ? 0 : x + d >= w ? w - 1 : x + d;
        const v = mask[row + nx];
        if (isMax ? v > acc : v < acc) acc = v;
      }
      tmp[row + x] = acc;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = isMax ? 0 : 255;
      for (let d = -radius; d <= radius; d++) {
        const ny = y + d < 0 ? 0 : y + d >= h ? h - 1 : y + d;
        const v = tmp[ny * w + x];
        if (isMax ? v > acc : v < acc) acc = v;
      }
      out[y * w + x] = acc;
    }
  }
  return out;
}

/** Fast 1D separable smooth for crisp 1.5px vector anti-aliasing on mask edges. */
function blurMask(mask: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  const tmp = new Uint8Array(mask.length);
  const out = new Uint8Array(mask.length);
  const k = radius * 2 + 1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let d = -radius; d <= radius; d++) {
        const nx = x + d < 0 ? 0 : x + d >= w ? w - 1 : x + d;
        s += mask[row + nx];
      }
      tmp[row + x] = Math.round(s / k);
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let d = -radius; d <= radius; d++) {
        const ny = y + d < 0 ? 0 : y + d >= h ? h - 1 : y + d;
        s += tmp[ny * w + x];
      }
      out[y * w + x] = Math.round(s / k);
    }
  }
  return out;
}

/**
 * Vector-Curve Smoothing Filter:
 * Applies a 2-pass smooth blur (approximating Gaussian r=5) followed by a razor-crisp
 * smoothstep(110, 146) re-threshold — turning jagged/wavy AI brush borders into silky-smooth,
 * Adobe-Illustrator / CAD-molded solid shapes with clean 1px anti-aliased edges!
 */
function vectorSmoothMask(mask: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  const b1 = blurMask(mask, w, h, radius);
  const b2 = blurMask(b1, w, h, Math.max(2, radius - 1));
  const out = new Uint8Array(mask.length);
  for (let i = 0; i < b2.length; i++) {
    const v = b2[i];
    if (v <= 110) {
      out[i] = 0;
    } else if (v >= 146) {
      out[i] = 255;
    } else {
      const u = (v - 110) / 36;
      out[i] = Math.round(u * u * (3 - 2 * u) * 255);
    }
  }
  return out;
}

/**
 * Transforms messy AI-baked .glb textures into 100% SOLID, VECTOR-SMOOTH, CAD-grade Cyber Mecha parts:
 * 1) Heavy pre-blur straightens wiggly AI brush strokes
 * 2) Strict masks isolate TRUE Emerald LEDs & Dark Carbon Joints (zero blotches!)
 * 3) Morphological Opening + Closing + Connected-Component Blob Filter deletes all stray streaks & spots
 * 4) Vector-Curve Smoothstep turns every eye, ear, and side armor seam into silky-smooth solid curves!
 * 5) Deep saturated Emerald (#009644 + 0.36 emissive) stays rich vivid neon green without ACES bleaching!
 */
function buildPolishedPetMaps(
  srcMap: THREE.Texture,
  maxAnisotropy: number,
  species?: PetSpecies,
  stage?: number,
): {
  albedoMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  metalnessMap: THREE.CanvasTexture;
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
  // Dual-Resolution Pre-Smooth:
  // - Light (r=1) for NEON so small glowing eyes inside black eye-masks are NEVER eroded away!
  // - Heavy (r=4+3) for JOINTS so side armor seams & eye-mask edges become silky-smooth vector curves!
  const smNeon = boxBlurRGB(srcData.data, w, h, 1);
  const smJoint = boxBlurRGB(boxBlurRGB(srcData.data, w, h, 4), w, h, 3);

  const total = w * h;
  const neonRaw = new Uint8Array(total);
  const jointRaw = new Uint8Array(total);

  for (let p = 0; p < total; p++) {
    const i = p * 4;
    // 1. Eye- & ear-preserving Neon Emerald detection (from crisp r=1 image!)
    const nr0 = smNeon[i];
    const ng0 = smNeon[i + 1];
    const nb0 = smNeon[i + 2];
    const nMx = Math.max(nr0, ng0, nb0);
    const nMn = Math.min(nr0, ng0, nb0);
    const nSat = nMx > 0 ? (nMx - nMn) / nMx : 0;
    const nGExc = ng0 - Math.max(nr0, nb0);
    if ((nGExc > 26 && ng0 > 92 && nSat > 0.25) || (nGExc > 18 && ng0 > 68 && nSat > 0.34)) {
      neonRaw[p] = 255;
    }

    // 2. Deep mechanical joint / eye-mask detection (from smooth r=4+3 image, tight lum < 0.21!)
    const jr0 = smJoint[i];
    const jg0 = smJoint[i + 1];
    const jb0 = smJoint[i + 2];
    const lumJ = (0.299 * jr0 + 0.587 * jg0 + 0.114 * jb0) / 255;
    if (lumJ < 0.21) {
      jointRaw[p] = 255;
    }
  }

  // Neon: gentle closing only (NO heavy erosion that deletes small eyes!), minArea=45, crisp vector smooth r=2
  const neonClosed = morph1D(morph1D(neonRaw, w, h, 1, true), w, h, 1, false);
  const neonClean = removeSmallBlobs(neonClosed, w, h, 45);
  const neonM = vectorSmoothMask(neonClean, w, h, 2);

  // Joints: opening + closing + strict minArea=560 (erases ear rim black streaks & ankle/armpit specks!) + smooth r=5
  const jOpened = morph1D(morph1D(jointRaw, w, h, 2, false), w, h, 2, true);
  const jClosed = morph1D(morph1D(jOpened, w, h, 3, true), w, h, 3, false);
  const jClean = removeSmallBlobs(jClosed, w, h, 560);
  const jointM = vectorSmoothMask(jClean, w, h, 5);

  const [ar, ag, ab] = getSolidArmorColor(species, stage);
  const jr = 37, jg = 50, jb = 64;     // Refined Solid Slate-Gunmetal Hardware (#253240)
  const nr = 0, ng = 164, nb = 74;     // Rich Vivid Cyber Emerald (#00A44A — crisp solid green under ACES!)

  const emCanvas = makeCanvas();
  const rCanvas = makeCanvas();
  const mCanvas = makeCanvas();
  const emCtx = emCanvas.getContext("2d")!;
  const rCtx = rCanvas.getContext("2d")!;
  const mCtx = mCanvas.getContext("2d")!;
  const emImg = emCtx.createImageData(w, h);
  const rImg = rCtx.createImageData(w, h);
  const mImg = mCtx.createImageData(w, h);

  const outA = srcData.data;
  const outE = emImg.data;
  const outR = rImg.data;
  const outM = mImg.data;

  for (let p = 0; p < total; p++) {
    const jn = jointM[p] / 255;
    const nn = neonM[p] / 255;
    const i = p * 4;

    // 100% Pure Solid Vector-Finished 3-Material Machine Composite
    let r = ar * (1 - jn) + jr * jn;
    let g = ag * (1 - jn) + jg * jn;
    let b = ab * (1 - jn) + jb * jn;

    r = r * (1 - nn) + nr * nn;
    g = g * (1 - nn) + ng * nn;
    b = b * (1 - nn) + nb * nn;

    outA[i] = Math.round(r);
    outA[i + 1] = Math.round(g);
    outA[i + 2] = Math.round(b);
    outA[i + 3] = 255;

    // Rich Saturated Emerald Glow (calibrated so ACES keeps vivid neon green, NEVER pale mint!)
    outE[i] = 0;
    outE[i + 1] = Math.round(188 * nn);
    outE[i + 2] = Math.round(82 * nn);
    outE[i + 3] = 255;

    // Industrial Machine PBR Separation:
    let rough = 0.34 * (1 - jn) + 0.58 * jn;
    rough = rough * (1 - nn) + 0.2 * nn;
    const roughByte = Math.round(rough * 255);
    outR[i] = outR[i + 1] = outR[i + 2] = roughByte;
    outR[i + 3] = 255;

    let metal = 0.3 * (1 - jn) + 0.48 * jn;
    metal = metal * (1 - nn) + 0.06 * nn;
    const metalByte = Math.round(metal * 255);
    outM[i] = outM[i + 1] = outM[i + 2] = metalByte;
    outM[i + 3] = 255;
  }

  aCtx.putImageData(srcData, 0, 0);
  emCtx.putImageData(emImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  mCtx.putImageData(mImg, 0, 0);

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
    metalnessMap: setupTex(mCanvas, false),
  };
}

/**
 * Upgrades Hunyuan3D-2 models into 100% SOLID, vector-finished 3-material Cyber Mecha robots
 * (sleek ceramic-metal armor, anodized gunmetal joints, and rich saturated neon emerald LEDs!).
 */
export function enhancePetPBRMaterials(
  model: THREE.Object3D,
  maxAnisotropy = 4,
  species?: PetSpecies,
  stage?: number,
) {
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const isArray = Array.isArray(mesh.material);
    const mats: THREE.Material[] = isArray ? (mesh.material as THREE.Material[]) : [mesh.material as THREE.Material];

    const upgraded = mats.map((rawMat: THREE.Material) => {
      const mat = rawMat as THREE.MeshStandardMaterial;
      if (!mat.isMeshStandardMaterial) return rawMat;

      const polished = mat.map ? buildPolishedPetMaps(mat.map, maxAnisotropy, species, stage) : null;
      const cleanMat = new THREE.MeshStandardMaterial({
        name: mat.name,
        color: new THREE.Color(0xffffff),
        map: polished ? polished.albedoMap : mat.map,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: polished ? polished.emissiveMap : null,
        emissiveIntensity: polished ? 0.36 : 0,
        roughness: polished ? 1.0 : 0.38,
        roughnessMap: polished ? polished.roughnessMap : null,
        metalness: polished ? 1.0 : 0.3,
        metalnessMap: polished ? polished.metalnessMap : null,
        envMapIntensity: 0.78,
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
