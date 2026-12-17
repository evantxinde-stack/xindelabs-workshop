import type { Metadata } from "next";
import { admin } from "@/lib/supabase/server";
import { parseJsonValue } from "@/lib/content";
import { normalizeArcadeConfig } from "@/lib/xindepet";
import XindePetClient from "./play-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "XindePet Arcade — Adopsi AI Pet & Tukar Koin Jadi Modul AI Gratis",
  description:
    "Rawat AI Agent Pet-mu, main mini-game bareng di AI Arena.io & Cyber Dash, kumpulkan XindeCoin, dan buka modul belajar AI gratis dari XindeLabs.",
};

export default async function PlayPage() {
  const { data: cfgRow } = await admin
    .from("settings")
    .select("value")
    .eq("key", "arcade_config")
    .maybeSingle();

  const initialConfig = normalizeArcadeConfig(parseJsonValue(cfgRow?.value));
  return <XindePetClient initialConfig={initialConfig} />;
}
