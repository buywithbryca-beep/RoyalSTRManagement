export type Strategy = {
  key: "entire" | "upper" | "basement" | "split";
  title: string;
  subtitle: string;
  range: string;
  annual: string;
  monthly: string;
  adr?: string;
  occupancy?: string;
  detail: string;
};

export const strategies: Strategy[] = [
  {
    key: "entire",
    title: "4BR Entire Home",
    subtitle: "One listing, simpler operations",
    range: "$70,000 to $94,000",
    annual: "$82,145",
    monthly: "$6,845",
    detail: "A single listing for the home as one stay.",
  },
  {
    key: "upper",
    title: "3BR Upper Home",
    subtitle: "Independent upper level listing",
    range: "$51,000 to $68,000",
    annual: "$59,482",
    monthly: "$4,957",
    adr: "$290",
    occupancy: "56%",
    detail: "A separate upper home strategy with its own calendar and guest group.",
  },
  {
    key: "basement",
    title: "2BR Basement Suite",
    subtitle: "Independent basement suite listing",
    range: "$24,000 to $33,000",
    annual: "$28,571",
    monthly: "$2,381",
    adr: "$146",
    occupancy: "54%",
    detail: "A separate two bedroom suite strategy with its own calendar and guest group.",
  },
  {
    key: "split",
    title: "Upper plus Basement",
    subtitle: "Two coordinated listings",
    range: "$75,000 to $101,000",
    annual: "$88,053",
    monthly: "$7,338",
    detail: "The combined modeled result when the upper home and basement operate independently at the same time.",
  },
];

export const modelBars = [
  { label: "3BR Upper", annual: "$59,482", amount: 59482, tone: "bg-[#A7A7A7]" },
  { label: "2BR Basement", annual: "$28,571", amount: 28571, tone: "bg-[#D0D0D0]" },
  { label: "4BR Entire Home", annual: "$82,145", amount: 82145, tone: "bg-[#444444]" },
  { label: "Upper plus Basement", annual: "$88,053", amount: 88053, tone: "bg-[#C99A2E]", highlight: true },
];

export type Comparable = {
  title: string;
  revenue: string;
  adr: string;
  occupancy: string;
  href: string;
  badge?: string;
};

export const comparableGroups: { title: string; description: string; items: Comparable[] }[] = [
  {
    title: "3BR Upper Home Comparables",
    description: "Live Calgary listings used as reference points for the upper home strategy.",
    items: [
      { title: "Rockland Park Home: 3BR, Easy Access to Banff", revenue: "$65,673", adr: "$246", occupancy: "64%", href: "https://www.airbnb.com/rooms/995750093711110488" },
      { title: "Renovated 3BR | AC | Family Area | Backyard", revenue: "$60,611", adr: "$255", occupancy: "53%", href: "https://www.airbnb.com/rooms/37747161" },
      { title: "Arbour Lake 3BR | 2BA | AC | BBQ | Yard", revenue: "$52,495", adr: "$229", occupancy: "45%", href: "https://www.airbnb.com/rooms/1072084968014125488", badge: "Arbour Lake Comparable" },
    ],
  },
  {
    title: "2BR Basement Suite Comparables",
    description: "Live Calgary listings used as reference points for the basement suite strategy.",
    items: [
      { title: "The Base | Cozy 2 Bedroom Suite", revenue: "$29,629", adr: "$169", occupancy: "36%", href: "https://www.airbnb.com/rooms/1581190458279438697" },
      { title: "Legal Secondary Suite Basement", revenue: "$29,330", adr: "$147", occupancy: "51%", href: "https://www.airbnb.com/rooms/972442002104443668" },
      { title: "Legal 9 Foot Suite | 2 Bedroom | Walkout Basement", revenue: "$27,490", adr: "$156", occupancy: "41%", href: "https://www.airbnb.com/rooms/836465292215990964" },
    ],
  },
  {
    title: "4BR Entire Home Comparables",
    description: "Live Calgary listings used as reference points for the entire home strategy.",
    items: [
      { title: "Parkside Stay | 4BR | AC | Garage | Pickleball | Yard", revenue: "$82,243", adr: "$350", occupancy: "51%", href: "https://www.airbnb.com/rooms/1571166906033702691" },
      { title: "4BR | AC | BBQ | 12 Guests | Movie Room", revenue: "$82,145", adr: "$451", occupancy: "36%", href: "https://www.airbnb.com/rooms/1237697711436306708" },
      { title: "Banff 1 Hour Away | 3 Floor Family Home", revenue: "$81,240", adr: "$348", occupancy: "52%", href: "https://www.airbnb.com/rooms/1284913539628174066" },
    ],
  },
];

export const resourceRows = [
  {
    strategy: "2BR Basement Suite",
    description: "Analyzer output, calculator workbook, and Calgary comparable data.",
    files: [
      { label: "Analyzer PDF", href: "/owner-docs/2br-basement-analyzer.pdf", type: "PDF" },
      { label: "Calculator workbook", href: "/owner-docs/2br-basement-suite-workbook.xlsx", type: "XLSX" },
      { label: "Comparable report", href: "/owner-docs/2br-basement-comparables.pdf", type: "PDF" },
    ],
  },
  {
    strategy: "3BR Upper Home",
    description: "Analyzer output, calculator workbook, and Calgary comparable data.",
    files: [
      { label: "Analyzer PDF", href: "/owner-docs/3br-upper-analyzer.pdf", type: "PDF" },
      { label: "Calculator workbook", href: "/owner-docs/3br-upper-home-workbook.xlsx", type: "XLSX" },
      { label: "Comparable report", href: "/owner-docs/3br-upper-comparables.pdf", type: "PDF" },
    ],
  },
  {
    strategy: "4BR Entire Home",
    description: "Analyzer output, calculator workbook, and Calgary comparable data.",
    files: [
      { label: "Analyzer PDF", href: "/owner-docs/4br-entire-home-analyzer.pdf", type: "PDF" },
      { label: "Calculator workbook", href: "/owner-docs/4br-entire-home-workbook.xlsx", type: "XLSX" },
      { label: "Comparable report", href: "/owner-docs/4br-entire-home-comparables.pdf", type: "PDF" },
    ],
  },
];
