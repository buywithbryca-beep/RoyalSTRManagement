import { useCallback, useEffect, useRef, useState } from "react";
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
} from "./helpers";
import { ManagerPropertyImage, ManagerRoomReferences } from "./ManagerPropertyMedia";
import "./manager.css";

export interface ManagerWorkspaceProps {
  path: string;
  navigate: (path: string) => void;
  now: number;
  adapter: ManagerAdapter;
  renderDetail: (job: ManagerJob, snapshot: ManagerSnapshot, refresh: () => void) => ReactNode;
  onExit: () => void;
  registerNavigationGuard?: (guard: (() => boolean) | null) => void;
}

type Navigate = ManagerWorkspaceProps["navigate"];
type RegisterGuard = NonNullable<ManagerWorkspaceProps["registerNavigationGuard"]>;
type Mutate = (
  operation: () => Promise<ManagerResult<ManagerSnapshot>>,
) => Promise<ManagerResult<ManagerSnapshot>>;
const BASE = "/clean/manager";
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
  if (!job.submission) return "No submission";
  if (!job.review || job.review.status === "pending") return "Awaiting review";
  return job.review.status === "approved" ? "Approved locally" : "Changes requested locally";
}
function statusMatches(job: ManagerJob, status: string) {
  if (!status) return true;
  if (status === "pending") return !!job.submission && (!job.review || job.review.status === "pending");
  if (status === "approved" || status === "changes_requested")
    return !!job.submission && job.review?.status === status;
  if (status === "cancelled") return job.cancelled;
  if (job.cancelled) return false;
  if (status === "completed") return !!job.submission;
  if (status === "active") return !!job.attendance && !job.attendance.endedAt;
  if (status === "clocked_out") return !!job.attendance?.endedAt && !job.submission;
  if (status === "scheduled") return !job.attendance && !job.submission;
  return true;
}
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
  function click(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  }
  return (
    <a href={to} onClick={click} className={className} aria-current={current ? "page" : undefined} {...rest}>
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
        {job.attendance
          ? job.attendance.endedAt
            ? "Clocked out · unverified"
            : "Clocked in · unverified"
          : "Not recorded"}
      </span>
      <span>
        <small>Submission</small>
        {job.submission ? "Saved locally" : "Not submitted"}
      </span>
      <span>
        <small>Quality control</small>
        {reviewLabel(job)}
      </span>
      <span>
        <small>Readiness</small>Unknown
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
  const active = !job.cancelled && !!job.attendance && !job.attendance.endedAt;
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
        {job.source === "manual" && <span>Manual practice clean</span>}
      </div>
      {isManagerLate(job, now) && (
        <p className="manager-provisional">
          <WarningCircleIcon size={16} />
          Not checked in · provisional against the device schedule
        </p>
      )}
      {active && (
        <div className="manager-active-row">
          <span className="manager-timer">
            <ClockIcon size={18} />
            {formatManagerDuration(seconds)}
          </span>
          <span>Device timer · unverified attendance</span>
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
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      {dates && (
        <fieldset className="manager-date-range">
          <legend>{dateBasis}</legend>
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
                    <p>Contact the responsible person yourself. Practice mode does not notify anyone.</p>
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
                    {propertyName(snapshot, job)} · {purchase.quantity} recorded ·{" "}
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
  const active = jobs.filter((job) => !job.cancelled && job.attendance && !job.attendance.endedAt);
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
        description="A clear view of the practice schedule and records saved on this device."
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
          label="Arrived today"
          value={arrivedToday.length}
          description="Recorded clock in · not verified"
          icon={<CheckCircleIcon size={18} />}
        />
        <Metric
          label="Not checked in"
          value={today.filter((job) => isManagerLate(job, now)).length}
          description="Provisional · device schedule only"
          icon={<WarningCircleIcon size={18} />}
        />
        <Metric
          label="Awaiting review"
          value={pending.length}
          description="Saved submissions · all dates"
          icon={<ShieldCheckIcon size={18} />}
          action={
            <Link to={`${BASE}/quality`} navigate={navigate} className="manager-text-link">
              Review queue <ArrowRightIcon size={14} />
            </Link>
          }
        />
      </div>
      <p className="manager-context-note">
        “Not checked in” means the saved start time has passed without a recorded clock in. No grace policy or
        responsibility is inferred. No real attendance is verified here.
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
              <Empty>No practice cleans scheduled today. Open Calendar to browse other dates.</Empty>
            )}
          </Panel>
          <Panel
            title="Active cleaning sessions"
            subtitle="All dates · live elapsed device time, not verified working hours"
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
            subtitle="Saved practice schedule only · Hospitable not connected"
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
                      <p>Readiness unknown · {reviewLabel(job)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No future guest arrivals in the saved practice schedule.</Empty>
            )}
          </Panel>
          <Panel
            title="Local notification feed"
            subtitle="Device records only · not real notifications or proof of delivery"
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
                          · local only
                        </p>
                        <Link
                          to={`${BASE}/jobs/${encodeURIComponent(event.jobId)}`}
                          navigate={navigate}
                          className="manager-text-link"
                        >
                          Open saved job
                        </Link>
                      </div>
                    </li>
                  ))}
              </ul>
            ) : (
              <Empty>No saved attendance or completion events. This feed does not send alerts.</Empty>
            )}
          </Panel>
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
      setError("Choose an active practice cleaner.");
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
        `Cancel the practice clean at ${propertyName(snapshot, job)}? This changes only the saved schedule on this device. It does not cancel a Hospitable reservation or notify a cleaner.`,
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
      setError(response.error);
      return;
    }
    const current = response.value.jobs.find((record) => record.id === job.id);
    if (current) setRevision(current.revision);
    setResult(
      kind === "cancel"
        ? "Practice cancellation saved on this device."
        : kind === "schedule"
          ? "Practice start time saved on this device."
          : "Practice assignment saved on this device.",
    );
  }
  return (
    <div className="manager-schedule-editor">
      <div className="manager-panel-heading">
        <h3>Edit practice schedule</h3>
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
        Schedule records only. These edits do not enable another cleaner journey, send notifications or change
        live reservations.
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
                .filter((cleaner) => cleaner.active || cleaner.id === job.cleanerId)
                .map((cleaner) => (
                  <option key={cleaner.id} value={cleaner.id} disabled={!cleaner.active}>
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
            Save practice assignment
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
          Save practice start time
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
        Cancel this practice clean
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
      setError(response.error);
      return;
    }
    const prior = new Set(snapshot.jobs.map((job) => job.id));
    setSavedId(response.value.jobs.find((job) => !prior.has(job.id))?.id || "saved");
  }
  return (
    <Panel
      title="Create a manual practice clean"
      subtitle="A local schedule record only · not a live assignment"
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
              .filter((cleaner) => cleaner.active)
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
          End · optional
          <input
            type="datetime-local"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            disabled={busy || !!savedId}
          />
        </label>
        <label className="manager-form-wide">
          Practice assignment note
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            maxLength={2000}
            disabled={busy || !!savedId}
          />
        </label>
        <p className="manager-form-wide manager-muted">
          Times use the selected property’s time zone. This does not change the protected Seton Social cleaner
          workflow or enable cleaning screens for other practice appointments.
        </p>
        <div className="manager-form-wide">
          <FormError error={error} />
          {savedId ? (
            <p role="status" className="manager-form-success">
              <CheckCircleIcon size={18} />
              Manual practice clean durably saved on this device. Open its scheduled day to view it.
            </p>
          ) : (
            <button className="manager-button" disabled={busy || stale}>
              {busy ? "Saving practice record…" : "Create practice clean"}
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
        window.alert("The practice save is being verified. Keep this view open until it finishes.");
        return false;
      }
      if (!formDirty.current.manual && !formDirty.current.schedule) return true;
      const accepted = window.confirm(
        "Your practice schedule form has unsaved or failed inputs. Leave this view and discard those inputs?",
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
    registerNavigationGuard(guard);
    window.addEventListener("beforeunload", protectUnload);
    return () => {
      registerNavigationGuard(null);
      window.removeEventListener("beforeunload", protectUnload);
    };
  }, [registerNavigationGuard]);
  function discardForm(kind: "manual" | "schedule") {
    if (busyRef.current) return false;
    return (
      !formDirty.current[kind] ||
      window.confirm(
        "Discard the unsaved or failed inputs in this practice form? No new save will be attempted.",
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
        description="Browse the saved practice schedule, then assign or adjust a local appointment."
        action={
          <button
            type="button"
            className="manager-button"
            onClick={() => setManualOpen(true)}
            disabled={busy || stale}
          >
            <PlusIcon size={18} />
            Manual practice clean
          </button>
        }
      />
      <div className="manager-notice">
        <InfoIcon size={20} />
        <div>
          <strong>Live Hospitable schedule not connected</strong>
          <p>
            Reservation changes and cancellations are not imported here. Live integration is blocked until the
            existing OPS source, public key and approved test identities are available. No import or sync is
            simulated.
          </p>
        </div>
      </div>
      <Filters
        filters={filters}
        setFilters={changeFilters}
        snapshot={snapshot}
        dates={false}
        statusOptions={WORK_OPTIONS}
        statusLabel="Work status"
      />
      {manualOpen && (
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
                  aria-label={`${dateLabel(key, { month: "long", day: "numeric", year: "numeric" })}, ${scheduled.length} practice jobs`}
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
            Today uses {calendarZone}. Calendar contains local practice records only. Cancelled jobs remain
            visible when included by the work filter.
          </p>
        </Panel>
        <Panel
          title={dateLabel(day, { weekday: "long", month: "long", day: "numeric" })}
          subtitle={`${agenda.length} matching practice job${agenda.length === 1 ? "" : "s"}`}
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
                  {job.canEditSchedule && !job.cancelled ? (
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
                          : "Assign or edit practice schedule"}
                    </button>
                  ) : (
                    <p className="manager-muted">
                      {job.id === "practice-willow"
                        ? "Protected Seton Social practice workflow · active, submitted or cancelled records cannot be edited"
                        : "This practice record cannot be edited"}
                    </p>
                  )}
                  {editing === job.id && (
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
          description={`${cleaner.active ? "Active" : "Inactive"} practice cleaner · fictional profile, not an authorized OPS account`}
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
            description="Distinct local submissions · all dates"
            icon={<ClipboardTextIcon size={18} />}
          />
          <div className="manager-metric">
            <div className="manager-metric-label">
              <ClockIcon size={18} />
              Recorded working duration
            </div>
            <DurationSummary jobs={jobs} />
            <p>Device attendance only · unverified</p>
          </div>
          <Metric
            label="Fees and payments"
            value="Unknown"
            description="OPS fees and payment records not connected"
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
                      Fee <strong>{formatManagerMoney(job.feeMinor, job.currency)}</strong>
                    </span>
                    <span>
                      Payment <strong>Unknown</strong>
                    </span>
                  </div>
                </JobCard>
              ))}
            </div>
          ) : (
            <Empty>No practice jobs attributed to this cleaner.</Empty>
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
        description="Fictional practice profiles and their saved history. This is not an authenticated manager roster."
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
                    {cleaner.active ? "Active" : "Inactive"}
                  </span>
                </div>
                <h2>{cleaner.name}</h2>
                <p>{cleaner.note || "Practice profile"}</p>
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
            : "No practice cleaner profiles available."}
        </Empty>
      )}
    </>
  );
}
function PropertyConfiguration({ property, navigate }: { property: ManagerProperty; navigate: Navigate }) {
  return (
    <>
      <Link to={`${BASE}/homes`} navigate={navigate} className="manager-back-link">
        <ArrowLeftIcon size={17} />
        Back to homes
      </Link>
      <PageHeading
        title={property.name}
        description="Current fictional property configuration · read only here, not historical submission evidence"
        action={
          property.configurationAvailable ? (
            <Link to="/clean/management" navigate={navigate} className="manager-button">
              Open existing photo controls <ArrowRightIcon size={16} />
            </Link>
          ) : undefined
        }
      />
      <div className="manager-property-hero">
        <ManagerPropertyImage property={property} />
        <div>
          <h2>{property.name}</h2>
          <p>{property.address || "Address unavailable"}</p>
          <p>
            {zoneFor(property)}
            {!property.timeZone ? " · UTC fallback" : ""}
          </p>
          <p>
            {property.heroMedia
              ? "Hero photograph saved on this device · not uploaded to OPS"
              : "User supplied sample or stock hero · not a verified property photograph"}
          </p>
          <p>Fictional practice property · not verified RoyalSTR property records</p>
        </div>
      </div>
      {!property.configurationAvailable ? (
        <Empty>
          Room, checklist, inventory and final instruction configuration is not available for this practice
          property. No configuration has been invented.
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
                  <ManagerRoomReferences room={room} />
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
            {!property.finalChecks.length && <Empty>No final instructions configured.</Empty>}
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
        description="Existing fictional practice properties and their current configuration. No separate property administration is added."
      />
      <div className="manager-home-grid">
        {snapshot.properties.map((property) => (
          <article key={property.id} className="manager-home-card">
            <ManagerPropertyImage property={property} />
            <div>
              <p className="manager-eyebrow">FICTIONAL PRACTICE PROPERTY</p>
              <h2>{property.name}</h2>
              <p>{property.address || "Address unavailable"}</p>
              <p>{property.heroMedia ? "Hero saved on this device" : "Sample or stock hero photograph"}</p>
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
      {!snapshot.properties.length && <Empty>No practice properties available.</Empty>}
      <p className="manager-context-note">
        Saved hero and reference photographs stay on this device. Bundled samples and stock fallbacks are illustrative only.
        Seton Social photo controls remain in the existing management screen.
      </p>
    </>
  );
}
function QualityView({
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
  return (
    <>
      <PageHeading
        title="Quality control"
        description="Review original saved submissions without editing cleaner evidence. Approval does not establish property readiness."
      />
      <div className="manager-notice">
        <ShieldCheckIcon size={20} />
        <div>
          <strong>Practice review only</strong>
          <p>
            Attendance is unverified, submissions and review decisions are local, and readiness remains
            unknown. Requesting changes does not notify a cleaner or enable a correction journey.
          </p>
        </div>
      </div>
      <Filters filters={filters} setFilters={setFilters} snapshot={snapshot} dates={false} />
      <p className="manager-context-note">
        All completion dates · {jobs.length} matching saved submission{jobs.length === 1 ? "" : "s"}. Open a
        job to inspect its photographs, checklists, observations and review history.
      </p>
      {jobs.length ? (
        <div className="manager-quality-list">
          {jobs.map((job) => (
            <JobCard key={job.id} job={job} snapshot={snapshot} now={now} navigate={navigate}>
              <div className="manager-quality-footer">
                <p>
                  First submitted{" "}
                  {formatManagerTime(
                    job.submission!.firstSubmittedAt,
                    zoneFor(propertyFor(snapshot, job)),
                    true,
                  )}{" "}
                  ·{" "}
                  {job.evidenceCount == null
                    ? "Evidence count unavailable"
                    : `${job.evidenceCount} saved evidence photos`}
                </p>
                <Link to={jobPath(job)} navigate={navigate} className="manager-button manager-button-quiet">
                  Open evidence and review <ArrowRightIcon size={16} />
                </Link>
              </div>
            </JobCard>
          ))}
        </div>
      ) : (
        <Empty>
          {snapshot.jobs.some((job) => !!job.submission)
            ? "No saved submissions match these filters."
            : "No completed practice submissions saved yet. Clock out alone is not a submission."}
        </Empty>
      )}
    </>
  );
}

function feeSummary(jobs: ManagerJob[]) {
  const totals = new Map<string, number>();
  jobs.forEach((job) => {
    if (job.feeMinor != null) totals.set(job.currency, (totals.get(job.currency) || 0) + job.feeMinor);
  });
  return totals.size
    ? [...totals].map(([currency, amount]) => formatManagerMoney(amount, currency)).join(" · ")
    : "Unknown";
}
function csvCell(value: unknown) {
  const raw = value == null ? "" : String(value);
  const safe = /^[\s\u0000-\u001f]*[=+@-]/.test(raw) || /^[\t\r\n]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}
function exportCsv(jobs: ManagerJob[], snapshot: ManagerSnapshot, now: number) {
  const columns = [
    "Practice job ID",
    "Property",
    "Cleaner",
    "Property time zone",
    "Scheduled start ISO",
    "First submitted ISO",
    "Attendance",
    "Clock in ISO",
    "Clock out ISO",
    "Recorded duration seconds",
    "QC local",
    "Readiness",
    "Recorded fee minor",
    "Currency",
    "Payment",
    "Cancelled",
    "Shortage observations",
    "Issue records",
    "Purchase records",
    "Saved receipt photos",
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
    "Unknown",
    job.feeMinor,
    job.currency,
    "Unknown",
    job.cancelled ? "Yes" : "No",
    job.inventory.filter((item) => item.low === true).length,
    job.issues.length,
    job.purchases.length,
    job.purchases.reduce((count, purchase) => count + purchase.photoIds.length, 0),
  ]);
  const content =
    "\uFEFF" + [columns, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8;" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `royalclean-practice-completed-${new Date(now).toISOString().slice(0, 10)}.csv`;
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
        description="Completed practice history, recorded hours and saved observations. No estimates, payroll or payment approvals."
        action={
          <div className="manager-report-actions">
            <button
              type="button"
              className="manager-button manager-button-quiet"
              onClick={() => exportCsv(jobs, snapshot, now)}
              disabled={!jobs.length}
            >
              <DownloadSimpleIcon size={18} />
              Export practice CSV
            </button>
            <button type="button" className="manager-button" onClick={() => window.print()}>
              <PrinterIcon size={18} />
              Print report
            </button>
          </div>
        }
      />
      <div className="manager-print-label">
        RoyalClean · Practice records on this device · RoyalSTR OPS not connected
      </div>
      <Filters filters={filters} setFilters={setFilters} snapshot={snapshot} />
      <p className="manager-context-note">
        Filters:{" "}
        {snapshot.cleaners.find((cleaner) => cleaner.id === filters.cleanerId)?.name || "All cleaners"} ·{" "}
        {snapshot.properties.find((property) => property.id === filters.propertyId)?.name || "All properties"}{" "}
        · {QC_OPTIONS.find((option) => option.value === filters.status)?.label || "All submitted outcomes"}.
        Last successful read {formatManagerTime(snapshot.fetchedAt, deviceZone(), true)}.
      </p>
      <p className="manager-context-note">
        Completion date is the first saved final submission, not clock out or QC approval. Date boundaries
        apply in each property’s time zone. Range: {filters.from || "All earlier dates"} to{" "}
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
          <p>Clock segments only · device records are unverified</p>
        </div>
        <Metric
          label="Recorded cleaning fees"
          value={feeSummary(jobs)}
          description={`${unknownFees} job${unknownFees === 1 ? "" : "s"} with unknown fees · payment status unknown`}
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
                  <th scope="col">Home and cleaner</th>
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
                        <small>Device records · unverified</small>
                      </td>
                      <td>
                        <span>Saved locally</span>
                        <span>{reviewLabel(job)}</span>
                      </td>
                      <td>Unknown</td>
                      <td>
                        <span>{formatManagerDuration(job.attendance?.durationSeconds ?? null)}</span>
                        <span>{formatManagerMoney(job.feeMinor, job.currency)}</span>
                        <small>Payment unknown</small>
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
              : "No completed practice submissions saved yet."}
          </Empty>
        )}
      </Panel>
      <SavedObservations jobs={jobs} snapshot={snapshot} navigate={navigate} />
      <div className="manager-sheets-notice">
        <ClipboardTextIcon size={20} />
        <div>
          <strong>Google Sheets · Not configured</strong>
          <p>No reporting integration or shared operational history is connected.</p>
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
}: ManagerWorkspaceProps) {
  const [snapshot, setSnapshot] = useState<ManagerSnapshot | null>(null);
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
    const nextTitle = `RoyalClean · Manager ${isDetail ? "Job details" : title}`;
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
    setReportFilters(recentFilters(now, zone));
    dateDefaultsReady.current = true;
  }, [snapshot, now]);
  const registerCalendarGuard = useCallback<RegisterGuard>(
    (guard) => {
      calendarGuard.current = guard;
      registerNavigationGuard?.(guard);
    },
    [registerNavigationGuard],
  );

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
      } else setReadError(result.error);
    } catch (cause) {
      if (mounted.current && request === sequence.current)
        setReadError(
          cause instanceof Error ? cause.message : "Practice records could not be read. Please retry.",
        );
    } finally {
      if (fetching.current === request) fetching.current = null;
      if (mounted.current && request === sequence.current) setLoading(false);
    }
  }, [adapter]);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    const update = () => {
      void refresh();
    };
    const connection = () => {
      setOnline(navigator.onLine !== false);
      update();
    };
    const visibility = () => {
      if (document.visibilityState === "visible") update();
    };
    const timer = window.setInterval(update, 3000);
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
  }, [refresh]);
  const mutate: Mutate = async (operation) => {
    if (mutation.current)
      return {
        ok: false,
        code: "conflict",
        error: "A practice save is already being verified. Wait before trying again.",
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
          "Offline practice saves are unavailable. Reconnect and refresh before retrying. Your input is kept.",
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
          "Practice schedule change durably saved on this device. No live reservation was changed and no notification was sent.",
        );
      }
      return result;
    } catch (cause) {
      return {
        ok: false,
        code: "storage",
        error:
          cause instanceof Error
            ? cause.message
            : "The practice save could not be verified. Your input is still available for retry.",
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
        <h1>Practice records unavailable</h1>
        <p>{readError}</p>
        <button className="manager-button" type="button" onClick={() => void refresh()} disabled={loading}>
          <ArrowsClockwiseIcon size={18} />
          Retry loading records
        </button>
      </div>
    ) : (
      <div className="manager-load-state" role="status">
        <SpinnerGapIcon className="manager-spin" size={32} />
        <h1>Loading practice records</h1>
        <p>Reading the records saved on this device.</p>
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
          <Empty>This job is not available in the saved practice records. Refresh to check again.</Empty>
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
          <Empty>This practice cleaner profile is unavailable.</Empty>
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
        <PropertyConfiguration property={property} navigate={go} />
      ) : (
        <>
          <Link to={`${BASE}/homes`} navigate={go} className="manager-back-link">
            <ArrowLeftIcon size={17} />
            Back to homes
          </Link>
          <Empty>This practice property is unavailable.</Empty>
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
    <div className={`manager-shell ${isDetail ? "manager-shell-detail" : section === "reports" ? "manager-shell-report" : ""}`}>
      <a href="#manager-main" className="manager-skip-link">
        Skip to manager content
      </a>
      <aside className="manager-sidebar">
        <div className="manager-brand">
          <img src="/clean/assets/royalclean-app-icon.webp" alt="" width="38" height="38" />
          <span>
            royal<b>clean</b>
            <i>.</i>
          </span>
        </div>
        <p className="manager-sidebar-label">OPERATIONS · PRACTICE</p>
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
              Local manager preview<span>No authenticated OPS manager access</span>
            </p>
          </div>
          <button type="button" onClick={exit} disabled={busy} className="manager-nav-link">
            <SignOutIcon size={20} />
            Exit to cleaner workspace
          </button>
        </div>
      </aside>
      <div className="manager-workspace">
        <header className="manager-header">
          <div>
            <p className="manager-eyebrow">ROYALCLEAN OPERATIONS</p>
            <strong>{isDetail ? "Practice job details" : title}</strong>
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
            <span className="manager-source-badge">Local practice</span>
            <button
              type="button"
              className="manager-icon-button"
              onClick={() => void refresh()}
              disabled={loading || busy}
              aria-label="Refresh practice records"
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
          <span>Practice records on this device · RoyalSTR OPS not connected</span>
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
                ? `Last successful read ${formatManagerTime(snapshot.fetchedAt, deviceZone(), true)} · no authenticated OPS manager access`
                : "No successful read yet · no authenticated OPS manager access"}
            </span>
            <span>
              {busy ? "Verifying practice save…" : loading ? "Refreshing…" : "Auto refresh every 3 seconds"}
            </span>
          </div>
          {!online && (
            <div className="manager-notice" role="status">
              <InfoIcon size={20} />
              <div>
                <strong>Offline · local records only</strong>
                <p>
                  Previously read records may remain visible. Practice schedule writes are disabled. Reconnect
                  and refresh before saving; no action is queued.
                </p>
              </div>
            </div>
          )}
          {readError && snapshot && (
            <div className="manager-stale-alert" role="alert">
              <WarningCircleIcon size={20} />
              <div>
                <strong>Showing previously read practice records · may be stale</strong>
                <p>{readError} Schedule edits are paused until a successful refresh.</p>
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
          {snapshot?.warnings.map((warning, index) => (
            <p key={`${warning}/${index}`} className="manager-data-warning">
              <WarningCircleIcon size={16} />
              {warning}
            </p>
          ))}
          {content}
        </main>
      </div>
    </div>
  );
}
