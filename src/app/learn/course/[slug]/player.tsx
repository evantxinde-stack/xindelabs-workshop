"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { progressPct, nextLesson } from "@/lib/learning";
import { parseLessonContent, renderLessonBodyHtml } from "@/lib/lesson-content";
import { badgeStyle } from "@/lib/community";
import { levelFromXp, XP_RULES } from "@/lib/gamification";
import { MarkdownMessage } from "@/components/MarkdownMessage";
import {
  CelebrationOverlay,
  type CelebrationEvent,
} from "@/components/CelebrationOverlay";
import { LessonQuizPanel } from "@/components/LessonQuizPanel";

type QaRow = {
  id: string;
  class_id: string;
  lesson_id: string;
  parent_id: string | null;
  author_email: string;
  author_name: string;
  author_badge: string;
  is_admin: boolean;
  body: string;
  is_resolved: boolean;
  created_at: string;
};

type AiMessage = {
  role: "user" | "assistant";
  text: string;
};

function formatQaDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

const AI_QUICK_PROMPTS = [
  "Jelaskan inti bab ini dengan bahasa paling simpel",
  "Bagaimana cara menerapkan bab ini untuk bisnis UMKM saya?",
  "Buatkan checklist langkah praktik dari bab ini",
];

export default function CoursePlayer({
  cls,
  lessons,
  initialDone = [],
  existingCertificate = "",
  initialXp = 0,
  initialStreak = 0,
}: {
  cls: any;
  lessons: any[];
  initialDone?: string[];
  existingCertificate?: string;
  initialXp?: number;
  initialStreak?: number;
}) {
  const [selected, setSelected] = useState(() => nextLesson(lessons, initialDone) || lessons[0]);
  const [done, setDone] = useState<string[]>(initialDone);
  const [certificate, setCertificate] = useState(existingCertificate);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Netflix Theater & Gamification state
  const [cinemaMode, setCinemaMode] = useState(false);
  const [bottomTab, setBottomTab] = useState<"materi" | "quiz" | "ai" | "qa">("materi");
  const [liveXp, setLiveXp] = useState<number>(initialXp);
  const [liveStreak, setLiveStreak] = useState<number>(initialStreak);
  const [soundMuted, setSoundMuted] = useState<boolean>(false);
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);
  const [practiceChecks, setPracticeChecks] = useState<Record<string, boolean>>({});

  // Contextual AI Mentor state
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);
  const [aiDraft, setAiDraft] = useState("");
  const [aiSending, setAiSending] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiQuotaExceeded, setAiQuotaExceeded] = useState(false);
  const [aiRemaining, setAiRemaining] = useState<number | null>(null);
  const [aiLimit, setAiLimit] = useState<number | null>(null);
  const [copiedAiIdx, setCopiedAiIdx] = useState<number | null>(null);

  // Per-lesson Q&A state
  const [qaRows, setQaRows] = useState<QaRow[]>([]);
  const [qaLoading, setQaLoading] = useState(false);
  const [qaSetupRequired, setQaSetupRequired] = useState(false);
  const [qaDraft, setQaDraft] = useState("");
  const [qaSending, setQaSending] = useState(false);
  const [qaError, setQaError] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  useEffect(() => {
    setAiMessages([]);
    setAiError("");
    if (!selected?.id) {
      setQaRows([]);
      return;
    }
    let cancelled = false;
    setQaLoading(true);
    setQaError("");
    fetch(`/api/member/lesson-qa?lesson_id=${encodeURIComponent(selected.id)}`, {
      credentials: "same-origin",
    })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        setQaRows(Array.isArray(json.data) ? json.data : []);
        setQaSetupRequired(Boolean(json.setupRequired));
      })
      .catch(() => {
        if (!cancelled) setQaError("Gagal memuat diskusi materi.");
      })
      .finally(() => {
        if (!cancelled) setQaLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected?.id]);

  // Load persisted mute preference & per-lesson Misi Praktik checklist
  useEffect(() => {
    try {
      const m = localStorage.getItem("xinde_sound_muted");
      if (m === "1") setSoundMuted(true);
    } catch {}
  }, []);

  useEffect(() => {
    if (!selected?.id) return;
    try {
      const raw = localStorage.getItem(`xinde_practice_${selected.id}`);
      setPracticeChecks(raw ? JSON.parse(raw) : {});
    } catch {
      setPracticeChecks({});
    }
  }, [selected?.id]);

  function toggleSoundMute() {
    setSoundMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("xinde_sound_muted", next ? "1" : "0");
      } catch {}
      return next;
    });
  }

  function togglePracticeStep(stepKey: string) {
    if (!selected?.id) return;
    setPracticeChecks((prev) => {
      const next = { ...prev, [stepKey]: !prev[stepKey] };
      try {
        localStorage.setItem(`xinde_practice_${selected.id}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  }

  function triggerXpCelebration(
    xpEarned: number,
    title: string,
    subtitle: string,
    courseCleared = false,
  ) {
    const before = levelFromXp(liveXp);
    const updatedXp = liveXp + xpEarned;
    const after = levelFromXp(updatedXp);
    setLiveXp(updatedXp);
    const leveledUp = after.level > before.level;
    setCelebration({
      id: Date.now(),
      xpEarned,
      title,
      subtitle,
      levelUp: leveledUp
        ? { fromLevel: before.level, toLevel: after.level, title: after.title }
        : null,
      courseCleared,
    });
  }

  async function complete() {
    if (!selected) return;
    const wasAlreadyDone = done.includes(selected.id);
    const response = await fetch("/api/member/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lesson_id: selected.id, class_id: cls.id, completed: true }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      setError(body.error || "Gagal simpan progress");
      return;
    }
    setError("");
    const next = wasAlreadyDone ? done : [...done, selected.id];
    setDone(next);
    if (!wasAlreadyDone) {
      if (liveStreak === 0) setLiveStreak(1);
      const justClearedCourse = lessons.length > 0 && next.length >= lessons.length;
      triggerXpCelebration(
        XP_RULES.lesson_completed,
        "Episode Selesai!",
        `+${XP_RULES.lesson_completed} XP · ${next.length}/${lessons.length} episode tuntas`,
        justClearedCourse,
      );
    }
    const following = nextLesson(lessons, next);
    if (following) setSelected(following);
  }

  async function claimCertificate() {
    const response = await fetch("/api/member/certificate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ class_id: cls.id }),
    });
    const body = await response.json();
    const certNum = body.data?.certificate_number;
    setCertificate(certNum || body.error || "Gagal klaim sertifikat");
    if (certNum && !certificate) {
      triggerXpCelebration(
        XP_RULES.certificate_claimed,
        "Sertifikat Diklaim!",
        `+${XP_RULES.certificate_claimed} XP · ${certNum}`,
        false,
      );
    }
  }

  async function askAiMentor(promptText?: string) {
    const qText = (promptText ?? aiDraft).trim();
    if (!qText || !selected) return;
    setAiSending(true);
    setAiError("");
    setAiQuotaExceeded(false);
    const nextHistory: AiMessage[] = [...aiMessages, { role: "user", text: qText }];
    setAiMessages(nextHistory);
    if (!promptText) setAiDraft("");

    try {
      const res = await fetch("/api/member/ai-tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: qText,
          classTitle: cls.title,
          lessonTitle: selected.title,
          lessonBody: parsed.body,
          lessonPrompt: selected.prompt || "",
          history: aiMessages.slice(-6),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (typeof json.dailyLimit === "number" || json.dailyLimit === null) {
        setAiLimit(json.dailyLimit);
      }
      if (typeof json.remaining === "number" || json.remaining === null) {
        setAiRemaining(json.remaining);
      }
      if (!res.ok) {
        setAiError(json.error || "AI Mentor gagal merespons");
        if (json.quotaExceeded) setAiQuotaExceeded(true);
      } else if (json.reply) {
        setAiMessages((prev) => [...prev, { role: "assistant", text: json.reply }]);
      }
    } catch {
      setAiError("Koneksi terputus saat menghubungi AI Mentor.");
    } finally {
      setAiSending(false);
    }
  }

  async function submitQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!selected?.id || !qaDraft.trim()) return;
    setQaSending(true);
    setQaError("");
    try {
      const res = await fetch("/api/member/lesson-qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: cls.id,
          lesson_id: selected.id,
          body: qaDraft.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setQaError(json.error || "Gagal mengirim pertanyaan");
      } else if (json.data) {
        setQaRows((prev) => [...prev, json.data]);
        setQaDraft("");
      }
    } finally {
      setQaSending(false);
    }
  }

  async function submitReply(parentId: string) {
    const text = (replyDrafts[parentId] || "").trim();
    if (!selected?.id || !text) return;
    setReplyingId(parentId);
    setQaError("");
    try {
      const res = await fetch("/api/member/lesson-qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_id: cls.id,
          lesson_id: selected.id,
          parent_id: parentId,
          body: text,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setQaError(json.error || "Gagal mengirim balasan");
      } else if (json.data) {
        setQaRows((prev) => [...prev, json.data]);
        setReplyDrafts((prev) => ({ ...prev, [parentId]: "" }));
      }
    } finally {
      setReplyingId(null);
    }
  }

  const pct = progressPct(lessons, done);
  const currentIdx = selected ? lessons.findIndex((l) => l.id === selected.id) : -1;
  const nextEp = currentIdx >= 0 && currentIdx + 1 < lessons.length ? lessons[currentIdx + 1] : null;
  const parsed = selected
    ? parseLessonContent(selected.content_html || selected.content, selected.pdf_url)
    : { body: "", links: [] };
  const bodyHtml = renderLessonBodyHtml(parsed.body);
  const qaCount = qaRows.filter((r) => !r.parent_id).length;
  const levelInfo = levelFromXp(liveXp);
  const practiceItems = [
    { key: "watch", label: "Tonton video / pahami konsep inti episode ini" },
    ...(selected?.prompt
      ? [{ key: "prompt", label: "Salin & praktikkan prompt episode ini ke AI" }]
      : []),
    { key: "quiz", label: "Uji pemahaman di tab 🎮 Kuis Cepat (+15 XP)" },
    { key: "complete", label: "Klik Tandai Selesai untuk klaim +20 XP" },
  ];
  const practiceDoneCount = practiceItems.filter((it) =>
    it.key === "complete" ? Boolean(selected && done.includes(selected.id)) : Boolean(practiceChecks[it.key]),
  ).length;

  return (
    <div className="mt-6 space-y-6">
      <CelebrationOverlay
        event={celebration}
        muted={soundMuted}
        onDismiss={() => setCelebration(null)}
        onClaimCertificate={pct === 100 && !certificate ? claimCertificate : undefined}
      />

      {/* Top Cinema Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#163020] bg-[#0A140E] px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-[#00FF88]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#00FF88]">
            EP {String(Math.max(1, currentIdx + 1)).padStart(2, "0")} / {String(lessons.length).padStart(2, "0")}
          </span>
          <div className="hidden items-center gap-2 sm:flex">
            <div className="h-1.5 w-32 rounded-full bg-white/10">
              <div className="h-1.5 rounded-full bg-[#00FF88] transition-all" style={{ width: `${pct}%` }} />
            </div>
            <span className="font-mono text-[11px] text-white/55">
              {pct}% · {done.length}/{lessons.length} episode
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#00FF88]">
            ⚡ Lv.{levelInfo.level} · {levelInfo.xp} XP
          </span>
          {liveStreak > 0 ? (
            <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-300">
              🔥 {liveStreak} Hari
            </span>
          ) : null}
          <button
            type="button"
            onClick={toggleSoundMute}
            title={soundMuted ? "Aktifkan efek suara XP" : "Matikan efek suara XP"}
            className="rounded-xl border border-white/15 px-2.5 py-1.5 font-mono text-[11px] text-white/70 transition hover:border-[#00FF88]/50 hover:text-white"
          >
            {soundMuted ? "🔇" : "🔊"}
          </button>
          <button
            type="button"
            onClick={() => setCinemaMode((v) => !v)}
            className={`rounded-xl border px-3 py-1.5 font-mono text-[11px] transition ${
              cinemaMode
                ? "border-[#00FF88] bg-[#00FF88]/15 text-[#00FF88]"
                : "border-white/15 text-white/65 hover:border-[#00FF88]/50 hover:text-white"
            }`}
          >
            {cinemaMode ? "◧ Tampilkan Episode" : "⛶ Cinema Mode"}
          </button>
        </div>
      </div>

      {/* Main Theater Grid */}
      <div className={cinemaMode ? "space-y-6" : "grid gap-6 lg:grid-cols-[1fr_310px]"}>
        {/* LEFT / MAIN: Video Stage + Binge Controls + 3-Tab Drawer */}
        <section className="min-w-0 space-y-5">
          {selected ? (
            <>
              {/* Video Cinema Stage */}
              {selected.youtube_id ? (
                <div className="relative overflow-hidden rounded-3xl border border-[#00FF88]/25 bg-black shadow-[0_0_60px_-20px_rgba(0,255,136,0.35)]">
                  <div className="aspect-video">
                    <iframe
                      className="h-full w-full"
                      src={`https://www.youtube.com/embed/${encodeURIComponent(selected.youtube_id)}?rel=0`}
                      title={selected.title}
                      allowFullScreen
                    />
                  </div>
                </div>
              ) : null}

              {/* Episode Title & Binge-Watch Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#163020] bg-[#0A140E] p-4 sm:p-5">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                    Episode {String(Math.max(1, currentIdx + 1)).padStart(2, "0")}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">{selected.title}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={complete}
                    className="rounded-xl bg-[#00FF88] px-4 py-2.5 text-sm font-bold text-[#050A07] transition hover:bg-[#5cffb3]"
                  >
                    {done.includes(selected.id)
                      ? "Selesai ✓"
                      : nextEp
                        ? "Tandai Selesai & Episode Berikutnya →"
                        : "Tandai Selesai"}
                  </button>
                  {nextEp ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(nextEp);
                        setCopied(false);
                      }}
                      className="rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-white/75 transition hover:border-[#00FF88]/50 hover:text-[#00FF88]"
                    >
                      Skip ke EP {String(currentIdx + 2).padStart(2, "0")} →
                    </button>
                  ) : null}
                  {pct === 100 && !certificate ? (
                    <button
                      type="button"
                      onClick={claimCertificate}
                      className="rounded-xl border border-[#00FF88]/50 bg-[#00FF88]/10 px-4 py-2.5 text-sm font-semibold text-[#00FF88] hover:bg-[#00FF88] hover:text-[#050A07]"
                    >
                      Klaim Sertifikat
                    </button>
                  ) : null}
                </div>
              </div>

              {error ? <p className="text-sm text-[#ff6b6b]">{error}</p> : null}

              {certificate ? (
                <div className="rounded-2xl border border-[#00FF88]/40 bg-[#0B1F16] p-5">
                  <p className="font-mono text-xs uppercase text-[#00FF88]">🏅 Sertifikat Kelulusan</p>
                  <h3 className="mt-1.5 text-xl font-bold">{certificate}</h3>
                  <p className="mt-1 text-sm text-white/50">{cls.title}</p>
                  <a
                    href={`/certificate/${certificate}`}
                    target="_blank"
                    className="mt-3 inline-block text-sm font-semibold text-[#00FF88] hover:underline"
                  >
                    Verifikasi / bagikan sertifikat →
                  </a>
                </div>
              ) : null}

              {/* 3-Tab Drawer below Video: Materi & Prompt | 🤖 Tanya AI Mentor | 💬 Q&A Admin */}
              <div className="rounded-3xl border border-[#163020] bg-[#0A140E] p-5 sm:p-6">
                <div className="flex flex-wrap gap-2 border-b border-white/10 pb-4">
                  <button
                    type="button"
                    onClick={() => setBottomTab("materi")}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      bottomTab === "materi"
                        ? "bg-[#00FF88] text-[#050A07]"
                        : "border border-white/15 text-white/65 hover:text-white"
                    }`}
                  >
                    📖 Materi &amp; Prompt
                  </button>
                  <button
                    type="button"
                    onClick={() => setBottomTab("quiz")}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      bottomTab === "quiz"
                        ? "bg-[#00FF88] text-[#050A07]"
                        : "border border-white/15 text-white/65 hover:text-white"
                    }`}
                  >
                    🎮 Kuis Cepat (+15 XP)
                  </button>
                  <button
                    type="button"
                    onClick={() => setBottomTab("ai")}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      bottomTab === "ai"
                        ? "bg-[#00FF88] text-[#050A07]"
                        : "border border-white/15 text-white/65 hover:text-white"
                    }`}
                  >
                    🤖 Tanya AI Mentor
                  </button>
                  <button
                    type="button"
                    onClick={() => setBottomTab("qa")}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      bottomTab === "qa"
                        ? "bg-[#00FF88] text-[#050A07]"
                        : "border border-white/15 text-white/65 hover:text-white"
                    }`}
                  >
                    💬 Tanya & Diskusi Materi ({qaCount})
                  </button>
                </div>

                {/* TAB 1: MATERI & PROMPT */}
                {bottomTab === "materi" ? (
                  <div className="mt-5 space-y-5">
                    {bodyHtml ? (
                      <div
                        className="prose-invert space-y-3 text-[15px] leading-7 text-white/80"
                        dangerouslySetInnerHTML={{ __html: bodyHtml }}
                      />
                    ) : !selected.prompt && parsed.links.length === 0 ? (
                      <p className="text-sm text-white/50">
                        Tonton video episode di atas, lalu klik <strong>Tandai Selesai</strong> untuk lanjut ke episode berikutnya.
                      </p>
                    ) : null}

                    {Boolean(selected.prompt) || parsed.links.length > 0 ? (
                      <div className="grid gap-4 md:grid-cols-2">
                        {Boolean(selected.prompt) ? (
                          <div className="rounded-2xl border border-white/10 bg-[#0B1F16] p-4">
                            <h3 className="font-bold text-white">Prompt</h3>
                            <pre className="mt-3 whitespace-pre-wrap font-mono text-xs leading-relaxed text-white/75">
                              {selected.prompt}
                            </pre>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(selected.prompt);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 1800);
                              }}
                              className="mt-3 rounded-lg border border-[#00FF88]/40 px-3 py-2 text-xs font-semibold text-[#00FF88] hover:bg-[#00FF88]/10"
                            >
                              {copied ? "Tersalin ✓" : "Copy Prompt"}
                            </button>
                          </div>
                        ) : null}

                        {parsed.links.length > 0 ? (
                          <div className="rounded-2xl border border-white/10 bg-[#0B1F16] p-4">
                            <h3 className="font-bold text-white">Tautan &amp; Materi</h3>
                            <div className="mt-3 space-y-2">
                              {parsed.links.map((link, i) => (
                                <a
                                  key={`${link.url}-${i}`}
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm text-[#00FF88] transition hover:border-[#00FF88]/50 hover:bg-[#00FF88]/5"
                                >
                                  <span className="truncate font-medium">{link.label}</span>
                                  <span className="shrink-0 font-mono text-xs">↗</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                    {/* Interactive Misi Praktik Episode */}
                    <div className="rounded-2xl border border-[#163020] bg-[#07130D] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                          🛠️ Misi Praktik Episode ({practiceDoneCount}/{practiceItems.length})
                        </p>
                        <button
                          type="button"
                          onClick={() => setBottomTab("quiz")}
                          className="font-mono text-[11px] font-semibold text-[#00FF88] hover:underline"
                        >
                          Buka Kuis Cepat (+15 XP) →
                        </button>
                      </div>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {practiceItems.map((step) => {
                          const checked =
                            step.key === "complete"
                              ? done.includes(selected.id)
                              : Boolean(practiceChecks[step.key]);
                          return (
                            <button
                              key={step.key}
                              type="button"
                              onClick={() => {
                                if (step.key === "complete") {
                                  if (!done.includes(selected.id)) complete();
                                } else {
                                  togglePracticeStep(step.key);
                                }
                              }}
                              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                                checked
                                  ? "border-[#00FF88]/40 bg-[#00FF88]/10 text-[#A7F3D0] line-through"
                                  : "border-white/10 bg-black/25 text-white/80 hover:border-[#00FF88]/40"
                              }`}
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border font-mono text-[10px] ${
                                  checked
                                    ? "border-[#00FF88] bg-[#00FF88] font-bold text-[#050A07]"
                                    : "border-white/30"
                                }`}
                              >
                                {checked ? "✓" : ""}
                              </span>
                              <span>{step.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}

                {/* TAB 1.5: INTERACTIVE AI MINI-QUIZ */}
                {bottomTab === "quiz" ? (
                  <LessonQuizPanel
                    lessonId={selected.id}
                    classTitle={cls.title}
                    lessonTitle={selected.title}
                    lessonBody={parsed.body}
                    lessonPrompt={selected.prompt || ""}
                    muted={soundMuted}
                    onPassed={({ score, total, xpEarned, firstTimePass }) => {
                      if (firstTimePass && xpEarned > 0) {
                        if (liveStreak === 0) setLiveStreak(1);
                        triggerXpCelebration(
                          xpEarned,
                          `Kuis Lulus (${score}/${total})!`,
                          `+${xpEarned} Bonus XP · Keren, pemahamanmu tajam!`,
                          false,
                        );
                      }
                    }}
                  />
                ) : null}

                {/* TAB 2: CONTEXTUAL AI MENTOR */}
                {bottomTab === "ai" ? (
                  <div className="mt-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                          // ai mentor kontekstual · 24/7
                        </p>
                        <p className="mt-1 text-xs text-white/60">
                          AI Mentor otomatis membaca materi &amp; prompt dari episode{" "}
                          <strong className="text-white">{selected.title}</strong>.
                        </p>
                      </div>
                      {aiLimit !== null && aiRemaining !== null ? (
                        <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 font-mono text-[10px] text-white/70">
                          Sisa kuota hari ini: {aiRemaining}/{aiLimit}
                        </span>
                      ) : null}
                    </div>

                    {aiMessages.length === 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {AI_QUICK_PROMPTS.map((qp) => (
                          <button
                            key={qp}
                            type="button"
                            disabled={aiSending}
                            onClick={() => askAiMentor(qp)}
                            className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/5 px-3 py-1.5 text-left text-xs text-white/80 transition hover:border-[#00FF88] hover:text-[#00FF88]"
                          >
                            ✨ {qp}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="max-h-[460px] space-y-3 overflow-y-auto pr-1">
                        {aiMessages.map((m, idx) => (
                          <div
                            key={idx}
                            className={`rounded-2xl border p-4 text-sm leading-relaxed ${
                              m.role === "assistant"
                                ? "border-[#00FF88]/30 bg-[#0B1F16] text-white/90"
                                : "ml-8 border-white/15 bg-black/35 text-white/80"
                            }`}
                          >
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <p className="font-mono text-[10px] uppercase tracking-wider text-[#00FF88]">
                                {m.role === "assistant" ? "🤖 AI Mentor" : "Kamu"}
                              </p>
                              {m.role === "assistant" ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(m.text);
                                    setCopiedAiIdx(idx);
                                    setTimeout(() => setCopiedAiIdx((prev) => (prev === idx ? null : prev)), 1800);
                                  }}
                                  className="rounded-md border border-white/10 bg-black/30 px-2 py-0.5 font-mono text-[10px] text-white/60 transition hover:border-[#00FF88]/40 hover:text-[#00FF88]"
                                >
                                  {copiedAiIdx === idx ? "Tersalin ✓" : "Salin"}
                                </button>
                              ) : null}
                            </div>
                            {m.role === "assistant" ? (
                              <MarkdownMessage content={m.text} />
                            ) : (
                              <p className="whitespace-pre-wrap">{m.text}</p>
                            )}
                          </div>
                        ))}
                        {aiSending ? (
                          <div className="rounded-2xl border border-[#00FF88]/20 bg-[#0B1F16]/70 p-4">
                            <p className="font-mono text-[10px] uppercase tracking-wider text-[#00FF88]">
                              🤖 AI Mentor
                            </p>
                            <p className="mt-1.5 animate-pulse font-mono text-xs text-white/60">
                              Sedang merangkum jawaban dari materi episode ini...
                            </p>
                          </div>
                        ) : null}
                      </div>
                    )}

                    {aiError ? (
                      <div className="rounded-xl border border-amber-400/40 bg-[#1F1A0B] p-3.5 text-xs text-amber-200">
                        <p>{aiError}</p>
                        {aiQuotaExceeded ? (
                          <Link
                            href="/learn/pricing"
                            className="mt-2 inline-block rounded-lg bg-[#00FF88] px-3 py-1.5 font-bold text-[#050A07]"
                          >
                            Upgrade Inner Circle (Unlimited AI Mentor) →
                          </Link>
                        ) : null}
                      </div>
                    ) : null}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        askAiMentor();
                      }}
                      className="flex gap-2"
                    >
                      <input
                        type="text"
                        value={aiDraft}
                        onChange={(e) => setAiDraft(e.target.value)}
                        placeholder="Tanya AI Mentor tentang episode ini..."
                        className="flex-1 rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#00FF88] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={aiSending || !aiDraft.trim()}
                        className="rounded-xl bg-[#00FF88] px-4 py-2.5 text-xs font-bold text-[#050A07] hover:bg-[#5cffb3] disabled:opacity-50"
                      >
                        {aiSending ? "Berpikir..." : "Tanya AI"}
                      </button>
                    </form>
                  </div>
                ) : null}

                {/* TAB 3: PER-LESSON Q&A WITH ADMIN */}
                {bottomTab === "qa" ? (
                  <div className="mt-5 space-y-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#00FF88]">
                        // tanya &amp; diskusi materi
                      </p>
                      <h3 className="mt-1 text-base font-bold text-white">
                        Ada kendala di episode ini? Tanya langsung ke Admin &amp; member lain
                      </h3>
                    </div>

                    {qaSetupRequired ? (
                      <div className="rounded-xl border border-amber-400/40 bg-[#1F1A0B] p-3.5 text-xs text-amber-200">
                        Fitur Q&amp;A menunggu SQL migration{" "}
                        <code className="font-mono">20261201000000_member_community_qa.sql</code>{" "}
                        dijalankan di Supabase.
                      </div>
                    ) : null}

                    {qaError ? <p className="text-xs text-[#ff6b6b]">{qaError}</p> : null}

                    <form onSubmit={submitQuestion} className="space-y-3">
                      <textarea
                        rows={3}
                        value={qaDraft}
                        onChange={(e) => setQaDraft(e.target.value)}
                        placeholder="Tulis pertanyaan atau error yang kamu temui di episode ini..."
                        className="w-full rounded-2xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#00FF88] focus:outline-none"
                      />
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs text-white/45">
                          Pertanyaanmu masuk ke inbox Admin &amp; kamu akan dapat notifikasi email saat dijawab.
                        </p>
                        <button
                          type="submit"
                          disabled={qaSending || !qaDraft.trim()}
                          className="rounded-xl bg-[#00FF88] px-4 py-2 text-xs font-bold text-[#050A07] transition hover:bg-[#5cffb3] disabled:opacity-50"
                        >
                          {qaSending ? "Mengirim..." : "Kirim Pertanyaan"}
                        </button>
                      </div>
                    </form>

                    <div className="space-y-4 pt-2">
                      {qaLoading ? (
                        <p className="font-mono text-xs text-white/40">Memuat diskusi episode ini...</p>
                      ) : qaCount === 0 ? (
                        <p className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/45">
                          Belum ada pertanyaan di episode ini. Jadilah yang pertama bertanya!
                        </p>
                      ) : (
                        qaRows
                          .filter((r) => !r.parent_id)
                          .map((q) => {
                            const replies = qaRows.filter((r) => r.parent_id === q.id);
                            return (
                              <div
                                key={q.id}
                                className="rounded-2xl border border-white/10 bg-[#0B1F16]/60 p-4"
                              >
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-semibold text-white">{q.author_name}</span>
                                  <span
                                    className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeStyle(q.author_badge, q.is_admin)}`}
                                  >
                                    {q.author_badge}
                                  </span>
                                  {q.is_resolved ? (
                                    <span className="rounded-full border border-[#00FF88]/40 bg-[#00FF88]/15 px-2 py-0.5 font-mono text-[10px] text-[#00FF88]">
                                      Terjawab ✓
                                    </span>
                                  ) : null}
                                  <span className="ml-auto font-mono text-[10px] text-white/40">
                                    {formatQaDate(q.created_at)}
                                  </span>
                                </div>

                                <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-white/85">
                                  {q.body}
                                </p>

                                {replies.length > 0 ? (
                                  <div className="mt-3 space-y-2 border-l-2 border-[#00FF88]/30 pl-3.5">
                                    {replies.map((rep) => (
                                      <div
                                        key={rep.id}
                                        className={`rounded-xl border p-3 text-sm ${
                                          rep.is_admin
                                            ? "border-[#00FF88]/45 bg-[#00FF88]/10"
                                            : "border-white/10 bg-black/25"
                                        }`}
                                      >
                                        <div className="flex flex-wrap items-center gap-2 text-xs">
                                          <span className="font-semibold text-white">
                                            {rep.author_name}
                                          </span>
                                          <span
                                            className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold ${badgeStyle(rep.author_badge, rep.is_admin)}`}
                                          >
                                            {rep.author_badge}
                                          </span>
                                          <span className="ml-auto font-mono text-[10px] text-white/40">
                                            {formatQaDate(rep.created_at)}
                                          </span>
                                        </div>
                                        <p className="mt-1.5 whitespace-pre-wrap text-white/85">
                                          {rep.body}
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                ) : null}

                                <div className="mt-3 flex gap-2">
                                  <input
                                    type="text"
                                    value={replyDrafts[q.id] || ""}
                                    onChange={(e) =>
                                      setReplyDrafts((prev) => ({
                                        ...prev,
                                        [q.id]: e.target.value,
                                      }))
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        submitReply(q.id);
                                      }
                                    }}
                                    placeholder="Tulis balasan di thread ini..."
                                    className="flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-xs text-white placeholder:text-white/35 focus:border-[#00FF88] focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    disabled={replyingId === q.id}
                                    onClick={() => submitReply(q.id)}
                                    className="rounded-xl border border-[#00FF88]/40 px-3 py-1.5 text-xs font-semibold text-[#00FF88] hover:bg-[#00FF88]/10 disabled:opacity-50"
                                  >
                                    {replyingId === q.id ? "..." : "Balas"}
                                  </button>
                                </div>
                              </div>
                            );
                          })
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <p className="text-white/50">Belum ada materi.</p>
          )}
        </section>

        {/* RIGHT: Netflix Episode Playlist */}
        {!cinemaMode ? (
          <aside className="h-fit rounded-3xl border border-[#163020] bg-[#0A140E] p-4 lg:sticky lg:top-20">
            <div className="mb-3 flex items-center justify-between px-1">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#00FF88]">
                Daftar Episode
              </p>
              <span className="font-mono text-[11px] text-white/45">
                {done.length}/{lessons.length}
              </span>
            </div>
            <div className="max-h-[70vh] space-y-1.5 overflow-y-auto pr-1">
              {lessons.map((l: any, idx: number) => {
                const isSelected = selected?.id === l.id;
                const isDone = done.includes(l.id);
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      setSelected(l);
                      setCopied(false);
                    }}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? "border-[#00FF88]/60 bg-[#00FF88]/15 text-white"
                        : "border-transparent bg-white/[.02] text-white/70 hover:border-white/15 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                        isSelected
                          ? "bg-[#00FF88] text-[#050A07]"
                          : isDone
                            ? "bg-[#00FF88]/20 text-[#00FF88]"
                            : "bg-white/10 text-white/50"
                      }`}
                    >
                      {isSelected ? "▶" : isDone ? "✓" : String(idx + 1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-xs font-semibold leading-snug">{l.title}</p>
                      <p className="mt-1 font-mono text-[10px] text-white/40">
                        {isSelected ? "Sedang diputar" : isDone ? "Selesai (+20 XP)" : `Episode ${idx + 1}`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
