export type DefaultCircleSlug =
  | "connect-circle"
  | "ai-agent-circle"
  | "inner-circle"
  | "vip-circle";

export type CircleSlug = DefaultCircleSlug | (string & {});

export type MemberRoleKey = "admin" | "vip" | "inner" | "ai_agent" | "custom" | "connect";

export type CircleDef = {
  slug: CircleSlug;
  name: string;
  shortDesc: string;
  unlockHint: string;
  isDefault?: boolean;
};

export const COMMUNITY_CIRCLES: CircleDef[] = [
  {
    slug: "connect-circle",
    name: "Connect Circle",
    shortDesc: "Ruang perkenalan, networking, dan diskusi umum semua member.",
    unlockHint: "Terbuka untuk semua member XindeLabs.",
    isDefault: true,
  },
  {
    slug: "ai-agent-circle",
    name: "AI Agent Circle",
    shortDesc: "Diskusi teknis, showcase workflow, dan troubleshooting kelas AI Agent.",
    unlockHint: "Terbuka untuk member Kelas AI Agent, Inner Circle (Lifetime), dan VIP Circle.",
    isDefault: true,
  },
  {
    slug: "inner-circle",
    name: "Inner Circle",
    shortDesc: "Ruang eksklusif member Lifetime & All-Access untuk kolaborasi tingkat lanjut.",
    unlockHint: "Khusus member Lifetime (Inner Circle) dan VIP Circle.",
    isDefault: true,
  },
  {
    slug: "vip-circle",
    name: "VIP Circle",
    shortDesc: "Ruang prioritas mentoring 1-on-1 dan review sistem bisnis langsung.",
    unlockHint: "Khusus member VIP Circle & Inner Circle.",
    isDefault: true,
  },
];

export function slugifyCircleName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function normalizeCustomCircles(raw: unknown): CircleDef[] {
  if (!Array.isArray(raw)) return [];
  const defaultSlugs = new Set(COMMUNITY_CIRCLES.map((c) => c.slug));
  const seen = new Set<string>();
  const out: CircleDef[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const name = String(obj.name ?? "").trim();
    const slug = slugifyCircleName(String(obj.slug ?? name));
    if (!slug || !name || defaultSlugs.has(slug) || seen.has(slug)) continue;
    seen.add(slug);
    out.push({
      slug,
      name,
      shortDesc:
        String(obj.shortDesc ?? "").trim() ||
        `Ruang diskusi khusus member ${name}.`,
      unlockHint:
        String(obj.unlockHint ?? "").trim() ||
        `Terbuka untuk pembeli produk ${name}, Inner Circle (Lifetime), dan VIP Circle.`,
      isDefault: false,
    });
  }
  return out;
}

export function mergeCommunityCircles(customRaw: unknown): CircleDef[] {
  return [...COMMUNITY_CIRCLES, ...normalizeCustomCircles(customRaw)];
}

export type ResolvedMemberAccess = {
  role: MemberRoleKey;
  badge: string;
  allowedCircles: CircleSlug[];
};

export function resolveMemberCommunityAccess(input: {
  member?: {
    tier?: string | null;
    is_vip?: boolean | null;
    is_all_access?: boolean | null;
    payment_option?: string | null;
    billing_status?: string | null;
    product?: string | null;
    owned_classes?: string[] | null;
  } | null;
  ownedClassSlugs?: string[];
  ownedProductCircles?: CircleSlug[];
  allCircles?: CircleDef[];
  isAdmin?: boolean;
}): ResolvedMemberAccess {
  const catalog = input.allCircles?.length ? input.allCircles : COMMUNITY_CIRCLES;
  const allSlugs = catalog.map((c) => c.slug);

  if (input.isAdmin) {
    return {
      role: "admin",
      badge: "ADMIN",
      allowedCircles: allSlugs,
    };
  }

  const m = input.member;
  const revoked = m?.billing_status === "revoked";
  const ownedSlugs = (input.ownedClassSlugs ?? []).map((s) => s.toLowerCase());
  const productCircles = Array.from(
    new Set((input.ownedProductCircles ?? []).map((s) => String(s).trim().toLowerCase()).filter(Boolean)),
  );
  const hasExplicitCircles = productCircles.length > 0;
  const rawProduct = String(m?.product ?? "").toLowerCase();

  // VIP Circle (1-on-1 mentoring) gets ALL circles including custom circles
  const isVip =
    !revoked &&
    Boolean(
      m?.is_vip ||
        productCircles.includes("vip-circle") ||
        /vip|mentoring/.test(rawProduct),
    );
  if (isVip) {
    return {
      role: "vip",
      badge: "VIP Circle",
      allowedCircles: allSlugs,
    };
  }

  // Inner Circle (Lifetime All-Access / paket lifetime) gets ALL circles including custom circles
  const isInnerCircle =
    !revoked &&
    Boolean(
      m?.is_all_access ||
        productCircles.includes("inner-circle") ||
        (!hasExplicitCircles && (m?.tier === "lifetime" || m?.payment_option === "lifetime")),
    );
  if (isInnerCircle) {
    return {
      role: "inner",
      badge: "Inner Circle",
      allowedCircles: allSlugs,
    };
  }

  if (!revoked && hasExplicitCircles) {
    const allowed = Array.from(new Set<CircleSlug>(["connect-circle", ...productCircles]));
    const nonConnect = productCircles.filter((c) => c !== "connect-circle");
    if (nonConnect.length > 0) {
      const primarySlug = nonConnect.includes("ai-agent-circle") ? "ai-agent-circle" : nonConnect[0];
      const def = catalog.find((c) => c.slug === primarySlug);
      return {
        role: primarySlug === "ai-agent-circle" ? "ai_agent" : "custom",
        badge: def?.name || primarySlug,
        allowedCircles: allowed,
      };
    }
    return {
      role: "connect",
      badge: "Connect Circle",
      allowedCircles: allowed,
    };
  }

  // Fallback for legacy callers without product_catalog_meta circles
  const hasAiAgentCircle =
    !revoked &&
    (ownedSlugs.some((s) => /hermes|agent|ai|byopa|workshop/.test(s)) ||
      ownedSlugs.length > 0 ||
      /hermes|agent|byopa/.test(rawProduct));

  if (hasAiAgentCircle) {
    return {
      role: "ai_agent",
      badge: "AI Agent Circle",
      allowedCircles: ["connect-circle", "ai-agent-circle"],
    };
  }

  return {
    role: "connect",
    badge: "Connect Circle",
    allowedCircles: ["connect-circle"],
  };
}

export function canAccessCircle(
  access: ResolvedMemberAccess,
  circle: string,
): boolean {
  return access.allowedCircles.includes(circle as CircleSlug);
}

export function badgeStyle(badge: string, isAdmin?: boolean): string {
  if (isAdmin || badge === "ADMIN") {
    return "border-[#00FF88]/60 bg-[#00FF88]/20 text-[#00FF88]";
  }
  if (badge === "VIP Circle") {
    return "border-amber-400/50 bg-amber-400/15 text-amber-300";
  }
  if (badge === "Inner Circle") {
    return "border-emerald-400/50 bg-emerald-400/15 text-emerald-300";
  }
  if (badge === "AI Agent Circle") {
    return "border-cyan-400/45 bg-cyan-400/15 text-cyan-300";
  }
  if (badge === "Connect Circle") {
    return "border-white/15 bg-white/5 text-white/60";
  }
  // Custom Circle badge
  return "border-violet-400/45 bg-violet-400/15 text-violet-200";
}
