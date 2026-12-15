import { admin } from "@/lib/supabase/server";
import { parseJsonValue } from "@/lib/content";
import { normalizePlatformConfig } from "@/lib/learning-paths";
import { getSiteConfig } from "@/lib/site-config.server";
import { LearnShell } from "../catalog";
import PricingClient from "./pricing-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pricing & Membership — XindeLabs AI Learning Platform",
  description:
    "Bandingkan paket Gratis (Connect Circle), Single Course, Inner Circle All-Access (Annual & Lifetime), dan Group Coaching / VIP 1-on-1.",
};

export default async function LearnPricingPage() {
  const [{ data: configRow }, site] = await Promise.all([
    admin.from("settings").select("value").eq("key", "platform_learning_config").maybeSingle(),
    getSiteConfig(),
  ]);

  const platform = normalizePlatformConfig(parseJsonValue(configRow?.value));
  const waHref = `https://wa.me/${site.global.wa_admin_number.replace(/\D/g, "")}`;

  return (
    <LearnShell>
      <PricingClient pricing={platform.pricing} waHref={waHref} />
    </LearnShell>
  );
}
