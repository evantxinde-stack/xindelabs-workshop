import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { admin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/admin-session";

function slugify(input: unknown): string {
  return String(input || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function buildPortfolioPayload(b: any) {
  const title = String(b?.title || "").trim();
  const slug = slugify(b?.slug || title);
  return {
    title,
    slug,
    description: typeof b?.description === "string" && b.description.trim() ? b.description.trim() : null,
    category: typeof b?.category === "string" && b.category.trim() ? b.category.trim() : null,
    link_url: typeof b?.link_url === "string" && b.link_url.trim() ? b.link_url.trim() : null,
    image_url: typeof b?.image_url === "string" && b.image_url.trim() ? b.image_url.trim() : null,
    sort_order: Number(b?.sort_order || 0),
  };
}

function buildBlogPayload(b: any) {
  const title = String(b?.title || "").trim();
  const slug = slugify(b?.slug || title);
  const status = b?.status === "published" ? "published" : "draft";
  return {
    title,
    slug,
    excerpt: typeof b?.excerpt === "string" && b.excerpt.trim() ? b.excerpt.trim() : null,
    content_markdown: typeof b?.content_markdown === "string" ? b.content_markdown : "",
    cover_image: typeof b?.cover_image === "string" && b.cover_image.trim() ? b.cover_image.trim() : null,
    category: typeof b?.category === "string" && b.category.trim() ? b.category.trim() : null,
    author: typeof b?.author === "string" && b.author.trim() ? b.author.trim() : "XindeLabs",
    status,
    published_at:
      status === "published" ? b?.published_at || new Date().toISOString() : null,
  };
}

function revalidateAll() {
  revalidatePath("/");
  revalidatePath("/portofolio");
  revalidatePath("/blog");
  revalidatePath("/admin/content");
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const type = body?.type;

  if (type === "portfolio") {
    const payload = buildPortfolioPayload(body);
    if (!payload.title || !payload.slug) {
      return NextResponse.json({ error: "Judul dan slug portfolio wajib diisi" }, { status: 400 });
    }
    const { data, error } = await admin.from("portfolio").insert(payload).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidateAll();
    return NextResponse.json({ data }, { status: 201 });
  }

  if (type === "blog") {
    const payload = buildBlogPayload(body);
    if (!payload.title || !payload.slug) {
      return NextResponse.json({ error: "Judul dan slug artikel wajib diisi" }, { status: 400 });
    }
    const { data, error } = await admin.from("blog_posts").insert(payload).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidateAll();
    return NextResponse.json({ data }, { status: 201 });
  }

  return NextResponse.json({ error: "Tipe konten tidak valid" }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const type = body?.type;
  const id = body?.id;
  if (!id) return NextResponse.json({ error: "id wajib" }, { status: 400 });

  if (type === "portfolio") {
    const payload = buildPortfolioPayload(body);
    if (!payload.title || !payload.slug) {
      return NextResponse.json({ error: "Judul dan slug portfolio wajib diisi" }, { status: 400 });
    }
    const { data, error } = await admin
      .from("portfolio")
      .update(payload)
      .eq("id", id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidateAll();
    return NextResponse.json({ data });
  }

  if (type === "blog") {
    const payload = buildBlogPayload(body);
    if (!payload.title || !payload.slug) {
      return NextResponse.json({ error: "Judul dan slug artikel wajib diisi" }, { status: 400 });
    }
    const { data, error } = await admin
      .from("blog_posts")
      .update(payload)
      .eq("id", id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    revalidateAll();
    return NextResponse.json({ data });
  }

  return NextResponse.json({ error: "Tipe konten tidak valid" }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const type = req.nextUrl.searchParams.get("type");
  const id = req.nextUrl.searchParams.get("id");
  if (!id || (type !== "portfolio" && type !== "blog")) {
    return NextResponse.json({ error: "Parameter tidak valid" }, { status: 400 });
  }

  const table = type === "portfolio" ? "portfolio" : "blog_posts";
  const { error } = await admin.from(table).delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  revalidateAll();
  return NextResponse.json({ deleted: true });
}
