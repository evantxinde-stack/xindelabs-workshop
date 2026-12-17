"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  computePetStage,
  MINI_GAME_REGISTRY,
  PET_ACCESSORY_CATALOG,
  PET_FOOD_CATALOG,
  PET_SPECIES,
  type ArcadeConfig,
  type ArcadeModuleReward,
  type MiniGameId,
  type PetProfile,
  type PetSpecies,
} from "@/lib/xindepet";
import { PetAvatar } from "@/components/arcade/PetAvatar";
import { AiArenaGame } from "@/components/arcade/AiArenaGame";
import { CyberDashGame } from "@/components/arcade/CyberDashGame";
import { playGameSound } from "@/components/CelebrationOverlay";

type LeaderboardRow = {
  petName: string;
  ownerName: string;
  species: PetSpecies;
  stage: number;
  stageTitle: string;
  totalCoinsEarned: number;
  modulesCount: number;
  gamesPlayed: number;
  equippedAccessories: string[];
};

const STORAGE_EMAIL_KEY = "xindepet_player_email";

export default function XindePetClient({ initialConfig }: { initialConfig: ArcadeConfig }) {
  const [config, setConfig] = useState<ArcadeConfig>(initialConfig);
  const [profile, setProfile] = useState<PetProfile | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [booting, setBooting] = useState(true);

  // Adoption form
  const [returningMode, setReturningMode] = useState(false);
  const [species, setSpecies] = useState<PetSpecies>("hermes");
  const [petName, setPetName] = useState("Hermes Jr");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Hub state
  const [tab, setTab] = useState<"pet" | "arcade" | "shop" | "leaderboard">("pet");
  const [activeGame, setActiveGame] = useState<MiniGameId | null>(null);
  const [toast, setToast] = useState<string>("");
  const [celebrating, setCelebrating] = useState(false);
  const [unlockedModal, setUnlockedModal] = useState<{
    module: ArcadeModuleReward;
    evolvedTitle?: string;
  } | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setCelebrating(true);
    setTimeout(() => setCelebrating(false), 1400);
    setTimeout(() => setToast((prev) => (prev === msg ? "" : prev)), 3600);
  }

  useEffect(() => {
    let savedEmail = "";
    try {
      savedEmail = localStorage.getItem(STORAGE_EMAIL_KEY) || "";
    } catch {}
    const qs = savedEmail ? `?email=${encodeURIComponent(savedEmail)}` : "";
    fetch(`/api/arcade/pet${qs}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.config) setConfig(json.config);
        if (json.profile) setProfile(json.profile);
        if (Array.isArray(json.leaderboard)) setLeaderboard(json.leaderboard);
      })
      .catch(() => {})
      .finally(() => setBooting(false));
  }, []);

  async function handleAdopt(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError("");
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (returningMode) {
        const res = await fetch(`/api/arcade/pet?email=${encodeURIComponent(cleanEmail)}`);
        const json = await res.json();
        if (!json.profile) {
          setFormError("Email belum punya Pet. Yuk daftar Adopsi Pet baru!");
          return;
        }
        setProfile(json.profile);
        if (Array.isArray(json.leaderboard)) setLeaderboard(json.leaderboard);
        try {
          localStorage.setItem(STORAGE_EMAIL_KEY, cleanEmail);
        } catch {}
        playGameSound("xp", false);
        return;
      }

      const res = await fetch("/api/arcade/pet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adopt",
          name: ownerName,
          email: cleanEmail,
          whatsapp,
          petName,
          species,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Gagal mengadopsi Pet.");
        return;
      }
      setProfile(json.profile);
      if (Array.isArray(json.leaderboard)) setLeaderboard(json.leaderboard);
      try {
        localStorage.setItem(STORAGE_EMAIL_KEY, cleanEmail);
      } catch {}
      playGameSound("levelup", false);
      showToast(
        json.returning
          ? `Selamat datang kembali! ${json.profile.petName} merindukanmu.`
          : `🎉 ${json.profile.petName} berhasil diadopsi! Bonus +25 XindeCoin masuk!`,
      );
    } catch {
      setFormError("Koneksi bermasalah, coba lagi ya.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGameFinish(gameId: MiniGameId, result: { score: number; rawCoins: number }) {
    setActiveGame(null);
    if (!profile) return;
    try {
      const res = await fetch("/api/arcade/pet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reward",
          email: profile.email,
          gameId,
          score: result.score,
          rawCoins: result.rawCoins,
        }),
      });
      const json = await res.json();
      if (res.ok && json.profile) {
        setProfile(json.profile);
        if (Array.isArray(json.leaderboard)) setLeaderboard(json.leaderboard);
        playGameSound("xp", false);
        showToast(
          `🪙 +${json.coinsEarned} XindeCoin!${json.multiplier > 1 ? ` (Event ${json.multiplier}x!)` : ""} · Skor ${result.score}`,
        );
      }
    } catch {}
  }

  async function callShopAction(payload: Record<string, unknown>, successFallback: string) {
    if (!profile) return;
    const res = await fetch("/api/arcade/pet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: profile.email, ...payload }),
    });
    const json = await res.json();
    if (!res.ok) {
      showToast(`⚠️ ${json.error || "Gagal memproses transaksi."}`);
      playGameSound("wrong", false);
      return;
    }
    if (json.profile) setProfile(json.profile);
    if (Array.isArray(json.leaderboard)) setLeaderboard(json.leaderboard);
    if (json.module) {
      playGameSound("levelup", false);
      setUnlockedModal({
        module: json.module,
        evolvedTitle: json.evolved?.title,
      });
    } else {
      playGameSound("xp", false);
      showToast(json.message || successFallback);
    }
  }

  function logoutPet() {
    try {
      localStorage.removeItem(STORAGE_EMAIL_KEY);
    } catch {}
    setProfile(null);
    setActiveGame(null);
  }

  function sharePetToWhatsapp() {
    if (!profile) return;
    const stg = computePetStage(profile.unlockedModules.length);
    const text = `Aku baru adopsi AI Pet "${profile.petName}" (Stage ${stg.stage} ${stg.title}) di XindePet Arcade! Udah kumpulin ${profile.totalCoinsEarned} XindeCoin buat tuker modul AI gratis. Coba main bareng yuk: https://xindelabs.web.id/play`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  }

  if (!config.enabled) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050A07] px-6 text-center text-white">
        <p className="text-5xl">🤖</p>
        <h1 className="mt-4 text-2xl font-black">XindePet Arcade Sedang Maintenance</h1>
        <p className="mt-2 max-w-md text-sm text-white/60">
          Kami sedang menyiapkan mini-game &amp; event XindeCoin terbaru. Kembali lagi sebentar lagi ya!
        </p>
        <Link
          href="/"
          className="mt-6 rounded-xl bg-[#00FF88] px-5 py-2.5 text-sm font-bold text-[#050A07]"
        >
          Kembali ke XindeLabs →
        </Link>
      </div>
    );
  }

  const stage = computePetStage(profile?.unlockedModules?.length ?? 0);
  const enabledGames = MINI_GAME_REGISTRY.filter((g) => config.games[g.id]?.enabled);
  const activeModules = config.modules.filter((m) => m.active);
  const eventMult = config.event.active ? config.event.coinMultiplier : 1;

  return (
    <div className="min-h-screen bg-[#050A07] text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#163020] bg-[#050A07]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-baseline gap-2">
            <span className="text-lg font-black tracking-tight text-white">
              xindelabs<span className="text-[#00FF88]">.</span>
            </span>
            <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#00FF88]">
              XINDEPET ARCADE
            </span>
          </Link>

          {profile ? (
            <div className="flex items-center gap-2.5">
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-black text-amber-300">
                🪙 {profile.coins} Koin
              </span>
              <button
                type="button"
                onClick={logoutPet}
                className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-white/60 hover:text-white"
              >
                Ganti Akun
              </button>
            </div>
          ) : (
            <Link
              href="https://learn.xindelabs.web.id"
              className="font-mono text-xs text-white/60 hover:text-[#00FF88]"
            >
              Member Area ↗
            </Link>
          )}
        </div>
      </header>

      {/* Event Mode Banner */}
      {config.event.active ? (
        <div className="border-b border-amber-400/30 bg-gradient-to-r from-amber-500/15 via-[#00FF88]/15 to-amber-500/15 px-4 py-2 text-center">
          <p className="font-mono text-xs font-bold text-amber-200">
            {config.event.title} — <span className="text-white/85">{config.event.subtitle}</span>
          </p>
        </div>
      ) : null}

      {/* Floating Toast */}
      {toast ? (
        <div className="fixed right-4 top-16 z-50 rounded-2xl border border-[#00FF88]/50 bg-[#071911]/95 px-4 py-3 font-mono text-xs font-bold text-[#00FF88] shadow-[0_12px_35px_rgba(0,255,136,0.2)]">
          {toast}
        </div>
      ) : null}

      {/* Unlocked Module Reward Modal */}
      {unlockedModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#00FF88]/50 bg-[#07150F] p-6 text-center shadow-[0_0_50px_rgba(0,255,136,0.25)]">
            <p className="text-4xl">🎓</p>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
              {unlockedModal.evolvedTitle
                ? `⚡ PET EVOLUSI → ${unlockedModal.evolvedTitle}!`
                : "// modul berhasil dibuka"}
            </p>
            <h3 className="mt-2 text-xl font-black text-white">{unlockedModal.module.title}</h3>
            <p className="mt-2 text-xs text-white/70">{unlockedModal.module.description}</p>
            {unlockedModal.module.voucherCode ? (
              <div className="mt-4 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3">
                <p className="font-mono text-[10px] text-amber-200">KODE VOUCHER SPESIAL</p>
                <p className="mt-1 font-mono text-lg font-black tracking-widest text-amber-300">
                  {unlockedModal.module.voucherCode}
                </p>
              </div>
            ) : null}
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <a
                href={unlockedModal.module.rewardUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-[#00FF88] px-5 py-2.5 text-sm font-bold text-[#050A07] hover:bg-[#5cffb3]"
              >
                Buka Akses Modul Sekarang ↗
              </a>
              <button
                type="button"
                onClick={() => setUnlockedModal(null)}
                className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-white/70 hover:text-white"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <main className="mx-auto max-w-5xl px-4 py-8">
        {booting ? (
          <div className="py-24 text-center font-mono text-xs text-white/50">
            Menyiapkan XindePet Arcade...
          </div>
        ) : !profile ? (
          /* ===================== ADOPTION SCREEN (LEAD CAPTURE) ===================== */
          <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-3 py-1 font-mono text-[11px] font-bold text-[#00FF88]">
                🎮 FREE AI TAMAGOTCHI + ARCADE
              </span>
              <h1 className="text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">
                {config.headline}
              </h1>
              <p className="text-sm leading-relaxed text-white/70">{config.subheadline}</p>

              <div className="grid grid-cols-3 gap-3 pt-2">
                {PET_SPECIES.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => {
                      setSpecies(sp.id);
                      setPetName(`${sp.name.split(" ")[0]} Jr`);
                    }}
                    className={`rounded-2xl border p-3 text-center transition ${
                      species === sp.id
                        ? "border-[#00FF88] bg-[#0A2016] shadow-[0_0_24px_-8px_rgba(0,255,136,0.5)]"
                        : "border-[#163020] bg-[#0A140E] hover:border-white/25"
                    }`}
                  >
                    <PetAvatar species={sp.id} stage={1} size={78} />
                    <p className="mt-2 text-xs font-bold text-white">{sp.name}</p>
                    <p className="mt-0.5 line-clamp-2 text-[10px] text-white/50">{sp.tagline}</p>
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleAdopt}
              className="rounded-3xl border border-[#163020] bg-[#0A140E] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                    {returningMode ? "// lanjut rawat pet" : "// adopsi pet gratis (+25 koin)"}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    {returningMode ? "Masuk ke Pet Kamu" : "Beri Nama & Adopsi AI Pet"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReturningMode((v) => !v);
                    setFormError("");
                  }}
                  className="font-mono text-[11px] text-[#00FF88] underline underline-offset-4"
                >
                  {returningMode ? "Adopsi Baru" : "Sudah punya Pet?"}
                </button>
              </div>

              <div className="mt-5 space-y-3.5">
                {!returningMode ? (
                  <>
                    <div>
                      <label className="mb-1 block font-mono text-[11px] text-white/60">
                        Nama AI Pet Kamu
                      </label>
                      <input
                        type="text"
                        required
                        value={petName}
                        onChange={(e) => setPetName(e.target.value)}
                        placeholder="Contoh: Hermes Jr"
                        className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-[#00FF88] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[11px] text-white/60">
                        Nama Kamu
                      </label>
                      <input
                        type="text"
                        required
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="Nama panggilan / lengkap"
                        className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-[#00FF88] focus:outline-none"
                      />
                    </div>
                  </>
                ) : null}

                <div>
                  <label className="mb-1 block font-mono text-[11px] text-white/60">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="kamu@email.com"
                    className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-[#00FF88] focus:outline-none"
                  />
                </div>

                {!returningMode ? (
                  <div>
                    <label className="mb-1 block font-mono text-[11px] text-white/60">
                      WhatsApp (untuk kirim akses modul gratis)
                    </label>
                    <input
                      type="tel"
                      required
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-[#00FF88] focus:outline-none"
                    />
                  </div>
                ) : null}

                {formError ? <p className="text-xs text-rose-400">{formError}</p> : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#00FF88] py-3 text-sm font-black text-[#050A07] transition hover:bg-[#5cffb3] disabled:opacity-50"
                >
                  {submitting
                    ? "Menyiapkan Pet..."
                    : returningMode
                      ? "Lanjutkan Main →"
                      : "🚀 Adopsi Pet & Dapat +25 Koin →"}
                </button>
              </div>
            </form>
          </div>
        ) : activeGame ? (
          /* ===================== ACTIVE MINI-GAME ARENA ===================== */
          <div>
            {activeGame === "arena_io" ? (
              <AiArenaGame
                petName={profile.petName}
                species={profile.species}
                eventMultiplier={eventMult}
                onFinish={(res) => handleGameFinish("arena_io", res)}
                onCancel={() => setActiveGame(null)}
              />
            ) : (
              <CyberDashGame
                petName={profile.petName}
                species={profile.species}
                eventMultiplier={eventMult}
                onFinish={(res) => handleGameFinish("cyber_dash", res)}
                onCancel={() => setActiveGame(null)}
              />
            )}
          </div>
        ) : (
          /* ===================== TAMAGOTCHI HUB ===================== */
          <div className="space-y-6">
            {/* Navigation Tabs */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: "pet", label: "🏠 Rawat Pet" },
                { id: "arcade", label: `🎮 Arcade (${enabledGames.length} Game)` },
                { id: "shop", label: "🏪 XindeCoin Shop" },
                { id: "leaderboard", label: "🏆 Leaderboard" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                    tab === t.id
                      ? "bg-[#00FF88] text-[#050A07]"
                      : "border border-[#163020] bg-[#0A140E] text-white/75 hover:border-[#00FF88]/50 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* TAB 1: RAWAT PET */}
            {tab === "pet" ? (
              <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
                <div className="rounded-3xl border border-[#163020] bg-[#0A140E] p-6 text-center">
                  <div className="flex items-center justify-between text-xs">
                    <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-3 py-1 font-mono text-[10px] font-bold text-[#00FF88]">
                      STAGE {stage.stage} · {stage.title}
                    </span>
                    <span className="font-mono text-[11px] text-white/50">
                      Owner: {profile.ownerName}
                    </span>
                  </div>

                  <div className="my-5">
                    <PetAvatar
                      species={profile.species}
                      stage={stage.stage}
                      equippedAccessories={profile.equippedAccessories}
                      mood={profile.mood}
                      size={190}
                      celebrating={celebrating}
                    />
                  </div>

                  <h2 className="text-2xl font-black text-white">{profile.petName}</h2>
                  <p className="mt-1 font-mono text-xs text-white/55">
                    {stage.nextModules
                      ? `Ajari ${stage.nextModules - profile.unlockedModules.length} modul lagi untuk berevolusi!`
                      : "🏆 Evolusi Maksimal Tercapai!"}
                  </p>

                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTab("arcade")}
                      className="rounded-xl bg-[#00FF88] px-5 py-2.5 text-xs font-black text-[#050A07] hover:bg-[#5cffb3]"
                    >
                      🎮 Main Cari Koin →
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("shop")}
                      className="rounded-xl border border-[#00FF88]/40 bg-[#00FF88]/10 px-4 py-2.5 text-xs font-bold text-[#00FF88] hover:bg-[#00FF88]/20"
                    >
                      🏪 Beli Makanan / Modul
                    </button>
                    <button
                      type="button"
                      onClick={sharePetToWhatsapp}
                      className="rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-white/75 hover:border-[#00FF88]/40 hover:text-white"
                    >
                      📤 Share Pet
                    </button>
                  </div>
                </div>

                {/* Status Bars & Unlocked Modules */}
                <div className="space-y-4">
                  <div className="rounded-3xl border border-[#163020] bg-[#0A140E] p-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                      // status ai pet
                    </p>
                    <div className="mt-4 space-y-3.5">
                      {[
                        { label: "⚡ Energy", val: profile.energy, color: "bg-[#00FF88]" },
                        { label: "😊 Mood", val: profile.mood, color: "bg-sky-400" },
                        {
                          label: "🧠 Intelligence",
                          val: Math.min(100, profile.intelligence),
                          color: "bg-amber-400",
                        },
                      ].map((bar) => (
                        <div key={bar.label}>
                          <div className="flex justify-between font-mono text-xs">
                            <span className="text-white/80">{bar.label}</span>
                            <span className="text-white/60">{bar.val}%</span>
                          </div>
                          <div className="mt-1.5 h-2 rounded-full bg-white/10">
                            <div
                              className={`h-2 rounded-full transition-all ${bar.color}`}
                              style={{ width: `${bar.val}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
                      <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                        <p className="font-mono text-lg font-black text-amber-300">{profile.coins}</p>
                        <p className="font-mono text-[10px] text-white/50">XindeCoin</p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                        <p className="font-mono text-lg font-black text-[#00FF88]">
                          {profile.unlockedModules.length}
                        </p>
                        <p className="font-mono text-[10px] text-white/50">Modul Belajar</p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                        <p className="font-mono text-lg font-black text-sky-300">{profile.gamesPlayed}</p>
                        <p className="font-mono text-[10px] text-white/50">Game Dimainkan</p>
                      </div>
                    </div>
                  </div>

                  {/* My Unlocked Modules */}
                  <div className="rounded-3xl border border-[#163020] bg-[#0A140E] p-5">
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                      // modul yang sudah dikuasai {profile.petName}
                    </p>
                    {profile.unlockedModules.length === 0 ? (
                      <p className="mt-3 text-xs text-white/55">
                        Belum ada modul terbuka. Main di <strong>Arcade</strong> untuk kumpulin XindeCoin, lalu beli modul di <strong>Shop</strong>!
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2">
                        {profile.unlockedModules.map((id) => {
                          const mod = config.modules.find((m) => m.id === id);
                          if (!mod) return null;
                          return (
                            <a
                              key={id}
                              href={mod.rewardUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-between gap-3 rounded-xl border border-[#00FF88]/30 bg-[#071911] px-3.5 py-2.5 text-xs transition hover:border-[#00FF88]"
                            >
                              <span className="font-bold text-white">🎓 {mod.title}</span>
                              <span className="shrink-0 font-mono text-[#00FF88]">Buka ↗</span>
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : null}

            {/* TAB 2: ARCADE MINI-GAMES */}
            {tab === "arcade" ? (
              <div className="space-y-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                    // pilih mini-game untuk cari xindecoin
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    Modular Arcade {eventMult > 1 ? `· 🔥 Event ${eventMult}x Koin!` : ""}
                  </h2>
                </div>
                {enabledGames.length === 0 ? (
                  <p className="rounded-2xl border border-white/10 bg-[#0A140E] p-6 text-sm text-white/60">
                    Belum ada mini-game yang aktif saat ini.
                  </p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {enabledGames.map((g) => (
                      <div
                        key={g.id}
                        className="flex flex-col justify-between rounded-3xl border border-[#163020] bg-[#0A140E] p-5 transition hover:border-[#00FF88]/50"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-3xl">{g.icon}</span>
                            <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2.5 py-0.5 font-mono text-[10px] text-[#00FF88]">
                              {g.genre}
                            </span>
                          </div>
                          <h3 className="mt-3 text-lg font-bold text-white">{g.title}</h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-white/65">{g.tagline}</p>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4">
                          <div className="font-mono text-[11px] text-white/55">
                            Best: <strong className="text-white">{profile.highScores?.[g.id] || 0}</strong> · Max{" "}
                            <span className="text-amber-300">🪙 {Math.round(g.maxCoinsPerRun * eventMult)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveGame(g.id)}
                            className="rounded-xl bg-[#00FF88] px-4 py-2 text-xs font-black text-[#050A07] hover:bg-[#5cffb3]"
                          >
                            Main Sekarang →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            {/* TAB 3: XINDECOIN SHOP */}
            {tab === "shop" ? (
              <div className="space-y-7">
                {/* 3A. Learning Modules (Funnel Rewards) */}
                <section className="space-y-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                      // ajari pet-mu skill baru (evolusi pet + buka modul gratis!)
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-white">📚 Modul Belajar &amp; Hadiah Spesial</h2>
                  </div>
                  <div className="grid gap-4 md:grid-cols-3">
                    {activeModules.map((mod) => {
                      const unlocked = profile.unlockedModules.includes(mod.id);
                      return (
                        <div
                          key={mod.id}
                          className={`flex flex-col justify-between rounded-2xl border p-4 ${
                            unlocked
                              ? "border-[#00FF88]/50 bg-[#071911]"
                              : "border-[#163020] bg-[#0A140E]"
                          }`}
                        >
                          <div>
                            <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2 py-0.5 font-mono text-[9px] font-bold text-[#00FF88]">
                              {mod.badge}
                            </span>
                            <h3 className="mt-2.5 text-sm font-bold text-white">{mod.title}</h3>
                            <p className="mt-1 text-xs leading-relaxed text-white/60">{mod.description}</p>
                          </div>
                          <div className="mt-4 pt-3 border-t border-white/10">
                            {unlocked ? (
                              <a
                                href={mod.rewardUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block w-full rounded-xl bg-[#00FF88]/15 py-2 text-center text-xs font-bold text-[#00FF88] hover:bg-[#00FF88] hover:text-[#050A07]"
                              >
                                ✓ Terbuka — Buka Modul ↗
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  callShopAction(
                                    { action: "buy_module", moduleId: mod.id },
                                    "Modul berhasil dibuka!",
                                  )
                                }
                                className="w-full rounded-xl bg-[#00FF88] py-2 text-xs font-black text-[#050A07] hover:bg-[#5cffb3]"
                              >
                                Tukar 🪙 {mod.cost} Koin
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* 3B. Food */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-white">🍔 Makanan Pet (Isi Energy &amp; Mood)</h2>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {PET_FOOD_CATALOG.map((food) => (
                      <div
                        key={food.id}
                        className="flex flex-col justify-between rounded-2xl border border-[#163020] bg-[#0A140E] p-4"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-2xl">{food.icon}</span>
                            <span className="font-mono text-xs font-bold text-amber-300">
                              🪙 {food.cost}
                            </span>
                          </div>
                          <h3 className="mt-2 text-sm font-bold text-white">{food.name}</h3>
                          <p className="mt-1 text-xs text-white/55">{food.description}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            callShopAction({ action: "buy_food", foodId: food.id }, "Pet kenyang!")
                          }
                          className="mt-4 w-full rounded-xl border border-[#00FF88]/40 bg-[#00FF88]/10 py-2 text-xs font-bold text-[#00FF88] hover:bg-[#00FF88] hover:text-[#050A07]"
                        >
                          Beri Makan ({food.cost} Koin)
                        </button>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 3C. Accessories */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-white">🎨 Penampilan &amp; Aksesoris Pet</h2>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {PET_ACCESSORY_CATALOG.map((acc) => {
                      const owned = profile.ownedAccessories.includes(acc.id);
                      const equipped = profile.equippedAccessories.includes(acc.id);
                      return (
                        <div
                          key={acc.id}
                          className="flex flex-col justify-between rounded-2xl border border-[#163020] bg-[#0A140E] p-4"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-2xl">{acc.icon}</span>
                              <span className="font-mono text-xs font-bold text-amber-300">
                                {owned ? "Dimiliki" : `🪙 ${acc.cost}`}
                              </span>
                            </div>
                            <h3 className="mt-2 text-sm font-bold text-white">{acc.name}</h3>
                            <p className="mt-1 text-xs text-white/55">{acc.description}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              callShopAction(
                                {
                                  action: owned ? "equip_accessory" : "buy_accessory",
                                  accessoryId: acc.id,
                                },
                                equipped ? "Aksesoris dilepas" : "Aksesoris dipakai!",
                              )
                            }
                            className={`mt-4 w-full rounded-xl py-2 text-xs font-bold transition ${
                              equipped
                                ? "border border-[#00FF88] bg-[#00FF88]/20 text-[#00FF88]"
                                : owned
                                  ? "border border-white/20 bg-white/5 text-white hover:border-[#00FF88]"
                                  : "bg-[#00FF88] text-[#050A07] hover:bg-[#5cffb3]"
                            }`}
                          >
                            {equipped ? "Dipakai ✓ (Lepas)" : owned ? "Pakai" : `Beli 🪙 ${acc.cost}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            ) : null}

            {/* TAB 4: LEADERBOARD */}
            {tab === "leaderboard" ? (
              <div className="rounded-3xl border border-[#163020] bg-[#0A140E] p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                  // top 10 ai pet xindelabs
                </p>
                <h2 className="mt-1 text-xl font-bold text-white">🏆 Hall of Fame XindePet</h2>
                {leaderboard.length === 0 ? (
                  <p className="mt-4 text-xs text-white/55">Belum ada pet di leaderboard.</p>
                ) : (
                  <div className="mt-4 space-y-2">
                    {leaderboard.map((row, idx) => (
                      <div
                        key={`${row.petName}-${idx}`}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-3"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#00FF88]/15 font-mono text-xs font-black text-[#00FF88]">
                            #{idx + 1}
                          </span>
                          <div>
                            <p className="text-sm font-bold text-white">
                              {row.petName}{" "}
                              <span className="font-mono text-[10px] font-normal text-[#00FF88]">
                                Stg.{row.stage} {row.stageTitle}
                              </span>
                            </p>
                            <p className="text-[11px] text-white/50">
                              Owner: {row.ownerName} · {row.gamesPlayed} game
                            </p>
                          </div>
                        </div>
                        <div className="text-right font-mono text-xs">
                          <p className="font-bold text-amber-300">🪙 {row.totalCoinsEarned}</p>
                          <p className="text-[10px] text-white/50">{row.modulesCount} modul</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}
      </main>
    </div>
  );
}
