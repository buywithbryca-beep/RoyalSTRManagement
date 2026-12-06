import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { FormEvent, MouseEvent, ReactNode } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarBlankIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckCircleIcon,
  ClipboardTextIcon,
  ClockIcon,
  DownloadSimpleIcon,
  HouseIcon,
  InfoIcon,
  PackageIcon,
  PlusIcon,
  PrinterIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  SignOutIcon,
  SpinnerGapIcon,
  SquaresFourIcon,
  UsersIcon,
  WarningCircleIcon,
  ArrowsClockwiseIcon,
} from "@phosphor-icons/react";
import type {
  ManagerAdapter,
  ManagerCleaner,
  ManagerFilters,
  ManagerJob,
  ManagerProperty,
  ManagerResult,
  ManagerSection,
  ManagerSnapshot,
} from "./model";
import {
  filterManagerJobs,
  formatManagerDuration,
  formatManagerMoney,
  formatManagerTime,
  isManagerLate,
  managerDateKey,
  managerLocalInputToIso,
  managerWorkStatus,
  managerStatusMatches,
  managerAttendanceLabel,
  managerReadinessLabel,
} from "./helpers";
import type { MediaRecord } from "../services/practiceMedia";
import { ManagerPropertyImage, ManagerRoomReferences } from "./ManagerPropertyMedia";
import { isOpsReferenceSource, PrivateOpsMedia } from "./PrivateOpsMedia";
import { BrandWordmark } from "../components/BrandWordmark";
import { opsOwnerTestJob, opsSavedPartial, opsWriteCapabilities, opsWriteNotice } from "./opsGateway";
import { NativeManagementControls } from "./NativeManagementControls";
import { NativePropertyConfiguration } from "./NativePropertyConfiguration.tsx";
import { InternalTestReset } from "./InternalTestReset";
import { workActorCsvFields, workActorLabel } from "./workActors";
import "./manager.css";

export interface ManagerWorkspaceProps {
  path: string;
  sourceMode?: "practice" | "ops";
  navigate: (path: string) => void;
  now: number;
  adapter: ManagerAdapter;
  renderDetail: (job: ManagerJob, snapshot: ManagerSnapshot, refresh: () => void) => ReactNode;
  onExit: () => void;
  registerNavigationGuard?: (guard: (() => boolean) | null) => void;
  internalTesting?: boolean;
  stateOnlyNavigation?: boolean;
  active?: boolean;
  refreshVersion?: number;
  renderManagementContent?: (snapshot: ManagerSnapshot, refresh: () => void) => ReactNode;
}

type Navigate = ManagerWorkspaceProps["navigate"];
type RegisterGuard = NonNullable<ManagerWorkspaceProps["registerNavigationGuard"]>;
type Mutate = (
  operation: () => Promise<ManagerResult<ManagerSnapshot>>,
) => Promise<ManagerResult<ManagerSnapshot>>;
const BASE = "/clean/manager";
const OPS_ADMIN = "https://royalstr-ops.netlify.app/admin";
const RouteBaseContext = createContext(BASE);
const StateOnlyNavigationContext = createContext(false);
const SECTIONS = [
  { id: "home", label: "Home", icon: HouseIcon },
  { id: "calendar", label: "Calendar", icon: CalendarBlankIcon },
  { id: "cleaners", label: "Cleaners", icon: UsersIcon },
  { id: "homes", label: "Homes", icon: SquaresFourIcon },
  { id: "quality", label: "Quality control", icon: ShieldCheckIcon },
  { id: "reports", label: "Reports", icon: ClipboardTextIcon },
] as const;
const EMPTY_FILTERS: ManagerFilters = { cleanerId: "", propertyId: "", from: "", to: "", status: "" };
const QC_OPTIONS = [
  { value: "pending", label: "Awaiting review" },
  { value: "approved", label: "Approved" },
  { value: "changes_requested", label: "Changes requested" },
];
const OPS_QC_OPTIONS = [
  { value: "pending", label: "Awaiting QC" },
  { value: "approved", label: "Approved" },
  { value: "changes_requested", label: "Corrections required" },
  { value: "not_guest_ready", label: "Not guest ready" },
];
const WORK_OPTIONS = [
  { value: "scheduled", label: "Scheduled" },
  { value: "active", label: "Active" },
  { value: "clocked_out", label: "Clocked out" },
  { value: "completed", label: "Submitted" },
  { value: "cancelled", label: "Cancelled" },
];

