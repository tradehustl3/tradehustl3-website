-- Additive, no historical backfill. NULL means no canonical GA4 claim since cutover.
ALTER TABLE subscribers ADD COLUMN book_sample_analytics_claimed_at TEXT;
