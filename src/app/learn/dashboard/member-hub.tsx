"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ProductCard, type ClassRow } from "../catalog";
import QuickUpsellModal from "./quick-upsell";
import MemberAccountMenu from "@/components/MemberAccountMenu";
import {
  COMMUNITY_CIRCLES,
  badgeStyle,
  canAccessCircle,
  type CircleSlug,
  type ResolvedMemberAccess,
} from "@/lib/community";
import type { SiteConfig } from "@/lib/site-config";

type TabKey = "community" | "classroom" | "resources" | "about";

type CommunityPost = {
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

type CommunityComment = {
  id: string;
  post_id: string;
  author_email: string;
  author_name: string;
  author_badge: string;
  is_admin: boolean;
  body: string;
  created_at: string;
};

export type CourseResourceLink = {
  label: string;
  url: string;
  classTitle: string;
  classSlug: string;
  lessonTitle: string;
};

type Props = {
  memberName: string;
  memberEmail: string;
  memberProduct: string;
  isAdmin: boolean;
  access: ResolvedMemberAccess;
  billingState: string;
  renewal: { state: string; daysLeft?: number | null };
  vip: { month_label: string; total_slots: number; remaining_slots: number } | null;
  activeClasses: (ClassRow & { progress: number; totalLessons: number })[];
  lockedClasses: ClassRow[];
  lockedLessonsByClass?: Record<string, { id: string; title: string; sort_order?: number }[]>;
  courseResources: CourseResourceLink[];
  memberHubConfig: SiteConfig["member_hub"];
  globalConfig: SiteConfig["global"];
  stats: { memberCount: number; classCount: number };
  initialTab?: TabKey;
  initialPosts?: CommunityPost[];
  initialComments?: Record<string, CommunityComment[]>;
  accountMenu?: ReactNode;
};

const TABS: { key: TabKey; label: string }[] = [
  { key: "community", label: "Community" },
  { key: "classroom", label: "Classroom" },
  { key: "resources", label: "Resources" },
  { key: "about", label: "About" },
];

const CATEGORIES: { value: string; label: string }[] = [
  { value: "diskusi", label: "Diskusi" },
  { value: "tanya", label: "Tanya" },
  { value: "showcase", label: "Showcase" },
];

function formatShortDate(iso: string) {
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

export default function MemberHub({
  memberName,
  memberEmail,
  memberProduct,
  isAdmin,
  access,
  billingState,
  renewal,
  vip,
  activeClasses,
  lockedClasses,
  lockedLessonsByClass = {},
  courseResources,
  memberHubConfig,
  globalConfig,
  stats,
  initialTab = "classroom",
  initialPosts = [],
  initialComments = {},
  accountMenu,
}: Props) {
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [activeCircle, setActiveCircle] = useState<CircleSlug>("connect-circle");
  const [posts, setPosts] = useState<CommunityPost[]>(initialPosts);
  const [comments, setComments] = useState<Record<string, CommunityComment[]>>(initialComments);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [communityError, setCommunityError] = useState("");

  // Post composer
  const [composerOpen, setComposerOpen] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postCategory, setPostCategory] = useState("diskusi");
  const [postBody, setPostBody] = useState("");
  const [submittingPost, setSubmittingPost] = useState(false);

  // Comment draft per post
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [submittingComment, setSubmittingComment] = useState<string | null>(null);

  const selectedCircleDef =
    COMMUNITY_CIRCLES.find((c) => c.slug === activeCircle) ?? COMMUNITY_CIRCLES[0];
  const circleUnlocked = canAccessCircle(access, activeCircle);

  async function loadCirclePosts(circle: CircleSlug) {
    if (!canAccessCircle(access, circle)) {
      setPosts([]);
      setComments({});
      setCommunityError("");
      return;
    }
    setLoadingPosts(true);
    setCommunityError("");
    try {
      const res = await fetch(`/api/member/community?circle=${encodeURIComponent(circle)}`, {
        credentials: "same-origin",
      });
      const json = await res.json();
      if (!res.ok) {
        setCommunityError(json.error || "Gagal memuat postingan");
        setPosts([]);
      } else {
        setPosts(json.posts ?? []);
        setComments(json.comments ?? {});
        setSetupRequired(Boolean(json.setupRequired));
      }
    } catch {
      setCommunityError("Koneksi terputus saat memuat komunitas.");
    } finally {
      setLoadingPosts(false);
    }
  }

  useEffect(() => {
    if (tab === "community") {
      loadCirclePosts(activeCircle);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, activeCircle]);

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!postTitle.trim() || !postBody.trim()) return;
    setSubmittingPost(true);
    setCommunityError("");
    try {
      const res = await fetch("/api/member/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          circle: activeCircle,
          category: postCategory,
          title: postTitle.trim(),
          body: postBody.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCommunityError(json.error || "Gagal membuat postingan");
      } else if (json.data) {
        setPosts((prev) => [json.data, ...prev]);
        setPostTitle("");
        setPostBody("");
        setComposerOpen(false);
      }
    } finally {
      setSubmittingPost(false);
    }
  }

  async function handleAddComment(postId: string) {
    const text = (commentDrafts[postId] || "").trim();
    if (!text) return;
    setSubmittingComment(postId);
    try {
      const res = await fetch("/api/member/community", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "comment", post_id: postId, body: text }),
      });
      const json = await res.json();
      if (res.ok && json.data) {
        setComments((prev) => ({
          ...prev,
          [postId]: [...(prev[postId] ?? []), json.data],
        }));
        setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
      } else if (json.error) {
        setCommunityError(json.error);
      }
    } finally {
      setSubmittingComment(null);
    }
  }

  function switchTab(next: TabKey) {
    setTab(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      window.history.replaceState({}, "", url.toString());
    }
  }

  const waHref = `https://wa.me/${globalConfig.wa_admin_number.replace(/\D/g, "")}`;

  return (
    <div className="space-y-6">
      {/* Skool-style Top Community Header */}
      <div className="rounded-3xl border border-[#163020] bg-[#0A140E]/90 p-5 sm:p-6 backdrop-blur">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#00FF88]">
                {memberHubConfig.community_name}
              </p>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${badgeStyle(access.badge, isAdmin)}`}
              >
                {access.badge}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Halo, {memberName}
            </h1>
            <p className="mt-1 text-sm text-white/55">{memberHubConfig.tagline}</p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/learn/kelas"
              className="rounded-full border border-white/15 px-3.5 py-2 font-mono text-[11px] uppercase tracking-wider text-white/70 transition hover:border-[#00FF88]/50 hover:text-[#00FF88]"
            >
              Katalog →
            </Link>
            {accountMenu ?? <MemberAccountMenu />}
          </div>
        </div>

        {/* 4-Tab Bar (Skool format: Community, Classroom, Resources, About) */}
        <nav
          aria-label="Member Area Navigation"
          className="mt-6 flex items-center gap-1 overflow-x-auto border-t border-white/10 pt-4"
        >
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => switchTab(t.key)}
                className={`relative shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-[#00FF88] text-[#050A07]"
                    : "text-white/65 hover:bg-white/5 hover:text-white"
                }`}
              >
                {t.label}
                {t.key === "classroom" && activeClasses.length > 0 ? (
                  <span
                    className={`ml-2 rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      active ? "bg-[#050A07]/20 text-[#050A07]" : "bg-white/10 text-white/60"
                    }`}
                  >
                    {activeClasses.length}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </div>

      {/* ===================== TAB: CLASSROOM ===================== */}
      {tab === "classroom" ? (
        <div className="space-y-8">
          {vip ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#00FF88]/30 bg-[#0B1F16] p-5">
              <div>
                <p className="font-mono text-xs uppercase text-[#00FF88]">
                  Bimbingan VIP · {vip.month_label}
                </p>
                <h2 className="mt-1.5 text-xl font-bold text-white">
                  {vip.remaining_slots} dari {vip.total_slots} slot tersisa
                </h2>
              </div>
              <a
                href="/checkout/vip"
                className="rounded-xl bg-[#00FF88] px-4 py-2.5 text-sm font-bold text-[#050A07] transition hover:bg-[#5cffb3]"
              >
                Upgrade VIP
              </a>
            </div>
          ) : null}

          {renewal.state === "due" || billingState === "read_only" ? (
            <div className="rounded-2xl border border-amber-400/40 bg-[#1F1A0B] p-5">
              <p className="font-mono text-xs uppercase text-amber-300">
                {renewal.state === "due" ? "renewal mendekat" : "masa tenggang"}
              </p>
              <h2 className="mt-2 text-xl font-bold text-white">
                {renewal.state === "due"
                  ? `Membership annual berakhir dalam ${renewal.daysLeft} hari.`
                  : "Akses kamu read-only sampai renewal."}
              </h2>
              <a
                href={`/checkout/${String(memberProduct || "").split(",")[0].trim() || "mentoring-vip-bulanan"}`}
                className="mt-4 inline-block rounded-xl bg-[#00FF88] px-4 py-2.5 text-sm font-bold text-[#050A07]"
              >
                Perpanjang sekarang
              </a>
            </div>
          ) : null}

          <section>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-xl font-bold text-white sm:text-2xl">Kelas & Workshop Aktif</h2>
              <span className="font-mono text-xs text-white/45">
                {activeClasses.length} kelas dimiliki
              </span>
            </div>

            {activeClasses.length > 0 ? (
              <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {activeClasses.map((x) => {
                  const isWorkshop = x.product_type === "workshop";
                  const href = isWorkshop ? `/learn/workshop/${x.slug}` : `/learn/course/${x.slug}`;
                  const cover =
                    typeof x.cover_image === "string" && x.cover_image.trim()
                      ? x.cover_image.trim()
                      : null;
                  return (
                    <article
                      key={x.id}
                      className="group flex flex-col overflow-hidden rounded-3xl border border-[#00FF88]/25 bg-[#0B1F16] transition hover:border-[#00FF88]/60 hover:shadow-[0_0_40px_-14px_rgba(0,255,136,0.35)]"
                    >
                      <div className="relative aspect-video overflow-hidden bg-[#06140D]">
                        {cover ? (
                          <img
                            src={cover}
                            alt={x.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(0,255,136,0.2),transparent_60%)]">
                            <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#00FF88]/45">
                              {isWorkshop ? "workshop" : "classroom"}
                            </span>
                          </div>
                        )}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F16] via-[#0B1F16]/20 to-transparent" />
                        <span className="absolute left-3 top-3 rounded-full border border-[#00FF88]/50 bg-[#050A07]/75 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#00FF88] backdrop-blur">
                          AKTIF
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col p-5">
                        <h3 className="text-lg font-bold leading-snug text-white">{x.title}</h3>
                        {x.description ? (
                          <p className="mt-2 line-clamp-2 text-sm text-white/55">{x.description}</p>
                        ) : null}

                        <div className="mt-auto pt-5">
                          <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-white/50">
                            <span>Progress</span>
                            <span className="text-[#00FF88]">{x.progress}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-white/10">
                            <div
                              className="h-2 rounded-full bg-[#00FF88] transition-all"
                              style={{ width: `${x.progress}%` }}
                            />
                          </div>
                          <Link
                            href={href}
                            className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-[#00FF88] px-4 py-2.5 text-sm font-bold text-[#050A07] transition hover:bg-[#5cffb3]"
                          >
                            {isWorkshop ? "Masuk Workshop →" : "Lanjut Belajar →"}
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-white/10 bg-[#0A140E] p-6 text-center">
                <p className="text-sm text-white/60">
                  Belum ada kelas aktif di akun kamu. Kamu tetap bisa berdiskusi di{" "}
                  <button
                    type="button"
                    onClick={() => switchTab("community")}
                    className="font-semibold text-[#00FF88] underline underline-offset-4"
                  >
                    Connect Circle
                  </button>{" "}
                  atau pilih kelas di bawah.
                </p>
              </div>
            )}
          </section>

          {lockedClasses.length > 0 ? (
            <section>
              <h2 className="text-xl font-bold text-white sm:text-2xl">Kelas & Program Lainnya</h2>
              <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {lockedClasses.map((x) => {
                  const vipClass =
                    String(`${x.slug} ${x.product_type}`).toLowerCase().includes("vip") ||
                    String(`${x.slug} ${x.product_type}`).toLowerCase().includes("mentoring");
                  const freeWorkshop = x.product_type === "workshop" && Number(x.price) === 0;
                  return vipClass ? (
                    <article
                      key={x.id}
                      className="flex flex-col rounded-3xl border border-white/10 bg-[#0B1F16] p-5"
                    >
                      <span className="font-mono text-[10px] uppercase tracking-wider text-amber-300/80">
                        🔒 SLOT TERSEDIA · AKSES VIP TERPISAH
                      </span>
                      <h3 className="mt-3 text-xl font-bold text-white">{x.title}</h3>
                      <p className="mt-2 text-sm text-white/55">
                        Lifetime member dapat melihat slot, tetapi join hanya dengan entitlement VIP.
                      </p>
                      <a
                        href="/learn/vip"
                        className="mt-auto inline-block pt-5"
                      >
                        <span className="inline-block rounded-xl border border-[#00FF88]/50 px-4 py-2 text-sm font-semibold text-[#00FF88] hover:bg-[#00FF88]/10">
                          Lihat slot VIP →
                        </span>
                      </a>
                    </article>
                  ) : freeWorkshop ? (
                    <ProductCard key={x.id} item={x} />
                  ) : (
                    <QuickUpsellModal
                      key={x.id}
                      item={x}
                      lessons={lockedLessonsByClass[x.id] ?? []}
                    />
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}

      {/* ===================== TAB: COMMUNITY ===================== */}
      {tab === "community" ? (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          {/* Discord-like Circle Sidebar */}
          <aside className="space-y-3 rounded-3xl border border-[#163020] bg-[#0A140E] p-4 h-fit">
            <div className="px-2 pb-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                // circles
              </p>
              <p className="mt-1 text-xs text-white/55">
                Badge kamu:{" "}
                <span className="font-semibold text-[#00FF88]">{access.badge}</span>
              </p>
            </div>

            <div className="space-y-1.5">
              {COMMUNITY_CIRCLES.map((circle) => {
                const unlocked = canAccessCircle(access, circle.slug);
                const selected = activeCircle === circle.slug;
                return (
                  <button
                    key={circle.slug}
                    type="button"
                    onClick={() => setActiveCircle(circle.slug)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm transition ${
                      selected
                        ? "bg-[#00FF88]/15 font-semibold text-[#00FF88] border border-[#00FF88]/40"
                        : unlocked
                          ? "border border-transparent text-white/75 hover:bg-white/5 hover:text-white"
                          : "border border-transparent text-white/40 hover:bg-white/5"
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span className="font-mono text-xs opacity-70">
                        {unlocked ? "#" : "🔒"}
                      </span>
                      <span className="truncate">{circle.name}</span>
                    </span>
                    {!unlocked ? (
                      <span className="shrink-0 font-mono text-[10px] uppercase text-white/30">
                        lock
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main Circle Feed */}
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-[#163020] bg-[#0A140E] p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm text-[#00FF88]">
                    {circleUnlocked ? "#" : "🔒"}
                  </span>
                  <h2 className="text-xl font-bold text-white">{selectedCircleDef.name}</h2>
                </div>
                <p className="mt-1 text-sm text-white/55">{selectedCircleDef.shortDesc}</p>
              </div>
              {circleUnlocked ? (
                <button
                  type="button"
                  onClick={() => setComposerOpen((v) => !v)}
                  className="rounded-xl bg-[#00FF88] px-4 py-2 text-sm font-bold text-[#050A07] transition hover:bg-[#5cffb3]"
                >
                  {composerOpen ? "Tutup" : "+ Buat Postingan"}
                </button>
              ) : null}
            </div>

            {!circleUnlocked ? (
              <div className="rounded-3xl border border-white/10 bg-[#0B1F16]/60 p-8 text-center">
                <p className="text-3xl">🔒</p>
                <h3 className="mt-3 text-xl font-bold text-white">
                  {selectedCircleDef.name} Terkunci
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-white/60">
                  {selectedCircleDef.unlockHint}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link
                    href="/learn/kelas"
                    className="rounded-xl bg-[#00FF88] px-5 py-2.5 text-sm font-bold text-[#050A07] hover:bg-[#5cffb3]"
                  >
                    Lihat Kelas & Upgrade
                  </Link>
                  <Link
                    href="/learn/vip"
                    className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white/80 hover:border-[#00FF88]/50 hover:text-[#00FF88]"
                  >
                    Info VIP Circle
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {setupRequired ? (
                  <div className="rounded-2xl border border-amber-400/40 bg-[#1F1A0B] p-4 text-sm text-amber-200">
                    Database komunitas belum diinisialisasi. Jalankan SQL migration{" "}
                    <code className="font-mono text-xs">
                      supabase/migrations/20261201000000_member_community_qa.sql
                    </code>{" "}
                    di Supabase SQL Editor.
                  </div>
                ) : null}

                {communityError ? (
                  <div className="rounded-2xl border border-red-400/40 bg-red-950/30 p-4 text-sm text-red-200">
                    {communityError}
                  </div>
                ) : null}

                {composerOpen ? (
                  <form
                    onSubmit={handleCreatePost}
                    className="space-y-3 rounded-3xl border border-[#00FF88]/30 bg-[#0B1F16] p-5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs uppercase text-[#00FF88]">
                        Posting ke #{selectedCircleDef.name}
                      </span>
                      <div className="ml-auto flex gap-1.5">
                        {[
                          ...CATEGORIES,
                          ...(isAdmin ? [{ value: "pengumuman", label: "Pengumuman" }] : []),
                        ].map((cat) => (
                          <button
                            key={cat.value}
                            type="button"
                            onClick={() => setPostCategory(cat.value)}
                            className={`rounded-full px-3 py-1 font-mono text-[10px] uppercase transition ${
                              postCategory === cat.value
                                ? "bg-[#00FF88] font-bold text-[#050A07]"
                                : "border border-white/15 text-white/60 hover:text-white"
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <input
                      type="text"
                      required
                      value={postTitle}
                      onChange={(e) => setPostTitle(e.target.value)}
                      placeholder="Judul topik atau pertanyaan..."
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#00FF88] focus:outline-none"
                    />
                    <textarea
                      required
                      rows={4}
                      value={postBody}
                      onChange={(e) => setPostBody(e.target.value)}
                      placeholder="Tulis detail diskusi, progress, atau pertanyaan kamu di sini..."
                      className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#00FF88] focus:outline-none"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setComposerOpen(false)}
                        className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-white/65 hover:text-white"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={submittingPost}
                        className="rounded-xl bg-[#00FF88] px-5 py-2 text-xs font-bold text-[#050A07] hover:bg-[#5cffb3] disabled:opacity-50"
                      >
                        {submittingPost ? "Mengirim..." : "Kirim Postingan"}
                      </button>
                    </div>
                  </form>
                ) : null}

                {loadingPosts ? (
                  <div className="rounded-3xl border border-white/10 bg-[#0A140E] p-8 text-center font-mono text-xs text-white/45">
                    Memuat diskusi #{selectedCircleDef.name}...
                  </div>
                ) : posts.length === 0 ? (
                  <div className="rounded-3xl border border-white/10 bg-[#0A140E] p-8 text-center">
                    <p className="text-sm text-white/60">
                      Belum ada postingan di <strong>{selectedCircleDef.name}</strong>. Mulai
                      diskusi pertama sekarang!
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {posts.map((post) => {
                      const postComments = comments[post.id] ?? [];
                      return (
                        <article
                          key={post.id}
                          className={`rounded-3xl border p-5 ${
                            post.is_pinned
                              ? "border-[#00FF88]/40 bg-[#0B1F16]"
                              : "border-[#163020] bg-[#0A140E]"
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-white">{post.author_name}</span>
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${badgeStyle(post.author_badge, post.is_admin)}`}
                            >
                              {post.author_badge}
                            </span>
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase text-white/55">
                              {post.category}
                            </span>
                            {post.is_pinned ? (
                              <span className="rounded-full bg-[#00FF88]/15 px-2 py-0.5 font-mono text-[10px] text-[#00FF88]">
                                📌 PINNED
                              </span>
                            ) : null}
                            <span className="ml-auto font-mono text-[11px] text-white/40">
                              {formatShortDate(post.created_at)}
                            </span>
                          </div>

                          <h3 className="mt-3 text-lg font-bold text-white">{post.title}</h3>
                          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                            {post.body}
                          </p>

                          {/* Comments */}
                          <div className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
                            {postComments.length > 0 ? (
                              <div className="space-y-2">
                                {postComments.map((c) => (
                                  <div
                                    key={c.id}
                                    className={`rounded-2xl border p-3 text-sm ${
                                      c.is_admin
                                        ? "border-[#00FF88]/35 bg-[#00FF88]/5"
                                        : "border-white/10 bg-black/25"
                                    }`}
                                  >
                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                      <span className="font-semibold text-white">
                                        {c.author_name}
                                      </span>
                                      <span
                                        className={`rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold ${badgeStyle(c.author_badge, c.is_admin)}`}
                                      >
                                        {c.author_badge}
                                      </span>
                                      <span className="ml-auto font-mono text-[10px] text-white/35">
                                        {formatShortDate(c.created_at)}
                                      </span>
                                    </div>
                                    <p className="mt-1.5 whitespace-pre-wrap text-white/80">
                                      {c.body}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            ) : null}

                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={commentDrafts[post.id] || ""}
                                onChange={(e) =>
                                  setCommentDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    handleAddComment(post.id);
                                  }
                                }}
                                placeholder="Tulis balasan..."
                                className="flex-1 rounded-xl border border-white/15 bg-black/30 px-3.5 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#00FF88] focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={submittingComment === post.id}
                                onClick={() => handleAddComment(post.id)}
                                className="rounded-xl border border-[#00FF88]/40 px-3.5 py-2 text-xs font-semibold text-[#00FF88] hover:bg-[#00FF88]/10 disabled:opacity-50"
                              >
                                {submittingComment === post.id ? "..." : "Balas"}
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* ===================== TAB: RESOURCES ===================== */}
      {tab === "resources" ? (
        <div className="space-y-8">
          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">Resource Komunitas</h2>
            <p className="mt-1 text-sm text-white/55">
              Link penting, dokumentasi, dan panduan cepat XindeLabs.
            </p>
            {memberHubConfig.resources.length > 0 ? (
              <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {memberHubConfig.resources.map((res, idx) => (
                  <a
                    key={`${res.url}-${idx}`}
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col rounded-2xl border border-[#163020] bg-[#0A140E] p-5 transition hover:border-[#00FF88]/50 hover:bg-[#0B1F16]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#00FF88]">
                        {res.category || "Resource"}
                      </span>
                      <span className="font-mono text-xs text-white/40 group-hover:text-[#00FF88]">
                        ↗
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-white">{res.title}</h3>
                    {res.description ? (
                      <p className="mt-1.5 text-sm text-white/55">{res.description}</p>
                    ) : null}
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-white/45">Belum ada resource komunitas.</p>
            )}
          </section>

          <section>
            <h2 className="text-xl font-bold text-white sm:text-2xl">Tautan dari Kelas Kamu</h2>
            <p className="mt-1 text-sm text-white/55">
              Semua link template, repo, dan materi yang tersedia di kelas aktif kamu.
            </p>
            {courseResources.length > 0 ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {courseResources.map((item, idx) => (
                  <a
                    key={`${item.url}-${idx}`}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0B1F16] p-4 transition hover:border-[#00FF88]/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{item.label}</p>
                      <p className="mt-0.5 truncate font-mono text-[11px] text-white/45">
                        {item.classTitle} · {item.lessonTitle}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg border border-[#00FF88]/35 px-2.5 py-1 font-mono text-xs text-[#00FF88]">
                      Buka ↗
                    </span>
                  </a>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-white/10 bg-[#0A140E] p-5 text-sm text-white/50">
                Belum ada tautan dari kelas aktif.
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* ===================== TAB: ABOUT ===================== */}
      {tab === "about" ? (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-6 rounded-3xl border border-[#163020] bg-[#0A140E] p-6">
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#00FF88]">
                Tentang Komunitas
              </p>
              <h2 className="mt-2 text-2xl font-bold text-white">
                {memberHubConfig.community_name}
              </h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/75">
                {memberHubConfig.about_description}
              </p>
            </div>

            {memberHubConfig.about_highlights.length > 0 ? (
              <div className="border-t border-white/10 pt-5">
                <h3 className="font-mono text-xs uppercase tracking-wider text-[#00FF88]">
                  Yang Kamu Dapatkan
                </h3>
                <ul className="mt-3 space-y-2.5 text-sm text-white/80">
                  {memberHubConfig.about_highlights.map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="mt-0.5 font-mono text-xs text-[#00FF88]">✓</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {memberHubConfig.rules.length > 0 ? (
              <div className="border-t border-white/10 pt-5">
                <h3 className="font-mono text-xs uppercase tracking-wider text-white/60">
                  Aturan Komunitas
                </h3>
                <ol className="mt-3 space-y-2 text-sm text-white/70">
                  {memberHubConfig.rules.map((rule, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs text-white/40">
                        {String(i + 1).padStart(2, "0")}.
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>

          <aside className="space-y-4">
            <div className="rounded-3xl border border-[#163020] bg-[#0B1F16] p-6">
              <p className="font-mono text-xs uppercase tracking-wider text-[#00FF88]">
                Statistik & Akses Kamu
              </p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                  <p className="font-mono text-2xl font-bold text-white">{stats.memberCount}</p>
                  <p className="mt-1 text-xs text-white/50">Total Member</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
                  <p className="font-mono text-2xl font-bold text-white">{stats.classCount}</p>
                  <p className="mt-1 text-xs text-white/50">Program Aktif</p>
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-4">
                <p className="text-xs text-white/50">Level Akses Kamu</p>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    className={`rounded-full border px-3 py-1 font-mono text-xs font-semibold ${badgeStyle(access.badge, isAdmin)}`}
                  >
                    {access.badge}
                  </span>
                </div>
                <p className="mt-3 text-xs text-white/45">
                  Akun: <span className="font-mono text-white/70">{memberEmail}</span>
                </p>
                <p className="mt-2 text-xs text-white/45">
                  Circle terbuka: {access.allowedCircles.length} / {COMMUNITY_CIRCLES.length}
                </p>
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-xl bg-[#00FF88] px-4 py-2.5 text-sm font-bold text-[#050A07] hover:bg-[#5cffb3]"
                >
                  Hubungi Admin via WhatsApp ↗
                </a>
                <Link
                  href="/learn/vip"
                  className="inline-flex items-center justify-center rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white/80 hover:border-[#00FF88]/50 hover:text-[#00FF88]"
                >
                  Lihat VIP Lounge
                </Link>
              </div>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
