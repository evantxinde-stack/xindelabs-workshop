import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  COMMUNITY_CIRCLES,
  mergeCommunityCircles,
  resolveMemberCommunityAccess,
  canAccessCircle,
} from "../src/lib/community.ts";

const root = process.cwd();

test("community RBAC: member without paid class gets Connect Circle only", () => {
  const access = resolveMemberCommunityAccess({ member: null, ownedClassSlugs: [] });
  assert.equal(access.role, "connect");
  assert.equal(access.badge, "Connect Circle");
  assert.deepEqual(access.allowedCircles, ["connect-circle"]);
  assert.equal(canAccessCircle(access, "connect-circle"), true);
  assert.equal(canAccessCircle(access, "ai-agent-circle"), false);
  assert.equal(canAccessCircle(access, "inner-circle"), false);
  assert.equal(canAccessCircle(access, "vip-circle"), false);
});

test("community RBAC: AI Agent class member gets Connect + AI Agent Circle", () => {
  const access = resolveMemberCommunityAccess({
    member: { tier: "annual", billing_status: "active" },
    ownedClassSlugs: ["byopa-ai-agent"],
  });
  assert.equal(access.role, "ai_agent");
  assert.equal(access.badge, "AI Agent Circle");
  assert.deepEqual(access.allowedCircles, ["connect-circle", "ai-agent-circle"]);
  assert.equal(canAccessCircle(access, "ai-agent-circle"), true);
  assert.equal(canAccessCircle(access, "inner-circle"), false);
});

test("community RBAC: Lifetime / All-Access member gets Inner Circle badge and ALL circles", () => {
  const access = resolveMemberCommunityAccess({
    member: { tier: "lifetime", is_all_access: true, billing_status: "active" },
    ownedClassSlugs: ["byopa-ai-agent"],
  });
  assert.equal(access.role, "inner");
  assert.equal(access.badge, "Inner Circle");
  assert.equal(access.allowedCircles.length, COMMUNITY_CIRCLES.length);
  assert.equal(canAccessCircle(access, "inner-circle"), true);
  assert.equal(canAccessCircle(access, "vip-circle"), true);
});

test("community RBAC: VIP member gets VIP Circle badge and ALL circles", () => {
  const access = resolveMemberCommunityAccess({
    member: { is_vip: true, billing_status: "active" },
    ownedClassSlugs: [],
  });
  assert.equal(access.role, "vip");
  assert.equal(access.badge, "VIP Circle");
  assert.equal(access.allowedCircles.length, COMMUNITY_CIRCLES.length);
});

test("community RBAC: Admin gets ADMIN badge and ALL circles", () => {
  const access = resolveMemberCommunityAccess({ isAdmin: true });
  assert.equal(access.role, "admin");
  assert.equal(access.badge, "ADMIN");
  assert.equal(access.allowedCircles.length, COMMUNITY_CIRCLES.length);
});

test("community RBAC: revoked member falls back to Connect Circle only", () => {
  const access = resolveMemberCommunityAccess({
    member: { tier: "lifetime", is_vip: true, billing_status: "revoked" },
    ownedClassSlugs: ["byopa-ai-agent"],
  });
  assert.equal(access.role, "connect");
  assert.deepEqual(access.allowedCircles, ["connect-circle"]);
});

test("site-config includes safe checkout & member_hub defaults and merges partial overrides", () => {
  const cfgSrc = fs.readFileSync(path.join(root, "src/lib/site-config.ts"), "utf8");
  assert.match(cfgSrc, /show_discord_field:\s*true/);
  assert.match(cfgSrc, /show_voucher_field:\s*true/);
  assert.match(cfgSrc, /pay_button_label:/);
  assert.match(cfgSrc, /member_hub:/);
  assert.match(cfgSrc, /about_highlights:/);
  assert.match(cfgSrc, /community_name:/);
});

