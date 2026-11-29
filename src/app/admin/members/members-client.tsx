"use client";

import { useMemo, useState } from "react";
import { Section } from "../shared";

export type BillingState = "active" | "due" | "grace" | "expired" | "revoked" | "lifetime";

export type UnifiedMemberRow = {
  email: string;
  maskedEmail: string;
  name: string;
  tier: string;
  paymentOption: string;
  paidUntil: string | null;
  graceUntil: string | null;
  product: string;
  billingState: BillingState;
  access: string;
  ownedClassesCount: number;
  lessonsDone: number;
  lessonsTotal: number;
  progressPct: number;
  certificates: number;
  paidRevenue: number;
};

const STATE_META: Record<BillingState, { label: string; badgeCls: string }> = {
  due: { label: "Jatuh tempo ≤30 hari", badgeCls: "border-amber-400/40 bg-amber-400/10 text-amber-300" },
  grace: { label: "Masa tenggang", badgeCls: "border-orange-400/40 bg-orange-400/10 text-orange-300" },
  expired: { label: "Expired", badgeCls: "border-red-400/40 bg-red-400/10 text-red-300" },
  revoked: { label: "Revoked", badgeCls: "border-red-500/40 bg-red-500/15 text-red-200" },
  active: { label: "Aktif", badgeCls: "border-[#00FF88]/35 bg-[#00FF88]/10 text-[#00FF88]" },
  lifetime: { label: "Lifetime", badgeCls: "border-emerald-400/35 bg-emerald-400/10 text-emerald-300" },
};

const STATE_ORDER: BillingState[] = ["due", "grace", "expired", "revoked", "active", "lifetime"];

export default function MembersClient({
  rows,
  totalRevenue,
  totalCertificates,
}: {
  rows: UnifiedMemberRow[];
  totalRevenue: number;
  totalCertificates: number;
}) {
  const [tab, setTab] = useState<"progress" | "renewal">("progress");
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState<BillingState | "all">("all");
  const [showFullEmail, setShowFullEmail] = useState(true);

  const countByState = useMemo(() => {
    const map = new Map<BillingState, number>();
    for (const r of rows) {
      map.set(r.billingState, (map.get(r.billingState) || 0) + 1);
    }
    return map;
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (stateFilter !== "all" && r.billingState !== stateFilter) return false;
      if (!q) return true;
      return (
        r.email.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.product.toLowerCase().includes(q)
      );
    });
  }, [rows, search, stateFilter]);

  const renewalGroups = useMemo(() => {
    const map = new Map<BillingState, UnifiedMemberRow[]>();
    for (const r of filtered) {
      map.set(r.billingState, [...(map.get(r.billingState) ?? []), r]);
    }
    return map;
  }, [filtered]);

  const attentionCount =
    (countByState.get("due") || 0) +
    (countByState.get("grace") || 0) +
    (countByState.get("expired") || 0);

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="panel p-4">
          <p className="panel-sub">Total Member</p>
          <p className="mt-1.5 text-2xl font-bold">{rows.length}</p>
        </div>
        <div className="panel p-4">
          <p className="panel-sub">Revenue Paid</p>
          <p className="mt-1.5 text-2xl font-bold text-[#00FF88]">
            Rp{totalRevenue.toLocaleString("id-ID")}
          </p>
        </div>
        <div className="panel p-4">
          <p className="panel-sub">Sertifikat Terbit</p>
          <p className="mt-1.5 text-2xl font-bold">{totalCertificates}</p>
        </div>
        <div className="panel p-4">
          <p className="panel-sub">Perlu Perhatian Renewal</p>
          <p className={`mt-1.5 text-2xl font-bold ${attentionCount > 0 ? "text-amber-300" : "text-white/70"}`}>
            {attentionCount}
          </p>
        </div>
      </div>

      {/* Tabs + Search + Filter Bar */}
      <div className="panel space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "progress"}
              onClick={() => setTab("progress")}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                tab === "progress"
                  ? "bg-[#00FF88] text-[#051a10]"
                  : "border border-white/10 bg-white/[.03] text-white/65 hover:text-white"
              }`}
            >
              Daftar Member &amp; Progress ({rows.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "renewal"}
              onClick={() => setTab("renewal")}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                tab === "renewal"
                  ? "bg-[#00FF88] text-[#051a10]"
                  : "border border-white/10 bg-white/[.03] text-white/65 hover:text-white"
              }`}
            >
              Status Tagihan &amp; Renewal
              {attentionCount > 0 ? (
                <span className="ml-1.5 rounded-full bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                  {attentionCount}
                </span>
              ) : null}
            </button>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-white/55">
            <input
              type="checkbox"
              checked={showFullEmail}
              onChange={(e) => setShowFullEmail(e.target.checked)}
            />
            Tampilkan email penuh
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari email, nama, atau produk member…"
            className="input-dark min-w-[220px] flex-1"
          />
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value as BillingState | "all")}
            className="input-dark text-xs"
          >
            <option value="all">Semua Status ({rows.length})</option>
            {STATE_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATE_META[s].label} ({countByState.get(s) || 0})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* TAB 1: Progress & Insights */}
      {tab === "progress" ? (
        <Section title={`Detail Member (${filtered.length})`}>
          <div className="overflow-x-auto">
            <table className="tbl w-full">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Status</th>
                  <th>Kelas</th>
                  <th>Progress</th>
                  <th>Sertifikat</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.email}>
                    <td>
                      <span className="block font-medium text-white">
                        {showFullEmail ? r.email : r.maskedEmail}
                      </span>
                      {r.name ? <span className="text-xs text-white/45">{r.name}</span> : null}
                    </td>
                    <td>
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] ${STATE_META[r.billingState].badgeCls}`}
                      >
                        {STATE_META[r.billingState].label}
                      </span>
                    </td>
                    <td>{r.ownedClassesCount}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-[#00FF88]"
                            style={{ width: `${r.progressPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs text-white/70">
                          {r.lessonsDone}/{r.lessonsTotal} ({r.progressPct}%)
                        </span>
                      </div>
                    </td>
                    <td>{r.certificates}</td>
                    <td className="font-mono text-xs text-[#00FF88]">
                      Rp{r.paidRevenue.toLocaleString("id-ID")}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-white/40">
                      Tidak ada member yang cocok.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Section>
      ) : (
        /* TAB 2: Renewal & Billing Groups */
        <div className="space-y-4">
          {STATE_ORDER.filter((s) => renewalGroups.has(s)).map((s) => {
            const list = renewalGroups.get(s)!;
            return (
              <Section key={s} title={`${STATE_META[s].label} (${list.length})`}>
                <div className="overflow-x-auto">
                  <table className="tbl w-full">
                    <thead>
                      <tr>
                        <th>Email</th>
                        <th>Tier</th>
                        <th>Tagihan</th>
                        <th>Paid Until</th>
                        <th>Grace Until</th>
                        <th>Produk</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((m) => (
                        <tr key={m.email}>
                          <td>{showFullEmail ? m.email : m.maskedEmail}</td>
                          <td>{m.tier}</td>
                          <td>{m.paymentOption}</td>
                          <td>{m.paidUntil ?? "—"}</td>
                          <td className="text-white/60">{m.graceUntil ?? "—"}</td>
                          <td className="max-w-[240px] truncate text-xs text-white/45">
                            {m.product}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            );
          })}
          {filtered.length === 0 ? (
            <Section title="Belum ada member">
              <p className="text-sm text-white/50">Tidak ada data membership yang cocok.</p>
            </Section>
          ) : null}
        </div>
      )}
    </div>
  );
}
