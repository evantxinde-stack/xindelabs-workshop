"use client";

import { useMemo, useState } from "react";

type Service = {
  id: string;
  name: string;
  category: "Rambut" | "Facial & Spa" | "Kuku & Bulu Mata" | "Paket Hemat";
  duration: number;
  price: number;
  desc: string;
};

const SERVICES: Service[] = [
  { id: "cut", name: "Haircut & Blow Styling", category: "Rambut", duration: 60, price: 150000, desc: "Konsultasi bentuk wajah, potong presisi, blow dry finishing." },
  { id: "creambath", name: "Creambath Aromaterapi", category: "Rambut", duration: 60, price: 165000, desc: "Masker krim botani, pijat kepala dan bahu lima belas menit." },
  { id: "keratin", name: "Keratin Smoothing", category: "Rambut", duration: 150, price: 750000, desc: "Pelurusan lembut tahan tiga sampai empat bulan." },
  { id: "color", name: "Hair Coloring", category: "Rambut", duration: 120, price: 650000, desc: "Warna global, termasuk toner dan masker penutup." },
  { id: "gloss", name: "Hair Gloss & Shine", category: "Rambut", duration: 45, price: 320000, desc: "Kilau instan untuk rambut kusam, tanpa ubah warna dasar." },
  { id: "facial", name: "Signature Glow Facial", category: "Facial & Spa", duration: 75, price: 285000, desc: "Deep cleansing, eksfoliasi enzim, ekstraksi, serum pencerah." },
  { id: "acne", name: "Acne Care Facial", category: "Facial & Spa", duration: 75, price: 325000, desc: "Laser ringan dan masker calming untuk kulit berjerawat." },
  { id: "totok", name: "Totok Wajah", category: "Facial & Spa", duration: 45, price: 195000, desc: "Pijat titik wajah, melancarkan sirkulasi dan melepas tegang." },
  { id: "body", name: "Body Massage", category: "Facial & Spa", duration: 60, price: 275000, desc: "Full body massage dengan minyak esensial pilihan." },
  { id: "manicure", name: "Gel Manicure", category: "Kuku & Bulu Mata", duration: 60, price: 175000, desc: "Gel polish Korea atau Jepang, cuticle care, hand massage." },
  { id: "pedicure", name: "Spa Pedicure", category: "Kuku & Bulu Mata", duration: 60, price: 195000, desc: "Rendam garam, scrubbing, kutikula, cat kuku." },
  { id: "nailart", name: "Nail Art Custom", category: "Kuku & Bulu Mata", duration: 90, price: 265000, desc: "Chrome, marble, french, atau desain karakter." },
  { id: "lash", name: "Eyelash Extension", category: "Kuku & Bulu Mata", duration: 90, price: 295000, desc: "Satu per satu, curl lembut, tahan tiga sampai empat minggu." },
  { id: "brow", name: "Brow Lamination", category: "Kuku & Bulu Mata", duration: 60, price: 225000, desc: "Alis tertata dan bervolume, termasuk tint." },
  { id: "pkg-glow", name: "Glow Day", category: "Paket Hemat", duration: 180, price: 650000, desc: "Glow Facial, Hair Spa, Gel Manicure. Hemat Rp 85.000." },
  { id: "pkg-bride", name: "Pre-Wedding", category: "Paket Hemat", duration: 240, price: 1250000, desc: "Facial, body scrub, manicure-pedicure, hair styling." },
  { id: "pkg-self", name: "Self Care Sunday", category: "Paket Hemat", duration: 150, price: 495000, desc: "Creambath, Totok Wajah, Spa Pedicure." },
];

const CATEGORIES = ["Semua", "Rambut", "Facial & Spa", "Kuku & Bulu Mata", "Paket Hemat"] as const;

const TIMES = ["10.00", "11.30", "13.00", "14.30", "16.00", "17.30"];

const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");

const ICONS: Record<string, string> = {
  menu: "M4 7h16M4 12h16M4 17h16",
  x: "M18 6 6 18M6 6l12 12",
  arrow: "M5 12h14M13 6l6 6-6 6",
  search: "M21 21l-4.3-4.3M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z",
  check: "M20 6 9 17l-5-5",
};

function Icon({ name, className = "w-4 h-4" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={ICONS[name] ?? ICONS.check} />
    </svg>
  );
}

