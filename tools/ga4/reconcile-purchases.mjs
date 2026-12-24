// Offline and read-only: explains every paid Stripe order against D1 and GA4.
// node tools/ga4/reconcile-purchases.mjs stripe.json ledger.json ga4.json
//   stripe.json  [{ order_ref, amount, amount_refunded }]   live, paid checkouts only
//   ledger.json  [{ order_ref, product, status }]           ga4_purchase_deliveries
//   ga4.json     [{ transaction_id, purchases }]            GA4 `purchase` by transactionId
// Use the same complete, post-release window for all three. Prints counts and order refs only.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const KNOWN_REASONS = new Set(["no_ga_identity", "not_configured", "rejected", "failed"]);

export function reconcilePurchases(stripe, ledger, ga4) {
  const refs = stripe.map((order) => order.order_ref);
  if (refs.some((ref) => !ref) || new Set(refs).size !== refs.length) throw new Error("Stripe orders need unique order_ref values.");
  const recorded = new Map(ledger.map((row) => [row.order_ref, row.status]));
  const counted = new Map();
  for (const row of ga4) counted.set(row.transaction_id, (counted.get(row.transaction_id) ?? 0) + Number(row.purchases));

  const result = { matched: [], explained: {}, unexplained: [], duplicated: [], not_in_stripe: [], refunded_in_ga4: [], verdict: "HOLD" };
  for (const { order_ref: ref, amount, amount_refunded: refunded } of stripe) {
    const seen = counted.get(ref) ?? 0;
    const status = recorded.get(ref) ?? "not_in_ledger";
    if (seen > 1) result.duplicated.push(ref);
    else if (seen === 1) result.matched.push(ref);
    else if (KNOWN_REASONS.has(status)) (result.explained[status] ??= []).push(ref);
    else result.unexplained.push({ ref, status });
    if (seen > 0 && refunded >= amount) result.refunded_in_ga4.push(ref);
  }
  const paid = new Set(refs);
  result.not_in_stripe = [...counted.keys()].filter((ref) => !paid.has(ref));
  // With no paid order there is nothing to prove, so this is HOLD rather than PASS.
  const clean = !result.unexplained.length && !result.duplicated.length && !result.not_in_stripe.length;
  if (clean && result.matched.length > 0) result.verdict = "PASS";
  return result;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const files = process.argv.slice(2);
  if (files.length !== 3) throw new Error("Usage: reconcile-purchases.mjs stripe.json ledger.json ga4.json");
  const result = reconcilePurchases(...files.map((file) => JSON.parse(readFileSync(file, "utf8"))));
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.verdict === "PASS" ? 0 : 1;
}
