export type PetSpecies =
  | "tikus"
  | "kerbau"
  | "macan"
  | "kelinci"
  | "naga"
  | "ular"
  | "kuda"
  | "kambing"
  | "monyet"
  | "ayam"
  | "anjing"
  | "babi";

export type MiniGameId = "arena_io" | "cyber_dash";

export type PetRarity = "RARE" | "EPIC" | "LEGENDARY";

export type PetSpeciesDef = {
  id: PetSpecies;
  number: string;
  name: string;
  englishName: string;
  tagline: string;
  passiveLabel: string;
  rarity: PetRarity;
  gachaWeight: number;
  coinBonusPct?: number;
  xpBonusPct?: number;
  hungerDecayFactor?: number;
  emoji: string;
};

export const PET_SPECIES: PetSpeciesDef[] = [
  {
    id: "tikus",
    number: "01",
    name: "Rat",
    englishName: "Rat",
    tagline: "Cerdik, gesit & cepat naik level",
    passiveLabel: "+15% XP tiap aktivitas",
    rarity: "RARE",
    gachaWeight: 12,
    xpBonusPct: 15,
    emoji: "🐭",
  },
  {
    id: "kerbau",
    number: "02",
    name: "Ox",
    englishName: "Ox",
    tagline: "Tangguh & paling tahan lapar",
    passiveLabel: "Lapar 25% lebih lambat",
    rarity: "RARE",
    gachaWeight: 12,
    hungerDecayFactor: 0.75,
    emoji: "🐂",
  },
  {
    id: "macan",
    number: "03",
    name: "Tiger",
    englishName: "Tiger",
    tagline: "Predator cyber penghancur wave",
    passiveLabel: "+10% Koin di semua game",
    rarity: "LEGENDARY",
    gachaWeight: 6,
    coinBonusPct: 10,
    emoji: "🐯",
  },
  {
    id: "kelinci",
    number: "04",
    name: "Rabbit",
    englishName: "Rabbit",
    tagline: "Sprinter jetpack super lincah",
    passiveLabel: "+10% Koin & +5% XP",
    rarity: "EPIC",
    gachaWeight: 6,
    coinBonusPct: 10,
    xpBonusPct: 5,
    emoji: "🐰",
  },
  {
    id: "naga",
    number: "05",
    name: "Dragon",
    englishName: "Dragon",
    tagline: "Penguasa AI Agent berdaya tinggi",
    passiveLabel: "+12% Koin di semua game",
    rarity: "LEGENDARY",
    gachaWeight: 6,
    coinBonusPct: 12,
    emoji: "🐉",
  },
  {
    id: "ular",
    number: "06",
    name: "Snake",
    englishName: "Snake",
    tagline: "Strategis, tajam & penuh taktik",
    passiveLabel: "+12% XP tiap aktivitas",
    rarity: "EPIC",
    gachaWeight: 6,
    xpBonusPct: 12,
    emoji: "🐍",
  },
  {
    id: "kuda",
    number: "07",
    name: "Horse",
    englishName: "Horse",
    tagline: "Stamina tinggi siap sprint harian",
    passiveLabel: "Lapar 15% lebih lambat",
    rarity: "EPIC",
    gachaWeight: 6,
    hungerDecayFactor: 0.85,
    emoji: "🐴",
  },
  {
    id: "kambing",
    number: "08",
    name: "Goat",
    englishName: "Goat",
    tagline: "Kreatif, kalem & konsisten · Tahun Kambing",
    passiveLabel: "+10% XP & tahan lapar",
    rarity: "EPIC",
    gachaWeight: 6,
    xpBonusPct: 10,
    hungerDecayFactor: 0.9,
    emoji: "🐐",
  },
  {
    id: "monyet",
    number: "09",
    name: "Monkey",
    englishName: "Monkey",
    tagline: "Hacker AI jenius serba bisa",
    passiveLabel: "+15% XP tiap aktivitas",
    rarity: "EPIC",
    gachaWeight: 6,
    xpBonusPct: 15,
    emoji: "🐵",
  },
  {
    id: "ayam",
    number: "10",
    name: "Rooster",
    englishName: "Rooster",
    tagline: "Bangun pagi, disiplin & produktif",
    passiveLabel: "+10% Koin di semua game",
    rarity: "RARE",
    gachaWeight: 12,
    coinBonusPct: 10,
    emoji: "🐓",
  },
  {
    id: "anjing",
    number: "11",
    name: "Dog",
    englishName: "Dog",
    tagline: "Pendamping AI paling setia",
    passiveLabel: "Lapar 20% lebih lambat",
    rarity: "RARE",
    gachaWeight: 11,
    hungerDecayFactor: 0.8,
    emoji: "🐶",
  },
  {
    id: "babi",
    number: "12",
    name: "Pig",
    englishName: "Pig",
    tagline: "Magnet hoki & bonus XCoin",
    passiveLabel: "+15% Koin di semua game",
    rarity: "RARE",
    gachaWeight: 11,
    coinBonusPct: 15,
    emoji: "🐷",
  },
];

