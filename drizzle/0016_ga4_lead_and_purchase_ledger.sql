-- Additive migration, no historical backfill. Export a D1 restore point first.
-- The Worker tolerates both tables being absent, so this can be applied before
-- or after the deploy; lead_v2 is only counted once ga4_lead_claims exists.
-- lead_key is a SHA-256 of the normalized email: one GA4 lead per person.
CREATE TABLE IF NOT EXISTS `ga4_lead_claims` (
  `lead_key` text PRIMARY KEY NOT NULL,
  `offer` text NOT NULL,
  `claimed_at` text NOT NULL
);
--> statement-breakpoint
-- One row per paid order: what happened to its GA4 purchase event.
-- order_ref is resume_orders.order_id or ebook_orders.stripe_session_id.
CREATE TABLE IF NOT EXISTS `ga4_purchase_deliveries` (
  `order_ref` text PRIMARY KEY NOT NULL,
  `product` text NOT NULL CHECK (`product` IN ('resume_builder', 'ebook')),
  `status` text NOT NULL CHECK (`status` IN ('claimed', 'no_ga_identity', 'not_configured', 'accepted', 'rejected', 'failed')),
  `http_status` integer,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
