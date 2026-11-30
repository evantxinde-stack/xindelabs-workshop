"use client";

import { useEffect, useState } from "react";
import { progressPct, nextLesson } from "@/lib/learning";
import { parseLessonContent, renderLessonBodyHtml } from "@/lib/lesson-content";
import { badgeStyle } from "@/lib/community";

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

export default function CoursePlayer({
  cls,
  lessons,
  initialDone = [],
  existingCertificate = "",
}: {
  cls: any;
  lessons: any[];
  initialDone?: string[];
  existingCertificate?: string;
}) {
  const [selected, setSelected] = useState(lessons[0]);
  const [done, setDone] = useState<string[]>(initialDone);
  const [certificate, setCertificate] = useState(existingCertificate);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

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

  async function complete() {
    if (!selected) return;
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
    const next = done.includes(selected.id) ? done : [...done, selected.id];
    setDone(next);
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
    setCertificate(body.data?.certificate_number || body.error || "Gagal klaim sertifikat");
  }

  const pct = progressPct(lessons, done);
  const parsed = selected
    ? parseLessonContent(selected.content_html || selected.content, selected.pdf_url)
    : { body: "", links: [] };
  const bodyHtml = renderLessonBodyHtml(parsed.body);

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[260px_1fr]">
      <aside className="rounded-2xl border border-white/10 bg-[#0B1F16] p-4">
        <p className="mb-3 text-xs uppercase text-[#00ff88]">Modul / Bab</p>
        <div className="space-y-1">
          {lessons.map((l: any, idx: number) => (
            <button
              key={l.id}
              onClick={() => {
                setSelected(l);
                setCopied(false);
              }}
              className={`block w-full rounded-lg p-3 text-left text-sm transition ${
                selected?.id === l.id
                  ? "bg-[#00ff88] font-semibold text-[#050A07]"
                  : "text-white/70 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span className="mr-1.5 font-mono text-xs opacity-70">
                {done.includes(l.id) ? "✓" : String(idx + 1).padStart(2, "0")}
              </span>
              {l.title}
            </button>
          ))}
        </div>
      </aside>

      <section>
        <div className="mb-2 flex items-center justify-between text-xs text-white/45">
          <span>Progress</span>
          <span>
            {pct}% · {done.length}/{lessons.length} bab
          </span>
        </div>
        <div className="mb-5 h-2 rounded-full bg-white/10">
          <div className="h-2 rounded-full bg-[#00ff88] transition-all" style={{ width: `${pct}%` }} />
        </div>

        {selected ? (
          <>
            <h2 className="text-2xl font-bold">{selected.title}</h2>

            {selected.youtube_id ? (
              <div className="mt-5 aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black">
                <iframe
                  className="h-full w-full"
                  src={`https://www.youtube.com/embed/${encodeURIComponent(selected.youtube_id)}`}
                  title={selected.title}
                  allowFullScreen
                />
              </div>
            ) : null}

            {bodyHtml ? (
              <div
                className="prose-invert mt-5 space-y-3 rounded-2xl border border-white/10 bg-[#0A140E]/80 p-5 text-[15px] leading-7 text-white/80"
                dangerouslySetInnerHTML={{ __html: bodyHtml }}
              />
            ) : null}

            {Boolean(selected.prompt) || parsed.links.length > 0 ? (
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {Boolean(selected.prompt) ? (
                  <div className="rounded-xl border border-white/10 bg-[#0B1F16] p-4">
                    <h3 className="font-bold">Prompt</h3>
                    <pre className="mt-3 whitespace-pre-wrap font-mono text-xs leading-relaxed text-white/70">
                      {selected.prompt}
                    </pre>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(selected.prompt);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                      className="mt-3 rounded-lg border border-[#00ff88]/40 px-3 py-2 text-xs font-semibold text-[#00ff88] hover:bg-[#00ff88]/10"
                    >
                      {copied ? "Tersalin ✓" : "Copy Prompt"}
                    </button>
                  </div>
                ) : null}

                {parsed.links.length > 0 ? (
                  <div className="rounded-xl border border-white/10 bg-[#0B1F16] p-4">
                    <h3 className="font-bold">Tautan & Materi</h3>
                    <div className="mt-3 space-y-2">
                      {parsed.links.map((link, i) => (
                        <a
                          key={`${link.url}-${i}`}
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-black/25 px-3.5 py-2.5 text-sm text-[#00ff88] transition hover:border-[#00ff88]/50 hover:bg-[#00ff88]/5"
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

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                onClick={complete}
                className="rounded-lg bg-[#00ff88] px-4 py-3 font-bold text-[#050A07] transition hover:bg-[#5cffb3]"
              >
                {done.includes(selected.id) ? "Selesai ✓" : "Tandai Selesai"}
              </button>
              {pct === 100 && !certificate ? (
                <button
                  onClick={claimCertificate}
                  className="rounded-lg border border-[#00ff88]/40 px-4 py-3 text-[#00ff88] hover:bg-[#00ff88]/10"
                >
                  Klaim Sertifikat
                </button>
              ) : null}
            </div>

            {error ? <p className="mt-3 text-sm text-[#ff6b6b]">{error}</p> : null}

            {certificate ? (
              <div className="mt-5 rounded-2xl border border-[#00ff88]/40 bg-[#0B1F16] p-5">
                <p className="font-mono text-xs uppercase text-[#00ff88]">Sertifikat</p>
                <h3 className="mt-2 text-xl font-bold">{certificate}</h3>
                <p className="mt-1 text-sm text-white/50">{cls.title}</p>
                <a
                  href={`/certificate/${certificate}`}
                  target="_blank"
                  className="mt-3 inline-block text-sm text-[#00ff88]"
                >
                  Verifikasi / bagikan sertifikat →
                </a>
              </div>
            ) : null}

            {/* Per-Lesson Q&A & Discussion Chat */}
            <div className="mt-8 rounded-3xl border border-[#163020] bg-[#0A140E] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#00ff88]">
                    // tanya & diskusi materi
                  </p>
                  <h3 className="mt-1 text-lg font-bold text-white">
                    Ada kendala di bab ini? Tanya langsung di sini
                  </h3>
                </div>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] text-white/60">
                  {qaRows.filter((r) => !r.parent_id).length} pertanyaan
                </span>
              </div>

              {qaSetupRequired ? (
                <div className="mt-4 rounded-xl border border-amber-400/40 bg-[#1F1A0B] p-3.5 text-xs text-amber-200">
                  Fitur Q&A menunggu SQL migration{" "}
                  <code className="font-mono">20261201000000_member_community_qa.sql</code>{" "}
                  dijalankan di Supabase.
                </div>
              ) : null}

              {qaError ? <p className="mt-3 text-xs text-[#ff6b6b]">{qaError}</p> : null}

              <form onSubmit={submitQuestion} className="mt-4 space-y-3">
                <textarea
                  rows={3}
                  value={qaDraft}
                  onChange={(e) => setQaDraft(e.target.value)}
                  placeholder="Tulis pertanyaan atau error yang kamu temui di materi ini..."
                  className="w-full rounded-2xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#00ff88] focus:outline-none"
                />
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-white/45">
                    Pertanyaan kamu akan langsung masuk ke inbox Admin XindeLabs.
                  </p>
                  <button
                    type="submit"
                    disabled={qaSending || !qaDraft.trim()}
                    className="rounded-xl bg-[#00ff88] px-4 py-2 text-xs font-bold text-[#050A07] transition hover:bg-[#5cffb3] disabled:opacity-50"
                  >
                    {qaSending ? "Mengirim..." : "Kirim Pertanyaan"}
                  </button>
                </div>
              </form>

              <div className="mt-6 space-y-4">
                {qaLoading ? (
                  <p className="font-mono text-xs text-white/40">Memuat diskusi bab ini...</p>
                ) : qaRows.filter((r) => !r.parent_id).length === 0 ? (
                  <p className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/45">
                    Belum ada pertanyaan di bab ini. Jadilah yang pertama bertanya!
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
                              <span className="rounded-full border border-[#00ff88]/40 bg-[#00ff88]/15 px-2 py-0.5 font-mono text-[10px] text-[#00ff88]">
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
                            <div className="mt-3 space-y-2 border-l-2 border-[#00ff88]/30 pl-3.5">
                              {replies.map((rep) => (
                                <div
                                  key={rep.id}
                                  className={`rounded-xl border p-3 text-sm ${
                                    rep.is_admin
                                      ? "border-[#00ff88]/45 bg-[#00ff88]/10"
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
                                setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter" && !e.shiftKey) {
                                  e.preventDefault();
                                  submitReply(q.id);
                                }
                              }}
                              placeholder="Tulis balasan di thread ini..."
                              className="flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-xs text-white placeholder:text-white/35 focus:border-[#00ff88] focus:outline-none"
                            />
                            <button
                              type="button"
                              disabled={replyingId === q.id}
                              onClick={() => submitReply(q.id)}
                              className="rounded-xl border border-[#00ff88]/40 px-3 py-1.5 text-xs font-semibold text-[#00ff88] hover:bg-[#00ff88]/10 disabled:opacity-50"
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
          </>
        ) : (
          <p className="text-white/50">Belum ada materi.</p>
        )}
      </section>
    </div>
  );
}
