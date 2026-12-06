/**
 * CurrieGuestGuide — secure shared-code guest guide for Unit 408, 370 Dieppe Drive SW
 * Design reminder: Refined Sanctuary / editorial utility. Charcoal field, chalk cards,
 * Burnt Sienna for decisive actions. Fast tabs foreground Wi Fi, check in, and check out.
 * Sensitive guide data is requested from Supabase only after server-side code validation.
 */
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  DoorOpen,
  FileText,
  House,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  MapPin,
  MessageCircle,
  ParkingSquare,
  ShieldAlert,
  Trash2,
  Wifi,
} from "lucide-react";
import { calgaryHeroPhotos } from "@/lib/calgaryData";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://xmyipuurzelvuzymimlq.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_3bxATpUqJCGpx1R8c78CwQ_s4PcfNPK";

type GuestGuide = {
  checkIn: { arrivalTime: string; address: string; steps: string[] };
  wifi: { network: string; password: string };
  checkOut: { departureTime: string; steps: string[] };
  garbage: { summary: string; route: string };
  parking: { stall: string; access: string };
  houseRules: string[];
  help: { safety: string; support: string };
  homeEssentials: { kitchen: string; bathroom: string; entertainment: string };
};

type GuideResponse = { authorized: boolean; guide?: GuestGuide; visuals?: Record<string, string> };
type TabId = "checkIn" | "fullGuide" | "wifi" | "checkOut" | "garbage" | "parking" | "rules" | "help" | "home";

const tabs: { id: TabId; label: string; icon: typeof DoorOpen; priority?: boolean }[] = [
  { id: "checkIn", label: "Check In", icon: DoorOpen, priority: true },
  { id: "fullGuide", label: "Full Welcome Guide", icon: FileText, priority: true },
  { id: "wifi", label: "Wi Fi", icon: Wifi, priority: true },
  { id: "checkOut", label: "Check Out", icon: LogOut, priority: true },
  { id: "garbage", label: "Garbage", icon: Trash2, priority: true },
  { id: "parking", label: "Parking", icon: ParkingSquare },
  { id: "rules", label: "House Rules", icon: ClipboardList },
  { id: "help", label: "Need Help", icon: ShieldAlert },
  { id: "home", label: "Home Basics", icon: House },
];

function getGuideTabFromHash(): TabId {
  const requestedTab = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("tab");
  return tabs.some((tab) => tab.id === requestedTab) ? (requestedTab as TabId) : "checkIn";
}

function RoyalSTRMark({ inverse = false }: { inverse?: boolean }) {
  return (
    <div className="inline-flex items-center gap-2" aria-label="RoyalSTR">
      <span
        className={`text-xl leading-none ${inverse ? "text-[#f7f2e9]" : "text-[#27221f]"}`}
        style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}
      >
        Royal
      </span>
      <span className="h-4 w-px bg-[#d29a60]" />
      <span className={`text-[10px] font-extrabold tracking-[0.24em] ${inverse ? "text-[#d29a60]" : "text-[#a54b2a]"}`}>STR</span>
    </div>
  );
}

function usePrivatePageMeta() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Currie Guest Guide | RoyalSTR";

    let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const hadRobots = Boolean(robots);
    const previousRobots = robots?.content;
    if (!robots) {
      robots = document.createElement("meta");
      robots.name = "robots";
      document.head.appendChild(robots);
    }
    robots.content = "noindex, nofollow, noarchive";

    return () => {
      document.title = previousTitle;
      if (hadRobots && robots) {
        robots.content = previousRobots ?? "";
      } else {
        robots?.remove();
      }
    };
  }, []);
}

