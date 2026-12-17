export const XP_RULES = {
  lesson_completed: 20,
  quiz_passed: 15,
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

export type LevelPerk = {
  level: number;
  title: string;
  reward: string;
  icon: string;
};

export const LEVEL_PERKS: LevelPerk[] = [
  { level: 2, title: "Apprentice", reward: "Badge Apprentice & nama sorotan di Circle", icon: "✨" },
  { level: 3, title: "Builder", reward: "+5 Kuota AI Mentor/hari otomatis", icon: "🤖" },
  { level: 5, title: "Architect", reward: "+10 Kuota AI Mentor/hari & Status Elite", icon: "⚡" },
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
  quizzesPassed?: number;
};

export type StreakDay = {
  dateKey: string;
  label: string;
  active: boolean;
  isToday: boolean;
};

export type LearningStreakInfo = {
  currentStreak: number;
  longestStreak: number;
  activeToday: boolean;
  weekDays: StreakDay[];
};

export type DailyQuestItem = {
  id: string;
  icon: string;
  title: string;
  xp: number;
  done: boolean;
};

export type MemberBadgeItem = {
  id: string;
  icon: string;
  title: string;
  requirement: string;
  unlocked: boolean;
  progressText: string;
};

export type QuizPassRecord = {
  score: number;
  total: number;
  passedAt?: string;
};

export type MemberQuizPassesMap = Record<string, Record<string, QuizPassRecord>>;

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

/** Convert Date or ISO timestamp into WIB (UTC+7) YYYY-MM-DD key. */
export function toWibDateKey(input: Date | string): string | null {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  const wibMs = d.getTime() + 7 * 60 * 60 * 1000;
  return new Date(wibMs).toISOString().slice(0, 10);
}

function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + deltaDays));
  return dt.toISOString().slice(0, 10);
}

const DAY_LABELS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function weekdayLabelFromKey(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return DAY_LABELS_ID[dt.getUTCDay()] ?? "";
}

/**
 * Compute daily learning streak (WIB UTC+7) from ISO timestamps (lesson completions, quiz passes, etc.).
 */
export function computeLearningStreak(
  activityDates: (string | null | undefined)[],
  now: Date = new Date(),
): LearningStreakInfo {
  const todayKey = toWibDateKey(now) || new Date().toISOString().slice(0, 10);
  const yesterdayKey = addDaysToDateKey(todayKey, -1);

  const uniqueDays = new Set<string>();
  for (const raw of activityDates) {
    if (!raw) continue;
    const key = toWibDateKey(raw);
    if (key && key <= todayKey) uniqueDays.add(key);
  }

  const activeToday = uniqueDays.has(todayKey);

  // Current streak: count backwards from today (if active today) or yesterday (grace period until end of today)
  let currentStreak = 0;
  let cursor = activeToday ? todayKey : uniqueDays.has(yesterdayKey) ? yesterdayKey : null;
  while (cursor && uniqueDays.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  // Longest streak across all unique active days
  const sortedDays = Array.from(uniqueDays).sort();
  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < sortedDays.length; i++) {
    if (i === 0 || addDaysToDateKey(sortedDays[i - 1], 1) === sortedDays[i]) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
  }

  // Last 7 days ending today
  const weekDays: StreakDay[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const key = addDaysToDateKey(todayKey, offset);
    weekDays.push({
      dateKey: key,
      label: weekdayLabelFromKey(key),
      active: uniqueDays.has(key),
      isToday: offset === 0,
    });
  }

  return { currentStreak, longestStreak, activeToday, weekDays };
}

export function computeDailyQuests(input: {
  lessonsCompletedToday: number;
  quizzesPassedToday: number;
  communityActionsToday: number;
}): DailyQuestItem[] {
  return [
    {
      id: "daily_lesson",
      icon: "🎬",
      title: "Tuntaskan 1 Episode hari ini",
      xp: XP_RULES.lesson_completed,
      done: input.lessonsCompletedToday >= 1,
    },
    {
      id: "daily_quiz",
      icon: "🎮",
      title: "Lulus 1 Kuis Cepat Episode",
      xp: XP_RULES.quiz_passed,
      done: input.quizzesPassedToday >= 1,
    },
    {
      id: "daily_community",
      icon: "💬",
      title: "Aktif di Circle atau Diskusi",
      xp: XP_RULES.discussion_reply,
      done: input.communityActionsToday >= 1,
    },
  ];
}

