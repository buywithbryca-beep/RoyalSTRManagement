import { type ReactNode, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CarFront,
  Check,
  CircleHelp,
  ClipboardCheck,
  Copy,
  DoorOpen,
  ExternalLink,
  Flag,
  House,
  KeyRound,
  MapPin,
  Menu,
  PackageOpen,
  ParkingSquare,
  Phone,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Target,
  Trophy,
  Utensils,
  Wifi,
  X,
} from "lucide-react";
import { sampleGuestGuide } from "@/lib/sampleGuestGuideData";
import { setonSampleAssets as assets } from "@/lib/setonSampleData";
import "./SampleGuestGuide.css";
import {
  type CopperfieldFavourite,
  type CopperfieldGuestGuideData,
} from "@/lib/copperfieldGuestGuideData";

type TabId =
  | "welcome"
  | "arrival"
  | "wifi"
  | "parking"
  | "explore"
  | "favourites"
  | "rules"
  | "checkout"
  | "shopping"
  | "details"
  | "golf"
  | "pickleball"
  | "help";

type GuideTab = {
  id: TabId;
  label: string;
  detail: string;
  icon: typeof House;
};

const TABS: GuideTab[] = [
  { id: "welcome", label: "Welcome", detail: "Start here", icon: House },
  { id: "arrival", label: "Check In", detail: "Arrival hub", icon: DoorOpen },
  {
    id: "checkout",
    label: "Check Out",
    detail: "Departure",
    icon: ClipboardCheck,
  },
  {
    id: "parking",
    label: "Parking",
    detail: "Your vehicle",
    icon: ParkingSquare,
  },
  { id: "wifi", label: "Wi Fi", detail: "Connect", icon: Wifi },
  {
    id: "rules",
    label: "House Rules",
    detail: "Good to know",
    icon: ShieldCheck,
  },
  {
    id: "details",
    label: "The Home",
    detail: "Property details",
    icon: BedDouble,
  },
  { id: "explore", label: "Explore", detail: "Nearby guide", icon: MapPin },
  {
    id: "shopping",
    label: "Shopping & Dining",
    detail: "130 Ave essentials",
    icon: ShoppingBag,
  },
  {
    id: "favourites",
    label: "Our Favourites",
    detail: "Saved places",
    icon: Star,
  },
  {
    id: "golf",
    label: "Golf",
    detail: "Tee time nearby",
    icon: Trophy,
  },
  {
    id: "pickleball",
    label: "Pickleball",
    detail: "Find indoor courts",
    icon: Target,
  },
  { id: "help", label: "Need Help", detail: "Stay support", icon: CircleHelp },
];

function useUnlistedGuideMeta() {
  useEffect(() => {
    const priorTitle = document.title;
    document.title = "The Seton Social | Concept Welcome Guide";
    const inheritedMetadata = Array.from(
      document.head.querySelectorAll(
        'meta[property^="og:"], meta[name^="twitter:"], link[rel="canonical"], script[type="application/ld+json"]'
      )
    );
    inheritedMetadata.forEach(element => element.remove());
    const description = document.head.querySelector<HTMLMetaElement>(
      'meta[name="description"]'
    );
    const priorDescription = description?.content;
    if (description)
      description.content =
        "The Seton Social concept welcome guide for 19826 45 St SE, Calgary. Connection and arrival details are illustrative.";
    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const hadRobots = Boolean(robots);
    const priorRobots = robots?.content;
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.appendChild(robots);
    }
    robots.content = "noindex, nofollow, noarchive";
    return () => {
      document.title = priorTitle;
      inheritedMetadata.forEach(element => document.head.appendChild(element));
      if (description) description.content = priorDescription ?? "";
      if (hadRobots && robots) robots.content = priorRobots ?? "";
      else robots?.remove();
    };
  }, []);
}

function getRequestedTab(): TabId {
  const requested = new URLSearchParams(
    window.location.hash.replace(/^#/, "")
  ).get("tab");
  return TABS.some(tab => tab.id === requested)
    ? (requested as TabId)
    : "welcome";
}

function GuideImage({
  src,
  alt,
  className = "",
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  if (!src) return null;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading="lazy"
      decoding="async"
    />
  );
}

function CopyValue({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const helper = document.createElement("textarea");
      helper.value = value;
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <div className="flex items-center justify-between gap-3 rounded-[1.2rem] border border-white/15 bg-white/[0.1] px-4 py-3">
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-soft)]">
          {label}
        </p>
        <p className="mt-1 break-all text-sm font-bold tracking-[0.03em] text-white">
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={copy}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[var(--sample-ink)] shadow-[0_8px_18px_rgba(0,0,0,0.18)] transition hover:bg-[var(--sample-paper)] active:scale-[0.96]"
        aria-label={`Copy ${label}`}
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}

