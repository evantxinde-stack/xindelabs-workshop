import Link from "next/link";
import { LearnShell } from "../catalog";
import { admin } from "@/lib/supabase/server";
import { parseJsonValue } from "@/lib/content";
import { getSiteConfig } from "@/lib/site-config.server";
import { mergeCommunityCircles } from "@/lib/community";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Panduan Mulai Cepat — XindeLabs",
  description:
    "Panduan mulai cepat Member Area XindeLabs: peta belajar, cara akses Classroom, Community Circles, dan tanya jawab langsung.",
};

const STEPS = [
  {
    num: "01",
    title: "Masuk ke Member Area",
    desc: "Login di /learn/login menggunakan email yang dipakai saat mendaftar atau membeli kelas. Belum punya kelas berbayar? Kamu tetap bisa masuk dan bergabung di Connect Circle.",
    href: "/learn/dashboard",
    cta: "Buka Member Area →",
  },
  {
    num: "02",
    title: "Mulai Belajar di Tab Classroom",
    desc: "Semua kelas & workshop yang sudah kamu miliki tampil di tab Classroom lengkap dengan progress bar otomatis dan sertifikat saat 100% selesai.",
    href: "/learn/dashboard?tab=classroom",
    cta: "Lihat Classroom →",
  },
  {
    num: "03",
    title: "Diskusi & Networking di Tab Community",
    desc: "Setiap produk memberi akses ke Circle sesuai levelnya (Connect Circle, AI Agent Circle, Inner Circle, atau VIP Circle). Gunakan ruang ini untuk kenalan, showcase, dan diskusi.",
    href: "/learn/dashboard?tab=community",
    cta: "Buka Community →",
  },
  {
    num: "04",
    title: "Tanya Langsung di Tiap Materi",
    desc: "Menemui kendala atau error di salah satu bab? Scroll ke bagian 'Tanya & Diskusi Materi' di bawah video/teks bab tersebut — pertanyaanmu langsung masuk ke inbox Admin untuk dibantu jawab.",
    href: "/learn/kelas",
    cta: "Lihat Katalog Kelas →",
  },
];

export default async function PanduanMulaiCepatPage() {
  const [site, { data: circlesSetting }] = await Promise.all([
    getSiteConfig(),
    admin.from("settings").select("value").eq("key", "community_circles").maybeSingle(),
  ]);
  const circles = mergeCommunityCircles(parseJsonValue(circlesSetting?.value));
  const waHref = `https://wa.me/${site.global.wa_admin_number.replace(/\D/g, "")}`;
  const extraResources = site.member_hub.resources.filter(
    (r) => !r.url.includes("/learn/panduan"),
  );

  return (
    <LearnShell>
      <div className="mx-auto max-w-4xl space-y-10">
        {/* Hero */}
        <section className="rounded-3xl border border-[#163020] bg-[#0A140E] p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#00FF88]/40 bg-[#00FF88]/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
              // panduan mulai cepat · akses terbuka
            </span>
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Panduan Mulai Cepat {site.member_hub.community_name}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-white/65 sm:text-base">
            {site.member_hub.about_description}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/learn/dashboard"
              className="rounded-xl bg-[#00FF88] px-5 py-2.5 text-sm font-bold text-[#050A07] transition hover:bg-[#5cffb3]"
            >
              Masuk Member Area →
            </Link>
            <Link
              href="/learn/kelas"
              className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white/80 transition hover:border-[#00FF88]/50 hover:text-[#00FF88]"
            >
              Jelajahi Katalog Kelas
            </Link>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white/70 transition hover:border-[#00FF88]/50 hover:text-[#00FF88]"
            >
              Tanya Admin (WA) ↗
            </a>
          </div>
        </section>

        {/* 4-Step Roadmap */}
        <section>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#00FF88]">
            // langkah awal
          </p>
          <h2 className="mt-2 text-2xl font-bold text-white">4 Langkah Mulai Belajar</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {STEPS.map((s) => (
              <div
                key={s.num}
                className="flex flex-col rounded-2xl border border-[#163020] bg-[#0B1F16]/70 p-5"
              >
                <span className="font-mono text-xs font-bold text-[#00FF88]">STEP {s.num}</span>
                <h3 className="mt-2 text-lg font-bold text-white">{s.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-white/65">{s.desc}</p>
                <Link
                  href={s.href}
                  className="mt-4 inline-block font-mono text-xs font-semibold text-[#00FF88] hover:underline"
                >
                  {s.cta}
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Circles Overview */}
        <section>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#00FF88]">
            // community circles
          </p>
          <h2 className="mt-2 text-2xl font-bold text-white">Level Akses Komunitas</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {circles.map((c) => (
              <div
                key={c.slug}
                className="rounded-2xl border border-white/10 bg-[#0A140E] p-5"
              >
                <p className="font-mono text-xs font-bold text-[#00FF88]"># {c.name}</p>
                <p className="mt-2 text-sm text-white/75">{c.shortDesc}</p>
                <p className="mt-2 font-mono text-[11px] text-white/45">{c.unlockHint}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Additional Resources from Site Settings */}
        {extraResources.length > 0 ? (
          <section>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#00FF88]">
              // tautan penting
            </p>
            <h2 className="mt-2 text-2xl font-bold text-white">Resource Tambahan</h2>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {extraResources.map((res, idx) => (
                <a
                  key={`${res.url}-${idx}`}
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0B1F16] p-4 transition hover:border-[#00FF88]/50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{res.title}</p>
                    {res.description ? (
                      <p className="mt-1 line-clamp-2 text-xs text-white/55">{res.description}</p>
                    ) : null}
                  </div>
                  <span className="shrink-0 font-mono text-xs text-[#00FF88]">↗</span>
                </a>
              ))}
            </div>
          </section>
        ) : null}

        {/* Rules */}
        {site.member_hub.rules.length > 0 ? (
          <section className="rounded-2xl border border-white/10 bg-[#0A140E] p-6">
            <h2 className="font-mono text-xs uppercase tracking-[0.2em] text-white/55">
              Aturan Komunitas
            </h2>
            <ol className="mt-3 space-y-2 text-sm text-white/70">
              {site.member_hub.rules.map((rule, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="font-mono text-xs text-[#00FF88]">
                    {String(i + 1).padStart(2, "0")}.
                  </span>
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </LearnShell>
  );
}
