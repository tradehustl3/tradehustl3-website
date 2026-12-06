/** Exact, server-configured IDs only. No date, name, email or session heuristics. */
export function reportingExclusions(value: string | undefined): string[] {
  if (!value?.trim()) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || parsed.length > 100 || parsed.some((id) => typeof id !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id))) {
    throw new Error("Reporting exclusions must be a JSON array of exact event UUIDs.");
  }
  return [...new Set(parsed as string[])];
}
