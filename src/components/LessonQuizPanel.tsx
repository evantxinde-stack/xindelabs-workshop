"use client";

import { useEffect, useState } from "react";
import { playGameSound } from "./CelebrationOverlay";

type QuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

const OPTION_LETTERS = ["A", "B", "C", "D"];

export function LessonQuizPanel({
  lessonId,
  classTitle,
  lessonTitle,
  lessonBody,
  lessonPrompt,
  muted,
  onPassed,
}: {
  lessonId: string;
  classTitle: string;
  lessonTitle: string;
  lessonBody: string;
  lessonPrompt: string;
  muted: boolean;
  onPassed: (payload: { score: number; total: number; xpEarned: number; firstTimePass: boolean }) => void;
}) {
  const [alreadyPassed, setAlreadyPassed] = useState(false);
  const [bestScore, setBestScore] = useState(0);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Interactive step state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [finalResult, setFinalResult] = useState<{
    score: number;
    total: number;
    passed: boolean;
    xpEarned: number;
    firstTimePass: boolean;
  } | null>(null);

  // Reset & check pass status when switching episodes
  useEffect(() => {
    setQuestions([]);
    setCurrentIdx(0);
    setAnswers([]);
    setRevealed(false);
    setFinalResult(null);
    setError("");
    setAlreadyPassed(false);
    setBestScore(0);

    if (!lessonId) return;
    let cancelled = false;
    fetch(`/api/member/lesson-quiz?lesson_id=${encodeURIComponent(lessonId)}`, {
      credentials: "same-origin",
    })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        setAlreadyPassed(Boolean(json.passed));
        setBestScore(Number(json.bestScore || 0));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [lessonId]);

  async function startQuiz() {
    setLoading(true);
    setError("");
    setFinalResult(null);
    try {
      const res = await fetch("/api/member/lesson-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          lessonId,
          classTitle,
          lessonTitle,
          lessonBody,
          lessonPrompt,
        }),
      });
      const json = await res.json();
      if (!res.ok || !Array.isArray(json.questions) || !json.questions.length) {
        setError(json.error || "Gagal menyiapkan kuis cepat.");
      } else {
        setQuestions(json.questions);
        setAnswers(new Array(json.questions.length).fill(null));
        setCurrentIdx(0);
        setRevealed(false);
      }
    } catch {
      setError("Koneksi terputus saat memuat kuis.");
    } finally {
      setLoading(false);
    }
  }

  function pickOption(optIdx: number) {
    if (revealed || !questions[currentIdx]) return;
    const nextAnswers = [...answers];
    nextAnswers[currentIdx] = optIdx;
    setAnswers(nextAnswers);
    setRevealed(true);
    const isCorrect = optIdx === questions[currentIdx].correctIndex;
    playGameSound(isCorrect ? "correct" : "wrong", muted);
  }

  async function handleNextOrFinish() {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setRevealed(false);
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/member/lesson-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "submit",
          lessonId,
          answers: answers.map((a) => (a === null ? -1 : a)),
          questions,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Gagal menyimpan hasil kuis.");
        return;
      }
      setFinalResult({
        score: json.score,
        total: json.total,
        passed: json.passed,
        xpEarned: json.xpEarned || 0,
        firstTimePass: Boolean(json.firstTimePass),
      });
      if (json.passed) {
        setAlreadyPassed(true);
        setBestScore((prev) => Math.max(prev, json.score));
        onPassed({
          score: json.score,
          total: json.total,
          xpEarned: json.xpEarned || 0,
          firstTimePass: Boolean(json.firstTimePass),
        });
      }
    } catch {
      setError("Gagal terhubung ke server saat menilai kuis.");
    } finally {
      setSubmitting(false);
    }
  }

  const currentQ = questions[currentIdx];
  const chosenIdx = answers[currentIdx];

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
            // kuis cepat interaktif · opsional +15 xp
          </p>
          <p className="mt-1 text-xs text-white/60">
            Uji pemahamanmu dari episode <strong className="text-white">{lessonTitle}</strong> dalam 3 soal singkat. Lulus minimal 2/3 benar untuk klaim <span className="font-mono text-[#00FF88]">+15 XP</span>.
          </p>
        </div>
        {alreadyPassed ? (
          <span className="rounded-full border border-[#00FF88]/40 bg-[#00FF88]/15 px-3 py-1 font-mono text-[11px] font-bold text-[#00FF88]">
            ✓ Lulus ({bestScore}/3)
          </span>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-400/40 bg-rose-950/30 p-3 text-xs text-rose-200">
          {error}
        </div>
      ) : null}

      {/* Initial CTA state */}
      {questions.length === 0 ? (
        <div className="rounded-2xl border border-[#163020] bg-[#07130D] p-5 text-center">
          <p className="text-3xl">🎮</p>
          <h4 className="mt-2 text-base font-bold text-white">
            {alreadyPassed ? "Mau latihan ulang kuis episode ini?" : "Siap uji pemahaman episode ini?"}
          </h4>
          <p className="mx-auto mt-1 max-w-md text-xs text-white/55">
            3 soal pilihan ganda yang dibuat otomatis dari materi &amp; prompt episode ini. Dapatkan penjelasan instan di setiap jawaban!
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={startQuiz}
            className="mt-4 rounded-xl bg-[#00FF88] px-5 py-2.5 text-xs font-bold text-[#050A07] transition hover:bg-[#5cffb3] disabled:opacity-50"
          >
            {loading ? "Menyiapkan 3 Soal AI..." : alreadyPassed ? "Main Ulang Kuis" : "Mulai Kuis Cepat (+15 XP) →"}
          </button>
        </div>
      ) : finalResult ? (
        /* Final Score Card */
        <div
          className={`rounded-2xl border p-6 text-center ${
            finalResult.passed
              ? "border-[#00FF88]/45 bg-[#0A2016]"
              : "border-amber-400/40 bg-[#1B1609]"
          }`}
        >
          <p className="text-4xl">{finalResult.passed ? "🎉" : "💪"}</p>
          <p className="mt-2 font-mono text-xs uppercase tracking-[0.2em] text-[#00FF88]">
            Skor Kamu: {finalResult.score} / {finalResult.total}
          </p>
          <h4 className="mt-1 text-xl font-black text-white">
            {finalResult.score === finalResult.total
              ? "Sempurna! Kamu Menguasai Episode Ini!"
              : finalResult.passed
                ? "Keren! Kamu Lulus Kuis Cepat!"
                : "Hampir! Coba ulangi biar dapat +15 XP"}
          </h4>
          {finalResult.firstTimePass && finalResult.xpEarned > 0 ? (
            <span className="mt-3 inline-block rounded-full border border-[#00FF88]/40 bg-[#00FF88]/15 px-3.5 py-1 font-mono text-xs font-bold text-[#00FF88]">
              ⚡ +{finalResult.xpEarned} Bonus XP ditambahkan!
            </span>
          ) : finalResult.passed ? (
            <p className="mt-2 text-xs text-white/60">
              Bonus XP episode ini sudah pernah diklaim sebelumnya. Lanjut ke episode berikutnya untuk XP baru!
            </p>
          ) : null}

          <div className="mt-5 flex justify-center gap-2.5">
            <button
              type="button"
              onClick={startQuiz}
              className="rounded-xl border border-white/15 bg-black/30 px-4 py-2 text-xs font-semibold text-white hover:border-[#00FF88]/50 hover:text-[#00FF88]"
            >
              ↻ Coba Lagi
            </button>
          </div>
        </div>
      ) : currentQ ? (
        /* Active Question Card */
        <div className="rounded-2xl border border-[#163020] bg-[#07130D] p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold text-[#00FF88]">
              SOAL {currentIdx + 1} / {questions.length}
            </span>
            <div className="flex gap-1.5">
              {questions.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 w-8 rounded-full transition ${
                    i < currentIdx
                      ? "bg-[#00FF88]"
                      : i === currentIdx
                        ? "bg-[#00FF88]/70"
                        : "bg-white/15"
                  }`}
                />
              ))}
            </div>
          </div>

          <h4 className="mt-4 text-base font-bold leading-snug text-white">
            {currentQ.question}
          </h4>

          <div className="mt-4 space-y-2.5">
            {currentQ.options.map((opt, optIdx) => {
              const isSelected = chosenIdx === optIdx;
              const isCorrectOption = optIdx === currentQ.correctIndex;
              let cardStyle =
                "border-white/12 bg-black/25 text-white/85 hover:border-[#00FF88]/50 hover:bg-[#00FF88]/5";
              if (revealed) {
                if (isCorrectOption) {
                  cardStyle = "border-[#00FF88] bg-[#00FF88]/15 text-white font-semibold";
                } else if (isSelected && !isCorrectOption) {
                  cardStyle = "border-rose-400/70 bg-rose-500/15 text-rose-100";
                } else {
                  cardStyle = "border-white/5 bg-black/15 text-white/40";
                }
              }

              return (
                <button
                  key={optIdx}
                  type="button"
                  disabled={revealed}
                  onClick={() => pickOption(optIdx)}
                  className={`flex w-full items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-sm transition ${cardStyle}`}
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-current/30 font-mono text-[11px] font-bold">
                    {OPTION_LETTERS[optIdx] || optIdx + 1}
                  </span>
                  <span className="flex-1">{opt}</span>
                  {revealed && isCorrectOption ? (
                    <span className="font-mono text-xs text-[#00FF88]">✓</span>
                  ) : revealed && isSelected ? (
                    <span className="font-mono text-xs text-rose-400">✕</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          {revealed ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#163020] bg-[#0B1F16] p-3.5">
              <div className="flex-1 text-xs leading-relaxed text-white/85">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#00FF88]">
                  {chosenIdx === currentQ.correctIndex ? "✓ Tepat! " : "💡 Penjelasan: "}
                </span>
                {currentQ.explanation}
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={handleNextOrFinish}
                className="shrink-0 rounded-xl bg-[#00FF88] px-4 py-2 text-xs font-bold text-[#050A07] hover:bg-[#5cffb3] disabled:opacity-50"
              >
                {submitting
                  ? "Menilai..."
                  : currentIdx + 1 < questions.length
                    ? "Soal Berikutnya →"
                    : "Lihat Skor Akhir →"}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
