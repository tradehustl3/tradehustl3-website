import { renderPdfV2, renderDocxV2 } from './resume-layout-v2';
import { defaultStyle, isCareerTrack, type CareerTrack, type ResumeStyle, type TemplateKey } from './resume-templates';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import fontkit from "@pdf-lib/fontkit";
import { degrees, PDFDocument, PDFFont, PDFPage, rgb } from "pdf-lib";
import {
  decodeFont,
  ROBOTO_BOLD_BASE64,
  ROBOTO_ITALIC_BASE64,
  ROBOTO_REGULAR_BASE64,
} from "./roboto-fonts";
import { RESUME_WATERMARK_LOGO_BASE64 } from "./resume-watermark-logo";
import { drawLockedLine, previewBulletJobs, resumePreviewLock, type ResumePreviewLock } from "./resume-preview-lock";
import { presentableSkills } from "./resume-skill-casing";
import { educationLeads, projectAsJob, PROJECTS_HEADING, resumeProjects } from "./resume-projects";

export { educationLeads, projectAsJob, PROJECTS_HEADING, resumeProjects };

export type ResumeCertification = {
  name: string;
  issuer?: string;
  year?: string;
};

export type ResumeExperience = {
  jobTitle: string;
  employer?: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  bullets: string[];
  scope?: string;
};

export type ResumeEducation = {
  credential: string;
  institution: string;
  location?: string;
  year?: string;
};

/**
 * A school, shop, capstone, home or community project the customer described
 * (first-job seekers). Optional: resumes generated before projects existed have
 * none and render exactly as before.
 */
export type ResumeProject = {
  name: string;
  context?: string;
  date?: string;
  bullets: string[];
};

export type GeneratedResume = {
  basics: {
    fullName: string;
    targetTitle: string;
    location?: string;
    phone?: string;
    email?: string;
  };
  summary: string;
  skills: string[];
  certifications: ResumeCertification[];
  experience: ResumeExperience[];
  education: ResumeEducation[];
  additionalInformation: string[];
  projects?: ResumeProject[];
};


// Production resume systems share one verified content object.
// Persisted "plain" and "navy" values remain backward compatible:
// plain = Field Pro, navy = Modern Trade, lead = Lead / Supervisor.
// These three are also the career tracks; design-only templates (Premier,
// Blueprint) are TemplateKey values and render only through the v2 layout.
export type ResumeTheme = CareerTrack;

const TRACK_HEADINGS = {
  summary: { plain: "PROFESSIONAL SUMMARY", navy: "PROFESSIONAL PROFILE", lead: "LEADERSHIP PROFILE" },
  skills: { plain: "CORE SKILLS", navy: "AREAS OF EXPERTISE", lead: "TECHNICAL & OPERATIONS COMPETENCIES" },
  additional: {
    plain: "ADDITIONAL INFORMATION",
    navy: "TECHNICAL TOOLS, SYSTEMS & TRAINING",
    lead: "TECHNICAL EXPERTISE & ADDITIONAL QUALIFICATIONS",
  },
} as const;

const BRAND_BLACK = "111111";
const BRAND_BLACK_RGB = rgb(0x11 / 255, 0x11 / 255, 0x11 / 255);
const BRAND_RED = "D71920";
const BRAND_RED_RGB = rgb(0xd7 / 255, 0x19 / 255, 0x20 / 255);
const BRAND_NAVY = "071A2B";
const BRAND_NAVY_RGB = rgb(0x07 / 255, 0x1a / 255, 0x2b / 255);

function clean(value: string | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function themeAccentHex(theme: ResumeTheme): string {
  if (theme === "navy") return BRAND_RED;
  if (theme === "lead") return BRAND_NAVY;
  return BRAND_BLACK;
}

function sectionHeading(text: string, theme: ResumeTheme): Paragraph {
  const accent = themeAccentHex(theme);
  const size = theme === "lead" ? 23 : theme === "navy" ? 22 : 23;
  const before = theme === "plain" ? 190 : 235;
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    border: {
      bottom: { color: accent, size: theme === "lead" ? 8 : 6, style: BorderStyle.SINGLE },
    },
    spacing: { before, after: theme === "plain" ? 65 : 80 },
    children: [new TextRun({
      text,
      bold: true,
      size,
      font: "Arial",
      color: theme === "plain" ? undefined : accent,
    })],
  });
}

function bullet(text: string, keepNext = false): Paragraph {
  return new Paragraph({
    bullet: { level: 0 },
    keepLines: true,
    keepNext,
    spacing: { after: 40 },
    children: [new TextRun({ text: clean(text), size: 21, font: "Arial" })],
  });
}

