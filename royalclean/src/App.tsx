import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  ArrowDownLeftIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BedIcon,
  CalendarBlankIcon,
  CaretRightIcon,
  CheckCircleIcon,
  ClipboardTextIcon,
  ClockIcon,
  DoorOpenIcon,
  HouseIcon,
  InfoIcon,
  MapPinIcon,
  PackageIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  SparkleIcon,
  SquaresFourIcon,
  UserCircleIcon,
  WalletIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { practiceService } from "./services/practice";
import type { PracticeJob } from "./services/practice";
import { PracticeClockDialog } from "./components/PracticeClockDialog";
import { createPracticeClock, elapsedSeconds, formatElapsed } from "./services/practiceClock";
import type { PracticeLocation } from "./services/practiceClock";
import { PracticeRooms } from "./components/PracticeRooms";
import { createPracticeRooms } from "./services/practiceRooms";
import type { PracticeRoomState } from "./services/practiceRooms";
import { getPracticeRooms } from "./services/practiceRoomConfig";

// No backend adapter exists here. Storage access is deferred so browser
// privacy restrictions are returned as visible failures by the local service.
const practiceClock = createPracticeClock({
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
  removeItem: (key) => window.sessionStorage.removeItem(key),
}, { allowedJobIds: [practiceService.getTodayJob().id] });
const practiceRooms = createPracticeRooms({
  getItem: (key) => window.sessionStorage.getItem(key),
  setItem: (key, value) => window.sessionStorage.setItem(key, value),
  removeItem: (key) => window.sessionStorage.removeItem(key),
});

const tabs = [
  { label: "Today", path: "/clean/", icon: HouseIcon },
  { label: "Jobs", path: "/clean/jobs", icon: CalendarBlankIcon },
  { label: "Earnings", path: "/clean/earnings", icon: WalletIcon },
  { label: "Profile", path: "/clean/profile", icon: UserCircleIcon },
];
const sections = [
  {
    title: "Rooms",
    subtitle: "Care for every room",
    path: "rooms",
    icon: SquaresFourIcon,
  },
  {
    title: "Inventory",
    subtitle: "Check the essentials",
    path: "inventory",
    icon: PackageIcon,
  },
  {
    title: "Report Issue",
    subtitle: "Something not right?",
    path: "issues",
    icon: WarningCircleIcon,
  },
  {
    title: "Purchases",
    subtitle: "Supplies & receipts",
    path: "purchases",
    icon: ReceiptIcon,
  },
  {
    title: "Before You Leave",
    subtitle: "The finishing touches",
    path: "before-you-leave",
    icon: ShieldCheckIcon,
  },
];

