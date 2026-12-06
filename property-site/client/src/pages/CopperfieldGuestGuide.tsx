import { type ReactNode, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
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
import { Link } from "wouter";
import { copperfieldPhotos } from "@/lib/copperfieldData";
import {
  copperfieldGuestGuide,
  type CopperfieldFavourite,
  type CopperfieldGuestGuideData,
} from "@/lib/copperfieldGuestGuideData";
import {
  getPublishedCopperfieldPlaces,
  placeToFavourite,
  type CopperfieldGuidePlace,
} from "@/lib/copperfieldGuidePlaces";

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
  { id: "details", label: "The Home", detail: "Property details", icon: BedDouble },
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
    document.title = "Copperfield Welcome Guide | RoyalSTR";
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
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#CBE9F8]">
          {label}
        </p>
        <p className="mt-1 break-all text-sm font-bold tracking-[0.03em] text-white">
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={copy}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#1E607F] shadow-[0_8px_18px_rgba(0,0,0,0.18)] transition hover:bg-[#E8F7FC] active:scale-[0.96]"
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
      className={`group flex min-h-[172px] flex-col items-center justify-center rounded-[1.45rem] border bg-[#F7FAFC] px-3 py-4 text-center shadow-[0_8px_18px_rgba(23,73,97,0.06)] transition duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_13px_24px_rgba(23,73,97,0.12)] active:scale-[0.97] ${active ? "border-[#6AB3D4] ring-2 ring-[#C7EAF6]" : "border-[#E1EDF2]"}`}
      aria-label={`Open ${tab.label}`}
    >
      <span className="flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-[#2D7698] text-white shadow-[0_7px_15px_rgba(31,96,126,0.24)] transition group-hover:scale-105">
        <Icon className="h-8 w-8" strokeWidth={1.8} />
      </span>
      <span className="mt-3 block text-sm font-extrabold tracking-[-0.02em] text-[#1D4960]">
        {tab.label}
      </span>
      <span className="mt-1 block text-[10px] font-semibold text-[#7591A0]">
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
    <header className="sticky top-0 z-30 border-b border-[#DDEBF1] bg-[#FCFEFF]/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[0.9rem] bg-[#1D5978] text-[#E8F8FE] shadow-[0_7px_16px_rgba(24,86,115,0.22)]">
            <House className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.19em] text-[#6B96AA]">
              RoyalSTR
            </p>
            <h1
              className="truncate text-base font-extrabold tracking-[-0.03em] text-[#1E4D66]"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              WELCOME GUIDE
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full bg-[#E7F5FA] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.13em] text-[#256783] sm:flex">
            <ShieldCheck className="h-3.5 w-3.5" /> Guest stay
          </span>
          <button
            type="button"
            onClick={onMenu}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#D8E8EF] bg-white text-[#276583] shadow-sm transition hover:bg-[#EEF8FC] active:scale-[0.96]"
            aria-label="Open guide menu"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div className="mx-auto flex max-w-5xl items-center gap-2 overflow-x-auto px-4 pb-3 sm:px-6">
        <span className="h-2 w-2 shrink-0 rounded-full bg-[#4FA9CB]" />
        <span className="whitespace-nowrap text-xs font-semibold text-[#386D84]">
          {activeTab.label}
        </span>
        <span className="text-xs text-[#ABC4D0]">/</span>
        <span className="whitespace-nowrap text-xs text-[#7797A7]">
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
    <section className="overflow-hidden rounded-[1.85rem] border border-white bg-white shadow-[0_16px_36px_rgba(27,79,104,0.09)]">
      <div className="flex items-start justify-between gap-4 border-b border-[#E2EDF2] bg-[linear-gradient(135deg,#F4FBFE_0%,#E9F5F9_100%)] px-5 py-5 sm:px-7">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.19em] text-[#6692A6]">
            {eyebrow}
          </p>
          <h2
            className="mt-1.5 text-2xl font-extrabold tracking-[-0.04em] text-[#1D4B63] sm:text-3xl"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            {title}
          </h2>
          {detail && (
            <p
              className="mt-1.5 text-sm text-[#718A98]"
              style={{
                fontFamily: "Lora, Georgia, serif",
                fontStyle: "italic",
              }}
            >
              {detail}
            </p>
          )}
        </div>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[1rem] bg-white text-[#2D7698] shadow-sm">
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
      className="inline-flex items-center gap-2 rounded-full bg-[#1D5978] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_16px_rgba(29,89,120,0.22)] transition hover:bg-[#15465F] active:scale-[0.97]"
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
      <section className="relative overflow-hidden rounded-[1.85rem] bg-[#1F617F] px-5 py-7 text-white shadow-[0_18px_38px_rgba(26,86,115,0.24)] sm:px-7 sm:py-8">
        <div className="absolute inset-y-0 right-0 w-2/5 opacity-25">
          <GuideImage
            src={visuals.houseFront}
            alt="Copperfield exterior"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#1F617F_0%,rgba(31,97,127,0.22)_100%)]" />
        </div>
        <div className="relative max-w-md">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#C9EAF6]">
            WELCOME GUIDE
          </p>
          <h2
            className="mt-3 text-3xl font-extrabold leading-[0.96] tracking-[-0.05em] text-white sm:text-4xl"
            style={{ fontFamily: "Outfit, sans-serif" }}
          >
            STAY, EXPLORE,
            <br />
            &amp; ENJOY
          </h2>
          <div className="mt-5 flex items-start gap-2.5 text-sm leading-6 text-white/88">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#CDEFFC]" />
            <span>{guide.checkIn.address}</span>
          </div>
          <a
            href={guide.checkIn.mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="copperfield-maps-cta mt-5 inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full border border-white/90 bg-[#E5F6FF] px-6 py-3 text-base font-extrabold text-[#143D59] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white active:scale-[0.97]"
          >
            <MapPin className="h-5 w-5" /> Open in Maps <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </section>
      <section className="rounded-[1.85rem] border border-[#E0EDF2] bg-white p-4 shadow-[0_12px_30px_rgba(27,79,104,0.07)] sm:p-5">
        <div className="mb-4 flex items-end justify-between gap-4 px-1">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.19em] text-[#6D96A8]">
              Your stay
            </p>
            <h3
              className="mt-1 text-xl font-extrabold tracking-[-0.035em] text-[#1E4D66]"
              style={{ fontFamily: "Outfit, sans-serif" }}
            >
              Choose a guide
            </h3>
          </div>
          <span className="hidden text-xs text-[#7C9BAB] sm:block">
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
      <div className="overflow-hidden bg-[#E8F3F7]">
        <GuideImage
          src={favourite.image}
          alt={favourite.name}
          className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="p-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7099AA]">
          {favourite.category}
        </p>
        <h3 className="mt-2 text-xl font-extrabold tracking-[-0.03em] text-[#1D4B63]">
          {favourite.name}
        </h3>
        <p className="mt-3 text-sm leading-6 text-[#5B7786]">
          {favourite.blurb}
        </p>
        {favourite.website && (
          <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#1E6D8E]">
            Visit website <ExternalLink className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
    </>
  );
  return (
    <article className="group overflow-hidden rounded-[1.35rem] border border-[#E0ECF1] bg-[#FBFDFE] transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(27,79,104,0.12)]">
      {favourite.website ? (
        <a href={favourite.website} target="_blank" rel="noreferrer" className="block focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#1E6D8E]">
          {body}
        </a>
      ) : body}
      {favourite.secondaryImage && (
        <figure className="border-t border-[#DCEBF1] bg-[#F0F7FA] p-4">
          <a href={favourite.secondaryImage} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-[#D3E5EE] bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E6D8E]" aria-label={`Open ${favourite.name} second image full size`}>
            <GuideImage src={favourite.secondaryImage} alt={`${favourite.name} ${favourite.secondaryImageCaption || 'second image'}`} className="h-auto w-full object-contain" />
            <span className="flex min-h-11 items-center justify-center gap-2 bg-[#E1F0F6] px-3 py-2.5 text-sm font-bold text-[#1E6D8E]">Open full size <ExternalLink className="h-4 w-4" /></span>
          </a>
          {favourite.secondaryImageCaption && <figcaption className="mt-3 text-xs leading-5 text-[#587787]">{favourite.secondaryImageCaption}</figcaption>}
        </figure>
      )}
    </article>
  );
}

function GuideShell({ guide }: { guide: CopperfieldGuestGuideData }) {
  const visuals = guide.visuals;
  const [activeTab, setActiveTab] = useState<TabId>(getRequestedTab);
  const [menuOpen, setMenuOpen] = useState(false);
  const [publishedPlaces, setPublishedPlaces] = useState<
    CopperfieldGuidePlace[] | null
  >(null);
  const [publishedExplore, setPublishedExplore] = useState<
    CopperfieldGuidePlace[] | null
  >(null);
  const active = TABS.find(tab => tab.id === activeTab) ?? TABS[0];
  const favourites = publishedPlaces
    ? publishedPlaces.map(placeToFavourite)
    : guide.favourites;
  const explorePlaces = publishedExplore
    ? publishedExplore.map(placeToFavourite)
    : guide.explore;
  useEffect(() => {
    let mounted = true;
    void Promise.all([
      getPublishedCopperfieldPlaces("favourites"),
      getPublishedCopperfieldPlaces("explore"),
    ]).then(([favouritePlaces, editableExplore]) => {
      if (!mounted) return;
      if (favouritePlaces) setPublishedPlaces(favouritePlaces);
      if (editableExplore) setPublishedExplore(editableExplore);
    });
    return () => {
      mounted = false;
    };
  }, []);
  const arrivalVisuals = useMemo(
    () =>
      [
        {
          source: visuals.houseFront,
          alt: "Unit 216 location at the front of the townhome",
        },
        { source: visuals.yaleLock, alt: "Yale smart lock at the front door" },
        {
          source: visuals.yaleLockOpenClose,
          alt: "How to open and lock the Yale smart lock",
        },
      ].filter(item => Boolean(item.source)),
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const mobileTabs: TabId[] = [
    "welcome",
    "arrival",
    "checkout",
    "parking",
    "wifi",
  ];

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_10%_0%,#F5FBFE_0%,#ECF4F7_40%,#E4EEF2_100%)] pb-24 text-[#1D4B63]">
      <AppHeader activeTab={active} onMenu={() => setMenuOpen(true)} />
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#173F54]/35 p-3 sm:p-6"
            onClick={() => setMenuOpen(false)}
          >
            <motion.nav
              initial={{ y: -20, opacity: 0.96 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="mx-auto mt-2 max-w-xl overflow-hidden rounded-[1.85rem] border border-white bg-[#FCFEFF] shadow-[0_24px_60px_rgba(18,57,77,0.30)]"
              onClick={event => event.stopPropagation()}
              aria-label="Guest guide sections"
            >
              <div className="flex items-center justify-between border-b border-[#E0EDF2] px-5 py-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6A94A7]">
                    WELCOME GUIDE
                  </p>
                  <p
                    className="mt-1 text-lg font-extrabold text-[#1E4D66]"
                    style={{ fontFamily: "Outfit, sans-serif" }}
                  >
                    STAY, EXPLORE, &amp; ENJOY
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF5F9] text-[#2C7191]"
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
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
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
                  <div className="rounded-[1.2rem] bg-[#EAF5F9] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6291A5]">
                      Check In
                    </p>
                    <p className="mt-1.5 text-xl font-extrabold text-[#1D4B63]">
                      {guide.checkIn.arrivalTime}
                    </p>
                  </div>
                  <div className="rounded-[1.2rem] bg-[#F4F8FA] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6291A5]">
                      Your address
                    </p>
                    <p className="mt-1.5 text-sm font-bold leading-snug text-[#1D4B63]">
                      {guide.checkIn.address}
                    </p>
                    <div className="mt-3">
                      <MapLink href={guide.checkIn.mapsUrl} />
                    </div>
                  </div>
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                  {arrivalVisuals.map(image => (
                    <figure
                      key={image.source}
                      className="overflow-hidden rounded-[1.3rem] border border-[#DDEBF0] bg-[#EFF6F8]"
                    >
                      <GuideImage
                        src={image.source}
                        alt={image.alt}
                        className="aspect-[4/3] w-full object-cover"
                      />
                      <figcaption className="px-3 py-2 text-xs font-semibold text-[#66808F]">
                        {image.alt}
                      </figcaption>
                    </figure>
                  ))}
                </div>
                <ol className="mt-6 space-y-3">
                  {guide.checkIn.steps.map((step, index) => (
                    <li
                      key={step}
                      className="flex items-start gap-3 rounded-[1.1rem] border border-[#E0ECF1] bg-[#FBFDFE] p-3.5"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#246889] text-[10px] font-bold text-white">
                        {index + 1}
                      </span>
                      <p className="pt-0.5 text-sm leading-6 text-[#496B7D]">
                        {step}
                      </p>
                    </li>
                  ))}
                </ol>
                <div className="mt-6 rounded-[1.35rem] border border-[#CBE6F1] bg-[#EAF7FB] p-5">
                  <div className="flex items-start gap-3">
                    <KeyRound className="mt-0.5 h-6 w-6 shrink-0 text-[#1F7397]" />
                    <div>
                      <p className="text-sm font-extrabold text-[#1B5773]">
                        Yale smart lock
                      </p>
                      <p className="mt-2 text-sm leading-6 text-[#467286]">
                        {guide.checkIn.lock.codeNote}
                      </p>
                      <p className="mt-2 text-sm leading-6 text-[#467286]">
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
                detail="Your home connection"
                icon={Wifi}
              >
                <div className="rounded-[1.55rem] bg-[linear-gradient(135deg,#1B5572_0%,#3784A5_100%)] p-5 text-white shadow-[0_14px_28px_rgba(23,83,112,0.22)] sm:p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/12 text-[#D6F2FC]">
                      <Wifi className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#C6EAF6]">
                        Connected in seconds
                      </p>
                      <p className="mt-1 text-lg font-extrabold">
                        Your private Wi Fi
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
                <p className="mt-4 px-1 text-sm leading-6 text-[#66818F]">
                  Tap the copy circle, then paste the details into your device’s
                  Wi Fi settings.
                </p>
              </AppPanel>
            )}
            {activeTab === "parking" && (
              <AppPanel
                eyebrow="Get settled"
                title="Parking"
                detail="Use the highlighted nearby street zones"
                icon={ParkingSquare}
              >
                <div className="grid gap-3 sm:grid-cols-[0.72fr_1.28fr]">
                  <div className="rounded-[1.35rem] bg-[#235E7C] p-5 text-white">
                    <CarFront className="h-7 w-7 text-[#D5F2FC]" />
                    <p className="mt-8 text-[10px] font-bold uppercase tracking-[0.2em] text-[#CBEAF5]">
                      Parking
                    </p>
                    <h3
                      className="mt-2 text-2xl font-extrabold tracking-[-0.035em]"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      {guide.parking.title}
                    </h3>
                  </div>
                  <div className="rounded-[1.35rem] border border-[#DDEBF0] bg-[#F7FBFD] p-5">
                    <p className="text-sm leading-7 text-[#496B7D]">
                      {guide.parking.detail}
                    </p>
                  </div>
                </div>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <figure className="overflow-hidden rounded-[1.3rem] border border-[#DDEBF0] bg-[#EFF6F8]">
                    <GuideImage
                      src={visuals.parkingMap}
                      alt="Highlighted available street parking overview"
                      className="aspect-square w-full object-cover"
                    />
                    <figcaption className="px-3 py-2 text-xs font-semibold text-[#66808F]">
                      Highlighted parking overview
                    </figcaption>
                  </figure>
                  <figure className="overflow-hidden rounded-[1.3rem] border border-[#DDEBF0] bg-[#EFF6F8]">
                    <GuideImage
                      src={visuals.streetParking}
                      alt="Street level parking reference"
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <figcaption className="px-3 py-2 text-xs font-semibold text-[#66808F]">
                      Street level reference
                    </figcaption>
                  </figure>
                </div>
              </AppPanel>
            )}
            {activeTab === "explore" && (
              <AppPanel
                eyebrow="Explore"
                title="Nearby Guide"
                detail="Walk, play, shop, and dine close to home"
                icon={MapPin}
              >
                <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
                  <div className="rounded-[1.35rem] bg-[#EAF5F9] p-5">
                    <MapPin className="h-7 w-7 text-[#2E7A9C]" />
                    <h3
                      className="mt-6 text-2xl font-extrabold tracking-[-0.04em] text-[#1D4B63]"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      Easy local days, close by.
                    </h3>
                    <p className="mt-3 text-sm leading-7 text-[#527587]">
                      A walking path, bike trail, pond, outdoor rink, basketball
                      court, soccer field, health services, pharmacy, and daily
                      essentials are all close to the townhome.
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      [
                        "Within a few minutes",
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
                        className="rounded-[1.25rem] border border-[#E0ECF1] bg-[#FBFDFE] p-4"
                      >
                        <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#5E91A7]">
                          {heading as string}
                        </p>
                        <ul className="mt-4 space-y-2 text-sm leading-5 text-[#496B7D]">
                          {(places as string[]).map(place => (
                            <li key={place}>{place}</li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                </div>
                <div className="mt-7 border-t border-[#E0ECF1] pt-6">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6591A5]">
                    Handpicked for your stay
                  </p>
                  <h3 className="mt-1 text-2xl font-extrabold tracking-[-0.04em] text-[#1D4B63]">
                    Explore picks
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-[#5D7B8A]">
                    Fresh local ideas selected by your host. Tap any card with a
                    website to learn more.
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
                <div className="mb-6 rounded-[1.3rem] border border-[#D7EAF2] bg-[#EFF8FB] p-4 text-sm leading-6 text-[#467184]">
                  <p className="font-extrabold text-[#1E6280]">
                    A few guest picks
                  </p>
                  <p className="mt-1">
                    A curated collection of places to eat, play, and explore
                    nearby. Tap a card with a website to open it.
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
                    className="group overflow-hidden rounded-[1.45rem] border border-[#DDEBF0] bg-[#FBFDFE] transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(27,79,104,0.12)]"
                  >
                    <GuideImage
                      src="/manus-storage/mckenzie-meadows-golf_d32e7bac.webp"
                      alt="McKenzie Meadows Golf Club"
                      className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="p-5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6794A8]">
                        Golf course
                      </p>
                      <h3 className="mt-2 text-xl font-extrabold tracking-[-0.03em] text-[#1D4B63]">
                        McKenzie Meadows
                      </h3>
                      <p className="mt-3 text-sm leading-6 text-[#5B7786]">
                        A beautiful nearby course for a relaxed round during your
                        Calgary stay.
                      </p>
                      <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#1E6D8E]">
                        Visit website <ExternalLink className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </a>
                  <a
                    href="https://www.bluedevilgolf.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="group overflow-hidden rounded-[1.45rem] border border-[#DDEBF0] bg-[#FBFDFE] transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(27,79,104,0.12)]"
                  >
                    <GuideImage
                      src="/manus-storage/blue-devil-golf-club_3cd3059f.jpeg"
                      alt="Blue Devil Golf Club"
                      className="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="p-5">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6794A8]">
                        Golf course
                      </p>
                      <h3 className="mt-2 text-xl font-extrabold tracking-[-0.03em] text-[#1D4B63]">
                        Blue Devil Golf Club
                      </h3>
                      <p className="mt-3 text-sm leading-6 text-[#5B7786]">
                        A South Calgary golf option with big skies, water views, and
                        a memorable round.
                      </p>
                      <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#1E6D8E]">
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
                    className="group flex min-h-64 items-center justify-center overflow-hidden rounded-[1.45rem] border border-[#DDEBF0] bg-[radial-gradient(circle_at_50%_22%,#F6FBFD_0%,#E8F3F7_56%,#D7EAF0_100%)] p-7 transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(27,79,104,0.18)]"
                  >
                    <GuideImage
                      src="/manus-storage/pickleball-ranger-clean-logo_d03e88f0.webp"
                      alt="Pickleball Ranger"
                      className="max-h-60 max-w-full object-contain drop-shadow-[0_12px_18px_rgba(15,45,63,0.16)] transition duration-300 group-hover:scale-[1.03]"
                    />
                  </a>
                  <a
                    href="https://pickleballranger.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-[1.45rem] bg-[#1D607F] p-6 text-white shadow-[0_14px_28px_rgba(23,83,112,0.22)] transition hover:bg-[#174E6A]"
                  >
                    <Target className="h-8 w-8 text-[#CFF1FC]" />
                    <h3 className="mt-8 text-2xl font-extrabold tracking-[-0.04em]">
                      Looking for indoor courts in Calgary?
                    </h3>
                    <p className="mt-4 text-sm leading-7 text-white/82">
                      Open Pickleball Ranger to discover Calgary courts, plan a
                      game, and find your next session.
                    </p>
                    <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[#D6F4FD]">
                      Explore Pickleball Ranger <ExternalLink className="h-3.5 w-3.5" />
                    </span>
                  </a>
                  <figure className="overflow-hidden rounded-[1.45rem] border border-[#DDEBF0] bg-[#F7FBFD]">
                    <GuideImage
                      src="/manus-storage/mega-courts_6015bc5f.jpg"
                      alt="Indoor pickleball courts in Calgary"
                      className="h-full min-h-64 w-full object-cover"
                    />
                    <figcaption className="px-4 py-3 text-sm font-semibold text-[#587989]">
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
                      className="flex items-start gap-3 rounded-[1.2rem] border border-[#E0ECF1] bg-[#FBFDFE] p-4"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E6F5FA] text-xs font-extrabold text-[#216888]">
                        {index + 1}
                      </span>
                      <p className="pt-0.5 text-sm leading-6 text-[#496B7D]">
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
                <div className="rounded-[1.4rem] bg-[#EAF5F9] p-5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#5E91A7]">
                    Check Out Time
                  </p>
                  <p className="mt-1 text-3xl font-extrabold tracking-[-0.04em] text-[#1D4B63]">
                    {guide.checkOut.time}
                  </p>
                </div>
                <ol className="mt-6 space-y-3">
                  {guide.checkOut.steps.map((step, index) => (
                    <li
                      key={step}
                      className="flex items-start gap-3 rounded-[1.15rem] border border-[#E0ECF1] bg-[#FBFDFE] p-4"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#246889] text-[10px] font-bold text-white">
                        {index + 1}
                      </span>
                      <p className="pt-0.5 text-sm leading-6 text-[#496B7D]">
                        {step}
                      </p>
                    </li>
                  ))}
                </ol>
                <figure className="mt-6 overflow-hidden rounded-[1.3rem] border border-[#DDEBF0] bg-[#F7FBFD]">
                  <GuideImage
                    src={visuals.yaleLockOpenClose}
                    alt="Enter your code to open and press the Yale button to lock"
                    className="mx-auto w-full max-w-2xl object-contain"
                  />
                  <figcaption className="border-t border-[#E0ECF1] px-4 py-3 text-sm font-semibold text-[#587989]">
                    When you leave, close the door fully and press the round Yale
                    button to lock.
                  </figcaption>
                </figure>
              </AppPanel>
            )}
            {activeTab === "shopping" && (
              <AppPanel
                eyebrow="130 Ave essentials"
                title="Shopping & Dining"
                detail="Groceries, retail, and easy dining close to home"
                icon={ShoppingBag}
              >
                <div className="rounded-[1.35rem] border border-[#D7EAF2] bg-[#EFF8FB] p-4 text-sm leading-6 text-[#467184]">
                  <div className="flex items-start gap-3">
                    <Utensils className="mt-0.5 h-5 w-5 shrink-0 text-[#287596]" />
                    <p>
                      Browse the essentials first, then use the 130 Ave guide for
                      retail and dining nearby. Tap any store card to open Google
                      Maps directions.
                    </p>
                  </div>
                </div>
                <div className="mt-7 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[#DCEBF1]" />
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6291A5]">
                    Groceries
                  </p>
                  <span className="h-px flex-1 bg-[#DCEBF1]" />
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {guide.shopping.map(store => (
                    <a
                      key={store.name}
                      href={store.mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="group overflow-hidden rounded-[1.35rem] border border-[#E0ECF1] bg-[#FBFDFE] transition hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(27,79,104,0.12)]"
                    >
                      <GuideImage
                        src={store.image}
                        alt={store.name}
                        className="aspect-[16/10] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-lg font-extrabold tracking-[-0.03em] text-[#1D4B63]">
                              {store.name}
                            </h3>
                            <p className="mt-2 text-sm leading-6 text-[#5B7786]">
                              {store.address}
                            </p>
                          </div>
                          <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#2E7A9C]" />
                        </div>
                        <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#1E6D8E]">
                          Open directions{" "}
                          <ExternalLink className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
                <div className="mt-8 flex items-center gap-3">
                  <span className="h-px flex-1 bg-[#DCEBF1]" />
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6291A5]">
                    Retail · 130 Ave · Shopping and Dining
                  </p>
                  <span className="h-px flex-1 bg-[#DCEBF1]" />
                </div>
                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                  <figure className="overflow-hidden rounded-[1.4rem] border border-[#DDEBF0] bg-[#F7FBFD]">
                    <GuideImage
                      src="/manus-storage/130-avenue-map_b9db24dc.png"
                      alt="130 Avenue shopping and dining map"
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <figcaption className="px-4 py-3 text-sm font-semibold text-[#587989]">
                      130 Ave shopping, restaurants, services, and parking.
                    </figcaption>
                  </figure>
                  <figure className="overflow-hidden rounded-[1.4rem] border border-[#DDEBF0] bg-[#F7FBFD]">
                    <GuideImage
                      src="/manus-storage/quick-route-130-avenue-shopping_e9a4f62f.png"
                      alt="Quick route from Copperfield to 130 Avenue shopping"
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <figcaption className="px-4 py-3 text-sm font-semibold text-[#587989]">
                      Quick route to 130 Ave Shopping.
                    </figcaption>
                  </figure>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <section className="rounded-[1.2rem] border border-[#E0ECF1] bg-[#FBFDFE] p-4">
                    <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-[#317797]">
                      Retail
                    </p>
                    <p className="mt-3 text-sm leading-6 text-[#577789]">
                      Canadian Tire, Home Depot, Winners, Homesense, SportChek,
                      Structube, Staples, PetSmart, and more.
                    </p>
                  </section>
                  <section className="rounded-[1.2rem] border border-[#E0ECF1] bg-[#FBFDFE] p-4">
                    <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-[#317797]">
                      Shopping and dining
                    </p>
                    <p className="mt-3 text-sm leading-6 text-[#577789]">
                      The Keg, Earl’s, Montana’s, Cora, Boston Pizza, Lina’s Italian
                      Market, GoodLife Fitness, pharmacies, and everyday services.
                    </p>
                  </section>
                </div>
              </AppPanel>
            )}
            {activeTab === "details" && (
              <AppPanel
                eyebrow="Stay well"
                title="The Home"
                detail="Your Copperfield townhome"
                icon={BedDouble}
              >
                <div className="grid gap-7 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
                  <div>
                    <h3
                      className="text-3xl font-extrabold leading-[1.01] tracking-[-0.045em] text-[#1D4B63] sm:text-4xl"
                      style={{ fontFamily: "Outfit, sans-serif" }}
                    >
                      The full stay, in one view.
                    </h3>
                    <p className="mt-5 text-base leading-7 text-[#527587]">
                      A newer furnished three bedroom, 2.5 bathroom townhome
                      with 1,500 square feet of room to settle in. Expect an
                      open kitchen with a quartz island and pendant lighting, 9
                      foot ceilings, and a large balcony. The indoor golf studio
                      is coming soon and is not available yet.
                    </p>
                    <div className="mt-6 rounded-[1.35rem] border border-[#A9D7E7] bg-[#E8F7FB] p-5 shadow-[0_8px_18px_rgba(31,96,126,0.08)]">
                  <p className="text-2xl font-black tracking-[0.08em] text-[#1D617E]" style={{ fontFamily: "Outfit, sans-serif" }}>COMING SOON</p>
                  <p className="mt-2 text-sm font-bold uppercase tracking-[0.12em] text-[#467286]">Indoor golf studio not available yet</p>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-3">
                      {[
                        ["3", "Bedrooms"],
                        ["2.5", "Bathrooms"],
                        ["1,500", "Sq ft"],
                        ["6", "Guests"],
                      ].map(([value, label]) => (
                        <div
                          key={label}
                          className="rounded-[1.1rem] border border-[#E0ECF1] bg-[#F5FAFC] p-4"
                        >
                          <p className="text-2xl font-extrabold text-[#1F6D8F]">
                            {value}
                          </p>
                          <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7696A5]">
                            {label}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                  <figure className="overflow-hidden rounded-[1.55rem] border-[7px] border-[#EEF7FA] bg-[#E3F0F4] shadow-[10px_12px_0_rgba(46,124,157,0.16)]">
                    <img
                      src={copperfieldPhotos[1]}
                      alt="Copperfield townhome interior"
                      className="aspect-[4/3] w-full object-cover"
                    />
                  </figure>
                </div>
                <div className="mt-7 grid gap-4 sm:grid-cols-2">
                  <section className="rounded-[1.3rem] border border-[#E0ECF1] bg-[#F9FCFD] p-5">
                    <PackageOpen className="h-7 w-7 text-[#2F7B9D]" />
                    <h3 className="mt-5 text-lg font-extrabold text-[#1D4B63]">
                      Starter supplies
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-[#537687]">
                      Coffee, laundry and dishwasher pods, garbage bags, toilet
                      paper, and paper towels are ready to help you settle in.
                      For longer stays, please restock as needed.
                    </p>
                  </section>
                  <section className="rounded-[1.3rem] border border-[#E0ECF1] bg-[#F9FCFD] p-5">
                    <CarFront className="h-7 w-7 text-[#2F7B9D]" />
                    <h3 className="mt-5 text-lg font-extrabold text-[#1D4B63]">
                      Garbage and recycling
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-[#537687]">
                      Use the black bin for garbage and the blue bin for
                      recycling. Both are in front of the home near the entry.
                    </p>
                  </section>
                </div>
                <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-[1.35rem] border border-[#D5E9F1] bg-[#EDF7FA] px-5 py-5">
                  <div>
                    <p className="text-sm font-extrabold text-[#1D4B63]">
                      Want the full property profile?
                    </p>
                    <p className="mt-1 text-sm text-[#648292]">
                      Gallery, indoor golf details, 130 Ave convenience, and
                      stay request information are all there.
                    </p>
                  </div>
                  <Link
                    href="/copperfield"
                    className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#1E6384] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_16px_rgba(30,99,132,0.20)] transition hover:bg-[#174F6A] active:scale-[0.97]"
                  >
                    Open property details <ArrowRight className="h-4 w-4" />
                  </Link>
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
                  <section className="rounded-[1.3rem] border border-[#E0ECF1] bg-[#F9FCFD] p-5">
                    <Phone className="h-7 w-7 text-[#2E7A9C]" />
                    <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#5E91A7]">
                      Urgent assistance
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[#496B7D]">
                      {guide.help.urgent}
                    </p>
                  </section>
                  <section className="rounded-[1.3rem] border border-[#E0ECF1] bg-[#F9FCFD] p-5">
                    <CircleHelp className="h-7 w-7 text-[#2E7A9C]" />
                    <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#5E91A7]">
                      Host support
                    </p>
                    <p className="mt-2 text-sm leading-7 text-[#496B7D]">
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
        className="fixed inset-x-3 bottom-3 z-30 mx-auto grid max-w-[560px] grid-cols-5 rounded-[1.4rem] border border-white/80 bg-white/95 p-1.5 shadow-[0_16px_35px_rgba(24,78,104,0.20)] backdrop-blur-xl"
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
              className={`flex min-h-[49px] flex-col items-center justify-center gap-1 rounded-[1rem] text-[9px] font-bold transition active:scale-[0.96] ${selected ? "bg-[#E6F4F9] text-[#1E6585]" : "text-[#819EAC] hover:bg-[#F2F9FC]"}`}
              aria-label={tab.label}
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

export default function CopperfieldGuestGuide() {
  useUnlistedGuideMeta();
  return <GuideShell guide={copperfieldGuestGuide} />;
}
