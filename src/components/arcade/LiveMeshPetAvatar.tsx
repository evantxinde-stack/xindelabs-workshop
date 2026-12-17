"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { petSpriteUrl, type PetSpecies } from "@/lib/xindepet";
import { playPetVoice } from "@/lib/pet-sounds";

/**
 * Calibrated anchor points (normalized 0..1 on the 320x268 canvas) for all 12 Cyber Pets
 * so equipped accessories (Neon Crown, Cyber Visor, Founder Hoodie) actually sit ON the pet's
 * head, eyes, and torso — and move dynamically with the pet's animation!
 */
const PET_ANCHORS: Record<
  PetSpecies,
  { crownX: number; crownY: number; visorX: number; visorY: number; torsoY: number }
> = {
  tikus: { crownX: 0.45, crownY: 0.17, visorX: 0.45, visorY: 0.36, torsoY: 0.66 },
  kerbau: { crownX: 0.38, crownY: 0.16, visorX: 0.38, visorY: 0.34, torsoY: 0.62 },
  macan: { crownX: 0.36, crownY: 0.16, visorX: 0.36, visorY: 0.34, torsoY: 0.62 },
  kelinci: { crownX: 0.43, crownY: 0.25, visorX: 0.43, visorY: 0.48, torsoY: 0.72 },
  naga: { crownX: 0.63, crownY: 0.14, visorX: 0.66, visorY: 0.31, torsoY: 0.62 },
  ular: { crownX: 0.45, crownY: 0.14, visorX: 0.45, visorY: 0.3, torsoY: 0.65 },
  kuda: { crownX: 0.36, crownY: 0.14, visorX: 0.36, visorY: 0.3, torsoY: 0.6 },
  kambing: { crownX: 0.36, crownY: 0.16, visorX: 0.36, visorY: 0.35, torsoY: 0.62 },
  monyet: { crownX: 0.48, crownY: 0.14, visorX: 0.48, visorY: 0.34, torsoY: 0.64 },
  ayam: { crownX: 0.41, crownY: 0.12, visorX: 0.42, visorY: 0.3, torsoY: 0.64 },
  anjing: { crownX: 0.42, crownY: 0.16, visorX: 0.42, visorY: 0.36, torsoY: 0.65 },
  babi: { crownX: 0.38, crownY: 0.22, visorX: 0.38, visorY: 0.42, torsoY: 0.66 },
};

/**
 * Dual-Mode Cyber Pet Stage:
 * 1) Automatically loads real rigged 3D model `/pets/{species}-s{stage}.glb` (Three.js GLTFLoader +
 *    360° orbit + animation clips + real 3D Crown/Visor/Aura attachments) whenever a .glb file exists!
 * 2) Otherwise renders the user's exact original artwork with 60fps Live Mesh deformation AND draws
 *    equipped accessories (Crown, Visor, Hoodie, Matrix Aura) directly ON the pet's head/eyes/torso!
 */
