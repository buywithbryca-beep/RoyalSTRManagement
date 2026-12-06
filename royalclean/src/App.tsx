import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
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
  ShieldCheckIcon,
  ScanIcon,
  UserCircleIcon,
  WalletIcon,
  XIcon,
} from "@phosphor-icons/react";
import { practiceService } from "./services/practice";
import type { PracticeJob } from "./services/practice";
import { PracticeClockDialog } from "./components/PracticeClockDialog";
import { CleanerCheckIn } from "./components/CleanerCheckIn";
import {
  createPracticeClock,
  elapsedSeconds,
  formatElapsed,
} from "./services/practiceClock";
import type { PracticeLocation } from "./services/practiceClock";
import { PracticeRooms } from "./components/PracticeRooms";
import { RoomIcon } from "./components/RoomIcon";
import { CleaningApplications, CLEANING_SECTIONS } from "./components/CleaningApplications";
import { createPracticeRooms } from "./services/practiceRooms";
import type { PracticeRoomState } from "./services/practiceRooms";
import { getPracticeRooms } from "./services/practiceRoomConfig";
import { practicePersistence } from "./services/practicePersistence";
import { createPracticeTurnover } from "./services/practiceTurnover";
import type {
  PracticeTurnoverState,
  TurnoverResult,
} from "./services/practiceTurnover";
import {
  PracticeWorkflow,
  confirmedEvidence,
  outstandingTasks,
} from "./components/PracticeWorkflow";
import { PracticeManagement } from "./components/PracticeManagement";
import { InstallHelp } from "./components/InstallHelp";
import { BrandWordmark } from "./components/BrandWordmark";
import { ProfileNavigation } from "./components/ProfileNavigation";
import {
  getPracticeMediaStatus,
  hasPendingMedia,
  listPracticeMedia,
  PRACTICE_MEDIA_EVENT,
  setPracticeMediaAccessGuard,
} from "./services/practiceMedia";
import type { MediaRecord } from "./services/practiceMedia";
import type { PracticePhotoMetadata } from "./services/practiceTurnover";
import { registerPwa, applyPwaUpdate, PWA_UPDATE_EVENT } from "./pwa";
import { ManagerWorkspace } from "./manager/ManagerWorkspace";
import { ManagerCleanDetail } from "./manager/ManagerCleanDetail";
import { createManagerPracticeAdapter } from "./manager/practiceAdapter";
import { hasOpsAccountEntryIntent } from "./auth/routeIntent";

const OpsManagerPortal = lazy(() => import("./manager/OpsManagerPortal"));
const OpsCleanerPortal = lazy(() => import("./cleaner/OpsCleanerPortal"));
const OpsAccountRoute = lazy(() => import("./auth/OpsAccountRoute"));
const OpenTestingAccess = lazy(() => import("./auth/OpenTestingAccess"));
const InternalTestingPortal = lazy(() => import("./internal/InternalTestingPortal"));
const AnalyzerPreview = lazy(() => import("./analyzer/AnalyzerPreview"));
const SandboxAnalyzerPreview = lazy(() => import("./analyzer/SandboxAnalyzerPreview"));

// Practice services never initialize the separately entered live OPS client.
// Privacy restrictions remain visible failures of the local service.
const practiceClock = createPracticeClock(practicePersistence, {
  allowedJobIds: [practiceService.getTodayJob().id],
});
const practiceRooms = createPracticeRooms(practicePersistence);
const practiceTurnover = createPracticeTurnover(practicePersistence);
const managerAdapter = createManagerPracticeAdapter();

const tabs = [
  { label: "Today", path: "/clean/practice", icon: HouseIcon },
  { label: "Jobs", path: "/clean/jobs", icon: CalendarBlankIcon },
  { label: "Earnings", path: "/clean/earnings", icon: WalletIcon },
  { label: "Profile", path: "/clean/profile", icon: UserCircleIcon },
];
const productionTabs = [
  { label: "Cleaner", path: "/clean/worker", icon: HouseIcon },
  { label: "Manager", path: "/clean/ops", icon: ClipboardTextIcon },
  { label: "Profile", path: "/clean/profile", icon: UserCircleIcon },
];
const sections = CLEANING_SECTIONS;