function sectionPath(section: ManagerSection) {
  return section === "home" ? BASE : `${BASE}/${section}`;
}
function jobPath(job: ManagerJob) {
  return `${BASE}/jobs/${encodeURIComponent(job.id)}`;
}
function propertyFor(snapshot: ManagerSnapshot, job: ManagerJob) {
  return snapshot.properties.find((p) => p.id === job.propertyId);
}
function cleanerFor(snapshot: ManagerSnapshot, job: ManagerJob) {
  return snapshot.cleaners.find((c) => c.id === job.cleanerId);
}
function zoneFor(property?: ManagerProperty) {
  return property?.timeZone || "UTC";
}
function propertyName(snapshot: ManagerSnapshot, job: ManagerJob) {
  return propertyFor(snapshot, job)?.name || "Property unavailable";
}
function cleanerName(snapshot: ManagerSnapshot, job: ManagerJob) {
  return cleanerFor(snapshot, job)?.name || (job.cleanerId ? "Cleaner unavailable" : "Unassigned");
}
function distinctJobs(jobs: ManagerJob[]) {
  return [...new Map(jobs.map((job) => [job.id, job])).values()];
}
function deviceZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}
function dateLabel(key: string, options: Intl.DateTimeFormatOptions = { month: "long", day: "numeric" }) {
  return new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(new Date(`${key}T12:00:00Z`));
}
function shiftDate(key: string, days: number) {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
function recentFilters(now: number, zone = deviceZone()): ManagerFilters {
  const today = managerDateKey(new Date(now).toISOString(), zone);
  return { ...EMPTY_FILTERS, from: shiftDate(today, -29), to: today };
}
function reviewLabel(job: ManagerJob) {
  if (job.native) return managerWorkStatus(job);
  if (!job.submission) return "No submission";
  if (!job.review || job.review.status === "pending") return "Awaiting review";
  return job.review.status === "approved" ? "Approved locally" : "Changes requested locally";
}
const statusMatches = managerStatusMatches;
function filteredJobs(snapshot: ManagerSnapshot, filters: ManagerFilters, basis: "submission" | "schedule") {
  return distinctJobs(filterManagerJobs(snapshot, { ...filters, status: "" }, basis)).filter((job) =>
    statusMatches(job, filters.status),
  );
}
function Link({
  to,
  navigate,
  children,
  className,
  current,
  ...rest
}: {
  to: string;
  navigate: Navigate;
  children: ReactNode;
  className?: string;
  current?: boolean;
  "aria-label"?: string;
}) {
  const routeBase = useContext(RouteBaseContext);
  const stateOnly = useContext(StateOnlyNavigationContext);
  const href = stateOnly ? `${window.location.pathname}${window.location.hash}` : to === BASE || to.startsWith(`${BASE}/`) ? `${routeBase}${to.slice(BASE.length)}` : to;
  function click(event: MouseEvent<HTMLAnchorElement>) {
    if (stateOnly) { event.preventDefault(); if (event.button === 0) navigate(to); return; }
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  }
  return (
    <a href={href} onClick={click} className={className} aria-current={current ? "page" : undefined} {...rest}>
      {children}
    </a>
  );
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="manager-empty">
      <InfoIcon size={23} weight="duotone" />
      <p>{children}</p>
    </div>
  );
}
function Panel({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`manager-panel ${className}`}>
      <div className="manager-panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="manager-page-heading">
      <div>
        <p className="manager-eyebrow">MANAGER WORKSPACE</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
function Metric({
  label,
  value,
  description,
  icon,
  action,
}: {
  label: string;
  value: number | string;
  description: string;
  icon: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="manager-metric">
      <div className="manager-metric-label">
        {icon}
        <span>{label}</span>
      </div>
      <strong>{value}</strong>
      <p>{description}</p>
      {action}
    </div>
  );
}
function StateDimensions({ job }: { job: ManagerJob }) {
  return (
    <div className="manager-dimensions">
      <span>
        <small>Attendance</small>
        {managerAttendanceLabel(job)}
      </span>
      <span>
        <small>Submission</small>
        {job.submission ? job.native ? "Current submission recorded" : "Saved locally" : "Not submitted"}
      </span>
      <span>
        <small>Quality control</small>
        {reviewLabel(job)}
      </span>
      <span>
        <small>Readiness</small>{managerReadinessLabel(job)}
      </span>
    </div>
  );
}
function JobCard({
  job,
  snapshot,
  now,
  navigate,
  children,
  compact = false,
}: {
  job: ManagerJob;
  snapshot: ManagerSnapshot;
  now: number;
  navigate: Navigate;
  children?: ReactNode;
  compact?: boolean;
}) {
  const property = propertyFor(snapshot, job);
  const zone = zoneFor(property);
  const active = !job.cancelled && !!job.attendance && !job.attendance.endedAt && (job.internalTesting === true || !job.native || job.native.status === "in_progress");
  const seconds =
    active && job.attendance
      ? Math.max(0, Math.floor((now - Date.parse(job.attendance.startedAt)) / 1000))
      : (job.attendance?.durationSeconds ?? null);
  return (
    <article className={`manager-job-card ${job.cancelled ? "manager-job-cancelled" : ""}`}>
      <div className="manager-job-top">
        <div>
          <Link to={jobPath(job)} navigate={navigate} className="manager-job-title">
            {property?.name || "Property unavailable"}
            <CaretRightIcon size={16} />
          </Link>
          <p>
            {cleanerName(snapshot, job)} · {formatManagerTime(job.scheduledStartAt, zone, true)}
          </p>
        </div>
        <span className={`manager-status ${active ? "manager-status-active" : ""}`}>
          {job.cancelled ? "Cancelled" : managerWorkStatus(job)}
        </span>
      </div>
      <div className="manager-job-meta">
        <span>
          <ClockIcon size={15} />
          {zone}
          {!property?.timeZone ? " · fallback" : ""}
        </span>
        {job.guestArrivalAt && <span>Guest arrival {formatManagerTime(job.guestArrivalAt, zone, true)}</span>}
        {job.source === "manual" && <span>{snapshot.mode === "ops" ? "Manual OPS clean" : "Manual practice clean"}</span>}
        {snapshot.mode === "ops" && opsOwnerTestJob(job) && <span>Owner phone test · cleanup required · actual OPS lifecycle</span>}
        {job.native && <><span>{job.native.isTest ? "Test work · not physical attendance proof" : "OPS work"}</span><span>Offer: {job.native.offerStatus || "Not recorded"}</span>{job.native.arrivalConfirmedAt && <span>Arrival intent confirmed {formatManagerTime(job.native.arrivalConfirmedAt, zone, true)} · not check in</span>}</>}
      </div>
      {isManagerLate(job, now) && (
        <p className="manager-provisional">
          <WarningCircleIcon size={16} />
          {snapshot.mode === "ops" ? `Scheduled start + ${job.native?.lateGraceMinutes} minute grace has passed · native late policy` : "Not checked in · provisional against the device schedule"}
        </p>
      )}
      {active && (
        <div className="manager-active-row">
          <span className="manager-timer">
            <ClockIcon size={18} />
            {formatManagerDuration(seconds)}
          </span>
          <span>{job.internalTesting === true ? "Internal test server clock, not GPS/physical attendance · elapsed from its server timestamp" : snapshot.mode === "ops" ? "Elapsed from recorded OPS check in · not final paid duration" : "Device timer · unverified attendance"}</span>
        </div>
      )}
      {job.progress ? (
        <div className="manager-progress">
          <progress
            value={job.progress.completed}
            max={Math.max(1, job.progress.total)}
            aria-label={`${job.progress.completed} of ${job.progress.total} rooms done`}
          />
          <span>
            {job.progress.completed} of {job.progress.total} rooms done
          </span>
        </div>
      ) : (
        !compact && <p className="manager-muted">Room progress not available</p>
      )}
      {!compact && <StateDimensions job={job} />}
      {children}
    </article>
  );
}
function Filters({
  filters,
  setFilters,
  snapshot,
  statusOptions = QC_OPTIONS,
  dates = true,
  dateBasis = "Completion date (submitted)",
  statusLabel = "Quality control",
}: {
  filters: ManagerFilters;
  setFilters: (filters: ManagerFilters) => void;
  snapshot: ManagerSnapshot;
  statusOptions?: { value: string; label: string }[];
  dates?: boolean;
  dateBasis?: string;
  statusLabel?: string;
}) {
  const update = (key: keyof ManagerFilters, value: string) => setFilters({ ...filters, [key]: value });
  const options = snapshot.mode === "ops" && statusOptions === QC_OPTIONS ? OPS_QC_OPTIONS : statusOptions;
  return (
    <div className="manager-filters">
      <label>
        Cleaner
        <select value={filters.cleanerId} onChange={(e) => update("cleanerId", e.target.value)}>
          <option value="">All cleaners</option>
          {snapshot.cleaners.map((cleaner) => (
            <option key={cleaner.id} value={cleaner.id}>
              {cleaner.name}
              {!cleaner.active ? " · inactive" : ""}
              {snapshot.mode === "ops" && cleaner.isTest ? " · test identity" : ""}
            </option>
          ))}
        </select>
      </label>
      <label>
        Property
        <select value={filters.propertyId} onChange={(e) => update("propertyId", e.target.value)}>
          <option value="">All properties</option>
          {snapshot.properties.map((property) => (
            <option key={property.id} value={property.id}>
              {property.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {statusLabel}
        <select value={filters.status} onChange={(e) => update("status", e.target.value)}>
          <option value="">All {statusLabel === "Work status" ? "work states" : "submitted outcomes"}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      {dates && (
        <fieldset className="manager-date-range">
          <legend>{snapshot.mode === "ops" && dateBasis === "Completion date (submitted)" ? "Current submitted date (OPS)" : dateBasis}</legend>
          <label>
            <span className="manager-sr-only">From date</span>
            <input
              type="date"
              value={filters.from}
              onChange={(e) => update("from", e.target.value)}
              aria-label={`${dateBasis} from`}
            />
          </label>
          <span>to</span>
          <label>
            <span className="manager-sr-only">To date</span>
            <input
              type="date"
              value={filters.to}
              onChange={(e) => update("to", e.target.value)}
              aria-label={`${dateBasis} to`}
            />
          </label>
        </fieldset>
      )}
      <button
        type="button"
        className="manager-button manager-button-quiet"
        onClick={() => setFilters({ ...EMPTY_FILTERS })}
      >
        Clear filters
      </button>
      {filters.from && filters.to && filters.from > filters.to && (
        <p className="manager-form-error" role="alert">
          The start date must be on or before the end date.
        </p>
      )}
    </div>
  );
}

function SavedObservations({
  jobs,
  snapshot,
  navigate,
}: {
  jobs: ManagerJob[];
  snapshot: ManagerSnapshot;
  navigate: Navigate;
}) {
  const shortages = jobs.flatMap((job) =>
    job.inventory.filter((item) => item.low === true).map((item) => ({ job, item })),
  );
  const issues = jobs.flatMap((job) => job.issues.map((issue) => ({ job, issue })));
  const purchases = jobs.flatMap((job) => job.purchases.map((purchase) => ({ job, purchase })));
  return (
    <div className="manager-observations">
      <Panel title="Inventory shortages" subtitle="Recorded job observations, not current property stock">
        {shortages.length ? (
          <ul className="manager-record-list">
            {shortages.map(({ job, item }) => (
              <li key={`${job.id}/${item.id}`}>
                <PackageIcon size={19} />
                <div>
                  <strong>{item.name}</strong>
                  <p>
                    {propertyName(snapshot, job)} · {item.actual ?? "Unknown"} of {item.expected} {item.unit}
                  </p>
                  {item.note && <p>{item.note}</p>}
                </div>
                <Link to={jobPath(job)} navigate={navigate} className="manager-text-link">
                  View job
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No shortages recorded in these saved jobs. Unrecorded stock is unknown.</Empty>
        )}
      </Panel>
      <Panel title="Maintenance and issues" subtitle="Saved reports only · no notification delivery">
        {issues.length ? (
          <ul className="manager-record-list">
            {issues.map(({ job, issue }) => (
              <li key={`${job.id}/${issue.id}`}>
                <WarningCircleIcon size={19} />
                <div>
                  <strong>
                    {issue.location}{" "}
                    <span
                      className={`manager-status ${issue.urgency === "urgent" ? "manager-status-warning" : ""}`}
                    >
                      {issue.urgency === "urgent" ? "Urgent" : "Routine"}
                    </span>
                  </strong>
                  <p>
                    {propertyName(snapshot, job)} · {issue.category.replaceAll("_", " ")} ·{" "}
                    {formatManagerTime(issue.createdAt, zoneFor(propertyFor(snapshot, job)), true)}
                  </p>
                  <p>{issue.note || "No note recorded"}</p>
                  {issue.urgency === "urgent" && (
                    <p>{snapshot.mode === "ops" ? "Notification rows do not prove SMS or push delivery. Issue resolution is managed in existing OPS administration." : "Contact the responsible person yourself. Practice mode does not notify anyone."}</p>
                  )}
                </div>
                <Link to={jobPath(job)} navigate={navigate} className="manager-text-link">
                  View evidence
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No maintenance or issue reports saved in these jobs.</Empty>
        )}
      </Panel>
      <Panel
        title="Purchases and receipts"
        subtitle="Recorded purchases are not reimbursement or payment approval"
      >
        {purchases.length ? (
          <ul className="manager-record-list">
            {purchases.map(({ job, purchase }) => (
              <li key={`${job.id}/${purchase.id}`}>
                <ReceiptIcon size={19} />
                <div>
                  <strong>
                    {purchase.description} · {formatManagerMoney(purchase.amountMinor, purchase.currency)}
                  </strong>
                  <p>
                    {propertyName(snapshot, job)} · {snapshot.mode === "ops" ? `Quantity: ${purchase.quantity ?? "Not recorded"}` : `${purchase.quantity ?? "Not recorded"} recorded`} ·{" "}
                    {purchase.photoIds.length
                      ? `${purchase.photoIds.length} saved receipt photo${purchase.photoIds.length === 1 ? "" : "s"}`
                      : "No receipt photo recorded"}
                  </p>
                  <p>{formatManagerTime(purchase.createdAt, zoneFor(propertyFor(snapshot, job)), true)}</p>
                  {purchase.note && <p>{purchase.note}</p>}
                </div>
                <Link to={jobPath(job)} navigate={navigate} className="manager-text-link">
                  View receipt
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No purchases or receipt records saved in these jobs.</Empty>
        )}
      </Panel>
    </div>
  );
}
function HomeView({
  snapshot,
  now,
  navigate,
}: {
  snapshot: ManagerSnapshot;
  now: number;
  navigate: Navigate;
}) {
  const jobs = distinctJobs(snapshot.jobs);
  const today = jobs.filter(
    (job) =>
      !job.cancelled &&
      managerDateKey(job.scheduledStartAt, zoneFor(propertyFor(snapshot, job))) ===
        managerDateKey(new Date(now).toISOString(), zoneFor(propertyFor(snapshot, job))),
  );
  const active = jobs.filter((job) => !job.cancelled && job.attendance && !job.attendance.endedAt && (job.internalTesting === true || !job.native || job.native.status === "in_progress"));
  const arrivedToday = jobs.filter((job) =>
    !job.cancelled && job.attendance &&
    managerDateKey(job.attendance.startedAt, zoneFor(propertyFor(snapshot, job))) ===
      managerDateKey(new Date(now).toISOString(), zoneFor(propertyFor(snapshot, job))),
  );
  const pending = jobs.filter((job) => statusMatches(job, "pending"));
  const arrivals = jobs
    .filter((job) => !job.cancelled && job.guestArrivalAt && Date.parse(job.guestArrivalAt) > now)
    .sort((a, b) => Date.parse(a.guestArrivalAt!) - Date.parse(b.guestArrivalAt!));
  const shortageJobs = jobs.filter((job) => job.inventory.some((item) => item.low === true));
  const issueJobs = jobs.filter((job) => job.issues.length > 0);
  const receiptJobs = jobs.filter((job) => job.purchases.some((purchase) => purchase.photoIds.length > 0));
  return (
    <>
      <PageHeading
        title="The day, at a glance"
        description={snapshot.internalTesting === true ? "Actual shared test jobs, attendance timers, saved reports and QC for this invitation across devices." : snapshot.mode === "ops" ? "A clear view of existing OPS schedules and server records visible to this admin session." : "A clear view of the practice schedule and records saved on this device."}
        action={
          <Link to={`${BASE}/calendar`} navigate={navigate} className="manager-button">
            <CalendarBlankIcon size={18} />
            Open calendar
          </Link>
        }
      />
      <div className="manager-metrics">
        <Metric
          label="Scheduled today"
          value={today.length}
          description="Distinct jobs · property local dates"
          icon={<CalendarBlankIcon size={18} />}
        />
        <Metric
          label={snapshot.internalTesting === true ? "Test clocks started today" : "Arrived today"}
          value={arrivedToday.length}
          description={snapshot.internalTesting === true ? "Internal test server clock, not GPS/physical attendance" : snapshot.mode === "ops" ? "Server recorded check in · see verification and test flags" : "Recorded clock in · not verified"}
          icon={<CheckCircleIcon size={18} />}
        />
        <Metric
          label="Not checked in"
          value={today.filter((job) => isManagerLate(job, now)).length}
          description={snapshot.mode === "ops" ? "Native scheduled + known grace · tests excluded" : "Provisional · device schedule only"}
          icon={<WarningCircleIcon size={18} />}
        />
        <Metric
          label="Awaiting review"
          value={pending.length}
          description={snapshot.mode === "ops" ? "Native awaiting_qc jobs · read coverage only" : "Saved submissions · all dates"}
          icon={<ShieldCheckIcon size={18} />}
          action={
            <Link to={`${BASE}/quality`} navigate={navigate} className="manager-text-link">
              Review queue <ArrowRightIcon size={14} />
            </Link>
          }
        />
      </div>
      <p className="manager-context-note">
        {snapshot.internalTesting === true ? "Optional test clocks are independent of native submission and QC. They never prove arrival or physical work; no test is classified as late. Open Reports for every submitted test on this invitation." : snapshot.mode === "ops" ? "Late counts use native scheduled status and the recorded grace setting, excluding test work. Unknown grace is not classified as late. Arrival confirmation is intent, not check in; manual approval is not GPS verification." : "“Not checked in” means the saved start time has passed without a recorded clock in. No grace policy or responsibility is inferred. No real attendance is verified here."}
      </p>
      <div className="manager-home-layout">
        <div className="manager-stack">
          <Panel title="Today’s schedule" subtitle="Each job is grouped using its property time zone">
            {today.length ? (
              <div className="manager-job-list">
                {today
                  .sort((a, b) => a.scheduledStartAt.localeCompare(b.scheduledStartAt))
                  .map((job) => (
                    <JobCard key={job.id} job={job} snapshot={snapshot} now={now} navigate={navigate} />
                  ))}
              </div>
            ) : (
              <Empty>{snapshot.mode === "ops" ? "No OPS cleans scheduled today in this read. Open Calendar to browse other dates." : "No practice cleans scheduled today. Open Calendar to browse other dates."}</Empty>
            )}
          </Panel>
          <Panel
            title="Active cleaning sessions"
            subtitle={snapshot.internalTesting === true ? "All invitation jobs · elapsed from the optional internal server test clock, not physical attendance or payroll hours" : snapshot.mode === "ops" ? "All read dates · elapsed from server check in, not payroll hours" : "All dates · live elapsed device time, not verified working hours"}
          >
            {active.length ? (
              <div className="manager-job-list">
                {active.map((job) => (
                  <JobCard key={job.id} job={job} snapshot={snapshot} now={now} navigate={navigate} compact />
                ))}
              </div>
            ) : (
              <Empty>No saved active cleaning sessions.</Empty>
            )}
          </Panel>
        </div>
        <div className="manager-stack">
          <Panel
            title="Upcoming guest arrivals"
            subtitle={snapshot.mode === "ops" ? "Recorded OPS guest-arrival timestamps · existing Hospitable ingestion" : "Saved practice schedule only · Hospitable not connected"}
          >
            {arrivals.length ? (
              <ul className="manager-record-list">
                {arrivals.map((job) => (
                  <li key={job.id}>
                    <CalendarBlankIcon size={19} />
                    <div>
                      <Link to={jobPath(job)} navigate={navigate} className="manager-text-link">
                        {propertyName(snapshot, job)}
                      </Link>
                      <p>
                        {formatManagerTime(job.guestArrivalAt, zoneFor(propertyFor(snapshot, job)), true)}
                      </p>
                      <p>{snapshot.mode === "ops" ? managerReadinessLabel(job) : "Readiness unknown"} · {reviewLabel(job)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>{snapshot.mode === "ops" ? "No future guest arrivals in the OPS records read." : "No future guest arrivals in the saved practice schedule."}</Empty>
            )}
          </Panel>
          <Panel
            title={snapshot.mode === "ops" ? "Recorded notification feed" : "Local notification feed"}
            subtitle={snapshot.mode === "ops" ? "Caller’s notification rows · not proof of SMS or push delivery" : "Device records only · not real notifications or proof of delivery"}
          >
            {snapshot.notifications.length ? (
              <ul className="manager-record-list">
                {[...snapshot.notifications]
                  .sort((a, b) => b.at.localeCompare(a.at))
                  .map((event) => (
                    <li key={event.id}>
                      {event.kind === "attendance" ? (
                        <ClockIcon size={19} />
                      ) : (
                        <ClipboardTextIcon size={19} />
                      )}
                      <div>
                        <p>{event.message}</p>
                        <p>
                          {formatManagerTime(
                            event.at,
                            zoneFor(
                              snapshot.properties.find(
                                (p) => p.id === snapshot.jobs.find((j) => j.id === event.jobId)?.propertyId,
                              ),
                            ),
                            true,
                          )}{" "}
                          · {event.delivery === "recorded" ? "recorded only · no delivery receipt" : "local only"}
                        </p>
                        {event.jobId && snapshot.jobs.some((job) => job.id === event.jobId) && <Link
                          to={`${BASE}/jobs/${encodeURIComponent(event.jobId)}`}
                          navigate={navigate}
                          className="manager-text-link"
                        >
                          Open saved job
                        </Link>}
                      </div>
                    </li>
                  ))}
              </ul>
            ) : (
              <Empty>No saved attendance or completion events. This feed does not send alerts.</Empty>
            )}
          </Panel>
          {snapshot.mode === "ops" && snapshot.journal && <Panel title="Caller journal" subtitle="Existing my_journal records visible to this caller · not an exhaustive record across products or of QC history">
            {snapshot.journal.length ? <ul className="manager-record-list">{snapshot.journal.map((entry, index) => <li key={`${entry.at}/${index}`}><ClipboardTextIcon size={19} /><div><strong>{entry.title}</strong><p>{entry.body}</p><p>{formatManagerTime(entry.at, deviceZone(), true)} · {entry.kind}</p></div></li>)}</ul> : <Empty>No caller journal entries in this read.</Empty>}
          </Panel>}
          <div className="manager-observation-counts">
            <span>
              <PackageIcon size={19} />
              <strong>{shortageJobs.length}</strong> jobs with shortages
            </span>
            <span>
              <WarningCircleIcon size={19} />
              <strong>{issueJobs.length}</strong> jobs with issues
            </span>
            <span>
              <ReceiptIcon size={19} />
              <strong>{receiptJobs.length}</strong> jobs with receipt photos
            </span>
            <p>Distinct saved jobs · all dates · missing observations remain unknown</p>
          </div>
        </div>
      </div>
      <SavedObservations jobs={jobs} snapshot={snapshot} navigate={navigate} />
    </>
  );
}

function localInput(iso: string, zone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso));
  const part = (name: string) => parts.find((p) => p.type === name)?.value || "";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}
function FormError({ error }: { error: string }) {
  return error ? (
    <p className="manager-form-error" role="alert">
      <WarningCircleIcon size={17} />
      {error}
    </p>
  ) : null;
}
function ScheduleEditor({
  job,
  snapshot,
  adapter,
  mutate,
  busy,
  stale,
  onClose,
  onDirtyChange,
}: {
  job: ManagerJob;
  snapshot: ManagerSnapshot;
  adapter: ManagerAdapter;
  mutate: Mutate;
  busy: boolean;
  stale: boolean;
  onClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const live = snapshot.mode === "ops";
  const targets = opsWriteCapabilities(snapshot)?.assignableIds;
  const zone = zoneFor(propertyFor(snapshot, job));
  const [cleanerId, setCleanerId] = useState(job.cleanerId || "");
  const [start, setStart] = useState(localInput(job.scheduledStartAt, zone));
  const [revision, setRevision] = useState(job.revision);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const changed = revision !== job.revision;
  const protectedWillow = job.id === "practice-willow";
  const sameStart = start === localInput(job.scheduledStartAt, zone);
  const dirty = !!error || cleanerId !== (job.cleanerId || "") || !sameStart;
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  async function save(kind: "assignment" | "schedule" | "cancel") {
    setError("");
    setResult("");
    if (changed) {
      setError(
        "This record changed. Check the current record and use its revision before retrying. Your inputs have been kept.",
      );
      return;
    }
    if (kind === "assignment" && !cleanerId) {
      setError(live ? "Choose an active non-practice OPS cleaner or admin." : "Choose an active practice cleaner.");
      return;
    }
    let iso = "";
    try {
      if (kind === "schedule") iso = managerLocalInputToIso(start, zone);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enter an unambiguous property local start time.");
      return;
    }
    if (
      kind === "cancel" &&
      !window.confirm(
        live ? `Cancel this explicitly tagged test job at ${propertyName(snapshot, job)} in RoyalSTR OPS? Native cleaner notices may run. No reservation is cancelled; the record is retained for cleanup.` : `Cancel the practice clean at ${propertyName(snapshot, job)}? This changes only the saved schedule on this device. It does not cancel a Hospitable reservation or notify a cleaner.`,
      )
    )
      return;
    const response = await mutate(() =>
      kind === "assignment"
        ? adapter.assign({ jobId: job.id, cleanerId, expectedRevision: revision })
        : kind === "schedule"
          ? adapter.reschedule({ jobId: job.id, scheduledStartAt: iso, expectedRevision: revision })
          : adapter.cancel({ jobId: job.id, expectedRevision: revision }),
    );
    if (!response.ok) {
      const current = opsSavedPartial(response)?.snapshot?.jobs.find((record) => record.id === job.id);
      if (current) setRevision(current.revision);
      setError(response.error);
      return;
    }
    const current = response.value.jobs.find((record) => record.id === job.id);
    if (current) setRevision(current.revision);
    setResult(
      live ? opsWriteNotice(response.value) || "OPS test job change saved. Inspect current offer status." : kind === "cancel"
        ? "Practice cancellation saved on this device."
        : kind === "schedule"
          ? "Practice start time saved on this device."
          : "Practice assignment saved on this device.",
    );
  }
  return (
    <div className="manager-schedule-editor">
      <div className="manager-panel-heading">
        <h3>{live ? "Edit cleaning schedule" : "Edit practice schedule"}</h3>
        <button
          type="button"
          className="manager-button manager-button-quiet"
          onClick={onClose}
          disabled={busy}
        >
          Close
        </button>
      </div>
      <p className="manager-muted">
        {live ? "Actual native cleaning job. Assignment offers and native cleaner change notices may run. Rescheduling preserves the existing duration; reservations, guest dates and payments are never edited here." : "Schedule records only. These edits do not enable another cleaner journey, send notifications or change live reservations."}
      </p>
      {protectedWillow ? (
        <div className="manager-notice">
          <InfoIcon size={18} />
          <p>
            Seton Social is coupled to Maya’s existing cleaner journey. Reassignment is not supported. Active or
            submitted Seton Social cannot be rescheduled or cancelled. Saved schedule changes do not change the
            cleaner screens.
          </p>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save("assignment");
          }}
          className="manager-inline-form"
        >
          <label>
            Assigned cleaner
            <select value={cleanerId} onChange={(e) => setCleanerId(e.target.value)} disabled={busy}>
              <option value="">Choose a cleaner</option>
              {snapshot.cleaners
                .filter((cleaner) => (live ? targets?.includes(cleaner.id) : cleaner.active) || cleaner.id === job.cleanerId)
                .map((cleaner) => (
                  <option key={cleaner.id} value={cleaner.id} disabled={!cleaner.active || (live && !targets?.includes(cleaner.id))}>
                    {cleaner.name}
                    {!cleaner.active ? " · inactive" : ""}
                  </option>
                ))}
            </select>
          </label>
          <button
            className="manager-button"
            disabled={busy || stale || job.cancelled || !job.canEditSchedule || cleanerId === job.cleanerId}
          >
            {live ? "Save cleaner assignment" : "Save practice assignment"}
          </button>
        </form>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save("schedule");
        }}
        className="manager-inline-form"
      >
        <label>
          Start time · {zone}
          <input
            type="datetime-local"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
            disabled={busy}
          />
        </label>
        <button
          className="manager-button"
          disabled={busy || stale || job.cancelled || !job.canEditSchedule || sameStart}
        >
          {live ? "Save cleaning start time" : "Save practice start time"}
        </button>
      </form>
      <p className="manager-muted">
        Nonexistent or ambiguous daylight saving times are rejected. Guest arrival and reservation details are
        not changed.
      </p>
      {changed && (
        <div className="manager-notice">
          <p>
            Current saved start: {formatManagerTime(job.scheduledStartAt, zone, true)} ·{" "}
            {cleanerName(snapshot, job)}. Your unsaved inputs are still shown.
          </p>
          <button
            type="button"
            className="manager-button manager-button-quiet"
            disabled={busy || stale}
            onClick={() => {
              setRevision(job.revision);
              setError("");
            }}
          >
            Use current record revision
          </button>
        </div>
      )}
      <FormError error={error} />
      {result && (
        <p className="manager-form-success" role="status">
          <CheckCircleIcon size={17} />
          {result}
        </p>
      )}
      <button
        type="button"
        className="manager-button manager-button-danger"
        disabled={busy || stale || job.cancelled || !job.canEditSchedule}
        onClick={() => void save("cancel")}
      >
        {live ? "Cancel this OPS test clean" : "Cancel this practice clean"}
      </button>
    </div>
  );
}
function ManualForm({
  snapshot,
  adapter,
  mutate,
  busy,
  stale,
  selectedDay,
  onClose,
  onDirtyChange,
}: {
  snapshot: ManagerSnapshot;
  adapter: ManagerAdapter;
  mutate: Mutate;
  busy: boolean;
  stale: boolean;
  selectedDay: string;
  onClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const live = snapshot.mode === "ops";
  const targets = opsWriteCapabilities(snapshot)?.assignableIds;
  const [requestId] = useState(() => crypto.randomUUID());
  const initialStart = useRef(`${selectedDay}T10:00`);
  const [propertyId, setPropertyId] = useState("");
  const [cleanerId, setCleanerId] = useState("");
  const [start, setStart] = useState(initialStart.current);
  const [end, setEnd] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [savedId, setSavedId] = useState("");
  const zone = zoneFor(snapshot.properties.find((property) => property.id === propertyId));
  const dirty =
    !savedId && (!!error || !!propertyId || !!cleanerId || start !== initialStart.current || !!end || !!note);
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (savedId) return;
    if (!propertyId || !cleanerId) {
      setError("Choose a property and an active cleaner.");
      return;
    }
    let startIso: string;
    let endIso: string | null;
    try {
      startIso = managerLocalInputToIso(start, zone);
      endIso = end ? managerLocalInputToIso(end, zone) : null;
      if (endIso && Date.parse(endIso) <= Date.parse(startIso))
        throw new Error("End time must be after the start time.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Enter valid, unambiguous property local times.");
      return;
    }
    const response = await mutate(() =>
      adapter.createManual({
        requestId,
        propertyId,
        cleanerId,
        scheduledStartAt: startIso,
        scheduledEndAt: endIso,
        note,
      }),
    );
    if (!response.ok) {
      const partial = opsSavedPartial(response);
      if (partial?.saved) setSavedId(partial.jobId);
      setError(response.error);
      return;
    }
    const prior = new Set(snapshot.jobs.map((job) => job.id));
    setSavedId(live ? requestId : response.value.jobs.find((job) => !prior.has(job.id))?.id || "saved");
  }
  return (
    <Panel
      title={live ? "Create a manual OPS test clean" : "Create a manual practice clean"}
      subtitle={live ? "Actual backend job · clearly tagged owner phone test / cleanup required" : "A local schedule record only · not a live assignment"}
      action={
        <button
          type="button"
          className="manager-button manager-button-quiet"
          onClick={onClose}
          disabled={busy}
        >
          Close form
        </button>
      }
    >
      <form className="manager-manual-form" onSubmit={(event) => void submit(event)}>
        <label>
          Property
          <select
            value={propertyId}
            onChange={(e) => setPropertyId(e.target.value)}
            required
            disabled={busy || !!savedId}
          >
            <option value="">Choose a property</option>
            {snapshot.properties.map((property) => (
              <option key={property.id} value={property.id}>
                {property.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cleaner
          <select
            value={cleanerId}
            onChange={(e) => setCleanerId(e.target.value)}
            required
            disabled={busy || !!savedId}
          >
            <option value="">Choose an active cleaner</option>
            {snapshot.cleaners
              .filter((cleaner) => cleaner.active && (!live || targets?.includes(cleaner.id)))
              .map((cleaner) => (
                <option key={cleaner.id} value={cleaner.id}>
                  {cleaner.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Start · {propertyId ? zone : "select a property for time zone"}
          <input
            type="datetime-local"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
            disabled={busy || !!savedId}
          />
        </label>
        <label>
          {live ? "End · required (up to 24 hours)" : "End · optional"}
          <input
            type="datetime-local"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            required={live}
            disabled={busy || !!savedId}
          />
        </label>
        <label className="manager-form-wide">
          {live ? "OPS test assignment note" : "Practice assignment note"}
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={2000}
            disabled={busy || !!savedId}
          />
        </label>
        <p className="manager-form-wide manager-muted">
          {live ? `Times use the property’s time zone. The job is explicitly tagged TenOuttaTen owner phone test and cleanup required, not seed/practice. Native offers may notify the chosen active account; no reservation, guest message, payment or booking sync is changed. Retry this same form after an uncertain create to verify UUID ${requestId}, never create a replacement.` : "Times use the selected property’s time zone. This does not change the protected Seton Social cleaner workflow or enable cleaning screens for other practice appointments."}
        </p>
        <div className="manager-form-wide">
          <FormError error={error} />
          {savedId ? (
            <p role="status" className="manager-form-success">
              <CheckCircleIcon size={18} />
              {live ? `OPS test job saved (${savedId}). Open its scheduled day to inspect current offer status. Cleanup tag retained; do not create a duplicate.` : "Manual practice clean durably saved on this device. Open its scheduled day to view it."}
            </p>
          ) : (
            <button className="manager-button" disabled={busy || stale}>
              {live ? busy ? "Saving OPS test job…" : "Create OPS test clean" : busy ? "Saving practice record…" : "Create practice clean"}
            </button>
          )}
        </div>
      </form>
    </Panel>
  );
}
function CalendarView({
  snapshot,
  now,
  navigate,
  adapter,
  mutate,
  busy,
  stale,
  filters,
  setFilters,
  day,
  setDay,
  month,
  setMonth,
  registerNavigationGuard,
}: {
  snapshot: ManagerSnapshot;
  now: number;
  navigate: Navigate;
  adapter: ManagerAdapter;
  mutate: Mutate;
  busy: boolean;
  stale: boolean;
  filters: ManagerFilters;
  setFilters: (filters: ManagerFilters) => void;
  day: string;
  setDay: (day: string) => void;
  month: string;
  setMonth: (month: string) => void;
  registerNavigationGuard: RegisterGuard;
}) {
  const live = snapshot.mode === "ops";
  const writes = opsWriteCapabilities(snapshot);
  const allowManual = live ? snapshot.capabilities.manualJobs === "native" : snapshot.capabilities.manualJobs === "practice_only";
  const allowSchedule = live ? snapshot.capabilities.assignments === "native" : snapshot.capabilities.assignments === "practice_only";
  const [manualOpen, setManualOpen] = useState(false);
  const [editing, setEditing] = useState("");
  const formDirty = useRef({ manual: false, schedule: false });
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const manualDirty = useCallback((dirty: boolean) => {
    formDirty.current.manual = dirty;
  }, []);
  const scheduleDirty = useCallback((dirty: boolean) => {
    formDirty.current.schedule = dirty;
  }, []);
  const calendarZone = zoneFor(
    snapshot.properties.find((property) => property.id === filters.propertyId) || snapshot.properties[0],
  );
  useEffect(() => {
    let confirmedThisTurn = false;
    const guard = () => {
      if (confirmedThisTurn) return true;
      if (busyRef.current) {
        window.alert("The save is being verified. Keep this view open until it finishes.");
        return false;
      }
      if (!formDirty.current.manual && !formDirty.current.schedule) return true;
      const accepted = window.confirm(
        "Your schedule form has unsaved or failed inputs. Leave this view and discard those inputs? After an uncertain OPS create, retain its UUID to verify before creating another job.",
      );
      if (accepted) {
        confirmedThisTurn = true;
        queueMicrotask(() => {
          confirmedThisTurn = false;
        });
      }
      return accepted;
    };
    const protectUnload = (event: BeforeUnloadEvent) => {
      if (busyRef.current || formDirty.current.manual || formDirty.current.schedule) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    registerNavigationGuard(live ? Object.assign(guard, { hasUnsavedChanges: () => busyRef.current || formDirty.current.manual || formDirty.current.schedule }) : guard);
    window.addEventListener("beforeunload", protectUnload);
    return () => {
      registerNavigationGuard(null);
      window.removeEventListener("beforeunload", protectUnload);
    };
  }, [registerNavigationGuard, live]);
  function discardForm(kind: "manual" | "schedule") {
    if (busyRef.current) return false;
    return (
      !formDirty.current[kind] ||
      window.confirm(
        "Discard the unsaved or failed inputs in this form? No new save will be attempted. After an uncertain OPS create, verify its UUID before creating another job.",
      )
    );
  }
  function closeManual() {
    if (discardForm("manual")) setManualOpen(false);
  }
  function selectEditor(id: string) {
    if (discardForm("schedule")) setEditing(editing === id ? "" : id);
  }
  function changeDay(key: string) {
    if (!discardForm("schedule")) return;
    setEditing("");
    setDay(key);
    setMonth(key.slice(0, 7));
  }
  function changeFilters(next: ManagerFilters) {
    if (!discardForm("schedule")) return;
    setEditing("");
    setFilters(next);
  }
  const jobs = filteredJobs(snapshot, filters, "schedule");
  const first = `${month}-01`;
  const offset = new Date(`${first}T12:00:00Z`).getUTCDay();
  const gridStart = shiftDate(first, -offset);
  const days = Array.from({ length: 42 }, (_, index) => shiftDate(gridStart, index));
  const jobsByDay = new Map<string, ManagerJob[]>();
  jobs.forEach((job) => {
    const key = managerDateKey(job.scheduledStartAt, zoneFor(propertyFor(snapshot, job)));
    jobsByDay.set(key, [...(jobsByDay.get(key) || []), job]);
  });
  const agenda = [...(jobsByDay.get(day) || [])].sort((a, b) =>
    a.scheduledStartAt.localeCompare(b.scheduledStartAt),
  );
  const selectedEdit = snapshot.jobs.find((job) => job.id === editing);
  const editMoved = !!selectedEdit && !agenda.some((job) => job.id === selectedEdit.id);
  const agendaRows = selectedEdit && editMoved ? [selectedEdit, ...agenda] : agenda;
  function moveMonth(amount: number) {
    const date = new Date(`${first}T12:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + amount);
    const next = date.toISOString().slice(0, 7);
    changeDay(`${next}-01`);
  }
  function today() {
    changeDay(managerDateKey(new Date(now).toISOString(), calendarZone));
  }
  return (
    <>
      <PageHeading
        title="Cleaning calendar"
        description={live ? "Browse existing OPS jobs and reservations. Create and edit cleaning jobs through the actual backend; reservation and booking records are not edited." : "Browse the saved practice schedule, then assign or adjust a local appointment."}
        action={allowManual ?
          <button
            type="button"
            className="manager-button"
            onClick={() => setManualOpen(true)}
            disabled={busy || stale}
          >
            <PlusIcon size={18} />
            {live ? "Manual cleaning job" : "Manual practice clean"}
          </button> : live && snapshot.internalTesting !== true ? <a href={`${OPS_ADMIN}/calendar`} target="_blank" rel="noopener noreferrer" className="manager-button">Open existing OPS calendar <ArrowRightIcon size={16} /></a> : undefined
        }
      />
      {snapshot.internalTesting !== true && <div className="manager-notice">
        <InfoIcon size={20} />
        <div>
          <strong>{live ? writes ? "Native cleaning management" : "OPS controls unavailable with this adapter" : "Live Hospitable schedule not connected"}</strong>
          <p>{live ? "These are actual RoyalSTR OPS records, not Practice or Sandbox. Active admins can assign, reschedule or cancel unstarted cleaning jobs. New manual cleans retain their request UUID. Internal invitation schedules remain protected. Changes use current job status and updated_at where supported. Save plus native offer is not atomic; cleaner notifications may run, offers are never automatically retried, and delivery is not guaranteed. Existing reservations, guest messages, booking sync and payments are untouched." : "Reservation changes and cancellations are not imported here. Live integration is blocked until the existing OPS source, public key and approved test identities are available. No import or sync is simulated."}</p>
        </div>
      </div>}
      <Filters
        filters={filters}
        setFilters={changeFilters}
        snapshot={snapshot}
        dates={false}
        statusOptions={live ? [ { value: "unassigned", label: "Unassigned" }, { value: "scheduled", label: "Scheduled" }, { value: "active", label: "In progress" }, { value: "pending", label: "Awaiting QC" }, { value: "changes_requested", label: "Corrections required" }, { value: "approved", label: "Approved" }, { value: "not_guest_ready", label: "Not guest ready" }, { value: "cancelled", label: "Cancelled" } ] : WORK_OPTIONS}
        statusLabel="Work status"
      />
      {allowManual && manualOpen && (
        <ManualForm
          snapshot={snapshot}
          adapter={adapter}
          mutate={mutate}
          busy={busy}
          stale={stale}
          selectedDay={day}
          onClose={closeManual}
          onDirtyChange={manualDirty}
        />
      )}
      <div className="manager-calendar-layout">
        <Panel
          title={dateLabel(first, { month: "long", year: "numeric" })}
          subtitle="Job dates use each property’s time zone"
          action={
            <div className="manager-calendar-controls">
              <button
                className="manager-icon-button"
                type="button"
                onClick={() => moveMonth(-1)}
                aria-label="Previous month"
              >
                <CaretLeftIcon size={19} />
              </button>
              <button type="button" className="manager-button manager-button-quiet" onClick={today}>
                Today
              </button>
              <button
                className="manager-icon-button"
                type="button"
                onClick={() => moveMonth(1)}
                aria-label="Next month"
              >
                <CaretRightIcon size={19} />
              </button>
            </div>
          }
        >
          <div className="manager-calendar-week" aria-hidden="true">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((name) => (
              <span key={name}>{name}</span>
            ))}
          </div>
          <div className="manager-calendar-grid" role="group" aria-label="Select a scheduled day">
            {days.map((key) => {
              const scheduled = jobsByDay.get(key) || [];
              return (
                <button
                  type="button"
                  key={key}
                  className={`manager-calendar-day ${key.slice(0, 7) !== month ? "manager-calendar-outside" : ""} ${key === day ? "manager-calendar-selected" : ""}`}
                  aria-pressed={key === day}
                  aria-label={`${dateLabel(key, { month: "long", day: "numeric", year: "numeric" })}, ${scheduled.length} ${live ? "OPS" : "practice"} jobs`}
                  onClick={() => changeDay(key)}
                >
                  <span>{Number(key.slice(-2))}</span>
                  {scheduled.length > 0 && (
                    <>
                      <small>
                        {scheduled.length} clean{scheduled.length === 1 ? "" : "s"}
                      </small>
                      <span className="manager-calendar-dots" aria-hidden="true">
                        {scheduled.slice(0, 3).map((job) => (
                          <i
                            key={job.id}
                            className={
                              job.cancelled
                                ? "cancelled"
                                : job.submission
                                  ? "submitted"
                                  : job.attendance
                                    ? "active"
                                    : ""
                            }
                          />
                        ))}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
          <p className="manager-context-note">
            Today uses {calendarZone}. {live ? "Calendar shows existing OPS records from this read." : "Calendar contains local practice records only."} Cancelled jobs remain visible when included by the work filter.
          </p>
        </Panel>
        <Panel
          title={dateLabel(day, { weekday: "long", month: "long", day: "numeric" })}
          subtitle={`${agenda.length} matching ${live ? "OPS" : "practice"} job${agenda.length === 1 ? "" : "s"}`}
        >
          {editMoved && (
            <p className="manager-context-note">
              The selected edit record is no longer in this day’s filtered agenda. Its form is kept below so
              your inputs are not lost.
            </p>
          )}
          {agendaRows.length ? (
            <div className="manager-job-list">
              {agendaRows.map((job) => (
                <JobCard key={job.id} job={job} snapshot={snapshot} now={now} navigate={navigate}>
                  {job.note && <p className="manager-job-note">{job.note}</p>}
                  {allowSchedule && job.canEditSchedule && !job.cancelled ? (
                    <button
                      type="button"
                      className="manager-button manager-button-quiet"
                      disabled={busy || stale}
                      onClick={() => selectEditor(job.id)}
                    >
                      {editing === job.id
                        ? "Hide schedule form"
                        : job.id === "practice-willow"
                          ? "View Seton Social schedule constraints"
                          : live ? "Assign or edit OPS test schedule" : "Assign or edit practice schedule"}
                    </button>
                  ) : (
                    <p className="manager-muted">
                      {live ? "Protected OPS record · only unstarted explicit test jobs can be edited here" : job.id === "practice-willow"
                        ? "Protected Seton Social practice workflow · active, submitted or cancelled records cannot be edited"
                        : "This practice record cannot be edited"}
                    </p>
                  )}
                  {allowSchedule && editing === job.id && (
                    <ScheduleEditor
                      job={job}
                      snapshot={snapshot}
                      adapter={adapter}
                      mutate={mutate}
                      busy={busy}
                      stale={stale}
                      onClose={() => selectEditor(job.id)}
                      onDirtyChange={scheduleDirty}
                    />
                  )}
                </JobCard>
              ))}
            </div>
          ) : (
            <Empty>No saved jobs match this day and the selected filters.</Empty>
          )}
        </Panel>
      </div>
      {live && snapshot.reservations && <Panel title="Existing reservations and turnovers" subtitle="Recorded booking dates, not arrival timestamps · pairing uses actual external identity and property">
        {snapshot.reservations.filter((reservation) => (!filters.propertyId || reservation.propertyId === filters.propertyId) && reservation.checkinDate <= days[41] && reservation.checkoutDate >= days[0]).map((reservation) => {
          const paired = snapshot.jobs.find((job) => job.id === reservation.jobId);
          return <div className="manager-review-item manager-context-note" key={reservation.id}><strong>{snapshot.properties.find((property) => property.id === reservation.propertyId)?.name || "Property unavailable"}</strong><p>{reservation.checkinDate} → {reservation.checkoutDate} · {reservation.active ? "Active" : "Inactive"} · {reservation.externalSource} · Reservation {reservation.id}</p>{paired ? <Link to={jobPath(paired)} navigate={navigate} className="manager-text-link">Paired turnover {paired.id} · {managerWorkStatus(paired)}</Link> : <p>{reservation.jobId ? `Paired job ${reservation.jobId} not available in this read` : "No paired turnover recorded"}</p>}</div>;
        })}
        {!snapshot.reservations.length && <Empty>No reservation rows in this read.</Empty>}
      </Panel>}
    </>
  );
}

function DurationSummary({ jobs }: { jobs: ManagerJob[] }) {
  const recorded = jobs.filter((job) => job.attendance?.durationSeconds != null);
  const seconds = recorded.reduce((sum, job) => sum + (job.attendance?.durationSeconds || 0), 0);
  return (
    <>
      <strong>{recorded.length ? formatManagerDuration(seconds) : "Unknown"}</strong>
      <p>
        {recorded.length} job{recorded.length === 1 ? "" : "s"} with a recorded duration ·{" "}
        {jobs.length - recorded.length} without a final duration
      </p>
    </>
  );
}
function CleanerView({
  snapshot,
  cleaner,
  navigate,
  now,
  search,
  setSearch,
  rosterStatus,
  setRosterStatus,
}: {
  snapshot: ManagerSnapshot;
  cleaner?: ManagerCleaner;
  navigate: Navigate;
  now: number;
  search: string;
  setSearch: (value: string) => void;
  rosterStatus: string;
  setRosterStatus: (value: string) => void;
}) {
  if (cleaner) {
    const jobs = distinctJobs(snapshot.jobs)
      .filter((job) => job.cleanerId === cleaner.id)
      .sort((a, b) =>
        (b.submission?.firstSubmittedAt || b.scheduledStartAt).localeCompare(
          a.submission?.firstSubmittedAt || a.scheduledStartAt,
        ),
      );
    return (
      <>
        <Link to={`${BASE}/cleaners`} navigate={navigate} className="manager-back-link">
          <ArrowLeftIcon size={17} />
          Back to cleaners
        </Link>
        <PageHeading
          title={cleaner.name}
          description={snapshot.mode === "ops" ? `${cleaner.active ? "Active" : "Inactive"} OPS profile${cleaner.isTest ? " · test identity" : ""}` : `${cleaner.active ? "Active" : "Inactive"} practice cleaner · fictional profile, not an authorized OPS account`}
        />
        <div className="manager-profile-summary">
          <div className="manager-avatar">{cleaner.initials}</div>
          <div>
            <h2>{cleaner.name}</h2>
            <p>{cleaner.note || "No profile note available"}</p>
            <span className="manager-status">{cleaner.active ? "Active" : "Inactive"}</span>
          </div>
        </div>
        <div className="manager-metrics manager-metrics-three">
          <Metric
            label="Submitted jobs"
            value={jobs.filter((job) => !!job.submission).length}
            description={snapshot.mode === "ops" ? "Current recorded submissions · read coverage only" : "Distinct local submissions · all dates"}
            icon={<ClipboardTextIcon size={18} />}
          />
          <div className="manager-metric">
            <div className="manager-metric-label">
              <ClockIcon size={18} />
              {snapshot.mode === "ops" ? "Assigned job clock duration" : "Recorded working duration"}
            </div>
            <DurationSummary jobs={jobs} />
            <p>{snapshot.mode === "ops" ? "Assigned job server clocks, not this person's attributed working hours. Actual clock actors are shown in each report." : "Device attendance only · unverified"}</p>
          </div>
          <Metric
            label="Fees and payments"
            value={snapshot.mode === "ops" ? feeSummary(jobs) : "Unknown"}
            description={snapshot.mode === "ops" ? "Recorded fees · CAD display convention, not historical wages or transfers" : "OPS fees and payment records not connected"}
            icon={<ReceiptIcon size={18} />}
          />
        </div>
        <Panel
          title="Cleaning history and attendance"
          subtitle="All saved assigned jobs · submission, review and readiness remain separate"
        >
          {jobs.length ? (
            <div className="manager-job-list">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} snapshot={snapshot} now={now} navigate={navigate}>
                  <div className="manager-history-times">
                    <span>
                      Clock in{" "}
                      <strong>
                        {formatManagerTime(
                          job.attendance?.startedAt ?? null,
                          zoneFor(propertyFor(snapshot, job)),
                          true,
                        )}
                      </strong>
                    </span>
                    <span>
                      Clock out{" "}
                      <strong>
                        {formatManagerTime(
                          job.attendance?.endedAt ?? null,
                          zoneFor(propertyFor(snapshot, job)),
                          true,
                        )}
                      </strong>
                    </span>
                    <span>
                      Recorded duration{" "}
                      <strong>{formatManagerDuration(job.attendance?.durationSeconds ?? null)}</strong>
                    </span>
                    <span>
                      Fee <strong>{job.feeMinor === null && snapshot.mode === "ops" ? "Not recorded" : formatManagerMoney(job.feeMinor, job.currency)}</strong>
                    </span>
                    <span>
                      Payment <strong>{snapshot.mode === "ops" ? job.paymentStatus || "Not recorded" : "Unknown"}</strong>
                    </span>
                  </div>
                </JobCard>
              ))}
            </div>
          ) : (
            <Empty>{snapshot.mode === "ops" ? "No jobs attributed to this profile in the OPS read." : "No practice jobs attributed to this cleaner."}</Empty>
          )}
        </Panel>
      </>
    );
  }
  const cleaners = snapshot.cleaners.filter(
    (cleaner) =>
      cleaner.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()) &&
      (!rosterStatus || (rosterStatus === "active") === cleaner.active),
  );
  return (
    <>
      <PageHeading
        title="The cleaning team"
        description={snapshot.mode === "ops" ? "Existing OPS profiles and their recorded history. Test identities are explicitly marked; profile membership is not authorization." : "Fictional practice profiles and their saved history. This is not an authenticated manager roster."}
      />
      <div className="manager-filters">
        <label>
          Find a cleaner
          <input
            type="search"
            placeholder="Search by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Profile status
          <select value={rosterStatus} onChange={(e) => setRosterStatus(e.target.value)}>
            <option value="">Active and inactive</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <button
          type="button"
          className="manager-button manager-button-quiet"
          onClick={() => {
            setSearch("");
            setRosterStatus("");
          }}
        >
          Clear filters
        </button>
      </div>
      <p className="manager-context-note">
        Inactive profiles retain their saved history. Roster membership here does not establish OPS
        permissions.
      </p>
      {cleaners.length ? (
        <div className="manager-cleaner-grid">
          {cleaners.map((cleaner) => {
            const jobs = distinctJobs(snapshot.jobs).filter((job) => job.cleanerId === cleaner.id);
            return (
              <article className="manager-cleaner-card" key={cleaner.id}>
                <div className="manager-cleaner-top">
                  <div className="manager-avatar">{cleaner.initials}</div>
                  <span className={`manager-status ${!cleaner.active ? "manager-status-inactive" : ""}`}>
                    {cleaner.active ? "Active" : "Inactive"}{snapshot.mode === "ops" && cleaner.isTest ? " · Test identity" : ""}
                  </span>
                </div>
                <h2>{cleaner.name}</h2>
                <p>{cleaner.note || (snapshot.mode === "ops" ? cleaner.isTest ? "OPS test identity" : "OPS profile" : "Practice profile")}</p>
                <div className="manager-cleaner-stats">
                  <span>
                    <strong>{jobs.filter((job) => !!job.submission).length}</strong> submitted jobs
                  </span>
                  <span>
                    <strong>{jobs.length}</strong> saved assignments
                  </span>
                </div>
                <Link
                  to={`${BASE}/cleaners/${encodeURIComponent(cleaner.id)}`}
                  navigate={navigate}
                  className="manager-button manager-button-quiet"
                >
                  View profile and history <ArrowRightIcon size={16} />
                </Link>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty>
          {snapshot.cleaners.length
            ? "No cleaners match these filters."
            : snapshot.mode === "ops" ? "No OPS profiles available in this read." : "No practice cleaner profiles available."}
        </Empty>
      )}
    </>
  );
}
// OPS references are current stored files, not the practice device-original viewer.
function StoredConfigurationMedia({ record, hero = false }: { record: MediaRecord; hero?: boolean }) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const next = URL.createObjectURL(record.blob);
    setUrl(next); setFailed(false);
    return () => URL.revokeObjectURL(next);
  }, [record.blob, attempt]);
  const video = (record.blob.type || record.type).startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(record.name);
  const label = hero ? `OPS stored property media · ${record.caption || record.name}` : record.caption || record.name;
  const media = failed ? <div className="manager-image-placeholder" role="alert">OPS stored media could not be displayed.<button type="button" className="rc-review-button" onClick={() => setAttempt((value) => value + 1)}>Retry OPS stored file</button></div> : video
    ? <video src={url || undefined} controls preload="metadata" aria-label={label} style={{ width: "100%", ...(hero ? { height: 200, objectFit: "cover" as const } : {}) }} onError={() => setFailed(true)} />
    : <img src={url || undefined} alt={label} loading="lazy" onError={() => setFailed(true)} />;
  return hero ? media : <figure>{media}<figcaption>Current OPS reference · {record.caption || record.name} · may be compressed or replaced; not cleaning evidence.</figcaption></figure>;
}
function CurrentReferenceFile({ reference }: { reference: ManagerProperty["rooms"][number]["references"][number] }) {
  const video = /video/i.test(reference.alt) || /\.(mp4|webm|mov|m4v)(?:\?|$)/i.test(reference.src);
  return <figure><PrivateOpsMedia source={reference.src} alt={reference.alt || reference.caption} video={video} />
    <figcaption>Current OPS reference · {reference.caption} · may be compressed or replaced; not cleaning evidence.</figcaption>
  </figure>;
}
function SourcePropertyImage({ property, live }: { property: ManagerProperty; live: boolean }) {
  if (!live && !property.opsConfiguration && !isOpsReferenceSource(property.image)) return <ManagerPropertyImage property={property} />;
  return property.heroMedia ? <StoredConfigurationMedia record={property.heroMedia} hero />
    : property.image ? <PrivateOpsMedia key={property.image} source={property.image} alt={property.imageAlt} hero />
    : <div className="manager-image-placeholder">No stored OPS property photograph available in this read.</div>;
}
function PropertyConfiguration({ property, navigate, sourceMode, internalTesting = false, photoEditable = false }: { property: ManagerProperty; navigate: Navigate; sourceMode: "practice" | "ops"; internalTesting?: boolean; photoEditable?: boolean }) {
  const live = sourceMode === "ops" || property.opsConfiguration === true;
  const configurationAvailable = property.configurationAvailable || (live && property.opsConfiguration === true);
  return (
    <>
      <Link to={`${BASE}/homes`} navigate={navigate} className="manager-back-link">
        <ArrowLeftIcon size={17} />
        Back to homes
      </Link>
      <PageHeading
        title={property.name}
        description={live ? "Current shared property configuration and references · existing job reports stay unchanged" : "Current fictional property configuration · read only here, not historical submission evidence"}
        action={internalTesting || live ? undefined :
          property.configurationAvailable ? (
            <Link to="/clean/management" navigate={navigate} className="manager-button">
              Open existing photo controls <ArrowRightIcon size={16} />
            </Link>
          ) : undefined
        }
      />
      <div className="manager-property-hero">
        <SourcePropertyImage property={property} live={live} />
        <div>
          <h2>{property.name}</h2>
          <p>{property.address || "Address unavailable"}</p>
          <p>
            {zoneFor(property)}
            {!property.timeZone ? " · UTC fallback" : ""}
          </p>
          <p>
            {live ? "Current OPS stored property media · may be compressed or replaced" : property.heroMedia
              ? "Hero photograph saved on this device · not uploaded to OPS"
              : "User supplied sample or stock hero · not a verified property photograph"}
          </p>
          <p>{internalTesting ? "Actual Seton property configuration scoped to this invitation. This test capability does not grant property administration." : live ? "Edit the property photo and current cleaning configuration below. Saved cleaning evidence and completed reports stay unchanged." : "Fictional practice property · not verified RoyalSTR property records"}</p>
          {photoEditable && !internalTesting && <a href="#native-property-photo" className="manager-button">{property.heroMedia || property.image ? "Change property photo" : "Add property photo"}</a>}
        </div>
      </div>
      {!configurationAvailable ? (
        <Empty>
          {live ? "Existing OPS configuration is unavailable in this read. No room or supply data has been invented." : "Room, checklist, inventory and final instruction configuration is not available for this practice property. No configuration has been invented."}
        </Empty>
      ) : (
        <>
          <Panel
            title={`Rooms and checklists · ${property.rooms.length} configured`}
            subtitle="Current configuration and reference photographs · not actual cleaning evidence"
          >
            <div className="manager-room-grid">
              {property.rooms.map((room) => (
                <article className="manager-room-card" key={room.id}>
                  <h3>{room.name}</h3>
                  <p>{room.instructions || "No instructions configured"}</p>
                  <ul className="manager-check-list">
                    {room.checks.map((check) => (
                      <li key={check.id}>
                        <ClipboardTextIcon size={15} />
                        <span>{check.label}</span>
                      </li>
                    ))}
                  </ul>
                  {live ? <div className="manager-reference-grid">{room.referenceMedia?.length ? room.referenceMedia.map((record) => <StoredConfigurationMedia key={record.id} record={record} />) : room.references.map((reference) => <CurrentReferenceFile key={reference.src} reference={reference} />)}{!room.referenceMedia?.length && !room.references.length && <p>No stored reference media in this read.</p>}</div> : <ManagerRoomReferences room={room} />}
                </article>
              ))}
            </div>
          </Panel>
          <Panel
            title="Configured inventory"
            subtitle="Expected quantities only · current stock is not known"
          >
            <div className="manager-table-wrap">
              <table className="manager-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Expected</th>
                    <th>Unit</th>
                  </tr>
                </thead>
                <tbody>
                  {property.inventory.map((item) => (
                    <tr key={item.id}>
                      <td>{item.name}</td>
                      <td>{item.expected}</td>
                      <td>{item.unit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
          <Panel
            title="Before You Leave"
            subtitle="Property specific configured instructions, not recorded completion answers"
          >
            <ul className="manager-check-list">
              {property.finalChecks.map((check) => (
                <li key={check.id}>
                  <ShieldCheckIcon size={17} />
                  <span>{check.label}</span>
                </li>
              ))}
            </ul>
            {!property.finalChecks.length && <Empty>{live ? "Final instructions are shown in the actual checklist sections above and the existing OPS checklist editor. They are not separately mapped here." : "No final instructions configured."}</Empty>}
          </Panel>
        </>
      )}
    </>
  );
}
function HomesView({ snapshot, navigate }: { snapshot: ManagerSnapshot; navigate: Navigate }) {
  return (
    <>
      <PageHeading
        title="The homes"
        description={snapshot.mode === "ops" ? "Shared RoyalSTR properties, rooms, references and inventory. Authorized changes save through the existing backend here in TenOuttaTen." : "Existing fictional practice properties and their current configuration. No separate property administration is added."}
      />
      <div className="manager-home-grid">
        {snapshot.properties.map((property) => (
          <article key={property.id} className="manager-home-card">
            <SourcePropertyImage property={property} live={snapshot.mode === "ops"} />
            <div>
              <p className="manager-eyebrow">{snapshot.mode === "ops" ? "EXISTING OPS PROPERTY" : "FICTIONAL PRACTICE PROPERTY"}</p>
              <h2>{property.name}</h2>
              <p>{property.address || "Address unavailable"}</p>
              <p>{snapshot.mode === "ops" ? "Current OPS stored property media · not immutable originals" : property.heroMedia ? "Hero saved on this device" : "Sample or stock hero photograph"}</p>
              <p>
                {zoneFor(property)} ·{" "}
                {property.configurationAvailable
                  ? `${property.rooms.length} configured rooms`
                  : "Configuration not available"}
              </p>
              <Link
                to={`${BASE}/homes/${encodeURIComponent(property.id)}`}
                navigate={navigate}
                className="manager-button manager-button-quiet"
              >
                View property configuration <ArrowRightIcon size={16} />
              </Link>
            </div>
          </article>
        ))}
      </div>
      {!snapshot.properties.length && <Empty>{snapshot.mode === "ops" ? "No OPS properties available in this read." : "No practice properties available."}</Empty>}
      <p className="manager-context-note">
        {snapshot.internalTesting === true ? "Actual scoped Seton references and configuration. Stored media are not an immutable original archive. This invitation does not grant property or cleaner administration." : snapshot.mode === "ops" ? "OPS stored files may be compressed. Current references can be replaced; no pristine original or immutable version guarantee exists. Property edits reuse existing OPS administration; sign in at a separate site may be needed. Public origin verification is not authenticated deployment/schema parity." : "Saved hero and reference photographs stay on this device. Bundled samples and stock fallbacks are illustrative only. Seton Social photo controls remain in the existing management screen."}
      </p>
    </>
  );
}
function OpsQcApproval({ job, adapter, mutate, busy, stale }: {
  job: ManagerJob; adapter: ManagerAdapter; mutate: Mutate; busy: boolean; stale: boolean;
}) {
  const [error, setError] = useState("");
  async function approve() {
    if (!window.confirm("Approve this submitted test job’s native OPS QC status? Cleaner readiness, stored evidence and payment status remain unchanged. This does not record a durable QC note or certify guest readiness.")) return;
    setError("");
    const response = await mutate(() => adapter.review({ jobId: job.id, status: "approved", note: "", expectedRevision: job.revision }));
    if (!response.ok) setError(response.error);
  }
  return <div><button type="button" className="manager-button manager-button-quiet" disabled={busy || stale || !job.canReview} onClick={() => void approve()}>Approve cleaning QC</button><FormError error={error} /></div>;
}
function QualityView({
  snapshot,
  filters,
  setFilters,
  now,
  navigate,
  adapter,
  mutate,
  busy,
  stale,
}: {
  snapshot: ManagerSnapshot;
  filters: ManagerFilters;
  setFilters: (filters: ManagerFilters) => void;
  now: number;
  navigate: Navigate;
  adapter: ManagerAdapter;
  mutate: Mutate;
  busy: boolean;
  stale: boolean;
}) {
  const jobs = filteredJobs(snapshot, filters, "submission")
    .filter((job) => !!job.submission || (!!job.native && ["awaiting_qc", "corrections_required", "approved", "not_guest_ready"].includes(job.native.status)))
    .sort(
      (a, b) =>
        (b.submission?.firstSubmittedAt || "").localeCompare(a.submission?.firstSubmittedAt || "") ||
        a.id.localeCompare(b.id),
    );
  return (
    <>
      <PageHeading
        title="Quality control"
        description={snapshot.mode === "ops" ? "Inspect current OPS submissions and native QC status without editing evidence. Cleaner readiness is not manager certification." : "Review original saved submissions without editing cleaner evidence. Approval does not establish property readiness."}
      />
      <div className="manager-notice">
        <ShieldCheckIcon size={20} />
        <div>
          <strong>{snapshot.mode === "ops" ? "Native cleaning QC status" : "Practice review only"}</strong>
          <p>
            {snapshot.internalTesting === true ? "Review actual submitted tests awaiting QC. Approval or corrections use the current native revision and save actual session review notes. Corrections reopen mandatory rooms while preserving evidence. The optional clock is never required. No business, payment or notification action is requested." : snapshot.mode === "ops" ? "Actual submitted jobs awaiting QC can be approved or returned for corrections using native updates guarded by current status and updated_at. Approval does not change cleaner readiness, evidence or payments. Notes entered in job review are appended to existing job instructions as current mutable notes, not immutable QC history. Correction decisions reopen mandatory rooms while preserving evidence. Current submissions and stored files are mutable, not immutable originals." : "Attendance is unverified, submissions and review decisions are local, and readiness remains unknown. Requesting changes does not notify a cleaner or enable a correction journey."}
          </p>
        </div>
      </div>
      <Filters filters={filters} setFilters={setFilters} snapshot={snapshot} dates={false} />
      <p className="manager-context-note">
        {snapshot.mode === "ops" ? `All current submitted dates · ${jobs.length} matching current submission or native QC jobs. Open a job to inspect current stored media, section snapshots, observations and native status.` : `All completion dates · ${jobs.length} matching saved submission${jobs.length === 1 ? "" : "s"}. Open a job to inspect its photographs, checklists, observations and review history.`}
      </p>
      {jobs.length ? (
        <div className="manager-quality-list">
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} snapshot={snapshot} now={now} navigate={navigate}>
              <div className="manager-quality-footer">
                <p>
                  {snapshot.mode === "ops" ? "Current submitted timestamp" : "First submitted"}{" "}
                  {formatManagerTime(
                    job.submission?.firstSubmittedAt || null,
                    zoneFor(propertyFor(snapshot, job)),
                    true,
                  )}{" "}
                  ·{" "}
                  {job.evidenceCount == null
                    ? "Evidence count unavailable"
                    : `${job.evidenceCount} saved evidence ${snapshot.mode === "ops" ? "files" : "photos"}`}
                </p>
                <Link to={jobPath(job)} navigate={navigate} className="manager-button manager-button-quiet">
                  Open evidence and review <ArrowRightIcon size={16} />
                </Link>
                {snapshot.mode === "ops" && job.internalTesting !== true && snapshot.capabilities.qc === "native" && job.canReview && <OpsQcApproval job={job} adapter={adapter} mutate={mutate} busy={busy} stale={stale} />}
              </div>
            </JobCard>
          ))}
        </div>
      ) : (
        <Empty>
          {snapshot.jobs.some((job) => !!job.submission)
            ? "No saved submissions match these filters."
            : snapshot.mode === "ops" ? "No submitted or native QC jobs available in this read." : "No completed practice submissions saved yet. Clock out alone is not a submission."}
        </Empty>
      )}
    </>
  );
}

function feeSummary(jobs: ManagerJob[], mode: "practice" | "ops" = "practice") {
  const totals = new Map<string, number>();
  jobs.forEach((job) => {
    if (job.feeMinor != null) totals.set(job.currency, (totals.get(job.currency) || 0) + job.feeMinor);
  });
  return totals.size
    ? [...totals].map(([currency, amount]) => formatManagerMoney(amount, currency)).join(" · ")
    : mode === "ops" ? "Not recorded" : "Unknown";
}
function csvCell(value: unknown) {
  const raw = value == null ? "" : String(value);
  const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(raw) || /^[\t\r\n]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}
function exportCsv(jobs: ManagerJob[], snapshot: ManagerSnapshot, now: number) {
  const columns = [
    snapshot.mode === "ops" ? "OPS job ID" : "Practice job ID",
    "Property",
    snapshot.mode === "ops" ? "Assigned cleaner" : "Cleaner",
    "Property time zone",
    "Scheduled start ISO",
    snapshot.mode === "ops" ? "Current submitted ISO" : "First submitted ISO",
    snapshot.mode === "ops" ? "Native OPS work status" : "Attendance",
    "Clock in ISO",
    "Clock out ISO",
    "Recorded duration seconds",
    snapshot.mode === "ops" ? "Native OPS QC status" : "QC local",
    "Readiness",
    "Recorded fee minor",
    snapshot.mode === "ops" ? "Currency display convention (not stored ISO field)" : "Currency",
    "Payment",
    "Cancelled",
    "Shortage observations",
    "Issue records",
    "Purchase records",
    "Saved receipt photos",
    ...(snapshot.mode === "ops" ? ["Check in verification", "Check out verification", "Test work (not physical attendance proof)", "Offer status", "Paid at ISO", "Submission/media provenance"] : []),
    ...(snapshot.mode === "ops" ? ["Clock in actor ID", "Clock in actor name", "Clock in current profile role", "Clock out actor ID", "Clock out actor name", "Clock out current profile role"] : []),
  ];
  const rows = jobs.map((job) => [
    job.id,
    propertyName(snapshot, job),
    cleanerName(snapshot, job),
    zoneFor(propertyFor(snapshot, job)),
    job.scheduledStartAt,
    job.submission?.firstSubmittedAt,
    managerWorkStatus(job),
    job.attendance?.startedAt,
    job.attendance?.endedAt,
    job.attendance?.durationSeconds,
    reviewLabel(job),
    managerReadinessLabel(job),
    job.feeMinor === null && snapshot.mode === "ops" ? "Not recorded" : job.feeMinor,
    job.currency,
    snapshot.mode === "ops" ? job.paymentStatus || "Not recorded" : "Unknown",
    job.cancelled ? "Yes" : "No",
    job.inventory.filter((item) => item.low === true).length,
    job.issues.length,
    job.purchases.length,
    job.purchases.reduce((count, purchase) => count + purchase.photoIds.length, 0),
    ...(snapshot.mode === "ops" ? [job.native?.checkinVerification || "Not recorded", job.native?.checkoutVerification || "Not recorded", job.native?.isTest ? "Yes" : "No", job.native?.offerStatus || "Not recorded", job.native?.paidAt || "Not recorded", "Current submitted_at; mutable stored media may be compressed; no guarantee of an immutable first submission"] : []),
    ...(snapshot.mode === "ops" ? workActorCsvFields(job) : []),
  ]);
  const content =
    "\uFEFF" + [columns, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8;" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `royalclean-${snapshot.mode}-${snapshot.mode === "ops" ? "current-submissions" : "completed"}-${new Date(now).toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function ReportsView({
  snapshot,
  filters,
  setFilters,
  now,
  navigate,
}: {
  snapshot: ManagerSnapshot;
  filters: ManagerFilters;
  setFilters: (filters: ManagerFilters) => void;
  now: number;
  navigate: Navigate;
}) {
  const jobs = filteredJobs(snapshot, filters, "submission")
    .filter((job) => !!job.submission)
    .sort(
      (a, b) =>
        b.submission!.firstSubmittedAt.localeCompare(a.submission!.firstSubmittedAt) ||
        a.id.localeCompare(b.id),
    );
  const unknownFees = jobs.filter((job) => job.feeMinor == null).length;
  return (
    <section className="manager-report">
      <PageHeading
        title="Cleaning reports"
        description={snapshot.mode === "ops" ? "Current OPS submitted records, durations and observations. Recorded fees use a CAD convention; they are not historical wages, payroll or payment transfers." : "Completed practice history, recorded hours and saved observations. No estimates, payroll or payment approvals."}
        action={
          <div className="manager-report-actions">
            <button
              type="button"
              className="manager-button manager-button-quiet"
              onClick={() => exportCsv(jobs, snapshot, now)}
              disabled={!jobs.length}
            >
              <DownloadSimpleIcon size={18} />
              {snapshot.mode === "ops" ? "Export OPS CSV" : "Export practice CSV"}
            </button>
            <button type="button" className="manager-button" onClick={() => window.print()}>
              <PrinterIcon size={18} />
              Print report
            </button>
          </div>
        }
      />
      <div className="manager-print-label">
        {snapshot.mode === "ops" ? "TenOuttaTen Clean · Existing OPS records · current submitted timestamps and mutable media · CAD convention, not payroll" : "TenOuttaTen Clean · Practice records on this device · RoyalSTR OPS not connected"}
      </div>
      <Filters filters={filters} setFilters={setFilters} snapshot={snapshot} />
      <p className="manager-context-note">
        Filters:{" "}
        {snapshot.cleaners.find((cleaner) => cleaner.id === filters.cleanerId)?.name || "All cleaners"} ·{" "}
        {snapshot.properties.find((property) => property.id === filters.propertyId)?.name || "All properties"}{" "}
        · {(snapshot.mode === "ops" ? OPS_QC_OPTIONS : QC_OPTIONS).find((option) => option.value === filters.status)?.label || "All submitted outcomes"}.
        Last successful read {formatManagerTime(snapshot.fetchedAt, deviceZone(), true)}.
      </p>
      <p className="manager-context-note">
        {snapshot.mode === "ops" ? "Submission date is the current OPS submitted_at, not immutable history of the first submission, clock out or QC approval." : "Completion date is the first saved final submission, not clock out or QC approval."} Date boundaries apply in each property’s time zone. Range: {filters.from || "All earlier dates"} to{" "}
        {filters.to || "All later dates"}. {jobs.length} matching distinct submitted job
        {jobs.length === 1 ? "" : "s"}.
      </p>
      <div className="manager-metrics manager-metrics-three">
        <Metric
          label="Submitted jobs"
          value={jobs.length}
          description="All matching submitted QC outcomes"
          icon={<ClipboardTextIcon size={18} />}
        />
        <div className="manager-metric">
          <div className="manager-metric-label">
            <ClockIcon size={18} />
            Recorded working duration
          </div>
          <DurationSummary jobs={jobs} />
          <p>{snapshot.mode === "ops" ? "Server timestamps · manual/test verification remains distinct · not a wage calculation" : "Clock segments only · device records are unverified"}</p>
        </div>
        <Metric
          label="Recorded cleaning fees"
          value={feeSummary(jobs, snapshot.mode)}
          description={snapshot.mode === "ops" ? `${unknownFees} jobs with fees not recorded · CAD convention, not historical wages. Native payment status shown per job.` : `${unknownFees} job${unknownFees === 1 ? "" : "s"} with unknown fees · payment status unknown`}
          icon={<ReceiptIcon size={18} />}
        />
      </div>
      <Panel
        title="Completed cleaning history"
        subtitle="One row per submitted job · cancellation does not erase history"
      >
        {jobs.length ? (
          <div className="manager-table-wrap">
            <table className="manager-table manager-report-table">
              <thead>
                <tr>
                  <th scope="col">{snapshot.mode === "ops" ? "Home and assigned cleaner" : "Home and cleaner"}</th>
                  <th scope="col">Schedule and completion</th>
                  <th scope="col">Attendance</th>
                  <th scope="col">Submission and QC</th>
                  <th scope="col">Readiness</th>
                  <th scope="col">Duration and fee</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const zone = zoneFor(propertyFor(snapshot, job));
                  return (
                    <tr key={job.id}>
                      <td>
                        <Link to={jobPath(job)} navigate={navigate} className="manager-text-link">
                          {propertyName(snapshot, job)}
                        </Link>
                        <span>{cleanerName(snapshot, job)}</span>
                        <small>{job.id}</small>
                        {job.cancelled && <span className="manager-status">Cancelled</span>}
                      </td>
                      <td>
                        <span>Scheduled {formatManagerTime(job.scheduledStartAt, zone, true)}</span>
                        <span>
                          Submitted {formatManagerTime(job.submission!.firstSubmittedAt, zone, true)}
                        </span>
                        <small>{zone}</small>
                      </td>
                      <td>
                        <span>In {formatManagerTime(job.attendance?.startedAt ?? null, zone, true)}</span>
                        <span>Out {formatManagerTime(job.attendance?.endedAt ?? null, zone, true)}</span>
                        {snapshot.mode === "ops" && <>
                          <small>Clock in actor: {workActorLabel(job.recordedAttendance?.checkin.actor)}</small>
                          <small>Clock out actor: {workActorLabel(job.recordedAttendance?.checkout.actor)}</small>
                        </>}
                        <small>{snapshot.mode === "ops" ? managerAttendanceLabel(job) : "Device records · unverified"}</small>
                      </td>
                      <td>
                        <span>{snapshot.mode === "ops" ? "Current submission recorded" : "Saved locally"}</span>
                        <span>{reviewLabel(job)}</span>
                      </td>
                      <td>{managerReadinessLabel(job)}</td>
                      <td>
                        <span>{formatManagerDuration(job.attendance?.durationSeconds ?? null)}</span>
                        <span>{job.feeMinor === null && snapshot.mode === "ops" ? "Not recorded" : formatManagerMoney(job.feeMinor, job.currency)}</span>
                        <small>{snapshot.mode === "ops" ? `Payment: ${job.paymentStatus || "Not recorded"} · native OPS status${job.native?.paidAt ? ` · ${formatManagerTime(job.native.paidAt, zone, true)}` : ""}` : "Payment unknown"}</small>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>
            {snapshot.jobs.some((job) => !!job.submission)
              ? "No completed reports match the selected filters. Clear filters to view all submitted history."
              : snapshot.mode === "ops" ? "No current OPS submissions in this read." : "No completed practice submissions saved yet."}
          </Empty>
        )}
      </Panel>
      <SavedObservations jobs={jobs} snapshot={snapshot} navigate={navigate} />
      <div className="manager-sheets-notice">
        <ClipboardTextIcon size={20} />
        <div>
          <strong>Google Sheets · Not configured</strong>
          <p>{snapshot.mode === "ops" ? "No Google Sheets integration is configured. Caller-scoped shared journal records appear on Home; they are not exhaustive operational or rs_* bridge history." : "No reporting integration or shared operational history is connected."}</p>
        </div>
        <button type="button" className="manager-button manager-button-quiet" disabled>
          Not configured
        </button>
      </div>
    </section>
  );
}

export function ManagerWorkspace({
  path,
  navigate,
  now,
  adapter,
  renderDetail,
  onExit,
  registerNavigationGuard,
  sourceMode = "practice",
  internalTesting = false,
  stateOnlyNavigation = false,
  active = true,
  refreshVersion = 0,
  renderManagementContent,
}: ManagerWorkspaceProps) {
  const [snapshot, setSnapshot] = useState<ManagerSnapshot | null>(null);
  const live = (snapshot?.mode || sourceMode) === "ops";
  const internal = snapshot?.internalTesting === true || (!snapshot && internalTesting);
  const modeRef = useRef(snapshot?.mode || sourceMode);
  modeRef.current = snapshot?.mode || sourceMode;
  const [loading, setLoading] = useState(true);
  const [readError, setReadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine !== false);
  const [saveNotice, setSaveNotice] = useState("");
  const mounted = useRef(true);
  const fetching = useRef<number | null>(null);
  const mutation = useRef(false);
  const sequence = useRef(0);
  const lastListPath = useRef(BASE);
  const dateDefaultsReady = useRef(false);
  const calendarGuard = useRef<(() => boolean) | null>(null);
  const managementDirty = useRef(false);
  const configurationDirty = useRef(false);
  const resetDirty = useRef(false);
  const calendarGuardSource = useRef<(() => boolean) | null>(null);
  const setManagementDirty = useCallback((dirty: boolean) => { managementDirty.current = dirty; }, []);
  const setConfigurationDirty = useCallback((dirty: boolean) => { configurationDirty.current = dirty; }, []);
  const setResetDirty = useCallback((dirty: boolean) => { resetDirty.current = dirty; }, []);
  const today = managerDateKey(new Date(now).toISOString(), deviceZone());
  const [calendarFilters, setCalendarFilters] = useState<ManagerFilters>({ ...EMPTY_FILTERS });
  const [qualityFilters, setQualityFilters] = useState<ManagerFilters>({
    ...EMPTY_FILTERS,
    status: "pending",
  });
  const [reportFilters, setReportFilters] = useState<ManagerFilters>(() => recentFilters(now));
  const [selectedDay, setSelectedDay] = useState(today);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [cleanerSearch, setCleanerSearch] = useState("");
  const [rosterStatus, setRosterStatus] = useState("");
  const route = path.replace(/\/$/, "").split("?")[0];
  const relative = route.slice(BASE.length).split("/").filter(Boolean);
  const isDetail = relative[0] === "jobs" && !!relative[1];
  const section: ManagerSection = SECTIONS.some((item) => item.id === relative[0])
    ? (relative[0] as ManagerSection)
    : "home";
  const title = SECTIONS.find((item) => item.id === section)?.label || "Home";
  useEffect(() => {
    if (!isDetail) lastListPath.current = route;
  }, [route, isDetail]);
  useEffect(() => {
    const nextTitle = `TenOuttaTen Clean · Manager ${isDetail ? "Job details" : title}`;
    let current = true;
    document.title = nextTitle;
    queueMicrotask(() => {
      if (current) document.title = nextTitle;
    });
    return () => {
      current = false;
    };
  }, [route, title, isDetail]);
  useEffect(() => {
    if (!snapshot || dateDefaultsReady.current) return;
    const zone = zoneFor(snapshot.properties[0]);
    const propertyToday = managerDateKey(new Date(now).toISOString(), zone);
    setSelectedDay(propertyToday);
    setMonth(propertyToday.slice(0, 7));
    setReportFilters(snapshot.internalTesting === true ? { ...EMPTY_FILTERS } : recentFilters(now, zone));
    dateDefaultsReady.current = true;
  }, [snapshot, now]);
  const registerCalendarGuard = useCallback<RegisterGuard>(
    (guard) => {
      calendarGuardSource.current = guard;
    },
    [],
  );
  useEffect(() => {
    const guard = Object.assign(() => {
      if (mutation.current) return false;
      if (calendarGuardSource.current && !calendarGuardSource.current()) return false;
      if (configurationDirty.current || resetDirty.current) { window.alert("Close or finish the current property configuration or reset preview before leaving."); return false; }
      if (managementDirty.current && !window.confirm("A management form or credential outcome is unsaved. Leave this view? No write will be retried automatically.")) return false;
      return true;
    }, { hasUnsavedChanges: () => mutation.current || managementDirty.current || configurationDirty.current || resetDirty.current || !!calendarGuardSource.current && ((calendarGuardSource.current as (() => boolean) & { hasUnsavedChanges?: () => boolean }).hasUnsavedChanges?.() ?? true) });
    calendarGuard.current = guard; registerNavigationGuard?.(guard);
    return () => { calendarGuard.current = null; registerNavigationGuard?.(null); };
  }, [registerNavigationGuard]);

  const refresh = useCallback(async () => {
    if (fetching.current !== null || mutation.current) return;
    const request = ++sequence.current;
    fetching.current = request;
    setLoading(true);
    try {
      const result = await adapter.getSnapshot();
      if (!mounted.current || request !== sequence.current) return;
      if (result.ok) {
        setSnapshot({ ...result.value, jobs: distinctJobs(result.value.jobs) });
        setReadError("");
      } else {
        if (result.code === "auth" && modeRef.current === "ops") setSnapshot(null);
        setReadError(result.error);
      }
    } catch (cause) {
      if (mounted.current && request === sequence.current)
        setReadError(
          cause instanceof Error ? cause.message : sourceMode === "ops" ? "OPS records could not be read. Please retry." : "Practice records could not be read. Please retry.",
        );
    } finally {
      if (fetching.current === request) fetching.current = null;
      if (mounted.current && request === sequence.current) setLoading(false);
    }
  }, [adapter, sourceMode]);
  useEffect(() => {
    mounted.current = true;
    if (active) void refresh();
    const update = () => {
      if (active && document.visibilityState !== "hidden") void refresh();
    };
    const connection = () => {
      setOnline(navigator.onLine !== false);
      update();
    };
    const visibility = () => {
      if (document.visibilityState === "visible") update();
    };
    const timer = window.setInterval(update, internal ? 3000 : live ? 30000 : 3000);
    window.addEventListener("storage", update);
    window.addEventListener("focus", update);
    window.addEventListener("royalclean:media-change", update);
    window.addEventListener("royalclean:practice-change", update);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      mounted.current = false;
      ++sequence.current;
      fetching.current = null;
      window.clearInterval(timer);
      window.removeEventListener("storage", update);
      window.removeEventListener("focus", update);
      window.removeEventListener("royalclean:media-change", update);
      window.removeEventListener("royalclean:practice-change", update);
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [refresh, live, internal, active]);
  useEffect(() => { if (active) void refresh(); }, [active, refreshVersion, refresh]);
  const mutate: Mutate = async (operation) => {
    if (mutation.current)
      return {
        ok: false,
        code: "conflict",
        error: "A save is already being verified. Wait before trying again.",
      };
    if (readError)
      return {
        ok: false,
        code: "storage",
        error: "Records may be stale. Refresh successfully before saving. Your form has been kept.",
      };
    if (!online)
      return {
        ok: false,
        code: "unsupported",
        error:
          "Offline saves are unavailable. Reconnect and refresh before retrying. Your input is kept; no write is queued.",
      };
    mutation.current = true;
    ++sequence.current;
    setBusy(true);
    setLoading(false);
    setSaveNotice("");
    try {
      const result = await operation();
      if (result.ok && mounted.current) {
        setSnapshot({ ...result.value, jobs: distinctJobs(result.value.jobs) });
        setReadError("");
        setSaveNotice(
          live ? opsWriteNotice(result.value) || "OPS test job change saved. Inspect the current native status; reservations and payments were not changed." : "Practice schedule change durably saved on this device. No live reservation was changed and no notification was sent.",
        );
      } else if (!result.ok && mounted.current) {
        const partial = opsSavedPartial(result);
        if (result.code === "auth" && live) {
          setSnapshot(null);
          setReadError(result.error);
        } else if (partial?.snapshot) {
          setSnapshot({ ...partial.snapshot, jobs: distinctJobs(partial.snapshot.jobs) });
        } else if (live && (partial || result.code === "storage" || result.code === "conflict")) {
          setReadError("Refresh current OPS records before another save. The previous operation may have saved; no automatic retry will run.");
        }
        if (partial) setSaveNotice(result.error);
      }
      return result;
    } catch (cause) {
      return {
        ok: false,
        code: "storage",
        error:
          cause instanceof Error
            ? cause.message
            : "The save could not be verified. Refresh before retrying; retain the manual job UUID and never automatically retry an offer.",
      };
    } finally {
      mutation.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const go: Navigate = (next) => {
    if (mutation.current) return;
    if (!registerNavigationGuard && calendarGuard.current && !calendarGuard.current()) return;
    navigate(next);
  };
  const exit = () => {
    if (mutation.current) return;
    if (!registerNavigationGuard && calendarGuard.current && !calendarGuard.current()) return;
    onExit();
  };
  const refreshDetail = () => {
    void refresh();
  };
  let content: ReactNode;
  if (!snapshot)
    content = readError ? (
      <div className="manager-load-state">
        <WarningCircleIcon size={34} />
        <h1>{live ? "OPS records unavailable" : "Practice records unavailable"}</h1>
        <p>{readError}</p>
        <button className="manager-button" type="button" onClick={() => void refresh()} disabled={loading}>
          <ArrowsClockwiseIcon size={18} />
          Retry loading records
        </button>
      </div>
    ) : (
      <div className="manager-load-state" role="status">
        <SpinnerGapIcon className="manager-spin" size={32} />
        <h1>{live ? "Loading OPS records" : "Loading practice records"}</h1>
        <p>{internal ? "Reading shared native test records authorized by this invitation, directly from the server." : live ? "Reading existing OPS records with this authenticated admin session." : "Reading the records saved on this device."}</p>
      </div>
    );
  else if (isDetail) {
    let id = "";
    try {
      id = decodeURIComponent(relative[1]);
    } catch {
      /* Invalid route is shown as unavailable. */
    }
    const job = snapshot.jobs.find((record) => record.id === id);
    content = (
      <>
        <Link to={lastListPath.current} navigate={go} className="manager-back-link">
          <ArrowLeftIcon size={17} />
          Back to {lastListPath.current === BASE ? "Home" : "previous view"}
        </Link>
        {job ? (
          renderDetail(job, snapshot, refreshDetail)
        ) : (
          <Empty>{live ? "This job is not available in the OPS read. Refresh to check again." : "This job is not available in the saved practice records. Refresh to check again."}</Empty>
        )}
      </>
    );
  } else if (section === "calendar")
    content = (
      <CalendarView
        snapshot={snapshot}
        now={now}
        navigate={go}
        adapter={adapter}
        mutate={mutate}
        busy={busy}
        stale={!!readError || !online}
        filters={calendarFilters}
        setFilters={setCalendarFilters}
        day={selectedDay}
        setDay={setSelectedDay}
        month={month}
        setMonth={setMonth}
        registerNavigationGuard={registerCalendarGuard}
      />
    );
  else if (section === "cleaners") {
    let id = "";
    try {
      id = relative[1] ? decodeURIComponent(relative[1]) : "";
    } catch {
      id = "invalid";
    }
    const cleaner = snapshot.cleaners.find((record) => record.id === id);
    content =
      id && !cleaner ? (
        <>
          <Link to={`${BASE}/cleaners`} navigate={go} className="manager-back-link">
            <ArrowLeftIcon size={17} />
            Back to cleaners
          </Link>
          <Empty>{live ? "This OPS profile is unavailable." : "This practice cleaner profile is unavailable."}</Empty>
        </>
      ) : (
        <CleanerView
          snapshot={snapshot}
          cleaner={cleaner}
          navigate={go}
          now={now}
          search={cleanerSearch}
          setSearch={setCleanerSearch}
          rosterStatus={rosterStatus}
          setRosterStatus={setRosterStatus}
        />
      );
  } else if (section === "homes") {
    let id = "";
    try {
      id = relative[1] ? decodeURIComponent(relative[1]) : "";
    } catch {
      id = "invalid";
    }
    const property = snapshot.properties.find((record) => record.id === id);
    content = id ? (
      property ? (
        <><PropertyConfiguration property={property} navigate={go} sourceMode={snapshot.mode} internalTesting={snapshot.internalTesting === true} photoEditable={Boolean(adapter.management && adapter.nativeClient && !snapshot.internalTesting)} />
        {adapter.management && adapter.nativeClient && !snapshot.internalTesting && <NativePropertyConfiguration key={property.id} client={adapter.nativeClient} propertyId={property.id} onSaved={refreshDetail} onDirtyChange={setConfigurationDirty} />}</>
      ) : (
        <>
          <Link to={`${BASE}/homes`} navigate={go} className="manager-back-link">
            <ArrowLeftIcon size={17} />
            Back to homes
          </Link>
          <Empty>{live ? "This OPS property is unavailable." : "This practice property is unavailable."}</Empty>
        </>
      )
    ) : (
      <HomesView snapshot={snapshot} navigate={go} />
    );
  } else if (section === "quality")
    content = (
      <QualityView
        snapshot={snapshot}
        filters={qualityFilters}
        setFilters={setQualityFilters}
        now={now}
        navigate={go}
        adapter={adapter}
        mutate={mutate}
        busy={busy}
        stale={!!readError || !online}
      />
    );
  else if (section === "reports")
    content = (
      <ReportsView
        snapshot={snapshot}
        filters={reportFilters}
        setFilters={setReportFilters}
        now={now}
        navigate={go}
      />
    );
  else content = <HomeView snapshot={snapshot} now={now} navigate={go} />;
  return (
    <StateOnlyNavigationContext.Provider value={stateOnlyNavigation}>
    <RouteBaseContext.Provider value={internal ? BASE : live ? "/clean/ops" : BASE}>
    <div className={`manager-shell ${isDetail ? "manager-shell-detail" : section === "reports" ? "manager-shell-report" : ""}`}>
      <a href="#manager-main" className="manager-skip-link">
        Skip to manager content
      </a>
      <aside className="manager-sidebar">
        <div className="manager-brand">
          <img src="/clean/assets/royalclean-app-icon.webp" alt="" width="38" height="38" />
          <BrandWordmark />
        </div>
        <p className="manager-sidebar-label">{internal ? "OPERATIONS · INTERNAL TESTING" : live ? "OPERATIONS · OPS" : "OPERATIONS · PRACTICE"}</p>
        <nav aria-label="Manager sections">
          {SECTIONS.map((item) => (
            <Link
              key={item.id}
              to={sectionPath(item.id)}
              navigate={go}
              current={!isDetail && section === item.id}
              className={`manager-nav-link ${!isDetail && section === item.id ? "manager-nav-active" : ""}`}
            >
              <item.icon size={21} weight={!isDetail && section === item.id ? "duotone" : "regular"} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="manager-sidebar-bottom">
          <div>
            <ShieldCheckIcon size={21} />
            <p>
              {internal ? "Shared internal Manager dashboard" : live ? "TenOuttaTen manager workspace" : "Local manager preview"}<span>{internal ? "Invitation capability · not a production admin" : live ? "Active admin · native cleaning controls" : "No authenticated OPS manager access"}</span>
            </p>
          </div>
          <button type="button" onClick={exit} disabled={busy} className="manager-nav-link">
            <SignOutIcon size={20} />
            {internal ? "Back to all six applications" : "Exit to cleaner workspace"}
          </button>
        </div>
      </aside>
      <div className="manager-workspace">
        <header className="manager-header">
          <div>
            <p className="manager-eyebrow">TENOUTTATEN CLEAN OPERATIONS</p>
            <strong>{isDetail ? live ? "OPS job details" : "Practice job details" : title}</strong>
          </div>
          <div className="manager-header-actions">
            <div className="manager-header-clock">
              <time dateTime={new Date(now).toISOString()}>
                {new Intl.DateTimeFormat("en", {
                  hour: "numeric",
                  minute: "2-digit",
                  second: "2-digit",
                }).format(new Date(now))}
              </time>
              <small>Device clock · {deviceZone()}</small>
            </div>
            <span className="manager-source-badge">{internal ? "Shared internal test records" : live ? "Existing OPS" : "Local practice"}</span>
            <button
              type="button"
              className="manager-icon-button"
              onClick={() => void refresh()}
              disabled={loading || busy}
              aria-label={live ? "Refresh OPS records" : "Refresh practice records"}
            >
              <ArrowsClockwiseIcon size={20} className={loading ? "manager-spin" : ""} />
            </button>
            <button
              type="button"
              className="manager-mobile-exit manager-icon-button"
              disabled={busy}
              onClick={exit}
              aria-label="Exit to cleaner workspace"
            >
              <SignOutIcon size={20} />
            </button>
          </div>
        </header>
        <div className="manager-practice-banner">
          <InfoIcon size={17} />
          <span>{internal ? "Actual shared test jobs for this invitation · not physical attendance or production administration · no payments or guest messaging" : live ? "Actual native cleaning management · booking records protected · no payments or guest messaging" : "Practice records on this device · RoyalSTR OPS not connected"}</span>
        </div>
        <nav className="manager-mobile-nav" aria-label="Manager sections">
          {SECTIONS.map((item) => (
            <Link
              key={item.id}
              to={sectionPath(item.id)}
              navigate={go}
              current={!isDetail && section === item.id}
              className={`manager-mobile-nav-link ${!isDetail && section === item.id ? "manager-nav-active" : ""}`}
            >
              <item.icon size={21} weight={!isDetail && section === item.id ? "duotone" : "regular"} />
              <span>{item.id === "quality" ? "Quality" : item.label}</span>
            </Link>
          ))}
        </nav>
        <main id="manager-main" className="manager-main" tabIndex={-1}>
          <div className="manager-freshness">
            <span>
              {snapshot
                ? `Last successful read ${formatManagerTime(snapshot.fetchedAt, deviceZone(), true)} · ${internal ? "shared invitation server read · not an atomic snapshot of all tables" : live ? "authenticated OPS read · not an atomic snapshot of all tables" : "no authenticated OPS manager access"}`
                : internal ? "No successful shared test read yet" : live ? "No successful OPS read yet · active admin authorization required" : "No successful read yet · no authenticated OPS manager access"}
            </span>
            <span>
              {busy ? live ? "Verifying OPS test save…" : "Verifying practice save…" : loading ? "Refreshing…" : internal ? "Auto refresh every 3 seconds while visible" : live ? "Auto refresh every 30 seconds" : "Auto refresh every 3 seconds"}
            </span>
          </div>
          {!online && (
            <div className="manager-notice" role="status">
              <InfoIcon size={20} />
              <div>
                <strong>{live ? "Offline · previously read OPS records only" : "Offline · local records only"}</strong>
                <p>
                  {live ? "Previously read OPS records may remain visible in memory and may be stale. Reconnect and refresh before saving. No action is queued or business data persisted locally." : "Previously read records may remain visible. Practice schedule writes are disabled. Reconnect and refresh before saving; no action is queued."}
                </p>
              </div>
            </div>
          )}
          {readError && snapshot && (
            <div className="manager-stale-alert" role="alert">
              <WarningCircleIcon size={20} />
              <div>
                <strong>{live ? "Showing previously read OPS records · may be stale" : "Showing previously read practice records · may be stale"}</strong>
                <p>{readError} {live ? "This stale read is held only in memory. OPS test edits are paused until a successful refresh; no write is queued." : "Schedule edits are paused until a successful refresh."}</p>
              </div>
              <button
                type="button"
                className="manager-button manager-button-quiet"
                onClick={() => void refresh()}
                disabled={loading || busy}
              >
                Retry refresh
              </button>
            </div>
          )}
          {saveNotice && (
            <div className="manager-notice manager-save-notice" role="status">
              <CheckCircleIcon size={20} />
              <p>{saveNotice}</p>
              <button
                type="button"
                className="manager-button manager-button-quiet"
                onClick={() => setSaveNotice("")}
              >
                Dismiss
              </button>
            </div>
          )}
          {live && snapshot ? <details className="manager-ops-limits">
            <summary>OPS data and evidence limits</summary>
            {snapshot.warnings.map((warning, index) => <p key={`${warning}/${index}`}>{warning}</p>)}
          </details> : snapshot?.warnings.map((warning, index) => (
            <p key={`${warning}/${index}`} className="manager-data-warning">
              <WarningCircleIcon size={16} />
              {warning}
            </p>
          ))}
          {snapshot && adapter.management && !snapshot.internalTesting && (section === "homes" || section === "cleaners") && !isDetail && <NativeManagementControls key={section} management={adapter.management} snapshot={snapshot} section={section} busy={busy} stale={!!readError || !online} mutate={mutate} onDirtyChange={setManagementDirty} />}
          {snapshot && adapter.management && !snapshot.internalTesting && renderManagementContent?.(snapshot, refreshDetail)}
          {content}
          {snapshot && adapter.management && adapter.nativeClient && !snapshot.internalTesting && section === "home" && !isDetail && <InternalTestReset client={adapter.nativeClient} onReset={refreshDetail} onDirtyChange={setResetDirty} />}
        </main>
      </div>
    </div>
    </RouteBaseContext.Provider>
    </StateOnlyNavigationContext.Provider>
  );
}
