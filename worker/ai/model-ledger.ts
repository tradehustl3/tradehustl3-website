import { errorKind } from "../resume-safe-log";
import { costMicroUsd, type TokenUsage } from "./model-prices";
import type { AiProvider, AiTask } from "./model-router";

export type ModelCallRecord = {
  traceId: string;
  task: AiTask;
  provider: AiProvider;
  model: string;
  promptVersion: string;
  attempt: number;
  /** "ok", or the failure stage. */
  outcome: string;
  status?: number;
  /** Counts only, never customer or model text. */
  detail?: string | null;
  usage: TokenUsage | null;
  latencyMs: number;
};

export const MODEL_CALL_RETENTION_DAYS = 37;

/**
 * One row per model call, successful or not. It holds no customer, resume or
 * user identifier: trace_id equals a resume_generations.generation_id, which is
 * the only way back to a resume. Never fails the customer's request, so a Worker
 * that deploys before migration 0017 is applied keeps working.
 */
export async function recordModelCall(db: D1Database | undefined, call: ModelCallRecord): Promise<void> {
  if (!db) return;
  try {
    await db.prepare(
      `INSERT INTO ai_model_calls
       (call_id, trace_id, task, provider, model, prompt_version, attempt, outcome, http_status, detail,
        input_tokens, cached_input_tokens, output_tokens, cost_micro_usd, latency_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      crypto.randomUUID(), call.traceId, call.task, call.provider, call.model, call.promptVersion, call.attempt,
      call.outcome, call.status ?? null, call.detail ?? null, call.usage?.inputTokens ?? null, call.usage?.cachedInputTokens ?? null,
      call.usage?.outputTokens ?? null, call.usage ? costMicroUsd(call.provider, call.model, call.usage) : null, call.latencyMs,
    ).run();
  } catch (error) {
    console.warn("AI call ledger unavailable", errorKind(error));
  }
}

export async function pruneModelCalls(db: D1Database): Promise<void> {
  try {
    await db.prepare("DELETE FROM ai_model_calls WHERE created_at < datetime('now', '-' || ? || ' days')")
      .bind(MODEL_CALL_RETENTION_DAYS).run();
  } catch (error) {
    console.warn("AI call ledger prune skipped", errorKind(error));
  }
}
