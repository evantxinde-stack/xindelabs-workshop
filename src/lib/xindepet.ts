export type PetSpecies = "hermes" | "neko" | "dragon";

export type MiniGameId = "arena_io" | "cyber_dash";

export type PetSpeciesDef = {
  id: PetSpecies;
  name: string;
  tagline: string;
  accent: string;
  emoji: string;
};

export const PET_SPECIES: PetSpeciesDef[] = [
  {
    id: "hermes",
    name: "Hermes Bot",
    tagline: "AI Agent gesit spesialis otomasi & eksekusi cepat",
    accent: "#00FF88",
    emoji: "🤖",
  },
  {
    id: "neko",
    name: "Cyber Neko",
    tagline: "Kucing cyber pintar jago riset, konten & cuan",
    accent: "#38BDF8",
    emoji: "🐱",
  },
  {
    id: "dragon",
    name: "Byte Dragon",
    tagline: "Naga digital tangguh penghancur tugas manual",
    accent: "#FACC15",
    emoji: "🐉",
  },
];

export type PetStageInfo = {
  stage: number;
  title: string;
  minModules: number;
  nextModules: number | null;
};

export const PET_STAGES: PetStageInfo[] = [
  { stage: 1, title: "Rookie Seed", minModules: 0, nextModules: 1 },
  { stage: 2, title: "Junior Agent", minModules: 1, nextModules: 2 },
  { stage: 3, title: "Autonomous Builder", minModules: 2, nextModules: 3 },
  { stage: 4, title: "Grand AI Architect", minModules: 3, nextModules: null },
];

export type PetFoodItem = {
  id: string;
  name: string;
  icon: string;
  cost: number;
  energyGain: number;
  moodGain: number;
  description: string;
};

export const PET_FOOD_CATALOG: PetFoodItem[] = [
  {
    id: "prompt_espresso",
    name: "Prompt Espresso",
    icon: "☕",
    cost: 15,
    energyGain: 25,
    moodGain: 15,
    description: "Boost energi instan biar pet siap main lagi.",
  },
  {
    id: "gpu_ramen",
    name: "GPU Ramen",
    icon: "🍜",
    cost: 35,
    energyGain: 60,
    moodGain: 35,
    description: "Makanan favorit AI Agent — isi tenaga & mood tinggi.",
  },
  {
    id: "quantum_feast",
    name: "Quantum Feast",
    icon: "🍱",
    cost: 60,
    energyGain: 100,
    moodGain: 100,
    description: "Full Energy 100% + Full Mood 100% seketika!",
  },
];

export type PetAccessoryItem = {
  id: string;
  name: string;
  icon: string;
  cost: number;
  slot: "head" | "aura" | "outfit";
  description: string;
};

export const PET_ACCESSORY_CATALOG: PetAccessoryItem[] = [
  {
    id: "cyber_visor",
    name: "Cyber Visor",
    icon: "🕶️",
    cost: 40,
    slot: "head",
    description: "Kacamata neon hijau khas AI Builder.",
  },
  {
    id: "founder_hoodie",
    name: "Founder Hoodie",
    icon: "🧥",
    cost: 70,
    slot: "outfit",
    description: "Outfit santai tapi omzet jalan otomatis.",
  },
  {
    id: "neon_crown",
    name: "Neon Crown",
    icon: "👑",
    cost: 90,
    slot: "head",
    description: "Mahkota emas untuk pemilik AI Pet elit.",
  },
  {
    id: "matrix_aura",
    name: "Matrix Aura",
    icon: "✨",
    cost: 120,
    slot: "aura",
    description: "Lingkaran energi neon berputar di sekitar Pet.",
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
    tagline: "Sprint 3 jalur, hindari Deadline & Lembur, sabet hujan XindeCoin!",
    icon: "🏃",
    multiplayer: false,
    energyCost: 10,
    maxCoinsPerRun: 100,
  },
];

export type ArcadeConfig = {
  enabled: boolean;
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
  headline: "Adopsi AI Pet-mu, Main Bareng & Tukar Koin Jadi Modul AI Gratis!",
  subheadline:
    "Rawat AI Agent pribadimu, kumpulkan XindeCoin dari mini-game seru, dan ajari pet-mu skill baru untuk membuka modul, prompt pack, dan webinar XindeLabs.",
  games: {
    arena_io: { enabled: true },
    cyber_dash: { enabled: true },
  },
  event: {
    active: false,
    title: "🔥 Weekend 2x XindeCoin Event!",
    subtitle: "Semua mini-game menghasilkan 2x XindeCoin selama event berlangsung.",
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
  coins: number;
  totalCoinsEarned: number;
  energy: number; // 0..100
  mood: number; // 0..100
  intelligence: number; // grows with unlocked modules
  ownedAccessories: string[];
  equippedAccessories: string[];
  unlockedModules: string[];
  highScores: Partial<Record<MiniGameId, number>>;
  gamesPlayed: number;
  createdAt: string;
  updatedAt: string;
};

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

  return {
    enabled: obj.enabled !== false,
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

export function computePetStage(unlockedModulesCount: number): PetStageInfo {
  const n = Math.max(0, Math.floor(Number(unlockedModulesCount) || 0));
  let current = PET_STAGES[0];
  for (const s of PET_STAGES) {
    if (n >= s.minModules) current = s;
  }
  return current;
}

/**
 * Gently decay energy & mood over elapsed hours (minimum floor 20 so pet never "dies" or frustrates users).
 */
export function applyPetDecay(profile: PetProfile, now: Date = new Date()): PetProfile {
  const last = new Date(profile.updatedAt || profile.createdAt || now.toISOString());
  if (Number.isNaN(last.getTime())) return profile;
  const elapsedHours = Math.max(0, (now.getTime() - last.getTime()) / (1000 * 60 * 60));
  if (elapsedHours < 1) return profile;

  const energyDrop = Math.floor(elapsedHours * 2);
  const moodDrop = Math.floor(elapsedHours * 1.5);
  return {
    ...profile,
    energy: Math.max(20, Math.min(100, profile.energy - energyDrop)),
    mood: Math.max(25, Math.min(100, profile.mood - moodDrop)),
  };
}

export function sanitizeSpecies(raw: unknown): PetSpecies {
  if (raw === "neko" || raw === "dragon" || raw === "hermes") return raw;
  return "hermes";
}
