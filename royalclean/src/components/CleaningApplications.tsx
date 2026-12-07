import { LockSimpleIcon } from "@phosphor-icons/react";
import { FluentIcon, type FluentName } from "./icons/FluentIcon";

// The six cleaning tiles (Dec 6, 2026 refinement): same order, same destinations; each tile now carries its owner
// supplied illustration (public/clean/assets/art) and a Fluent Color icon. Palette C: white cards, Deep Navy Analyzer.
const ART = "/clean/assets/art";
export const CLEANING_SECTIONS: { title: string; subtitle: string; path: string; art: string; icon: FluentName }[] = [
  { title: "Rooms", subtitle: "Care for every room", path: "rooms", art: `${ART}/rooms.webp`, icon: "rooms" },
  { title: "Inventory", subtitle: "Check the essentials", path: "inventory", art: `${ART}/inventory.webp`, icon: "inventory" },
  { title: "Report Issue", subtitle: "Something not right?", path: "issues", art: `${ART}/report-issue.webp`, icon: "issue" },
  { title: "Purchases", subtitle: "Supplies and receipts", path: "purchases", art: `${ART}/supply-run.webp`, icon: "receipt" },
  { title: "Before You Leave", subtitle: "The finishing touches", path: "before-you-leave", art: `${ART}/before-you-go.webp`, icon: "shield" },
];

export interface ProductionApplications {
  analyzerAvailable: boolean;
  onAnalyzer: () => void;
  onSection?: (path: string) => void;
  message: string;
}
/** Presentation only. The verified OPS parent owns the live client/context.
 * Without an explicit production parent, Practice cannot launch live Analyzer.
 * Unwired native sections must not navigate into fictional practice records.
 */
export function CleaningApplications({ navigate, production }: { navigate: (path: string) => void; production?: ProductionApplications }) {
  return (
    <>
      <div className="section-tiles tot-art-tiles" aria-label="Cleaning applications">
        {CLEANING_SECTIONS.map((section) => (
          <button
            type="button"
            className="section-tile tot-art-tile"
            key={section.path}
            disabled={production ? !production.onSection : undefined}
            onClick={production ? (production.onSection ? () => production.onSection!(section.path) : undefined) : () => navigate(`/clean/job/${section.path}`)}
          >
            <img className="tot-art" src={section.art} alt="" loading="lazy" decoding="async" />
            <span className="tot-art-label"><FluentIcon name={section.icon} size={22} /><span><strong>{section.title}</strong><small>{section.subtitle}</small></span></span>
          </button>
        ))}
        <button
          type="button"
          className="section-tile tot-art-tile tot-art-dark"
          disabled={!production?.analyzerAvailable}
          onClick={production?.analyzerAvailable ? production.onAnalyzer : undefined}
          aria-describedby="analyzer-availability"
        >
          <img className="tot-art" src={`${ART}/repair.webp`} alt="" loading="lazy" decoding="async" />
          <span className="tot-art-label">{production?.analyzerAvailable ? <FluentIcon name="analyzer" size={22} /> : <LockSimpleIcon size={20} aria-hidden="true" />}<span><strong>KDABRA Analyzer</strong><small>Scan and assess concerns</small></span></span>
        </button>
      </div>
      <p id="analyzer-availability" className="analyzer-availability">
        {production ? production.message : "KDABRA Analyzer is not available in Practice Mode."}
      </p>
    </>
  );
}
