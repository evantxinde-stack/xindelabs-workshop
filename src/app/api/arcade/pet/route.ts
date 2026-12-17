import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { parseJsonValue } from "@/lib/content";
import { isValidEmail } from "@/lib/validate";
import {
  applyPetDecay,
  computePetStage,
  MINI_GAME_REGISTRY,
  normalizeArcadeConfig,
  PET_ACCESSORY_CATALOG,
  PET_FOOD_CATALOG,
  sanitizeSpecies,
  type MiniGameId,
  type PetProfile,
  type PetProfilesMap,
} from "@/lib/xindepet";

const ARCADE_CONFIG_KEY = "arcade_config";
const PROFILES_KEY = "xindepet_profiles";

async function loadState() {
  const [{ data: cfgRow }, { data: profRow }] = await Promise.all([
    admin.from("settings").select("value").eq("key", ARCADE_CONFIG_KEY).maybeSingle(),
    admin.from("settings").select("value").eq("key", PROFILES_KEY).maybeSingle(),
  ]);
  const config = normalizeArcadeConfig(parseJsonValue(cfgRow?.value));
  const profiles = ((parseJsonValue(profRow?.value) as PetProfilesMap) || {}) as PetProfilesMap;
  return { config, profiles };
}

async function saveProfiles(profiles: PetProfilesMap) {
  await admin
    .from("settings")
    .upsert({ key: PROFILES_KEY, value: JSON.stringify(profiles) }, { onConflict: "key" });
}

function buildLeaderboard(profiles: PetProfilesMap) {
  return Object.values(profiles)
    .map((p) => {
      const stage = computePetStage(p.unlockedModules?.length ?? 0);
      return {
        petName: p.petName,
        ownerName: p.ownerName,
        species: p.species,
        stage: stage.stage,
        stageTitle: stage.title,
        totalCoinsEarned: p.totalCoinsEarned || 0,
        modulesCount: p.unlockedModules?.length ?? 0,
        gamesPlayed: p.gamesPlayed || 0,
        equippedAccessories: p.equippedAccessories || [],
      };
    })
    .sort(
      (a, b) =>
        b.modulesCount - a.modulesCount ||
        b.totalCoinsEarned - a.totalCoinsEarned ||
        b.gamesPlayed - a.gamesPlayed,
    )
    .slice(0, 10);
}

