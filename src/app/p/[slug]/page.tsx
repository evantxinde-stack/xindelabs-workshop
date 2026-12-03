import { notFound } from "next/navigation";
import { admin } from "@/lib/supabase/server";
import { parseJsonValue } from "@/lib/content";
import { normalizeProductMeta } from "@/lib/product-meta";
import { bumpOffer } from "@/lib/checkout";
import { getBlocksFromConfig } from "@/lib/sales-blocks";
import { learnMember } from "@/app/learn/access";
import { SalesPageClient } from "./sales-page-client";

export const dynamic = "force-dynamic";

// A slug matches either a configured sales page or a product slug, so every
// product has a working detail page before marketing adds variants.
export default async function SalesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data: configured } = await admin
    .from("sales_page_config")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();
  const { data: product } = configured?.class_id
    ? await admin.from("classes").select("*").eq("id", configured.class_id).maybeSingle()
    : await admin.from("classes").select("*").eq("slug", slug).eq("is_published", true).maybeSingle();
  if (!product) notFound();

  const config = configured ?? {
    slug,
    class_id: product.id,
    headline: product.title,
    subheadline: product.description,
    vsl_youtube_id: product.trailer_youtube_id,
    countdown_type: "none",
    countdown_ends_at: null,
    countdown_duration_minutes: 0,
    sales_notification_enabled: false,
    sales_notification_config: {},
    faq_items: [],
  };

  // Collect any override product_class_id used in drag-and-drop Checkout blocks
  const builderBlocks = getBlocksFromConfig(config) ?? [];
  const extraClassIds = Array.from(
    new Set(
      builderBlocks
        .filter((b) => b.type === "checkout" && b.data?.product_class_id)
        .map((b) => String(b.data.product_class_id))
        .filter((id) => id && id !== product.id),
    ),
  );

  const [{ data: lessons }, { count }, { data: metaSetting }, { data: extraProducts }, { member }] =
    await Promise.all([
      admin.from("lessons").select("id,title,sort_order").eq("class_id", product.id).order("sort_order"),
      admin
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("class_id", product.id)
        .eq("early_bird", true)
        .eq("status", "paid"),
      admin.from("settings").select("value").eq("key", "product_catalog_meta").maybeSingle(),
      extraClassIds.length
        ? admin.from("classes").select("*").in("id", extraClassIds)
        : Promise.resolve({ data: [] }),
      learnMember(),
    ]);

  const metaMap = (parseJsonValue(metaSetting?.value) || {}) as Record<string, unknown>;
  function attachMeta(cls: any) {
    const productMeta = normalizeProductMeta(metaMap[cls.id] ?? metaMap[cls.slug], cls.product_type);
    const baseBump = bumpOffer(cls);
    const bump = baseBump
      ? {
          amount: baseBump.amount,
          title: baseBump.title,
          description: productMeta.bump_description || null,
          strikePrice: productMeta.bump_strike_price || null,
        }
      : undefined;
    return { ...cls, _bump: bump };
  }

  const primaryProduct = attachMeta({ ...product, early_bird_used: count ?? 0 });
  const allProducts = [primaryProduct, ...(extraProducts ?? []).map(attachMeta)];

  const isActiveMember = Boolean(member && member.billing_status !== "revoked");
  const leadRow = member?.email
    ? (
        await admin
          .from("leads")
          .select("name,email,whatsapp")
          .eq("email", member.email)
          .maybeSingle()
      ).data
    : null;
  const memberDefaults = member?.email
    ? {
        name: leadRow?.name || member.name || "",
        email: leadRow?.email || member.email || "",
        whatsapp: leadRow?.whatsapp || "",
      }
    : undefined;

  return (
    <SalesPageClient
      config={config}
      product={primaryProduct}
      lessons={lessons ?? []}
      allProducts={allProducts}
      memberDefaults={memberDefaults}
      isActiveMember={isActiveMember}
    />
  );
}
