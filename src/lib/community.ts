export type CircleSlug =
  | "connect-circle"
  | "ai-agent-circle"
  | "inner-circle"
  | "vip-circle";

export type MemberRoleKey = "admin" | "vip" | "inner" | "ai_agent" | "connect";

export type CircleDef = {
  slug: CircleSlug;
  name: string;
  shortDesc: string;
  unlockHint: string;
};

export const COMMUNITY_CIRCLES: CircleDef[] = [
  {
    slug: "connect-circle",
    name: "Connect Circle",
    shortDesc: "Ruang perkenalan, networking, dan diskusi umum semua member.",
    unlockHint: "Terbuka untuk semua member XindeLabs.",
  },
  {
    slug: "ai-agent-circle",
    name: "AI Agent Circle",
    shortDesc: "Diskusi teknis, showcase workflow, dan troubleshooting kelas AI Agent.",
    unlockHint: "Terbuka untuk member Kelas AI Agent, Inner Circle (Lifetime), dan VIP Circle.",
  },
  {
    slug: "inner-circle",
    name: "Inner Circle",
    shortDesc: "Ruang eksklusif member Lifetime & All-Access untuk kolaborasi tingkat lanjut.",
    unlockHint: "Khusus member Lifetime (Inner Circle) dan VIP Circle.",
  },
  {
    slug: "vip-circle",
    name: "VIP Circle",
    shortDesc: "Ruang prioritas mentoring 1-on-1 dan review sistem bisnis langsung.",
    unlockHint: "Khusus member VIP Circle & Inner Circle.",
  },
];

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
  isAdmin?: boolean;
}): ResolvedMemberAccess {
  if (input.isAdmin) {
    return {
      role: "admin",
      badge: "ADMIN",
      allowedCircles: ["connect-circle", "ai-agent-circle", "inner-circle", "vip-circle"],
    };
  }

  const m = input.member;
  const revoked = m?.billing_status === "revoked";
  const ownedSlugs = (input.ownedClassSlugs ?? []).map((s) => s.toLowerCase());
  const productCircles = input.ownedProductCircles ?? [];
  const hasExplicitCircles = productCircles.length > 0;
  const rawProduct = String(m?.product ?? "").toLowerCase();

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
      allowedCircles: ["connect-circle", "ai-agent-circle", "inner-circle", "vip-circle"],
    };
  }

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
      allowedCircles: ["connect-circle", "ai-agent-circle", "inner-circle", "vip-circle"],
    };
  }

  const hasAiAgentCircle =
    !revoked &&
    (productCircles.includes("ai-agent-circle") ||
      (!hasExplicitCircles &&
        (ownedSlugs.some((s) => /hermes|agent|ai|byopa|workshop/.test(s)) ||
          ownedSlugs.length > 0 ||
          /hermes|agent|byopa/.test(rawProduct))));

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
  return "border-white/15 bg-white/5 text-white/60";
}