export function rollGachaSpecies(rng: () => number = Math.random): PetSpeciesDef {
  const totalWeight = PET_SPECIES.reduce((acc, sp) => acc + sp.gachaWeight, 0);
  let r = rng() * totalWeight;
  for (const sp of PET_SPECIES) {
    r -= sp.gachaWeight;
    if (r <= 0) return sp;
  }
  return PET_SPECIES[0];
}

export function isFreePickAvailable(totalPets: number, firstPickLimit: number): boolean {
  return Math.max(0, Math.floor(totalPets)) < Math.max(0, Math.floor(firstPickLimit));
}

export function getSpeciesDef(species: PetSpecies): PetSpeciesDef {
  return PET_SPECIES.find((s) => s.id === species) ?? PET_SPECIES[4]; // fallback Naga
}

export function petSpriteUrl(species: PetSpecies, stage: 1 | 2 | 3 | number): string {
  const safeSpecies = sanitizeSpecies(species);
  const safeStage = stage >= 3 ? 3 : stage === 2 ? 2 : 1;
  return `/pets/${safeSpecies}-s${safeStage}.webp`;
}

export type PetLevelInfo = {
  xp: number;
  level: number;
  currentLevelMinXp: number;
  nextLevelXp: number;
  progressPct: number;
};

// Smooth XP curve for Lv.1 .. Lv.15+
const PET_LEVEL_XP: number[] = [
  0, // Lv 1
  50, // Lv 2
  120, // Lv 3
  210, // Lv 4
  320, // Lv 5 -> EVOLUSI 2!
  460, // Lv 6
  630, // Lv 7
  830, // Lv 8
  1060, // Lv 9
  1320, // Lv 10 -> EVOLUSI 3 (FINAL APEX)!
  1620, // Lv 11
  1960, // Lv 12
  2340, // Lv 13
  2760, // Lv 14
  3220, // Lv 15
];

export function petLevelFromXp(rawXp: number): PetLevelInfo {
  const xp = Math.max(0, Math.floor(Number(rawXp) || 0));
  let level = 1;
  for (let i = 0; i < PET_LEVEL_XP.length; i++) {
    if (xp >= PET_LEVEL_XP[i]) {
      level = i + 1;
    }
  }
  const currentLevelMinXp = PET_LEVEL_XP[level - 1] ?? 0;
  const nextLevelXp =
    PET_LEVEL_XP[level] ?? currentLevelMinXp + 500;
  const progressPct = Math.min(
    100,
    Math.max(
      0,
      Math.round(((xp - currentLevelMinXp) / Math.max(1, nextLevelXp - currentLevelMinXp)) * 100),
    ),
  );
  return { xp, level, currentLevelMinXp, nextLevelXp, progressPct };
}

export type PetStageInfo = {
  stage: 1 | 2 | 3;
  title: string;
  minLevel: number;
  nextEvolutionLevel: number | null;
  coinBonusPct: number;
};

export const PET_STAGES: PetStageInfo[] = [
  { stage: 1, title: "Bio-Mech Rookie", minLevel: 1, nextEvolutionLevel: 5, coinBonusPct: 0 },
  { stage: 2, title: "Bio-Mech Upgrade", minLevel: 5, nextEvolutionLevel: 10, coinBonusPct: 15 },
  { stage: 3, title: "Final Apex Overdrive", minLevel: 10, nextEvolutionLevel: null, coinBonusPct: 30 },
];

export function computePetStageByLevel(level: number): PetStageInfo {
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  if (lv >= 10) return PET_STAGES[2];
  if (lv >= 5) return PET_STAGES[1];
  return PET_STAGES[0];
}