function certificationBullet(certification: ResumeCertification): Paragraph {
  const rest = [clean(certification.issuer), clean(certification.year)].filter(Boolean).join(" — ");
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 40 },
    children: [
      new TextRun({ text: clean(certification.name), bold: true, size: 21, font: "Arial" }),
      ...(rest ? [new TextRun({ text: ` — ${rest}`, size: 21, font: "Arial" })] : []),
    ],
  });
}

function headerParagraphs(resume: GeneratedResume, contactLine: string, theme: ResumeTheme): Paragraph[] {
  const centered = theme === "plain";
  const alignment = centered ? AlignmentType.CENTER : AlignmentType.LEFT;
  const accent = themeAccentHex(theme);
  const nameSize = theme === "plain" ? 42 : 46;
  const titleColor = theme === "navy" ? BRAND_RED : theme === "lead" ? BRAND_NAVY : undefined;
  return [
    new Paragraph({
      alignment,
      spacing: { after: theme === "plain" ? 20 : 10 },
      children: [new TextRun({
        text: clean(resume.basics.fullName),
        bold: true,
        size: nameSize,
        font: "Arial",
        color: theme === "lead" ? BRAND_NAVY : undefined,
      })],
    }),
    new Paragraph({
      alignment,
      spacing: { after: 20 },
      children: [new TextRun({
        text: clean(resume.basics.targetTitle),
        bold: theme === "lead",
        size: theme === "lead" ? 26 : 24,
        font: "Arial",
        color: titleColor,
      })],
    }),
    new Paragraph({
      alignment,
      border: centered ? undefined : { bottom: { color: accent, size: 7, style: BorderStyle.SINGLE } },
      spacing: { after: centered ? 145 : 175 },
      children: [new TextRun({ text: contactLine, size: 20, font: "Arial" })],
    }),
  ];
}

