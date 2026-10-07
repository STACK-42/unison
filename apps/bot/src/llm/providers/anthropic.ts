import Anthropic from "@anthropic-ai/sdk";
import type { Completion, CompletionRequest, Provider } from "../types.ts";

export function anthropicProvider(opts: { model: string; apiKey: string }): Provider {
  const client = new Anthropic({ apiKey: opts.apiKey });
  const { model } = opts;
  return {
    name: "anthropic",
    model,
    async complete(req: CompletionRequest): Promise<Completion> {
      const msg = await client.messages.create({
        model,
        max_tokens: req.maxTokens ?? 2048,
        system: req.system,
        messages: req.messages,
        ...(req.jsonSchema && {
          output_config: { format: { type: "json_schema", schema: req.jsonSchema } },
        }),
      });
      const text = msg.content
        .flatMap((block) => (block.type === "text" ? [block.text] : []))
        .join("");
      if (!text) throw new Error(`anthropic returned an empty reply (stop_reason: ${msg.stop_reason}).`);
      return {
        text,
        provider: "anthropic",
        model,
        usage: { inputTokens: msg.usage.input_tokens, outputTokens: msg.usage.output_tokens },
      };
    },
  };
}
