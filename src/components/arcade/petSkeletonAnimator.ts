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
 * Fixes glTF 2.0 missing `metallicFactor` (which defaults to 1.0 pure black metal in Three.js!)
 * and upgrades Hunyuan3D-2 painted textures into crisp, realistic satin bio-mech PBR materials.
 */
export function enhancePetPBRMaterials(model: THREE.Object3D, maxAnisotropy = 4) {
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const rawMat of mats) {
      const mat = rawMat as THREE.MeshStandardMaterial;
      if (!mat.isMeshStandardMaterial) continue;
      // Fix glTF omitted metallicFactor (1.0 -> 0.16 painted ceramic-metal) & chalky roughness (0.90 -> 0.44 satin)
      mat.metalness = 0.16;
      mat.roughness = 0.44;
      mat.envMapIntensity = 0.85;
      if (mat.map) {
        mat.map.colorSpace = THREE.SRGBColorSpace;
        mat.map.anisotropy = Math.max(1, maxAnisotropy);
        mat.map.needsUpdate = true;
        // Subtle self-illumination lift so white armor & neon emerald cores look crisp, not muddy
        mat.emissiveMap = mat.map;
        mat.emissive = new THREE.Color(0xffffff);
        mat.emissiveIntensity = 0.12;
      }
      mat.needsUpdate = true;
    }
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
