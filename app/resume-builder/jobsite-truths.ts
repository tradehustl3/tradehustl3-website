import type { TradeTrack } from "./trade-content";

export type JobsiteTruth = { label: string; image: string; alt: string; fact: string; line: string };

/**
 * One jobsite truth per trade, shown with its photo on that trade's own page.
 * Owner-approved copy (October 2026). Keep the wording exactly as written, and
 * add a trade only with owner-approved wording.
 */
export const JOBSITE_TRUTHS: Partial<Record<TradeTrack, JobsiteTruth>> = {
  "HVAC & Refrigeration": {
    label: "HVAC",
    image: "/optimized/hvac-manifold-worksite.webp",
    alt: "Digital refrigerant manifold gauge with blue, yellow and red hoses connected to a rooftop unit on a commercial job site",
    fact: "Fixed orifice? Charge by superheat. TXV? Charge by subcooling.",
    line: "Get that backwards and the gauges will lie to you all afternoon.",
  },
  "Electrical": {
    label: "Electrical",
    image: "/trade-landings/electrician-worksite.webp",
    alt: "Open electrical panel with breakers and color-coded wiring, a multimeter and hand tools on a construction site",
    fact: "The white wire is the grounded conductor. It is not the ground.",
    line: "Neutral and ground bond once, at the service. Bond them in a subpanel and you have built a problem.",
  },
  "Plumbing": {
    label: "Plumbing",
    image: "/trade-landings/plumbing-worksite.webp",
    alt: "Mechanical room with copper piping and water heaters, and a press tool, copper fittings, tubing cutter and pipe wrench on a workbench",
    fact: "Small horizontal drains want a quarter inch of fall per foot.",
    line: "Too flat and it clogs. The first rule still applies: water runs downhill.",
  },
  "Welding & Fabrication": {
    label: "Welding",
    image: "/trade-landings/welding-fabrication-worksite.webp",
    alt: "Welding helmet, MIG gun and a welded steel plate on a fabrication shop table",
    fact: "Once the can is open, 7018 lives in the rod oven.",
    line: "Low-hydrogen rods soak up moisture, and wet rods mean porosity and cracking.",
  },
  "Facilities Maintenance": {
    label: "Facilities",
    image: "/trade-landings/facilities-maintenance-worksite.webp",
    alt: "Air handling unit and circulation pumps in a building mechanical room, with a multimeter, drill and hand tools on a workbench",
    fact: "One lock, one key, one person.",
    line: "If your lock is not on the hasp, you are not locked out. Verify zero energy before you touch it.",
  },
  "Construction & Carpentry": {
    label: "Construction",
    image: "/trade-landings/construction-carpentry-worksite.webp",
    alt: "Wood-framed house under construction with a circular saw, framing nailer, speed square and tape measure on a work table",
    fact: "Crown up. Every joist, every time.",
    line: "Set the bow up and the load flattens it. Set it down and the floor sags for good.",
  },
};
