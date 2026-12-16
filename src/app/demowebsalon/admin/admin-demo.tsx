"use client";

import { useMemo, useState } from "react";

type Status = "baru" | "dikonfirmasi" | "selesai" | "batal";

type Booking = {
  id: string;
  customer: string;
  phone: string;
  services: string[];
  date: string;
  time: string;
  total: number;
  status: Status;
  note?: string;
  source: "web" | "walk-in" | "ig";
};

const SERVICES = [
  { id: "cut", name: "Haircut & Blow Styling", category: "Rambut", duration: 60, price: 150000, active: true, booked: 24 },
  { id: "creambath", name: "Creambath Aromaterapi", category: "Rambut", duration: 60, price: 165000, active: true, booked: 18 },
  { id: "keratin", name: "Keratin Smoothing", category: "Rambut", duration: 150, price: 750000, active: true, booked: 7 },
  { id: "color", name: "Hair Coloring", category: "Rambut", duration: 120, price: 650000, active: true, booked: 9 },
  { id: "gloss", name: "Hair Gloss & Shine", category: "Rambut", duration: 45, price: 320000, active: false, booked: 2 },
  { id: "facial", name: "Signature Glow Facial", category: "Facial & Spa", duration: 75, price: 285000, active: true, booked: 21 },
  { id: "acne", name: "Acne Care Facial", category: "Facial & Spa", duration: 75, price: 325000, active: true, booked: 12 },
  { id: "totok", name: "Totok Wajah", category: "Facial & Spa", duration: 45, price: 195000, active: true, booked: 8 },
  { id: "body", name: "Body Massage", category: "Facial & Spa", duration: 60, price: 275000, active: true, booked: 11 },
  { id: "manicure", name: "Gel Manicure", category: "Kuku & Bulu Mata", duration: 60, price: 175000, active: true, booked: 26 },
  { id: "pedicure", name: "Spa Pedicure", category: "Kuku & Bulu Mata", duration: 60, price: 195000, active: true, booked: 14 },
  { id: "nailart", name: "Nail Art Custom", category: "Kuku & Bulu Mata", duration: 90, price: 265000, active: true, booked: 9 },
  { id: "lash", name: "Eyelash Extension", category: "Kuku & Bulu Mata", duration: 90, price: 295000, active: true, booked: 13 },
  { id: "brow", name: "Brow Lamination", category: "Kuku & Bulu Mata", duration: 60, price: 225000, active: true, booked: 10 },
  { id: "pkg-glow", name: "Glow Day", category: "Paket Hemat", duration: 180, price: 650000, active: true, booked: 5 },
  { id: "pkg-bride", name: "Pre-Wedding", category: "Paket Hemat", duration: 240, price: 1250000, active: true, booked: 2 },
  { id: "pkg-self", name: "Self Care Sunday", category: "Paket Hemat", duration: 150, price: 495000, active: true, booked: 4 },
];

const BOOKINGS: Booking[] = [
  { id: "RSV-1042", customer: "Nadia Putri", phone: "0812-3311-8890", services: ["Signature Glow Facial", "Gel Manicure"], date: "2026-12-12", time: "10.00", total: 460000, status: "baru", note: "Kulit sensitif, minta produk tanpa fragrance.", source: "web" },
  { id: "RSV-1041", customer: "Clarissa Wijaya", phone: "0813-7788-2210", services: ["Keratin Smoothing"], date: "2026-12-12", time: "10.00", total: 750000, status: "dikonfirmasi", source: "web" },
  { id: "RSV-1040", customer: "Amanda Tan", phone: "0857-1122-3344", services: ["Eyelash Extension", "Nail Art Custom"], date: "2026-12-12", time: "13.00", total: 560000, status: "dikonfirmasi", source: "ig" },
  { id: "RSV-1039", customer: "Siti Rahmawati", phone: "0811-9900-4455", services: ["Creambath Aromaterapi"], date: "2026-12-12", time: "14.30", total: 165000, status: "selesai", source: "web" },
  { id: "RSV-1038", customer: "Dewi Larasati", phone: "0812-4455-6677", services: ["Glow Day"], date: "2026-12-12", time: "16.00", total: 650000, status: "baru", note: "Datang berdua dengan saudara.", source: "web" },
  { id: "RSV-1037", customer: "Rina Kusuma", phone: "0821-3344-9900", services: ["Haircut & Blow Styling"], date: "2026-12-12", time: "17.30", total: 150000, status: "batal", source: "web" },
  { id: "RSV-1036", customer: "Melati Anggraini", phone: "0896-2211-7788", services: ["Body Massage", "Totok Wajah"], date: "2026-12-13", time: "11.30", total: 470000, status: "dikonfirmasi", source: "web" },
  { id: "RSV-1035", customer: "Yuni Puspita", phone: "0813-5566-1122", services: ["Spa Pedicure"], date: "2026-12-13", time: "13.00", total: 195000, status: "baru", source: "walk-in" },
];

