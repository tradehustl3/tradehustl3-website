import type { AiProvider } from "./model-router";

/**
 * Published list prices in USD per million tokens, checked 2026-12-25:
 * platform.claude.com pricing, developers.openai.com pricing, Gemini API pricing.
 * Used for cost reporting only, never for billing. An unknown model reports no
 * cost instead of a guessed one.
 */
type Price = { input: number; output: number; cachedInput?: number; from?: string };

const PRICES: Record<AiProvider, Record<string, Price[]>> = {
  gemini: {
    "gemini-3.8-flash": [{ input: 0.75, output: 3.75 }, { input: 1.5, output: 7.5, from: "2027-01-01" }],
  },
  anthropic: {
    "claude-sonnet-5": [{ input: 2, output: 10 }],
    "claude-sonnet-5-6": [{ input: 2, output: 10, cachedInput: 0.1 }],
    "claude-opus-5-6": [{ input: 4, output: 20, cachedInput: 0.2 }],
    "claude-haiku-5-5": [{ input: 0.1, output: 0.5 }],
  },
  openai: {
    "gpt-6.2-sol": [{ input: 2, output: 10 }],
    "gpt-6.1-terra": [{ input: 1, output: 5 }],
    "gpt-6-luna": [{ input: 0.1, output: 0.5 }],
    "gpt-6.3-astra": [{ input: 8, output: 40 }],
  },
};

export type TokenUsage = { inputTokens: number; cachedInputTokens: number; outputTokens: number };

/** Cost in millionths of a dollar. `inputTokens` includes any cached tokens. Null when the price is unknown. */
export function costMicroUsd(provider: AiProvider, model: string, usage: TokenUsage, at = new Date()): number | null {
  const day = at.toISOString().slice(0, 10);
  const price = PRICES[provider][model]?.filter((entry) => !entry.from || entry.from <= day).at(-1);
  if (!price) return null;
  const cached = Math.min(usage.cachedInputTokens, usage.inputTokens);
  return Math.round(
    (usage.inputTokens - cached) * price.input
    + cached * (price.cachedInput ?? price.input)
    + usage.outputTokens * price.output,
  );
}
