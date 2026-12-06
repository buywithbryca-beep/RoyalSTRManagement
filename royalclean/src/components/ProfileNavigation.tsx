import { CaretRightIcon, SquaresFourIcon, UserCircleIcon } from "@phosphor-icons/react";
import "./ProfileNavigation.css";

export const PROFILE_NAVIGATION = [{
  heading: "Workspaces",
  entries: [
    { label: "Cleaner", accessibleLabel: "Cleaner", detail: "Open live cleaning jobs", path: "/clean/worker", icon: UserCircleIcon, featured: true },
    { label: "Manager", accessibleLabel: "Manager", detail: "Properties, team and cleaning records", path: "/clean/ops", icon: SquaresFourIcon },
  ],
}];

/** Both live workspaces use the existing shared operations backend. */
export function ProfileNavigation({ navigate }: {
  navigate: (path: string) => void;
  openPracticeManagement: () => void;
}) {
  return <div className="profile-navigation">{PROFILE_NAVIGATION.map(({ heading, entries }) =>
    <section className="profile-navigation-group" key={heading} aria-label={heading}>
      <h2>{heading}</h2><div className="profile-navigation-grid">{entries.map(entry => {
        const Icon = entry.icon;
        return <button type="button" key={entry.path} className={`profile-navigation-card${"featured" in entry && entry.featured ? " profile-navigation-card-featured" : ""}`} aria-label={entry.accessibleLabel} onClick={() => navigate(entry.path)}>
          <span className="profile-navigation-icon"><Icon size={25} weight="duotone" aria-hidden="true" /></span>
          <span className="profile-navigation-copy"><strong>{entry.label}</strong><small>{entry.detail}</small></span>
          <CaretRightIcon className="profile-navigation-caret" size={17} aria-hidden="true" />
        </button>;
      })}</div>
    </section>
  )}</div>;
}
