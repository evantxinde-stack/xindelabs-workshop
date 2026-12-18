import * as THREE from "three";
import type { PetSpecies } from "@/lib/xindepet";
import { getBoneDeltaRot, type PetRig } from "@/components/arcade/petSkeletonAnimator";

type SpeciesFitProfile = {
  archetype: "biped" | "quadruped" | "serpent";
  eyeYFrac: number;
  neckYFrac: number;
  backYFrac: number;
  hasTallEars?: boolean;
  hasWideWings?: boolean;
};

const SPECIES_FIT: Record<PetSpecies, SpeciesFitProfile> = {
  tikus:   { archetype: "biped",     eyeYFrac: 0.72, neckYFrac: 0.54, backYFrac: 0.48, hasTallEars: true },
  kelinci: { archetype: "biped",     eyeYFrac: 0.63, neckYFrac: 0.49, backYFrac: 0.45, hasTallEars: true },
  naga:    { archetype: "biped",     eyeYFrac: 0.75, neckYFrac: 0.57, backYFrac: 0.52, hasWideWings: true },
  monyet:  { archetype: "biped",     eyeYFrac: 0.77, neckYFrac: 0.58, backYFrac: 0.52 },
  ayam:    { archetype: "biped",     eyeYFrac: 0.76, neckYFrac: 0.56, backYFrac: 0.50, hasWideWings: true },
  ular:    { archetype: "serpent",   eyeYFrac: 0.80, neckYFrac: 0.64, backYFrac: 0.56 },
  kerbau:  { archetype: "quadruped", eyeYFrac: 0.72, neckYFrac: 0.58, backYFrac: 0.66, hasTallEars: true },
  macan:   { archetype: "quadruped", eyeYFrac: 0.72, neckYFrac: 0.58, backYFrac: 0.64 },
  kuda:    { archetype: "quadruped", eyeYFrac: 0.78, neckYFrac: 0.58, backYFrac: 0.60, hasWideWings: true },
  kambing: { archetype: "quadruped", eyeYFrac: 0.72, neckYFrac: 0.56, backYFrac: 0.62, hasTallEars: true },
  anjing:  { archetype: "quadruped", eyeYFrac: 0.74, neckYFrac: 0.56, backYFrac: 0.62, hasTallEars: true },
  babi:    { archetype: "quadruped", eyeYFrac: 0.66, neckYFrac: 0.54, backYFrac: 0.64, hasWideWings: true },
};

export type MeasuredPetAnatomy = {
  archetype: "biped" | "quadruped" | "serpent";
  bw: number;
  bh: number;
  bd: number;
  minY: number;
  maxY: number;
  cx: number;
  cz: number;
  headCx: number;
  headCz: number;
  headW: number;
  headFrontZ: number;
  eyeY: number;
  skullTopY: number;
  neckY: number;
  neckW: number;
  neckD: number;
  neckCz: number;
  torsoW: number;
  backY: number;
  backSurfaceZ: number;
  backTopY: number;
};

/**
 * Samples the actual normalized 3D vertex surface of a loaded .glb pet model (< 1.5ms)
 * to measure true head width, eye front plane, skull top (between tall ears!), neck size,
 * and torso back surface (ignoring wings & tail!) so every 3D accessory fits like a custom suit.
 */
