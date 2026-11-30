"use client";
/* eslint-disable @next/next/no-img-element */

import { useState } from "react";

type BlogPost = {
  id?: string;
  slug: string;
  title: string;
  excerpt: string;
  content_markdown: string;
  cover_image: string;
  category: string;
  author: string;
  status: "draft" | "published";
  published_at: string;
};

type PortfolioItem = {
  id?: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  link_url: string;
  image_url: string;
  sort_order: number;
};

const postBlank: BlogPost = {
  slug: "",
  title: "",
  excerpt: "",
  content_markdown: "",
  cover_image: "",
  category: "AI",
  author: "XindeLabs",
  status: "draft",
  published_at: "",
};

const portBlank: PortfolioItem = {
  title: "",
  slug: "",
  description: "",
  category: "AI Automation",
  link_url: "",
  image_url: "",
  sort_order: 0,
};

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function toBlogForm(x: any): BlogPost {
  return {
    id: x.id,
    slug: String(x.slug || ""),
    title: String(x.title || ""),
    excerpt: String(x.excerpt || ""),
    content_markdown: String(x.content_markdown || ""),
    cover_image: String(x.cover_image || ""),
    category: String(x.category || "AI"),
    author: String(x.author || "XindeLabs"),
    status: x.status === "published" ? "published" : "draft",
    published_at: String(x.published_at || ""),
  };
}

function toPortForm(x: any): PortfolioItem {
  return {
    id: x.id,
    title: String(x.title || ""),
    slug: String(x.slug || ""),
    description: String(x.description || ""),
    category: String(x.category || ""),
    link_url: String(x.link_url || ""),
    image_url: String(x.image_url || ""),
    sort_order: Number(x.sort_order || 0),
  };
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-xs text-white/60">
      <span className="mb-1 block">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[11px] text-white/35">{hint}</span> : null}
    </label>
  );
}

