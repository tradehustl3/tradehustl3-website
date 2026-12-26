import { requestIdHeaders } from "../api-contract";
import { recordModelCall } from "./model-ledger";
import { strictJsonSchema, type ModelSchema } from "./model-schema";
import type { TokenUsage } from "./model-prices";

/**
 * The one place the Resume Builder talks to an AI provider. Callers describe the
 * task; this file knows each provider's request shape, limits and stop reasons.
 *
 * Privacy: provider bodies, prompts and output are never logged. Failures carry
 * a stage, a provider and an HTTP status only.
 */
export const AI_PROVIDERS = ["gemini", "anthropic", "openai"] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];

export type AiTask = "resume_generate" | "resume_import" | "resume_review" | "cover_letter" | "cover_letter_review";

export type AiRouterEnv = {
  DB?: D1Database;
  RESUME_AI_PROVIDER?: string;
  /**
   * Comma-separated providers to try, in order, when the primary cannot deliver.
   * Unset keeps the long-standing behaviour: Gemini falls back to Claude, and
   * Claude has no fallback. OpenAI only ever receives customer data when it is
   * named here or in RESUME_AI_PROVIDER.
   */
  RESUME_AI_FALLBACKS?: string;
  RESUME_AI_BRIDGE_URL?: string;
  RESUME_AI_BRIDGE_SECRET?: string;
  GEMINI_MODEL?: string;
  ANTHROPIC_API_KEY?: string;
  CLAUDE_MODEL?: string;
  OPENAI_API_KEY?: string;
  OPENAI_MODEL?: string;
};

export type AiRouterDependencies = {
  geminiFetch?: typeof fetch;
  anthropicFetch?: typeof fetch;
  openaiFetch?: typeof fetch;
  requestId?: string;
};

const DEFAULT_MODELS: Record<AiProvider, string> = {
  gemini: "gemini-3.8-flash",
  anthropic: "claude-sonnet-5",
  openai: "gpt-6.2-sol",
};

type TaskLimits = {
  /** Visible output for Gemini, whose bridge caps output at 8,000. */
  geminiOutputTokens: number;
  /**
   * Claude and OpenAI count thinking against the output cap. A cap sized for the
   * visible answer alone cuts the answer off, so these leave room for both.
   */
  reasoningOutputTokens: number;
  /** OpenAI advises reserving at least 25,000 tokens for reasoning and the answer. */
  openaiOutputTokens?: number;
  effort: "low" | "medium";
  temperature: number;
  timeoutMs: number;
};

export const TASK_LIMITS: Record<AiTask, TaskLimits> = {
  resume_generate: { geminiOutputTokens: 8_000, reasoningOutputTokens: 16_000, openaiOutputTokens: 25_000, effort: "medium", temperature: 0.2, timeoutMs: 90_000 },
  resume_import: { geminiOutputTokens: 3_200, reasoningOutputTokens: 10_000, effort: "low", temperature: 0, timeoutMs: 45_000 },
  resume_review: { geminiOutputTokens: 3_000, reasoningOutputTokens: 8_000, effort: "medium", temperature: 0, timeoutMs: 60_000 },
  cover_letter: { geminiOutputTokens: 1_800, reasoningOutputTokens: 6_000, effort: "low", temperature: 0.2, timeoutMs: 45_000 },
  cover_letter_review: { geminiOutputTokens: 2_000, reasoningOutputTokens: 6_000, effort: "low", temperature: 0, timeoutMs: 45_000 },
};

export type ModelFailureStage = "configuration" | "transport" | "http" | "provider_json"
  | "provider_envelope" | "truncated" | "provider_stop" | "empty_output";

export class ModelCallError extends Error {
  constructor(readonly stage: ModelFailureStage, readonly provider: AiProvider, readonly status?: number) {
    super(`${provider}_${stage}`);
    this.name = "ModelCallError";
  }
}

export type ModelRequest = {
  task: AiTask;
  system: string;
  user: string;
  schema: ModelSchema;
  schemaName: string;
  promptVersion: string;
  /** Joins every call made for one document to its resume_generations row. */
  traceId: string;
  /** Summarises a good answer for the ledger as counts. Must never return customer or model text. */
  ledgerDetail?: (text: string) => string | null;
  /** 0 for the first call in a trace. Also varies the Gemini seed. */
  attempt?: number;
};

export type ModelReply = TokenUsage & { text: string; provider: AiProvider; model: string; latencyMs: number };

function providerName(value: string | undefined): AiProvider | null {
  const name = value?.trim().toLowerCase();
  if (name === "claude") return "anthropic";
  return AI_PROVIDERS.find((provider) => provider === name) ?? null;
}

export function providerConfigured(env: AiRouterEnv, provider: AiProvider): boolean {
  if (provider === "gemini") return Boolean(env.RESUME_AI_BRIDGE_URL?.trim() && env.RESUME_AI_BRIDGE_SECRET?.trim());
  return Boolean((provider === "anthropic" ? env.ANTHROPIC_API_KEY : env.OPENAI_API_KEY)?.trim());
}

