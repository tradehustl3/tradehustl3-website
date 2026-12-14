export type RecoveryContext = { waitUntil(promise: Promise<unknown>): void };

type RecoveryPayload = {
  resumeId?: string | null;
  email?: string | null;
  emailEligible: boolean;
};

/** Worker bindings take precedence; process.env remains a fallback for older deployments. */
export type RecoveryConfig = {
  N8N_RESUME_RECOVERY_WEBHOOK_URL?: string;
  N8N_RESUME_RECOVERY_WEBHOOK_SECRET?: string;
};

const MIN_SECRET_LENGTH = 32;

function setting(config: RecoveryConfig | undefined, key: keyof RecoveryConfig): string {
  const fromEnv = config?.[key];
  const value = typeof fromEnv === "string" && fromEnv.trim()
    ? fromEnv
    : typeof process !== "undefined" ? process.env?.[key] : undefined;
  return typeof value === "string" ? value.trim() : "";
}

export type RecoveryDelivery = { resumeId: string; email: string };

/** Valid, sendable payload and settings, or null when nothing must be sent. */
function recoveryTarget(payload: RecoveryPayload, config: RecoveryConfig | undefined) {
  const resumeId = payload.resumeId?.trim();
  const email = payload.email?.trim();
  const url = setting(config, "N8N_RESUME_RECOVERY_WEBHOOK_URL");
  const secret = setting(config, "N8N_RESUME_RECOVERY_WEBHOOK_SECRET");
  if (!resumeId || !email || payload.emailEligible !== true || !url || secret.length < MIN_SECRET_LENGTH) return null;
  return { resumeId, email, url, secret };
}

export class RecoveryWebhookError extends Error {
  constructor(message: string, readonly status: number | null) {
    super(message);
    this.name = "RecoveryWebhookError";
  }
}

/**
 * One delivery attempt. Resolves when n8n accepted the call; throws
 * RecoveryWebhookError on a network failure, timeout or non-2xx answer
 * (a redirect counts as a rejection). Used directly by the retry queue.
 * Errors never carry the email, resume ID, URL, secret or response body.
 */
export async function deliverResumeRecovery(
  payload: RecoveryPayload,
  config?: RecoveryConfig,
  requestId?: string,
): Promise<"sent" | "not_configured"> {
  const target = recoveryTarget(payload, config);
  if (!target) return "not_configured";
  let response: Response;
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json", Authorization: `Bearer ${target.secret}` };
    if (requestId) headers["X-Request-Id"] = requestId;
    response = await fetch(target.url, {
      method: "POST",
      headers,
      body: JSON.stringify({ resumeId: target.resumeId, email: target.email, emailEligible: true }),
      signal: AbortSignal.timeout(5_000),
      // workerd rejects redirect "error"; "manual" keeps redirects unfollowed and a 3xx is not ok.
      redirect: "manual",
    });
  } catch {
    throw new RecoveryWebhookError("Resume recovery webhook delivery failed", null);
  }
  await response.body?.cancel();
  if (!response.ok) throw new RecoveryWebhookError(`Resume recovery webhook rejected with status ${response.status}`, response.status);
  return "sent";
}

/**
 * Best-effort notification: never join delivery to the customer response.
 * The n8n webhook sends customer email, so it is only called with its bearer
 * secret. Without a 32+ character secret nothing is sent (fail closed).
 * A failed attempt is handed to `onFailure` (the durable retry queue) so a
 * temporary n8n outage or credential problem no longer loses the reminder.
 */
export function notifyResumeRecovery(
  payload: RecoveryPayload,
  context?: RecoveryContext,
  config?: RecoveryConfig,
  onFailure?: (delivery: RecoveryDelivery, error: RecoveryWebhookError) => Promise<unknown>,
  requestId?: string,
): void {
  try {
    const target = recoveryTarget(payload, config);
    if (!target) return;

    const delivery = (async () => {
      try {
        await deliverResumeRecovery(payload, config, requestId);
      } catch (error) {
        const failure = error instanceof RecoveryWebhookError ? error : new RecoveryWebhookError("Resume recovery webhook delivery failed", null);
        // Never log the email, resume ID, webhook URL, secret, or provider response body.
        if (failure.status !== null) console.warn("Resume recovery webhook rejected", failure.status);
        else console.warn("Resume recovery webhook delivery failed");
        if (onFailure) {
          try {
            await onFailure({ resumeId: target.resumeId, email: target.email }, failure);
          } catch {
            console.warn("Resume recovery retry could not be queued");
          }
        }
      }
    })();
    // Workers otherwise may cancel outbound work once the response is returned.
    if (context) context.waitUntil(delivery);
    else void delivery;
  } catch {
    console.warn("Resume recovery webhook scheduling failed");
  }
}
