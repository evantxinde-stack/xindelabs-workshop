"use client";

import { useState } from "react";
import {
  getSpeciesDef,
  petSpriteUrl,
  type PetProfile,
  type PetRarity,
} from "@/lib/xindepet";
import { playGameSound } from "@/components/CelebrationOverlay";
import { playPetVoice } from "@/lib/pet-sounds";

const RARITY_STYLES: Record<PetRarity, { badge: string; glow: string; label: string }> = {
  LEGENDARY: {
    badge: "border-amber-300 bg-amber-400/20 text-amber-200",
    glow: "shadow-[0_0_70px_rgba(250,204,21,0.45)] border-amber-300",
    label: "🟡 LEGENDARY",
  },
  EPIC: {
    badge: "border-purple-400 bg-purple-500/20 text-purple-200",
    glow: "shadow-[0_0_60px_rgba(192,132,252,0.4)] border-purple-400",
    label: "🟣 EPIC",
  },
  RARE: {
    badge: "border-[#00FF88] bg-[#00FF88]/15 text-[#00FF88]",
    glow: "shadow-[0_0_50px_rgba(0,255,136,0.35)] border-[#00FF88]",
    label: "🟢 RARE",
  },
};

/**
 * Interactive Cyber Blind Box Gacha Reveal Modal!
 * 1) Shaking glowing Cyber Capsule orb — user taps to crack it open!
 * 2) Dramatic neon flash -> Mysterious Black Silhouette (brightness(0)) for 1.3s!
 * 3) Full reveal of the rolled Cyber Pet + Rarity badge + unique species voice!
 * 4) Name your new Pet + Share Gacha Result or enter Dashboard!
 */