async function requestGuide(accessCode?: string, guestToken?: string): Promise<GuideResponse> {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/currie-guide-access`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(guestToken ? { guestToken } : { accessCode }),
  });

  if (!response.ok) throw new Error("Could not reach the guest guide service.");
  return response.json() as Promise<GuideResponse>;
}

function normaliseAccessCode(value: string) {
  return value.replace(/[^a-zA-Z0-9]/g, "");
}

function formatAccessCode(value: string) {
  return normaliseAccessCode(value).match(/.{1,4}/g)?.join(" ") ?? "";
}

function CopyValue({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex items-center justify-between gap-3 border border-white/10 bg-white/[0.06] px-4 py-3">
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/45">{label}</p>
        <p className="mt-1 break-all font-semibold tracking-[0.08em] text-white" style={{ fontFamily: "'Outfit', sans-serif" }}>
          {value}
        </p>
      </div>
      <button
        onClick={copy}
        className="flex h-9 w-9 shrink-0 items-center justify-center border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 active:scale-[0.97]"
        aria-label={`Copy ${label}`}
      >
        {copied ? <Check className="h-4 w-4 text-[#e3b06d]" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}

function StepList({ steps }: { steps: string[] }) {
  return (
    <ol className="space-y-3">
      {steps.map((step, index) => (
        <li key={step} className="flex items-start gap-3">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#a54b2a] text-[10px] font-extrabold text-white">
            {index + 1}
          </span>
          <span className="pt-0.5 text-sm leading-relaxed text-[#39332e]">{step}</span>
        </li>
      ))}
    </ol>
  );
}

type GuideVisual = { name: string; alt: string };

const WELCOME_GUIDE_SECTIONS = [
  { page: 1, label: "Welcome", detail: "Start here" },
  { page: 6, label: "Your Hosts", detail: "Meet RoyalSTR" },
  { page: 8, label: "Check In", detail: "Arrival steps" },
  { page: 21, label: "Getting Around", detail: "Transit and local travel" },
  { page: 26, label: "The Home", detail: "Room details" },
  { page: 31, label: "Currie Guide", detail: "Explore the area" },
  { page: 34, label: "Food and Bars", detail: "Local favourites" },
  { page: 41, label: "Stay Details", detail: "Reference page" },
];

const CHECK_IN_CHAPTERS = [
  { label: "Arrival", title: "Begin at the main entrance" },
  { label: "Lobby", title: "Find your way inside" },
  { label: "Lockbox", title: "Collect your stay essentials" },
  { label: "Parkade", title: "Settle into your reserved stall" },
  { label: "Your Floor", title: "Take the elevator to Unit 408" },
];

function VisualWalkthrough({
  eyebrow,
  title,
  visuals,
}: {
  eyebrow: string;
  title: string;
  visuals: GuideVisual[];
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeVisual = visuals[activeIndex];

  if (!activeVisual) return null;

  const showPrevious = () => setActiveIndex((current) => (current - 1 + visuals.length) % visuals.length);
  const showNext = () => setActiveIndex((current) => (current + 1) % visuals.length);

  return (
    <section className="mt-8 overflow-hidden border border-[#cfc1b0] bg-[#252220]">
      <div className="flex items-end justify-between gap-4 border-b border-white/10 px-4 py-4 sm:px-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d29a60]">{eyebrow}</p>
          <p className="mt-1 text-sm font-bold text-white">{title}</p>
        </div>
        {visuals.length > 1 && <p className="text-xs text-white/55">{activeIndex + 1} of {visuals.length}</p>}
      </div>
      <div className="relative bg-[#171514] p-3 sm:p-5">
        <img src={activeVisual.name} alt={activeVisual.alt} className="mx-auto max-h-[660px] w-full object-contain" />
        {visuals.length > 1 && (
          <>
            <button
              type="button"
              onClick={showPrevious}
              className="absolute left-5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center bg-[#252220]/90 text-white shadow-lg transition-colors hover:bg-[#a54b2a] active:scale-[0.97]"
              aria-label="Show previous visual"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={showNext}
              className="absolute right-5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center bg-[#252220]/90 text-white shadow-lg transition-colors hover:bg-[#a54b2a] active:scale-[0.97]"
              aria-label="Show next visual"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>
      {visuals.length > 1 && (
        <div className="flex flex-wrap gap-1.5 border-t border-white/10 px-4 py-3 sm:px-5">
          {visuals.map((visual, index) => (
            <button
              key={visual.name}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={`h-2.5 w-2.5 rounded-full transition-colors ${index === activeIndex ? "bg-[#d29a60]" : "bg-white/25 hover:bg-white/55"}`}
              aria-label={`Show visual ${index + 1}`}
              aria-current={index === activeIndex ? "true" : undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function ScrollableCheckIn({ visuals }: { visuals: Record<string, string> }) {
  const pages = Array.from({ length: 10 }, (_, index) => ({
    name: visuals[`currie-checkin-20260906-${String(index + 1).padStart(2, "0")}.jpg`],
    page: index + 1,
  })).filter((visual) => Boolean(visual.name));

  return (
    <section className="mt-8 overflow-hidden border border-[#cfc1b0] bg-[#252220]">
      <div className="border-b border-white/10 px-4 py-4 sm:px-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d29a60]">Follow Along</p>
        <p className="mt-1 text-sm font-bold text-white">Illustrated Check In Walkthrough</p>
        <p className="mt-1 text-xs leading-relaxed text-white/55">Scroll through each arrival step at your own pace.</p>
      </div>
      <div className="space-y-7 bg-[#F4EFE8] p-3 sm:p-6">
        {pages.map((visual) => {
          const chapter = CHECK_IN_CHAPTERS[Math.min(Math.floor((visual.page - 1) / 2), CHECK_IN_CHAPTERS.length - 1)];
          return (
            <article key={visual.name} className="border-t-2 border-[#B55432] pt-3 first:border-t-0 first:pt-0">
              <div className="flex items-end justify-between gap-4 bg-[#211D1A] px-4 py-3">
                <div>
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#D7A56C]">{chapter.label}</p>
                  <p className="mt-1 text-sm font-bold text-[#F4EFE8]" style={{ fontFamily: "'Outfit', sans-serif" }}>{chapter.title}</p>
                </div>
                <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.16em] text-[#F4EFE8]/55">Step {visual.page} of {pages.length || 10}</span>
              </div>
              <figure className="border-x-4 border-b-4 border-[#F4EFE8] bg-white shadow-[0_10px_24px_rgba(33,29,26,0.16)]">
                <img
                  src={visual.name}
                  alt={`Currie check in instruction ${visual.page}`}
                  className="block h-auto w-full"
                  loading={visual.page < 3 ? "eager" : "lazy"}
                  decoding="async"
                />
              </figure>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ScrollableCheckOut({ visuals }: { visuals: Record<string, string> }) {
  const pages = ["17.png", "18.png"]
    .map((name, index) => ({ name: visuals[name], page: index + 1 }))
    .filter((visual) => Boolean(visual.name));
  const chapterTitles = ["A thoughtful departure", "Return the garage opener"];

  return (
    <section className="mt-8 overflow-hidden border border-[#cfc1b0] bg-[#252220]">
      <div className="border-b border-white/10 px-4 py-4 sm:px-5">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d29a60]">Before You Go</p>
        <p className="mt-1 text-sm font-bold text-white">Illustrated Check Out Reminder</p>
        <p className="mt-1 text-xs leading-relaxed text-white/55">Scroll through both departure cards at your own pace.</p>
      </div>
      <div className="space-y-7 bg-[#F4EFE8] p-3 sm:p-6">
        {pages.map((visual) => (
          <article key={visual.name} className="border-t-2 border-[#B55432] pt-3 first:border-t-0 first:pt-0">
            <div className="flex items-end justify-between gap-4 bg-[#211D1A] px-4 py-3">
              <div>
                <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-[#D7A56C]">Departure</p>
                <p className="mt-1 text-sm font-bold text-[#F4EFE8]" style={{ fontFamily: "'Outfit', sans-serif" }}>{chapterTitles[visual.page - 1]}</p>
              </div>
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.16em] text-[#F4EFE8]/55">Card {visual.page} of {pages.length || 2}</span>
            </div>
            <figure className="border-x-4 border-b-4 border-[#F4EFE8] bg-white shadow-[0_10px_24px_rgba(33,29,26,0.16)]">
              <img src={visual.name} alt={`Currie check out instruction ${visual.page}`} className="block h-auto w-full" loading={visual.page === 1 ? "eager" : "lazy"} decoding="async" />
            </figure>
          </article>
        ))}
      </div>
    </section>
  );
}

function FullWelcomeGuide({ guide, visuals }: { guide: GuestGuide; visuals: Record<string, string> }) {
  const pages = Array.from({ length: 41 }, (_, index) => ({
    name: visuals[`currie-welcome-booklet-20260906-${String(index + 1).padStart(2, "0")}.jpg`],
    page: index + 1,
  })).filter((visual) => Boolean(visual.name));

  const jumpToPage = (page: number) => {
    document.getElementById(`welcome-guide-page-${page}`)?.scrollIntoView({ behavior: "auto", block: "start" });
  };

  return (
    <div className="max-w-3xl">
      <div className="border-l-4 border-[#a54b2a] bg-white px-5 py-5 shadow-sm">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#786c62]">Start Here</p>
        <h3 className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-[#27221f]" style={{ fontFamily: "'Outfit', sans-serif" }}>Eight Step Arrival Summary</h3>
        <p className="mt-2 text-sm leading-relaxed text-[#5d554e]">Review the essentials below, then keep scrolling for your complete illustrated welcome guide.</p>
      </div>

      <div className="mt-6 border-t border-[#d7cbbd] pt-6">
        <StepList steps={guide.checkIn.steps.slice(0, 8)} />
      </div>

      <section id="welcome-guide-contents" className="mt-8 border border-[#cfc1b0] bg-[#252220] shadow-[5px_5px_0_rgba(165,75,42,0.22)]" aria-labelledby="welcome-guide-contents-title">
        <div className="border-b border-white/10 px-5 py-5 sm:px-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#d7a56c]">Quick Navigation</p>
          <h3 id="welcome-guide-contents-title" className="mt-1 text-xl font-extrabold tracking-[-0.02em] text-white" style={{ fontFamily: "'Outfit', sans-serif" }}>Jump to the part you need</h3>
          <p className="mt-2 text-sm leading-relaxed text-white/60">Select a section to move directly to its page in the private guide.</p>
        </div>
        <div className="grid grid-cols-2 border-l border-white/10 sm:grid-cols-4">
          {WELCOME_GUIDE_SECTIONS.map((section) => (
            <button
              key={section.page}
              type="button"
              onClick={() => jumpToPage(section.page)}
              className="group min-h-[92px] border-b border-r border-white/10 px-4 py-4 text-left text-white transition-colors hover:bg-white/[0.08] active:scale-[0.98]"
              aria-label={`Jump to ${section.label}, page ${section.page}`}
            >
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#d7a56c]">Page {section.page}</span>
              <span className="mt-1 block text-sm font-bold leading-tight text-white">{section.label}</span>
              <span className="mt-1 block text-[11px] leading-snug text-white/50 group-hover:text-white/70">{section.detail}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="mt-8 border-t-2 border-[#a54b2a] pt-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a54b2a]">Complete Document</p>
        <h3 className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-[#27221f]" style={{ fontFamily: "'Outfit', sans-serif" }}>Full Welcome Guide</h3>
        <p className="mt-2 text-sm leading-relaxed text-[#5d554e]">Scroll naturally through all {pages.length || 41} pages. Each page stays legible on your phone and can be enlarged with your device controls.</p>
      </div>

      <div className="mt-6 space-y-5">
        {pages.map((visual) => (
          <figure id={`welcome-guide-page-${visual.page}`} key={visual.name} className="scroll-mt-6 overflow-hidden border border-[#d7cbbd] bg-white shadow-sm">
            <figcaption className="flex items-center justify-between bg-[#252220] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-white/65">
              <span>Full Welcome Guide</span>
              <span>Page {visual.page} of 41</span>
            </figcaption>
            <div className="aspect-[1545/2000] w-full bg-[#f4efe8]">
              <img
                src={visual.name}
                alt={`Full Currie welcome guide, page ${visual.page}`}
                className="block h-full w-full object-contain"
                loading={visual.page < 3 ? "eager" : "lazy"}
                decoding="async"
              />
            </div>
          </figure>
        ))}
      </div>
    </div>
  );
}

function PrivateGuideContent({ guide, visuals }: { guide: GuestGuide; visuals: Record<string, string> }) {
  const [activeTab, setActiveTab] = useState<TabId>(getGuideTabFromHash);

  const activeLabel = tabs.find((tab) => tab.id === activeTab)?.label ?? "Guest Guide";

  const selectGuideTab = (nextTab: TabId) => {
    setActiveTab(nextTab);

    const linkParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const storedGuestToken = sessionStorage.getItem("currie-guest-guide-token");
    if (!linkParams.get("guest") && storedGuestToken) linkParams.set("guest", storedGuestToken);
    linkParams.set("tab", nextTab);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${linkParams.toString()}`);
  };

  return (
    <main className="min-h-screen bg-[#1d1b1a] pb-10">
      <header className="border-b border-white/10 bg-[#24211f]">
        <div className="mx-auto max-w-6xl px-5 py-5 sm:px-8 sm:py-6">
          <div className="flex items-start justify-between gap-5">
            <div>
              <RoyalSTRMark inverse />
              <h1 className="mt-1 font-semibold text-xl text-white sm:text-2xl" style={{ fontFamily: "'Outfit', sans-serif" }}>
                Your Currie Guest Guide
              </h1>
              <a
                href="/calgary-currie"
                className="guest-home-shimmer mt-4 inline-flex items-center gap-2 border border-[#efb598] px-4 py-3 text-xs font-extrabold uppercase tracking-[0.16em] text-white transition-colors hover:brightness-110 active:scale-[0.97]"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                <span className="relative z-10">Explore Your Currie Stay</span>
                <ArrowRight className="relative z-10 h-4 w-4" />
              </a>
            </div>
            <div className="flex items-center gap-2">
              <figure className="hidden w-14 border-2 border-[#F4EFE8] shadow-[4px_4px_0_#B55432] sm:block">
                <img src={calgaryHeroPhotos[0]} alt="Currie condo interior" className="aspect-[5/4] w-full object-cover" />
              </figure>
              <div className="flex items-center gap-2 border border-white/10 bg-white/[0.06] px-3 py-2 text-[11px] text-white/65">
                <LockKeyhole className="h-3.5 w-3.5 text-[#D7A56C]" />
                Private guide
              </div>
            </div>
          </div>
          <div className="mt-5 flex items-center gap-2 text-sm text-white/65">
            <MapPin className="h-4 w-4 shrink-0 text-[#d29a60]" />
            Unit 408, 370 Dieppe Drive SW, Calgary
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 pt-7 sm:px-8 sm:pt-10">
        <section className="overflow-hidden border border-white/10 bg-[#282421]">
          <div className="border-b border-white/10 px-5 py-4 sm:px-6">
            <div className="h-px w-12 bg-[#B55432]" />
            <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.24em] text-[#D7A56C]">Guide Index</p>
            <p className="mt-1 text-sm text-white/60">Your stay essentials, in the order you are most likely to need them.</p>
          </div>
          <nav className="flex overflow-x-auto" aria-label="Guest guide sections">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => selectGuideTab(tab.id)}
                  className={`flex min-w-[104px] flex-col items-center gap-2 border-r border-white/10 px-4 py-4 text-xs font-semibold transition-colors sm:min-w-[118px] ${
                    isActive ? "bg-[#a54b2a] text-white" : "text-white/60 hover:bg-white/[0.05] hover:text-white"
                  }`}
                  aria-current={isActive ? "page" : undefined}
                >
                  <Icon className="h-4 w-4" />
                  <span className="whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </section>

        <section className="mt-6 bg-[#f7f2e9] px-5 py-7 sm:mt-8 sm:px-10 sm:py-10">
          <div className="mb-7 flex items-end justify-between gap-4 border-b border-[#d7cbbd] pb-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#a54b2a]">Guest Essentials</p>
              <h2 className="mt-1 text-3xl font-extrabold tracking-[-0.03em] text-[#27221f] sm:text-4xl" style={{ fontFamily: "'Outfit', sans-serif" }}>
                {activeLabel}
              </h2>
            </div>
            <ChevronRight className="mb-1 h-5 w-5 text-[#a54b2a]" />
          </div>

          {activeTab === "checkIn" && (
            <div className="max-w-3xl">
              <div className="mb-7 grid gap-3 sm:grid-cols-2">
                <div className="border-l-4 border-[#a54b2a] bg-white px-4 py-4 shadow-sm">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#786c62]">Check In</p>
                  <p className="mt-1 text-2xl font-extrabold text-[#27221f]">{guide.checkIn.arrivalTime}</p>
                </div>
                <div className="border-l-4 border-[#a54b2a] bg-white px-4 py-4 shadow-sm">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#786c62]">Your Address</p>
                  <p className="mt-1 text-sm font-semibold leading-snug text-[#27221f]">{guide.checkIn.address}</p>
                </div>
              </div>
              <div className="border-t border-[#d7cbbd] pt-6"><StepList steps={guide.checkIn.steps} /></div>
              <ScrollableCheckIn visuals={visuals} />
            </div>
          )}

          {activeTab === "fullGuide" && <FullWelcomeGuide guide={guide} visuals={visuals} />}

          {activeTab === "wifi" && (
            <div className="max-w-2xl">
              <div className="bg-[#252220] p-5 sm:p-7">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center bg-[#a54b2a] text-white"><Wifi className="h-5 w-5" /></span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#d29a60]">Connected in Seconds</p>
                    <p className="mt-1 text-lg font-bold text-white">Your Wi Fi Details</p>
                  </div>
                </div>
                <div className="mt-6 space-y-3">
                  <CopyValue label="Network Name" value={guide.wifi.network} />
                  <CopyValue label="Password" value={guide.wifi.password} />
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#5d554e]">Tap the copy icon, then paste the details into your device Wi Fi settings.</p>
            </div>
          )}

          {activeTab === "checkOut" && (
            <div className="max-w-3xl">
              <div className="mb-7 border-l-4 border-[#a54b2a] bg-white px-4 py-4 shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#786c62]">Check Out</p>
                <p className="mt-1 text-2xl font-extrabold text-[#27221f]">{guide.checkOut.departureTime}</p>
              </div>
              <StepList steps={guide.checkOut.steps} />
              <ScrollableCheckOut visuals={visuals} />
            </div>
          )}

          {activeTab === "garbage" && (
            <div className="max-w-3xl space-y-5">
              <div className="flex gap-4 border-l-4 border-[#6b8051] bg-white px-5 py-5 shadow-sm">
                <Trash2 className="mt-0.5 h-5 w-5 shrink-0 text-[#6b8051]" />
                <p className="text-sm leading-relaxed text-[#39332e]">{guide.garbage.summary}</p>
              </div>
              <div className="border border-[#d7cbbd] bg-[#fffdf9] px-5 py-6">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a54b2a]">Garbage Room Route</p>
                <p className="mt-3 text-base leading-relaxed text-[#39332e]">{guide.garbage.route}</p>
              </div>
              <VisualWalkthrough
                eyebrow="Building Route"
                title="Garbage Room Map"
                visuals={visuals["currie-garbage-1.jpg"] ? [{ name: visuals["currie-garbage-1.jpg"], alt: "Garbage room route map for the Currie building" }] : []}
              />
            </div>
          )}

          {activeTab === "parking" && (
            <div className="max-w-3xl">
              <div className="grid gap-4 sm:grid-cols-[150px_1fr]">
                <div className="bg-[#a54b2a] px-5 py-6 text-white">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/70">Your Stall</p>
                  <p className="mt-2 text-5xl font-extrabold">{guide.parking.stall}</p>
                </div>
                <div className="bg-white px-5 py-6 shadow-sm">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a54b2a]">Building Access</p>
                  <p className="mt-3 text-sm leading-relaxed text-[#39332e]">{guide.parking.access}</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "rules" && (
            <div className="max-w-3xl divide-y divide-[#e1d7ca] border-t border-[#e1d7ca]">
              {guide.houseRules.map((rule) => (
                <div key={rule} className="flex items-start gap-3 py-4">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#a54b2a]" />
                  <p className="text-sm leading-relaxed text-[#39332e]">{rule}</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === "help" && (
            <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
              <div className="bg-white px-5 py-6 shadow-sm">
                <ShieldAlert className="h-5 w-5 text-[#a54b2a]" />
                <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#a54b2a]">Safety</p>
                <p className="mt-2 text-sm leading-relaxed text-[#39332e]">{guide.help.safety}</p>
              </div>
              <div className="bg-white px-5 py-6 shadow-sm">
                <MessageCircle className="h-5 w-5 text-[#a54b2a]" />
                <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#a54b2a]">Host Support</p>
                <p className="mt-2 text-sm leading-relaxed text-[#39332e]">{guide.help.support}</p>
              </div>
            </div>
          )}

          {activeTab === "home" && (
            <div className="grid max-w-4xl gap-4 sm:grid-cols-3">
              {[
                ["Kitchen", guide.homeEssentials.kitchen, KeyRound],
                ["Bathroom", guide.homeEssentials.bathroom, House],
                ["TV and Streaming", guide.homeEssentials.entertainment, Wifi],
              ].map(([label, body, Icon]) => {
                const IconComponent = Icon as typeof House;
                return (
                  <div key={label as string} className="bg-white px-5 py-6 shadow-sm">
                    <IconComponent className="h-5 w-5 text-[#a54b2a]" />
                    <p className="mt-4 text-sm font-bold text-[#27221f]">{label as string}</p>
                    <p className="mt-2 text-sm leading-relaxed text-[#5d554e]">{body as string}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <p className="px-1 pt-6 text-center text-xs leading-relaxed text-white/45">
          This private guide is for registered guests of Unit 408 only. Please do not share access details outside your reservation.
        </p>
      </div>
    </main>
  );
}

export default function CurrieGuestGuide() {
  usePrivatePageMeta();
  const [accessCode, setAccessCode] = useState("");
  const [guide, setGuide] = useState<GuestGuide | null>(null);
  const [visuals, setVisuals] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isOneTapAccess, setIsOneTapAccess] = useState(() => {
    const linkParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    return Boolean(linkParams.get("guest") || sessionStorage.getItem("currie-guest-guide-token"));
  });

  const unlockGuide = async (accessCode = "", guestToken?: string) => {
    setIsLoading(true);
    setError("");
    try {
      const normalisedCode = normaliseAccessCode(accessCode);
      const response = await requestGuide(normalisedCode, guestToken);
      if (!response.authorized || !response.guide) {
        if (guestToken) {
          sessionStorage.removeItem("currie-guest-guide-token");
          setIsOneTapAccess(false);
        }
        setError("That access code is not recognized. Please check your reservation message and try again.");
        return;
      }
      if (guestToken) sessionStorage.setItem("currie-guest-guide-token", guestToken);
      else sessionStorage.setItem("currie-guest-guide-code", normalisedCode);
      setGuide(response.guide);
      setVisuals(response.visuals ?? {});
    } catch {
      if (guestToken) {
        sessionStorage.removeItem("currie-guest-guide-token");
        setIsOneTapAccess(false);
      }
      setError("We could not load the guide right now. Please try again in a moment.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const linkParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const guestToken = linkParams.get("guest");
    const urlCode = linkParams.get("access");
    const storedCode = sessionStorage.getItem("currie-guest-guide-code");
    const storedToken = sessionStorage.getItem("currie-guest-guide-token");
    const savedCode = normaliseAccessCode(urlCode ?? storedCode ?? "");

    if (guestToken || storedToken) {
      setIsOneTapAccess(true);
      void unlockGuide("", guestToken ?? storedToken ?? undefined);
    } else if (savedCode) {
      setAccessCode(formatAccessCode(savedCode));
      void unlockGuide(savedCode);
    }
  }, []);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (normaliseAccessCode(accessCode)) void unlockGuide(accessCode);
  };

  if (guide) return <PrivateGuideContent guide={guide} visuals={visuals} />;

  return (
    <main className="min-h-screen bg-[#1d1b1a] px-5 py-7 sm:px-8 sm:py-10">
      <div className="mx-auto grid min-h-[calc(100vh-3.5rem)] max-w-6xl lg:grid-cols-[1.15fr_0.85fr]">
        <section className="relative order-2 flex flex-col justify-between overflow-hidden border border-white/10 bg-[#282421] p-7 sm:p-12 lg:order-1">
          <div className="absolute left-0 top-0 h-1 w-full bg-[#a54b2a]" />
          <div>
            <RoyalSTRMark inverse />
            <div className="mt-14 max-w-xl">
              <span className="flex h-12 w-12 items-center justify-center bg-[#a54b2a] text-white"><LockKeyhole className="h-5 w-5" /></span>
              <h1 className="mt-7 text-4xl font-extrabold leading-[0.95] tracking-[-0.04em] text-white sm:text-6xl" style={{ fontFamily: "'Outfit', sans-serif" }}>
                Your Currie Stay,<br />Made Simple.
              </h1>
              <p className="mt-6 max-w-md text-base leading-relaxed text-white/65" style={{ fontFamily: "'Lora', Georgia, serif" }}>
                Check in, Wi Fi, parking, and the essentials of a seamless stay, held privately for registered guests.
              </p>
            </div>
          </div>
          <div className="mt-14">
            <div className="flex flex-wrap gap-2">
              {tabs.filter((tab) => tab.priority).map((tab) => {
                const Icon = tab.icon;
                return <span key={tab.id} className="flex items-center gap-2 border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/65"><Icon className="h-3.5 w-3.5 text-[#d29a60]" />{tab.label}</span>;
              })}
            </div>
            <div className="mt-7 flex items-end gap-4">
              <div className="w-24 shrink-0 border-[5px] border-[#f7f2e9] shadow-[8px_8px_0_rgba(165,75,42,0.45)] sm:w-32">
                <img src={calgaryHeroPhotos[0]} alt="" className="aspect-[4/5] w-full object-cover" />
              </div>
              <p className="max-w-[220px] pb-1 text-xs leading-relaxed text-white/55" style={{ fontFamily: "'Lora', Georgia, serif", fontStyle: "italic" }}>
                A quiet Currie address, with Calgary ready at your door.
              </p>
            </div>
          </div>
        </section>

        <section className="order-1 flex items-center bg-[#f7f2e9] p-7 sm:p-12 lg:order-2">
          <div className="w-full">
            <div className="inline-flex items-center gap-2 bg-[#a54b2a] px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-white">
              <KeyRound className="h-3.5 w-3.5" /> Guest Sign In
            </div>
            <h2 className="mt-4 text-4xl font-extrabold tracking-[-0.04em] text-[#27221f] sm:text-5xl" style={{ fontFamily: "'Outfit', sans-serif" }}>
              Your guide is ready.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5d554e]">Open the private guest link in your reservation message to continue automatically. If you were sent here separately, sign in below.</p>
            {isOneTapAccess ? (
              <div className="mt-8 border border-[#d7cbbd] bg-white px-5 py-8 text-center" role="status" aria-live="polite">
                <LoaderCircle className="mx-auto h-8 w-8 animate-spin text-[#a54b2a]" />
                <p className="mt-4 text-lg font-extrabold text-[#27221f]">Opening your private guide</p>
                <p className="mt-2 text-sm leading-relaxed text-[#5d554e]">Checking your secure guest link now.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-8">
                <label htmlFor="access-code" className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#786c62]">Guest Access Code</label>
                <input
                  id="access-code"
                  value={accessCode}
                  onChange={(event) => setAccessCode(formatAccessCode(event.target.value))}
                  autoComplete="off"
                  autoCapitalize="none"
                  inputMode="text"
                  spellCheck={false}
                  maxLength={29}
                  placeholder="XXXX XXXX XXXX XXXX XXXX XXXX"
                  className="mt-2 w-full border-2 border-[#a54b2a] bg-white px-4 py-4 font-bold tracking-[0.14em] text-[#27221f] outline-none transition-colors placeholder:text-[#a79a8f] focus:ring-4 focus:ring-[#a54b2a]/20"
                />
                <p className="mt-2 text-xs leading-relaxed text-[#786c62]">Spaces do not matter. The guest link signs you in automatically.</p>
                {error && <p className="mt-3 text-sm leading-relaxed text-[#b23724]">{error}</p>}
                <button
                  type="submit"
                  disabled={isLoading || !normaliseAccessCode(accessCode)}
                  className="relative mt-5 flex w-full items-center justify-center gap-2 overflow-hidden bg-[#a54b2a] px-5 py-4 text-base font-extrabold text-white transition-colors hover:bg-[#8f3f22] disabled:cursor-not-allowed disabled:opacity-80 active:scale-[0.97]"
                >
                  {isLoading && <span aria-hidden className="guest-sign-in-loading-sheen absolute inset-0" />}
                  <span className="relative flex items-center gap-2">
                    {isLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                    {isLoading ? "Opening your guide" : "Open My Guest Guide"}
                  </span>
                </button>
              </form>
            )}
            <p className="mt-6 border-t border-[#d7cbbd] pt-5 text-xs leading-relaxed text-[#786c62]">Need the guest link or assistance? Please reply directly in your reservation message.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
