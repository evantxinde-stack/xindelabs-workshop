"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { petSpriteUrl, type PetSpecies } from "@/lib/xindepet";
import { playPetVoice } from "@/lib/pet-sounds";
import { buildPetAccessories3D, type PetAccessories3DHandle } from "@/components/arcade/petAccessories3D";
import {
  animatePetRigIdle,
  enhancePetPBRMaterials,
  extractPetRig,
  type PetRig,
} from "@/components/arcade/petSkeletonAnimator";

/**
 * Calibrated 2D fallback anchor points (used only if a .glb fails to load).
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
 * Frameless, Transparent, Large-Scale 3D Cyber Pet Stage:
 * - Renders the real 3D textured `.glb` model floating cleanly in the center with NO box border
 *   and NO pedestal ring underneath.
 * - Dynamically mounts all 6 modular 3D PBR accessories (Neon Crown, Cyber Visor, Neon Headphones,
 *   Founder Hoodie + Cape, Cyber Jetpack with plasma flames, Matrix Aura) directly onto the pet's
 *   measured 3D Box3 bounds with zero reload flicker when toggling accessories!
 */
export function LiveMeshPetAvatar({
  species,
  stage = 1,
  equippedAccessories = [],
  hunger = 100,
  isDead = false,
  size = 340,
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
  const didDragRef = useRef(false);
  const [excited, setExcited] = useState(false);
  const [burstKey, setBurstKey] = useState(0);
  const [hasGlb, setHasGlb] = useState(true);

  // Refs for instant 0ms accessory swapping without reloading the .glb model!
  const rootGroupRef = useRef<THREE.Group | null>(null);
  const loadedModelRef = useRef<THREE.Object3D | null>(null);
  const modelBoundsRef = useRef<THREE.Box3 | null>(null);
  const accHandleRef = useRef<PetAccessories3DHandle | null>(null);
  const equippedRef = useRef<string[]>(equippedAccessories);
  const speciesRef = useRef<PetSpecies>(species);

  equippedRef.current = equippedAccessories;
  speciesRef.current = species;

  const starving = !isDead && hunger < 30;
  const hasVisor = equippedAccessories.includes("cyber_visor");
  const hasCrown = equippedAccessories.includes("neon_crown");
  const hasHoodie = equippedAccessories.includes("founder_hoodie");
  const hasAura = equippedAccessories.includes("matrix_aura");
  const equippedKey = [...equippedAccessories].sort().join(",");

  const safeStage = stage >= 3 ? 3 : stage === 2 ? 2 : 1;
  const spriteSrc = petSpriteUrl(species, safeStage);
  const autoGlbPath = glbUrl || `/pets/${species}-s${safeStage}.glb`;

  useEffect(() => {
    if (celebrating) excitedUntilRef.current = performance.now() + 1400;
  }, [celebrating]);

  // Helper to rebuild/swap 3D accessories immediately onto the loaded 3D pet
  function syncAccessoriesOnStage() {
    const rootGroup = rootGroupRef.current;
    const bounds = modelBoundsRef.current;
    if (!rootGroup || !bounds) return;

    if (accHandleRef.current) {
      rootGroup.remove(accHandleRef.current.group);
      accHandleRef.current.dispose();
      accHandleRef.current = null;
    }

    if (isDead || equippedRef.current.length === 0) return;

    const handle = buildPetAccessories3D({
      equippedIds: equippedRef.current,
      bounds,
      species: speciesRef.current,
      model: loadedModelRef.current,
    });
    rootGroup.add(handle.group);
    accHandleRef.current = handle;
  }

  // Hot-swap 3D accessories whenever user equips/unequips in Shop (zero .glb reload!)
  useEffect(() => {
    syncAccessoriesOnStage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [equippedKey, isDead]);

  // 1. Real Three.js Transparent Frameless 3D GLB Viewer
  useEffect(() => {
    let cancelled = false;
    setHasGlb(true);
    const container = glbMountRef.current;
    if (!container) return;

    const w = container.clientWidth || size;
    const h = container.clientHeight || size;

    const scene = new THREE.Scene();
    scene.background = null; // 100% transparent — no dark box frame!

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 100);
    camera.position.set(0, 1.24, 3.85);
    camera.lookAt(0, 1.0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setClearColor(0x000000, 0);
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // Realistic Studio IBL Environment Map (crisp ceramic clearcoat & metallic reflections!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();

    // Clean Pure-White Studio 3-Point Lighting (NO alien green tint staining white legs/armor!)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x1e293b, 0.78));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    keyLight.position.set(3.8, 5.8, 4.2);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xf1f5f9, 0.58);
    fillLight.position.set(-4.2, 2.5, 3.2);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.62);
    rimLight.position.set(-2.0, 2.8, -4.6);
    scene.add(rimLight);

    const IDLE_34_YAW = 0.56; // Heroic 3/4 default pose!
    const FRONT_YAW = 0.0; // Facing straight front when tapped!
    const rootGroup = new THREE.Group();
    rootGroup.rotation.y = IDLE_34_YAW;
    scene.add(rootGroup);
    rootGroupRef.current = rootGroup;
    modelBoundsRef.current = null;

    let mixer: THREE.AnimationMixer | null = null;
    let petRig: PetRig | null = null;
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const loader = new GLTFLoader();
    loader.load(
      autoGlbPath,
      (gltf) => {
        if (cancelled) return;
        const model = gltf.scene;
        enhancePetPBRMaterials(model, maxAniso, species, safeStage);
        const rawBox = new THREE.Box3().setFromObject(model);
        const sz = rawBox.getSize(new THREE.Vector3());
        const maxDim = Math.max(sz.x, sz.y, sz.z) || 1;
        // Larger, bold centerpiece scale!
        const scale = 2.08 / maxDim;
        model.scale.setScalar(scale);
        const center = rawBox.getCenter(new THREE.Vector3());
        model.position.set(-center.x * scale, -rawBox.min.y * scale, -center.z * scale);
        rootGroup.add(model);

        // Compute normalized local bounds (BEFORE parent rotation affects world matrix!)
        const savedRotY = rootGroup.rotation.y;
        rootGroup.rotation.y = 0;
        rootGroup.updateMatrixWorld(true);
        const normBox = new THREE.Box3().setFromObject(model);
        loadedModelRef.current = model;
        modelBoundsRef.current = normBox;
        syncAccessoriesOnStage();
        rootGroup.rotation.y = savedRotY;

        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model);
          mixer.clipAction(gltf.animations[0]).play();
        } else {
          petRig = extractPetRig(model);
        }
      },
      undefined,
      () => {
        if (!cancelled) setHasGlb(false);
      },
    );

    // Resize observer so stage stays sharp & centered on mobile/desktop
    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || size;
      const nh = container.clientHeight || size;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    // Drag to rotate 360° (holds angle briefly, then eases smoothly back to 3/4; tap turns FRONT!)
    let dragging = false;
    let downX = 0;
    let lastX = 0;
    let manualHoldUntil = 0;
    const domEl = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      downX = e.clientX;
      lastX = e.clientX;
      didDragRef.current = false;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      if (Math.abs(e.clientX - downX) > 6) {
        didDragRef.current = true;
      }
      if (Math.abs(dx) > 1) {
        rootGroup.rotation.y += dx * 0.012;
        manualHoldUntil = performance.now() + 2600;
      }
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
      } else if (!isDead && petRig?.hasBones) {
        animatePetRigIdle(petRig, t, isExcited);
      }

      if (accHandleRef.current && !isDead) {
        accHandleRef.current.update(t, isExcited, petRig);
      }

      // Smooth yaw orientation: Idle = 3/4 heroic view, Tapped = FRONT view facing user!
      if (!dragging && !isDead) {
        if (isExcited) {
          manualHoldUntil = 0;
          const targetYaw = FRONT_YAW;
          const diff = Math.atan2(Math.sin(targetYaw - rootGroup.rotation.y), Math.cos(targetYaw - rootGroup.rotation.y));
          rootGroup.rotation.y += diff * Math.min(1, dt * 10);
        } else if (ts > manualHoldUntil) {
          const targetYaw = IDLE_34_YAW + Math.sin(t * 1.1) * 0.05;
          const diff = Math.atan2(Math.sin(targetYaw - rootGroup.rotation.y), Math.cos(targetYaw - rootGroup.rotation.y));
          rootGroup.rotation.y += diff * Math.min(1, dt * 4.5);
        }
      }

      if (isDead) {
        rootGroup.position.y = 0;
        rootGroup.scale.set(1, 1, 1);
      } else if (isExcited) {
        const hop = Math.abs(Math.sin(t * 11));
        rootGroup.position.y = hop * 0.34;
        rootGroup.scale.set(1 - hop * 0.06, 1 + hop * 0.09, 1 - hop * 0.06);
        rootGroup.rotation.z = Math.sin(t * 18) * 0.07;
      } else {
        const breath = Math.sin(t * 2.5);
        rootGroup.position.y = breath * 0.04;
        rootGroup.scale.set(1 + breath * 0.016, 1 - breath * 0.014, 1 + breath * 0.016);
        rootGroup.rotation.z = Math.sin(t * 1.3) * 0.018;
      }

      renderer.render(scene, camera);
      animId = requestAnimationFrame(tick);
    }
    animId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      domEl.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      if (accHandleRef.current) {
        accHandleRef.current.dispose();
        accHandleRef.current = null;
      }
      rootGroupRef.current = null;
      loadedModelRef.current = null;
      modelBoundsRef.current = null;
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGlbPath, species, size, isDead]);

  // 2. Transparent 2D Fallback Canvas (only if .glb fails to load)
  useEffect(() => {
    if (hasGlb) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 320;
    const H = 320;
    const img = new Image();
    img.src = spriteSrc;

    let loaded = false;
    img.onload = () => {
      loaded = true;
    };

    const anchor = PET_ANCHORS[species] || PET_ANCHORS.naga;
    let animId = 0;
    const SLICES = 28;

    function draw(now: number) {
      const t = now / 1000;
      const isExcited = now < excitedUntilRef.current;
      const exciteRemain = Math.max(0, (excitedUntilRef.current - now) / 900);

      ctx!.clearRect(0, 0, W, H);

      const hopY = isDead
        ? 0
        : isExcited
          ? -Math.abs(Math.sin(t * 14)) * 18 * Math.min(1, exciteRemain + 0.3)
          : Math.sin(t * 2.4) * 3.5;

      const headSwayX = isDead ? 0 : Math.sin(t * (isExcited ? 16 : 2.9)) * (isExcited ? 9 : 3.8);
      const baseScaleX = isDead ? 1 : isExcited ? 1 + Math.sin(t * 18) * 0.045 : 1 + Math.sin(t * 2.4) * 0.014;
      const baseScaleY = isDead ? 1 : isExcited ? 1 - Math.sin(t * 18) * 0.04 : 1 - Math.sin(t * 2.4) * 0.012;

      if (loaded && img.naturalWidth > 0) {
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        const srcSliceH = ih / SLICES;
        const padX = 10;
        const padY = 16;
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

        if (!isDead) {
          if (hasAura) {
            ctx!.save();
            ctx!.translate(W / 2, H / 2 + hopY * 0.4);
            ctx!.rotate(t * 0.9);
            ctx!.strokeStyle = "rgba(0,255,136,0.55)";
            ctx!.lineWidth = 2.5;
            ctx!.setLineDash([12, 10]);
            ctx!.beginPath();
            ctx!.arc(0, 0, 128, 0, Math.PI * 2);
            ctx!.stroke();
            ctx!.restore();
          }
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
            ctx!.restore();
          }
          if (hasVisor) {
            const vx = W * anchor.visorX + headSwayX * 0.8;
            const vy = H * anchor.visorY + hopY;
            ctx!.save();
            ctx!.fillStyle = "rgba(0, 255, 136, 0.78)";
            ctx!.strokeStyle = "#FFFFFF";
            ctx!.lineWidth = 2;
            ctx!.beginPath();
            ctx!.roundRect(vx - 32, vy - 9, 64, 18, 9);
            ctx!.fill();
            ctx!.stroke();
            ctx!.restore();
          }
          if (hasCrown) {
            const cx = W * anchor.crownX + headSwayX;
            const cy = H * anchor.crownY + hopY - Math.sin(t * 4) * 2;
            ctx!.save();
            ctx!.translate(cx, cy);
            ctx!.fillStyle = "#FACC15";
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
            ctx!.restore();
          }
        }
      }
      animId = requestAnimationFrame(draw);
    }

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [hasGlb, spriteSrc, species, isDead, starving, hasAura, hasCrown, hasVisor, hasHoodie]);

  function handleTap() {
    if (isDead) return;
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    playPetVoice(species, muted);
    excitedUntilRef.current = performance.now() + 2200;
    setExcited(true);
    setBurstKey((k) => k + 1);
    setTimeout(() => setExcited(false), 2200);
  }

  return (
    <div
      style={{ width: "100%", maxWidth: size, height: size }}
      onClick={handleTap}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleTap();
        }
      }}
      title={isDead ? "Cyber Pet Offline" : "Drag untuk putar 360° · Tap untuk reaksi & suara unik!"}
      className={`relative mx-auto flex items-center justify-center select-none outline-none ${
        isDead ? "opacity-75" : "cursor-grab active:cursor-grabbing"
      }`}
    >
      <style>{`
        @keyframes meshSpark {
          0% { transform: translateY(0) scale(0.7); opacity: 1; }
          100% { transform: translateY(-42px) scale(1.3); opacity: 0; }
        }
      `}</style>

      {/* Subtle soft ambient spotlight behind pet — NO border box, NO circle ring! */}
      <div
        className="pointer-events-none absolute inset-4 rounded-full blur-3xl"
        style={{
          background: starving
            ? "radial-gradient(circle, rgba(244,63,94,0.22) 0%, rgba(0,0,0,0) 70%)"
            : "radial-gradient(circle, rgba(0,255,136,0.16) 0%, rgba(0,0,0,0) 70%)",
        }}
      />

      {burstKey > 0 && excited ? (
        <div key={burstKey} className="pointer-events-none absolute inset-x-0 top-2 z-20 flex justify-center gap-4">
          {["💚", "⚡", "✨"].map((sym, i) => (
            <span
              key={i}
              style={{ animation: `meshSpark 0.75s ease-out ${i * 0.08}s forwards` }}
              className="text-xl"
            >
              {sym}
            </span>
          ))}
        </div>
      ) : null}

      <div className="relative h-full w-full">
        {hasGlb ? (
          <div ref={glbMountRef} className="h-full w-full touch-none" />
        ) : (
          <canvas ref={canvasRef} width={320} height={320} className="block h-full w-full" />
        )}

        {!isDead ? (
          <span className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/45 px-2.5 py-0.5 font-mono text-[9px] text-[#A7F3D0]/80 backdrop-blur-sm">
            {hasGlb ? "🔄 Drag 360° · Tap Pet" : excited ? "💚 Happy!" : "👆 Tap Pet"}
          </span>
        ) : null}

        {starving ? (
          <span className="pointer-events-none absolute right-2 top-2 animate-pulse rounded-md border border-rose-400 bg-rose-600/90 px-2 py-0.5 font-mono text-[9px] font-black text-white">
            🍖 LAPAR!
          </span>
        ) : null}

        {isDead ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-5xl">💀</span>
            <span className="mt-1 rounded-full bg-black/75 px-3 py-1 font-mono text-[11px] font-black uppercase tracking-widest text-rose-300">
              OFFLINE
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
