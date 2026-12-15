export type AudienceTrack = "business" | "builder";

export type LearningPath = {
  id: string;
  slug: string;
  audience: AudienceTrack;
  badge: string;
  title: string;
  subtitle: string;
  class_ids: string[];
};

export type VaultAccessLevel = "free" | "paid" | "inner";

export type PromptVaultItem = {
  id: string;
  title: string;
  category: string;
  description: string;
  prompt_text: string;
  download_url: string;
  access: VaultAccessLevel;
};

export type PricingTierItem = {
  id: string;
  badge: string;
  name: string;
  tagline: string;
  price_label: string;
  period_label: string;
  highlight?: boolean;
  features: string[];
  cta_label: string;
  cta_href: string;
};

export type PlatformPricingConfig = {
  eyebrow: string;
  headline: string;
  subheadline: string;
  inner_annual_price: string;
  inner_annual_period: string;
  inner_annual_href: string;
  inner_lifetime_price: string;
  inner_lifetime_period: string;
  inner_lifetime_href: string;
  inner_lifetime_note: string;
  inner_features: string[];
  free_features: string[];
  single_price_label: string;
  single_features: string[];
  vip_price_label: string;
  vip_features: string[];
  vip_href: string;
};

export type PlatformLearningConfig = {
  learning_paths: LearningPath[];
  prompt_vault: PromptVaultItem[];
  pricing: PlatformPricingConfig;
};

export type MemberOnboardingProfile = {
  audience: AudienceTrack;
  goal: string;
  completed_at: string;
};

export const VAULT_CATEGORIES = [
  "Marketing",
  "Operasional",
  "Sales",
  "AI Agent",
  "Coding",
];

