"use client";

import { useEffect, useMemo } from "react";

export type CelebrationEvent = {
  id: number;
  xpEarned: number;
  title: string;
  subtitle?: string;
  levelUp?: { fromLevel: number; toLevel: number; title: string } | null;
  courseCleared?: boolean;
};

/**
 * Lightweight Web Audio API chime (zero audio asset files, Duolingo-style pleasant arpeggio).
 */
export function playGameSound(kind: "xp" | "levelup" | "correct" | "wrong", muted: boolean) {
  if (muted || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes: Record<typeof kind, { freq: number; delay: number; dur: number }[]> = {
      correct: [
        { freq: 587.33, delay: 0, dur: 0.1 }, // D5
        { freq: 880, delay: 0.08, dur: 0.16 }, // A5
      ],
      wrong: [
        { freq: 240, delay: 0, dur: 0.14 },
        { freq: 196, delay: 0.1, dur: 0.18 },
      ],
      xp: [
        { freq: 523.25, delay: 0, dur: 0.1 }, // C5
        { freq: 659.25, delay: 0.08, dur: 0.1 }, // E5
        { freq: 783.99, delay: 0.16, dur: 0.2 }, // G5
      ],
      levelup: [
        { freq: 523.25, delay: 0, dur: 0.11 }, // C5
        { freq: 659.25, delay: 0.09, dur: 0.11 }, // E5
        { freq: 783.99, delay: 0.18, dur: 0.11 }, // G5
        { freq: 1046.5, delay: 0.28, dur: 0.32 }, // C6
      ],
    };

    for (const n of notes[kind]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "wrong" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      gain.gain.setValueAtTime(0.001, now + n.delay);
      gain.gain.exponentialRampToValueAtTime(0.11, now + n.delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur + 0.02);
    }

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore audio context blocks
  }
}

const CONFETTI_COLORS = ["#00FF88", "#10B981", "#A7F3D0", "#FACC15", "#38BDF8", "#FFFFFF"];

export function CelebrationOverlay({
  event,
  muted,
  onDismiss,
  onClaimCertificate,
}: {
  event: CelebrationEvent | null;
  muted: boolean;
  onDismiss: () => void;
  onClaimCertificate?: () => void;
}) {
  const showModal = Boolean(event?.levelUp || event?.courseCleared);

  useEffect(() => {
    if (!event) return;
    playGameSound(event.levelUp || event.courseCleared ? "levelup" : "xp", muted);
    if (!showModal) {
      const t = setTimeout(onDismiss, 3200);
      return () => clearTimeout(t);
    }
  }, [event, muted, showModal, onDismiss]);

  const particles = useMemo(() => {
    if (!event) return [];
    return Array.from({ length: 28 }, (_, i) => {
      const left = ((i * 37) % 94) + 3;
      const delay = ((i * 53) % 450) / 1000;
      const duration = 1.4 + ((i * 29) % 10) * 0.12;
      const size = 6 + (i % 4) * 2;
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      return { id: i, left, delay, duration, size, color };
    });
  }, [event]);

  if (!event) return null;

  return (
    <>
      <style>{`
        @keyframes xindeConfettiFall {
          0% { transform: translateY(-20px) rotate(0deg); opacity: 1; }
          85% { opacity: 1; }
          100% { transform: translateY(85vh) rotate(540deg); opacity: 0; }
        }
        @keyframes xindeToastPop {
          0% { transform: translateY(-16px) scale(0.92); opacity: 0; }
          100% { transform: translateY(0) scale(1); opacity: 1; }
        }
      `}</style>

      {/* Neon Confetti Burst */}
      <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
        {particles.map((p) => (
          <span
            key={p.id}
            style={{
              left: `${p.left}%`,
              width: `${p.size}px`,
              height: `${p.size * 1.4}px`,
              backgroundColor: p.color,
              animation: `xindeConfettiFall ${p.duration}s cubic-bezier(0.2, 0.8, 0.4, 1) ${p.delay}s forwards`,
            }}
            className="absolute top-0 rounded-sm shadow-[0_0_8px_rgba(0,255,136,0.5)]"
          />
        ))}
      </div>

      {/* Floating XP Toast (when not showing full modal) */}
      {!showModal ? (
        <div
          style={{ animation: "xindeToastPop 0.25s ease-out forwards" }}
          className="fixed right-5 top-20 z-50 flex items-center gap-3 rounded-2xl border border-[#00FF88]/50 bg-[#071911]/95 px-4 py-3 shadow-[0_12px_40px_rgba(0,255,136,0.22)] backdrop-blur-md"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00FF88]/15 font-mono text-sm font-black text-[#00FF88]">
            +{event.xpEarned}
          </span>
          <div>
            <p className="text-sm font-bold text-white">{event.title}</p>
            {event.subtitle ? (
              <p className="font-mono text-[11px] text-[#A7F3D0]">{event.subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup notifikasi XP"
            className="ml-2 text-xs text-white/40 hover:text-white"
          >
            ✕
          </button>
        </div>
      ) : (
        /* Level-Up or Course Cleared Celebration Modal */
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-[#00FF88]/50 bg-[#07150F] p-7 text-center shadow-[0_0_60px_rgba(0,255,136,0.25)]">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#00FF88]/40 bg-[#00FF88]/15 text-3xl">
              {event.courseCleared ? "🏆" : "⚡"}
            </div>
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.25em] text-[#00FF88]">
              {event.courseCleared ? "// course cleared 100%" : "// level up unlocked"}
            </p>
            <h3 className="mt-2 text-2xl font-black text-white">
              {event.courseCleared
                ? "Selamat! Semua Episode Tuntas!"
                : `Naik ke Level ${event.levelUp?.toLevel} — ${event.levelUp?.title}!`}
            </h3>
            <p className="mt-2 text-sm text-white/70">
              {event.subtitle ||
                `Kamu baru saja meraih +${event.xpEarned} XP. Teruskan momentum belajarmu!`}
            </p>
            {event.levelUp && event.levelUp.toLevel === 3 ? (
              <div className="mt-4 rounded-xl border border-[#00FF88]/30 bg-[#00FF88]/10 px-3 py-2 text-xs text-[#A7F3D0]">
                🎁 <strong>Perk Terbuka:</strong> +5 Kuota AI Mentor harian otomatis aktif!
              </div>
            ) : event.levelUp && event.levelUp.toLevel === 5 ? (
              <div className="mt-4 rounded-xl border border-[#00FF88]/30 bg-[#00FF88]/10 px-3 py-2 text-xs text-[#A7F3D0]">
                🎁 <strong>Perk Terbuka:</strong> +10 Kuota AI Mentor harian &amp; Status Architect!
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              {event.courseCleared && onClaimCertificate ? (
                <button
                  type="button"
                  onClick={() => {
                    onDismiss();
                    onClaimCertificate();
                  }}
                  className="rounded-xl bg-[#00FF88] px-5 py-2.5 text-sm font-bold text-[#050A07] hover:bg-[#5cffb3]"
                >
                  🏆 Klaim Sertifikat (+100 XP)
                </button>
              ) : null}
              <button
                type="button"
                onClick={onDismiss}
                className={`rounded-xl px-5 py-2.5 text-sm font-bold transition ${
                  event.courseCleared && onClaimCertificate
                    ? "border border-white/15 bg-white/5 text-white hover:border-[#00FF88]/40"
                    : "bg-[#00FF88] text-[#050A07] hover:bg-[#5cffb3]"
                }`}
              >
                Lanjut Belajar →
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
