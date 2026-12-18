import * as THREE from "three";
import type { PetSpecies } from "@/lib/xindepet";
import { getBoneDeltaRot, type PetRig } from "@/components/arcade/petSkeletonAnimator";

export type Pet3DAnchorProfile = {
  /** Normalized Y (0..1 of model height) for head crown base */
  crownY: number;
  /** Normalized Y for visor / eyes */
  eyeY: number;
  /** Normalized Y for headphones arch center */
  earY: number;
  /** Normalized Y for neck collar & cape top */
  neckY: number;
  /** Normalized Y for jetpack mount on back */
  backY: number;
  /** Scale multiplier for head-mounted accessories */
  headScale: number;
  /** Optional Z shift (in fraction of depth) for forward-leaning heads */
  headZShift: number;
};

const SPECIES_3D_ANCHORS: Record<PetSpecies, Pet3DAnchorProfile> = {
  tikus: { crownY: 0.96, eyeY: 0.72, earY: 0.74, neckY: 0.48, backY: 0.44, headScale: 0.95, headZShift: 0.04 },
  kerbau: { crownY: 0.94, eyeY: 0.7, earY: 0.73, neckY: 0.54, backY: 0.52, headScale: 1.0, headZShift: 0.1 },
  macan: { crownY: 0.95, eyeY: 0.72, earY: 0.75, neckY: 0.54, backY: 0.52, headScale: 0.95, headZShift: 0.08 },
  kelinci: { crownY: 0.96, eyeY: 0.61, earY: 0.63, neckY: 0.43, backY: 0.41, headScale: 0.88, headZShift: 0.02 },
  naga: { crownY: 0.95, eyeY: 0.76, earY: 0.78, neckY: 0.56, backY: 0.52, headScale: 0.92, headZShift: 0.06 },
  ular: { crownY: 0.96, eyeY: 0.8, earY: 0.8, neckY: 0.58, backY: 0.5, headScale: 0.92, headZShift: 0.06 },
  kuda: { crownY: 0.96, eyeY: 0.76, earY: 0.78, neckY: 0.56, backY: 0.52, headScale: 0.92, headZShift: 0.1 },
  kambing: { crownY: 0.95, eyeY: 0.72, earY: 0.74, neckY: 0.52, backY: 0.5, headScale: 0.95, headZShift: 0.08 },
  monyet: { crownY: 0.96, eyeY: 0.75, earY: 0.76, neckY: 0.52, backY: 0.48, headScale: 0.95, headZShift: 0.04 },
  ayam: { crownY: 0.97, eyeY: 0.76, earY: 0.77, neckY: 0.54, backY: 0.48, headScale: 0.88, headZShift: 0.05 },
  anjing: { crownY: 0.96, eyeY: 0.73, earY: 0.75, neckY: 0.5, backY: 0.48, headScale: 0.95, headZShift: 0.06 },
  babi: { crownY: 0.94, eyeY: 0.68, earY: 0.7, neckY: 0.48, backY: 0.48, headScale: 1.0, headZShift: 0.08 },
};

export type PetAccessories3DHandle = {
  group: THREE.Group;
  update: (t: number, isExcited: boolean, rig?: PetRig | null) => void;
  dispose: () => void;
};

/**
 * Builds and attaches real multi-part 3D PBR accessories directly onto a normalized 3D Cyber Pet
 * using its real measured Three.js Box3 bounds + species anchor calibration.
 * Shared by both LiveMeshPetAvatar (360° Pet Stage) and CyberDashGame (3D Runner Hoverboard).
 */