export function computeBadges(input: {
  lessonsDone: number;
  currentStreak: number;
  longestStreak: number;
  quizzesPassed: number;
  communityCount: number;
  certificatesCount: number;
}): MemberBadgeItem[] {
  const bestStreak = Math.max(input.currentStreak, input.longestStreak);
  return [
    {
      id: "first_step",
      icon: "🚀",
      title: "First Step",
      requirement: "Selesaikan 1 episode pertama",
      unlocked: input.lessonsDone >= 1,
      progressText: `${Math.min(1, input.lessonsDone)}/1 ep`,
    },
    {
      id: "on_fire",
      icon: "🔥",
      title: "On Fire",
      requirement: "Belajar 3 hari berturut-turut",
      unlocked: bestStreak >= 3,
      progressText: `${Math.min(3, bestStreak)}/3 hari`,
    },
    {
      id: "fast_learner",
      icon: "⚡",
      title: "Fast Learner",
      requirement: "Selesaikan 5 episode",
      unlocked: input.lessonsDone >= 5,
      progressText: `${Math.min(5, input.lessonsDone)}/5 ep`,
    },
    {
      id: "quiz_master",
      icon: "🧠",
      title: "Quiz Master",
      requirement: "Lulus 3 Kuis Cepat",
      unlocked: input.quizzesPassed >= 3,
      progressText: `${Math.min(3, input.quizzesPassed)}/3 kuis`,
    },
    {
      id: "active_circle",
      icon: "💬",
      title: "Active Circle",
      requirement: "Posting atau diskusi pertama",
      unlocked: input.communityCount >= 1,
      progressText: `${Math.min(1, input.communityCount)}/1 aksi`,
    },
    {
      id: "certified",
      icon: "🏆",
      title: "Certified",
      requirement: "Klaim 1 sertifikat kelulusan",
      unlocked: input.certificatesCount >= 1,
      progressText: `${Math.min(1, input.certificatesCount)}/1 sertifikat`,
    },
  ];
}

export function computeLeaderboard(input: {
  members: { email?: string | null; name?: string | null }[];
  progress: { email?: string | null; completed?: boolean | null }[];
  certificates: { email?: string | null }[];
  posts: { author_email?: string | null; author_name?: string | null }[];
  comments: { author_email?: string | null; author_name?: string | null }[];
  discussions?: { author_email?: string | null; author_name?: string | null }[];
  quizPasses?: MemberQuizPassesMap;
  limit?: number;
}): {
  top: LeaderboardEntry[];
  byEmail: Map<string, LeaderboardEntry>;
} {
  const stats = new Map<
    string,
    {
      email: string;
      name: string;
      xp: number;
      lessonsDone: number;
      postsCount: number;
      quizzesPassed: number;
    }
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
        quizzesPassed: 0,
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
  if (input.quizPasses && typeof input.quizPasses === "object") {
    for (const [rawEmail, lessonsObj] of Object.entries(input.quizPasses)) {
      if (!lessonsObj || typeof lessonsObj !== "object") continue;
      const count = Object.keys(lessonsObj).length;
      if (count <= 0) continue;
      const e = touch(rawEmail);
      if (e) {
        e.xp += count * XP_RULES.quiz_passed;
        e.quizzesPassed += count;
      }
    }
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
        quizzesPassed: s.quizzesPassed,
      };
    })
    .sort((a, b) => b.xp - a.xp || b.lessonsDone - a.lessonsDone || a.name.localeCompare(b.name));

  const byEmail = new Map<string, LeaderboardEntry>();
  for (const entry of allEntries) byEmail.set(entry.email, entry);

  const limit = input.limit ?? 10;
  const top = allEntries.filter((e) => e.xp > 0).slice(0, limit);
  return { top, byEmail };
}

/** Bonus daily AI Tutor quota unlocked by XP Level. */
export function aiTutorBonusByLevel(level: number): number {
  if (level >= 5) return 10;
  if (level >= 3) return 5;
  return 0;
}

/** Daily AI Tutor quota by member role + XP level perks (null = unlimited). */
export function aiTutorDailyLimit(role: string, isAdmin?: boolean, level = 1): number | null {
  if (isAdmin || role === "admin" || role === "vip" || role === "inner") {
    return null; // Unlimited for Inner Circle, VIP Circle, & Admin
  }
  const bonus = aiTutorBonusByLevel(level);
  if (role === "ai_agent" || role === "custom") {
    return 15 + bonus; // Single-course paid members (15 -> 20 at Lv.3 -> 25 at Lv.5)
  }
  return 3 + bonus; // Free / Connect Circle trial (3 -> 8 at Lv.3 -> 13 at Lv.5)
}
