import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { isAdminMember, learnMember, ownsClass } from "@/app/learn/access";
import {
  canAccessCircle,
  mergeCommunityCircles,
  resolveMemberCommunityAccess,
  type CircleSlug,
} from "@/lib/community";
import { parseJsonValue } from "@/lib/content";
import { normalizeProductMeta } from "@/lib/product-meta";

async function getMemberContext() {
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
  const name = isAdmin ? "Xinde (Admin)" : String(member?.name || email.split("@")[0]);

  return { email, name, isAdmin, access };
}

export async function GET(req: NextRequest) {
  const ctx = await getMemberContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const circle = (req.nextUrl.searchParams.get("circle") || "connect-circle") as CircleSlug;
  if (!canAccessCircle(ctx.access, circle)) {
    return NextResponse.json({ error: "Circle ini terkunci untuk level akses kamu" }, { status: 403 });
  }

  const { data: posts, error } = await admin
    .from("community_posts")
    .select("*")
    .eq("circle", circle)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ posts: [], comments: {}, setupRequired: true, error: error.message });
  }

  const postIds = (posts ?? []).map((p: any) => p.id);
  const { data: commentRows } = postIds.length
    ? await admin
        .from("community_comments")
        .select("*")
        .in("post_id", postIds)
        .order("created_at", { ascending: true })
    : { data: [] };

  const comments: Record<string, any[]> = {};
  for (const row of commentRows ?? []) {
    (comments[row.post_id] ||= []).push(row);
  }

  return NextResponse.json({ posts: posts ?? [], comments, access: ctx.access });
}

export async function POST(req: NextRequest) {
  const ctx = await getMemberContext();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  if (body.action === "comment") {
    const postId = String(body.post_id || "").trim();
    const text = String(body.body || "").trim();
    if (!postId || !text) {
      return NextResponse.json({ error: "Komentar tidak boleh kosong" }, { status: 400 });
    }

    const { data: post } = await admin
      .from("community_posts")
      .select("id,circle")
      .eq("id", postId)
      .maybeSingle();
    if (!post || !canAccessCircle(ctx.access, post.circle)) {
      return NextResponse.json({ error: "Tidak memiliki akses ke postingan ini" }, { status: 403 });
    }

    const { data, error } = await admin
      .from("community_comments")
      .insert({
        post_id: postId,
        author_email: ctx.email,
        author_name: ctx.name,
        author_badge: ctx.access.badge,
        is_admin: ctx.isAdmin,
        body: text,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data }, { status: 201 });
  }

  // Create new post
  const circle = String(body.circle || "connect-circle") as CircleSlug;
  if (!canAccessCircle(ctx.access, circle)) {
    return NextResponse.json({ error: "Kamu belum punya akses ke circle ini" }, { status: 403 });
  }

  const title = String(body.title || "").trim();
  const text = String(body.body || "").trim();
  const category = ["diskusi", "tanya", "showcase", "pengumuman"].includes(body.category)
    ? body.category
    : "diskusi";

  if (!title || !text) {
    return NextResponse.json({ error: "Judul dan isi postingan wajib diisi" }, { status: 400 });
  }

  const { data, error } = await admin
    .from("community_posts")
    .insert({
      circle,
      category: category === "pengumuman" && !ctx.isAdmin ? "diskusi" : category,
      title,
      body: text,
      author_email: ctx.email,
      author_name: ctx.name,
      author_badge: ctx.access.badge,
      is_admin: ctx.isAdmin,
      is_pinned: ctx.isAdmin && Boolean(body.is_pinned),
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ data }, { status: 201 });
}
