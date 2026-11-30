import { admin } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin-auth";
import DiscussionsInbox from "./inbox";

export const dynamic = "force-dynamic";

export default async function AdminDiscussionsPage() {
  await requireAdmin();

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

  return (
    <DiscussionsInbox
      setupRequired={setupRequired}
      initialDiscussions={qaRes.data ?? []}
      initialPosts={postsRes.data ?? []}
      initialComments={commentsRes.data ?? []}
      classes={classesRes.data ?? []}
      lessons={lessonsRes.data ?? []}
    />
  );
}
