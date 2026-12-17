"use client";

import { useState } from "react";

type TutorialStep = {
  icon: string;
  badge: string;
  title: string;
  body: string;
  actionHint: string;
};

const STEPS: TutorialStep[] = [
  {
    icon: "👆",
    badge: "LANGKAH 1 / 4",
    title: "Tap Cyber Pet-mu Biar Bergerak!",
    body: "Karakter Cyber Pet-mu hidup! Coba tekan/tap tubuhnya di layar utama — lihat telinga, kaki, & ekornya bergerak gembira sambil mengeluarkan suara uniknya.",
    actionHint: "Menu: 🏠 Pet (kiri bawah)",
  },
  {
    icon: "🎮",
    badge: "LANGKAH 2 / 4",
    title: "Tekan Tombol Neon PLAY di Tengah Bawah",
    body: "Untuk dapat XindeCoin & XP evolusi, tekan tombol bulat hijau menyala PLAY di tengah bawah layar. Mainkan AI Arena.io atau Cyber Dash!",
    actionHint: "Tombol Tengah: 🎮 PLAY",
  },
  {
    icon: "🍖",
    badge: "LANGKAH 3 / 4",
    title: "Beri Makan & Buka Modul AI Gratis",
    body: "Jaga bar Kenyang (Hunger) jangan sampai di bawah 30% biar XP tidak turun & Pet tidak meninggal! Gunakan koinmu di 🏪 Shop untuk beli makanan, aksesoris, atau tekan 📚 Modul untuk buka modul AI gratis (+80 XP evolusi!).",
    actionHint: "Menu: 🏪 Shop & 📚 Modul",
  },
  {
    icon: "📤",
    badge: "LANGKAH 4 / 4",
    title: "Share ke IG Story / TikTok = +50 Koin!",
    body: "Tekan tombol Share Pet untuk download Kartu Story 9:16 otomatis. Setiap teman yang join lewat link referral-mu, kamu langsung dapat +50 XindeCoin!",
    actionHint: "Tombol: 📤 Share (+50 Koin)",
  },
];

export function PetTutorialOverlay({ onFinish }: { onFinish: () => void }) {
  const [stepIdx, setStepIdx] = useState(0);
  const step = STEPS[stepIdx];
  const isLast = stepIdx === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 pb-24 backdrop-blur-sm sm:items-center sm:pb-4">
      <div className="w-full max-w-md rounded-3xl border border-[#00FF88]/55 bg-[#07150F] p-6 shadow-[0_0_60px_rgba(0,255,136,0.28)]">
        <div className="flex items-center justify-between">
          <span className="rounded-full border border-[#00FF88]/40 bg-[#00FF88]/10 px-3 py-1 font-mono text-[10px] font-bold text-[#00FF88]">
            {step.badge} · PANDUAN CEPAT
          </span>
          <button
            type="button"
            onClick={onFinish}
            className="font-mono text-[11px] text-white/50 hover:text-white"
          >
            Lewati
          </button>
        </div>

        <div className="mt-4 flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#00FF88]/35 bg-[#00FF88]/10 text-2xl">
            {step.icon}
          </span>
          <h3 className="text-lg font-black leading-snug text-white">{step.title}</h3>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-white/75">{step.body}</p>

        <div className="mt-3 rounded-xl border border-[#163020] bg-black/40 px-3 py-2 font-mono text-[11px] font-semibold text-[#00FF88]">
          📍 {step.actionHint}
        </div>

        {/* Step dots */}
        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex gap-1.5">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === stepIdx ? "w-6 bg-[#00FF88]" : "w-1.5 bg-white/20"
                }`}
              />
            ))}
          </div>

          <div className="flex gap-2">
            {stepIdx > 0 ? (
              <button
                type="button"
                onClick={() => setStepIdx((i) => i - 1)}
                className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-bold text-white/75 hover:text-white"
              >
                ←
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => (isLast ? onFinish() : setStepIdx((i) => i + 1))}
              className="rounded-xl bg-[#00FF88] px-5 py-2 text-xs font-black text-[#050A07] hover:bg-[#5cffb3]"
            >
              {isLast ? "Siap Main! 🚀" : "Lanjut →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
