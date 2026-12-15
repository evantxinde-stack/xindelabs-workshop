import { admin } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/admin-auth";
import { parseJsonValue } from "@/lib/content";
import { normalizePlatformConfig } from "@/lib/learning-paths";
import PlatformEditor from "./editor";

export const dynamic = "force-dynamic";

export default async function AdminPlatformPage() {
  await requireAdmin();

  const [{ data: configRow }, { data: classes }] = await Promise.all([
    admin.from("settings").select("value").eq("key", "platform_learning_config").maybeSingle(),
    admin.from("classes").select("id,slug,title,product_type,is_published").order("sort_order"),
  ]);

  const initialConfig = normalizePlatformConfig(parseJsonValue(configRow?.value));

  return <PlatformEditor initialConfig={initialConfig} classes={classes ?? []} />;
}
