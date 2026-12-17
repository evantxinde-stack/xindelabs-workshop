import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { admin } from "@/lib/supabase/server";
import { type ClassRow } from "../catalog";
import { billingAccess, isAdminMember, ownsClass } from "../access";
import { renewalWindow } from "@/lib/billing";
import { doneLessonIds, nextLesson, progressPct } from "@/lib/learning";
import {
  computeBadges,
  computeDailyQuests,
  computeLeaderboard,
  computeLearningStreak,
  levelFromXp,
  toWibDateKey,
  type MemberQuizPassesMap,
} from "@/lib/gamification";
import { parseLessonContent } from "@/lib/lesson-content";
import { mergeCommunityCircles, resolveMemberCommunityAccess, type CircleSlug } from "@/lib/community";
import { parseJsonValue } from "@/lib/content";
import {
  collectIncludedClassIds,
  isPackageAccessProduct,
  normalizeProductMeta,
} from "@/lib/product-meta";
import {
  filterNotificationsForMember,
  normalizeNotificationPref,
  normalizeNotifications,
} from "@/lib/notifications";
import {
  normalizePlatformConfig,
  type MemberOnboardingProfile,
} from "@/lib/learning-paths";
import { getSiteConfig } from "@/lib/site-config.server";
import MemberAccountMenu, {
  type MemberCertItem,
  type MemberPurchaseItem,
} from "@/components/MemberAccountMenu";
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
  const email = (userEmail || "admin@xindelabs.web.id").toLowerCase();

  const [
    { data: member },
    { data: classes },
    { data: vip },
    { data: orders },
    { data: certRows },
    memberCountRes,
    site,
    postsRes,
    metaSettingRes,
    notifSettingRes,
    notifPrefsRes,
    circlesSettingRes,
    platformConfigRes,
    onboardingRes,
    lbMembersRes,
    lbProgressRes,
    lbCertsRes,
    lbPostsRes,
    lbCommentsRes,
    quizPassesRes,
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
      ? admin
          .from("orders")
          .select("id,class_id,product,status,amount,paid_at,created_at")
          .eq("email", userEmail)
          .eq("status", "paid")
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    userEmail
      ? admin
          .from("certificates")
          .select("certificate_number,class_id,created_at")
          .eq("email", email)
          .order("created_at", { ascending: false })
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
    admin.from("settings").select("value").eq("key", "member_notifications").maybeSingle(),
    admin.from("settings").select("value").eq("key", "member_notification_prefs").maybeSingle(),
    admin.from("settings").select("value").eq("key", "community_circles").maybeSingle(),
    admin.from("settings").select("value").eq("key", "platform_learning_config").maybeSingle(),
    admin.from("settings").select("value").eq("key", "member_onboarding_profiles").maybeSingle(),
    admin.from("members").select("email,name").limit(300),
    admin.from("lesson_progress").select("email,completed").limit(1000),
    admin.from("certificates").select("email").limit(500),
    admin.from("community_posts").select("author_email,author_name,created_at").limit(500),
    admin.from("community_comments").select("author_email,author_name,created_at").limit(1000),
    admin.from("settings").select("value").eq("key", "member_quiz_passes").maybeSingle(),
  ]);

  const metaMap = (parseJsonValue(metaSettingRes?.data?.value) || {}) as Record<string, unknown>;
  const allClasses = (classes ?? []) as ClassRow[];
  const directOwnedClasses = isAdmin
    ? allClasses
    : allClasses.filter((x) => ownsClass(member, x, orders ?? []));
  const includedIds = isAdmin
    ? new Set<string>()
    : collectIncludedClassIds(directOwnedClasses, metaMap);
  const ownedIds = Array.from(
    new Set([...directOwnedClasses.map((x) => x.id), ...includedIds]),
  );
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
          .select("lesson_id,class_id,completed,completed_at")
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
  const ownedAll = allClasses.filter((x) => ownedIds.includes(x.id));
  // Package/bundle access products unlock included courses & Community Circle,
  // but do not clutter the Classroom grid themselves.
  const active = ownedAll.filter((x) => !isPackageAccessProduct(x, metaMap));
  const locked = allClasses.filter(
    (x) =>
      !ownedIds.includes(x.id) &&
      !isPackageAccessProduct(x, metaMap) &&
      !normalizeProductMeta(metaMap[x.id] ?? metaMap[x.slug], x.product_type).hide_from_catalog,
  );
  const renewal = renewalWindow(member?.paid_until);

  const activeWithProgress = active.map((cls) => {
    const ls = (lessons ?? []).filter((l: any) => l.class_id === cls.id);
    const doneIds = doneLessonIds(progressRows ?? [], cls.id);
    const nextEp = nextLesson(ls, doneIds);
    const nextIdx = nextEp ? ls.findIndex((l: any) => l.id === nextEp.id) : -1;
    return {
      ...cls,
      progress: progressPct(ls, doneIds),
      totalLessons: ls.length,
      doneLessons: doneIds.length,
      nextEpisodeNumber: nextIdx >= 0 ? nextIdx + 1 : Math.max(1, ls.length),
      nextEpisodeTitle: nextEp?.title || ls[0]?.title || "",
    };
  });

  const quizPassesMap = ((parseJsonValue(quizPassesRes?.data?.value) as MemberQuizPassesMap) ||
    {}) as MemberQuizPassesMap;
  const lb = computeLeaderboard({
    members: lbMembersRes.data ?? [],
    progress: lbProgressRes.data ?? [],
    certificates: lbCertsRes.data ?? [],
    posts: lbPostsRes.error ? [] : (lbPostsRes.data ?? []),
    comments: lbCommentsRes.error ? [] : (lbCommentsRes.data ?? []),
    quizPasses: quizPassesMap,
    limit: 10,
  });
  const myLbEntry = lb.byEmail.get(email);
  const myLevel = levelFromXp(myLbEntry?.xp ?? 0);

  const todayWib = toWibDateKey(new Date()) || new Date().toISOString().slice(0, 10);
  const myCompletedRows = (progressRows ?? []).filter((p: any) => p.completed !== false);
  const myQuizPasses = quizPassesMap[email] || {};
  const myQuizPassEntries = Object.values(myQuizPasses);
  const myPostsList = (lbPostsRes.error ? [] : (lbPostsRes.data ?? [])).filter(
    (p: any) => String(p.author_email || "").toLowerCase() === email,
  );
  const myCommentsList = (lbCommentsRes.error ? [] : (lbCommentsRes.data ?? [])).filter(
    (c: any) => String(c.author_email || "").toLowerCase() === email,
  );

  const streakInfo = computeLearningStreak([
    ...myCompletedRows.map((p: any) => p.completed_at),
    ...myQuizPassEntries.map((q) => q.passedAt),
  ]);

  const dailyQuests = computeDailyQuests({
    lessonsCompletedToday: myCompletedRows.filter((p: any) => toWibDateKey(p.completed_at) === todayWib).length,
    quizzesPassedToday: myQuizPassEntries.filter((q) => q.passedAt && toWibDateKey(q.passedAt) === todayWib).length,
    communityActionsToday:
      myPostsList.filter((p: any) => p.created_at && toWibDateKey(p.created_at) === todayWib).length +
      myCommentsList.filter((c: any) => c.created_at && toWibDateKey(c.created_at) === todayWib).length,
  });

  const badges = computeBadges({
    lessonsDone: myCompletedRows.length,
    currentStreak: streakInfo.currentStreak,
    longestStreak: streakInfo.longestStreak,
    quizzesPassed: myQuizPassEntries.length,
    communityCount: myPostsList.length + myCommentsList.length,
    certificatesCount: (certRows ?? []).length,
  });

  const allClassById = new Map(allClasses.map((c) => [c.id, c]));
  const allClassBySlug = new Map(allClasses.map((c) => [c.slug, c]));

  const courseResources: CourseResourceLink[] = [];
  for (const lesson of lessons ?? []) {
    const cls = allClassById.get(lesson.class_id);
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

  const allCircles = mergeCommunityCircles(parseJsonValue(circlesSettingRes?.data?.value));
  const ownedProductCircles: CircleSlug[] = ownedAll.map(
    (c) => normalizeProductMeta(metaMap[c.id] ?? metaMap[c.slug], c.product_type).community_circle,
  );

  const communityAccess = resolveMemberCommunityAccess({
    member,
    ownedClassSlugs: ownedAll.map((c) => c.slug),
    ownedProductCircles,
    allCircles,
    isAdmin,
  });

  const allNotifs = normalizeNotifications(parseJsonValue(notifSettingRes?.data?.value));
  const prefsMap = (parseJsonValue(notifPrefsRes?.data?.value) || {}) as Record<string, unknown>;
  const notifPref = normalizeNotificationPref(prefsMap[email]);
  const { items: memberNotifs, unreadCount } = filterNotificationsForMember(
    allNotifs,
    communityAccess.allowedCircles,
    notifPref,
  );

  const certificates: MemberCertItem[] = (certRows ?? []).map((c: any) => ({
    certificate_number: String(c.certificate_number),
    class_title: allClassById.get(c.class_id)?.title || "Kelas XindeLabs",
    created_at: c.created_at ?? null,
  }));

  const purchases: MemberPurchaseItem[] = (orders ?? []).map((o: any) => ({
    id: String(o.id),
    title:
      allClassById.get(o.class_id)?.title ||
      allClassBySlug.get(o.product)?.title ||
      String(o.product || "Produk XindeLabs"),
    amount: o.amount != null ? Number(o.amount) : null,
    status: String(o.status || "paid"),
    paid_at: o.paid_at ?? null,
    created_at: o.created_at ?? null,
  }));

  const platformConfig = normalizePlatformConfig(parseJsonValue(platformConfigRes?.data?.value));
  const onboardingMap = (parseJsonValue(onboardingRes?.data?.value) || {}) as Record<
    string,
    MemberOnboardingProfile
  >;
  const onboardingProfile = onboardingMap[email] ?? null;

  const memberName = isAdmin && !member?.name ? "Xinde (Admin)" : member?.name || email;

  const sp = searchParams ? await searchParams : {};
  const rawTab = sp?.tab;
  const initialTab =
    rawTab === "community" || rawTab === "classroom" || rawTab === "resources" || rawTab === "about"
      ? rawTab
      : "classroom";

  return (
    <div className="min-h-screen bg-[#04110D] text-white">
      <MemberHub
        memberName={memberName}
        memberEmail={email}
        memberProduct={String(member?.product || "")}
        isAdmin={isAdmin}
        access={communityAccess}
        circles={allCircles}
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
        initialNotifications={memberNotifs}
        initialUnreadCount={unreadCount}
        initialNotifEnabled={notifPref.enabled}
        learningPaths={platformConfig.learning_paths}
        promptVault={platformConfig.prompt_vault}
        initialOnboarding={onboardingProfile}
        myLevel={myLevel}
        leaderboard={lb.top}
        streakInfo={streakInfo}
        dailyQuests={dailyQuests}
        badges={badges}
        accountMenu={
          <MemberAccountMenu
            memberName={memberName}
            memberEmail={email}
            badge={communityAccess.badge}
            isAdmin={isAdmin}
            certificates={certificates}
            purchases={purchases}
            initialNotifEnabled={notifPref.enabled}
          />
        }
      />
    </div>
  );
}
