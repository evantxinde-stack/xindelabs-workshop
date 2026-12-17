import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { isAdminMember, learnMember } from "@/app/learn/access";
import { parseJsonValue } from "@/lib/content";
import { generateAiTutorReply, resolveAiProvider } from "@/lib/ai-provider";
import { XP_RULES, type MemberQuizPassesMap } from "@/lib/gamification";

const QUIZ_CACHE_KEY = "lesson_quiz_cache";
const QUIZ_PASSES_KEY = "member_quiz_passes";

export type QuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

type CachedLessonQuiz = {
  lessonTitle: string;
  questions: QuizQuestion[];
  generatedAt: string;
};

function sanitizeQuestions(raw: unknown): QuizQuestion[] {
  if (!Array.isArray(raw)) return [];
  const valid: QuizQuestion[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const question = String(obj.question || "").trim();
    const options = Array.isArray(obj.options)
      ? obj.options.map((o) => String(o || "").trim()).filter(Boolean)
      : [];
    const correctIndex = Number(obj.correctIndex);
    const explanation = String(obj.explanation || "").trim();
    if (
      question &&
      options.length === 4 &&
      Number.isInteger(correctIndex) &&
      correctIndex >= 0 &&
      correctIndex < 4
    ) {
      valid.push({
        question,
        options,
        correctIndex,
        explanation: explanation || "Bagus! Jawaban ini paling sesuai dengan materi episode ini.",
      });
    }
    if (valid.length >= 3) break;
  }
  return valid;
}

function extractJsonArray(text: string): unknown {
  const cleaned = text
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

function fallbackQuestions(lessonTitle: string, classTitle: string): QuizQuestion[] {
  const topic = lessonTitle || classTitle || "episode ini";
  return [
    {
      question: `Apa langkah paling efektif setelah mempelajari materi "${topic}"?`,
      options: [
        "Langsung mempraktikkan satu contoh kasus nyata dari materi",
        "Menunggu sampai semua kelas selesai baru mencoba",
        "Hanya membaca judul tanpa menjalankan langkahnya",
        "Menghafal teori tanpa menghubungkan ke kebutuhan bisnis",
      ],
      correctIndex: 0,
      explanation: "Praktik langsung pada satu kasus nyata membuat konsep lebih cepat menempel dan menghasilkan output terukur.",
    },
    {
      question: `Saat menemukan kendala teknis di "${topic}", cara tercepat menyelesaikannya di XindeLabs adalah?`,
      options: [
        "Berhenti belajar dan menutup halaman",
        "Tanya AI Mentor kontekstual atau posting di tab Diskusi Materi",
        "Mengulang instalasi dari awal tanpa membaca error",
        "Menebak-nebak tanpa mengecek dokumentasi episode",
      ],
      correctIndex: 1,
      explanation: "AI Mentor membaca konteks episode secara otomatis, dan tab Diskusi Materi langsung terhubung ke Admin & komunitas.",
    },
    {
      question: `Bagaimana cara memaksimalkan prompt / workflow yang dibahas pada "${topic}"?`,
      options: [
        "Copy mentah tanpa menyesuaikan konteks bisnis sendiri",
        "Sesuaikan variabel input, uji hasilnya, lalu iterasi",
        "Gunakan sekali saja tanpa menyimpan template terbaik",
        "Hindari menguji skenario edge-case",
      ],
      correctIndex: 1,
      explanation: "Menyesuaikan konteks bisnis, menguji hasil, dan melakukan iterasi singkat akan meningkatkan akurasi AI secara drastis.",
    },
  ];
}

export async function GET(req: NextRequest) {
  const [{ user }, isAdmin] = await Promise.all([learnMember(), isAdminMember()]);
  if (!user && !isAdmin) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu" }, { status: 401 });
  }
  const lessonId = String(req.nextUrl.searchParams.get("lesson_id") || "").trim();
  if (!lessonId) {
    return NextResponse.json({ error: "lesson_id wajib diisi" }, { status: 400 });
  }
  const email = (user?.email || "admin@xindelabs.web.id").toLowerCase();
  const { data: passesRow } = await admin
    .from("settings")
    .select("value")
    .eq("key", QUIZ_PASSES_KEY)
    .maybeSingle();

  const passesMap = ((parseJsonValue(passesRow?.value) as MemberQuizPassesMap) ||
    {}) as MemberQuizPassesMap;
  const record = passesMap[email]?.[lessonId] ?? null;

  return NextResponse.json({
    passed: Boolean(record),
    bestScore: record?.score ?? 0,
    total: record?.total ?? 3,
    xpReward: XP_RULES.quiz_passed,
  });
}

