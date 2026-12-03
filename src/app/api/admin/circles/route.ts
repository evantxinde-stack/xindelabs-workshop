import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/admin-session";
import { parseJsonValue } from "@/lib/content";
import {
  COMMUNITY_CIRCLES,
  mergeCommunityCircles,
  normalizeCustomCircles,
  slugifyCircleName,
  type CircleDef,
} from "@/lib/community";

const CIRCLES_KEY = "community_circles";

async function loadCustom(): Promise<CircleDef[]> {
  const { data } = await admin.from("settings").select("value").eq("key", CIRCLES_KEY).maybeSingle();
  return normalizeCustomCircles(parseJsonValue(data?.value));
}

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const custom = await loadCustom();
  return NextResponse.json({ data: mergeCommunityCircles(custom) });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const name = String(body?.name || "").trim();
  const shortDesc = String(body?.shortDesc || "").trim();
  const slug = slugifyCircleName(String(body?.slug || name));

  if (!name || !slug) {
    return NextResponse.json({ error: "Nama Circle wajib diisi" }, { status: 400 });
  }

  const existingCustom = await loadCustom();
  const all = mergeCommunityCircles(existingCustom);
  if (all.some((c) => c.slug === slug)) {
    return NextResponse.json(
      { error: `Circle "${name}" (${slug}) sudah ada` },
      { status: 409 },
    );
  }

  const created: CircleDef = {
    slug,
    name,
    shortDesc: shortDesc || `Ruang diskusi khusus member ${name}.`,
    unlockHint: `Terbuka untuk pembeli produk ${name}, Inner Circle (Lifetime), dan VIP Circle.`,
    isDefault: false,
  };

  const nextCustom = [...existingCustom, created];
  const { error } = await admin
    .from("settings")
    .upsert({ key: CIRCLES_KEY, value: JSON.stringify(nextCustom) }, { onConflict: "key" });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(
    { data: created, circles: [...COMMUNITY_CIRCLES, ...nextCustom] },
    { status: 201 },
  );
}