export async function createResumeDocx(resume: GeneratedResume, theme: TemplateKey = "plain", generationTrack: ResumeTheme = isCareerTrack(theme) ? theme : "plain", style?: ResumeStyle): Promise<Uint8Array> {
  if (style?.templateVersion === 2) return renderDocxV2(resume, theme, style, generationTrack);
  if (!isCareerTrack(theme)) return renderDocxV2(resume, theme, defaultStyle(theme), generationTrack);
  const contactLine = [
    clean(resume.basics.location),
    clean(resume.basics.phone),
    clean(resume.basics.email),
  ].filter(Boolean).join("  |  ");

  const children: Paragraph[] = [
    ...headerParagraphs(resume, contactLine, theme),
  ];

  const addSummary = (label: string) => {
    children.push(
      sectionHeading(label, theme),
      new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: clean(resume.summary), size: 21, font: "Arial" })],
      }),
    );
  };
  const addSkills = (label: string) => {
    const skillsText = presentableSkills(resume.skills).join("  •  ");
    if (!skillsText) return;
    children.push(
      sectionHeading(label, theme),
      new Paragraph({
        spacing: { after: 80 },
        children: [new TextRun({ text: skillsText, size: 21, font: "Arial" })],
      }),
    );
  };
  const addCertifications = () => {
    if (!resume.certifications.length) return;
    children.push(sectionHeading("CERTIFICATIONS & LICENSES", theme));
    for (const certification of resume.certifications) children.push(certificationBullet(certification));
  };
  const addJobs = (heading: string, jobs: ResumeExperience[]) => {
    if (!jobs.length) return;
    children.push(sectionHeading(heading, theme));
    for (const job of jobs) {
      const dates = [clean(job.startDate), clean(job.endDate)].filter(Boolean).join(" – ");
      const organizationLine = [clean(job.employer), clean(job.location)].filter(Boolean).join(" — ");
      children.push(new Paragraph({
        keepNext: true,
        spacing: { before: theme === "plain" ? 70 : 90, after: 20 },
        children: [
          new TextRun({ text: clean(job.jobTitle), bold: true, size: theme === "lead" ? 23 : 22, font: "Arial" }),
          ...(dates ? [new TextRun({ text: `  |  ${dates}`, size: 21, font: "Arial" })] : []),
        ],
      }));
      if (organizationLine) {
        children.push(new Paragraph({
          keepNext: true,
          spacing: { after: 30 },
          children: [new TextRun({
            text: organizationLine,
            italics: theme !== "lead",
            bold: theme === "lead",
            size: 21,
            font: "Arial",
            color: theme === "lead" ? BRAND_NAVY : undefined,
          })],
        }));
      }
      // Heading and employer line keep with the next paragraph, so they always
      // land with the first bullet. Later bullets flow onto the next page.
      for (const item of job.bullets) children.push(bullet(item));
    }
  };
  const addExperience = () => addJobs(generationTrack === "lead" ? "PROFESSIONAL EXPERIENCE" : "WORK EXPERIENCE", resume.experience);
  const addProjects = () => addJobs(PROJECTS_HEADING, resumeProjects(resume).map(projectAsJob));
  // No work entries: education, then projects, sit where experience would.
  const addWork = () => {
    if (educationLeads(resume)) { addEducation(); addProjects(); return; }
    addExperience();
    addProjects();
  };
  const addLaterEducation = () => { if (!educationLeads(resume)) addEducation(); };
  const addEducation = () => {
    if (!resume.education.length) return;
    children.push(sectionHeading("EDUCATION & TRAINING", theme));
    for (const education of resume.education) {
      children.push(new Paragraph({
        keepNext: true,
        spacing: { before: 60, after: 20 },
        children: [
          new TextRun({ text: clean(education.credential), bold: true, size: 22, font: "Arial" }),
          ...(education.year ? [new TextRun({ text: `  |  ${clean(education.year)}`, size: 21, font: "Arial" })] : []),
        ],
      }));
      children.push(new Paragraph({
        spacing: { after: 40 },
        children: [new TextRun({
          text: [clean(education.institution), clean(education.location)].filter(Boolean).join(" — "),
          italics: true,
          size: 21,
          font: "Arial",
        })],
      }));
    }
  };
  const addAdditional = (label: string) => {
    if (!resume.additionalInformation.length) return;
    children.push(sectionHeading(label, theme));
    for (const item of resume.additionalInformation) children.push(bullet(item));
  };

  if (theme === "navy") {
    addSummary(TRACK_HEADINGS.summary[generationTrack]);
    addSkills(TRACK_HEADINGS.skills[generationTrack]);
    addWork();
    addCertifications();
    addAdditional(TRACK_HEADINGS.additional[generationTrack]);
    addLaterEducation();
  } else if (theme === "lead") {
    addSummary(TRACK_HEADINGS.summary[generationTrack]);
    addSkills(TRACK_HEADINGS.skills[generationTrack]);
    addWork();
    addAdditional(TRACK_HEADINGS.additional[generationTrack]);
    addCertifications();
    addLaterEducation();
  } else {
    addSummary(TRACK_HEADINGS.summary[generationTrack]);
    addSkills(TRACK_HEADINGS.skills[generationTrack]);
    addCertifications();
    addWork();
    addLaterEducation();
    addAdditional(TRACK_HEADINGS.additional[generationTrack]);
  }

  const margin = theme === "plain" ? 864 : theme === "navy" ? 1008 : 1080;
  const document = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Arial", size: 21, color: BRAND_BLACK },
          paragraph: { spacing: { line: theme === "plain" ? 250 : 270 } },
        },
      },
    },
    sections: [{
      properties: {
        page: { margin: { top: margin, right: margin, bottom: margin, left: margin } },
      },
      children,
    }],
  });

  return new Uint8Array(await Packer.toBuffer(document));
}

type PdfWriter = {
  document: PDFDocument;
  page: PDFPage;
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
  y: number;
  theme: ResumeTheme;
  layout: PdfLayout;
  lock?: ResumePreviewLock;
};

const PDF_WIDTH = 612;
const PDF_HEIGHT = 792;

type PdfLayout = {
  margin: number;
  nameSize: number;
  targetSize: number;
  contactSize: number;
  contactAfter: number;
  sectionBefore: number;
  sectionSize: number;
  sectionLineGap: number;
  bodySize: number;
  bodyLineHeight: number;
  bodyAfter: number;
  jobTitleSize: number;
  organizationSize: number;
  bulletSize: number;
  bulletLineHeight: number;
  bulletAfter: number;
  jobAfter: number;
};

const STANDARD_PDF_LAYOUT: PdfLayout = {
  margin: 44,
  nameSize: 22,
  targetSize: 11.8,
  contactSize: 9.7,
  contactAfter: 8,
  sectionBefore: 6,
  sectionSize: 11.6,
  sectionLineGap: 5,
  bodySize: 10.5,
  bodyLineHeight: 12.7,
  bodyAfter: 3,
  jobTitleSize: 10.7,
  organizationSize: 10.4,
  bulletSize: 10.4,
  bulletLineHeight: 12.6,
  bulletAfter: 1.2,
  jobAfter: 1.5,
};

const MODERN_PDF_LAYOUT: PdfLayout = {
  margin: 50,
  nameSize: 24,
  targetSize: 12,
  contactSize: 9.8,
  contactAfter: 12,
  sectionBefore: 8,
  sectionSize: 11.5,
  sectionLineGap: 6,
  bodySize: 10.5,
  bodyLineHeight: 13,
  bodyAfter: 4,
  jobTitleSize: 10.8,
  organizationSize: 10.4,
  bulletSize: 10.4,
  bulletLineHeight: 12.8,
  bulletAfter: 1.5,
  jobAfter: 2,
};

