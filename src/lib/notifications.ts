import type { CircleSlug } from "./community";

export type NotificationTarget = "all" | CircleSlug;

export type MemberNotification = {
  id: string;
  title: string;
  body: string;
  link: string;
  circle: NotificationTarget;
  created_at: string;
};

export type MemberNotificationPref = {
  enabled: boolean;
  last_read_at: string | null;
};

const VALID_TARGETS: NotificationTarget[] = [
  "all",
  "connect-circle",
  "ai-agent-circle",
  "inner-circle",
  "vip-circle",
];

export function normalizeNotifications(raw: unknown): MemberNotification[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => {
      const target = String(item.circle ?? "all") as NotificationTarget;
      return {
        id: String(item.id ?? ""),
        title: String(item.title ?? "").trim(),
        body: String(item.body ?? "").trim(),
        link: String(item.link ?? "").trim(),
        circle: VALID_TARGETS.includes(target) ? target : "all",
        created_at: String(item.created_at ?? new Date().toISOString()),
      };
    })
    .filter((n) => n.id && n.title)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function normalizeNotificationPref(raw: unknown): MemberNotificationPref {
  if (!raw || typeof raw !== "object") {
    return { enabled: true, last_read_at: null };
  }
  const obj = raw as Record<string, unknown>;
  return {
    enabled: obj.enabled === false ? false : true,
    last_read_at: typeof obj.last_read_at === "string" ? obj.last_read_at : null,
  };
}

export function filterNotificationsForMember(
  all: MemberNotification[],
  allowedCircles: CircleSlug[],
  pref: MemberNotificationPref,
): { items: MemberNotification[]; unreadCount: number } {
  const items = all.filter(
    (n) => n.circle === "all" || allowedCircles.includes(n.circle as CircleSlug),
  );
  if (!pref.enabled) {
    return { items, unreadCount: 0 };
  }
  const lastRead = pref.last_read_at ? Date.parse(pref.last_read_at) : 0;
  const unreadCount = items.filter((n) => {
    const ts = Date.parse(n.created_at);
    return Number.isFinite(ts) ? ts > lastRead : false;
  }).length;
  return { items, unreadCount };
}
