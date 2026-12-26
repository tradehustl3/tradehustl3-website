# Resumes for first-job seekers

A Customer with little or no paid work (a student fresh out of school, someone who does side jobs but never held a payroll job) should still get a strong resume. Strong means we ask better questions and present what they really did well. It never means filling gaps: no employer, title, date, certification, tool, duty, metric or honor is added that the Customer did not give.

## What was wrong before

- The guided wizard had nowhere to describe a shop project, capstone, lab install or work done for family and neighbors. The only places were "Education & apprenticeships" and "Other relevant details" (free text).
- The resume had no projects section. With no jobs, the page was summary, skills, education and additional information.
- Awards, volunteer work and other lines typed in "Other relevant details" were checked against safety, credentials and education only, so the repair step removed them from the resume even when they were the Customer's own words (`additionalInformation` sources did not include `additionalDetails`).

## Intake (wizard, work history step)

Shown first for "No paid experience yet" and "Less than 1 year"; shown after the jobs, marked optional, for everyone else.

- **Projects** (up to 4): name, where it was done, when, what you did (required once a project is started, 3+ words), tools and equipment used. Saved as top-level `projects` in the intake.
- **Honors, awards and class rank**: free text, saved as top-level `honors`.
- **Add a side job or paid gig**: adds a work entry with employment type "Side work". Side work is real work and stays in experience under the title the Customer gives.
- Education keeps its free-text field, with a clearer example of program, school and finished or expected date.

The Interview session (HVAC, behind its flag) has its own work-history and education steps and does not ask about projects yet. That is a follow-up for the interview tickets.

## Facts and checks

- `canonicalSourceRecord` (worker/resume-quality.ts) reads `projects`, `honors` and the lines of `additionalDetails`. The fact catalog gets `projects.N.name|context|date|bullets.M|tools.M` (tagged with `projectIndex`) and `honors.N`.
- A generated project must match a Customer project by name, keep its place and date, and every bullet must be supported by that project's own facts. A general skill is not proof it was used on a given project (fail closed). An invented project, an invented claim or a changed place is `unsupported_project`; a dropped one is `missing_project`.
- A project bullet's claim source must cite a fact of that same project.
- Numbers in project bullets go through the numeric guard as their own "projects" section. Honors numbers ("1st in a class of 24") are allowed in additional information and the summary only as the Customer gave them.
- Repair and the final gate rebuild projects from the intake: the Customer's names, places and dates, the model's supported bullets, and any of the Customer's lines the model dropped. Nothing else.
- A described project counts as hands-on evidence for the intake check, so a student with a real project and two real tools can build a resume.

## Resume layout

- New optional `projects` section on the generated resume, heading "HANDS-ON PROJECTS" ("PROJECTS" in Executive's side labels). Each project prints like a job: name, then place, then date, then bullets.
- Projects sit right after experience in every look. With no jobs, education moves up to where experience sits, then projects, so the Customer leads with school. Sidebar keeps education in its rail.
- Same order and content in PDF and DOCX, in the v2 looks and the legacy (v1) renderer.
- The watermarked preview locks project bullets the same way as job bullets.
- A resume with no projects renders exactly as before; resumes generated before this change have no `projects` key and are read and drawn unchanged.

## Not changed

Checkout, the $9.99 Unlock, entitlements and AI corrections. Changing the template still never uses a correction. Template, track and style rules are unchanged.

## Rollback

Revert the code. Intakes saved as version 3 then hold `projects` and `honors` the old code does not read: the wizard ignores them, and the old prompt sees them in ORIGINAL INTAKE without a projects section, so any project the model put in experience is caught by the existing job check and repaired. Open pages with the new code would send version 3 to an old server, which refuses it with "Refresh the page and try again." and stores nothing. Generated resumes with a `projects` key render without that section on the old code.
