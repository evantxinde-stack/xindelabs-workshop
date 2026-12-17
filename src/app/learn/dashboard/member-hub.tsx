"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ProductCard, type ClassRow } from "../catalog";
import QuickUpsellModal from "./quick-upsell";
import MemberAccountMenu from "@/components/MemberAccountMenu";
import {
  COMMUNITY_CIRCLES,
  badgeStyle,
  canAccessCircle,
  type CircleDef,
  type CircleSlug,
  type ResolvedMemberAccess,
} from "@/lib/community";
import type { SiteConfig } from "@/lib/site-config";
import type { MemberNotification } from "@/lib/notifications";
import {
  canAccessVaultItem,
  type AudienceTrack,
  type LearningPath,
  type MemberOnboardingProfile,
  type PromptVaultItem,
} from "@/lib/learning-paths";
import {
  LEVEL_PERKS,
  type DailyQuestItem,
  type LeaderboardEntry,
  type LearningStreakInfo,
  type MemberBadgeItem,
  type MemberLevelInfo,
} from "@/lib/gamification";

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
  circles?: CircleDef[];
  billingState: string;
  renewal: { state: string; daysLeft?: number | null };
  vip: { month_label: string; total_slots: number; remaining_slots: number } | null;
  activeClasses: (ClassRow & {
    progress: number;
    totalLessons: number;
    doneLessons?: number;
    nextEpisodeNumber?: number;
    nextEpisodeTitle?: string;
  })[];
  lockedClasses: ClassRow[];
  lockedLessonsByClass?: Record<string, { id: string; title: string; sort_order?: number }[]>;
  courseResources: CourseResourceLink[];
  memberHubConfig: SiteConfig["member_hub"];
  globalConfig: SiteConfig["global"];
  stats: { memberCount: number; classCount: number };
  initialTab?: TabKey;
  initialPosts?: CommunityPost[];
  initialComments?: Record<string, CommunityComment[]>;
  initialNotifications?: MemberNotification[];
  initialUnreadCount?: number;
  initialNotifEnabled?: boolean;
  learningPaths?: LearningPath[];
  promptVault?: PromptVaultItem[];
  initialOnboarding?: MemberOnboardingProfile | null;
  myLevel?: MemberLevelInfo;
  leaderboard?: LeaderboardEntry[];
  streakInfo?: LearningStreakInfo;
  dailyQuests?: DailyQuestItem[];
  badges?: MemberBadgeItem[];
  accountMenu?: ReactNode;
};

