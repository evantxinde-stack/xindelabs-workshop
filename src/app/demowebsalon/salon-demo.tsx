"use client";

import { useMemo, useState } from "react";

/* ---------------------------------------------------------------- data */

type Service = {
  id: string;
  name: string;
  category: "Rambut" | "Facial & Spa" | "Kuku & Bulu Mata" | "Paket Hemat";
  duration: number;
  price: number;
  desc: string;
};

const SERVICES: Service[] = [
  { id: "cut", name: "Haircut & Blow Styling", category: "Rambut", duration: 60, price: 150000, desc: "Konsultasi bentuk wajah, potong presisi, dan blow dry finishing." },
  { id: "creambath", name: "Creambath Aromaterapi", category: "Rambut", duration: 60, price: 165000, desc: "Masker krim botani plus pijat kepala dan bahu selama 15 menit." },
  { id: "keratin", name: "Keratin Smoothing", category: "Rambut", duration: 150, price: 750000, desc: "Pelurusan lembut tahan 3–4 bulan, hasil jatuh natural." },
  { id: "color", name: "Hair Coloring (Global)", category: "Rambut", duration: 120, price: 650000, desc: "Warna global dengan pigmen lembut, termasuk toner dan masker." },
  { id: "gloss", name: "Hair Gloss & Shine", category: "Rambut", duration: 45, price: 320000, desc: "Kilau instan untuk rambut kusam, tanpa mengubah warna dasar." },
  { id: "facial", name: "Signature Glow Facial", category: "Facial & Spa", duration: 75, price: 285000, desc: "Deep cleansing, eksfoliasi enzim, ekstraksi, dan serum pencerah." },
  { id: "acne", name: "Acne Care Facial", category: "Facial & Spa", duration: 75, price: 325000, desc: "Perawatan kulit berjerawat dengan laser ringan dan masker calming." },
  { id: "totok", name: "Totok Wajah Relaksasi", category: "Facial & Spa", duration: 45, price: 195000, desc: "Pijat titik wajah untuk melancarkan sirkulasi dan mengurangi tegang." },
  { id: "body", name: "Body Massage 60 Menit", category: "Facial & Spa", duration: 60, price: 275000, desc: "Full body massage dengan minyak esensial pilihan." },
  { id: "manicure", name: "Gel Manicure", category: "Kuku & Bulu Mata", duration: 60, price: 175000, desc: "Gel polish Korea/Jepang, cuticle care, dan hand massage." },
  { id: "pedicure", name: "Spa Pedicure", category: "Kuku & Bulu Mata", duration: 60, price: 195000, desc: "Rendam garam, scrubbing, kutikula, dan cat kuku." },
  { id: "nailart", name: "Nail Art Custom", category: "Kuku & Bulu Mata", duration: 90, price: 265000, desc: "Desain bebas: chrome, marble, french, atau karakter." },
  { id: "lash", name: "Eyelash Extension Natural", category: "Kuku & Bulu Mata", duration: 90, price: 295000, desc: "Satu-satu, curl lembut, tahan 3–4 minggu." },
  { id: "brow", name: "Brow Lamination", category: "Kuku & Bulu Mata", duration: 60, price: 225000, desc: "Alis tertata rapi dan bervolume, termasuk tint." },
  { id: "pkg-glow", name: "Paket Glow Day", category: "Paket Hemat", duration: 180, price: 650000, desc: "Signature Glow Facial + Hair Spa + Gel Manicure. Hemat Rp 85.000." },
  { id: "pkg-bride", name: "Paket Pre-Wedding", category: "Paket Hemat", duration: 240, price: 1250000, desc: "Facial, body scrub, manicure-pedicure, dan hair styling." },
  { id: "pkg-self", name: "Paket Self Care Sunday", category: "Paket Hemat", duration: 150, price: 495000, desc: "Creambath + Totok Wajah + Spa Pedicure." },
];

