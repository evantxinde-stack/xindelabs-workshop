"use client";

import { useEffect, useRef, useState } from "react";
import { PrologBgmController, playStorySlideSound } from "@/lib/pet-sounds";

type StoryPanel = {
  chapter: string;
  title: string;
  image: string;
  narration: string;
  highlight: string;
};

const STORY_PANELS: StoryPanel[] = [
  {
    chapter: "PROLOG · 01 / 04",
    title: "Era Krisis Burnout",
    image: "/pets/story-1.webp",
    narration:
      "Dunia bergerak terlalu cepat. Ribuan chat menumpuk, pekerjaan manual tak ada habisnya, dan deadline terus mengejar hingga manusia kehabisan energi...",
    highlight: "Manusia butuh lebih dari sekadar alat — mereka butuh partner hidup.",
  },
  {
    chapter: "PROLOG · 02 / 04",
    title: "Laboratorium Rahasia XindeLabs",
    image: "/pets/story-2.webp",
    narration:
      "Jauh di dalam fasilitas riset rahasia XindeLabs, sebuah eksperimen bio-mech ekstrem dimulai. Dua belas kapsul inti AI dinyalakan untuk menciptakan entitas baru...",
    highlight: "PROJECT CYBER PETS // STATUS: AKTIF.",
  },
  {
    chapter: "PROLOG · 03 / 04",
    title: "Eksperimen Berhasil — Mereka Hidup!",
    image: "/pets/story-3.webp",
    narration:
      "Kapsul terbuka dalam ledakan energi hijau neon! Dua belas Cyber Pets bangkit — bukan sekadar kode mati, melainkan makhluk bio-mech yang punya emosi, rasa lapar, dan suara unik.",
    highlight: "Rawat mereka, ajak bertarung di Arena, dan jaga agar mereka terus bertahan hidup.",
  },
  {
    chapter: "PROLOG · 04 / 04",
    title: "Tumbuh & Berevolusi Bersama",
    image: "/pets/story-4.webp",
    narration:
      "Setiap koin yang kalian kumpulkan bisa membuka modul AI nyata. Semakin banyak skill yang mereka pelajari, semakin cepat mereka berevolusi hingga wujud Final Apex — dan kekuatan itu juga menjadi milikmu.",
    highlight: "Satu kapsul sedang menunggu pemiliknya. Siap memilih Cyber Pet-mu?",
  },
];