export function primaryProvider(env: AiRouterEnv): AiProvider {
  return providerName(env.RESUME_AI_PROVIDER) ?? (providerConfigured(env, "gemini") ? "gemini" : "anthropic");
}

/** The primary, then each configured fallback once. */
export function providerPlan(env: AiRouterEnv): AiProvider[] {
  const primary = primaryProvider(env);
  const fallbacks = env.RESUME_AI_FALLBACKS === undefined
    ? (primary === "gemini" ? ["anthropic" as const] : [])
    : env.RESUME_AI_FALLBACKS.split(",").map(providerName).filter((name): name is AiProvider => name !== null);
  return [primary, ...Array.from(new Set(fallbacks)).filter((name) => name !== primary && providerConfigured(env, name))];
}

export function providerModel(env: AiRouterEnv, provider: AiProvider): string {
  const configured = provider === "gemini" ? env.GEMINI_MODEL : provider === "anthropic" ? env.CLAUDE_MODEL : env.OPENAI_MODEL;
  return configured?.trim() || DEFAULT_MODELS[provider];
}

/** True when the provider never answered, so its output was not judged. */
export function isUnavailable(stage: string): boolean {
  return stage === "transport" || stage === "http" || stage === "configuration";
}

// ---------------------------------------------------------------- adapters

type ProviderCall = { url: string; headers: Record<string, string>; body: unknown };
type ProviderReply = TokenUsage & { text: string };
type Adapter = {
  build(env: AiRouterEnv, request: ModelRequest, requestId?: string): ProviderCall;
  read(payload: Record<string, unknown>): ProviderReply;
};

type Json = Record<string, unknown>;
const record = (value: unknown): Json => value && typeof value === "object" && !Array.isArray(value) ? value as Json : {};
const count = (value: unknown): number => typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;

/** Billed tokens in a provider's reply. Thinking counts as output; cached input is part of the input total. */
export function replyUsage(provider: AiProvider, payload: Json): TokenUsage {
  if (provider === "gemini") {
    const usage = record(payload.usageMetadata);
    return {
      inputTokens: count(usage.promptTokenCount),
      cachedInputTokens: count(usage.cachedContentTokenCount),
      outputTokens: count(usage.candidatesTokenCount) + count(usage.thoughtsTokenCount),
    };
  }
  const usage = record(payload.usage);
  if (provider === "openai") {
    return {
      inputTokens: count(usage.input_tokens),
      cachedInputTokens: count(record(usage.input_tokens_details).cached_tokens),
      outputTokens: count(usage.output_tokens),
    };
  }
  const cached = count(usage.cache_read_input_tokens);
  return {
    inputTokens: count(usage.input_tokens) + cached + count(usage.cache_creation_input_tokens),
    cachedInputTokens: cached,
    outputTokens: count(usage.output_tokens),
  };
}

/** Parts are fragments of one JSON document: a separator could corrupt a string that spans two of them. */
function joinText(parts: unknown, provider: AiProvider, include: (part: Json) => boolean): string {
  if (!Array.isArray(parts) || parts.some((part) => !part || typeof part !== "object" || Array.isArray(part))) {
    throw new ModelCallError("provider_envelope", provider);
  }
  const text = (parts as Json[]).filter(include).map((part) => {
    if (typeof part.text !== "string") throw new ModelCallError("provider_envelope", provider);
    return part.text;
  }).join("");
  if (!text.trim()) throw new ModelCallError("empty_output", provider);
  return text;
}

// The first seed keeps normal builds stable; a retry uses another so an empty draft is not simply reproduced.
const GEMINI_SEEDS = [17, 29, 43];

const gemini: Adapter = {
  build(env, request, requestId) {
    const limits = TASK_LIMITS[request.task];
    return {
      url: `${env.RESUME_AI_BRIDGE_URL!.trim().replace(/\/$/, "")}/generate`,
      headers: { Authorization: `Bearer ${env.RESUME_AI_BRIDGE_SECRET!.trim()}`, ...requestIdHeaders(requestId) },
      body: {
        model: providerModel(env, "gemini"),
        systemInstruction: { parts: [{ text: request.system }] },
        contents: [{ role: "user", parts: [{ text: request.user }] }],
        generationConfig: {
          candidateCount: 1,
          maxOutputTokens: limits.geminiOutputTokens,
          temperature: limits.temperature,
          seed: GEMINI_SEEDS[Math.min(request.attempt ?? 0, GEMINI_SEEDS.length - 1)],
          responseMimeType: "application/json",
          responseSchema: request.schema,
          thinkingConfig: { thinkingLevel: "LOW", includeThoughts: false },
        },
      },
    };
  },
  read(payload) {
    const candidate = Array.isArray(payload.candidates) ? payload.candidates[0] as Json | undefined : undefined;
    if (!candidate) throw new ModelCallError("provider_envelope", "gemini");
    if (candidate.finishReason === "MAX_TOKENS") throw new ModelCallError("truncated", "gemini");
    if (candidate.finishReason && candidate.finishReason !== "STOP") throw new ModelCallError("provider_stop", "gemini");
    return {
      text: joinText(record(candidate.content).parts, "gemini", (part) => part.thought !== true),
      ...replyUsage("gemini", payload),
    };
  },
};