const CATEGORIES = ["Semua", "Rambut", "Facial & Spa", "Kuku & Bulu Mata", "Paket Hemat"] as const;

const TIMES = ["10:00", "11:30", "13:00", "14:30", "16:00", "17:30"];

const rupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");

/* --------------------------------------------------------------- icons */

const ICONS: Record<string, string> = {
  "calendar-check": "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm4 12 2 2 4-4",
  menu: "M4 6h16M4 12h16M4 18h16",
  x: "M18 6 6 18M6 6l12 12",
  sparkles: "M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Zm6 10l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9.9-2.3Z",
  "message-circle": "M21 11.5a8.4 8.4 0 0 1-8.5 8.4 8.6 8.6 0 0 1-3.9-.9L3 21l1.9-5.3a8.4 8.4 0 0 1-.9-3.9A8.5 8.5 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z",
  instagram: "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm5 5.5A4.5 4.5 0 1 0 16.5 12 4.5 4.5 0 0 0 12 7.5ZM17.8 6.2h.01",
  "arrow-right": "M5 12h14M13 6l6 6-6 6",
  search: "M21 21l-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  "external-link": "M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
  check: "M20 6 9 17l-5-5",
  "map-pin": "M21 10c0 6-9 12-9 12S3 16 3 10a9 9 0 0 1 18 0Zm-9 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l4 2",
  scissors: "M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12",
};

function Icon({ name, className = "w-4 h-4" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICONS[name] ?? ICONS.check} />
    </svg>
  );
}

/* ---------------------------------------------------------------- page */

