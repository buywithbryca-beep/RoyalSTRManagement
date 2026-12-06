import {
  CaretRightIcon,
  LockSimpleIcon,
  PackageIcon,
  ReceiptIcon,
  ScanIcon,
  ShieldCheckIcon,
  SquaresFourIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";

export const CLEANING_SECTIONS = [
  { title: "Rooms", subtitle: "Care for every room", path: "rooms", icon: SquaresFourIcon },
  { title: "Inventory", subtitle: "Check the essentials", path: "inventory", icon: PackageIcon },
  { title: "Report Issue", subtitle: "Something not right?", path: "issues", icon: WarningCircleIcon },
  { title: "Purchases", subtitle: "Supplies & receipts", path: "purchases", icon: ReceiptIcon },
  { title: "Before You Leave", subtitle: "The finishing touches", path: "before-you-leave", icon: ShieldCheckIcon },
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
      <div className="section-tiles" aria-label="Cleaning applications">
        {CLEANING_SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <button
              type="button"
              className="section-tile"
              key={section.path}
              disabled={production ? !production.onSection : undefined}
              onClick={production ? (production.onSection ? () => production.onSection!(section.path) : undefined) : () => navigate(`/clean/job/${section.path}`)}
            >
              <span className="tile-icon"><Icon size={34} weight="duotone" aria-hidden="true" /></span>
              <span><strong>{section.title}</strong><small>{section.subtitle}</small></span>
              <CaretRightIcon size={17} aria-hidden="true" />
            </button>
          );
        })}
        <button
          type="button"
          className="section-tile"
          disabled={!production?.analyzerAvailable}
          onClick={production?.analyzerAvailable ? production.onAnalyzer : undefined}
          aria-describedby="analyzer-availability"
        >
          <span className="tile-icon"><ScanIcon size={34} weight="duotone" aria-hidden="true" /></span>
          <span><strong>KDABRA Analyzer</strong><small>Scan &amp; assess concerns.</small></span>
          {production?.analyzerAvailable ? <CaretRightIcon size={17} aria-hidden="true" /> : <LockSimpleIcon size={17} aria-hidden="true" />}
        </button>
      </div>
      <p id="analyzer-availability" className="analyzer-availability">
        {production ? production.message : "KDABRA Analyzer is not available in Practice Mode."}
      </p>
    </>
  );
}