const LEAD_PDF_LAYOUT: PdfLayout = {
  margin: 54,
  nameSize: 25,
  targetSize: 12.5,
  contactSize: 9.8,
  contactAfter: 13,
  sectionBefore: 8,
  sectionSize: 11.6,
  sectionLineGap: 6,
  bodySize: 10.5,
  bodyLineHeight: 13,
  bodyAfter: 4,
  jobTitleSize: 11,
  organizationSize: 10.5,
  bulletSize: 10.4,
  bulletLineHeight: 12.8,
  bulletAfter: 1.5,
  jobAfter: 2,
};

// Used only when measurement proves the complete resume will fit on one page.
const COMPACT_ONE_PAGE_LAYOUT: PdfLayout = {
  margin: 40,
  nameSize: 20,
  targetSize: 11.3,
  contactSize: 9.3,
  contactAfter: 6,
  sectionBefore: 4.5,
  sectionSize: 11,
  sectionLineGap: 4,
  bodySize: 10.2,
  bodyLineHeight: 12.1,
  bodyAfter: 2,
  jobTitleSize: 10.3,
  organizationSize: 10.2,
  bulletSize: 10.2,
  bulletLineHeight: 12.1,
  bulletAfter: 0.8,
  jobAfter: 1,
};

function themeAccentColor(theme: ResumeTheme): ReturnType<typeof rgb> {
  if (theme === "navy") return BRAND_RED_RGB;
  if (theme === "lead") return BRAND_NAVY_RGB;
  return BRAND_BLACK_RGB;
}

function themeSectionTitleColor(theme: ResumeTheme): ReturnType<typeof rgb> {
  if (theme === "navy") return BRAND_RED_RGB;
  if (theme === "lead") return BRAND_NAVY_RGB;
  return rgb(0.03, 0.03, 0.03);
}

function themeBulletColor(theme: ResumeTheme): ReturnType<typeof rgb> {
  return theme === "lead" ? BRAND_NAVY_RGB : rgb(0, 0, 0);
}

function newPdfPage(writer: Pick<PdfWriter, "document">): PDFPage {
  return writer.document.addPage([PDF_WIDTH, PDF_HEIGHT]);
}

function addPage(writer: PdfWriter): void {
  writer.page = newPdfPage(writer);
  writer.y = PDF_HEIGHT - writer.layout.margin;
}

function wrapText(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = clean(text).split(" ").filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && font.widthOfTextAtSize(candidate, size) > width) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function ensureSpace(writer: PdfWriter, height: number): void {
  if (writer.y - height < writer.layout.margin) addPage(writer);
}

function wrappedLineCount(text: string, font: PDFFont, size: number, width: number): number {
  return Math.max(1, wrapText(text, font, size, width).length);
}

function textHeight(writer: PdfWriter, text: string, font: PDFFont, size: number, indent: number, lineHeight: number, after: number): number {
  const width = PDF_WIDTH - writer.layout.margin * 2 - indent;
  return wrappedLineCount(text, font, size, width) * lineHeight + after;
}

function sectionHeight(layout: PdfLayout): number {
  return layout.sectionBefore + layout.sectionSize + 4 + layout.sectionLineGap;
}

function bulletHeight(writer: PdfWriter, text: string): number {
  return textHeight(writer, text, writer.regular, writer.layout.bulletSize, 20, writer.layout.bulletLineHeight, writer.layout.bulletAfter);
}

function certificationHeight(writer: PdfWriter, certification: ResumeCertification): number {
  const rest = [clean(certification.issuer), clean(certification.year)].filter(Boolean).join(" — ");
  const segments = [
    { text: clean(certification.name), font: writer.bold },
    ...(rest ? [{ text: ` — ${rest}`, font: writer.regular }] : []),
  ];
  const lines = wrapSegments(segments, writer.layout.bulletSize, PDF_WIDTH - writer.layout.margin * 2 - 20);
  return Math.max(1, lines.length) * writer.layout.bulletLineHeight + writer.layout.bulletAfter;
}

function jobHeadingHeight(writer: PdfWriter, job: ResumeExperience, continued = false): number {
  const dates = [job.startDate, job.endDate].map(clean).filter(Boolean).join(" – ");
  const title = [job.jobTitle, dates].filter(Boolean).join("  |  ") + (continued ? "  (continued)" : "");
  const organization = [job.employer, job.location].map(clean).filter(Boolean).join(" — ");
  return textHeight(writer, title, writer.bold, writer.layout.jobTitleSize, 0, writer.layout.bodyLineHeight, 0)
    + (organization
      ? textHeight(writer, organization, writer.italic, writer.layout.organizationSize, 0, writer.layout.bodyLineHeight, 1)
      : 0);
}