export function buildPetAccessories3D({
  equippedIds,
  bounds,
  species,
}: {
  equippedIds: string[];
  bounds: THREE.Box3;
  species: PetSpecies;
}): PetAccessories3DHandle {
  const root = new THREE.Group();
  root.name = "xindepet_accessories_3d";

  const anchor = SPECIES_3D_ANCHORS[species] || SPECIES_3D_ANCHORS.naga;
  const size = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const bw = Math.max(0.55, size.x);
  const bh = Math.max(0.85, size.y);
  const bd = Math.max(0.45, size.z);
  const minY = bounds.min.y;
  const maxY = bounds.max.y;
  const frontZ = Math.max(0.28, bounds.max.z);
  const backZ = Math.min(-0.26, bounds.min.z);
  const hs = anchor.headScale;
  const headZ = center.z + bd * anchor.headZShift;
  const headPivotPos = new THREE.Vector3(center.x, minY + bh * 0.76, headZ);
  const chestPivotPos = new THREE.Vector3(center.x, minY + bh * 0.56, center.z);

  // Dedicated skeletal-synced pivots so head accessories turn with head bone & back accessories move with chest bone!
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

  // Shared PBR Materials
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.18,
  });
  const neonGreenMat = new THREE.MeshStandardMaterial({
    color: 0x00ff88,
    emissive: 0x00ff88,
    emissiveIntensity: 1.35,
    metalness: 0.3,
    roughness: 0.15,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x0d1b14,
    emissive: 0x064e3b,
    emissiveIntensity: 0.25,
    metalness: 0.85,
    roughness: 0.28,
  });
  const silverMetalMat = new THREE.MeshStandardMaterial({
    color: 0xd1fae5,
    emissive: 0x10b981,
    emissiveIntensity: 0.15,
    metalness: 0.88,
    roughness: 0.22,
  });

  // 1. NEON CROWN 3D — 5-spire golden cyber crown + glowing emerald core gem
  if (hasCrown) {
    const crownGroup = new THREE.Group();
    const r = Math.min(0.32, Math.max(0.2, bw * 0.22)) * hs;

    const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.08, r * 0.94, 0.14, 24, 1, true), goldMat);
    band.material.side = THREE.DoubleSide;
    crownGroup.add(band);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.95, 0.028, 10, 28), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.065;
    crownGroup.add(rim);

    // 5 golden spires around the crown
    const spireCount = 5;
    for (let i = 0; i < spireCount; i++) {
      const a = (i / spireCount) * Math.PI * 2 + Math.PI / 2;
      const isCenter = i === 0;
      const spireH = isCenter ? 0.24 : 0.17;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(isCenter ? 0.065 : 0.052, spireH, 6), goldMat);
      spire.position.set(Math.cos(a) * r, 0.06 + spireH * 0.42, Math.sin(a) * r);
      spire.rotation.z = -Math.cos(a) * 0.18;
      spire.rotation.x = Math.sin(a) * 0.18;
      crownGroup.add(spire);

      // Tiny glowing neon orb on spire tip
      const orb = new THREE.Mesh(new THREE.SphereGeometry(isCenter ? 0.032 : 0.022, 8, 8), neonGreenMat);
      orb.position.set(Math.cos(a) * (r * 1.07), 0.08 + spireH * 0.9, Math.sin(a) * (r * 1.07));
      crownGroup.add(orb);
    }

    // Front emerald diamond gem
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), neonGreenMat);
    gem.scale.set(0.85, 1.25, 0.65);
    gem.position.set(0, 0.01, r * 1.06);
    crownGroup.add(gem);

    const baseCrownY = Math.min(maxY + 0.12, minY + bh * anchor.crownY + 0.07) - headPivotPos.y;
    crownGroup.position.set(0, baseCrownY, 0);
    crownGroup.rotation.z = -0.06;
    headPivot.add(crownGroup);

    updaters.push((t, isExcited) => {
      crownGroup.position.y = baseCrownY + Math.sin(t * (isExcited ? 10 : 3.2)) * 0.028;
      gem.rotation.y = t * 2.2;
      const pulse = 1 + Math.sin(t * 5) * 0.12;
      gem.scale.set(0.85 * pulse, 1.25 * pulse, 0.65 * pulse);
    });
  }

  // 2. CYBER VISOR 3D — Sleek snug holographic neon shades + slim titanium frame
  if (hasVisor) {
    const visorGroup = new THREE.Group();
    const vr = Math.min(0.32, Math.max(0.21, bw * 0.22)) * hs;

    const visorGlassMat = new THREE.MeshStandardMaterial({
      color: 0x00ff88,
      emissive: 0x00ff88,
      emissiveIntensity: 0.95,
      metalness: 0.35,
      roughness: 0.12,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    });

    // Curved front visor shield (snug arc facing +Z)
    const arcLen = Math.PI * 0.58;
    const shield = new THREE.Mesh(
      new THREE.CylinderGeometry(vr, vr, 0.125, 24, 1, true, -arcLen / 2, arcLen),
      visorGlassMat,
    );
    visorGroup.add(shield);

    // Slim dark titanium top & bottom frames
    const topBar = new THREE.Mesh(new THREE.TorusGeometry(vr, 0.014, 8, 24, arcLen), darkMetalMat);
    topBar.rotation.x = Math.PI / 2;
    topBar.rotation.z = Math.PI / 2 - arcLen / 2;
    topBar.position.y = 0.066;
    visorGroup.add(topBar);

    const botBar = new THREE.Mesh(new THREE.TorusGeometry(vr, 0.012, 8, 24, arcLen), darkMetalMat);
    botBar.rotation.x = Math.PI / 2;
    botBar.rotation.z = Math.PI / 2 - arcLen / 2;
    botBar.position.y = -0.066;
    visorGroup.add(botBar);

    // Glowing holographic scanline inside visor
    const scanBar = new THREE.Mesh(
      new THREE.CylinderGeometry(vr + 0.005, vr + 0.005, 0.018, 20, 1, true, -arcLen * 0.42, arcLen * 0.84),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    visorGroup.add(scanBar);

    // Slim side temple arms hugging head
    for (const side of [-1, 1]) {
      const armX = side * Math.sin(arcLen / 2) * vr;
      const armZ = Math.cos(arcLen / 2) * vr;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.036, vr * 0.78), darkMetalMat);
      arm.position.set(armX, 0.005, armZ - vr * 0.38);
      visorGroup.add(arm);

      const led = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), neonGreenMat);
      led.position.set(armX + side * 0.01, 0.005, armZ - 0.04);
      visorGroup.add(led);
    }

    const visorY = minY + bh * anchor.eyeY - headPivotPos.y;
    // Place visor glass snugly right across eye plane (no giant forward overhang!)
    const visorZ = frontZ * 0.62 - vr * 0.85 - headPivotPos.z;
    visorGroup.position.set(0, visorY, visorZ);
    headPivot.add(visorGroup);

    updaters.push((t, isExcited) => {
      scanBar.position.y = Math.sin(t * (isExcited ? 11 : 4.2)) * 0.038;
      visorGlassMat.emissiveIntensity = 0.85 + Math.sin(t * 5) * 0.25;
    });
  }

  // 3. NEON HEADPHONES 3D — Curved headband + twin metallic ear-cups + pulsing neon LED rings + mic
  if (hasHeadphones) {
    const hpGroup = new THREE.Group();
    const spanR = Math.min(0.56, Math.max(0.36, bw * 0.4)) * hs;

    // Overhead headband arch
    const arch = new THREE.Mesh(new THREE.TorusGeometry(spanR, 0.044, 10, 28, Math.PI), darkMetalMat);
    hpGroup.add(arch);

    // Subtle neon strip along top of headband
    const archGlow = new THREE.Mesh(new THREE.TorusGeometry(spanR + 0.025, 0.014, 8, 24, Math.PI * 0.7), neonGreenMat);
    archGlow.rotation.z = Math.PI * 0.15;
    hpGroup.add(archGlow);

    const pulseRings: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const cupGroup = new THREE.Group();
      cupGroup.position.set(side * spanR, -0.02, 0);

      // Soft inner cushion
      const cushion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.145, 0.055, 20),
        new THREE.MeshStandardMaterial({ color: 0x052e16, roughness: 0.7, metalness: 0.2 }),
      );
      cushion.rotation.z = Math.PI / 2;
      cushion.position.x = -side * 0.025;
      cupGroup.add(cushion);

      // Metallic outer shell
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.095, 20), darkMetalMat);
      shell.rotation.z = Math.PI / 2;
      shell.position.x = side * 0.02;
      cupGroup.add(shell);

      // Glowing neon LED ring on outside of ear-cup
      const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.02, 10, 24), neonGreenMat);
      ledRing.rotation.y = Math.PI / 2;
      ledRing.position.x = side * 0.072;
      cupGroup.add(ledRing);
      pulseRings.push(ledRing);

      // Silver center cap
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 14), silverMetalMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = side * 0.07;
      cupGroup.add(cap);

      hpGroup.add(cupGroup);
    }

    // Cyber boom mic curving from left ear-cup toward mouth
    const micArm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), darkMetalMat);
    micArm.position.set(-spanR + 0.06, -0.14, 0.14);
    micArm.rotation.x = Math.PI / 2.6;
    micArm.rotation.z = -0.35;
    hpGroup.add(micArm);

    const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), neonGreenMat);
    micTip.position.set(-spanR + 0.15, -0.2, 0.28);
    hpGroup.add(micTip);

    const earY = minY + bh * anchor.earY - headPivotPos.y;
    hpGroup.position.set(0, earY, 0);
    headPivot.add(hpGroup);

    updaters.push((t, isExcited) => {
      const beat = 1 + Math.sin(t * (isExcited ? 16 : 6.2)) * (isExcited ? 0.14 : 0.06);
      for (const ring of pulseRings) {
        ring.scale.setScalar(beat);
      }
    });
  }

  // 4. FOUNDER HOODIE 3D — Cyber Tech-Collar + Glowing Drawstrings + Flowing Cyber Cape
  if (hasHoodie) {
    const hoodieGroup = new THREE.Group();
    const collarR = Math.min(0.46, Math.max(0.28, bw * 0.33));

    const emeraldFabricMat = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x047857,
      emissiveIntensity: 0.35,
      metalness: 0.35,
      roughness: 0.45,
      side: THREE.DoubleSide,
    });

    // Armored Cyber Collar around neck/shoulders
    const collar = new THREE.Mesh(new THREE.TorusGeometry(collarR, 0.068, 12, 28), emeraldFabricMat);
    collar.rotation.x = Math.PI / 2 + 0.14;
    hoodieGroup.add(collar);

    const collarNeonTrim = new THREE.Mesh(new THREE.TorusGeometry(collarR + 0.04, 0.015, 8, 28), neonGreenMat);
    collarNeonTrim.rotation.x = Math.PI / 2 + 0.14;
    collarNeonTrim.position.y = 0.03;
    hoodieGroup.add(collarNeonTrim);

    // Front XindeLabs glowing clasp badge + twin hoodie drawstrings
    const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), neonGreenMat);
    clasp.scale.set(1.1, 1.1, 0.45);
    clasp.position.set(0, -0.02, collarR + 0.05);
    hoodieGroup.add(clasp);

    for (const side of [-1, 1]) {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.24, 8), silverMetalMat);
      cord.position.set(side * 0.085, -0.15, collarR + 0.04);
      cord.rotation.z = side * 0.12;
      hoodieGroup.add(cord);

      const aglet = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.045, 8), neonGreenMat);
      aglet.position.set(side * 0.1, -0.27, collarR + 0.04);
      hoodieGroup.add(aglet);
    }

    // Flowing Founder Cyber Cape draping behind the pet's back
    const capeW = Math.min(0.95, Math.max(0.62, bw * 0.72));
    const capeH = Math.min(1.05, Math.max(0.68, bh * 0.56));
    const capeGeo = new THREE.PlaneGeometry(capeW, capeH, 8, 10);
    const posAttr = capeGeo.attributes.position as THREE.BufferAttribute;
    const basePositions = new Float32Array(posAttr.array.length);
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      // u = 0 at top of cape (y = +capeH/2), u = 1 at bottom hem
      const u = (capeH / 2 - y) / capeH;
      // Taper slightly narrower at shoulders, flare out at bottom
      const flare = 0.68 + u * 0.52;
      const nx = x * flare;
      // Curve gently backwards away from the body
      const nz = -u * 0.34 - Math.cos((x / (capeW * 0.5)) * Math.PI * 0.5) * 0.08 * (1 - u * 0.4);
      posAttr.setXYZ(i, nx, y, nz);
    }
    posAttr.needsUpdate = true;
    basePositions.set(posAttr.array);

    const capeMesh = new THREE.Mesh(capeGeo, emeraldFabricMat);
    capeMesh.position.set(0, -capeH * 0.46, -collarR * 0.78);
    hoodieGroup.add(capeMesh);

    // Glowing bottom hem trim bar
    const hemTrim = new THREE.Mesh(new THREE.BoxGeometry(capeW * 1.1, 0.025, 0.025), neonGreenMat);
    hemTrim.position.set(0, -capeH * 0.94, -collarR * 0.78 - 0.34);
    hoodieGroup.add(hemTrim);

    const neckY = minY + bh * anchor.neckY - chestPivotPos.y;
    hoodieGroup.position.set(0, neckY, 0);
    chestPivot.add(hoodieGroup);

    updaters.push((t, isExcited) => {
      const waveSpeed = isExcited ? 12 : 4.2;
      const waveAmp = isExcited ? 0.1 : 0.045;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = basePositions[i * 3];
        const by = basePositions[i * 3 + 1];
        const bz = basePositions[i * 3 + 2];
        const u = (capeH / 2 - by) / capeH;
        const ripple = Math.sin(t * waveSpeed - u * 5.2 + bx * 3.5) * waveAmp * u;
        posAttr.setZ(i, bz + ripple - (isExcited ? u * 0.14 : 0));
      }
      posAttr.needsUpdate = true;
      hemTrim.position.z = -collarR * 0.78 - 0.34 + Math.sin(t * waveSpeed - 5.2) * waveAmp - (isExcited ? 0.14 : 0);
    });
  }

  // 5. CYBER JETPACK 3D — Twin bio-mech rocket thrusters + glowing core + animated plasma flames!
  if (hasJetpack) {
    const jpGroup = new THREE.Group();

    // Central backpack chassis
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.18), darkMetalMat);
    jpGroup.add(body);

    // Glowing emerald reactor core in the middle of the jetpack
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 16), neonGreenMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.03, -0.095);
    jpGroup.add(core);

    // Small cyber stabilizer wings on sides of jetpack
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.035), silverMetalMat);
      fin.position.set(side * 0.29, 0.08, -0.02);
      fin.rotation.z = side * -0.35;
      jpGroup.add(fin);
    }

    const outerFlames: THREE.Mesh[] = [];
    const innerFlames: THREE.Mesh[] = [];
    const outerFlameMat = new THREE.MeshBasicMaterial({
      color: 0x00ffaa,
      transparent: true,
      opacity: 0.82,
    });
    const innerFlameMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.95,
    });

    // Twin cylindrical rocket pods + nozzles + animated plasma cones
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.5, 16), silverMetalMat);
      pod.position.set(side * 0.17, 0.02, -0.04);
      jpGroup.add(pod);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), darkMetalMat);
      cap.position.set(side * 0.17, 0.27, -0.04);
      jpGroup.add(cap);

      const band = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.015, 8, 18), neonGreenMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(side * 0.17, 0.12, -0.04);
      jpGroup.add(band);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.12, 14), darkMetalMat);
      nozzle.position.set(side * 0.17, -0.26, -0.04);
      jpGroup.add(nozzle);

      // Outer plasma exhaust cone (points downward)
      const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.42, 12), outerFlameMat);
      outerFlame.rotation.x = Math.PI;
      outerFlame.position.set(side * 0.17, -0.5, -0.04);
      jpGroup.add(outerFlame);
      outerFlames.push(outerFlame);

      // Inner white-hot plasma cone
      const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.26, 10), innerFlameMat);
      innerFlame.rotation.x = Math.PI;
      innerFlame.position.set(side * 0.17, -0.43, -0.04);
      jpGroup.add(innerFlame);
      innerFlames.push(innerFlame);
    }

    const backY = minY + bh * anchor.backY - chestPivotPos.y;
    const mountZ = backZ - 0.1 - chestPivotPos.z;
    jpGroup.position.set(0, backY, mountZ);
    jpGroup.rotation.x = 0.14;
    chestPivot.add(jpGroup);

    updaters.push((t, isExcited) => {
      const thrust = isExcited ? 1.85 : 1.0;
      outerFlames.forEach((f, idx) => {
        const flicker = 0.8 + Math.sin(t * 36 + idx * 2.1) * 0.28;
        const sy = thrust * flicker;
        f.scale.set(1 + (isExcited ? 0.22 : 0), sy, 1 + (isExcited ? 0.22 : 0));
        f.position.y = -0.32 - 0.18 * sy;
      });
      innerFlames.forEach((f, idx) => {
        const flicker = 0.85 + Math.cos(t * 42 + idx * 1.7) * 0.25;
        const sy = thrust * flicker;
        f.scale.set(1, sy, 1);
        f.position.y = -0.31 - 0.11 * sy;
      });
    });
  }

  // 6. MATRIX AURA 3D — Dual counter-rotating gyroscopic hologram rings + 12 orbiting cyber shards
  if (hasAura) {
    const auraGroup = new THREE.Group();
    const auraR = Math.max(1.05, Math.max(bw, bh, bd) * 0.66);

    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(auraR, 0.022, 10, 56),
      new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.72 }),
    );
    ring1.rotation.x = Math.PI * 0.38;
    auraGroup.add(ring1);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(auraR * 0.88, 0.016, 10, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.58 }),
    );
    ring2.rotation.x = -Math.PI * 0.34;
    ring2.rotation.y = Math.PI * 0.25;
    auraGroup.add(ring2);

    const shards: Array<{ mesh: THREE.Mesh; radius: number; speed: number; phase: number; yOff: number }> = [];
    const shardGeo = new THREE.OctahedronGeometry(0.055, 0);
    for (let i = 0; i < 12; i++) {
      const mat = i % 3 === 0 ? goldMat : neonGreenMat;
      const m = new THREE.Mesh(shardGeo, mat);
      const radius = auraR * (0.82 + (i % 3) * 0.14);
      const phase = (i / 12) * Math.PI * 2;
      const yOff = ((i % 5) - 2) * 0.22;
      auraGroup.add(m);
      shards.push({ mesh: m, radius, speed: 0.9 + (i % 3) * 0.35, phase, yOff });
    }

    auraGroup.position.set(center.x, minY + bh * 0.52, center.z);
    root.add(auraGroup);

    updaters.push((t, isExcited) => {
      const mult = isExcited ? 2.6 : 1.0;
      ring1.rotation.z = t * 0.85 * mult;
      ring1.rotation.y = t * 0.45 * mult;
      ring2.rotation.z = -t * 1.05 * mult;
      ring2.rotation.x = -Math.PI * 0.34 + Math.sin(t * 1.4) * 0.22;
      for (const s of shards) {
        const a = t * s.speed * mult + s.phase;
        s.mesh.position.set(
          Math.cos(a) * s.radius,
          s.yOff + Math.sin(t * 2.5 + s.phase) * 0.14,
          Math.sin(a) * s.radius,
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
