"use client";

import { useEffect, useRef, useState } from "react";
import type { PetSpecies } from "@/lib/xindepet";
import { playGameSound } from "@/components/CelebrationOverlay";

type Obstacle = {
  lane: number; // 0, 1, 2
  y: number;
  kind: "coin" | "hazard" | "shield";
  label?: string;
};

const HAZARDS = ["Deadline", "Lembur", "Tugas Manual", "Bug Prod"];

export function CyberDashGame({
  petName,
  species,
  eventMultiplier = 1,
  onFinish,
  onCancel,
}: {
  petName: string;
  species: PetSpecies;
  eventMultiplier?: number;
  onFinish: (result: { score: number; rawCoins: number }) => void;
  onCancel: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const laneRef = useRef(1);
  const [phase, setPhase] = useState<"ready" | "playing" | "ended">("ready");
  const [hud, setHud] = useState({ coins: 0, score: 0, shield: false, speed: 1 });

  const playerColor =
    species === "naga" || species === "ular" || species === "tikus"
      ? "#00FF88"
      : species === "macan" || species === "ayam" || species === "babi"
        ? "#FACC15"
        : "#38BDF8";

  function moveLane(delta: -1 | 1) {
    laneRef.current = Math.max(0, Math.min(2, laneRef.current + delta));
  }

  useEffect(() => {
    if (phase !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 540;
    const H = 440;
    const laneCenters = [W * 0.22, W * 0.5, W * 0.78];
    const playerY = H - 78;

    laneRef.current = 1;
    let renderX = laneCenters[1];
    let coins = 0;
    let score = 0;
    let shield = false;
    let elapsed = 0;
    let spawnAcc = 0;
    let finished = false;
    const items: Obstacle[] = [];

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") moveLane(-1);
      if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") moveLane(1);
    };
    window.addEventListener("keydown", onKeyDown);

    let touchStartX = 0;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches[0]) touchStartX = e.touches[0].clientX;
    };
    const onTouchEnd = (e: TouchEvent) => {
      const endX = e.changedTouches[0]?.clientX ?? touchStartX;
      const diff = endX - touchStartX;
      if (Math.abs(diff) > 22) moveLane(diff > 0 ? 1 : -1);
    };
    canvas.addEventListener("touchstart", onTouchStart, { passive: true });
    canvas.addEventListener("touchend", onTouchEnd, { passive: true });

    let animId = 0;
    let lastTs = performance.now();

    function frame(ts: number) {
      if (finished) return;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      elapsed += dt;

      const speedMult = 1 + Math.min(1.4, elapsed / 22);
      const fallSpeed = 240 * speedMult;
      score += Math.round(dt * 25 * speedMult);

      // Smooth lane glide
      const targetX = laneCenters[laneRef.current];
      renderX += (targetX - renderX) * Math.min(1, dt * 16);

      spawnAcc += dt * speedMult;
      if (spawnAcc >= 0.62) {
        spawnAcc = 0;
        const lane = Math.floor(Math.random() * 3);
        const roll = Math.random();
        if (roll < 0.52) {
          items.push({ lane, y: -24, kind: "coin" });
        } else if (roll < 0.92) {
          items.push({
            lane,
            y: -24,
            kind: "hazard",
            label: HAZARDS[Math.floor(Math.random() * HAZARDS.length)],
          });
        } else {
          items.push({ lane, y: -24, kind: "shield" });
        }
      }

      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.y += fallSpeed * dt;
        const ix = laneCenters[it.lane];

        if (Math.abs(it.y - playerY) < 28 && Math.abs(ix - renderX) < 34) {
          if (it.kind === "coin") {
            coins += 4;
            score += 20;
            playGameSound("correct", false);
            items.splice(i, 1);
            continue;
          }
          if (it.kind === "shield") {
            shield = true;
            playGameSound("xp", false);
            items.splice(i, 1);
            continue;
          }
          if (it.kind === "hazard") {
            if (shield) {
              shield = false;
              items.splice(i, 1);
              playGameSound("correct", false);
              continue;
            }
            finished = true;
            playGameSound("wrong", false);
            setPhase("ended");
            onFinish({ score, rawCoins: Math.min(100, Math.max(5, coins)) });
            return;
          }
        }

        if (it.y > H + 40) items.splice(i, 1);
      }

      setHud({ coins, score, shield, speed: Number(speedMult.toFixed(1)) });

      // Render Cyber Highway
      ctx!.fillStyle = "#050A07";
      ctx!.fillRect(0, 0, W, H);

      // 3 Neon Lanes
      for (let l = 0; l < 3; l++) {
        ctx!.fillStyle = l === laneRef.current ? "rgba(0,255,136,0.06)" : "rgba(255,255,255,0.02)";
        ctx!.fillRect(l * (W / 3) + 6, 0, W / 3 - 12, H);
      }
      ctx!.strokeStyle = "rgba(0,255,136,0.2)";
      ctx!.setLineDash([14, 16]);
      ctx!.lineDashOffset = -(elapsed * fallSpeed) % 30;
      ctx!.lineWidth = 2;
      [W / 3, (W * 2) / 3].forEach((lx) => {
        ctx!.beginPath();
        ctx!.moveTo(lx, 0);
        ctx!.lineTo(lx, H);
        ctx!.stroke();
      });
      ctx!.setLineDash([]);

      // Draw Items
      for (const it of items) {
        const ix = laneCenters[it.lane];
        if (it.kind === "coin") {
          ctx!.beginPath();
          ctx!.arc(ix, it.y, 12, 0, Math.PI * 2);
          ctx!.fillStyle = "#FACC15";
          ctx!.fill();
          ctx!.fillStyle = "#050A07";
          ctx!.font = "bold 11px monospace";
          ctx!.textAlign = "center";
          ctx!.fillText("X", ix, it.y + 4);
        } else if (it.kind === "shield") {
          ctx!.beginPath();
          ctx!.arc(ix, it.y, 14, 0, Math.PI * 2);
          ctx!.fillStyle = "#38BDF8";
          ctx!.fill();
          ctx!.fillStyle = "#050A07";
          ctx!.font = "bold 11px monospace";
          ctx!.textAlign = "center";
          ctx!.fillText("⚡", ix, it.y + 4);
        } else {
          ctx!.fillStyle = "#F43F5E";
          ctx!.fillRect(ix - 38, it.y - 16, 76, 32);
          ctx!.fillStyle = "#FFFFFF";
          ctx!.font = "bold 10px monospace";
          ctx!.textAlign = "center";
          ctx!.fillText(it.label || "Hazard", ix, it.y + 4);
        }
      }

      // Draw Player Pet Runner
      if (shield) {
        ctx!.beginPath();
        ctx!.arc(renderX, playerY, 27, 0, Math.PI * 2);
        ctx!.strokeStyle = "#38BDF8";
        ctx!.lineWidth = 3;
        ctx!.stroke();
      }
      ctx!.beginPath();
      ctx!.arc(renderX, playerY, 19, 0, Math.PI * 2);
      ctx!.fillStyle = playerColor;
      ctx!.shadowColor = playerColor;
      ctx!.shadowBlur = 16;
      ctx!.fill();
      ctx!.shadowBlur = 0;
      ctx!.fillStyle = "#050A07";
      ctx!.font = "bold 11px monospace";
      ctx!.textAlign = "center";
      ctx!.fillText("PET", renderX, playerY + 4);

      animId = requestAnimationFrame(frame);
    }

    animId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("keydown", onKeyDown);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchend", onTouchEnd);
    };
  }, [phase, playerColor, onFinish]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#163020] bg-[#07130D] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <span className="text-amber-300">🪙 {hud.coins} Koin{eventMultiplier > 1 ? ` (x${eventMultiplier})` : ""}</span>
          <span className="text-white/75">Skor {hud.score}</span>
          <span className="text-sky-300">{hud.shield ? "⚡ Shield Aktif" : `Speed ${hud.speed}x`}</span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-white/60 hover:text-white"
        >
          Keluar
        </button>
      </div>

      <div className="relative mx-auto max-w-[540px] overflow-hidden rounded-3xl border border-[#00FF88]/30 bg-[#050A07]">
        <canvas ref={canvasRef} width={540} height={440} className="block aspect-[540/440] w-full touch-none" />

        {phase === "ready" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#050A07]/90 p-6 text-center backdrop-blur-sm">
            <p className="text-4xl">🏃</p>
            <h3 className="mt-2 text-2xl font-black text-white">Cyber Dash — 3-Lane Runner</h3>
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-white/70">
              Pindah jalur pakai <strong>Swipe kiri/kanan (HP)</strong> atau{" "}
              <strong>tombol ← → / A D (Desktop)</strong>. Hindari rintangan merah, sabet XindeCoin &amp; Shield ⚡!
            </p>
            <button
              type="button"
              onClick={() => setPhase("playing")}
              className="mt-5 rounded-xl bg-[#00FF88] px-6 py-3 text-sm font-black text-[#050A07] shadow-lg transition hover:scale-105 hover:bg-[#5cffb3]"
            >
              Mulai Sprint →
            </button>
          </div>
        ) : null}
      </div>

      {/* Mobile Tap Lane Buttons */}
      {phase === "playing" ? (
        <div className="mx-auto grid max-w-[540px] grid-cols-2 gap-3 sm:hidden">
          <button
            type="button"
            onClick={() => moveLane(-1)}
            className="rounded-2xl border border-[#00FF88]/40 bg-[#0A140E] py-4 font-mono text-lg font-bold text-[#00FF88] active:bg-[#00FF88]/20"
          >
            ← Kiri
          </button>
          <button
            type="button"
            onClick={() => moveLane(1)}
            className="rounded-2xl border border-[#00FF88]/40 bg-[#0A140E] py-4 font-mono text-lg font-bold text-[#00FF88] active:bg-[#00FF88]/20"
          >
            Kanan →
          </button>
        </div>
      ) : null}
    </div>
  );
}
