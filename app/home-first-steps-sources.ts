/**
 * Official government sources for "first steps" into a trade. Shared by the
 * homepage First Steps section, the Start Here hubs, and the pathway maps.
 * Plain data only, so data modules and tests can import it without React.
 */
export const FIRST_STEP_SOURCES = {
  apprenticeship: { label: "Apprenticeship.gov — Registered Apprenticeship", url: "https://www.apprenticeship.gov/registered-apprenticeship" },
  apprenticeshipFinder: { label: "Apprenticeship Job Finder", url: "https://www.apprenticeship.gov/apprenticeship-job-finder" },
  licenseFinder: { label: "CareerOneStop License Finder", url: "https://www.careeronestop.org/Toolkit/Training/find-licenses.aspx" },
} as const;
