import { admin } from "@/lib/supabase/server";
import { parseJsonValue } from "@/lib/content";
import { normalizeProductMeta } from "@/lib/product-meta";
import SalesPageEditor from "./editor";

export const dynamic = "force-dynamic";

export default async function SalesPagesPage() {
  const [{ data: configs }, { data: classes }, { data: lessonRows }, { data: metaSetting }] =
    await Promise.all([
      admin.from("sales_page_config").select("*").order("updated_at", { ascending: false }),
      admin.from("classes").select("*").order("title"),
      admin.from("lessons").select("id,title,class_id,sort_order").order("sort_order"),
      admin.from("settings").select("value").eq("key", "product_catalog_meta").maybeSingle(),
    ]);

  const metaMap = (parseJsonValue(metaSetting?.value) || {}) as Record<string, unknown>;
  const enrichedClasses = (classes ?? []).map((c: any) => {
    const meta = normalizeProductMeta(metaMap[c.id] ?? metaMap[c.slug], c.product_type);
    return { ...c, _unlisted: meta.hide_from_catalog, _meta: meta };
  });

  const lessons: Record<string, unknown[]> = {};
  for (const row of lessonRows ?? []) {
    const k = (row as any).class_id;
    if (k) (lessons[k] ||= []).push(row);
  }
  return (
    <>
      <header className="mb-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#00ff88]">
          // landing &amp; checkout page builder
        </p>
        <h1 className="mt-1 text-2xl font-bold">Sales &amp; Checkout Page Builder</h1>
        <p className="mt-1 max-w-2xl text-sm text-white/50">
          Buat landing page atau halaman checkout khusus upsell (termasuk untuk produk Unlisted), susun section drag-and-drop, dan lihat live preview real-time.
        </p>
      </header>
      <SalesPageEditor initial={configs ?? []} classes={enrichedClasses} lessons={lessons} />
    </>
  );
}
