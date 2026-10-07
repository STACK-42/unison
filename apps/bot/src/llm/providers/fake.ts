import type { Completion, CompletionRequest, Provider } from "../types.ts";

type Schema = Record<string, unknown>;

/** Zero-cost provider. Pass `reply` to script answers; otherwise it echoes, or fills the JSON schema with placeholders. */
export function fakeProvider(reply?: (req: CompletionRequest) => string): Provider {
  return {
    name: "fake",
    model: "fake-scripted",
    async complete(req: CompletionRequest): Promise<Completion> {
      const lastUser = [...req.messages].reverse().find((m) => m.role === "user")?.content ?? "";
      const text = reply
        ? reply(req)
        : req.jsonSchema
          ? JSON.stringify(sampleFromSchema(req.jsonSchema))
          : `[fake reply to: ${lastUser.slice(0, 80)}]`;
      return { text, provider: "fake", model: "fake-scripted", usage: { inputTokens: 0, outputTokens: 0 } };
    },
  };
}

export function sampleFromSchema(schema: Schema): unknown {
  if (Array.isArray(schema.enum)) return schema.enum[0];
  if ("const" in schema) return schema.const;
  const variants = (schema.anyOf ?? schema.oneOf) as Schema[] | undefined;
  if (variants?.length) return sampleFromSchema(variants[0]);
  const type = Array.isArray(schema.type) ? schema.type[0] : schema.type;
  switch (type) {
    case "object": {
      const props = (schema.properties ?? {}) as Record<string, Schema>;
      return Object.fromEntries(Object.entries(props).map(([k, v]) => [k, sampleFromSchema(v)]));
    }
    case "array": {
      const n = typeof schema.minItems === "number" ? schema.minItems : 1;
      return Array.from({ length: n }, () => sampleFromSchema((schema.items ?? {}) as Schema));
    }
    case "string": {
      const min = typeof schema.minLength === "number" ? schema.minLength : 0;
      return "fake".padEnd(min, "!");
    }
    case "integer":
    case "number":
      return typeof schema.minimum === "number" ? schema.minimum : 0;
    case "boolean":
      return false;
    default:
      return null;
  }
}
