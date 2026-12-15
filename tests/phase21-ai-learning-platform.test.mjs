import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_PLATFORM_CONFIG,
  canAccessVaultItem,
  normalizePlatformConfig,
} from "../src/lib/learning-paths.ts";

const root = process.cwd();

test("learning-paths defaults provide dual-audience tracks (Business Owner & AI Builder)", () => {
  const cfg = normalizePlatformConfig({});
  assert.equal(cfg.learning_paths.length, 2);
  assert.ok(cfg.learning_paths.some((p) => p.audience === "business"));
  assert.ok(cfg.learning_paths.some((p) => p.audience === "builder"));
  assert.ok(cfg.prompt_vault.length >= 3);
  assert.ok(cfg.pricing.inner_annual_price.length > 0);
  assert.ok(cfg.pricing.inner_lifetime_price.length > 0);
});

test("Prompt Vault tier gating enforces free, paid, inner, vip, and admin access", () => {
  const freeItem = { access: "free" };
  const paidItem = { access: "paid" };
  const innerItem = { access: "inner" };

  // Connect (free) member
  const freeUser = { role: "connect", hasOwnedClasses: false };
  assert.equal(canAccessVaultItem(freeItem, freeUser), true);
  assert.equal(canAccessVaultItem(paidItem, freeUser), false);
  assert.equal(canAccessVaultItem(innerItem, freeUser), false);

  // Single-course paid member
  const paidUser = { role: "ai_agent", hasOwnedClasses: true };
  assert.equal(canAccessVaultItem(freeItem, paidUser), true);
  assert.equal(canAccessVaultItem(paidItem, paidUser), true);
  assert.equal(canAccessVaultItem(innerItem, paidUser), false);

  // Inner Circle & VIP & Admin unlock all
  assert.equal(canAccessVaultItem(innerItem, { role: "inner", hasOwnedClasses: true }), true);
  assert.equal(canAccessVaultItem(innerItem, { role: "vip", hasOwnedClasses: false }), true);
  assert.equal(canAccessVaultItem(innerItem, { role: "connect", hasOwnedClasses: false, isAdmin: true }), true);
});

test("Fase 1 routes, Admin Platform link, Onboarding, and Pricing page exist", () => {
  assert.ok(fs.existsSync(path.join(root, "src/app/learn/pricing/page.tsx")));
  assert.ok(fs.existsSync(path.join(root, "src/app/admin/platform/page.tsx")));
  assert.ok(fs.existsSync(path.join(root, "src/app/api/member/onboarding/route.ts")));
  assert.ok(fs.existsSync(path.join(root, "src/app/api/admin/platform-config/route.ts")));

  const sidebarSrc = fs.readFileSync(path.join(root, "src/components/AdminSidebar.tsx"), "utf8");
  assert.match(sidebarSrc, /\/admin\/platform/);

  const hubSrc = fs.readFileSync(path.join(root, "src/app/learn/dashboard/member-hub.tsx"), "utf8");
  assert.match(hubSrc, /\/api\/member\/onboarding/);
  assert.match(hubSrc, /prompt &amp; workflow vault/i);
  assert.match(hubSrc, /\/learn\/pricing/);

  assert.ok(DEFAULT_PLATFORM_CONFIG.pricing.inner_features.length > 0);
});