export async function GET(req: NextRequest) {
  const { config, profiles } = await loadState();
  const rawEmail = String(req.nextUrl.searchParams.get("email") || "")
    .trim()
    .toLowerCase();

  let profile: PetProfile | null = null;
  if (rawEmail && profiles[rawEmail]) {
    profile = applyPetDecay(profiles[rawEmail]);
  }

  return NextResponse.json({
    config,
    profile,
    leaderboard: buildLeaderboard(profiles),
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const action = String(body?.action || "").trim();
  const email = String(body?.email || "")
    .trim()
    .toLowerCase();

  if (!isValidEmail(email)) {
    return NextResponse.json({ error: "Email tidak valid." }, { status: 400 });
  }

  const { config, profiles } = await loadState();

  if (!config.enabled) {
    return NextResponse.json(
      { error: "XindePet Arcade sedang istirahat sementara. Cek lagi nanti ya!" },
      { status: 503 },
    );
  }

  // 1. ADOPT / LOGIN PET
  if (action === "adopt") {
    const existing = profiles[email];
    if (existing) {
      return NextResponse.json({
        profile: applyPetDecay(existing),
        returning: true,
        leaderboard: buildLeaderboard(profiles),
      });
    }

    const ownerName = String(body?.name || "").trim().slice(0, 80);
    const whatsapp = String(body?.whatsapp || "").trim().slice(0, 32);
    const petName = String(body?.petName || "").trim().slice(0, 32) || "Hermes Jr";
    const species = sanitizeSpecies(body?.species);

    if (!ownerName) {
      return NextResponse.json({ error: "Nama wajib diisi untuk mengadopsi Pet." }, { status: 400 });
    }

    // Zero duplicate leads: check both leads & members before inserting
    const [{ data: existingLead }, { data: existingMember }] = await Promise.all([
      admin.from("leads").select("id").eq("email", email).maybeSingle(),
      admin.from("members").select("id").eq("email", email).maybeSingle(),
    ]);

    if (!existingLead && !existingMember) {
      await admin.from("leads").insert({
        name: ownerName,
        email,
        whatsapp: whatsapp || null,
        source: "xindepet_arcade",
      });
    }

    const nowIso = new Date().toISOString();
    const newProfile: PetProfile = {
      email,
      ownerName,
      whatsapp,
      petName,
      species,
      coins: 25,
      totalCoinsEarned: 25,
      energy: 100,
      mood: 100,
      intelligence: 10,
      ownedAccessories: [],
      equippedAccessories: [],
      unlockedModules: [],
      highScores: {},
      gamesPlayed: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextProfiles = { ...profiles, [email]: newProfile };
    await saveProfiles(nextProfiles);

    return NextResponse.json({
      profile: newProfile,
      returning: false,
      leaderboard: buildLeaderboard(nextProfiles),
    });
  }

  const rawProfile = profiles[email];
  if (!rawProfile) {
    return NextResponse.json({ error: "Profil Pet belum ditemukan. Adopsi Pet dulu ya!" }, { status: 404 });
  }
  const current = applyPetDecay(rawProfile);
  const nowIso = new Date().toISOString();

  // 2. MINI-GAME REWARD
  if (action === "reward") {
    const gameId = String(body?.gameId || "") as MiniGameId;
    const gameDef = MINI_GAME_REGISTRY.find((g) => g.id === gameId);
    if (!gameDef || !config.games[gameId]?.enabled) {
      return NextResponse.json({ error: "Mini-game tidak aktif." }, { status: 400 });
    }

    const score = Math.max(0, Math.min(100000, Math.round(Number(body?.score) || 0)));
    const rawCoins = Math.max(0, Math.min(gameDef.maxCoinsPerRun, Math.round(Number(body?.rawCoins) || 0)));
    const multiplier = config.event.active ? config.event.coinMultiplier : 1;
    const coinsEarned = Math.round(rawCoins * multiplier);

    const updated: PetProfile = {
      ...current,
      coins: current.coins + coinsEarned,
      totalCoinsEarned: (current.totalCoinsEarned || 0) + coinsEarned,
      energy: Math.max(10, current.energy - gameDef.energyCost),
      mood: Math.min(100, current.mood + 6),
      gamesPlayed: (current.gamesPlayed || 0) + 1,
      highScores: {
        ...(current.highScores || {}),
        [gameId]: Math.max(current.highScores?.[gameId] || 0, score),
      },
      updatedAt: nowIso,
    };

    const nextProfiles = { ...profiles, [email]: updated };
    await saveProfiles(nextProfiles);

    return NextResponse.json({
      profile: updated,
      coinsEarned,
      multiplier,
      leaderboard: buildLeaderboard(nextProfiles),
    });
  }

  // 3. BUY FOOD
  if (action === "buy_food") {
    const foodId = String(body?.foodId || "");
    const food = PET_FOOD_CATALOG.find((f) => f.id === foodId);
    if (!food) return NextResponse.json({ error: "Makanan tidak ditemukan." }, { status: 404 });
    if (current.coins < food.cost) {
      return NextResponse.json({ error: "XindeCoin belum cukup. Main mini-game dulu ya!" }, { status: 400 });
    }

    const updated: PetProfile = {
      ...current,
      coins: current.coins - food.cost,
      energy: Math.min(100, current.energy + food.energyGain),
      mood: Math.min(100, current.mood + food.moodGain),
      updatedAt: nowIso,
    };

    const nextProfiles = { ...profiles, [email]: updated };
    await saveProfiles(nextProfiles);
    return NextResponse.json({ profile: updated, message: `${current.petName} lahap menyantap ${food.name}!` });
  }

  // 4. BUY ACCESSORY
  if (action === "buy_accessory") {
    const accessoryId = String(body?.accessoryId || "");
    const acc = PET_ACCESSORY_CATALOG.find((a) => a.id === accessoryId);
    if (!acc) return NextResponse.json({ error: "Aksesoris tidak ditemukan." }, { status: 404 });
    if (current.ownedAccessories.includes(acc.id)) {
      return NextResponse.json({ error: "Aksesoris ini sudah kamu miliki." }, { status: 400 });
    }
    if (current.coins < acc.cost) {
      return NextResponse.json({ error: "XindeCoin belum cukup." }, { status: 400 });
    }

    // Equip immediately, replacing any item in same slot
    const filteredEquipped = current.equippedAccessories.filter((id) => {
      const item = PET_ACCESSORY_CATALOG.find((x) => x.id === id);
      return item && item.slot !== acc.slot;
    });

    const updated: PetProfile = {
      ...current,
      coins: current.coins - acc.cost,
      mood: Math.min(100, current.mood + 15),
      ownedAccessories: [...current.ownedAccessories, acc.id],
      equippedAccessories: [...filteredEquipped, acc.id],
      updatedAt: nowIso,
    };

    const nextProfiles = { ...profiles, [email]: updated };
    await saveProfiles(nextProfiles);
    return NextResponse.json({ profile: updated, message: `${acc.name} langsung dipakai oleh ${current.petName}!` });
  }

  // 5. EQUIP / UNEQUIP ACCESSORY
  if (action === "equip_accessory") {
    const accessoryId = String(body?.accessoryId || "");
    const acc = PET_ACCESSORY_CATALOG.find((a) => a.id === accessoryId);
    if (!acc || !current.ownedAccessories.includes(acc.id)) {
      return NextResponse.json({ error: "Kamu belum memiliki aksesoris ini." }, { status: 400 });
    }
    const isEquipped = current.equippedAccessories.includes(acc.id);
    let nextEquipped: string[];
    if (isEquipped) {
      nextEquipped = current.equippedAccessories.filter((id) => id !== acc.id);
    } else {
      const withoutSameSlot = current.equippedAccessories.filter((id) => {
        const item = PET_ACCESSORY_CATALOG.find((x) => x.id === id);
        return item && item.slot !== acc.slot;
      });
      nextEquipped = [...withoutSameSlot, acc.id];
    }

    const updated: PetProfile = {
      ...current,
      equippedAccessories: nextEquipped,
      updatedAt: nowIso,
    };
    const nextProfiles = { ...profiles, [email]: updated };
    await saveProfiles(nextProfiles);
    return NextResponse.json({ profile: updated });
  }

  // 6. BUY LEARNING MODULE (EVOLVES PET + UNLOCKS FUNNEL REWARD)
  if (action === "buy_module") {
    const moduleId = String(body?.moduleId || "");
    const mod = config.modules.find((m) => m.id === moduleId && m.active);
    if (!mod) return NextResponse.json({ error: "Modul hadiah tidak ditemukan." }, { status: 404 });

    if (current.unlockedModules.includes(mod.id)) {
      return NextResponse.json({ profile: current, module: mod, alreadyUnlocked: true });
    }
    if (current.coins < mod.cost) {
      return NextResponse.json({ error: "XindeCoin belum cukup. Main mini-game lagi yuk!" }, { status: 400 });
    }

    const prevStage = computePetStage(current.unlockedModules.length);
    const nextUnlocked = [...current.unlockedModules, mod.id];
    const nextStage = computePetStage(nextUnlocked.length);

    const updated: PetProfile = {
      ...current,
      coins: current.coins - mod.cost,
      intelligence: (current.intelligence || 10) + 35,
      mood: 100,
      unlockedModules: nextUnlocked,
      updatedAt: nowIso,
    };

    const nextProfiles = { ...profiles, [email]: updated };
    await saveProfiles(nextProfiles);

    return NextResponse.json({
      profile: updated,
      module: mod,
      evolved: nextStage.stage > prevStage.stage ? nextStage : null,
      leaderboard: buildLeaderboard(nextProfiles),
    });
  }

  return NextResponse.json({ error: "Action tidak dikenali." }, { status: 400 });
}
