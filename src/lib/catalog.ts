import { admin } from "@/lib/supabase/server";
import { parseJsonValue } from "@/lib/content";
import { normalizeProductMeta } from "@/lib/product-meta";

// Catalog rows + which sales page (if any) should be the detail destination.
// Unlisted products (hide_from_catalog = true) are excluded from public catalog listings
// while remaining purchasable via direct /checkout/[slug] or custom /p/[slug] pages.
export async function loadCatalog(types?: string[]) {
  let query = admin
    .from("classes")
    .select(
      "id,slug,title,description,price,annual_price,lifetime_price,early_bird_price,early_bird_until,early_bird_quota,product_type,is_published,sort_order,cover_image",
    )
    .eq("is_published", true);
  if (types) query = query.in("product_type", types);
  const [{ data }, { data: pages }, { data: eb }, { data: metaSetting }] = await Promise.all([
    query.order("sort_order"),
    admin
      .from("sales_page_config")
      .select("class_id,slug,is_default,updated_at")
      .not("class_id", "is", null)
      .order("is_default", { ascending: false })
      .order("updated_at", { ascending: false }),
    admin.from("orders").select("class_id").eq("early_bird", true).eq("status", "paid"),
    admin.from("settings").select("value").eq("key", "product_catalog_meta").maybeSingle(),
  ]);
  const metaMap = (parseJsonValue(metaSetting?.value) || {}) as Record<string, unknown>;
  const byClass = new Map<string, string>();
  (pages ?? []).forEach((p: any) => {
    if (!byClass.has(p.class_id)) byClass.set(p.class_id, p.slug);
  });
  const used = new Map<string, number>();
  (eb ?? []).forEach((o: any) => used.set(o.class_id, (used.get(o.class_id) || 0) + 1));
  return (data ?? [])
    .filter((x: any) => !normalizeProductMeta(metaMap[x.id] ?? metaMap[x.slug], x.product_type).hide_from_catalog)
    .map((x: any) => ({
      ...x,
      sales_page_slug: byClass.get(x.id) ?? null,
      early_bird_used: used.get(x.id) || 0,
    }));
}