function jobHeight(writer: PdfWriter, job: ResumeExperience): number {
  return jobHeadingHeight(writer, job)
    + job.bullets.reduce((height, item) => height + bulletHeight(writer, item), 0)
    + writer.layout.jobAfter;
}

function educationHeight(writer: PdfWriter, education: ResumeEducation): number {
  const heading = [education.credential, education.year].map(clean).filter(Boolean).join("  |  ");
  const organization = [education.institution, education.location].map(clean).filter(Boolean).join(" — ");
  return textHeight(writer, heading, writer.bold, writer.layout.jobTitleSize, 0, writer.layout.bodyLineHeight, 0)
    + textHeight(writer, organization, writer.italic, writer.layout.organizationSize, 0, writer.layout.bodyLineHeight, 1);
}

function resumeHeight(writer: PdfWriter, resume: GeneratedResume): number {
  let height = writer.layout.nameSize * 1.3
    + writer.layout.targetSize * 1.3
    + writer.layout.contactSize * 1.3
    + writer.layout.contactAfter;

  height += sectionHeight(writer.layout)
    + textHeight(writer, resume.summary, writer.regular, writer.layout.bodySize, 0, writer.layout.bodyLineHeight, writer.layout.bodyAfter);

  if (resume.certifications.length) {
    height += sectionHeight(writer.layout)
      + resume.certifications.reduce((total, certification) => total + certificationHeight(writer, certification), 0);
  }

  height += sectionHeight(writer.layout)
    + textHeight(
      writer,
      presentableSkills(resume.skills).join("  •  "),
      writer.regular,
      writer.layout.bodySize,
      0,
      writer.layout.bodyLineHeight,
      writer.layout.bodyAfter,
    );

  if (resume.experience.length) {
    height += sectionHeight(writer.layout)
      + resume.experience.reduce((total, job) => total + jobHeight(writer, job), 0);
  }

  const projects = resumeProjects(resume).map(projectAsJob);
  if (projects.length) {
    height += sectionHeight(writer.layout)
      + projects.reduce((total, job) => total + jobHeight(writer, job), 0);
  }

  if (resume.education.length) {
    height += sectionHeight(writer.layout)
      + resume.education.reduce((total, education) => total + educationHeight(writer, education), 0);
  }

  if (resume.additionalInformation.length) {
    height += sectionHeight(writer.layout)
      + resume.additionalInformation.reduce((total, item) => total + bulletHeight(writer, item), 0);
  }

  return height;
}

function onePageCapacity(layout: PdfLayout): number {
  return PDF_HEIGHT - layout.margin * 2;
}

function writeLines(
  writer: PdfWriter,
  text: string,
  options: { font?: PDFFont; size?: number; indent?: number; lineHeight?: number; after?: number; color?: ReturnType<typeof rgb>; locked?: boolean } = {},
): void {
  const font = options.font ?? writer.regular;
  const size = options.size ?? 10.5;
  const indent = options.indent ?? 0;
  const lineHeight = options.lineHeight ?? size * 1.25;
  const after = options.after ?? 4;
  const lines = wrapText(text, font, size, PDF_WIDTH - writer.layout.margin * 2 - indent);
  ensureSpace(writer, Math.max(1, lines.length) * lineHeight + after);
  for (const line of lines) {
    if (options.locked) {
      drawLockedLine(writer.page, line, { x: writer.layout.margin + indent, baseline: writer.y - size, font, size });
    } else {
      writer.page.drawText(line, {
        x: writer.layout.margin + indent,
        y: writer.y - size,
        size,
        font,
        color: options.color ?? rgb(0.07, 0.07, 0.07),
      });
    }
    writer.y -= lineHeight;
  }
  writer.y -= after;
}

function writeCentered(writer: PdfWriter, text: string, font: PDFFont, size: number, after: number, color = rgb(0.05, 0.05, 0.05)): void {
  ensureSpace(writer, size * 1.3 + after);
  const width = font.widthOfTextAtSize(clean(text), size);
  writer.page.drawText(clean(text), {
    x: Math.max(writer.layout.margin, (PDF_WIDTH - width) / 2),
    y: writer.y - size,
    size,
    font,
    color,
  });
  writer.y -= size * 1.3 + after;
}