/** Convenience wrapper from raw XP -> Evolution Stage (1, 2, or 3). */
export function computePetStage(xpOrLevel: number, isLevel = false): PetStageInfo {
  if (isLevel) return computePetStageByLevel(xpOrLevel);
  return computePetStageByLevel(petLevelFromXp(xpOrLevel).level);
}

export type PetFoodItem = {
  id: string;
  name: string;
  icon: string;
  cost: number;
  hungerGain: number;
  healthGain: number;
  energyGain: number;
  moodGain: number;
  xpGain: number;
  description: string;
};

export const PET_FOOD_CATALOG: PetFoodItem[] = [
  {
    id: "prompt_espresso",
    name: "Prompt Espresso",
    icon: "☕",
    cost: 15,
    hungerGain: 35,
    healthGain: 15,
    energyGain: 25,
    moodGain: 15,
    xpGain: 10,
    description: "Cepat redakan lapar + isi energi & +10 XP.",
  },
  {
    id: "gpu_ramen",
    name: "GPU Ramen",
    icon: "🍜",
    cost: 35,
    hungerGain: 70,
    healthGain: 35,
    energyGain: 60,
    moodGain: 35,
    xpGain: 20,
    description: "Makanan favorit Cyber Pet — pulihkan lapar, HP & +20 XP.",
  },
  {
    id: "quantum_feast",
    name: "Quantum Feast",
    icon: "🍱",
    cost: 60,
    hungerGain: 100,
    healthGain: 100,
    energyGain: 100,
    moodGain: 100,
    xpGain: 35,
    description: "Full 100% Hunger, Health, Energy & Mood + 35 XP!",
  },
];

export type PetAccessoryItem = {
  id: string;
  name: string;
  icon: string;
  cost: number;
  slot: "head" | "eyes" | "ears" | "outfit" | "back" | "aura";
  description: string;
};

export const PET_ACCESSORY_CATALOG: PetAccessoryItem[] = [
  {
    id: "cyber_visor",
    name: "Cyber Visor",
    icon: "🕶️",
    cost: 40,
    slot: "eyes",
    description: "Kacamata lengkung holografik neon 3D khas AI Builder.",
  },
  {
    id: "neon_headphones",
    name: "Neon Headphones",
    icon: "🎧",
    cost: 60,
    slot: "ears",
    description: "Headset cyber 3D dengan LED ring neon berdenyut & mic boom.",
  },
  {
    id: "founder_hoodie",
    name: "Founder Hoodie",
    icon: "🧥",
    cost: 70,
    slot: "outfit",
    description: "Tech-collar & jubah Cyber Founder 3D berkibar di punggung Pet.",
  },
  {
    id: "neon_crown",
    name: "Neon Crown",
    icon: "👑",
    cost: 90,
    slot: "head",
    description: "Mahkota emas metallic 5 puncak dengan permata emerald 3D.",
  },
  {
    id: "cyber_jetpack",
    name: "Cyber Jetpack",
    icon: "🚀",
    cost: 110,
    slot: "back",
    description: "Roket kembar 3D dengan semburan plasma neon menyala saat lompat!",
  },
  {
    id: "matrix_aura",
    name: "Matrix Aura",
    icon: "✨",
    cost: 120,
    slot: "aura",
    description: "Dual cincin giroskop hologram & kristal energi 3D mengorbit.",
  },
];

export type ArcadeModuleReward = {
  id: string;
  title: string;
  description: string;
  cost: number;
  badge: string;
  rewardUrl: string;
  voucherCode?: string;
  active: boolean;
};

export type MiniGameRegistryItem = {
  id: MiniGameId;
  title: string;
  genre: string;
  tagline: string;
  icon: string;
  multiplayer: boolean;
  energyCost: number;
  maxCoinsPerRun: number;
};

export const MINI_GAME_REGISTRY: MiniGameRegistryItem[] = [
  {
    id: "arena_io",
    title: "AI Arena.io",
    genre: "Wild Survival · Live Multiplayer",
    tagline: "Rekrut orbit AI Agent, hancurkan wave Kerja Manual & Burnout bareng pemain lain!",
    icon: "⚔️",
    multiplayer: true,
    energyCost: 15,
    maxCoinsPerRun: 120,
  },
  {
    id: "cyber_dash",
    title: "Cyber Dash",
    genre: "3-Lane Runner · Subway Style",
    tagline: "Sprint 3 jalur, hindari Deadline & Lembur, sabet hujan XCoin!",
    icon: "🏃",
    multiplayer: false,
    energyCost: 10,
    maxCoinsPerRun: 100,
  },
];