export function LiveMeshPetAvatar({
  species,
  stage = 1,
  equippedAccessories = [],
  hunger = 100,
  isDead = false,
  size = 260,
  celebrating = false,
  muted = false,
  glbUrl,
}: {
  species: PetSpecies;
  stage?: 1 | 2 | 3 | number;
  equippedAccessories?: string[];
  hunger?: number;
  isDead?: boolean;
  size?: number;
  celebrating?: boolean;
  muted?: boolean;
  glbUrl?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glbMountRef = useRef<HTMLDivElement>(null);
  const excitedUntilRef = useRef(0);
  const [excited, setExcited] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [hasGlb, setHasGlb] = useState(false);

  const starving = !isDead && hunger < 30;
  const hasVisor = equippedAccessories.includes("cyber_visor");
  const hasCrown = equippedAccessories.includes("neon_crown");
  const hasHoodie = equippedAccessories.includes("founder_hoodie");
  const hasAura = equippedAccessories.includes("matrix_aura") || stage >= 3;

  const safeStage = stage >= 3 ? 3 : stage === 2 ? 2 : 1;
  const spriteSrc = petSpriteUrl(species, safeStage);
  const autoGlbPath = glbUrl || `/pets/${species}-s${safeStage}.glb`;

  useEffect(() => {
    if (celebrating) excitedUntilRef.current = performance.now() + 1400;
  }, [celebrating]);

  // 1. Auto-detect if a real 3D .glb model exists in public/pets/{species}-s{stage}.glb
  useEffect(() => {
    let cancelled = false;
    setHasGlb(false);
    fetch(autoGlbPath, { method: "HEAD" })
      .then((res) => {
        if (!cancelled && res.ok) setHasGlb(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [autoGlbPath]);

  // 2. Real Three.js 3D GLB Viewer (activates automatically when .glb file is present!)
  useEffect(() => {
    if (!hasGlb) return;
    const container = glbMountRef.current;
    if (!container) return;

    const w = container.clientWidth || 320;
    const h = container.clientHeight || 268;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040d09);

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 1.35, 3.6);
    camera.lookAt(0, 0.8, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xdfffe8, 0x0b1f16, 1.35));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x88ffbb, 0.8);
    fillLight.position.set(-4, 3, 4);
    scene.add(fillLight);
    const rimLight = new THREE.PointLight(0x00ff88, 3.2, 14);
    rimLight.position.set(-2.5, 2.5, -2.5);
    scene.add(rimLight);

    // Pedestal ring
    const pad = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1.05, 36),
      new THREE.MeshBasicMaterial({ color: 0x00ff88, side: THREE.DoubleSide, transparent: true, opacity: 0.6 }),
    );
    pad.rotation.x = -Math.PI / 2;
    scene.add(pad);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 3D Accessories — will attach to real Head bone when rigged, or rootGroup top as fallback!
    let crownMesh: THREE.Mesh | null = null;
    let visorMesh: THREE.Mesh | null = null;
    if (hasCrown) {
      crownMesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.055, 10, 24),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.65, metalness: 0.9 }),
      );
      crownMesh.rotation.x = Math.PI / 2;
      crownMesh.position.set(0, 1.72, 0);
      rootGroup.add(crownMesh);
    }
    if (hasVisor) {
      visorMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.52, 0.14, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x00ff88, emissive: 0x00ff88, emissiveIntensity: 0.9 }),
      );
      visorMesh.position.set(0, 1.35, 0.42);
      rootGroup.add(visorMesh);
    }
    if (hasAura) {
      const auraRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.025, 8, 48),
        new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.7 }),
      );
      auraRing.position.y = 0.95;
      rootGroup.add(auraRing);
    }

    let mixer: THREE.AnimationMixer | null = null;
    const riggedBones: { bone: THREE.Bone; restRot: THREE.Euler; role: "head" | "ear" | "tail" | "limb" | "body"; idx: number }[] = [];
    const loader = new GLTFLoader();
    loader.load(
      autoGlbPath,
      (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const sz = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(sz.x, sz.y, sz.z) || 1;
        const scale = 1.65 / maxDim;
        model.scale.setScalar(scale);
        const center = box.getCenter(new THREE.Vector3());
        model.position.set(-center.x * scale, -box.min.y * scale + 0.02, -center.z * scale);
        rootGroup.add(model);

        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model);
          mixer.clipAction(gltf.animations[0]).play();
        } else {
          // Discover UniRig / GLTF Skeleton Bones for Procedural Real-Time 3D Animation!
          const allBones: { bone: THREE.Bone; worldPos: THREE.Vector3 }[] = [];
          model.updateMatrixWorld(true);
          model.traverse((obj) => {
            if ((obj as THREE.Bone).isBone) {
              const wp = new THREE.Vector3();
              obj.getWorldPosition(wp);
              allBones.push({ bone: obj as THREE.Bone, worldPos: wp });
            }
          });

          if (allBones.length > 0) {
            // Find spatial bounds of bones to classify head, ears, tail, and legs cleanly
            let maxY = -Infinity;
            let minY = Infinity;
            let minZ = Infinity;
            for (const b of allBones) {
              if (b.worldPos.y > maxY) maxY = b.worldPos.y;
              if (b.worldPos.y < minY) minY = b.worldPos.y;
              if (b.worldPos.z < minZ) minZ = b.worldPos.z;
            }
            const spanY = Math.max(0.01, maxY - minY);

            let topBone: THREE.Bone | null = null;
            allBones.forEach((b, idx) => {
              const ny = (b.worldPos.y - minY) / spanY;
              const name = b.bone.name.toLowerCase();
              let role: "head" | "ear" | "tail" | "limb" | "body" = "body";
              if (name.includes("ear") || ny > 0.85) {
                role = "ear";
              } else if (name.includes("head") || name.includes("neck") || ny > 0.68) {
                role = "head";
                if (!topBone || b.worldPos.y > maxY - 0.15) topBone = b.bone;
              } else if (name.includes("tail") || (b.worldPos.z < minZ + 0.25 && ny > 0.25 && ny < 0.7)) {
                role = "tail";
              } else if (name.includes("leg") || name.includes("foot") || name.includes("arm") || ny < 0.35) {
                role = "limb";
              }
              riggedBones.push({ bone: b.bone, restRot: b.bone.rotation.clone(), role, idx });
            });

            // Reposition 3D Crown & Visor near the discovered head bone height!
            if (crownMesh) crownMesh.position.y = Math.min(1.9, maxY + 0.14);
            if (visorMesh) visorMesh.position.y = Math.max(0.6, maxY - 0.16);
          }
        }
      },
      undefined,
      () => {
        setHasGlb(false);
      },
    );

    // Drag to rotate 360°
    let dragging = false;
    let lastX = 0;
    const domEl = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      rootGroup.rotation.y += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    domEl.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    let animId = 0;
    let lastTs = performance.now();
    function tick(ts: number) {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      const t = ts / 1000;
      lastTs = ts;
      const isExcited = ts < excitedUntilRef.current;

      if (mixer) {
        mixer.update(dt);
      } else if (!isDead && riggedBones.length > 0) {
        // Real-Time Procedural 3D Skeleton Animation (ears, head, tail, legs!)
        const mult = isExcited ? 2.6 : 1.0;
        const speed = isExcited ? 11.0 : 2.6;
        for (const rb of riggedBones) {
          const phase = rb.idx * 0.9;
          if (rb.role === "ear") {
            rb.bone.rotation.z = rb.restRot.z + Math.sin(t * speed * 1.4 + phase) * 0.18 * mult;
            rb.bone.rotation.x = rb.restRot.x + Math.cos(t * speed + phase) * 0.1 * mult;
          } else if (rb.role === "head") {
            rb.bone.rotation.y = rb.restRot.y + Math.sin(t * (isExcited ? 9 : 1.6)) * 0.18 * (isExcited ? 1.5 : 1);
            rb.bone.rotation.x = rb.restRot.x + Math.sin(t * speed) * 0.06 * mult;
          } else if (rb.role === "tail") {
            rb.bone.rotation.y = rb.restRot.y + Math.sin(t * speed * 1.8 + phase) * 0.25 * mult;
          } else if (rb.role === "limb") {
            rb.bone.rotation.x = rb.restRot.x + Math.sin(t * speed * 1.5 + phase) * (isExcited ? 0.32 : 0.08);
          } else {
            rb.bone.rotation.x = rb.restRot.x + Math.sin(t * 2.4) * 0.03;
          }
        }
      }

      if (!dragging && !isDead) rootGroup.rotation.y += dt * 0.45;
      if (isDead) {
        rootGroup.position.y = 0;
        rootGroup.scale.set(1, 1, 1);
      } else if (isExcited) {
        // Joyful 3D hop + elastic squash-and-stretch + wiggle!
        const hop = Math.abs(Math.sin(t * 13));
        rootGroup.position.y = hop * 0.42;
        rootGroup.scale.set(1 - hop * 0.08, 1 + hop * 0.12, 1 - hop * 0.08);
        rootGroup.rotation.z = Math.sin(t * 22) * 0.1;
      } else {
        // Alive 3D breathing + subtle float
        const breath = Math.sin(t * 2.6);
        rootGroup.position.y = breath * 0.04;
        rootGroup.scale.set(1 + breath * 0.02, 1 - breath * 0.018, 1 + breath * 0.02);
        rootGroup.rotation.z = Math.sin(t * 1.4) * 0.025;
      }
      renderer.render(scene, camera);
      animId = requestAnimationFrame(tick);
    }
    animId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animId);
      domEl.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      renderer.dispose();
    };
  }, [hasGlb, autoGlbPath, hasCrown, hasVisor, hasAura, isDead]);

  // 3. Fallback Live Mesh Animator + REAL On-Character Accessories drawn onto the Pet!
  useEffect(() => {
    if (hasGlb) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 320;
    const H = 268;
    const img = new Image();
    img.src = spriteSrc;

    let loaded = false;
    img.onload = () => {
      loaded = true;
    };

    const anchor = PET_ANCHORS[species] || PET_ANCHORS.naga;
    const motes = Array.from({ length: 14 }, (_, i) => ({
      x: (i * 29) % W,
      y: (i * 47) % H,
      r: 1.5 + (i % 3),
      speed: 14 + (i % 5) * 6,
      phase: i * 0.7,
    }));

    let animId = 0;
    const SLICES = 28;

    function draw(now: number) {
      const t = now / 1000;
      const isExcited = now < excitedUntilRef.current;
      const exciteRemain = Math.max(0, (excitedUntilRef.current - now) / 900);

      ctx!.clearRect(0, 0, W, H);
      ctx!.fillStyle = "#040D09";
      ctx!.fillRect(0, 0, W, H);

      const hopY = isDead
        ? 0
        : isExcited
          ? -Math.abs(Math.sin(t * 14)) * 18 * Math.min(1, exciteRemain + 0.3)
          : Math.sin(t * 2.4) * 3.5;

      const headSwayX = isDead
        ? 0
        : Math.sin(t * (isExcited ? 16 : 2.9)) * (isExcited ? 9 : 3.8);

      const baseScaleX = isDead ? 1 : isExcited ? 1 + Math.sin(t * 18) * 0.045 : 1 + Math.sin(t * 2.4) * 0.014;
      const baseScaleY = isDead ? 1 : isExcited ? 1 - Math.sin(t * 18) * 0.04 : 1 - Math.sin(t * 2.4) * 0.012;

      if (loaded && img.naturalWidth > 0) {
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        const srcSliceH = ih / SLICES;
        const padX = 16;
        const padY = 14;
        const drawW = W - padX * 2;
        const drawH = H - padY * 2;
        const dstSliceH = drawH / SLICES;

        ctx!.save();
        if (isDead) ctx!.filter = "grayscale(100%) brightness(0.65)";

        for (let s = 0; s < SLICES; s++) {
          const u = s / (SLICES - 1);
          const topWeight = Math.pow(1 - u, 1.8);
          const midWeight = Math.sin(u * Math.PI);
          const botWeight = Math.pow(u, 1.6);

          let offsetX = 0;
          let offsetY = hopY;
          let sliceScaleX = baseScaleX;

          if (!isDead) {
            offsetX += headSwayX * topWeight;
            sliceScaleX += Math.sin(t * 3.1) * (isExcited ? 0.04 : 0.022) * midWeight;
            offsetY += (isExcited ? Math.sin(t * 20) * 5 : Math.sin(t * 4.5 + u * 4) * 1.6) * botWeight;
            if (starving) offsetX += Math.sin(t * 32) * 2.5;
          }

          const wScaled = drawW * sliceScaleX;
          const dx = (W - wScaled) / 2 + offsetX;
          const dy = padY + s * dstSliceH * baseScaleY + offsetY;

          ctx!.drawImage(
            img,
            0,
            s * srcSliceH,
            iw,
            srcSliceH + 0.6,
            dx,
            dy,
            wScaled,
            dstSliceH * baseScaleY + 0.8,
          );
        }
        ctx!.restore();

        // === DRAW EQUIPPED ACCESSORIES DIRECTLY ON THE CHARACTER! ===
        if (!isDead) {
          // 1. MATRIX AURA: Rotating neon energy rings around the pet!
          if (hasAura) {
            ctx!.save();
            ctx!.translate(W / 2, H / 2 + hopY * 0.4);
            ctx!.rotate(t * 0.9);
            ctx!.strokeStyle = "rgba(0,255,136,0.55)";
            ctx!.lineWidth = 2.5;
            ctx!.setLineDash([12, 10]);
            ctx!.beginPath();
            ctx!.arc(0, 0, 114, 0, Math.PI * 2);
            ctx!.stroke();
            ctx!.restore();
          }

          // 2. FOUNDER HOODIE: Glowing neon cyber tech-collar & hoodie trim on torso!
          if (hasHoodie) {
            const tx = W * 0.5 + headSwayX * 0.35;
            const ty = H * anchor.torsoY + hopY;
            ctx!.save();
            ctx!.strokeStyle = "#00FF88";
            ctx!.fillStyle = "rgba(6, 78, 59, 0.82)";
            ctx!.lineWidth = 2.5;
            ctx!.beginPath();
            ctx!.ellipse(tx, ty, 52, 14, 0, 0, Math.PI);
            ctx!.fill();
            ctx!.stroke();
            // Hoodie glowing drawstrings
            ctx!.strokeStyle = "#FFFFFF";
            ctx!.lineWidth = 2;
            ctx!.beginPath();
            ctx!.moveTo(tx - 12, ty + 6);
            ctx!.lineTo(tx - 15, ty + 24);
            ctx!.moveTo(tx + 12, ty + 6);
            ctx!.lineTo(tx + 15, ty + 24);
            ctx!.stroke();
            ctx!.restore();
          }

          // 3. CYBER VISOR: Glowing neon holographic shades right across the pet's eyes!
          if (hasVisor) {
            const vx = W * anchor.visorX + headSwayX * 0.8;
            const vy = H * anchor.visorY + hopY;
            ctx!.save();
            ctx!.shadowColor = "#00FF88";
            ctx!.shadowBlur = 14;
            ctx!.fillStyle = "rgba(0, 255, 136, 0.78)";
            ctx!.strokeStyle = "#FFFFFF";
            ctx!.lineWidth = 2;
            ctx!.beginPath();
            ctx!.roundRect(vx - 32, vy - 9, 64, 18, 9);
            ctx!.fill();
            ctx!.stroke();
            // Futuristic scan highlight bar inside visor
            ctx!.fillStyle = "rgba(5, 10, 7, 0.7)";
            ctx!.fillRect(vx - 22, vy - 2, 44, 4);
            ctx!.restore();
          }

          // 4. NEON CROWN: Golden 3D-styled glowing crown sitting right on top of the pet's head!
          if (hasCrown) {
            const cx = W * anchor.crownX + headSwayX;
            const cy = H * anchor.crownY + hopY - Math.sin(t * 4) * 2;
            ctx!.save();
            ctx!.translate(cx, cy);
            ctx!.rotate(headSwayX * 0.015);
            ctx!.shadowColor = "#FACC15";
            ctx!.shadowBlur = 16;
            ctx!.fillStyle = "#FACC15";
            ctx!.strokeStyle = "#FEF08A";
            ctx!.lineWidth = 2;
            ctx!.beginPath();
            ctx!.moveTo(-24, 10);
            ctx!.lineTo(-20, -14);
            ctx!.lineTo(-8, -2);
            ctx!.lineTo(0, -19);
            ctx!.lineTo(8, -2);
            ctx!.lineTo(20, -14);
            ctx!.lineTo(24, 10);
            ctx!.closePath();
            ctx!.fill();
            ctx!.stroke();
            // Emerald gem in crown center
            ctx!.fillStyle = "#00FF88";
            ctx!.beginPath();
            ctx!.arc(0, 2, 4, 0, Math.PI * 2);
            ctx!.fill();
            ctx!.restore();
          }
        }
      }

      // Floating cyber motes & scanline
      if (!isDead) {
        for (const m of motes) {
          m.y -= m.speed * 0.016 * (isExcited ? 2.6 : 1);
          if (m.y < -10) {
            m.y = H + 10;
            m.x = Math.random() * W;
          }
          const mx = m.x + Math.sin(t * 2 + m.phase) * 6;
          ctx!.beginPath();
          ctx!.arc(mx, m.y, m.r, 0, Math.PI * 2);
          ctx!.fillStyle = stage >= 3 ? "rgba(250,204,21,0.55)" : "rgba(0,255,136,0.5)";
          ctx!.fill();
        }
      }

      animId = requestAnimationFrame(draw);
    }

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [hasGlb, spriteSrc, species, isDead, starving, stage, hasAura, hasCrown, hasVisor, hasHoodie]);

  function handleTap() {
    if (isDead) return;
    playPetVoice(species, muted);
    excitedUntilRef.current = performance.now() + 950;
    setExcited(true);
    setBurstKey((k) => k + 1);
    setTimeout(() => setExcited(false), 950);
  }

  return (
    <div
      style={{ width: size, height: Math.round(size * 0.84) }}
      onClick={handleTap}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleTap();
        }
      }}
      title={isDead ? "Cyber Pet Offline" : "Tap Cyber Pet untuk reaksi & suara unik!"}
      className={`relative mx-auto flex items-center justify-center select-none outline-none ${
        isDead ? "opacity-75" : "cursor-pointer"
      }`}
    >
      <style>{`
        @keyframes meshSpark {
          0% { transform: translateY(0) scale(0.7); opacity: 1; }
          100% { transform: translateY(-38px) scale(1.25); opacity: 0; }
        }
        @keyframes meshAura {
          0%, 100% { opacity: 0.45; transform: scale(1); }
          50% { opacity: 0.9; transform: scale(1.025); }
        }
      `}</style>

      {hasAura && !isDead ? (
        <div
          style={{
            animation: "meshAura 2.2s ease-in-out infinite",
            boxShadow:
              stage >= 3
                ? "0 0 38px rgba(0,255,136,0.45), inset 0 0 18px rgba(0,255,136,0.22)"
                : "0 0 24px rgba(0,255,136,0.3)",
          }}
          className="pointer-events-none absolute -inset-1 rounded-3xl border border-[#00FF88]/60"
        />
      ) : null}

      {burstKey > 0 && excited ? (
        <div key={burstKey} className="pointer-events-none absolute inset-x-0 top-2 z-20 flex justify-center gap-4">
          {["💚", "⚡", "✨"].map((sym, i) => (
            <span
              key={i}
              style={{ animation: `meshSpark 0.75s ease-out ${i * 0.08}s forwards` }}
              className="text-lg"
            >
              {sym}
            </span>
          ))}
        </div>
      ) : null}

      <div
        className={`relative h-full w-full overflow-hidden rounded-3xl border-2 bg-[#040D09] ${
          isDead
            ? "border-white/20"
            : starving
              ? "border-rose-500 shadow-[0_0_26px_rgba(244,63,94,0.45)]"
              : stage >= 3
                ? "border-[#00FF88] shadow-[0_0_32px_rgba(0,255,136,0.35)]"
                : "border-[#00FF88]/50"
        }`}
      >
        {hasGlb ? (
          <div ref={glbMountRef} className="h-full w-full touch-none" />
        ) : (
          <canvas ref={canvasRef} width={320} height={268} className="block h-full w-full" />
        )}

        {!isDead ? (
          <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full border border-[#00FF88]/35 bg-black/70 px-2.5 py-0.5 font-mono text-[9px] text-[#00FF88] backdrop-blur-sm">
            {hasGlb ? "🔄 3D Model · Drag 360°" : excited ? "💚 Happy!" : "👆 Tap Pet"}
          </span>
        ) : null}

        <span
          className={`pointer-events-none absolute bottom-2.5 right-2.5 rounded-md border px-2 py-0.5 font-mono text-[9px] font-black backdrop-blur-sm ${
            stage >= 3
              ? "border-amber-300/60 bg-amber-500/25 text-amber-200"
              : "border-[#00FF88]/45 bg-black/75 text-[#00FF88]"
          }`}
        >
          {stage >= 3 ? "APEX" : `EVO ${stage}`}
        </span>

        {starving ? (
          <span className="pointer-events-none absolute right-2.5 top-2.5 animate-pulse rounded-md border border-rose-400 bg-rose-600/90 px-2 py-0.5 font-mono text-[9px] font-black text-white">
            🍖 LAPAR!
          </span>
        ) : null}

        {isDead ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 backdrop-blur-[1px]">
            <span className="text-4xl">💀</span>
            <span className="mt-1 font-mono text-[11px] font-black uppercase tracking-widest text-rose-300">
              OFFLINE
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
