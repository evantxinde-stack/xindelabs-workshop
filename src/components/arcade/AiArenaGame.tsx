"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { petSpriteUrl, type PetSpecies } from "@/lib/xindepet";
import { playGameSound } from "@/components/CelebrationOverlay";

type SkillChoice = {
  id: "drone" | "firerate" | "magnet" | "heal";
  icon: string;
  title: string;
  desc: string;
};

const SKILL_POOL: SkillChoice[] = [
  { id: "drone", icon: "🤖", title: "+1 AI Laser Drone", desc: "Tambah 1 drone penembak otomatis" },
  { id: "firerate", icon: "⚡", title: "Laser Overclock", desc: "Kecepatan tembak laser naik +35%" },
  { id: "magnet", icon: "🧲", title: "Super Coin Magnet", desc: "Jangkauan tarik XCoin & XP makin luas" },
  { id: "heal", icon: "❤️", title: "Nano Shield Repair", desc: "Pulihkan +35 HP & ledakkan musuh dekat" },
];

type Enemy2D = {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  isBoss: boolean;
  label: string;
  hitFlash: number;
};

type Laser2D = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
};

type Pickup2D = {
  x: number;
  y: number;
  kind: "coin" | "xp";
  value: number;
  phase: number;
};

type Particle2D = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
};

type FloatingText = {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
};

type Peer2D = {
  id: string;
  name: string;
  x: number;
  y: number;
  score: number;
  color: string;
  isBot?: boolean;
  lastSeen: number;
};

const ENEMY_LABELS = ["Manual Task", "Spam CS", "Deadline", "Bug Prod"];
const BOT_NAMES = ["DragonBot", "CyberTiger", "AutoRabbit", "NeonWolf"];