function useRoute(
  blockNavigation: boolean,
  blocked: { current: boolean },
  discard: { current: (() => boolean) | null },
  busy: { current: boolean },
  managerGuard: { current: (() => boolean) | null },
  onAcceptedNavigation: () => void,
) {
  const [path, setPath] = useState(
    window.location.pathname.replace(/\/$/, "") || "/clean",
  );
  const currentPath = useRef(path);
  const canLeave = () => {
    if (managerGuard.current && !managerGuard.current()) return false;
    if (busy.current) {
      window.alert(
        "Your current change is being verified. Keep this view open until it finishes.",
      );
      return false;
    }
    if (hasPendingMedia()) {
      window.alert(
        "A photo or caption change is not saved yet. Retry or explicitly discard it in this view before leaving.",
      );
      return false;
    }
    if (!blocked.current) return true;
    if (!discard.current) {
      window.alert(
        "Some local edits could not be saved. Use Retry local save before leaving. Your edit is still visible.",
      );
      return false;
    }
    return (
      window.confirm(
        "Some practice room edits could not be saved. Restore the last confirmed room state and discard these edits before leaving?",
      ) && discard.current()
    );
  };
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
      onAcceptedNavigation();
      currentPath.current = next;
      setPath(next);
    };
    window.addEventListener("popstate", listener);
    window.addEventListener("hashchange", listener);
    return () => {
      window.removeEventListener("popstate", listener);
      window.removeEventListener("hashchange", listener);
    };
  }, []);
  const navigate = useCallback((next: string) => {
    if (!canLeave()) return;
    window.history.pushState(null, "", next);
    onAcceptedNavigation();
    currentPath.current = next.replace(/\/$/, "");
    setPath(currentPath.current);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [blocked, discard, busy, managerGuard, onAcceptedNavigation]);
  return { path, navigate };
}