function AppTile({
  tab,
  onClick,
  active = false,
}: {
  tab: GuideTab;
  onClick: () => void;
  active?: boolean;
}) {
  const Icon = tab.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`sample-app-tile group flex min-h-[172px] flex-col items-center justify-center rounded-[1.45rem] border bg-[var(--sample-paper)] px-3 py-4 text-center shadow-[0_8px_18px_rgba(11,11,11,0.06)] transition duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_13px_24px_rgba(11,11,11,0.12)] active:scale-[0.97] ${active ? "border-[var(--sample-ink)] ring-2 ring-[var(--sample-soft)]" : "border-[var(--sample-paper)]"}`}
      aria-label={`Open ${tab.label}`}
      aria-current={active ? "page" : undefined}
    >
      <span className="sample-tile-icon flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-[var(--sample-ink)] text-white shadow-[0_7px_15px_rgba(11,11,11,0.24)] transition group-hover:scale-105">
        <Icon className="h-8 w-8" strokeWidth={1.8} />
      </span>
      <span className="mt-3 block text-sm font-extrabold tracking-[-0.02em] text-[var(--sample-ink)]">
        {tab.label}
      </span>
      <span className="mt-1 block text-[10px] font-semibold text-[var(--sample-ink)]">
        {tab.detail}
      </span>
    </button>
  );
}

function AppHeader({
  activeTab,
  onMenu,
}: {
  activeTab: GuideTab;
  onMenu: () => void;
}) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--sample-soft)] bg-[var(--sample-paper)]/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[0.9rem] bg-[var(--sample-ink)] text-[var(--sample-paper)] shadow-[0_7px_16px_rgba(11,11,11,0.22)]">
            <House className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.19em] text-[var(--sample-ink)]">
              The Seton Social
            </p>
            <h1
              className="truncate text-base font-extrabold tracking-[-0.03em] text-[var(--sample-ink)]"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              WELCOME GUIDE
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full bg-[var(--sample-paper)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.13em] text-[var(--sample-ink)] sm:flex">
            <Sparkles className="h-3.5 w-3.5" /> Concept edition
          </span>
          <button
            type="button"
            onClick={onMenu}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--sample-soft)] bg-white text-[var(--sample-ink)] shadow-sm transition hover:bg-[var(--sample-paper)] active:scale-[0.96]"
            aria-label="Open guide menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div className="mx-auto flex max-w-5xl items-center gap-2 overflow-x-auto px-4 pb-3 sm:px-6">
        <a
          href="/seton-social"
          className="sample-return-link"
          aria-label="Return to The Seton Social property overview"
          title="Back to the property concept"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          The Seton Social
        </a>
        <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--sample-ink)]" />
        <span className="whitespace-nowrap text-xs font-semibold text-[var(--sample-ink)]">
          {activeTab.label}
        </span>
        <span className="text-xs text-[var(--sample-soft)]">/</span>
        <span className="whitespace-nowrap text-xs text-[var(--sample-ink)]">
          {activeTab.detail}
        </span>
      </div>
    </header>
  );
}

function AppPanel({
  eyebrow,
  title,
  detail,
  icon: Icon,
  children,
}: {
  eyebrow: string;
  title: string;
  detail?: string;
  icon: typeof House;
  children: ReactNode;
}) {
  return (
    <section className="sample-app-panel overflow-hidden rounded-[1.85rem] border border-white bg-white shadow-[0_16px_36px_rgba(11,11,11,0.09)]">
      <div className="sample-panel-heading flex items-start justify-between gap-4 border-b border-[var(--sample-paper)] bg-[linear-gradient(135deg,var(--sample-paper)_0%,var(--sample-paper)_100%)] px-5 py-5 sm:px-7">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.19em] text-[var(--sample-ink)]">
            {eyebrow}
          </p>
          <h2
            className="mt-1.5 text-2xl font-extrabold tracking-[-0.04em] text-[var(--sample-ink)] sm:text-3xl"
            style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
          >
            {title}
          </h2>
          {detail && (
            <p
              className="mt-1.5 text-sm text-[var(--sample-ink)]"
              style={{
                fontFamily: "Georgia, 'Times New Roman', serif",
                fontStyle: "italic",
              }}
            >
              {detail}
            </p>
          )}
        </div>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[1rem] bg-white text-[var(--sample-ink)] shadow-sm">
          <Icon className="h-6 w-6" />
        </span>
      </div>
      <div className="px-5 py-6 sm:px-7 sm:py-7">{children}</div>
    </section>
  );
}

function MapLink({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2 rounded-full bg-[var(--sample-ink)] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_16px_rgba(11,11,11,0.22)] transition hover:bg-[var(--sample-ink)] active:scale-[0.97]"
    >
      <MapPin className="h-4 w-4" /> Open directions{" "}
      <ExternalLink className="h-3.5 w-3.5" />
    </a>
  );
}

