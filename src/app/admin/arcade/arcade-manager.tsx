"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_ARCADE_CONFIG,
  MINI_GAME_REGISTRY,
  type ArcadeConfig,
  type ArcadeModuleReward,
} from "@/lib/xindepet";

type RecentPet = {
  email: string;
  ownerName: string;
  whatsapp: string;
  petName: string;
  species: string;
  coins: number;
  totalCoinsEarned: number;
  gamesPlayed: number;
  modulesCount: number;
  stageTitle: string;
  updatedAt: string;
};

export default function ArcadeManager() {
  const [config, setConfig] = useState<ArcadeConfig>(DEFAULT_ARCADE_CONFIG);
  const [stats, setStats] = useState({ totalPets: 0, totalGamesPlayed: 0, totalModulesUnlocked: 0 });
  const [recentPets, setRecentPets] = useState<RecentPet[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/admin/arcade")
      .then((r) => r.json())
      .then((json) => {
        if (json.config) setConfig(json.config);
        if (json.stats) setStats(json.stats);
        if (Array.isArray(json.recentPets)) setRecentPets(json.recentPets);
      })
      .finally(() => setLoading(false));
  }, []);

  async function saveConfig() {
    setSaving(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/arcade", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice(`❌ ${json.error || "Gagal menyimpan konfigurasi."}`);
      } else {
        if (json.config) setConfig(json.config);
        setNotice("✅ Pengaturan XindePet & Arcade berhasil disimpan!");
      }
    } finally {
      setSaving(false);
    }
  }

  function updateModule(idx: number, patch: Partial<ArcadeModuleReward>) {
    setConfig((prev) => ({
      ...prev,
      modules: prev.modules.map((m, i) => (i === idx ? { ...m, ...patch } : m)),
    }));
  }

  function addModule() {
    setConfig((prev) => ({
      ...prev,
      modules: [
        ...prev.modules,
        {
          id: `mod-${Date.now()}`,
          title: "Hadiah Modul / Webinar Baru",
          description: "Deskripsi singkat manfaat modul atau event ini.",
          cost: 80,
          badge: "BONUS",
          rewardUrl: "https://learn.xindelabs.web.id",
          voucherCode: "",
          active: true,
        },
      ],
    }));
  }

  function removeModule(idx: number) {
    setConfig((prev) => ({
      ...prev,
      modules: prev.modules.filter((_, i) => i !== idx),
    }));
  }

  if (loading) {
    return <div className="p-6 font-mono text-xs text-white/50">Memuat XindePet &amp; Arcade...</div>;
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
            // lead magnet game control
          </p>
          <h1 className="mt-1 text-2xl font-black text-white">XindePet &amp; Arcade Manager</h1>
          <p className="mt-1 text-xs text-white/55">
            Atur status aktif mini-game, Event Multiplier koin, dan katalog hadiah modul di halaman publik{" "}
            <a
              href="/play"
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[#00FF88] underline underline-offset-4"
            >
              /play ↗
            </a>
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={saveConfig}
          className="rounded-xl bg-[#00FF88] px-5 py-2.5 text-xs font-black text-[#050A07] hover:bg-[#5cffb3] disabled:opacity-50"
        >
          {saving ? "Menyimpan..." : "Simpan Pengaturan"}
        </button>
      </div>

      {notice ? (
        <div className="rounded-xl border border-[#00FF88]/30 bg-[#0A2016] px-4 py-2.5 text-xs text-[#A7F3D0]">
          {notice}
        </div>
      ) : null}

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#163020] bg-[#0A140E] p-4">
          <p className="font-mono text-[10px] uppercase text-white/45">Total Pet Teradopsi</p>
          <p className="mt-1 font-mono text-2xl font-black text-[#00FF88]">{stats.totalPets}</p>
        </div>
        <div className="rounded-2xl border border-[#163020] bg-[#0A140E] p-4">
          <p className="font-mono text-[10px] uppercase text-white/45">Total Sesi Mini-Game</p>
          <p className="mt-1 font-mono text-2xl font-black text-sky-300">{stats.totalGamesPlayed}</p>
        </div>
        <div className="rounded-2xl border border-[#163020] bg-[#0A140E] p-4">
          <p className="font-mono text-[10px] uppercase text-white/45">Modul Ditukar Koin</p>
          <p className="mt-1 font-mono text-2xl font-black text-amber-300">{stats.totalModulesUnlocked}</p>
        </div>
      </div>

      {/* Master Kill Switch & Mini-Game Toggles */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#163020] bg-[#0A140E] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">Saklar Utama &amp; Mini-Games</h2>
              <p className="text-xs text-white/50">Nyalakan/matikan `/play` atau tiap mini-game kapan saja.</p>
            </div>
            <label className="flex items-center gap-2 font-mono text-xs font-bold text-[#00FF88]">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig((p) => ({ ...p, enabled: e.target.checked }))}
                className="h-4 w-4 accent-[#00FF88]"
              />
              /play Aktif
            </label>
          </div>

          {/* 50 First-Pick Limit -> Blind Box Gacha Control */}
          <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-amber-200">
                  🎰 Batas Slot Pilih Bebas (Sebelum Blind Box Gacha)
                </p>
                <p className="text-[11px] text-white/60">
                  User ke-1 s/d batas ini bebas pilih 12 Pet. Setelah penuh (atau isi 0 untuk langsung tes Gacha), otomatis Mode Blind Box Gacha!
                </p>
              </div>
              <input
                type="number"
                min={0}
                max={10000}
                value={config.firstPickLimit ?? 50}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, firstPickLimit: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-24 rounded-lg border border-amber-400/40 bg-black/45 px-3 py-1.5 font-mono text-xs font-black text-amber-300"
              />
            </div>
            <p className="mt-2 font-mono text-[10px] text-[#00FF88]">
              Status live: {stats.totalPets} / {config.firstPickLimit ?? 50} terisi —{" "}
              {stats.totalPets >= (config.firstPickLimit ?? 50)
                ? "🎰 MODE BLIND BOX GACHA AKTIF"
                : `🔥 MODE PILIH BEBAS (Sisa ${(config.firstPickLimit ?? 50) - stats.totalPets} slot)`}
            </p>
          </div>

          <div className="space-y-2.5">
            {MINI_GAME_REGISTRY.map((g) => (
              <label
                key={g.id}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-black/30 px-3.5 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    {g.icon} {g.title}
                  </p>
                  <p className="text-[11px] text-white/50">{g.genre}</p>
                </div>
                <input
                  type="checkbox"
                  checked={config.games[g.id]?.enabled !== false}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      games: { ...p.games, [g.id]: { enabled: e.target.checked } },
                    }))
                  }
                  className="h-4 w-4 accent-[#00FF88]"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Event Mode */}
        <section className="rounded-2xl border border-[#163020] bg-[#0A140E] p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">🔥 Event Mode (Bonus Koin)</h2>
              <p className="text-xs text-white/50">Aktifkan saat campaign webinar atau weekend promo.</p>
            </div>
            <label className="flex items-center gap-2 font-mono text-xs font-bold text-amber-300">
              <input
                type="checkbox"
                checked={config.event.active}
                onChange={(e) =>
                  setConfig((p) => ({ ...p, event: { ...p.event, active: e.target.checked } }))
                }
                className="h-4 w-4 accent-amber-400"
              />
              Event Aktif
            </label>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[10px] text-white/55">Judul Banner Event</label>
            <input
              type="text"
              value={config.event.title}
              onChange={(e) =>
                setConfig((p) => ({ ...p, event: { ...p.event, title: e.target.value } }))
              }
              className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white focus:border-[#00FF88] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] text-white/55">Deskripsi Event</label>
            <input
              type="text"
              value={config.event.subtitle}
              onChange={(e) =>
                setConfig((p) => ({ ...p, event: { ...p.event, subtitle: e.target.value } }))
              }
              className="w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-white focus:border-[#00FF88] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block font-mono text-[10px] text-white/55">
              Multiplier Koin (1x – 5x)
            </label>
            <input
              type="number"
              min={1}
              max={5}
              step={0.5}
              value={config.event.coinMultiplier}
              onChange={(e) =>
                setConfig((p) => ({
                  ...p,
                  event: { ...p.event, coinMultiplier: Number(e.target.value) || 2 },
                }))
              }
              className="w-32 rounded-xl border border-white/15 bg-black/35 px-3 py-2 font-mono text-xs text-white focus:border-[#00FF88] focus:outline-none"
            />
          </div>
        </section>
      </div>

      {/* XCoin Shop: Learning Modules / Funnel Rewards */}
      <section className="rounded-2xl border border-[#163020] bg-[#0A140E] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">📚 Katalog Modul &amp; Hadiah XCoin Shop</h2>
            <p className="text-xs text-white/50">
              Hadiah yang bisa ditukar pakai XCoin (otomatis mengevolusi Pet &amp; mengarahkan leads ke funnel-mu).
            </p>
          </div>
          <button
            type="button"
            onClick={addModule}
            className="rounded-xl border border-[#00FF88]/40 bg-[#00FF88]/10 px-3.5 py-2 text-xs font-bold text-[#00FF88] hover:bg-[#00FF88]/20"
          >
            + Tambah Hadiah Modul
          </button>
        </div>

        <div className="space-y-3">
          {config.modules.map((mod, idx) => (
            <div
              key={mod.id}
              className="grid gap-3 rounded-2xl border border-white/10 bg-black/30 p-4 md:grid-cols-2"
            >
              <div>
                <label className="mb-1 block font-mono text-[10px] text-white/50">Judul Modul / Hadiah</label>
                <input
                  type="text"
                  value={mod.title}
                  onChange={(e) => updateModule(idx, { title: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-white/50">Harga (Koin)</label>
                  <input
                    type="number"
                    min={5}
                    value={mod.cost}
                    onChange={(e) => updateModule(idx, { cost: Number(e.target.value) || 50 })}
                    className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 font-mono text-xs text-amber-300"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] text-white/50">Badge</label>
                  <input
                    type="text"
                    value={mod.badge}
                    onChange={(e) => updateModule(idx, { badge: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 font-mono text-xs text-[#00FF88]"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block font-mono text-[10px] text-white/50">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={mod.description}
                  onChange={(e) => updateModule(idx, { description: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] text-white/50">
                  Link Tujuan (Modul / Webinar / Sales Page)
                </label>
                <input
                  type="url"
                  value={mod.rewardUrl}
                  onChange={(e) => updateModule(idx, { rewardUrl: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 font-mono text-xs text-white"
                />
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="mb-1 block font-mono text-[10px] text-white/50">
                    Kode Voucher (Opsional)
                  </label>
                  <input
                    type="text"
                    value={mod.voucherCode || ""}
                    onChange={(e) => updateModule(idx, { voucherCode: e.target.value })}
                    placeholder="Contoh: XINDEPET"
                    className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
                <label className="flex items-center gap-1.5 pb-2 font-mono text-[11px] text-white/75">
                  <input
                    type="checkbox"
                    checked={mod.active}
                    onChange={(e) => updateModule(idx, { active: e.target.checked })}
                    className="h-4 w-4 accent-[#00FF88]"
                  />
                  Aktif
                </label>
                <button
                  type="button"
                  onClick={() => removeModule(idx)}
                  className="mb-0.5 rounded-lg border border-rose-400/30 px-2.5 py-2 text-xs text-rose-300 hover:bg-rose-500/15"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Pets */}
      <section className="rounded-2xl border border-[#163020] bg-[#0A140E] p-5">
        <h2 className="text-base font-bold text-white">Pemain XindePet Terbaru</h2>
        {recentPets.length === 0 ? (
          <p className="mt-3 text-xs text-white/50">Belum ada pemain yang mengadopsi Pet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 font-mono text-[10px] uppercase text-white/45">
                <tr>
                  <th className="py-2 pr-3">Pet</th>
                  <th className="py-2 pr-3">Owner / Email</th>
                  <th className="py-2 pr-3">WA</th>
                  <th className="py-2 pr-3">Koin</th>
                  <th className="py-2 pr-3">Game</th>
                  <th className="py-2">Modul</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-white/80">
                {recentPets.map((p) => (
                  <tr key={p.email}>
                    <td className="py-2.5 pr-3 font-bold text-white">
                      {p.petName}{" "}
                      <span className="font-mono text-[10px] font-normal text-[#00FF88]">
                        ({p.stageTitle})
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      {p.ownerName}
                      <div className="font-mono text-[10px] text-white/45">{p.email}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-white/60">
                      {p.whatsapp || "-"}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-amber-300">🪙 {p.coins}</td>
                    <td className="py-2.5 pr-3 font-mono">{p.gamesPlayed}</td>
                    <td className="py-2.5 font-mono text-[#00FF88]">{p.modulesCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
