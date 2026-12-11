import {
  handleResumeBuilderRoute as handleCoreResumeBuilderRoute,
  runResumeBuilderRetention,
  runReviewRequestEmails,
  type ResumeBuilderEnv,
  type ResumeBuilderDependencies,
} from "./resume-builder";
import { json } from "./resume-builder-base";
import { requestArea } from "./request-telemetry";
import { operationalEvent } from "./operations-monitoring";

export type { ResumeBuilderEnv };
export { runResumeBuilderRetention, runReviewRequestEmails };

function monitoredFailure(pathname: string, status: number): ReturnType<typeof operationalEvent> | null {
  if (pathname === "/api/resume-builder/auth/request" && status >= 500) {
    return operationalEvent("auth_email", "magic_link_request_failed", "error", { status });
  }

  if (pathname === "/api/resume-builder/stripe/webhook") {
    if (status >= 500) return operationalEvent("stripe", "resume_stripe_webhook_failed", "error", { status });
    if (status >= 400) return operationalEvent("stripe", "resume_stripe_webhook_rejected", "warning", { status });
  }

  if (/^\/api\/resume-builder\/resumes\/[^/]+\/generate$/.test(pathname) && status >= 500) {
    return operationalEvent("ai_generation", "resume_generation_request_failed", "error", { status });
  }

  if (/^\/api\/resume-builder\/resumes\/[^/]+\/(files\/(pdf|docx|preview)|bullets)$/.test(pathname) && status >= 500) {
    return operationalEvent("document_storage", "resume_document_request_failed", "error", { status });
  }

  return null;
}

export async function handleResumeBuilderRoute(
  request: Request,
  env: ResumeBuilderEnv,
  dependencies: ResumeBuilderDependencies = {},
): Promise<Response | null> {
  const pathname = new URL(request.url).pathname;
  try {
    const response = await handleCoreResumeBuilderRoute(request, env, dependencies);
    if (!response) return null;

    const event = monitoredFailure(pathname, response.status);
    if (event) {
      if (event.severity === "warning") console.warn(event);
      else console.error(event);
    }
    return response;
  } catch {
    // Outermost Resume Builder boundary (also covers cover-letter, customization
    // and smoke routes). Rethrowing here sent customers Cloudflare's raw error
    // page instead of JSON the builder UI can show. Stripe still receives a
    // 5xx, so webhook deliveries are retried exactly as before.
    const message = "Unhandled Resume Builder error";
    console.error(operationalEvent("document_storage", "resume_builder_unhandled_failure", "error", {
      route_group: requestArea(pathname),
      message,
    }));
    const status = 500;
    const event = monitoredFailure(pathname, status);
    if (event) console.error(event);
    return json({ ok: false, message: "Resume Builder is temporarily unavailable." }, status);
  }
}