function WelcomeScreen({
  guide,
  onNavigate,
  visuals,
}: {
  guide: CopperfieldGuestGuideData;
  onNavigate: (tab: TabId) => void;
  visuals: Record<string, string>;
}) {
  return (
    <div className="space-y-5">
      <section className="sample-welcome-panel overflow-hidden rounded-[1.85rem] bg-[var(--sample-ink)] text-white shadow-[0_18px_38px_rgba(11,11,11,0.19)]">
        <div className="grid lg:grid-cols-[1fr_0.95fr]">
          <div className="relative px-5 py-7 sm:px-7 sm:py-8">
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--sample-soft)]">
              The Seton Social
            </p>
            <h2 className="sample-display mt-3 text-4xl leading-[1.03] text-white sm:text-5xl">
              STAY, EXPLORE,
              <br />
              &amp; ENJOY
            </h2>
            <div className="mt-5 flex items-start gap-2.5 text-sm leading-6 text-white/90">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sample-soft)]" />
              <span>{guide.checkIn.address}</span>
            </div>
            <a
              href={guide.checkIn.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="sample-maps-cta mt-5 inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full border border-white/90 bg-[var(--sample-soft)] px-6 py-3 text-base font-extrabold text-[var(--sample-ink)] transition hover:bg-white active:scale-[0.97]"
            >
              <MapPin className="h-5 w-5" /> Open in Maps{" "}
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
          <figure className="flex flex-col justify-center bg-[var(--sample-paper)] text-[var(--sample-ink)]">
            <img
              src={visuals.houseFront}
              alt="Virtually staged townhouse exterior at 19826 45 St SE, Calgary"
              className="sample-welcome-image"
              fetchPriority="high"
            />
            <figcaption className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.15em]">
              Your Calgary stay · virtually staged exterior
            </figcaption>
          </figure>
        </div>
      </section>
      <section className="rounded-[1.85rem] border border-[var(--sample-paper)] bg-white p-4 shadow-[0_12px_30px_rgba(11,11,11,0.07)] sm:p-5">
        <div className="mb-4 flex items-end justify-between gap-4 px-1">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.19em] text-[var(--sample-ink)]">
              Your stay
            </p>
            <h3
              className="mt-1 text-xl font-extrabold tracking-[-0.035em] text-[var(--sample-ink)]"
              style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
              Choose a guide
            </h3>
          </div>
          <span className="hidden text-xs text-[var(--sample-ink)] sm:block">
            Tap an icon to open
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TABS.filter(tab => tab.id !== "welcome").map(tab => (
            <AppTile
              key={tab.id}
              tab={tab}
              onClick={() => onNavigate(tab.id)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function FavouriteCard({ favourite }: { favourite: CopperfieldFavourite }) {
  const body = (
    <>
      <div className="overflow-hidden bg-[var(--sample-paper)]">
        <GuideImage
          src={favourite.image}
          alt={favourite.name}
          className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="p-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
          {favourite.category}
        </p>
        <h3 className="mt-2 text-xl font-extrabold tracking-[-0.03em] text-[var(--sample-ink)]">
          {favourite.name}
        </h3>
        <p className="mt-3 text-sm leading-6 text-[var(--sample-ink)]">
          {favourite.blurb}
        </p>
        {favourite.website && (
          <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--sample-ink)]">
            Visit website <ExternalLink className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </>
  );
  return (
    <article className="group overflow-hidden rounded-[1.35rem] border border-[var(--sample-paper)] bg-[var(--sample-paper)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(11,11,11,0.12)]">
      {favourite.website ? (
        <a
          href={favourite.website}
          target="_blank"
          rel="noreferrer"
          className="block focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[var(--sample-ink)]"
        >
          {body}
        </a>
      ) : (
        body
      )}
      {favourite.secondaryImage && (
        <figure className="border-t border-[var(--sample-soft)] bg-[var(--sample-paper)] p-4">
          <a
            href={favourite.secondaryImage}
            target="_blank"
            rel="noreferrer"
            className="block overflow-hidden rounded-xl border border-[var(--sample-soft)] bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sample-ink)]"
            aria-label={`Open ${favourite.name} second image full size`}
          >
            <GuideImage
              src={favourite.secondaryImage}
              alt={`${favourite.name} ${favourite.secondaryImageCaption || "second image"}`}
              className="h-auto w-full object-contain"
            />
            <span className="flex min-h-11 items-center justify-center gap-2 bg-[var(--sample-paper)] px-3 py-2.5 text-sm font-bold text-[var(--sample-ink)]">
              Open full size <ExternalLink className="h-4 w-4" />
            </span>
          </a>
          {favourite.secondaryImageCaption && (
            <figcaption className="mt-3 text-xs leading-5 text-[var(--sample-ink)]">
              {favourite.secondaryImageCaption}
            </figcaption>
          )}
        </figure>
      )}
    </article>
  );
}

function GuideShell({ guide }: { guide: CopperfieldGuestGuideData }) {
  const visuals = guide.visuals;
  const [activeTab, setActiveTab] = useState<TabId>(getRequestedTab);
  const [menuOpen, setMenuOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const active = TABS.find(tab => tab.id === activeTab) ?? TABS[0];
  const favourites = guide.favourites;
  const explorePlaces = guide.explore;
  useEffect(() => {
    const syncTab = () => setActiveTab(getRequestedTab());
    window.addEventListener("hashchange", syncTab);
    return () => window.removeEventListener("hashchange", syncTab);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = priorOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);
  const arrivalVisuals = useMemo(
    () => [
      {
        source: visuals.houseFront,
        alt: "19826 45 St SE, Calgary · virtually staged exterior",
      },
    ],
    [visuals]
  );
  const selectTab = (nextTab: TabId) => {
    setActiveTab(nextTab);
    const params = new URLSearchParams();
    params.set("tab", nextTab);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}#${params.toString()}`
    );
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
  };
  const mobileTabs: TabId[] = [
    "welcome",
    "arrival",
    "checkout",
    "parking",
    "wifi",
  ];

  return (
    <main className="sample-guest-guide min-h-screen bg-[radial-gradient(circle_at_10%_0%,var(--sample-paper)_0%,var(--sample-paper)_40%,var(--sample-paper)_100%)] pb-24 text-[var(--sample-ink)]">
      <AppHeader activeTab={active} onMenu={() => setMenuOpen(true)} />
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="sample-menu-backdrop fixed inset-0 z-50 bg-[var(--sample-ink)]/35 p-3 sm:p-6"
            onClick={() => setMenuOpen(false)}
          >
            <motion.nav
              initial={{ y: reducedMotion ? 0 : -20, opacity: 0.96 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: reducedMotion ? 0 : -20, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="mx-auto mt-2 max-w-xl max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain rounded-[1.85rem] border border-white bg-[var(--sample-paper)] shadow-[0_24px_60px_rgba(11,11,11,0.30)]"
              onClick={event => event.stopPropagation()}
              aria-label="Guest guide sections"
              role="dialog"
              aria-modal="true"
            >
              <div className="flex items-center justify-between border-b border-[var(--sample-paper)] px-5 py-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                    WELCOME GUIDE
                  </p>
                  <p
                    className="mt-1 text-lg font-extrabold text-[var(--sample-ink)]"
                    style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
                  >
                    STAY, EXPLORE, &amp; ENJOY
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--sample-paper)] text-[var(--sample-ink)]"
                  aria-label="Close guide menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
                {TABS.map(tab => (
                  <AppTile
                    key={tab.id}
                    tab={tab}
                    active={tab.id === activeTab}
                    onClick={() => selectTab(tab.id)}
                  />
                ))}
              </div>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-8">
        <p className="sample-notice mb-4 rounded-2xl px-4 py-3 text-xs leading-5">
          The concept edition · Connection and arrival details are illustrative.
        </p>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: reducedMotion ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -8 }}
            transition={{
              duration: reducedMotion ? 0 : 0.22,
              ease: [0.23, 1, 0.32, 1],
            }}
          >
            {activeTab === "welcome" && (
              <WelcomeScreen
                guide={guide}
                onNavigate={selectTab}
                visuals={visuals}
              />
            )}
            {activeTab === "arrival" && (
              <AppPanel
                eyebrow="Arrival first"
                title="Check In"
                detail="Find the home, enter easily, and settle in"
                icon={DoorOpen}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[1.2rem] bg-[var(--sample-paper)] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                      Check In
                    </p>
                    <p className="mt-1.5 text-xl font-extrabold text-[var(--sample-ink)]">
                      {guide.checkIn.arrivalTime}
                    </p>
                  </div>
                  <div className="rounded-[1.2rem] bg-[var(--sample-paper)] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                      Your address
                    </p>
                    <p className="mt-1.5 text-sm font-bold leading-snug text-[var(--sample-ink)]">
                      {guide.checkIn.address}
                    </p>
                    <div className="mt-3">
                      <MapLink href={guide.checkIn.mapsUrl} />
                    </div>
                  </div>
                </div>
                <div className="mt-6 grid gap-4">
                  {arrivalVisuals.map(image => (
                    <figure
                      key={image.source}
                      className="overflow-hidden rounded-[1.3rem] border border-[var(--sample-soft)] bg-[var(--sample-paper)]"
                    >
                      <GuideImage
                        src={image.source}
                        alt={image.alt}
                        className="h-auto w-full object-contain"
                      />
                      <figcaption className="px-3 py-2 text-xs font-semibold text-[var(--sample-ink)]">
                        {image.alt}
                      </figcaption>
                    </figure>
                  ))}
                </div>
                <ol className="mt-6 space-y-3">
                  {guide.checkIn.steps.map((step, index) => (
                    <li
                      key={step}
                      className="flex items-start gap-3 rounded-[1.1rem] border border-[var(--sample-paper)] bg-[var(--sample-paper)] p-3.5"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sample-ink)] text-[10px] font-bold text-white">
                        {index + 1}
                      </span>
                      <p className="pt-0.5 text-sm leading-6 text-[var(--sample-ink)]">
                        {step}
                      </p>
                    </li>
                  ))}
                </ol>
                <div className="mt-6 rounded-[1.35rem] border border-[var(--sample-soft)] bg-[var(--sample-paper)] p-5">
                  <div className="flex items-start gap-3">
                    <KeyRound className="mt-0.5 h-6 w-6 shrink-0 text-[var(--sample-ink)]" />
                    <div>
                      <p className="text-sm font-extrabold text-[var(--sample-ink)]">
                        Smart lock · sample
                      </p>
                      <p className="mt-2 text-sm leading-6 text-[var(--sample-ink)]">
                        {guide.checkIn.lock.codeNote}
                      </p>
                      <p className="mt-2 text-sm leading-6 text-[var(--sample-ink)]">
                        {guide.checkIn.lock.lockNote}
                      </p>
                    </div>
                  </div>
                </div>
              </AppPanel>
            )}
            {activeTab === "wifi" && (
              <AppPanel
                eyebrow="Connect"
                title="Wi Fi"
                detail="Example connection details for this presentation"
                icon={Wifi}
              >
                <div className="sample-wifi-panel rounded-[1.55rem] bg-[linear-gradient(135deg,var(--sample-ink)_0%,var(--sample-ink)_100%)] p-5 text-white shadow-[0_14px_28px_rgba(11,11,11,0.22)] sm:p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/12 text-[var(--sample-paper)]">
                      <Wifi className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-soft)]">
                        Presentation example
                      </p>
                      <p className="mt-1 text-lg font-extrabold">
                        Sample guest Wi Fi
                      </p>
                    </div>
                  </div>
                  <div className="mt-6 space-y-3">
                    <CopyValue
                      label="Network name"
                      value={guide.wifi.network}
                    />
                    <CopyValue label="Password" value={guide.wifi.password} />
                  </div>
                </div>
                <p className="mt-4 px-1 text-sm leading-6 text-[var(--sample-ink)]">
                  Tap the copy circle, then paste the details into your device’s
                  Wi Fi settings.
                </p>
              </AppPanel>
            )}
            {activeTab === "parking" && (
              <AppPanel
                eyebrow="Get settled"
                title="Parking"
                detail="Confirmed parking instructions would appear here"
                icon={ParkingSquare}
              >
                <div className="grid gap-3 sm:grid-cols-[0.72fr_1.28fr]">
                  <div className="rounded-[1.35rem] bg-[var(--sample-ink)] p-5 text-white">
                    <CarFront className="h-7 w-7 text-[var(--sample-paper)]" />
                    <p className="mt-8 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--sample-soft)]">
                      Parking
                    </p>
                    <h3
                      className="mt-2 text-2xl font-extrabold tracking-[-0.035em]"
                      style={{
                        fontFamily: "Georgia, 'Times New Roman', serif",
                      }}
                    >
                      {guide.parking.title}
                    </h3>
                  </div>
                  <div className="rounded-[1.35rem] border border-[var(--sample-soft)] bg-[var(--sample-paper)] p-5">
                    <p className="text-sm leading-7 text-[var(--sample-ink)]">
                      {guide.parking.detail}
                    </p>
                  </div>
                </div>
                <div className="mt-6">
                  <MapLink href={guide.checkIn.mapsUrl} />
                </div>
              </AppPanel>
            )}
            {activeTab === "explore" && (
              <AppPanel
                eyebrow="Explore"
                title="Nearby Guide"
                detail="Sample ideas for your Calgary stay"
                icon={MapPin}
              >
                <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
                  <div className="rounded-[1.35rem] bg-[var(--sample-paper)] p-5">
                    <MapPin className="h-7 w-7 text-[var(--sample-ink)]" />
                    <h3
                      className="mt-6 text-2xl font-extrabold tracking-[-0.04em] text-[var(--sample-ink)]"
                      style={{
                        fontFamily: "Georgia, 'Times New Roman', serif",
                      }}
                    >
                      Make the most of Calgary.
                    </h3>
                    <p className="mt-3 text-sm leading-7 text-[var(--sample-ink)]">
                      Explore Calgary with the sample recommendations below.
                      These are carried over as presentation content; travel
                      times and neighbourhood details for this home have not
                      been verified.
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      [
                        "Outdoor ideas",
                        [
                          "Walking path, bike trail and pond",
                          "Outdoor rink and basketball court",
                          "Soccer field and green space",
                          "7 Eleven, health clinic, pharmacy and dentist",
                        ],
                      ],
                      [
                        "130 Ave essentials",
                        [
                          "Walmart Supercentre",
                          "Real Canadian Superstore",
                          "Lina’s Italian Market",
                          "Shoppers Drug Mart",
                          "GoodLife Fitness",
                        ],
                      ],
                      [
                        "South Calgary",
                        [
                          "South Health Campus",
                          "Seton YMCA",
                          "McKenzie Meadows Golf",
                          "Cineplex VIP",
                          "Southcentre and Chinook malls",
                        ],
                      ],
                      [
                        "Day out",
                        [
                          "Heritage Park Historical Village",
                          "Fish Creek Park",
                          "The Military Museums",
                          "Calgary Tower",
                          "Calgary Zoo",
                        ],
                      ],
                    ].map(([heading, places]) => (
                      <section
                        key={heading as string}
                        className="rounded-[1.25rem] border border-[var(--sample-paper)] bg-[var(--sample-paper)] p-4"
                      >
                        <p className="text-xs font-bold uppercase tracking-[0.15em] text-[var(--sample-ink)]">
                          {heading as string}
                        </p>
                        <ul className="mt-4 space-y-2 text-sm leading-5 text-[var(--sample-ink)]">
                          {(places as string[]).map(place => (
                            <li key={place}>{place}</li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                </div>
                <div className="mt-7 border-t border-[var(--sample-paper)] pt-6">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                    Handpicked for your stay
                  </p>
                  <h3 className="mt-1 text-2xl font-extrabold tracking-[-0.04em] text-[var(--sample-ink)]">
                    Explore picks
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--sample-ink)]">
                    Sample local ideas for this presentation. Tap any card with
                    a website to learn more.
                  </p>
                  <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {explorePlaces.map(place => (
                      <FavouriteCard
                        key={`${place.name}-${place.website}`}
                        favourite={place}
                      />
                    ))}
                  </div>
                </div>
              </AppPanel>
            )}
            {activeTab === "favourites" && (
              <AppPanel
                eyebrow="Our favourites"
                title="Saved Places"
                detail="A few personal recommendations for your stay"
                icon={Star}
              >
                <div className="mb-6 rounded-[1.3rem] border border-[var(--sample-soft)] bg-[var(--sample-paper)] p-4 text-sm leading-6 text-[var(--sample-ink)]">
                  <p className="font-extrabold text-[var(--sample-ink)]">
                    A few guest picks
                  </p>
                  <p className="mt-1">
                    A sample collection of places to eat, play, and explore
                    around Calgary. Tap a card with a website to open it.
                  </p>
                </div>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {favourites.map(favourite => (
                    <FavouriteCard
                      key={`${favourite.name}-${favourite.website}`}
                      favourite={favourite}
                    />
                  ))}
                </div>
              </AppPanel>
            )}
            {activeTab === "golf" && (
              <AppPanel
                eyebrow="On the course"
                title="Golf"
                detail="Two scenic South Calgary options for your stay"
                icon={Trophy}
              >
                <div className="grid gap-5 md:grid-cols-2">
                  <a
                    href="https://www.mckenziemeadows.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="group overflow-hidden rounded-[1.45rem] border border-[var(--sample-soft)] bg-[var(--sample-paper)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(11,11,11,0.12)]"
                  >
                    <GuideImage
                      src="/manus-storage/mckenzie-meadows-golf_d32e7bac.webp"
                      alt="McKenzie Meadows Golf Club"
                      className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="p-5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                        Golf course
                      </p>
                      <h3 className="mt-2 text-xl font-extrabold tracking-[-0.03em] text-[var(--sample-ink)]">
                        McKenzie Meadows
                      </h3>
                      <p className="mt-3 text-sm leading-6 text-[var(--sample-ink)]">
                        A South Calgary course for a relaxed round during your
                        Calgary stay.
                      </p>
                      <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--sample-ink)]">
                        Visit website <ExternalLink className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </a>
                  <a
                    href="https://www.bluedevilgolf.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="group overflow-hidden rounded-[1.45rem] border border-[var(--sample-soft)] bg-[var(--sample-paper)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(11,11,11,0.12)]"
                  >
                    <GuideImage
                      src="/manus-storage/blue-devil-golf-club_3cd3059f.jpeg"
                      alt="Blue Devil Golf Club"
                      className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="p-5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                        Golf course
                      </p>
                      <h3 className="mt-2 text-xl font-extrabold tracking-[-0.03em] text-[var(--sample-ink)]">
                        Blue Devil Golf Club
                      </h3>
                      <p className="mt-3 text-sm leading-6 text-[var(--sample-ink)]">
                        A South Calgary golf option with big skies, water views,
                        and a memorable round.
                      </p>
                      <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--sample-ink)]">
                        Visit website <ExternalLink className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </a>
                </div>
              </AppPanel>
            )}
            {activeTab === "pickleball" && (
              <AppPanel
                eyebrow="Find a court"
                title="Pickleball"
                detail="Looking for indoor courts in Calgary?"
                icon={Target}
              >
                <div className="grid gap-5 lg:grid-cols-[0.58fr_0.92fr_1fr] lg:items-stretch">
                  <a
                    href="https://pickleballranger.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="group flex min-h-64 items-center justify-center overflow-hidden rounded-[1.45rem] border border-[var(--sample-soft)] bg-[radial-gradient(circle_at_50%_22%,var(--sample-paper)_0%,var(--sample-paper)_56%,var(--sample-soft)_100%)] p-7 transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(11,11,11,0.18)]"
                  >
                    <GuideImage
                      src="/manus-storage/pickleball-ranger-clean-logo_d03e88f0.webp"
                      alt="Pickleball Ranger"
                      className="max-h-60 max-w-full object-contain drop-shadow-[0_12px_18px_rgba(11,11,11,0.16)] transition duration-300 group-hover:scale-[1.03]"
                    />
                  </a>
                  <a
                    href="https://pickleballranger.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-[1.45rem] bg-[var(--sample-ink)] p-6 text-white shadow-[0_14px_28px_rgba(11,11,11,0.22)] transition hover:bg-[var(--sample-ink)]"
                  >
                    <Target className="h-8 w-8 text-[var(--sample-soft)]" />
                    <h3 className="mt-8 text-2xl font-extrabold tracking-[-0.04em]">
                      Looking for indoor courts in Calgary?
                    </h3>
                    <p className="mt-4 text-sm leading-7 text-white/82">
                      Open Pickleball Ranger to discover Calgary courts, plan a
                      game, and find your next session.
                    </p>
                    <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[var(--sample-paper)]">
                      Explore Pickleball Ranger{" "}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </span>
                  </a>
                  <figure className="overflow-hidden rounded-[1.45rem] border border-[var(--sample-soft)] bg-[var(--sample-paper)]">
                    <GuideImage
                      src="/manus-storage/mega-courts_6015bc5f.jpg"
                      alt="Indoor pickleball courts in Calgary"
                      className="h-full min-h-64 w-full object-cover"
                    />
                    <figcaption className="px-4 py-3 text-sm font-semibold text-[var(--sample-ink)]">
                      Indoor court inspiration for an active Calgary stay.
                    </figcaption>
                  </figure>
                </div>
              </AppPanel>
            )}
            {activeTab === "rules" && (
              <AppPanel
                eyebrow="Good to know"
                title="House Rules"
                detail="A few simple requests for an easy stay"
                icon={ShieldCheck}
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  {guide.houseRules.map((rule, index) => (
                    <div
                      key={rule}
                      className="flex items-start gap-3 rounded-[1.2rem] border border-[var(--sample-paper)] bg-[var(--sample-paper)] p-4"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sample-paper)] text-xs font-extrabold text-[var(--sample-ink)]">
                        {index + 1}
                      </span>
                      <p className="pt-0.5 text-sm leading-6 text-[var(--sample-ink)]">
                        {rule}
                      </p>
                    </div>
                  ))}
                </div>
              </AppPanel>
            )}
            {activeTab === "checkout" && (
              <AppPanel
                eyebrow="Departure"
                title="Check Out"
                detail={`A smooth goodbye by ${guide.checkOut.time}`}
                icon={ClipboardCheck}
              >
                <div className="rounded-[1.4rem] bg-[var(--sample-paper)] p-5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                    Check Out Time
                  </p>
                  <p className="mt-1 text-3xl font-extrabold tracking-[-0.04em] text-[var(--sample-ink)]">
                    {guide.checkOut.time}
                  </p>
                </div>
                <ol className="mt-6 space-y-3">
                  {guide.checkOut.steps.map((step, index) => (
                    <li
                      key={step}
                      className="flex items-start gap-3 rounded-[1.15rem] border border-[var(--sample-paper)] bg-[var(--sample-paper)] p-4"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--sample-ink)] text-[10px] font-bold text-white">
                        {index + 1}
                      </span>
                      <p className="pt-0.5 text-sm leading-6 text-[var(--sample-ink)]">
                        {step}
                      </p>
                    </li>
                  ))}
                </ol>
              </AppPanel>
            )}
            {activeTab === "shopping" && (
              <AppPanel
                eyebrow="130 Ave essentials"
                title="Shopping & Dining"
                detail="Sample groceries, retail, and dining guide"
                icon={ShoppingBag}
              >
                <div className="rounded-[1.35rem] border border-[var(--sample-soft)] bg-[var(--sample-paper)] p-4 text-sm leading-6 text-[var(--sample-ink)]">
                  <div className="flex items-start gap-3">
                    <Utensils className="mt-0.5 h-5 w-5 shrink-0 text-[var(--sample-ink)]" />
                    <p>
                      Browse the essentials first, then use the 130 Ave guide
                      for retail and dining nearby. Tap any store card to open
                      Google Maps directions.
                    </p>
                  </div>
                </div>
                <div className="mt-7 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[var(--sample-soft)]" />
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                    Groceries
                  </p>
                  <span className="h-px flex-1 bg-[var(--sample-soft)]" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {guide.shopping.map(store => (
                    <a
                      key={store.name}
                      href={store.mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="group overflow-hidden rounded-[1.35rem] border border-[var(--sample-paper)] bg-[var(--sample-paper)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(11,11,11,0.12)]"
                    >
                      <GuideImage
                        src={store.image}
                        alt={store.name}
                        className="aspect-[16/10] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-extrabold tracking-[-0.03em] text-[var(--sample-ink)]">
                              {store.name}
                            </h3>
                            <p className="mt-2 text-sm leading-6 text-[var(--sample-ink)]">
                              {store.address}
                            </p>
                          </div>
                          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--sample-ink)]" />
                        </div>
                        <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[var(--sample-ink)]">
                          Open directions{" "}
                          <ExternalLink className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
                <div className="mt-8 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[var(--sample-soft)]" />
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                    Retail · 130 Ave · Shopping and Dining
                  </p>
                  <span className="h-px flex-1 bg-[var(--sample-soft)]" />
                </div>
                <div className="mt-5">
                  <MapLink
                    href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(guide.checkIn.address)}&destination=${encodeURIComponent("130 Avenue SE shopping, Calgary, AB")}`}
                  />
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <section className="rounded-[1.2rem] border border-[var(--sample-paper)] bg-[var(--sample-paper)] p-4">
                    <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-[var(--sample-ink)]">
                      Retail
                    </p>
                    <p className="mt-3 text-sm leading-6 text-[var(--sample-ink)]">
                      Canadian Tire, Home Depot, Winners, Homesense, SportChek,
                      Structube, Staples, PetSmart, and more.
                    </p>
                  </section>
                  <section className="rounded-[1.2rem] border border-[var(--sample-paper)] bg-[var(--sample-paper)] p-4">
                    <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-[var(--sample-ink)]">
                      Shopping and dining
                    </p>
                    <p className="mt-3 text-sm leading-6 text-[var(--sample-ink)]">
                      The Keg, Earl’s, Montana’s, Cora, Boston Pizza, Lina’s
                      Italian Market, GoodLife Fitness, pharmacies, and everyday
                      services.
                    </p>
                  </section>
                </div>
              </AppPanel>
            )}
            {activeTab === "details" && (
              <AppPanel
                eyebrow="Your Calgary stay"
                title="The Home"
                detail="19826 45 St SE, Calgary"
                icon={BedDouble}
              >
                <div className="grid gap-7 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
                  <div>
                    <h3 className="sample-display text-3xl leading-tight sm:text-4xl">
                      Your stay, thoughtfully connected.
                    </h3>
                    <p className="mt-5 text-base leading-7">
                      A simple place for guests to find arrival details, Wi Fi,
                      home information, and ideas for a great Calgary stay.
                    </p>
                    <p className="mt-4 text-sm leading-7 opacity-80">
                      A concept view of The Seton Social, with virtually staged
                      spaces and illustrative finishes. Imagery does not confirm
                      furnishings, amenities, or the home’s specifications.
                    </p>
                    <div className="mt-6 grid grid-cols-2 gap-3">
                      {[
                        ["Calgary", "City"],
                        ["Townhouse", "Home"],
                        ["Guest guide", "Stay companion"],
                        ["Sample", "Presentation"],
                      ].map(([value, label]) => (
                        <div
                          key={label}
                          className="sample-detail rounded-2xl p-4"
                        >
                          <p className="text-lg font-bold">{value}</p>
                          <p className="mt-1 text-[10px] font-bold uppercase tracking-widest opacity-70">
                            {label}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <figure className="overflow-hidden rounded-[1.55rem] border-[7px] border-[var(--sample-paper)] bg-[var(--sample-paper)]">
                    <img
                      src={assets.hero}
                      alt="Supplied virtually staged townhouse exterior at 19826 45 St SE, Calgary"
                      className="h-auto w-full object-contain"
                    />
                    <figcaption className="px-3 py-3 text-xs">
                      Exterior photograph · virtually staged
                    </figcaption>
                  </figure>
                </div>
                <section
                  className="sample-home-gallery mt-7"
                  aria-label="The Seton Social concept gallery"
                >
                  <div className="sample-gallery-heading">
                    <h3 className="sample-display text-xl">A glimpse inside</h3>
                    <p>Virtually staged spaces · concept edition</p>
                  </div>
                  <div className="sample-gallery-grid">
                    {[
                      {
                        src: assets.living,
                        label: "Living room",
                        alt: "Virtually staged living room concept for The Seton Social",
                      },
                      {
                        src: assets.bedroom,
                        label: "Bedroom",
                        alt: "Virtually staged bedroom concept for The Seton Social",
                      },
                      {
                        src: assets.kitchen,
                        label: "Kitchen",
                        alt: "Virtually staged kitchen concept for The Seton Social",
                      },
                      {
                        src: assets.golf,
                        label: "Proposed entertainment concept",
                        alt: "Proposed golf entertainment concept, not an included live-stay amenity",
                        proposed: true,
                      },
                    ].map(image => (
                      <figure key={image.label} className="sample-gallery-card">
                        <GuideImage src={image.src} alt={image.alt} />
                        <figcaption>
                          <span>{image.label}</span>
                          {image.proposed && (
                            <small>Golf · not included in a live stay</small>
                          )}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                  <p className="sample-gallery-caption">
                    Virtually staged interiors and concept imagery. Furniture,
                    finishes, and amenities are illustrative.
                  </p>
                </section>
                <div className="mt-7 grid gap-4 sm:grid-cols-2">
                  <section className="sample-detail rounded-2xl p-5">
                    <PackageOpen className="h-7 w-7" />
                    <h3 className="mt-5 text-lg font-bold">Home essentials</h3>
                    <p className="mt-2 text-sm leading-6">
                      Your host would add appliance tips, supplies, and useful
                      information specific to this home here.
                    </p>
                  </section>
                  <section className="sample-detail rounded-2xl p-5">
                    <CarFront className="h-7 w-7" />
                    <h3 className="mt-5 text-lg font-bold">
                      Garbage and recycling
                    </h3>
                    <p className="mt-2 text-sm leading-6">
                      Confirmed bin locations and collection instructions would
                      appear here before the guide is used for a real stay.
                    </p>
                  </section>
                </div>
                <div className="mt-7">
                  <MapLink href={guide.checkIn.mapsUrl} />
                </div>
              </AppPanel>
            )}
            {activeTab === "help" && (
              <AppPanel
                eyebrow="Support"
                title="Need Help"
                detail="We are here when you need us"
                icon={CircleHelp}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <section className="rounded-[1.3rem] border border-[var(--sample-paper)] bg-[var(--sample-paper)] p-5">
                    <Phone className="h-7 w-7 text-[var(--sample-ink)]" />
                    <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                      Urgent assistance
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[var(--sample-ink)]">
                      {guide.help.urgent}
                    </p>
                  </section>
                  <section className="rounded-[1.3rem] border border-[var(--sample-paper)] bg-[var(--sample-paper)] p-5">
                    <CircleHelp className="h-7 w-7 text-[var(--sample-ink)]" />
                    <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--sample-ink)]">
                      Host support
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[var(--sample-ink)]">
                      {guide.help.support}
                    </p>
                  </section>
                </div>
              </AppPanel>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <nav
        className="fixed inset-x-3 bottom-3 z-30 mx-auto grid max-w-[560px] grid-cols-5 rounded-[1.4rem] border border-white/80 bg-white/95 p-1.5 shadow-[0_16px_35px_rgba(11,11,11,0.20)] backdrop-blur-xl"
        aria-label="Mobile guest guide navigation"
      >
        {mobileTabs.map(tabId => {
          const tab = TABS.find(item => item.id === tabId)!;
          const Icon = tab.icon;
          const selected = activeTab === tabId;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => selectTab(tab.id)}
              className={`flex min-h-[49px] flex-col items-center justify-center gap-1 rounded-[1rem] text-[9px] font-bold transition active:scale-[0.96] ${selected ? "bg-[var(--sample-paper)] text-[var(--sample-ink)]" : "text-[var(--sample-ink)] hover:bg-[var(--sample-paper)]"}`}
              aria-label={tab.label}
              aria-current={selected ? "page" : undefined}
            >
              <Icon className="h-4 w-4" />
              <span>
                {tab.label === "Welcome"
                  ? "Home"
                  : tab.label.replace(" ", "\n")}
              </span>
            </button>
          );
        })}
      </nav>
    </main>
  );
}

export default function SampleGuestGuide() {
  useUnlistedGuideMeta();
  return <GuideShell guide={sampleGuestGuide} />;
}
