"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { petSpriteUrl, type PetSpecies } from "@/lib/xindepet";
import { playGameSound } from "@/components/CelebrationOverlay";
import { buildPetAccessories3D, type PetAccessories3DHandle } from "@/components/arcade/petAccessories3D";
import {
  animatePetRigRun,
  enhancePetPBRMaterials,
  extractPetRig,
  type PetRig,
} from "@/components/arcade/petSkeletonAnimator";

type EntityKind = "coin" | "shield" | "low_barrier" | "laser_gate" | "cyber_train";

type WorldEntity = {
  kind: EntityKind;
  lane: number; // 0, 1, 2
  mesh: THREE.Object3D;
  collected?: boolean;
};

type BurstParticle = {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
};

const LANE_X = [-2.6, 0, 2.6];

export function CyberDashGame({
  petName,
  species,
  stage = 1,
  equippedAccessories = [],
  eventMultiplier = 1,
  onFinish,
  onCancel,
}: {
  petName: string;
  species: PetSpecies;
  stage?: 1 | 2 | 3 | number;
  equippedAccessories?: string[];
  eventMultiplier?: number;
  onFinish: (result: { score: number; rawCoins: number }) => void;
  onCancel: () => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<{
    moveLane: (delta: -1 | 1) => void;
    jump: () => void;
    slide: () => void;
  }>({
    moveLane: () => {},
    jump: () => {},
    slide: () => {},
  });

  const [phase, setPhase] = useState<"ready" | "playing" | "ended">("ready");
  const [hud, setHud] = useState({ coins: 0, score: 0, shield: false, speed: 1, combo: 0 });

  useEffect(() => {
    if (phase !== "playing") return;
    const container = mountRef.current;
    if (!container) return;

    // 1. Setup Three.js 3D Scene, Camera & Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040b08);
    scene.fog = new THREE.FogExp2(0x040b08, 0.022);

    const width = container.clientWidth || 420;
    const height = container.clientHeight || 740;
    const aspect = width / height;
    // Wider vertical FOV on tall portrait phone screens so all 3 lanes stay crisp and readable!
    const camera = new THREE.PerspectiveCamera(aspect < 0.85 ? 74 : 62, aspect, 0.1, 140);
    camera.position.set(0, aspect < 0.85 ? 5.2 : 4.4, aspect < 0.85 ? 9.2 : 7.6);
    camera.lookAt(0, 1.4, -10);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Studio IBL Reflections so pet armor colors stay solid & vivid on the highway
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    // 2. Balanced High-Contrast Studio + Cyber Rim Lighting
    scene.add(new THREE.HemisphereLight(0xf1f5f9, 0x0f172a, 0.65));
    const dirLight = new THREE.DirectionalLight(0xfffdf8, 1.95);
    dirLight.position.set(6, 14, 9);
    scene.add(dirLight);
    const neonLight = new THREE.PointLight(0x00ff88, 1.5, 26);
    neonLight.position.set(0, 3.2, -3.5);
    scene.add(neonLight);

    // 3. 3D Cyber Highway + Glowing Lane Rails
    const roadGeo = new THREE.PlaneGeometry(10.5, 160);
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x07150f,
      roughness: 0.7,
      metalness: 0.35,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.z = -62;
    scene.add(road);

    // Lane divider glowing lines
    const railMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 });
    [-4.2, -1.3, 1.3, 4.2].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 160), railMat);
      rail.position.set(rx, 0.03, -62);
      scene.add(rail);
    });

    // Moving highway speed markers
    const dashes: THREE.Mesh[] = [];
    const dashGeo = new THREE.BoxGeometry(0.14, 0.04, 1.8);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.55 });
    for (let z = 6; z > -110; z -= 6) {
      [-2.6, 0, 2.6].forEach((lx) => {
        const d = new THREE.Mesh(dashGeo, dashMat);
        d.position.set(lx, 0.02, z);
        scene.add(d);
        dashes.push(d);
      });
    }

    // 4. 3D Cyberpunk City Skyscrapers scrolling on both sides
    const buildings: THREE.Group[] = [];
    const bMat = new THREE.MeshStandardMaterial({ color: 0x081a12, roughness: 0.5, metalness: 0.6 });
    const winGreen = new THREE.MeshBasicMaterial({ color: 0x00ff88 });
    const winCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    for (let i = 0; i < 26; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const g = new THREE.Group();
      const bw = 2.6 + (i % 3) * 0.9;
      const bh = 7 + (i % 5) * 3.6;
      const bd = 4.2;
      const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
      body.position.y = bh / 2;
      g.add(body);

      // Vertical neon strip on building edge
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, bh * 0.85, 0.14),
        i % 3 === 0 ? winCyan : winGreen,
      );
      strip.position.set(-side * (bw / 2 + 0.05), bh * 0.5, bd / 2);
      g.add(strip);

      g.position.set(side * (8.4 + (i % 2) * 1.8), 0, -i * 5.2 + 8);
      scene.add(g);
      buildings.push(g);
    }

    // 5. Player 3D Sprinting Cyber Pet (with GPU Running Stride + Kinetic Physics + 3D Accessories!)
    const playerGroup = new THREE.Group();

    // Soft ground contact shadow & subtle speed glow under feet (shrinks when jumping!)
    const groundShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.85, 24),
      new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.28, side: THREE.DoubleSide }),
    );
    groundShadow.rotation.x = -Math.PI / 2;
    groundShadow.position.y = 0.05;
    playerGroup.add(groundShadow);

    // Load exact original Cyber Pet artwork as fallback sprite, AND auto-upgrade to real animated 3D .glb!
    const safeStg = stage >= 3 ? 3 : stage === 2 ? 2 : 1;
    const texLoader = new THREE.TextureLoader();
    const petTex = texLoader.load(petSpriteUrl(species, safeStg));
    petTex.colorSpace = THREE.SRGBColorSpace;
    const petSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: petTex }));
    petSprite.scale.set(1.9, 1.6, 1);
    petSprite.position.y = 1.15;
    playerGroup.add(petSprite);

    const glbHolder = new THREE.Group();
    glbHolder.position.y = 0.08;
    glbHolder.rotation.y = Math.PI; // face forward down the 3D cyber highway!
    playerGroup.add(glbHolder);

    // Shared GPU Vertex-Shader Uniforms so the 3D pet mesh visibly sprints with alternating left/right leg kicks!
    const runUniforms = {
      uRunPhase: { value: 0 },
      uRunAmp: { value: 1 },
      uJumpAmt: { value: 0 },
      uSlideAmt: { value: 0 },
    };

    let accHandle: PetAccessories3DHandle | null = null;
    let petRig: PetRig | null = null;
    const glbPath = `/pets/${species}-s${safeStg}.glb`;
    new GLTFLoader().load(
      glbPath,
      (gltf) => {
        const m = gltf.scene;
        enhancePetPBRMaterials(m, maxAniso, species, safeStg);
        const box = new THREE.Box3().setFromObject(m);
        const sz = box.getSize(new THREE.Vector3());
        const scale = 1.85 / (Math.max(sz.x, sz.y, sz.z) || 1);
        m.scale.setScalar(scale);
        const center = box.getCenter(new THREE.Vector3());
        m.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

        // Prefer real embedded 3D Skeleton Rig (THREE.SkinnedMesh + Bones); fallback to GPU vertex shader only if unrigged
        petRig = extractPetRig(m);
        if (!petRig.hasBones) {
          m.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;
          mesh.geometry.computeBoundingBox();
          const gb = mesh.geometry.boundingBox;
          if (!gb) return;
          const gSize = gb.getSize(new THREE.Vector3());
          const gCenter = gb.getCenter(new THREE.Vector3());
          const minY = gb.min.y;
          const height = Math.max(0.01, gSize.y);
          const kickOnZ = gSize.z >= gSize.x * 0.7 ? 1.0 : 0.0;

          const patchMat = (mat: THREE.Material) => {
            const cloned = mat.clone();
            cloned.onBeforeCompile = (shader) => {
              shader.uniforms.uRunPhase = runUniforms.uRunPhase;
              shader.uniforms.uRunAmp = runUniforms.uRunAmp;
              shader.uniforms.uJumpAmt = runUniforms.uJumpAmt;
              shader.uniforms.uSlideAmt = runUniforms.uSlideAmt;
              shader.uniforms.uMinY = { value: minY };
              shader.uniforms.uHeight = { value: height };
              shader.uniforms.uCenterX = { value: gCenter.x };
              shader.uniforms.uCenterZ = { value: gCenter.z };
              shader.uniforms.uKickOnZ = { value: kickOnZ };

              shader.vertexShader =
                `
                uniform float uRunPhase;
                uniform float uRunAmp;
                uniform float uJumpAmt;
                uniform float uSlideAmt;
                uniform float uMinY;
                uniform float uHeight;
                uniform float uCenterX;
                uniform float uCenterZ;
                uniform float uKickOnZ;
                ` + shader.vertexShader;

              shader.vertexShader = shader.vertexShader.replace(
                "#include <begin_vertex>",
                `#include <begin_vertex>
                float _ny = clamp((transformed.y - uMinY) / max(0.001, uHeight), 0.0, 1.0);
                float _legMask = smoothstep(0.48, 0.08, _ny);
                float _upperMask = smoothstep(0.42, 0.92, _ny);
                float _sideCoord = mix(transformed.z - uCenterZ, transformed.x - uCenterX, uKickOnZ);
                float _side = _sideCoord >= 0.0 ? 1.0 : -1.0;
                float _legPhase = uRunPhase + (_side > 0.0 ? 0.0 : 3.1415926);
                float _kick = sin(_legPhase) * 0.25 * uHeight * _legMask * uRunAmp;
                float _lift = max(0.0, cos(_legPhase)) * 0.14 * uHeight * _legMask * uRunAmp;
                float _twist = sin(uRunPhase) * 0.065 * uHeight * _upperMask * uRunAmp;
                float _lean = (0.11 * uHeight * _upperMask * uRunAmp) - (0.24 * uHeight * _upperMask * uSlideAmt);
                transformed.y += _lift + (0.12 * uHeight * _legMask * uJumpAmt);
                if (uKickOnZ > 0.5) {
                  transformed.z += _kick + _lean;
                  transformed.x += _twist;
                } else {
                  transformed.x += _kick + _lean;
                  transformed.z += _twist;
                }
                `,
              );
            };
            cloned.customProgramCacheKey = () => `cyberdash_run_${minY.toFixed(2)}_${kickOnZ}`;
            return cloned;
          };

          if (Array.isArray(mesh.material)) {
            mesh.material = mesh.material.map(patchMat);
          } else if (mesh.material) {
            mesh.material = patchMat(mesh.material);
          }
          });
        }

        glbHolder.add(m);
        petSprite.visible = false;

        if (equippedAccessories.length > 0) {
          const savedRot = glbHolder.rotation.y;
          glbHolder.rotation.y = 0;
          glbHolder.updateMatrixWorld(true);
          const normBox = new THREE.Box3().setFromObject(m);
          accHandle = buildPetAccessories3D({
            equippedIds: equippedAccessories,
            bounds: normBox,
            species,
            model: m,
          });
          glbHolder.add(accHandle.group);
          glbHolder.rotation.y = savedRot;
        }
      },
      undefined,
      () => {},
    );

    // Shield Sphere (hidden unless active)
    const shieldSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 18, 14),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        wireframe: true,
        transparent: true,
        opacity: 0.55,
      }),
    );
    shieldSphere.position.y = 1.15;
    shieldSphere.visible = false;
    playerGroup.add(shieldSphere);

    playerGroup.position.set(0, 0, 1.2);
    scene.add(playerGroup);

    // 6. Reusable Geometries & Materials for Obstacles / Coins / Particles
    const coinGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 16);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.55,
      metalness: 0.85,
      roughness: 0.2,
    });
    const shieldGeo = new THREE.OctahedronGeometry(0.48, 0);
    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.7,
    });
    const lowBarGeo = new THREE.BoxGeometry(2.1, 0.95, 0.55);
    const lowBarMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.5,
    });
    const trainGeo = new THREE.BoxGeometry(2.15, 2.5, 4.6);
    const trainMat = new THREE.MeshStandardMaterial({
      color: 0xbe123c,
      emissive: 0x881337,
      emissiveIntensity: 0.45,
      metalness: 0.6,
      roughness: 0.3,
    });
    const particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);

    const entities: WorldEntity[] = [];
    const particles: BurstParticle[] = [];

    function spawnBurst(pos: THREE.Vector3, colorHex: number, count = 12) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(particleGeo, mat);
        m.position.copy(pos);
        scene.add(m);
        particles.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 7,
          vy: 1.5 + Math.random() * 5,
          vz: (Math.random() - 0.5) * 6,
          life: 0.55 + Math.random() * 0.25,
        });
      }
    }

    function spawnPattern() {
      const zStart = -92;
      const roll = Math.random();

      // Coin line in a random lane (super satisfying Subway Surfers coin trail!)
      const coinLane = Math.floor(Math.random() * 3);
      for (let k = 0; k < 4; k++) {
        const c = new THREE.Mesh(coinGeo, coinMat);
        c.rotation.z = Math.PI / 2;
        c.position.set(LANE_X[coinLane], 1.0, zStart - k * 2.4);
        scene.add(c);
        entities.push({ kind: "coin", lane: coinLane, mesh: c });
      }

      // Spawn 1 or 2 obstacles in other lanes (always leaving at least 1 clear path!)
      const obsLane = (coinLane + 1 + Math.floor(Math.random() * 2)) % 3;
      if (roll < 0.35) {
        // Low Barrier (can jump over!)
        const bar = new THREE.Mesh(lowBarGeo, lowBarMat);
        bar.position.set(LANE_X[obsLane], 0.48, zStart);
        scene.add(bar);
        entities.push({ kind: "low_barrier", lane: obsLane, mesh: bar });
      } else if (roll < 0.68) {
        // High Laser Gate (can slide under!)
        const gate = new THREE.Group();
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155 });
        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.25), pillarMat);
        pL.position.set(-1.0, 1.4, 0);
        const pR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.25), pillarMat);
        pR.position.set(1.0, 1.4, 0);
        const beam = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.75, 0.3),
          new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
        );
        beam.position.set(0, 1.85, 0);
        gate.add(pL, pR, beam);
        gate.position.set(LANE_X[obsLane], 0, zStart);
        scene.add(gate);
        entities.push({ kind: "laser_gate", lane: obsLane, mesh: gate });
      } else {
        // Tall Cyber Train (must dodge left/right!)
        const train = new THREE.Group();
        const body = new THREE.Mesh(trainGeo, trainMat);
        body.position.y = 1.25;
        const headlight = new THREE.Mesh(
          new THREE.BoxGeometry(1.6, 0.35, 0.1),
          new THREE.MeshBasicMaterial({ color: 0xfef08a }),
        );
        headlight.position.set(0, 0.85, 2.34);
        train.add(body, headlight);
        train.position.set(LANE_X[obsLane], 0, zStart - 1.5);
        scene.add(train);
        entities.push({ kind: "cyber_train", lane: obsLane, mesh: train });
      }

      // Occasional Shield orb
      if (Math.random() < 0.18) {
        const sLane = (obsLane + 1) % 3;
        const sh = new THREE.Mesh(shieldGeo, shieldMat);
        sh.position.set(LANE_X[sLane], 1.15, zStart - 6);
        scene.add(sh);
        entities.push({ kind: "shield", lane: sLane, mesh: sh });
      }
    }

    // 7. Player Physics State (Lane, Jump, Slide, Kinetic Run Cycle)
    let targetLane = 1;
    let playerY = 0;
    let vy = 0;
    let slideTimer = 0;
    let runPhase = 0;
    let stepSparkTimer = 0;
    let jumpFlip = 0;
    let landSquash = 0;
    let wasInAir = false;
    let coins = 0;
    let score = 0;
    let combo = 0;
    let shield = false;
    let shake = 0;
    let elapsed = 0;
    let spawnAcc = 0;
    let finished = false;

    const moveLane = (delta: -1 | 1) => {
      targetLane = Math.max(0, Math.min(2, targetLane + delta));
    };
    const jump = () => {
      if (playerY <= 0.05) {
        vy = 12.2;
        slideTimer = 0;
        jumpFlip = 1.0; // triggers smooth 360° mid-air front-flip!
        spawnBurst(new THREE.Vector3(playerGroup.position.x, 0.25, playerGroup.position.z + 0.2), 0x00ff88, 6);
        playGameSound("correct", false);
      }
    };
    const slide = () => {
      slideTimer = 0.65;
      if (playerY > 0.1) vy = -15; // fast slam down!
    };
    actionsRef.current = { moveLane, jump, slide };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") moveLane(-1);
      else if (k === "arrowright" || k === "d") moveLane(1);
      else if (k === "arrowup" || k === "w" || k === " ") {
        e.preventDefault();
        jump();
      } else if (k === "arrowdown" || k === "s") {
        e.preventDefault();
        slide();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    // 4-Direction Swipe for Mobile!
    let tStartX = 0;
    let tStartY = 0;
    const domEl = renderer.domElement;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches[0]) {
        tStartX = e.touches[0].clientX;
        tStartY = e.touches[0].clientY;
      }
    };
    const onTouchEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - tStartX;
      const dy = t.clientY - tStartY;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (Math.abs(dx) > 24) moveLane(dx > 0 ? 1 : -1);
      } else if (Math.abs(dy) > 24) {
        if (dy < 0) jump();
        else slide();
      }
    };
    domEl.addEventListener("touchstart", onTouchStart, { passive: true });
    domEl.addEventListener("touchend", onTouchEnd, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 420;
      const h = container.clientHeight || 740;
      const a = w / h;
      camera.fov = a < 0.85 ? 74 : 62;
      camera.aspect = a;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    // 8. Main 60fps 3D Animation Loop
    let animId = 0;
    let lastTs = performance.now();
    let hudTimer = 0;

    function animate(ts: number) {
      if (finished) return;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      elapsed += dt;

      const speedMult = 1 + Math.min(1.5, elapsed / 24);
      const worldSpeed = 24 * speedMult;
      score += Math.round(dt * 30 * speedMult);

      // Move dashes & cyberpunk buildings forward
      for (const d of dashes) {
        d.position.z += worldSpeed * dt;
        if (d.position.z > 10) d.position.z -= 120;
      }
      for (const b of buildings) {
        b.position.z += worldSpeed * dt;
        if (b.position.z > 14) b.position.z -= 135;
      }

      // Player X glide + 3D banking tilt
      const targetX = LANE_X[targetLane];
      const dx = targetX - playerGroup.position.x;
      playerGroup.position.x += dx * Math.min(1, dt * 14);
      playerGroup.rotation.z = THREE.MathUtils.clamp(-dx * 0.14, -0.35, 0.35);

      // Jump physics + landing squash-and-stretch!
      const inAirNow = playerY > 0.04 || vy !== 0;
      if (inAirNow) {
        playerY += vy * dt;
        vy -= 30 * dt;
        if (playerY <= 0) {
          playerY = 0;
          vy = 0;
          if (wasInAir) {
            landSquash = 1.0;
            spawnBurst(new THREE.Vector3(playerGroup.position.x, 0.18, playerGroup.position.z), 0x00ff88, 5);
          }
        }
      }
      wasInAir = playerY > 0.04;
      playerGroup.position.y = playerY;

      // Ground shadow stays on track and shrinks as pet jumps higher
      const shadowScale = Math.max(0.35, 1 - playerY * 0.2);
      groundShadow.position.y = 0.05 - playerY;
      groundShadow.scale.setScalar(shadowScale);

      // Advance high-energy running stride cadence synced with highway speed!
      const runFreq = 13.5 + speedMult * 5.2;
      runPhase += dt * runFreq;
      if (jumpFlip > 0) jumpFlip = Math.max(0, jumpFlip - dt * 1.45);
      if (landSquash > 0) landSquash = Math.max(0, landSquash - dt * 5.5);

      const isJumping = playerY > 0.05;
      const isSliding = slideTimer > 0;
      if (isSliding) slideTimer = Math.max(0, slideTimer - dt);

      // Drive real 3D Skeleton Bones (biped sprint / quadruped gallop / serpent slither / wing flap!)
      if (petRig?.hasBones) {
        animatePetRigRun(petRig, runPhase, elapsed, { isJumping, isSliding });
      } else {
        // Fallback GPU Vertex-Shader Running Stride Uniforms for unrigged meshes
        runUniforms.uRunPhase.value = runPhase;
        runUniforms.uRunAmp.value = isJumping || isSliding ? 0.0 : 1.0;
        runUniforms.uJumpAmt.value = isJumping ? Math.min(1, playerY / 1.5) : 0.0;
        runUniforms.uSlideAmt.value = isSliding ? 1.0 : 0.0;
      }

      // Full-Body 3D Runner Kinetics (gallop bounce, stride roll, lane whip turn, 360° front-flip, slide crouch!)
      const turnYaw = THREE.MathUtils.clamp(-dx * 0.24, -0.48, 0.48);
      if (isSliding) {
        petSprite.scale.set(2.05, 0.9, 1);
        petSprite.position.y = 0.65;
        glbHolder.position.y = 0.04;
        glbHolder.scale.set(1.12, 0.54, 1.18);
        glbHolder.rotation.set(0.45, Math.PI + turnYaw, 0);
        // Neon power-slide sparks
        stepSparkTimer += dt;
        if (stepSparkTimer >= 0.06) {
          stepSparkTimer = 0;
          spawnBurst(new THREE.Vector3(playerGroup.position.x, 0.16, playerGroup.position.z + 0.55), 0x38bdf8, 2);
        }
      } else if (isJumping) {
        const flipAngle = (1 - jumpFlip) * Math.PI * 2;
        petSprite.scale.set(1.85, 1.72, 1);
        petSprite.position.y = 1.25;
        glbHolder.position.y = 0.25;
        glbHolder.scale.set(0.92, 1.14, 0.94);
        glbHolder.rotation.set(-flipAngle, Math.PI + turnYaw, 0);
      } else {
        // Active Sprinting Gait!
        const gallopHop = Math.abs(Math.sin(runPhase)) * 0.22;
        const strideRoll = Math.sin(runPhase) * 0.14;
        const hipYaw = Math.cos(runPhase) * 0.14;
        const sq = landSquash;

        petSprite.scale.set(1.9 + sq * 0.22, 1.6 - sq * 0.25, 1);
        petSprite.position.y = 1.15 + gallopHop;

        glbHolder.position.y = 0.06 + gallopHop;
        glbHolder.scale.set(
          1 + sq * 0.2 + Math.cos(runPhase * 2) * 0.035,
          1 - sq * 0.22 - Math.cos(runPhase * 2) * 0.04,
          1 + sq * 0.18,
        );
        glbHolder.rotation.set(
          -0.18 - speedMult * 0.04, // lean forward into sprint!
          Math.PI + hipYaw + turnYaw,
          strideRoll,
        );

        // Alternating left/right neon footstep sparks!
        stepSparkTimer += dt;
        if (stepSparkTimer >= 0.11 / Math.max(1, speedMult * 0.75)) {
          stepSparkTimer = 0;
          const footSide = Math.sin(runPhase) >= 0 ? 0.34 : -0.34;
          spawnBurst(
            new THREE.Vector3(playerGroup.position.x + footSide, 0.12, playerGroup.position.z + 0.45),
            0x00ff88,
            1,
          );
        }
      }

      if (accHandle) {
        accHandle.update(elapsed, isJumping || isSliding || speedMult > 1.35, petRig);
      }

      shieldSphere.visible = shield;
      shieldSphere.rotation.y += dt * 2.5;

      // Spawn obstacles & coin trails
      spawnAcc += dt * speedMult;
      if (spawnAcc >= 0.88) {
        spawnAcc = 0;
        spawnPattern();
      }

      // Move entities & check 3D collisions
      for (let i = entities.length - 1; i >= 0; i--) {
        const ent = entities[i];
        ent.mesh.position.z += worldSpeed * dt;
        if (ent.kind === "coin") ent.mesh.rotation.y += dt * 4.5;
        if (ent.kind === "shield") ent.mesh.rotation.y += dt * 3;

        const dz = Math.abs(ent.mesh.position.z - playerGroup.position.z);
        const distX = Math.abs(ent.mesh.position.x - playerGroup.position.x);

        if (!ent.collected && distX < 1.15 && dz < (ent.kind === "cyber_train" ? 2.5 : 1.05)) {
          if (ent.kind === "coin") {
            ent.collected = true;
            coins += 3;
            combo += 1;
            score += 25;
            spawnBurst(ent.mesh.position, 0xfacc15, 8);
            playGameSound("correct", false);
            scene.remove(ent.mesh);
            entities.splice(i, 1);
            continue;
          }
          if (ent.kind === "shield") {
            ent.collected = true;
            shield = true;
            spawnBurst(ent.mesh.position, 0x38bdf8, 12);
            playGameSound("xp", false);
            scene.remove(ent.mesh);
            entities.splice(i, 1);
            continue;
          }

          // Check Jump / Slide evasion!
          const clearedLow = ent.kind === "low_barrier" && playerY > 0.85;
          const clearedGate = ent.kind === "laser_gate" && slideTimer > 0;
          if (!clearedLow && !clearedGate) {
            if (shield) {
              shield = false;
              shake = 0.45;
              spawnBurst(ent.mesh.position, 0x00ff88, 16);
              playGameSound("xp", false);
              scene.remove(ent.mesh);
              entities.splice(i, 1);
              continue;
            }
            finished = true;
            shake = 0.6;
            spawnBurst(playerGroup.position, 0xf43f5e, 22);
            playGameSound("wrong", false);
            setPhase("ended");
            onFinish({ score, rawCoins: Math.min(100, Math.max(6, coins)) });
            return;
          }
        }

        if (ent.mesh.position.z > 12) {
          scene.remove(ent.mesh);
          entities.splice(i, 1);
        }
      }

      // Update burst particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.vy -= 14 * dt;
        p.mesh.scale.setScalar(Math.max(0.01, p.life * 1.4));
        if (p.life <= 0) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
        }
      }

      // Subtle camera follow & shake
      if (shake > 0) shake = Math.max(0, shake - dt * 2.5);
      camera.position.x =
        playerGroup.position.x * 0.35 + (shake > 0 ? (Math.random() - 0.5) * shake : 0);
      camera.position.y = 4.4 + playerY * 0.25 + (shake > 0 ? (Math.random() - 0.5) * shake : 0);
      camera.lookAt(playerGroup.position.x * 0.25, 1.35, -12);

      renderer.render(scene, camera);

      hudTimer += dt;
      if (hudTimer >= 0.12) {
        hudTimer = 0;
        setHud({ coins, score, shield, speed: Number(speedMult.toFixed(1)), combo });
      }

      animId = requestAnimationFrame(animate);
    }

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      domEl.removeEventListener("touchstart", onTouchStart);
      domEl.removeEventListener("touchend", onTouchEnd);
      if (accHandle) {
        accHandle.dispose();
        accHandle = null;
      }
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [phase, species, stage, equippedAccessories, onFinish]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#020705] sm:p-4">
      {/* Fullscreen Portrait Phone Frame (Edge-to-Edge on Mobile, 9:16 Cabinet on Desktop) */}
      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#040B08] sm:h-[92dvh] sm:max-w-[440px] sm:rounded-3xl sm:border-2 sm:border-[#00FF88]/40 sm:shadow-[0_0_60px_-15px_rgba(0,255,136,0.35)]">
        {/* Floating Top Subway-Surfers Style HUD */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 bg-gradient-to-b from-black/80 via-black/35 to-transparent p-3.5 pt-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/45 bg-black/65 px-3 py-1 font-mono text-xs font-black text-amber-300 backdrop-blur-md">
              <span>🪙 {hud.coins} XCoin</span>
              {eventMultiplier > 1 ? (
                <span className="rounded bg-amber-400 px-1 text-[9px] text-black">
                  x{eventMultiplier}
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px] text-white/85 drop-shadow">
              <span className="rounded-md bg-black/55 px-2 py-0.5">SKOR {hud.score}</span>
              <span className="rounded-md bg-black/55 px-2 py-0.5 text-sky-300">
                {hud.shield ? "⚡ SHIELD" : `${hud.speed}x`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="pointer-events-auto rounded-xl border border-white/20 bg-black/65 px-3 py-1.5 font-mono text-xs font-bold text-white/85 backdrop-blur-md hover:border-rose-400 hover:text-rose-300"
          >
            ✕ Keluar
          </button>
        </div>

        {/* 3D Portrait WebGL Canvas */}
        <div ref={mountRef} className="h-full w-full flex-1 touch-none" />

        {/* Subtle Bottom Swipe Hint while playing */}
        {phase === "playing" ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex justify-center">
            <span className="rounded-full border border-white/10 bg-black/50 px-3.5 py-1 font-mono text-[10px] text-white/60 backdrop-blur-sm">
              Swipe ← → Jalur · ↑ Lompat · ↓ Slide
            </span>
          </div>
        ) : null}

        {/* Portrait Ready Screen */}
        {phase === "ready" ? (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#040B08]/90 p-6 text-center backdrop-blur-sm">
            <span className="rounded-full border border-[#00FF88]/40 bg-[#00FF88]/10 px-3 py-1 font-mono text-[10px] font-bold text-[#00FF88]">
              PORTRAIT 3D RUNNER · SUBWAY STYLE
            </span>
            <h3 className="mt-4 text-3xl font-black text-white">🏃 Cyber Dash 3D</h3>
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-white/75">
              Meluncur vertikal penuh di layar HP bersama <strong>{petName}</strong>!
              <br />
              <strong>Swipe ← →</strong> pindah jalur · <strong>Swipe ↑</strong> lompat barrier oranye ·{" "}
              <strong>Swipe ↓</strong> slide di bawah laser merah!
            </p>
            <button
              type="button"
              onClick={() => setPhase("playing")}
              className="mt-6 w-full max-w-xs rounded-2xl bg-[#00FF88] py-3.5 text-sm font-black text-[#050A07] shadow-[0_0_28px_rgba(0,255,136,0.45)] transition hover:scale-[1.02] hover:bg-[#5cffb3]"
            >
              MULAI SPRINT 3D →
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="mt-3 font-mono text-xs text-white/50 hover:text-white"
            >
              Kembali ke Hub
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
