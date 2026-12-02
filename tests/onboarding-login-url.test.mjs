import assert from "node:assert/strict";
import fs from "node:fs";

// Member-facing onboarding email login must point at the LMS login page,
// never the old app root (xindelabs-workshop.vercel.app/login).
const CORRECT_LOGIN = "https://learn.xindelabs.web.id/learn/login";

// 1. n8n workflow export: the auto-email node contains the correct login URL
//    and no bare old-app-root login link.
const raw = JSON.parse(fs.readFileSync("n8n-workflow-mayar-callback.json", "utf8"));
const wf = Array.isArray(raw) ? raw[0] : raw;
const emailPrep = wf.nodes.find((n) => n.name === "Code: Siapkan Data untuk Auto Email")?.parameters?.jsCode || "";
assert.match(emailPrep, new RegExp(CORRECT_LOGIN.replace(/[/.]/g, "\\$&")));
assert.ok(!/https:\/\/xindelabs-workshop\.vercel\.app\/login/.test(emailPrep), "old login URL must be gone");

// 2. Server email vars: {{lms_url}} resolves to the LMS login page.
const emailSrc = fs.readFileSync("src/lib/email.ts", "utf8");
const lmsUrlLine = emailSrc.split("\n").find((l) => l.includes("lms_url:"));
assert.ok(lmsUrlLine, "lms_url var must exist");
assert.match(lmsUrlLine, /\/learn\/login/, "lms_url must end with /learn/login");
assert.ok(!lmsUrlLine.includes("xindelabs-workshop.vercel.app"), "lms_url must not default to old app root");

// 3. Provisioning response: lms_url returned by provisionLmsAccess points at the login page.
const lmsSrc = fs.readFileSync("src/lib/lms.ts", "utf8");
const lmsConst = lmsSrc.split("\n").slice(0, 10).join("\n");
assert.match(lmsConst, /NEXT_PUBLIC_LMS_URL/, "LMS_URL must derive from env");
assert.match(lmsConst, /\/learn\/login/, "LMS_URL must be the login page URL");
assert.ok(!lmsConst.includes("xindelabs-workshop.vercel.app"), "LMS_URL must not default to old app root");

console.log("onboarding login URL contract passed");
