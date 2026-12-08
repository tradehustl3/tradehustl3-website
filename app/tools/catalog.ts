import type { ToolName } from "../tool-silhouettes";

export type ToolGuide = {
  id: string;
  title: string;
  icon: ToolName;
  description: string;
  essentials: readonly { name: string; purpose: string }[];
  buyingTip: string;
  addLater: string;
  keywords: readonly string[];
};

// Editorial planning guides, not stocked products or paid retailer placements.
// Keep shopping destinations out of these guides until a partnership is approved.
export const TOOL_GUIDES: readonly ToolGuide[] = [
  {
    id: "hvac-tools", title: "HVAC & Refrigeration", icon: "gauge",
    description: "Build around the systems you service. Start with everyday service tools, then add diagnostic equipment that matches your training and assigned work.",
    essentials: [
      { name: "11-in-1 screwdriver and nut drivers", purpose: "Match the fasteners on the equipment you work with." },
      { name: "Tubing cutter and deburring tool", purpose: "Choose the sizes and materials your installation tasks require." },
      { name: "Clamp meter", purpose: "Confirm the measurement functions and electrical ratings with your instructor or supervisor." },
      { name: "Temperature probes", purpose: "Check probe type, range, and instrument compatibility." },
    ],
    buyingTip: "For manifold gauges and hoses, confirm the refrigerants, pressure ratings, and connections required by your equipment. A low price does not make an incompatible set useful.",
    addLater: "Manifold gauges, a vacuum pump, a micron gauge, and recovery equipment belong on a task-specific list. Ask what your employer supplies before buying your own.",
    keywords: ["hvac", "refrigeration", "heating", "cooling", "gauges", "hoses", "pump", "tubing"],
  },
  {
    id: "electrical-tools", title: "Electrical", icon: "multimeter",
    description: "A compact hand-tool kit can cover a lot of supervised installation work. Test equipment needs to match the job and the person using it.",
    essentials: [
      { name: "Wire strippers", purpose: "Match the conductor sizes and types on your tool list." },
      { name: "Lineman’s and needle-nose pliers", purpose: "Compare grip, cutting capacity, and comfort in your hand." },
      { name: "Screwdrivers and nut drivers", purpose: "Choose the tip sizes your instructor or employer specifies." },
      { name: "Tape measure and level", purpose: "Plan for repeatable layout and installation measurements." },
    ],
    buyingTip: "Ordinary coated handles are not a substitute for tools rated for the electrical task. Have your instructor or supervisor specify the required tester, meter, leads, and ratings.",
    addLater: "Fish tape, conduit tools, and specialty meters make more sense once you know your crew’s installation methods. Tool ownership does not qualify someone to work on energized circuits.",
    keywords: ["electrical", "electrician", "pliers", "screwdriver", "nut driver", "hand tools", "multimeter"],
  },
  {
    id: "plumbing-tools", title: "Plumbing & Pipefitting", icon: "pipewrench",
    description: "Choose tools around the pipe materials and fitting systems you actually install or repair, rather than buying every type of plumbing tool at once.",
    essentials: [
      { name: "Tongue-and-groove pliers", purpose: "Compare jaw capacity and access in tight spaces." },
      { name: "Adjustable wrench", purpose: "Match the fastener sizes and avoid damaging finished surfaces." },
      { name: "Pipe or tubing cutter", purpose: "Use the cutter intended for the material and diameter." },
      { name: "Tape measure and compact level", purpose: "Support layout and alignment on the tasks you are assigned." },
    ],
    buyingTip: "Check pipe size, material, and fitting compatibility before choosing a PEX, crimp, expansion, or press tool. These systems do not all use the same equipment.",
    addLater: "A basin wrench, pipe wrenches, and drain equipment depend on your service work. Confirm whether larger equipment is shared or supplied by the shop.",
    keywords: ["plumbing", "plumber", "pipe", "pipefitting", "wrench", "cutter", "pex", "drain"],
  },
  {
    id: "welding-tools", title: "Welding & Fabrication", icon: "helmet",
    description: "Start with the measuring, marking, and work-holding tools on your program’s list. Choose protective equipment for the specific welding process.",
    essentials: [
      { name: "Measuring tape and square", purpose: "Check dimensions and fit-up before joining material." },
      { name: "Scribe or soapstone", purpose: "Choose a marking tool suited to the material and task." },
      { name: "Welding clamps", purpose: "Match the workpiece shape, capacity, and access you need." },
      { name: "Process-appropriate protective gear", purpose: "Have your instructor specify helmet protection, gloves, and clothing." },
    ],
    buyingTip: "A welding machine is a major purchase. Confirm process, material, power supply, consumables, and service support with your instructor before comparing machines.",
    addLater: "Specialty fixtures, grinders, and a personal welding machine can wait until your projects and training justify them.",
    keywords: ["welding", "welder", "fabrication", "soldering", "clamp", "helmet", "glove"],
  },
  {
    id: "measuring-tools", title: "Construction & Carpentry", icon: "hammer",
    description: "A clear layout and accurate measurement come before the power-tool purchase. Build a kit that fits the kind of construction work you are entering.",
    essentials: [
      { name: "Tape measure", purpose: "Check readable markings, blade control, and comfortable handling." },
      { name: "Speed square", purpose: "Choose a size that fits your common layout tasks." },
      { name: "Carpenter pencils and marking tools", purpose: "Keep clear, repeatable marks on your work materials." },
      { name: "Hammer and level", purpose: "Compare weight, balance, and the lengths your work calls for." },
    ],
    buyingTip: "Before buying a cordless kit, compare the battery system, charger, tool availability, and warranty. A large bundle is only good value if you will use what is in it.",
    addLater: "Drills, saws, and laser levels should follow your crew’s work and training. Check what the employer provides first.",
    keywords: ["construction", "carpentry", "carpenter", "layout", "tape", "measure", "level", "laser"],
  },
  {
    id: "maintenance-tools", title: "Facilities Maintenance", icon: "wrench",
    description: "Build a portable kit around the work orders you handle most. Good organization matters when your day moves between rooms, systems, and buildings.",
    essentials: [
      { name: "11-in-1 screwdriver", purpose: "Cover common fasteners without carrying a separate driver for every tip." },
      { name: "Pliers and adjustable wrench", purpose: "Choose useful sizes that fit your assigned repair work." },
      { name: "Flashlight or headlamp", purpose: "Compare runtime, charging, and comfortable use in service spaces." },
      { name: "Tool bag and small-parts organizer", purpose: "Keep frequently used tools and approved replacement parts easy to find." },
    ],
    buyingTip: "List your recurring work orders before buying a large tool set. Add test instruments only after confirming the systems, ratings, and training your role requires.",
    addLater: "Specialty plumbing, electrical, and HVAC instruments should follow your responsibilities and your employer’s equipment policy.",
    keywords: ["maintenance", "facilities", "repair", "general labor", "hand tools", "hammer", "wrench", "screwdriver"],
  },
  {
    id: "safety-equipment", title: "Safety & Work Gear", icon: "hardhat",
    description: "Start with your employer’s or school’s safety requirements. Protective equipment must fit both the worker and the actual hazards of the task.",
    essentials: [
      { name: "Eye protection", purpose: "Confirm the required protection, fit, and compatibility with other gear." },
      { name: "Task-appropriate gloves", purpose: "Different tasks require different protection and dexterity." },
      { name: "Hearing protection", purpose: "Follow the protection and fit requirements for your work area." },
      { name: "Required footwear and head protection", purpose: "Check your site’s specifications before spending money." },
    ],
    buyingTip: "Ask what protective equipment is provided and what specifications are required. A general-purpose starter kit cannot cover every hazard.",
    addLater: "Respiratory protection, fall protection, and other specialized equipment belong in the relevant workplace safety program and training.",
    keywords: ["safety", "ppe", "work", "gear", "hard hat", "gloves", "protection", "glasses", "hearing"],
  },
];
