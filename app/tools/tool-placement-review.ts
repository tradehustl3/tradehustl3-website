import type { ToolGrade, ToolPick } from "./tool-catalog";

/** Desk-audit proposals from #441 (2026-12-17); placement follow-up 2026-12-18. Not final quality ratings or new owner approval. */
export const PROPOSED_PLACEMENTS: Readonly<Record<string, { grade: ToolGrade; rationale: string; placements: ToolPick["placements"] }>> = {
  "malco-mshc": {
    "grade": "G2",
    "rationale": "Daily-use reversible hex driver; needs compatible driver",
    "placements": [
      {
        "trade": "hvac",
        "tier": "enter"
      },
      {
        "trade": "facilities-maintenance",
        "tier": "enter"
      }
    ]
  },
  "lhknl-rechargeable-headlamp": {
    "grade": "G1",
    "rationale": "Provisional; general illumination only; hazardous-location approval not established",
    "placements": [
      {
        "trade": "hvac",
        "tier": "enter"
      },
      {
        "trade": "facilities-maintenance",
        "tier": "enter"
      },
      {
        "trade": "electrical",
        "tier": "enter"
      },
      {
        "trade": "commercial-driving",
        "tier": "enter"
      },
      {
        "trade": "automotive-diesel",
        "tier": "enter"
      }
    ]
  },
  "klein-32500": {
    "grade": "G2",
    "rationale": "Not insulated; general/de-energized fastening only",
    "placements": [
      {
        "trade": "hvac",
        "tier": "enter"
      },
      {
        "trade": "facilities-maintenance",
        "tier": "enter"
      },
      {
        "trade": "electrical",
        "tier": "enter"
      },
      {
        "trade": "industrial-maintenance",
        "tier": "enter"
      },
      {
        "trade": "automotive-diesel",
        "tier": "enter"
      }
    ]
  },
  "vidar-five-pocket-pouch": {
    "grade": "G1",
    "rationale": "Provisional; compact optional organization, not a replacement for a required full-size bag/box, fall protection or rated tether",
    "placements": [
      {
        "trade": "hvac",
        "tier": "enter"
      },
      {
        "trade": "facilities-maintenance",
        "tier": "enter"
      },
      {
        "trade": "electrical",
        "tier": "enter"
      },
      {
        "trade": "general-labor",
        "tier": "enter"
      },
      {
        "trade": "warehouse-logistics",
        "tier": "enter"
      }
    ]
  },
  "neotril-microfoam-gloves": {
    "grade": "G1",
    "rationale": "Provisional; XL linked variant, general handling only, no verified cut/electrical/chemical rating",
    "placements": [
      {
        "trade": "hvac",
        "tier": "enter"
      },
      {
        "trade": "facilities-maintenance",
        "tier": "enter"
      },
      {
        "trade": "general-labor",
        "tier": "enter"
      },
      {
        "trade": "warehouse-logistics",
        "tier": "enter"
      }
    ]
  },
  "fieldpiece-sc260": {
    "grade": "G2",
    "rationale": "Daily HVAC meter; EARN by default, but obtain school-specified meter during ENTER when required; confirm exact functions, proper leads and training; no automatic school equivalence",
    "placements": [
      {
        "trade": "hvac",
        "tier": "earn"
      }
    ]
  },
  "fieldpiece-sm480v": {
    "grade": "G3",
    "rationale": "4-port digital manifold with micron gauge, compatible refrigerants and qualified users only",
    "placements": [
      {
        "trade": "hvac",
        "tier": "elevate"
      }
    ]
  },
  "klein-et310": {
    "grade": "G2",
    "rationale": "90–120 VAC; not absence-of-voltage tester",
    "placements": [
      {
        "trade": "electrical",
        "tier": "earn"
      },
      {
        "trade": "facilities-maintenance",
        "tier": "earn"
      }
    ]
  },
  "fluke-117": {
    "grade": "G3",
    "rationale": "Move both from elevate; professional daily-use meter CAT III 600V; unsuitable for higher categories/voltages",
    "placements": [
      {
        "trade": "electrical",
        "tier": "earn"
      },
      {
        "trade": "industrial-maintenance",
        "tier": "earn"
      }
    ]
  },
  "channellock-440": {
    "grade": "G2",
    "rationale": "Daily-use adjustable pliers",
    "placements": [
      {
        "trade": "plumbing",
        "tier": "enter"
      }
    ]
  },
  "ridgid-103-tubing-cutter": {
    "grade": "G2",
    "rationale": "Foundational small-tubing cutter for plumbing students/helpers where material and 1/8–5/8 inch capacity match; confirm school accepts this model and purchase other specified sizes separately",
    "placements": [
      {
        "trade": "plumbing",
        "tier": "enter"
      }
    ]
  },
  "ridgid-12-pipe-wrench": {
    "grade": "G2",
    "rationale": "Move from elevate; basic threaded pipe work",
    "placements": [
      {
        "trade": "plumbing",
        "tier": "enter"
      }
    ]
  },
  "stanley-fatmax-25": {
    "grade": "G2",
    "rationale": "Move general labor and warehouse from earn; warehouse only where measuring is assigned",
    "placements": [
      {
        "trade": "construction-carpentry",
        "tier": "enter"
      },
      {
        "trade": "roadwork-heavy-equipment",
        "tier": "enter"
      },
      {
        "trade": "general-labor",
        "tier": "enter"
      },
      {
        "trade": "warehouse-logistics",
        "tier": "enter"
      }
    ]
  },
  "swanson-s0101": {
    "grade": "G2",
    "rationale": "Move carpentry from earn; fundamental layout tool",
    "placements": [
      {
        "trade": "roofing-exterior",
        "tier": "enter"
      },
      {
        "trade": "construction-carpentry",
        "tier": "enter"
      }
    ]
  },
  "dewalt-dck240c2": {
    "grade": "G2",
    "rationale": "Move all four from elevate; everyday compact cordless kit; employer policy/training applies",
    "placements": [
      {
        "trade": "construction-carpentry",
        "tier": "earn"
      },
      {
        "trade": "facilities-maintenance",
        "tier": "earn"
      },
      {
        "trade": "general-labor",
        "tier": "earn"
      },
      {
        "trade": "roofing-exterior",
        "tier": "earn"
      }
    ]
  },
  "irwin-11sp-clamp": {
    "grade": "G2",
    "rationale": "Fit-up clamp; verify exact 11SP listing",
    "placements": [
      {
        "trade": "welding-fabrication",
        "tier": "enter"
      }
    ]
  },
  "wiss-m3r": {
    "grade": "G2",
    "rationale": "Routine sheet-metal cuts; material and gauge limits",
    "placements": [
      {
        "trade": "welding-fabrication",
        "tier": "earn"
      },
      {
        "trade": "roofing-exterior",
        "tier": "earn"
      }
    ]
  },
  "dewalt-dwe402": {
    "grade": "G2",
    "rationale": "Move from elevate; regular grinding and prep, guards/PPE/training required",
    "placements": [
      {
        "trade": "welding-fabrication",
        "tier": "earn"
      }
    ]
  },
  "knipex-cobra-250": {
    "grade": "G3",
    "rationale": "Premium gripping tool; non-insulated model",
    "placements": [
      {
        "trade": "industrial-maintenance",
        "tier": "earn"
      },
      {
        "trade": "roadwork-heavy-equipment",
        "tier": "earn"
      }
    ]
  },
  "fiskars-bypass-pruner": {
    "grade": "G1",
    "rationale": "Basic hand pruning; model/variant check pending",
    "placements": [
      {
        "trade": "landscaping",
        "tier": "enter"
      }
    ]
  },
  "corona-razortooth-10": {
    "grade": "G2",
    "rationale": "Folding pruning saw for trained routine grounds work",
    "placements": [
      {
        "trade": "landscaping",
        "tier": "earn"
      }
    ]
  },
  "felco-2": {
    "grade": "G3",
    "rationale": "Serviceable premium pruner; right hand, large hand fit",
    "placements": [
      {
        "trade": "landscaping",
        "tier": "elevate"
      }
    ]
  },
  "milton-s976": {
    "grade": "G2",
    "rationale": "Move from earn; basic authorized pretrip inspection, pressure/valve compatibility",
    "placements": [
      {
        "trade": "commercial-driving",
        "tier": "enter"
      }
    ]
  },
  "noco-gb150": {
    "grade": "G3",
    "rationale": "Conditional authorized service only; 12V lead-acid, not 24V",
    "placements": [
      {
        "trade": "commercial-driving",
        "tier": "elevate"
      },
      {
        "trade": "automotive-diesel",
        "tier": "elevate"
      }
    ]
  },
  "brother-ptd220": {
    "grade": "G1",
    "rationale": "Move from elevate; home/office label maker for light organization, not industrial inventory",
    "placements": [
      {
        "trade": "warehouse-logistics",
        "tier": "earn"
      }
    ]
  },
  "keson-rr318n": {
    "grade": "G2",
    "rationale": "Move from elevate; contractor-grade estimating wheel, not survey-grade",
    "placements": [
      {
        "trade": "roadwork-heavy-equipment",
        "tier": "earn"
      }
    ]
  },
  "autel-al519": {
    "grade": "G1",
    "rationale": "Entry-level OBDII/EOBD functionality; not full-system or heavy-duty diesel diagnostic",
    "placements": [
      {
        "trade": "automotive-diesel",
        "tier": "earn"
      }
    ]
  }
};
