/** Route constants with no imports, safe for client components. */
export const START_HERE_PATH = "/start-here";
export const LANE_FINDER_PATH = "/start-here/lane-finder";
export const startPathHref = (slug: string) => `${START_HERE_PATH}/${slug}`;
