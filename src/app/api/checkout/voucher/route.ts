import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { applyDiscount, normalizeVoucherType } from "@/lib/checkout";
import type { LmsTier } from "@/lib/mayar";

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => null);
  const code = typeof b?.code === "string" ? b.code.trim().toUpperCase() : "";
  const baseAmount = Number(b?.amount);
  const product = typeof b?.product === "string" ? b.product : "";
  const tier: LmsTier | undefined =
    product === "fast_track"
      ? b?.tier === "lifetime" || b?.payment_option === "lifetime"
        ? "lifetime"
        : "yearly"
      : undefined;

  if (!code) {
    return NextResponse.json(
      { valid: false, error: "Masukkan kode voucher terlebih dahulu" },
      { status: 400 },
    );
  }

  const { data: v, error } = await admin
    .from("vouchers")
    .select(
      "id,code,type,discount_type,value,discount_value,tier,max_uses,used_count,active,is_active,expires_at,starts_at",
    )
    .eq("code", code)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { valid: false, error: "Gagal mengecek voucher. Coba lagi." },
      { status: 500 },
    );
  }

  const voucherType = normalizeVoucherType(v?.type ?? v?.discount_type);
  if (!v || !voucherType) {
    return NextResponse.json(
      { valid: false, error: "Kode voucher tidak ditemukan atau tidak valid" },
      { status: 400 },
    );
  }
  if ((v.active ?? v.is_active ?? true) === false) {
    return NextResponse.json(
      { valid: false, error: "Kode voucher sudah tidak aktif" },
      { status: 400 },
    );
  }
  if (v.starts_at && new Date(v.starts_at) > new Date()) {
    return NextResponse.json(
      { valid: false, error: "Kode voucher belum mulai berlaku" },
      { status: 400 },
    );
  }
  if (v.expires_at && new Date(v.expires_at) < new Date()) {
    return NextResponse.json(
      { valid: false, error: "Kode voucher sudah kedaluwarsa" },
      { status: 400 },
    );
  }
  if (v.max_uses !== null && v.used_count >= v.max_uses) {
    return NextResponse.json(
      { valid: false, error: "Kuota voucher sudah habis" },
      { status: 400 },
    );
  }
  if (tier && v.tier && v.tier !== "all" && v.tier !== tier) {
    return NextResponse.json(
      { valid: false, error: "Voucher tidak berlaku untuk paket ini" },
      { status: 400 },
    );
  }

  const safeBase = Number.isFinite(baseAmount) && baseAmount >= 0 ? baseAmount : 0;
  const rawValue = Number(v.value ?? v.discount_value ?? 0);
  const finalAmount = applyDiscount(safeBase, { type: voucherType, value: rawValue });
  const discount = Math.max(0, safeBase - finalAmount);

  return NextResponse.json({
    valid: true,
    code,
    type: voucherType,
    value: rawValue,
    discount,
    finalAmount,
  });
}