export function GachaBlindBox({
  profile,
  rarity,
  muted,
  onRenameAndEnter,
  onShareResult,
}: {
  profile: PetProfile;
  rarity: PetRarity;
  muted: boolean;
  onRenameAndEnter: (finalName: string) => Promise<void>;
  onShareResult: (headlineTag: string) => void;
}) {
  const [phase, setPhase] = useState<"capsule" | "silhouette" | "revealed">("capsule");
  const [petName, setPetName] = useState(profile.petName);
  const [saving, setSaving] = useState(false);

  const sp = getSpeciesDef(profile.species);
  const rStyle = RARITY_STYLES[rarity] || RARITY_STYLES.RARE;
  const spriteSrc = petSpriteUrl(profile.species, 1);

  function crackCapsule() {
    if (phase !== "capsule") return;
    playGameSound("xp", muted);
    setPhase("silhouette");
    setTimeout(() => {
      playGameSound("levelup", muted);
      setTimeout(() => playPetVoice(profile.species, muted), 260);
      setPhase("revealed");
    }, 1350);
  }

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onRenameAndEnter(petName.trim() || `Cyber ${sp.name}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030A07]/95 p-4 backdrop-blur-md">
      <style>{`
        @keyframes gachaWobble {
          0%, 100% { transform: rotate(0deg) scale(1); }
          15% { transform: rotate(-12deg) scale(1.04); }
          30% { transform: rotate(12deg) scale(1.06); }
          45% { transform: rotate(-9deg) scale(1.03); }
          60% { transform: rotate(9deg) scale(1.05); }
          75% { transform: rotate(-4deg) scale(1.01); }
        }
        @keyframes gachaFlash {
          0% { transform: scale(0.7); opacity: 0.4; }
          50% { transform: scale(1.08); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>

      <div
        className={`w-full max-w-md rounded-3xl border-2 bg-[#07150F] p-6 text-center transition-all duration-500 ${
          phase === "revealed"
            ? rStyle.glow
            : "border-[#00FF88]/50 shadow-[0_0_60px_rgba(0,255,136,0.25)]"
        }`}
      >
        {phase === "capsule" ? (
          <div className="py-4">
            <span className="rounded-full border border-[#00FF88]/40 bg-[#00FF88]/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-[#00FF88]">
              🎰 CYBER BLIND BOX CAPSULE
            </span>
            <h2 className="mt-3 text-2xl font-black text-white">Kapsul Misterius Siap Dibuka!</h2>
            <p className="mt-1.5 text-xs text-white/65">
              Tekan bola kapsul di bawah untuk melihat Cyber Pet mana yang memilihmu!
            </p>

            {/* Shaking Glowing Cyber Orb */}
            <button
              type="button"
              onClick={crackCapsule}
              aria-label="Buka Kapsul Gacha"
              style={{ animation: "gachaWobble 1.1s ease-in-out infinite" }}
              className="group relative mx-auto my-8 flex h-44 w-44 items-center justify-center rounded-full border-4 border-[#00FF88] bg-[radial-gradient(circle_at_35%_30%,#10B981,#064E3B_55%,#040D09_100%)] shadow-[0_0_55px_rgba(0,255,136,0.55)] transition active:scale-90"
            >
              {/* Capsule center seam line */}
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 bg-[#050A07]" />
              <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#050A07] bg-[#00FF88] font-mono text-2xl font-black text-[#050A07] shadow-[0_0_20px_#00FF88] group-hover:scale-110 transition">
                ?
              </div>
            </button>

            <button
              type="button"
              onClick={crackCapsule}
              className="w-full rounded-xl bg-[#00FF88] py-3 text-sm font-black text-[#050A07] shadow-[0_0_25px_rgba(0,255,136,0.4)] hover:bg-[#5cffb3]"
            >
              ⚡ TAP KAPSUL SEKARANG!
            </button>
          </div>
        ) : phase === "silhouette" ? (
          <div className="py-6">
            <p className="animate-pulse font-mono text-xs uppercase tracking-[0.28em] text-[#00FF88]">
              ⚡ MEMINDAI DNA CYBER PET...
            </p>
            <div
              style={{ animation: "gachaFlash 1.2s ease-in-out infinite" }}
              className="relative mx-auto my-6 flex h-56 w-64 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#00FF88] bg-[#040D09] shadow-[0_0_50px_rgba(0,255,136,0.5)]"
            >
              <img
                src={spriteSrc}
                alt="Siluet Misterius"
                className="h-full w-full object-cover brightness-0 contrast-200 invert-[0.06]"
              />
              <span className="absolute font-mono text-6xl font-black text-[#00FF88] drop-shadow-[0_0_20px_#00FF88]">
                ?
              </span>
            </div>
            <p className="font-mono text-xs text-white/60">Siapa yang keluar dari kapsul...?</p>
          </div>
        ) : (
          <form onSubmit={handleFinish} className="space-y-4">
            <span
              className={`inline-block rounded-full border px-3.5 py-1 font-mono text-[11px] font-black tracking-widest ${rStyle.badge}`}
            >
              {rStyle.label} PULL!
            </span>

            <div>
              <h2 className="text-2xl font-black text-white">
                Kamu Mendapatkan Cyber {sp.name}! {sp.emoji}
              </h2>
              <p className="mt-1 font-mono text-xs text-[#00FF88]">{sp.passiveLabel}</p>
            </div>

            <div
              style={{ animation: "gachaFlash 0.5s ease-out forwards" }}
              className="mx-auto h-52 w-64 overflow-hidden rounded-2xl border-2 border-[#00FF88] bg-[#040D09] shadow-[0_0_35px_rgba(0,255,136,0.35)]"
            >
              <img src={spriteSrc} alt={sp.name} className="h-full w-full object-cover" />
            </div>

            <div className="text-left">
              <label className="mb-1 block font-mono text-[11px] text-white/65">
                Beri Nama Cyber Pet Barumu:
              </label>
              <input
                type="text"
                required
                maxLength={32}
                value={petName}
                onChange={(e) => setPetName(e.target.value)}
                placeholder={`Contoh: Cyber ${sp.name}`}
                className="w-full rounded-xl border border-[#00FF88]/40 bg-black/45 px-3.5 py-2.5 text-sm font-bold text-white focus:border-[#00FF88] focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-[#00FF88] py-3 text-sm font-black text-[#050A07] hover:bg-[#5cffb3] disabled:opacity-50"
              >
                {saving ? "Menyimpan..." : "Simpan Nama & Masuk Ruang Rawat →"}
              </button>
              <button
                type="button"
                onClick={() => onShareResult(`🎰 BLIND BOX ${rarity}: CYBER ${sp.name.toUpperCase()}!`)}
                className="w-full rounded-xl border border-amber-400/45 bg-amber-500/15 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
              >
                📤 Pamer Hasil Gacha ke IG Story / TikTok (+50 XCoin)
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
