-- Additive migration. Export a D1 restore point before production application.
-- One row per GA4 Measurement Protocol request the Worker actually made,
-- written after Google answered (or the request failed). ga4_delivery_outcomes
-- records the decision to send; this table records what happened next, so a
-- GA4 gap can be split into "never reached Google" vs "Google accepted it".
-- Stores the event name, a fixed result label, the HTTP status number and the
-- server time: no user, session, cookie, request or response data.
-- The Worker tolerates this table being absent (the write is skipped), so this
-- can be applied before or after the deploy that starts writing to it.
CREATE TABLE IF NOT EXISTS `ga4_delivery_results` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `event_name` text NOT NULL,
  `result` text NOT NULL CHECK (`result` IN ('accepted', 'rejected', 'failed')),
  `http_status` integer,
  `occurred_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `ga4_delivery_results_time_idx`
  ON `ga4_delivery_results` (`occurred_at`);