export function AiArenaGame({
  petName,
  species,
  stage = 1,
  eventMultiplier = 1,
  onFinish,
  onCancel,
}: {
  petName: string;
  species: PetSpecies;
  stage?: 1 | 2 | 3 | number;
  eventMultiplier?: number;
  onFinish: (result: { score: number; rawCoins: number }) => void;
  onCancel: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(false);
  const rotatedRef = useRef(false);
  const skillHandlerRef = useRef<(id: SkillChoice["id"]) => void>(() => {});

  const [phase, setPhase] = useState<"ready" | "playing" | "ended">("ready");
  const [forceRotate, setForceRotate] = useState(false);
  const [skillChoices, setSkillChoices] = useState<SkillChoice[] | null>(null);
  const [hud, setHud] = useState({
    hp: 100,
    coins: 0,
    score: 0,
    timeLeft: 60,
    drones: 2,
    arenaLv: 1,
    xpPct: 0,
    onlineCount: 1,
  });
  const [livePeers, setLivePeers] = useState<{ name: string; score: number; isSelf?: boolean }[]>([]);

  // Detect portrait phone and automatically rotate into fullscreen landscape!
  useEffect(() => {
    function checkOrientation() {
      const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 900;
      setForceRotate(portrait);
      rotatedRef.current = portrait;
    }
    checkOrientation();
    window.addEventListener("resize", checkOrientation);
    window.addEventListener("orientationchange", checkOrientation);
    return () => {
      window.removeEventListener("resize", checkOrientation);
      window.removeEventListener("orientationchange", checkOrientation);
    };
  }, []);

  async function enterLandscapeAndStart() {
    try {
      const el = containerRef.current;
      if (el && el.requestFullscreen) {
        await el.requestFullscreen().catch(() => {});
      }
      const orient = screen.orientation as ScreenOrientation & {
        lock?: (o: string) => Promise<void>;
      };
      if (orient && typeof orient.lock === "function") {
        await orient.lock("landscape").catch(() => {});
      }
    } catch {}
    setPhase("playing");
  }

  function handleExit() {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      const orient = screen.orientation as ScreenOrientation & { unlock?: () => void };
      if (orient && typeof orient.unlock === "function") orient.unlock();
    } catch {}
    onCancel();
  }

  function pickSkill(id: SkillChoice["id"]) {
    skillHandlerRef.current(id);
    setSkillChoices(null);
    pausedRef.current = false;
    playGameSound("xp", false);
  }

  useEffect(() => {
    if (phase !== "playing") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    pausedRef.current = false;
    const WORLD_W = 2000;
    const WORLD_H = 1300;
    const VIEW_W = 960;
    const VIEW_H = 540;

    // Load exact original Cyber Pet sprite for circular player badge!
    const petImg = new Image();
    petImg.src = petSpriteUrl(species, stage);
    let petLoaded = false;
    petImg.onload = () => {
      petLoaded = true;
    };

    const player = {
      x: WORLD_W / 2,
      y: WORLD_H / 2,
      hp: 100,
      coins: 0,
      score: 0,
      xp: 0,
      xpNeeded: 30,
      arenaLv: 1,
      drones: 2,
      fireInterval: 0.55,
      magnetRadius: 120,
      timeLeft: 60,
    };

    const enemies: Enemy2D[] = [];
    const lasers: Laser2D[] = [];
    const pickups: Pickup2D[] = [];
    const particles: Particle2D[] = [];
    const floats: FloatingText[] = [];

    // Floating Virtual Joystick (automatically follows where user's thumb touches!)
    const joy = {
      active: false,
      baseX: 140,
      baseY: VIEW_H - 120,
      knobX: 140,
      knobY: VIEW_H - 120,
      dx: 0,
      dy: 0,
    };

    function spawnBurst(x: number, y: number, color: string, count = 12) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 190;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          color,
          size: 2.5 + Math.random() * 3.5,
          life: 0.4 + Math.random() * 0.25,
        });
      }
    }

    function spawnEnemy() {
      const ang = Math.random() * Math.PI * 2;
      const dist = 420 + Math.random() * 160;
      const ex = Math.max(40, Math.min(WORLD_W - 40, player.x + Math.cos(ang) * dist));
      const ey = Math.max(40, Math.min(WORLD_H - 40, player.y + Math.sin(ang) * dist));
      const isBoss = Math.random() < 0.14;
      enemies.push({
        x: ex,
        y: ey,
        hp: isBoss ? 6 : 2,
        maxHp: isBoss ? 6 : 2,
        speed: isBoss ? 72 : 105 + Math.random() * 35,
        radius: isBoss ? 28 : 17,
        isBoss,
        label: isBoss ? "BOSS BURNOUT" : ENEMY_LABELS[Math.floor(Math.random() * ENEMY_LABELS.length)],
        hitFlash: 0,
      });
    }

    // Seed glowing Slither.io-style arena energy coins & orbs
    for (let i = 0; i < 45; i++) {
      pickups.push({
        x: 80 + Math.random() * (WORLD_W - 160),
        y: 80 + Math.random() * (WORLD_H - 160),
        kind: i % 3 === 0 ? "xp" : "coin",
        value: i % 3 === 0 ? 6 : 2,
        phase: Math.random() * Math.PI * 2,
      });
    }

    skillHandlerRef.current = (id) => {
      if (id === "drone") player.drones = Math.min(8, player.drones + 1);
      else if (id === "firerate") player.fireInterval = Math.max(0.16, player.fireInterval * 0.7);
      else if (id === "magnet") player.magnetRadius = Math.min(280, player.magnetRadius + 55);
      else if (id === "heal") {
        player.hp = Math.min(100, player.hp + 35);
        spawnBurst(player.x, player.y, "#00FF88", 24);
        for (const en of enemies) {
          const dx = en.x - player.x;
          const dy = en.y - player.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 220) {
            en.x += (dx / d) * 140;
            en.y += (dy / d) * 140;
          }
        }
      }
    };

    // Multiplayer peers + Smart bots
    const playerId = `p2d_${Math.random().toString(36).slice(2, 8)}`;
    const peers = new Map<string, Peer2D>();
    BOT_NAMES.forEach((bName, i) => {
      peers.set(`bot_${i}`, {
        id: `bot_${i}`,
        name: bName,
        x: WORLD_W / 2 + Math.cos(i * 1.6) * 320,
        y: WORLD_H / 2 + Math.sin(i * 1.6) * 260,
        score: 40 + i * 25,
        color: i % 2 === 0 ? "#38BDF8" : "#FACC15",
        isBot: true,
        lastSeen: Date.now(),
      });
    });

    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supaAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (supaUrl && supaAnon && !supaUrl.includes("build-placeholder")) {
      try {
        const client = createClient(supaUrl, supaAnon);
        channel = client.channel("xindepet-arena-2d", { config: { broadcast: { self: false } } });
        channel
          .on("broadcast", { event: "pos" }, ({ payload }) => {
            if (!payload?.id || payload.id === playerId) return;
            peers.set(payload.id, {
              id: payload.id,
              name: String(payload.name || "Player").slice(0, 14),
              x: Number(payload.x) || WORLD_W / 2,
              y: Number(payload.y) || WORLD_H / 2,
              score: Number(payload.score) || 0,
              color: "#38BDF8",
              isBot: false,
              lastSeen: Date.now(),
            });
          })
          .subscribe();
      } catch {
        channel = null;
      }
    }

    // Convert clientX/clientY to logical canvas coordinates (accounting for CSS auto-rotation!)
    function toCanvasCoords(clientX: number, clientY: number) {
      const rect = canvas!.getBoundingClientRect();
      if (rotatedRef.current) {
        // Element is rotated 90deg clockwise:
        // screen Y maps to canvas X, inverted screen X maps to canvas Y
        const u = (clientY - rect.top) / rect.height;
        const v = 1 - (clientX - rect.left) / rect.width;
        return { x: u * VIEW_W, y: v * VIEW_H };
      }
      return {
        x: ((clientX - rect.left) / rect.width) * VIEW_W,
        y: ((clientY - rect.top) / rect.height) * VIEW_H,
      };
    }

    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => keys.add(e.key.toLowerCase());
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    function startJoy(clientX: number, clientY: number) {
      const pt = toCanvasCoords(clientX, clientY);
      joy.active = true;
      joy.baseX = pt.x;
      joy.baseY = pt.y;
      joy.knobX = pt.x;
      joy.knobY = pt.y;
      joy.dx = 0;
      joy.dy = 0;
    }

    function moveJoy(clientX: number, clientY: number) {
      if (!joy.active) return;
      const pt = toCanvasCoords(clientX, clientY);
      const dx = pt.x - joy.baseX;
      const dy = pt.y - joy.baseY;
      const maxR = 54;
      const dist = Math.hypot(dx, dy);
      if (dist > 4) {
        const clamped = Math.min(maxR, dist);
        joy.knobX = joy.baseX + (dx / dist) * clamped;
        joy.knobY = joy.baseY + (dy / dist) * clamped;
        joy.dx = dx / dist;
        joy.dy = dy / dist;
      } else {
        joy.knobX = joy.baseX;
        joy.knobY = joy.baseY;
        joy.dx = 0;
        joy.dy = 0;
      }
    }

    function endJoy() {
      joy.active = false;
      joy.dx = 0;
      joy.dy = 0;
    }

    const onMouseDown = (e: MouseEvent) => startJoy(e.clientX, e.clientY);
    const onMouseMove = (e: MouseEvent) => moveJoy(e.clientX, e.clientY);
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches[0]) {
        e.preventDefault();
        startJoy(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        e.preventDefault();
        moveJoy(e.touches[0].clientX, e.touches[0].clientY);
      }
    };

    canvas.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", endJoy);
    canvas.addEventListener("touchstart", onTouchStart, { passive: false });
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    canvas.addEventListener("touchend", endJoy);

    let finished = false;
    const spawnTimer = setInterval(() => {
      if (!pausedRef.current && !finished && enemies.length < 28) spawnEnemy();
    }, 850);

    const secondTimer = setInterval(() => {
      if (pausedRef.current || finished) return;
      player.timeLeft -= 1;

      channel?.send({
        type: "broadcast",
        event: "pos",
        payload: { id: playerId, name: petName, x: player.x, y: player.y, score: player.score },
      });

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
        timeLeft: Math.max(0, player.timeLeft),
        drones: player.drones,
        arenaLv: player.arenaLv,
        xpPct: Math.min(100, Math.round((player.xp / Math.max(1, player.xpNeeded)) * 100)),
        onlineCount: 1 + realPeers,
      });

      if (player.timeLeft <= 0 && !finished) {
        finished = true;
        setPhase("ended");
        onFinish({ score: player.score, rawCoins: Math.min(120, Math.max(10, player.coins)) });
      }
    }, 1000);

    let animId = 0;
    let lastTs = performance.now();
    let orbitAng = 0;
    let fireAcc = 0;

    function frame(ts: number) {
      if (finished) return;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (!pausedRef.current) {
        // Movement from Keyboard OR Floating Virtual Joystick
        let mx = 0;
        let my = 0;
        if (keys.has("arrowleft") || keys.has("a")) mx -= 1;
        if (keys.has("arrowright") || keys.has("d")) mx += 1;
        if (keys.has("arrowup") || keys.has("w")) my -= 1;
        if (keys.has("arrowdown") || keys.has("s")) my += 1;

        if (mx === 0 && my === 0 && joy.active) {
          mx = joy.dx;
          my = joy.dy;
        }

        const mag = Math.hypot(mx, my);
        const speed = 250;
        if (mag > 0.01) {
          player.x += (mx / mag) * speed * dt;
          player.y += (my / mag) * speed * dt;
        }
        player.x = Math.max(36, Math.min(WORLD_W - 36, player.x));
        player.y = Math.max(36, Math.min(WORLD_H - 36, player.y));

        // Orbiting AI Drones
        orbitAng += dt * 3.2;
        const dronesPos = Array.from({ length: player.drones }, (_, i) => {
          const a = orbitAng + (i * Math.PI * 2) / player.drones;
          return { x: player.x + Math.cos(a) * 58, y: player.y + Math.sin(a) * 58 };
        });

        // Auto-Fire Laser Beams at nearest enemy
        fireAcc += dt;
        if (fireAcc >= player.fireInterval && enemies.length > 0) {
          fireAcc = 0;
          let nearest = enemies[0];
          let bestD = Infinity;
          for (const en of enemies) {
            const d = Math.hypot(en.x - player.x, en.y - player.y);
            if (d < bestD) {
              bestD = d;
              nearest = en;
            }
          }
          if (bestD < 460) {
            const shots = Math.min(3, Math.max(1, Math.floor(player.drones / 2)));
            for (let s = 0; s < shots; s++) {
              const dp = dronesPos[s % dronesPos.length];
              const lx = nearest.x - dp.x;
              const ly = nearest.y - dp.y;
              const ll = Math.hypot(lx, ly) || 1;
              lasers.push({ x: dp.x, y: dp.y, vx: (lx / ll) * 620, vy: (ly / ll) * 620, life: 0.85 });
            }
          }
        }

        // Lasers update & hit detection
        for (let i = lasers.length - 1; i >= 0; i--) {
          const l = lasers[i];
          l.life -= dt;
          l.x += l.vx * dt;
          l.y += l.vy * dt;
          let hit = false;
          for (let j = enemies.length - 1; j >= 0; j--) {
            const en = enemies[j];
            if (Math.hypot(en.x - l.x, en.y - l.y) < en.radius + 7) {
              en.hp -= 1;
              en.hitFlash = 0.12;
              hit = true;
              spawnBurst(l.x, l.y, "#00FF88", 5);
              if (en.hp <= 0) {
                player.score += en.isBoss ? 60 : 20;
                spawnBurst(en.x, en.y, en.isBoss ? "#F43F5E" : "#FB923C", 14);
                pickups.push({ x: en.x, y: en.y, kind: "coin", value: en.isBoss ? 12 : 4, phase: 0 });
                pickups.push({ x: en.x + 16, y: en.y + 12, kind: "xp", value: en.isBoss ? 18 : 8, phase: 1 });
                enemies.splice(j, 1);
              }
              break;
            }
          }
          if (hit || l.life <= 0) lasers.splice(i, 1);
        }

        // Enemies move & collide
        for (let i = enemies.length - 1; i >= 0; i--) {
          const en = enemies[i];
          if (en.hitFlash > 0) en.hitFlash -= dt;
          const dx = player.x - en.x;
          const dy = player.y - en.y;
          const d = Math.hypot(dx, dy) || 1;
          en.x += (dx / d) * en.speed * dt;
          en.y += (dy / d) * en.speed * dt;

          if (d < en.radius + 24) {
            player.hp -= en.isBoss ? 20 : 12;
            spawnBurst(player.x, player.y, "#F43F5E", 14);
            playGameSound("wrong", false);
            enemies.splice(i, 1);
            if (player.hp <= 0 && !finished) {
              finished = true;
              setPhase("ended");
              onFinish({ score: player.score, rawCoins: Math.min(120, Math.max(6, player.coins)) });
              return;
            }
          }
        }

        // Pickups (Magnet + collect)
        for (let i = pickups.length - 1; i >= 0; i--) {
          const pk = pickups[i];
          const dx = player.x - pk.x;
          const dy = player.y - pk.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < player.magnetRadius) {
            pk.x += (dx / d) * 420 * dt;
            pk.y += (dy / d) * 420 * dt;
          }
          if (d < 30) {
            if (pk.kind === "coin") {
              player.coins += pk.value;
              player.score += pk.value * 3;
              floats.push({ x: pk.x, y: pk.y - 10, text: `+${pk.value} 🪙`, color: "#FACC15", life: 0.7 });
              playGameSound("correct", false);
            } else {
              player.xp += pk.value;
              if (player.xp >= player.xpNeeded) {
                player.xp -= player.xpNeeded;
                player.arenaLv += 1;
                player.xpNeeded = Math.round(player.xpNeeded * 1.35);
                pausedRef.current = true;
                setSkillChoices([...SKILL_POOL].sort(() => Math.random() - 0.5).slice(0, 3));
              }
            }
            pickups.splice(i, 1);
          }
        }

        // Bots wander
        for (const p of peers.values()) {
          if (p.isBot) {
            p.x += Math.cos(ts / 1100 + p.name.length) * 110 * dt;
            p.y += Math.sin(ts / 1300 + p.name.length) * 95 * dt;
            p.x = Math.max(80, Math.min(WORLD_W - 80, p.x));
            p.y = Math.max(80, Math.min(WORLD_H - 80, p.y));
            if (Math.random() < 0.02) p.score += 6;
          }
        }

        // Particles & Floating Texts
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.life -= dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          if (pt.life <= 0) particles.splice(i, 1);
        }
        for (let i = floats.length - 1; i >= 0; i--) {
          const fl = floats[i];
          fl.life -= dt;
          fl.y -= 36 * dt;
          if (fl.life <= 0) floats.splice(i, 1);
        }
      }

      // === RENDER 2D SLITHER / WILD SURVIVAL WORLD ===
      const camX = Math.max(0, Math.min(WORLD_W - VIEW_W, player.x - VIEW_W / 2));
      const camY = Math.max(0, Math.min(WORLD_H - VIEW_H, player.y - VIEW_H / 2));

      ctx!.fillStyle = "#040B08";
      ctx!.fillRect(0, 0, VIEW_W, VIEW_H);

      ctx!.save();
      ctx!.translate(-camX, -camY);

      // Cyber Grid Background (Slither.io style crisp glowing grid!)
      ctx!.strokeStyle = "rgba(0,255,136,0.08)";
      ctx!.lineWidth = 1;
      const step = 48;
      const startX = Math.floor(camX / step) * step;
      const startY = Math.floor(camY / step) * step;
      for (let gx = startX; gx <= camX + VIEW_W; gx += step) {
        ctx!.beginPath();
        ctx!.moveTo(gx, camY);
        ctx!.lineTo(gx, camY + VIEW_H);
        ctx!.stroke();
      }
      for (let gy = startY; gy <= camY + VIEW_H; gy += step) {
        ctx!.beginPath();
        ctx!.moveTo(camX, gy);
        ctx!.lineTo(camX + VIEW_W, gy);
        ctx!.stroke();
      }

      // World Glowing Border
      ctx!.strokeStyle = "#00FF88";
      ctx!.lineWidth = 4;
      ctx!.strokeRect(12, 12, WORLD_W - 24, WORLD_H - 24);

      // Draw Pickups (Glowing XCoins & XP Gems)
      for (const pk of pickups) {
        const pulse = 1 + Math.sin(ts / 220 + pk.phase) * 0.16;
        ctx!.beginPath();
        ctx!.arc(pk.x, pk.y, (pk.kind === "coin" ? 8.5 : 6.5) * pulse, 0, Math.PI * 2);
        ctx!.fillStyle = pk.kind === "coin" ? "#FACC15" : "#38BDF8";
        ctx!.shadowColor = pk.kind === "coin" ? "#FACC15" : "#38BDF8";
        ctx!.shadowBlur = 10;
        ctx!.fill();
        ctx!.shadowBlur = 0;
      }

      // Draw Peers / Bots
      for (const p of peers.values()) {
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, 17, 0, Math.PI * 2);
        ctx!.fillStyle = p.color;
        ctx!.globalAlpha = 0.5;
        ctx!.fill();
        ctx!.globalAlpha = 1;
        ctx!.strokeStyle = p.color;
        ctx!.lineWidth = 2;
        ctx!.stroke();
        ctx!.fillStyle = "#FFFFFF";
        ctx!.font = "bold 11px monospace";
        ctx!.textAlign = "center";
        ctx!.fillText(p.name, p.x, p.y - 22);
      }

      // Draw Lasers
      ctx!.strokeStyle = "#00FF88";
      ctx!.lineWidth = 4;
      ctx!.shadowColor = "#00FF88";
      ctx!.shadowBlur = 10;
      for (const l of lasers) {
        ctx!.beginPath();
        ctx!.moveTo(l.x, l.y);
        ctx!.lineTo(l.x - l.vx * 0.025, l.y - l.vy * 0.025);
        ctx!.stroke();
      }
      ctx!.shadowBlur = 0;

      // Draw Enemies + Boss HP bar
      for (const en of enemies) {
        ctx!.beginPath();
        ctx!.arc(en.x, en.y, en.radius, 0, Math.PI * 2);
        ctx!.fillStyle = en.hitFlash > 0 ? "#FFFFFF" : en.isBoss ? "#F43F5E" : "#F97316";
        ctx!.shadowColor = en.isBoss ? "#F43F5E" : "#F97316";
        ctx!.shadowBlur = 12;
        ctx!.fill();
        ctx!.shadowBlur = 0;

        ctx!.fillStyle = "#FFFFFF";
        ctx!.font = "bold 10px monospace";
        ctx!.textAlign = "center";
        ctx!.fillText(en.label, en.x, en.y - en.radius - 8);

        if (en.hp < en.maxHp) {
          ctx!.fillStyle = "rgba(0,0,0,0.6)";
          ctx!.fillRect(en.x - 18, en.y + en.radius + 5, 36, 4);
          ctx!.fillStyle = "#00FF88";
          ctx!.fillRect(en.x - 18, en.y + en.radius + 5, 36 * (en.hp / en.maxHp), 4);
        }
      }

      // Draw Orbiting AI Drones
      for (let i = 0; i < player.drones; i++) {
        const a = orbitAng + (i * Math.PI * 2) / player.drones;
        const dx = player.x + Math.cos(a) * 58;
        const dy = player.y + Math.sin(a) * 58;
        ctx!.beginPath();
        ctx!.arc(dx, dy, 8.5, 0, Math.PI * 2);
        ctx!.fillStyle = "#00FF88";
        ctx!.shadowColor = "#00FF88";
        ctx!.shadowBlur = 14;
        ctx!.fill();
        ctx!.shadowBlur = 0;
      }

      // Draw Player Circular Avatar with Exact Cyber Pet Artwork!
      ctx!.save();
      ctx!.beginPath();
      ctx!.arc(player.x, player.y, 26, 0, Math.PI * 2);
      ctx!.closePath();
      ctx!.shadowColor = "#00FF88";
      ctx!.shadowBlur = 18;
      ctx!.strokeStyle = "#00FF88";
      ctx!.lineWidth = 3.5;
      ctx!.stroke();
      ctx!.shadowBlur = 0;
      ctx!.clip();
      if (petLoaded) {
        ctx!.drawImage(petImg, player.x - 28, player.y - 26, 56, 52);
      } else {
        ctx!.fillStyle = "#00FF88";
        ctx!.fillRect(player.x - 26, player.y - 26, 52, 52);
      }
      ctx!.restore();

      ctx!.fillStyle = "#FFFFFF";
      ctx!.font = "bold 12px monospace";
      ctx!.textAlign = "center";
      ctx!.fillText(petName, player.x, player.y - 32);

      // Draw Particles & Floating Texts
      for (const pt of particles) {
        ctx!.fillStyle = pt.color;
        ctx!.globalAlpha = Math.max(0, pt.life * 2);
        ctx!.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx!.globalAlpha = 1;
      for (const fl of floats) {
        ctx!.fillStyle = fl.color;
        ctx!.font = "bold 13px monospace";
        ctx!.textAlign = "center";
        ctx!.fillText(fl.text, fl.x, fl.y);
      }

      ctx!.restore();

      // === SCREEN-SPACE OVERLAY: FLOATING VIRTUAL JOYSTICK & MINIMAP ===
      if (joy.active) {
        ctx!.beginPath();
        ctx!.arc(joy.baseX, joy.baseY, 54, 0, Math.PI * 2);
        ctx!.fillStyle = "rgba(0, 255, 136, 0.1)";
        ctx!.fill();
        ctx!.strokeStyle = "rgba(0, 255, 136, 0.55)";
        ctx!.lineWidth = 2.5;
        ctx!.stroke();

        ctx!.beginPath();
        ctx!.arc(joy.knobX, joy.knobY, 22, 0, Math.PI * 2);
        ctx!.fillStyle = "rgba(0, 255, 136, 0.78)";
        ctx!.fill();
      } else {
        // Subtle idle thumbstick hint bottom-left
        ctx!.beginPath();
        ctx!.arc(105, VIEW_H - 95, 42, 0, Math.PI * 2);
        ctx!.strokeStyle = "rgba(255,255,255,0.22)";
        ctx!.lineWidth = 2;
        ctx!.setLineDash([6, 6]);
        ctx!.stroke();
        ctx!.setLineDash([]);
        ctx!.beginPath();
        ctx!.arc(105, VIEW_H - 95, 16, 0, Math.PI * 2);
        ctx!.fillStyle = "rgba(0, 255, 136, 0.35)";
        ctx!.fill();
        ctx!.fillStyle = "rgba(255,255,255,0.5)";
        ctx!.font = "10px monospace";
        ctx!.textAlign = "center";
        ctx!.fillText("JOYSTICK", 105, VIEW_H - 36);
      }

      // Compact Radar Minimap bottom-right
      const mmW = 110;
      const mmH = 72;
      const mmX = VIEW_W - mmW - 16;
      const mmY = VIEW_H - mmH - 16;
      ctx!.fillStyle = "rgba(4, 11, 8, 0.75)";
      ctx!.fillRect(mmX, mmY, mmW, mmH);
      ctx!.strokeStyle = "rgba(0,255,136,0.35)";
      ctx!.lineWidth = 1.5;
      ctx!.strokeRect(mmX, mmY, mmW, mmH);
      // Player dot on minimap
      ctx!.fillStyle = "#00FF88";
      ctx!.beginPath();
      ctx!.arc(mmX + (player.x / WORLD_W) * mmW, mmY + (player.y / WORLD_H) * mmH, 3.5, 0, Math.PI * 2);
      ctx!.fill();
      // Enemy dots on minimap
      ctx!.fillStyle = "#F43F5E";
      for (const en of enemies) {
        ctx!.fillRect(mmX + (en.x / WORLD_W) * mmW - 1, mmY + (en.y / WORLD_H) * mmH - 1, 2.5, 2.5);
      }

      animId = requestAnimationFrame(frame);
    }

    animId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(animId);
      clearInterval(spawnTimer);
      clearInterval(secondTimer);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", endJoy);
      canvas.removeEventListener("mousedown", onMouseDown);
      canvas.removeEventListener("touchstart", onTouchStart);
      canvas.removeEventListener("touchmove", onTouchMove);
      canvas.removeEventListener("touchend", endJoy);
      channel?.unsubscribe();
    };
  }, [phase, petName, species, stage, onFinish]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#020705]"
    >
      {/* Auto-Rotated Fullscreen Landscape Stage on Portrait Phones! */}
      <div
        style={
          forceRotate
            ? {
                width: "100dvh",
                height: "100dvw",
                transform: "rotate(90deg)",
                transformOrigin: "center center",
              }
            : undefined
        }
        className={`relative flex flex-col overflow-hidden bg-[#040B08] ${
          forceRotate ? "shrink-0" : "h-[100dvh] w-[100dvw]"
        }`}
      >
        {/* Top Compact Landscape HUD */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 bg-gradient-to-b from-black/80 via-black/35 to-transparent px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-xs">
            <span className="rounded-full border border-[#00FF88]/40 bg-black/70 px-2.5 py-0.5 text-[#00FF88]">
              ❤️ {hud.hp}%
            </span>
            <span className="rounded-full border border-amber-400/45 bg-black/70 px-2.5 py-0.5 font-black text-amber-300">
              🪙 {hud.coins} XCoin{eventMultiplier > 1 ? ` x${eventMultiplier}` : ""}
            </span>
            <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-sky-300">
              🤖 {hud.drones} · Lv.{hud.arenaLv}
            </span>
            <span className="rounded-full bg-black/65 px-2.5 py-0.5 text-white/85">
              ⏱ {hud.timeLeft}s
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#00FF88]/30 bg-black/65 px-2.5 py-0.5 font-mono text-[10px] text-[#00FF88]">
              ● {hud.onlineCount} Online
            </span>
            <button
              type="button"
              onClick={handleExit}
              className="pointer-events-auto rounded-lg border border-white/20 bg-black/70 px-2.5 py-1 font-mono text-xs font-bold text-white/85 hover:border-rose-400 hover:text-rose-300"
            >
              ✕ Keluar
            </button>
          </div>
        </div>

        {/* XP Bar right below HUD */}
        <div className="pointer-events-none absolute inset-x-0 top-11 z-20 px-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-[#00FF88] transition-all"
              style={{ width: `${hud.xpPct}%` }}
            />
          </div>
        </div>

        {/* 2D High-Polish Canvas */}
        <canvas
          ref={canvasRef}
          width={960}
          height={540}
          className="h-full w-full touch-none object-cover"
        />

        {/* Live Top 5 */}
        {phase === "playing" && livePeers.length > 0 ? (
          <div className="pointer-events-none absolute right-3 top-14 z-10 rounded-xl border border-white/10 bg-black/60 px-2.5 py-1.5 backdrop-blur-sm">
            <p className="font-mono text-[9px] uppercase tracking-wider text-[#00FF88]">Top 5</p>
            <div className="mt-0.5 space-y-0.5 font-mono text-[10px]">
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

        {/* Wild Survival Skill Upgrade Picker */}
        {skillChoices ? (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/82 p-4 backdrop-blur-sm">
            <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#00FF88]">
              ⚡ LEVEL UP · PILIH 1 SKILL UPGRADE
            </p>
            <div className="mt-3 grid w-full max-w-xl grid-cols-3 gap-2.5">
              {skillChoices.map((sk) => (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => pickSkill(sk.id)}
                  className="flex flex-col items-center rounded-2xl border border-[#00FF88]/45 bg-[#071911] p-3 text-center transition hover:scale-105 hover:border-[#00FF88]"
                >
                  <span className="text-2xl">{sk.icon}</span>
                  <p className="mt-1.5 text-xs font-black text-white">{sk.title}</p>
                  <p className="mt-1 text-[10px] text-white/65">{sk.desc}</p>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Ready Screen */}
        {phase === "ready" ? (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#040B08]/92 p-6 text-center backdrop-blur-sm">
            <span className="rounded-full border border-[#00FF88]/40 bg-[#00FF88]/10 px-3 py-1 font-mono text-[10px] font-bold text-[#00FF88]">
              2D LANDSCAPE ARENA · FLOATING JOYSTICK
            </span>
            <h3 className="mt-3 text-2xl font-black text-white sm:text-3xl">⚔️ AI Arena.io</h3>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-white/75">
              Sentuh &amp; geser layar di mana saja — <strong>Virtual Joystick otomatis mengikuti jarimu</strong>{" "}
              (atau pakai WASD di desktop)! Drone AI menembak laser otomatis, kumpulkan{" "}
              <strong className="text-sky-300">XP Biru</strong> untuk upgrade skill &amp; sabet{" "}
              <strong className="text-amber-300">XCoin Emas</strong>!
            </p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={enterLandscapeAndStart}
                className="rounded-xl bg-[#00FF88] px-7 py-3 text-sm font-black text-[#050A07] shadow-[0_0_25px_rgba(0,255,136,0.45)] transition hover:scale-105 hover:bg-[#5cffb3]"
              >
                Masuk Arena Landscape →
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="rounded-xl border border-white/15 px-4 py-3 text-xs font-semibold text-white/65 hover:text-white"
              >
                Batal
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
