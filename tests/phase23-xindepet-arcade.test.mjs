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
  normalizeArcadeConfig,
  sanitizeSpecies,
} from "../src/lib/xindepet.ts";

const root = process.cwd();

test("Phase 23: XindePet species, evolution stages, and shop catalogs", () => {
  assert.equal(PET_SPECIES.length, 3);
  assert.ok(PET_FOOD_CATALOG.length >= 3);
  assert.ok(PET_ACCESSORY_CATALOG.length >= 4);
  assert.ok(MINI_GAME_REGISTRY.some((g) => g.id === "arena_io"));
  assert.ok(MINI_GAME_REGISTRY.some((g) => g.id === "cyber_dash"));

  assert.equal(computePetStage(0).stage, 1);
  assert.equal(computePetStage(1).stage, 2);
  assert.equal(computePetStage(2).stage, 3);
  assert.equal(computePetStage(3).stage, 4);
  assert.equal(computePetStage(10).stage, 4);

  assert.equal(sanitizeSpecies("neko"), "neko");
  assert.equal(sanitizeSpecies("dragon"), "dragon");
  assert.equal(sanitizeSpecies("unknown"), "hermes");
});

test("Phase 23: normalizeArcadeConfig sanitizes toggles, event multiplier, and modules", () => {
  const def = normalizeArcadeConfig(null);
  assert.equal(def.enabled, true);
  assert.equal(def.games.arena_io.enabled, true);
  assert.equal(def.games.cyber_dash.enabled, true);
  assert.equal(def.modules.length, DEFAULT_ARCADE_CONFIG.modules.length);

  const custom = normalizeArcadeConfig({
    enabled: false,
    games: { arena_io: { enabled: false }, cyber_dash: { enabled: true } },
    event: { active: true, title: "Promo 3x", coinMultiplier: 3 },
    modules: [{ id: "webinar-1", title: "Webinar AI", cost: 120, rewardUrl: "https://xindelabs.web.id" }],
  });
  assert.equal(custom.enabled, false);
  assert.equal(custom.games.arena_io.enabled, false);
  assert.equal(custom.games.cyber_dash.enabled, true);
  assert.equal(custom.event.active, true);
  assert.equal(custom.event.coinMultiplier, 3);
  assert.equal(custom.modules.length, 1);
  assert.equal(custom.modules[0].cost, 120);
});

test("Phase 23: applyPetDecay lowers energy/mood gently with safe floor", () => {
  const decayed = applyPetDecay(
    {
      email: "a@b.com",
      ownerName: "A",
      whatsapp: "08123",
      petName: "Hermes Jr",
      species: "hermes",
      coins: 50,
      totalCoinsEarned: 50,
      energy: 100,
      mood: 100,
      intelligence: 10,
      ownedAccessories: [],
      equippedAccessories: [],
      unlockedModules: [],
      highScores: {},
      gamesPlayed: 0,
      createdAt: "2026-12-10T00:00:00Z",
      updatedAt: "2026-12-10T00:00:00Z",
    },
    new Date("2026-12-17T00:00:00Z"),
  );
  // Floor protects UX so pet never hits 0
  assert.equal(decayed.energy, 20);
  assert.equal(decayed.mood, 25);
});

test("Phase 23: XindePet routes, lead dedupe, and Admin Arcade exist and are isolated from /learn", () => {
  const petApi = fs.readFileSync(path.join(root, "src/app/api/arcade/pet/route.ts"), "utf8");
  assert.match(petApi, /xindepet_arcade/);
  assert.match(petApi, /existingLead/);
  assert.match(petApi, /existingMember/);
  assert.doesNotMatch(petApi, /member_access_token/);

  const playPage = fs.readFileSync(path.join(root, "src/app/play/play-client.tsx"), "utf8");
  assert.match(playPage, /AiArenaGame/);
  assert.match(playPage, /CyberDashGame/);
  assert.match(playPage, /XindeCoin Shop/);

  const sidebar = fs.readFileSync(path.join(root, "src/components/AdminSidebar.tsx"), "utf8");
  assert.match(sidebar, /\/admin\/arcade/);
});
