-- Roll back migration 0016. Leads, orders and fulfillment are unaffected.
-- Dropping ga4_lead_claims lets a later re-apply count the same person again:
-- prefer rolling back the code and leaving both tables in place.
DROP TABLE IF EXISTS `ga4_purchase_deliveries`;
--> statement-breakpoint
DROP TABLE IF EXISTS `ga4_lead_claims`;
