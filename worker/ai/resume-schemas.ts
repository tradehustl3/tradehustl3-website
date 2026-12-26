import type { ModelSchema } from "./model-schema";

export const RESUME_IMPORT_SCHEMA = {
  type: "OBJECT",
  required: ["contact", "roles", "fieldValue"],
  properties: {
    trade: { type: "STRING" },
    experienceLevel: { type: "STRING" },
    targetJobTitle: { type: "STRING" },
    contact: {
      type: "OBJECT",
      properties: {
        fullName: { type: "STRING" },
        email: { type: "STRING" },
        phone: { type: "STRING" },
        cityState: { type: "STRING" },
      },
    },
    summaryNotes: { type: "STRING" },
    roles: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: [
          "employer", "jobTitle", "location", "employmentType", "startDate", "endDate", "current",
          "responsibilities", "equipment", "systems", "workPerformed", "leadership", "workOrders", "measurable",
        ],
        properties: {
          employer: { type: "STRING" },
          jobTitle: { type: "STRING" },
          location: { type: "STRING" },
          employmentType: { type: "STRING" },
          startDate: { type: "STRING" },
          endDate: { type: "STRING" },
          current: { type: "BOOLEAN" },
          responsibilities: { type: "STRING" },
          equipment: { type: "STRING" },
          systems: { type: "STRING" },
          workPerformed: { type: "STRING" },
          leadership: { type: "STRING" },
          workOrders: { type: "STRING" },
          measurable: { type: "STRING" },
        },
      },
    },
    fieldValue: {
      type: "OBJECT",
      properties: {
        certifications: { type: "ARRAY", items: { type: "STRING" } },
        licenses: { type: "STRING" },
        tools: { type: "ARRAY", items: { type: "STRING" } },
        equipmentSystems: { type: "ARRAY", items: { type: "STRING" } },
        technicalSkills: { type: "ARRAY", items: { type: "STRING" } },
        software: { type: "ARRAY", items: { type: "STRING" } },
        safety: { type: "ARRAY", items: { type: "STRING" } },
      },
    },
    education: { type: "STRING" },
    additionalDetails: { type: "STRING" },
  },
} as const satisfies ModelSchema;

export const RESUME_SCHEMA = {
  type: "OBJECT",
  required: ["basics", "summary", "skills", "certifications", "experience", "education", "additionalInformation", "claimSources"],
  properties: {
    basics: {
      type: "OBJECT",
      required: ["fullName", "targetTitle"],
      properties: {
        fullName: { type: "STRING" },
        targetTitle: { type: "STRING" },
        location: { type: "STRING" },
        phone: { type: "STRING" },
        email: { type: "STRING" },
      },
    },
    summary: { type: "STRING" },
    skills: { type: "ARRAY", items: { type: "STRING" } },
    certifications: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["name"],
        properties: {
          name: { type: "STRING" },
          issuer: { type: "STRING" },
          year: { type: "STRING" },
        },
      },
    },
    experience: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["jobTitle", "bullets"],
        properties: {
          jobTitle: { type: "STRING" },
          employer: { type: "STRING" },
          location: { type: "STRING" },
          startDate: { type: "STRING" },
          endDate: { type: "STRING" },
          bullets: { type: "ARRAY", items: { type: "STRING" } },
        },
      },
    },
    education: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["credential", "institution"],
        properties: {
          credential: { type: "STRING" },
          institution: { type: "STRING" },
          location: { type: "STRING" },
          year: { type: "STRING" },
        },
      },
    },
    additionalInformation: { type: "ARRAY", items: { type: "STRING" } },
    projects: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["name", "bullets"],
        properties: {
          name: { type: "STRING" },
          context: { type: "STRING" },
          date: { type: "STRING" },
          bullets: { type: "ARRAY", items: { type: "STRING" } },
        },
      },
    },
    claimSources: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        required: ["claimPath", "sourceFactIds"],
        properties: {
          claimPath: { type: "STRING" },
          sourceFactIds: { type: "ARRAY", items: { type: "STRING" } },
        },
      },
    },
  },
} as const satisfies ModelSchema;