function useRoute(blockNavigation: boolean, blocked: { current: boolean }, discard: { current: (() => boolean) | null }) {
  const [path, setPath] = useState(
    window.location.pathname.replace(/\/$/, "") || "/clean",
  );
  const currentPath = useRef(path);
  const canLeave = () => !blocked.current || (
    window.confirm("Some practice room edits could not be saved. Restore the last confirmed room state and discard these edits before leaving?") &&
    (discard.current?.() ?? false)
  );
  useEffect(() => {
    if (!blockNavigation) return;
    const protectRefresh = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", protectRefresh);
    return () => window.removeEventListener("beforeunload", protectRefresh);
  }, [blockNavigation]);
  useEffect(() => {
    const listener = () => {
      if (!canLeave()) {
        window.history.pushState(null, "", currentPath.current);
        return;
      }
      const next = window.location.pathname.replace(/\/$/, "") || "/clean";
      currentPath.current = next;
      setPath(next);
    };
    window.addEventListener("popstate", listener);
    return () => window.removeEventListener("popstate", listener);
  }, []);
  const navigate = (next: string) => {
    if (!canLeave()) return;
    window.history.pushState(null, "", next);
    currentPath.current = next.replace(/\/$/, "");
    setPath(currentPath.current);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  return { path, navigate };
}

function Mark({ small = false }: { small?: boolean }) {
  return (
    <div className={`brand ${small ? "brand-small" : ""}`}>
      <img
        src="/clean/assets/royalclean-mark.svg"
        width="40"
        height="40"
        alt=""
      />
      <span>
        royal<span className="brand-light">clean</span>
        <span className="brand-dot">.</span>
      </span>
    </div>
  );
}
function PreviewNote({ children }: { children?: ReactNode }) {
  return (
    <div className="preview-note">
      <InfoIcon size={17} weight="duotone" />
      <span>
        {children || "Design preview only. No live records or actions."}
      </span>
    </div>
  );
}
function PageHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {children && <p className="page-description">{children}</p>}
    </div>
  );
}
function Back({
  onClick,
  children = "Back to today",
}: {
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button className="back-button" onClick={onClick}>
      <ArrowLeftIcon size={18} />
      {children}
    </button>
  );
}
function TimeDetails({ job }: { job: PracticeJob }) {
  return (
    <div className="time-details">
      <div>
        <span className="time-label">
          <ArrowUpRightIcon size={16} />
          Guest checkout
        </span>
        <strong>{job.checkout}</strong>
      </div>
      <div>
        <span className="time-label">
          <ArrowDownLeftIcon size={16} />
          Next check in
        </span>
        <strong>{job.checkin || "Not yet known"}</strong>
      </div>
    </div>
  );
}
function UpcomingCard({
  job,
  onClick,
}: {
  job: PracticeJob;
  onClick: () => void;
}) {
  return (
    <button
      className="upcoming-card"
      onClick={onClick}
      aria-label={`Preview ${job.name}`}
    >
      <img src={job.image} alt={job.imageAlt} loading="lazy" />
      <span className="upcoming-details">
        <span className="upcoming-date">
          {job.day} · {job.scheduled}
        </span>
        <strong>{job.name}</strong>
        <span className="upcoming-status">
          <CheckCircleIcon size={14} weight="duotone" />
          {job.assignment}
        </span>
      </span>
      <CaretRightIcon size={18} className="card-caret" />
    </button>
  );
}

