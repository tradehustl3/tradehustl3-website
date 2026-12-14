/**
 * The one fixed-window rate limiter for every Worker route (API design
 * standard 7). Counts live in D1 `rate_limits`, one row per bucket; the
 * Resume Builder retention job deletes rows older than two days.
 *
 * Buckets are `purpose:key`, where key is a user ID or a SHA-256 hash of an
 * email or IP address, never the raw value.
 */
export async function consumeRateLimit(
  db: D1Database,
  bucket: string,
  limit: number,
  windowSeconds: number,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const windowStart = Math.floor(nowSeconds / windowSeconds) * windowSeconds;
  const row = await db.prepare(
    `INSERT INTO rate_limits (bucket, window_start, count)
     VALUES (?, ?, 1)
     ON CONFLICT(bucket) DO UPDATE SET
       count = CASE
         WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.count + 1
         ELSE 1
       END,
       window_start = excluded.window_start
     RETURNING count`,
  ).bind(bucket, windowStart).first<{ count: number }>();
  return Boolean(row && row.count <= limit);
}
