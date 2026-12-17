"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  computePetStage,
  getSpeciesDef,
  MINI_GAME_REGISTRY,
  PET_ACCESSORY_CATALOG,
  PET_FOOD_CATALOG,
  PET_SPECIES,
  petLevelFromXp,
  type ArcadeConfig,
  type ArcadeModuleReward,
  type MiniGameId,
  type PetProfile,
  type PetRarity,
  type PetSpecies,
} from "@/lib/xindepet";
import { PetAvatar } from "@/components/arcade/PetAvatar";
import { LiveMeshPetAvatar } from "@/components/arcade/LiveMeshPetAvatar";
import { WebtoonIntro } from "@/components/arcade/WebtoonIntro";
import { SharePetModal } from "@/components/arcade/SharePetModal";
import { PetTutorialOverlay } from "@/components/arcade/PetTutorialOverlay";
import { GachaBlindBox } from "@/components/arcade/GachaBlindBox";
import { AiArenaGame } from "@/components/arcade/AiArenaGame";
import { CyberDashGame } from "@/components/arcade/CyberDashGame";
import { playGameSound } from "@/components/CelebrationOverlay";
import { playPetVoice } from "@/lib/pet-sounds";

type LeaderboardRow = {
  petName: string;
  ownerName: string;
  species: PetSpecies;
  level: number;
  xp: number;
  stage: 1 | 2 | 3;
  stageTitle: string;
  isDead?: boolean;
  totalCoinsEarned: number;
  modulesCount: number;
  gamesPlayed: number;
  equippedAccessories: string[];
};

const STORAGE_EMAIL_KEY = "xindepet_player_email";
const STORAGE_STORY_KEY = "xindepet_story_seen";
const STORAGE_MUTE_KEY = "xindepet_sound_muted";
const STORAGE_TUTORIAL_KEY = "xindepet_tutorial_done";

