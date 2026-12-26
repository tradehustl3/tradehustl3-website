import { verifyCoverLetterFiles } from "./document-verification";
import { isCareerTrack, normalizeTemplate, storedStyle, trackForTemplate, type ResumeStyle, type TemplateKey } from './resume-templates';
import { errorKind } from "./resume-safe-log";
import {
  CORRECTION_PERIOD_ENDED_MESSAGE,
  correctionPeriodEnded,
  correctionsExpireAt,
  isSmokeTestEmail,
  handleResumeBuilderRoute as handleBaseResumeBuilderRoute,
  resumeSystemProfile,
  type ResumeBuilderDependencies,
  type ResumeBuilderEnv,
} from "./resume-builder-base";
import {
  createCoverLetterDocx,
  createCoverLetterPdf,
  type GeneratedCoverLetter,
} from "./cover-letter-documents";
import type { GeneratedResume, ResumeTheme } from "./resume-documents";
import { unsupportedExperienceClaims, type ExperienceEvidence } from "./resume-experience-claims";
import { unsupportedCredentialPhrases } from "./resume-quality";
import { scrubFillerText } from "./resume-writing-guidance";
import { callModel, ModelCallError, providerPlan } from "./ai/model-router";
import { parseModelJson } from "./ai/model-json";
import { reviewDocument, reviewEnabled, revisionPrompt, writeWithReview, type Revision } from "./ai/document-review";
import type { ModelSchema } from "./ai/model-schema";
import { coverLetterPrompt } from "./ai/resume-prompts";
import { consumeRateLimit } from "./rate-limit";

const SITE_URL = "https://tradehustl3.com";
const DEFAULT_GLOBAL_AI_DAILY_ATTEMPT_LIMIT = 250;
const COVER_BODY_MAX_BYTES = 24_000;
const COVER_CORRECTION_MAX_CHARS = 2_000;
const COVER_JOB_POSTING_MAX_CHARS = 12_000;
const encoder = new TextEncoder();

type D1MutationResult = { meta?: { changes?: number } };
type CoverFormat = "cover_json" | "cover_pdf" | "cover_docx";

type StoredCoverLetter = GeneratedCoverLetter & {
  /** Written after payment without target details. The customer's own first build is still free. */
  automatic?: true;
  generationTrack?: ResumeTheme;
  context: {
    companyName: string;
    hiringManager: string;
    targetJobTitle: string;
    jobPosting: string;
  };
};

type ResumeProbe = {
  response: Response;
  payload: Record<string, unknown>;
  resume: Record<string, unknown>;
  record: {
    user_id: string;
    generated_json: string | null;
    target_job_posting: string | null;
    theme: string;
    generation_track?: string;
    font?: string; text_size?: string; spacing?: string; accent?: string; template_version?: number;
  };
};

type CoverModelResult = {
  paragraphs: string[];
  model: string;
  inputTokens: number;
  outputTokens: number;
};

function json(body: Record<string, unknown>, status = 200, headers?: HeadersInit): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Cache-Control", "no-store");
  responseHeaders.set("Content-Type", "application/json; charset=utf-8");
  responseHeaders.set("X-Content-Type-Options", "nosniff");
  responseHeaders.set("Referrer-Policy", "no-referrer");
  return new Response(JSON.stringify(body), { status, headers: responseHeaders });
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, maxLength) : "";
}

function requestIp(request: Request): string {
  return request.headers.get("CF-Connecting-IP")?.trim() || "unknown";
}

function hasTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  try {
    const parsed = new URL(origin).origin;
    return parsed === SITE_URL || parsed === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function sha256Hex(value: string | Uint8Array): Promise<string> {
  const bytes = typeof value === "string" ? encoder.encode(value) : value;
  const digest = await crypto.subtle.digest("SHA-256", Uint8Array.from(bytes).buffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function readJsonBody(request: Request, maxBytes: number): Promise<Record<string, unknown> | null> {
  const declared = Number(request.headers.get("Content-Length") ?? "0");
  if (Number.isFinite(declared) && declared > maxBytes) return null;
  if (!request.body) return {};
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    if (!text) return {};
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

async function responseJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await response.clone().json() as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null;
  } catch {
    return null;
  }
}

function globalAttemptLimit(env: ResumeBuilderEnv): number {
  const configured = Number.parseInt(env.RESUME_AI_DAILY_ATTEMPT_LIMIT ?? "", 10);
  return Number.isSafeInteger(configured) && configured > 0 ? Math.min(configured, 10_000) : DEFAULT_GLOBAL_AI_DAILY_ATTEMPT_LIMIT;
}

async function checkRateLimit(
  env: ResumeBuilderEnv,
  bucket: string,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  return consumeRateLimit(env.DB, bucket, limit, windowSeconds);
}


function generatedResume(value: string | null): GeneratedResume | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as GeneratedResume;
    if (!parsed?.basics?.fullName || !parsed?.basics?.targetTitle || !Array.isArray(parsed.experience)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function probeResume(
  request: Request,
  env: ResumeBuilderEnv,
  resumeId: string,
  dependencies: ResumeBuilderDependencies,
): Promise<ResumeProbe | Response> {
  const probeUrl = new URL(request.url);
  probeUrl.pathname = `/api/resume-builder/resumes/${encodeURIComponent(resumeId)}`;
  probeUrl.search = "";
  const response = await handleBaseResumeBuilderRoute(
    new Request(probeUrl.toString(), {
      method: "GET",
      headers: request.headers,
    }),
    env,
    dependencies,
  );
  if (!response) return json({ ok: false, message: "Resume Builder is temporarily unavailable." }, 503);
  if (!response.ok) return response;
  const payload = await responseJson(response);
  const resumeValue = payload?.resume;
  if (!payload || !resumeValue || typeof resumeValue !== "object" || Array.isArray(resumeValue)) {
    return json({ ok: false, message: "Resume not found." }, 404);
  }
  const record = await env.DB.prepare(
    `SELECT user_id, generated_json, target_job_posting, theme, generation_track, font, text_size, spacing, accent, template_version
     FROM resumes WHERE resume_id = ? AND deleted_at IS NULL LIMIT 1`,
  ).bind(resumeId).first<ResumeProbe["record"]>();
  if (!record) return json({ ok: false, message: "Resume not found." }, 404);
  return { response, payload, resume: resumeValue as Record<string, unknown>, record };
}

async function findCoverFile(
  env: ResumeBuilderEnv,
  userId: string,
  resumeId: string,
  format: CoverFormat,
): Promise<{ object_key: string } | null> {
  return env.DB.prepare(
    `SELECT object_key FROM resume_files
     WHERE resume_id = ? AND user_id = ? AND format = ?
     ORDER BY created_at DESC LIMIT 1`,
  ).bind(resumeId, userId, format).first<{ object_key: string }>();
}

async function loadStoredCoverLetter(
  env: ResumeBuilderEnv,
  userId: string,
  resumeId: string,
): Promise<StoredCoverLetter | null> {
  const row = await findCoverFile(env, userId, resumeId, "cover_json");
  if (!row || !env.BOOKS) return null;
  const object = await env.BOOKS.get(row.object_key);
  if (!object) return null;
  try {
    const value = JSON.parse(await object.text()) as StoredCoverLetter;
    return value?.basics?.fullName && Array.isArray(value.paragraphs) ? value : null;
  } catch {
    return null;
  }
}

async function storeCoverFile(
  env: ResumeBuilderEnv,
  userId: string,
  resumeId: string,
  generationId: string,
  format: CoverFormat,
  bytes: Uint8Array,
): Promise<D1PreparedStatement> {
  if (!env.BOOKS) throw new Error("Cover letter storage is unavailable.");
  const extension = format === "cover_docx" ? "docx" : format === "cover_pdf" ? "pdf" : "json";
  const objectKey = `resume-builder/${userId}/${resumeId}/cover-letter/${generationId}/${format}.${extension}`;
  const contentType = format === "cover_docx"
    ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    : format === "cover_pdf"
      ? "application/pdf"
      : "application/json; charset=utf-8";
  await env.BOOKS.put(objectKey, bytes, { httpMetadata: { contentType } });
  const digest = await sha256Hex(bytes);
  return env.DB.prepare(
    `INSERT INTO resume_files
     (file_id, resume_id, user_id, format, object_key, byte_size, sha256)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(file_id) DO UPDATE SET
       object_key = excluded.object_key,
       byte_size = excluded.byte_size,
       sha256 = excluded.sha256,
       created_at = CURRENT_TIMESTAMP`,
  ).bind(`${resumeId}:${format}`, resumeId, userId, format, objectKey, bytes.byteLength, digest);
}

function numericTokens(text: string): Set<string> {
  const tokens = new Set<string>();
  for (const match of text.replace(/,/g, "").matchAll(/\d+(?:\.\d+)?/g)) {
    tokens.add(match[0].replace(/^0+(?=\d)/, ""));
  }
  return tokens;
}

function validateParagraphs(value: unknown, supportedSource: string): string[] | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const root = value as Record<string, unknown>;
  if (!Array.isArray(root.paragraphs)) return null;
  const paragraphs = root.paragraphs
    .slice(0, 4)
    .map((item) => cleanText(item, 1_600))
    .filter(Boolean);
  if (paragraphs.length < 2 || paragraphs.length > 4) return null;
  for (let index = 0; index < paragraphs.length; index += 1) paragraphs[index] = scrubFillerText(paragraphs[index]);
  const sourceNumbers = numericTokens(supportedSource);
  const outputNumbers = numericTokens(paragraphs.join(" "));
  for (const token of outputNumbers) {
    if (!sourceNumbers.has(token)) return null;
  }
  if (unsupportedCoverLetterClaims(paragraphs.join("\n"), supportedSource).length) return null;
  if (unsupportedCoverLetterCredentials(paragraphs.join("\n"), supportedSource).length) return null;
  return paragraphs;
}

/**
 * Years-of-experience and leadership claims in a cover letter must be backed by the
 * verified resume alone. The job posting is excluded: "requires 9+ years" in a posting
 * is not the customer's experience.
 */
export function unsupportedCoverLetterClaims(text: string, supportedSource: string, now = new Date()) {
  return unsupportedExperienceClaims(text, coverLetterEvidence(supportedSource), now);
}

/**
 * Credentials a cover letter names ("EPA 608 Universal", "Class A CDL", "OSHA 30")
 * must be on the verified resume. The job posting's required credentials are
 * never the customer's.
 */
export function unsupportedCoverLetterCredentials(text: string, supportedSource: string): string[] {
  let resume: Partial<GeneratedResume> = {};
  try {
    const parsed = JSON.parse(supportedSource) as { verifiedResume?: Partial<GeneratedResume> };
    if (parsed.verifiedResume && typeof parsed.verifiedResume === "object") resume = parsed.verifiedResume;
  } catch {
    // Unparseable source: no evidence, so any credential named is rejected.
  }
  const evidence = [
    ...(Array.isArray(resume.certifications) ? resume.certifications.map((item) => [item?.name, item?.issuer].filter(Boolean).join(" ")) : []),
    ...(Array.isArray(resume.additionalInformation) ? resume.additionalInformation : []),
    ...(Array.isArray(resume.skills) ? resume.skills : []),
    ...(Array.isArray(resume.education) ? resume.education.map((item) => Object.values(item ?? {}).filter(Boolean).join(" ")) : []),
  ].filter((item): item is string => typeof item === "string");
  return unsupportedCredentialPhrases(text, evidence);
}

function coverLetterEvidence(supportedSource: string): ExperienceEvidence {
  let resume: Partial<GeneratedResume> = {};
  try {
    const parsed = JSON.parse(supportedSource) as { verifiedResume?: Partial<GeneratedResume> };
    if (parsed.verifiedResume && typeof parsed.verifiedResume === "object") resume = parsed.verifiedResume;
  } catch {
    // Unparseable source: no evidence, so any years or leadership claim is rejected.
  }
  const experience = Array.isArray(resume.experience) ? resume.experience : [];
  return {
    roles: experience.map((role) => ({ startDate: role.startDate, endDate: role.endDate, jobTitle: role.jobTitle })),
    statements: [
      typeof resume.summary === "string" ? resume.summary : "",
      ...experience.flatMap((role) => Array.isArray(role.bullets) ? role.bullets : []),
      ...(Array.isArray(resume.projects) ? resume.projects.flatMap((project) => Array.isArray(project?.bullets) ? project.bullets : []) : []),
      ...(Array.isArray(resume.additionalInformation) ? resume.additionalInformation : []),
    ].filter((value): value is string => typeof value === "string" && value.length > 0),
  };
}

const COVER_LETTER_SCHEMA = {
  type: "OBJECT",
  required: ["paragraphs"],
  properties: { paragraphs: { type: "ARRAY", items: { type: "STRING" } } },
} as const satisfies ModelSchema;

async function callCoverLetterModel(
  env: ResumeBuilderEnv,
  prompt: string,
  supportedSource: string,
  dependencies: ResumeBuilderDependencies,
  traceId: string,
): Promise<CoverModelResult> {
  const { system, version } = coverLetterPrompt();
  let lastError: unknown;
  for (const [attempt, provider] of providerPlan(env).entries()) {
    try {
      const reply = await callModel(env, dependencies, provider, {
        task: "cover_letter", system, user: prompt, schema: COVER_LETTER_SCHEMA, schemaName: "cover_letter",
        promptVersion: version, traceId, attempt,
      });
      const paragraphs = validateParagraphs(parseModelJson(reply.text), supportedSource);
      if (!paragraphs) throw new Error("Cover letter failed the verified-facts quality gate.");
      return { paragraphs, model: reply.model, inputTokens: reply.inputTokens, outputTokens: reply.outputTokens };
    } catch (error) {
      lastError = error;
      console.warn("Cover-letter provider did not deliver", provider, error instanceof ModelCallError ? error.stage : errorKind(error));
    }
  }
  throw lastError;
}

async function callReviewedCoverLetterModel(
  env: ResumeBuilderEnv,
  prompt: string,
  supportedSource: string,
  dependencies: ResumeBuilderDependencies,
  traceId: string,
  source: { verifiedResume: GeneratedResume; context: StoredCoverLetter["context"] },
): Promise<CoverModelResult> {
  const write = (revision: Revision | null) =>
    callCoverLetterModel(env, prompt + revisionPrompt(revision), supportedSource, dependencies, traceId);
  if (!reviewEnabled(env)) return write(null);
  const { verifiedResume: resume, context } = source;
  return writeWithReview({
    write,
    document: ({ paragraphs }) => ({ paragraphs }),
    review: (document, attempt) => reviewDocument(env, dependencies, {
      kind: "cover_letter",
      document,
      evidence: {
        today: new Date().toISOString().slice(0, 10),
        targetTitle: resume.basics.targetTitle, summary: resume.summary, skills: resume.skills,
        certifications: resume.certifications, experience: resume.experience, education: resume.education,
        additionalInformation: resume.additionalInformation,
        targetJob: { companyName: context.companyName, hiringManager: context.hiringManager, jobTitle: context.targetJobTitle },
      },
      jobPosting: context.jobPosting,
      traceId,
      attempt,
    }),
  });
}

export async function acquireCoverLock(env: ResumeBuilderEnv, userId: string, resumeId: string): Promise<boolean> {
  const row = await env.DB.prepare(
    `INSERT INTO resume_generations
       (generation_id, resume_id, user_id, mode, model, outcome)
     VALUES (?, ?, ?, 'cover_letter_lock', 'lock', 'running')
     ON CONFLICT(generation_id) DO UPDATE SET
       created_at = CURRENT_TIMESTAMP, outcome = 'running'
     WHERE resume_generations.created_at < datetime('now', '-15 minutes')
     RETURNING generation_id`,
  ).bind(`cover-letter-lock:${resumeId}`, resumeId, userId).first<{ generation_id: string }>();
  return Boolean(row);
}

export async function releaseCoverLock(env: ResumeBuilderEnv, resumeId: string): Promise<void> {
  await env.DB.prepare("DELETE FROM resume_generations WHERE generation_id = ?")
    .bind(`cover-letter-lock:${resumeId}`).run();
}

type CorrectionReservation = { entitlementId: string } | { refused: "period_ended" | "unavailable" };

async function reserveCorrectionCredit(env: ResumeBuilderEnv, userId: string, resumeId: string): Promise<CorrectionReservation> {
  const now = Math.floor(Date.now() / 1000);
  const entitlement = await env.DB.prepare(
    `SELECT entitlement_id FROM entitlements
     WHERE resume_id = ? AND user_id = ? AND status = 'active'
       AND (access_expires_at IS NULL OR access_expires_at > ?)
     ORDER BY created_at DESC LIMIT 1`,
  ).bind(resumeId, userId, now).first<{ entitlement_id: string }>();
  if (!entitlement) return { refused: "unavailable" };
  // One statement reserves the run: a credit must be left and the correction period still open.
  const result = await env.DB.prepare(
    `UPDATE entitlements SET credits_used = credits_used + 1, updated_at = CURRENT_TIMESTAMP
     WHERE entitlement_id = ? AND status = 'active' AND credits_used < credits_total
       AND (corrections_expire_at IS NULL OR corrections_expire_at > ?)`,
  ).bind(entitlement.entitlement_id, now).run() as D1MutationResult;
  if ((result.meta?.changes ?? 0) === 1) return { entitlementId: entitlement.entitlement_id };
  return correctionPeriodEnded(await correctionsExpireAt(env, entitlement.entitlement_id))
    ? { refused: "period_ended" }
    : { refused: "unavailable" };
}

async function restoreCorrectionCredit(env: ResumeBuilderEnv, entitlementId: string): Promise<void> {
  await env.DB.prepare(
    `UPDATE entitlements SET credits_used = CASE WHEN credits_used > 0 THEN credits_used - 1 ELSE 0 END,
     updated_at = CURRENT_TIMESTAMP WHERE entitlement_id = ?`,
  ).bind(entitlementId).run();
}

function formatLetterDate(): string {
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }).format(new Date());
}

