import assert from "node:assert/strict";
import { test } from "node:test";
import { claimGa4Purchase, settleGa4Purchase } from "../worker/ga4-purchase-ledger";
import { reconcilePurchases } from "../tools/ga4/reconcile-purchases.mjs";
import { sqliteD1 } from "./helpers/sqlite-d1";

test("an order is claimed once, settled once, and a later reply cannot rewrite it", async () => {
  const { DB, sqlite } = sqliteD1();
  const claims = await Promise.all([1, 2, 3].map(() => claimGa4Purchase(DB, "order-1", "resume_builder", "claimed")));
  assert.deepEqual(claims, [true, false, false]);
  await settleGa4Purchase(DB, "order-1", "accepted", 204);
  await settleGa4Purchase(DB, "order-1", "failed", null);
  assert.deepEqual({ ...sqlite.prepare("SELECT status, http_status FROM ga4_purchase_deliveries").get() }, { status: "accepted", http_status: 204 });
});

test("without the migration, purchases still send under the webhook's own guard", async () => {
  const { DB, sqlite } = sqliteD1();
  sqlite.exec("DROP TABLE ga4_purchase_deliveries");
  assert.equal(await claimGa4Purchase(DB, "order-1", "resume_builder", "claimed"), true);
  await assert.doesNotReject(settleGa4Purchase(DB, "order-1", "accepted", 204));
});

const order = (order_ref: string, amount_refunded = 0) => ({ order_ref, amount: 999, amount_refunded });

test("reconciliation passes when every paid order is in GA4 or has a recorded reason", () => {
  const result = reconcilePurchases([order("a"), order("b", 999), order("c")],
    [{ order_ref: "a", status: "accepted" }, { order_ref: "b", status: "accepted" }, { order_ref: "c", status: "no_ga_identity" }],
    [{ transaction_id: "a", purchases: 1 }, { transaction_id: "b", purchases: "1" }]);
  assert.equal(result.verdict, "PASS");
  assert.deepEqual(result.refunded_in_ga4, ["b"]);
  assert.deepEqual(result.explained, { no_ga_identity: ["c"] });
});

test("reconciliation holds on accepted-but-missing, unrecorded, duplicate, unknown and empty data", () => {
  const holds = (...args: Parameters<typeof reconcilePurchases>) => assert.equal(reconcilePurchases(...args).verdict, "HOLD");
  holds([order("a")], [{ order_ref: "a", status: "accepted" }], []);
  holds([order("a")], [], []);
  holds([order("a")], [{ order_ref: "a", status: "accepted" }], [{ transaction_id: "a", purchases: 2 }]);
  holds([order("a")], [], [{ transaction_id: "a", purchases: 1 }, { transaction_id: "ghost", purchases: 1 }]);
  holds([], [], []);
  assert.throws(() => reconcilePurchases([order("a"), order("a")], [], []));
});
