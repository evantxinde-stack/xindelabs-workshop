"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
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
  { id: "drone", icon: "🤖", title: "+1 AI Laser Drone", desc: "Tambah 1 drone 3D penembak otomatis" },
  { id: "firerate", icon: "⚡", title: "Laser Overclock", desc: "Kecepatan tembak laser naik +35%" },
  { id: "magnet", icon: "🧲", title: "Super Coin Magnet", desc: "Jangkauan tarik XCoin & XP makin luas" },
  { id: "heal", icon: "❤️", title: "Nano Shield Repair", desc: "Pulihkan +35 HP & ledakkan musuh dekat" },
];

type Enemy3D = {
  mesh: THREE.Mesh;
  hp: number;
  maxHp: number;
  speed: number;
  isBoss: boolean;
  radius: number;
};

type LaserBolt = {
  mesh: THREE.Mesh;
  vx: number;
  vz: number;
  life: number;
};

type Pickup3D = {
  mesh: THREE.Mesh;
  kind: "coin" | "xp";
  value: number;
};

type Particle3D = {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
};

type Peer3D = {
  id: string;
  name: string;
  x: number;
  z: number;
  score: number;
  isBot?: boolean;
  lastSeen: number;
  mesh: THREE.Group;
};

const BOT_NAMES = ["DragonBot", "CyberTiger", "AutoRabbit"];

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
  const mountRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const skillHandlerRef = useRef<(skillId: SkillChoice["id"]) => void>(() => {});

  const [phase, setPhase] = useState<"ready" | "playing" | "ended">("ready");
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

  function pickSkill(id: SkillChoice["id"]) {
    skillHandlerRef.current(id);
    setSkillChoices(null);
    pausedRef.current = false;
    playGameSound("xp", false);
  }

  useEffect(() => {
    if (phase !== "playing") return;
    const container = mountRef.current;
    if (!container) return;

    pausedRef.current = false;
    const ARENA_R = 16;

    // 1. Setup 3D Isometric Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040b08);
    scene.fog = new THREE.FogExp2(0x040b08, 0.018);

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 440;
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 140);
    camera.position.set(0, 18.5, 16);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    // 2. Dynamic Cyber Lights
    scene.add(new THREE.AmbientLight(0x88ffbb, 0.75));
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
    dirLight.position.set(12, 24, 10);
    scene.add(dirLight);
    const playerLight = new THREE.PointLight(0x00ff88, 3.6, 18);
    playerLight.position.set(0, 3.2, 0);
    scene.add(playerLight);

    // 3. 3D Cyber Arena Floor, Grid, Boundary Ring & Corner Monoliths
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(ARENA_R + 1.2, 48),
      new THREE.MeshStandardMaterial({ color: 0x06140e, roughness: 0.75, metalness: 0.35 }),
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const grid = new THREE.GridHelper(ARENA_R * 2, 24, 0x00ff88, 0x103423);
    grid.position.y = 0.02;
    scene.add(grid);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_R - 0.15, ARENA_R + 0.15, 64),
      new THREE.MeshBasicMaterial({ color: 0x00ff88, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    scene.add(ring);

    // 4 Corner Neon Monolith Pillars
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x0a2519,
      emissive: 0x00ff88,
      emissiveIntensity: 0.35,
    });
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.5, 1.1), pillarMat);
      p.position.set(Math.cos(ang) * (ARENA_R + 0.5), 2.25, Math.sin(ang) * (ARENA_R + 0.5));
      scene.add(p);
    }

    // 4. Player 3D Hover Platform + Original Cyber Pet Sprite!
    const playerGroup = new THREE.Group();
    const baseDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.05, 1.2, 0.25, 24),
      new THREE.MeshStandardMaterial({
        color: 0x0a2e1e,
        emissive: 0x00ff88,
        emissiveIntensity: 0.65,
        metalness: 0.75,
        roughness: 0.25,
      }),
    );
    baseDisc.position.y = 0.2;
    playerGroup.add(baseDisc);

    const texLoader = new THREE.TextureLoader();
    const petTex = texLoader.load(petSpriteUrl(species, stage));
    petTex.colorSpace = THREE.SRGBColorSpace;
    const petSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: petTex }));
    petSprite.scale.set(2.3, 1.95, 1);
    petSprite.position.y = 1.45;
    playerGroup.add(petSprite);
    scene.add(playerGroup);

    // Orbiting 3D AI Laser Drones
    const droneGeo = new THREE.OctahedronGeometry(0.36, 0);
    const droneMat = new THREE.MeshStandardMaterial({
      color: 0x00ff88,
      emissive: 0x00ff88,
      emissiveIntensity: 0.9,
    });
    const droneMeshes: THREE.Mesh[] = [];
    function syncDroneMeshes(count: number) {
      while (droneMeshes.length < count) {
        const m = new THREE.Mesh(droneGeo, droneMat);
        scene.add(m);
        droneMeshes.push(m);
      }
    }

    // 5. Game State & Upgradeable Stats (Wild Survival style!)
    const state = {
      x: 0,
      z: 0,
      hp: 100,
      coins: 0,
      score: 0,
      xp: 0,
      xpNeeded: 30,
      arenaLv: 1,
      drones: 2,
      fireInterval: 0.62,
      magnetRadius: 4.0,
      timeLeft: 60,
    };
    syncDroneMeshes(state.drones);

    // Reusable geometries
    const enemyGeo = new THREE.DodecahedronGeometry(0.75, 0);
    const bossGeo = new THREE.IcosahedronGeometry(1.35, 0);
    const enemyMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xc2410c,
      emissiveIntensity: 0.55,
    });
    const bossMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xbe123c,
      emissiveIntensity: 0.85,
    });
    const laserGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const laserMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 });
    const coinGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.1, 14);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.6,
      metalness: 0.85,
    });
    const xpGeo = new THREE.OctahedronGeometry(0.28, 0);
    const xpMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const partGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);

    const enemies: Enemy3D[] = [];
    const lasers: LaserBolt[] = [];
    const pickups: Pickup3D[] = [];
    const particles: Particle3D[] = [];

    function spawnBurst(x: number, y: number, z: number, colorHex: number, count = 10) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      for (let i = 0; i < count; i++) {
        const m = new THREE.Mesh(partGeo, mat);
        m.position.set(x, y, z);
        scene.add(m);
        particles.push({
          mesh: m,
          vx: (Math.random() - 0.5) * 8,
          vy: 2 + Math.random() * 5,
          vz: (Math.random() - 0.5) * 8,
          life: 0.45 + Math.random() * 0.25,
        });
      }
    }

    function spawnEnemy() {
      const ang = Math.random() * Math.PI * 2;
      const dist = ARENA_R - 0.6;
      const isBoss = Math.random() < 0.14;
      const mesh = new THREE.Mesh(isBoss ? bossGeo : enemyGeo, isBoss ? bossMat : enemyMat);
      mesh.position.set(Math.cos(ang) * dist, isBoss ? 1.35 : 0.8, Math.sin(ang) * dist);
      scene.add(mesh);
      enemies.push({
        mesh,
        hp: isBoss ? 5 : 2,
        maxHp: isBoss ? 5 : 2,
        speed: isBoss ? 2.5 : 3.5 + Math.random() * 1.1,
        isBoss,
        radius: isBoss ? 1.35 : 0.8,
      });
    }

    // Skill Upgrade Handler
    skillHandlerRef.current = (skillId) => {
      if (skillId === "drone") {
        state.drones = Math.min(7, state.drones + 1);
        syncDroneMeshes(state.drones);
      } else if (skillId === "firerate") {
        state.fireInterval = Math.max(0.18, state.fireInterval * 0.72);
      } else if (skillId === "magnet") {
        state.magnetRadius = Math.min(11, state.magnetRadius + 2.4);
      } else if (skillId === "heal") {
        state.hp = Math.min(100, state.hp + 35);
        // Shockwave pushback nearby enemies!
        for (const en of enemies) {
          const dx = en.mesh.position.x - state.x;
          const dz = en.mesh.position.z - state.z;
          const d = Math.hypot(dx, dz) || 1;
          if (d < 6.5) {
            en.mesh.position.x += (dx / d) * 4.5;
            en.mesh.position.z += (dz / d) * 4.5;
          }
        }
        spawnBurst(state.x, 1.2, state.z, 0x00ff88, 20);
      }
    };

    // 6. Live Multiplayer Peers + Smart 3D Bots
    const playerId = `p3d_${Math.random().toString(36).slice(2, 8)}`;
    const peers = new Map<string, Peer3D>();

    function makePeerMesh(colorHex: number) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 1.35, 8),
        new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.45 }),
      );
      body.position.y = 0.8;
      g.add(body);
      scene.add(g);
      return g;
    }

    BOT_NAMES.forEach((bName, i) => {
      const col = i === 0 ? 0x38bdf8 : i === 1 ? 0xfacc15 : 0xa78bfa;
      const ang = (i * Math.PI * 2) / 3;
      const g = makePeerMesh(col);
      g.position.set(Math.cos(ang) * 7, 0, Math.sin(ang) * 7);
      peers.set(`bot_${i}`, {
        id: `bot_${i}`,
        name: bName,
        x: g.position.x,
        z: g.position.z,
        score: 30 + i * 20,
        isBot: true,
        lastSeen: Date.now(),
        mesh: g,
      });
    });

    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supaAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (supaUrl && supaAnon && !supaUrl.includes("build-placeholder")) {
      try {
        const client = createClient(supaUrl, supaAnon);
        channel = client.channel("xindepet-arena-3d", { config: { broadcast: { self: false } } });
        channel
          .on("broadcast", { event: "pos" }, ({ payload }) => {
            if (!payload?.id || payload.id === playerId) return;
            const existing = peers.get(payload.id);
            if (existing) {
              existing.x = Number(payload.x) || 0;
              existing.z = Number(payload.z) || 0;
              existing.score = Number(payload.score) || 0;
              existing.lastSeen = Date.now();
            } else {
              const g = makePeerMesh(0x38bdf8);
              peers.set(payload.id, {
                id: payload.id,
                name: String(payload.name || "Player").slice(0, 14),
                x: Number(payload.x) || 0,
                z: Number(payload.z) || 0,
                score: Number(payload.score) || 0,
                isBot: false,
                lastSeen: Date.now(),
                mesh: g,
              });
            }
          })
          .subscribe();
      } catch {
        channel = null;
      }
    }

    // Seed initial coins
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4 + Math.random() * 7;
      const c = new THREE.Mesh(coinGeo, coinMat);
      c.rotation.z = Math.PI / 2;
      c.position.set(Math.cos(a) * r, 0.55, Math.sin(a) * r);
      scene.add(c);
      pickups.push({ mesh: c, kind: "coin", value: 3 });
    }

    // 7. Input: WASD/Arrows + Smooth 3D Ground Raycast Pointer / Touch Drag
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => keys.add(e.key.toLowerCase());
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    let pointerDirX = 0;
    let pointerDirZ = 0;
    let pointerDown = false;
    const domEl = renderer.domElement;

    function updatePointerDir(clientX: number, clientY: number) {
      const rect = domEl.getBoundingClientRect();
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((clientY - rect.top) / rect.height) * 2 - 1;
      const len = Math.hypot(nx, ny);
      if (len > 0.08) {
        pointerDirX = nx / len;
        pointerDirZ = ny / len;
      } else {
        pointerDirX = 0;
        pointerDirZ = 0;
      }
    }

    const onMouseDown = (e: MouseEvent) => {
      pointerDown = true;
      updatePointerDir(e.clientX, e.clientY);
    };
    const onMouseMove = (e: MouseEvent) => {
      if (pointerDown) updatePointerDir(e.clientX, e.clientY);
    };
    const onMouseUp = () => {
      pointerDown = false;
      pointerDirX = 0;
      pointerDirZ = 0;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        e.preventDefault();
        pointerDown = true;
        updatePointerDir(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchEnd = () => {
      pointerDown = false;
      pointerDirX = 0;
      pointerDirZ = 0;
    };

    domEl.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    domEl.addEventListener("touchstart", onTouchMove, { passive: false });
    domEl.addEventListener("touchmove", onTouchMove, { passive: false });
    domEl.addEventListener("touchend", onTouchEnd);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 440;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    // Timers
    let finished = false;
    const spawnTimer = setInterval(() => {
      if (!pausedRef.current && !finished) spawnEnemy();
    }, 900);

    const secondTimer = setInterval(() => {
      if (pausedRef.current || finished) return;
      state.timeLeft -= 1;

      channel?.send({
        type: "broadcast",
        event: "pos",
        payload: { id: playerId, name: petName, x: state.x, z: state.z, score: state.score },
      });

      const now = Date.now();
      let realPeers = 0;
      for (const [k, p] of peers.entries()) {
        if (!p.isBot && now - p.lastSeen > 8000) {
          scene.remove(p.mesh);
          peers.delete(k);
        } else if (!p.isBot) realPeers += 1;
      }

      const board = [
        { name: `${petName} (Kamu)`, score: state.score, isSelf: true },
        ...Array.from(peers.values()).map((p) => ({ name: p.name, score: p.score })),
      ]
        .sort((a, b) => b.score - a.score)
        .slice(0, 5);
      setLivePeers(board);

      setHud({
        hp: Math.max(0, Math.round(state.hp)),
        coins: state.coins,
        score: state.score,
        timeLeft: Math.max(0, state.timeLeft),
        drones: state.drones,
        arenaLv: state.arenaLv,
        xpPct: Math.min(100, Math.round((state.xp / Math.max(1, state.xpNeeded)) * 100)),
        onlineCount: 1 + realPeers,
      });

      if (state.timeLeft <= 0 && !finished) {
        finished = true;
        setPhase("ended");
        onFinish({ score: state.score, rawCoins: Math.min(120, Math.max(10, state.coins)) });
      }
    }, 1000);

    // 8. 60fps 3D Arena Loop
    let animId = 0;
    let lastTs = performance.now();
    let orbitAngle = 0;
    let fireAcc = 0;
    let shake = 0;

    function animate(ts: number) {
      if (finished) return;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (pausedRef.current) {
        renderer.render(scene, camera);
        animId = requestAnimationFrame(animate);
        return;
      }

      // Move Player
      let dx = 0;
      let dz = 0;
      if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
      if (keys.has("arrowright") || keys.has("d")) dx += 1;
      if (keys.has("arrowup") || keys.has("w")) dz -= 1;
      if (keys.has("arrowdown") || keys.has("s")) dz += 1;

      if (dx === 0 && dz === 0 && pointerDown) {
        dx = pointerDirX;
        dz = pointerDirZ;
      }

      const len = Math.hypot(dx, dz);
      const speed = 7.4;
      if (len > 0.01) {
        state.x += (dx / len) * speed * dt;
        state.z += (dz / len) * speed * dt;
      }

      // Clamp within circular arena
      const rNow = Math.hypot(state.x, state.z);
      if (rNow > ARENA_R - 1.2) {
        state.x = (state.x / rNow) * (ARENA_R - 1.2);
        state.z = (state.z / rNow) * (ARENA_R - 1.2);
      }

      playerGroup.position.set(state.x, 0, state.z);
      petSprite.position.y = 1.45 + Math.sin(ts / 240) * 0.12;
      playerLight.position.set(state.x, 3.2, state.z);

      // Update Orbiting 3D Drones
      orbitAngle += dt * 3.1;
      for (let i = 0; i < droneMeshes.length; i++) {
        const ang = orbitAngle + (i * Math.PI * 2) / droneMeshes.length;
        droneMeshes[i].position.set(
          state.x + Math.cos(ang) * 2.1,
          1.2 + Math.sin(ts / 300 + i) * 0.2,
          state.z + Math.sin(ang) * 2.1,
        );
        droneMeshes[i].rotation.y += dt * 4;
      }

      // Auto-Fire Neon Lasers at Nearest Enemy!
      fireAcc += dt;
      if (fireAcc >= state.fireInterval && enemies.length > 0) {
        fireAcc = 0;
        let nearest = enemies[0];
        let bestD = Infinity;
        for (const en of enemies) {
          const d = Math.hypot(en.mesh.position.x - state.x, en.mesh.position.z - state.z);
          if (d < bestD) {
            bestD = d;
            nearest = en;
          }
        }
        if (bestD < 15) {
          const shotCount = Math.min(3, Math.max(1, Math.floor(state.drones / 2)));
          for (let s = 0; s < shotCount; s++) {
            const origin = droneMeshes[s % droneMeshes.length].position;
            const lx = nearest.mesh.position.x - origin.x;
            const lz = nearest.mesh.position.z - origin.z;
            const lLen = Math.hypot(lx, lz) || 1;
            const bolt = new THREE.Mesh(laserGeo, laserMat);
            bolt.position.copy(origin);
            scene.add(bolt);
            lasers.push({
              mesh: bolt,
              vx: (lx / lLen) * 22,
              vz: (lz / lLen) * 22,
              life: 0.9,
            });
          }
        }
      }

      // Move Lasers & Hit Enemies
      for (let i = lasers.length - 1; i >= 0; i--) {
        const b = lasers[i];
        b.life -= dt;
        b.mesh.position.x += b.vx * dt;
        b.mesh.position.z += b.vz * dt;
        let hit = false;

        for (let j = enemies.length - 1; j >= 0; j--) {
          const en = enemies[j];
          const d = Math.hypot(
            en.mesh.position.x - b.mesh.position.x,
            en.mesh.position.z - b.mesh.position.z,
          );
          if (d < en.radius + 0.35) {
            en.hp -= 1;
            hit = true;
            spawnBurst(b.mesh.position.x, 1, b.mesh.position.z, 0x00ff88, 4);
            if (en.hp <= 0) {
              state.score += en.isBoss ? 60 : 20;
              spawnBurst(en.mesh.position.x, 1, en.mesh.position.z, en.isBoss ? 0xf43f5e : 0xf97316, 14);
              // Drop Gold XCoin & Blue XP Gem!
              const coinMesh = new THREE.Mesh(coinGeo, coinMat);
              coinMesh.rotation.z = Math.PI / 2;
              coinMesh.position.set(en.mesh.position.x, 0.55, en.mesh.position.z);
              scene.add(coinMesh);
              pickups.push({ mesh: coinMesh, kind: "coin", value: en.isBoss ? 12 : 4 });

              const xpMesh = new THREE.Mesh(xpGeo, xpMat);
              xpMesh.position.set(en.mesh.position.x + 0.5, 0.55, en.mesh.position.z + 0.4);
              scene.add(xpMesh);
              pickups.push({ mesh: xpMesh, kind: "xp", value: en.isBoss ? 18 : 8 });

              scene.remove(en.mesh);
              enemies.splice(j, 1);
            }
            break;
          }
        }

        if (hit || b.life <= 0) {
          scene.remove(b.mesh);
          lasers.splice(i, 1);
        }
      }

      // Move Enemies toward Player
      for (let i = enemies.length - 1; i >= 0; i--) {
        const en = enemies[i];
        const ex = state.x - en.mesh.position.x;
        const ez = state.z - en.mesh.position.z;
        const d = Math.hypot(ex, ez) || 1;
        en.mesh.position.x += (ex / d) * en.speed * dt;
        en.mesh.position.z += (ez / d) * en.speed * dt;
        en.mesh.rotation.y += dt * 2.4;
        en.mesh.rotation.x += dt * 1.4;

        if (d < en.radius + 0.85) {
          state.hp -= en.isBoss ? 22 : 12;
          shake = 0.55;
          spawnBurst(state.x, 1, state.z, 0xf43f5e, 12);
          playGameSound("wrong", false);
          scene.remove(en.mesh);
          enemies.splice(i, 1);

          if (state.hp <= 0 && !finished) {
            finished = true;
            setPhase("ended");
            onFinish({ score: state.score, rawCoins: Math.min(120, Math.max(6, state.coins)) });
            return;
          }
        }
      }

      // Move & Collect XCoins + XP Gems (with Magnet Pull!)
      for (let i = pickups.length - 1; i >= 0; i--) {
        const pk = pickups[i];
        pk.mesh.rotation.y += dt * 4;
        const px = state.x - pk.mesh.position.x;
        const pz = state.z - pk.mesh.position.z;
        const d = Math.hypot(px, pz) || 1;
        if (d < state.magnetRadius) {
          pk.mesh.position.x += (px / d) * 14 * dt;
          pk.mesh.position.z += (pz / d) * 14 * dt;
        }
        if (d < 1.15) {
          if (pk.kind === "coin") {
            state.coins += pk.value;
            state.score += pk.value * 3;
            playGameSound("correct", false);
          } else {
            state.xp += pk.value;
            if (state.xp >= state.xpNeeded) {
              state.xp -= state.xpNeeded;
              state.arenaLv += 1;
              state.xpNeeded = Math.round(state.xpNeeded * 1.35);
              // Trigger Wild Survival Skill Picker!
              const shuffled = [...SKILL_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
              pausedRef.current = true;
              setSkillChoices(shuffled);
            }
          }
          scene.remove(pk.mesh);
          pickups.splice(i, 1);
        }
      }

      // Animate Bots & Real Peers
      for (const p of peers.values()) {
        if (p.isBot) {
          p.x += Math.cos(ts / 900 + p.name.length) * 3.5 * dt;
          p.z += Math.sin(ts / 1100 + p.name.length) * 3.5 * dt;
          const r = Math.hypot(p.x, p.z);
          if (r > ARENA_R - 2) {
            p.x *= 0.92;
            p.z *= 0.92;
          }
          if (Math.random() < 0.02) p.score += 8;
        }
        p.mesh.position.x += (p.x - p.mesh.position.x) * Math.min(1, dt * 8);
        p.mesh.position.z += (p.z - p.mesh.position.z) * Math.min(1, dt * 8);
        p.mesh.rotation.y += dt * 2;
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        pt.mesh.position.x += pt.vx * dt;
        pt.mesh.position.y += pt.vy * dt;
        pt.mesh.position.z += pt.vz * dt;
        pt.vy -= 14 * dt;
        pt.mesh.scale.setScalar(Math.max(0.01, pt.life * 1.6));
        if (pt.life <= 0) {
          scene.remove(pt.mesh);
          particles.splice(i, 1);
        }
      }

      // Isometric Smooth Camera Follow + Shake
      if (shake > 0) shake = Math.max(0, shake - dt * 2.5);
      camera.position.x = state.x * 0.55 + (shake > 0 ? (Math.random() - 0.5) * shake : 0);
      camera.position.z = state.z * 0.55 + 15.5 + (shake > 0 ? (Math.random() - 0.5) * shake : 0);
      camera.lookAt(state.x * 0.55, 0.5, state.z * 0.55);

      renderer.render(scene, camera);
      animId = requestAnimationFrame(animate);
    }

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      clearInterval(spawnTimer);
      clearInterval(secondTimer);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("resize", onResize);
      domEl.removeEventListener("mousedown", onMouseDown);
      domEl.removeEventListener("touchstart", onTouchMove);
      domEl.removeEventListener("touchmove", onTouchMove);
      domEl.removeEventListener("touchend", onTouchEnd);
      channel?.unsubscribe();
      renderer.dispose();
    };
  }, [phase, petName, species, stage, onFinish]);

  return (
    <div className="space-y-4">
      {/* Top 3D Arena HUD */}
      <div className="space-y-2 rounded-2xl border border-[#163020] bg-[#07130D] px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            <span className="text-[#00FF88]">❤️ HP {hud.hp}%</span>
            <span className="text-amber-300">
              🪙 {hud.coins} XCoin{eventMultiplier > 1 ? ` (x${eventMultiplier})` : ""}
            </span>
            <span className="text-sky-300">🤖 {hud.drones} Drones · Lv.{hud.arenaLv}</span>
            <span className="text-white/75">⏱ {hud.timeLeft}s</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2.5 py-0.5 font-mono text-[10px] text-[#00FF88]">
              ● {hud.onlineCount} Online 3D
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
        {/* In-Match Wild Survival XP Bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-[#00FF88] transition-all"
            style={{ width: `${hud.xpPct}%` }}
          />
        </div>
      </div>

      {/* 3D Isometric WebGL Stage */}
      <div className="relative overflow-hidden rounded-3xl border border-[#00FF88]/40 bg-[#040B08] shadow-[0_0_50px_-15px_rgba(0,255,136,0.3)]">
        <div ref={mountRef} className="h-[390px] w-full touch-none sm:h-[460px]" />

        {/* Live Arena Top 5 */}
        {phase === "playing" && livePeers.length > 0 ? (
          <div className="pointer-events-none absolute right-3 top-3 rounded-xl border border-white/10 bg-black/65 px-3 py-2 backdrop-blur-sm">
            <p className="font-mono text-[9px] uppercase tracking-wider text-[#00FF88]">
              3D Arena Top 5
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

        {/* WILD SURVIVAL IN-MATCH SKILL UPGRADE PICKER */}
        {skillChoices ? (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 p-5 backdrop-blur-sm">
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#00FF88]">
              ⚡ LEVEL UP ARENA · PILIH 1 SKILL UPGRADE
            </p>
            <div className="mt-4 grid w-full max-w-xl gap-3 sm:grid-cols-3">
              {skillChoices.map((sk) => (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => pickSkill(sk.id)}
                  className="flex flex-col items-center rounded-2xl border border-[#00FF88]/45 bg-[#071911] p-4 text-center transition hover:scale-105 hover:border-[#00FF88] hover:bg-[#0D2B1D]"
                >
                  <span className="text-3xl">{sk.icon}</span>
                  <p className="mt-2 text-sm font-black text-white">{sk.title}</p>
                  <p className="mt-1 text-[11px] text-white/65">{sk.desc}</p>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {/* Ready Overlay */}
        {phase === "ready" ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#040B08]/88 p-6 text-center backdrop-blur-sm">
            <span className="rounded-full border border-[#00FF88]/40 bg-[#00FF88]/10 px-3 py-1 font-mono text-[10px] font-bold text-[#00FF88]">
              3D ISOMETRIC WILD SURVIVAL · MULTIPLAYER
            </span>
            <h3 className="mt-3 text-2xl font-black text-white sm:text-3xl">
              ⚔️ AI Arena.io 3D
            </h3>
            <p className="mt-2 max-w-md text-xs leading-relaxed text-white/75">
              Kendalikan <strong>{petName}</strong> pakai <strong>Sentuh/Drag (HP)</strong> atau{" "}
              <strong>WASD / Klik-Tahan (Desktop)</strong>. Drone AI 3D menembak laser otomatis — kumpulkan{" "}
              <strong className="text-sky-300">Gem XP Biru</strong> untuk pilih Upgrade Skill &amp; sabet{" "}
              <strong className="text-amber-300">XCoin Emas</strong>!
            </p>
            <button
              type="button"
              onClick={() => setPhase("playing")}
              className="mt-5 rounded-xl bg-[#00FF88] px-7 py-3 text-sm font-black text-[#050A07] shadow-[0_0_25px_rgba(0,255,136,0.4)] transition hover:scale-105 hover:bg-[#5cffb3]"
            >
              Masuk Arena 3D →
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
