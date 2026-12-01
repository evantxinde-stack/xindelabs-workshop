import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { admin } from "@/lib/supabase/server";
import { LearnShell, type ClassRow } from "../catalog";
import { billingAccess, isAdminMember, ownsClass } from "../access";
import { renewalWindow } from "@/lib/billing";
import { doneLessonIds, progressPct } from "@/lib/learning";
import { parseLessonContent } from "@/lib/lesson-content";
import { resolveMemberCommunityAccess, type CircleSlug } from "@/lib/community";
import { parseJsonValue } from "@/lib/content";
import { normalizeProductMeta } from "@/lib/product-meta";
import { getSiteConfig } from "@/lib/site-config.server";
import MemberAccountMenu from "@/components/MemberAccountMenu";
import MemberHub, { type CourseResourceLink } from "./member-hub";

export const dynamic = "force-dynamic";

type Props = {
  searchParams?: Promise<{ tab?: string }>;
};

export default async function Dashboard({ searchParams }: Props) {
  const token = (await cookies()).get("member_access_token")?.value;
  const isAdmin = await isAdminMember();

  let userEmail = "";
  if (token) {
    const auth = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || "https://build-placeholder.supabase.co",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "build-placeholder-key",
    );
    const {
      data: { user },
    } = await auth.auth.getUser(token);
    if (user?.email) userEmail = user.email;
  }

  if (!userEmail && !isAdmin) redirect("/learn/login");
  const email = userEmail || "admin@xindelabs.web.id";

  const [
    { data: member },
    { data: classes },
    { data: vip },
    { data: orders },
    memberCountRes,
    site,
    postsRes,
    metaSettingRes,
  ] = await Promise.all([
    userEmail
      ? admin.from("members").select("*").eq("email", userEmail).maybeSingle()
      : Promise.resolve({ data: null }),
    admin
      .from("classes")
      .select(
        "id,slug,title,description,price,product_type,cover_image,trailer_youtube_id,member_cross_sell_price,is_published",
      )
      .eq("is_published", true)
      .order("sort_order"),
    admin
      .from("vip_config")
      .select("month_label,total_slots,remaining_slots")
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    userEmail
      ? admin.from("orders").select("class_id,product,status").eq("email", userEmail).eq("status", "paid")
      : Promise.resolve({ data: [] }),
    admin.from("members").select("id", { count: "exact", head: true }),
    getSiteConfig(),
    admin
      .from("community_posts")
      .select("*")
      .eq("circle", "connect-circle")
      .order("is_pinned", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(30),
    admin.from("settings").select("value").eq("key", "product_catalog_meta").maybeSingle(),
  ]);

  const allClasses = (classes ?? []) as ClassRow[];
  const ownedIds = isAdmin
    ? allClasses.map((x) => x.id)
    : allClasses.filter((x) => ownsClass(member, x, orders ?? [])).map((x) => x.id);

  const lockedIds = allClasses.filter((x) => !ownedIds.includes(x.id)).map((x) => x.id);

  const [{ data: lessons }, { data: progressRows }, { data: lockedLessonRows }] = await Promise.all([
    ownedIds.length
      ? admin
          .from("lessons")
          .select("id,class_id,sort_order,title,content,pdf_url")
          .in("class_id", ownedIds)
          .order("sort_order")
      : Promise.resolve({ data: [] }),
    ownedIds.length
      ? admin
          .from("lesson_progress")
          .select("lesson_id,class_id,completed")
          .eq("email", email)
      : Promise.resolve({ data: [] }),
    lockedIds.length
      ? admin
          .from("lessons")
          .select("id,class_id,title,sort_order")
          .in("class_id", lockedIds)
          .order("sort_order")
      : Promise.resolve({ data: [] }),
  ]);

  const lockedLessonsByClass: Record<string, { id: string; title: string; sort_order?: number }[]> = {};
  for (const row of lockedLessonRows ?? []) {
    (lockedLessonsByClass[row.class_id] ||= []).push({
      id: row.id,
      title: row.title,
      sort_order: row.sort_order,
    });
  }

  const initialPosts = postsRes.error ? [] : (postsRes.data ?? []);
  const postIds = initialPosts.map((p: any) => p.id);
  const commentsRes = postIds.length
    ? await admin
        .from("community_comments")
        .select("*")
        .in("post_id", postIds)
        .order("created_at", { ascending: true })
    : { data: [] };

  const initialComments: Record<string, any[]> = {};
  for (const c of commentsRes.data ?? []) {
    (initialComments[c.post_id] ||= []).push(c);
  }

  const billingState = billingAccess(member);
  const active = allClasses.filter((x) => ownedIds.includes(x.id));
  const locked = allClasses.filter((x) => !ownedIds.includes(x.id));
  const renewal = renewalWindow(member?.paid_until);

  const activeWithProgress = active.map((cls) => {
    const ls = (lessons ?? []).filter((l: any) => l.class_id === cls.id);
    return {
      ...cls,
      progress: progressPct(ls, doneLessonIds(progressRows ?? [], cls.id)),
      totalLessons: ls.length,
    };
  });

  const classById = new Map(active.map((c) => [c.id, c]));
  const courseResources: CourseResourceLink[] = [];
  for (const lesson of lessons ?? []) {
    const cls = classById.get(lesson.class_id);
    if (!cls) continue;
    const parsed = parseLessonContent(lesson.content, lesson.pdf_url);
    for (const link of parsed.links) {
      courseResources.push({
        label: link.label,
        url: link.url,
        classTitle: cls.title,
        classSlug: cls.slug,
        lessonTitle: lesson.title,
      });
    }
  }

  const metaMap = parseJsonValue(metaSettingRes?.data?.value) as Record<string, unknown>;
  const ownedProductCircles: CircleSlug[] = active.map(
    (c) => normalizeProductMeta(metaMap[c.id] ?? metaMap[c.slug], c.product_type).community_circle,
  );

  const communityAccess = resolveMemberCommunityAccess({
    member,
    ownedClassSlugs: active.map((c) => c.slug),
    ownedProductCircles,
    isAdmin,
  });

  const sp = searchParams ? await searchParams : {};
  const rawTab = sp?.tab;
  const initialTab =
    rawTab === "community" || rawTab === "classroom" || rawTab === "resources" || rawTab === "about"
      ? rawTab
      : "classroom";

  return (
    <LearnShell memberEmail={email}>
      <MemberHub
        memberName={isAdmin && !member?.name ? "Xinde (Admin)" : member?.name || email}
        memberEmail={email}
        memberProduct={String(member?.product || "")}
        isAdmin={isAdmin}
        access={communityAccess}
        billingState={billingState}
        renewal={renewal}
        vip={vip ?? null}
        activeClasses={activeWithProgress}
        lockedClasses={locked}
        lockedLessonsByClass={lockedLessonsByClass}
        courseResources={courseResources}
        memberHubConfig={site.member_hub}
        globalConfig={site.global}
        stats={{
          memberCount: memberCountRes.count ?? 0,
          classCount: allClasses.length,
        }}
        initialTab={initialTab}
        initialPosts={initialPosts}
        initialComments={initialComments}
        accountMenu={<MemberAccountMenu />}
      />
    </LearnShell>
  );
}
