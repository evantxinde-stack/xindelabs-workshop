export const XP_RULES = {
  lesson_completed: 20,
  certificate_claimed: 100,
  community_post: 15,
  discussion_reply: 10,
} as const;

export const LEVEL_THRESHOLDS: { level: number; minXp: number; title: string }[] = [
  { level: 1, minXp: 0, title: "Explorer" },
  { level: 2, minXp: 40, title: "Apprentice" },
  { level: 3, minXp: 120, title: "Builder" },
  { level: 4, minXp: 250, title: "Automator" },
  { level: 5, minXp: 450, title: "Architect" },
  { level: 6, minXp: 750, title: "Strategist" },
  { level: 7, minXp: 1150, title: "Pioneer" },
  { level: 8, minXp: 1650, title: "Master" },
  { level: 9, minXp: 2300, title: "Grandmaster" },
];

export type MemberLevelInfo = {
  xp: number;
  level: number;
  title: string;
  nextLevelXp: number | null;
  progressPct: number;
};

export type LeaderboardEntry = {
  email: string;
  name: string;
  xp: number;
  level: number;
  title: string;
  lessonsDone: number;
  postsCount: number;
};

export function levelFromXp(xp: number): MemberLevelInfo {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  let current = LEVEL_THRESHOLDS[0];
  let next: (typeof LEVEL_THRESHOLDS)[number] | null = LEVEL_THRESHOLDS[1] ?? null;

  for (let i = 0; i < LEVEL_THRESHOLDS.length; i++) {
    if (safeXp >= LEVEL_THRESHOLDS[i].minXp) {
      current = LEVEL_THRESHOLDS[i];
      next = LEVEL_THRESHOLDS[i + 1] ?? null;
    }
  }

  const progressPct = next
    ? Math.min(
        100,
        Math.max(
          0,
          Math.round(((safeXp - current.minXp) / Math.max(1, next.minXp - current.minXp)) * 100),
        ),
      )
    : 100;

  return {
    xp: safeXp,
    level: current.level,
    title: current.title,
    nextLevelXp: next ? next.minXp : null,
    progressPct,
  };
}

export function computeLeaderboard(input: {
  members: { email?: string | null; name?: string | null }[];
  progress: { email?: string | null; completed?: boolean | null }[];
  certificates: { email?: string | null }[];
  posts: { author_email?: string | null; author_name?: string | null }[];
  comments: { author_email?: string | null; author_name?: string | null }[];
  discussions?: { author_email?: string | null; author_name?: string | null }[];
  limit?: number;
}): {
  top: LeaderboardEntry[];
  byEmail: Map<string, LeaderboardEntry>;
} {
  const stats = new Map<
    string,
    { email: string; name: string; xp: number; lessonsDone: number; postsCount: number }
  >();

  const touch = (rawEmail?: string | null, rawName?: string | null) => {
    const email = String(rawEmail || "").trim().toLowerCase();
    if (!email || email === "admin@xindelabs.web.id") return null;
    let entry = stats.get(email);
    if (!entry) {
      const fallbackName = email.split("@")[0];
      entry = {
        email,
        name: String(rawName || "").trim() || fallbackName,
        xp: 0,
        lessonsDone: 0,
        postsCount: 0,
      };
      stats.set(email, entry);
    } else if (rawName && rawName.trim() && entry.name === email.split("@")[0]) {
      entry.name = rawName.trim();
    }
    return entry;
  };

  for (const m of input.members) {
    touch(m.email, m.name);
  }
  for (const p of input.progress) {
    if (p.completed === false) continue;
    const e = touch(p.email);
    if (e) {
      e.xp += XP_RULES.lesson_completed;
      e.lessonsDone += 1;
    }
  }
  for (const c of input.certificates) {
    const e = touch(c.email);
    if (e) e.xp += XP_RULES.certificate_claimed;
  }
  for (const post of input.posts) {
    const e = touch(post.author_email, post.author_name);
    if (e) {
      e.xp += XP_RULES.community_post;
      e.postsCount += 1;
    }
  }
  for (const cm of input.comments) {
    const e = touch(cm.author_email, cm.author_name);
    if (e) e.xp += XP_RULES.discussion_reply;
  }
  for (const d of input.discussions ?? []) {
    const e = touch(d.author_email, d.author_name);
    if (e) e.xp += XP_RULES.discussion_reply;
  }

  const allEntries: LeaderboardEntry[] = Array.from(stats.values())
    .map((s) => {
      const lv = levelFromXp(s.xp);
      return {
        email: s.email,
        name: s.name,
        xp: s.xp,
        level: lv.level,
        title: lv.title,
        lessonsDone: s.lessonsDone,
        postsCount: s.postsCount,
      };
    })
    .sort((a, b) => b.xp - a.xp || b.lessonsDone - a.lessonsDone || a.name.localeCompare(b.name));

  const byEmail = new Map<string, LeaderboardEntry>();
  for (const entry of allEntries) byEmail.set(entry.email, entry);

  const limit = input.limit ?? 10;
  const top = allEntries.filter((e) => e.xp > 0).slice(0, limit);
  return { top, byEmail };
}

/** Daily AI Tutor quota by member role (null = unlimited). */
export function aiTutorDailyLimit(role: string, isAdmin?: boolean): number | null {
  if (isAdmin || role === "admin" || role === "vip" || role === "inner") {
    return null; // Unlimited for Inner Circle, VIP Circle, & Admin
  }
  if (role === "ai_agent" || role === "custom") {
    return 15; // Single-course paid members
  }
  return 3; // Free / Connect Circle trial
}