export function measurePetAnatomy3D(
  model: THREE.Object3D | null,
  bounds: THREE.Box3,
  species: PetSpecies,
): MeasuredPetAnatomy {
  const prof = SPECIES_FIT[species] || SPECIES_FIT.naga;
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const bw = Math.max(0.5, size.x);
  const bh = Math.max(0.8, size.y);
  const bd = Math.max(0.45, size.z);
  const minY = bounds.min.y;
  const maxY = bounds.max.y;
  const cx = center.x;
  const cz = center.z;

  // Collect sampled vertices in LOCAL parent space (invariant to rootGroup / glbHolder rotation!)
  const pts: Array<[number, number, number]> = [];
  if (model) {
    model.updateMatrixWorld(true);
    const parentInv = model.parent
      ? model.parent.matrixWorld.clone().invert()
      : new THREE.Matrix4();
    const localMat = new THREE.Matrix4();
    const v = new THREE.Vector3();
    model.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
      if (!pos) return;
      localMat.multiplyMatrices(parentInv, mesh.matrixWorld);
      const step = Math.max(1, Math.floor(pos.count / 3500));
      for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(localMat);
        pts.push([v.x, v.y, v.z]);
      }
    });
  }

  const eyeY = minY + bh * prof.eyeYFrac;
  const neckY = minY + bh * prof.neckYFrac;
  const backY = minY + bh * prof.backYFrac;

  // Defaults if vertex sampling is empty
  let headMinX = cx - bw * 0.24;
  let headMaxX = cx + bw * 0.24;
  let headMinZ = cz - bd * 0.22;
  let headMaxZ = cz + bd * 0.28;
  let headPts = 0;

  let neckMinX = cx - bw * 0.22;
  let neckMaxX = cx + bw * 0.22;
  let neckMinZ = cz - bd * 0.2;
  let neckMaxZ = cz + bd * 0.2;
  let neckPts = 0;

  let torsoMinX = cx - bw * 0.28;
  let torsoMaxX = cx + bw * 0.28;
  let backMinZ = cz - bd * 0.24;
  let torsoPts = 0;

  let backTopY = minY + bh * 0.66;

  if (pts.length > 50) {
    // 1. Measure REAL head slice at eye height (exclude wide wings & quadruped rump!)
    const maxHeadHalfX = prof.hasWideWings ? bw * 0.26 : bw * 0.42;
    const minHeadZ = prof.archetype === "quadruped" ? cz + bd * 0.04 : bounds.min.z;
    let hMinX = Infinity, hMaxX = -Infinity, hMinZ = Infinity, hMaxZ = -Infinity;
    for (const [x, y, z] of pts) {
      if (Math.abs(y - eyeY) <= bh * 0.08 && Math.abs(x - cx) <= maxHeadHalfX && z >= minHeadZ) {
        if (x < hMinX) hMinX = x;
        if (x > hMaxX) hMaxX = x;
        if (z < hMinZ) hMinZ = z;
        if (z > hMaxZ) hMaxZ = z;
        headPts++;
      }
    }
    if (headPts >= 8) {
      headMinX = hMinX; headMaxX = hMaxX; headMinZ = hMinZ; headMaxZ = hMaxZ;
    }

    // 2. Measure REAL neck slice
    const maxNeckHalfX = prof.hasWideWings ? bw * 0.25 : bw * 0.34;
    const minNeckZ = prof.archetype === "quadruped" ? cz - bd * 0.05 : bounds.min.z;
    let nMinX = Infinity, nMaxX = -Infinity, nMinZ = Infinity, nMaxZ = -Infinity;
    for (const [x, y, z] of pts) {
      if (Math.abs(y - neckY) <= bh * 0.06 && Math.abs(x - cx) <= maxNeckHalfX && z >= minNeckZ) {
        if (x < nMinX) nMinX = x;
        if (x > nMaxX) nMaxX = x;
        if (z < nMinZ) nMinZ = z;
        if (z > nMaxZ) nMaxZ = z;
        neckPts++;
      }
    }
    if (neckPts >= 8) {
      neckMinX = nMinX; neckMaxX = nMaxX; neckMinZ = nMinZ; neckMaxZ = nMaxZ;
    }

    // 3. Measure REAL torso & back surface (ignore outstretched wings/arms & far tail!)
    const maxTorsoHalfX = prof.hasWideWings ? bw * 0.28 : bw * 0.36;
    const tailCutoffZ = cz - bd * 0.42;
    let tMinX = Infinity, tMaxX = -Infinity, tMinZ = Infinity;
    let topSpineY = -Infinity;
    for (const [x, y, z] of pts) {
      if (Math.abs(y - backY) <= bh * 0.1 && Math.abs(x - cx) <= maxTorsoHalfX && z >= tailCutoffZ) {
        if (x < tMinX) tMinX = x;
        if (x > tMaxX) tMaxX = x;
        if (z < tMinZ) tMinZ = z;
        torsoPts++;
      }
      // For quadrupeds, find actual highest spine point in middle of the back
      if (
        prof.archetype === "quadruped" &&
        Math.abs(x - cx) <= bw * 0.18 &&
        z >= cz - bd * 0.24 &&
        z <= cz + bd * 0.12 &&
        y < minY + bh * 0.82
      ) {
        if (y > topSpineY) topSpineY = y;
      }
    }
    if (torsoPts >= 8) {
      torsoMinX = tMinX; torsoMaxX = tMaxX; backMinZ = tMinZ;
    }
    if (topSpineY > minY + bh * 0.35) {
      backTopY = topSpineY;
    }
  }

  const headCx = (headMinX + headMaxX) * 0.5;
  const headCz = (headMinZ + headMaxZ) * 0.5;
  const headW = THREE.MathUtils.clamp(headMaxX - headMinX, 0.34, Math.min(0.86, bw * 0.72));
  const headFrontZ = headMaxZ;

  // 4. Find real SKULL TOP (near head center X so tall rabbit ears on left/right don't inflate Crown height!)
  let skullTopY = eyeY + headW * 0.44;
  if (pts.length > 50) {
    let centerTopY = -Infinity;
    const narrowX = prof.hasTallEars ? headW * 0.22 : headW * 0.36;
    for (const [x, y, z] of pts) {
      if (
        Math.abs(x - headCx) <= narrowX &&
        Math.abs(z - headCz) <= headW * 0.55 &&
        y >= eyeY
      ) {
        if (y > centerTopY) centerTopY = y;
      }
    }
    if (centerTopY > eyeY + 0.04) {
      skullTopY = prof.hasTallEars
        ? Math.min(centerTopY, eyeY + headW * 0.54)
        : Math.min(centerTopY, maxY);
    }
  }

  const neckW = THREE.MathUtils.clamp(neckMaxX - neckMinX, 0.28, 0.78);
  const neckD = THREE.MathUtils.clamp(neckMaxZ - neckMinZ, 0.24, 0.74);
  const neckCz = (neckMinZ + neckMaxZ) * 0.5;
  const torsoW = THREE.MathUtils.clamp(torsoMaxX - torsoMinX, 0.36, 0.88);

  return {
    archetype: prof.archetype,
    bw,
    bh,
    bd,
    minY,
    maxY,
    cx,
    cz,
    headCx,
    headCz,
    headW,
    headFrontZ,
    eyeY,
    skullTopY,
    neckY,
    neckW,
    neckD,
    neckCz,
    torsoW,
    backY,
    backSurfaceZ: backMinZ,
    backTopY,
  };
}

