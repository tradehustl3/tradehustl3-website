"use client";

import { useEffect } from "react";
import { trackJourneyEvent } from "../meta-pixel";

/**
 * Fires one `journey_view` per page load for a career-platform page, so GA4 can
 * build the funnel hub → pathway → book or Resume Builder. Parameters are IDs
 * only (see docs/analytics-changes.md, 2026-12-11).
 */
export function JourneyView({ page, journey, stage }: { page: "start_here" | "journey_hub" | "pathway_map" | "educators" | "lane_finder"; journey: string; stage?: string }) {
  useEffect(() => {
    trackJourneyEvent("journey_view", { journey_page: page, journey_id: journey, ...(stage ? { career_stage: stage } : {}) });
  }, [page, journey, stage]);
  return null;
}
