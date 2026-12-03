import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { isAdminMember, learnMember, ownsClass } from "@/app/learn/access";
import { mergeCommunityCircles, resolveMemberCommunityAccess, type CircleSlug } from "@/lib/community";
import { parseJsonValue } from "@/lib/content";
import { normalizeProductMeta } from "@/lib/product-meta";

export async function GET(req: NextRequest) {
  const [{ user }, isAdmin] = await Promise.all([learnMember(), isAdminMember()]);
  if (!user && !isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const lessonId = req.nextUrl.searchParams.get("lesson_id");
  if (!lessonId) {
    return NextResponse.json({ error: "lesson_id wajib" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("lesson_discussions")
    .select("*")
    .eq("lesson_id", lessonId)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ data: [], setupRequired: true, error: error.message });
  }

  return NextResponse.json({ data: data ?? [] });
}

export async function POST(req: NextRequest) {
  const [{ user, member }, isAdmin] = await Promise.all([learnMember(), isAdminMember()]);
  if (!user && !isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const classId = String(body?.class_id || "").trim();
  const lessonId = String(body?.lesson_id || "").trim();
  const text = String(body?.body || "").trim();
  const parentId = body?.parent_id ? String(body.parent_id).trim() : null;

  if (!classId || !lessonId || !text) {
    return NextResponse.json({ error: "Pertanyaan tidak boleh kosong" }, { status: 400 });
  }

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
  const ownedSlugs = ownedClasses.map((c: any) => String(c.slug));
  const metaMap = parseJsonValue(metaSetting?.value) as Record<string, unknown>;
  const ownedProductCircles: CircleSlug[] = ownedClasses.map(
    (c: any) => normalizeProductMeta(metaMap[c.id] ?? metaMap[c.slug], c.product_type).community_circle,
  );

  const access = resolveMemberCommunityAccess({
    member,
    ownedClassSlugs: ownedSlugs,
    ownedProductCircles,
    allCircles,
    isAdmin,
  });
  const authorName = isAdmin ? "Xinde (Admin)" : String(member?.name || email.split("@")[0]);

  const { data, error } = await admin
    .from("lesson_discussions")
    .insert({
      class_id: classId,
      lesson_id: lessonId,
      parent_id: parentId,
      author_email: email,
      author_name: authorName,
      author_badge: access.badge,
      is_admin: isAdmin,
      body: text,
      is_resolved: false,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  if (isAdmin && parentId) {
    await admin.from("lesson_discussions").update({ is_resolved: true }).eq("id", parentId);
  }

  return NextResponse.json({ data }, { status: 201 });
}
