export type AiProviderName =
  | "custom"
  | "openrouter"
  | "openai"
  | "anthropic"
  | "groq"
  | "deepseek"
  | "gemini";

export type ResolvedAiProvider = {
  provider: AiProviderName;
  apiKey: string;
  model: string;
  baseUrl: string;
};

export function resolveAiProvider(
  env: Record<string, string | undefined> = process.env,
): ResolvedAiProvider | null {
  const forced = String(env.AI_TUTOR_PROVIDER || "").trim().toLowerCase() as AiProviderName | "";
  const customModel = String(env.AI_TUTOR_MODEL || "").trim();

  const candidates: {
    name: AiProviderName;
    key?: string;
    defaultModel: string;
    baseUrl: string;
  }[] = [
    {
      name: "custom",
      key: env.AI_TUTOR_API_KEY?.trim(),
      defaultModel: customModel || "gpt-4o-mini",
      baseUrl: String(env.AI_TUTOR_BASE_URL || "")
        .trim()
        .replace(/\/chat\/completions\/?$/i, "")
        .replace(/\/$/, ""),
    },
    {
      name: "openrouter",
      key: env.OPENROUTER_API_KEY?.trim(),
      defaultModel: customModel || "openai/gpt-4o-mini",
      baseUrl: "https://openrouter.ai/api/v1",
    },
    {
      name: "openai",
      key: env.OPENAI_API_KEY?.trim(),
      defaultModel: customModel || "gpt-4o-mini",
      baseUrl: "https://api.openai.com/v1",
    },
    {
      name: "anthropic",
      key: env.ANTHROPIC_API_KEY?.trim(),
      defaultModel: customModel || "claude-3-5-haiku-latest",
      baseUrl: "https://api.anthropic.com/v1",
    },
    {
      name: "groq",
      key: env.GROQ_API_KEY?.trim(),
      defaultModel: customModel || "llama-3.3-70b-versatile",
      baseUrl: "https://api.groq.com/openai/v1",
    },
    {
      name: "deepseek",
      key: env.DEEPSEEK_API_KEY?.trim(),
      defaultModel: customModel || "deepseek-chat",
      baseUrl: "https://api.deepseek.com/v1",
    },
    {
      name: "gemini",
      key: env.GEMINI_API_KEY?.trim(),
      defaultModel: customModel || "gemini-2.5-flash",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    },
  ];

  const isUsable = (c: (typeof candidates)[number]) =>
    Boolean(c.key) && (c.name !== "custom" || Boolean(c.baseUrl));

  if (forced) {
    const match = candidates.find((c) => c.name === forced && isUsable(c));
    if (match) {
      return {
        provider: match.name,
        apiKey: match.key!,
        model: match.defaultModel,
        baseUrl: match.baseUrl,
      };
    }
  }

  const first = candidates.find(isUsable);
  if (!first) return null;
  return {
    provider: first.name,
    apiKey: first.key!,
    model: first.defaultModel,
    baseUrl: first.baseUrl,
  };
}

export async function generateAiTutorReply(input: {
  provider: ResolvedAiProvider;
  systemInstruction: string;
  history: { role: "user" | "assistant"; text: string }[];
  question: string;
}): Promise<{ ok: true; reply: string } | { ok: false; error: string }> {
  const { provider, systemInstruction, history, question } = input;

  try {
    if (provider.provider === "gemini") {
      const contents = [
        ...history.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.text }],
        })),
        { role: "user", parts: [{ text: question }] },
      ];
      const res = await fetch(
        `${provider.baseUrl}/models/${encodeURIComponent(provider.model)}:generateContent?key=${encodeURIComponent(provider.apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents,
            generationConfig: { temperature: 0.6, maxOutputTokens: 1024 },
          }),
        },
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        return { ok: false, error: json?.error?.message || "Gemini sedang sibuk. Coba lagi." };
      }
      const reply =
        json?.candidates?.[0]?.content?.parts
          ?.map((p: any) => p?.text || "")
          .join("")
          .trim() || "";
      return reply ? { ok: true, reply } : { ok: false, error: "Respon AI kosong." };
    }

    if (provider.provider === "anthropic") {
      const messages = [
        ...history.map((m) => ({ role: m.role, content: m.text })),
        { role: "user", content: question },
      ];
      const res = await fetch(`${provider.baseUrl}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": provider.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: provider.model,
          max_tokens: 1024,
          system: systemInstruction,
          messages,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        return { ok: false, error: json?.error?.message || "Claude sedang sibuk. Coba lagi." };
      }
      const reply =
        json?.content
          ?.filter((b: any) => b?.type === "text")
          .map((b: any) => b.text || "")
          .join("")
          .trim() || "";
      return reply ? { ok: true, reply } : { ok: false, error: "Respon AI kosong." };
    }

    // OpenAI-compatible: OpenRouter, OpenAI, Groq, DeepSeek, Custom Base URL
    const messages = [
      { role: "system", content: systemInstruction },
      ...history.map((m) => ({ role: m.role, content: m.text })),
      { role: "user", content: question },
    ];
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${provider.apiKey}`,
    };
    if (provider.provider === "openrouter") {
      headers["HTTP-Referer"] = "https://learn.xindelabs.web.id";
      headers["X-Title"] = "XindeLabs AI Learning Platform";
    }
    const res = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: provider.model,
        messages,
        temperature: 0.6,
        max_tokens: 1024,
      }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        error: json?.error?.message || `Provider ${provider.provider} sedang sibuk. Coba lagi.`,
      };
    }
    const reply = String(json?.choices?.[0]?.message?.content || "").trim();
    return reply ? { ok: true, reply } : { ok: false, error: "Respon AI kosong." };
  } catch {
    return { ok: false, error: "Gagal terhubung ke provider AI. Coba lagi." };
  }
}
