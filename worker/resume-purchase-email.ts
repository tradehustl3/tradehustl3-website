/**
 * "Your resume is ready" email, sent once per paid Resume Builder order.
 *
 * Stripe receipts are off for the $9.99 unlock, so this is the buyer's only
 * purchase confirmation. It is sent through the same Zoho transactional path
 * (agent "RESUME", resume@tradehustl3.com) as the sign-in code, and carries
 * no files and no resume content: only a link back to the signed-in workspace.
 *
 * Delivery is at most once per order. The verified Stripe webhook claims the
 * `resume_purchase_email:<orderId>` row in `lead_delivery_jobs` before it
 * sends; a failed first send leaves that row for the cron retry sweep, which
 * re-checks that the order is still paid before sending.
 */

import { claimDeliveryJob, completeDeliveryJob, noteDeliveryJobFailure, type DeliveryJob } from "./delivery-queue";
import { resumeSenderEmail } from "./sender-addresses";
import { sendTransactional, type MailEnv } from "./transactional-email";

const SITE_URL = "https://tradehustl3.com";
export const RESUME_PURCHASE_EMAIL_KIND = "resume_purchase_email" as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ResumePurchaseDetails = {
  orderId: string;
  resumeId: string;
  amountCents: number;
  /** AI corrections included after the first preview. */
  correctionsIncluded: number;
  /** Days after payment that corrections stay open. */
  correctionDays: number;
};

type PurchaseEmailEnv = MailEnv & { DB?: D1Database; BREVO_RESUME_SENDER_EMAIL?: string };

/** The signed-in workspace for one resume. Signed-out visitors return here after the email code. */
export function resumeWorkspaceUrl(resumeId: string): string {
  return `${SITE_URL}/resume-builder/review?resume_id=${encodeURIComponent(resumeId)}`;
}

/** Short, non-secret order reference the buyer can quote to support. */
export function orderReference(orderId: string): string {
  return orderId.replace(/[^a-z0-9]/gi, "").slice(0, 8).toUpperCase();
}

