/**
 * U.S. Bureau of Labor Statistics figures used on the homepage and Resource
 * Center. Each value is quoted from the linked Occupational Outlook Handbook
 * page (2025–35 projections; wages are May 2025 medians).
 *
 * The HVAC and electrician occupations sit inside the broader groups, so these
 * numbers must never be summed or presented as a combined total.
 */

export type LaborMarketFact = {
  id: string;
  label: string;
  annualOpenings: number;
  /** Projected 2025–35 growth in percent, when BLS states one. */
  growthPercent?: number;
  /** Median annual wage, May 2025, when shown. */
  medianPay?: number;
  sourceUrl: string;
};

export const LABOR_MARKET_PERIOD = "2025–2035";
export const LABOR_MARKET_CHECKED_ON = "2026-10-21";

export const LABOR_MARKET_FACTS: readonly LaborMarketFact[] = [
  {
    id: "construction-extraction",
    label: "construction & extraction occupations",
    annualOpenings: 587_000,
    medianPay: 59_540,
    sourceUrl: "https://www.bls.gov/ooh/construction-and-extraction/",
  },
  {
    id: "installation-maintenance-repair",
    label: "installation, maintenance & repair occupations",
    annualOpenings: 569_000,
    medianPay: 59_620,
    sourceUrl: "https://www.bls.gov/ooh/installation-maintenance-and-repair/",
  },
  {
    id: "electricians",
    label: "electricians",
    annualOpenings: 72_700,
    growthPercent: 9,
    sourceUrl: "https://www.bls.gov/ooh/construction-and-extraction/electricians.htm",
  },
  {
    id: "hvacr",
    label: "HVAC & refrigeration mechanics and installers",
    annualOpenings: 40_600,
    growthPercent: 11,
    sourceUrl: "https://www.bls.gov/ooh/installation-maintenance-and-repair/heating-air-conditioning-and-refrigeration-mechanics-and-installers.htm",
  },
];

/**
 * Occupational Employment and Wage Statistics (OEWS), May 2025 national
 * estimates, read from the official BLS Public Data API on OEWS_CHECKED_ON.
 * Series IDs: OEUN0000000000000 + SOC code + datatype (01 employment,
 * 08 hourly median, 13 annual median). Used by the /pathways maps.
 */
export type OccupationWageFact = {
  soc: string;
  title: string;
  employment: number;
  medianAnnual: number;
  medianHourly: number;
  /** The occupation's Occupational Outlook Handbook page. */
  handbookUrl: string;
  /** The occupation's OEWS profile page. */
  oewsUrl: string;
};

export const OEWS_PERIOD = "May 2025";
export const OEWS_CHECKED_ON = "2026-12-12";

export const OCCUPATION_WAGES = {
  hvac: {
    soc: "49-9021",
    title: "Heating, air conditioning, and refrigeration mechanics and installers",
    employment: 409_670,
    medianAnnual: 61_010,
    medianHourly: 29.33,
    handbookUrl: "https://www.bls.gov/ooh/installation-maintenance-and-repair/heating-air-conditioning-and-refrigeration-mechanics-and-installers.htm",
    oewsUrl: "https://www.bls.gov/oes/current/oes499021.htm",
  },
  maintenance: {
    soc: "49-9071",
    title: "Maintenance and repair workers, general",
    employment: 1_529_700,
    medianAnnual: 49_590,
    medianHourly: 23.84,
    handbookUrl: "https://www.bls.gov/ooh/installation-maintenance-and-repair/general-maintenance-and-repair-workers.htm",
    oewsUrl: "https://www.bls.gov/oes/current/oes499071.htm",
  },
} as const satisfies Record<string, OccupationWageFact>;

