"use client";

import { useState } from "react";
import Link from "next/link";
import type { PlatformPricingConfig } from "@/lib/learning-paths";

export default function PricingClient({
  pricing,
  waHref,
}: {
  pricing: PlatformPricingConfig;
  waHref: string;
}) {
  const [innerMode, setInnerMode] = useState<"annual" | "lifetime">("annual");

  return (
    <div className="space-y-12">
      {/* Header */}
      <section className="mx-auto max-w-3xl text-center">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#00FF88]">
          {pricing.eyebrow}
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-5xl">
          {pricing.headline}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-white/60 sm:text-base">
          {pricing.subheadline}
        </p>

        {/* Dual Option Toggle for Inner Circle */}
        <div className="mt-7 inline-flex items-center gap-1 rounded-full border border-[#00FF88]/30 bg-[#0A140E] p-1">
          <button
            type="button"
            onClick={() => setInnerMode("annual")}
            className={`rounded-full px-4 py-2 font-mono text-xs font-semibold transition ${
              innerMode === "annual"
                ? "bg-[#00FF88] text-[#050A07]"
                : "text-white/65 hover:text-white"
            }`}
          >
            Inner Circle · Annual
          </button>
          <button
            type="button"
            onClick={() => setInnerMode("lifetime")}
            className={`rounded-full px-4 py-2 font-mono text-xs font-semibold transition ${
              innerMode === "lifetime"
                ? "bg-[#00FF88] text-[#050A07]"
                : "text-white/65 hover:text-white"
            }`}
          >
            Inner Circle · Lifetime (Terbatas)
          </button>
        </div>
      </section>

      {/* 4-Layer Value Ladder Grid */}
      <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {/* Layer 0: Free */}
        <article className="flex flex-col rounded-3xl border border-white/10 bg-[#0A140E] p-6">
          <span className="font-mono text-[10px] uppercase tracking-wider text-white/45">
            LAYER 0 · MULAI GRATIS
          </span>
          <h2 className="mt-2 text-xl font-bold text-white">Connect Circle</h2>
          <p className="mt-1 text-xs text-white/50">
            Masuk komunitas, coba panduan &amp; prompt gratis tanpa biaya.
          </p>
          <div className="mt-5 border-y border-white/10 py-4">
            <p className="font-mono text-3xl font-bold text-white">Gratis</p>
            <p className="mt-1 font-mono text-[11px] text-white/40">selamanya</p>
          </div>
          <ul className="mt-5 flex-1 space-y-2.5 text-xs leading-relaxed text-white/70">
            {pricing.free_features.map((f, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-[#00FF88]">✓</span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/learn/login"
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl border border-white/20 px-4 py-2.5 text-xs font-bold text-white transition hover:border-[#00FF88] hover:text-[#00FF88]"
          >
            Masuk Gratis →
          </Link>
        </article>

        {/* Layer 1: Single Course */}
        <article className="flex flex-col rounded-3xl border border-white/15 bg-[#0A140E] p-6">
          <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
            LAYER 1 · SEKALI BAYAR
          </span>
          <h2 className="mt-2 text-xl font-bold text-white">Single Skill Course</h2>
          <p className="mt-1 text-xs text-white/50">
            Pilih 1 kelas spesifik yang paling kamu butuhkan sekarang.
          </p>
          <div className="mt-5 border-y border-white/10 py-4">
            <p className="font-mono text-3xl font-bold text-white">{pricing.single_price_label}</p>
            <p className="mt-1 font-mono text-[11px] text-white/40">lifetime per kelas</p>
          </div>
          <ul className="mt-5 flex-1 space-y-2.5 text-xs leading-relaxed text-white/70">
            {pricing.single_features.map((f, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-[#00FF88]">✓</span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/learn/kelas"
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl border border-cyan-400/45 bg-cyan-400/10 px-4 py-2.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-400 hover:text-[#050A07]"
          >
            Pilih Kelas di Katalog →
          </Link>
        </article>

        {/* Layer 2: Inner Circle (Highlighted Dual Option) */}
        <article className="relative flex flex-col rounded-3xl border-2 border-[#00FF88] bg-[#0B1F16] p-6 shadow-[0_0_50px_-15px_rgba(0,255,136,0.4)]">
          <span className="absolute -top-3 right-5 rounded-full bg-[#00FF88] px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#050A07]">
            Paling Populer
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#00FF88]">
            LAYER 2 · ALL-ACCESS PASS
          </span>
          <h2 className="mt-2 text-xl font-bold text-white">Inner Circle</h2>
          <p className="mt-1 text-xs text-white/60">
            Buka seluruh kelas, seluruh Circle, dan seluruh Prompt Vault.
          </p>
          <div className="mt-5 border-y border-[#00FF88]/20 py-4">
            <p className="font-mono text-3xl font-bold text-[#00FF88]">
              {innerMode === "annual" ? pricing.inner_annual_price : pricing.inner_lifetime_price}
            </p>
            <p className="mt-1 font-mono text-[11px] text-white/55">
              {innerMode === "annual"
                ? pricing.inner_annual_period
                : pricing.inner_lifetime_period}
            </p>
            {innerMode === "lifetime" && pricing.inner_lifetime_note ? (
              <p className="mt-2 text-[11px] text-[#00FF88]/85">{pricing.inner_lifetime_note}</p>
            ) : null}
          </div>
          <ul className="mt-5 flex-1 space-y-2.5 text-xs leading-relaxed text-white/85">
            {pricing.inner_features.map((f, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-[#00FF88]">✓</span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <a
            href={innerMode === "annual" ? pricing.inner_annual_href : pricing.inner_lifetime_href}
            className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-[#00FF88] px-4 py-3 text-xs font-bold text-[#050A07] transition hover:bg-[#5cffb3]"
          >
            {innerMode === "annual"
              ? "Gabung Inner Circle (Annual) →"
              : "Ambil Inner Circle (Lifetime) →"}
          </a>
        </article>

        {/* Layer 3: Group Coaching & VIP */}
        <article className="flex flex-col rounded-3xl border border-amber-400/35 bg-[#0A140E] p-6">
          <span className="font-mono text-[10px] uppercase tracking-wider text-amber-300">
            LAYER 3 · HIGH-TOUCH &amp; B2B
          </span>
          <h2 className="mt-2 text-xl font-bold text-white">Coaching &amp; VIP</h2>
          <p className="mt-1 text-xs text-white/50">
            Pendampingan langsung bangun sistem AI &amp; funnel untuk bisnismu.
          </p>
          <div className="mt-5 border-y border-white/10 py-4">
            <p className="font-mono text-3xl font-bold text-amber-300">{pricing.vip_price_label}</p>
            <p className="mt-1 font-mono text-[11px] text-white/40">cohort / 1-on-1 · slot terbatas</p>
          </div>
          <ul className="mt-5 flex-1 space-y-2.5 text-xs leading-relaxed text-white/70">
            {pricing.vip_features.map((f, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-amber-300">✓</span>
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6 space-y-2">
            <Link
              href={pricing.vip_href}
              className="inline-flex w-full items-center justify-center rounded-xl border border-amber-400/50 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400 hover:text-[#050A07]"
            >
              Lihat Slot VIP &amp; Coaching →
            </Link>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center rounded-xl border border-white/10 px-4 py-2 text-[11px] text-white/55 hover:text-white"
            >
              Konsultasi B2B via WhatsApp ↗
            </a>
          </div>
        </article>
      </section>
    </div>
  );
}
