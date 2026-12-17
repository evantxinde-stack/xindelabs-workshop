import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { parseJsonValue } from "@/lib/content";
import { isValidEmail } from "@/lib/validate";
import {
  applyPetDecay,
  computePetStage,
  generateReferralCode,
  getSpeciesDef,
  isFreePickAvailable,
  MINI_GAME_REGISTRY,
  normalizeArcadeConfig,
  normalizePetProfile,
  PET_ACCESSORY_CATALOG,
  PET_FOOD_CATALOG,
  petLevelFromXp,
  rebornPetProfile,
  REFERRAL_REWARD_INVITEE,
  REFERRAL_REWARD_INVITER,
  rollGachaSpecies,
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
    .map((raw) => {
      const p = applyPetDecay(raw);
      const lv = petLevelFromXp(p.xp);
      const stage = computePetStage(lv.level, true);
      return {
        petName: p.petName,
        ownerName: p.ownerName,
        species: p.species,
        level: lv.level,
        xp: lv.xp,
        stage: stage.stage,
        stageTitle: stage.title,
        isDead: p.isDead,
        totalCoinsEarned: p.totalCoinsEarned || 0,
        modulesCount: p.unlockedModules?.length ?? 0,
        gamesPlayed: p.gamesPlayed || 0,
        equippedAccessories: p.equippedAccessories || [],
      };
    })
    .sort(
      (a, b) =>
        Number(a.isDead) - Number(b.isDead) ||
        b.xp - a.xp ||
        b.totalCoinsEarned - a.totalCoinsEarned,
    )
    .slice(0, 10);
}