export type ArcadeConfig = {
  enabled: boolean;
  firstPickLimit: number;
  headline: string;
  subheadline: string;
  games: Record<MiniGameId, { enabled: boolean }>;
  event: {
    active: boolean;
    title: string;
    subtitle: string;
    coinMultiplier: number;
  };
  modules: ArcadeModuleReward[];
};

export const DEFAULT_ARCADE_CONFIG: ArcadeConfig = {
  enabled: true,
  firstPickLimit: 50,
  headline: "Pilih Cyber Pet-mu, Evolusikan & Tukar Koin Jadi Modul AI Gratis!",
  subheadline:
    "Rawat Cyber Pet pribadimu (jangan sampai kelaparan!), kumpulkan XCoin & XP dari mini-game seru, berevolusi hingga Final Apex, dan buka modul AI XindeLabs.",
  games: {
    arena_io: { enabled: true },
    cyber_dash: { enabled: true },
  },
  event: {
    active: false,
    title: "🔥 Weekend 2x XCoin Event!",
    subtitle: "Semua mini-game menghasilkan 2x XCoin selama event berlangsung.",
    coinMultiplier: 2,
  },
  modules: [
    {
      id: "starter-prompt-pack",
      title: "Starter AI Prompt Pack (Bisnis & Konten)",
      description: "Kumpulan prompt siap pakai untuk copywriting, riset pasar, dan SOP bisnis harian.",
      cost: 50,
      badge: "PROMPT PACK",
      rewardUrl: "https://learn.xindelabs.web.id/learn/panduan",
      voucherCode: "",
      active: true,
    },
    {
      id: "modul-hermes-agent",
      title: "Modul Gratis: Bangun Hermes AI Agent",
      description: "Panduan step-by-step membangun AI Agent pertamamu yang bisa bekerja otomatis 24/7.",
      cost: 100,
      badge: "MODUL GRATIS",
      rewardUrl: "https://tutorial.xindelabs.web.id",
      voucherCode: "",
      active: true,
    },
    {
      id: "vip-webinar-pass",
      title: "Undangan Workshop + Voucher Diskon Kelas",
      description: "Akses spesial kelas AI XindeLabs beserta penawaran khusus untuk alumni XindePet.",
      cost: 180,
      badge: "SPECIAL ACCESS",
      rewardUrl: "https://learn.xindelabs.web.id/learn/pricing",
      voucherCode: "XINDEPET",
      active: true,
    },
  ],
};

export type PetProfile = {
  email: string;
  ownerName: string;
  whatsapp: string;
  petName: string;
  species: PetSpecies;
  xp: number;
  coins: number;
  totalCoinsEarned: number;
  hunger: number; // 0..100 (100 = kenyang penuh)
  health: number; // 0..100 (0 = meninggal)
  energy: number; // 0..100
  mood: number; // 0..100
  intelligence: number;
  isDead: boolean;
  diedAt?: string | null;
  deathCount: number;
  lastXpLost?: number;
  ownedAccessories: string[];
  equippedAccessories: string[];
  unlockedModules: string[];
  highScores: Partial<Record<MiniGameId, number>>;
  gamesPlayed: number;
  referralCode?: string;
  referredBy?: string | null;
  referralsCount?: number;
  referralCoinsEarned?: number;
  createdAt: string;
  updatedAt: string;
};

export const REFERRAL_REWARD_INVITER = 50;
export const REFERRAL_REWARD_INVITEE = 15;

export function generateReferralCode(email: string, species: PetSpecies): string {
  const prefix = getSpeciesDef(species).name.toUpperCase().slice(0, 4);
  let hash = 0;
  const s = email.trim().toLowerCase();
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  const suffix = hash.toString(36).toUpperCase().padStart(4, "0").slice(0, 4);
  return `${prefix}${suffix}`;
}

export type PetProfilesMap = Record<string, PetProfile>;