const anthropic: Adapter = {
  build(env, request) {
    const limits = TASK_LIMITS[request.task];
    return {
      url: "https://api.anthropic.com/v1/messages",
      headers: { "x-api-key": env.ANTHROPIC_API_KEY!.trim(), "anthropic-version": "2023-06-01" },
      body: {
        model: providerModel(env, "anthropic"),
        max_tokens: limits.reasoningOutputTokens,
        system: request.system,
        messages: [{ role: "user", content: request.user }],
        output_config: {
          effort: limits.effort,
          format: { type: "json_schema", schema: strictJsonSchema(request.schema) },
        },
      },
    };
  },
  read(payload) {
    if (payload.stop_reason === "max_tokens") throw new ModelCallError("truncated", "anthropic");
    // Includes `refusal` and `schema_enforcement_failed`: both are HTTP 200 with unusable content.
    if (payload.stop_reason && payload.stop_reason !== "end_turn" && payload.stop_reason !== "stop_sequence") {
      throw new ModelCallError("provider_stop", "anthropic");
    }
    return {
      text: joinText(payload.content, "anthropic", (part) => part.type === "text"),
      ...replyUsage("anthropic", payload),
    };
  },
};

const openai: Adapter = {
  build(env, request) {
    const limits = TASK_LIMITS[request.task];
    return {
      url: "https://api.openai.com/v1/responses",
      headers: { Authorization: `Bearer ${env.OPENAI_API_KEY!.trim()}` },
      body: {
        model: providerModel(env, "openai"),
        instructions: request.system,
        input: request.user,
        max_output_tokens: limits.openaiOutputTokens ?? limits.reasoningOutputTokens,
        reasoning: { effort: limits.effort },
        text: { format: { type: "json_schema", name: request.schemaName, strict: true, schema: strictJsonSchema(request.schema) } },
        // Customer data is not kept as a retrievable response.
        store: false,
      },
    };
  },
  read(payload) {
    if (payload.status === "incomplete") {
      throw new ModelCallError(record(payload.incomplete_details).reason === "max_output_tokens" ? "truncated" : "provider_stop", "openai");
    }
    if (payload.status && payload.status !== "completed") throw new ModelCallError("provider_stop", "openai");
    if (!Array.isArray(payload.output)) throw new ModelCallError("provider_envelope", "openai");
    const parts = payload.output.filter((item) => record(item).type === "message").flatMap((item) => {
      const content = record(item).content;
      return Array.isArray(content) ? content : [];
    });
    if (parts.some((part) => record(part).type === "refusal")) throw new ModelCallError("provider_stop", "openai");
    return {
      text: joinText(parts, "openai", (part) => part.type === "output_text"),
      ...replyUsage("openai", payload),
    };
  },
};

const ADAPTERS: Record<AiProvider, Adapter> = { gemini, anthropic, openai };

async function send(fetchImpl: typeof fetch, provider: AiProvider, call: ProviderCall, timeoutMs: number): Promise<Json> {
  let response: Response;
  try {
    response = await fetchImpl(call.url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...call.headers },
      body: JSON.stringify(call.body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    throw new ModelCallError("transport", provider);
  }
  if (!response.ok) throw new ModelCallError("http", provider, response.status);
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ModelCallError("provider_json", provider);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new ModelCallError("provider_envelope", provider);
  return payload as Json;
}

/** One call to one provider. Retries and fallbacks belong to the caller, which knows what a bad answer means. */
export async function callModel(
  env: AiRouterEnv,
  dependencies: AiRouterDependencies,
  provider: AiProvider,
  request: ModelRequest,
): Promise<ModelReply> {
  const model = providerModel(env, provider);
  const startedAt = Date.now();
  const log = (outcome: string, usage: TokenUsage | null, status?: number, detail?: string | null) => recordModelCall(env.DB, {
    traceId: request.traceId, task: request.task, provider, model, promptVersion: request.promptVersion,
    attempt: request.attempt ?? 0, outcome, status, detail, usage, latencyMs: Date.now() - startedAt,
  });
  try {
    if (!providerConfigured(env, provider)) throw new ModelCallError("configuration", provider);
    const fetchImpl = (provider === "gemini" ? dependencies.geminiFetch
      : provider === "anthropic" ? dependencies.anthropicFetch : dependencies.openaiFetch) ?? fetch;
    const adapter = ADAPTERS[provider];
    const payload = await send(fetchImpl, provider, adapter.build(env, request, dependencies.requestId), TASK_LIMITS[request.task].timeoutMs);
    const reply = adapter.read(payload);
    await log("ok", reply, undefined, request.ledgerDetail?.(reply.text));
    return { ...reply, provider, model, latencyMs: Date.now() - startedAt };
  } catch (error) {
    await log(error instanceof ModelCallError ? error.stage : "error", null, error instanceof ModelCallError ? error.status : undefined);
    throw error;
  }
}
