import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/admin-session";
import { appUrl, sendQaReplyEmail } from "@/lib/email";

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [qaRes, postsRes, commentsRes, classesRes, lessonsRes] = await Promise.all([
    admin.from("lesson_discussions").select("*").order("created_at", { ascending: false }).limit(300),
    admin
      .from("community_posts")
      .select("*")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(100),
    admin.from("community_comments").select("*").order("created_at", { ascending: true }).limit(500),
    admin.from("classes").select("id,slug,title"),
    admin.from("lessons").select("id,title,class_id"),
  ]);

  const setupRequired = Boolean(qaRes.error || postsRes.error);

  return NextResponse.json({
    setupRequired,
    error: qaRes.error?.message || postsRes.error?.message || null,
    discussions: qaRes.data ?? [],
    posts: postsRes.data ?? [],
    comments: commentsRes.data ?? [],
    classes: classesRes.data ?? [],
    lessons: lessonsRes.data ?? [],
  });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Payload tidak valid" }, { status: 400 });
  }

  if (body.action === "reply_lesson") {
    const parentId = String(body.parent_id || "").trim();
    const classId = String(body.class_id || "").trim();
    const lessonId = String(body.lesson_id || "").trim();
    const text = String(body.body || "").trim();

    if (!parentId || !classId || !lessonId || !text) {
      return NextResponse.json({ error: "Jawaban tidak boleh kosong" }, { status: 400 });
    }

    const { data, error } = await admin
      .from("lesson_discussions")
      .insert({
        class_id: classId,
        lesson_id: lessonId,
        parent_id: parentId,
        author_email: "admin@xindelabs.web.id",
        author_name: "Xinde (Admin)",
        author_badge: "ADMIN",
        is_admin: true,
        body: text,
        is_resolved: true,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    await admin.from("lesson_discussions").update({ is_resolved: true }).eq("id", parentId);

    // Non-blocking auto-email notification to the asking member
    try {
      const [{ data: parent }, { data: cls }, { data: lesson }] = await Promise.all([
        admin.from("lesson_discussions").select("author_email,author_name").eq("id", parentId).maybeSingle(),
        admin.from("classes").select("slug,title").eq("id", classId).maybeSingle(),
        admin.from("lessons").select("title").eq("id", lessonId).maybeSingle(),
      ]);
      if (parent?.author_email && parent.author_email !== "admin@xindelabs.web.id") {
        const courseUrl = cls?.slug
          ? `${appUrl()}/learn/course/${encodeURIComponent(cls.slug)}`
          : `${appUrl()}/learn/dashboard`;
        await sendQaReplyEmail({
          to: parent.author_email,
          memberName: parent.author_name || undefined,
          classTitle: cls?.title || "Kelas XindeLabs",
          lessonTitle: lesson?.title || "Materi",
          answer: text,
          courseUrl,
        });
      }
    } catch {
      // Never fail the reply if email notification fails
    }

    return NextResponse.json({ data }, { status: 201 });
  }

  if (body.action === "reply_community") {
    const postId = String(body.post_id || "").trim();
    const text = String(body.body || "").trim();
    if (!postId || !text) {
      return NextResponse.json({ error: "Komentar tidak boleh kosong" }, { status: 400 });
    }

    const { data, error } = await admin
      .from("community_comments")
      .insert({
        post_id: postId,
        author_email: "admin@xindelabs.web.id",
        author_name: "Xinde (Admin)",
        author_badge: "ADMIN",
        is_admin: true,
        body: text,
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data }, { status: 201 });
  }

  if (body.action === "create_post") {
    const circle = String(body.circle || "connect-circle");
    const title = String(body.title || "").trim();
    const text = String(body.body || "").trim();
    if (!title || !text) {
      return NextResponse.json({ error: "Judul dan isi pengumuman wajib diisi" }, { status: 400 });
    }

    const { data, error } = await admin
      .from("community_posts")
      .insert({
        circle,
        category: body.category || "pengumuman",
        title,
        body: text,
        author_email: "admin@xindelabs.web.id",
        author_name: "Xinde (Admin)",
        author_badge: "ADMIN",
        is_admin: true,
        is_pinned: Boolean(body.is_pinned),
      })
      .select()
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data }, { status: 201 });
  }

  return NextResponse.json({ error: "Aksi tidak dikenali" }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const id = String(body?.id || "").trim();
  if (!id) return NextResponse.json({ error: "id wajib" }, { status: 400 });

  if (body.target === "lesson_discussion") {
    const { data, error } = await admin
      .from("lesson_discussions")
      .update({ is_resolved: Boolean(body.is_resolved) })
      .eq("id", id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data });
  }

  if (body.target === "community_post") {
    const { data, error } = await admin
      .from("community_posts")
      .update({ is_pinned: Boolean(body.is_pinned) })
      .eq("id", id)
      .select()
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ data });
  }

  return NextResponse.json({ error: "target tidak valid" }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const target = req.nextUrl.searchParams.get("target");
  const id = req.nextUrl.searchParams.get("id");
  if (!id || !target) return NextResponse.json({ error: "Parameter wajib" }, { status: 400 });

  const tableMap: Record<string, string> = {
    lesson_discussion: "lesson_discussions",
    community_post: "community_posts",
    community_comment: "community_comments",
  };
  const table = tableMap[target];
  if (!table) return NextResponse.json({ error: "Target tidak valid" }, { status: 400 });

  const { error } = await admin.from(table).delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ deleted: true });
}