export function WebtoonIntro({
  muted,
  onToggleMute,
  onComplete,
}: {
  muted: boolean;
  onToggleMute: () => void;
  onComplete: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [bgmActive, setBgmActive] = useState(false);
  const bgmRef = useRef<PrologBgmController | null>(null);
  const touchStartX = useRef(0);

  // Clean up BGM on unmount
  useEffect(() => {
    bgmRef.current = new PrologBgmController();
    return () => {
      bgmRef.current?.stop();
    };
  }, []);

  // Sync mute toggle with BGM
  useEffect(() => {
    if (muted) {
      bgmRef.current?.stop();
      setBgmActive(false);
    }
  }, [muted]);

  function ensureBgmStarted() {
    if (muted) return;
    if (bgmRef.current && !bgmRef.current.isRunning()) {
      bgmRef.current.start();
      setBgmActive(true);
    }
  }

  function goTo(nextIdx: number) {
    ensureBgmStarted();
    if (nextIdx < 0) return;
    if (nextIdx >= STORY_PANELS.length) {
      bgmRef.current?.stop();
      onComplete();
      return;
    }
    playStorySlideSound(muted);
    setIdx(nextIdx);
  }

  function handleSkip() {
    bgmRef.current?.stop();
    onComplete();
  }

  // Keyboard arrow navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        goTo(idx + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(idx - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const panel = STORY_PANELS[idx];
  const isLast = idx === STORY_PANELS.length - 1;

  return (
    <div
      onClick={ensureBgmStarted}
      onTouchStart={(e) => {
        ensureBgmStarted();
        if (e.touches[0]) touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const diff = endX - touchStartX.current;
        if (Math.abs(diff) > 36) {
          goTo(diff < 0 ? idx + 1 : idx - 1);
        }
      }}
      className="mx-auto max-w-4xl space-y-4 select-none"
    >
      {/* Top Story Progress Bar + Controls */}
      <div className="space-y-3">
        <div className="grid grid-cols-4 gap-2">
          {STORY_PANELS.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Panel ${i + 1}`}
              onClick={(e) => {
                e.stopPropagation();
                goTo(i);
              }}
              className="h-1.5 overflow-hidden rounded-full bg-white/15"
            >
              <div
                className={`h-full rounded-full bg-[#00FF88] transition-all duration-300 ${
                  i <= idx ? "w-full" : "w-0"
                }`}
              />
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-[#00FF88]/40 bg-[#00FF88]/10 px-3 py-1 font-mono text-[10px] font-bold tracking-widest text-[#00FF88]">
              {panel.chapter}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!muted && !bgmActive) {
                  ensureBgmStarted();
                } else {
                  onToggleMute();
                }
              }}
              className={`rounded-full border px-3 py-1 font-mono text-[10px] font-bold transition ${
                !muted && bgmActive
                  ? "border-[#00FF88]/50 bg-[#00FF88]/15 text-[#00FF88]"
                  : "border-white/15 bg-white/5 text-white/65 hover:text-white"
              }`}
            >
              {muted ? "🔇 BGM Off" : bgmActive ? "🔊 BGM Aktif" : "🎵 Nyalakan BGM"}
            </button>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSkip();
            }}
            className="font-mono text-xs text-white/55 hover:text-[#00FF88]"
          >
            Lewati Prolog →
          </button>
        </div>
      </div>

      {/* Main Webtoon Panel Frame */}
      <div className="relative overflow-hidden rounded-3xl border border-[#00FF88]/35 bg-[#07130D] shadow-[0_0_60px_-20px_rgba(0,255,136,0.35)]">
        <div className="relative aspect-video w-full overflow-hidden bg-[#050A07]">
          <img
            key={panel.image}
            src={panel.image}
            alt={panel.title}
            className="h-full w-full object-cover transition-all duration-500"
            draggable={false}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#050A07] via-[#050A07]/25 to-transparent" />

          {/* Left / Right Tap Hotspots on Image */}
          {idx > 0 ? (
            <button
              type="button"
              aria-label="Slide sebelumnya"
              onClick={(e) => {
                e.stopPropagation();
                goTo(idx - 1);
              }}
              className="absolute inset-y-0 left-0 w-1/4 cursor-pointer bg-transparent"
            />
          ) : null}
          <button
            type="button"
            aria-label="Slide berikutnya"
            onClick={(e) => {
              e.stopPropagation();
              goTo(idx + 1);
            }}
            className="absolute inset-y-0 right-0 w-1/3 cursor-pointer bg-transparent"
          />
        </div>

        {/* Webtoon Narrative Caption Box */}
        <div className="border-t border-[#163020] bg-[#07130D]/95 p-5 sm:p-7">
          <h2 className="text-xl font-black tracking-tight text-white sm:text-2xl">
            {panel.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-white/80 sm:text-[15px]">
            {panel.narration}
          </p>
          <p className="mt-3 rounded-xl border-l-2 border-[#00FF88] bg-[#00FF88]/10 px-3.5 py-2 font-mono text-xs font-semibold text-[#A7F3D0]">
            {panel.highlight}
          </p>

          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={idx === 0}
              onClick={(e) => {
                e.stopPropagation();
                goTo(idx - 1);
              }}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-bold text-white/75 transition hover:border-[#00FF88]/50 hover:text-white disabled:opacity-30"
            >
              ← Sebelumnya
            </button>

            <span className="hidden font-mono text-[10px] text-white/40 sm:inline">
              Geser / klik kanan untuk lanjut
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goTo(idx + 1);
              }}
              className="rounded-xl bg-[#00FF88] px-5 py-2.5 text-xs font-black text-[#050A07] shadow-[0_0_24px_rgba(0,255,136,0.35)] transition hover:scale-[1.02] hover:bg-[#5cffb3]"
            >
              {isLast ? "⚡ Masuk Lab & Pilih Cyber Pet →" : "Lanjut Slide →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
