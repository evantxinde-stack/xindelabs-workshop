"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import type { PetSpecies } from "@/lib/xindepet";
import { playGameSound } from "@/components/CelebrationOverlay";

type Enemy = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  label: string;
  radius: number;
  color: string;
};

type CoinDrop = {
  x: number;
  y: number;
  value: number;
};

type PeerPlayer = {
  id: string;
  name: string;
  x: number;
  y: number;
  score: number;
  color: string;
  isBot?: boolean;
  lastSeen: number;
};

const ENEMY_LABELS = ["Kerja Manual", "Chat CS", "Deadline", "Burnout", "Lembur"];
const BOT_NAMES = ["NekoBot", "AgentRaka", "AutoDina", "CyberBudi"];

export function AiArenaGame({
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
  const [phase, setPhase] = useState<"ready" | "playing" | "ended">("ready");
  const [hud, setHud] = useState({ hp: 100, coins: 0, score: 0, timeLeft: 45, agents: 2, onlineCount: 1 });
  const [livePeers, setLivePeers] = useState<{ name: string; score: number; isSelf?: boolean }[]>([]);

  const playerColor =
    species === "naga" || species === "ular" || species === "tikus"
      ? "#00FF88"
      : species === "macan" || species === "ayam" || species === "babi"
        ? "#FACC15"
        : "#38BDF8";

  useEffect(() => {
    if (phase !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 720;
    const H = 440;
    const playerId = `p_${Math.random().toString(36).slice(2, 9)}`;

    // Game state
    const player = { x: W / 2, y: H / 2, hp: 100, coins: 0, score: 0, agents: 2 };
    let targetX = W / 2;
    let targetY = H / 2;
    let pointerActive = false;
    const keys = new Set<string>();
    const enemies: Enemy[] = [];
    const drops: CoinDrop[] = [];
    let enemyIdSeq = 1;
    let orbitAngle = 0;
    let timeLeft = 45;
    let finished = false;

    // Smart bots + Realtime peers
    const peers = new Map<string, PeerPlayer>();
    BOT_NAMES.slice(0, 3).forEach((bName, i) => {
      peers.set(`bot_${i}`, {
        id: `bot_${i}`,
        name: bName,
        x: 120 + i * 220,
        y: 100 + (i % 2) * 220,
        score: 20 + i * 15,
        color: i === 0 ? "#38BDF8" : i === 1 ? "#FACC15" : "#A78BFA",
        isBot: true,
        lastSeen: Date.now(),
      });
    });

    // Optional Supabase Realtime Broadcast (works seamlessly when env vars are present)
    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supaAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (supaUrl && supaAnon && !supaUrl.includes("build-placeholder")) {
      try {
        const client = createClient(supaUrl, supaAnon);
        channel = client.channel("xindepet-arena", {
          config: { broadcast: { self: false } },
        });
        channel
          .on("broadcast", { event: "pos" }, ({ payload }) => {
            if (!payload?.id || payload.id === playerId) return;
            peers.set(payload.id, {
              id: payload.id,
              name: String(payload.name || "Player").slice(0, 16),
              x: Number(payload.x) || W / 2,
              y: Number(payload.y) || H / 2,
              score: Number(payload.score) || 0,
              color: String(payload.color || "#00FF88"),
              isBot: false,
              lastSeen: Date.now(),
            });
          })
          .subscribe();
      } catch {
        channel = null;
      }
    }

    function spawnEnemy() {
      const side = Math.floor(Math.random() * 4);
      let x = 0;
      let y = 0;
      if (side === 0) {
        x = Math.random() * W;
        y = -20;
      } else if (side === 1) {
        x = W + 20;
        y = Math.random() * H;
      } else if (side === 2) {
        x = Math.random() * W;
        y = H + 20;
      } else {
        x = -20;
        y = Math.random() * H;
      }
      const isBoss = Math.random() < 0.14;
      enemies.push({
        id: enemyIdSeq++,
        x,
        y,
        vx: 0,
        vy: 0,
        hp: isBoss ? 3 : 1,
        label: isBoss ? "BOSS BURNOUT" : ENEMY_LABELS[Math.floor(Math.random() * ENEMY_LABELS.length)],
        radius: isBoss ? 22 : 14,
        color: isBoss ? "#F43F5E" : "#FB923C",
      });
    }

    // Seed initial coins
    for (let i = 0; i < 6; i++) {
      drops.push({
        x: 60 + Math.random() * (W - 120),
        y: 60 + Math.random() * (H - 120),
        value: 3,
      });
    }

    const onKeyDown = (e: KeyboardEvent) => keys.add(e.key.toLowerCase());
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    function updatePointer(clientX: number, clientY: number) {
      const rect = canvas!.getBoundingClientRect();
      targetX = ((clientX - rect.left) / rect.width) * W;
      targetY = ((clientY - rect.top) / rect.height) * H;
    }

    const onMouseMove = (e: MouseEvent) => {
      pointerActive = true;
      updatePointer(e.clientX, e.clientY);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        e.preventDefault();
        pointerActive = true;
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("touchstart", onTouchMove, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });

    const spawnTimer = setInterval(spawnEnemy, 950);
    const countdownTimer = setInterval(() => {
      timeLeft -= 1;
      // Broadcast our position to live arena
      channel?.send({
        type: "broadcast",
        event: "pos",
        payload: { id: playerId, name: petName, x: player.x, y: player.y, score: player.score, color: playerColor },
      });

      // Prune stale real peers & build live leaderboard
      const now = Date.now();
      let realPeers = 0;
      for (const [k, p] of peers.entries()) {
        if (!p.isBot && now - p.lastSeen > 8000) peers.delete(k);
        else if (!p.isBot) realPeers += 1;
      }

      const board = [
        { name: `${petName} (Kamu)`, score: player.score, isSelf: true },
        ...Array.from(peers.values()).map((p) => ({ name: p.name, score: p.score })),
      ]
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
      setLivePeers(board);
      setHud({
        hp: Math.max(0, Math.round(player.hp)),
        coins: player.coins,
        score: player.score,
        timeLeft: Math.max(0, timeLeft),
        agents: player.agents,
        onlineCount: 1 + realPeers,
      });

      if (timeLeft <= 0 && !finished) {
        finished = true;
        setPhase("ended");
        onFinish({ score: player.score, rawCoins: Math.min(120, Math.max(8, player.coins)) });
      }
    }, 1000);

    let animId = 0;
    let lastTs = performance.now();

    function frame(ts: number) {
      if (finished) return;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      // Move player (WASD/Arrows or Pointer)
      let dx = 0;
      let dy = 0;
      if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
      if (keys.has("arrowright") || keys.has("d")) dx += 1;
      if (keys.has("arrowup") || keys.has("w")) dy -= 1;
      if (keys.has("arrowdown") || keys.has("s")) dy += 1;

      const speed = 215;
      if (dx !== 0 || dy !== 0) {
        pointerActive = false;
        const mag = Math.hypot(dx, dy) || 1;
        player.x += (dx / mag) * speed * dt;
        player.y += (dy / mag) * speed * dt;
      } else if (pointerActive) {
        const pdx = targetX - player.x;
        const pdy = targetY - player.y;
        const dist = Math.hypot(pdx, pdy);
        if (dist > 6) {
          player.x += (pdx / dist) * Math.min(dist, speed * dt);
          player.y += (pdy / dist) * Math.min(dist, speed * dt);
        }
      }

      player.x = Math.max(24, Math.min(W - 24, player.x));
      player.y = Math.max(24, Math.min(H - 24, player.y));

      // Orbiting AI Agents grow with coins collected (up to 6 agents!)
      player.agents = Math.min(6, 2 + Math.floor(player.coins / 20));
      orbitAngle += dt * 3.4;

      const orbitPoints = Array.from({ length: player.agents }, (_, i) => {
        const ang = orbitAngle + (i * Math.PI * 2) / player.agents;
        return { x: player.x + Math.cos(ang) * 46, y: player.y + Math.sin(ang) * 46 };
      });

      // Animate bots smoothly
      for (const p of peers.values()) {
        if (p.isBot) {
          p.x += Math.cos(ts / 900 + p.name.length) * 55 * dt;
          p.y += Math.sin(ts / 1100 + p.name.length) * 45 * dt;
          p.x = Math.max(40, Math.min(W - 40, p.x));
          p.y = Math.max(40, Math.min(H - 40, p.y));
          if (Math.random() < 0.015) p.score += 5;
        }
      }

      // Move enemies & collide with orbiting AI Agents or Player
      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        const ex = player.x - en.x;
        const ey = player.y - en.y;
        const dist = Math.hypot(ex, ey) || 1;
        const eSpeed = en.hp > 1 ? 65 : 92;
        en.x += (ex / dist) * eSpeed * dt;
        en.y += (ey / dist) * eSpeed * dt;

        // Check hit by orbiting AI agents
        let hitByAgent = false;
        for (const op of orbitPoints) {
          if (Math.hypot(op.x - en.x, op.y - en.y) < en.radius + 10) {
            hitByAgent = true;
            break;
          }
        }
        if (hitByAgent) {
          en.hp -= 1;
          en.x -= (ex / dist) * 24;
          en.y -= (ey / dist) * 24;
          if (en.hp <= 0) {
            player.score += en.radius > 18 ? 40 : 15;
            drops.push({ x: en.x, y: en.y, value: en.radius > 18 ? 10 : 4 });
            enemies.splice(i, 1);
            continue;
          }
        }

        // Check collision with player
        if (dist < en.radius + 16) {
          player.hp -= 14;
          enemies.splice(i, 1);
          playGameSound("wrong", false);
          if (player.hp <= 0 && !finished) {
            finished = true;
            setPhase("ended");
            onFinish({ score: player.score, rawCoins: Math.min(120, Math.max(5, player.coins)) });
            return;
          }
        }
      }

      // Collect coins (with magnetic pull!)
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        const dist = Math.hypot(player.x - d.x, player.y - d.y);
        if (dist < 75) {
          d.x += ((player.x - d.x) / (dist || 1)) * 220 * dt;
          d.y += ((player.y - d.y) / (dist || 1)) * 220 * dt;
        }
        if (dist < 22) {
          player.coins += d.value;
          player.score += d.value * 3;
          drops.splice(i, 1);
          playGameSound("correct", false);
        }
      }

      // Render Cyber Arena
      ctx!.fillStyle = "#050A07";
      ctx!.fillRect(0, 0, W, H);

      // Subtle Grid
      ctx!.strokeStyle = "rgba(0,255,136,0.07)";
      ctx!.lineWidth = 1;
      for (let gx = 0; gx <= W; gx += 40) {
        ctx!.beginPath();
        ctx!.moveTo(gx, 0);
        ctx!.lineTo(gx, H);
        ctx!.stroke();
      }
      for (let gy = 0; gy <= H; gy += 40) {
        ctx!.beginPath();
        ctx!.moveTo(0, gy);
        ctx!.lineTo(W, gy);
        ctx!.stroke();
      }

      // Draw Live Peers / Bots
      for (const p of peers.values()) {
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, 12, 0, Math.PI * 2);
        ctx!.fillStyle = p.color;
        ctx!.globalAlpha = 0.45;
        ctx!.fill();
        ctx!.globalAlpha = 1;
        ctx!.fillStyle = "rgba(255,255,255,0.6)";
        ctx!.font = "10px monospace";
        ctx!.textAlign = "center";
        ctx!.fillText(p.name, p.x, p.y - 16);
      }

      // Draw Coin Drops
      for (const d of drops) {
        ctx!.beginPath();
        ctx!.arc(d.x, d.y, 7, 0, Math.PI * 2);
        ctx!.fillStyle = "#FACC15";
        ctx!.fill();
        ctx!.strokeStyle = "#FEF08A";
        ctx!.lineWidth = 1.5;
        ctx!.stroke();
      }

      // Draw Enemies
      for (const en of enemies) {
        ctx!.beginPath();
        ctx!.arc(en.x, en.y, en.radius, 0, Math.PI * 2);
        ctx!.fillStyle = en.color;
        ctx!.fill();
        ctx!.fillStyle = "#FFFFFF";
        ctx!.font = "bold 9px monospace";
        ctx!.textAlign = "center";
        ctx!.fillText(en.label, en.x, en.y - en.radius - 4);
      }

      // Draw Orbiting Mini AI Agents
      for (const op of orbitPoints) {
        ctx!.beginPath();
        ctx!.arc(op.x, op.y, 8, 0, Math.PI * 2);
        ctx!.fillStyle = "#00FF88";
        ctx!.shadowColor = "#00FF88";
        ctx!.shadowBlur = 12;
        ctx!.fill();
        ctx!.shadowBlur = 0;
      }

      // Draw Player Pet
      ctx!.beginPath();
      ctx!.arc(player.x, player.y, 17, 0, Math.PI * 2);
      ctx!.fillStyle = playerColor;
      ctx!.shadowColor = playerColor;
      ctx!.shadowBlur = 16;
      ctx!.fill();
      ctx!.shadowBlur = 0;
      ctx!.fillStyle = "#050A07";
      ctx!.font = "bold 11px monospace";
      ctx!.textAlign = "center";
      ctx!.fillText("AI", player.x, player.y + 4);

      ctx!.fillStyle = "#FFFFFF";
      ctx!.font = "bold 10px monospace";
      ctx!.fillText(petName, player.x, player.y - 23);

      animId = requestAnimationFrame(frame);
    }

    animId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(animId);
      clearInterval(spawnTimer);
      clearInterval(countdownTimer);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("touchstart", onTouchMove);
      canvas.removeEventListener("touchmove", onTouchMove);
      channel?.unsubscribe();
    };
  }, [phase, petName, playerColor, onFinish]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#163020] bg-[#07130D] px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
          <span className="text-[#00FF88]">❤️ HP {hud.hp}%</span>
          <span className="text-amber-300">🪙 {hud.coins} Koin{eventMultiplier > 1 ? ` (x${eventMultiplier})` : ""}</span>
          <span className="text-sky-300">🤖 {hud.agents} Agents</span>
          <span className="text-white/75">⏱ {hud.timeLeft}s</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2.5 py-0.5 font-mono text-[10px] text-[#00FF88]">
            ● {hud.onlineCount} Online di Arena
          </span>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-white/60 hover:text-white"
          >
            Keluar
          </button>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-3xl border border-[#00FF88]/30 bg-[#050A07]">
        <canvas
          ref={canvasRef}
          width={720}
          height={440}
          className="block aspect-[720/440] w-full touch-none"
        />

        {/* Live Arena Leaderboard */}
        {phase === "playing" && livePeers.length > 0 ? (
          <div className="pointer-events-none absolute right-3 top-3 rounded-xl border border-white/10 bg-black/65 px-3 py-2 backdrop-blur-sm">
            <p className="font-mono text-[9px] uppercase tracking-wider text-[#00FF88]">
              Arena Live Top 5
            </p>
            <div className="mt-1 space-y-0.5 font-mono text-[10px]">
              {livePeers.map((p, idx) => (
                <div
                  key={idx}
                  className={`flex items-center justify-between gap-3 ${
                    p.isSelf ? "font-bold text-[#00FF88]" : "text-white/70"
                  }`}
                >
                  <span>
                    {idx + 1}. {p.name}
                  </span>
                  <span>{p.score}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {phase === "ready" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#050A07]/90 p-6 text-center backdrop-blur-sm">
            <p className="text-4xl">⚔️</p>
            <h3 className="mt-2 text-2xl font-black text-white">AI Arena.io — Wild Survival</h3>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-white/70">
              Gerakkan <strong>{petName}</strong> pakai <strong>sentuh/drag (HP)</strong> atau{" "}
              <strong>mouse / WASD (Desktop)</strong>. Pasukan Mini AI Agent-mu otomatis menghancurkan wave{" "}
              <em>Kerja Manual</em> &amp; <em>Burnout</em>. Kumpulkan koin sebanyak-banyaknya dalam 45 detik!
            </p>
            <button
              type="button"
              onClick={() => setPhase("playing")}
              className="mt-5 rounded-xl bg-[#00FF88] px-6 py-3 text-sm font-black text-[#050A07] shadow-lg transition hover:scale-105 hover:bg-[#5cffb3]"
            >
              Mulai Bertahan Hidup →
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
