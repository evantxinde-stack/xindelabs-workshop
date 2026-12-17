"use client";

import { useState } from "react";
import type { PetSpecies } from "@/lib/xindepet";
import { playPetVoice } from "@/lib/pet-sounds";

/**
 * Articulated Bio-Mech Cyber Pet Rig (12 species × 3 evolution stages).
 * Every body part (ears/horns, blinking LED eyes, head, torso, 4 legs, tail, Evo 2 jetpack thrusters,
 * Evo 3 Apex wings/halo, and equipped accessories) animates independently at 60fps
 * and reacts dynamically when tapped!
 */
export function RiggedPetAvatar({
  species,
  stage = 1,
  equippedAccessories = [],
  hunger = 100,
  isDead = false,
  size = 240,
  celebrating = false,
  muted = false,
  onPetTapped,
}: {
  species: PetSpecies;
  stage?: 1 | 2 | 3 | number;
  equippedAccessories?: string[];
  hunger?: number;
  isDead?: boolean;
  size?: number;
  celebrating?: boolean;
  muted?: boolean;
  onPetTapped?: () => void;
}) {
  const [excited, setExcited] = useState(false);
  const [burstKey, setBurstKey] = useState(0);

  const starving = !isDead && hunger < 30;
  const activeHappy = excited || celebrating;
  const hasVisor = equippedAccessories.includes("cyber_visor");
  const hasCrown = equippedAccessories.includes("neon_crown");
  const hasHoodie = equippedAccessories.includes("founder_hoodie");
  const hasAura = equippedAccessories.includes("matrix_aura") || stage >= 3;

  function handleTap() {
    if (isDead) return;
    playPetVoice(species, muted);
    setExcited(true);
    setBurstKey((k) => k + 1);
    onPetTapped?.();
    setTimeout(() => setExcited(false), 900);
  }

  // Distinct cyber bio-mech metallic tones per species (matching XindeLabs #00FF88 neon lab aesthetic)
  const bodyFill =
    species === "naga" || species === "ular"
      ? "#243832"
      : species === "macan" || species === "kerbau"
        ? "#33423D"
        : "#CBD9D4";
  const bodyShade =
    species === "naga" || species === "ular"
      ? "#15241F"
      : species === "macan" || species === "kerbau"
        ? "#1D2A26"
        : "#94ACA4";
  const neon = stage >= 3 ? "#00FF88" : "#10B981";
  const isSnake = species === "ular";
  const isRooster = species === "ayam";

  return (
    <div
      style={{ width: size, height: Math.round(size * 0.92) }}
      onClick={handleTap}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleTap();
        }
      }}
      title={isDead ? "Cyber Pet Offline" : "Tekan Cyber Pet untuk bermain!"}
      className={`relative mx-auto flex items-center justify-center select-none outline-none ${
        isDead ? "grayscale opacity-65" : "cursor-pointer"
      }`}
    >
      <style>{`
        @keyframes rigBreathe {
          0%, 100% { transform: translateY(0px) scale(1, 1); }
          50% { transform: translateY(-3px) scale(1.015, 0.985); }
        }
        @keyframes rigHop {
          0% { transform: translateY(0px) scale(1, 1); }
          25% { transform: translateY(-18px) scale(0.96, 1.06); }
          50% { transform: translateY(-4px) scale(1.05, 0.95); }
          75% { transform: translateY(-11px) scale(0.98, 1.03); }
          100% { transform: translateY(0px) scale(1, 1); }
        }
        @keyframes rigHeadBob {
          0%, 100% { transform: rotate(0deg) translateY(0px); }
          50% { transform: rotate(-2.5deg) translateY(1.5px); }
        }
        @keyframes rigHeadHappy {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-9deg) translateY(-3px); }
          75% { transform: rotate(9deg) translateY(-2px); }
        }
        @keyframes rigEarLeft {
          0%, 82%, 100% { transform: rotate(0deg); }
          88% { transform: rotate(-14deg); }
          94% { transform: rotate(5deg); }
        }
        @keyframes rigEarRight {
          0%, 76%, 100% { transform: rotate(0deg); }
          84% { transform: rotate(16deg); }
          92% { transform: rotate(-4deg); }
        }
        @keyframes rigEarExcitedL {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(-22deg); }
          75% { transform: rotate(12deg); }
        }
        @keyframes rigEarExcitedR {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(24deg); }
          75% { transform: rotate(-12deg); }
        }
        @keyframes rigTailWag {
          0%, 100% { transform: rotate(-8deg); }
          50% { transform: rotate(16deg); }
        }
        @keyframes rigTailFast {
          0%, 100% { transform: rotate(-22deg); }
          50% { transform: rotate(28deg); }
        }
        @keyframes rigLegA {
          0%, 100% { transform: rotate(0deg) translateY(0px); }
          50% { transform: rotate(-8deg) translateY(-2px); }
        }
        @keyframes rigLegB {
          0%, 100% { transform: rotate(0deg) translateY(0px); }
          50% { transform: rotate(8deg) translateY(-2px); }
        }
        @keyframes rigLegKickA {
          0%, 100% { transform: rotate(0deg); }
          30% { transform: rotate(-26deg) translateY(-4px); }
          70% { transform: rotate(14deg); }
        }
        @keyframes rigLegKickB {
          0%, 100% { transform: rotate(0deg); }
          30% { transform: rotate(26deg) translateY(-4px); }
          70% { transform: rotate(-14deg); }
        }
        @keyframes rigBlink {
          0%, 92%, 100% { transform: scaleY(1); }
          96% { transform: scaleY(0.1); }
        }
        @keyframes rigWingFlap {
          0%, 100% { transform: rotate(0deg); }
          50% { transform: rotate(-16deg); }
        }
        @keyframes rigFlame {
          0%, 100% { transform: scaleX(0.85); opacity: 0.75; }
          50% { transform: scaleX(1.25); opacity: 1; }
        }
        @keyframes rigShiver {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-2.5px); }
          75% { transform: translateX(2.5px); }
        }
        @keyframes rigSpark {
          0% { transform: translateY(0) scale(0.6); opacity: 1; }
          100% { transform: translateY(-40px) scale(1.25); opacity: 0; }
        }
        @keyframes rigHaloSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>

      {/* Holo Pedestal & Aura Glow */}
      <div
        className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-3xl border-2 bg-[radial-gradient(ellipse_at_50%_40%,rgba(0,255,136,0.16),#040D09_75%)] ${
          isDead
            ? "border-white/20"
            : starving
              ? "border-rose-500 shadow-[0_0_28px_rgba(244,63,94,0.35)]"
              : hasAura
                ? "border-[#00FF88] shadow-[0_0_38px_rgba(0,255,136,0.3)]"
                : "border-[#00FF88]/40"
        }`}
      >
        {/* Floating Sparkles on Tap */}
        {burstKey > 0 && excited ? (
          <div key={burstKey} className="pointer-events-none absolute inset-x-0 top-5 z-20 flex justify-center gap-4">
            {["💚", "⚡", "✨"].map((s, i) => (
              <span
                key={i}
                style={{ animation: `rigSpark 0.75s ease-out ${i * 0.08}s forwards` }}
                className="text-lg"
              >
                {s}
              </span>
            ))}
          </div>
        ) : null}

        <svg viewBox="0 0 220 200" className="h-full w-full">
          {/* Cyber Hologram Pad under feet */}
          <ellipse cx="110" cy="172" rx="68" ry="12" fill="#00FF88" opacity={isDead ? 0.08 : 0.22} />
          <ellipse cx="110" cy="172" rx="48" ry="7" fill="none" stroke="#00FF88" strokeWidth="1.5" opacity={isDead ? 0.15 : 0.65} />

          {/* Matrix Aura / Stage 3 Halo Ring behind Pet */}
          {hasAura && !isDead ? (
            <g style={{ transformOrigin: "110px 96px", animation: "rigHaloSpin 12s linear infinite" }}>
              <circle
                cx="110"
                cy="96"
                r="66"
                fill="none"
                stroke="#00FF88"
                strokeWidth="1.5"
                strokeDasharray="8 8"
                opacity="0.55"
              />
              <circle cx="110" cy="30" r="4" fill="#00FF88" />
              <circle cx="110" cy="162" r="4" fill="#00FF88" />
            </g>
          ) : null}

          {/* MAIN RIGGED CHARACTER GROUP */}
          <g
            style={{
              transformOrigin: "110px 155px",
              animation: isDead
                ? undefined
                : activeHappy
                  ? "rigHop 0.75s ease-in-out"
                  : starving
                    ? "rigShiver 0.35s ease-in-out infinite"
                    : "rigBreathe 2.8s ease-in-out infinite",
            }}
          >
            {/* 1. ARTICULATED TAIL (Wagging independently!) */}
            <g
              style={{
                transformOrigin: "144px 124px",
                animation: isDead
                  ? undefined
                  : activeHappy
                    ? "rigTailFast 0.26s ease-in-out infinite"
                    : "rigTailWag 1.3s ease-in-out infinite",
              }}
            >
              {species === "kelinci" ? (
                /* Rabbit fluffy neon puff tail */
                <g>
                  <circle cx="158" cy="122" r="13" fill="#E2F2EC" stroke={neon} strokeWidth="2.5" />
                  <circle cx="162" cy="119" r="5" fill={neon} opacity="0.6" />
                </g>
              ) : species === "naga" || species === "macan" || species === "tikus" || species === "monyet" ? (
                /* Long curved cyber tail */
                <g>
                  <path
                    d="M142 126 Q176 124 182 92 Q186 78 176 74"
                    fill="none"
                    stroke={bodyFill}
                    strokeWidth="9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M142 126 Q176 124 182 92 Q186 78 176 74"
                    fill="none"
                    stroke={neon}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  {species === "naga" ? (
                    <polygon points="176,66 188,74 176,82 170,74" fill="#00FF88" />
                  ) : null}
                </g>
              ) : species === "babi" ? (
                /* Curly cyber pig tail */
                <path
                  d="M146 122 C164 114, 164 134, 154 128 C148 124, 168 110, 174 120"
                  fill="none"
                  stroke={neon}
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              ) : (
                /* Fluffy / plume cyber tail (Dog, Horse, Rooster, Ox, Goat) */
                <path
                  d="M144 124 Q172 114 176 94 Q162 96 154 108 Z"
                  fill={bodyShade}
                  stroke={neon}
                  strokeWidth="2.5"
                />
              )}
            </g>

            {/* 2. EVO 3 APEX ENERGY WINGS */}
            {stage >= 3 ? (
              <g
                style={{
                  transformOrigin: "120px 102px",
                  animation: isDead ? undefined : "rigWingFlap 1.2s ease-in-out infinite",
                }}
              >
                <path
                  d="M116 102 L176 52 L166 86 L186 76 L142 114 Z"
                  fill="#00FF88"
                  opacity="0.35"
                  stroke="#00FF88"
                  strokeWidth="2"
                />
                <path
                  d="M92 102 L44 58 L54 88 L36 80 L76 112 Z"
                  fill="#00FF88"
                  opacity="0.28"
                  stroke="#00FF88"
                  strokeWidth="2"
                />
              </g>
            ) : null}

            {/* 3. EVO 2+ JETPACK / THRUSTERS ON BACK */}
            {stage >= 2 ? (
              <g>
                <rect
                  x="120"
                  y="92"
                  width="24"
                  height="14"
                  rx="6"
                  transform="rotate(-18 132 99)"
                  fill="#163020"
                  stroke="#00FF88"
                  strokeWidth="2"
                />
                {!isDead ? (
                  <polygon
                    points="144,94 166,84 150,104"
                    fill="#00FF88"
                    style={{
                      transformOrigin: "144px 96px",
                      animation: "rigFlame 0.35s ease-in-out infinite",
                    }}
                  />
                ) : null}
              </g>
            ) : null}

            {/* 4. BACK LEGS (Moving independently!) */}
            {!isSnake ? (
              <g>
                <g
                  style={{
                    transformOrigin: "130px 136px",
                    animation: isDead
                      ? undefined
                      : activeHappy
                        ? "rigLegKickB 0.35s ease-in-out infinite"
                        : "rigLegB 1.6s ease-in-out infinite",
                  }}
                >
                  <rect x="124" y="132" width="16" height="30" rx="8" fill={bodyShade} stroke={neon} strokeWidth="2" />
                  <circle cx="132" cy="144" r="3" fill={neon} />
                </g>
                {!isRooster ? (
                  <g
                    style={{
                      transformOrigin: "82px 136px",
                      animation: isDead
                        ? undefined
                        : activeHappy
                          ? "rigLegKickA 0.35s ease-in-out infinite"
                          : "rigLegA 1.6s ease-in-out infinite",
                    }}
                  >
                    <rect x="74" y="132" width="16" height="30" rx="8" fill={bodyShade} stroke={neon} strokeWidth="2" />
                    <circle cx="82" cy="144" r="3" fill={neon} />
                  </g>
                ) : null}
              </g>
            ) : null}

            {/* 5. BIO-MECH TORSO / BODY */}
            {isSnake ? (
              /* Snake coiled cyber body */
              <g>
                <ellipse cx="110" cy="146" rx="44" ry="18" fill={bodyFill} stroke={neon} strokeWidth="3" />
                <ellipse cx="110" cy="128" rx="34" ry="15" fill={bodyShade} stroke={neon} strokeWidth="2.5" />
                <path d="M96 124 Q100 94 108 86" fill="none" stroke={bodyFill} strokeWidth="22" strokeLinecap="round" />
              </g>
            ) : (
              <g>
                <rect
                  x="72"
                  y="102"
                  width="76"
                  height="42"
                  rx="21"
                  fill={bodyFill}
                  stroke={neon}
                  strokeWidth="3"
                />
                {/* Glowing Cyber Core on Chest */}
                <circle cx="100" cy="122" r="8" fill="#050A07" stroke={neon} strokeWidth="2" />
                <circle cx="100" cy="122" r="4" fill={neon} />
                {/* Tiger stripes / Armor lines */}
                {species === "macan" ? (
                  <g stroke="#00FF88" strokeWidth="2.5" opacity="0.75">
                    <line x1="114" y1="106" x2="118" y2="122" />
                    <line x1="126" y1="106" x2="130" y2="122" />
                  </g>
                ) : null}
                {/* Founder Hoodie accessory */}
                {hasHoodie ? (
                  <path
                    d="M72 114 Q110 130 148 114 L148 134 Q110 148 72 134 Z"
                    fill="#064E3B"
                    stroke="#00FF88"
                    strokeWidth="2"
                  />
                ) : null}
              </g>
            )}

            {/* 6. FRONT LEGS (Stepping & Jumping independently!) */}
            {!isSnake ? (
              <g>
                <g
                  style={{
                    transformOrigin: "92px 136px",
                    animation: isDead
                      ? undefined
                      : activeHappy
                        ? "rigLegKickA 0.35s ease-in-out infinite"
                        : "rigLegA 1.6s ease-in-out infinite",
                  }}
                >
                  <rect x="84" y="134" width="16" height="32" rx="8" fill={bodyFill} stroke={neon} strokeWidth="2.5" />
                  <circle cx="92" cy="148" r="3" fill={neon} />
                </g>
                <g
                  style={{
                    transformOrigin: "120px 136px",
                    animation: isDead
                      ? undefined
                      : activeHappy
                        ? "rigLegKickB 0.35s ease-in-out infinite"
                        : "rigLegB 1.6s ease-in-out infinite",
                  }}
                >
                  <rect x="114" y="134" width="16" height="32" rx="8" fill={bodyFill} stroke={neon} strokeWidth="2.5" />
                  <circle cx="122" cy="148" r="3" fill={neon} />
                </g>
              </g>
            ) : null}

            {/* 7. ARTICULATED HEAD + EARS/HORNS + BLINKING EYES */}
            <g
              style={{
                transformOrigin: "94px 102px",
                animation: isDead
                  ? undefined
                  : activeHappy
                    ? "rigHeadHappy 0.5s ease-in-out infinite"
                    : "rigHeadBob 3.2s ease-in-out infinite",
              }}
            >
              {/* LEFT EAR / HORN */}
              <g
                style={{
                  transformOrigin: "78px 66px",
                  animation: isDead
                    ? undefined
                    : activeHappy
                      ? "rigEarExcitedL 0.28s ease-in-out infinite"
                      : "rigEarLeft 3.4s ease-in-out infinite",
                }}
              >
                {species === "kelinci" ? (
                  /* Rabbit iconic long cyber ear */
                  <g>
                    <ellipse cx="74" cy="36" rx="9" ry="28" transform="rotate(-14 74 36)" fill={bodyFill} stroke={neon} strokeWidth="2.5" />
                    <ellipse cx="74" cy="37" rx="4" ry="18" transform="rotate(-14 74 37)" fill={neon} opacity="0.65" />
                  </g>
                ) : species === "tikus" || species === "monyet" ? (
                  /* Round cyber ear */
                  <g>
                    <circle cx="68" cy="56" r="14" fill={bodyFill} stroke={neon} strokeWidth="2.5" />
                    <circle cx="68" cy="56" r="7" fill={neon} opacity="0.55" />
                  </g>
                ) : species === "kerbau" || species === "kambing" || species === "naga" ? (
                  /* Glowing curved cyber horn */
                  <path d="M76 64 Q56 44 64 26 Q74 42 84 58 Z" fill="#00FF88" stroke="#A7F3D0" strokeWidth="1.5" />
                ) : species === "anjing" ? (
                  /* Floppy cyber dog ear */
                  <ellipse cx="64" cy="78" rx="9" ry="18" transform="rotate(14 64 78)" fill={bodyShade} stroke={neon} strokeWidth="2.5" />
                ) : species === "ayam" ? (
                  /* Rooster neon comb */
                  <path d="M78 58 Q84 36 94 52 Q102 36 108 56 Z" fill="#00FF88" />
                ) : (
                  /* Pointed cyber ear (Tiger, Horse, Pig, Snake crest) */
                  <polygon points="66,68 72,40 88,60" fill={bodyShade} stroke={neon} strokeWidth="2.5" />
                )}
              </g>

              {/* RIGHT EAR / HORN */}
              <g
                style={{
                  transformOrigin: "110px 66px",
                  animation: isDead
                    ? undefined
                    : activeHappy
                      ? "rigEarExcitedR 0.28s ease-in-out infinite"
                      : "rigEarRight 3.8s ease-in-out infinite",
                }}
              >
                {species === "kelinci" ? (
                  <g>
                    <ellipse cx="106" cy="36" rx="9" ry="28" transform="rotate(14 106 36)" fill={bodyFill} stroke={neon} strokeWidth="2.5" />
                    <ellipse cx="106" cy="37" rx="4" ry="18" transform="rotate(14 106 37)" fill={neon} opacity="0.65" />
                  </g>
                ) : species === "tikus" || species === "monyet" ? (
                  <g>
                    <circle cx="116" cy="56" r="14" fill={bodyFill} stroke={neon} strokeWidth="2.5" />
                    <circle cx="116" cy="56" r="7" fill={neon} opacity="0.55" />
                  </g>
                ) : species === "kerbau" || species === "kambing" || species === "naga" ? (
                  <path d="M112 64 Q132 44 124 26 Q114 42 104 58 Z" fill="#00FF88" stroke="#A7F3D0" strokeWidth="1.5" />
                ) : species === "anjing" ? (
                  <ellipse cx="122" cy="78" rx="9" ry="18" transform="rotate(-14 122 78)" fill={bodyShade} stroke={neon} strokeWidth="2.5" />
                ) : species === "ayam" ? null : (
                  <polygon points="122,68 116,40 100,60" fill={bodyShade} stroke={neon} strokeWidth="2.5" />
                )}
              </g>

              {/* HEAD SHELL */}
              <rect
                x="64"
                y="56"
                width="60"
                height="50"
                rx="22"
                fill={bodyFill}
                stroke={neon}
                strokeWidth="3"
              />

              {/* FACE VISOR DISPLAY */}
              <rect
                x="71"
                y="67"
                width="46"
                height="24"
                rx="11"
                fill="#040D09"
                stroke={neon}
                strokeWidth="1.5"
              />

              {/* BLINKING & EXPRESSIVE LED EYES */}
              {hasVisor ? (
                <g>
                  <rect x="74" y="73" width="40" height="10" rx="5" fill="#00FF88" />
                  <line x1="80" y1="78" x2="108" y2="78" stroke="#050A07" strokeWidth="2" strokeLinecap="round" />
                </g>
              ) : isDead ? (
                <g stroke="#F43F5E" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="80" y1="74" x2="88" y2="82" />
                  <line x1="88" y1="74" x2="80" y2="82" />
                  <line x1="100" y1="74" x2="108" y2="82" />
                  <line x1="108" y1="74" x2="100" y2="82" />
                </g>
              ) : activeHappy ? (
                /* Happy ^ ^ eyes when tapped or celebrating! */
                <g fill="none" stroke="#00FF88" strokeWidth="3" strokeLinecap="round">
                  <path d="M78 81 Q84 73 90 81" />
                  <path d="M98 81 Q104 73 110 81" />
                </g>
              ) : starving ? (
                /* Tired/hungry eyes */
                <g stroke="#F43F5E" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="78" y1="79" x2="89" y2="79" />
                  <line x1="99" y1="79" x2="110" y2="79" />
                </g>
              ) : (
                /* Auto-blinking glowing LED eyes */
                <g style={{ transformOrigin: "94px 79px", animation: "rigBlink 3.8s infinite" }}>
                  <circle cx="83" cy="79" r="5" fill="#00FF88" />
                  <circle cx="105" cy="79" r="5" fill="#00FF88" />
                  <circle cx="85" cy="77" r="1.8" fill="#FFFFFF" />
                  <circle cx="107" cy="77" r="1.8" fill="#FFFFFF" />
                </g>
              )}

              {/* NOSE / SNOUT / MOUTH */}
              {species === "babi" ? (
                <g>
                  <ellipse cx="94" cy="96" rx="9" ry="6" fill="#00FF88" opacity="0.85" />
                  <circle cx="91" cy="96" r="1.6" fill="#050A07" />
                  <circle cx="97" cy="96" r="1.6" fill="#050A07" />
                </g>
              ) : species === "ayam" ? (
                <polygon points="90,93 98,93 94,101" fill="#FACC15" />
              ) : (
                <path
                  d={activeHappy ? "M86 96 Q94 103 102 96" : starving ? "M88 99 Q94 95 100 99" : "M88 96 Q94 100 100 96"}
                  fill="none"
                  stroke="#050A07"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}

              {/* NEON CROWN ACCESSORY */}
              {hasCrown ? (
                <polygon
                  points="78,56 83,38 90,48 94,35 98,48 105,38 110,56"
                  fill="#FACC15"
                  stroke="#FEF08A"
                  strokeWidth="1.8"
                />
              ) : null}
            </g>
          </g>
        </svg>

        {/* Bottom Interactive Pill */}
        {!isDead ? (
          <span className="pointer-events-none absolute bottom-2.5 left-3 rounded-full border border-[#00FF88]/30 bg-black/70 px-2.5 py-0.5 font-mono text-[9px] text-[#00FF88] backdrop-blur-sm">
            {excited ? "💚 Happy!" : "👆 Tap untuk gerak & suara"}
          </span>
        ) : null}
        {starving ? (
          <span className="pointer-events-none absolute right-3 top-3 animate-pulse rounded-md border border-rose-400 bg-rose-600/90 px-2 py-0.5 font-mono text-[9px] font-black text-white">
            🍖 LAPAR!
          </span>
        ) : null}
      </div>
    </div>
  );
}
