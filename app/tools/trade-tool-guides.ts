import type { TradeFamilySlug } from "../resources/credential-library";
import type { ToolName } from "../tool-silhouettes";

type TradeGuide = { family: TradeFamilySlug; name: string; kitTitle: string; icon: ToolName; focus: string; intro: string; checklist: readonly { name: string; purpose: string }[] };

export const TOOL_TRADE_GUIDES = {
  hvac: {
    family: "hvac-refrigeration", name: "HVAC & Refrigeration", kitTitle: "Your HVAC kit.", icon: "gauge", focus: "DIAGNOSE • SERVICE • REPAIR",
    intro: "Start with a service bag built around your assigned work. Add electrical instruments and refrigerant tools as your training, certification, and employer’s requirements call for them.",
    checklist: [{ name: "Multi-bit screwdriver", purpose: "Carry common fastener sizes for equipment panels." }, { name: "Headlamp", purpose: "Light a cabinet while keeping both hands free." }, { name: "Hex driver", purpose: "Match the fasteners used on your assigned equipment." }],
  },
  electrical: {
    family: "electrical-low-voltage", name: "Electrical & Low Voltage", kitTitle: "Your electrical kit.", icon: "multimeter", focus: "INSTALL • IDENTIFY • TEST",
    intro: "Build around the electrical or low-voltage work you’re trained and authorized to do. Match hand tools and test instruments to the circuits, ratings, and procedures your job requires.",
    checklist: [{ name: "Multi-bit screwdriver", purpose: "Match the fastener types on your assigned installations." }, { name: "Tool pouch", purpose: "Keep frequently used hand tools organized." }, { name: "Job-approved test instruments", purpose: "Confirm required functions and ratings with your supervisor." }],
  },
  plumbing: {
    family: "plumbing-pipefitting", name: "Plumbing & Pipefitting", kitTitle: "Your plumbing kit.", icon: "pipewrench", focus: "FIT • CONNECT • REPAIR",
    intro: "Choose tools for the pipe materials, fitting sizes, and repairs on your job list. Start with hand tools, then add cutting and gripping tools that fit the systems you work on.",
    checklist: [{ name: "Tongue-and-groove pliers", purpose: "Choose a jaw size suited to the fittings you handle." }, { name: "Tape measure", purpose: "Check runs, clearances, and replacement dimensions." }, { name: "Tubing cutter", purpose: "Match its capacity and cutting wheel to the tubing material." }],
  },
  "construction-carpentry": {
    family: "construction-carpentry", name: "Construction & Carpentry", kitTitle: "Your carpentry kit.", icon: "hammer", focus: "MEASURE • LAYOUT • BUILD",
    intro: "Build from accurate measurements and repeatable layout. Add powered tools when the project, material, and employer’s tool list make the purchase useful.",
    checklist: [{ name: "Tape measure", purpose: "Measure material and verify dimensions before cutting." }, { name: "Layout square", purpose: "Mark square lines and check common layout angles." }, { name: "Pencil & notebook", purpose: "Keep cut lists and dimensions in one place." }],
  },
  "facilities-maintenance": {
    family: "facilities-property-apartment-maintenance", name: "Facilities Maintenance", kitTitle: "Your maintenance kit.", icon: "wrench", focus: "MAINTAIN • REPAIR • KEEP IT RUNNING",
    intro: "Maintenance work crosses several trades. Build around your property’s work orders, the equipment already supplied, and the repairs you’re authorized to handle.",
    checklist: [{ name: "Multi-bit screwdriver", purpose: "Handle common cabinet, fixture, and hardware fasteners." }, { name: "Tool pouch", purpose: "Carry the hand tools needed for the next work order." }, { name: "Headlamp", purpose: "Add light in cabinets and equipment rooms." }],
  },
  "welding-fabrication": {
    family: "welding-fabrication-machining", name: "Welding, Fabrication & Machining", kitTitle: "Your fabrication kit.", icon: "helmet", focus: "FIT UP • HOLD • FINISH",
    intro: "Start with fit-up and holding tools, then build toward material preparation and finishing. Your school or shop sets the requirements for welding equipment, guards, and protective gear.",
    checklist: [{ name: "Fit-up clamp", purpose: "Hold a suitable workpiece while you check alignment." }, { name: "Tape measure & layout tools", purpose: "Verify dimensions before fitting parts together." }, { name: "Shop-required protective gear", purpose: "Use the protection specified for the process and material." }],
  },
  "general-labor": {
    family: "general-labor-trade-helpers", name: "General Labor & Trade Helpers", kitTitle: "Your helper kit.", icon: "hardhat", focus: "SHOW UP • SUPPORT • BUILD SKILLS",
    intro: "Buy for the tasks your crew assigns today. A compact kit for carrying, measuring, and basic fastening can grow as you gain training and take on more responsibility.",
    checklist: [{ name: "Task-appropriate gloves", purpose: "Match the glove to the handling task and workplace rules." }, { name: "Tape measure", purpose: "Check dimensions and communicate measurements clearly." }, { name: "Tool pouch", purpose: "Keep the small tools your crew expects close at hand." }],
  },
  "commercial-driving": {
    family: "commercial-driving-transportation", name: "Commercial Driving & Transportation", kitTitle: "Your driver kit.", icon: "headlamp", focus: "INSPECT • RECORD • STAY READY",
    intro: "Build an inspection kit around your vehicle and fleet’s requirements. Check tire-pressure ranges and vehicle voltage before choosing gauges or battery equipment; fleet equipment may already be supplied.",
    checklist: [{ name: "Inspection light", purpose: "See components during a parked-vehicle inspection." }, { name: "Tire pressure gauge", purpose: "Choose the range and chuck that fit your vehicle." }, { name: "Inspection notes", purpose: "Record defects using your carrier’s required process." }],
  },
  "warehouse-logistics": {
    family: "warehouse-logistics-material-handling", name: "Warehouse, Logistics & Material Handling", kitTitle: "Your warehouse kit.", icon: "tape", focus: "HANDLE • MEASURE • ORGANIZE",
    intro: "Focus on handling, checking dimensions, and clear identification. Follow the facility’s labeling system and confirm which personal tools are permitted and which equipment is provided.",
    checklist: [{ name: "Task-appropriate gloves", purpose: "Match the glove to the material-handling task." }, { name: "Tape measure", purpose: "Check cartons, shelf clearances, and staging dimensions." }, { name: "Labels & job notes", purpose: "Follow the facility’s item and location identification system." }],
  },
  "industrial-maintenance": {
    family: "industrial-warehouse-maintenance", name: "Industrial & Warehouse Maintenance", kitTitle: "Your industrial kit.", icon: "pliers", focus: "INSPECT • TROUBLESHOOT • MAINTAIN",
    intro: "Build for the machines you maintain and the tasks you’re trained to perform. Select gripping tools and electrical instruments around equipment specifications and your employer’s energy-control procedures.",
    checklist: [{ name: "Multi-bit screwdriver", purpose: "Carry the fastener types used on assigned equipment." }, { name: "Adjustable gripping pliers", purpose: "Match jaw size and contact surfaces to the task." }, { name: "Approved test instruments", purpose: "Confirm required functions, ratings, and work procedures." }],
  },
  landscaping: {
    family: "landscaping-grounds-maintenance", name: "Landscaping & Grounds Maintenance", kitTitle: "Your grounds kit.", icon: "pliers", focus: "PRUNE • MAINTAIN • CARE FOR GROUNDS",
    intro: "Choose hand tools around the plants and maintenance work on your route. Match pruning capacity, hand fit, and blade type to the work instead of buying a full collection at once.",
    checklist: [{ name: "Bypass hand pruners", purpose: "Choose a hand fit and cutting capacity suited to the plants." }, { name: "Pruning saw", purpose: "Use a saw appropriate to the branch and access." }, { name: "Task-appropriate protective gear", purpose: "Follow the crew’s requirements for the tools and conditions." }],
  },
  "roadwork-heavy-equipment": {
    family: "roadwork-paving-concrete-heavy-equipment", name: "Roadwork, Concrete & Heavy Equipment", kitTitle: "Your jobsite kit.", icon: "level", focus: "MEASURE • INSPECT • SUPPORT THE CREW",
    intro: "Build around your role on the crew, whether that means layout support or authorized equipment maintenance. Long-distance measuring tools complement the hand tools used for smaller checks.",
    checklist: [{ name: "Tape measure", purpose: "Check short dimensions and component clearances." }, { name: "Measuring wheel", purpose: "Measure longer runs for planning and quantity estimates." }, { name: "Jobsite-approved protective gear", purpose: "Follow the project’s requirements for your assigned role." }],
  },
  "roofing-exterior": {
    family: "roofing-exterior-trades", name: "Roofing & Exterior Trades", kitTitle: "Your exterior kit.", icon: "hammer", focus: "LAYOUT • FIT • FASTEN",
    intro: "Match layout, cutting, and fastening tools to the roofing or exterior material. Your employer sets access, fall-protection, and installation requirements before any work at height.",
    checklist: [{ name: "Layout square", purpose: "Mark square lines and verify layout angles." }, { name: "Material-matched snips", purpose: "Check that the cutting tool suits the flashing or trim." }, { name: "Tape measure", purpose: "Verify dimensions before fitting and fastening." }],
  },
  "automotive-diesel": {
    family: "automotive-diesel-fleet-maintenance", name: "Automotive, Diesel & Fleet Maintenance", kitTitle: "Your vehicle service kit.", icon: "wrench", focus: "INSPECT • DIAGNOSE • SERVICE",
    intro: "Choose tools for the vehicles you actually service. Check diagnostic coverage and electrical-system compatibility carefully: passenger-vehicle OBDII tools and 12V jump packs do not cover every diesel or fleet vehicle.",
    checklist: [{ name: "Multi-bit screwdriver", purpose: "Match common trim and service-panel fasteners." }, { name: "Inspection light", purpose: "Add visibility during parked-vehicle checks." }, { name: "Vehicle-compatible diagnostics", purpose: "Confirm vehicle, system, and protocol coverage before buying." }],
  },
} as const satisfies Record<string, TradeGuide>;

export type ToolStoreTradeSlug = keyof typeof TOOL_TRADE_GUIDES;
