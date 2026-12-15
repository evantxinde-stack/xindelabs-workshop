import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/admin-session";
import { parseJsonValue } from "@/lib/content";
import { normalizePlatformConfig } from "@/lib/learning-paths";

const CONFIG_KEY = "platform_learning_config";

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { data } = await admin.from("settings").select("value").eq("key", CONFIG_KEY).maybeSingle();
  return NextResponse.json({ data: normalizePlatformConfig(parseJsonValue(data?.value)) });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  const normalized = normalizePlatformConfig(body);
  const { error } = await admin
    .from("settings")
    .upsert({ key: CONFIG_KEY, value: JSON.stringify(normalized) }, { onConflict: "key" });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data: normalized });
}