function NetflixShelf({
  title,
  subtitle,
  badge,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  children: ReactNode;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  function scrollByDir(dir: -1 | 1) {
    scrollerRef.current?.scrollBy({ left: dir * 360, behavior: "smooth" });
  }
  return (
    <section className="space-y-3.5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">{title}</h2>
            {badge ? (
              <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2 py-0.5 font-mono text-[10px] text-[#00FF88]">
                {badge}
              </span>
            ) : null}
          </div>
          {subtitle ? <p className="mt-0.5 text-xs text-white/45">{subtitle}</p> : null}
        </div>
        <div className="hidden items-center gap-1.5 sm:flex">
          <button
            type="button"
            onClick={() => scrollByDir(-1)}
            aria-label={`Geser kiri ${title}`}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0A140E] text-sm text-white/70 transition hover:border-[#00FF88]/60 hover:text-[#00FF88]"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => scrollByDir(1)}
            aria-label={`Geser kanan ${title}`}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#0A140E] text-sm text-white/70 transition hover:border-[#00FF88]/60 hover:text-[#00FF88]"
          >
            ›
          </button>
        </div>
      </div>
      <div
        ref={scrollerRef}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
    </section>
  );
}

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
  memberEmail,
  memberProduct,
  isAdmin,
  access,
  circles = COMMUNITY_CIRCLES,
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
  initialNotifications = [],
  initialUnreadCount = 0,
  initialNotifEnabled = true,
  learningPaths = [],
  promptVault = [],
  initialOnboarding = null,
  myLevel,
  leaderboard = [],
  streakInfo,
  dailyQuests = [],
  badges = [],
  accountMenu,
}: Props) {
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [activeCircle, setActiveCircle] = useState<CircleSlug>("connect-circle");
  const [posts, setPosts] = useState<CommunityPost[]>(initialPosts);
  const [comments, setComments] = useState<Record<string, CommunityComment[]>>(initialComments);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [communityError, setCommunityError] = useState("");

  // Notifications
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications] = useState<MemberNotification[]>(initialNotifications);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [notifEnabled, setNotifEnabled] = useState(initialNotifEnabled);
  const notifRef = useRef<HTMLDivElement>(null);

  // Post composer
  const [composerOpen, setComposerOpen] = useState(false);
  const [postTitle, setPostTitle] = useState("");
  const [postCategory, setPostCategory] = useState("diskusi");
  const [postBody, setPostBody] = useState("");
  const [submittingPost, setSubmittingPost] = useState(false);

  // Comment draft per post
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [submittingComment, setSubmittingComment] = useState<string | null>(null);

  // Onboarding & Learning Paths state
  const [onboarding, setOnboarding] = useState<MemberOnboardingProfile | null>(initialOnboarding);
  const [onboardingOpen, setOnboardingOpen] = useState(!initialOnboarding && !isAdmin);
  const [obAudience, setObAudience] = useState<AudienceTrack>(
    initialOnboarding?.audience || "business",
  );
  const [obGoal, setObGoal] = useState(initialOnboarding?.goal || "");
  const [obSaving, setObSaving] = useState(false);

  const [selectedPathId, setSelectedPathId] = useState<string>(() => {
    if (initialOnboarding) {
      const match = learningPaths.find((p) => p.audience === initialOnboarding.audience);
      if (match) return match.id;
    }
    return "all";
  });

  // Prompt Vault state
  const [vaultCategory, setVaultCategory] = useState("all");
  const [copiedVaultId, setCopiedVaultId] = useState<string | null>(null);

  async function saveOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setObSaving(true);
    try {
      const res = await fetch("/api/member/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audience: obAudience, goal: obGoal }),
      });
      const json = await res.json().catch(() => ({}));
      const saved: MemberOnboardingProfile = json.data || {
        audience: obAudience,
        goal: obGoal,
        completed_at: new Date().toISOString(),
      };
      setOnboarding(saved);
      const match = learningPaths.find((p) => p.audience === saved.audience);
      if (match) setSelectedPathId(match.id);
      setOnboardingOpen(false);
    } finally {
      setObSaving(false);
    }
  }

  const selectedCircleDef =
    circles.find((c) => c.slug === activeCircle) ?? circles[0] ?? COMMUNITY_CIRCLES[0];
  const circleUnlocked = canAccessCircle(access, activeCircle);

  // Listen for profile menu events (Kelas Saya / Notification preference)
  useEffect(() => {
    function onSwitchTab(e: Event) {
      const next = (e as CustomEvent<{ tab?: TabKey }>).detail?.tab;
      if (next) switchTab(next);
    }
    function onNotifPref(e: Event) {
      const enabled = (e as CustomEvent<{ enabled?: boolean }>).detail?.enabled;
      if (typeof enabled === "boolean") {
        setNotifEnabled(enabled);
        if (!enabled) setUnreadCount(0);
      }
    }
    window.addEventListener("xindelabs:switch-tab", onSwitchTab);
    window.addEventListener("xindelabs:notif-pref", onNotifPref);
    return () => {
      window.removeEventListener("xindelabs:switch-tab", onSwitchTab);
      window.removeEventListener("xindelabs:notif-pref", onNotifPref);
    };
  }, []);

  useEffect(() => {
    if (!searchOpen) return;
    searchInputRef.current?.focus();
    function onDocClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setSearchOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [searchOpen]);

  useEffect(() => {
    function onShortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    function onDocClick(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setNotifOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [notifOpen]);

  async function markNotificationsRead() {
    setUnreadCount(0);
    await fetch("/api/member/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_read" }),
    }).catch(() => {});
  }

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

  // Live search filtering across Classroom, Community, and Resources
  const q = search.trim().toLowerCase();
  const filteredActiveClasses = useMemo(
    () =>
      !q
        ? activeClasses
        : activeClasses.filter((c) =>
            `${c.title} ${c.description ?? ""} ${c.slug}`.toLowerCase().includes(q),
          ),
    [activeClasses, q],
  );
  const filteredLockedClasses = useMemo(
    () =>
      !q
        ? lockedClasses
        : lockedClasses.filter((c) =>
            `${c.title} ${c.description ?? ""} ${c.slug}`.toLowerCase().includes(q),
          ),
    [lockedClasses, q],
  );
  const filteredPosts = useMemo(
    () =>
      !q
        ? posts
        : posts.filter((p) =>
            `${p.title} ${p.body} ${p.author_name} ${p.category}`.toLowerCase().includes(q),
          ),
    [posts, q],
  );
  const filteredHubResources = useMemo(
    () =>
      !q
        ? memberHubConfig.resources
        : memberHubConfig.resources.filter((r) =>
            `${r.title} ${r.description} ${r.category}`.toLowerCase().includes(q),
          ),
    [memberHubConfig.resources, q],
  );
  const filteredCourseResources = useMemo(
    () =>
      !q
        ? courseResources
        : courseResources.filter((r) =>
            `${r.label} ${r.classTitle} ${r.lessonTitle}`.toLowerCase().includes(q),
          ),
    [courseResources, q],
  );

  const activeLearningPath = useMemo(
    () => learningPaths.find((p) => p.id === selectedPathId) ?? null,
    [learningPaths, selectedPathId],
  );
  const pathClassIdSet = useMemo(
    () =>
      activeLearningPath && activeLearningPath.class_ids.length > 0
        ? new Set(activeLearningPath.class_ids)
        : null,
    [activeLearningPath],
  );

  const pathAwareActiveClasses = useMemo(
    () =>
      pathClassIdSet
        ? filteredActiveClasses.filter((c) => pathClassIdSet.has(c.id))
        : filteredActiveClasses,
    [filteredActiveClasses, pathClassIdSet],
  );
  const pathAwareLockedClasses = useMemo(
    () =>
      pathClassIdSet
        ? filteredLockedClasses.filter((c) => pathClassIdSet.has(c.id))
        : filteredLockedClasses,
    [filteredLockedClasses, pathClassIdSet],
  );

  const vaultCategories = useMemo(
    () => Array.from(new Set(promptVault.map((v) => v.category).filter(Boolean))),
    [promptVault],
  );
  const filteredPromptVault = useMemo(
    () =>
      promptVault.filter((v) => {
        if (vaultCategory !== "all" && v.category !== vaultCategory) return false;
        if (!q) return true;
        return `${v.title} ${v.description} ${v.category} ${v.prompt_text}`.toLowerCase().includes(q);
      }),
    [promptVault, vaultCategory, q],
  );

  const waHref = `https://wa.me/${globalConfig.wa_admin_number.replace(/\D/g, "")}`;

  return (
    <div>
      {/* ===================== UNIFIED SKOOL / DJEONAIL TOP BAR ===================== */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050A07]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-5">
          {/* Brand */}
          <div className="flex min-w-0 shrink-0 items-center gap-2.5">
            <Link
              href="/learn/dashboard"
              className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-white sm:text-xl"
            >
              xindelabs<span className="text-[#00FF88]">.</span>
            </Link>
            <span className="hidden rounded-full border border-[#00FF88]/25 bg-[#00FF88]/10 px-2.5 py-0.5 font-mono text-[10px] text-[#00FF88] md:inline-block">
              {memberHubConfig.community_name}
            </span>
          </div>

          {/* Right Controls: Search Button + Notification Bell + Profile Dropdown */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Search Icon Button + Pop-up below */}
            <div ref={searchRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  setSearchOpen((v) => !v);
                }}
                aria-label="Cari di Member Area"
                aria-expanded={searchOpen}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full border bg-[#0A140E] transition ${
                  searchOpen || q
                    ? "border-[#00FF88]/60 text-[#00FF88]"
                    : "border-white/15 text-white/75 hover:border-[#00FF88]/50 hover:text-[#00FF88]"
                }`}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                {q ? (
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#00FF88]" />
                ) : null}
              </button>

              {searchOpen ? (
                <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#163020] bg-[#0A140E]/95 shadow-2xl backdrop-blur-xl">
                  <div className="flex items-center gap-2 border-b border-white/10 px-3.5 py-2.5">
                    <span aria-hidden className="text-xs text-white/45">
                      🔍
                    </span>
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Cari kelas, diskusi, atau resource..."
                      className="flex-1 bg-transparent text-sm text-white placeholder:text-white/40 focus:outline-none"
                    />
                    {search ? (
                      <button
                        type="button"
                        onClick={() => setSearch("")}
                        className="rounded-md px-1.5 py-0.5 font-mono text-[11px] text-white/50 hover:text-white"
                      >
                        Reset
                      </button>
                    ) : (
                      <span className="rounded border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/35">
                        ESC
                      </span>
                    )}
                  </div>

                  {!q ? (
                    <div className="p-4 text-xs text-white/45">
                      Ketik kata kunci untuk mencari di <strong className="text-white/70">Classroom</strong>,{" "}
                      <strong className="text-white/70">Community</strong>, dan{" "}
                      <strong className="text-white/70">Resources</strong>.
                    </div>
                  ) : (
                    <div className="max-h-72 divide-y divide-white/10 overflow-y-auto p-1.5">
                      {filteredActiveClasses.length > 0 ? (
                        <div className="py-1.5">
                          <p className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-[#00FF88]">
                            Kelas Aktif ({filteredActiveClasses.length})
                          </p>
                          {filteredActiveClasses.slice(0, 4).map((c) => (
                            <Link
                              key={c.id}
                              href={
                                c.product_type === "workshop"
                                  ? `/learn/workshop/${c.slug}`
                                  : `/learn/course/${c.slug}`
                              }
                              onClick={() => setSearchOpen(false)}
                              className="flex items-center justify-between rounded-xl px-2.5 py-2 text-xs text-white/85 hover:bg-white/5 hover:text-[#00FF88]"
                            >
                              <span className="truncate font-medium">{c.title}</span>
                              <span className="ml-2 shrink-0 font-mono text-[10px] text-[#00FF88]">
                                {c.progress}% →
                              </span>
                            </Link>
                          ))}
                        </div>
                      ) : null}

                      {filteredLockedClasses.length > 0 ? (
                        <div className="py-1.5">
                          <p className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-white/45">
                            Kelas Lainnya ({filteredLockedClasses.length})
                          </p>
                          {filteredLockedClasses.slice(0, 3).map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                switchTab("classroom");
                                setSearchOpen(false);
                              }}
                              className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs text-white/75 hover:bg-white/5 hover:text-white"
                            >
                              <span className="truncate">🔒 {c.title}</span>
                              <span className="ml-2 shrink-0 font-mono text-[10px] text-white/40">
                                Lihat
                              </span>
                            </button>
                          ))}
                        </div>
                      ) : null}

                      {filteredPosts.length > 0 ? (
                        <div className="py-1.5">
                          <p className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-white/45">
                            Community ({filteredPosts.length})
                          </p>
                          {filteredPosts.slice(0, 3).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                switchTab("community");
                                setSearchOpen(false);
                              }}
                              className="block w-full truncate rounded-xl px-2.5 py-2 text-left text-xs text-white/75 hover:bg-white/5 hover:text-[#00FF88]"
                            >
                              # {p.title}
                            </button>
                          ))}
                        </div>
                      ) : null}

                      {filteredHubResources.length + filteredCourseResources.length > 0 ? (
                        <div className="py-1.5">
                          <p className="px-2.5 pb-1 font-mono text-[10px] uppercase tracking-wider text-white/45">
                            Resources ({filteredHubResources.length + filteredCourseResources.length})
                          </p>
                          {filteredHubResources.slice(0, 2).map((r, i) => (
                            <a
                              key={`hr-${i}`}
                              href={r.url}
                              onClick={() => setSearchOpen(false)}
                              className="block truncate rounded-xl px-2.5 py-2 text-xs text-white/75 hover:bg-white/5 hover:text-[#00FF88]"
                            >
                              ↗ {r.title}
                            </a>
                          ))}
                          {filteredCourseResources.slice(0, 2).map((r, i) => (
                            <a
                              key={`cr-${i}`}
                              href={r.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() => setSearchOpen(false)}
                              className="block truncate rounded-xl px-2.5 py-2 text-xs text-white/75 hover:bg-white/5 hover:text-[#00FF88]"
                            >
                              ↗ {r.label}
                            </a>
                          ))}
                        </div>
                      ) : null}

                      {filteredActiveClasses.length === 0 &&
                      filteredLockedClasses.length === 0 &&
                      filteredPosts.length === 0 &&
                      filteredHubResources.length === 0 &&
                      filteredCourseResources.length === 0 ? (
                        <div className="p-4 text-center text-xs text-white/50">
                          Tidak ada hasil untuk &ldquo;{search}&rdquo;.
                        </div>
                      ) : null}
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi"
                aria-expanded={notifOpen}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#0A140E] text-white/75 transition hover:border-[#00FF88]/50 hover:text-[#00FF88]"
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {notifEnabled && unreadCount > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#00FF88] px-1 font-mono text-[9px] font-bold text-[#050A07]">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-[#163020] bg-[#0A140E]/95 shadow-2xl backdrop-blur-xl sm:w-96">
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#00FF88]">
                      Notifikasi Update
                    </span>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 ? (
                        <button
                          type="button"
                          onClick={markNotificationsRead}
                          className="text-[11px] text-white/60 hover:text-[#00FF88]"
                        >
                          Tandai dibaca
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          window.dispatchEvent(new CustomEvent("xindelabs:open-settings"));
                        }}
                        className="text-[11px] text-white/45 hover:text-white"
                      >
                        Atur
                      </button>
                    </div>
                  </div>

                  {!notifEnabled ? (
                    <div className="p-5 text-center text-xs text-white/55">
                      Notifikasi sedang dimatikan. Aktifkan kembali lewat{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setNotifOpen(false);
                          window.dispatchEvent(new CustomEvent("xindelabs:open-settings"));
                        }}
                        className="font-semibold text-[#00FF88] underline"
                      >
                        Profile &amp; Pengaturan
                      </button>
                      .
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="p-6 text-center text-xs text-white/50">
                      Belum ada notifikasi update terbaru.
                    </div>
                  ) : (
                    <div className="max-h-80 divide-y divide-white/10 overflow-y-auto">
                      {notifications.map((n) => (
                        <div key={n.id} className="p-4 transition hover:bg-white/[.03]">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-white">{n.title}</p>
                            <span className="shrink-0 font-mono text-[10px] text-white/40">
                              {formatShortDate(n.created_at)}
                            </span>
                          </div>
                          <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-white/65">
                            {n.body}
                          </p>
                          {n.link ? (
                            <a
                              href={n.link}
                              target={n.link.startsWith("http") ? "_blank" : undefined}
                              rel={n.link.startsWith("http") ? "noopener noreferrer" : undefined}
                              className="mt-2 inline-block font-mono text-[11px] text-[#00FF88] hover:underline"
                            >
                              Buka detail →
                            </a>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* Profile Avatar Dropdown */}
            {accountMenu ?? <MemberAccountMenu />}
          </div>
        </div>

        {/* 4-Tab Bar (Skool format: Community, Classroom, Resources, About) */}
        <div className="border-t border-white/5 bg-[#050A07]/60">
          <nav
            aria-label="Member Area Navigation"
            className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 py-2 sm:px-5"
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
      </header>

      {/* ===================== MAIN CONTENT ===================== */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-5">
        {q ? (
          <div className="mb-5 flex items-center justify-between rounded-2xl border border-[#00FF88]/25 bg-[#0B1F16]/60 px-4 py-2.5 text-xs text-white/70">
            <span>
              Hasil pencarian untuk <strong className="text-[#00FF88]">&ldquo;{search}&rdquo;</strong>
            </span>
            <button
              type="button"
              onClick={() => setSearch("")}
              className="font-mono text-[#00FF88] hover:underline"
            >
              Reset
            </button>
          </div>
        ) : null}

        {/* ===================== TAB: CLASSROOM (NETFLIX STYLE) ===================== */}
        {tab === "classroom" ? (
          <div className="space-y-9">
            {/* Netflix Cinematic Hero Billboard */}
            {!q ? (() => {
              const inProgress = activeClasses.find((c) => c.progress > 0 && c.progress < 100);
              const heroClass = inProgress || activeClasses[0] || null;
              if (!heroClass) return null;
              const isWs = heroClass.product_type === "workshop";
              const heroHref = isWs
                ? `/learn/workshop/${heroClass.slug}`
                : `/learn/course/${heroClass.slug}`;
              const heroCover =
                typeof heroClass.cover_image === "string" && heroClass.cover_image.trim()
                  ? heroClass.cover_image.trim()
                  : null;
              const epNum = heroClass.nextEpisodeNumber ?? 1;
              return (
                <section className="relative overflow-hidden rounded-3xl border border-[#00FF88]/25 bg-[#06140D] shadow-2xl">
                  {heroCover ? (
                    <img
                      src={heroCover}
                      alt={heroClass.title}
                      className="absolute inset-0 h-full w-full object-cover opacity-40"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_75%_25%,rgba(0,255,136,0.22),transparent_60%)]" />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#04110D] via-[#04110D]/88 to-[#04110D]/30" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#04110D] via-transparent to-transparent" />

                  <div className="relative z-10 max-w-2xl p-6 sm:p-10">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#00FF88] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#050A07]">
                        ● {heroClass.progress > 0 && heroClass.progress < 100 ? "LANJUTKAN MENONTON" : "ORIGINAL SERIES"}
                      </span>
                      {heroClass.totalLessons > 0 ? (
                        <span className="rounded-full border border-white/15 bg-black/45 px-3 py-1 font-mono text-[10px] text-white/75 backdrop-blur">
                          EP {String(epNum).padStart(2, "0")} / {String(heroClass.totalLessons).padStart(2, "0")} · {heroClass.progress}%
                        </span>
                      ) : null}
                    </div>

                    <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                      {heroClass.title}
                    </h1>

                    {heroClass.nextEpisodeTitle ? (
                      <p className="mt-2 font-mono text-xs text-[#00FF88]">
                        Berikutnya: EP {String(epNum).padStart(2, "0")} — {heroClass.nextEpisodeTitle}
                      </p>
                    ) : null}

                    {heroClass.description ? (
                      <p className="mt-3 line-clamp-2 max-w-xl text-sm leading-relaxed text-white/70">
                        {heroClass.description}
                      </p>
                    ) : null}

                    {heroClass.totalLessons > 0 ? (
                      <div className="mt-4 max-w-sm">
                        <div className="h-1.5 rounded-full bg-white/15">
                          <div
                            className="h-1.5 rounded-full bg-[#00FF88] transition-all"
                            style={{ width: `${heroClass.progress}%` }}
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <Link
                        href={heroHref}
                        className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-extrabold text-[#050A07] shadow-lg transition hover:scale-[1.02] hover:bg-[#00FF88]"
                      >
                        <span>▶</span>
                        <span>
                          {heroClass.progress > 0 && heroClass.progress < 100
                            ? `Lanjutkan Episode ${epNum}`
                            : isWs
                              ? "Masuk Workshop"
                              : "Mulai Menonton"}
                        </span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => setOnboardingOpen(true)}
                        className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-semibold text-white backdrop-blur transition hover:border-[#00FF88]/50 hover:bg-white/15"
                      >
                        <span>
                          {onboarding
                            ? `Track: ${onboarding.audience === "builder" ? "AI Builder" : "Business Owner"}`
                            : "Pilih Jalur Belajar"}
                        </span>
                      </button>
                    </div>
                  </div>
                </section>
              );
            })() : null}

            {/* Gamification HUD: Learning Streak + Daily Quests + Badges & XP Perks */}
            {!q && (streakInfo || dailyQuests.length > 0 || badges.length > 0) ? (
              <section className="grid gap-4 lg:grid-cols-3">
                {/* 1. Learning Streak & Level Progress */}
                <div className="rounded-2xl border border-[#163020] bg-[#0A140E] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00FF88]">
                      // learning streak
                    </p>
                    {myLevel ? (
                      <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#00FF88]">
                        Lv.{myLevel.level} {myLevel.title} · {myLevel.xp} XP
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-white">
                      🔥 {streakInfo?.currentStreak ?? 0} Hari
                    </span>
                    <span className="font-mono text-[11px] text-white/45">
                      {streakInfo?.activeToday
                        ? "Aktif hari ini ✓"
                        : "Selesaikan 1 ep untuk nyalakan streak"}
                    </span>
                  </div>
                  {streakInfo?.weekDays?.length ? (
                    <div className="mt-3.5 grid grid-cols-7 gap-1.5">
                      {streakInfo.weekDays.map((d) => (
                        <div
                          key={d.dateKey}
                          className={`flex flex-col items-center rounded-lg border py-1.5 font-mono text-[10px] ${
                            d.active
                              ? "border-[#00FF88]/50 bg-[#00FF88]/15 text-[#00FF88]"
                              : d.isToday
                                ? "border-white/25 bg-white/5 text-white/75"
                                : "border-white/5 bg-black/20 text-white/35"
                          }`}
                        >
                          <span>{d.label}</span>
                          <span className="mt-0.5 text-xs">{d.active ? "●" : "○"}</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {myLevel ? (
                    <div className="mt-3.5">
                      <div className="flex justify-between font-mono text-[10px] text-white/45">
                        <span>Progress Level</span>
                        <span>
                          {myLevel.nextLevelXp
                            ? `${myLevel.xp}/${myLevel.nextLevelXp} XP`
                            : "MAX LEVEL"}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-white/10">
                        <div
                          className="h-1.5 rounded-full bg-[#00FF88] transition-all"
                          style={{ width: `${myLevel.progressPct}%` }}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>

                {/* 2. Daily Quests */}
                <div className="rounded-2xl border border-[#163020] bg-[#0A140E] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00FF88]">
                      // misi harian (daily quests)
                    </p>
                    <span className="font-mono text-[10px] text-white/55">
                      {dailyQuests.filter((dq) => dq.done).length}/{dailyQuests.length} selesai
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {dailyQuests.map((quest) => (
                      <div
                        key={quest.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                          quest.done
                            ? "border-[#00FF88]/40 bg-[#00FF88]/10 text-[#A7F3D0]"
                            : "border-white/10 bg-black/25 text-white/80"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span>{quest.done ? "✅" : quest.icon}</span>
                          <span className={quest.done ? "truncate line-through" : "truncate"}>
                            {quest.title}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] font-bold text-[#00FF88]">
                          +{quest.xp} XP
                        </span>
                      </div>
                    ))}
                  </div>
                  {/* XP Perks Mini Roadmap */}
                  <div className="mt-3 rounded-xl border border-white/10 bg-black/25 px-3 py-2">
                    <p className="font-mono text-[9px] uppercase tracking-wider text-white/45">
                      🎁 Hadiah Level XP
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {LEVEL_PERKS.map((perk) => {
                        const unlocked = (myLevel?.level ?? 1) >= perk.level;
                        return (
                          <span
                            key={perk.level}
                            title={perk.reward}
                            className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                              unlocked
                                ? "border-[#00FF88]/40 bg-[#00FF88]/15 text-[#00FF88]"
                                : "border-white/10 bg-white/[.02] text-white/45"
                            }`}
                          >
                            {perk.icon} Lv.{perk.level}: {perk.reward}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 3. Achievement Badges */}
                <div className="rounded-2xl border border-[#163020] bg-[#0A140E] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00FF88]">
                      // koleksi lencana (badges)
                    </p>
                    <span className="font-mono text-[10px] text-white/55">
                      {badges.filter((b) => b.unlocked).length}/{badges.length} terbuka
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {badges.map((badge) => (
                      <div
                        key={badge.id}
                        title={`${badge.title} — ${badge.requirement}`}
                        className={`flex flex-col items-center rounded-xl border p-2.5 text-center transition ${
                          badge.unlocked
                            ? "border-[#00FF88]/45 bg-[#00FF88]/10 text-white shadow-[0_0_20px_-10px_rgba(0,255,136,0.5)]"
                            : "border-white/10 bg-black/25 text-white/40 opacity-65"
                        }`}
                      >
                        <span className={`text-xl ${badge.unlocked ? "" : "grayscale"}`}>
                          {badge.icon}
                        </span>
                        <p className="mt-1 line-clamp-1 text-[11px] font-bold">{badge.title}</p>
                        <p className="mt-0.5 font-mono text-[9px] text-[#00FF88]/80">
                          {badge.unlocked ? "Terbuka ✓" : badge.progressText}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            ) : null}

            {/* Compact Track Filter Pills */}
            {learningPaths.length > 0 && !q ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPathId("all")}
                  className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] transition ${
                    selectedPathId === "all"
                      ? "bg-[#00FF88] font-bold text-[#050A07]"
                      : "border border-white/15 bg-[#0A140E] text-white/65 hover:text-white"
                  }`}
                >
                  Semua Series
                </button>
                {learningPaths.map((lp) => (
                  <button
                    key={lp.id}
                    type="button"
                    onClick={() => setSelectedPathId(lp.id)}
                    className={`rounded-full px-3.5 py-1.5 font-mono text-[11px] transition ${
                      selectedPathId === lp.id
                        ? "bg-[#00FF88] font-bold text-[#050A07]"
                        : "border border-white/15 bg-[#0A140E] text-white/65 hover:text-white"
                    }`}
                  >
                    {lp.audience === "builder" ? "⚡ " : "🚀 "}
                    {lp.title}
                  </button>
                ))}
                <Link
                  href="/learn/pricing"
                  className="ml-auto rounded-full border border-[#00FF88]/35 bg-[#00FF88]/10 px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#00FF88] hover:bg-[#00FF88] hover:text-[#050A07]"
                >
                  Upgrade Inner Circle →
                </Link>
              </div>
            ) : null}

            {vip && !q ? (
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

            {(renewal.state === "due" || billingState === "read_only") && !q ? (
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

            {/* Shelf 1: Lanjutkan Menonton (Continue Watching) */}
            {!q && activeClasses.some((c) => c.progress > 0 && c.progress < 100) ? (
              <NetflixShelf
                title="Lanjutkan Menonton"
                subtitle="Langsung lanjut dari episode terakhir yang kamu tonton"
              >
                {activeClasses
                  .filter((c) => c.progress > 0 && c.progress < 100)
                  .map((x) => {
                    const isWorkshop = x.product_type === "workshop";
                    const href = isWorkshop ? `/learn/workshop/${x.slug}` : `/learn/course/${x.slug}`;
                    const cover =
                      typeof x.cover_image === "string" && x.cover_image.trim()
                        ? x.cover_image.trim()
                        : null;
                    return (
                      <Link
                        key={`cw-${x.id}`}
                        href={href}
                        className="group relative flex w-[290px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[#00FF88]/25 bg-[#0B1F16] transition duration-300 hover:scale-[1.03] hover:border-[#00FF88] sm:w-[320px]"
                      >
                        <div className="relative aspect-video overflow-hidden bg-[#06140D]">
                          {cover ? (
                            <img
                              src={cover}
                              alt={x.title}
                              loading="lazy"
                              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(0,255,136,0.22),transparent_60%)]">
                              <span className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#00FF88]/50">
                                series
                              </span>
                            </div>
                          )}
                          <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition group-hover:opacity-100">
                            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#00FF88] text-lg font-bold text-[#050A07] shadow-xl">
                              ▶
                            </span>
                          </div>
                          {/* Netflix-style bottom progress bar on thumbnail */}
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                            <div className="h-1 bg-[#00FF88]" style={{ width: `${x.progress}%` }} />
                          </div>
                        </div>
                        <div className="p-3.5">
                          <p className="truncate text-sm font-bold text-white">{x.title}</p>
                          <p className="mt-1 truncate font-mono text-[11px] text-[#00FF88]">
                            EP {String(x.nextEpisodeNumber ?? 1).padStart(2, "0")} · {x.progress}% selesai
                          </p>
                        </div>
                      </Link>
                    );
                  })}
              </NetflixShelf>
            ) : null}

            {/* Shelf 2: Semua Series & Kelas Aktif */}
            {pathAwareActiveClasses.length > 0 ? (
              <NetflixShelf
                title={activeLearningPath ? activeLearningPath.title : "Series & Kelas Aktif Kamu"}
                badge={`${pathAwareActiveClasses.length} series`}
                subtitle={activeLearningPath?.subtitle || "Klik kartu untuk langsung masuk ke Theater Player"}
              >
                {pathAwareActiveClasses.map((x) => {
                  const isWorkshop = x.product_type === "workshop";
                  const href = isWorkshop ? `/learn/workshop/${x.slug}` : `/learn/course/${x.slug}`;
                  const cover =
                    typeof x.cover_image === "string" && x.cover_image.trim()
                      ? x.cover_image.trim()
                      : null;
                  return (
                    <Link
                      key={x.id}
                      href={href}
                      className="group relative flex w-[290px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[#00FF88]/20 bg-[#0B1F16] transition duration-300 hover:scale-[1.03] hover:border-[#00FF88] hover:shadow-[0_12px_40px_-14px_rgba(0,255,136,0.4)] sm:w-[320px]"
                    >
                      <div className="relative aspect-video overflow-hidden bg-[#06140D]">
                        {cover ? (
                          <img
                            src={cover}
                            alt={x.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(0,255,136,0.2),transparent_60%)]">
                            <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-[#00FF88]/45">
                              {isWorkshop ? "workshop" : "series"}
                            </span>
                          </div>
                        )}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F16] via-transparent to-transparent" />
                        <span className="absolute left-3 top-3 rounded-full border border-[#00FF88]/50 bg-[#050A07]/80 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#00FF88] backdrop-blur">
                          {x.progress === 100 ? "✓ SELESAI" : `${x.totalLessons} EP`}
                        </span>
                        <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition group-hover:opacity-100">
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-lg font-bold text-[#050A07] shadow-xl group-hover:bg-[#00FF88]">
                            ▶
                          </span>
                        </div>
                        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
                          <div className="h-1 bg-[#00FF88]" style={{ width: `${x.progress}%` }} />
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col p-4">
                        <h3 className="line-clamp-1 text-base font-bold text-white">{x.title}</h3>
                        {x.description ? (
                          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-white/55">
                            {x.description}
                          </p>
                        ) : null}
                        <div className="mt-auto flex items-center justify-between pt-3 font-mono text-[11px]">
                          <span className="text-white/45">Progress {x.progress}%</span>
                          <span className="font-semibold text-[#00FF88]">
                            {isWorkshop ? "Buka →" : "Tonton →"}
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </NetflixShelf>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-[#0A140E] p-6 text-center">
                <p className="text-sm text-white/60">
                  {q
                    ? "Tidak ada series aktif yang cocok dengan pencarianmu."
                    : "Belum ada kelas aktif di akun kamu. Kamu tetap bisa berdiskusi di "}
                  {!q ? (
                    <>
                      <button
                        type="button"
                        onClick={() => switchTab("community")}
                        className="font-semibold text-[#00FF88] underline underline-offset-4"
                      >
                        Connect Circle
                      </button>{" "}
                      atau buka series di bawah.
                    </>
                  ) : null}
                </p>
              </div>
            )}

            {/* Shelf 3: Rekomendasi untuk Dibuka (Locked Series) */}
            {pathAwareLockedClasses.length > 0 ? (
              <NetflixShelf
                title="Rekomendasi untuk Dibuka"
                badge="Harga Member"
                subtitle="Klik kartu untuk melihat trailer, daftar episode, dan harga khusus member"
              >
                {pathAwareLockedClasses.map((x) => {
                  const vipClass =
                    String(`${x.slug} ${x.product_type}`).toLowerCase().includes("vip") ||
                    String(`${x.slug} ${x.product_type}`).toLowerCase().includes("mentoring");
                  const freeWorkshop = x.product_type === "workshop" && Number(x.price) === 0;
                  return (
                    <div key={x.id} className="w-[290px] shrink-0 snap-start sm:w-[320px]">
                      {vipClass ? (
                        <article className="flex h-full flex-col rounded-3xl border border-white/10 bg-[#0B1F16] p-5">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-amber-300/80">
                            🔒 SLOT TERSEDIA · AKSES VIP TERPISAH
                          </span>
                          <h3 className="mt-3 text-xl font-bold text-white">{x.title}</h3>
                          <p className="mt-2 text-sm text-white/55">
                            Lifetime member dapat melihat slot, tetapi join hanya dengan entitlement VIP.
                          </p>
                          <a href="/learn/vip" className="mt-auto inline-block pt-5">
                            <span className="inline-block rounded-xl border border-[#00FF88]/50 px-4 py-2 text-sm font-semibold text-[#00FF88] hover:bg-[#00FF88]/10">
                              Lihat slot VIP →
                            </span>
                          </a>
                        </article>
                      ) : freeWorkshop ? (
                        <ProductCard item={x} />
                      ) : (
                        <QuickUpsellModal
                          item={x}
                          lessons={lockedLessonsByClass[x.id] ?? []}
                        />
                      )}
                    </div>
                  );
                })}
              </NetflixShelf>
            ) : null}
          </div>
        ) : null}

        {/* ===================== TAB: COMMUNITY ===================== */}
        {tab === "community" ? (
          <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
            <aside className="h-fit space-y-3 rounded-3xl border border-[#163020] bg-[#0A140E] p-4">
              <div className="px-2 pb-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
                  // circles
                </p>
                <p className="mt-1 text-xs text-white/55">
                  Badge kamu: <span className="font-semibold text-[#00FF88]">{access.badge}</span>
                </p>
              </div>

              <div className="space-y-1.5">
                {circles.map((circle) => {
                  const unlocked = canAccessCircle(access, circle.slug);
                  const selected = activeCircle === circle.slug;
                  return (
                    <button
                      key={circle.slug}
                      type="button"
                      onClick={() => setActiveCircle(circle.slug)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm transition ${
                        selected
                          ? "border border-[#00FF88]/40 bg-[#00FF88]/15 font-semibold text-[#00FF88]"
                          : unlocked
                            ? "border border-transparent text-white/75 hover:bg-white/5 hover:text-white"
                            : "border border-transparent text-white/40 hover:bg-white/5"
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className="font-mono text-xs opacity-70">{unlocked ? "#" : "🔒"}</span>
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

              {/* XP & Level Card */}
              {myLevel ? (
                <div className="mt-4 rounded-2xl border border-[#00FF88]/25 bg-[#0B1F16] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#00FF88]">
                      Lv.{myLevel.level} · {myLevel.title}
                    </span>
                    <span className="font-mono text-[11px] text-white/60">{myLevel.xp} XP</span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-white/10">
                    <div
                      className="h-1.5 rounded-full bg-[#00FF88] transition-all"
                      style={{ width: `${myLevel.progressPct}%` }}
                    />
                  </div>
                  <p className="mt-1.5 font-mono text-[10px] text-white/40">
                    {myLevel.nextLevelXp
                      ? `${Math.max(0, myLevel.nextLevelXp - myLevel.xp)} XP lagi ke Lv.${myLevel.level + 1}`
                      : "Level Tertinggi Tercapai!"}
                  </p>
                </div>
              ) : null}

              {/* Top 10 Leaderboard */}
              {leaderboard.length > 0 ? (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-3.5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00FF88]">
                    🏆 Leaderboard Top {leaderboard.length}
                  </p>
                  <ol className="mt-2.5 space-y-2">
                    {leaderboard.slice(0, 10).map((entry, idx) => (
                      <li
                        key={entry.email}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`w-4 shrink-0 font-mono text-[10px] font-bold ${
                              idx === 0
                                ? "text-amber-300"
                                : idx === 1
                                  ? "text-white/80"
                                  : idx === 2
                                    ? "text-amber-500"
                                    : "text-white/35"
                            }`}
                          >
                            {idx + 1}.
                          </span>
                          <span className="truncate text-white/80">{entry.name}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-[#00FF88]">
                          Lv.{entry.level} · {entry.xp}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </aside>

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
                      Lihat Kelas &amp; Upgrade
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
                  ) : filteredPosts.length === 0 ? (
                    <div className="rounded-3xl border border-white/10 bg-[#0A140E] p-8 text-center">
                      <p className="text-sm text-white/60">
                        {q
                          ? "Tidak ada postingan yang cocok dengan pencarianmu."
                          : `Belum ada postingan di ${selectedCircleDef.name}. Mulai diskusi pertama sekarang!`}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {filteredPosts.map((post) => {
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
          <div className="space-y-10">
            {/* Prompt & Workflow Vault */}
            {promptVault.length > 0 ? (
              <section>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#00FF88]">
                      // prompt &amp; workflow vault
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">
                      Perpustakaan Prompt &amp; Template Siap Pakai
                    </h2>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setVaultCategory("all")}
                      className={`rounded-full px-3 py-1 font-mono text-[10px] uppercase transition ${
                        vaultCategory === "all"
                          ? "bg-[#00FF88] font-bold text-[#050A07]"
                          : "border border-white/15 text-white/60 hover:text-white"
                      }`}
                    >
                      Semua
                    </button>
                    {vaultCategories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setVaultCategory(cat)}
                        className={`rounded-full px-3 py-1 font-mono text-[10px] uppercase transition ${
                          vaultCategory === cat
                            ? "bg-[#00FF88] font-bold text-[#050A07]"
                            : "border border-white/15 text-white/60 hover:text-white"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredPromptVault.length > 0 ? (
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {filteredPromptVault.map((item) => {
                      const unlocked = canAccessVaultItem(item, {
                        role: access.role,
                        hasOwnedClasses: activeClasses.length > 0,
                        isAdmin,
                      });
                      const accessLabel =
                        item.access === "free"
                          ? "Gratis"
                          : item.access === "paid"
                            ? "Member"
                            : "Inner Circle";
                      return (
                        <article
                          key={item.id}
                          className={`flex flex-col rounded-2xl border p-5 ${
                            unlocked
                              ? "border-[#163020] bg-[#0A140E]"
                              : "border-white/10 bg-[#0A140E]/60"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#00FF88]">
                              {item.category}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase ${
                                item.access === "inner"
                                  ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-300"
                                  : item.access === "paid"
                                    ? "border-cyan-400/40 bg-cyan-400/15 text-cyan-300"
                                    : "border-white/15 bg-white/5 text-white/60"
                              }`}
                            >
                              {unlocked ? accessLabel : `🔒 ${accessLabel}`}
                            </span>
                          </div>

                          <h3 className="mt-3 text-base font-bold text-white">{item.title}</h3>
                          {item.description ? (
                            <p className="mt-1 text-xs leading-relaxed text-white/55">
                              {item.description}
                            </p>
                          ) : null}

                          {unlocked ? (
                            <>
                              {item.prompt_text ? (
                                <pre className="mt-3 max-h-36 overflow-y-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-black/40 p-3 font-mono text-[11px] leading-relaxed text-white/75">
                                  {item.prompt_text}
                                </pre>
                              ) : null}
                              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                                {item.prompt_text ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard.writeText(item.prompt_text);
                                      setCopiedVaultId(item.id);
                                      setTimeout(() => setCopiedVaultId(null), 1800);
                                    }}
                                    className="rounded-xl bg-[#00FF88] px-3.5 py-2 text-xs font-bold text-[#050A07] hover:bg-[#5cffb3]"
                                  >
                                    {copiedVaultId === item.id ? "Tersalin ✓" : "Copy Prompt"}
                                  </button>
                                ) : null}
                                {item.download_url ? (
                                  <a
                                    href={item.download_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-xl border border-[#00FF88]/40 px-3.5 py-2 text-xs font-semibold text-[#00FF88] hover:bg-[#00FF88]/10"
                                  >
                                    Download Template ↗
                                  </a>
                                ) : null}
                              </div>
                            </>
                          ) : (
                            <div className="mt-auto pt-4">
                              <div className="rounded-xl border border-dashed border-white/15 bg-black/30 p-3 text-xs text-white/50">
                                Prompt &amp; workflow ini khusus untuk level{" "}
                                <strong className="text-white/80">{accessLabel}</strong>.
                              </div>
                              <Link
                                href="/learn/pricing"
                                className="mt-3 inline-flex items-center justify-center rounded-xl border border-[#00FF88]/45 bg-[#00FF88]/10 px-4 py-2 text-xs font-bold text-[#00FF88] hover:bg-[#00FF88] hover:text-[#050A07]"
                              >
                                Buka Akses via Upgrade →
                              </Link>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-white/45">
                    Tidak ada prompt yang cocok dengan filter atau pencarian.
                  </p>
                )}
              </section>
            ) : null}

            <section>
              <h2 className="text-xl font-bold text-white sm:text-2xl">Resource Komunitas</h2>
              <p className="mt-1 text-sm text-white/55">
                Link penting, dokumentasi, dan panduan cepat XindeLabs.
              </p>
              {filteredHubResources.length > 0 ? (
                <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredHubResources.map((res, idx) => (
                    <a
                      key={`${res.url}-${idx}`}
                      href={res.url}
                      target={res.url.startsWith("http") ? "_blank" : undefined}
                      rel={res.url.startsWith("http") ? "noopener noreferrer" : undefined}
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
                <p className="mt-4 text-sm text-white/45">
                  {q ? "Tidak ada resource komunitas yang cocok." : "Belum ada resource komunitas."}
                </p>
              )}
            </section>

            <section>
              <h2 className="text-xl font-bold text-white sm:text-2xl">Tautan dari Kelas Kamu</h2>
              <p className="mt-1 text-sm text-white/55">
                Semua link template, repo, dan materi yang tersedia di kelas aktif kamu.
              </p>
              {filteredCourseResources.length > 0 ? (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {filteredCourseResources.map((item, idx) => (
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
                  {q
                    ? "Tidak ada tautan materi yang cocok."
                    : "Belum ada tautan dari kelas aktif."}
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
                  Statistik &amp; Akses Kamu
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
                    Circle terbuka: {access.allowedCircles.length} / {circles.length}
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
      </main>

      {/* ===================== ONBOARDING 30 DETIK MODAL ===================== */}
      {onboardingOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Pilih Jalur Belajar"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setOnboardingOpen(false)}
        >
          <form
            onSubmit={saveOnboarding}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-5 rounded-3xl border border-[#00FF88]/35 bg-[#0A140E] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                  // onboarding cepat · 30 detik
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">
                  Kamu datang ke XindeLabs sebagai apa?
                </h2>
                <p className="mt-1 text-xs text-white/55">
                  Pilih jalur utamamu supaya Classroom langsung menampilkan urutan materi yang paling relevan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOnboardingOpen(false)}
                aria-label="Tutup"
                className="rounded-lg border border-white/10 px-2.5 py-1 font-mono text-xs text-white/60 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setObAudience("business")}
                className={`rounded-2xl border p-4 text-left transition ${
                  obAudience === "business"
                    ? "border-[#00FF88] bg-[#00FF88]/10"
                    : "border-white/15 bg-black/25 hover:border-white/30"
                }`}
              >
                <p className="text-lg">🚀</p>
                <p className="mt-2 text-sm font-bold text-white">Business Owner &amp; Creator</p>
                <p className="mt-1 text-xs leading-relaxed text-white/55">
                  Fokus hasil bisnis tanpa ribet coding: otomasi operasional, follow-up leads, &amp; konten.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setObAudience("builder")}
                className={`rounded-2xl border p-4 text-left transition ${
                  obAudience === "builder"
                    ? "border-[#00FF88] bg-[#00FF88]/10"
                    : "border-white/15 bg-black/25 hover:border-white/30"
                }`}
              >
                <p className="text-lg">⚡</p>
                <p className="mt-2 text-sm font-bold text-white">AI Builder &amp; Agency</p>
                <p className="mt-1 text-xs leading-relaxed text-white/55">
                  Fokus teknis: bangun AI Agent 24/7 di VPS, workflow automasi, &amp; jual jasa ke klien.
                </p>
              </button>
            </div>

            <label className="block">
              <span className="mb-1 block text-xs text-white/60">
                Target utama 30 hari ke depan (opsional)
              </span>
              <input
                type="text"
                value={obGoal}
                onChange={(e) => setObGoal(e.target.value)}
                placeholder="Mis. Bikin CS AI WhatsApp untuk toko online saya"
                className="input-dark w-full text-sm"
              />
            </label>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOnboardingOpen(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs text-white/60 hover:text-white"
              >
                Lewati dulu
              </button>
              <button
                type="submit"
                disabled={obSaving}
                className="rounded-xl bg-[#00FF88] px-5 py-2.5 text-xs font-bold text-[#050A07] hover:bg-[#5cffb3] disabled:opacity-50"
              >
                {obSaving ? "Menyimpan..." : "Simpan Jalur Belajar →"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
