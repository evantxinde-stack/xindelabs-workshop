import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  XP_RULES,
  LEVEL_PERKS,
  aiTutorBonusByLevel,
  aiTutorDailyLimit,
  computeBadges,
  computeDailyQuests,
  computeLeaderboard,
  computeLearningStreak,
} from "../src/lib/gamification.ts";

const root = process.cwd();

test("Phase 22: XP rules & level perks bonus AI Mentor quota", () => {
  assert.equal(XP_RULES.quiz_passed, 15);
  assert.ok(LEVEL_PERKS.length >= 3);

  assert.equal(aiTutorBonusByLevel(1), 0);
  assert.equal(aiTutorBonusByLevel(2), 0);
  assert.equal(aiTutorBonusByLevel(3), 5);
  assert.equal(aiTutorBonusByLevel(4), 5);
  assert.equal(aiTutorBonusByLevel(5), 10);

  // Single-class paid member scales 15 -> 20 (Lv.3) -> 25 (Lv.5)
  assert.equal(aiTutorDailyLimit("ai_agent", false, 1), 15);
  assert.equal(aiTutorDailyLimit("ai_agent", false, 3), 20);
  assert.equal(aiTutorDailyLimit("ai_agent", false, 5), 25);

  // Free member scales 3 -> 8 (Lv.3) -> 13 (Lv.5)
  assert.equal(aiTutorDailyLimit("free", false, 1), 3);
  assert.equal(aiTutorDailyLimit("free", false, 3), 8);
  assert.equal(aiTutorDailyLimit("free", false, 5), 13);

  // Inner / VIP / Admin stay unlimited
  assert.equal(aiTutorDailyLimit("inner", false, 1), null);
  assert.equal(aiTutorDailyLimit("vip", false, 1), null);
  assert.equal(aiTutorDailyLimit("free", true, 1), null);
});

test("Phase 22: computeLearningStreak calculates WIB consecutive days and 7-day strip", () => {
  const now = new Date("2026-12-17T10:00:00+07:00");
  const streak = computeLearningStreak(
    [
      "2026-12-17T08:00:00+07:00",
      "2026-12-16T21:00:00+07:00",
      "2026-12-15T19:00:00+07:00",
      "2026-12-10T10:00:00+07:00",
    ],
    now,
  );
  assert.equal(streak.currentStreak, 3);
  assert.equal(streak.longestStreak, 3);
  assert.equal(streak.activeToday, true);
  assert.equal(streak.weekDays.length, 7);
  assert.equal(streak.weekDays[6].isToday, true);
  assert.equal(streak.weekDays[6].active, true);
  assert.equal(streak.weekDays[5].active, true);
  assert.equal(streak.weekDays[4].active, true);
  assert.equal(streak.weekDays[3].active, false);

  // Broken streak (> 1 day gap) resets currentStreak to 0 but keeps longestStreak
  const broken = computeLearningStreak(
    ["2026-12-14T10:00:00+07:00", "2026-12-13T10:00:00+07:00"],
    now,
  );
  assert.equal(broken.currentStreak, 0);
  assert.equal(broken.longestStreak, 2);
  assert.equal(broken.activeToday, false);
});

test("Phase 22: computeDailyQuests & computeBadges evaluate unlock conditions", () => {
  const quests = computeDailyQuests({
    lessonsCompletedToday: 1,
    quizzesPassedToday: 0,
    communityActionsToday: 2,
  });
  assert.equal(quests.length, 3);
  assert.equal(quests.find((q) => q.id === "daily_lesson")?.done, true);
  assert.equal(quests.find((q) => q.id === "daily_quiz")?.done, false);
  assert.equal(quests.find((q) => q.id === "daily_community")?.done, true);

  const badges = computeBadges({
    lessonsDone: 5,
    currentStreak: 3,
    longestStreak: 3,
    quizzesPassed: 3,
    communityCount: 1,
    certificatesCount: 0,
  });
  assert.equal(badges.length, 6);
  assert.equal(badges.find((b) => b.id === "first_step")?.unlocked, true);
  assert.equal(badges.find((b) => b.id === "on_fire")?.unlocked, true);
  assert.equal(badges.find((b) => b.id === "fast_learner")?.unlocked, true);
  assert.equal(badges.find((b) => b.id === "quiz_master")?.unlocked, true);
  assert.equal(badges.find((b) => b.id === "active_circle")?.unlocked, true);
  assert.equal(badges.find((b) => b.id === "certified")?.unlocked, false);
});

test("Phase 22: computeLeaderboard includes quiz_passed bonus XP", () => {
  const lb = computeLeaderboard({
    members: [{ email: "budi@example.com", name: "Budi" }],
    progress: [{ email: "budi@example.com", completed: true }],
    certificates: [],
    posts: [],
    comments: [],
    quizPasses: {
      "budi@example.com": {
        "lesson-1": { score: 3, total: 3, passedAt: "2026-12-17T09:00:00Z" },
        "lesson-2": { score: 2, total: 3, passedAt: "2026-12-17T09:30:00Z" },
      },
    },
  });
  const entry = lb.byEmail.get("budi@example.com");
  assert.ok(entry);
  // 1 lesson (20) + 2 quizzes (30) = 50 XP -> Lv.2 Apprentice
  assert.equal(entry.xp, 50);
  assert.equal(entry.level, 2);
  assert.equal(entry.quizzesPassed, 2);
});

test("Phase 22: Interactive gamification files & Course Player wiring exist", () => {
  const quizApi = fs.readFileSync(
    path.join(root, "src/app/api/member/lesson-quiz/route.ts"),
    "utf8",
  );
  assert.match(quizApi, /lesson_quiz_cache/);
  assert.match(quizApi, /member_quiz_passes/);
  assert.match(quizApi, /XP_RULES\.quiz_passed/);

  const player = fs.readFileSync(
    path.join(root, "src/app/learn/course/[slug]/player.tsx"),
    "utf8",
  );
  assert.match(player, /CelebrationOverlay/);
  assert.match(player, /LessonQuizPanel/);
  assert.match(player, /Kuis Cepat/);
  assert.match(player, /Misi Praktik Episode/);

  const hub = fs.readFileSync(
    path.join(root, "src/app/learn/dashboard/member-hub.tsx"),
    "utf8",
  );
  assert.match(hub, /learning streak/);
  assert.match(hub, /misi harian/);
  assert.match(hub, /koleksi lencana/);
});
