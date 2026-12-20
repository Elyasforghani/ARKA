export interface GlobePin {
  id: string;
  label: string;
  lat: number;
  lon: number;
}

export interface StatItem {
  id: string;
  target?: number;
  decimals?: number;
  suffix?: string;
  staticText?: string;
  initialText: string;
  caption: string;
}

export interface MachineCard {
  id: string;
  icon: "briquette" | "granulator" | "hydraulic" | "mobile" | "turnkey";
  titleLines: [string, string];
  body: string;
  code: string;
}

export interface SpecialistContact {
  name: string;
  discipline: string;
  phone: string;
  telHref: string;
}

export const GLOBE_CONFIG = {
  startLonDeg: 50,
  rotationSpeedDegPerSec: 2.4,
  tiltDeg: 9,
  pins: [
    { id: "tehran", label: "TEHRAN", lat: 35.69, lon: 51.39 },
    { id: "istanbul", label: "ISTANBUL", lat: 41.01, lon: 28.98 },
    { id: "muscat", label: "MUSCAT", lat: 23.59, lon: 58.38 },
  ] as GlobePin[],
  arcs: [
    [0, 1],
    [0, 2],
    [1, 2],
  ] as [number, number][],
};

export const ARKA_STATS: StatItem[] = [
  {
    id: "lines",
    target: 30,
    decimals: 0,
    suffix: "+",
    initialText: "0+",
    caption: "Briquetting lines commissioned",
  },
  {
    id: "capacity",
    target: 1.0,
    decimals: 1,
    suffix: "M+",
    initialText: "0.0M+",
    caption: "Tons/year installed capacity",
  },
  {
    id: "machines",
    target: 50,
    decimals: 0,
    suffix: "+",
    initialText: "0+",
    caption: "Industrial machines built",
  },
  {
    id: "years",
    target: 10,
    decimals: 0,
    suffix: "+",
    initialText: "0+",
    caption: "Years of engineering heritage",
  },
  {
    id: "support",
    staticText: "24/7",
    initialText: "24/7",
    caption: "Plant & technical support",
  },
];

export const ARKA_CLIENTS: string[] = [
  "Khuzestan Steel (KSC)",
  "Mobarakeh Steel",
  "Golgohar Mining",
  "Saba Steel Complex",
  "Shadegan Steel",
  "Kani Carbon Tabas",
];

export const ARKA_MACHINES: MachineCard[] = [
  {
    id: "briquetting",
    icon: "briquette",
    code: "ARHPB / ARPB-05",
    titleLines: ["HIGH-PRESSURE", "BRIQUETTING"],
    body: "ARHPB and ARPB-05 roller presses engineered for DRI dust, EAF dust, mill scale, and iron oxide fines.",
  },
  {
    id: "granulation",
    icon: "granulator",
    code: "ARG-SERIES",
    titleLines: ["ROLLER", "GRANULATION"],
    body: "Dry compaction granulators delivering uniform density, low fines, and continuous industrial throughput.",
  },
  {
    id: "hydraulic",
    icon: "hydraulic",
    code: "ARH-PRESS",
    titleLines: ["HYDRAULIC", "PRESSES"],
    body: "Heavy-duty hydraulic briquetting presses built for metal swarf, ferroalloys, and specialty minerals.",
  },
  {
    id: "mobile",
    icon: "mobile",
    code: "ARM-SKID",
    titleLines: ["MOBILE", "UNITS"],
    body: "Skid-mounted briquetting systems designed for rapid on-site deployment across mine sites and steel yards.",
  },
  {
    id: "turnkey",
    icon: "turnkey",
    code: "R&D / EPC",
    titleLines: ["TURNKEY LINES", "AND R&D"],
    body: "Feasibility studies, site visits, material prototyping, full line design, and 24/7 commissioning support.",
  },
];

export const ORDER_STEPS = [
  { num: "01", label: "Inquiry" },
  { num: "02", label: "Feasibility" },
  { num: "03", label: "Site Visit" },
  { num: "04", label: "Line Design" },
  { num: "05", label: "Installation" },
];

export const SPECIALIST_CONTACTS: SpecialistContact[] = [
  {
    name: "Eng. Barmaki",
    discipline: "Briquetting & R&D",
    phone: "+98 930 694 9000",
    telHref: "tel:+989306949000",
  },
  {
    name: "Eng. Amiri",
    discipline: "Briquetting & Granulation",
    phone: "+98 939 338 0926",
    telHref: "tel:+989393380926",
  },
  {
    name: "Ms. Fathi",
    discipline: "Briquetting & Prototyping",
    phone: "+98 902 593 8064",
    telHref: "tel:+989025938064",
  },
  {
    name: "Dr. Karimi",
    discipline: "Research & Development",
    phone: "+98 930 428 0780",
    telHref: "tel:+989304280780",
  },
];

export const ARKA_LINKS = {
  englishSite: "https://arkamachine.com/en",
  mainSite: "https://arkamachine.com/",
  catalogNote: "Request Technical Catalog (V02)",
};
