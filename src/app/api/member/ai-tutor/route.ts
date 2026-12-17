import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { isAdminMember, learnMember, ownsClass } from "@/app/learn/access";
import {
  mergeCommunityCircles,
  resolveMemberCommunityAccess,
  type CircleSlug,
} from "@/lib/community";
import { parseJsonValue } from "@/lib/content";
import { normalizeProductMeta } from "@/lib/product-meta";
import {
  aiTutorDailyLimit,
  levelFromXp,
  XP_RULES,
  type MemberQuizPassesMap,
} from "@/lib/gamification";
import { generateAiTutorReply, resolveAiProvider } from "@/lib/ai-provider";

const USAGE_KEY = "ai_tutor_daily_usage";

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function POST(req: NextRequest) {
  const [{ user, member }, isAdmin] = await Promise.all([learnMember(), isAdminMember()]);
  if (!user && !isAdmin) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const question = String(body?.question || "").trim();
  const classTitle = String(body?.classTitle || "").trim();
  const lessonTitle = String(body?.lessonTitle || "").trim();
  const lessonBody = String(body?.lessonBody || "").trim().slice(0, 3500);
  const lessonPrompt = String(body?.lessonPrompt || "").trim().slice(0, 2000);
  const history: { role: "user" | "assistant"; text: string }[] = Array.isArray(body?.history)
    ? body.history
        .slice(-6)
        .map((m: any) => ({
          role: m?.role === "assistant" ? ("assistant" as const) : ("user" as const),
          text: String(m?.text || "").slice(0, 1000),
        }))
        .filter((m: any) => m.text)
    : [];

  if (!question) {
    return NextResponse.json({ error: "Pertanyaan tidak boleh kosong" }, { status: 400 });
  }

  const email = (user?.email || "admin@xindelabs.web.id").toLowerCase();

  const [
    { data: classes },
    { data: orders },
    { data: metaSetting },
    { data: circlesSetting },
    { data: usageRow },
    { data: myProgress },
    { data: myCerts },
    { data: myPosts },
    { data: quizPassesRow },
  ] = await Promise.all([
    admin.from("classes").select("id,slug,product_type").eq("is_published", true),
    user?.email
      ? admin.from("orders").select("class_id,product,status").eq("email", user.email).eq("status", "paid")
      : Promise.resolve({ data: [] }),
    admin.from("settings").select("value").eq("key", "product_catalog_meta").maybeSingle(),
    admin.from("settings").select("value").eq("key", "community_circles").maybeSingle(),
    admin.from("settings").select("value").eq("key", USAGE_KEY).maybeSingle(),
    admin.from("lesson_progress").select("completed").eq("email", email).eq("completed", true),
    admin.from("certificates").select("id").eq("email", email),
    admin.from("community_posts").select("id").eq("author_email", email),
    admin.from("settings").select("value").eq("key", "member_quiz_passes").maybeSingle(),
  ]);

  const quizPassesMap = ((parseJsonValue(quizPassesRow?.value) as MemberQuizPassesMap) ||
    {}) as MemberQuizPassesMap;
  const myQuizCount = Object.keys(quizPassesMap[email] || {}).length;
  const myXp =
    (myProgress?.length ?? 0) * XP_RULES.lesson_completed +
    (myCerts?.length ?? 0) * XP_RULES.certificate_claimed +
    (myPosts?.length ?? 0) * XP_RULES.community_post +
    myQuizCount * XP_RULES.quiz_passed;
  const myLevel = levelFromXp(myXp);

  const allCircles = mergeCommunityCircles(parseJsonValue(circlesSetting?.value));
  const ownedClasses = (classes ?? []).filter((c: any) => ownsClass(member, c, orders ?? []));
  const metaMap = (parseJsonValue(metaSetting?.value) || {}) as Record<string, unknown>;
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

  const dailyLimit = aiTutorDailyLimit(access.role, isAdmin, myLevel.level);
  const today = todayKey();
  const usageMap = ((parseJsonValue(usageRow?.value) as Record<string, { date: string; count: number }>) ||
    {}) as Record<string, { date: string; count: number }>;
  const prev = usageMap[email];
  const usedToday = prev && prev.date === today ? Number(prev.count || 0) : 0;

  if (dailyLimit !== null && usedToday >= dailyLimit) {
    return NextResponse.json(
      {
        error: `Kuota AI Mentor harian kamu (${dailyLimit}x/hari) sudah habis. Upgrade ke Inner Circle untuk akses Unlimited!`,
        quotaExceeded: true,
        usedToday,
        dailyLimit,
        remaining: 0,
      },
      { status: 429 },
    );
  }

  const provider = resolveAiProvider();
  if (!provider) {
    return NextResponse.json(
      {
        reply:
          "🤖 AI Mentor sedang dalam mode preview. Pasang salah satu API key di Vercel Environment Variables (`OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GROQ_API_KEY`, `DEEPSEEK_API_KEY`, `GEMINI_API_KEY`, atau `AI_TUTOR_BASE_URL` + `AI_TUTOR_API_KEY`) untuk mengaktifkan AI Mentor 24/7!",
        usedToday,
        dailyLimit,
        remaining: dailyLimit === null ? null : Math.max(0, dailyLimit - usedToday),
        notConfigured: true,
      },
      { status: 200 },
    );
  }

  const systemInstruction = [
    "Kamu adalah XindeLabs AI Mentor — mentor praktisi AI Agent, otomasi bisnis, dan digital selling berbahasa Indonesia (santai, taktis, langsung ke praktik, jelas step-by-step).",
    classTitle ? `Kelas yang sedang dipelajari member: "${classTitle}".` : "",
    lessonTitle ? `Episode/Bab saat ini: "${lessonTitle}".` : "",
    lessonBody ? `Ringkasan materi bab:\n${lessonBody}` : "",
    lessonPrompt ? `Prompt utama bab:\n${lessonPrompt}` : "",
    "Aturan jawaban: Fokus pada konteks bab di atas, berikan contoh konkret yang bisa langsung dipakai di bisnis/project member, gunakan bullet/kode singkat bila perlu, dan jangan bertele-tele.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const result = await generateAiTutorReply({
    provider,
    systemInstruction,
    history,
    question,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 502 });
  }

  const nextCount = usedToday + 1;
  usageMap[email] = { date: today, count: nextCount };
  await admin
    .from("settings")
    .upsert({ key: USAGE_KEY, value: JSON.stringify(usageMap) }, { onConflict: "key" });

  return NextResponse.json({
    reply: result.reply,
    provider: provider.provider,
    model: provider.model,
    usedToday: nextCount,
    dailyLimit,
    remaining: dailyLimit === null ? null : Math.max(0, dailyLimit - nextCount),
  });
}
