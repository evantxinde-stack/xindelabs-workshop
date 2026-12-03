import { admin } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin-auth";
import { parseJsonValue } from "@/lib/content";
import { mergeCommunityCircles } from "@/lib/community";
import { normalizeNotifications } from "@/lib/notifications";
import DiscussionsInbox from "./inbox";

export const dynamic = "force-dynamic";

export default async function AdminDiscussionsPage() {
  await requireAdmin();

  const [qaRes, postsRes, commentsRes, classesRes, lessonsRes, notifRes, circlesRes] =
    await Promise.all([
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
      admin.from("settings").select("value").eq("key", "member_notifications").maybeSingle(),
      admin.from("settings").select("value").eq("key", "community_circles").maybeSingle(),
    ]);

  const setupRequired = Boolean(qaRes.error || postsRes.error);
  const initialNotifications = normalizeNotifications(parseJsonValue(notifRes.data?.value));
  const circles = mergeCommunityCircles(parseJsonValue(circlesRes.data?.value));

  return (
    <DiscussionsInbox
      setupRequired={setupRequired}
      initialDiscussions={qaRes.data ?? []}
      initialPosts={postsRes.data ?? []}
      initialComments={commentsRes.data ?? []}
      initialNotifications={initialNotifications}
      circles={circles}
      classes={classesRes.data ?? []}
      lessons={lessonsRes.data ?? []}
    />
  );
}