function writeLeft(writer: PdfWriter, text: string, font: PDFFont, size: number, after: number, color = rgb(0.05, 0.05, 0.05)): void {
  ensureSpace(writer, size * 1.3 + after);
  writer.page.drawText(clean(text), {
    x: writer.layout.margin,
    y: writer.y - size,
    size,
    font,
    color,
  });
  writer.y -= size * 1.3 + after;
}

function writeSection(writer: PdfWriter, title: string, firstContentHeight = 0): void {
  ensureSpace(writer, sectionHeight(writer.layout) + firstContentHeight);
  writer.y -= writer.layout.sectionBefore;
  writer.page.drawText(title, {
    x: writer.layout.margin,
    y: writer.y - writer.layout.sectionSize,
    size: writer.layout.sectionSize,
    font: writer.bold,
    color: themeSectionTitleColor(writer.theme),
  });
  writer.y -= writer.layout.sectionSize + 4;
  writer.page.drawLine({
    start: { x: writer.layout.margin, y: writer.y },
    end: { x: PDF_WIDTH - writer.layout.margin, y: writer.y },
    thickness: 0.9,
    color: themeAccentColor(writer.theme),
  });
  writer.y -= writer.layout.sectionLineGap;
}

function writeBullet(writer: PdfWriter, text: string, locked = false): void {
  ensureSpace(writer, bulletHeight(writer, text));
  writer.page.drawText("•", { x: writer.layout.margin + 7, y: writer.y - writer.layout.bulletSize, size: writer.layout.bulletSize, font: writer.regular, color: themeBulletColor(writer.theme) });
  writeLines(writer, text, { indent: 20, size: writer.layout.bulletSize, lineHeight: writer.layout.bulletLineHeight, after: writer.layout.bulletAfter, locked });
}

function wrapSegments(
  segments: { text: string; font: PDFFont }[],
  size: number,
  width: number,
): { text: string; font: PDFFont }[][] {
  const words: { text: string; font: PDFFont }[] = [];
  for (const segment of segments) {
    const cleaned = clean(segment.text);
    if (!cleaned) continue;
    for (const word of cleaned.split(" ")) words.push({ text: word, font: segment.font });
  }
  const lines: { text: string; font: PDFFont }[][] = [];
  let current: { text: string; font: PDFFont }[] = [];
  let currentWidth = 0;
  for (const word of words) {
    const spaceWidth = current.length ? current[current.length - 1].font.widthOfTextAtSize(" ", size) : 0;
    const wordWidth = word.font.widthOfTextAtSize(word.text, size);
    if (current.length && currentWidth + spaceWidth + wordWidth > width) {
      lines.push(current);
      current = [word];
      currentWidth = wordWidth;
    } else {
      current.push(word);
      currentWidth += spaceWidth + wordWidth;
    }
  }
  if (current.length) lines.push(current);
  return lines;
}

function writeCertificationBullet(writer: PdfWriter, certification: ResumeCertification): void {
  const size = writer.layout.bulletSize;
  const indent = 20;
  const lineHeight = writer.layout.bulletLineHeight;
  const rest = [clean(certification.issuer), clean(certification.year)].filter(Boolean).join(" — ");
  const segments = [
    { text: clean(certification.name), font: writer.bold },
    ...(rest ? [{ text: ` — ${rest}`, font: writer.regular }] : []),
  ];
  const lines = wrapSegments(segments, size, PDF_WIDTH - writer.layout.margin * 2 - indent);
  ensureSpace(writer, Math.max(1, lines.length) * lineHeight + writer.layout.bulletAfter);
  writer.page.drawText("•", { x: writer.layout.margin + 7, y: writer.y - size, size, font: writer.regular, color: themeBulletColor(writer.theme) });
  for (const line of lines) {
    let x = writer.layout.margin + indent;
    for (const word of line) {
      writer.page.drawText(word.text, { x, y: writer.y - size, size, font: word.font, color: rgb(0.07, 0.07, 0.07) });
      x += word.font.widthOfTextAtSize(`${word.text} `, size);
    }
    writer.y -= lineHeight;
  }
  writer.y -= writer.layout.bulletAfter;
}

function writeJobHeading(writer: PdfWriter, job: ResumeExperience, continued = false): void {
  const dates = [job.startDate, job.endDate].map(clean).filter(Boolean).join(" – ");
  const continuedLabel = continued ? "  (continued)" : "";
  const organizationLine = [job.employer, job.location].map(clean).filter(Boolean).join(" — ");
  writeLines(writer, `${[job.jobTitle, dates].filter(Boolean).join("  |  ")}${continuedLabel}`, {
    font: writer.bold,
    size: writer.layout.jobTitleSize,
    lineHeight: writer.layout.bodyLineHeight,
    after: 0,
  });
  if (organizationLine) {
    writeLines(writer, organizationLine, {
      font: writer.italic,
      size: writer.layout.organizationSize,
      lineHeight: writer.layout.bodyLineHeight,
      after: 1,
    });
  }
}

