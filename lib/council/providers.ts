/**
 * Council of Experts — provider registry and the single call surface used to
 * ask one expert (a provider + model + persona) to weigh in.
 *
 * All calls are plain fetch against the provider's public API using the user's
 * own key (BYOK). Nothing here touches the OpenClaw backend — the council is a
 * self-contained advisory layer.
 */

import type {
  CouncilKeyRecord,
  CouncilProviderDescriptor,
  CouncilProviderId
} from "@/lib/council/types";

export const COUNCIL_PROVIDERS: CouncilProviderDescriptor[] = [
  {
    id: "anthropic",
    label: "Anthropic (Claude)",
    requiresBaseUrl: false,
    defaultModels: ["claude-sonnet-4-5", "claude-opus-4-1", "claude-3-5-haiku-latest"],
    keyHint: "sk-ant-…",
    docsUrl: "https://console.anthropic.com/settings/keys"
  },
  {
    id: "openai",
    label: "OpenAI (GPT)",
    requiresBaseUrl: false,
    defaultModels: ["gpt-4o", "gpt-4o-mini", "o3-mini"],
    keyHint: "sk-…",
    docsUrl: "https://platform.openai.com/api-keys"
  },
  {
    id: "google",
    label: "Google (Gemini)",
    requiresBaseUrl: false,
    defaultModels: ["gemini-2.0-flash", "gemini-1.5-pro"],
    keyHint: "AIza…",
    docsUrl: "https://aistudio.google.com/app/apikey"
  },
  {
    id: "openai-compatible",
    label: "OpenAI-compatible (OpenRouter, Groq, local…)",
    requiresBaseUrl: true,
    defaultModels: ["openrouter/auto", "meta-llama/llama-3.3-70b-instruct"],
    keyHint: "provider key",
    docsUrl: "https://openrouter.ai/keys"
  }
];

export function getCouncilProvider(id: CouncilProviderId): CouncilProviderDescriptor | undefined {
  return COUNCIL_PROVIDERS.find((provider) => provider.id === id);
}

export function isCouncilProviderId(value: string): value is CouncilProviderId {
  return COUNCIL_PROVIDERS.some((provider) => provider.id === value);
}

const DEFAULT_MAX_TOKENS = 1200;

type CallArgs = {
  key: CouncilKeyRecord;
  model: string;
  system: string;
  prompt: string;
  temperature?: number;
  signal?: AbortSignal;
};

/** Ask a single model for its answer. Returns plain text or throws. */
export async function callExpertModel(args: CallArgs): Promise<string> {
  switch (args.key.provider) {
    case "anthropic":
      return callAnthropic(args);
    case "google":
      return callGoogle(args);
    case "openai":
    case "openai-compatible":
      return callOpenAiCompatible(args);
    default:
      throw new Error(`Unsupported provider: ${args.key.provider as string}`);
  }
}

async function readError(response: Response): Promise<string> {
  const text = await response.text().catch(() => "");
  const trimmed = text.trim();
  return `HTTP ${response.status}${trimmed ? ` — ${trimmed.slice(0, 400)}` : ""}`;
}

async function callAnthropic({ key, model, system, prompt, temperature, signal }: CallArgs): Promise<string> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key.key,
      "anthropic-version": "2023-06-01"
    },
    body: JSON.stringify({
      model,
      max_tokens: DEFAULT_MAX_TOKENS,
      temperature: temperature ?? 0.7,
      system,
      messages: [{ role: "user", content: prompt }]
    }),
    signal
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  const data = (await response.json()) as { content?: Array<{ type: string; text?: string }> };
  const text = (data.content ?? [])
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text)
    .join("\n")
    .trim();

  if (!text) {
    throw new Error("Empty response from Anthropic.");
  }

  return text;
}

async function callOpenAiCompatible({ key, model, system, prompt, temperature, signal }: CallArgs): Promise<string> {
  const baseUrl = (key.baseUrl?.trim() || "https://api.openai.com/v1").replace(/\/+$/, "");
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${key.key}`
    },
    body: JSON.stringify({
      model,
      temperature: temperature ?? 0.7,
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt }
      ]
    }),
    signal
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();

  if (!text) {
    throw new Error("Empty response from provider.");
  }

  return text;
}

async function callGoogle({ key, model, system, prompt, temperature, signal }: CallArgs): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(key.key)}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: temperature ?? 0.7, maxOutputTokens: DEFAULT_MAX_TOKENS }
    }),
    signal
  });

  if (!response.ok) {
    throw new Error(await readError(response));
  }

  const data = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new Error("Empty response from Gemini.");
  }

  return text;
}