export default function SalonDemo() {
  const [salon, setSalon] = useState({
    name: "Aurelia",
    area: "Kelapa Gading, Jakarta",
    address: "Jl. Boulevard Raya Blok QA3 No. 18",
    phone: "62895335137700",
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
      ...picked.map((s) => `- ${s.name} (${s.duration} menit) ${rupiah(s.price)}`),
      "",
      `Tanggal ${date || "____"}, pukul ${time} WIB`,
      `Estimasi ${rupiah(totalPrice)} / ${totalDuration} menit`,
      "",
      "Mohon konfirmasi ketersediaan jadwal. Terima kasih.",
    ];
    return lines.join("\n");
  }, [salon.name, customer, picked, date, time, totalPrice, totalDuration]);

  const waLink = `https://wa.me/${salon.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(waText)}`;
  const waChat = (msg?: string) =>
    `https://wa.me/${salon.phone.replace(/[^0-9]/g, "")}${msg ? `?text=${encodeURIComponent(msg)}` : ""}`;
  const waService = (name: string, price: number) =>
    waChat(`Halo ${salon.name}, saya mau tanya jadwal untuk ${name} (${rupiah(price)}). Masih ada slot minggu ini?`);

  async function copyText() {
    try {
      await navigator.clipboard.writeText(waText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const label = "block text-[11px] uppercase tracking-[0.14em] text-espresso-800/55 mb-2";
  const field =
    "w-full px-0 py-2.5 bg-transparent border-0 border-b border-espresso-900/20 text-sm text-espresso-900 placeholder:text-espresso-800/35 focus:outline-none focus:border-espresso-900 transition";
  const navLink = "text-[11px] uppercase tracking-[0.16em] hover:text-roseclay-700 transition";

  return (
    <div className="min-h-screen bg-cream-50 text-espresso-900 font-[family-name:var(--font-salon-sans)] antialiased pb-[68px] sm:pb-0">
      <div className="bg-espresso-900 text-cream-100">
        <div className="max-w-[1180px] mx-auto px-5 sm:px-8 h-9 flex items-center justify-between text-[10px] uppercase tracking-[0.18em]">
          <span className="truncate">Jakarta · Senin–Minggu 09.00–20.00</span>
          <a href={`https://wa.me/${salon.phone.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer" className="hover:text-roseclay-400 transition shrink-0">
            WhatsApp 0812 3456 7890
          </a>
        </div>
      </div>

      <header className="sticky top-0 z-40 bg-cream-50/95 backdrop-blur-sm border-b border-espresso-900/10">
        <div className="max-w-[1180px] mx-auto px-5 sm:px-8 h-[74px] grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          <nav className="hidden lg:flex items-center gap-8 text-espresso-800">
            <a href="#layanan" className={navLink}>Perawatan</a>
            <a href="#katalog" className={navLink}>Harga</a>
            <a href="#studio" className={navLink}>Studio</a>
          </nav>
          <div className="lg:hidden -ml-2">
            <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-label={menuOpen ? "Tutup menu" : "Buka menu"} aria-expanded={menuOpen} className="p-2 cursor-pointer">
              <Icon name={menuOpen ? "x" : "menu"} className="w-5 h-5" />
            </button>
          </div>

          <a href="#atas" className="text-center leading-none">
            <span className="font-[family-name:var(--font-salon-serif)] text-[25px] sm:text-[30px] tracking-[0.18em] uppercase">{salon.name}</span>
            <span className="block mt-1 text-[8px] uppercase tracking-[0.42em] text-espresso-800/55">Beauty &amp; Care</span>
          </a>

          <div className="flex items-center justify-end">
            <a href="#katalog" className="text-[11px] uppercase tracking-[0.16em] border-b border-espresso-900 pb-1 hover:text-roseclay-700 hover:border-roseclay-700 transition">
              Reservasi
            </a>
          </div>
        </div>

        {menuOpen && (
          <div className="lg:hidden border-t border-espresso-900/10 bg-cream-50 px-5 py-3">
            {[
              ["#layanan", "Perawatan"],
              ["#katalog", "Daftar Harga"],
              ["#ulasan", "Ulasan"],
              ["#studio", "Studio & Jam"],
            ].map(([href, text]) => (
              <a key={href} href={href} onClick={() => setMenuOpen(false)} className="block py-3 text-[11px] uppercase tracking-[0.16em] border-b border-espresso-900/10 last:border-0">
                {text}
              </a>
            ))}
          </div>
        )}
      </header>

      <main id="atas">
        <section className="max-w-[1180px] mx-auto px-5 sm:px-8">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-14 pt-12 lg:pt-20 pb-14 lg:pb-20 items-end">
            <div className="lg:col-span-6 lg:pb-6">
              <p className="text-[11px] uppercase tracking-[0.24em] text-roseclay-700">Rambut · Kulit · Kuku</p>
              <h1 className="mt-5 font-[family-name:var(--font-salon-serif)] font-medium text-[40px] leading-[1.04] sm:text-[54px] lg:text-[64px] tracking-[-0.01em]">
                Perawatan yang
                <br />
                dirawat <span className="italic text-roseclay-700">dengan tenang.</span>
              </h1>
              <p className="mt-6 max-w-[42ch] text-[15px] leading-[1.75] text-espresso-800/75">
                Studio kecantikan di {salon.area}. Kami membatasi jumlah tamu per jam supaya setiap perawatan punya waktu dan perhatian yang cukup.
              </p>

              <div className="mt-8 flex items-center gap-6">
                <a href="#katalog" className="inline-flex items-center gap-3 bg-espresso-900 text-cream-50 px-7 py-3.5 text-[11px] uppercase tracking-[0.16em] hover:bg-roseclay-700 transition">
                  Lihat perawatan
                  <Icon name="arrow" className="w-3.5 h-3.5" />
                </a>
                <a href="#studio" className="text-[11px] uppercase tracking-[0.16em] border-b border-espresso-900/40 pb-1 hover:border-espresso-900 transition">
                  Kunjungi studio
                </a>
              </div>

              <dl className="mt-12 grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-5 border-t border-espresso-900/15 pt-6">
                <div>
                  <dt className="text-espresso-800/45 uppercase tracking-[0.12em] text-[10px]">Sejak</dt>
                  <dd className="mt-1.5 font-[family-name:var(--font-salon-serif)] text-lg">2019</dd>
                </div>
                <div>
                  <dt className="text-espresso-800/45 uppercase tracking-[0.12em] text-[10px]">Terapis</dt>
                  <dd className="mt-1.5 font-[family-name:var(--font-salon-serif)] text-lg">6 bersertifikat</dd>
                </div>
                <div>
                  <dt className="text-espresso-800/45 uppercase tracking-[0.12em] text-[10px]">Produk</dt>
                  <dd className="mt-1.5 font-[family-name:var(--font-salon-serif)] text-lg">BPOM, cruelty-free</dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <figure className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/demo-salon/studio-1.jpg" alt="Suasana studio perawatan" className="w-full aspect-[4/5] sm:aspect-[5/4] lg:aspect-[4/5] object-cover" />
                <figcaption className="absolute left-0 bottom-0 bg-cream-50 px-4 py-3 sm:px-5 sm:py-4 max-w-[76%]">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-roseclay-700">Kunjungan pertama</p>
                  <p className="mt-1.5 text-[13px] leading-snug">Hair spa &amp; blow, potongan 15% sampai akhir bulan.</p>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        <section id="layanan" className="border-t border-espresso-900/10">
          <div className="max-w-[1180px] mx-auto px-5 sm:px-8 py-14 lg:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <h2 className="font-[family-name:var(--font-salon-serif)] text-[30px] sm:text-[38px] leading-tight max-w-[24ch]">Ruang yang dibuat untuk melambat.</h2>
              <p className="text-[11px] uppercase tracking-[0.16em] text-espresso-800/45">01 — 03</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 lg:gap-10">
              {[
                { img: "/demo-salon/studio-1.jpg", no: "01", title: "Ruang tunggu", text: "Pencahayaan hangat, kursi nyaman, dan teh herbal sebelum perawatan dimulai." },
                { img: "/demo-salon/studio-2.jpg", no: "02", title: "Area perawatan", text: "Tiga kursi hair dan dua ruang facial dengan pintu terpisah." },
                { img: "/demo-salon/studio-3.jpg", no: "03", title: "Detail & produk", text: "Produk BPOM dan alat yang dibersihkan ulang di antara tamu." },
              ].map((item) => (
                <article key={item.title} className="group">
                  <div className="overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.img} alt={item.title} className="w-full aspect-[4/5] object-cover transition duration-700 group-hover:scale-[1.03]" />
                  </div>
                  <div className="pt-5 flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-[family-name:var(--font-salon-serif)] text-[22px]">{item.title}</h3>
                      <p className="mt-2 text-[13px] leading-relaxed text-espresso-800/65 max-w-[34ch]">{item.text}</p>
                    </div>
                    <span className="text-[10px] tracking-[0.16em] text-espresso-800/35 pt-1.5">{item.no}</span>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-espresso-900/15 pt-6">
              <span className="text-[11px] uppercase tracking-[0.16em] text-espresso-800/45">Perawatan</span>
              {["Rambut", "Facial & Spa", "Kuku & Bulu Mata", "Paket Hemat"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCategory(c as (typeof CATEGORIES)[number]);
                    setQuery("");
                    document.getElementById("katalog")?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="text-[11px] uppercase tracking-[0.14em] border-b border-espresso-900/30 pb-0.5 hover:border-roseclay-700 hover:text-roseclay-700 transition cursor-pointer"
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section id="katalog" className="border-t border-espresso-900/10 bg-[#F1EAE0]">
          <div className="max-w-[1180px] mx-auto px-5 sm:px-8 py-14 lg:py-20">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-start">
              <div className="lg:col-span-7">
                <p className="text-[11px] uppercase tracking-[0.24em] text-roseclay-700">Daftar perawatan</p>
                <h2 className="mt-3 font-[family-name:var(--font-salon-serif)] text-[30px] sm:text-[38px] leading-tight">Harga jelas, tanpa kejutan.</h2>

                <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-espresso-900/15 py-3">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      aria-pressed={category === c}
                      className={`text-[10px] uppercase tracking-[0.14em] pb-0.5 border-b transition cursor-pointer ${
                        category === c ? "text-espresso-900 border-espresso-900" : "text-espresso-800/45 border-transparent hover:text-espresso-900"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>

                <div className="mt-4 relative">
                  <Icon name="search" className="w-3.5 h-3.5 absolute left-0 top-1/2 -translate-y-1/2 text-espresso-800/35" />
                  <input
                    id="serviceSearch"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari perawatan"
                    aria-label="Cari layanan"
                    className="w-full pl-6 pr-2 py-2.5 bg-transparent border-0 border-b border-espresso-900/15 text-sm placeholder:text-espresso-800/35 focus:outline-none focus:border-espresso-900 transition"
                  />
                </div>

                <ul className="mt-1 divide-y divide-espresso-900/10">
                  {visible.map((s, i) => {
                    const on = selected.includes(s.id);
                    return (
                      <li key={s.id} className="py-5">
                        <div className="flex items-start gap-4">
                          <span className="text-[10px] tracking-[0.12em] text-espresso-800/30 pt-1 w-5 shrink-0 tabular-nums">
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                              <h3 className="text-[15px] font-medium">{s.name}</h3>
                              <span className="text-[14px] tabular-nums">{rupiah(s.price)}</span>
                            </div>
                            <p className="mt-1 text-[12.5px] leading-relaxed text-espresso-800/60 max-w-[52ch]">{s.desc}</p>
                            <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2">
                              <span className="text-[10px] uppercase tracking-[0.14em] text-espresso-800/40">{s.duration} menit</span>
                              <button
                                type="button"
                                onClick={() => toggle(s.id)}
                                aria-pressed={on}
                                className={`text-[10px] uppercase tracking-[0.14em] pb-0.5 border-b transition cursor-pointer ${
                                  on ? "text-roseclay-700 border-roseclay-700" : "text-espresso-900 border-espresso-900/40 hover:border-espresso-900"
                                }`}
                              >
                                {on ? "Dipilih, hapus" : "Tambah"}
                              </button>
                              <a
                                href={waService(s.name, s.price)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[10px] uppercase tracking-[0.14em] pb-0.5 border-b border-emerald-700/40 text-emerald-800 hover:border-emerald-800 transition"
                              >
                                Tanya via WA
                              </a>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {!visible.length && (
                  <p className="py-8 text-sm text-espresso-800/55">Tidak ada perawatan yang cocok. Coba kata kunci lain.</p>
                )}
              </div>

              <aside className="lg:col-span-5 lg:sticky lg:top-[104px] bg-cream-50 border border-espresso-900/15 p-6 sm:p-8">
                <div className="flex items-baseline justify-between border-b border-espresso-900/15 pb-4">
                  <div>
                    <h3 className="font-[family-name:var(--font-salon-serif)] text-[24px]">Reservasi</h3>
                    <p className="mt-1 text-[11px] text-espresso-800/50">Pilih perawatan, isi nama, kirim WhatsApp.</p>
                  </div>
                  <span className="text-[10px] uppercase tracking-[0.14em] text-espresso-800/45">{picked.length} dipilih</span>
                </div>

                <div className="py-4 min-h-[72px] space-y-3 max-h-[210px] overflow-y-auto">
                  {picked.length ? (
                    picked.map((s) => (
                      <div key={s.id} className="flex items-baseline justify-between gap-3 text-[13px]">
                        <span className="leading-snug">{s.name}</span>
                        <span className="flex items-center gap-3 shrink-0 text-espresso-800/65 tabular-nums">
                          {rupiah(s.price)}
                          <button type="button" onClick={() => toggle(s.id)} aria-label={`Hapus ${s.name}`} className="text-espresso-800/35 hover:text-roseclay-700 cursor-pointer">
                            <Icon name="x" className="w-3 h-3" />
                          </button>
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[13px] leading-relaxed text-espresso-800/45">
                      Belum ada perawatan dipilih. Tambahkan dari daftar di samping.
                    </p>
                  )}
                </div>

                <div className="flex justify-between border-y border-espresso-900/15 py-4 text-[13px]">
                  <span className="text-espresso-800/55">{totalDuration} menit</span>
                  <span className="font-medium tabular-nums">{rupiah(totalPrice)}</span>
                </div>

                <div className="mt-6 space-y-5">
                  <div>
                    <label htmlFor="custName" className={label}>Nama</label>
                    <input id="custName" type="text" value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Nama lengkap" className={field} autoComplete="name" />
                  </div>
                  <div className="grid grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="bookingDate" className={label}>Tanggal</label>
                      <input id="bookingDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
                      <div className="mt-2 flex gap-3">
                        {[
                          { t: "Hari ini", d: 0 },
                          { t: "Besok", d: 1 },
                        ].map((o) => {
                          const d = new Date();
                          d.setDate(d.getDate() + o.d);
                          const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                          return (
                            <button
                              key={o.t}
                              type="button"
                              onClick={() => setDate(iso)}
                              className={`text-[10px] uppercase tracking-[0.12em] px-2.5 py-1 border transition cursor-pointer ${
                                date === iso ? "bg-espresso-900 text-cream-50 border-espresso-900" : "border-espresso-900/20 hover:border-espresso-900/50"
                              }`}
                            >
                              {o.t}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <label htmlFor="bookingTime" className={label}>Jam</label>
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
                  onClick={() => picked.length && setWaOpen(true)}
                  disabled={!picked.length}
                  className="mt-7 w-full bg-espresso-900 text-cream-50 py-3.5 text-[11px] uppercase tracking-[0.18em] hover:bg-roseclay-700 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  Kirim reservasi via WhatsApp
                </button>
                <p className="mt-3 text-[11px] leading-relaxed text-espresso-800/40">
                  Konfirmasi manual oleh tim studio. Tidak ada pembayaran di muka.
                </p>
              </aside>
            </div>
          </div>
        </section>

        <section id="ulasan" className="border-t border-espresso-900/10">
          <div className="max-w-[1180px] mx-auto px-5 sm:px-8 py-14 lg:py-20">
            <p className="text-[11px] uppercase tracking-[0.24em] text-roseclay-700">Ulasan</p>
            <div className="mt-8 grid md:grid-cols-3 gap-y-10 md:gap-x-12">
              {[
                { name: "Clarissa Wijaya", text: "Ruangannya bersih dan wangi aromaterapi. Hair spa keratinnya bikin rambut halus berminggu-minggu. Booking lewat web juga gampang.", svc: "Keratin Hair Spa" },
                { name: "Siti Rahmawati", text: "Terapisnya telaten. Facial glowing bikin wajah segar tanpa rasa sakit, dan harga sudah jelas di katalog sebelum datang.", svc: "Signature Glow Facial" },
                { name: "Amanda Tan", text: "Nail art rapi dan pilihan warnanya kekinian. Eyelash natural ringan di mata. Pasti balik lagi tiap bulan.", svc: "Gel Manicure & Lash" },
              ].map((r) => (
                <figure key={r.name} className="flex flex-col justify-between">
                  <blockquote className="font-[family-name:var(--font-salon-serif)] text-[21px] leading-[1.45]">
                    “{r.text}”
                  </blockquote>
                  <figcaption className="mt-6 border-t border-espresso-900/15 pt-3">
                    <div className="text-[12px]">{r.name}</div>
                    <div className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-espresso-800/40">{r.svc}</div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section id="studio" className="bg-espresso-900 text-cream-100">
          <div className="max-w-[1180px] mx-auto px-5 sm:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 lg:gap-16">
            <div className="lg:col-span-5">
              <p className="text-[10px] uppercase tracking-[0.24em] text-roseclay-400">Studio</p>
              <h2 className="mt-4 font-[family-name:var(--font-salon-serif)] text-[30px] sm:text-[38px] leading-tight">
                Datang, duduk, <span className="italic">kami urus sisanya.</span>
              </h2>
              <p className="mt-5 text-[13.5px] leading-[1.8] text-cream-100/60 max-w-[38ch]">
                Reservasi disarankan. Tersedia tiga kursi hair, dua ruang facial, dan satu meja nail art agar waktu tunggu tetap singkat.
              </p>
              <a
                href={`https://wa.me/${salon.phone.replace(/[^0-9]/g, "")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-8 inline-flex items-center gap-3 border border-cream-100/25 px-6 py-3 text-[10px] uppercase tracking-[0.18em] hover:bg-cream-50 hover:text-espresso-900 transition"
              >
                Chat studio
                <Icon name="arrow" className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="lg:col-span-4 lg:col-start-7">
              <div className="text-[10px] uppercase tracking-[0.2em] text-cream-100/40">Alamat</div>
              <p className="mt-3 text-[14px] leading-relaxed text-cream-100/85">{salon.address}</p>
              <p className="text-[14px] text-cream-100/55">{salon.area}</p>
              <div className="mt-7 text-[10px] uppercase tracking-[0.2em] text-cream-100/40">Jam</div>
              <p className="mt-3 text-[14px] text-cream-100/85">Senin–Minggu 09.00–20.00</p>
              <p className="text-[14px] text-cream-100/55">Istirahat 12.30–13.30</p>
            </div>

            <div className="lg:col-span-2">
              <div className="text-[10px] uppercase tracking-[0.2em] text-cream-100/40">Kontak</div>
              <div className="mt-3 space-y-2 text-[14px] text-cream-100/85">
                <a href={`https://wa.me/${salon.phone.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer" className="block hover:text-roseclay-400 transition">+{salon.phone}</a>
                <a href={`https://instagram.com/${salon.ig.replace("@", "")}`} target="_blank" rel="noopener noreferrer" className="block hover:text-roseclay-400 transition">{salon.ig}</a>
              </div>
            </div>
          </div>

          <div className="border-t border-cream-100/10">
            <div className="max-w-[1180px] mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[10px] uppercase tracking-[0.14em] text-cream-100/30">
              <span>© 2026 {salon.name} Beauty &amp; Care</span>
              <span>Halaman demo portofolio · XindeLabs · <a href="/demowebsalon/admin" className="underline underline-offset-4 hover:text-cream-100 transition">Admin panel</a></span>
            </div>
          </div>
        </section>
      </main>

      {/* mobile sticky booking bar */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-cream-50 border-t border-espresso-900/20 px-4 py-3 flex items-center gap-3">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.14em] text-espresso-800/50">
            {picked.length ? `${picked.length} perawatan` : "Belum pilih perawatan"}
          </div>
          <div className="text-[15px] tabular-nums">{picked.length ? rupiah(totalPrice) : rupiah(0)}</div>
        </div>
        <a
          href={picked.length ? waLink : waChat(`Halo ${salon.name}, saya mau tanya jadwal perawatan.`)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            if (picked.length && !customer.trim()) {
              e.preventDefault();
              document.getElementById("custName")?.focus();
              document.getElementById("custName")?.scrollIntoView({ behavior: "smooth", block: "center" });
            }
          }}
          className="flex-1 bg-espresso-900 text-cream-50 py-3.5 text-[11px] uppercase tracking-[0.16em] text-center"
        >
          {picked.length && customer.trim() ? "Kirim reservasi" : picked.length ? "Isi nama dulu" : "Chat WhatsApp"}
        </a>
      </div>

      <button
        type="button"
        onClick={() => {
          setDraft(salon);
          setCustomizeOpen(true);
        }}
        className="fixed bottom-[68px] right-0 sm:bottom-0 z-40 bg-cream-50 border-l border-t border-espresso-900/20 px-4 py-2.5 text-[10px] uppercase tracking-[0.16em] hover:bg-cream-100 transition cursor-pointer"
      >
        Kustomisasi demo
      </button>

      {customizeOpen && (
        <div className="fixed inset-0 z-50 bg-espresso-900/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label="Kustomisasi demo">
          <div className="w-full sm:max-w-md bg-cream-50 p-7 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-espresso-900/15 pb-4">
              <div>
                <h3 className="font-[family-name:var(--font-salon-serif)] text-[22px]">Kustomisasi demo</h3>
                <p className="mt-1 text-[11px] text-espresso-800/50">Ganti identitas studio. Perubahan langsung tampil.</p>
              </div>
              <button type="button" onClick={() => setCustomizeOpen(false)} className="p-1 text-espresso-800/55 hover:text-espresso-900 cursor-pointer" aria-label="Tutup">
                <Icon name="x" className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="inputSalonName" className={label}>Nama studio</label>
                <input id="inputSalonName" type="text" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={field} />
              </div>
              <div>
                <label htmlFor="inputSalonArea" className={label}>Area</label>
                <input id="inputSalonArea" type="text" value={draft.area} onChange={(e) => setDraft({ ...draft, area: e.target.value })} className={field} />
              </div>
              <div>
                <label htmlFor="inputSalonAddress" className={label}>Alamat</label>
                <input id="inputSalonAddress" type="text" value={draft.address} onChange={(e) => setDraft({ ...draft, address: e.target.value })} className={field} />
              </div>
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label htmlFor="inputSalonPhone" className={label}>WA (628…)</label>
                  <input id="inputSalonPhone" type="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} className={field} />
                </div>
                <div>
                  <label htmlFor="inputSalonIg" className={label}>Instagram</label>
                  <input id="inputSalonIg" type="text" value={draft.ig} onChange={(e) => setDraft({ ...draft, ig: e.target.value })} className={field} />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setCustomizeOpen(false)} className="px-4 py-2.5 text-[10px] uppercase tracking-[0.14em] border-b border-espresso-900/30 cursor-pointer">
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setSalon({ ...draft, name: draft.name.trim() || "Aurelia" });
                  setCustomizeOpen(false);
                }}
                className="px-5 py-2.5 bg-espresso-900 text-cream-50 text-[10px] uppercase tracking-[0.14em] hover:bg-roseclay-700 transition cursor-pointer"
              >
                Terapkan
              </button>
            </div>
          </div>
        </div>
      )}

      {waOpen && (
        <div className="fixed inset-0 z-50 bg-espresso-900/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label="Pratinjau pesan WhatsApp">
          <div className="w-full sm:max-w-lg bg-cream-50 p-7 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-espresso-900/15 pb-4">
              <div>
                <h3 className="font-[family-name:var(--font-salon-serif)] text-[22px]">Pratinjau reservasi</h3>
                <p className="mt-1 text-[11px] text-espresso-800/50">Pesan dikirim ke WhatsApp studio.</p>
              </div>
              <button type="button" onClick={() => setWaOpen(false)} className="p-1 text-espresso-800/55 hover:text-espresso-900 cursor-pointer" aria-label="Tutup">
                <Icon name="x" className="w-4 h-4" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap font-[family-name:var(--font-salon-sans)] text-[13px] leading-relaxed border border-espresso-900/15 p-5">{waText}</pre>

            {!customer.trim() && <p className="text-[11px] text-roseclay-700">Nama belum diisi. Lengkapi agar tim studio tahu siapa yang reservasi.</p>}

            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" onClick={copyText} className="px-4 py-2.5 text-[10px] uppercase tracking-[0.14em] border border-espresso-900/25 hover:bg-cream-100 transition cursor-pointer">
                {copied ? "Tersalin" : "Salin teks"}
              </button>
              <a href={waLink} target="_blank" rel="noopener noreferrer" className="px-5 py-2.5 bg-espresso-900 text-cream-50 text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-2 hover:bg-roseclay-700 transition">
                Buka WhatsApp
                <Icon name="arrow" className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