const STATUS_STYLE: Record<Status, string> = {
  baru: "border-roseclay-600 text-roseclay-700",
  dikonfirmasi: "border-espresso-900 text-espresso-900",
  selesai: "border-emerald-700/50 text-emerald-800",
  batal: "border-espresso-900/20 text-espresso-800/40 line-through",
};

const REVENUE = [4.2, 5.1, 3.8, 6.4, 7.2, 9.8, 8.1, 7.4, 6.9, 9.2, 10.4, 8.8];

const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");
const short = (n: number) => (n >= 1000000 ? (n / 1000000).toFixed(1) + " jt" : Math.round(n / 1000) + " rb");

type Tab = "ringkasan" | "reservasi" | "layanan" | "pelanggan" | "pengaturan";

const TABS: { id: Tab; label: string }[] = [
  { id: "ringkasan", label: "Ringkasan" },
  { id: "reservasi", label: "Reservasi" },
  { id: "layanan", label: "Layanan" },
  { id: "pelanggan", label: "Pelanggan" },
  { id: "pengaturan", label: "Pengaturan" },
];

export default function AdminDemo() {
  const [tab, setTab] = useState<Tab>("ringkasan");
  const [bookings, setBookings] = useState(BOOKINGS);
  const [services, setServices] = useState(SERVICES);
  const [statusFilter, setStatusFilter] = useState<Status | "semua">("semua");
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [settings, setSettings] = useState({
    name: "Aurelia",
    phone: "62895335137700",
    open: "09.00",
    close: "20.00",
    breakStart: "12.30",
    breakEnd: "13.30",
    deposit: false,
    reminder: true,
  });
  const [toast, setToast] = useState<string | null>(null);

  const notify = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 2200);
  };

  const today = bookings.filter((b) => b.date === "2026-12-12");
  const confirmed = bookings.filter((b) => b.status === "dikonfirmasi").length;
  const pending = bookings.filter((b) => b.status === "baru").length;
  const revenueToday = today.filter((b) => b.status !== "batal").reduce((n, b) => n + b.total, 0);
  const avgTicket = Math.round(revenueToday / Math.max(1, today.filter((b) => b.status !== "batal").length));

  const visibleBookings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter(
      (b) =>
        (statusFilter === "semua" || b.status === statusFilter) &&
        (!q || `${b.customer} ${b.id} ${b.services.join(" ")}`.toLowerCase().includes(q))
    );
  }, [bookings, statusFilter, query]);

  const setStatus = (id: string, status: Status) => {
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
    notify(`${id} ditandai ${status}`);
  };

  const customers = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; visits: number; spent: number; last: string }>();
    for (const b of bookings) {
      if (b.status === "batal") continue;
      const c = map.get(b.customer) ?? { name: b.customer, phone: b.phone, visits: 0, spent: 0, last: b.date };
      c.visits += 1;
      c.spent += b.total;
      if (b.date > c.last) c.last = b.date;
      map.set(b.customer, c);
    }
    return [...map.values()].sort((a, b) => b.spent - a.spent);
  }, [bookings]);

  const topServices = [...services].sort((a, b) => b.booked - a.booked).slice(0, 5);
  const maxRevenue = Math.max(...REVENUE);

  const card = "border border-espresso-900/12 bg-cream-50";
  const label = "text-[10px] uppercase tracking-[0.16em] text-espresso-800/45";
  const field =
    "w-full px-0 py-2.5 bg-transparent border-0 border-b border-espresso-900/20 text-sm focus:outline-none focus:border-espresso-900 transition";

  return (
    <div className="min-h-screen bg-[#F1EAE0] text-espresso-900 font-[family-name:var(--font-salon-sans)] antialiased">
      {/* top bar */}
      <div className="bg-espresso-900 text-cream-100">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 h-12 flex items-center justify-between text-[10px] uppercase tracking-[0.16em]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-[family-name:var(--font-salon-serif)] text-[15px] tracking-[0.2em] normal-case shrink-0">{settings.name}</span>
            <span className="text-cream-100/35">Admin</span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-cream-100/45">Demo · data contoh</span>
            <a href="/demowebsalon" className="hover:text-roseclay-400 transition">Lihat website</a>
          </div>
        </div>
      </div>

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-6 lg:py-8">
        <div className="lg:grid lg:grid-cols-[190px_1fr] lg:gap-10">
          {/* nav */}
          <nav className="mb-6 lg:mb-0">
            <ul className="flex gap-5 overflow-x-auto pb-1 lg:flex-col lg:gap-0 lg:overflow-visible">
              {TABS.map((t) => (
                <li key={t.id} className="shrink-0 lg:border-b lg:border-espresso-900/10">
                  <button
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`w-full text-left py-2.5 lg:py-3 text-[11px] uppercase tracking-[0.14em] border-b-2 lg:border-b-0 transition cursor-pointer ${
                      tab === t.id ? "border-espresso-900 text-espresso-900" : "border-transparent text-espresso-800/50 hover:text-espresso-900"
                    }`}
                  >
                    {t.label}
                    {t.id === "reservasi" && pending > 0 && <span className="ml-2 text-roseclay-700">{pending}</span>}
                  </button>
                </li>
              ))}
            </ul>

            <div className="hidden lg:block mt-8 pt-6 border-t border-espresso-900/10">
              <p className={label}>Hari ini</p>
              <p className="mt-2 text-[13px]">{today.length} reservasi</p>
              <p className="text-[13px] text-espresso-800/60">{short(revenueToday)} estimasi</p>
            </div>
          </nav>

          <div>
            {/* header row */}
            <div className="flex flex-wrap items-end justify-between gap-3 pb-5 border-b border-espresso-900/15">
              <div>
                <h1 className="font-[family-name:var(--font-salon-serif)] text-[26px] sm:text-[32px] leading-tight">
                  {TABS.find((t) => t.id === tab)?.label}
                </h1>
                <p className="mt-1 text-[12px] text-espresso-800/55">Jumat, 12 Desember 2026</p>
              </div>
              <button
                type="button"
                onClick={() => notify("Reservasi baru ditambahkan ke daftar")}
                className="bg-espresso-900 text-cream-50 px-5 py-2.5 text-[10px] uppercase tracking-[0.16em] hover:bg-roseclay-700 transition cursor-pointer"
              >
                + Reservasi manual
              </button>
            </div>

            {tab === "ringkasan" && (
              <div className="pt-6 space-y-8">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { k: "Reservasi hari ini", v: String(today.length), s: `${pending} menunggu konfirmasi` },
                    { k: "Estimasi pendapatan", v: short(revenueToday), s: "belum termasuk tip" },
                    { k: "Rata-rata transaksi", v: short(avgTicket), s: "per tamu" },
                    { k: "Tingkat pembatalan", v: "8%", s: "30 hari terakhir" },
                  ].map((m) => (
                    <div key={m.k} className={`${card} p-4`}>
                      <p className={label}>{m.k}</p>
                      <p className="mt-2 font-[family-name:var(--font-salon-serif)] text-[26px] leading-none tabular-nums">{m.v}</p>
                      <p className="mt-2 text-[11px] text-espresso-800/50">{m.s}</p>
                    </div>
                  ))}
                </div>

                <div className="grid lg:grid-cols-3 gap-6">
                  <div className={`${card} p-5 lg:col-span-2`}>
                    <div className="flex items-baseline justify-between">
                      <p className={label}>Pendapatan 12 bulan</p>
                      <p className="text-[11px] text-espresso-800/45">juta rupiah</p>
                    </div>
                    <svg viewBox="0 0 320 90" className="mt-5 w-full h-[110px]" role="img" aria-label="Grafik pendapatan 12 bulan">
                      {REVENUE.map((v, i) => {
                        const h = (v / maxRevenue) * 74;
                        return (
                          <g key={i}>
                            <rect x={i * 26 + 3} y={80 - h} width={17} height={h} fill={i === REVENUE.length - 1 ? "#6f4530" : "#1d1512"} opacity={i === REVENUE.length - 1 ? 1 : 0.14} />
                          </g>
                        );
                      })}
                      <line x1="0" y1="80" x2="320" y2="80" stroke="#1d1512" strokeOpacity="0.2" />
                    </svg>
                  </div>

                  <div className={`${card} p-5`}>
                    <p className={label}>Layanan terlaris</p>
                    <ul className="mt-4 space-y-3">
                      {topServices.map((s, i) => (
                        <li key={s.id} className="flex items-baseline gap-3 text-[12.5px]">
                          <span className="text-espresso-800/30 tabular-nums w-4">{i + 1}</span>
                          <span className="flex-1 truncate">{s.name}</span>
                          <span className="tabular-nums text-espresso-800/60">{s.booked}x</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between mb-3">
                    <p className={label}>Jadwal hari ini</p>
                    <button type="button" onClick={() => setTab("reservasi")} className="text-[10px] uppercase tracking-[0.14em] border-b border-espresso-900/40 pb-0.5 cursor-pointer">
                      Semua reservasi
                    </button>
                  </div>
                  <div className={`${card} divide-y divide-espresso-900/10`}>
                    {today.map((b) => (
                      <div key={b.id} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                        <span className="text-[12px] tabular-nums w-11 text-espresso-800/60">{b.time}</span>
                        <span className="flex-1 min-w-[120px] text-[13px]">{b.customer}</span>
                        <span className="text-[12px] text-espresso-800/55 hidden sm:block flex-1 min-w-[140px] truncate">{b.services.join(" · ")}</span>
                        <span className="text-[12px] tabular-nums">{rupiah(b.total)}</span>
                        <span className={`text-[9px] uppercase tracking-[0.12em] border px-2 py-1 ${STATUS_STYLE[b.status]}`}>{b.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "reservasi" && (
              <div className="pt-6">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                  <div className="flex flex-wrap gap-4">
                    {(["semua", "baru", "dikonfirmasi", "selesai", "batal"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStatusFilter(s)}
                        className={`text-[10px] uppercase tracking-[0.14em] pb-0.5 border-b transition cursor-pointer ${
                          statusFilter === s ? "border-espresso-900 text-espresso-900" : "border-transparent text-espresso-800/45 hover:text-espresso-900"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Cari nama, ID, layanan"
                    aria-label="Cari reservasi"
                    className="w-full sm:w-64 px-3 py-2 bg-cream-50 border border-espresso-900/15 text-[12.5px] focus:outline-none focus:border-espresso-900"
                  />
                </div>

                <div className={`${card} divide-y divide-espresso-900/10`}>
                  {visibleBookings.map((b) => (
                    <div key={b.id}>
                      <button
                        type="button"
                        onClick={() => setOpenId(openId === b.id ? null : b.id)}
                        className="w-full text-left px-4 py-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 hover:bg-cream-100/60 transition cursor-pointer"
                        aria-expanded={openId === b.id}
                      >
                        <span className="text-[11px] tabular-nums text-espresso-800/45 w-20">{b.id}</span>
                        <span className="flex-1 min-w-[110px] text-[13px]">{b.customer}</span>
                        <span className="text-[12px] tabular-nums text-espresso-800/60 w-24">{b.date.slice(5)} {b.time}</span>
                        <span className="text-[12px] tabular-nums w-24">{rupiah(b.total)}</span>
                        <span className={`text-[9px] uppercase tracking-[0.12em] border px-2 py-1 ${STATUS_STYLE[b.status]}`}>{b.status}</span>
                      </button>

                      {openId === b.id && (
                        <div className="px-4 pb-5 pt-1 bg-cream-100/40">
                          <div className="grid sm:grid-cols-2 gap-4 text-[12.5px]">
                            <div>
                              <p className={label}>Layanan</p>
                              <ul className="mt-1.5 space-y-1">
                                {b.services.map((s) => (
                                  <li key={s}>{s}</li>
                                ))}
                              </ul>
                              {b.note && (
                                <>
                                  <p className={`${label} mt-4`}>Catatan</p>
                                  <p className="mt-1.5 text-espresso-800/70">{b.note}</p>
                                </>
                              )}
                            </div>
                            <div>
                              <p className={label}>Kontak</p>
                              <p className="mt-1.5">{b.phone}</p>
                              <p className="text-espresso-800/55">Sumber: {b.source}</p>
                              <div className="mt-4 flex flex-wrap gap-2">
                                {(["dikonfirmasi", "selesai", "batal"] as const).map((s) => (
                                  <button
                                    key={s}
                                    type="button"
                                    onClick={() => setStatus(b.id, s)}
                                    disabled={b.status === s}
                                    className="text-[10px] uppercase tracking-[0.12em] border border-espresso-900/25 px-3 py-1.5 hover:bg-espresso-900 hover:text-cream-50 disabled:opacity-30 transition cursor-pointer"
                                  >
                                    {s}
                                  </button>
                                ))}
                                <a
                                  href={`https://wa.me/${b.phone.replace(/[^0-9]/g, "").replace(/^0/, "62")}?text=${encodeURIComponent(`Halo ${b.customer}, reservasi ${b.id} untuk ${b.services.join(", ")} pada ${b.date} pukul ${b.time} kami konfirmasi. Terima kasih.`)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[10px] uppercase tracking-[0.12em] bg-emerald-700 text-white px-3 py-1.5 hover:bg-emerald-800 transition"
                                >
                                  Chat tamu
                                </a>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {!visibleBookings.length && <p className="px-4 py-8 text-[13px] text-espresso-800/50">Tidak ada reservasi yang cocok.</p>}
                </div>
              </div>
            )}

            {tab === "layanan" && (
              <div className="pt-6">
                <p className="text-[12px] text-espresso-800/55 mb-4">Harga dan status tampil langsung di website publik.</p>
                <div className={`${card} divide-y divide-espresso-900/10`}>
                  {services.map((s) => (
                    <div key={s.id} className="px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                      <span className="flex-1 min-w-[150px] text-[13px]">{s.name}</span>
                      <span className="text-[10px] uppercase tracking-[0.12em] text-espresso-800/40 w-28">{s.category}</span>
                      <span className="text-[12px] text-espresso-800/55 w-16 tabular-nums">{s.duration}m</span>
                      <input
                        type="number"
                        value={s.price}
                        onChange={(e) =>
                          setServices((prev) => prev.map((x) => (x.id === s.id ? { ...x, price: Number(e.target.value) || 0 } : x)))
                        }
                        aria-label={`Harga ${s.name}`}
                        className="w-24 px-2 py-1 bg-transparent border border-espresso-900/15 text-[12px] tabular-nums text-right focus:outline-none focus:border-espresso-900"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setServices((prev) => prev.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x)));
                          notify(`${s.name} ${s.active ? "disembunyikan" : "ditampilkan"}`);
                        }}
                        className={`text-[9px] uppercase tracking-[0.12em] border px-2.5 py-1.5 transition cursor-pointer ${
                          s.active ? "border-emerald-700/40 text-emerald-800" : "border-espresso-900/20 text-espresso-800/45"
                        }`}
                      >
                        {s.active ? "Aktif" : "Nonaktif"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "pelanggan" && (
              <div className="pt-6">
                <div className={`${card} divide-y divide-espresso-900/10`}>
                  <div className="hidden sm:flex px-4 py-2 text-[9px] uppercase tracking-[0.14em] text-espresso-800/40">
                    <span className="flex-1">Nama</span>
                    <span className="w-32">Telepon</span>
                    <span className="w-20 text-right">Kunjungan</span>
                    <span className="w-28 text-right">Total belanja</span>
                  </div>
                  {customers.map((c) => (
                    <div key={c.name} className="px-4 py-3 flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-1">
                      <span className="flex-1 min-w-[130px] text-[13px]">{c.name}</span>
                      <span className="text-[12px] text-espresso-800/55 w-32 tabular-nums">{c.phone}</span>
                      <span className="text-[12px] w-20 sm:text-right tabular-nums">{c.visits}x</span>
                      <span className="text-[12px] w-28 sm:text-right tabular-nums">{rupiah(c.spent)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "pengaturan" && (
              <div className="pt-6 grid lg:grid-cols-2 gap-8">
                <div className="space-y-5">
                  <div>
                    <label htmlFor="setName" className={label}>Nama studio</label>
                    <input id="setName" type="text" value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value })} className={field} />
                  </div>
                  <div>
                    <label htmlFor="setPhone" className={label}>Nomor WhatsApp</label>
                    <input id="setPhone" type="text" value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} className={field} />
                  </div>
                  <div className="grid grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="setOpen" className={label}>Buka</label>
                      <input id="setOpen" type="text" value={settings.open} onChange={(e) => setSettings({ ...settings, open: e.target.value })} className={field} />
                    </div>
                    <div>
                      <label htmlFor="setClose" className={label}>Tutup</label>
                      <input id="setClose" type="text" value={settings.close} onChange={(e) => setSettings({ ...settings, close: e.target.value })} className={field} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-5">
                    <div>
                      <label htmlFor="setBreakStart" className={label}>Istirahat mulai</label>
                      <input id="setBreakStart" type="text" value={settings.breakStart} onChange={(e) => setSettings({ ...settings, breakStart: e.target.value })} className={field} />
                    </div>
                    <div>
                      <label htmlFor="setBreakEnd" className={label}>Istirahat selesai</label>
                      <input id="setBreakEnd" type="text" value={settings.breakEnd} onChange={(e) => setSettings({ ...settings, breakEnd: e.target.value })} className={field} />
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  {[
                    { key: "deposit" as const, title: "Deposit saat booking", text: "Minta DP Rp50.000 untuk paket di atas Rp500.000." },
                    { key: "reminder" as const, title: "Reminder H-1", text: "Kirim pesan WhatsApp otomatis sehari sebelum jadwal." },
                  ].map((o) => (
                    <button
                      key={o.key}
                      type="button"
                      onClick={() => setSettings({ ...settings, [o.key]: !settings[o.key] })}
                      className={`w-full text-left p-4 border transition cursor-pointer ${settings[o.key] ? "border-espresso-900/40 bg-cream-50" : "border-espresso-900/12"}`}
                      aria-pressed={settings[o.key]}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-[13px] font-medium">{o.title}</p>
                          <p className="mt-1 text-[11.5px] leading-relaxed text-espresso-800/55">{o.text}</p>
                        </div>
                        <span className={`shrink-0 w-9 h-5 border relative transition ${settings[o.key] ? "bg-espresso-900 border-espresso-900" : "border-espresso-900/30"}`}>
                          <span className={`absolute top-0.5 w-3.5 h-3.5 bg-cream-50 transition-all ${settings[o.key] ? "left-[18px]" : "left-0.5"}`} />
                        </span>
                      </div>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => notify("Pengaturan disimpan")}
                    className="w-full bg-espresso-900 text-cream-50 py-3 text-[10px] uppercase tracking-[0.16em] hover:bg-roseclay-700 transition cursor-pointer"
                  >
                    Simpan pengaturan
                  </button>
                  <p className="text-[11px] leading-relaxed text-espresso-800/45">
                    Demo statis. Di versi produksi, perubahan tersimpan ke database dan langsung tampil di website.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-espresso-900 text-cream-50 px-4 py-2.5 text-[11px] uppercase tracking-[0.14em]">
          {toast}
        </div>
      )}
    </div>
  );
}