export type PetAccessories3DHandle = {
  group: THREE.Group;
  update: (t: number, isExcited: boolean, rig?: PetRig | null) => void;
  dispose: () => void;
};

/**
 * Builds and surface-fits all 6 modular 3D PBR accessories directly onto any of the 36 Cyber Pets
 * using real measured vertex-slice anatomy (`measurePetAnatomy3D`) + live skeletal bone tracking.
 */
export function buildPetAccessories3D({
  equippedIds,
  bounds,
  species,
  model = null,
}: {
  equippedIds: string[];
  bounds: THREE.Box3;
  species: PetSpecies;
  model?: THREE.Object3D | null;
}): PetAccessories3DHandle {
  const root = new THREE.Group();
  root.name = "xindepet_accessories_3d";

  const a = measurePetAnatomy3D(model, bounds, species);

  const headPivotPos = new THREE.Vector3(a.headCx, a.eyeY, a.headCz);
  const chestPivotPos = new THREE.Vector3(a.cx, a.neckY, a.neckCz);

  const headPivot = new THREE.Group();
  headPivot.position.copy(headPivotPos);
  root.add(headPivot);

  const chestPivot = new THREE.Group();
  chestPivot.position.copy(chestPivotPos);
  root.add(chestPivot);

  const hasCrown = equippedIds.includes("neon_crown");
  const hasVisor = equippedIds.includes("cyber_visor");
  const hasHeadphones = equippedIds.includes("neon_headphones");
  const hasHoodie = equippedIds.includes("founder_hoodie");
  const hasJetpack = equippedIds.includes("cyber_jetpack");
  const hasAura = equippedIds.includes("matrix_aura");

  const updaters: Array<(t: number, isExcited: boolean) => void> = [];

  // Crisp Solid Matte-Metallic PBR Materials matching the upgraded solid vinyl-mecha pets
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.32,
    metalness: 0.78,
    roughness: 0.24,
  });
  const neonGreenMat = new THREE.MeshStandardMaterial({
    color: 0x00f080,
    emissive: 0x00f080,
    emissiveIntensity: 1.25,
    metalness: 0.2,
    roughness: 0.2,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x16202a,
    emissive: 0x064e3b,
    emissiveIntensity: 0.14,
    metalness: 0.55,
    roughness: 0.4,
  });
  const silverMetalMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0x0f172a,
    emissiveIntensity: 0.05,
    metalness: 0.65,
    roughness: 0.32,
  });

  // 1. NEON CROWN 3D — Tailored to real skull width & sits cleanly between tall ears!
  if (hasCrown) {
    const crownGroup = new THREE.Group();
    const r = THREE.MathUtils.clamp(a.headW * 0.34, 0.11, 0.25);

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.08, r * 0.94, r * 0.52, 24, 1, true),
      goldMat,
    );
    band.material.side = THREE.DoubleSide;
    crownGroup.add(band);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, r * 0.11, 10, 28), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -r * 0.24;
    crownGroup.add(rim);

    const spireCount = 5;
    for (let i = 0; i < spireCount; i++) {
      const ang = (i / spireCount) * Math.PI * 2 + Math.PI / 2;
      const isCenter = i === 0;
      const spireH = r * (isCenter ? 0.95 : 0.68);
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(r * (isCenter ? 0.26 : 0.2), spireH, 6),
        goldMat,
      );
      spire.position.set(Math.cos(ang) * r, r * 0.2 + spireH * 0.42, Math.sin(ang) * r);
      spire.rotation.z = -Math.cos(ang) * 0.16;
      spire.rotation.x = Math.sin(ang) * 0.16;
      crownGroup.add(spire);

      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(r * (isCenter ? 0.13 : 0.09), 8, 8),
        neonGreenMat,
      );
      orb.position.set(Math.cos(ang) * (r * 1.06), r * 0.24 + spireH * 0.9, Math.sin(ang) * (r * 1.06));
      crownGroup.add(orb);
    }

    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(r * 0.27, 0), neonGreenMat);
    gem.scale.set(0.85, 1.25, 0.65);
    gem.position.set(0, 0, r * 1.06);
    crownGroup.add(gem);

    const baseCrownY = a.skullTopY + r * 0.22 - headPivotPos.y;
    crownGroup.position.set(0, baseCrownY, 0);
    crownGroup.rotation.z = -0.04;
    headPivot.add(crownGroup);

    updaters.push((t, isExcited) => {
      crownGroup.position.y = baseCrownY + Math.sin(t * (isExcited ? 10 : 3.0)) * 0.018;
      gem.rotation.y = t * 2.2;
    });
  }

  // 2. CYBER VISOR 3D — Flush wrap-around holographic shades sized strictly to real headW & headFrontZ!
  if (hasVisor) {
    const visorGroup = new THREE.Group();
    const vr = THREE.MathUtils.clamp(a.headW * 0.53, 0.17, 0.34);
    const lensH = THREE.MathUtils.clamp(a.headW * 0.21, 0.085, 0.135);
    const arcLen = Math.PI * 0.62;

    const visorGlassMat = new THREE.MeshStandardMaterial({
      color: 0x00f080,
      emissive: 0x00f080,
      emissiveIntensity: 0.9,
      metalness: 0.25,
      roughness: 0.14,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    });

    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(vr, vr, lensH, 24, 1, true, -arcLen / 2, arcLen),
      visorGlassMat,
    );
    visorGroup.add(shield);

    const topBar = new THREE.Mesh(new THREE.TorusGeometry(vr, 0.012, 8, 24, arcLen), darkMetalMat);
    topBar.rotation.x = Math.PI / 2;
    topBar.rotation.z = Math.PI / 2 - arcLen / 2;
    topBar.position.y = lensH * 0.52;
    visorGroup.add(topBar);

    const botBar = new THREE.Mesh(new THREE.TorusGeometry(vr, 0.01, 8, 24, arcLen), darkMetalMat);
    botBar.rotation.x = Math.PI / 2;
    botBar.rotation.z = Math.PI / 2 - arcLen / 2;
    botBar.position.y = -lensH * 0.52;
    visorGroup.add(botBar);

    const scanBar = new THREE.Mesh(
      new THREE.CylinderGeometry(vr + 0.004, vr + 0.004, lensH * 0.16, 20, 1, true, -arcLen * 0.42, arcLen * 0.84),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    visorGroup.add(scanBar);

    // Temple arms hug back cleanly to ear line
    const armLen = vr * 0.82;
    for (const side of [-1, 1]) {
      const armX = side * Math.sin(arcLen / 2) * vr;
      const armZ = Math.cos(arcLen / 2) * vr;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, armLen), darkMetalMat);
      arm.position.set(armX, 0, armZ - armLen * 0.48);
      visorGroup.add(arm);

      const led = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), neonGreenMat);
      led.position.set(armX + side * 0.008, 0, armZ - 0.03);
      visorGroup.add(led);
    }

    // Place cylinder center so front glass sits FLUSH (+0.022) in front of the real face surface!
    const visorZ = (a.headFrontZ + 0.022 - vr) - headPivotPos.z;
    visorGroup.position.set(0, 0, visorZ);
    headPivot.add(visorGroup);

    updaters.push((t, isExcited) => {
      scanBar.position.y = Math.sin(t * (isExcited ? 11 : 4.2)) * (lensH * 0.3);
      visorGlassMat.emissiveIntensity = 0.82 + Math.sin(t * 5) * 0.2;
    });
  }

  // 3. NEON HEADPHONES 3D — Clamped snugly to real left/right head sides (±headW/2)!
  if (hasHeadphones) {
    const hpGroup = new THREE.Group();
    const spanR = THREE.MathUtils.clamp(a.headW * 0.53, 0.2, 0.39);
    const cupR = THREE.MathUtils.clamp(a.headW * 0.2, 0.085, 0.135);
    const archH = Math.max(spanR, a.skullTopY - a.eyeY + 0.05);

    const arch = new THREE.Mesh(new THREE.TorusGeometry(spanR, 0.032, 10, 28, Math.PI), darkMetalMat);
    arch.scale.set(1, archH / spanR, 1);
    hpGroup.add(arch);

    const archGlow = new THREE.Mesh(
      new THREE.TorusGeometry(spanR + 0.018, 0.01, 8, 24, Math.PI * 0.65),
      neonGreenMat,
    );
    archGlow.scale.set(1, archH / spanR, 1);
    archGlow.rotation.z = Math.PI * 0.175;
    hpGroup.add(archGlow);

    const pulseRings: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const cupGroup = new THREE.Group();
      cupGroup.position.set(side * spanR, 0, 0);

      const cushion = new THREE.Mesh(
        new THREE.CylinderGeometry(cupR, cupR, 0.04, 20),
        new THREE.MeshStandardMaterial({ color: 0x052e16, roughness: 0.75, metalness: 0.1 }),
      );
      cushion.rotation.z = Math.PI / 2;
      cushion.position.x = -side * 0.015;
      cupGroup.add(cushion);

      const shell = new THREE.Mesh(new THREE.CylinderGeometry(cupR * 0.88, cupR * 1.02, 0.07, 20), darkMetalMat);
      shell.rotation.z = Math.PI / 2;
      shell.position.x = side * 0.02;
      cupGroup.add(shell);

      const ledRing = new THREE.Mesh(new THREE.TorusGeometry(cupR * 0.72, 0.014, 10, 24), neonGreenMat);
      ledRing.rotation.y = Math.PI / 2;
      ledRing.position.x = side * 0.058;
      cupGroup.add(ledRing);
      pulseRings.push(ledRing);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(cupR * 0.36, cupR * 0.36, 0.022, 14), silverMetalMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = side * 0.056;
      cupGroup.add(cap);

      hpGroup.add(cupGroup);
    }

    const micLen = spanR * 0.78;
    const micArm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, micLen, 8), darkMetalMat);
    micArm.position.set(-spanR + 0.04, -cupR * 0.9, micLen * 0.42);
    micArm.rotation.x = Math.PI / 2.5;
    micArm.rotation.z = -0.35;
    hpGroup.add(micArm);

    const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), neonGreenMat);
    micTip.position.set(-spanR + 0.11, -cupR * 1.2, micLen * 0.82);
    hpGroup.add(micTip);

    hpGroup.position.set(0, 0.02, 0);
    headPivot.add(hpGroup);

    updaters.push((t, isExcited) => {
      const beat = 1 + Math.sin(t * (isExcited ? 16 : 6.0)) * (isExcited ? 0.14 : 0.06);
      for (const ring of pulseRings) ring.scale.setScalar(beat);
    });
  }

  // 4. FOUNDER HOODIE 3D — Elliptical collar fitted to real neck + non-clipping back cape!
  if (hasHoodie) {
    const hoodieGroup = new THREE.Group();
    const rx = THREE.MathUtils.clamp(a.neckW * 0.56, 0.18, 0.42);
    const rz = THREE.MathUtils.clamp(a.neckD * 0.56, 0.16, 0.40);
    const baseR = (rx + rz) * 0.5;

    const emeraldFabricMat = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x047857,
      emissiveIntensity: 0.25,
      metalness: 0.15,
      roughness: 0.62,
      side: THREE.DoubleSide,
    });

    const collar = new THREE.Mesh(new THREE.TorusGeometry(baseR, 0.052, 12, 28), emeraldFabricMat);
    collar.rotation.x = Math.PI / 2 + 0.12;
    collar.scale.set(rx / baseR, rz / baseR, 1);
    hoodieGroup.add(collar);

    const collarTrim = new THREE.Mesh(new THREE.TorusGeometry(baseR + 0.032, 0.012, 8, 28), neonGreenMat);
    collarTrim.rotation.x = Math.PI / 2 + 0.12;
    collarTrim.scale.set(rx / baseR, rz / baseR, 1);
    collarTrim.position.y = 0.025;
    hoodieGroup.add(collarTrim);

    const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), neonGreenMat);
    clasp.scale.set(1.05, 1.05, 0.42);
    clasp.position.set(0, -0.02, rz + 0.04);
    hoodieGroup.add(clasp);

    for (const side of [-1, 1]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 8), silverMetalMat);
      cord.position.set(side * 0.068, -0.13, rz + 0.035);
      cord.rotation.z = side * 0.1;
      hoodieGroup.add(cord);

      const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.038, 8), neonGreenMat);
      aglet.position.set(side * 0.078, -0.23, rz + 0.035);
      hoodieGroup.add(aglet);
    }

    // Flowing Founder Cyber Cape: drapes cleanly behind real backSurfaceZ (or over quadruped back!)
    const capeW = THREE.MathUtils.clamp(a.torsoW * 0.92, 0.42, 0.82);
    const capeH = a.archetype === "quadruped"
      ? THREE.MathUtils.clamp(a.bd * 0.62, 0.5, 0.92)
      : THREE.MathUtils.clamp(a.neckY - a.minY - 0.14, 0.52, 0.98);
    const capeGeo = new THREE.PlaneGeometry(capeW, capeH, 8, 10);
    const posAttr = capeGeo.attributes.position as THREE.BufferAttribute;
    const basePositions = new Float32Array(posAttr.array.length);

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const u = (capeH / 2 - y) / capeH; // 0 = collar top, 1 = bottom hem
      const flare = 0.72 + u * 0.45;
      const nx = x * flare;
      const nz = -u * 0.32 - Math.cos((x / (capeW * 0.5)) * Math.PI * 0.5) * 0.06 * (1 - u * 0.35);
      posAttr.setXYZ(i, nx, y, nz);
    }
    posAttr.needsUpdate = true;
    basePositions.set(posAttr.array);

    const capeMesh = new THREE.Mesh(capeGeo, emeraldFabricMat);
    if (a.archetype === "quadruped") {
      // Superhero cape flowing horizontally over quadruped spine!
      capeMesh.rotation.x = -Math.PI * 0.38;
      capeMesh.position.set(0, (a.backTopY + 0.05) - chestPivotPos.y, -rz * 0.85 - capeH * 0.28);
    } else {
      // Drapes cleanly JUST behind real backSurfaceZ so zero torso clipping!
      const capeBackZ = Math.min(-rz * 0.85, (a.backSurfaceZ - 0.04) - chestPivotPos.z);
      capeMesh.position.set(0, -capeH * 0.48, capeBackZ);
    }
    hoodieGroup.add(capeMesh);

    chestPivot.add(hoodieGroup);

    updaters.push((t, isExcited) => {
      const waveSpeed = isExcited ? 12 : 4.2;
      const waveAmp = isExcited ? 0.085 : 0.038;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = basePositions[i * 3];
        const by = basePositions[i * 3 + 1];
        const bz = basePositions[i * 3 + 2];
        const u = (capeH / 2 - by) / capeH;
        const ripple = Math.sin(t * waveSpeed - u * 5.0 + bx * 3.2) * waveAmp * u;
        posAttr.setZ(i, bz + ripple - (isExcited ? u * 0.12 : 0));
      }
      posAttr.needsUpdate = true;
    });
  }

  // 5. CYBER JETPACK 3D — Bolted flush to real back surface (or horizontal turbo saddle on quadrupeds!)
  if (hasJetpack) {
    const jpGroup = new THREE.Group();
    const jpScale = THREE.MathUtils.clamp(a.torsoW / 0.62, 0.62, 1.05);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.15), darkMetalMat);
    jpGroup.add(body);

    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.045, 16), neonGreenMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.02, -0.082);
    jpGroup.add(core);

    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.03), silverMetalMat);
      fin.position.set(side * 0.24, 0.06, -0.02);
      fin.rotation.z = side * -0.35;
      jpGroup.add(fin);
    }

    const outerFlames: THREE.Mesh[] = [];
    const innerFlames: THREE.Mesh[] = [];
    const outerFlameMat = new THREE.MeshBasicMaterial({ color: 0x00f099, transparent: true, opacity: 0.82 });
    const innerFlameMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.95 });

    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.098, 0.44, 16), silverMetalMat);
      pod.position.set(side * 0.145, 0.02, -0.035);
      jpGroup.add(pod);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), darkMetalMat);
      cap.position.set(side * 0.145, 0.24, -0.035);
      jpGroup.add(cap);

      const band = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.013, 8, 18), neonGreenMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(side * 0.145, 0.1, -0.035);
      jpGroup.add(band);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.09, 0.1, 14), darkMetalMat);
      nozzle.position.set(side * 0.145, -0.22, -0.035);
      jpGroup.add(nozzle);

      const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.36, 12), outerFlameMat);
      outerFlame.rotation.x = Math.PI;
      outerFlame.position.set(side * 0.145, -0.44, -0.035);
      jpGroup.add(outerFlame);
      outerFlames.push(outerFlame);

      const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.22, 10), innerFlameMat);
      innerFlame.rotation.x = Math.PI;
      innerFlame.position.set(side * 0.145, -0.38, -0.035);
      jpGroup.add(innerFlame);
      innerFlames.push(innerFlame);
    }

    jpGroup.scale.setScalar(jpScale);
    if (a.archetype === "quadruped") {
      // Horizontal twin-jet booster mounted cleanly atop the quadruped's back!
      jpGroup.position.set(
        a.cx - chestPivotPos.x,
        (a.backTopY + 0.08 * jpScale) - chestPivotPos.y,
        (a.cz - a.bd * 0.05) - chestPivotPos.z,
      );
      jpGroup.rotation.x = Math.PI * 0.44;
    } else {
      // Flush upright mount directly on the pet's real back surface!
      jpGroup.position.set(
        a.cx - chestPivotPos.x,
        a.backY - chestPivotPos.y,
        (a.backSurfaceZ - 0.07 * jpScale) - chestPivotPos.z,
      );
      jpGroup.rotation.x = 0.12;
    }
    chestPivot.add(jpGroup);

    updaters.push((t, isExcited) => {
      const thrust = isExcited ? 1.8 : 1.0;
      outerFlames.forEach((f, idx) => {
        const flicker = 0.82 + Math.sin(t * 36 + idx * 2.1) * 0.26;
        const sy = thrust * flicker;
        f.scale.set(1 + (isExcited ? 0.2 : 0), sy, 1 + (isExcited ? 0.2 : 0));
        f.position.y = -0.27 - 0.16 * sy;
      });
      innerFlames.forEach((f, idx) => {
        const flicker = 0.85 + Math.cos(t * 42 + idx * 1.7) * 0.24;
        const sy = thrust * flicker;
        f.scale.set(1, sy, 1);
        f.position.y = -0.26 - 0.1 * sy;
      });
    });
  }

  // 6. MATRIX AURA 3D — Clean orbital rings around torso/waist (never blocks face or clips canvas!)
  if (hasAura) {
    const auraGroup = new THREE.Group();
    const auraR = THREE.MathUtils.clamp(Math.max(a.bw, a.bd) * 0.62, 0.72, 0.96);

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(auraR, 0.016, 10, 56),
      new THREE.MeshBasicMaterial({ color: 0x00f080, transparent: true, opacity: 0.72 }),
    );
    ring1.rotation.x = Math.PI * 0.48;
    auraGroup.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(auraR * 0.88, 0.012, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.52 }),
    );
    ring2.rotation.x = Math.PI * 0.42;
    ring2.rotation.y = Math.PI * 0.22;
    auraGroup.add(ring2);

    const shards: Array<{ mesh: THREE.Mesh; radius: number; speed: number; phase: number; yOff: number }> = [];
    const shardGeo = new THREE.OctahedronGeometry(0.04, 0);
    for (let i = 0; i < 10; i++) {
      const mat = i % 3 === 0 ? goldMat : neonGreenMat;
      const m = new THREE.Mesh(shardGeo, mat);
      const radius = auraR * (0.86 + (i % 3) * 0.1);
      const phase = (i / 10) * Math.PI * 2;
      const yOff = ((i % 5) - 2) * 0.14;
      auraGroup.add(m);
      shards.push({ mesh: m, radius, speed: 0.9 + (i % 3) * 0.35, phase, yOff });
    }

    // Center slightly below mid-body so rings frame torso/feet heroically without slicing face!
    auraGroup.position.set(a.cx, a.minY + a.bh * 0.38, a.cz);
    root.add(auraGroup);

    updaters.push((t, isExcited) => {
      const mult = isExcited ? 2.5 : 1.0;
      ring1.rotation.z = t * 0.85 * mult;
      ring1.rotation.y = t * 0.35 * mult;
      ring2.rotation.z = -t * 1.05 * mult;
      ring2.rotation.x = Math.PI * 0.42 + Math.sin(t * 1.4) * 0.1;
      for (const s of shards) {
        const ang = t * s.speed * mult + s.phase;
        s.mesh.position.set(
          Math.cos(ang) * s.radius,
          s.yOff + Math.sin(t * 2.5 + s.phase) * 0.1,
          Math.sin(ang) * s.radius,
        );
        s.mesh.rotation.y = t * 3 + s.phase;
        s.mesh.rotation.x = t * 2;
      }
    });
  }

  return {
    group: root,
    update(t: number, isExcited: boolean, rig?: PetRig | null) {
      if (rig && rig.hasBones) {
        const sp = getBoneDeltaRot(rig, "spine");
        const ch = getBoneDeltaRot(rig, "chest");
        const hd = getBoneDeltaRot(rig, "head");
        chestPivot.rotation.set(sp.x + ch.x, sp.y + ch.y, sp.z + ch.z);
        headPivot.rotation.set(sp.x + ch.x + hd.x, sp.y + ch.y + hd.y, sp.z + ch.z + hd.z);
      }
      for (const fn of updaters) fn(t, isExcited);
    },
    dispose() {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    },
  };
}
