import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { handleResumeBuilderRoute } from "../../worker/resume-builder";
import type { GeneratedResume } from "../../worker/resume-documents";
import type { CareerTrack } from "../../worker/resume-templates";
import { sqliteD1, seedSession, TEST_SESSION } from "./sqlite-d1";
export type Profile = { id: string; track: CareerTrack; legacy?: CareerTrack; resume: GeneratedResume };
const contact = (name: "Jane Doe" | "John Doe", targetTitle: string) => ({ fullName: name, targetTitle, email: name === "Jane Doe" ? "jane.doe@example.com" : "john.doe@example.com", phone: name === "Jane Doe" ? "202-555-0102" : "202-555-0101" });
const employer = "Example Mechanical Training LLC";
const demo = "Sample Resume — For Demonstration Purposes Only";
export const profiles: Profile[] = [
  { id: "student", track: "plain", resume: {
    basics: contact("Jane Doe", "HVAC Apprentice"), summary: "Trade student with practical lab training in HVAC equipment and electrical measurements.", skills: ["Multimeter", "Safety", "Brazing"], certifications: [], experience: [],
    education: [{ credential: "HVAC Technology Certificate", institution: "Example Trade Training School" }], additionalInformation: [demo],
  } },
  { id: "experienced-hvac", track: "navy", resume: {
    basics: contact("John Doe", "HVAC Service Technician"), summary: "HVAC technician with experience troubleshooting rooftop units and split systems.", skills: ["Refrigerant recovery", "Electrical troubleshooting", "Multimeter"], certifications: [{ name: "EPA Section 608 Universal Certification" }, { name: "HVAC Excellence Professional Technician (illustrative)" }],
    experience: [{ jobTitle: "HVAC Service Technician", employer, startDate: "Jan 2020", endDate: "Dec 2025", bullets: ["Diagnosed rooftop units and split systems.", "Recovered refrigerant and checked equipment operation.", "Documented service findings and preventive maintenance."] }],
    education: [{ credential: "HVAC Technology Certificate", institution: "Example Trade Training School" }], additionalInformation: [demo],
  } },
  { id: "supervisor", track: "lead", resume: {
    basics: contact("Jane Doe", "Maintenance Supervisor"), summary: "Maintenance supervisor with experience coordinating trades, work orders and equipment maintenance.", skills: ["Team supervision", "Work order management", "Preventive maintenance"], certifications: [{ name: "EPA Section 608 Universal Certification" }], experience: [{ jobTitle: "Maintenance Supervisor", employer: "Example Facilities Services LLC", startDate: "Feb 2018", endDate: "Nov 2025", bullets: ["Coordinated maintenance work orders and safety processes.", "Planned maintenance schedules and assigned tasks.", "Reviewed repairs for completed work orders and trained staff."] }],
    education: [{ credential: "Facilities Maintenance Certificate", institution: "Example Trade Training School" }], additionalInformation: [demo],
  } },
  { id: "returning", track: "lead", legacy: "lead", resume: {
    basics: contact("John Doe", "Maintenance Lead"), summary: "Maintenance lead with experience in building systems and preventive maintenance.", skills: ["Work order management", "HVAC systems", "Safety"], certifications: [{ name: "EPA Section 608 Universal Certification" }], experience: [{ jobTitle: "Maintenance Lead", employer: "Example Facilities Services LLC", startDate: "Mar 2010", endDate: "Dec 2019", bullets: ["Reviewed maintenance requests and assigned work.", "Completed building equipment preventive maintenance."] }],
    education: [{ credential: "Facilities Maintenance Certificate", institution: "Example Trade Training School" }], additionalInformation: [demo],
  } },
];

export async function setup(profile: Profile) {
  const { DB, sqlite } = sqliteD1();
  seedSession(sqlite, "owner", profile.resume.basics.email);
  const otherCookie = "CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC";
  sqlite.prepare("INSERT INTO users (user_id,email,full_name) VALUES ('other',?,?)").run("other@example.com", "John Doe");
  sqlite.prepare("INSERT INTO sessions (session_hash,user_id,expires_at) VALUES (?,'other',?)").run(createHash("sha256").update(otherCookie).digest("hex"), Math.floor(Date.now()/1000)+3600);
  const initialTheme = profile.legacy ?? "plain";
  const intake = { contact: { fullName: profile.resume.basics.fullName, email: profile.resume.basics.email, phone: profile.resume.basics.phone }, career: { summaryNotes: profile.resume.summary }, fieldValue: { technicalSkills: profile.resume.skills, certifications: profile.resume.certifications.map(item => item.name) }, targetJob: { title: profile.resume.basics.targetTitle }, experience: profile.resume.experience.map(role => ({ ...role, responsibilities: role.bullets.join("\n") })) };
  sqlite.prepare("INSERT INTO resumes (resume_id,user_id,trade,title,intake_json,generated_json,status,theme,generation_track,template_version) VALUES ('r','owner','HVAC & Refrigeration',?,?,?,'ready',?,?,?)").run(profile.resume.basics.targetTitle, JSON.stringify(intake), JSON.stringify(profile.resume), initialTheme, profile.track, profile.legacy ? 1 : 2);
  const objects = new Map<string,Uint8Array>();
  const BOOKS = { async get(key: string) { const b = objects.get(key); return b ? { body: b, text: async () => new TextDecoder().decode(b) } : null; }, async put(key: string,b: Uint8Array) { objects.set(key,b); }, async delete(key: string) { objects.delete(key); } } as unknown as R2Bucket;
  const cover = { basics: profile.resume.basics, targetJobTitle: profile.resume.basics.targetTitle, date: "December 1, 2026", salutation: "Dear Hiring Manager,", paragraphs: ["I am interested in the advertised position.", "My experience includes training and the work listed in my resume."], closing: "Sincerely,", context: { targetJobTitle: profile.resume.basics.targetTitle, companyName: "", hiringManager: "", jobPosting: "" }, generationTrack: profile.track };
  const coverBytes = new TextEncoder().encode(JSON.stringify(cover));
  const coverKey = "local/cover.json";
  objects.set(coverKey,coverBytes);
  sqlite.prepare("INSERT INTO resume_files (file_id,resume_id,user_id,format,object_key,byte_size,sha256) VALUES ('c','r','owner','cover_json',?,?,?)").run(coverKey, coverBytes.byteLength, createHash("sha256").update(coverBytes).digest("hex"));
  const deps = { geminiFetch: (async () => { throw new Error("QA must never call a model"); }) as typeof fetch };
  const env = { DB, BOOKS };
  const call = (method: string, suffix = "", body?: object, session: string | null = TEST_SESSION) => handleResumeBuilderRoute(new Request("https://tradehustl3.com/api/resume-builder/resumes/r"+suffix, { method, headers: { Cookie: session ? "tradehustl3_resume_session="+session : "", Origin: "https://tradehustl3.com", "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) }),env,deps);
  const status = async () => { const r = await call("GET"); assert.equal(r?.status,200); return (await r!.json() as { resume: Record<string, unknown> }).resume; };
  return { sqlite, call, status, otherCookie };
}

