"use client";

import type { PetSpecies } from "@/lib/xindepet";

const SPECIES_COLOR: Record<PetSpecies, { main: string; glow: string; dark: string }> = {
  hermes: { main: "#00FF88", glow: "rgba(0,255,136,0.35)", dark: "#064E3B" },
  neko: { main: "#38BDF8", glow: "rgba(56,189,248,0.35)", dark: "#0C4A6E" },
  dragon: { main: "#FACC15", glow: "rgba(250,204,21,0.35)", dark: "#713F12" },
};

export function PetAvatar({
  species,
  stage = 1,
  equippedAccessories = [],
  mood = 100,
  size = 160,
  celebrating = false,
}: {
  species: PetSpecies;
  stage?: number;
  equippedAccessories?: string[];
  mood?: number;
  size?: number;
  celebrating?: boolean;
}) {
  const palette = SPECIES_COLOR[species] || SPECIES_COLOR.hermes;
  const hasVisor = equippedAccessories.includes("cyber_visor");
  const hasCrown = equippedAccessories.includes("neon_crown");
  const hasHoodie = equippedAccessories.includes("founder_hoodie");
  const hasAura = equippedAccessories.includes("matrix_aura");
  const happy = mood >= 55;

  return (
    <div
      style={{ width: size, height: size }}
      className="relative mx-auto flex items-center justify-center select-none"
    >
      <style>{`
        @keyframes xindePetFloat {
          0%, 100% { transform: translateY(0px) scale(1); }
          50% { transform: translateY(-7px) scale(1.02); }
        }
        @keyframes xindeAuraSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>

      {/* Matrix Aura Ring */}
      {hasAura || stage >= 4 ? (
        <div
          style={{
            borderColor: palette.main,
            boxShadow: `0 0 32px ${palette.glow}`,
            animation: "xindeAuraSpin 9s linear infinite",
          }}
          className="pointer-events-none absolute inset-1 rounded-full border border-dashed opacity-70"
        />
      ) : null}

      {/* Soft Radial Back Glow */}
      <div
        style={{ background: `radial-gradient(circle, ${palette.glow} 0%, transparent 70%)` }}
        className="pointer-events-none absolute inset-0 rounded-full"
      />

      <svg
        viewBox="0 0 160 160"
        className="relative z-10 h-full w-full"
        style={{
          animation: celebrating
            ? "xindePetFloat 0.45s ease-in-out infinite"
            : "xindePetFloat 2.8s ease-in-out infinite",
        }}
      >
        {/* Evolution Wings / Halo for Stage 3+ */}
        {stage >= 3 ? (
          <g opacity="0.85">
            <path
              d="M28 84 L12 64 L34 72 Z"
              fill={palette.main}
              opacity="0.55"
            />
            <path
              d="M132 84 L148 64 L126 72 Z"
              fill={palette.main}
              opacity="0.55"
            />
          </g>
        ) : null}

        {/* Species Ears / Horns / Antenna */}
        {species === "hermes" ? (
          <g>
            <line x1="80" y1="34" x2="80" y2="20" stroke={palette.main} strokeWidth="4" strokeLinecap="round" />
            <circle cx="80" cy="17" r="6" fill={palette.main} />
          </g>
        ) : species === "neko" ? (
          <g>
            <polygon points="44,52 54,22 72,44" fill={palette.dark} stroke={palette.main} strokeWidth="3" />
            <polygon points="116,52 106,22 88,44" fill={palette.dark} stroke={palette.main} strokeWidth="3" />
          </g>
        ) : (
          <g>
            <path d="M52 44 L40 20 L66 38 Z" fill={palette.main} />
            <path d="M108 44 L120 20 L94 38 Z" fill={palette.main} />
          </g>
        )}

        {/* Body */}
        <rect
          x="38"
          y="42"
          width="84"
          height="78"
          rx={species === "hermes" ? "24" : "36"}
          fill="#07150F"
          stroke={palette.main}
          strokeWidth="3.5"
        />

        {/* Founder Hoodie */}
        {hasHoodie ? (
          <g>
            <path
              d="M38 92 Q80 108 122 92 L122 114 Q80 128 38 114 Z"
              fill={palette.dark}
              stroke={palette.main}
              strokeWidth="2"
            />
            <line x1="72" y1="100" x2="72" y2="115" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
            <line x1="88" y1="100" x2="88" y2="115" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          </g>
        ) : null}

        {/* Face Visor Screen */}
        <rect x="50" y="58" width="60" height="32" rx="12" fill="#030A07" stroke={palette.main} strokeWidth="1.5" opacity="0.9" />

        {/* Eyes or Cyber Visor */}
        {hasVisor ? (
          <g>
            <rect x="52" y="65" width="56" height="14" rx="7" fill={palette.main} opacity="0.9" />
            <line x1="60" y1="72" x2="100" y2="72" stroke="#050A07" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        ) : happy ? (
          <g>
            <circle cx="67" cy="72" r="5" fill={palette.main} />
            <circle cx="93" cy="72" r="5" fill={palette.main} />
            <circle cx="69" cy="70" r="1.8" fill="#FFFFFF" />
            <circle cx="95" cy="70" r="1.8" fill="#FFFFFF" />
          </g>
        ) : (
          <g>
            <line x1="62" y1="72" x2="72" y2="72" stroke={palette.main} strokeWidth="3" strokeLinecap="round" />
            <line x1="88" y1="72" x2="98" y2="72" stroke={palette.main} strokeWidth="3" strokeLinecap="round" />
          </g>
        )}

        {/* Mouth */}
        {happy ? (
          <path d="M72 82 Q80 88 88 82" fill="none" stroke={palette.main} strokeWidth="2.5" strokeLinecap="round" />
        ) : (
          <path d="M74 85 Q80 81 86 85" fill="none" stroke={palette.main} strokeWidth="2.5" strokeLinecap="round" />
        )}

        {/* Neon Crown */}
        {hasCrown ? (
          <polygon
            points="58,40 64,20 74,32 80,16 86,32 96,20 102,40"
            fill="#FACC15"
            stroke="#FEF08A"
            strokeWidth="2"
          />
        ) : null}

        {/* Stage Badge Pill */}
        <rect x="56" y="128" width="48" height="18" rx="9" fill="#0B1F16" stroke={palette.main} strokeWidth="1.5" />
        <text
          x="80"
          y="140"
          textAnchor="middle"
          fill={palette.main}
          fontSize="9"
          fontFamily="monospace"
          fontWeight="bold"
        >
          STG.{stage}
        </text>
      </svg>
    </div>
  );
}
