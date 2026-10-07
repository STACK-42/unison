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
