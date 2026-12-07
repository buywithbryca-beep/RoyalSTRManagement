import { LockSimpleIcon, PackageIcon } from "@phosphor-icons/react";

// The six cleaning tiles (design overhaul, Dec 6, 2026): same order and destinations. Each tile is a solid Palette C
// colour with the owner's line art drawn in the tile's ink colour (the art is a transparent mask, so one file serves
// any colour). Inventory has no line art yet, so it shows a large drawn package until one is supplied.
const LINE = "/clean/assets/line";
type Tile = { title: string; subtitle: string; path: string; art: string | null; tone: string };
export const CLEANING_SECTIONS: Tile[] = [
  { title: "Rooms", subtitle: "Care for every room", path: "rooms", art: `${LINE}/rooms.webp`, tone: "cobalt" },
  { title: "Inventory", subtitle: "Check the essentials", path: "inventory", art: `${LINE}/inventory.webp`, tone: "aqua-soft" },
  { title: "Report Issue", subtitle: "Something not right?", path: "issues", art: `${LINE}/issue.webp`, tone: "slate" },
  { title: "Purchases", subtitle: "Supplies and receipts", path: "purchases", art: `${LINE}/purchases.webp`, tone: "slate-soft" },
  { title: "Before You Leave", subtitle: "The finishing touches", path: "before-you-leave", art: `${LINE}/leave.webp`, tone: "aqua" },
];

export interface ProductionApplications {
  analyzerAvailable: boolean;
  onAnalyzer: () => void;
  onSection?: (path: string) => void;
  message: string;
}
function Art({ src }: { src: string | null }) {
  if (!src) return <span className="os-tile-art os-tile-icon" aria-hidden="true"><PackageIcon size={120} weight="thin" /></span>;
  return <span className="os-tile-art" aria-hidden="true" style={{ WebkitMaskImage: `url(${src})`, maskImage: `url(${src})` }} />;
}
/** Presentation only. The verified OPS parent owns the live client/context.
 * Without an explicit production parent, Practice cannot launch live Analyzer.
 * Unwired native sections must not navigate into fictional practice records.
 */
export function CleaningApplications({ navigate, production }: { navigate: (path: string) => void; production?: ProductionApplications }) {
  return (
    <>
      <div className="section-tiles os-tiles" aria-label="Cleaning applications">
        {CLEANING_SECTIONS.map((section) => (
          <button
            type="button"
            className={`os-tile tone-${section.tone}`}
            key={section.path}
            disabled={production ? !production.onSection : undefined}
            onClick={production ? (production.onSection ? () => production.onSection!(section.path) : undefined) : () => navigate(`/clean/job/${section.path}`)}
          >
            <span className="os-tile-text"><strong>{section.title}</strong><small>{section.subtitle}</small></span>
            <Art src={section.art} />
          </button>
        ))}
        <button
          type="button"
          className="os-tile tone-navy"
          disabled={!production?.analyzerAvailable}
          onClick={production?.analyzerAvailable ? production.onAnalyzer : undefined}
          aria-describedby="analyzer-availability"
        >
          <span className="os-tile-text"><strong>KDABRA Analyzer</strong><small>{production?.analyzerAvailable ? "Scan and assess concerns" : <><LockSimpleIcon size={14} aria-hidden="true" /> Not available</>}</small></span>
          <Art src={`${LINE}/analyzer.webp`} />
        </button>
      </div>
      <p id="analyzer-availability" className="analyzer-availability">
        {production ? production.message : "KDABRA Analyzer is not available in Practice Mode."}
      </p>
    </>
  );
}
