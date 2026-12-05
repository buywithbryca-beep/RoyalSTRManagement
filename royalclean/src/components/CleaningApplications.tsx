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

/** UI preparation only. No Analyzer route, auth handoff, upload or analysis call exists.
 * Enabling requires Claude's existing RoyalSTR contract and verified server authorization.
 * Practice Mode must never launch the production Analyzer, even with an OPS session.
 */
export function CleaningApplications({ navigate }: { navigate: (path: string) => void }) {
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
              onClick={() => navigate(`/clean/job/${section.path}`)}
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
          disabled
          aria-describedby="analyzer-availability"
        >
          <span className="tile-icon"><ScanIcon size={34} weight="duotone" aria-hidden="true" /></span>
          <span><strong>KDABRA Analyzer</strong><small>Scan &amp; assess concerns.</small></span>
          <LockSimpleIcon size={17} aria-hidden="true" />
        </button>
      </div>
      <p id="analyzer-availability" className="analyzer-availability">
        KDABRA Analyzer is not available in Practice Mode.
      </p>
    </>
  );
}
