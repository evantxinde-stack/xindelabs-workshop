import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  aiTutorDailyLimit,
  computeLeaderboard,
  levelFromXp,
} from "../src/lib/gamification.ts";
import { resolveAiProvider } from "../src/lib/ai-provider.ts";

const root = process.cwd();

test("gamification levels scale from Lv.1 Explorer to Lv.9 Grandmaster", () => {
  const lv1 = levelFromXp(0);
  assert.equal(lv1.level, 1);
  assert.equal(lv1.title, "Explorer");

  const lv3 = levelFromXp(140);
  assert.equal(lv3.level, 3);
  assert.equal(lv3.title, "Builder");

  const lv9 = levelFromXp(3000);
  assert.equal(lv9.level, 9);
  assert.equal(lv9.title, "Grandmaster");
  assert.equal(lv9.nextLevelXp, null);
  assert.equal(lv9.progressPct, 100);
});

test("computeLeaderboard ranks members by XP from lessons, certificates, and community", () => {
  const { top } = computeLeaderboard({
    members: [
      { email: "a@x.com", name: "Andi" },
      { email: "b@x.com", name: "Budi" },
    ],
    progress: [
      { email: "a@x.com", completed: true },
      { email: "b@x.com", completed: true },
      { email: "b@x.com", completed: true },
    ],
    certificates: [{ email: "b@x.com" }],
    posts: [{ author_email: "a@x.com", author_name: "Andi" }],
    comments: [],
  });

  assert.equal(top[0].email, "b@x.com");
  assert.equal(top[0].xp, 140); // 2*20 + 100
  assert.equal(top[1].email, "a@x.com");
  assert.equal(top[1].xp, 35); // 20 + 15
});

test("AI Tutor daily quota scales by tier (Free 3, Single 15, Inner/VIP/Admin unlimited)", () => {
  assert.equal(aiTutorDailyLimit("connect"), 3);
  assert.equal(aiTutorDailyLimit("ai_agent"), 15);
  assert.equal(aiTutorDailyLimit("custom"), 15);
  assert.equal(aiTutorDailyLimit("inner"), null);
  assert.equal(aiTutorDailyLimit("vip"), null);
  assert.equal(aiTutorDailyLimit("connect", true), null);
});

test("Netflix Classroom, Cinema Course Player, AI Tutor API, and Q&A Auto-Email are wired", () => {
  const hubSrc = fs.readFileSync(
    path.join(root, "src/app/learn/dashboard/member-hub.tsx"),
    "utf8",
  );
  assert.match(hubSrc, /NetflixShelf/);
  assert.match(hubSrc, /Lanjutkan Menonton/);
  assert.match(hubSrc, /Leaderboard Top/);

  const playerSrc = fs.readFileSync(
    path.join(root, "src/app/learn/course/[slug]/player.tsx"),
    "utf8",
  );
  assert.match(playerSrc, /Cinema Mode/);
  assert.match(playerSrc, /\/api\/member\/ai-tutor/);
  assert.match(playerSrc, /Tanya AI Mentor/);

  const adminQaSrc = fs.readFileSync(
    path.join(root, "src/app/api/admin/discussions/route.ts"),
    "utf8",
  );
  assert.match(adminQaSrc, /sendQaReplyEmail/);
});

test("resolveAiProvider supports OpenRouter, OpenAI, Anthropic, Groq, DeepSeek, Gemini, and Custom", () => {
  assert.equal(resolveAiProvider({}), null);
  assert.equal(resolveAiProvider({ OPENROUTER_API_KEY: "sk-or-1" })?.provider, "openrouter");
  assert.equal(resolveAiProvider({ OPENAI_API_KEY: "sk-1" })?.provider, "openai");
  assert.equal(resolveAiProvider({ ANTHROPIC_API_KEY: "sk-ant-1" })?.provider, "anthropic");
  assert.equal(resolveAiProvider({ GROQ_API_KEY: "gsk-1" })?.provider, "groq");
  assert.equal(resolveAiProvider({ DEEPSEEK_API_KEY: "ds-1" })?.provider, "deepseek");
  assert.equal(resolveAiProvider({ GEMINI_API_KEY: "gm-1" })?.provider, "gemini");

  const custom = resolveAiProvider({
    AI_TUTOR_BASE_URL: "https://api.z.ai/v1/",
    AI_TUTOR_API_KEY: "z-key",
    AI_TUTOR_MODEL: "glm-4.5-air",
  });
  assert.equal(custom?.provider, "custom");
  assert.equal(custom?.baseUrl, "https://api.z.ai/v1");
  assert.equal(custom?.model, "glm-4.5-air");
});
