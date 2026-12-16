/**
 * Customer resume and cover-letter objects live under
 * `resume-builder/{userId}/{resumeId}/` in the private bucket, which also holds
 * the eBook and operations markers. Nothing here may touch another prefix.
 */
export const RESUME_OBJECT_ROOT = "resume-builder/";

/** R2 lists and deletes at most 1,000 keys per call. */
const PAGE = 1_000;
const MAX_PASSES = 20;

export function resumeObjectPrefix(userId: string, resumeId: string): string {
  // An empty or slashed ID would widen the prefix to other customers' files.
  if (![userId, resumeId].every((id) => /^[A-Za-z0-9_-]+$/.test(id))) throw new Error("Invalid resume storage path.");
  return `${RESUME_OBJECT_ROOT}${userId}/${resumeId}/`;
}

/**
 * Deletes every object for one resume and resolves only after a final listing
 * comes back empty. Throws otherwise, so callers keep their rows and retry.
 * `recordedKeys` covers files stored before the current path layout.
 */
export async function deleteResumeObjects(
  bucket: R2Bucket,
  userId: string,
  resumeId: string,
  recordedKeys: string[] = [],
): Promise<void> {
  const prefix = resumeObjectPrefix(userId, resumeId);
  const older = recordedKeys.filter((key) => key.startsWith(RESUME_OBJECT_ROOT) && !key.startsWith(prefix));
  if (older.length) await bucket.delete(older);
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    const listed = await bucket.list({ prefix, limit: PAGE });
    if (!listed.objects.length) return;
    await bucket.delete(listed.objects.map((object) => object.key));
  }
  throw new Error("Resume files could not be fully removed.");
}
