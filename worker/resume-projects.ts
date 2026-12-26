/**
 * Projects on a resume (first-job seekers): school, shop, capstone, home or
 * community work the customer described. Shared by both renderers and the
 * fact checks, kept apart so neither renderer imports the other.
 */
import type { GeneratedResume, ResumeExperience, ResumeProject } from "./resume-documents";

/** Section heading for projects in every look and format (ATS parsers know "projects"). */
export const PROJECTS_HEADING = "HANDS-ON PROJECTS";

export function resumeProjects(resume: Pick<GeneratedResume, "projects">): ResumeProject[] {
  return Array.isArray(resume.projects) ? resume.projects : [];
}

/** A project laid out like a job: name as the title, where it was done as the organization line. */
export function projectAsJob(project: ResumeProject): ResumeExperience {
  return { jobTitle: project.name, employer: project.context, endDate: project.date, bullets: project.bullets };
}

/**
 * True when the customer has no work entries: their education then comes before
 * projects, because school is their strongest credential. Content-driven, so PDF
 * and DOCX follow the same order.
 */
export function educationLeads(resume: GeneratedResume): boolean {
  return resume.experience.length === 0 && resume.education.length > 0 && resumeProjects(resume).length > 0;
}