export const DEFAULT_PLATFORM_CONFIG: PlatformLearningConfig = {
  learning_paths: [
    {
      id: "path-business",
      slug: "business-owner-creator",
      audience: "business",
      badge: "TRACK 01 · BUSINESS OWNER & CREATOR",
      title: "AI untuk Otomasi Bisnis & Digital Selling",
      subtitle:
        "Fokus hasil bisnis tanpa ribet teknis: automasi follow-up leads, sistem konten harian, dan SOP operasional berbasis AI.",
      class_ids: [],
    },
    {
      id: "path-builder",
      slug: "ai-builder-agency",
      audience: "builder",
      badge: "TRACK 02 · AI BUILDER & AGENCY",
      title: "Bangun AI Agent 24/7 & Sistem Produksi",
      subtitle:
        "Untuk praktisi, developer, dan agency yang ingin membangun AI agent mandiri di VPS, workflow automasi, hingga menjual jasa ke klien.",
      class_ids: [],
    },
  ],
  prompt_vault: [
    {
      id: "pv-1",
      title: "Audit Kerjaan Repetitif Bisnis (15 Menit)",
      category: "Operasional",
      description:
        "Prompt cepat untuk memetakan pekerjaan harian tim mana yang paling cepat & hemat biaya untuk diotomasi dengan AI.",
      prompt_text:
        "Saya pemilik bisnis di bidang [ISI BIDANG BISNIS]. Berikut 5 pekerjaan repetitif yang paling menyita waktu tim saya setiap minggu:\n1. [PEKERJAAN 1]\n2. [PEKERJAAN 2]\n3. [PEKERJAAN 3]\n\nTolong petakan masing-masing ke: (a) Potensi hemat jam/minggu, (b) Level kesulitan automasi (Mudah/Sedang/Tinggi), (c) Rekomendasi alur AI + tools paling sederhana untuk mulai minggu ini.",
      download_url: "",
      access: "free",
    },
    {
      id: "pv-2",
      title: "Script Follow-Up Leads WhatsApp (Anti-Kaku)",
      category: "Sales",
      description:
        "Template 3-hari follow-up prospek yang natural, tidak terasa seperti spam, dan mendorong closing.",
      prompt_text:
        "Buatkan 3 pesan follow-up WhatsApp (Hari 1, Hari 3, Hari 5) untuk prospek yang sudah bertanya soal [NAMA PRODUK/JASA] seharga [HARGA], tapi belum transfer. Gaya bahasa santai-profesional khas Indonesia, maksimal 3 kalimat per pesan, diakhiri 1 pertanyaan ringan yang mudah dijawab.",
      download_url: "",
      access: "free",
    },
    {
      id: "pv-3",
      title: "Blueprint System Prompt AI Customer Service 24/7",
      category: "AI Agent",
      description:
        "Struktur system prompt production-ready lengkap dengan guardrail harga, eskalasi ke admin manusia, dan tone brand.",
      prompt_text:
        "Role: Kamu adalah asisten resmi [NAMA BRAND].\nTujuan: Menjawab pertanyaan produk, mengarahkan ke link checkout yang tepat, dan mengeskalasi keluhan sensitif ke admin manusia.\nAturan Ketat:\n- Jangan pernah mengarang harga atau promo di luar knowledge base.\n- Jawab ringkas maksimal 4 kalimat dengan bahasa Indonesia natural.\n- Jika user menanyakan refund/komplain, balas empatik lalu minta nomor order untuk diteruskan ke tim.",
      download_url: "",
      access: "paid",
    },
    {
      id: "pv-4",
      title: "Arsitektur Multi-Agent Lead Qualifier + CRM Sync",
      category: "AI Agent",
      description:
        "Template prompt & spesifikasi webhook untuk memisahkan Agent Router, Qualifier, dan Closer otomatis.",
      prompt_text:
        "Rancang arsitektur 3-agent (Router, Qualifier, Closer) untuk bisnis [BIDANG] dengan output JSON terstruktur: { intent, budget_tier, urgency, next_action, reply_message }. Sertakan contoh payload webhook untuk sinkronisasi ke database CRM.",
      download_url: "",
      access: "inner",
    },
  ],
  pricing: {
    eyebrow: "// membership & akses",
    headline: "Pilih jalur belajar yang paling pas dengan targetmu.",
    subheadline:
      "Mulai gratis di Connect Circle, beli kelas satuan sekali bayar, atau buka semua kelas & Prompt Vault lewat Inner Circle.",
    inner_annual_price: "Rp1.499.000",
    inner_annual_period: "/ tahun",
    inner_annual_href: "/learn/kelas",
    inner_lifetime_price: "Rp3.499.000",
    inner_lifetime_period: "sekali bayar · slot terbatas",
    inner_lifetime_href: "/learn/kelas",
    inner_lifetime_note: "Hemat jangka panjang tanpa perpanjangan tahunan — akses selamanya.",
    inner_features: [
      "Akses SEMUA kelas & workshop aktif + update kelas baru",
      "Akses SEMUA Community Circle + gelar eksklusif Inner Circle",
      "Buka penuh seluruh Prompt & Workflow Vault premium",
      "Prioritas Q&A di tiap materi langsung dengan Founder/Admin",
      "Sertifikat kelulusan resmi untuk setiap kelas",
    ],
    free_features: [
      "Akses komunitas Connect Circle",
      "Panduan Mulai Cepat & materi gratis",
      "Akses koleksi Prompt Vault kategori Gratis",
      "Harga Khusus Member untuk upgrade kelas kapan saja",
    ],
    single_price_label: "Mulai Rp149K",
    single_features: [
      "Sekali bayar, akses selamanya (Lifetime) untuk kelas yang dibeli",
      "Akses Community Circle khusus sesuai kelas",
      "Tanya jawab langsung di tiap bab materi",
      "Akses Prompt Vault kategori Gratis + Member Berbayar",
    ],
    vip_price_label: "Mulai Rp2.999K",
    vip_features: [
      "Group Coaching Cohort atau Mentoring 1-on-1 langsung",
      "Review langsung arsitektur AI & funnel bisnismu",
      "Akses semua Circle + ruang prioritas VIP Circle",
      "Termasuk akses materi/kelas bonus sesuai paket",
    ],
    vip_href: "/learn/vip",
  },
};