export default function SalonDemo() {
  const [salon, setSalon] = useState({
    name: "Aurelia Beauty",
    area: "Jakarta Utara",
    address: "Jl. Boulevard Raya Blok QA3 No. 18, Kelapa Gading, Jakarta Utara",
    phone: "6281234567890",
    ig: "@aureliabeauty.jkt",
  });
  const [draft, setDraft] = useState(salon);
  const [selected, setSelected] = useState<string[]>([]);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("Semua");
  const [query, setQuery] = useState("");
  const [customer, setCustomer] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState(TIMES[0]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SERVICES.filter(
      (s) =>
        (category === "Semua" || s.category === category) &&
        (!q || `${s.name} ${s.desc} ${s.category}`.toLowerCase().includes(q))
    );
  }, [category, query]);

  const picked = SERVICES.filter((s) => selected.includes(s.id));
  const totalPrice = picked.reduce((n, s) => n + s.price, 0);
  const totalDuration = picked.reduce((n, s) => n + s.duration, 0);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const waText = useMemo(() => {
    const lines = [
      `Halo ${salon.name}, saya ${customer.trim() || "____"} ingin reservasi:`,
      "",
      ...picked.map((s) => `• ${s.name} (${s.duration} mnt) — ${rupiah(s.price)}`),
      "",
      `Tanggal: ${date || "____"} pukul ${time} WIB`,
      `Estimasi total: ${rupiah(totalPrice)}`,
      `Estimasi durasi: ${totalDuration} menit`,
      "",
      "Mohon konfirmasi ketersediaan jadwalnya. Terima kasih!",
    ];
    return lines.join("\n");
  }, [salon.name, customer, picked, date, time, totalPrice, totalDuration]);

  const waLink = `https://wa.me/${salon.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(waText)}`;

  function submitBooking() {
    if (!picked.length) return;
    setWaOpen(true);
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(waText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const label = "block text-xs font-medium text-espresso-800 mb-1";
  const field =
    "w-full px-3.5 py-2.5 rounded-xl bg-cream-50 border border-cream-200 text-sm text-espresso-900 focus:outline-none focus:ring-2 focus:ring-roseclay-500/40 focus:border-roseclay-500";
  const navLink = "hover:text-roseclay-600 transition";

  return (
    <div className="min-h-screen bg-cream-50 text-espresso-900 font-[family-name:var(--font-salon-sans)]">
      {/* ------------------------------------------------------------ header */}
      <header className="sticky top-0 z-40 bg-cream-50/90 backdrop-blur border-b border-cream-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#atas" className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-full bg-roseclay-600 text-white grid place-items-center">
              <Icon name="sparkles" className="w-4 h-4" />
            </span>
            <span className="font-[family-name:var(--font-salon-serif)] text-lg sm:text-xl font-semibold tracking-wide">
              {salon.name}
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-espresso-800">
            <a href="#layanan" className={navLink}>Layanan Unggulan</a>
            <a href="#katalog" className={navLink}>Daftar Harga</a>
            <a href="#ulasan" className={navLink}>Ulasan</a>
            <a href="#lokasi" className={navLink}>Lokasi &amp; Jam</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a href="#katalog" className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-roseclay-600 hover:bg-roseclay-700 text-white text-sm font-medium shadow-sm transition">
              <Icon name="calendar-check" />
              <span>Booking Sekarang</span>
            </a>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-espresso-900 hover:bg-cream-200/60 transition cursor-pointer"
              aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
              aria-expanded={menuOpen}
            >
              <Icon name={menuOpen ? "x" : "menu"} className="w-5 h-5" />
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-cream-200 bg-cream-50 px-4 py-3 space-y-2 text-sm font-medium">
            {[
              ["#layanan", "Layanan Unggulan"],
              ["#katalog", "Daftar Harga & Booking"],
              ["#ulasan", "Ulasan Pelanggan"],
              ["#lokasi", "Lokasi & Jam Buka"],
            ].map(([href, text]) => (
              <a key={href} href={href} onClick={() => setMenuOpen(false)} className="block py-2 text-espresso-800 hover:text-roseclay-600">
                {text}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* --------------------------------------------------------------- hero */}
      <section id="atas" className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-4 lg:pt-16">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <span className="inline-flex items-center gap-2 text-xs font-medium tracking-wider uppercase text-roseclay-700 bg-roseclay-100 px-3 py-1 rounded-full">
              <Icon name="sparkles" className="w-3.5 h-3.5" /> Beauty Studio · {salon.area}
            </span>

            <h1 className="font-[family-name:var(--font-salon-serif)] text-3xl sm:text-4xl lg:text-5xl font-semibold text-espresso-900 leading-[1.18]">
              Perawatan Kecantikan Elegan &amp; Nyaman di{" "}
              <span className="text-roseclay-600 italic">{salon.name}</span>
            </h1>

            <p className="text-base sm:text-lg text-espresso-800/80 leading-relaxed max-w-xl">
              Nikmati layanan perawatan rambut, facial glowing, hingga nail art profesional dalam suasana studio yang tenang. Cek daftar harga transparan dan booking jadwal langsung lewat WhatsApp.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a href="#katalog" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-roseclay-600 hover:bg-roseclay-700 text-white font-medium text-sm sm:text-base shadow-md shadow-roseclay-600/20 transition">
                <Icon name="sparkles" />
                <span>Pilih Layanan &amp; Booking</span>
              </a>
              <a
                href={`https://wa.me/${salon.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(`Halo ${salon.name}, saya mau tanya dulu soal layanannya.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white hover:bg-cream-100 text-espresso-900 border border-cream-200 font-medium text-sm sm:text-base transition"
              >
                <Icon name="message-circle" className="w-4 h-4 text-emerald-600" />
                <span>Konsultasi Gratis</span>
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-cream-200 max-w-md">
              <div>
                <div className="font-[family-name:var(--font-salon-serif)] text-xl sm:text-2xl font-semibold">100%</div>
                <div className="text-xs text-espresso-800/70">Produk BPOM &amp; Aman</div>
              </div>
              <div>
                <div className="font-[family-name:var(--font-salon-serif)] text-xl sm:text-2xl font-semibold">24/7</div>
                <div className="text-xs text-espresso-800/70">Cek Harga &amp; Jadwal</div>
              </div>
              <div>
                <div className="font-[family-name:var(--font-salon-serif)] text-xl sm:text-2xl font-semibold">1-Klik</div>
                <div className="text-xs text-espresso-800/70">Reservasi WhatsApp</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="relative rounded-3xl overflow-hidden shadow-xl border border-cream-200 aspect-[16/10] lg:aspect-[4/3]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/demo-salon/hero.jpg" alt="Interior studio salon kecantikan" className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-espresso-900/40 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 rounded-2xl p-4 border border-white/60 bg-white/80 backdrop-blur flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-roseclay-700">Promo Bulan Ini</div>
                  <div className="text-sm sm:text-base font-semibold">Diskon 15% Kunjungan Pertama (Hair Spa + Blow)</div>
                </div>
                <a href="#katalog" className="shrink-0 px-3.5 py-2 rounded-xl bg-espresso-900 text-white text-xs font-medium hover:bg-espresso-800 transition">
                  Klaim
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ layanan */}
      <section id="layanan" className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-roseclay-700">Layanan Unggulan</p>
          <h2 className="mt-2 font-[family-name:var(--font-salon-serif)] text-2xl sm:text-3xl font-semibold">Tiga area perawatan, satu standar kenyamanan</h2>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {[
            { img: "/demo-salon/hair.jpg", alt: "Perawatan dan penataan rambut", title: "Hair Care & Styling", desc: "Haircut presisi, creambath aromaterapi, keratin smoothing, hingga pewarnaan rambut lembut.", jump: "Rambut" as const, cta: "Lihat Menu Rambut" },
            { img: "/demo-salon/facial.jpg", alt: "Perawatan facial dan spa", title: "Facial & Glow Spa", desc: "Deep cleansing facial, totok wajah relaksasi, dan serum botani untuk kulit cerah terhidrasi.", jump: "Facial & Spa" as const, cta: "Lihat Menu Facial" },
            { img: "/demo-salon/nail.jpg", alt: "Nail art dan eyelash studio", title: "Nail Art & Lash Studio", desc: "Gel polish Korea/Jepang, Russian manicure, eyelash extension natural, dan brow lamination.", jump: "Kuku & Bulu Mata" as const, cta: "Lihat Menu Kuku & Lash" },
          ].map((card) => (
            <div key={card.title} className="group bg-white rounded-2xl overflow-hidden border border-cream-200 shadow-sm hover:shadow-md transition flex flex-col">
              <div className="aspect-[4/3] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={card.img} alt={card.alt} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-[family-name:var(--font-salon-serif)] text-xl font-semibold">{card.title}</h3>
                  <p className="text-sm text-espresso-800/75 mt-1.5">{card.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCategory(card.jump);
                    setQuery("");
                    document.getElementById("katalog")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-roseclay-600 hover:text-roseclay-700 cursor-pointer"
                >
                  <span>{card.cta}</span>
                  <Icon name="arrow-right" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ katalog */}
      <section id="katalog" className="bg-white border-y border-cream-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-roseclay-700">Daftar Harga</p>
              <h2 className="mt-2 font-[family-name:var(--font-salon-serif)] text-2xl sm:text-3xl font-semibold">Pilih layanan, lihat estimasi, lalu booking</h2>
              <p className="text-sm text-espresso-800/70 mt-2">Harga sudah termasuk konsultasi. Tidak ada biaya tersembunyi.</p>
            </div>

            <div className="relative w-full md:w-72">
              <Icon name="search" className="w-4 h-4 text-espresso-800/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="serviceSearch"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari layanan (misal: Keratin, Nail)..."
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-cream-200 text-sm focus:outline-none focus:ring-2 focus:ring-roseclay-500/40 focus:border-roseclay-500"
                aria-label="Cari layanan"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition cursor-pointer ${
                  category === c
                    ? "bg-espresso-900 text-white"
                    : "bg-white border border-cream-200 text-espresso-800 hover:bg-cream-100"
                }`}
                aria-pressed={category === c}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-3">
              {visible.map((s) => {
                const on = selected.includes(s.id);
                return (
                  <div key={s.id} className={`rounded-2xl border p-4 sm:p-5 flex items-start gap-4 transition ${on ? "border-roseclay-500 bg-roseclay-100/40" : "border-cream-200 bg-white hover:border-roseclay-500/40"}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-espresso-900">{s.name}</h3>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-cream-100 text-espresso-800/70">{s.category}</span>
                      </div>
                      <p className="text-sm text-espresso-800/70 mt-1">{s.desc}</p>
                      <div className="mt-2 flex items-center gap-3 text-xs text-espresso-800/60">
                        <span className="inline-flex items-center gap-1"><Icon name="clock" className="w-3.5 h-3.5" />{s.duration} menit</span>
                        <span className="font-semibold text-espresso-900 text-sm">{rupiah(s.price)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggle(s.id)}
                      className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        on
                          ? "bg-espresso-900 text-white border-espresso-900"
                          : "bg-white border-roseclay-500 text-roseclay-700 hover:bg-roseclay-100"
                      }`}
                      aria-pressed={on}
                    >
                      {on ? "✓ Dipilih" : "+ Pilih"}
                    </button>
                  </div>
                );
              })}
              {!visible.length && (
                <p className="text-sm text-espresso-800/60 italic py-6 text-center">Tidak ada layanan yang cocok. Coba kata kunci lain.</p>
              )}
            </div>

            {/* panel reservasi */}
            <div className="lg:col-span-5 lg:sticky lg:top-24 bg-white rounded-3xl border border-cream-200 shadow-sm p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-cream-200 pb-4">
                <div>
                  <h3 className="font-[family-name:var(--font-salon-serif)] text-xl font-semibold">Ringkasan Reservasi</h3>
                  <p className="text-xs text-espresso-800/70">Atur jadwal kunjungan Anda dengan mudah</p>
                </div>
                <span className="px-3 py-1 rounded-full bg-roseclay-100 text-roseclay-700 text-xs font-semibold whitespace-nowrap">
                  {picked.length} dipilih
                </span>
              </div>

              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {picked.length ? (
                  picked.map((s) => (
                    <div key={s.id} className="flex items-center justify-between gap-2 text-sm bg-cream-50 rounded-xl px-3 py-2">
                      <span className="truncate">{s.name}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-medium">{rupiah(s.price)}</span>
                        <button type="button" onClick={() => toggle(s.id)} className="text-espresso-800/40 hover:text-roseclay-600 cursor-pointer" aria-label={`Hapus ${s.name}`}>
                          <Icon name="x" className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-espresso-800/60 italic py-3 text-center">
                    Belum ada layanan dipilih. Klik &quot;+ Pilih&quot; pada daftar di samping.
                  </p>
                )}
              </div>

              <div className="bg-cream-50 rounded-2xl p-4 border border-cream-200 space-y-2 text-sm">
                <div className="flex justify-between text-espresso-800/80">
                  <span>Estimasi Durasi</span>
                  <span className="font-medium text-espresso-900">{totalDuration} menit</span>
                </div>
                <div className="flex justify-between text-base font-semibold text-espresso-900 pt-1 border-t border-cream-200">
                  <span>Estimasi Total</span>
                  <span className="text-roseclay-600">{rupiah(totalPrice)}</span>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label htmlFor="custName" className={label}>Nama Anda</label>
                  <input id="custName" type="text" value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Contoh: Nadia Putri" className={field} autoComplete="name" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="bookingDate" className={label}>Tanggal</label>
                    <input id="bookingDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} min={new Date().toISOString().slice(0, 10)} className={field} />
                  </div>
                  <div>
                    <label htmlFor="bookingTime" className={label}>Jam Kedatangan</label>
                    <select id="bookingTime" value={time} onChange={(e) => setTime(e.target.value)} className={field}>
                      {TIMES.map((t) => (
                        <option key={t} value={t}>{t} WIB</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={submitBooking}
                disabled={!picked.length}
                className="w-full py-3.5 px-5 rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Icon name="message-circle" />
                <span>Kirim Reservasi ke WhatsApp</span>
              </button>
              <p className="text-[11px] text-center text-espresso-800/50">Reservasi dikonfirmasi manual oleh tim salon via WhatsApp.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------- ulasan */}
      <section id="ulasan" className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="max-w-2xl mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-roseclay-700">Ulasan Pelanggan</p>
          <h2 className="mt-2 font-[family-name:var(--font-salon-serif)] text-2xl sm:text-3xl font-semibold">Kata mereka setelah berkunjung</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { name: "Clarissa Wijaya", text: "Tempatnya bersih banget dan wangi aromaterapi. Hair spa keratinnya bikin rambut halus berminggu-minggu, booking lewat web juga gampang.", svc: "Keratin Hair Spa" },
            { name: "Siti Rahmawati", text: "Terapisnya ramah dan telaten. Facial glowing-nya bikin wajah segar tanpa rasa sakit, harga sudah jelas di katalog sebelum datang.", svc: "Signature Glow Facial" },
            { name: "Amanda Tan", text: "Nail art-nya rapi banget dan pilihan warnanya kekinian. Eyelash natural-nya juga ringan di mata. Pasti balik lagi tiap bulan!", svc: "Gel Manicure & Lash" },
          ].map((r) => (
            <div key={r.name} className="bg-white rounded-2xl p-6 border border-cream-200 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="font-semibold text-sm">{r.name}</div>
                <span className="text-xs text-amber-500 font-semibold">★★★★★ 5.0</span>
              </div>
              <p className="text-sm text-espresso-800/80 leading-relaxed">&ldquo;{r.text}&rdquo;</p>
              <div className="text-xs text-espresso-800/50">Layanan: {r.svc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------- lokasi */}
      <section id="lokasi" className="bg-espresso-900 text-cream-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 grid md:grid-cols-3 gap-10">
          <div>
            <div className="font-[family-name:var(--font-salon-serif)] text-xl font-semibold text-white mb-2">{salon.name}</div>
            <p className="text-sm text-cream-200/70 leading-relaxed">
              Studio perawatan kecantikan dengan pendekatan personal: konsultasi singkat, harga transparan, dan jadwal yang menghargai waktu Anda.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <div className="font-semibold text-white uppercase tracking-wider text-xs">Alamat &amp; Jam Buka</div>
            <p className="text-cream-200/90 flex gap-2"><Icon name="map-pin" className="w-4 h-4 text-roseclay-500 shrink-0 mt-0.5" />{salon.address}</p>
            <p className="text-cream-200/80 flex gap-2"><Icon name="clock" className="w-4 h-4 text-roseclay-500 shrink-0 mt-0.5" />Senin – Minggu: 09:00 – 20:00 WIB</p>
            <a href="#katalog" className="inline-flex items-center gap-1.5 text-roseclay-500 hover:text-roseclay-400 text-sm font-medium pt-1">
              <span>Booking jadwal sekarang</span>
              <Icon name="arrow-right" className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="space-y-3 text-sm">
            <div className="font-semibold text-white uppercase tracking-wider text-xs">Kontak Langsung</div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-cream-200/90">
                <Icon name="phone" className="w-4 h-4 text-roseclay-500" />
                <span>+{salon.phone}</span>
              </div>
              <div className="flex items-center gap-2 text-cream-200/90">
                <Icon name="instagram" className="w-4 h-4 text-roseclay-500" />
                <span>{salon.ig}</span>
              </div>
              <a
                href={`https://wa.me/${salon.phone.replace(/[^0-9]/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium w-fit"
              >
                <Icon name="message-circle" />
                <span>Chat WhatsApp</span>
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-cream-200/60">
            <span>© 2026 {salon.name}. Halaman demo portofolio.</span>
            <span>Dibuat dengan sistem katalog &amp; reservasi WhatsApp 24/7 — XindeLabs</span>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- customize */}
      <button
        type="button"
        onClick={() => {
          setDraft(salon);
          setCustomizeOpen(true);
        }}
        className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-full bg-espresso-900 text-white text-xs font-medium shadow-lg hover:bg-espresso-800 transition cursor-pointer"
      >
        Kustomisasi demo
      </button>

      {customizeOpen && (
        <div className="fixed inset-0 z-50 bg-espresso-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Kustomisasi demo">
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-[family-name:var(--font-salon-serif)] text-xl font-semibold">Kustomisasi Demo</h3>
                <p className="text-xs text-espresso-800/70 mt-1">Coba ganti identitas salon. Perubahan langsung tampil di halaman.</p>
              </div>
              <button type="button" onClick={() => setCustomizeOpen(false)} className="p-1.5 rounded-lg hover:bg-cream-100 cursor-pointer" aria-label="Tutup">
                <Icon name="x" className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div>
                <label htmlFor="inputSalonName" className={label}>Nama Salon</label>
                <input id="inputSalonName" type="text" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={field} />
              </div>
              <div>
                <label htmlFor="inputSalonArea" className={label}>Kecamatan / Area</label>
                <input id="inputSalonArea" type="text" value={draft.area} onChange={(e) => setDraft({ ...draft, area: e.target.value })} className={field} />
              </div>
              <div>
                <label htmlFor="inputSalonAddress" className={label}>Alamat Singkat</label>
                <input id="inputSalonAddress" type="text" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} className={field} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="inputSalonPhone" className={label}>Nomor WA (628...)</label>
                  <input id="inputSalonPhone" type="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} className={field} />
                </div>
                <div>
                  <label htmlFor="inputSalonIg" className={label}>Instagram</label>
                  <input id="inputSalonIg" type="text" value={draft.ig} onChange={(e) => setDraft({ ...draft, ig: e.target.value })} className={field} />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCustomizeOpen(false)} className="px-4 py-2 rounded-full border border-cream-200 text-sm font-medium text-espresso-800 hover:bg-cream-100 cursor-pointer">
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setSalon({ ...draft, name: draft.name.trim() || "Aurelia Beauty" });
                  setCustomizeOpen(false);
                }}
                className="px-5 py-2 rounded-full bg-roseclay-600 hover:bg-roseclay-700 text-white text-sm font-medium cursor-pointer"
              >
                Terapkan ke Halaman
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------------- WA modal */}
      {waOpen && (
        <div className="fixed inset-0 z-50 bg-espresso-900/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Pratinjau pesan WhatsApp">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-[family-name:var(--font-salon-serif)] text-xl font-semibold">Pratinjau Pesan Reservasi</h3>
                <p className="text-xs text-espresso-800/70 mt-1">Pesan ini akan terkirim lewat WhatsApp salon.</p>
              </div>
              <button type="button" onClick={() => setWaOpen(false)} className="p-1.5 rounded-lg hover:bg-cream-100 cursor-pointer" aria-label="Tutup">
                <Icon name="x" className="w-4 h-4" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm bg-cream-50 border border-cream-200 rounded-2xl p-4 leading-relaxed">{waText}</pre>

            {!customer.trim() && <p className="text-xs text-roseclay-700">Nama masih kosong — lengkapi dulu agar tim salon tahu siapa yang booking.</p>}

            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={copyText} className="px-4 py-2.5 rounded-full border border-cream-200 text-sm font-medium text-espresso-800 hover:bg-cream-100 cursor-pointer">
                {copied ? "Tersalin ✓" : "Salin Teks"}
              </button>
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium inline-flex items-center gap-1.5"
              >
                <span>Buka WhatsApp</span>
                <Icon name="external-link" className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
