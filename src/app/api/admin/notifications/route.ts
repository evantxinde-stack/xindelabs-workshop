import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { admin } from "@/lib/supabase/server";
import { isAdminRequest } from "@/lib/admin-session";
import { parseJsonValue } from "@/lib/content";
import {
  normalizeNotifications,
  type MemberNotification,
  type NotificationTarget,
} from "@/lib/notifications";

const NOTIF_KEY = "member_notifications";

async function loadAll(): Promise<MemberNotification[]> {
  const { data } = await admin.from("settings").select("value").eq("key", NOTIF_KEY).maybeSingle();
  return normalizeNotifications(parseJsonValue(data?.value));
}

async function saveAll(list: MemberNotification[]) {
  const trimmed = list.slice(0, 50);
  const { error } = await admin
    .from("settings")
    .upsert({ key: NOTIF_KEY, value: JSON.stringify(trimmed) }, { onConflict: "key" });
  return error;
}

export async function GET(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const data = await loadAll();
  return NextResponse.json({ data });
}

export async function POST(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const title = String(body?.title || "").trim();
  const message = String(body?.body || "").trim();
  const link = String(body?.link || "").trim();
  const circle = String(body?.circle || "all") as NotificationTarget;

  if (!title || !message) {
    return NextResponse.json({ error: "Judul dan isi notifikasi wajib diisi" }, { status: 400 });
  }

  const item: MemberNotification = {
    id: randomUUID(),
    title,
    body: message,
    link,
    circle,
    created_at: new Date().toISOString(),
  };

  const existing = await loadAll();
  const error = await saveAll([item, ...existing]);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ data: item }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  if (!(await isAdminRequest(req))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id wajib" }, { status: 400 });

  const existing = await loadAll();
  const filtered = existing.filter((n) => n.id !== id);
  const error = await saveAll(filtered);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  return NextResponse.json({ deleted: true });
}