export default function App() {
  const job = practiceService.getTodayJob();
  const [unsavedRoom, setUnsavedRoom] = useState(false);
  const navigationBlocked = useRef(false);
  const discardBeforeNavigate = useRef<(() => boolean) | null>(null);
  const registerDiscard = useCallback((action: (() => boolean) | null) => {
    discardBeforeNavigate.current = action;
  }, []);
  const updateUnsavedRoom = useCallback((value: boolean) => {
    navigationBlocked.current = value;
    setUnsavedRoom(value);
  }, []);
  const { path, navigate } = useRoute(unsavedRoom, navigationBlocked, discardBeforeNavigate);
  const [roomResult, setRoomResult] = useState(() => practiceRooms.read(job.id));
  const restorePracticeRoom = useCallback((previous: PracticeRoomState) => {
    const result = practiceRooms.restore(job.id, previous);
    if (result.ok) setRoomResult(result);
    return result;
  }, [job.id]);
  const [now, setNow] = useState(() => new Date());
  const [clockResult, setClockResult] = useState(() => practiceClock.read());
  const session = clockResult.ok ? clockResult.value : null;
  const [modal, setModal] = useState<"about" | "clock" | "reset" | PracticeJob | null>(
    null,
  );
  const [jobFilter, setJobFilter] = useState<"upcoming" | "completed">(
    "upcoming",
  );
  const dialogRef = useRef<HTMLDialogElement>(null);
  const upcoming = practiceService.getUpcomingJobs();
  const isJob =
    path.startsWith("/clean/job") && !path.startsWith("/clean/jobs");
  const activeTab =
    isJob || path === "/" || path === "/clean"
      ? "Today"
      : tabs.find((t) => t.path === path)?.label || "Today";
  const section = sections.find((s) => path === `/clean/job/${s.path}` || (s.path === "rooms" && path.startsWith("/clean/job/rooms/")));
  const roomId = path.startsWith("/clean/job/rooms/") ? path.slice("/clean/job/rooms/".length) : null;
  const roomConfig = getPracticeRooms(job.id);
  const completedRooms = roomResult.ok ? roomConfig.filter((room) => roomResult.value.rooms[room.id].status === "done").length : null;
  const isToday = path === "/" || path === "/clean";

  useEffect(() => {
    setRoomResult(practiceRooms.read(job.id));
  }, [path, job.id]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (modal && dialog && !dialog.open) dialog.showModal();
    if (!modal && dialog?.open) dialog.close();
  }, [modal]);
  useEffect(() => {
    document.title = `RoyalClean · ${section?.title || (isJob ? "Your clean" : activeTab)}`;
  }, [activeTab, isJob, section]);
  const clock = now.toLocaleTimeString("en-CA", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  const time = clock.replace(/\s*[ap]\.?m\.?/i, "");
  const period = now.getHours() >= 12 ? "PM" : "AM";
  const greeting =
    now.getHours() < 12
      ? "Good morning"
      : now.getHours() < 17
        ? "Good afternoon"
        : "Good evening";
  const nav = (item: (typeof tabs)[number], desktop = false) => {
    const Icon = item.icon;
    const selected = activeTab === item.label;
    return (
      <a
        key={item.path}
        href={item.path}
        className={`${desktop ? "side-link" : "nav-link"} ${selected ? "selected" : ""}`}
        aria-current={selected ? "page" : undefined}
        onClick={(e) => {
          e.preventDefault();
          navigate(item.path);
        }}
      >
        <Icon
          size={desktop ? 23 : 25}
          weight="duotone"
        />
        <span>{item.label}</span>
        {desktop && selected && <span className="nav-dot" />}
      </a>
    );
  };
  const openActiveDesign = () => {
    setModal(null);
    navigate("/clean/job");
  };
  const startPractice = (location: PracticeLocation): string | null => {
    const result = practiceClock.start(job.id, location);
    if (!result.ok) return result.error;
    setClockResult(result);
    setNow(new Date());
    setModal(null);
    navigate("/clean/job");
    return null;
  };
  const resetPractice = () => {
    const result = practiceClock.reset();
    setClockResult(result);
    setModal(null);
  };
  const elapsed = session ? formatElapsed(elapsedSeconds(session, now.getTime())) : "00:00:00";

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Mark />
        <div className="sidebar-caption">YOUR CLEANER COMPANION</div>
        <nav aria-label="Primary navigation">
          {tabs.map((t) => nav(t, true))}
        </nav>
        <div className="sidebar-bottom">
          <div className="side-message">
            <SparkleIcon size={24} weight="duotone" />
            <p>
              A fresh start,
              <br />
              one home at a time.
            </p>
          </div>
          <button
            className="side-profile"
            onClick={() => navigate("/clean/profile")}
          >
            <span className="avatar">MB</span>
            <span>
              <strong>Maya Bennett</strong>
              <small>Practice cleaner</small>
            </span>
            <CaretRightIcon size={18} />
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="mobile-brand">
            <Mark small />
          </div>
          <div className="desktop-breadcrumb">
            Your workspace<span>/</span>
            <strong>{activeTab}</strong>
          </div>
          <button className="practice-badge" onClick={() => setModal("about")}>
            <span />
            Practice Mode
            <InfoIcon size={14} />
          </button>
        </header>
        <main
          id="main-content"
          className={`main-content ${isJob ? "job-content" : ""}`}
        >
          {!clockResult.ok && (
            <div className="practice-error" role="alert">
              <p>{clockResult.error} No practice clock is confirmed.</p>
              <button className="text-button" onClick={() => setModal("reset")}>Reset local practice storage</button>
            </div>
          )}
          {isToday && (
            <>
              <section className="welcome-row" aria-label="Today overview">
                <div>
                  <p className="eyebrow">LET’S MAKE IT A GOOD DAY</p>
                  <h1>
                    {greeting}, Maya<span className="greeting-dot">.</span>
                  </h1>
                  <p className="welcome-copy">
                    A fresh space. A happy guest. You’ve got this.
                  </p>
                </div>
                <div className="live-clock">
                  <span className="clock-time">
                    {time}
                    <small>{period}</small>
                  </span>
                  <span className="clock-date">
                    {now.toLocaleDateString("en-CA", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })}
                    <span
                      className="live-indicator"
                      title="Your device’s current time"
                    />
                  </span>
                </div>
              </section>
              <div className="today-layout">
                <section className="today-job">
                  <div className="section-heading">
                    <h2>Your next clean</h2>
                    <span className="subtle-label">Today</span>
                  </div>
                  <article className="property-card">
                    <div className="property-photo">
                      <img
                        src={job.image}
                        alt={job.imageAlt}
                        fetchPriority="high"
                      />
                      <span className="photo-badge">
                        <HouseIcon size={15} weight="duotone" />
                        Practice property
                      </span>
                    </div>
                    <div className="property-body">
                      <div className="property-title-row">
                        <div>
                          <h2>{job.name}</h2>
                          <p className="address">
                            <MapPinIcon size={16} weight="duotone" />
                            {job.address}
                          </p>
                        </div>
                        <button
                          className="circle-button"
                          aria-label="Preview The Willow Loft job"
                          onClick={() => navigate("/clean/job")}
                        >
                          <ArrowUpRightIcon size={21} />
                        </button>
                      </div>
                      <div className="property-features">
                        <span>
                          <BedIcon size={17} weight="duotone" />2 bedrooms
                        </span>
                        <span className="feature-divider" />
                        <span>2 bathrooms</span>
                        <span className="assignment-status">
                          <CheckCircleIcon size={15} weight="fill" />
                          Confirmed
                        </span>
                      </div>
                      <TimeDetails job={job} />
                      <div className="scheduled-row">
                        <span>
                          <ClockIcon size={19} weight="duotone" />
                          Cleaning scheduled
                        </span>
                        <strong>11:00 AM</strong>
                      </div>
                      {session ? (
                        <>
                          <div className="sample-elapsed">
                            <span>Practice elapsed time</span>
                            <strong data-testid="today-elapsed">{elapsed}</strong>
                          </div>
                          <button
                            className="primary-button"
                            onClick={() => navigate("/clean/job")}
                          >
                            Continue Cleaning
                            <ArrowRightIcon size={20} />
                          </button>
                        </>
                      ) : (
                        <button
                          className="primary-button"
                          onClick={() => setModal("clock")}
                        >
                          <ClockIcon size={22} weight="duotone" />
                          Clock In
                          <ArrowRightIcon size={20} />
                        </button>
                      )}
                      <p className="action-caption">
                        {session
                          ? "Practice clock running · saved in this tab only"
                          : "Try a local timer · no RoyalSTR attendance recorded"}
                      </p>
                    </div>
                  </article>
                  <p className="photo-credit">
                    Fictional assignment · illustrative property photography
                  </p>
                </section>
                <aside className="up-next">
                  <div className="section-heading">
                    <h2>Coming up</h2>
                    <button
                      className="text-button"
                      onClick={() => navigate("/clean/jobs")}
                    >
                      View all
                      <ArrowRightIcon size={15} />
                    </button>
                  </div>
                  <div className="upcoming-list">
                    {upcoming.map((j) => (
                      <UpcomingCard
                        key={j.id}
                        job={j}
                        onClick={() => setModal(j)}
                      />
                    ))}
                  </div>
                  <div className="gentle-card">
                    <span className="gentle-icon">
                      <ClipboardTextIcon size={30} weight="duotone" />
                    </span>
                    <div>
                      <h3>Everything for your clean.</h3>
                      <p>
                        Rooms, supplies and the finishing touches. All in one
                        place.
                      </p>
                      <button
                        className="text-button"
                        onClick={openActiveDesign}
                      >
                        Explore the job design
                        <ArrowRightIcon size={16} />
                      </button>
                    </div>
                  </div>
                  <PreviewNote>
                    Fictional jobs. No live cleaning records are connected.
                  </PreviewNote>
                </aside>
              </div>
            </>
          )}

          {isJob && (
            <>
              <Back
                onClick={() => navigate(roomId !== null ? "/clean/job/rooms" : section ? "/clean/job" : "/clean/")}
              >
                {roomId !== null ? "Back to rooms" : section ? "Back to your clean" : "Back to today"}
              </Back>
              <div className="job-preview-label">
                <span className="eyebrow">{session ? "YOUR PRACTICE CLEAN" : "ACTIVE JOB DESIGN"}</span>
                <span className="sample-pill">{session ? "Local timer running" : "Sample state"}</span>
              </div>
              <article className="compact-property">
                <img src={job.image} alt={job.imageAlt} />
                <div>
                  <p className="eyebrow">YOUR PRACTICE PROPERTY</p>
                  <h1>{job.name}</h1>
                  <p>
                    <MapPinIcon size={15} />
                    {job.address}
                  </p>
                </div>
              </article>
              {!section ? (
                <>
                  <div className="clean-progress-card">
                    <div className="elapsed-block">
                      <span className="eyebrow">{session ? "PRACTICE ELAPSED TIME" : "NO PRACTICE CLOCK RUNNING"}</span>
                      <strong data-testid="job-elapsed">{elapsed}</strong>
                    </div>
                    <div className="progress-block">
                      <div>
                        <span>Practice room progress</span>
                        <strong>{completedRooms === null ? "Unavailable" : `${completedRooms} of ${roomConfig.length}`}</strong>
                      </div>
                      <div
                        className="progress-track"
                        role="img"
                        aria-label={completedRooms === null ? "Practice room progress unavailable" : `${completedRooms} of ${roomConfig.length} practice rooms marked Done`}
                      >
                        <span style={{ width: `${completedRooms === null || !roomConfig.length ? 0 : completedRooms / roomConfig.length * 100}%` }} />
                      </div>
                      <p>Saved in this tab only. Clock In does not complete rooms.</p>
                    </div>
                  </div>
                  {session ? (
                    <div className="practice-session-summary" role="status">
                      <p><strong>Practice clock running.</strong> Start saved in this tab. No notification was sent.</p>
                      <p>Device start time: <time dateTime={session.startedAt}>{new Date(session.startedAt).toLocaleString("en-CA", { year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" })}</time></p>
                      <p>{session.location.status === "captured" ? "Optional location saved in this tab only." : "No coordinates saved for this practice start."} Device time and location are not verified attendance.</p>
                      <button className="text-button" onClick={() => setModal("reset")}>Reset practice clock</button>
                    </div>
                  ) : (
                    <button className="primary-button" onClick={() => setModal("clock")}>
                      Try practice Clock In<ClockIcon size={20} weight="duotone" />
                    </button>
                  )}
                  <div className="section-heading section-gap">
                    <h2>Your clean, step by step</h2>
                  </div>
                  <div className="section-tiles">
                    {sections.map((s) => {
                      const Icon = s.icon;
                      return (
                        <button
                          className={`section-tile ${s.path === "before-you-leave" ? "wide-tile" : ""}`}
                          key={s.path}
                          onClick={() => navigate(`/clean/job/${s.path}`)}
                        >
                          <span className="tile-icon">
                            <Icon size={34} weight="duotone" />
                          </span>
                          <span>
                            <strong>{s.title}</strong>
                            <small>{s.subtitle}</small>
                          </span>
                          <CaretRightIcon size={17} />
                        </button>
                      );
                    })}
                  </div>
                  <PreviewNote>
                    Rooms support local practice checklists and notes. Other
                    sections are sample layouts. Uploads and submissions are not enabled.
                  </PreviewNote>
                  <button
                    className="secondary-button"
                    onClick={() => navigate("/clean/")}
                  >
                    Return to Today
                    <ArrowRightIcon size={18} />
                  </button>
                </>
              ) : section.path === "rooms" ? (
                <PracticeRooms jobId={job.id} roomId={roomId} active={session !== null}
                  result={roomResult} navigate={navigate} onDirtyChange={updateUnsavedRoom}
                  onRegisterDiscard={registerDiscard} onRestore={restorePracticeRoom}
                  onSave={(id, input, done) => {
                    const result = practiceRooms.save(job.id, id, input, done);
                    if (result.ok) setRoomResult(result);
                    return result;
                  }}
                  onReset={() => {
                    const result = practiceRooms.reset(job.id);
                    if (result.ok) setRoomResult(result);
                    return result;
                  }}
                  onReload={() => {
                    const result = practiceRooms.read(job.id);
                    if (result.ok) setRoomResult(result);
                    return result;
                  }} />
              ) : (
                <SectionPreview section={section} />
              )}
            </>
          )}

          {path === "/clean/jobs" && (
            <>
              <PageHeading
                eyebrow="A LITTLE PLANNING, A SMOOTHER DAY"
                title="Your jobs"
              >
                Know where you’re headed next.
              </PageHeading>
              <div className="segmented" aria-label="Job view">
                <button
                  className={jobFilter === "upcoming" ? "active" : ""}
                  onClick={() => setJobFilter("upcoming")}
                >
                  Upcoming
                </button>
                <button
                  className={jobFilter === "completed" ? "active" : ""}
                  onClick={() => setJobFilter("completed")}
                >
                  Completed
                </button>
              </div>
              {jobFilter === "upcoming" ? (
                <div className="jobs-list">
                  {practiceService.getAllJobs().map((j) => (
                    <article className="job-list-card" key={j.id}>
                      <img src={j.image} alt={j.imageAlt} />
                      <div>
                        <div className="job-list-top">
                          <span className="eyebrow">
                            {j.day} · {j.scheduled}
                          </span>
                          <span className="sample-pill">{j.assignment}</span>
                        </div>
                        <h2>{j.name}</h2>
                        <p className="address">
                          <MapPinIcon size={15} />
                          {j.address}
                        </p>
                        <TimeDetails job={j} />
                        <button
                          className="text-button"
                          onClick={() => setModal(j)}
                        >
                          View practice job
                          <ArrowRightIcon size={17} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty-card">
                  <CheckCircleIcon size={48} weight="duotone" />
                  <h2>A clean slate.</h2>
                  <p>
                    There are no completed practice jobs.
                    <br />
                    Real job history will come from RoyalSTR.
                  </p>
                </div>
              )}
              <PreviewNote>
                These are fictional assignments. Accept and Decline are not
                enabled.
              </PreviewNote>
            </>
          )}

          {path === "/clean/earnings" && (
            <>
              <PageHeading
                eyebrow="YOUR WORK, CLEARLY RECORDED"
                title="Your earnings"
              >
                A simple view of what’s coming.
              </PageHeading>
              <div className="earnings-hero">
                <span className="wallet-circle">
                  <WalletIcon size={32} weight="duotone" />
                </span>
                <p>Upcoming estimated earnings</p>
                <h2>
                  $240<span>.00</span>
                  <small>CAD</small>
                </h2>
                <span className="sample-pill">
                  Illustrative estimate · not approved or paid
                </span>
              </div>
              <section className="earnings-list">
                <h2>Upcoming practice cleans</h2>
                <div>
                  <span>
                    The Willow Loft<small>Today · Cleaning</small>
                  </span>
                  <strong>
                    $120.00<small>Estimated</small>
                  </strong>
                </div>
                <div>
                  <span>
                    Cedar House<small>Tomorrow · Cleaning</small>
                  </span>
                  <strong>
                    $120.00<small>Estimated</small>
                  </strong>
                </div>
              </section>
              <div className="payment-states">
                {[
                  "Awaiting approval",
                  "Approved payments",
                  "Paid history",
                  "Supply reimbursements",
                ].map((label) => (
                  <div key={label}>
                    <span>{label}</span>
                    <span>No practice records</span>
                  </div>
                ))}
              </div>
              <PreviewNote>
                Sample amounts only. No payment records are connected and no
                payment processing is available.
              </PreviewNote>
            </>
          )}

          {path === "/clean/profile" && (
            <>
              <PageHeading eyebrow="YOUR LITTLE CORNER" title="Your profile" />
              <div className="profile-card">
                <span className="avatar large-avatar">MB</span>
                <h2>Maya Bennett</h2>
                <p>Fictional practice cleaner</p>
                <span className="sample-pill">
                  <ShieldCheckIcon size={16} weight="duotone" />
                  Isolated Practice Mode
                </span>
              </div>
              <div className="profile-settings">
                <button onClick={() => setModal("about")}>
                  <InfoIcon size={23} weight="duotone" />
                  <span>
                    About this preview
                    <small>What’s real, and what’s a design</small>
                  </span>
                  <CaretRightIcon size={18} />
                </button>
                <div>
                  <ShieldCheckIcon size={23} weight="duotone" />
                  <span>
                    Your privacy
                    <small>
                      Optional practice location stays in this tab only
                    </small>
                  </span>
                </div>
                <div>
                  <DoorOpenIcon size={23} weight="duotone" />
                  <span>
                    Production access
                    <small>
                      Not connected · no login required in Practice Mode
                    </small>
                  </span>
                </div>
              </div>
              {(session || !clockResult.ok) && (
                <button className="secondary-button" onClick={() => setModal("reset")}>Reset practice clock</button>
              )}
              <p className="profile-footer">
                royalclean · Local Practice Mode
                <br />
                Made for a simpler cleaning day.
              </p>
            </>
          )}

          {!isToday &&
            !isJob &&
            !["/clean/jobs", "/clean/earnings", "/clean/profile"].includes(
              path,
            ) && (
              <>
                <PageHeading eyebrow="ROYALCLEAN" title="Let’s head back." />
                <button
                  className="primary-button"
                  onClick={() => navigate("/clean/")}
                >
                  Return to Today
                  <ArrowRightIcon size={20} />
                </button>
              </>
            )}
        </main>
        <nav className="bottom-nav" aria-label="Mobile primary navigation">
          {tabs.map((t) => nav(t))}
        </nav>
      </div>
      <dialog
        ref={dialogRef}
        className="preview-dialog"
        onCancel={() => setModal(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setModal(null);
        }}
        aria-labelledby="dialog-title"
      >
        <div className="dialog-content">
          <button
            className="dialog-close circle-button"
            aria-label="Close dialog"
            onClick={() => setModal(null)}
          >
            <XIcon size={20} />
          </button>
          {modal === "clock" ? (
            <PracticeClockDialog propertyName={job.name} onStart={startPractice} onCancel={() => setModal(null)} />
          ) : modal === "reset" ? (
            <>
              <span className="dialog-symbol">
                <ClockIcon size={36} weight="duotone" />
              </span>
              <p className="eyebrow">LOCAL PRACTICE ONLY</p>
              <h2 id="dialog-title">Reset the practice clock?</h2>
              <p>
                This clears only this tab’s practice start and optional location.
                It is not Clock Out and does not finish or submit a cleaning job.
                Saved room checklists and notes are kept separately and will not
                be cleared. No RoyalSTR records will change.
              </p>
              <button className="primary-button" onClick={resetPractice}>Clear this practice clock</button>
              <button className="text-button dialog-return" onClick={() => setModal(null)}>Keep my practice clock</button>
            </>
          ) : modal === "about" ? (
            <>
              <span className="dialog-symbol">
                <SparkleIcon size={36} weight="duotone" />
              </span>
              <p className="eyebrow">WELCOME TO PRACTICE MODE</p>
              <h2 id="dialog-title">Make yourself at home.</h2>
              <p>
                This is RoyalClean Practice Mode. Maya, the properties,
                addresses, schedules and amounts are fictional. Photography is
                illustrative.
              </p>
              <p>
                No RoyalSTR records, accounts or backend services are connected.
                The practice clock saves device time and, only if requested,
                location in this browser tab. It survives refresh, but closing
                the tab can discard it. Room checklists and typed notes also save
                only in this tab. No notification is sent. Media, durable offline
                saves and job submissions are not enabled.
              </p>
              <button className="primary-button" onClick={() => setModal(null)}>
                Got it
                <CheckCircleIcon size={20} />
              </button>
            </>
          ) : (
            modal && (
              <>
                <img
                  className="dialog-photo"
                  src={modal.image}
                  alt={modal.imageAlt}
                />
                <p className="eyebrow">FICTIONAL PRACTICE JOB</p>
                <h2 id="dialog-title">{modal.name}</h2>
                <p className="address">
                  <MapPinIcon size={16} />
                  {modal.address}
                </p>
                <div className="scheduled-row">
                  <span>{modal.day} · Scheduled clean</span>
                  <strong>{modal.scheduled}</strong>
                </div>
                <TimeDetails job={modal} />
                <p className="dialog-small">
                  {modal.assignment}. Illustrative photo, not an actual assigned
                  property. Assignment changes are not enabled.
                </p>
                <button
                  className="primary-button"
                  onClick={() => setModal(null)}
                >
                  Back to my day
                  <ArrowRightIcon size={18} />
                </button>
              </>
            )
          )}
        </div>
      </dialog>
    </div>
  );
}

function SectionPreview({ section }: { section: (typeof sections)[number] }) {
  const Icon = section.icon;
  return (
    <section className="section-preview">
      <div className="section-preview-heading">
        <span className="tile-icon">
          <Icon size={34} weight="duotone" />
        </span>
        <div>
          <p className="eyebrow">SECTION DESIGN</p>
          <h2>{section.title}</h2>
        </div>
      </div>
      {section.path === "rooms" ? (
        <>
          <p className="section-description">
            One room at a time. Sample tiles show the intended layout.
          </p>
          <div className="room-tiles">
            {[
              "Entry",
              "Kitchen",
              "Living Room",
              "Primary Bedroom",
              "Bedroom 2",
              "Bathroom",
              "Laundry",
              "Balcony",
            ].map((room, i) => (
              <div
                className={`room-tile ${i < 3 ? "sample-done" : ""}`}
                key={room}
              >
                <HouseIcon size={25} weight="duotone" />
                <strong>{room}</strong>
                <span>
                  {i < 3 ? "Done" : i === 3 ? "In Progress" : "Not Started"}
                </span>
                {i < 3 && <CheckCircleIcon size={17} weight="fill" />}
              </div>
            ))}
          </div>
          <PreviewNote>
            Statuses are illustrative. Room checklists, notes and evidence
            capture are not enabled yet.
          </PreviewNote>
        </>
      ) : (
        <>
          <p className="section-description">
            {section.subtitle}. This section is reserved for the approved
            interactive workflow milestone.
          </p>
          <div className="section-fields">
            {(
              {
                inventory: [
                  "Property specific supply items",
                  "Expected and actual quantities",
                  "Low stock flags",
                ],
                issues: [
                  "Room, category and urgency",
                  "Photo and short note",
                  "No assumptions about fault",
                ],
                purchases: [
                  "Item, quantity and amount",
                  "Receipt photograph",
                  "Updated inventory count",
                ],
                "before-you-leave": [
                  "Only relevant property checks",
                  "Outstanding required evidence",
                  "Clear final review",
                ],
              }[section.path] || []
            ).map((item) => (
              <div key={item}>
                <CheckCircleIcon size={19} weight="duotone" />
                <span>{item}</span>
              </div>
            ))}
          </div>
          <PreviewNote>
            No information can be entered or submitted here yet. This is
            navigation and layout only.
          </PreviewNote>
        </>
      )}
    </section>
  );
}