export function normalizeArcadeConfig(raw: unknown): ArcadeConfig {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const gamesRaw = (obj.games && typeof obj.games === "object" ? obj.games : {}) as Record<
    string,
    { enabled?: boolean }
  >;
  const eventRaw = (obj.event && typeof obj.event === "object" ? obj.event : {}) as Record<
    string,
    unknown
  >;

  const rawModules = Array.isArray(obj.modules) ? obj.modules : DEFAULT_ARCADE_CONFIG.modules;
  const modules: ArcadeModuleReward[] = rawModules
    .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === "object"))
    .map((m, idx) => ({
      id: String(m.id || `mod-${idx + 1}`).trim(),
      title: String(m.title || "Modul Bonus").trim(),
      description: String(m.description || "").trim(),
      cost: Math.max(5, Math.min(5000, Math.round(Number(m.cost) || 50))),
      badge: String(m.badge || "MODUL").trim().slice(0, 24),
      rewardUrl: String(m.rewardUrl || "https://learn.xindelabs.web.id").trim(),
      voucherCode: String(m.voucherCode || "").trim(),
      active: m.active !== false,
    }));

  const mult = Number(eventRaw.coinMultiplier);
  const safeMult = Number.isFinite(mult) && mult >= 1 && mult <= 5 ? mult : 2;

  const rawLimit = Number(obj.firstPickLimit);
  const firstPickLimit =
    Number.isFinite(rawLimit) && rawLimit >= 0 && rawLimit <= 10000
      ? Math.floor(rawLimit)
      : DEFAULT_ARCADE_CONFIG.firstPickLimit;

  return {
    enabled: obj.enabled !== false,
    firstPickLimit,
    headline: String(obj.headline || DEFAULT_ARCADE_CONFIG.headline).trim(),
    subheadline: String(obj.subheadline || DEFAULT_ARCADE_CONFIG.subheadline).trim(),
    games: {
      arena_io: { enabled: gamesRaw.arena_io?.enabled !== false },
      cyber_dash: { enabled: gamesRaw.cyber_dash?.enabled !== false },
    },
    event: {
      active: Boolean(eventRaw.active),
      title: String(eventRaw.title || DEFAULT_ARCADE_CONFIG.event.title).trim(),
      subtitle: String(eventRaw.subtitle || DEFAULT_ARCADE_CONFIG.event.subtitle).trim(),
      coinMultiplier: safeMult,
    },
    modules: modules.length ? modules : DEFAULT_ARCADE_CONFIG.modules,
  };
}

export function sanitizeSpecies(raw: unknown): PetSpecies {
  const s = String(raw || "").trim().toLowerCase();
  if (PET_SPECIES.some((p) => p.id === s)) return s as PetSpecies;
  // Backward compatibility for Phase 4 legacy starter IDs
  if (s === "hermes" || s === "dragon") return "naga";
  if (s === "neko") return "macan";
  return "naga";
}

/** Normalize legacy saved profiles to ensure new survival fields exist. */
export function normalizePetProfile(raw: PetProfile): PetProfile {
  return {
    ...raw,
    species: sanitizeSpecies(raw.species),
    xp: typeof raw.xp === "number" ? raw.xp : (raw.unlockedModules?.length || 0) * 80 + (raw.gamesPlayed || 0) * 20,
    hunger: typeof raw.hunger === "number" ? raw.hunger : 100,
    health: typeof raw.health === "number" ? raw.health : 100,
    energy: typeof raw.energy === "number" ? raw.energy : 100,
    mood: typeof raw.mood === "number" ? raw.mood : 100,
    isDead: Boolean(raw.isDead),
    diedAt: raw.diedAt ?? null,
    deathCount: Number(raw.deathCount || 0),
    ownedAccessories: Array.isArray(raw.ownedAccessories) ? raw.ownedAccessories : [],
    equippedAccessories: Array.isArray(raw.equippedAccessories) ? raw.equippedAccessories : [],
    unlockedModules: Array.isArray(raw.unlockedModules) ? raw.unlockedModules : [],
    highScores: raw.highScores && typeof raw.highScores === "object" ? raw.highScores : {},
    referralCode: raw.referralCode || generateReferralCode(raw.email || "pet", sanitizeSpecies(raw.species)),
    referredBy: raw.referredBy ?? null,
    referralsCount: Number(raw.referralsCount || 0),
    referralCoinsEarned: Number(raw.referralCoinsEarned || 0),
  };
}

