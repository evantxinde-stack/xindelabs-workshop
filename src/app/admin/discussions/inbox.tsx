"use client";

import { useMemo, useState } from "react";
import { COMMUNITY_CIRCLES, badgeStyle, type CircleDef, type CircleSlug } from "@/lib/community";
import type { MemberNotification, NotificationTarget } from "@/lib/notifications";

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

type PostRow = {
  id: string;
  circle: CircleSlug;
  category: string;
  title: string;
  body: string;
  author_email: string;
  author_name: string;
  author_badge: string;
  is_admin: boolean;
  is_pinned: boolean;
  created_at: string;
};

type CommentRow = {
  id: string;
  post_id: string;
  author_email: string;
  author_name: string;
  author_badge: string;
  is_admin: boolean;
  body: string;
  created_at: string;
};

type Props = {
  setupRequired: boolean;
  initialDiscussions: QaRow[];
  initialPosts: PostRow[];
  initialComments: CommentRow[];
  initialNotifications?: MemberNotification[];
  circles?: CircleDef[];
  classes: { id: string; slug: string; title: string }[];
  lessons: { id: string; title: string; class_id: string }[];
};

function fmtDate(iso: string) {
  try {
    return new Date(iso).toLocaleString("id-ID", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function DiscussionsInbox({
  setupRequired,
  initialDiscussions,
  initialPosts,
  initialComments,
  initialNotifications = [],
  circles = COMMUNITY_CIRCLES,
  classes,
  lessons,
}: Props) {
  const [tab, setTab] = useState<"qa" | "community" | "notifications">("qa");
  const [qaFilter, setQaFilter] = useState<"unanswered" | "resolved" | "all">("unanswered");
  const [circleFilter, setCircleFilter] = useState<string>("all");

  const [discussions, setDiscussions] = useState<QaRow[]>(initialDiscussions);
  const [posts, setPosts] = useState<PostRow[]>(initialPosts);
  const [comments, setComments] = useState<CommentRow[]>(initialComments);
  const [notifications, setNotifications] = useState<MemberNotification[]>(initialNotifications);

  // Notification composer
  const [notifTarget, setNotifTarget] = useState<NotificationTarget>("all");
  const [notifTitle, setNotifTitle] = useState("");
  const [notifBody, setNotifBody] = useState("");
  const [notifLink, setNotifLink] = useState("");
  const [notifSending, setNotifSending] = useState(false);

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState("");

  // New announcement composer
  const [composerOpen, setComposerOpen] = useState(false);
  const [newCircle, setNewCircle] = useState<CircleSlug>("connect-circle");
  const [newCategory, setNewCategory] = useState("pengumuman");
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newPinned, setNewPinned] = useState(true);
  const [posting, setPosting] = useState(false);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c])), [classes]);
  const lessonMap = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);

  const topQuestions = useMemo(
    () => discussions.filter((d) => !d.parent_id),
    [discussions],
  );

  const unansweredCount = useMemo(
    () => topQuestions.filter((q) => !q.is_resolved).length,
    [topQuestions],
  );

  const filteredQuestions = useMemo(() => {
    if (qaFilter === "unanswered") return topQuestions.filter((q) => !q.is_resolved);
    if (qaFilter === "resolved") return topQuestions.filter((q) => q.is_resolved);
    return topQuestions;
  }, [topQuestions, qaFilter]);

  const filteredPosts = useMemo(() => {
    if (circleFilter === "all") return posts;
    return posts.filter((p) => p.circle === circleFilter);
  }, [posts, circleFilter]);

  async function replyToQuestion(q: QaRow) {
    const text = (replyDrafts[q.id] || "").trim();
    if (!text) return;
    setBusyId(q.id);
    setStatusMsg("");
    try {
      const res = await fetch("/api/admin/discussions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reply_lesson",
          parent_id: q.id,
          class_id: q.class_id,
          lesson_id: q.lesson_id,
          body: text,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg(json.error || "Gagal mengirim jawaban");
      } else if (json.data) {
        setDiscussions((prev) => [
          ...prev.map((d) => (d.id === q.id ? { ...d, is_resolved: true } : d)),
          json.data,
        ]);
        setReplyDrafts((prev) => ({ ...prev, [q.id]: "" }));
        setStatusMsg("Jawaban terkirim & pertanyaan ditandai terjawab ✓");
      }
    } finally {
      setBusyId(null);
    }
  }

  async function toggleResolved(q: QaRow) {
    setBusyId(q.id);
    try {
      const res = await fetch("/api/admin/discussions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: "lesson_discussion",
          id: q.id,
          is_resolved: !q.is_resolved,
        }),
      });
      if (res.ok) {
        setDiscussions((prev) =>
          prev.map((d) => (d.id === q.id ? { ...d, is_resolved: !q.is_resolved } : d)),
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function deleteDiscussion(id: string) {
    if (!confirm("Hapus pesan ini?")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/discussions?target=lesson_discussion&id=${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDiscussions((prev) => prev.filter((d) => d.id !== id && d.parent_id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function createAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    setPosting(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/admin/discussions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_post",
          circle: newCircle,
          category: newCategory,
          title: newTitle.trim(),
          body: newBody.trim(),
          is_pinned: newPinned,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg(json.error || "Gagal membuat pengumuman");
      } else if (json.data) {
        setPosts((prev) => [json.data, ...prev]);
        setNewTitle("");
        setNewBody("");
        setComposerOpen(false);
        setStatusMsg("Postingan komunitas berhasil dipublikasikan ✓");
      }
    } finally {
      setPosting(false);
    }
  }

  async function replyCommunityPost(postId: string) {
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;
    setBusyId(postId);
    try {
      const res = await fetch("/api/admin/discussions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reply_community", post_id: postId, body: text }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setComments((prev) => [...prev, json.data]);
        setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function togglePin(post: PostRow) {
    setBusyId(post.id);
    try {
      const res = await fetch("/api/admin/discussions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: "community_post",
          id: post.id,
          is_pinned: !post.is_pinned,
        }),
      });
      if (res.ok) {
        setPosts((prev) =>
          prev.map((p) => (p.id === post.id ? { ...p, is_pinned: !post.is_pinned } : p)),
        );
      }
    } finally {
      setBusyId(null);
    }
  }

  async function deletePost(postId: string) {
    if (!confirm("Hapus postingan komunitas ini beserta komentarnya?")) return;
    setBusyId(postId);
    try {
      const res = await fetch(`/api/admin/discussions?target=community_post&id=${postId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        setComments((prev) => prev.filter((c) => c.post_id !== postId));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function createNotification(e: React.FormEvent) {
    e.preventDefault();
    if (!notifTitle.trim() || !notifBody.trim()) return;
    setNotifSending(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: notifTitle.trim(),
          body: notifBody.trim(),
          link: notifLink.trim(),
          circle: notifTarget,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMsg(json.error || "Gagal mengirim notifikasi");
      } else if (json.data) {
        setNotifications((prev) => [json.data, ...prev]);
        setNotifTitle("");
        setNotifBody("");
        setNotifLink("");
        setStatusMsg("Notifikasi update berhasil dikirim ke lonceng member ✓");
      }
    } finally {
      setNotifSending(false);
    }
  }

  async function deleteNotification(id: string) {
    if (!confirm("Hapus notifikasi ini?")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/notifications?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#00FF88]">
            // member support & community
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
            Tanya Jawab & Komunitas
          </h1>
          <p className="mt-1 text-sm text-white/55">
            Jawab pertanyaan member langsung dari tiap materi kelas dan kelola diskusi di Circle.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("qa")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === "qa"
                ? "bg-[#00FF88] text-[#050A07]"
                : "border border-white/15 text-white/70 hover:text-white"
            }`}
          >
            Q&A Materi
            {unansweredCount > 0 ? (
              <span
                className={`ml-2 rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                  tab === "qa" ? "bg-[#050A07]/20 text-[#050A07]" : "bg-[#00FF88]/20 text-[#00FF88]"
                }`}
              >
                {unansweredCount}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            onClick={() => setTab("community")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === "community"
                ? "bg-[#00FF88] text-[#050A07]"
                : "border border-white/15 text-white/70 hover:text-white"
            }`}
          >
            Community Feed ({posts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("notifications")}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === "notifications"
                ? "bg-[#00FF88] text-[#050A07]"
                : "border border-white/15 text-white/70 hover:text-white"
            }`}
          >
            🔔 Notifikasi ({notifications.length})
          </button>
        </div>
      </div>

      {setupRequired ? (
        <div className="rounded-2xl border border-amber-400/40 bg-[#1F1A0B] p-5 text-sm text-amber-200">
          <p className="font-bold">Tabel Q&A & Komunitas belum dibuat di Supabase</p>
          <p className="mt-1 text-amber-200/80">
            Jalankan file SQL{" "}
            <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-xs">
              supabase/migrations/20261201000000_member_community_qa.sql
            </code>{" "}
            di Supabase SQL Editor satu kali agar fitur Q&A dan Community aktif.
          </p>
        </div>
      ) : null}

      {statusMsg ? (
        <div className="rounded-xl border border-[#00FF88]/40 bg-[#0B1F16] px-4 py-3 text-sm text-[#00FF88]">
          {statusMsg}
        </div>
      ) : null}

      {/* ===================== TAB 1: Q&A MATERI ===================== */}
      {tab === "qa" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "unanswered", label: `Belum Dijawab (${unansweredCount})` },
                { id: "resolved", label: "Sudah Dijawab" },
                { id: "all", label: `Semua (${topQuestions.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setQaFilter(f.id)}
                className={`rounded-full px-3.5 py-1.5 font-mono text-xs transition ${
                  qaFilter === f.id
                    ? "bg-[#00FF88]/20 font-semibold text-[#00FF88] border border-[#00FF88]/45"
                    : "border border-white/15 text-white/60 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredQuestions.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0A140E] p-8 text-center text-sm text-white/50">
              {qaFilter === "unanswered"
                ? "Semua pertanyaan materi sudah dijawab!"
                : "Belum ada pertanyaan di filter ini."}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredQuestions.map((q) => {
                const cls = classMap.get(q.class_id);
                const lesson = lessonMap.get(q.lesson_id);
                const replies = discussions
                  .filter((d) => d.parent_id === q.id)
                  .sort((a, b) => a.created_at.localeCompare(b.created_at));

                return (
                  <article
                    key={q.id}
                    className="rounded-2xl border border-[#163020] bg-[#0A140E] p-5"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md border border-[#00FF88]/30 bg-[#00FF88]/10 px-2.5 py-0.5 font-mono text-[11px] text-[#00FF88]">
                        {cls?.title || "Kelas"} → {lesson?.title || "Materi"}
                      </span>
                      {q.is_resolved ? (
                        <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                          Terjawab ✓
                        </span>
                      ) : (
                        <span className="rounded-full border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                          Perlu Jawaban
                        </span>
                      )}
                      <span className="ml-auto font-mono text-[11px] text-white/40">
                        {fmtDate(q.created_at)}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-white">{q.author_name}</span>
                      <span className="font-mono text-white/40">{q.author_email}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${badgeStyle(q.author_badge, q.is_admin)}`}
                      >
                        {q.author_badge}
                      </span>
                    </div>

                    <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-white/85">
                      {q.body}
                    </p>

                    {replies.length > 0 ? (
                      <div className="mt-4 space-y-2 border-l-2 border-[#00FF88]/30 pl-3.5">
                        {replies.map((r) => (
                          <div
                            key={r.id}
                            className={`rounded-xl border p-3 text-sm ${
                              r.is_admin
                                ? "border-[#00FF88]/40 bg-[#00FF88]/10"
                                : "border-white/10 bg-black/25"
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-white">{r.author_name}</span>
                              <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[9px] ${badgeStyle(r.author_badge, r.is_admin)}`}
                              >
                                {r.author_badge}
                              </span>
                              <span className="ml-auto font-mono text-[10px] text-white/40">
                                {fmtDate(r.created_at)}
                              </span>
                            </div>
                            <p className="mt-1.5 whitespace-pre-wrap text-white/85">{r.body}</p>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
                      <textarea
                        rows={2}
                        value={replyDrafts[q.id] || ""}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        placeholder="Tulis jawaban sebagai Admin XindeLabs..."
                        className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#00FF88] focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busyId === q.id}
                            onClick={() => toggleResolved(q)}
                            className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-white/65 hover:text-white"
                          >
                            {q.is_resolved ? "Tandai Belum Dijawab" : "Tandai Selesai"}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === q.id}
                            onClick={() => deleteDiscussion(q.id)}
                            className="rounded-lg border border-red-400/25 px-3 py-1.5 text-xs text-red-300/80 hover:bg-red-500/10"
                          >
                            Hapus
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === q.id || !(replyDrafts[q.id] || "").trim()}
                          onClick={() => replyToQuestion(q)}
                          className="rounded-xl bg-[#00FF88] px-4 py-2 text-xs font-bold text-[#050A07] hover:bg-[#5cffb3] disabled:opacity-50"
                        >
                          {busyId === q.id ? "Mengirim..." : "Balas sebagai Admin"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* ===================== TAB 2: COMMUNITY FEED ===================== */}
      {tab === "community" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCircleFilter("all")}
                className={`rounded-full px-3 py-1.5 font-mono text-xs transition ${
                  circleFilter === "all"
                    ? "border border-[#00FF88]/45 bg-[#00FF88]/20 text-[#00FF88]"
                    : "border border-white/15 text-white/60 hover:text-white"
                }`}
              >
                Semua Circle
              </button>
              {circles.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => setCircleFilter(c.slug)}
                  className={`rounded-full px-3 py-1.5 font-mono text-xs transition ${
                    circleFilter === c.slug
                      ? "border border-[#00FF88]/45 bg-[#00FF88]/20 text-[#00FF88]"
                      : "border border-white/15 text-white/60 hover:text-white"
                  }`}
                >
                  #{c.name}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setComposerOpen((v) => !v)}
              className="rounded-xl bg-[#00FF88] px-4 py-2 text-xs font-bold text-[#050A07] hover:bg-[#5cffb3]"
            >
              {composerOpen ? "Tutup Form" : "+ Buat Pengumuman"}
            </button>
          </div>

          {composerOpen ? (
            <form
              onSubmit={createAnnouncement}
              className="space-y-3 rounded-2xl border border-[#00FF88]/35 bg-[#0B1F16] p-5"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[11px] uppercase text-white/55">
                    Target Circle
                  </label>
                  <select
                    value={newCircle}
                    onChange={(e) => setNewCircle(e.target.value as CircleSlug)}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
                  >
                    {circles.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[11px] uppercase text-white/55">
                    Kategori
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
                  >
                    <option value="pengumuman">Pengumuman</option>
                    <option value="diskusi">Diskusi</option>
                    <option value="showcase">Showcase</option>
                    <option value="tanya">Tanya</option>
                  </select>
                </div>
              </div>

              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Judul pengumuman atau topik..."
                className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white"
              />
              <textarea
                required
                rows={4}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Isi pengumuman untuk member..."
                className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-white/75">
                  <input
                    type="checkbox"
                    checked={newPinned}
                    onChange={(e) => setNewPinned(e.target.checked)}
                  />
                  Pin di paling atas circle
                </label>
                <button
                  type="submit"
                  disabled={posting}
                  className="rounded-xl bg-[#00FF88] px-5 py-2 text-xs font-bold text-[#050A07] hover:bg-[#5cffb3] disabled:opacity-50"
                >
                  {posting ? "Mengirim..." : "Publikasikan"}
                </button>
              </div>
            </form>
          ) : null}

          {filteredPosts.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0A140E] p-8 text-center text-sm text-white/50">
              Belum ada postingan komunitas di filter ini.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredPosts.map((post) => {
                const postComments = comments.filter((c) => c.post_id === post.id);
                const circleName =
                  circles.find((c) => c.slug === post.circle)?.name || post.circle;

                return (
                  <article
                    key={post.id}
                    className="rounded-2xl border border-[#163020] bg-[#0A140E] p-5"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md border border-[#00FF88]/30 bg-[#00FF88]/10 px-2 py-0.5 font-mono text-[11px] text-[#00FF88]">
                        #{circleName}
                      </span>
                      <span className="font-semibold text-white">{post.author_name}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 font-mono text-[10px] ${badgeStyle(post.author_badge, post.is_admin)}`}
                      >
                        {post.author_badge}
                      </span>
                      {post.is_pinned ? (
                        <span className="rounded-full bg-[#00FF88]/15 px-2 py-0.5 font-mono text-[10px] text-[#00FF88]">
                          📌 PINNED
                        </span>
                      ) : null}
                      <span className="ml-auto font-mono text-[11px] text-white/40">
                        {fmtDate(post.created_at)}
                      </span>
                    </div>

                    <h3 className="mt-3 text-lg font-bold text-white">{post.title}</h3>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-white/75">{post.body}</p>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => togglePin(post)}
                        className="rounded-lg border border-white/15 px-3 py-1 text-xs text-white/70 hover:text-white"
                      >
                        {post.is_pinned ? "Lepas Pin" : "Pin Postingan"}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => deletePost(post.id)}
                        className="rounded-lg border border-red-400/25 px-3 py-1 text-xs text-red-300/80 hover:bg-red-500/10"
                      >
                        Hapus Postingan
                      </button>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
                      {postComments.map((c) => (
                        <div
                          key={c.id}
                          className={`rounded-xl border p-3 text-sm ${
                            c.is_admin
                              ? "border-[#00FF88]/40 bg-[#00FF88]/10"
                              : "border-white/10 bg-black/25"
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-white">{c.author_name}</span>
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[9px] ${badgeStyle(c.author_badge, c.is_admin)}`}
                            >
                              {c.author_badge}
                            </span>
                            <span className="ml-auto font-mono text-[10px] text-white/40">
                              {fmtDate(c.created_at)}
                            </span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-white/80">{c.body}</p>
                        </div>
                      ))}

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={commentDrafts[post.id] || ""}
                          onChange={(e) =>
                            setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                          }
                          placeholder="Balas sebagai Admin..."
                          className="flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#00FF88] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={busyId === post.id}
                          onClick={() => replyCommunityPost(post.id)}
                          className="rounded-xl border border-[#00FF88]/45 px-3.5 py-2 text-xs font-semibold text-[#00FF88] hover:bg-[#00FF88]/10"
                        >
                          Balas
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* ===================== TAB 3: NOTIFIKASI UPDATE ===================== */}
      {tab === "notifications" ? (
        <div className="space-y-6">
          <form
            onSubmit={createNotification}
            className="space-y-3 rounded-2xl border border-[#00FF88]/35 bg-[#0B1F16] p-5"
          >
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#00FF88]">
                // kirim notifikasi update ke member area
              </p>
              <p className="mt-1 text-xs text-white/55">
                Muncul langsung di ikon lonceng pojok kanan atas Member Area bagi member yang mengaktifkan notifikasi.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[11px] uppercase text-white/55">
                  Target Penerima
                </label>
                <select
                  value={notifTarget}
                  onChange={(e) => setNotifTarget(e.target.value as NotificationTarget)}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-sm text-white"
                >
                  <option value="all">Semua Member</option>
                  {circles.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      Khusus #{c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-mono text-[11px] uppercase text-white/55">
                  Link Tujuan (Opsional)
                </label>
                <input
                  type="text"
                  value={notifLink}
                  onChange={(e) => setNotifLink(e.target.value)}
                  placeholder="/learn/course/... atau https://..."
                  className="mt-1 w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-sm text-white"
                />
              </div>
            </div>

            <input
              type="text"
              required
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              placeholder="Judul update (mis. Modul Baru: Automasi WhatsApp AI Agent!)"
              className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white"
            />
            <textarea
              required
              rows={3}
              value={notifBody}
              onChange={(e) => setNotifBody(e.target.value)}
              placeholder="Ringkasan singkat update atau info penting untuk member..."
              className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={notifSending}
                className="rounded-xl bg-[#00FF88] px-5 py-2 text-xs font-bold text-[#050A07] hover:bg-[#5cffb3] disabled:opacity-50"
              >
                {notifSending ? "Mengirim..." : "Kirim Notifikasi"}
              </button>
            </div>
          </form>

          {notifications.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#0A140E] p-8 text-center text-sm text-white/50">
              Belum ada notifikasi yang dikirim.
            </div>
          ) : (
            <div className="space-y-3">
              {notifications.map((n) => (
                <article
                  key={n.id}
                  className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#163020] bg-[#0A140E] p-5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md border border-[#00FF88]/30 bg-[#00FF88]/10 px-2 py-0.5 font-mono text-[10px] text-[#00FF88]">
                        {n.circle === "all"
                          ? "Semua Member"
                          : `#${circles.find((c) => c.slug === n.circle)?.name || n.circle}`}
                      </span>
                      <span className="font-mono text-[11px] text-white/40">
                        {fmtDate(n.created_at)}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-white">{n.title}</h3>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-white/70">{n.body}</p>
                    {n.link ? (
                      <p className="mt-1.5 font-mono text-[11px] text-[#00FF88]">{n.link}</p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    disabled={busyId === n.id}
                    onClick={() => deleteNotification(n.id)}
                    className="rounded-lg border border-red-400/25 px-3 py-1.5 text-xs text-red-300/80 hover:bg-red-500/10"
                  >
                    Hapus
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