async function generateCoverLetter(
  request: Request,
  env: ResumeBuilderEnv,
  resumeId: string,
  dependencies: ResumeBuilderDependencies,
): Promise<Response> {
  if (request.method !== "POST") return json({ ok: false, message: "Method not allowed." }, 405, { Allow: "POST" });
  if (!hasTrustedOrigin(request)) return json({ ok: false, message: "Request origin rejected." }, 403);
  const probe = await probeResume(request, env, resumeId, dependencies);
  if (probe instanceof Response) return probe;
  const paid = Boolean(probe.resume.paid);
  const verifiedResume = generatedResume(probe.record.generated_json);
  if (!verifiedResume) return json({ ok: false, message: "Finish your resume before generating the cover letter." }, 409);
  const body = await readJsonBody(request, COVER_BODY_MAX_BYTES);
  if (!body) return json({ ok: false, message: "Cover-letter request is too large or invalid." }, 400);
  const saved = await loadStoredCoverLetter(env, probe.record.user_id, resumeId);
  // Career-track rewrites are package-level: the resume generate route rewrites the
  // resume and an existing matching cover letter together for one shared correction.
  // A cover-only track rewrite would leave the package on two different tracks.
  if (body.generationTrack !== undefined) {
    return json({
      ok: false,
      action: "rewrite_package",
      runConsumed: false,
      message: "Career-track rewrites update your resume and matching cover letter together. Use Rewrite for this style on the resume.",
    }, 400);
  }
  // The writing track, never a design-only template.
  const existingTrack = saved?.generationTrack;
  const generationTrack: ResumeTheme = isCareerTrack(existingTrack) ? existingTrack
    : isCareerTrack(probe.record.generation_track) ? probe.record.generation_track
      : trackForTemplate(probe.record.theme, null);
  const correctionRequest = cleanText(body.correctionRequest, COVER_CORRECTION_MAX_CHARS);
  // Adding a company or job posting to an automatic letter is the included first
  // build, not a correction.
  const addsTargetDetails = ["companyName", "hiringManager", "targetJobTitle", "jobPosting"].some((key) => cleanText(body[key], 160));
  const existing = saved?.automatic && !correctionRequest && addsTargetDetails ? null : saved;
  if (existing && !correctionRequest) {
    return json({ ok: false, message: "Your matching cover letter already exists. Use the correction box to refine it." }, 409);
  }
  if (!existing && correctionRequest) {
    return json({ ok: false, message: "Generate the included cover letter before requesting a correction." }, 400);
  }
  if (existing && correctionRequest && !paid) {
    return json({
      ok: false,
      action: "complete_payment",
      message: "Your protected cover-letter preview is ready. Unlock the $9.99 package before using the three shared corrections.",
    }, 402);
  }

  const companyName = cleanText(body.companyName, 160) || existing?.context.companyName || "";
  const hiringManager = cleanText(body.hiringManager, 160) || existing?.context.hiringManager || "";
  const targetJobTitle = cleanText(body.targetJobTitle, 160)
    || existing?.context.targetJobTitle
    || verifiedResume.basics.targetTitle;
  const jobPosting = cleanText(body.jobPosting, COVER_JOB_POSTING_MAX_CHARS)
    || existing?.context.jobPosting
    || cleanText(probe.record.target_job_posting, COVER_JOB_POSTING_MAX_CHARS);

  if (!targetJobTitle) {
    return json({
      ok: false,
      action: "return_to_intake",
      message: "Add target job details to generate your matching cover letter.",
    }, 422);
  }

  const ipHash = await sha256Hex(requestIp(request));
  const allowed = await Promise.all([
    checkRateLimit(env, `resume-ai-user:${probe.record.user_id}`, 10, 24 * 60 * 60),
    checkRateLimit(env, `resume-ai-ip:${ipHash}`, 20, 24 * 60 * 60),
    checkRateLimit(env, "resume-ai-global", globalAttemptLimit(env), 24 * 60 * 60),
  ]);
  if (!allowed.every(Boolean)) {
    return json({ ok: false, message: "The daily AI-generation limit has been reached. Try again tomorrow." }, 429, { "Retry-After": "86400" });
  }

  if (!await acquireCoverLock(env, probe.record.user_id, resumeId)) {
    return json({ ok: false, message: "A cover letter is already being generated. Please wait for it to finish." }, 409);
  }

  let reservedEntitlementId: string | null = null;
  if (existing) {
    const reservation = await reserveCorrectionCredit(env, probe.record.user_id, resumeId);
    if ("refused" in reservation) {
      await releaseCoverLock(env, resumeId);
      return reservation.refused === "period_ended"
        ? json({ ok: false, code: "CORRECTION_PERIOD_ENDED", message: CORRECTION_PERIOD_ENDED_MESSAGE }, 409)
        : json({ ok: false, message: "All three package corrections have been used." }, 409);
    }
    reservedEntitlementId = reservation.entitlementId;
  }

  const context = { companyName, hiringManager, targetJobTitle, jobPosting };
  try {
    await writeCoverLetter(env, dependencies, {
      userId: probe.record.user_id,
      resumeId,
      verifiedResume,
      existing,
      generationTrack,
      correctionRequest,
      context,
      theme: normalizeTemplate(probe.record.theme),
      style: storedStyle(probe.record, normalizeTemplate(probe.record.theme)),
    });
    await releaseCoverLock(env, resumeId);
    return json({
      ok: true,
      runConsumed: Boolean(existing),
      message: existing
        ? "Cover letter correction applied. It used one of your three package corrections."
        : paid
          ? "Matching cover letter created. The included first cover-letter build did not use a correction."
          : "Matching cover letter preview created. Review the protected copy before checkout.",
    });
  } catch (error) {
    console.error("Cover letter generation failed", errorKind(error));
    if (reservedEntitlementId) await restoreCorrectionCredit(env, reservedEntitlementId);
    await recordCoverLetterFailure(env, probe.record.user_id, resumeId, error);
    await releaseCoverLock(env, resumeId);
    return json({ ok: false, runConsumed: false, message: "The cover letter could not be generated safely. No correction was consumed. Please try again." }, 502);
  }
}

