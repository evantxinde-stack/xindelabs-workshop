import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  collectIncludedClassIds,
  isPackageAccessProduct,
  normalizeProductMeta,
} from "../src/lib/product-meta.ts";
import {
  BLOCK_CATALOG,
  checkoutPagePresetBlocks,
  createBlock,
} from "../src/lib/sales-blocks.ts";

const root = process.cwd();

test("product-meta supports hide_from_catalog (Unlisted) flag", () => {
  const def = normalizeProductMeta({}, "course");
  assert.equal(def.hide_from_catalog, false);

  const unlisted = normalizeProductMeta({ hide_from_catalog: true }, "bundle");
  assert.equal(unlisted.hide_from_catalog, true);
});

test("catalog and member dashboard exclude unlisted products from public/locked lists", () => {
  const catalogSrc = fs.readFileSync(path.join(root, "src/lib/catalog.ts"), "utf8");
  assert.match(catalogSrc, /hide_from_catalog/);

  const dashSrc = fs.readFileSync(
    path.join(root, "src/app/learn/dashboard/page.tsx"),
    "utf8",
  );
  assert.match(dashSrc, /hide_from_catalog/);
});

test("sales-blocks includes Checkout Form drag-and-drop block and Checkout Page preset", () => {
  assert.ok(BLOCK_CATALOG.some((b) => b.type === "checkout"));

  const blk = createBlock("checkout");
  assert.equal(blk.type, "checkout");
  assert.equal(blk.data.show_voucher, true);
  assert.equal(blk.data.show_discord, true);
  assert.equal(blk.data.show_bump, true);
  assert.ok(Array.isArray(blk.data.trust_badges));

  const preset = checkoutPagePresetBlocks("Paket Upsell Modul 5");
  assert.ok(preset.some((b) => b.type === "checkout"));
  assert.ok(preset.some((b) => b.type === "hero"));
});

test("Sales Page builder editor and public renderer wire Checkout Form block", () => {
  const editorSrc = fs.readFileSync(
    path.join(root, "src/app/admin/sales-pages/editor.tsx"),
    "utf8",
  );
  assert.match(editorSrc, /Buat Checkout Page/);
  assert.match(editorSrc, /case "checkout":/);

  const clientSrc = fs.readFileSync(
    path.join(root, "src/app/p/[slug]/sales-page-client.tsx"),
    "utf8",
  );
  assert.match(clientSrc, /case "checkout":/);
  assert.match(clientSrc, /<CheckoutForm/);
});

test("Group Coaching / bundle included_class_ids unlocks selected courses for package buyers", () => {
  const meta = normalizeProductMeta(
    { included_class_ids: ["cls-ai-agent", "cls-n8n", "cls-ai-agent"] },
    "vip",
  );
  assert.deepEqual(meta.included_class_ids, ["cls-ai-agent", "cls-n8n"]);

  const unlocked = collectIncludedClassIds(
    [{ id: "pkg-coaching", slug: "group-coaching-1", product_type: "vip" }],
    { "pkg-coaching": { included_class_ids: ["cls-ai-agent", "cls-n8n"] } },
  );
  assert.equal(unlocked.has("cls-ai-agent"), true);
  assert.equal(unlocked.has("cls-n8n"), true);
  assert.equal(unlocked.has("cls-other"), false);

  assert.equal(
    isPackageAccessProduct(
      { id: "pkg-coaching", slug: "group-coaching-1", product_type: "vip" },
      { "pkg-coaching": { included_class_ids: ["cls-ai-agent"] } },
    ),
    true,
  );
  assert.equal(
    isPackageAccessProduct(
      { id: "cls-ai-agent", slug: "ai-agent", product_type: "course" },
      {},
    ),
    false,
  );
});
