-- Roll back the AI call ledger. Resume generation does not depend on it.
DROP INDEX IF EXISTS `ai_model_calls_time_idx`;
--> statement-breakpoint
DROP INDEX IF EXISTS `ai_model_calls_trace_idx`;
--> statement-breakpoint
DROP TABLE IF EXISTS `ai_model_calls`;