type CoverLetterWrite = {
  userId: string;
  resumeId: string;
  verifiedResume: GeneratedResume;
  existing: StoredCoverLetter | null;
  generationTrack: ResumeTheme;
  correctionRequest: string;
  context: StoredCoverLetter["context"];
  theme: TemplateKey;
  style?: ResumeStyle;
  automatic?: boolean;
};

/**
 * Writes, renders and stores one cover letter. Never touches entitlements: callers
 * own correction accounting. On any failure the new objects are removed, the
 * previously stored cover letter is left in place, and the error is rethrown.
 */
async function writeCoverLetter(
  env: ResumeBuilderEnv,
  dependencies: ResumeBuilderDependencies,
  input: CoverLetterWrite,
): Promise<void> {
  const { userId, resumeId, verifiedResume, existing, generationTrack, correctionRequest, context, theme, style } = input;
  const automatic = input.automatic || existing?.automatic;
  const supportedSource = JSON.stringify({ verifiedResume, targetJobContext: context });
  const prompt = `Career writing profile: ${resumeSystemProfile(generationTrack)}\nAdapt this profile to cover-letter paragraphs. Emphasize only verified facts appropriate to that track.\n\n${existing ? "Refine the existing cover letter using the correction request. Preserve all verified facts." : "Write the matching cover letter."}\n\n<VERIFIED_RESUME>\n${JSON.stringify(verifiedResume)}\n</VERIFIED_RESUME>\n\n<TARGET_JOB_CONTEXT>\n${JSON.stringify(context)}\n</TARGET_JOB_CONTEXT>${existing ? `\n\n<EXISTING_COVER_LETTER>\n${JSON.stringify(existing.paragraphs)}\n</EXISTING_COVER_LETTER>\n\n<CORRECTION_REQUEST>\n${correctionRequest}\n</CORRECTION_REQUEST>` : ""}`;
  const generationId = crypto.randomUUID();
  const previousRows = await Promise.all(([
    "cover_json", "cover_pdf", "cover_docx",
  ] as const).map((format) => findCoverFile(env, userId, resumeId, format)));
  const previousObjectKeys = previousRows.flatMap((row) => row?.object_key ? [row.object_key] : []);
  const newObjectKeys = ([
    ["cover_json", "json"], ["cover_pdf", "pdf"], ["cover_docx", "docx"],
  ] as const).map(([format, extension]) => `resume-builder/${userId}/${resumeId}/cover-letter/${generationId}/${format}.${extension}`);

  try {
    const modelResult = await callReviewedCoverLetterModel(env, prompt, supportedSource, dependencies, generationId, {
      verifiedResume, context,
    });
    const stored: StoredCoverLetter = {
      ...(automatic ? { automatic: true as const } : {}),
      generationTrack,
      basics: {
        fullName: verifiedResume.basics.fullName,
        location: verifiedResume.basics.location,
        phone: verifiedResume.basics.phone,
        email: verifiedResume.basics.email,
      },
      date: formatLetterDate(),
      companyName: context.companyName || undefined,
      hiringManager: context.hiringManager || undefined,
      targetJobTitle: context.targetJobTitle,
      salutation: context.hiringManager ? `Dear ${context.hiringManager},` : "Dear Hiring Manager,",
      paragraphs: modelResult.paragraphs,
      closing: "Sincerely,",
      context,
    };
    // The probe precedes lock acquisition. Read presentation again under the
    // cover lock so a just-completed free customization cannot be overwritten.
    const presentation = await env.DB.prepare("SELECT theme, font, text_size, spacing, accent, template_version FROM resumes WHERE resume_id = ? AND user_id = ? AND deleted_at IS NULL").bind(resumeId, userId).first<{ theme: string; font?: string; text_size?: string; spacing?: string; accent?: string; template_version?: number }>();
    const currentTheme = presentation ? normalizeTemplate(presentation.theme) : theme;
    const currentStyle = presentation ? storedStyle(presentation, currentTheme) : style;
    const [pdf, docx] = await Promise.all([
      createCoverLetterPdf(stored, currentTheme, false, currentStyle),
      createCoverLetterDocx(stored, currentTheme, currentStyle),
    ]);
    await verifyCoverLetterFiles(stored, { pdf, docx });
    const jsonBytes = encoder.encode(JSON.stringify(stored));
    const statements = await Promise.all([
      storeCoverFile(env, userId, resumeId, generationId, "cover_json", jsonBytes),
      storeCoverFile(env, userId, resumeId, generationId, "cover_pdf", pdf),
      storeCoverFile(env, userId, resumeId, generationId, "cover_docx", docx),
    ]);
    await env.DB.batch([
      ...statements,
      env.DB.prepare(
        `INSERT INTO resume_generations
         (generation_id, resume_id, user_id, mode, model, input_tokens, output_tokens, outcome)
         VALUES (?, ?, ?, 'cover_letter', ?, ?, ?, 'ok')`,
      ).bind(generationId, resumeId, userId, modelResult.model, modelResult.inputTokens, modelResult.outputTokens),
      env.DB.prepare("UPDATE resumes SET updated_at = CURRENT_TIMESTAMP WHERE resume_id = ? AND user_id = ?")
        .bind(resumeId, userId),
    ]);
    if (env.BOOKS) {
      await Promise.allSettled(previousObjectKeys.filter((key) => !newObjectKeys.includes(key)).map((key) => env.BOOKS!.delete(key)));
    }
  } catch (error) {
    if (env.BOOKS) await Promise.allSettled(newObjectKeys.map((key) => env.BOOKS!.delete(key)));
    throw error;
  }
}