/**
 * Survival Tamagotchi decay over elapsed hours:
 * - Hunger drops ~4%/hr (full 100% lasts ~25 hrs; Kerbau/Anjing/Kuda decay slower via passive)
 * - Once Hunger < 30%: Pet is starving -> loses 5 XP per 4 starving hours & Health drops ~5%/hr (7%/hr at Hunger 0)
 * - If Health reaches 0 (~48-54 hrs neglected): Pet dies (isDead = true) -> requires Reborn reset!
 */
export function applyPetDecay(rawProfile: PetProfile, now: Date = new Date()): PetProfile {
  const profile = normalizePetProfile(rawProfile);
  if (profile.isDead) return profile;

  const last = new Date(profile.updatedAt || profile.createdAt || now.toISOString());
  if (Number.isNaN(last.getTime())) return profile;
  const elapsedHours = Math.max(0, (now.getTime() - last.getTime()) / (1000 * 60 * 60));
  if (elapsedHours < 0.5) return profile;

  const speciesDef = getSpeciesDef(profile.species);
  const hungerRate = 4 * (speciesDef.hungerDecayFactor ?? 1);

  const hungerDrop = elapsedHours * hungerRate;
  const nextHunger = Math.max(0, Math.round(profile.hunger - hungerDrop));

  // Calculate how many hours were spent starving (hunger < 30) and critical (hunger === 0)
  const hoursUntilStarving = Math.max(0, (profile.hunger - 30) / hungerRate);
  const starvingHours = Math.max(0, elapsedHours - hoursUntilStarving);

  const hoursUntilZeroHunger = Math.max(0, profile.hunger / hungerRate);
  const zeroHungerHours = Math.max(0, elapsedHours - hoursUntilZeroHunger);
  const mildStarvingHours = Math.max(0, starvingHours - zeroHungerHours);

  const xpLoss = Math.floor(starvingHours / 4) * 5;
  const nextXp = Math.max(0, profile.xp - xpLoss);

  const healthDrop = mildStarvingHours * 4.5 + zeroHungerHours * 6.5;
  const nextHealth = Math.max(0, Math.round(profile.health - healthDrop));

  const energyDrop = Math.floor(elapsedHours * 2);
  const moodDrop = Math.floor(elapsedHours * (starvingHours > 0 ? 3 : 1.5));

  if (nextHealth <= 0) {
    return {
      ...profile,
      xp: nextXp,
      hunger: 0,
      health: 0,
      energy: 0,
      mood: 0,
      isDead: true,
      diedAt: now.toISOString(),
      lastXpLost: xpLoss,
    };
  }

  return {
    ...profile,
    xp: nextXp,
    hunger: nextHunger,
    health: nextHealth,
    energy: Math.max(10, Math.min(100, profile.energy - energyDrop)),
    mood: Math.max(10, Math.min(100, profile.mood - moodDrop)),
    lastXpLost: xpLoss > 0 ? xpLoss : 0,
  };
}

/**
 * Reborn after Pet death:
 * - Resets XP, Level, Evolution, Coins (25 starter), Hunger/Health/Energy/Mood -> 100
 * - Drops 1 owned accessory (last acquired) as a real consequence!
 * - Keeps unlockedModules 100% safe!
 */
export function rebornPetProfile(
  rawProfile: PetProfile,
  newSpecies: PetSpecies,
  newPetName: string,
  now: Date = new Date(),
): { profile: PetProfile; lostAccessoryId: string | null } {
  const current = normalizePetProfile(rawProfile);
  const owned = [...current.ownedAccessories];
  const lostAccessoryId = owned.length > 0 ? owned.pop()! : null;
  const nextEquipped = current.equippedAccessories.filter((id) => id !== lostAccessoryId);
  const nowIso = now.toISOString();

  const profile: PetProfile = {
    ...current,
    species: sanitizeSpecies(newSpecies),
    petName: newPetName.trim().slice(0, 32) || `${getSpeciesDef(newSpecies).name} Cyber`,
    xp: 0,
    coins: 25,
    hunger: 100,
    health: 100,
    energy: 100,
    mood: 100,
    isDead: false,
    diedAt: null,
    deathCount: (current.deathCount || 0) + 1,
    lastXpLost: 0,
    ownedAccessories: owned,
    equippedAccessories: nextEquipped,
    // unlockedModules preserved!
    updatedAt: nowIso,
  };

  return { profile, lostAccessoryId };
}
