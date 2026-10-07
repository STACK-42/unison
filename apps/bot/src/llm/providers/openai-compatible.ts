import type { Completion, CompletionRequest, Provider, ProviderName } from "../types.ts";

// Gemini and Groq both expose an OpenAI-style /chat/completions endpoint, so one client covers both.
export const BASE_URL = {
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
  groq: "https://api.groq.com/openai/v1",
} as const;

interface ChatCompletionResponse {
  choices?: { message?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

export function openAICompatibleProvider(opts: {
  name: Extract<ProviderName, keyof typeof BASE_URL>;
  model: string;
  apiKey: string;
  timeoutMs?: number;
}): Provider {
  const { name, model, apiKey, timeoutMs = 60_000 } = opts;
  return {
    name,
    model,
    async complete(req: CompletionRequest): Promise<Completion> {
      const body: Record<string, unknown> = {
        model,
        max_tokens: req.maxTokens ?? 2048,
        messages: [{ role: "system", content: req.system }, ...req.messages],
      };
      if (req.jsonSchema) {
        body.response_format = {
          type: "json_schema",
          json_schema: { name: "output", schema: req.jsonSchema, strict: true },
        };
      }
      const res = await fetch(`${BASE_URL[name]}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        throw new Error(`${name} HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      }
      const data = (await res.json()) as ChatCompletionResponse;
      const text = data.choices?.[0]?.message?.content;
      if (!text) throw new Error(`${name} returned an empty reply.`);
      return {
        text,
        provider: name,
        model,
        usage: {
          inputTokens: data.usage?.prompt_tokens ?? 0,
          outputTokens: data.usage?.completion_tokens ?? 0,
        },
      };
    },
  };
}