function buildGachaStatus(profiles: PetProfilesMap, firstPickLimit: number) {
  const totalPets = Object.keys(profiles).length;
  const freePick = isFreePickAvailable(totalPets, firstPickLimit);
  return {
    totalPets,
    firstPickLimit,
    remainingFreePick: Math.max(0, firstPickLimit - totalPets),
    gachaMode: !freePick,
  };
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
    gachaStatus: buildGachaStatus(profiles, config.firstPickLimit),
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
    const gachaStatusBefore = buildGachaStatus(profiles, config.firstPickLimit);
    const useGacha = gachaStatusBefore.gachaMode || Boolean(body?.forceGacha);
    const rolledDef = useGacha ? rollGachaSpecies() : null;
    const species = rolledDef ? rolledDef.id : sanitizeSpecies(body?.species);
    const speciesDef = getSpeciesDef(species);
    const petName = String(body?.petName || "").trim().slice(0, 32) || `Cyber ${speciesDef.name}`;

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
    const refCodeInput = String(body?.refCode || "").trim().toUpperCase();
    let referrerEmail: string | null = null;
    const nextProfiles: PetProfilesMap = { ...profiles };

    if (refCodeInput) {
      const match = Object.values(profiles).find((p) => {
        const norm = normalizePetProfile(p);
        return norm.referralCode?.toUpperCase() === refCodeInput && norm.email !== email;
      });
      if (match) {
        const normRef = normalizePetProfile(match);
        referrerEmail = normRef.email;
        nextProfiles[referrerEmail] = {
          ...normRef,
          coins: normRef.coins + REFERRAL_REWARD_INVITER,
          totalCoinsEarned: (normRef.totalCoinsEarned || 0) + REFERRAL_REWARD_INVITER,
          referralsCount: (normRef.referralsCount || 0) + 1,
          referralCoinsEarned: (normRef.referralCoinsEarned || 0) + REFERRAL_REWARD_INVITER,
        };
      }
    }

    const starterCoins = 25 + (referrerEmail ? REFERRAL_REWARD_INVITEE : 0);
    const newProfile: PetProfile = {
      email,
      ownerName,
      whatsapp,
      petName,
      species,
      xp: 0,
      coins: starterCoins,
      totalCoinsEarned: starterCoins,
      hunger: 100,
      health: 100,
      energy: 100,
      mood: 100,
      intelligence: 10,
      isDead: false,
      diedAt: null,
      deathCount: 0,
      ownedAccessories: [],
      equippedAccessories: [],
      unlockedModules: [],
      highScores: {},
      gamesPlayed: 0,
      referralCode: generateReferralCode(email, species),
      referredBy: referrerEmail,
      referralsCount: 0,
      referralCoinsEarned: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    nextProfiles[email] = newProfile;
    await saveProfiles(nextProfiles);

    return NextResponse.json({
      profile: newProfile,
      returning: false,
      referralBonus: referrerEmail ? REFERRAL_REWARD_INVITEE : 0,
      gachaResult: useGacha
        ? { species: speciesDef.id, name: speciesDef.name, rarity: speciesDef.rarity }
        : null,
      gachaStatus: buildGachaStatus(nextProfiles, config.firstPickLimit),
      leaderboard: buildLeaderboard(nextProfiles),
    });
  }

  const rawProfile = profiles[email];
  if (!rawProfile) {
    return NextResponse.json({ error: "Profil Pet belum ditemukan. Adopsi Pet dulu ya!" }, { status: 404 });
  }
  const current = applyPetDecay(rawProfile);
  const nowIso = new Date().toISOString();

  // 1B. RENAME PET (used right after Blind Box Gacha reveal!)
  if (action === "rename") {
    const newName = String(body?.petName || "").trim().slice(0, 32);
    if (!newName) {
      return NextResponse.json({ error: "Nama Pet tidak boleh kosong." }, { status: 400 });
    }
    const updated: PetProfile = { ...current, petName: newName, updatedAt: nowIso };
    const nextProfiles = { ...profiles, [email]: updated };
    await saveProfiles(nextProfiles);
    return NextResponse.json({ profile: updated, leaderboard: buildLeaderboard(nextProfiles) });
  }

  // 2. REBORN AFTER DEATH (Reset Lv.1, drop 1 accessory, keep unlockedModules; uses Gacha after 50 users!)
  if (action === "reborn") {
    const gachaStatus = buildGachaStatus(profiles, config.firstPickLimit);
    const useGacha = gachaStatus.gachaMode || Boolean(body?.forceGacha);
    const rolledDef = useGacha ? rollGachaSpecies() : null;
    const newSpecies = rolledDef ? rolledDef.id : sanitizeSpecies(body?.species || current.species);
    const newSpeciesDef = getSpeciesDef(newSpecies);
    const newPetName =
      String(body?.petName || "").trim() || `Cyber ${newSpeciesDef.name}`;
    const { profile: reborn, lostAccessoryId } = rebornPetProfile(current, newSpecies, newPetName);
    const lostAccessory = lostAccessoryId
      ? PET_ACCESSORY_CATALOG.find((a) => a.id === lostAccessoryId)
      : null;

    const nextProfiles = { ...profiles, [email]: reborn };
    await saveProfiles(nextProfiles);

    return NextResponse.json({
      profile: reborn,
      lostAccessory: lostAccessory ? { id: lostAccessory.id, name: lostAccessory.name, icon: lostAccessory.icon } : null,
      gachaResult: useGacha
        ? { species: newSpeciesDef.id, name: newSpeciesDef.name, rarity: newSpeciesDef.rarity }
        : null,
      leaderboard: buildLeaderboard(nextProfiles),
    });
  }

  if (current.isDead) {
    return NextResponse.json(
      { error: "Pet kamu telah berpulang karena terlalu lama tidak diurus. Silakan Reborn untuk memulai pet baru!", isDead: true, profile: current },
      { status: 409 },
    );
  }

  const speciesDef = getSpeciesDef(current.species);
  const prevLv = petLevelFromXp(current.xp);
  const prevStage = computePetStage(prevLv.level, true);

  // 3. MINI-GAME REWARD (+Coins with Stage & Shio & Event bonus + Pet XP)
  if (action === "reward") {
    const gameId = String(body?.gameId || "") as MiniGameId;
    const gameDef = MINI_GAME_REGISTRY.find((g) => g.id === gameId);
    if (!gameDef || !config.games[gameId]?.enabled) {
      return NextResponse.json({ error: "Mini-game tidak aktif." }, { status: 400 });
    }

    const score = Math.max(0, Math.min(100000, Math.round(Number(body?.score) || 0)));
    const rawCoins = Math.max(0, Math.min(gameDef.maxCoinsPerRun, Math.round(Number(body?.rawCoins) || 0)));

    const eventMult = config.event.active ? config.event.coinMultiplier : 1;
    const bonusPct = prevStage.coinBonusPct + (speciesDef.coinBonusPct ?? 0);
    const coinsEarned = Math.round(rawCoins * eventMult * (1 + bonusPct / 100));

    const baseXp = Math.min(40, Math.max(15, 15 + Math.floor(score / 80)));
    const xpEarned = Math.round(baseXp * (1 + (speciesDef.xpBonusPct ?? 0) / 100));
    const nextXp = current.xp + xpEarned;
    const nextLv = petLevelFromXp(nextXp);
    const nextStage = computePetStage(nextLv.level, true);

    const updated: PetProfile = {
      ...current,
      xp: nextXp,
      coins: current.coins + coinsEarned,
      totalCoinsEarned: (current.totalCoinsEarned || 0) + coinsEarned,
      hunger: Math.max(0, current.hunger - 6),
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
      xpEarned,
      multiplier: eventMult,
      evolved: nextStage.stage > prevStage.stage ? nextStage : null,
      leveledUp: nextLv.level > prevLv.level ? nextLv.level : null,
      leaderboard: buildLeaderboard(nextProfiles),
    });
  }

  // 4. BUY FOOD (Restores Hunger + Health + Energy + Mood + XP!)
  if (action === "buy_food") {
    const foodId = String(body?.foodId || "");
    const food = PET_FOOD_CATALOG.find((f) => f.id === foodId);
    if (!food) return NextResponse.json({ error: "Makanan tidak ditemukan." }, { status: 404 });
    if (current.coins < food.cost) {
      return NextResponse.json({ error: "XCoin belum cukup. Main mini-game dulu ya!" }, { status: 400 });
    }

    const xpEarned = Math.round(food.xpGain * (1 + (speciesDef.xpBonusPct ?? 0) / 100));
    const nextXp = current.xp + xpEarned;
    const nextLv = petLevelFromXp(nextXp);
    const nextStage = computePetStage(nextLv.level, true);

    const updated: PetProfile = {
      ...current,
      xp: nextXp,
      coins: current.coins - food.cost,
      hunger: Math.min(100, current.hunger + food.hungerGain),
      health: Math.min(100, current.health + food.healthGain),
      energy: Math.min(100, current.energy + food.energyGain),
      mood: Math.min(100, current.mood + food.moodGain),
      lastXpLost: 0,
      updatedAt: nowIso,
    };

    const nextProfiles = { ...profiles, [email]: updated };
    await saveProfiles(nextProfiles);
    return NextResponse.json({
      profile: updated,
      xpEarned,
      evolved: nextStage.stage > prevStage.stage ? nextStage : null,
      message: `${current.petName} kenyang menyantap ${food.name}! (+${xpEarned} XP)`,
    });
  }

  // 5. BUY ACCESSORY
  if (action === "buy_accessory") {
    const accessoryId = String(body?.accessoryId || "");
    const acc = PET_ACCESSORY_CATALOG.find((a) => a.id === accessoryId);
    if (!acc) return NextResponse.json({ error: "Aksesoris tidak ditemukan." }, { status: 404 });
    if (current.ownedAccessories.includes(acc.id)) {
      return NextResponse.json({ error: "Aksesoris ini sudah kamu miliki." }, { status: 400 });
    }
    if (current.coins < acc.cost) {
      return NextResponse.json({ error: "XCoin belum cukup." }, { status: 400 });
    }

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

  // 6. EQUIP / UNEQUIP ACCESSORY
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

  // 7. BUY LEARNING MODULE (+80 XP BOOSTER + UNLOCKS FUNNEL REWARD)
  if (action === "buy_module") {
    const moduleId = String(body?.moduleId || "");
    const mod = config.modules.find((m) => m.id === moduleId && m.active);
    if (!mod) return NextResponse.json({ error: "Modul hadiah tidak ditemukan." }, { status: 404 });

    if (current.unlockedModules.includes(mod.id)) {
      return NextResponse.json({ profile: current, module: mod, alreadyUnlocked: true });
    }
    if (current.coins < mod.cost) {
      return NextResponse.json({ error: "XCoin belum cukup. Main mini-game lagi yuk!" }, { status: 400 });
    }

    const xpEarned = Math.round(80 * (1 + (speciesDef.xpBonusPct ?? 0) / 100));
    const nextXp = current.xp + xpEarned;
    const nextLv = petLevelFromXp(nextXp);
    const nextStage = computePetStage(nextLv.level, true);

    const updated: PetProfile = {
      ...current,
      xp: nextXp,
      coins: current.coins - mod.cost,
      intelligence: (current.intelligence || 10) + 35,
      mood: 100,
      unlockedModules: [...current.unlockedModules, mod.id],
      updatedAt: nowIso,
    };

    const nextProfiles = { ...profiles, [email]: updated };
    await saveProfiles(nextProfiles);

    return NextResponse.json({
      profile: updated,
      module: mod,
      xpEarned,
      evolved: nextStage.stage > prevStage.stage ? nextStage : null,
      leaderboard: buildLeaderboard(nextProfiles),
    });
  }

  return NextResponse.json({ error: "Action tidak dikenali." }, { status: 400 });
}
