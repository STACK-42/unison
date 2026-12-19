import type { Step } from "./trace.ts";

export type ProviderName = "anthropic" | "gemini" | "groq" | "fake";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CompletionRequest {
  system: string;
  messages: ChatMessage[];
  /** When set, the provider must return JSON matching this JSON Schema. */
  jsonSchema?: Record<string, unknown>;
  maxTokens?: number;
  /** Which engine step is calling, for traces and per-step model choice. */
  step?: Step;
}

export interface Completion {
  text: string;
  provider: ProviderName;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
}

export interface Provider {
  readonly name: ProviderName;
  readonly model: string;
  complete(req: CompletionRequest): Promise<Completion>;
}
