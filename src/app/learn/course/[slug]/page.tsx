import { redirect } from "next/navigation";
import { admin } from "@/lib/supabase/server";
import { LearnShell, BackToClasses } from "../../catalog";
import LockedDetail from "../../locked-detail";
import { billingAccess, isAdminMember, isFreeClass, learnMember, ownsClass } from "../../access";
import { doneLessonIds } from "@/lib/learning";
import { parseJsonValue } from "@/lib/content";
import { collectIncludedClassIds } from "@/lib/product-meta";
import {
  computeLearningStreak,
  XP_RULES,
  type MemberQuizPassesMap,
} from "@/lib/gamification";
import CoursePlayer from "./player";

export const dynamic = "force-dynamic";

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, member } = await learnMember();
  if (!user) redirect("/learn/login");
  const { data: cls } = await admin.from("classes").select("*").eq("slug", slug).maybeSingle();
  if (!cls) return <LearnShell><h1>Kelas tidak ditemukan</h1></LearnShell>;

  const [{ data: lessons }, { data: orders }, { data: allClasses }, { data: metaSetting }] = await Promise.all([
    admin.from("lessons").select("*").eq("class_id", cls.id).order("sort_order"),
    admin.from("orders").select("class_id,product,status").eq("email", user.email ?? ""),
    admin.from("classes").select("id,slug,product_type,price").eq("is_published", true),
    admin.from("settings").select("value").eq("key", "product_catalog_meta").maybeSingle(),
  ]);

  const metaMap = (parseJsonValue(metaSetting?.value) || {}) as Record<string, unknown>;
  const directOwned = (allClasses ?? []).filter((c: any) => ownsClass(member, c, orders ?? []));
  const includedIds = collectIncludedClassIds(directOwned, metaMap);
  const ownsDirectlyOrBundled = ownsClass(member, cls, orders ?? []) || includedIds.has(cls.id);
  const allowed =
    (billingAccess(member) !== "none" && ownsDirectlyOrBundled) ||
    isFreeClass(cls) ||
    (await isAdminMember());
  if (!allowed) return <LearnShell><LockedDetail cls={cls} lessons={lessons ?? []} /></LearnShell>;

  const email = user.email!.toLowerCase();
  const lessonRows = lessons ?? [];

  const [
    { data: progress },
    { data: allMyProgress },
    { data: certificate },
    { data: allMyCerts },
    { data: allMyPosts },
    { data: quizPassesRow },
  ] = await Promise.all([
    admin.from("lesson_progress").select("lesson_id,class_id,completed").eq("email", email).eq("class_id", cls.id),
    admin.from("lesson_progress").select("completed,completed_at").eq("email", email).eq("completed", true),
    admin.from("certificates").select("certificate_number").eq("email", email).eq("class_id", cls.id).maybeSingle(),
    admin.from("certificates").select("id").eq("email", email),
    admin.from("community_posts").select("id").eq("author_email", email),
    admin.from("settings").select("value").eq("key", "member_quiz_passes").maybeSingle(),
  ]);

  const quizPassesMap = ((parseJsonValue(quizPassesRow?.value) as MemberQuizPassesMap) ||
    {}) as MemberQuizPassesMap;
  const myQuizPasses = quizPassesMap[email] || {};
  const quizPassDates = Object.values(myQuizPasses).map((q) => q.passedAt);

  const initialXp =
    (allMyProgress?.length ?? 0) * XP_RULES.lesson_completed +
    (allMyCerts?.length ?? 0) * XP_RULES.certificate_claimed +
    (allMyPosts?.length ?? 0) * XP_RULES.community_post +
    Object.keys(myQuizPasses).length * XP_RULES.quiz_passed;

  const streakInfo = computeLearningStreak([
    ...(allMyProgress ?? []).map((p: any) => p.completed_at),
    ...quizPassDates,
  ]);

  return (
    <LearnShell>
      <div className="mb-6">
        <BackToClasses />
      </div>
      <h1 className="text-4xl font-bold">{cls.title}</h1>
      <CoursePlayer
        cls={cls}
        lessons={lessonRows}
        initialDone={doneLessonIds(progress ?? [], cls.id)}
        existingCertificate={certificate?.certificate_number ?? ""}
        initialXp={initialXp}
        initialStreak={streakInfo.currentStreak}
      />
    </LearnShell>
  );
}
