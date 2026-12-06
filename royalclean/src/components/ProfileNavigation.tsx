import {
  CaretRightIcon,
  ClipboardTextIcon,
  ScanIcon,
  ShieldCheckIcon,
  SquaresFourIcon,
  TestTubeIcon,
  UserCircleIcon,
} from "@phosphor-icons/react";
import "./ProfileNavigation.css";

export const PROFILE_NAVIGATION = [
  {
    heading: "Workspaces",
    entries: [
      { label: "Cleaner sign in", accessibleLabel: "Cleaner sign in", detail: "Existing cleaner account", path: "/clean/worker", icon: UserCircleIcon, featured: true },
      { label: "Manager dashboard", accessibleLabel: "Open manager dashboard", detail: "Shared live cleaning records", path: "/clean/ops", icon: SquaresFourIcon },
    ],
  },
  {
    heading: "Legacy Practice · optional",
    entries: [
      { label: "Practice cleaner", accessibleLabel: "Open legacy practice cleaner", detail: "Fictional work on this device", path: "/clean/practice", icon: TestTubeIcon },
      { label: "Practice dashboard", accessibleLabel: "Open existing practice dashboard", detail: "Existing device practice only", path: "/clean/manager", icon: ShieldCheckIcon },
      { label: "Practice management", accessibleLabel: "Open practice management", detail: "Local review tools", path: "/clean/management", icon: ClipboardTextIcon },
    ],
  },
  {
    heading: "Analyzer testing",
    entries: [
      { label: "Analyzer sandbox", accessibleLabel: "Try Analyzer sandbox", detail: "Isolated integration test", path: "/clean/analyzer-preview", icon: ScanIcon },
      { label: "Analyzer practice", accessibleLabel: "Try local Analyzer practice", detail: "Fictional data on this device", path: "/clean/analyzer-practice", icon: TestTubeIcon },
    ],
  },
];

/** Presentation only: every action still uses App's protected navigation function. */
export function ProfileNavigation({
  navigate,
  openPracticeManagement,
}: {
  navigate: (path: string) => void;
  openPracticeManagement: () => void;
}) {
  return (
    <div className="profile-navigation">
      {PROFILE_NAVIGATION.map(({ heading, entries }) => (
        <section className="profile-navigation-group" key={heading} aria-label={heading}>
          <h2>{heading}</h2>
          <div className="profile-navigation-grid">
            {entries.map((entry) => {
              const Icon = entry.icon;
              return (
                <button
                  type="button"
                  key={entry.path}
                  className={`profile-navigation-card${"featured" in entry && entry.featured ? " profile-navigation-card-featured" : ""}`}
                  aria-label={entry.accessibleLabel}
                  onClick={() => entry.path === "/clean/management" ? openPracticeManagement() : navigate(entry.path)}
                >
                  <span className="profile-navigation-icon"><Icon size={25} weight="duotone" aria-hidden="true" /></span>
                  <span className="profile-navigation-copy"><strong>{entry.label}</strong><small>{entry.detail}</small></span>
                  <CaretRightIcon className="profile-navigation-caret" size={17} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