export async function POST(req: NextRequest) {
  const [{ user }, isAdmin] = await Promise.all([learnMember(), isAdminMember()]);
  if (!user && !isAdmin) {
    return NextResponse.json({ error: "Silakan login terlebih dahulu" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const action = String(body?.action || "generate");
  const lessonId = String(body?.lessonId || "").trim();
  const classTitle = String(body?.classTitle || "").trim();
  const lessonTitle = String(body?.lessonTitle || "").trim();
  const lessonBody = String(body?.lessonBody || "").trim().slice(0, 3200);
  const lessonPrompt = String(body?.lessonPrompt || "").trim().slice(0, 1500);
  const email = (user?.email || "admin@xindelabs.web.id").toLowerCase();

  if (!lessonId) {
    return NextResponse.json({ error: "lessonId wajib diisi" }, { status: 400 });
  }

  const [{ data: cacheRow }, { data: passesRow }] = await Promise.all([
    admin.from("settings").select("value").eq("key", QUIZ_CACHE_KEY).maybeSingle(),
    admin.from("settings").select("value").eq("key", QUIZ_PASSES_KEY).maybeSingle(),
  ]);

  const cacheMap = ((parseJsonValue(cacheRow?.value) as Record<string, CachedLessonQuiz>) ||
    {}) as Record<string, CachedLessonQuiz>;
  const passesMap = ((parseJsonValue(passesRow?.value) as MemberQuizPassesMap) ||
    {}) as MemberQuizPassesMap;

  if (action === "generate") {
    let questions = sanitizeQuestions(cacheMap[lessonId]?.questions);
    let fromCache = questions.length === 3;

    if (!fromCache) {
      const provider = resolveAiProvider();
      if (provider && (lessonBody || lessonPrompt || lessonTitle)) {
        const systemInstruction = [
          "Kamu adalah pembuat kuis interaktif XindeLabs. Tugasmu membuat 3 soal pilihan ganda (4 opsi A-D) berbahasa Indonesia yang seru, praktis, dan 100% relevan dengan materi episode.",
          "WAJIB balas HANYA dengan JSON array valid tanpa teks tambahan di luar JSON, format persis:",
          '[{"question":"...","options":["...","...","...","..."],"correctIndex":0,"explanation":"..."}]',
          "Aturan: setiap soal harus punya 4 opsi singkat dan jelas, correctIndex 0..3 bervariasi, explanation maksimal 2 kalimat yang menjelaskan kenapa jawaban itu benar.",
        ].join("\n");

        const promptText = [
          classTitle ? `Kelas: ${classTitle}` : "",
          lessonTitle ? `Episode: ${lessonTitle}` : "",
          lessonBody ? `Isi Materi:\n${lessonBody}` : "",
          lessonPrompt ? `Prompt/Praktik:\n${lessonPrompt}` : "",
          "Buatkan 3 soal pilihan ganda JSON sekarang.",
        ]
          .filter(Boolean)
          .join("\n\n");

        const aiRes = await generateAiTutorReply({
          provider,
          systemInstruction,
          question: promptText,
          history: [],
        });

        if (aiRes.ok && aiRes.reply) {
          const parsed = extractJsonArray(aiRes.reply);
          const sanitized = sanitizeQuestions(parsed);
          if (sanitized.length === 3) {
            questions = sanitized;
            // Cache per lessonId so subsequent members load instantly & save tokens
            const nextCache = {
              ...cacheMap,
              [lessonId]: {
                lessonTitle,
                questions,
                generatedAt: new Date().toISOString(),
              },
            };
            await admin
              .from("settings")
              .upsert(
                { key: QUIZ_CACHE_KEY, value: JSON.stringify(nextCache) },
                { onConflict: "key" },
              );
          }
        }
      }

      if (questions.length < 3) {
        questions = fallbackQuestions(lessonTitle, classTitle);
      }
    }

    const alreadyPassed = Boolean(passesMap[email]?.[lessonId]);
    return NextResponse.json({
      questions,
      cached: fromCache,
      alreadyPassed,
      xpReward: XP_RULES.quiz_passed,
    });
  }

  if (action === "submit") {
    const answers = Array.isArray(body?.answers) ? body.answers.map(Number) : [];
    const clientQuestions = sanitizeQuestions(body?.questions);
    const cachedQuestions = sanitizeQuestions(cacheMap[lessonId]?.questions);
    const questions = cachedQuestions.length === 3 ? cachedQuestions : clientQuestions;

    if (!questions.length) {
      return NextResponse.json({ error: "Soal kuis tidak ditemukan, silakan muat ulang kuis." }, { status: 400 });
    }

    let score = 0;
    const results = questions.map((q, idx) => {
      const selectedIndex = Number.isInteger(answers[idx]) ? answers[idx] : -1;
      const correct = selectedIndex === q.correctIndex;
      if (correct) score += 1;
      return {
        correct,
        selectedIndex,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      };
    });

    const total = questions.length;
    const passed = score >= Math.ceil(total * 0.66); // >= 2 of 3
    const existing = passesMap[email]?.[lessonId];
    let firstTimePass = false;
    let xpEarned = 0;

    if (passed) {
      firstTimePass = !existing;
      xpEarned = firstTimePass ? XP_RULES.quiz_passed : 0;
      const userMap = { ...(passesMap[email] || {}) };
      userMap[lessonId] = {
        score: Math.max(score, existing?.score ?? 0),
        total,
        passedAt: existing?.passedAt || new Date().toISOString(),
      };
      const nextPasses: MemberQuizPassesMap = {
        ...passesMap,
        [email]: userMap,
      };
      await admin
        .from("settings")
        .upsert(
          { key: QUIZ_PASSES_KEY, value: JSON.stringify(nextPasses) },
          { onConflict: "key" },
        );
    }

    return NextResponse.json({
      score,
      total,
      passed,
      firstTimePass,
      xpEarned,
      results,
    });
  }

  return NextResponse.json({ error: "Action tidak valid" }, { status: 400 });
}
