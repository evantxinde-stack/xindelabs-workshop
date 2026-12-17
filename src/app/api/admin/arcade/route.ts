import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/admin-session";
import { parseJsonValue } from "@/lib/content";
import {
  computePetStage,
  normalizeArcadeConfig,
  type PetProfilesMap,
} from "@/lib/xindepet";

const ARCADE_CONFIG_KEY = "arcade_config";
const PROFILES_KEY = "xindepet_profiles";

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ data: cfgRow }, { data: profRow }] = await Promise.all([
    admin.from("settings").select("value").eq("key", ARCADE_CONFIG_KEY).maybeSingle(),
    admin.from("settings").select("value").eq("key", PROFILES_KEY).maybeSingle(),
  ]);

  const config = normalizeArcadeConfig(parseJsonValue(cfgRow?.value));
  const profiles = ((parseJsonValue(profRow?.value) as PetProfilesMap) || {}) as PetProfilesMap;
  const list = Object.values(profiles);

  const totalPets = list.length;
  const totalGamesPlayed = list.reduce((sum, p) => sum + (p.gamesPlayed || 0), 0);
  const totalModulesUnlocked = list.reduce((sum, p) => sum + (p.unlockedModules?.length || 0), 0);
  const recentPets = list
    .sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))
    .slice(0, 20)
    .map((p) => ({
      email: p.email,
      ownerName: p.ownerName,
      whatsapp: p.whatsapp,
      petName: p.petName,
      species: p.species,
      coins: p.coins,
      totalCoinsEarned: p.totalCoinsEarned,
      gamesPlayed: p.gamesPlayed,
      modulesCount: p.unlockedModules?.length || 0,
      stageTitle: computePetStage(p.unlockedModules?.length || 0).title,
      updatedAt: p.updatedAt,
    }));

  return NextResponse.json({
    config,
    stats: {
      totalPets,
      totalGamesPlayed,
      totalModulesUnlocked,
    },
    recentPets,
  });
}

export async function PUT(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const normalized = normalizeArcadeConfig(body?.config ?? body);

  const { error } = await admin
    .from("settings")
    .upsert({ key: ARCADE_CONFIG_KEY, value: JSON.stringify(normalized) }, { onConflict: "key" });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ config: normalized });
}
