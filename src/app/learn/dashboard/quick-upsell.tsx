"use client";

import { useEffect, useState } from "react";
import { type ClassRow } from "../catalog";
import LockedDetail, { type LockedLessonPreview } from "../locked-detail";

export default function QuickUpsellModal({
  item,
  lessons = [],
}: {
  item: ClassRow;
  lessons?: LockedLessonPreview[];
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const memberPrice = Number(item.member_cross_sell_price);
  const basePrice = Number(item.price);
  const hasMemberPrice = Number.isFinite(memberPrice) && memberPrice > 0;
  const displayPrice = hasMemberPrice
    ? memberPrice
    : Number.isFinite(basePrice) && basePrice > 0
      ? basePrice
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group flex h-full w-full flex-col text-left"
      >
        <article className="flex h-full w-full flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#0B1F16] transition hover:border-[#00FF88]/55 hover:shadow-[0_0_36px_-14px_rgba(0,255,136,0.3)]">
          <div className="relative aspect-video overflow-hidden bg-[#06140D]">
            {item.cover_image ? (
              <img
                src={item.cover_image}
                alt={item.title}
                loading="lazy"
                className="h-full w-full object-cover opacity-75 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-90"
              />
            ) : (
              <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(0,255,136,0.16),transparent_60%)]">
                <span className="font-mono text-[11px] uppercase tracking-[0.28em] text-white/30">
                  🔒 terkunci
                </span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F16] via-[#0B1F16]/30 to-transparent" />
            <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-black/60 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-white/80 backdrop-blur">
              🔒 TERKUNCI
            </span>
            {hasMemberPrice ? (
              <span className="absolute right-3 top-3 rounded-full border border-[#00FF88]/45 bg-[#050A07]/80 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#00FF88] backdrop-blur">
                Harga Member
              </span>
            ) : null}
          </div>

          <div className="flex flex-1 flex-col p-5">
            <h3 className="text-lg font-bold leading-snug text-white">{item.title}</h3>
            <p className="mt-2 line-clamp-2 text-sm text-white/55">
              {item.description || "Klik untuk melihat penjelasan materi dan harga khusus member."}
            </p>

            <div className="mt-auto pt-5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-base font-bold text-[#00FF88]">
                  {displayPrice ? `Rp${displayPrice.toLocaleString("id-ID")}` : "Lihat harga"}
                </span>
                {hasMemberPrice && Number.isFinite(basePrice) && basePrice > memberPrice ? (
                  <span className="font-mono text-xs text-white/35 line-through">
                    Rp{basePrice.toLocaleString("id-ID")}
                  </span>
                ) : null}
              </div>
              <span className="mt-3 inline-flex w-full items-center justify-center rounded-xl border border-[#00FF88]/45 bg-[#00FF88]/10 px-4 py-2.5 text-xs font-bold text-[#00FF88] transition group-hover:bg-[#00FF88] group-hover:text-[#050A07]">
                Lihat Detail & Harga Member →
              </span>
            </div>
          </div>
        </article>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detail ${item.title}`}
          className="fixed inset-0 z-50 overflow-y-auto bg-black/80 p-4 backdrop-blur-sm sm:p-6"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative mx-auto my-6 w-full max-w-5xl rounded-3xl border border-[#00FF88]/40 bg-[#04110D] p-5 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup pop-up"
              className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-xl text-white/70 transition hover:border-[#00FF88] hover:text-white"
            >
              ×
            </button>
            <LockedDetail
              cls={item}
              lessons={lessons}
              kind={item.product_type === "workshop" ? "workshop" : "course"}
              inModal
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
