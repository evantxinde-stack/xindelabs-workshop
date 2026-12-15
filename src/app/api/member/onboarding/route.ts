import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { isAdminMember, learnMember } from "@/app/learn/access";
import { parseJsonValue } from "@/lib/content";
import type { AudienceTrack, MemberOnboardingProfile } from "@/lib/learning-paths";

const ONBOARDING_KEY = "member_onboarding_profiles";

export async function GET() {
  const [{ user }, isAdmin] = await Promise.all([learnMember(), isAdminMember()]);
  if (!user && !isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const email = (user?.email || "admin@xindelabs.web.id").toLowerCase();
  const { data } = await admin.from("settings").select("value").eq("key", ONBOARDING_KEY).maybeSingle();
  const map = (parseJsonValue(data?.value) || {}) as Record<string, MemberOnboardingProfile>;
  return NextResponse.json({ data: map[email] ?? null });
}

export async function POST(req: NextRequest) {
  const [{ user }, isAdmin] = await Promise.all([learnMember(), isAdminMember()]);
  if (!user && !isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const audience: AudienceTrack = body?.audience === "builder" ? "builder" : "business";
  const goal = String(body?.goal || "").trim().slice(0, 180);

  const email = (user?.email || "admin@xindelabs.web.id").toLowerCase();
  const { data } = await admin.from("settings").select("value").eq("key", ONBOARDING_KEY).maybeSingle();
  const map = ((parseJsonValue(data?.value) as Record<string, MemberOnboardingProfile>) || {}) as Record<
    string,
    MemberOnboardingProfile
  >;

  const profile: MemberOnboardingProfile = {
    audience,
    goal,
    completed_at: new Date().toISOString(),
  };
  map[email] = profile;

  const { error } = await admin
    .from("settings")
    .upsert({ key: ONBOARDING_KEY, value: JSON.stringify(map) }, { onConflict: "key" });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data: profile });
}