async function recordCoverLetterFailure(env: ResumeBuilderEnv, userId: string, resumeId: string, error: unknown): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO resume_generations
     (generation_id, resume_id, user_id, mode, model, guard_flags, outcome)
     VALUES (?, ?, ?, 'cover_letter', 'failed', ?, 'error')`,
  ).bind(crypto.randomUUID(), resumeId, userId, JSON.stringify({ reason: error instanceof Error ? error.message.slice(0, 300) : "unknown" })).run();
}

export async function hasGeneratedCoverLetter(env: ResumeBuilderEnv, userId: string, resumeId: string): Promise<boolean> {
  const rows = await Promise.all((["cover_json", "cover_pdf", "cover_docx"] as const)
    .map((format) => findCoverFile(env, userId, resumeId, format)));
  return rows.every(Boolean);
}

const PACKAGE_TRACK_COVER_REQUEST = "Rewrite this cover letter for the selected career track. Use only facts in the verified resume and target job context. Never invent leadership duties, accomplishments, metrics, certifications, tools, employers, titles, or dates.";

/**
 * Companion step of a package career-track rewrite. The caller has already
 * reserved and spent the single package correction on the resume rewrite, so
 * this never reserves or restores a credit. Throws on any failure so the caller
 * can roll the whole package back. Returns false when no cover letter exists.
 */
export async function rewriteCoverLetterForPackageTrack(
  env: ResumeBuilderEnv,
  dependencies: ResumeBuilderDependencies,
  resumeId: string,
  generationTrack: ResumeTheme,
): Promise<boolean> {
  const record = await env.DB.prepare(
    `SELECT user_id, generated_json, target_job_posting, theme, font, text_size, spacing, accent, template_version
     FROM resumes WHERE resume_id = ? AND deleted_at IS NULL LIMIT 1`,
  ).bind(resumeId).first<{ user_id: string; generated_json: string | null; target_job_posting: string | null; theme: string; font?: string; text_size?: string; spacing?: string; accent?: string; template_version?: number }>();
  if (!record) throw new Error("Resume not found for package rewrite.");
  const verifiedResume = generatedResume(record.generated_json);
  if (!verifiedResume) throw new Error("Rewritten resume is unavailable for the cover letter.");
  const existing = await loadStoredCoverLetter(env, record.user_id, resumeId);
  if (!existing) return false;
  if (!await acquireCoverLock(env, record.user_id, resumeId)) throw new Error("A cover letter is already being generated.");
  try {
    const context = {
      companyName: existing.context.companyName,
      hiringManager: existing.context.hiringManager,
      targetJobTitle: existing.context.targetJobTitle || verifiedResume.basics.targetTitle,
      jobPosting: existing.context.jobPosting || cleanText(record.target_job_posting, COVER_JOB_POSTING_MAX_CHARS),
    };
    try {
      await writeCoverLetter(env, dependencies, {
        userId: record.user_id,
        resumeId,
        verifiedResume,
        existing,
        generationTrack,
        correctionRequest: PACKAGE_TRACK_COVER_REQUEST,
        context,
        theme: normalizeTemplate(record.theme),
        style: storedStyle(record, normalizeTemplate(record.theme)),
      });
    } catch (error) {
      await recordCoverLetterFailure(env, record.user_id, resumeId, error);
      throw error;
    }
    return true;
  } finally {
    await releaseCoverLock(env, resumeId);
  }
}

const AUTOMATIC_ATTEMPTS = 5;
const AUTOMATIC_BATCH = 3;

/**
 * Paid packages that still owe the customer a cover letter. Read from the order,
 * entitlement and file records each time, so there is no queue to fall out of
 * step with payments. Failed attempts wait 30 minutes and stop after five.
 */
const AUTOMATIC_COVER_LETTER_FROM = `
  FROM entitlements e
  JOIN resume_orders o ON o.order_id = e.source_order_id AND o.status = 'paid'
  JOIN resumes r ON r.resume_id = e.resume_id AND r.user_id = e.user_id
  JOIN users u ON u.user_id = e.user_id
  WHERE e.status = 'active' AND (e.access_expires_at IS NULL OR e.access_expires_at > unixepoch())
    AND o.paid_at > datetime('now', '-7 days')
    AND r.deleted_at IS NULL AND r.generated_json IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM resume_files f WHERE f.resume_id = r.resume_id AND f.user_id = r.user_id AND f.format = 'cover_json')
    AND (SELECT COUNT(*) FROM resume_generations g WHERE g.resume_id = r.resume_id AND g.mode = 'cover_letter'
           AND g.outcome = 'error' AND g.created_at >= o.paid_at) < ${AUTOMATIC_ATTEMPTS}`;

function automaticCoverLettersOff(env: ResumeBuilderEnv): boolean {
  return env.RESUME_AUTO_COVER_LETTER?.trim().toLowerCase() === "off";
}

async function automaticCoverLetterPending(env: ResumeBuilderEnv, resumeId: string): Promise<boolean> {
  if (automaticCoverLettersOff(env)) return false;
  try {
    return Boolean(await env.DB.prepare(`SELECT 1 AS pending ${AUTOMATIC_COVER_LETTER_FROM} AND r.resume_id = ? LIMIT 1`)
      .bind(resumeId).first());
  } catch (error) {
    console.error("Automatic cover letter status unavailable", errorKind(error));
    return false;
  }
}

/**
 * Scheduled job: writes the included cover letter for paid packages without one.
 * Runs apart from Stripe fulfillment, so it can never delay or fail a payment, and
 * never touches corrections. The package lock keeps it from overlapping with the
 * customer or another run.
 */
export async function runAutomaticCoverLetters(env: ResumeBuilderEnv, dependencies: ResumeBuilderDependencies = {}): Promise<void> {
  if (!env.DB || !env.BOOKS || automaticCoverLettersOff(env)) return;
  type Due = { resume_id: string; user_id: string; email: string };
  let due: Due[];
  try {
    due = (await env.DB.prepare(
      `SELECT DISTINCT r.resume_id, r.user_id, u.email ${AUTOMATIC_COVER_LETTER_FROM}
         AND r.status = 'ready'
         AND NOT EXISTS (SELECT 1 FROM resume_generations g WHERE g.resume_id = r.resume_id AND g.mode = 'cover_letter'
               AND g.outcome = 'error' AND g.created_at >= o.paid_at AND g.created_at > datetime('now', '-30 minutes'))
       ORDER BY o.paid_at LIMIT ${AUTOMATIC_BATCH}`,
    ).all<Due>()).results ?? [];
  } catch (error) {
    console.error("Automatic cover letters unavailable", errorKind(error));
    return;
  }
  await Promise.all(due.filter(({ email }) => !isSmokeTestEmail(email)).map(async ({ resume_id: resumeId, user_id: userId }) => {
    try {
      if (!await checkRateLimit(env, "resume-ai-global", globalAttemptLimit(env), 24 * 60 * 60)) return;
      if (!await acquireCoverLock(env, userId, resumeId)) return;
    } catch (error) {
      console.error("Automatic cover letter could not start", errorKind(error));
      return;
    }
    try {
      // The customer may have built one, or the order been refunded, before the lock.
      if (!await automaticCoverLetterPending(env, resumeId)) return;
      const record = await env.DB.prepare(
        `SELECT title, generated_json, target_job_posting, theme, generation_track, font, text_size, spacing, accent, template_version
         FROM resumes WHERE resume_id = ? AND user_id = ? AND deleted_at IS NULL`,
      ).bind(resumeId, userId).first<ResumeProbe["record"] & { title: string }>();
      const verifiedResume = generatedResume(record?.generated_json ?? null);
      if (!record || !verifiedResume) throw new Error("Saved resume is not usable.");
      const theme = normalizeTemplate(record.theme);
      await writeCoverLetter(env, dependencies, {
        userId, resumeId, verifiedResume, existing: null, automatic: true, correctionRequest: "", theme,
        generationTrack: isCareerTrack(record.generation_track) ? record.generation_track : trackForTemplate(record.theme, null),
        context: {
          companyName: "", hiringManager: "",
          targetJobTitle: verifiedResume.basics.targetTitle || record.title,
          jobPosting: cleanText(record.target_job_posting, COVER_JOB_POSTING_MAX_CHARS),
        },
        style: storedStyle(record, theme),
      });
    } catch (error) {
      console.error("Automatic cover letter failed", errorKind(error));
      await recordCoverLetterFailure(env, userId, resumeId, error).catch(() => undefined);
    } finally {
      await releaseCoverLock(env, resumeId).catch(() => undefined);
    }
  }));
}

async function serveCoverLetterFile(
  request: Request,
  env: ResumeBuilderEnv,
  resumeId: string,
  format: "pdf" | "docx",
  dependencies: ResumeBuilderDependencies,
): Promise<Response> {
  if (request.method !== "GET") return json({ ok: false, message: "Method not allowed." }, 405, { Allow: "GET" });
  const probe = await probeResume(request, env, resumeId, dependencies);
  if (probe instanceof Response) return probe;
  const paid = Boolean(probe.resume.paid);
  const isDocx = format === "docx";
  const showInline = format === "pdf" && new URL(request.url).searchParams.get("view") === "1";

  if (!paid) {
    if (isDocx || !showInline) return json({ ok: false, message: "File not found." }, 404);
    const stored = await loadStoredCoverLetter(env, probe.record.user_id, resumeId);
    if (!stored) return json({ ok: false, message: "File not found." }, 404);
    try {
      const preview = await createCoverLetterPdf(stored, normalizeTemplate(probe.record.theme), true, storedStyle(probe.record, normalizeTemplate(probe.record.theme)));
      const headers = new Headers();
      headers.set("Content-Type", "application/pdf");
      headers.set("Content-Disposition", "inline; filename=\"TRADE-HUSTL3-Cover-Letter-Preview.pdf\"");
      headers.set("Cache-Control", "private, no-store");
      headers.set("Referrer-Policy", "no-referrer");
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      return new Response(Uint8Array.from(preview).buffer, { status: 200, headers });
    } catch (error) {
      console.error("Cover letter preview render failed", errorKind(error));
      return json({ ok: false, message: "The protected cover-letter preview is temporarily unavailable." }, 503);
    }
  }

  const storedFormat: CoverFormat = isDocx ? "cover_docx" : "cover_pdf";
  const row = await findCoverFile(env, probe.record.user_id, resumeId, storedFormat);
  if (!row || !env.BOOKS) return json({ ok: false, message: "File not found." }, 404);
  const object = await env.BOOKS.get(row.object_key);
  if (!object) return json({ ok: false, message: "File not found." }, 404);
  const headers = new Headers();
  headers.set("Content-Type", isDocx
    ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    : "application/pdf");
  headers.set("Content-Disposition", `${showInline ? "inline" : "attachment"}; filename="TRADE-HUSTL3-Cover-Letter.${isDocx ? "docx" : "pdf"}"`);
  headers.set("Cache-Control", "private, no-store");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return new Response(object.body, { status: 200, headers });
}

export async function handleCoverLetterRoute(
  request: Request,
  env: ResumeBuilderEnv,
  dependencies: ResumeBuilderDependencies = {},
): Promise<Response | null> {
  const pathname = new URL(request.url).pathname;
  const generateMatch = pathname.match(/^\/api\/resume-builder\/resumes\/([^/]+)\/cover-letter\/generate$/);
  if (generateMatch) return generateCoverLetter(request, env, generateMatch[1], dependencies);
  const fileMatch = pathname.match(/^\/api\/resume-builder\/resumes\/([^/]+)\/cover-letter\/files\/(pdf|docx)$/);
  if (fileMatch) return serveCoverLetterFile(request, env, fileMatch[1], fileMatch[2] as "pdf" | "docx", dependencies);
  return null;
}

export async function augmentResumeWithCoverLetter(
  response: Response,
  env: ResumeBuilderEnv,
  resumeId: string,
): Promise<Response> {
  if (!response.ok) return response;
  const payload = await responseJson(response);
  const resumeValue = payload?.resume;
  if (!payload || !resumeValue || typeof resumeValue !== "object" || Array.isArray(resumeValue)) return response;
  const resume = resumeValue as Record<string, unknown>;
  const paid = Boolean(resume.paid);
  const userRow = await env.DB.prepare(
    "SELECT user_id, generated_json, target_job_posting FROM resumes WHERE resume_id = ? AND deleted_at IS NULL LIMIT 1",
  ).bind(resumeId).first<{ user_id: string; generated_json: string | null; target_job_posting: string | null }>();
  if (!userRow) return response;
  const [jsonRow, pdfRow, docxRow] = await Promise.all([
    findCoverFile(env, userRow.user_id, resumeId, "cover_json"),
    findCoverFile(env, userRow.user_id, resumeId, "cover_pdf"),
    findCoverFile(env, userRow.user_id, resumeId, "cover_docx"),
  ]);
  const generated = Boolean(jsonRow && pdfRow && docxRow);
  const stored = generated ? await loadStoredCoverLetter(env, userRow.user_id, resumeId) : null;
  const preparing = paid && !generated && await automaticCoverLetterPending(env, resumeId);
  const resumeFilesReady = resume.downloads !== null && resume.downloads !== undefined;
  const sourceResume = generatedResume(userRow.generated_json);
  const targetJobTitle = stored?.context.targetJobTitle || sourceResume?.basics.targetTitle || "";
  const available = Boolean(resume.previewUrl) || Boolean(sourceResume);
  const next = {
    ...payload,
    resume: {
      ...resume,
      // Every save path verifies its files first, so a stored file is a checked file.
      packageStatus: !paid ? null : generated && resumeFilesReady ? "complete" : preparing ? "preparing" : "action_needed",
      coverLetter: {
        preparing,
        canPersonalize: stored?.automatic === true,
        included: true,
        available,
        generated,
        generationTrack: stored?.generationTrack ?? resume.generationTrack,
        correctionsRemaining: Number(resume.correctionsRemaining) || 0,
        correctionsExpireAt: typeof resume.correctionsExpireAt === "number" ? resume.correctionsExpireAt : null,
        correctionsExpired: resume.correctionsExpired === true,
        previewUrl: generated ? `/api/resume-builder/resumes/${resumeId}/cover-letter/files/pdf?view=1` : null,
        downloads: paid && generated ? {
          pdf: `/api/resume-builder/resumes/${resumeId}/cover-letter/files/pdf`,
          docx: `/api/resume-builder/resumes/${resumeId}/cover-letter/files/docx`,
        } : null,
        companyName: stored?.context.companyName || "",
        hiringManager: stored?.context.hiringManager || "",
        targetJobTitle,
        needsTargetDetails: !targetJobTitle && !cleanText(userRow.target_job_posting, COVER_JOB_POSTING_MAX_CHARS),
      },
    },
  };
  const headers = new Headers(response.headers);
  headers.delete("Content-Length");
  headers.set("Cache-Control", "no-store");
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(next), { status: response.status, headers });
}

export async function rerenderCoverLetterTheme(
  env: ResumeBuilderEnv,
  resumeId: string,
  theme: TemplateKey,
): Promise<boolean> {
  const record = await env.DB.prepare(
    "SELECT user_id, font, text_size, spacing, accent, template_version FROM resumes WHERE resume_id = ? AND deleted_at IS NULL LIMIT 1",
  ).bind(resumeId).first<{ user_id: string; font?: string; text_size?: string; spacing?: string; accent?: string; template_version?: number }>();
  if (!record || !env.BOOKS) return false;
  const stored = await loadStoredCoverLetter(env, record.user_id, resumeId);
  if (!stored) return false;
  const generationId = crypto.randomUUID();
  const [oldPdf, oldDocx] = await Promise.all([
    findCoverFile(env, record.user_id, resumeId, "cover_pdf"),
    findCoverFile(env, record.user_id, resumeId, "cover_docx"),
  ]);
  const newKeys = [
    `resume-builder/${record.user_id}/${resumeId}/cover-letter/${generationId}/cover_pdf.pdf`,
    `resume-builder/${record.user_id}/${resumeId}/cover-letter/${generationId}/cover_docx.docx`,
  ];
  try {
    const [pdf, docx] = await Promise.all([
      createCoverLetterPdf(stored, theme, false, storedStyle(record, theme)),
      createCoverLetterDocx(stored, theme, storedStyle(record, theme)),
    ]);
    await verifyCoverLetterFiles(stored, { pdf, docx });
    const statements = await Promise.all([
      storeCoverFile(env, record.user_id, resumeId, generationId, "cover_pdf", pdf),
      storeCoverFile(env, record.user_id, resumeId, generationId, "cover_docx", docx),
    ]);
    await env.DB.batch(statements);
    const oldKeys = [oldPdf?.object_key, oldDocx?.object_key].filter((key): key is string => Boolean(key));
    await Promise.allSettled(oldKeys.filter((key) => !newKeys.includes(key)).map((key) => env.BOOKS!.delete(key)));
    return true;
  } catch (error) {
    await Promise.allSettled(newKeys.map((key) => env.BOOKS!.delete(key)));
    throw error;
  }
}