test("Member Area has 4 Skool tabs, Course Player has per-lesson Q&A, Admin has Discussions inbox", () => {
  const hubSrc = fs.readFileSync(
    path.join(root, "src/app/learn/dashboard/member-hub.tsx"),
    "utf8",
  );
  assert.match(hubSrc, /Community/);
  assert.match(hubSrc, /Classroom/);
  assert.match(hubSrc, /Resources/);
  assert.match(hubSrc, /About/);

  const playerSrc = fs.readFileSync(
    path.join(root, "src/app/learn/course/[slug]/player.tsx"),
    "utf8",
  );
  assert.match(playerSrc, /\/api\/member\/lesson-qa/);
  assert.match(playerSrc, /Tanya & Diskusi Materi/i);

  const sidebarSrc = fs.readFileSync(
    path.join(root, "src/components/AdminSidebar.tsx"),
    "utf8",
  );
  assert.match(sidebarSrc, /\/admin\/discussions/);

  const panduanSrc = fs.readFileSync(
    path.join(root, "src/app/learn/panduan/page.tsx"),
    "utf8",
  );
  assert.doesNotMatch(panduanSrc, /redirect\("\/learn\/login"\)/);
});

test("community RBAC: per-product Tag Level controls single-payment lifetime course access without breaking existing Inner Circle", () => {
  // Single-payment course (tier: lifetime, is_all_access: false) tagged ai-agent-circle
  const singleAiAgent = resolveMemberCommunityAccess({
    member: { tier: "lifetime", payment_option: "lifetime", is_all_access: false, billing_status: "active" },
    ownedClassSlugs: ["kelas-bangun-hermes-agent"],
    ownedProductCircles: ["ai-agent-circle"],
  });
  assert.equal(singleAiAgent.role, "ai_agent");
  assert.equal(singleAiAgent.badge, "AI Agent Circle");
  assert.deepEqual(singleAiAgent.allowedCircles, ["connect-circle", "ai-agent-circle"]);

  // Existing lifetime Inner Circle member (is_all_access: true) still gets Inner Circle + all circles
  const existingInner = resolveMemberCommunityAccess({
    member: { tier: "lifetime", is_all_access: true, billing_status: "active" },
    ownedClassSlugs: ["kelas-bangun-hermes-agent"],
    ownedProductCircles: ["ai-agent-circle"],
  });
  assert.equal(existingInner.role, "inner");
  assert.equal(existingInner.badge, "Inner Circle");
  assert.equal(existingInner.allowedCircles.length, COMMUNITY_CIRCLES.length);
});

test("community RBAC: custom product circles open for product buyer, Inner Circle (Lifetime), and VIP Circle only", () => {
  const allCircles = mergeCommunityCircles([
    { name: "SaaS Builder Circle", shortDesc: "Diskusi produk SaaS" },
  ]);
  assert.equal(allCircles.length, COMMUNITY_CIRCLES.length + 1);

  // Buyer of SaaS Builder product gets Connect + SaaS Builder Circle only
  const saasBuyer = resolveMemberCommunityAccess({
    member: { tier: "lifetime", is_all_access: false, billing_status: "active" },
    ownedClassSlugs: ["kelas-saas-builder"],
    ownedProductCircles: ["saas-builder-circle"],
    allCircles,
  });
  assert.equal(saasBuyer.badge, "SaaS Builder Circle");
  assert.equal(canAccessCircle(saasBuyer, "connect-circle"), true);
  assert.equal(canAccessCircle(saasBuyer, "saas-builder-circle"), true);
  assert.equal(canAccessCircle(saasBuyer, "ai-agent-circle"), false);
  assert.equal(canAccessCircle(saasBuyer, "inner-circle"), false);

  // AI Agent buyer cannot access SaaS Builder Circle
  const aiBuyer = resolveMemberCommunityAccess({
    member: { tier: "lifetime", is_all_access: false, billing_status: "active" },
    ownedProductCircles: ["ai-agent-circle"],
    allCircles,
  });
  assert.equal(canAccessCircle(aiBuyer, "saas-builder-circle"), false);

  // Inner Circle (Lifetime All-Access) gets ALL including SaaS Builder Circle
  const inner = resolveMemberCommunityAccess({
    member: { tier: "lifetime", is_all_access: true, billing_status: "active" },
    allCircles,
  });
  assert.equal(canAccessCircle(inner, "saas-builder-circle"), true);

  // VIP Circle (1-on-1 mentoring) gets ALL including SaaS Builder Circle
  const vip = resolveMemberCommunityAccess({
    member: { is_vip: true, billing_status: "active" },
    allCircles,
  });
  assert.equal(canAccessCircle(vip, "saas-builder-circle"), true);
});
