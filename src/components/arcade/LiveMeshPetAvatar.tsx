"use client";

import { useEffect, useRef, useState } from "react";
import {
  PET_ACCESSORY_CATALOG,
  petSpriteUrl,
  type PetSpecies,
} from "@/lib/xindepet";
import { playPetVoice } from "@/lib/pet-sounds";

/**
 * Live2D-style Canvas Mesh Deformation Animator for the EXACT original Cyber Pet artwork!
 * - Uses 100% of the user's real artwork (/pets/{species}-s{stage}.webp)
 * - Deforms horizontal mesh strips at 60fps:
 *     * Top zone (ears/horns/head): organic sway & excited ear-wiggle
 *     * Middle zone (chest/torso): living breathing expansion
 *     * Bottom zone (legs/paws): elastic squash-and-stretch + bounce jump when tapped!
 * - Also renders subtle floating neon energy particles, holo scanline, and equipped accessories.
 * - Video-ready: if `videoSrc` is supplied (e.g. Kling/Veo loop), plays seamlessly.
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
  videoSrc,
}: {
  species: PetSpecies;
  stage?: 1 | 2 | 3 | number;
  equippedAccessories?: string[];
  hunger?: number;
  isDead?: boolean;
  size?: number;
  celebrating?: boolean;
  muted?: boolean;
  videoSrc?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const excitedUntilRef = useRef(0);
  const [excited, setExcited] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  const starving = !isDead && hunger < 30;
  const hasAura = equippedAccessories.includes("matrix_aura") || stage >= 3;
  const spriteSrc = petSpriteUrl(species, stage);

  const equippedIcons = equippedAccessories
    .filter((id) => id !== "matrix_aura")
    .map((id) => PET_ACCESSORY_CATALOG.find((a) => a.id === id))
    .filter(Boolean);

  useEffect(() => {
    if (celebrating) {
      excitedUntilRef.current = performance.now() + 1400;
    }
  }, [celebrating]);

  useEffect(() => {
    if (videoSrc) return;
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

    // Ambient cyber energy motes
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

      if (loaded && img.naturalWidth > 0) {
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;

        // Global hop & squash-stretch on tap!
        const hopY = isDead
          ? 0
          : isExcited
            ? -Math.abs(Math.sin(t * 14)) * 18 * Math.min(1, exciteRemain + 0.3)
            : Math.sin(t * 2.4) * 3.5;

        const baseScaleX = isDead
          ? 1
          : isExcited
            ? 1 + Math.sin(t * 18) * 0.045
            : 1 + Math.sin(t * 2.4) * 0.014;
        const baseScaleY = isDead
          ? 1
          : isExcited
            ? 1 - Math.sin(t * 18) * 0.04
            : 1 - Math.sin(t * 2.4) * 0.012;

        // Draw horizontal mesh slices with zone-specific deformation!
        const srcSliceH = ih / SLICES;
        const padX = 16;
        const padY = 14;
        const drawW = W - padX * 2;
        const drawH = H - padY * 2;
        const dstSliceH = drawH / SLICES;

        ctx!.save();
        if (isDead) {
          ctx!.filter = "grayscale(100%) brightness(0.65)";
        } else if (starving) {
          ctx!.filter = "saturate(0.85)";
        }

        for (let s = 0; s < SLICES; s++) {
          const u = s / (SLICES - 1); // 0 = top (ears/horns), 0.5 = torso, 1 = bottom (legs)
          const topWeight = Math.pow(1 - u, 1.8); // strongest at ears/head
          const midWeight = Math.sin(u * Math.PI); // strongest at chest/belly
          const botWeight = Math.pow(u, 1.6); // strongest at paws/legs

          let offsetX = 0;
          let offsetY = hopY;
          let sliceScaleX = baseScaleX;

          if (!isDead) {
            // Top zone (ears/horns/head): lively sway + excited wiggle
            const earAmp = isExcited ? 11 : starving ? 2.5 : 4.2;
            const earFreq = isExcited ? 16 : starving ? 22 : 2.9;
            offsetX += Math.sin(t * earFreq + u * 2.5) * earAmp * topWeight;

            // Middle zone (breathing chest)
            sliceScaleX += Math.sin(t * 3.1) * (isExcited ? 0.04 : 0.022) * midWeight;

            // Bottom zone (legs stepping / bouncing)
            const legBounce = isExcited
              ? Math.sin(t * 20) * 5 * botWeight
              : Math.sin(t * 4.5 + u * 4) * 1.6 * botWeight;
            offsetY += legBounce;

            if (starving) {
              offsetX += Math.sin(t * 32) * 2.5;
            }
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
      }

      // Floating cyber neon particles & subtle holo scanline
      if (!isDead) {
        const scanY = ((t * 68) % (H + 60)) - 30;
        const scanGrad = ctx!.createLinearGradient(0, scanY - 18, 0, scanY + 18);
        scanGrad.addColorStop(0, "rgba(0,255,136,0)");
        scanGrad.addColorStop(0.5, "rgba(0,255,136,0.12)");
        scanGrad.addColorStop(1, "rgba(0,255,136,0)");
        ctx!.fillStyle = scanGrad;
        ctx!.fillRect(0, scanY - 18, W, 36);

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
  }, [spriteSrc, isDead, starving, stage, videoSrc]);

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

      {/* Matrix Aura / Stage 3 Apex Glow */}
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

      {/* Floating Sparkles on Tap */}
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

      {/* Main Live-Mesh Frame */}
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
        {videoSrc && !isDead ? (
          <video
            src={videoSrc}
            autoPlay
            loop
            muted
            playsInline
            className="h-full w-full object-cover"
          />
        ) : (
          <canvas
            ref={canvasRef}
            width={320}
            height={268}
            className="block h-full w-full"
          />
        )}

        {/* Equipped Accessories */}
        {equippedIcons.length > 0 && !isDead ? (
          <div className="absolute left-2.5 top-2.5 flex gap-1">
            {equippedIcons.map((acc) => (
              <span
                key={acc!.id}
                title={acc!.name}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#00FF88]/45 bg-black/75 text-sm backdrop-blur-sm"
              >
                {acc!.icon}
              </span>
            ))}
          </div>
        ) : null}

        {/* Interactive Pill */}
        {!isDead ? (
          <span className="pointer-events-none absolute bottom-2.5 left-2.5 rounded-full border border-[#00FF88]/35 bg-black/70 px-2.5 py-0.5 font-mono text-[9px] text-[#00FF88] backdrop-blur-sm">
            {excited ? "💚 Happy!" : "👆 Tap Pet"}
          </span>
        ) : null}

        {/* Stage Pill */}
        <span
          className={`pointer-events-none absolute bottom-2.5 right-2.5 rounded-md border px-2 py-0.5 font-mono text-[9px] font-black backdrop-blur-sm ${
            stage >= 3
              ? "border-amber-300/60 bg-amber-500/25 text-amber-200"
              : "border-[#00FF88]/45 bg-black/75 text-[#00FF88]"
          }`}
        >
          {stage >= 3 ? "APEX" : `EVO ${stage}`}
        </span>

        {/* Starving Badge */}
        {starving ? (
          <span className="pointer-events-none absolute right-2.5 top-2.5 animate-pulse rounded-md border border-rose-400 bg-rose-600/90 px-2 py-0.5 font-mono text-[9px] font-black text-white">
            🍖 LAPAR!
          </span>
        ) : null}

        {/* Dead Overlay */}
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
