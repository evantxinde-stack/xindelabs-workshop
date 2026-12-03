import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { isAdminMember, learnMember, ownsClass } from "@/app/learn/access";
import { mergeCommunityCircles, resolveMemberCommunityAccess, type CircleSlug } from "@/lib/community";
import { parseJsonValue } from "@/lib/content";
import { normalizeProductMeta } from "@/lib/product-meta";
import {
  filterNotificationsForMember,
  normalizeNotificationPref,
  normalizeNotifications,
} from "@/lib/notifications";

const NOTIF_KEY = "member_notifications";
const PREFS_KEY = "member_notification_prefs";

async function loadMemberAndAccess() {
  const [{ user, member }, isAdmin] = await Promise.all([learnMember(), isAdminMember()]);
  if (!user && !isAdmin) return null;

  const email = (user?.email || "admin@xindelabs.web.id").toLowerCase();
  const [{ data: classes }, { data: orders }, { data: metaSetting }, { data: circlesSetting }] =
    await Promise.all([
      admin.from("classes").select("id,slug,product_type").eq("is_published", true),
      user?.email
        ? admin.from("orders").select("class_id,product,status").eq("email", user.email).eq("status", "paid")
        : Promise.resolve({ data: [] }),
      admin.from("settings").select("value").eq("key", "product_catalog_meta").maybeSingle(),
      admin.from("settings").select("value").eq("key", "community_circles").maybeSingle(),
    ]);

  const allCircles = mergeCommunityCircles(parseJsonValue(circlesSetting?.value));
  const ownedClasses = (classes ?? []).filter((c: any) => ownsClass(member, c, orders ?? []));
  const metaMap = parseJsonValue(metaSetting?.value) as Record<string, unknown>;
  const ownedProductCircles: CircleSlug[] = ownedClasses.map(
    (c: any) => normalizeProductMeta(metaMap[c.id] ?? metaMap[c.slug], c.product_type).community_circle,
  );

  const access = resolveMemberCommunityAccess({
    member,
    ownedClassSlugs: ownedClasses.map((c: any) => String(c.slug)),
    ownedProductCircles,
    allCircles,
    isAdmin,
  });

  return { email, access };
}

export async function GET() {
  const ctx = await loadMemberAndAccess();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [{ data: notifRow }, { data: prefsRow }] = await Promise.all([
    admin.from("settings").select("value").eq("key", NOTIF_KEY).maybeSingle(),
    admin.from("settings").select("value").eq("key", PREFS_KEY).maybeSingle(),
  ]);

  const all = normalizeNotifications(parseJsonValue(notifRow?.value));
  const prefsMap = (parseJsonValue(prefsRow?.value) || {}) as Record<string, unknown>;
  const pref = normalizeNotificationPref(prefsMap[ctx.email]);
  const { items, unreadCount } = filterNotificationsForMember(all, ctx.access.allowedCircles, pref);

  return NextResponse.json({ items, pref, unreadCount });
}

export async function POST(req: NextRequest) {
  const ctx = await loadMemberAndAccess();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  const { data: prefsRow } = await admin
    .from("settings")
    .select("value")
    .eq("key", PREFS_KEY)
    .maybeSingle();

  const prefsMap = ((parseJsonValue(prefsRow?.value) as Record<string, unknown>) || {}) as Record<
    string,
    unknown
  >;
  const current = normalizeNotificationPref(prefsMap[ctx.email]);

  const next = { ...current };
  if (body.action === "mark_read") {
    next.last_read_at = new Date().toISOString();
  } else if (body.action === "update_pref") {
    next.enabled = Boolean(body.enabled);
  } else {
    return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
  }

  prefsMap[ctx.email] = next;
  const { error } = await admin
    .from("settings")
    .upsert({ key: PREFS_KEY, value: JSON.stringify(prefsMap) }, { onConflict: "key" });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, pref: next });
}
