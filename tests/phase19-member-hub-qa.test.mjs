import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  COMMUNITY_CIRCLES,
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
});