/**
 * Occupational Outlook Handbook (OOH) figures for the /pathways maps whose
 * OEWS profile pages could not be read on OOH_CHECKED_ON. Each value is quoted
 * from the occupation's OOH page:
 * - Pay is the OOH "Median Pay", which is the May 2025 OEWS national median
 *   (checked against HVAC, where both sources show $61,010 and $29.33).
 * - Jobs is the OOH "Number of Jobs, 2025". It comes from the BLS Employment
 *   Projections program and is a different count from OEWS employment, so it
 *   is always labeled "Jobs" and never "People employed".
 * - Growth is the projected 2025–35 change in employment.
 */
export type HandbookOccupationFact = {
  soc: string;
  title: string;
  jobs: number;
  medianAnnual: number;
  medianHourly: number;
  growthPercent: number;
  handbookUrl: string;
};

export const OOH_PAY_PERIOD = "May 2025";
export const OOH_JOBS_YEAR = "2025";
export const OOH_CHECKED_ON = "2026-12-14";

export const HANDBOOK_OCCUPATIONS = {
  electricians: {
    soc: "47-2111",
    title: "Electricians",
    jobs: 821_000,
    medianAnnual: 63_190,
    medianHourly: 30.38,
    growthPercent: 9,
    handbookUrl: "https://www.bls.gov/ooh/construction-and-extraction/electricians.htm",
  },
  plumbers: {
    soc: "47-2152",
    title: "Plumbers, pipefitters, and steamfitters",
    jobs: 510_600,
    medianAnnual: 63_800,
    medianHourly: 30.67,
    growthPercent: 7,
    handbookUrl: "https://www.bls.gov/ooh/construction-and-extraction/plumbers-pipefitters-and-steamfitters.htm",
  },
  welders: {
    soc: "51-4121",
    title: "Welders, cutters, solderers, and brazers",
    jobs: 437_700,
    medianAnnual: 53_750,
    medianHourly: 25.84,
    growthPercent: 2,
    handbookUrl: "https://www.bls.gov/ooh/production/welders-cutters-solderers-and-brazers.htm",
  },
  carpenters: {
    soc: "47-2031",
    title: "Carpenters",
    jobs: 889_700,
    medianAnnual: 60_580,
    medianHourly: 29.12,
    growthPercent: 4,
    handbookUrl: "https://www.bls.gov/ooh/construction-and-extraction/carpenters.htm",
  },
} as const satisfies Record<string, HandbookOccupationFact>;

/**
 * National pay ranges, May 2025, quoted from the Pay section of each
 * occupation's Occupational Outlook Handbook page on OOH_CHECKED_ON:
 * "The lowest 10 percent earned less than …, and the highest 10 percent
 * earned more than …". Keyed by SOC code so both OEWS- and OOH-sourced maps
 * use the same range. National figures only: no state or metro ranges.
 */
export type NationalPayRange = { lowest10Annual: number; highest10Annual: number; sourceUrl: string };

export const NATIONAL_PAY_RANGES: Readonly<Record<string, NationalPayRange>> = {
  "49-9021": { lowest10Annual: 40_050, highest10Annual: 95_210, sourceUrl: OCCUPATION_WAGES.hvac.handbookUrl },
  "49-9071": { lowest10Annual: 35_350, highest10Annual: 77_180, sourceUrl: OCCUPATION_WAGES.maintenance.handbookUrl },
  "47-2111": { lowest10Annual: 42_640, highest10Annual: 108_510, sourceUrl: HANDBOOK_OCCUPATIONS.electricians.handbookUrl },
  "47-2152": { lowest10Annual: 44_150, highest10Annual: 108_420, sourceUrl: HANDBOOK_OCCUPATIONS.plumbers.handbookUrl },
  "51-4121": { lowest10Annual: 39_240, highest10Annual: 77_530, sourceUrl: HANDBOOK_OCCUPATIONS.welders.handbookUrl },
  "47-2031": { lowest10Annual: 40_410, highest10Annual: 99_910, sourceUrl: HANDBOOK_OCCUPATIONS.carpenters.handbookUrl },
};

export const formatHourly = (value: number) => `$${value.toFixed(2)}`;

export const formatCount = (value: number) => value.toLocaleString("en-US");
export const formatPay = (value: number) => `$${value.toLocaleString("en-US")}`;
