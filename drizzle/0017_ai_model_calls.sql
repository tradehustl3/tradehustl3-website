-- One row per AI model call for cost, latency, fallback and error reporting.
-- No customer data: trace_id matches resume_generations.generation_id.
CREATE TABLE IF NOT EXISTS `ai_model_calls` (
  `call_id` text PRIMARY KEY NOT NULL,
  `trace_id` text NOT NULL,
  `task` text NOT NULL,
  `provider` text NOT NULL,
  `model` text NOT NULL,
  `prompt_version` text NOT NULL,
  `attempt` integer DEFAULT 0 NOT NULL,
  `outcome` text NOT NULL,
  `http_status` integer,
  `detail` text,
  `input_tokens` integer,
  `cached_input_tokens` integer,
  `output_tokens` integer,
  `cost_micro_usd` integer,
  `latency_ms` integer NOT NULL,
  `created_at` text DEFAULT (CURRENT_TIMESTAMP) NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `ai_model_calls_trace_idx` ON `ai_model_calls` (`trace_id`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `ai_model_calls_time_idx` ON `ai_model_calls` (`created_at`);