export function normalizePlatformConfig(raw: unknown): PlatformLearningConfig {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  const learning_paths: LearningPath[] = Array.isArray(src.learning_paths) && src.learning_paths.length > 0
    ? src.learning_paths
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
        .map((p, idx) => ({
          id: String(p.id || `path-${idx + 1}`),
          slug: String(p.slug || `track-${idx + 1}`),
          audience: p.audience === "builder" ? "builder" : "business",
          badge: String(p.badge || "").trim() || `TRACK 0${idx + 1}`,
          title: String(p.title || "").trim() || "Jalur Belajar",
          subtitle: String(p.subtitle || "").trim(),
          class_ids: Array.isArray(p.class_ids)
            ? Array.from(new Set(p.class_ids.map((x) => String(x ?? "").trim()).filter(Boolean)))
            : [],
        }))
    : DEFAULT_PLATFORM_CONFIG.learning_paths;

  const prompt_vault: PromptVaultItem[] = Array.isArray(src.prompt_vault)
    ? src.prompt_vault
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
        .map((p, idx) => {
          const acc = String(p.access || "free");
          return {
            id: String(p.id || `pv-${idx + 1}`),
            title: String(p.title || "").trim(),
            category: String(p.category || "Operasional").trim(),
            description: String(p.description || "").trim(),
            prompt_text: String(p.prompt_text || "").trim(),
            download_url: String(p.download_url || "").trim(),
            access: (acc === "paid" || acc === "inner" ? acc : "free") as VaultAccessLevel,
          };
        })
        .filter((p) => p.title.length > 0)
    : DEFAULT_PLATFORM_CONFIG.prompt_vault;

  const pr = src.pricing && typeof src.pricing === "object" ? (src.pricing as Record<string, unknown>) : {};
  const defP = DEFAULT_PLATFORM_CONFIG.pricing;
  const strList = (v: unknown, fallback: string[]) =>
    Array.isArray(v)
      ? v.map((x) => String(x ?? "").trim()).filter(Boolean)
      : fallback;

  const pricing: PlatformPricingConfig = {
    eyebrow: typeof pr.eyebrow === "string" && pr.eyebrow.trim() ? pr.eyebrow.trim() : defP.eyebrow,
    headline: typeof pr.headline === "string" && pr.headline.trim() ? pr.headline.trim() : defP.headline,
    subheadline:
      typeof pr.subheadline === "string" && pr.subheadline.trim() ? pr.subheadline.trim() : defP.subheadline,
    inner_annual_price:
      typeof pr.inner_annual_price === "string" && pr.inner_annual_price.trim()
        ? pr.inner_annual_price.trim()
        : defP.inner_annual_price,
    inner_annual_period:
      typeof pr.inner_annual_period === "string" && pr.inner_annual_period.trim()
        ? pr.inner_annual_period.trim()
        : defP.inner_annual_period,
    inner_annual_href:
      typeof pr.inner_annual_href === "string" && pr.inner_annual_href.trim()
        ? pr.inner_annual_href.trim()
        : defP.inner_annual_href,
    inner_lifetime_price:
      typeof pr.inner_lifetime_price === "string" && pr.inner_lifetime_price.trim()
        ? pr.inner_lifetime_price.trim()
        : defP.inner_lifetime_price,
    inner_lifetime_period:
      typeof pr.inner_lifetime_period === "string" && pr.inner_lifetime_period.trim()
        ? pr.inner_lifetime_period.trim()
        : defP.inner_lifetime_period,
    inner_lifetime_href:
      typeof pr.inner_lifetime_href === "string" && pr.inner_lifetime_href.trim()
        ? pr.inner_lifetime_href.trim()
        : defP.inner_lifetime_href,
    inner_lifetime_note:
      typeof pr.inner_lifetime_note === "string" && pr.inner_lifetime_note.trim()
        ? pr.inner_lifetime_note.trim()
        : defP.inner_lifetime_note,
    inner_features: strList(pr.inner_features, defP.inner_features),
    free_features: strList(pr.free_features, defP.free_features),
    single_price_label:
      typeof pr.single_price_label === "string" && pr.single_price_label.trim()
        ? pr.single_price_label.trim()
        : defP.single_price_label,
    single_features: strList(pr.single_features, defP.single_features),
    vip_price_label:
      typeof pr.vip_price_label === "string" && pr.vip_price_label.trim()
        ? pr.vip_price_label.trim()
        : defP.vip_price_label,
    vip_features: strList(pr.vip_features, defP.vip_features),
    vip_href: typeof pr.vip_href === "string" && pr.vip_href.trim() ? pr.vip_href.trim() : defP.vip_href,
  };

  return { learning_paths, prompt_vault, pricing };
}

export function canAccessVaultItem(
  item: Pick<PromptVaultItem, "access">,
  ctx: { role: string; hasOwnedClasses: boolean; isAdmin?: boolean },
): boolean {
  if (ctx.isAdmin || ctx.role === "admin" || ctx.role === "vip" || ctx.role === "inner") {
    return true;
  }
  if (item.access === "free") return true;
  if (item.access === "paid") {
    return ctx.hasOwnedClasses || ctx.role === "ai_agent" || ctx.role === "custom";
  }
  return false;
}