function dollars(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function resumePurchaseEmail(details: ResumePurchaseDetails) {
  const link = resumeWorkspaceUrl(details.resumeId);
  const reference = orderReference(details.orderId);
  const amount = dollars(details.amountCents);
  const corrections = details.correctionsIncluded === 1 ? "1 correction" : `${details.correctionsIncluded} shared corrections`;
  const refundUrl = `${SITE_URL}/resume-builder/refund-policy`;
  const subject = "Your TRADE HUSTL3 resume is ready";
  const htmlContent = `
      <div style="background:#071a2b;padding:32px;font-family:Arial,sans-serif;color:#f4f0e7">
        <div style="max-width:620px;margin:auto">
          <p style="color:#d6a52a;font-weight:700;letter-spacing:2px">TRADE HUSTL3 RESUME BUILDER</p>
          <h1 style="margin:16px 0;color:#ffffff">Your resume is unlocked.</h1>
          <p style="font-size:16px;line-height:1.6;color:#c5ced5">Thanks for your purchase. Your ${amount} payment is confirmed, and your resume is ready in your workspace. Your matching cover letter is included and will appear there too, usually within about 10 minutes.</p>
          <p style="font-size:16px;line-height:1.6;color:#c5ced5">Open your workspace to download clean PDF and Word (DOCX) files. Check names, dates, certifications and contact details before you send it to an employer.</p>
          <p style="margin:28px 0"><a href="${link}" style="display:inline-block;background:#d71920;color:#ffffff;padding:16px 22px;text-decoration:none;font-weight:700">OPEN MY RESUME</a></p>
          <p style="font-size:14px;line-height:1.6;color:#c5ced5">You will sign in with this email address. We send a 6-digit code; no password needed.</p>
          <p style="font-size:14px;line-height:1.6;color:#c5ced5">Your package includes ${corrections}, open for ${details.correctionDays} days after payment.</p>
          <table role="presentation" style="margin:24px 0;border-collapse:collapse;font-size:14px;color:#c5ced5">
            <tr><td style="padding:4px 16px 4px 0;color:#9cabb5">Order reference</td><td style="padding:4px 0;color:#ffffff;font-family:'Courier New',monospace">${reference}</td></tr>
            <tr><td style="padding:4px 16px 4px 0;color:#9cabb5">Amount paid</td><td style="padding:4px 0;color:#ffffff">${amount} USD, one time, no subscription</td></tr>
          </table>
          <p style="font-size:13px;line-height:1.6;color:#9cabb5">Questions? Reply to this email or write to <a href="mailto:support@tradehustl3.com" style="color:#d6a52a">support@tradehustl3.com</a>. <a href="${refundUrl}" style="color:#d6a52a">Refund policy</a>.</p>
          <p style="font-size:12px;line-height:1.6;color:#7f8f9a">TRADE HUSTL3 LLC</p>
        </div>
      </div>`;
  // Plain-text part: HTML-only mail is a common spam-filter signal.
  const textContent = [
    "TRADE HUSTL3 Resume Builder",
    "",
    "Your resume is unlocked.",
    "",
    `Thanks for your purchase. Your ${amount} payment is confirmed, and your resume is ready in your workspace. Your matching cover letter is included and will appear there too, usually within about 10 minutes.`,
    "",
    "Open your workspace to download clean PDF and Word (DOCX) files. Check names, dates, certifications and contact details before you send it to an employer.",
    "",
    `Open my resume: ${link}`,
    "",
    "You will sign in with this email address. We send a 6-digit code; no password needed.",
    "",
    `Your package includes ${corrections}, open for ${details.correctionDays} days after payment.`,
    "",
    `Order reference: ${reference}`,
    `Amount paid: ${amount} USD, one time, no subscription`,
    "",
    "Questions? Reply to this email or write to support@tradehustl3.com.",
    `Refund policy: ${refundUrl}`,
    "",
    "TRADE HUSTL3 LLC",
  ].join("\n");
  return { subject, htmlContent, textContent };
}

export async function sendResumePurchaseEmail(env: PurchaseEmailEnv, email: string, details: ResumePurchaseDetails): Promise<void> {
  if (!UUID.test(details.resumeId) || !details.orderId) throw new Error("Purchase email details are invalid.");
  const sender = resumeSenderEmail(env);
  const response = await sendTransactional(env, {
    sender: { name: "TRADE HUSTL3", email: sender },
    to: [{ email }],
    replyTo: { name: "TRADE HUSTL3 Support", email: "support@tradehustl3.com" },
    ...resumePurchaseEmail(details),
  }, "RESUME");
  if (!response.ok) {
    // Status only: vendor error bodies can echo the recipient.
    throw new Error(`Purchase email delivery failed (${response.status}).`);
  }
}

function jobId(orderId: string): string {
  return `${RESUME_PURCHASE_EMAIL_KIND}:${orderId}`;
}

/**
 * Called once the verified webhook has recorded the first paid confirmation.
 * Claims the order's email, sends it, and deletes the claim on success. Never
 * throws: payment fulfilment must not depend on email.
 */
export async function deliverResumePurchaseEmail(
  env: PurchaseEmailEnv,
  email: string,
  details: ResumePurchaseDetails,
): Promise<"sent" | "already_claimed" | "queued_for_retry" | "failed"> {
  const id = jobId(details.orderId);
  const claim = await claimDeliveryJob(env.DB, {
    jobId: id,
    email,
    kind: RESUME_PURCHASE_EMAIL_KIND,
    payload: { ...details },
  });
  if (claim === "exists") return "already_claimed";
  try {
    await sendResumePurchaseEmail(env, email, details);
    if (claim === "claimed") await completeDeliveryJob(env.DB, id);
    return "sent";
  } catch (error) {
    console.error("Resume Builder purchase email failed", claim === "claimed" ? "queued_for_retry" : "not_queued");
    if (claim === "claimed") {
      await noteDeliveryJobFailure(env.DB, id, error);
      return "queued_for_retry";
    }
    return "failed";
  }
}

function numberField(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

/**
 * Cron retry for a queued purchase email. A refunded or unknown order is
 * dropped without sending (the job is deleted as handled).
 */
export async function performQueuedResumePurchaseEmail(env: PurchaseEmailEnv, job: DeliveryJob): Promise<void> {
  const payload = JSON.parse(job.payload_json || "{}") as Record<string, unknown>;
  const orderId = typeof payload.orderId === "string" ? payload.orderId : "";
  const resumeId = typeof payload.resumeId === "string" ? payload.resumeId : "";
  const amountCents = numberField(payload.amountCents);
  const correctionsIncluded = numberField(payload.correctionsIncluded);
  const correctionDays = numberField(payload.correctionDays);
  if (!orderId || !resumeId || amountCents === null || correctionsIncluded === null || correctionDays === null) {
    throw new Error("Queued purchase email payload is incomplete.");
  }
  if (!env.DB) throw new Error("Order store unavailable.");
  const order = await env.DB.prepare("SELECT status, email, resume_id FROM resume_orders WHERE order_id = ?")
    .bind(orderId).first<{ status: string; email: string; resume_id: string }>();
  if (!order || order.status !== "paid" || order.resume_id !== resumeId || order.email !== job.email) return;
  await sendResumePurchaseEmail(env, job.email, { orderId, resumeId, amountCents, correctionsIncluded, correctionDays });
}