function Mark({ small = false }: { small?: boolean }) {
  return (
    <div className={`brand ${small ? "brand-small" : ""}`}>
      <img
        src="/clean/assets/royalclean-app-icon.webp"
        width="40"
        height="40"
        alt=""
      />
      <BrandWordmark />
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
  const [turnoverResult, setTurnoverResult] = useState(() =>
    practiceTurnover.read(job.id),
  );
  const turnover = turnoverResult.ok ? turnoverResult.value : null;
  const [workflowError, setWorkflowError] = useState("");
  const [recovering, setRecovering] = useState(false);
  const retryWorkflow = useRef<
    (() => TurnoverResult<PracticeTurnoverState>) | null
  >(null);
  const [mediaRecords, setMediaRecords] = useState<MediaRecord[]>([]);
  const [mediaError, setMediaError] = useState("");
  const [mediaDirty, setMediaDirty] = useState(false);
  const recoveryRef = useRef(recovering);
  recoveryRef.current = recovering;
  const operationBusy = useRef(false);
  const [busy, setBusy] = useState(false);
  const updateBusy = useCallback((value: boolean) => {
    operationBusy.current = value;
    setBusy(value);
  }, []);
  const [online, setOnline] = useState(navigator.onLine);
  const [manager, setManager] = useState(false);
  const managerRef = useRef(manager);
  managerRef.current = manager;
  const [pwaMessage, setPwaMessage] = useState("");
  const [pwaUpdate, setPwaUpdate] = useState(false);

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
  const managerNavigationGuard = useRef<(() => boolean) | null>(null);
  const registerManagerNavigationGuard = useCallback((guard: (() => boolean) | null) => {
    managerNavigationGuard.current = guard;
  }, []);
  // Retain entry intent after credential cleanup. Only accepted navigation may
  // clear it; a vetoed Back event must keep this controller and its drafts mounted.
  const [accountEntry, setAccountEntry] = useState(() => hasOpsAccountEntryIntent(window.location));
  const acceptAccountRoute = useCallback(() => setAccountEntry(hasOpsAccountEntryIntent(window.location)), []);
  const { path, navigate } = useRoute(
    unsavedRoom || mediaDirty || busy,
    navigationBlocked,
    discardBeforeNavigate,
    operationBusy,
    managerNavigationGuard,
    acceptAccountRoute,
  );
  const requirePasswordChange = useCallback(() => navigate("/reset-password"), [navigate]);
  const [roomResult, setRoomResult] = useState(() =>
    practiceRooms.read(job.id),
  );
  const restorePracticeRoom = useCallback(
    (previous: PracticeRoomState) => {
      const result = practiceRooms.restore(job.id, previous);
      if (result.ok) setRoomResult(result);
      return result;
    },
    [job.id],
  );
  const [now, setNow] = useState(() => new Date());
  const [clockResult, setClockResult] = useState(() => practiceClock.read());
  const session = clockResult.ok ? clockResult.value : null;
  const finished = turnover?.finished ?? null;
  const editable = session !== null && !finished;
  const [modal, setModal] = useState<
    "about" | "clock" | "reset" | PracticeJob | null
  >(null);
  const [jobFilter, setJobFilter] = useState<"upcoming" | "completed">(
    "upcoming",
  );
  const dialogRef = useRef<HTMLDialogElement>(null);
  const upcoming = practiceService.getUpcomingJobs();
  const isJob =
    path.startsWith("/clean/job") && !path.startsWith("/clean/jobs");
  const activeTab =
    isJob || path === "/clean/practice"
      ? "Today"
      : tabs.find((t) => t.path === path)?.label || "Today";
  const section =
    sections.find(
      (s) =>
        path === `/clean/job/${s.path}` ||
        (s.path === "rooms" && path.startsWith("/clean/job/rooms/")),
    ) ||
    (path === "/clean/job/summary"
      ? {
          title: "Cleaning summary",
          path: "summary",
          subtitle: "Your finished clean",
          icon: ClipboardTextIcon,
        }
      : undefined);
  const roomId = path.startsWith("/clean/job/rooms/")
    ? path.slice("/clean/job/rooms/".length)
    : null;
  const roomConfig = getPracticeRooms(job.id);
  const completedRooms = roomResult.ok
    ? roomConfig.filter(
        (room) => roomResult.value.rooms[room.id].status === "done",
      ).length
    : null;
  const isToday = path === "/clean/practice";
  const isProfile = path === "/clean/profile";
  const isPracticeWorkspace = isToday || isJob || ["/clean/jobs", "/clean/earnings", "/clean/management"].includes(path) || path === "/clean/manager" || path.startsWith("/clean/manager/");
  const navigationTabs = isProfile ? productionTabs : tabs;
  const evidence: PracticePhotoMetadata[] = mediaRecords
    .filter((item) =>
      ["room", "inventory", "issue", "purchase"].includes(item.scope),
    )
    .map((item) => ({
      id: item.id,
      scope: item.scope as PracticePhotoMetadata["scope"],
      key: item.key,
    }));
  const nextTasks =
    turnover && !finished
      ? outstandingTasks(
          job.id,
          turnover,
          roomResult.ok ? roomResult.value : null,
          evidence,
          session,
        )
      : [];
  const hero = mediaRecords.find((item) => item.scope === "hero");
  const [heroUrl, setHeroUrl] = useState("");
  useEffect(() => {
    if (!hero) {
      setHeroUrl("");
      return;
    }
    const url = URL.createObjectURL(hero.blob);
    setHeroUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [hero?.blob]);
  const onWorkflowResult = useCallback(
    (
      result: TurnoverResult<PracticeTurnoverState>,
      retry?: () => TurnoverResult<PracticeTurnoverState>,
    ) => {
      if (result.ok) {
        setTurnoverResult(result);
        setWorkflowError("");
        setRecovering(false);
        retryWorkflow.current = null;
        updateUnsavedRoom(false);
        return true;
      }
      setWorkflowError(result.error);
      if (
        [
          "storage_read",
          "storage_write",
          "storage_verify",
          "recovery_required",
          "recovery_conflict",
        ].includes(result.code)
      ) {
        setRecovering(true);
        retryWorkflow.current = result.recovery
          ? () => practiceTurnover.retryPendingWrite(job.id)
          : (retry ?? (() => practiceTurnover.retryPendingWrite(job.id)));
        updateUnsavedRoom(true);
      }
      return false;
    },
    [updateUnsavedRoom, job.id],
  );
  useEffect(() => {
    setPracticeMediaAccessGuard({
      isJobLocked: (id) => {
        const saved = practiceTurnover.read(id);
        const clock = practiceClock.read();
        return (
          !saved.ok ||
          !!saved.value.finished ||
          (!managerRef.current && (!clock.ok || !clock.value))
        );
      },
      isPracticeManager: () => managerRef.current,
    });
    const reloadMedia = () => {
      // Live entry never reconciles or writes the separate legacy local clean.
      if (!isPracticeWorkspace) return;
      setMediaDirty(hasPendingMedia());
      if (getPracticeMediaStatus(job.id).pending) return;
      void listPracticeMedia(job.id)
        .then((records) => {
          setMediaRecords(records);
          setMediaError("");
          if (!recoveryRef.current && !hasPendingMedia()) {
            const current = practiceTurnover.read(job.id);
            if (current.ok && !current.value.finished) {
              const evidence = records
                .filter((item) =>
                  ["room", "inventory", "issue", "purchase"].includes(
                    item.scope,
                  ),
                )
                .map((item) => ({
                  id: item.id,
                  scope: item.scope as PracticePhotoMetadata["scope"],
                  key: item.key,
                }));
              onWorkflowResult(
                practiceTurnover.reconcileMedia(job.id, evidence),
                () => practiceTurnover.reconcileMedia(job.id, evidence),
              );
            }
          }
        })
        .catch((e) =>
          setMediaError(
            e instanceof Error ? e.message : "Device photos could not be read.",
          ),
        );
    };
    reloadMedia();
    window.addEventListener(PRACTICE_MEDIA_EVENT, reloadMedia);
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    const update = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      setPwaUpdate(!!detail.available);
      setPwaMessage(detail.error || "");
    };
    window.addEventListener(PWA_UPDATE_EVENT, update);
    // Development source is not a production offline shell. Register only from builds.
    if (import.meta.env.PROD)
      void registerPwa({
        hasUnsavedChanges: () =>
          navigationBlocked.current || operationBusy.current || !!(managerNavigationGuard.current && ((managerNavigationGuard.current as (() => boolean) & { hasUnsavedChanges?: () => boolean }).hasUnsavedChanges?.() ?? true)),
      });
    return () => {
      window.removeEventListener(PRACTICE_MEDIA_EVENT, reloadMedia);
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
      window.removeEventListener(PWA_UPDATE_EVENT, update);
    };
  }, [job.id, isPracticeWorkspace]);
  useEffect(() => {
    if (path === "/clean/management" || path.startsWith("/clean/manager")) setManager(true);
    if (!navigationBlocked.current)
      setTurnoverResult(practiceTurnover.read(job.id));
    setClockResult(practiceClock.read());
  }, [path, job.id]);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("royalclean:practice-change"));
  }, [turnoverResult, clockResult, roomResult]);
  useEffect(() => {
    const update = () => {
      if (navigationBlocked.current) return;
      setTurnoverResult(practiceTurnover.read(job.id));
      setClockResult(practiceClock.read());
      setRoomResult(practiceRooms.read(job.id));
    };
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, [job.id]);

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
    if (
      finished &&
      path === "/clean/job/before-you-leave" &&
      !busy &&
      !navigationBlocked.current
    )
      navigate("/clean/job/summary");
  }, [finished, path, busy]);
  useEffect(() => {
    document.title = `TenOuttaTen Clean · ${section?.title || (isJob ? "Your clean" : activeTab)}`;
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
        <Icon size={desktop ? 23 : 25} weight="duotone" />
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
    if (location.status !== "captured")
      return "Enable location and capture your arrival before starting the practice clock.";
    const current = practiceTurnover.read(job.id);
    if (!current.ok) return current.error;
    if (current.value.finished)
      return "This practice clean is already finished. View its summary.";
    const result = practiceClock.start(job.id, location);
    if (!result.ok) return result.error;
    setClockResult(result);
    setNow(new Date());
    setModal(null);
    navigate("/clean/practice");
    return null;
  };
  const resetPractice = () => {
    if (finished) {
      setWorkflowError(
        "A finished practice clock is preserved with its summary. It cannot be reset.",
      );
      setModal(null);
      return;
    }
    const result = practiceClock.reset();
    setClockResult(result);
    setModal(null);
  };
  const elapsed = finished
    ? formatElapsed(finished.durationSeconds)
    : session
      ? formatElapsed(elapsedSeconds(session, now.getTime()))
      : "00:00:00";

  if (accountEntry || path === "/reset-password") {
    const leaveAccountEntry = (next: string) => {
      // The account controller permits completion/cancellation only after its
      // operation settles and checks its own unsaved-work guard.
      registerManagerNavigationGuard(null);
      setAccountEntry(false);
      navigate(next);
    };
    return <Suspense fallback={<main className="app-shell"><p role="status">Opening secure account access…</p></main>}>
      <OpsAccountRoute onComplete={leaveAccountEntry} onCancel={() => leaveAccountEntry("/")}
        registerNavigationGuard={registerManagerNavigationGuard} />
    </Suspense>;
  }

  if (path === "/clean/analyzer-preview") {
    return <Suspense fallback={<main className="app-shell"><p role="status">Opening local Analyzer demo…</p></main>}>
      <SandboxAnalyzerPreview onReturn={() => navigate("/clean/job")} registerNavigationGuard={registerManagerNavigationGuard} />
    </Suspense>;
  }

  if (path === "/clean/analyzer-practice") {
    return <Suspense fallback={<main className="app-shell"><p role="status">Opening local Analyzer practice…</p></main>}>
      <AnalyzerPreview onReturn={() => navigate("/clean/job")} registerNavigationGuard={registerManagerNavigationGuard} />
    </Suspense>;
  }

  if (path === "/" || path === "/clean" || path === "/clean/profile") {
    return <main className="app-shell"><header className="topbar"><Mark /></header><section className="profile-section"><PageHeading eyebrow="TENOUTTATEN CLEAN" title="Choose your workspace">Live cleaning operations.</PageHeading><ProfileNavigation navigate={navigate} openPracticeManagement={() => navigate("/clean/ops")} /></section></main>;
  }

  if (path === "/clean/ops" || path.startsWith("/clean/ops/")) {
    return <Suspense fallback={<main className="app-shell"><p role="status">Opening Manager…</p></main>}>
      <OpenTestingAccess><OpsManagerPortal path={path} navigate={navigate} now={now.getTime()} registerNavigationGuard={registerManagerNavigationGuard} onRequirePasswordChange={requirePasswordChange} /></OpenTestingAccess>
    </Suspense>;
  }

  if (path === "/clean/try") {
    return <>{(pwaUpdate || pwaMessage) && <div className="flow-status" role="status">{pwaMessage || "An app update is ready. Save current test work before reloading."}{pwaUpdate && <button className="text-button" onClick={() => void applyPwaUpdate()}>Update and reload</button>}</div>}<Suspense fallback={<main className="app-shell"><p role="status">Opening Seton Social internal testing…</p></main>}>
      <InternalTestingPortal registerNavigationGuard={registerManagerNavigationGuard} navigate={navigate} />
    </Suspense></>;
  }

  if (path === "/clean/worker") {
    return <>{(pwaUpdate || pwaMessage) && <div className="flow-status" role="status">{pwaMessage || "An app update is ready. Finish current work before choosing to reload."}{pwaUpdate && <button className="text-button" onClick={() => void applyPwaUpdate()}>Update and reload</button>}</div>}<Suspense fallback={<main className="app-shell"><p role="status">Opening Cleaner…</p></main>}>
      <OpenTestingAccess><OpsCleanerPortal onBack={() => navigate("/clean/profile")} navigate={navigate} onRequirePasswordChange={requirePasswordChange} registerNavigationGuard={registerManagerNavigationGuard} /></OpenTestingAccess>
    </Suspense></>;
  }

  if (path === "/clean/manager" || path.startsWith("/clean/manager/")) {
    return <ManagerWorkspace
      path={path}
      navigate={navigate}
      now={now.getTime()}
      adapter={managerAdapter}
      registerNavigationGuard={registerManagerNavigationGuard}
      onExit={() => {
        if (managerNavigationGuard.current && !managerNavigationGuard.current()) return;
        setManager(false);
        navigate("/clean/profile");
      }}
      renderDetail={(selectedJob, snapshot, refresh) => <ManagerCleanDetail
        key={selectedJob.id}
        job={selectedJob}
        snapshot={snapshot}
        adapter={managerAdapter}
        navigate={navigate}
        refresh={refresh}
        registerNavigationGuard={registerManagerNavigationGuard}
      />}
    />;
  }

  return (
    <div className={`app-shell${isToday ? " check-in-shell" : ""}`}>
      <aside className="sidebar">
        <Mark />
        <div className="sidebar-caption">YOUR CLEANER COMPANION</div>
        <nav aria-label="Primary navigation">
          {navigationTabs.map((t) => nav(t, true))}
        </nav>
        <div className="sidebar-bottom">
          <div className="side-message">
            <HouseIcon size={24} weight="duotone" />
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
            <span className="avatar">{isProfile ? <UserCircleIcon size={24} /> : "MB"}</span>
            <span>
              <strong>{isProfile ? "TenOuttaTen Clean" : "Maya Bennett"}</strong>
              <small>{isProfile ? "Production workspaces" : "Practice cleaner"}</small>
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
          {!isProfile && <button className="practice-badge" onClick={() => setModal("about")}>
            <span />
            Practice Mode
            <InfoIcon size={14} />
          </button>}
        </header>
        <main
          id="main-content"
          className={`main-content ${isJob ? "job-content" : ""}`}
        >
          {!online && !isProfile && (
            <p className="offline-status" role="status">
              You are offline. Practice work saves on this device. Nothing is
              sent to RoyalSTR.
            </p>
          )}
          {(pwaUpdate || pwaMessage) && (
            <div className="flow-status" role="status">
              {pwaMessage ||
                "An app update is ready. Your current clean stays open until you choose to reload."}
              {pwaUpdate && (
                <button
                  className="text-button"
                  onClick={() => void applyPwaUpdate()}
                >
                  Update and reload
                </button>
              )}
            </div>
          )}
          {!isProfile && !turnoverResult.ok && (
            <div className="practice-error" role="alert">
              <p>
                {turnoverResult.error} Existing practice work was not cleared.
              </p>
              <button
                className="secondary-button"
                onClick={() => setTurnoverResult(practiceTurnover.read(job.id))}
              >
                Retry reading cleaning record
              </button>
            </div>
          )}
          {!isProfile && workflowError && (
            <div className="practice-error" role="alert">
              <p>{workflowError} No RoyalSTR action is confirmed.</p>
              {recovering ? (
                <button
                  className="secondary-button"
                  onClick={() =>
                    onWorkflowResult(
                      (
                        retryWorkflow.current ??
                        (() => practiceTurnover.retryPendingWrite(job.id))
                      )(),
                    )
                  }
                >
                  Retry local save
                </button>
              ) : (
                <button
                  className="text-button"
                  onClick={() => setWorkflowError("")}
                >
                  Dismiss notice
                </button>
              )}
            </div>
          )}
          {mediaError && (
            <p className="practice-error" role="alert">
              {mediaError} Photos and completion cannot be verified until device
              storage can be read.
            </p>
          )}
          {!clockResult.ok && (
            <div className="practice-error" role="alert">
              <p>{clockResult.error} No practice clock is confirmed.</p>
              <button className="text-button" onClick={() => setModal("reset")}>
                Reset local practice storage
              </button>
            </div>
          )}
          {isToday && (
            <CleanerCheckIn
              job={job}
              session={session}
              finished={!!finished}
              elapsed={elapsed}
              now={now}
              heroUrl={heroUrl}
              blocked={!clockResult.ok || !turnoverResult.ok || recovering || busy}
              onStart={startPractice}
              onContinue={() => navigate(finished ? "/clean/job/summary" : "/clean/job")}
              onProfile={() => navigate("/clean/profile")}
              onAbout={() => setModal("about")}
              onSignIn={() => navigate("/clean/worker")}
            />
          )}

          {isJob && (
            <>
              <Back
                onClick={() =>
                  navigate(
                    roomId !== null
                      ? "/clean/job/rooms"
                      : section
                        ? "/clean/job"
                        : "/clean/",
                  )
                }
              >
                {roomId !== null
                  ? "Back to rooms"
                  : section
                    ? "Back to your clean"
                    : "Back to today"}
              </Back>
              <div className="job-preview-label">
                <span className="eyebrow">
                  {finished
                    ? "YOUR PRACTICE SUMMARY"
                    : session
                      ? "YOUR PRACTICE CLEAN"
                      : "EXPLORE YOUR CLEAN"}
                </span>
                <span className="sample-pill">
                  {finished
                    ? "Finished locally"
                    : session
                      ? "Local timer running"
                      : "Not started"}
                </span>
              </div>
              <article className="compact-property">
                <img src={heroUrl || job.image} alt={job.imageAlt} />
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
                      <span className="eyebrow">
                        {finished
                          ? "TOTAL PRACTICE TIME"
                          : session
                            ? "PRACTICE ELAPSED TIME"
                            : "NO PRACTICE CLOCK RUNNING"}
                      </span>
                      <strong data-testid="job-elapsed">{elapsed}</strong>
                    </div>
                    <div className="progress-block">
                      <div>
                        <span>Practice room progress</span>
                        <strong>
                          {completedRooms === null
                            ? "Unavailable"
                            : `${completedRooms} of ${roomConfig.length}`}
                        </strong>
                      </div>
                      <div
                        className="progress-track"
                        role="img"
                        aria-label={
                          completedRooms === null
                            ? "Practice room progress unavailable"
                            : `${completedRooms} of ${roomConfig.length} practice rooms marked Done`
                        }
                      >
                        <span
                          style={{
                            width: `${completedRooms === null || !roomConfig.length ? 0 : (completedRooms / roomConfig.length) * 100}%`,
                          }}
                        />
                      </div>
                      <p>
                        Saved on this device. Clock In does not complete rooms.
                      </p>
                    </div>
                  </div>
                  {session ? (
                    <div className="practice-session-summary" role="status">
                      <p>
                        <strong>
                          {finished
                            ? "Practice clean finished locally."
                            : "Practice clock running."}
                        </strong>{" "}
                        Start saved on this device. No notification was sent.
                      </p>
                      <p>
                        Device start time:{" "}
                        <time dateTime={session.startedAt}>
                          {new Date(session.startedAt).toLocaleString("en-CA", {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </time>
                      </p>
                      <p>
                        {session.location.status === "captured"
                          ? "Optional location saved on this device."
                          : "No coordinates saved for this practice start."}{" "}
                        Device time and location are not verified attendance.
                      </p>
                      {!finished && (
                        <button
                          className="text-button"
                          onClick={() => setModal("reset")}
                        >
                          Reset practice clock
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      className="primary-button"
                      onClick={() => setModal("clock")}
                    >
                      Try practice Clock In
                      <ClockIcon size={20} weight="duotone" />
                    </button>
                  )}
                  <div className="flow-next">
                    <h2>
                      {finished
                        ? "Your practice clean is finished"
                        : "What to do next"}
                    </h2>
                    <p>
                      {finished
                        ? "Review your saved device summary. Real management approval is not connected."
                        : nextTasks[0]?.label ||
                          "Complete the short Before You Leave checklist, then clock out."}
                    </p>
                    <button
                      className="primary-button"
                      onClick={() =>
                        navigate(
                          finished
                            ? "/clean/job/summary"
                            : nextTasks[0]?.path ||
                                "/clean/job/before-you-leave",
                        )
                      }
                    >
                      {finished
                        ? "View cleaning summary"
                        : "Continue next step"}
                      <ArrowRightIcon size={20} />
                    </button>
                  </div>
                  <div className="section-heading section-gap">
                    <h2>Your clean, step by step</h2>
                  </div>
                  <CleaningApplications navigate={navigate} />
                  <button
                    className="secondary-button"
                    onClick={() => navigate("/clean/analyzer-preview")}
                  >
                    Try Analyzer sandbox
                    <ScanIcon size={20} weight="duotone" />
                  </button>
                  <PreviewNote>
                    Your checklist, photos, counts, reports and receipts save on
                    this device. Practice Mode never uploads or submits to
                    RoyalSTR.
                  </PreviewNote>
                  <button
                    className="secondary-button"
                    onClick={() => navigate("/clean/practice")}
                  >
                    Return to Today
                    <ArrowRightIcon size={18} />
                  </button>
                </>
              ) : section.path === "rooms" ? (
                <PracticeRooms
                  jobId={job.id}
                  roomId={roomId}
                  active={editable}
                  result={roomResult}
                  navigate={navigate}
                  onDirtyChange={updateUnsavedRoom}
                  onRegisterDiscard={registerDiscard}
                  onRestore={restorePracticeRoom}
                  onSave={async (id, input, done) => {
                    if (done) updateBusy(true);
                    try {
                      const current = practiceTurnover.read(job.id);
                      const running = practiceClock.read();
                      if (
                        !current.ok ||
                        current.value.finished ||
                        !running.ok ||
                        !running.value
                      )
                        return {
                          ok: false as const,
                          error:
                            "This practice clean is not active. Finished evidence is locked.",
                        };
                      if (done) {
                        if (hasPendingMedia())
                          return {
                            ok: false as const,
                            error:
                              "Retry or discard pending photo changes before Done.",
                          };
                        try {
                          const photos = await confirmedEvidence(job.id);
                          if (
                            !photos.some(
                              (photo) =>
                                photo.scope === "room" && photo.key === id,
                            )
                          )
                            return {
                              ok: false as const,
                              error:
                                "Save at least one actual cleaning photo for this room before Done.",
                              validation: true,
                            };
                        } catch {
                          return {
                            ok: false as const,
                            error:
                              "Device photos could not be verified. Retry photo storage before Done.",
                          };
                        }
                      }
                      const latest = practiceTurnover.read(job.id);
                      const latestClock = practiceClock.read();
                      if (
                        !latest.ok ||
                        latest.value.finished ||
                        !latestClock.ok ||
                        !latestClock.value
                      )
                        return {
                          ok: false as const,
                          error:
                            "This practice clean changed while evidence was checked. Reopen its summary or clock before editing.",
                          validation: true,
                        };
                      const result = practiceRooms.save(
                        job.id,
                        id,
                        input,
                        done,
                      );
                      if (result.ok) setRoomResult(result);
                      return result;
                    } finally {
                      if (done) updateBusy(false);
                    }
                  }}
                  onReset={() => {
                    const current = practiceTurnover.read(job.id);
                    if (!current.ok || current.value.finished)
                      return {
                        ok: false as const,
                        error: "Finished practice rooms are locked.",
                      };
                    const result = practiceRooms.reset(job.id);
                    if (result.ok) setRoomResult(result);
                    return result;
                  }}
                  onReload={() => {
                    const result = practiceRooms.read(job.id);
                    if (result.ok) setRoomResult(result);
                    return result;
                  }}
                />
              ) : turnover ? (
                <PracticeWorkflow
                  key={section.path}
                  jobId={job.id}
                  section={section.path}
                  state={turnover}
                  service={practiceTurnover}
                  active={editable}
                  rooms={roomResult.ok ? roomResult.value : null}
                  clock={session}
                  onResult={onWorkflowResult}
                  navigate={(next) => navigate(next === "/clean/" || next === "/clean" ? "/clean/practice" : next)}
                  manager={manager}
                  recovering={recovering}
                  onBusyChange={updateBusy}
                  readLatest={() => {
                    const clock = practiceClock.read();
                    const rooms = practiceRooms.read(job.id);
                    return {
                      clock: clock.ok ? clock.value : null,
                      rooms: rooms.ok ? rooms.value : null,
                    };
                  }}
                />
              ) : (
                <p className="practice-error">
                  The cleaning record needs recovery before this section can
                  open.
                </p>
              )}
            </>
          )}

          {path === "/clean/management" && (
            <>
              <Back
                onClick={() => {
                  setManager(false);
                  navigate("/clean/profile");
                }}
              >
                Return to cleaner profile
              </Back>
              <PracticeManagement jobId={job.id} locked={!!finished} />
              <button
                className="primary-button"
                onClick={() => navigate("/clean/job/summary")}
              >
                Review practice cleaning
                <ArrowRightIcon size={20} />
              </button>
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
                  {practiceService
                    .getAllJobs()
                    .filter((j) => !finished || j.id !== job.id)
                    .map((j) => (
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
              ) : finished ? (
                <div className="flow-next">
                  <h2>Seton Social</h2>
                  <p>
                    Finished on this device ·{" "}
                    {turnover?.review?.status === "approved"
                      ? "Approved in practice"
                      : turnover?.review?.status === "changes_requested"
                        ? "Corrections requested locally"
                        : "Awaiting practice QC"}
                  </p>
                  <button
                    className="primary-button"
                    onClick={() => navigate("/clean/job/summary")}
                  >
                    View practice summary
                    <ArrowRightIcon size={20} />
                  </button>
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
                    Seton Social<small>Today · Cleaning</small>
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
              <PageHeading eyebrow="TENOUTTATEN CLEAN" title="Your workspaces" />
              <div className="profile-card">
                <span className="avatar large-avatar"><UserCircleIcon size={42} weight="duotone" /></span>
                <h2>Cleaning operations</h2>
                <p>Sign in to your live cleaner or manager workspace</p>
                <span className="sample-pill">
                  <ShieldCheckIcon size={16} weight="duotone" />
                  Existing RoyalSTR OPS accounts
                </span>
              </div>
              <div className="profile-settings">
                <button onClick={() => setModal("about")}>
                  <InfoIcon size={23} weight="duotone" />
                  <span>
                    About legacy Practice
                    <small>Optional fictional work on this device only</small>
                  </span>
                  <CaretRightIcon size={18} />
                </button>
                <div>
                  <ShieldCheckIcon size={23} weight="duotone" />
                  <span>
                    Your privacy
                    <small>
                      Live records require a verified, authorized OPS account
                    </small>
                  </span>
                </div>
                <div>
                  <DoorOpenIcon size={23} weight="duotone" />
                  <span>
                    Production access
                    <small>
                      Cleaners open assigned jobs; active administrators manage operations
                    </small>
                  </span>
                </div>
              </div>
              <ProfileNavigation
                navigate={navigate}
                openPracticeManagement={() => {
                  setManager(true);
                  navigate("/clean/management");
                }}
              />
              {manager && (
                <button
                  className="text-button"
                  onClick={() => {
                    setManager(false);
                    navigate("/clean/practice");
                  }}
                >
                  Return to practice cleaner view
                </button>
              )}
              <InstallHelp />
              {(session || !clockResult.ok) && !finished && (
                <button
                  className="secondary-button"
                  onClick={() => setModal("reset")}
                >
                  Reset practice clock
                </button>
              )}
              <p className="profile-footer">
                TenOuttaTen Clean · Live cleaning operations
                <br />
                Practice is optional and separate from live records.
              </p>
            </>
          )}

          {!isToday &&
            !isJob &&
            ![
              "/clean/jobs",
              "/clean/earnings",
              "/clean/profile",
              "/clean/management",
            ].includes(path) && (
              <>
                <PageHeading eyebrow="TENOUTTATEN CLEAN" title="Let’s head back." />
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
          {navigationTabs.map((t) => nav(t))}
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
            <PracticeClockDialog
              propertyName={job.name}
              onStart={startPractice}
              onCancel={() => setModal(null)}
            />
          ) : modal === "reset" ? (
            <>
              <span className="dialog-symbol">
                <ClockIcon size={36} weight="duotone" />
              </span>
              <p className="eyebrow">LOCAL PRACTICE ONLY</p>
              <h2 id="dialog-title">Reset the practice clock?</h2>
              <p>
                This clears only this device’s practice start and optional
                location. It is not Clock Out and does not finish or submit a
                cleaning job. Saved room checklists and notes are kept
                separately and will not be cleared. No RoyalSTR records will
                change.
              </p>
              <button className="primary-button" onClick={resetPractice}>
                Clear this practice clock
              </button>
              <button
                className="text-button dialog-return"
                onClick={() => setModal(null)}
              >
                Keep my practice clock
              </button>
            </>
          ) : modal === "about" ? (
            <>
              <div className="about-brand"><BrandWordmark /></div>
              <p className="eyebrow">WELCOME TO PRACTICE MODE</p>
              <h2 id="dialog-title">Make yourself at home.</h2>
              <p>
                This is TenOuttaTen Clean Practice Mode. Maya, the properties,
                addresses, schedules and amounts are fictional. Photography is
                illustrative.
              </p>
              <p>
                No RoyalSTR records, accounts or backend services are connected.
                The practice clock, checklists and notes save on this device and
                resume after reopening this same website. Browser data removal,
                private browsing or storage eviction can remove local work. No
                RoyalSTR notification is sent. Use fictional information only.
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
                <RoomIcon roomName={room} size={25} />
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
