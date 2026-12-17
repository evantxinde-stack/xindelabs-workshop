"use client";

import { useState } from "react";
import {
  computePetStage,
  getSpeciesDef,
  petLevelFromXp,
  petSpriteUrl,
  REFERRAL_REWARD_INVITEE,
  REFERRAL_REWARD_INVITER,
  type PetProfile,
} from "@/lib/xindepet";

export function SharePetModal({
  profile,
  headlineTag,
  onClose,
}: {
  profile: PetProfile;
  headlineTag?: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const lv = petLevelFromXp(profile.xp);
  const stage = computePetStage(lv.level, true);
  const sp = getSpeciesDef(profile.species);
  const refCode = profile.referralCode || "XINDE";
  const shareUrl = `https://xindelabs.web.id/play?ref=${encodeURIComponent(refCode)}`;
  const shareText = headlineTag
    ? `${headlineTag} Cyber ${sp.name} "${profile.petName}" (Lv.${lv.level} · ${stage.title}) di XindeLabs Cyber Pets! Ikutan main & tukar XCoin jadi modul AI gratis — pakai link-ku dapat bonus +${REFERRAL_REWARD_INVITEE} XCoin: ${shareUrl}`
    : `Aku baru adopsi Cyber ${sp.name} "${profile.petName}" (Lv.${lv.level} · ${stage.title}) di XindeLabs Cyber Pets! Main mini-game bareng & tukar koin jadi modul AI gratis. Pakai link-ku biar dapat bonus +${REFERRAL_REWARD_INVITEE} XCoin awal: ${shareUrl}`;

  async function copyReferralLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setStatusMsg("Link referral tersalin! Tempel di IG Story, TikTok bio, atau chat teman.");
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setStatusMsg(shareUrl);
    }
  }

  /** Generate a crisp 1080x1920 (9:16) Instagram Story / TikTok ready PNG card on the fly! */
  async function generateStoryCardBlob(): Promise<Blob | null> {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Background Deep Obsidian Gradient
    const bg = ctx.createLinearGradient(0, 0, 0, 1920);
    bg.addColorStop(0, "#050A07");
    bg.addColorStop(0.5, "#071C12");
    bg.addColorStop(1, "#050A07");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1920);

    // Subtle Grid
    ctx.strokeStyle = "rgba(0,255,136,0.08)";
    ctx.lineWidth = 2;
    for (let x = 0; x <= 1080; x += 72) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1920);
      ctx.stroke();
    }
    for (let y = 0; y <= 1920; y += 72) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(1080, y);
      ctx.stroke();
    }

    // Header Brand (Highlights Evolution / Gacha Pull if provided!)
    ctx.fillStyle = headlineTag ? "#FACC15" : "#00FF88";
    ctx.font = "bold 34px monospace";
    ctx.textAlign = "center";
    ctx.fillText(headlineTag || "XINDELABS // CYBER PETS", 540, 170);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 72px sans-serif";
    ctx.fillText(profile.petName, 540, 275);

    ctx.fillStyle = "#A7F3D0";
    ctx.font = "bold 34px monospace";
    ctx.fillText(`CYBER ${sp.name.toUpperCase()} · LV.${lv.level} · EVO ${stage.stage}`, 540, 340);

    // Pet Artwork Card Frame
    const cardX = 140;
    const cardY = 430;
    const cardW = 800;
    const cardH = 660;

    ctx.fillStyle = "#06150E";
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.strokeStyle = "#00FF88";
    ctx.lineWidth = 6;
    ctx.strokeRect(cardX, cardY, cardW, cardH);

    // Load actual sprite artwork
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("img"));
        img.src = petSpriteUrl(profile.species, stage.stage);
      });
      ctx.drawImage(img, cardX + 12, cardY + 12, cardW - 24, cardH - 24);
    } catch {
      // Fallback emoji if image blocked
      ctx.font = "220px sans-serif";
      ctx.fillText(sp.emoji, 540, 820);
    }

    // Stats Box
    ctx.fillStyle = "rgba(0,255,136,0.12)";
    ctx.fillRect(140, 1150, 800, 190);
    ctx.strokeStyle = "rgba(0,255,136,0.45)";
    ctx.lineWidth = 3;
    ctx.strokeRect(140, 1150, 800, 190);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 36px monospace";
    ctx.fillText(`⭐ ${lv.xp} XP   ·   🪙 ${profile.totalCoinsEarned} KOIN`, 540, 1235);
    ctx.fillStyle = "#00FF88";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText(`${stage.title} · ${sp.passiveLabel}`, 540, 1295);

    // Viral CTA Footer
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 48px sans-serif";
    ctx.fillText("ADOPSI CYBER PET-MU GRATIS!", 540, 1490);

    ctx.fillStyle = "#A7F3D0";
    ctx.font = "34px sans-serif";
    ctx.fillText("Main mini-game & tukar koin jadi Modul AI", 540, 1555);

    ctx.fillStyle = "#00FF88";
    ctx.fillRect(190, 1620, 700, 105);
    ctx.fillStyle = "#050A07";
    ctx.font = "900 38px monospace";
    ctx.fillText(`xindelabs.web.id/play?ref=${refCode}`, 540, 1686);

    ctx.fillStyle = "rgba(255,255,255,0.6)";
    ctx.font = "28px monospace";
    ctx.fillText(`Bonus +${REFERRAL_REWARD_INVITEE} XCoin lewat link ini!`, 540, 1790);

    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
  }

  async function handleDownloadStoryCard(platformLabel: string) {
    setDownloading(true);
    setStatusMsg("");
    try {
      const blob = await generateStoryCardBlob();
      if (!blob) {
        setStatusMsg("Gagal membuat Story Card. Salin link referral saja ya!");
        return;
      }

      // Copy referral link automatically so user can paste it as IG Story Link Sticker / TikTok caption!
      try {
        await navigator.clipboard.writeText(shareUrl);
      } catch {}

      // Try native share with image file on mobile if supported
      const file = new File([blob], `cyberpet-${profile.species}.png`, { type: "image/png" });
      if (
        typeof navigator !== "undefined" &&
        "canShare" in navigator &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `${profile.petName} — XindeLabs Cyber Pets`,
          text: shareText,
        });
        setStatusMsg(`Siap dibagikan ke ${platformLabel}! Link referral juga sudah tersalin.`);
        return;
      }

      // Otherwise trigger instant PNG download
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `xindepet-${profile.species}-story.png`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg(
        `✅ Kartu Story 9:16 terunduh & link referral tersalin! Upload ke ${platformLabel} + tempel link stiker-nya.`,
      );
    } finally {
      setDownloading(false);
    }
  }

  async function handleNativeShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${profile.petName} — XindeLabs Cyber Pets`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {}
    }
    copyReferralLink();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl border border-[#00FF88]/45 bg-[#07150F] p-6 shadow-[0_0_60px_rgba(0,255,136,0.22)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00FF88]">
              // undang teman · dapat +{REFERRAL_REWARD_INVITER} xcoin
            </p>
            <h3 className="mt-1 text-xl font-black text-white">Share Cyber Pet &amp; Dapat Koin!</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal share"
            className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-white/60 hover:text-white"
          >
            ✕
          </button>
        </div>

        {/* Referral Reward Box */}
        <div className="mt-4 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-amber-200">🎁 Bonus Referral Aktif</span>
            <span className="font-mono text-[11px] font-black text-amber-300">
              {profile.referralsCount || 0} teman join (+{profile.referralCoinsEarned || 0} koin)
            </span>
          </div>
          <p className="mt-1 text-white/75">
            Setiap teman yang adopsi Cyber Pet lewat link-mu, kamu otomatis dapat{" "}
            <strong className="text-[#00FF88]">+{REFERRAL_REWARD_INVITER} XCoin</strong> &amp; temanmu dapat bonus{" "}
            <strong className="text-amber-300">+{REFERRAL_REWARD_INVITEE} Koin</strong>!
          </p>
        </div>

        {/* Copy Referral Link Bar */}
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/15 bg-black/40 p-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            className="min-w-0 flex-1 bg-transparent px-2 font-mono text-[11px] text-[#A7F3D0] focus:outline-none"
          />
          <button
            type="button"
            onClick={copyReferralLink}
            className="shrink-0 rounded-lg bg-[#00FF88] px-3 py-1.5 font-mono text-[11px] font-black text-[#050A07] hover:bg-[#5cffb3]"
          >
            {copied ? "Tersalin ✓" : "Salin Link"}
          </button>
        </div>

        {/* Social Platform Buttons */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={downloading}
            onClick={() => handleDownloadStoryCard("Instagram Story")}
            className="flex items-center justify-center gap-2 rounded-xl border border-pink-400/40 bg-gradient-to-r from-pink-500/20 to-amber-500/20 py-3 text-xs font-bold text-white transition hover:border-pink-400"
          >
            <span>📸</span>
            <span>{downloading ? "Membuat..." : "IG Story (9:16)"}</span>
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={() => handleDownloadStoryCard("TikTok")}
            className="flex items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 py-3 text-xs font-bold text-white transition hover:border-cyan-300"
          >
            <span>🎵</span>
            <span>{downloading ? "Membuat..." : "TikTok Story"}</span>
          </button>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 py-3 text-xs font-bold text-emerald-200 transition hover:border-emerald-300"
          >
            <span>💬</span>
            <span>WhatsApp</span>
          </a>

          <a
            href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 py-3 text-xs font-bold text-white transition hover:border-white/40"
          >
            <span>𝕏</span>
            <span>X / Threads</span>
          </a>
        </div>

        <button
          type="button"
          onClick={handleNativeShare}
          className="mt-3 w-full rounded-xl border border-[#00FF88]/35 bg-[#00FF88]/10 py-2.5 text-xs font-bold text-[#00FF88] hover:bg-[#00FF88]/20"
        >
          📤 Share Langsung Lewat Aplikasi HP
        </button>

        {statusMsg ? (
          <p className="mt-3 rounded-xl border border-[#00FF88]/25 bg-black/40 p-2.5 text-center font-mono text-[11px] text-[#A7F3D0]">
            {statusMsg}
          </p>
        ) : null}
      </div>
    </div>
  );
}
