import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  DEFAULT_ARCADE_CONFIG,
  MINI_GAME_REGISTRY,
  PET_ACCESSORY_CATALOG,
  PET_FOOD_CATALOG,
  PET_SPECIES,
  applyPetDecay,
  computePetStage,
  isFreePickAvailable,
  normalizeArcadeConfig,
  petLevelFromXp,
  petSpriteUrl,
  rebornPetProfile,
  rollGachaSpecies,
  sanitizeSpecies,
} from "../src/lib/xindepet.ts";

const root = process.cwd();

test("Phase 23: 12 Shio Cyber Pets, 36 WebP sprites on disk, and legacy species mapping", () => {
  assert.equal(PET_SPECIES.length, 12);
  assert.ok(PET_FOOD_CATALOG.length >= 3);
  assert.ok(PET_ACCESSORY_CATALOG.length >= 4);
  assert.ok(MINI_GAME_REGISTRY.some((g) => g.id === "arena_io"));
  assert.ok(MINI_GAME_REGISTRY.some((g) => g.id === "cyber_dash"));

  // Every Shio has all 3 evolution sprites saved in public/pets/
  for (const sp of PET_SPECIES) {
    for (const stg of [1, 2, 3]) {
      const url = petSpriteUrl(sp.id, stg);
      const diskPath = path.join(root, "public", url.replace(/^\//, ""));
      assert.ok(fs.existsSync(diskPath), `Missing sprite: ${diskPath}`);
    }
  }

  // Backward compatibility
  assert.equal(sanitizeSpecies("hermes"), "naga");
  assert.equal(sanitizeSpecies("dragon"), "naga");
  assert.equal(sanitizeSpecies("neko"), "macan");
  assert.equal(sanitizeSpecies("tikus"), "tikus");
  assert.equal(sanitizeSpecies("babi"), "babi");
});

test("Phase 23: XP levels & 3-Stage Evolution bonuses", () => {
  assert.equal(petLevelFromXp(0).level, 1);
  assert.equal(petLevelFromXp(320).level, 5);
  assert.equal(petLevelFromXp(1320).level, 10);

  assert.equal(computePetStage(1, true).stage, 1);
  assert.equal(computePetStage(1, true).coinBonusPct, 0);
  assert.equal(computePetStage(5, true).stage, 2);
  assert.equal(computePetStage(5, true).coinBonusPct, 15);
  assert.equal(computePetStage(10, true).stage, 3);
  assert.equal(computePetStage(10, true).coinBonusPct, 30);
});

test("Phase 23: Survival decay reduces hunger, loses XP when starving, and dies after ~48h+", () => {
  const baseProfile = {
    email: "a@b.com",
    ownerName: "A",
    whatsapp: "08123",
    petName: "Naga Cyber",
    species: "naga",
    xp: 400,
    coins: 120,
    totalCoinsEarned: 120,
    hunger: 100,
    health: 100,
    energy: 100,
    mood: 100,
    intelligence: 10,
    isDead: false,
    diedAt: null,
    deathCount: 0,
    ownedAccessories: ["cyber_visor", "neon_crown"],
    equippedAccessories: ["cyber_visor", "neon_crown"],
    unlockedModules: ["starter-prompt-pack"],
    highScores: {},
    gamesPlayed: 3,
    createdAt: "2026-12-15T00:00:00Z",
    updatedAt: "2026-12-15T00:00:00Z",
  };

  // After 24 hours: hunger < 30 (starving!), XP drops, still alive
  const after24h = applyPetDecay(baseProfile, new Date("2026-12-16T00:00:00Z"));
  assert.equal(after24h.isDead, false);
  assert.ok(after24h.hunger < 30);
  assert.ok(after24h.xp < baseProfile.xp);
  assert.ok(after24h.health < 100);

  // After 60 hours neglected: health hits 0 -> Pet dies!
  const after60h = applyPetDecay(baseProfile, new Date("2026-12-17T12:00:00Z"));
  assert.equal(after60h.isDead, true);
  assert.equal(after60h.health, 0);
  assert.equal(after60h.hunger, 0);

  // Reborn resets XP/coins, drops 1 accessory, keeps unlockedModules safe!
  const { profile: reborn, lostAccessoryId } = rebornPetProfile(after60h, "macan", "Macan Baru");
  assert.equal(reborn.isDead, false);
  assert.equal(reborn.xp, 0);
  assert.equal(reborn.coins, 25);
  assert.equal(reborn.species, "macan");
  assert.equal(reborn.deathCount, 1);
  assert.equal(lostAccessoryId, "neon_crown");
  assert.deepEqual(reborn.ownedAccessories, ["cyber_visor"]);
  assert.deepEqual(reborn.equippedAccessories, ["cyber_visor"]);
  assert.deepEqual(reborn.unlockedModules, ["starter-prompt-pack"]);
});

test("Phase 23: normalizeArcadeConfig sanitizes toggles, event multiplier, and modules", () => {
  const def = normalizeArcadeConfig(null);
  assert.equal(def.enabled, true);
  assert.equal(def.firstPickLimit, 50);
  assert.equal(isFreePickAvailable(49, 50), true);
  assert.equal(isFreePickAvailable(50, 50), false);
  assert.equal(PET_SPECIES.find((p) => p.id === "kambing")?.rarity, "EPIC");
  assert.equal(PET_SPECIES.find((p) => p.id === "naga")?.rarity, "LEGENDARY");
  assert.equal(PET_SPECIES.find((p) => p.id === "macan")?.rarity, "LEGENDARY");
  for (let i = 0; i < 20; i++) {
    const rolled = rollGachaSpecies();
    assert.ok(PET_SPECIES.some((p) => p.id === rolled.id));
  }
  assert.equal(def.games.arena_io.enabled, true);
  assert.equal(def.games.cyber_dash.enabled, true);
  assert.equal(def.modules.length, DEFAULT_ARCADE_CONFIG.modules.length);
});

test("Phase 23: XindePet routes, reborn action, lead dedupe, and Admin Arcade exist", () => {
  const petApi = fs.readFileSync(path.join(root, "src/app/api/arcade/pet/route.ts"), "utf8");
  assert.match(petApi, /xindepet_arcade/);
  assert.match(petApi, /rebornPetProfile/);
  assert.doesNotMatch(petApi, /member_access_token/);

  const sidebar = fs.readFileSync(path.join(root, "src/components/AdminSidebar.tsx"), "utf8");
  assert.match(sidebar, /\/admin\/arcade/);

  // Webtoon 4-panel illustrations & sound/intro wiring
  for (let i = 1; i <= 4; i++) {
    const storyPath = path.join(root, `public/pets/story-${i}.webp`);
    assert.ok(fs.existsSync(storyPath), `Missing Webtoon story panel: ${storyPath}`);
  }
  const sounds = fs.readFileSync(path.join(root, "src/lib/pet-sounds.ts"), "utf8");
  assert.match(sounds, /PrologBgmController/);
  for (const sp of PET_SPECIES) {
    assert.match(sounds, new RegExp(`case "${sp.id}"`));
  }
  const playClient = fs.readFileSync(path.join(root, "src/app/play/play-client.tsx"), "utf8");
  assert.match(playClient, /WebtoonIntro/);
  assert.match(playClient, /playPetVoice/);
  assert.match(playClient, /LiveMeshPetAvatar/);
  assert.match(playClient, /GachaBlindBox/);
  assert.match(playClient, /Share Evolusi/);
  assert.match(playClient, /SharePetModal/);
  assert.match(playClient, /PetTutorialOverlay/);
  assert.match(playClient, /XCoin/);
  assert.doesNotMatch(playClient, /XindeCoin/);
  assert.doesNotMatch(playClient, /📖 Story/);
  assert.doesNotMatch(playClient, /📖 Prolog/);

  const liveMesh = fs.readFileSync(
    path.join(root, "src/components/arcade/LiveMeshPetAvatar.tsx"),
    "utf8",
  );
  assert.match(liveMesh, /GLTFLoader/);
  assert.match(liveMesh, /PET_ANCHORS/);

  const cyberDash = fs.readFileSync(
    path.join(root, "src/components/arcade/CyberDashGame.tsx"),
    "utf8",
  );
  assert.match(cyberDash, /from "three"/);
  assert.match(cyberDash, /WebGLRenderer/);
  assert.match(cyberDash, /100dvh/);

  const aiArena = fs.readFileSync(
    path.join(root, "src/components/arcade/AiArenaGame.tsx"),
    "utf8",
  );
  assert.match(aiArena, /SKILL_POOL/);
  assert.match(aiArena, /JOYSTICK/);
  assert.match(aiArena, /forceRotate/);

  const shareModal = fs.readFileSync(
    path.join(root, "src/components/arcade/SharePetModal.tsx"),
    "utf8",
  );
  assert.match(shareModal, /IG Story \(9:16\)/);
  assert.match(shareModal, /TikTok Story/);
  assert.match(shareModal, /XCoin/);
});
