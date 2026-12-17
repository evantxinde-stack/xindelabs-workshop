"use client";

import {
  PET_ACCESSORY_CATALOG,
  petSpriteUrl,
  type PetSpecies,
} from "@/lib/xindepet";

export function PetAvatar({
  species,
  stage = 1,
  equippedAccessories = [],
  hunger = 100,
  isDead = false,
  size = 180,
  celebrating = false,
  compact = false,
}: {
  species: PetSpecies;
  stage?: 1 | 2 | 3 | number;
  equippedAccessories?: string[];
  hunger?: number;
  isDead?: boolean;
  size?: number;
  celebrating?: boolean;
  compact?: boolean;
}) {
  const hasAura = equippedAccessories.includes("matrix_aura") || stage >= 3;
  const starving = !isDead && hunger < 30;
  const src = petSpriteUrl(species, stage);

  const equippedIcons = equippedAccessories
    .filter((id) => id !== "matrix_aura")
    .map((id) => PET_ACCESSORY_CATALOG.find((a) => a.id === id))
    .filter(Boolean);

  return (
    <div
      style={{ width: size, height: Math.round(size * 0.84) }}
      className="relative mx-auto flex items-center justify-center select-none"
    >
      <style>{`
        @keyframes xindePetFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-5px); }
        }
        @keyframes xindeAuraPulse {
          0%, 100% { opacity: 0.45; transform: scale(1); }
          50% { opacity: 0.9; transform: scale(1.03); }
        }
      `}</style>

      {/* Outer Glow / Matrix Aura */}
      {hasAura && !isDead ? (
        <div
          style={{
            animation: "xindeAuraPulse 2.4s ease-in-out infinite",
            boxShadow:
              stage >= 3
                ? "0 0 36px rgba(0,255,136,0.45), inset 0 0 16px rgba(0,255,136,0.2)"
                : "0 0 24px rgba(0,255,136,0.28)",
          }}
          className="pointer-events-none absolute -inset-1 rounded-2xl border border-[#00FF88]/55"
        />
      ) : null}

      {/* Main Cyber Portrait Frame */}
      <div
        style={{
          animation:
            isDead || compact
              ? undefined
              : celebrating
                ? "xindePetFloat 0.4s ease-in-out infinite"
                : "xindePetFloat 3s ease-in-out infinite",
        }}
        className={`relative h-full w-full overflow-hidden rounded-2xl border-2 bg-[#05100B] transition ${
          isDead
            ? "border-white/20 grayscale opacity-60"
            : starving
              ? "border-rose-500 shadow-[0_0_24px_rgba(244,63,94,0.45)]"
              : stage >= 3
                ? "border-[#00FF88] shadow-[0_0_28px_rgba(0,255,136,0.35)]"
                : "border-[#00FF88]/45"
        }`}
      >
        <img
          src={src}
          alt={`${species} evolusi ${stage}`}
          className="h-full w-full object-cover"
          draggable={false}
        />

        {/* Equipped Accessory Badges */}
        {!compact && equippedIcons.length > 0 && !isDead ? (
          <div className="absolute left-2 top-2 flex gap-1">
            {equippedIcons.map((acc) => (
              <span
                key={acc!.id}
                title={acc!.name}
                className="flex h-6 w-6 items-center justify-center rounded-lg border border-[#00FF88]/40 bg-black/75 text-xs backdrop-blur-sm"
              >
                {acc!.icon}
              </span>
            ))}
          </div>
        ) : null}

        {/* Stage Pill */}
        {!compact ? (
          <span
            className={`absolute bottom-2 right-2 rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-black backdrop-blur-sm ${
              stage >= 3
                ? "border-amber-300/60 bg-amber-500/25 text-amber-200"
                : "border-[#00FF88]/45 bg-black/75 text-[#00FF88]"
            }`}
          >
            {stage >= 3 ? "APEX" : `EVO ${stage}`}
          </span>
        ) : null}

        {/* Starving Warning Overlay */}
        {starving && !compact ? (
          <span className="absolute right-2 top-2 animate-pulse rounded-md border border-rose-400 bg-rose-600/90 px-2 py-0.5 font-mono text-[9px] font-black text-white">
            🍖 LAPAR!
          </span>
        ) : null}

        {/* Dead Overlay */}
        {isDead ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 backdrop-blur-[1px]">
            <span className="text-3xl">💀</span>
            <span className="mt-1 font-mono text-[10px] font-black uppercase tracking-widest text-rose-300">
              OFFLINE
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