export default function ContentManager({
  initialPosts,
  initialPortfolio,
}: {
  initialPosts: any[];
  initialPortfolio: any[];
}) {
  const [tab, setTab] = useState<"portfolio" | "blog">("portfolio");
  const [posts, setPosts] = useState<any[]>(initialPosts);
  const [portfolio, setPortfolio] = useState<any[]>(initialPortfolio);
  const [post, setPost] = useState<BlogPost>(postBlank);
  const [item, setItem] = useState<PortfolioItem>({
    ...portBlank,
    sort_order: initialPortfolio.length,
  });
  const [portSlugTouched, setPortSlugTouched] = useState(false);
  const [postSlugTouched, setPostSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  function startNewPortfolio() {
    setItem({ ...portBlank, sort_order: portfolio.length });
    setPortSlugTouched(false);
    setStatus(null);
  }

  function editPortfolio(row: any) {
    setItem(toPortForm(row));
    setPortSlugTouched(true);
    setStatus(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startNewPost() {
    setPost(postBlank);
    setPostSlugTouched(false);
    setStatus(null);
  }

  function editPost(row: any) {
    setPost(toBlogForm(row));
    setPostSlugTouched(true);
    setStatus(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function savePortfolio(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);

    const method = item.id ? "PATCH" : "POST";
    const r = await fetch("/api/admin/content", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "portfolio", ...item }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setStatus({ type: "err", text: j.error || "Gagal menyimpan portfolio." });
    } else if (j.data) {
      setPortfolio((prev) => {
        const exists = prev.some((x) => x.id === j.data.id);
        const next = exists
          ? prev.map((x) => (x.id === j.data.id ? j.data : x))
          : [...prev, j.data];
        return [...next].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
      });
      setStatus({
        type: "ok",
        text: item.id ? "Portfolio berhasil diperbarui!" : "Portfolio baru berhasil ditambahkan!",
      });
      startNewPortfolio();
    }
    setSaving(false);
  }

  async function savePost(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);

    const method = post.id ? "PATCH" : "POST";
    const r = await fetch("/api/admin/content", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "blog", ...post }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setStatus({ type: "err", text: j.error || "Gagal menyimpan artikel." });
    } else if (j.data) {
      setPosts((prev) => {
        const exists = prev.some((x) => x.id === j.data.id);
        return exists ? prev.map((x) => (x.id === j.data.id ? j.data : x)) : [j.data, ...prev];
      });
      setStatus({
        type: "ok",
        text: post.id ? "Artikel berhasil diperbarui!" : "Artikel baru berhasil disimpan!",
      });
      startNewPost();
    }
    setSaving(false);
  }

  async function remove(type: "portfolio" | "blog", row: any) {
    if (!window.confirm(`Hapus "${row.title}"?`)) return;
    setSaving(true);
    setStatus(null);
    const r = await fetch(
      `/api/admin/content?type=${type}&id=${encodeURIComponent(row.id)}`,
      { method: "DELETE" },
    );
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      setStatus({ type: "err", text: j.error || "Gagal menghapus." });
    } else {
      if (type === "portfolio") {
        setPortfolio((prev) => prev.filter((x) => x.id !== row.id));
        if (item.id === row.id) startNewPortfolio();
      } else {
        setPosts((prev) => prev.filter((x) => x.id !== row.id));
        if (post.id === row.id) startNewPost();
      }
      setStatus({ type: "ok", text: `"${row.title}" dihapus.` });
    }
    setSaving(false);
  }

  return (
    <div className="space-y-5">
      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setTab("portfolio");
              setStatus(null);
            }}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === "portfolio"
                ? "bg-[#00FF88] text-[#050A07]"
                : "border border-white/10 bg-white/[.03] text-white/65 hover:text-white"
            }`}
          >
            Portfolio Manager ({portfolio.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("blog");
              setStatus(null);
            }}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === "blog"
                ? "bg-[#00FF88] text-[#050A07]"
                : "border border-white/10 bg-white/[.03] text-white/65 hover:text-white"
            }`}
          >
            Blog Manager ({posts.length})
          </button>
        </div>

        <a
          href={tab === "portfolio" ? "/portofolio" : "/blog"}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-outline"
        >
          Lihat {tab === "portfolio" ? "/portofolio" : "/blog"} ↗
        </a>
      </div>

      {status ? (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            status.type === "ok"
              ? "border-[#00FF88]/30 bg-[#00FF88]/10 text-[#86efac]"
              : "border-red-400/30 bg-red-500/10 text-red-200"
          }`}
        >
          {status.text}
        </div>
      ) : null}

      {tab === "portfolio" ? (
        <>
          <form onSubmit={savePortfolio} className="panel space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="panel-title">
                  {item.id ? `Edit Portfolio: ${item.title}` : "Tambah Portfolio Baru"}
                </h2>
                <p className="mt-0.5 text-xs text-white/45">
                  Otomatis tersinkron ke halaman /portofolio dan section Karya di Homepage.
                </p>
              </div>
              {item.id ? (
                <button type="button" onClick={startNewPortfolio} className="btn-outline">
                  + Batal Edit / Buat Baru
                </button>
              ) : null}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Judul Proyek">
                <input
                  className="input-dark w-full"
                  value={item.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setItem((prev) => ({
                      ...prev,
                      title: nextTitle,
                      slug: portSlugTouched ? prev.slug : slugify(nextTitle),
                    }));
                  }}
                  placeholder="Mis. AI Agent CS Otomatis 24/7"
                  required
                />
              </Field>
              <Field label="Slug URL">
                <input
                  className="input-dark w-full font-mono text-xs"
                  value={item.slug}
                  onChange={(e) => {
                    setPortSlugTouched(true);
                    setItem((prev) => ({ ...prev, slug: e.target.value }));
                  }}
                  placeholder="ai-agent-cs-otomatis"
                  required
                />
              </Field>
              <Field label="Kategori">
                <input
                  className="input-dark w-full"
                  value={item.category}
                  onChange={(e) => setItem((prev) => ({ ...prev, category: e.target.value }))}
                  placeholder="AI Automation / Website / Branding"
                />
              </Field>
              <Field label="Urutan Tampil (angka kecil di atas)">
                <input
                  type="number"
                  className="input-dark w-full"
                  value={item.sort_order}
                  onChange={(e) =>
                    setItem((prev) => ({ ...prev, sort_order: Number(e.target.value || 0) }))
                  }
                />
              </Field>
              <Field label="Link Proyek / YouTube (Opsional)">
                <input
                  className="input-dark w-full"
                  type="url"
                  value={item.link_url}
                  onChange={(e) => setItem((prev) => ({ ...prev, link_url: e.target.value }))}
                  placeholder="https://..."
                />
              </Field>
              <Field label="URL Gambar Preview (Opsional)">
                <input
                  className="input-dark w-full"
                  type="url"
                  value={item.image_url}
                  onChange={(e) => setItem((prev) => ({ ...prev, image_url: e.target.value }))}
                  placeholder="https://..."
                />
              </Field>
              <div className="md:col-span-2">
                <Field label="Deskripsi Proyek">
                  <textarea
                    rows={4}
                    className="input-dark w-full"
                    value={item.description}
                    onChange={(e) => setItem((prev) => ({ ...prev, description: e.target.value }))}
                    placeholder="Ceritakan hasil nyata & sistem yang dibangun..."
                  />
                </Field>
              </div>
              {item.image_url ? (
                <div className="md:col-span-2">
                  <img
                    src={item.image_url}
                    alt="Preview portfolio"
                    className="h-44 rounded-xl border border-white/10 object-cover"
                  />
                </div>
              ) : null}
            </div>

            <div className="flex justify-end gap-2">
              {item.id ? (
                <button type="button" onClick={startNewPortfolio} className="btn-outline">
                  Batal
                </button>
              ) : null}
              <button
                type="submit"
                disabled={saving}
                className="btn-glow rounded-lg px-5 py-2 text-xs font-bold disabled:opacity-50"
              >
                {saving ? "Menyimpan…" : item.id ? "Simpan Perubahan Portfolio" : "Tambah Portfolio"}
              </button>
            </div>
          </form>

          <section className="panel p-5">
            <h2 className="panel-title">Daftar Portfolio ({portfolio.length})</h2>
            <div className="mt-3 divide-y divide-white/10">
              {portfolio.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {row.image_url ? (
                      <img
                        src={row.image_url}
                        alt={row.title}
                        className="h-11 w-16 shrink-0 rounded-lg border border-white/10 object-cover"
                      />
                    ) : null}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-white">
                        <span className="mr-2 font-mono text-xs text-[#00FF88]">
                          #{row.sort_order ?? 0}
                        </span>
                        {row.title}
                      </p>
                      <p className="truncate text-xs text-white/45">
                        {row.category || "Tanpa kategori"} · /{row.slug}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => editPortfolio(row)}
                      className="rounded-lg bg-[#00FF88]/15 px-3 py-1.5 text-xs font-semibold text-[#00FF88] hover:bg-[#00FF88]/25"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => remove("portfolio", row)}
                      className="rounded-lg border border-red-400/25 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/10"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
              {portfolio.length === 0 ? (
                <p className="py-6 text-center text-sm text-white/40">Belum ada portfolio.</p>
              ) : null}
            </div>
          </section>
        </>
      ) : (
        <>
          <form onSubmit={savePost} className="panel space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="panel-title">
                {post.id ? `Edit Artikel: ${post.title}` : "Tulis Artikel Baru"}
              </h2>
              {post.id ? (
                <button type="button" onClick={startNewPost} className="btn-outline">
                  + Batal Edit / Artikel Baru
                </button>
              ) : null}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Judul Artikel">
                <input
                  className="input-dark w-full"
                  value={post.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setPost((prev) => ({
                      ...prev,
                      title: nextTitle,
                      slug: postSlugTouched ? prev.slug : slugify(nextTitle),
                    }));
                  }}
                  required
                />
              </Field>
              <Field label="Slug URL">
                <input
                  className="input-dark w-full font-mono text-xs"
                  value={post.slug}
                  onChange={(e) => {
                    setPostSlugTouched(true);
                    setPost((prev) => ({ ...prev, slug: e.target.value }));
                  }}
                  required
                />
              </Field>
              <Field label="Kategori">
                <input
                  className="input-dark w-full"
                  value={post.category}
                  onChange={(e) => setPost((prev) => ({ ...prev, category: e.target.value }))}
                />
              </Field>
              <Field label="Status">
                <select
                  value={post.status}
                  onChange={(e) =>
                    setPost((prev) => ({
                      ...prev,
                      status: e.target.value === "published" ? "published" : "draft",
                    }))
                  }
                  className="input-dark w-full"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </Field>
              <div className="md:col-span-2">
                <Field label="Cover Image URL (Opsional)">
                  <input
                    className="input-dark w-full"
                    type="url"
                    value={post.cover_image}
                    onChange={(e) => setPost((prev) => ({ ...prev, cover_image: e.target.value }))}
                    placeholder="https://..."
                  />
                </Field>
              </div>
              <div className="md:col-span-2">
                <Field label="Ringkasan (Excerpt)">
                  <textarea
                    rows={2}
                    className="input-dark w-full"
                    value={post.excerpt}
                    onChange={(e) => setPost((prev) => ({ ...prev, excerpt: e.target.value }))}
                  />
                </Field>
              </div>
              <div className="md:col-span-2">
                <Field label="Konten Markdown">
                  <textarea
                    rows={8}
                    className="input-dark w-full font-mono text-xs"
                    value={post.content_markdown}
                    onChange={(e) =>
                      setPost((prev) => ({ ...prev, content_markdown: e.target.value }))
                    }
                  />
                </Field>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              {post.id ? (
                <button type="button" onClick={startNewPost} className="btn-outline">
                  Batal
                </button>
              ) : null}
              <button
                type="submit"
                disabled={saving}
                className="btn-glow rounded-lg px-5 py-2 text-xs font-bold disabled:opacity-50"
              >
                {saving ? "Menyimpan…" : post.id ? "Simpan Perubahan Artikel" : "Simpan Artikel"}
              </button>
            </div>
          </form>

          <section className="panel p-5">
            <h2 className="panel-title">Daftar Artikel ({posts.length})</h2>
            <div className="mt-3 divide-y divide-white/10">
              {posts.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-white">{row.title}</p>
                    <p className="truncate text-xs text-white/45">
                      {row.status || "draft"} · {row.category || "AI"} · /blog/{row.slug}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => editPost(row)}
                      className="rounded-lg bg-[#00FF88]/15 px-3 py-1.5 text-xs font-semibold text-[#00FF88] hover:bg-[#00FF88]/25"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => remove("blog", row)}
                      className="rounded-lg border border-red-400/25 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/10"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
              {posts.length === 0 ? (
                <p className="py-6 text-center text-sm text-white/40">Belum ada artikel.</p>
              ) : null}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
