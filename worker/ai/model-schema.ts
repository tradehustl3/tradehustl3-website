/** The one schema notation the app writes. Each provider adapter converts it. */
export type ModelSchema = {
  readonly type: "OBJECT" | "ARRAY" | "STRING" | "BOOLEAN" | "INTEGER";
  readonly properties?: Readonly<Record<string, ModelSchema>>;
  readonly items?: ModelSchema;
  readonly required?: readonly string[];
  readonly enum?: readonly string[];
};

/**
 * Strict JSON Schema for Claude and OpenAI structured outputs. Both need
 * additionalProperties:false, and OpenAI strict mode needs every key required.
 * An optional string or list the customer never gave comes back empty, which the
 * app's own validation already treats as absent.
 */
export function strictJsonSchema(schema: ModelSchema): Record<string, unknown> {
  if (schema.type === "OBJECT") {
    const properties = schema.properties ?? {};
    return {
      type: "object",
      properties: Object.fromEntries(Object.entries(properties).map(([key, child]) => [key, strictJsonSchema(child)])),
      required: Object.keys(properties),
      additionalProperties: false,
    };
  }
  if (schema.type === "ARRAY") return { type: "array", items: strictJsonSchema(schema.items ?? { type: "STRING" }) };
  return { type: schema.type.toLowerCase(), ...(schema.enum ? { enum: [...schema.enum] } : {}) };
}
