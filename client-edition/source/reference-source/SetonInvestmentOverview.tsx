import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Download,
  FileText,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import { Link } from "wouter";
import { setonSampleAssets as assets } from "@/lib/setonSampleData";
import SetonServicesSection from "@/components/SetonServicesSection";
import OpportunityVideo from "@/components/OpportunityVideo";
import "./SetonInvestmentOverview.css";

const BASE_REVENUE = 45606;
const money = (value: number) =>
  value.toLocaleString("en-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  });
const media = {
  map: "/manus-storage/public/source-01_82ffe8a9.webp",
  before: "/manus-storage/public/interior-before_87adbc08.png",
  after: "/manus-storage/public/source-12_cde3440c.webp",
  seton: "/manus-storage/public/source-13_6cdf446a.webp",
  pool: "/manus-storage/public/source-14_91dbd553.webp",
  conceptOne: "/manus-storage/public/source-15_d29a05a2.webp",
  conceptTwo: "/manus-storage/public/source-16_db1be1ea.webp",
  estimator: "/manus-storage/public/source-17_6efb1baa.webp",
  licence: "/manus-storage/public/source-18_37696c5f.webp",
  firePlan: "/manus-storage/public/source-19_81ae7b6a.webp",
  guide: "/manus-storage/public/source-20_d0b3e4fb.webp",
  instructions: "/manus-storage/public/source-21_77cf7dda.webp",
};
const comparables = [
  {
    name: "Modern 3BR near YMCA",
    revenue: 69000,
    distance: "0.3",
    adr: 264,
    occupancy: 65,
    room: "1505126017859432939",
    photo: "/manus-storage/public/source-02_3e9a5dbb.webp",
  },
  {
    name: "Modern home near South Health Campus",
    revenue: 69000,
    distance: "0.3",
    adr: 275,
    occupancy: 55,
    room: "1383697470120090153",
    photo: "/manus-storage/public/source-03_05478856.webp",
  },
  {
    name: "Luxury 3BR near YMCA",
    revenue: 62000,
    distance: "0.3",
    adr: 272,
    occupancy: 54,
    room: "1543758471409478067",
    photo: "/manus-storage/public/source-04_451c3baa.webp",
  },
  {
    name: "Your Happy Place",
    revenue: 47000,
    distance: "0.7",
    adr: 231,
    occupancy: 42,
    room: "1090987762453762695",
    photo: "/manus-storage/public/source-05_98b19ffc.webp",
  },
  {
    name: "King Bed near South Health",
    revenue: 74000,
    distance: "0.8",
    adr: 309,
    occupancy: 60,
    room: "1466072887672411274",
    photo:
      "/manus-storage/public/king-bed-south-health-comparable_facaac9f.avif",
  },
  {
    name: "The Zen Den",
    revenue: 57000,
    distance: "1.3",
    adr: 264,
    occupancy: 51,
    room: "1488003083267928625",
    photo: "/manus-storage/public/source-06_3b0e1821.webp",
  },
  {
    name: "Bluestone Executive Stay",
    revenue: 76000,
    distance: "1.2",
    adr: 316,
    occupancy: 62,
    room: "792669307418179538",
    photo: "/manus-storage/public/source-08_6c9d5187.webp",
  },
  {
    name: "Executive Spacious Home",
    revenue: 52000,
    distance: "0.8",
    adr: 319,
    occupancy: 40,
    room: "1371429403008968731",
    photo: "/manus-storage/public/source-09_ea345d2f.webp",
  },
  {
    name: "Luxury Lake View House",
    revenue: 100000,
    distance: "1.3",
    adr: 352,
    occupancy: 61,
    room: "1442349921278942914",
    photo: "/manus-storage/public/source-10_85f90618.png",
  },
];
const months = [
  ["Jan", 2700],
  ["Feb", 2500],
  ["Mar", 3000],
  ["Apr", 2800],
  ["May", 3800],
  ["Jun", 5100],
  ["Jul", 6100],
  ["Aug", 5700],
  ["Sep", 4200],
  ["Oct", 3500],
  ["Nov", 2900],
  ["Dec", 3200],
] as const;

function useInvestorMetadata() {
  useEffect(() => {
    const jumpToHash = () => {
      const id = window.location.hash.slice(1);
      if (!id) {
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        return;
      }
      document
        .getElementById(id)
        ?.scrollIntoView({ block: "start", behavior: "instant" });
    };
    let innerFrame = 0;
    const frame = window.requestAnimationFrame(() => {
      innerFrame = window.requestAnimationFrame(jumpToHash);
    });
    window.addEventListener("hashchange", jumpToHash);
    return () => {
      window.cancelAnimationFrame(frame);
      window.cancelAnimationFrame(innerFrame);
      window.removeEventListener("hashchange", jumpToHash);
    };
  }, []);

  useEffect(() => {
    const oldTitle = document.title;
    const selector =
      'meta[property^="og:"], meta[name^="og:"], meta[name^="twitter:"], meta[property^="twitter:"], link[rel="canonical"], script[type="application/ld+json"], meta[name="description"], meta[name="robots"], meta[name="googlebot"]';
    const previous = Array.from(document.head.querySelectorAll(selector));
    previous.forEach(element => element.remove());
    document.title = "Seton Investment Overview | The Seton Social";
    const description = document.createElement("meta");
    description.name = "description";
    description.content =
      "Owner investment overview for The Seton Social. Supplied research, illustrative gross revenue scenarios and owner cost comparison.";
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex, nofollow, noarchive";
    document.head.append(description, robots);
    return () => {
      document.title = oldTitle;
      description.remove();
      robots.remove();
      previous.forEach(element => document.head.appendChild(element));
    };
  }, []);
}

function Heading({
  number,
  eyebrow,
  title,
  children,
}: {
  number?: string;
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="si-heading">
      <p className="si-eyebrow">
        {number && <span>{number} / </span>}
        {eyebrow}
      </p>
      <h2>{title}</h2>
      {children && <div className="si-section-intro">{children}</div>}
    </div>
  );
}

function ExampleImage({
  src,
  alt,
  caption,
  document = false,
}: {
  src: string;
  alt: string;
  caption: string;
  document?: boolean;
}) {
  return (
    <figure className={`si-example${document ? " si-document-example" : ""}`}>
      <a
        href={src}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`View full image: ${caption}`}
      >
        <img src={src} alt={alt} loading="lazy" />
      </a>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function ReportCard({
  primary,
  title,
  subtitle,
  href,
  filename,
  children,
}: {
  primary?: boolean;
  title: string;
  subtitle: string;
  href: string;
  filename: string;
  children: React.ReactNode;
}) {
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error"
  >("idle");
  async function downloadReport() {
    if (!href) return;
    setStatus("loading");
    try {
      const response = await fetch(href);
      if (!response.ok) throw new Error("Download unavailable");
      const blob = await response.blob();
      if (!blob.size || (await blob.slice(0, 5).text()) !== "%PDF-")
        throw new Error("Invalid report response");
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }
  return (
    <article className={`si-report${primary ? " si-report-primary" : ""}`}>
      <div className="si-report-top">
        <FileText size={27} aria-hidden="true" />
        <span className="si-badge">
          {primary ? "Financial basis" : "Secondary reference"}
        </span>
      </div>
      <h3>{title}</h3>
      <p className="si-report-subtitle">{subtitle}</p>
      <div className="si-report-copy">{children}</div>
      <div className="si-report-actions">
        {href ? (
          <a
            className="si-button si-button-small"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View ${title} original PDF, opens in a new tab`}
          >
            View original PDF <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        ) : (
          <button className="si-button si-button-small" type="button" disabled>
            View original PDF <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        )}
        <button
          className="si-download"
          type="button"
          disabled={!href || status === "loading"}
          onClick={downloadReport}
          aria-label={`Download ${title} original PDF`}
        >
          {status === "loading" ? "Downloading…" : "Download PDF"}
          <Download size={16} aria-hidden="true" />
        </button>
      </div>
      <p
        className={`si-download-status${status === "error" ? " si-error" : ""}`}
        role="status"
      >
        {!href
          ? "Report access is currently unavailable."
          : status === "error"
            ? "Download could not complete. Open the original PDF and use your browser’s save option."
            : status === "success"
              ? "Download started."
              : "Original supplied report. No edits to the PDF."}
      </p>
    </article>
  );
}

function GrowthScenario() {
  const [growth, setGrowth] = useState(5);
  const annual = useMemo(
    () =>
      Array.from(
        { length: 5 },
        (_, index) => BASE_REVENUE * (1 + growth / 100) ** index
      ),
    [growth]
  );
  const cumulative = annual.reduce((sum, value) => sum + value, 0);
  const totalGrowth = ((1 + growth / 100) ** 4 - 1) * 100;
  return (
    <section id="five-year" className="si-growth si-section">
      <div className="si-wrap">
        <div className="si-growth-top">
          <Heading
            number="03"
            eyebrow="Five year outlook"
            title="Room to grow."
          >
            <p>
              A modest scenario, not a promise of performance. Start with the
              Report 1 estimate and explore flat revenue or annual growth as the
              listing matures.
            </p>
          </Heading>
          <div className="si-growth-control">
            <label htmlFor="si-growth">
              Annual revenue growth{" "}
              <output htmlFor="si-growth">{growth}%</output>
            </label>
            <input
              id="si-growth"
              type="range"
              min="0"
              max="7"
              step="0.5"
              value={growth}
              onChange={event => setGrowth(Number(event.target.value))}
              aria-describedby="si-growth-help"
            />
            <div className="si-growth-presets">
              {(
                [
                  [0, "Flat"],
                  [5, "Planning"],
                  [7, "Upside"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={growth === value}
                  onClick={() => setGrowth(value)}
                >
                  {value}% · {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="si-years" aria-live="polite" aria-atomic="true">
          {annual.map((value, index) => (
            <div key={index} className="si-year">
              <p className="si-eyebrow">
                Year {String(index + 1).padStart(2, "0")}
                {index === 0 ? " / Base" : ""}
              </p>
              <strong>{money(value)}</strong>
              <span>
                {index === 0
                  ? "Report 1 estimate"
                  : "Illustrative gross revenue"}
              </span>
            </div>
          ))}
        </div>
        <div className="si-growth-summary" aria-live="polite">
          <p>
            Five year cumulative gross <strong>{money(cumulative)}</strong>
          </p>
          <p>
            Growth over four annual increases{" "}
            <strong>{totalGrowth.toFixed(2)}%</strong>
          </p>
        </div>
        <p id="si-growth-help" className="si-note">
          Year n = $45,606 × (1 + annual growth rate)<sup>n − 1</sup>. Assumes
          the same percentage increase compounded each year. No allowance for
          inflation, rising costs, regulatory changes, vacancy shocks or
          furnishing replacement. Revenue growth is not profit growth. Actual
          revenue may decline.
        </p>
      </div>
    </section>
  );
}

export default function SetonInvestmentOverview() {
  useInvestorMetadata();
  const revenueContext = [
    { name: "Our projection", revenue: BASE_REVENUE },
    ...comparables,
  ].sort((a, b) => a.revenue - b.revenue);
  return (
    <div className="seton-investor">
      <a className="si-skip" href="#si-main">
        Skip to investment overview
      </a>
      <header className="si-header">
        <div className="si-wrap si-header-inner">
          <Link href="/seton-social" className="si-brand">
            <span>THE SETON SOCIAL</span>
            <small>by BNBManagement.ca</small>
          </Link>
          <nav aria-label="Investor navigation">
            <Link
              href="/seton-social"
              aria-label="Return to The Seton Social property story"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>The property</span>
            </Link>
            <a href="#research-library">
              The research <ArrowDown size={15} aria-hidden="true" />
            </a>
            <a href="#what-we-do">
              What we do <ArrowDown size={15} aria-hidden="true" />
            </a>
          </nav>
        </div>
      </header>
      <main id="si-main">
        <section className="si-hero">
          <div className="si-wrap">
            <div className="si-issue">
              <span>Investment. / Issue no. 01</span>
              <span>December 2026 · Owner edition</span>
            </div>
            <div className="si-hero-grid">
              <div className="si-hero-copy">
                <p className="si-eyebrow">The investment edition</p>
                <h1>
                  The
                  <br />
                  <em>Opportunity</em>
                </h1>
                <p className="si-hero-intro">
                  A smarter rental strategy starts with the numbers.
                </p>
                <p className="si-address">
                  <MapPin size={17} aria-hidden="true" />
                  19826 45 St SE · Calgary, Alberta
                </p>
                <a
                  className="si-button si-button-coral"
                  href="#research-library"
                >
                  Read the owner reports{" "}
                  <ArrowDown size={18} aria-hidden="true" />
                </a>
                <a className="si-services-hero-link" href="#what-we-do">
                  What we do for you <ArrowDown size={17} aria-hidden="true" />
                </a>
                <p className="si-hero-disclosure">
                  A considered starting point.
                  <br />
                  Numbers, not a promise.
                </p>
              </div>
              <figure className="si-hero-photo">
                <OpportunityVideo />
                <figcaption>
                  Owner-supplied concept video · Illustrative presentation
                </figcaption>
              </figure>
            </div>
            <div className="si-property-facts">
              <span>3 bedrooms</span>
              <span>2.5 bathrooms</span>
              <span>Approx. 1,500 sq. ft.</span>
              <span>Owner investment overview</span>
            </div>
          </div>
        </section>
        <section className="si-kpi-section" aria-label="Report 1 projection">
          <div className="si-wrap">
            <div className="si-kpis">
              {[
                ["Annual gross projection", "$45,606"],
                ["Monthly average", "$3,800"],
                ["Occupancy", "49%"],
                ["Average daily rate", "$255"],
                ["Revenue per available night", "$124"],
                ["Estimated annual range", "$44k to $55k"],
              ].map(([label, value], index) => (
                <div
                  className={`si-kpi${index === 0 ? " si-kpi-lead" : ""}`}
                  key={label}
                >
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <p className="si-kpi-note">
              <ShieldCheck size={17} aria-hidden="true" />
              <span>
                Report 1 · December 1, 2026 · CAD. Gross estimates, not net
                income or guaranteed returns. Monthly average is rounded as
                displayed in the supplied overview.
              </span>
            </p>
          </div>
        </section>
        <section id="research-library" className="si-section si-library">
          <div className="si-wrap">
            <div className="si-library-heading">
              <Heading eyebrow="Research library" title="See the evidence.">
                <p>
                  Two different independently prepared analysis reports from
                  independent third parties. Report 1 is the sole projection
                  basis; Report 2 provides distinct secondary context only.
                  These are not two corroborating forecasts. Review the original
                  reports before considering the scenarios.
                </p>
              </Heading>
              <span className="si-library-mark" aria-hidden="true">
                01
                <br />
                <small>THE BASIS</small>
              </span>
            </div>
            <aside
              className="si-research-disclaimer"
              aria-labelledby="si-disclaimer-title"
            >
              <ShieldCheck size={24} aria-hidden="true" />
              <div>
                <h3 id="si-disclaimer-title">Estimates, not guarantees.</h3>
                <p>
                  These reports and calculators contain estimates and
                  illustrative projections, not guaranteed revenue, occupancy,
                  profit or returns. Actual outcomes can be lower or higher
                  depending on market conditions, pricing, costs, availability
                  and applicable rules. This material is not financial or legal
                  advice. Obtain independent professional advice before making
                  decisions.
                </p>
              </div>
            </aside>
            <div className="si-reports">
              <ReportCard
                primary
                title="Report 1"
                subtitle="Updated supplied PDF · December 1, 2026 · Independently prepared third-party analysis"
                href={assets.bnbcalcPdf}
                filename="Seton_Report_1.pdf"
              >
                <p>
                  <strong>$45,606 annual gross</strong> at 49% occupancy, with a
                  $255 average daily rate and $124 revenue per available night.
                  This is the sole basis for the financial overview and five
                  year scenarios.
                </p>
                <p>
                  The report includes illustrative cleaning and co-host
                  commission assumptions. Those are not a service quote or
                  agreed owner costs.
                </p>
              </ReportCard>
              <ReportCard
                title="Report 2"
                subtitle="Older independently prepared third-party report · Secondary context only"
                href={assets.airroiPdf}
                filename="Seton_Report_2.pdf"
              >
                <p>
                  <strong>$57,305 annual revenue</strong> at 50% occupancy, with{" "}
                  <strong>$314 ADR, cleaning included</strong>, as displayed by
                  that report.
                </p>
                <p>
                  Not averaged or blended with Report 1. Not used in these
                  projections. No investment ROI is presented because the
                  report’s purchase price input is $0.
                </p>
              </ReportCard>
            </div>
            <p className="si-note">
              All figures are supplied platform estimates, not verified host
              earnings. Differences in report timing, methodology and cleaning
              treatment prevent a direct like for like comparison.
            </p>
          </div>
        </section>
        <section id="location" className="si-section si-location">
          <div className="si-wrap si-location-grid">
            <figure className="si-map">
              <a
                href={media.map}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="View supplied comparable location map at full size"
              >
                <img
                  src={media.map}
                  alt="Supplied Seton comparable map with a blue subject area pin and black comparable listing pins"
                  loading="lazy"
                />
              </a>
              <figcaption>
                Supplied comparable map. Locations are approximate as displayed
                by the research platform.
              </figcaption>
            </figure>
            <div>
              <Heading
                number="01"
                eyebrow="Location and competition"
                title="Closer than you think."
              >
                <p>
                  The competition is right in the neighbourhood. Three selected
                  comparable homes are approximately 300 metres away.
                </p>
              </Heading>
              <div className="si-location-fact">
                <strong>
                  300<span>m</span>
                </strong>
                <p>
                  Three nearby homes.
                  <br />
                  Estimated annual revenue of
                  <br />
                  <b>$62,000 to $69,000.</b>
                </p>
              </div>
              <p>
                The blue pin identifies the subject area and black pins identify
                comparable listings. Nearby properties provide useful context,
                not a guarantee of results.
              </p>
              <a className="si-text-link" href="#competition">
                Explore all nine actual listings{" "}
                <ArrowDown size={17} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
        <section id="competition" className="si-section si-competition">
          <div className="si-wrap">
            <Heading
              eyebrow="The selected comparison set"
              title="Conservative by design."
            >
              <p>
                Our $45,606 starting projection is lower than every property in
                this selected set. That is a deliberate starting point, not a
                guaranteed floor. Explore the listings and compare what makes
                each stay distinctive.
              </p>
            </Heading>
            <div className="si-comp-grid">
              {comparables.map((comp, index) => (
                <article className="si-comp" key={comp.room}>
                  <a
                    className="si-comp-photo"
                    href={`https://www.airbnb.com/rooms/${comp.room}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`View ${comp.name} on Airbnb, opens in a new tab`}
                  >
                    <img
                      src={comp.photo}
                      alt={`Supplied comparable photo for ${comp.name}; not The Seton Social`}
                      loading="lazy"
                    />
                    <span>
                      {String(index + 1).padStart(2, "0")} / {comp.distance} km
                      away
                    </span>
                    <ArrowUpRight
                      className="si-comp-photo-arrow"
                      size={22}
                      aria-hidden="true"
                    />
                  </a>
                  <div className="si-comp-body">
                    <h3>
                      <a
                        href={`https://www.airbnb.com/rooms/${comp.room}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {comp.name}
                      </a>
                    </h3>
                    <p className="si-comp-revenue">
                      {money(comp.revenue)}
                      <span>/ year est.</span>
                    </p>
                    <div className="si-comp-metrics">
                      <span>
                        <b>{money(comp.adr)}</b> ADR
                      </span>
                      <span>
                        <b>{comp.occupancy}%</b> occupancy
                      </span>
                    </div>
                    <a
                      className="si-text-link"
                      href={`https://www.airbnb.com/rooms/${comp.room}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View Airbnb listing{" "}
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
            <p className="si-note">
              Source: Report 1, selected 3 bedroom comparables. Photos are from
              supplied listing materials and report thumbnails, not our
              property. Estimates are not verified host earnings. Listing links
              may change.
            </p>
          </div>
        </section>
        <section className="si-section si-revenue">
          <div className="si-wrap">
            <div className="si-revenue-grid">
              <div>
                <Heading
                  number="02"
                  eyebrow="Revenue context"
                  title="Where we stand."
                >
                  <p>
                    The subject estimate and the selected comparables, shown
                    separately. No market average is implied.
                  </p>
                </Heading>
                <div
                  className="si-revenue-bars"
                  aria-label="Annual estimated gross revenue comparison"
                >
                  {revenueContext.map(row => (
                    <div
                      className={`si-revenue-row${row.name === "Our projection" ? " si-subject-row" : ""}`}
                      key={row.name}
                    >
                      <div>
                        <span>{row.name}</span>
                        <strong>{money(row.revenue)}</strong>
                      </div>
                      <div className="si-bar-track" aria-hidden="true">
                        <span
                          style={{ width: `${(row.revenue / 100000) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="si-seasonality">
                <p className="si-eyebrow">Demand has a rhythm</p>
                <h3>
                  The rhythm
                  <br />
                  of the year.
                </h3>
                <p>
                  Report 1’s monthly chart points to stronger summer revenue,
                  with July the highest month. Quieter months offer an
                  opportunity to assess longer furnished stays, subject to local
                  rules and existing booking commitments.
                </p>
                <div
                  className="si-table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label="Illustrative monthly allocation, scroll horizontally"
                >
                  <div className="si-month-chart" aria-hidden="true">
                    {months.map(([month, value]) => (
                      <div
                        className={`si-month${month === "Jul" ? " si-month-peak" : ""}`}
                        key={month}
                      >
                        <span>${(value / 1000).toFixed(1)}k</span>
                        <div className="si-month-track">
                          <i style={{ height: `${(value / 6100) * 100}%` }} />
                        </div>
                        <b>{month}</b>
                      </div>
                    ))}
                  </div>
                  <table className="si-sr-only">
                    <caption>
                      Illustrative monthly allocation, not exact Report 1
                      monthly figures
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Month</th>
                        <th scope="col">Estimated allocation, CAD</th>
                      </tr>
                    </thead>
                    <tbody>
                      {months.map(([month, value]) => (
                        <tr key={month}>
                          <th scope="row">{month}</th>
                          <td>{money(value)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="si-note">
                  Illustrative allocation estimated from the relative heights of
                  the December 1 Report 1 chart, scaled to the $45,606 annual
                  projection and rounded to $100. These are not exact monthly
                  figures supplied by Report 1. Rounded allocations may not sum
                  to the annual projection.
                </p>
              </div>
            </div>
          </div>
        </section>
        <GrowthScenario />
        <section className="si-section si-design">
          <div className="si-wrap">
            <div className="si-design-heading">
              <Heading
                number="05"
                eyebrow="Beyond the listing"
                title="Design advice you can trust."
              >
                <p>
                  Good hospitality starts with the details. We can help decide
                  where to spend, where to save and how to give a property an
                  identity of its own.
                </p>
              </Heading>
              <p className="si-design-pull">
                A designer aesthetic.
                <br />
                <em>Without the designer price tag.</em>
              </p>
            </div>
            <div className="si-before-after">
              <ExampleImage
                src={media.before}
                alt="Interior before design changes at another project"
                caption="Before · Example from another project."
              />
              <ExampleImage
                src={media.after}
                alt="Interior after design changes at another project"
                caption="After · Example from another project."
              />
            </div>
          </div>
        </section>
        <SetonServicesSection />
        <details open className="si-section si-approach si-seton-plan">
          <summary className="si-wrap">Explore the Seton-specific plan</summary>
          <div className="si-wrap">
            <Heading
              number="06"
              eyebrow="Our 5 P approach"
              title="How this applies to Seton."
            >
              <p>
                A considered strategy, an inviting identity and a professional
                system behind every stay.
              </p>
            </Heading>
            <div className="si-steps">
              <article className="si-step">
                <div className="si-step-index">01</div>
                <div className="si-step-label">
                  <span>Plan</span>
                  <h3>Market intelligence.</h3>
                </div>
                <div className="si-step-content">
                  <p>
                    We begin with the property’s numbers, demand drivers and
                    actual competition. Feasibility comes before spending on
                    furnishings.
                  </p>
                  <a className="si-text-link" href="#research-library">
                    Start with the research{" "}
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </a>
                </div>
              </article>
              <article className="si-step">
                <div className="si-step-index">02</div>
                <div className="si-step-label">
                  <span>Location</span>
                  <h3>Understand the guest.</h3>
                </div>
                <div className="si-step-content">
                  <p>
                    Seton’s hospital, recreation and entertainment offer
                    distinct reasons to visit. We position the home for the
                    guests it can serve.
                  </p>
                  <div className="si-step-images">
                    <ExampleImage
                      src={assets.ymca}
                      alt="Supplied photograph of the Seton neighbourhood YMCA recreation facility"
                      caption="Neighbourhood YMCA recreation. Not a property amenity."
                    />
                    <ExampleImage
                      src={assets.pool}
                      alt="Supplied photograph of the neighbourhood recreation facility pool"
                      caption="Neighbourhood recreation pool. Not a property amenity."
                    />
                  </div>
                </div>
              </article>
              <article className="si-step">
                <div className="si-step-index">03</div>
                <div className="si-step-label">
                  <span>Property</span>
                  <h3>Create a memorable stay.</h3>
                </div>
                <div className="si-step-content">
                  <p>
                    A coherent interior concept and practical improvements,
                    including future entertainment ideas. We prioritize
                    achievable, durable furnishings.
                  </p>
                  <div className="si-step-images">
                    <ExampleImage
                      src={media.conceptOne}
                      alt="Virtually staged interior concept for The Seton Social"
                      caption="Virtually staged Seton concept. Proposed, not existing."
                    />
                    <ExampleImage
                      src={media.conceptTwo}
                      alt="Second virtually staged interior concept for The Seton Social"
                      caption="Virtually staged Seton concept. Proposed, not existing."
                    />
                  </div>
                </div>
              </article>
              <article className="si-step">
                <div className="si-step-index">04</div>
                <div className="si-step-label">
                  <span>Setup</span>
                  <h3>Every detail accounted for.</h3>
                </div>
                <div className="si-step-content">
                  <p>
                    Our furniture estimator helps plan purchases room by room.
                    We guide business licence applications and coordinate
                    property specific fire escape planning and launch
                    preparation, subject to approval.
                  </p>
                  <details className="si-examples-details">
                    <summary>View setup and safety examples</summary>
                    <div className="si-step-images si-three-images">
                      <ExampleImage
                        document
                        src={media.estimator}
                        alt="Furniture estimator example from a different project"
                        caption="Separate project estimator. Not a Seton quote."
                      />
                      <ExampleImage
                        document
                        src={media.licence}
                        alt="Redacted business licence example for a different Calgary property"
                        caption="Separate property licence. Not a Seton approval."
                      />
                      <ExampleImage
                        document
                        src={media.firePlan}
                        alt="Example fire escape plan prepared for another property"
                        caption="Another property’s plan. A new Seton plan is required."
                      />
                    </div>
                  </details>
                </div>
              </article>
              <article className="si-step">
                <div className="si-step-index">05</div>
                <div className="si-step-label">
                  <span>Earn</span>
                  <h3>A thoughtful guest journey.</h3>
                </div>
                <div className="si-step-content">
                  <p>
                    A custom property website, professional welcome kit,
                    illustrated instructions and digital guest guide complement
                    listing creation, pricing, communication and cleaning
                    coordination. Scope and fees are confirmed in the service
                    agreement.
                  </p>
                  <details className="si-examples-details">
                    <summary>View guest experience examples</summary>
                    <div className="si-step-images">
                      <ExampleImage
                        document
                        src={media.guide}
                        alt="Example digital guest guide"
                        caption="Digital guest guide example from a separate project."
                      />
                      <ExampleImage
                        document
                        src={media.instructions}
                        alt="Example illustrated guest instructions"
                        caption="Illustrated instructions example from a separate project."
                      />
                    </div>
                  </details>
                  <Link
                    className="si-button si-button-small"
                    href="/sample-guest-guide"
                  >
                    Try the interactive guest guide{" "}
                    <ArrowUpRight size={16} aria-hidden="true" />
                  </Link>
                  <p className="si-note">
                    Presentation sample for this property. Not live guest
                    instructions.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </details>
        <section className="si-diligence">
          <div className="si-wrap">
            <ShieldCheck size={30} aria-hidden="true" />
            <div>
              <p className="si-eyebrow">Before launch</p>
              <h2>A good plan includes the checks.</h2>
              <p>
                Confirm municipal eligibility, applicable condominium or title
                restrictions, insurance, safety requirements and owner approval.
                Revenue is not guaranteed. This concept proposal is not a
                substitute for independent financial or legal advice.
              </p>
              <ul>
                <li>
                  <Check size={16} aria-hidden="true" />
                  Eligibility and restrictions
                </li>
                <li>
                  <Check size={16} aria-hidden="true" />
                  Insurance and safety
                </li>
                <li>
                  <Check size={16} aria-hidden="true" />
                  Owner approval and agreed fees
                </li>
              </ul>
            </div>
          </div>
        </section>
        <section className="si-closing">
          <div className="si-wrap">
            <p className="si-eyebrow">THE SETON SOCIAL / by BNBManagement.ca</p>
            <h2>
              Anyone can create a listing.
              <br />
              <em>We think beyond it.</em>
            </h2>
            <p>We’ll help you build your business from the ground up.</p>
            <div>
              <a
                className="si-button si-button-coral"
                href="https://bnbmanagement.ca/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Explore BNBManagement.ca{" "}
                <ArrowUpRight size={18} aria-hidden="true" />
              </a>
              <Link className="si-closing-back" href="/seton-social">
                <ArrowLeft size={17} aria-hidden="true" />
                Return to the property story
              </Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="si-footer">
        <div className="si-wrap">
          <span>THE SETON SOCIAL</span>
          <p>
            Prepared for the owners of 19826 45 Street SE, Calgary.
            <br />
            Concept proposal only. Not an active booking website.
          </p>
          <a
            href="https://bnbmanagement.ca/"
            target="_blank"
            rel="noopener noreferrer"
          >
            BNBManagement.ca <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>
      </footer>
    </div>
  );
}
