"use client";

import { useState } from "react";
import {
  VAULT_CATEGORIES,
  type AudienceTrack,
  type LearningPath,
  type PlatformLearningConfig,
  type PromptVaultItem,
  type VaultAccessLevel,
} from "@/lib/learning-paths";

type ClassOption = {
  id: string;
  slug: string;
  title: string;
  product_type?: string | null;
  is_published?: boolean;
};

export default function PlatformEditor({
  initialConfig,
  classes,
}: {
  initialConfig: PlatformLearningConfig;
  classes: ClassOption[];
}) {
  const [config, setConfig] = useState<PlatformLearningConfig>(initialConfig);
  const [tab, setTab] = useState<"paths" | "vault" | "pricing">("paths");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function saveAll() {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/platform-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ ok: false, text: json.error || "Gagal menyimpan pengaturan platform" });
      } else {
        if (json.data) setConfig(json.data);
        setStatus({ ok: true, text: "Pengaturan AI Learning Platform berhasil disimpan ✓" });
      }
    } finally {
      setSaving(false);
    }
  }

  function updatePath(idx: number, patch: Partial<LearningPath>) {
    setConfig((prev) => ({
      ...prev,
      learning_paths: prev.learning_paths.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
    }));
  }

  function addPath() {
    const id = `path-${Date.now().toString(36)}`;
    setConfig((prev) => ({
      ...prev,
      learning_paths: [
        ...prev.learning_paths,
        {
          id,
          slug: id,
          audience: "business",
          badge: `TRACK 0${prev.learning_paths.length + 1}`,
          title: "Jalur Belajar Baru",
          subtitle: "Deskripsi singkat tujuan jalur belajar ini.",
          class_ids: [],
        },
      ],
    }));
  }

  function removePath(idx: number) {
    setConfig((prev) => ({
      ...prev,
      learning_paths: prev.learning_paths.filter((_, i) => i !== idx),
    }));
  }

  function updateVault(idx: number, patch: Partial<PromptVaultItem>) {
    setConfig((prev) => ({
      ...prev,
      prompt_vault: prev.prompt_vault.map((v, i) => (i === idx ? { ...v, ...patch } : v)),
    }));
  }

  function addVaultItem() {
    setConfig((prev) => ({
      ...prev,
      prompt_vault: [
        {
          id: `pv-${Date.now().toString(36)}`,
          title: "Prompt / Workflow Baru",
          category: "AI Agent",
          description: "Penjelasan singkat kegunaan prompt ini.",
          prompt_text: "Tulis isi prompt siap pakai di sini...",
          download_url: "",
          access: "paid",
        },
        ...prev.prompt_vault,
      ],
    }));
  }

  function removeVaultItem(idx: number) {
    setConfig((prev) => ({
      ...prev,
      prompt_vault: prev.prompt_vault.filter((_, i) => i !== idx),
    }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#00FF88]">
            // ai learning platform
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
            AI Learning Platform
          </h1>
          <p className="mt-1 text-sm text-white/55">
            Atur Jalur Belajar (Business Owner vs AI Builder), koleksi Prompt &amp; Workflow Vault, dan halaman Pricing Membership.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/learn/pricing"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold text-white/75 hover:border-[#00FF88]/50 hover:text-[#00FF88]"
          >
            Lihat /learn/pricing ↗
          </a>
          <button
            type="button"
            disabled={saving}
            onClick={saveAll}
            className="rounded-xl bg-[#00FF88] px-5 py-2 text-sm font-bold text-[#050A07] transition hover:bg-[#5cffb3] disabled:opacity-50"
          >
            {saving ? "Menyimpan..." : "Simpan Semua"}
          </button>
        </div>
      </div>

      {status ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            status.ok
              ? "border-[#00FF88]/40 bg-[#0B1F16] text-[#00FF88]"
              : "border-red-400/40 bg-red-950/30 text-red-200"
          }`}
        >
          {status.text}
        </div>
      ) : null}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            { key: "paths", label: `Learning Paths (${config.learning_paths.length})` },
            { key: "vault", label: `Prompt & Workflow Vault (${config.prompt_vault.length})` },
            { key: "pricing", label: "Pricing Membership" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.key
                ? "bg-[#00FF88] text-[#050A07]"
                : "border border-white/15 text-white/65 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ===================== TAB 1: LEARNING PATHS ===================== */}
      {tab === "paths" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-white/55">
              Setiap jalur belajar akan direkomendasikan sesuai pilihan Onboarding member di Classroom.
            </p>
            <button
              type="button"
              onClick={addPath}
              className="rounded-xl border border-[#00FF88]/45 bg-[#00FF88]/10 px-3.5 py-2 text-xs font-semibold text-[#00FF88] hover:bg-[#00FF88] hover:text-[#050A07]"
            >
              + Tambah Learning Path
            </button>
          </div>

          {config.learning_paths.map((path, idx) => (
            <div
              key={path.id}
              className="space-y-4 rounded-2xl border border-[#163020] bg-[#0A140E] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs uppercase text-[#00FF88]">{path.badge}</span>
                {config.learning_paths.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => removePath(idx)}
                    className="rounded-lg border border-red-400/25 px-2.5 py-1 text-xs text-red-300/80 hover:bg-red-500/10"
                  >
                    Hapus Track
                  </button>
                ) : null}
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <span className="mb-1 block text-xs text-white/60">Target Audiens</span>
                  <select
                    className="input-dark w-full"
                    value={path.audience}
                    onChange={(e) => updatePath(idx, { audience: e.target.value as AudienceTrack })}
                  >
                    <option value="business">Business Owner &amp; Creator</option>
                    <option value="builder">AI Builder &amp; Agency</option>
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs text-white/60">Badge Track</span>
                  <input
                    className="input-dark w-full font-mono text-xs"
                    value={path.badge}
                    onChange={(e) => updatePath(idx, { badge: e.target.value })}
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs text-white/60">Judul Jalur Belajar</span>
                <input
                  className="input-dark w-full"
                  value={path.title}
                  onChange={(e) => updatePath(idx, { title: e.target.value })}
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-white/60">Deskripsi Singkat</span>
                <textarea
                  rows={2}
                  className="input-dark w-full"
                  value={path.subtitle}
                  onChange={(e) => updatePath(idx, { subtitle: e.target.value })}
                />
              </label>

              <div>
                <p className="mb-2 text-xs font-semibold text-white/75">
                  Kelas dalam Jalur Ini ({path.class_ids.length} dipilih)
                </p>
                {classes.length === 0 ? (
                  <p className="text-xs text-white/40">Belum ada kelas di database.</p>
                ) : (
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {classes.map((cls) => {
                      const checked = path.class_ids.includes(cls.id);
                      return (
                        <label
                          key={cls.id}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                            checked
                              ? "border-[#00FF88]/45 bg-[#00FF88]/10 text-white"
                              : "border-white/10 bg-black/20 text-white/60"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const nextIds = e.target.checked
                                ? [...path.class_ids, cls.id]
                                : path.class_ids.filter((id) => id !== cls.id);
                              updatePath(idx, { class_ids: nextIds });
                            }}
                          />
                          <span className="truncate">{cls.title}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* ===================== TAB 2: PROMPT & WORKFLOW VAULT ===================== */}
      {tab === "vault" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-white/55">
              Tampil di tab Resources Member Area dengan filter kategori, 1-klik Copy Prompt, dan gating per tier.
            </p>
            <button
              type="button"
              onClick={addVaultItem}
              className="rounded-xl border border-[#00FF88]/45 bg-[#00FF88]/10 px-3.5 py-2 text-xs font-semibold text-[#00FF88] hover:bg-[#00FF88] hover:text-[#050A07]"
            >
              + Tambah Prompt / Template
            </button>
          </div>

          {config.prompt_vault.map((item, idx) => (
            <div
              key={item.id}
              className="space-y-3 rounded-2xl border border-[#163020] bg-[#0A140E] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-[#00FF88]">#{idx + 1} · {item.category}</span>
                <button
                  type="button"
                  onClick={() => removeVaultItem(idx)}
                  className="rounded-lg border border-red-400/25 px-2.5 py-1 text-xs text-red-300/80 hover:bg-red-500/10"
                >
                  Hapus
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block sm:col-span-1">
                  <span className="mb-1 block text-xs text-white/60">Kategori</span>
                  <select
                    className="input-dark w-full"
                    value={item.category}
                    onChange={(e) => updateVault(idx, { category: e.target.value })}
                  >
                    {VAULT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs text-white/60">Level Akses</span>
                  <select
                    className="input-dark w-full"
                    value={item.access}
                    onChange={(e) =>
                      updateVault(idx, { access: e.target.value as VaultAccessLevel })
                    }
                  >
                    <option value="free">Gratis (Semua Member / Connect Circle)</option>
                    <option value="paid">Member Berbayar (Pembeli Kelas + Inner + VIP)</option>
                    <option value="inner">Khusus Inner Circle &amp; VIP Circle</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs text-white/60">Judul Prompt / Workflow</span>
                <input
                  className="input-dark w-full"
                  value={item.title}
                  onChange={(e) => updateVault(idx, { title: e.target.value })}
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-white/60">Deskripsi Singkat</span>
                <input
                  className="input-dark w-full"
                  value={item.description}
                  onChange={(e) => updateVault(idx, { description: e.target.value })}
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-white/60">Isi Prompt (Siap Copy 1-Klik)</span>
                <textarea
                  rows={4}
                  className="input-dark w-full font-mono text-xs"
                  value={item.prompt_text}
                  onChange={(e) => updateVault(idx, { prompt_text: e.target.value })}
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs text-white/60">Link Download Workflow / Template (Opsional)</span>
                <input
                  className="input-dark w-full font-mono text-xs"
                  value={item.download_url}
                  onChange={(e) => updateVault(idx, { download_url: e.target.value })}
                  placeholder="https://..."
                />
              </label>
            </div>
          ))}
        </div>
      ) : null}

      {/* ===================== TAB 3: PRICING MEMBERSHIP ===================== */}
      {tab === "pricing" ? (
        <div className="space-y-5 rounded-2xl border border-[#163020] bg-[#0A140E] p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs text-white/60">Eyebrow</span>
              <input
                className="input-dark w-full font-mono text-xs"
                value={config.pricing.eyebrow}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    pricing: { ...prev.pricing, eyebrow: e.target.value },
                  }))
                }
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-white/60">Headline</span>
              <input
                className="input-dark w-full"
                value={config.pricing.headline}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    pricing: { ...prev.pricing, headline: e.target.value },
                  }))
                }
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block text-xs text-white/60">Subheadline</span>
            <textarea
              rows={2}
              className="input-dark w-full"
              value={config.pricing.subheadline}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  pricing: { ...prev.pricing, subheadline: e.target.value },
                }))
              }
            />
          </label>

          <div className="rounded-xl border border-[#00FF88]/30 bg-[#0B1F16] p-4 space-y-3">
            <p className="font-mono text-xs uppercase text-[#00FF88]">
              Inner Circle — Dual Option (Annual + Lifetime Terbatas)
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs text-white/60">Harga Annual</span>
                <input
                  className="input-dark w-full"
                  value={config.pricing.inner_annual_price}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      pricing: { ...prev.pricing, inner_annual_price: e.target.value },
                    }))
                  }
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-white/60">Link Checkout Annual</span>
                <input
                  className="input-dark w-full font-mono text-xs"
                  value={config.pricing.inner_annual_href}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      pricing: { ...prev.pricing, inner_annual_href: e.target.value },
                    }))
                  }
                  placeholder="/checkout/inner-circle-annual"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-white/60">Harga Lifetime (Terbatas)</span>
                <input
                  className="input-dark w-full"
                  value={config.pricing.inner_lifetime_price}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      pricing: { ...prev.pricing, inner_lifetime_price: e.target.value },
                    }))
                  }
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs text-white/60">Link Checkout Lifetime</span>
                <input
                  className="input-dark w-full font-mono text-xs"
                  value={config.pricing.inner_lifetime_href}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      pricing: { ...prev.pricing, inner_lifetime_href: e.target.value },
                    }))
                  }
                  placeholder="/checkout/inner-circle-lifetime"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs text-white/60">
                Benefit Inner Circle (1 baris per poin)
              </span>
              <textarea
                rows={5}
                className="input-dark w-full text-xs"
                value={config.pricing.inner_features.join("\n")}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    pricing: {
                      ...prev.pricing,
                      inner_features: e.target.value
                        .split("\n")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    },
                  }))
                }
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs text-white/60">Label Harga Single Course</span>
              <input
                className="input-dark w-full"
                value={config.pricing.single_price_label}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    pricing: { ...prev.pricing, single_price_label: e.target.value },
                  }))
                }
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs text-white/60">Label Harga Group Coaching / VIP</span>
              <input
                className="input-dark w-full"
                value={config.pricing.vip_price_label}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    pricing: { ...prev.pricing, vip_price_label: e.target.value },
                  }))
                }
              />
            </label>
          </div>
        </div>
      ) : null}
    </div>
  );
}
