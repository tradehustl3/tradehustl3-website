import type { Ga4DeliveryResult } from "./ga4-measurement-protocol";

export type Ga4PurchaseProduct = "resume_builder" | "ebook";
export type Ga4PurchaseStatus = "claimed" | "no_ga_identity" | "not_configured" | Ga4DeliveryResult;

/**
 * One row per paid order, so a sale missing from GA4 has a recorded reason.
 * "claimed" with no later result means the send started and its answer was lost.
 * Returns false only when this order already has a row (a Stripe replay). If the
 * table is missing it returns true, leaving the webhook's own paid_at guard in charge.
 */
export async function claimGa4Purchase(
  db: D1Database, orderRef: string, product: Ga4PurchaseProduct, status: Ga4PurchaseStatus,
): Promise<boolean> {
  try {
    const now = new Date().toISOString();
    const row = await db.prepare(
      `INSERT INTO ga4_purchase_deliveries (order_ref, product, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?) ON CONFLICT(order_ref) DO NOTHING`,
    ).bind(orderRef, product, status, now, now).run();
    return (row.meta?.changes ?? 0) === 1;
  } catch {
    console.warn("GA4 purchase ledger unavailable");
    return true;
  }
}

export async function settleGa4Purchase(
  db: D1Database, orderRef: string, status: Ga4DeliveryResult, httpStatus: number | null,
): Promise<void> {
  try {
    await db.prepare(
      `UPDATE ga4_purchase_deliveries SET status = ?, http_status = ?, updated_at = ?
       WHERE order_ref = ? AND status = 'claimed'`,
    ).bind(status, httpStatus, new Date().toISOString(), orderRef).run();
  } catch {
    console.warn("GA4 purchase ledger unavailable");
  }
}
