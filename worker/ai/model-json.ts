/** Reads the JSON object out of a model reply, tolerating a code fence or stray text around it. */
export function parseModelJson(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start < 0 || end <= start) throw new Error("Model returned an invalid format.");
    return JSON.parse(trimmed.slice(start, end + 1));
  }
}