export default function XindePetClient({ initialConfig }: { initialConfig: ArcadeConfig }) {
  const [config, setConfig] = useState<ArcadeConfig>(initialConfig);
  const [profile, setProfile] = useState<PetProfile | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [booting, setBooting] = useState(true);
  const [showStory, setShowStory] = useState(false);
  const [soundMuted, setSoundMuted] = useState(false);
  const [refCode, setRefCode] = useState("");
  const [showTutorial, setShowTutorial] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareHeadline, setShareHeadline] = useState<string | undefined>(undefined);
  const [gachaStatus, setGachaStatus] = useState({
    totalPets: 0,
    firstPickLimit: initialConfig.firstPickLimit ?? 50,
    remainingFreePick: initialConfig.firstPickLimit ?? 50,
    gachaMode: (initialConfig.firstPickLimit ?? 50) <= 0,
  });
  const [pendingGacha, setPendingGacha] = useState<{
    profile: PetProfile;
    rarity: PetRarity;
  } | null>(null);

  // Adoption / Reborn form
  const [returningMode, setReturningMode] = useState(false);
  const [species, setSpecies] = useState<PetSpecies>("naga");
  const [petName, setPetName] = useState("Cyber Dragon");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Hub state
  const [tab, setTab] = useState<"pet" | "arcade" | "shop" | "modules" | "leaderboard">("pet");
  const [activeGame, setActiveGame] = useState<MiniGameId | null>(null);
  const [toast, setToast] = useState<string>("");
  const [celebrating, setCelebrating] = useState(false);
  const [evolutionModal, setEvolutionModal] = useState<{
    species: PetSpecies;
    petName: string;
    stage: 1 | 2 | 3;
    title: string;
    coinBonusPct: number;
  } | null>(null);
  const [unlockedModal, setUnlockedModal] = useState<{
    module: ArcadeModuleReward;
    xpEarned?: number;
  } | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setCelebrating(true);
    setTimeout(() => setCelebrating(false), 1400);
    setTimeout(() => setToast((prev) => (prev === msg ? "" : prev)), 4000);
  }

  useEffect(() => {
    let savedEmail = "";
    let storySeen = false;
    let tutorialDone = false;
    try {
      const params = new URLSearchParams(window.location.search);
      const r = params.get("ref");
      if (r) setRefCode(r.trim().toUpperCase());
      savedEmail = localStorage.getItem(STORAGE_EMAIL_KEY) || "";
      storySeen = localStorage.getItem(STORAGE_STORY_KEY) === "1";
      tutorialDone = localStorage.getItem(STORAGE_TUTORIAL_KEY) === "1";
      if (localStorage.getItem(STORAGE_MUTE_KEY) === "1") setSoundMuted(true);
    } catch {}
    const qs = savedEmail ? `?email=${encodeURIComponent(savedEmail)}` : "";
    fetch(`/api/arcade/pet${qs}`)
      .then((r) => r.json())
      .then((json) => {
        if (json.config) setConfig(json.config);
        if (json.gachaStatus) setGachaStatus(json.gachaStatus);
        if (json.profile) {
          setProfile(json.profile);
          if (!tutorialDone) setShowTutorial(true);
        } else if (!storySeen) {
          setShowStory(true);
        }
        if (Array.isArray(json.leaderboard)) setLeaderboard(json.leaderboard);
      })
      .catch(() => {
        if (!storySeen) setShowStory(true);
      })
      .finally(() => setBooting(false));
  }, []);

  function finishTutorial() {
    try {
      localStorage.setItem(STORAGE_TUTORIAL_KEY, "1");
    } catch {}
    setShowTutorial(false);
  }

  function toggleSoundMute() {
    setSoundMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_MUTE_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  }

  function finishStory() {
    try {
      localStorage.setItem(STORAGE_STORY_KEY, "1");
    } catch {}
    setShowStory(false);
  }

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
          setFormError("Email belum punya Pet. Yuk pilih Cyber Pet & adopsi baru!");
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
          refCode: refCode || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Gagal mengadopsi Pet.");
        return;
      }
      setProfile(json.profile);
      if (json.gachaStatus) setGachaStatus(json.gachaStatus);
      if (Array.isArray(json.leaderboard)) setLeaderboard(json.leaderboard);
      try {
        localStorage.setItem(STORAGE_EMAIL_KEY, cleanEmail);
      } catch {}

      if (json.gachaResult && !json.returning) {
        setPendingGacha({ profile: json.profile, rarity: json.gachaResult.rarity });
        return;
      }

      try {
        if (localStorage.getItem(STORAGE_TUTORIAL_KEY) !== "1") {
          setShowTutorial(true);
        }
      } catch {}
      playGameSound("levelup", false);
      showToast(
        json.returning
          ? `Selamat datang kembali! ${json.profile.petName} menunggumu.`
          : json.referralBonus
            ? `🎉 ${json.profile.petName} diadopsi! Bonus +${25 + json.referralBonus} XCoin (termasuk bonus referral!)`
            : `🎉 ${json.profile.petName} berhasil diadopsi! Bonus +25 XCoin masuk!`,
      );
    } catch {
      setFormError("Koneksi bermasalah, coba lagi ya.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReborn(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSubmitting(true);
    setFormError("");
    try {
      const res = await fetch("/api/arcade/pet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reborn",
          email: profile.email,
          species,
          petName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.error || "Gagal reborn Pet.");
        return;
      }
      setProfile(json.profile);
      if (Array.isArray(json.leaderboard)) setLeaderboard(json.leaderboard);
      if (json.gachaResult) {
        setPendingGacha({ profile: json.profile, rarity: json.gachaResult.rarity });
        return;
      }
      playGameSound("xp", false);
      showToast(
        json.lostAccessory
          ? `🔄 ${json.profile.petName} lahir kembali (Lv.1)! 💔 1 aksesoris (${json.lostAccessory.icon} ${json.lostAccessory.name}) hilang.`
          : `🔄 ${json.profile.petName} lahir kembali di Lv.1! Jaga agar tidak kelaparan ya!`,
      );
    } catch {
      setFormError("Koneksi terputus.");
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
        if (json.evolved) {
          playGameSound("levelup", false);
          setEvolutionModal({
            species: json.profile.species,
            petName: json.profile.petName,
            stage: json.evolved.stage,
            title: json.evolved.title,
            coinBonusPct: json.evolved.coinBonusPct,
          });
        } else {
          playGameSound("xp", false);
          showToast(
            `🪙 +${json.coinsEarned} Koin · ⚡ +${json.xpEarned} XP${json.multiplier > 1 ? ` (Event ${json.multiplier}x!)` : ""}`,
          );
        }
      } else if (json.isDead && json.profile) {
        setProfile(json.profile);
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
      if (json.isDead && json.profile) setProfile(json.profile);
      showToast(`⚠️ ${json.error || "Gagal memproses transaksi."}`);
      playGameSound("wrong", false);
      return;
    }
    if (json.profile) setProfile(json.profile);
    if (Array.isArray(json.leaderboard)) setLeaderboard(json.leaderboard);

    if (json.evolved && json.profile) {
      playGameSound("levelup", false);
      setEvolutionModal({
        species: json.profile.species,
        petName: json.profile.petName,
        stage: json.evolved.stage,
        title: json.evolved.title,
        coinBonusPct: json.evolved.coinBonusPct,
      });
    }

    if (json.module) {
      playGameSound("levelup", false);
      setUnlockedModal({
        module: json.module,
        xpEarned: json.xpEarned,
      });
    } else if (!json.evolved) {
      playGameSound("xp", false);
      showToast(json.message || successFallback);
    }
  }

  async function handleGachaRename(finalName: string) {
    if (!pendingGacha) return;
    const res = await fetch("/api/arcade/pet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "rename",
        email: pendingGacha.profile.email,
        petName: finalName,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.profile) {
      setProfile(json.profile);
      if (Array.isArray(json.leaderboard)) setLeaderboard(json.leaderboard);
    }
    setPendingGacha(null);
    try {
      if (localStorage.getItem(STORAGE_TUTORIAL_KEY) !== "1") setShowTutorial(true);
    } catch {}
  }

  function logoutPet() {
    try {
      localStorage.removeItem(STORAGE_EMAIL_KEY);
    } catch {}
    setProfile(null);
    setActiveGame(null);
  }

  if (!config.enabled) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050A07] px-6 text-center text-white">
        <p className="text-5xl">🐉</p>
        <h1 className="mt-4 text-2xl font-black">XindePet Arcade Sedang Maintenance</h1>
        <p className="mt-2 max-w-md text-sm text-white/60">
          Kami sedang menyiapkan mini-game &amp; event XCoin terbaru. Kembali lagi sebentar lagi ya!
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

  const petLv = petLevelFromXp(profile?.xp ?? 0);
  const stage = computePetStage(petLv.level, true);
  const mySpeciesDef = profile ? getSpeciesDef(profile.species) : getSpeciesDef(species);
  const enabledGames = MINI_GAME_REGISTRY.filter((g) => config.games[g.id]?.enabled);
  const activeModules = config.modules.filter((m) => m.active);
  const eventMult = config.event.active ? config.event.coinMultiplier : 1;
  const isStarving = Boolean(profile && !profile.isDead && profile.hunger < 30);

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
              CYBER PET ARCADE
            </span>
          </Link>

          {profile ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSoundMute}
                aria-label="Toggle sound"
                className="rounded-lg border border-white/15 px-2 py-1 text-xs text-white/70 hover:text-white"
              >
                {soundMuted ? "🔇" : "🔊"}
              </button>
              <span className="hidden rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-2.5 py-1 font-mono text-[11px] font-bold text-[#00FF88] sm:inline-block">
                Lv.{petLv.level} · Evo {stage.stage}
              </span>
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-xs font-black text-amber-300">
                🪙 {profile.coins} Koin
              </span>
              <button
                type="button"
                onClick={logoutPet}
                className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-white/60 hover:text-white"
              >
                Keluar
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleSoundMute}
                aria-label="Toggle sound"
                className="rounded-lg border border-white/15 px-2 py-1 text-xs text-white/70 hover:text-white"
              >
                {soundMuted ? "🔇" : "🔊"}
              </button>
              <Link
                href="https://learn.xindelabs.web.id"
                className="font-mono text-xs text-white/60 hover:text-[#00FF88]"
              >
                Member Area ↗
              </Link>
            </div>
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
        <div className="fixed right-4 top-16 z-50 max-w-sm rounded-2xl border border-[#00FF88]/50 bg-[#071911]/95 px-4 py-3 font-mono text-xs font-bold text-[#00FF88] shadow-[0_12px_35px_rgba(0,255,136,0.2)]">
          {toast}
        </div>
      ) : null}

      {/* Cyber Blind Box Gacha Reveal Modal */}
      {pendingGacha ? (
        <GachaBlindBox
          profile={pendingGacha.profile}
          rarity={pendingGacha.rarity}
          muted={soundMuted}
          onRenameAndEnter={handleGachaRename}
          onShareResult={(tag) => {
            setPendingGacha(null);
            setShareHeadline(tag);
            setShareOpen(true);
          }}
        />
      ) : null}

      {/* Share Pet & Referral Modal */}
      {shareOpen && profile ? (
        <SharePetModal
          profile={profile}
          headlineTag={shareHeadline}
          onClose={() => {
            setShareOpen(false);
            setShareHeadline(undefined);
          }}
        />
      ) : null}

      {/* 1-Time Interactive Guided Tutorial */}
      {showTutorial && profile && !profile.isDead && !activeGame && !pendingGacha ? (
        <PetTutorialOverlay onFinish={finishTutorial} />
      ) : null}

      {/* Evolution Celebration Modal */}
      {evolutionModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#00FF88] bg-[#07150F] p-6 text-center shadow-[0_0_70px_rgba(0,255,136,0.35)]">
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#00FF88]">
              ⚡ evolution unlocked · stage {evolutionModal.stage}
            </p>
            <h3 className="mt-2 text-2xl font-black text-white">
              {evolutionModal.petName} Berevolusi!
            </h3>
            <p className="mt-1 font-mono text-xs text-amber-300">{evolutionModal.title}</p>
            <div className="my-5">
              <LiveMeshPetAvatar
                species={evolutionModal.species}
                stage={evolutionModal.stage}
                equippedAccessories={profile?.equippedAccessories || []}
                size={290}
                celebrating
                muted={soundMuted}
              />
            </div>
            <p className="rounded-xl border border-[#00FF88]/30 bg-[#00FF88]/10 px-3 py-2 text-xs text-[#A7F3D0]">
              🎁 Bonus permanen aktif: <strong>+{evolutionModal.coinBonusPct}% XCoin</strong> di semua mini-game!
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  const tag =
                    evolutionModal.stage >= 3
                      ? `🏆 FINAL APEX UNLOCKED: ${evolutionModal.petName.toUpperCase()}!`
                      : `⚡ EVOLUSI ${evolutionModal.stage}: ${evolutionModal.petName.toUpperCase()}!`;
                  setEvolutionModal(null);
                  setShareHeadline(tag);
                  setShareOpen(true);
                }}
                className="w-full rounded-xl bg-amber-400 py-3 text-sm font-black text-[#050A07] shadow-[0_0_25px_rgba(250,204,21,0.35)] hover:bg-amber-300"
              >
                📤 Share Evolusi ke IG Story / TikTok (+50 XCoin)
              </button>
              <button
                type="button"
                onClick={() => setEvolutionModal(null)}
                className="w-full rounded-xl bg-[#00FF88] py-2.5 text-xs font-black text-[#050A07] hover:bg-[#5cffb3]"
              >
                Lanjutkan Main →
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Unlocked Module Reward Modal */}
      {unlockedModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#00FF88]/50 bg-[#07150F] p-6 text-center shadow-[0_0_50px_rgba(0,255,136,0.25)]">
            <p className="text-4xl">🎓</p>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
              // modul terbuka {unlockedModal.xpEarned ? `· +${unlockedModal.xpEarned} XP` : ""}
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

      <main className="mx-auto max-w-5xl px-4 py-8 pb-28">
        {booting ? (
          <div className="py-24 text-center font-mono text-xs text-white/50">
            Menyiapkan Cyber Pets...
          </div>
        ) : showStory ? (
          <WebtoonIntro
            muted={soundMuted}
            onComplete={finishStory}
          />
        ) : !profile ? (
          /* ===================== ADOPTION SCREEN (CYBER PET PICKER + LEAD CAPTURE) ===================== */
          <div className="space-y-8">
            <div className="text-center max-w-3xl mx-auto">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-3 py-1 font-mono text-[11px] font-bold text-[#00FF88]">
                🐉 XINDELABS // CYBER PETS
              </span>
              <h1 className="mt-4 text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">
                {config.headline}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/70">{config.subheadline}</p>
            </div>

            <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_0.75fr]">
              {/* Left side: First-50 Free Pick Grid OR Blind Box Gacha Showcase */}
              {gachaStatus.gachaMode ? (
                <div className="space-y-4">
                  <div className="rounded-3xl border-2 border-[#00FF88]/45 bg-[#07150F] p-6 text-center shadow-[0_0_50px_-15px_rgba(0,255,136,0.35)]">
                    <span className="inline-block rounded-full border border-amber-400/45 bg-amber-500/15 px-3 py-1 font-mono text-[10px] font-black text-amber-300">
                      🎰 BLIND BOX GACHA MODE AKTIF ({gachaStatus.firstPickLimit} SLOT PILIH BEBAS PENUH!)
                    </span>
                    <div className="mx-auto my-6 flex h-36 w-36 animate-bounce items-center justify-center rounded-full border-4 border-[#00FF88] bg-[radial-gradient(circle_at_35%_30%,#10B981,#064E3B_55%,#040D09_100%)] shadow-[0_0_45px_rgba(0,255,136,0.5)]">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#00FF88] font-mono text-4xl font-black text-[#050A07]">
                        ?
                      </span>
                    </div>
                    <h2 className="text-xl font-black text-white">Buka Cyber Blind Box Pertamamu!</h2>
                    <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-white/70">
                      Isi datamu di samping untuk menarik <strong>1 Cyber Capsule Misterius</strong> secara acak dari 12 Cyber Pets — berpeluang mendapatkan <strong className="text-amber-300">LEGENDARY Dragon &amp; Tiger</strong> atau <strong className="text-purple-300">EPIC Goat (Tahun Kambing)</strong>!
                    </p>
                    <div className="mt-4 grid grid-cols-3 gap-2 text-center font-mono text-[10px]">
                      <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-2.5 text-amber-200">
                        <p className="font-black">🟡 LEGENDARY</p>
                        <p className="mt-0.5 text-[9px]">12% · Dragon, Tiger</p>
                      </div>
                      <div className="rounded-xl border border-purple-400/35 bg-purple-500/10 p-2.5 text-purple-200">
                        <p className="font-black">🟣 EPIC</p>
                        <p className="mt-0.5 text-[9px]">30% · Goat, Rabbit, Snake, Horse, Monkey</p>
                      </div>
                      <div className="rounded-xl border border-[#00FF88]/30 bg-[#00FF88]/10 p-2.5 text-[#A7F3D0]">
                        <p className="font-black">🟢 RARE</p>
                        <p className="mt-0.5 text-[9px]">58% · Rat, Ox, Rooster, Dog, Pig</p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2">
                  <span className="font-mono text-[11px] font-bold text-amber-200">
                    🔥 Sisa {gachaStatus.remainingFreePick}/{gachaStatus.firstPickLimit} Slot Pilih Bebas!
                  </span>
                  <span className="font-mono text-[10px] text-white/65">
                    Setelah penuh → otomatis Mode Blind Box Gacha 🎰
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#00FF88]">
                    1. Pilih Cyber Pet Kamu
                  </p>
                  <span className="font-mono text-[11px] text-white/50">
                    Terpilih: <strong className="text-white">{mySpeciesDef.name}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {PET_SPECIES.map((sp) => {
                    const selected = species === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => {
                          setSpecies(sp.id);
                          setPetName(`Cyber ${sp.name}`);
                          playPetVoice(sp.id, soundMuted);
                        }}
                        className={`relative rounded-2xl border p-2 text-center transition ${
                          selected
                            ? "border-[#00FF88] bg-[#0A2016] shadow-[0_0_24px_-6px_rgba(0,255,136,0.55)]"
                            : "border-[#163020] bg-[#0A140E] hover:border-white/30"
                        }`}
                      >
                        <span
                          className={`absolute right-1.5 top-1.5 z-10 rounded px-1 py-0.5 font-mono text-[7px] font-black ${
                            sp.rarity === "LEGENDARY"
                              ? "bg-amber-400 text-black"
                              : sp.rarity === "EPIC"
                                ? "bg-purple-500 text-white"
                                : "bg-emerald-700/90 text-white"
                          }`}
                        >
                          {sp.rarity}
                        </span>
                        <PetAvatar species={sp.id} stage={1} size={96} compact />
                        <p className="mt-1.5 font-mono text-[11px] font-bold text-white">
                          {sp.number}. {sp.name}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-[9px] text-[#00FF88]/85">
                          {sp.passiveLabel}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Evolution Preview Strip for Selected Cyber Pet */}
                <div className="rounded-2xl border border-[#163020] bg-[#0A140E] p-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#00FF88]">
                    ⚡ Preview 3 Tahap Evolusi — Cyber {mySpeciesDef.name} ({mySpeciesDef.passiveLabel})
                  </p>
                  <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                    {[
                      { s: 1 as const, label: "Evolusi 1 (Lv.1)", sub: "Rookie Form" },
                      { s: 2 as const, label: "Evolusi 2 (Lv.5)", sub: "+15% Bonus Koin" },
                      { s: 3 as const, label: "Apex (Lv.10)", sub: "+30% Bonus Koin" },
                    ].map((evo) => (
                      <div key={evo.s} className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                        <PetAvatar species={species} stage={evo.s} size={115} compact />
                        <p className="mt-2 font-mono text-[10px] font-bold text-white">{evo.label}</p>
                        <p className="font-mono text-[9px] text-[#00FF88]">{evo.sub}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              )}

              {/* Adoption Form */}
              <form
                onSubmit={handleAdopt}
                className="rounded-3xl border border-[#163020] bg-[#0A140E] p-6 shadow-2xl lg:sticky lg:top-20"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                      {returningMode ? "// lanjut rawat pet" : "// 2. adopsi gratis (+25 koin)"}
                    </p>
                    <h2 className="mt-1 text-xl font-bold text-white">
                      {returningMode
                        ? "Masuk ke Pet Kamu"
                        : gachaStatus.gachaMode
                          ? "🎰 Tarik Blind Box Gacha"
                          : `Adopsi Cyber ${mySpeciesDef.name}`}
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
                  {refCode && !returningMode ? (
                    <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-2 font-mono text-[11px] text-amber-200">
                      🎁 Kode undangan <strong>{refCode}</strong> aktif! Kamu dapat bonus ekstra <strong>+15 XCoin</strong>!
                    </div>
                  ) : null}
                  {!returningMode && !gachaStatus.gachaMode ? (
                    <div>
                      <label className="mb-1 block font-mono text-[11px] text-white/60">
                        Nama AI Pet Kamu
                      </label>
                      <input
                        type="text"
                        required
                        value={petName}
                        onChange={(e) => setPetName(e.target.value)}
                        placeholder={`Contoh: Cyber ${mySpeciesDef.name}`}
                        className="w-full rounded-xl border border-white/15 bg-black/40 px-3.5 py-2.5 text-sm text-white focus:border-[#00FF88] focus:outline-none"
                      />
                    </div>
                  ) : null}
                  {!returningMode ? (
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
                      ? "Menyiapkan Kapsul..."
                      : returningMode
                        ? "Lanjutkan Main →"
                        : gachaStatus.gachaMode
                          ? "🎰 Tarik Blind Box Capsule (+25 XCoin) →"
                          : `🚀 Adopsi ${mySpeciesDef.name} (+25 XCoin) →`}
                  </button>

                  <p className="text-center font-mono text-[10px] text-white/45">
                    ⚠️ Rawat pet-mu tiap hari! Jika dibiarkan kelaparan &gt; 48 jam, pet bisa meninggal &amp; reset ke Lv.1.
                  </p>
                </div>
              </form>
            </div>
          </div>
        ) : profile.isDead ? (
          /* ===================== PET DEAD / MEMORIAL & REBORN SCREEN ===================== */
          <div className="mx-auto max-w-3xl space-y-6">
            <div className="rounded-3xl border border-rose-500/45 bg-[#16080B] p-6 text-center">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-rose-400">
                💀 system offline · pet berpulang
              </p>
              <h2 className="mt-2 text-2xl font-black text-white">
                {profile.petName} Meninggal Karena Terlalu Lama Kelaparan
              </h2>
              <div className="my-5">
                <PetAvatar species={profile.species} stage={stage.stage} isDead size={190} />
              </div>
              <p className="mx-auto max-w-lg text-xs leading-relaxed text-white/70">
                Level, XP, dan koin akan di-reset dari <strong>Lv.1 (+25 koin starter)</strong>.
                {profile.ownedAccessories.length > 0
                  ? ` Sebagai konsekuensi, 1 aksesoris akan hilang (tersisa ${profile.ownedAccessories.length - 1}).`
                  : ""}{" "}
                <strong className="text-[#00FF88]">
                  Seluruh {profile.unlockedModules.length} modul belajar yang sudah kamu buka tetap aman tersimpan!
                </strong>
              </p>
            </div>

            <form
              onSubmit={handleReborn}
              className="rounded-3xl border border-[#163020] bg-[#0A140E] p-6 space-y-5"
            >
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                  {gachaStatus.gachaMode
                    ? "// blind box reborn (acak lagi!)"
                    : "// pilih cyber pet baru untuk mulai ulang"}
                </p>
                <h3 className="mt-1 text-lg font-bold text-white">
                  {gachaStatus.gachaMode
                    ? "🎰 Reborn via Blind Box Gacha"
                    : "🔄 Reborn Cyber Pet Baru"}
                </h3>
              </div>

              {!gachaStatus.gachaMode ? (
                <>
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                    {PET_SPECIES.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => {
                          setSpecies(sp.id);
                          setPetName(`Cyber ${sp.name}`);
                        }}
                        className={`rounded-2xl border p-2 text-center transition ${
                          species === sp.id
                            ? "border-[#00FF88] bg-[#0A2016]"
                            : "border-[#163020] bg-black/30 hover:border-white/30"
                        }`}
                      >
                        <PetAvatar species={sp.id} stage={1} size={86} compact />
                        <p className="mt-1 font-mono text-[10px] font-bold text-white">
                          {sp.number}. {sp.name}
                        </p>
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <input
                      type="text"
                      required
                      value={petName}
                      onChange={(e) => setPetName(e.target.value)}
                      placeholder="Nama Pet baru"
                      className="flex-1 rounded-xl border border-white/15 bg-black/40 px-4 py-2.5 text-sm text-white focus:border-[#00FF88] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-xl bg-[#00FF88] px-6 py-2.5 text-sm font-black text-[#050A07] hover:bg-[#5cffb3] disabled:opacity-50"
                    >
                      {submitting ? "Melahirkan..." : "🔄 Reborn Sekarang →"}
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#00FF88] py-3.5 text-sm font-black text-[#050A07] shadow-[0_0_25px_rgba(0,255,136,0.35)] hover:bg-[#5cffb3] disabled:opacity-50"
                >
                  {submitting ? "Menyiapkan Kapsul..." : "🎰 Tarik Blind Box Reborn Sekarang →"}
                </button>
              )}
              {formError ? <p className="text-xs text-rose-400">{formError}</p> : null}
            </form>
          </div>
        ) : activeGame ? (
          /* ===================== ACTIVE MINI-GAME ARENA ===================== */
          <div>
            {activeGame === "arena_io" ? (
              <AiArenaGame
                petName={profile.petName}
                species={profile.species}
                stage={stage.stage}
                eventMultiplier={eventMult}
                onFinish={(res) => handleGameFinish("arena_io", res)}
                onCancel={() => setActiveGame(null)}
              />
            ) : (
              <CyberDashGame
                petName={profile.petName}
                species={profile.species}
                stage={stage.stage}
                equippedAccessories={profile.equippedAccessories}
                eventMultiplier={eventMult}
                onFinish={(res) => handleGameFinish("cyber_dash", res)}
                onCancel={() => setActiveGame(null)}
              />
            )}
          </div>
        ) : (
          /* ===================== TAMAGOTCHI HUB ===================== */
          <div className="space-y-6">
            {/* Starvation Alert Banner */}
            {isStarving ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/60 bg-rose-950/40 px-4 py-3">
                <div className="text-xs text-rose-100">
                  <strong className="text-rose-300">⚠️ {profile.petName} sedang kelaparan ({profile.hunger}%)!</strong>{" "}
                  XP-nya mulai berkurang {profile.lastXpLost ? `(-${profile.lastXpLost} XP)` : ""} dan Health akan terus turun hingga meninggal jika dibiarkan.
                </div>
                <button
                  type="button"
                  onClick={() => setTab("shop")}
                  className="rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-black text-white hover:bg-rose-400"
                >
                  🍖 Beri Makan Sekarang →
                </button>
              </div>
            ) : null}

            {/* TAB 1: RAWAT PET */}
            {tab === "pet" ? (
              <div className="grid items-center gap-6 lg:grid-cols-[1.08fr_1fr]">
                <div className="flex flex-col items-center py-2 text-center">
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                    <span className="rounded-full border border-[#00FF88]/30 bg-[#00FF88]/10 px-3 py-1 font-mono text-[10px] font-bold text-[#00FF88]">
                      EVO {stage.stage} · {stage.title}
                    </span>
                    <span className="font-mono text-[11px] text-white/55">
                      Cyber {mySpeciesDef.name} ({mySpeciesDef.passiveLabel})
                    </span>
                  </div>

                  <div className="my-2 flex w-full justify-center">
                    <LiveMeshPetAvatar
                      species={profile.species}
                      stage={stage.stage}
                      equippedAccessories={profile.equippedAccessories}
                      hunger={profile.hunger}
                      isDead={profile.isDead}
                      size={350}
                      celebrating={celebrating}
                      muted={soundMuted}
                    />
                  </div>

                  <h2 className="text-2xl font-black text-white">
                    {profile.petName}{" "}
                    <span className="font-mono text-sm font-bold text-[#00FF88]">Lv.{petLv.level}</span>
                  </h2>
                  <p className="mt-1 font-mono text-xs text-white/55">
                    {stage.nextEvolutionLevel
                      ? `Capai Lv.${stage.nextEvolutionLevel} untuk berevolusi ke Stage ${stage.stage + 1}!`
                      : "🏆 Evolusi Terakhir (Final Apex Overdrive) Tercapai!"}
                  </p>
                  {stage.coinBonusPct > 0 ? (
                    <span className="mt-2 inline-block rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-0.5 font-mono text-[10px] text-amber-300">
                      ⚡ Bonus Evolusi: +{stage.coinBonusPct}% XCoin di semua game
                    </span>
                  ) : null}

                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTab("arcade")}
                      className="rounded-xl bg-[#00FF88] px-5 py-2.5 text-xs font-black text-[#050A07] hover:bg-[#5cffb3]"
                    >
                      🎮 Main Cari Koin &amp; XP →
                    </button>
                    <button
                      type="button"
                      onClick={() => setShareOpen(true)}
                      className="rounded-xl border border-amber-400/45 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                    >
                      📤 Share (+50 Koin)
                    </button>
                  </div>
                </div>

                {/* Status Bars & Unlocked Modules */}
                <div className="space-y-4">
                  <div className="rounded-3xl border border-[#163020] bg-[#0A140E] p-5">
                    <div className="flex items-center justify-between">
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                        // survival &amp; evolution status
                      </p>
                      <span className="font-mono text-[11px] font-bold text-white">
                        ⭐ {petLv.xp} / {petLv.nextLevelXp} XP
                      </span>
                    </div>

                    {/* XP Bar */}
                    <div className="mt-3">
                      <div className="h-2.5 rounded-full bg-white/10">
                        <div
                          className="h-2.5 rounded-full bg-gradient-to-r from-[#00FF88] to-amber-300 transition-all"
                          style={{ width: `${petLv.progressPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Survival Bars */}
                    <div className="mt-4 space-y-3">
                      {[
                        {
                          label: "🍖 Kenyang (Hunger)",
                          val: profile.hunger,
                          color: profile.hunger < 30 ? "bg-rose-500" : "bg-amber-400",
                        },
                        {
                          label: "❤️ Health",
                          val: profile.health,
                          color: profile.health < 40 ? "bg-rose-500" : "bg-emerald-400",
                        },
                        { label: "⚡ Energy", val: profile.energy, color: "bg-[#00FF88]" },
                        { label: "😊 Mood", val: profile.mood, color: "bg-sky-400" },
                      ].map((bar) => (
                        <div key={bar.label}>
                          <div className="flex justify-between font-mono text-xs">
                            <span className="text-white/80">{bar.label}</span>
                            <span className={bar.val < 30 ? "font-bold text-rose-400" : "text-white/60"}>
                              {bar.val}%
                            </span>
                          </div>
                          <div className="mt-1 h-2 rounded-full bg-white/10">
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
                        <p className="font-mono text-[10px] text-white/50">XCoin</p>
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
                      // modul yang sudah dikuasai (aman permanen)
                    </p>
                    {profile.unlockedModules.length === 0 ? (
                      <p className="mt-3 text-xs text-white/55">
                        Belum ada modul terbuka. Beli modul di <strong>XCoin Shop</strong> untuk dapat <strong>+80 XP</strong> sekaligus membuka akses modul gratis!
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
                    // pilih mini-game untuk cari xcoin &amp; xp evolusi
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

            {/* TAB 3: XCOIN SHOP */}
            {tab === "shop" ? (
              <div className="space-y-7">
                {/* 3A. Food (First when hungry!) */}
                <section className="space-y-3">
                  <h2 className="text-lg font-bold text-white">
                    🍔 Makanan Pet (Pulihkan Lapar, Health &amp; +XP)
                  </h2>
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
                          Beri Makan ({food.cost} Koin · +{food.xpGain} XP)
                        </button>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 3B. Learning Modules (Funnel Rewards + Huge +80 XP!) */}
                <section className="space-y-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                      // +80 xp booster evolusi + buka modul belajar gratis!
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
                              {mod.badge} · +80 XP
                            </span>
                            <h3 className="mt-2.5 text-sm font-bold text-white">{mod.title}</h3>
                            <p className="mt-1 text-xs leading-relaxed text-white/60">{mod.description}</p>
                          </div>
                          <div className="mt-4 border-t border-white/10 pt-3">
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

                {/* 3C. Accessories */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-white">🎨 Penampilan &amp; Aksesoris 3D Pet</h2>
                      <p className="font-mono text-[10px] text-[#00FF88]/80">
                        Semua aksesoris langsung terpasang 3D di Pet &amp; ikut tampil di Cyber Dash 3D!
                      </p>
                    </div>
                    <span className="font-mono text-[10px] text-white/45">
                      ⚠️ Jika Pet meninggal, 1 aksesoris akan hilang!
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {PET_ACCESSORY_CATALOG.map((acc) => {
                      const owned = profile.ownedAccessories.includes(acc.id);
                      const equipped = profile.equippedAccessories.includes(acc.id);
                      const slotLabel =
                        acc.slot === "head"
                          ? "Kepala"
                          : acc.slot === "eyes"
                            ? "Mata"
                            : acc.slot === "ears"
                              ? "Telinga"
                              : acc.slot === "back"
                                ? "Punggung"
                                : acc.slot === "outfit"
                                  ? "Outfit"
                                  : "Aura";
                      return (
                        <div
                          key={acc.id}
                          className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                            equipped
                              ? "border-[#00FF88]/70 bg-[#071911]"
                              : "border-[#163020] bg-[#0A140E]"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-2xl">{acc.icon}</span>
                                <span className="rounded-md border border-[#00FF88]/30 bg-[#00FF88]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#00FF88]">
                                  3D · {slotLabel}
                                </span>
                              </div>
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

            {/* TAB 3B: MODUL BELAJAR DEDICATED TAB */}
            {tab === "modules" ? (
              <section className="space-y-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                    // +80 xp booster evolusi + buka modul belajar gratis!
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-white">📚 Modul Belajar &amp; Hadiah Spesial</h2>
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
                            {mod.badge} · +80 XP
                          </span>
                          <h3 className="mt-2.5 text-sm font-bold text-white">{mod.title}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-white/60">{mod.description}</p>
                        </div>
                        <div className="mt-4 border-t border-white/10 pt-3">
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
            ) : null}

            {/* TAB 4: LEADERBOARD */}
            {tab === "leaderboard" ? (
              <div className="rounded-3xl border border-[#163020] bg-[#0A140E] p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
                  // top 10 cyber pets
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
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#00FF88]/15 font-mono text-xs font-black text-[#00FF88]">
                            #{idx + 1}
                          </span>
                          <PetAvatar
                            species={row.species}
                            stage={row.stage}
                            isDead={row.isDead}
                            size={52}
                            compact
                          />
                          <div>
                            <p className="text-sm font-bold text-white">
                              {row.petName}{" "}
                              <span className="font-mono text-[10px] font-normal text-[#00FF88]">
                                Lv.{row.level} · Evo {row.stage}
                              </span>
                            </p>
                            <p className="text-[11px] text-white/50">
                              Owner: {row.ownerName} · {row.gamesPlayed} game
                            </p>
                          </div>
                        </div>
                        <div className="text-right font-mono text-xs">
                          <p className="font-bold text-[#00FF88]">⭐ {row.xp} XP</p>
                          <p className="text-[10px] text-amber-300">🪙 {row.totalCoinsEarned}</p>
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

      {/* MOBILE-FIRST BOTTOM NAVIGATION BAR (WITH PROMINENT CENTER 'PLAY' BUTTON) */}
      {profile && !profile.isDead && !activeGame && !showStory ? (
        <nav
          aria-label="Navigasi Cyber Pet"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[#163020] bg-[#050A07]/95 backdrop-blur-lg"
        >
          <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pb-2.5 pt-1.5">
            <button
              type="button"
              onClick={() => setTab("pet")}
              className={`flex flex-col items-center gap-0.5 py-1 transition ${
                tab === "pet" ? "text-[#00FF88]" : "text-white/55 hover:text-white"
              }`}
            >
              <span className="text-lg">🏠</span>
              <span className="font-mono text-[10px] font-bold">Pet</span>
            </button>

            <button
              type="button"
              onClick={() => setTab("shop")}
              className={`flex flex-col items-center gap-0.5 py-1 transition ${
                tab === "shop" ? "text-[#00FF88]" : "text-white/55 hover:text-white"
              }`}
            >
              <span className="text-lg">🏪</span>
              <span className="font-mono text-[10px] font-bold">Shop</span>
            </button>

            {/* PROMINENT CENTER 'SCAN ME' STYLE PLAY BUTTON */}
            <div className="flex flex-col items-center">
              <button
                type="button"
                onClick={() => setTab("arcade")}
                aria-label="Main Arcade Mini-Games"
                className={`-mt-7 flex h-14 w-14 flex-col items-center justify-center rounded-full border-4 border-[#050A07] shadow-[0_0_26px_rgba(0,255,136,0.55)] transition active:scale-95 ${
                  tab === "arcade"
                    ? "bg-white text-[#050A07]"
                    : "bg-[#00FF88] text-[#050A07] hover:bg-[#5cffb3]"
                }`}
              >
                <span className="text-xl leading-none">🎮</span>
              </button>
              <span
                className={`mt-0.5 font-mono text-[10px] font-black tracking-wider ${
                  tab === "arcade" ? "text-[#00FF88]" : "text-[#A7F3D0]"
                }`}
              >
                PLAY
              </span>
            </div>

            <button
              type="button"
              onClick={() => setTab("modules")}
              className={`flex flex-col items-center gap-0.5 py-1 transition ${
                tab === "modules" ? "text-[#00FF88]" : "text-white/55 hover:text-white"
              }`}
            >
              <span className="text-lg">📚</span>
              <span className="font-mono text-[10px] font-bold">Modul</span>
            </button>

            <button
              type="button"
              onClick={() => setTab("leaderboard")}
              className={`flex flex-col items-center gap-0.5 py-1 transition ${
                tab === "leaderboard" ? "text-[#00FF88]" : "text-white/55 hover:text-white"
              }`}
            >
              <span className="text-lg">🏆</span>
              <span className="font-mono text-[10px] font-bold">Rank</span>
            </button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}