// Reserve room for the heading, employer line, and first bullet so a heading is
// never orphaned; later bullets flow onto the next page under a "(continued)" heading.
function writeJob(writer: PdfWriter, job: ResumeExperience, jobIndex: number): void {
  const firstBulletHeight = job.bullets.length ? bulletHeight(writer, job.bullets[0]) : 0;
  ensureSpace(writer, jobHeadingHeight(writer, job) + firstBulletHeight);

  writeJobHeading(writer, job);
  job.bullets.forEach((item, bulletIndex) => {
    const height = bulletHeight(writer, item);
    if (writer.y - height < writer.layout.margin) {
      addPage(writer);
      writeJobHeading(writer, job, true);
    }
    writeBullet(writer, item, writer.lock?.bulletLocked(jobIndex, bulletIndex) ?? false);
  });
  writer.y -= writer.layout.jobAfter;
}

export async function createResumePdf(resume: GeneratedResume, watermarked = false, theme: TemplateKey = "plain", generationTrack: ResumeTheme = isCareerTrack(theme) ? theme : "plain", style?: ResumeStyle): Promise<Uint8Array> {
  if (style?.templateVersion === 2) return renderPdfV2(resume, theme, style, watermarked, generationTrack);
  if (!isCareerTrack(theme)) return renderPdfV2(resume, theme, defaultStyle(theme), watermarked, generationTrack);
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const baseLayout = theme === "navy" ? MODERN_PDF_LAYOUT : theme === "lead" ? LEAD_PDF_LAYOUT : STANDARD_PDF_LAYOUT;
  const writer: PdfWriter = {
    document,
    page: newPdfPage({ document }),
    regular: await document.embedFont(decodeFont(ROBOTO_REGULAR_BASE64), { subset: true }),
    bold: await document.embedFont(decodeFont(ROBOTO_BOLD_BASE64), { subset: true }),
    italic: await document.embedFont(decodeFont(ROBOTO_ITALIC_BASE64), { subset: true }),
    y: PDF_HEIGHT - baseLayout.margin,
    theme,
    layout: baseLayout,
    // Only the unpaid watermarked preview locks content (resume-preview-lock.ts).
    lock: watermarked ? resumePreviewLock(previewBulletJobs(resume)) : undefined,
  };

  const standardHeight = resumeHeight(writer, resume);
  if (standardHeight > onePageCapacity(baseLayout)) {
    writer.layout = COMPACT_ONE_PAGE_LAYOUT;
    const compactHeight = resumeHeight(writer, resume);
    if (compactHeight > onePageCapacity(COMPACT_ONE_PAGE_LAYOUT)) writer.layout = baseLayout;
  }
  writer.y = PDF_HEIGHT - writer.layout.margin;

  const contactLine = [resume.basics.location, resume.basics.phone, resume.basics.email].map(clean).filter(Boolean).join("  |  ");
  if (theme === "plain") {
    writeCentered(writer, resume.basics.fullName, writer.bold, writer.layout.nameSize, 0);
    writeCentered(writer, resume.basics.targetTitle, writer.regular, writer.layout.targetSize, 0);
    writeCentered(writer, contactLine, writer.regular, writer.layout.contactSize, writer.layout.contactAfter);
  } else {
    const nameColor = theme === "lead" ? BRAND_NAVY_RGB : rgb(0.05, 0.05, 0.05);
    const titleColor = theme === "navy" ? BRAND_RED_RGB : BRAND_NAVY_RGB;
    writeLeft(writer, resume.basics.fullName, writer.bold, writer.layout.nameSize, 0, nameColor);
    writeLeft(writer, resume.basics.targetTitle, theme === "lead" ? writer.bold : writer.regular, writer.layout.targetSize, 0, titleColor);
    writeLeft(writer, contactLine, writer.regular, writer.layout.contactSize, 4);
    writer.page.drawLine({
      start: { x: writer.layout.margin, y: writer.y },
      end: { x: PDF_WIDTH - writer.layout.margin, y: writer.y },
      thickness: theme === "lead" ? 1.4 : 1,
      color: themeAccentColor(theme),
    });
    writer.y -= writer.layout.contactAfter;
  }

  const addSummary = (label: string) => {
    const height = textHeight(writer, resume.summary, writer.regular, writer.layout.bodySize, 0, writer.layout.bodyLineHeight, writer.layout.bodyAfter);
    writeSection(writer, label, height);
    writeLines(writer, resume.summary, { size: writer.layout.bodySize, lineHeight: writer.layout.bodyLineHeight, after: writer.layout.bodyAfter });
  };
  const addSkills = (label: string) => {
    const skillsText = presentableSkills(resume.skills).join("  •  ");
    if (!skillsText) return;
    const height = textHeight(writer, skillsText, writer.regular, writer.layout.bodySize, 0, writer.layout.bodyLineHeight, writer.layout.bodyAfter);
    writeSection(writer, label, height);
    writeLines(writer, skillsText, { size: writer.layout.bodySize, lineHeight: writer.layout.bodyLineHeight, after: writer.layout.bodyAfter });
  };
  const addCertifications = () => {
    if (!resume.certifications.length) return;
    writeSection(writer, "CERTIFICATIONS & LICENSES", certificationHeight(writer, resume.certifications[0]));
    for (const certification of resume.certifications) writeCertificationBullet(writer, certification);
  };
  // `firstIndex` continues the preview lock's job numbering, so project bullets
  // lock the same way job bullets do.
  const writeJobs = (heading: string, jobs: ResumeExperience[], firstIndex: number) => {
    if (!jobs.length) return;
    const firstJob = jobs[0];
    const firstJobIntro = jobHeadingHeight(writer, firstJob) + (firstJob.bullets.length ? bulletHeight(writer, firstJob.bullets[0]) : 0);
    writeSection(writer, heading, firstJobIntro);
    jobs.forEach((job, jobIndex) => writeJob(writer, job, firstIndex + jobIndex));
  };
  const addExperience = () => writeJobs(generationTrack === "lead" ? "PROFESSIONAL EXPERIENCE" : "WORK EXPERIENCE", resume.experience, 0);
  const addProjects = () => writeJobs(PROJECTS_HEADING, resumeProjects(resume).map(projectAsJob), resume.experience.length);
  const addWork = () => {
    if (educationLeads(resume)) { addEducation(); addProjects(); return; }
    addExperience();
    addProjects();
  };
  const addLaterEducation = () => { if (!educationLeads(resume)) addEducation(); };
  const addEducation = () => {
    if (!resume.education.length) return;
    writeSection(writer, "EDUCATION & TRAINING", educationHeight(writer, resume.education[0]));
    for (const education of resume.education) {
      ensureSpace(writer, educationHeight(writer, education));
      writeLines(writer, [education.credential, education.year].map(clean).filter(Boolean).join("  |  "), { font: writer.bold, size: writer.layout.jobTitleSize, lineHeight: writer.layout.bodyLineHeight, after: 0 });
      writeLines(writer, [education.institution, education.location].map(clean).filter(Boolean).join(" — "), { font: writer.italic, size: writer.layout.organizationSize, lineHeight: writer.layout.bodyLineHeight, after: 1 });
    }
  };
  const addAdditional = (label: string) => {
    if (!resume.additionalInformation.length) return;
    writeSection(writer, label, bulletHeight(writer, resume.additionalInformation[0]));
    for (const item of resume.additionalInformation) writeBullet(writer, item, writer.lock?.additionalLocked ?? false);
  };

  if (theme === "navy") {
    addSummary(TRACK_HEADINGS.summary[generationTrack]);
    addSkills(TRACK_HEADINGS.skills[generationTrack]);
    addWork();
    addCertifications();
    addAdditional(TRACK_HEADINGS.additional[generationTrack]);
    addLaterEducation();
  } else if (theme === "lead") {
    addSummary(TRACK_HEADINGS.summary[generationTrack]);
    addSkills(TRACK_HEADINGS.skills[generationTrack]);
    addWork();
    addAdditional(TRACK_HEADINGS.additional[generationTrack]);
    addCertifications();
    addLaterEducation();
  } else {
    addSummary(TRACK_HEADINGS.summary[generationTrack]);
    addSkills(TRACK_HEADINGS.skills[generationTrack]);
    addCertifications();
    addWork();
    addLaterEducation();
    addAdditional(TRACK_HEADINGS.additional[generationTrack]);
  }

  if (watermarked) {
    const watermarkLogo = await document.embedPng(decodeFont(RESUME_WATERMARK_LOGO_BASE64));
    for (const page of document.getPages()) {
      page.drawImage(watermarkLogo, {
        x: 48,
        y: 225,
        width: 515,
        height: 344,
        rotate: degrees(28),
        opacity: 0.18,
      });
      page.drawText("PREVIEW — PAY $9.99 TO REMOVE WATERMARK", {
        x: 58,
        y: 82,
        size: 18,
        font: writer.bold,
        color: BRAND_BLACK_RGB,
        rotate: degrees(28),
        opacity: 0.34,
      });
    }
  }

  return document.save();
}
