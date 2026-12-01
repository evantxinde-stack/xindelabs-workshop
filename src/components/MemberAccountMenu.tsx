"use client";

import { useEffect, useRef, useState } from "react";
import { badgeStyle } from "@/lib/community";

export type MemberCertItem = {
  certificate_number: string;
  class_title: string;
  created_at?: string | null;
};

export type MemberPurchaseItem = {
  id: string;
  title: string;
  amount: number | null;
  status: string;
  paid_at?: string | null;
  created_at?: string | null;
};

type Props = {
  memberName?: string;
  memberEmail?: string;
  badge?: string;
  isAdmin?: boolean;
  certificates?: MemberCertItem[];
  purchases?: MemberPurchaseItem[];
  initialNotifEnabled?: boolean;
};

type ActiveModal = null | "settings" | "certificates" | "purchases";

function initialsOf(name?: string, email?: string) {
  const src = (name || email || "M").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

function fmtDate(iso?: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function MemberAccountMenu({
  memberName = "Member",
  memberEmail = "",
  badge = "Connect Circle",
  isAdmin = false,
  certificates = [],
  purchases = [],
  initialNotifEnabled = true,
}: Props) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [notifEnabled, setNotifEnabled] = useState(initialNotifEnabled);
  const [notifSaving, setNotifSaving] = useState(false);
  const [notifStatus, setNotifStatus] = useState("");

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [pwMessage, setPwMessage] = useState("");
  const [pwBusy, setPwBusy] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDropdownOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [dropdownOpen]);

  useEffect(() => {
    if (!modal) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setModal(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modal]);

  useEffect(() => {
    function onOpenSettings() {
      setDropdownOpen(false);
      setModal("settings");
    }
    window.addEventListener("xindelabs:open-settings", onOpenSettings);
    return () => window.removeEventListener("xindelabs:open-settings", onOpenSettings);
  }, []);

  async function logout() {
    await fetch("/api/member/logout", { method: "POST" });
    location.href = "/learn";
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwBusy(true);
    setPwMessage("");
    const res = await fetch("/api/member/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ current, password: next }),
    });
    const data = await res.json().catch(() => ({}));
    setPwMessage(
      res.ok
        ? "Password berhasil diganti. Gunakan password baru saat login berikutnya."
        : data.error || "Gagal ganti password.",
    );
    if (res.ok) {
      setCurrent("");
      setNext("");
    }
    setPwBusy(false);
  }

  async function toggleNotifications(nextVal: boolean) {
    setNotifEnabled(nextVal);
    setNotifSaving(true);
    setNotifStatus("");
    try {
      const res = await fetch("/api/member/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_pref", enabled: nextVal }),
      });
      if (res.ok) {
        setNotifStatus(
          nextVal
            ? "Notifikasi update baru diaktifkan ✓"
            : "Notifikasi update baru dimatikan",
        );
        window.dispatchEvent(
          new CustomEvent("xindelabs:notif-pref", { detail: { enabled: nextVal } }),
        );
      } else {
        setNotifStatus("Gagal menyimpan pengaturan notifikasi.");
      }
    } finally {
      setNotifSaving(false);
    }
  }

  function goToMyClasses() {
    setDropdownOpen(false);
    window.dispatchEvent(new CustomEvent("xindelabs:switch-tab", { detail: { tab: "classroom" } }));
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setDropdownOpen((v) => !v)}
        aria-expanded={dropdownOpen}
        aria-label="Menu profil member"
        className="flex items-center gap-2 rounded-full border border-white/15 bg-[#0A140E] p-1 pr-2.5 text-left transition hover:border-[#00FF88]/50"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00FF88]/20 font-mono text-xs font-bold text-[#00FF88]">
          {initialsOf(memberName, memberEmail)}
        </span>
        <span className="hidden max-w-[110px] truncate text-xs font-semibold text-white/85 sm:inline">
          {memberName}
        </span>
        <span className="text-[10px] text-white/45">▾</span>
      </button>

      {dropdownOpen ? (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl border border-[#163020] bg-[#0A140E]/95 shadow-2xl backdrop-blur-xl"
        >
          {/* User Identity Header */}
          <div className="border-b border-white/10 px-4 py-3.5">
            <p className="truncate text-sm font-bold text-white">{memberName}</p>
            {memberEmail ? (
              <p className="mt-0.5 truncate font-mono text-[11px] text-white/45">{memberEmail}</p>
            ) : null}
            <span
              className={`mt-2 inline-block rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${badgeStyle(badge, isAdmin)}`}
            >
              {badge}
            </span>
          </div>

          {/* Menu Items */}
          <div className="p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={goToMyClasses}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-white/80 transition hover:bg-white/5 hover:text-[#00FF88]"
            >
              <span className="flex items-center gap-2.5">
                <span className="text-xs opacity-70">📚</span>
                <span>Kelas Saya</span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setDropdownOpen(false);
                setModal("settings");
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-white/80 transition hover:bg-white/5 hover:text-[#00FF88]"
            >
              <span className="flex items-center gap-2.5">
                <span className="text-xs opacity-70">⚙️</span>
                <span>Profile &amp; Pengaturan</span>
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setDropdownOpen(false);
                setModal("certificates");
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-white/80 transition hover:bg-white/5 hover:text-[#00FF88]"
            >
              <span className="flex items-center gap-2.5">
                <span className="text-xs opacity-70">🏅</span>
                <span>Sertifikat</span>
              </span>
              {certificates.length > 0 ? (
                <span className="rounded-full bg-[#00FF88]/15 px-2 py-0.5 font-mono text-[10px] text-[#00FF88]">
                  {certificates.length}
                </span>
              ) : null}
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setDropdownOpen(false);
                setModal("purchases");
              }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm text-white/80 transition hover:bg-white/5 hover:text-[#00FF88]"
            >
              <span className="flex items-center gap-2.5">
                <span className="text-xs opacity-70">🧾</span>
                <span>Pembelian</span>
              </span>
              {purchases.length > 0 ? (
                <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white/60">
                  {purchases.length}
                </span>
              ) : null}
            </button>
          </div>

          <div className="border-t border-white/10 p-1.5">
            <button
              type="button"
              role="menuitem"
              onClick={logout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm text-red-300/85 transition hover:bg-red-500/10 hover:text-red-200"
            >
              <span className="text-xs">↪</span>
              <span>Keluar</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* ===================== MODAL: PROFILE & PENGATURAN ===================== */}
      {modal === "settings" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Profile & Pengaturan"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-md space-y-5 rounded-3xl border border-[#163020] bg-[#0A140E] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00FF88]">
                  // profile &amp; pengaturan
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">{memberName}</h2>
                <p className="font-mono text-xs text-white/45">{memberEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Tutup"
                className="rounded-lg border border-white/10 px-2.5 py-1 font-mono text-xs text-white/60 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Notification Preference Toggle */}
            <div className="rounded-2xl border border-white/10 bg-black/25 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-white">Notifikasi Update Baru</p>
                  <p className="mt-0.5 text-xs text-white/50">
                    Tampilkan info &amp; badge lonceng saat ada materi atau pengumuman baru dari XindeLabs.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifEnabled}
                  disabled={notifSaving}
                  onClick={() => toggleNotifications(!notifEnabled)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    notifEnabled ? "bg-[#00FF88]" : "bg-white/20"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#050A07] transition-all ${
                      notifEnabled ? "left-[22px]" : "left-0.5"
                    }`}
                  />
                </button>
              </div>
              {notifStatus ? (
                <p className="mt-2 font-mono text-[11px] text-[#00FF88]">{notifStatus}</p>
              ) : null}
            </div>

            {/* Change Password Form */}
            <form onSubmit={changePassword} className="space-y-3 border-t border-white/10 pt-4">
              <p className="text-sm font-semibold text-white">Ganti Password</p>
              <input
                required
                type="password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                placeholder="Password sekarang"
                className="input-dark w-full"
              />
              <input
                required
                minLength={6}
                type="password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
                placeholder="Password baru (min. 6 karakter)"
                className="input-dark w-full"
              />
              <button
                type="submit"
                disabled={pwBusy}
                className="w-full rounded-xl bg-[#00FF88] px-4 py-2.5 text-sm font-bold text-[#050A07] transition hover:bg-[#5cffb3] disabled:opacity-50"
              >
                {pwBusy ? "Menyimpan…" : "Simpan Password"}
              </button>
              {pwMessage ? <p className="text-xs text-[#00FF88]">{pwMessage}</p> : null}
            </form>
          </div>
        </div>
      ) : null}

      {/* ===================== MODAL: SERTIFIKAT ===================== */}
      {modal === "certificates" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sertifikat Saya"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-lg space-y-4 rounded-3xl border border-[#163020] bg-[#0A140E] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00FF88]">
                  // sertifikat
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">Sertifikat Kamu</h2>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Tutup"
                className="rounded-lg border border-white/10 px-2.5 py-1 font-mono text-xs text-white/60 hover:text-white"
              >
                ✕
              </button>
            </div>

            {certificates.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-black/25 p-6 text-center text-sm text-white/55">
                Belum ada sertifikat. Selesaikan 100% bab di kelas kamu untuk klaim sertifikat!
              </div>
            ) : (
              <div className="max-h-80 space-y-2.5 overflow-y-auto">
                {certificates.map((cert) => (
                  <div
                    key={cert.certificate_number}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#00FF88]/25 bg-[#0B1F16] p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{cert.class_title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-white/45">
                        {cert.certificate_number} · {fmtDate(cert.created_at)}
                      </p>
                    </div>
                    <a
                      href={`/certificate/${encodeURIComponent(cert.certificate_number)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 rounded-xl bg-[#00FF88] px-3 py-1.5 text-xs font-bold text-[#050A07] hover:bg-[#5cffb3]"
                    >
                      Lihat ↗
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* ===================== MODAL: PEMBELIAN ===================== */}
      {modal === "purchases" ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Riwayat Pembelian"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-lg space-y-4 rounded-3xl border border-[#163020] bg-[#0A140E] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00FF88]">
                  // riwayat transaksi
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">Pembelian Kamu</h2>
              </div>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Tutup"
                className="rounded-lg border border-white/10 px-2.5 py-1 font-mono text-xs text-white/60 hover:text-white"
              >
                ✕
              </button>
            </div>

            {purchases.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-black/25 p-6 text-center text-sm text-white/55">
                Belum ada riwayat pembelian tercatat di akun ini.
              </div>
            ) : (
              <div className="max-h-80 space-y-2.5 overflow-y-auto">
                {purchases.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0B1F16] p-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">{p.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-white/45">
                        {fmtDate(p.paid_at || p.created_at)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-sm font-bold text-[#00FF88]">
                        {p.amount != null ? `Rp${Number(p.amount).toLocaleString("id-ID")}` : "—"}
                      </p>
                      <span className="inline-block rounded-full border border-[#00FF88]/35 bg-[#00FF88]/10 px-2 py-0.5 font-mono text-[9px] uppercase text-[#00FF88]">
                        {p.status === "paid" ? "Lunas" : p.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
