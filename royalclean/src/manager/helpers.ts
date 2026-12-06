import type { ManagerFilters, ManagerJob, ManagerSnapshot } from "./model";

function dateParts(iso: string, timeZone: string): Record<string, string> {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) throw new Error("This date is not valid.");
  return Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit",
    minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(date).map((part) => [part.type, part.value]));
}
export function managerDateKey(iso: string, timeZone: string): string {
  const parts = dateParts(iso, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export function formatManagerTime(iso: string | null, timeZone: string, includeDate = false): string {
  if (!iso) return "Not recorded";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "Invalid recorded time";
  const options: Intl.DateTimeFormatOptions = {
    timeZone, hour: "numeric", minute: "2-digit", timeZoneName: "short",
    ...(includeDate ? { month: "short", day: "numeric", year: "numeric" } as const : {}),
  };
  try { return new Intl.DateTimeFormat("en-CA", options).format(date); }
  catch { return new Intl.DateTimeFormat("en-CA", { ...options, timeZone: "UTC" }).format(date) + " (UTC fallback)"; }
}
export function formatManagerDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "Not recorded";
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}
export function formatManagerMoney(minor: number | null, currency: string): string {
  if (minor === null) return "Not connected";
  if (!Number.isSafeInteger(minor) || minor < 0) return "Invalid recorded amount";
  try {
    const format = new Intl.NumberFormat("en-CA", { style: "currency", currency, currencyDisplay: "code" });
    const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
    return format.format(minor / 10 ** digits);
  } catch { return "Unknown currency"; }
}
export function managerWorkStatus(job: ManagerJob): string {
  if (job.native) {
    const labels: Record<string, string> = {
      unassigned: "Unassigned", scheduled: "Scheduled", in_progress: "In progress",
      awaiting_qc: "Awaiting QC", corrections_required: "Corrections required",
      approved: "Approved", not_guest_ready: "Not guest ready", cancelled: "Cancelled",
    };
    return labels[job.native.status] || `OPS status: ${job.native.status || "Not recorded"}`;
  }
  if (job.cancelled) return "Cancelled";
  if (job.submission) return "Completed locally";
  if (job.attendance?.endedAt) return "Clocked out, submission pending";
  if (job.attendance) return "Active";
  if (!job.cleanerId) return "Unassigned";
  return "Scheduled";
}
export function isManagerLate(job: ManagerJob, now: number): boolean {
  if (job.native) {
    const grace = job.native.lateGraceMinutes;
    // Native policy applies only to scheduled non-test work. Arrival intent is not check-in.
    return job.native.status === "scheduled" && !job.native.isTest && !job.cancelled &&
      grace !== null && Number.isFinite(grace) && grace >= 0 &&
      Number.isFinite(Date.parse(job.scheduledStartAt)) &&
      now > Date.parse(job.scheduledStartAt) + grace * 60000;
  }
  // Provisional absence only: not verified attendance or a staffing/discipline policy.
  return !!job.cleanerId && !job.cancelled && !job.attendance && !job.submission &&
    Number.isFinite(Date.parse(job.scheduledStartAt)) && now > Date.parse(job.scheduledStartAt);
}
export function managerVerificationLabel(value: string | null | undefined): string {
  const labels: Record<string, string> = {
    not_checked: "Not checked", verified: "Verified by OPS", failed: "Verification failed",
    manual_pending: "Manual check in pending review", manual_approved: "Manually approved · not GPS verification",
    manual_rejected: "Manual check in rejected",
  };
  return value ? labels[value] || `OPS verification: ${value}` : "Not recorded";
}
export function managerAttendanceLabel(job: ManagerJob): string {
  if (!job.native) return job.attendance ? job.attendance.endedAt ? "Clocked out · unverified" : "Clocked in · unverified" : "Not recorded";
  if (job.internalTesting === true) return `${job.attendance ? job.attendance.endedAt ? "Test clock out recorded" : "Test clock running" : "No optional test clock recorded"} · Internal test server clock, not GPS/physical attendance`;
  const test = job.native.isTest ? "Test work · verification bypass is not physical attendance proof · " : "";
  return `${test}Check in: ${managerVerificationLabel(job.native.checkinVerification)} · Check out: ${managerVerificationLabel(job.native.checkoutVerification)}`;
}
export function managerReadinessLabel(job: ManagerJob): string {
  if (!job.native) return "Unknown";
  const labels = { unknown: "Not recorded", guest_ready: "Guest ready", guest_ready_minor: "Guest ready with minor issues", not_guest_ready: "Not guest ready" };
  return `${labels[job.readiness] || "Not recorded"} · declared by the cleaner, not certified by a manager`;
}
export function managerStatusMatches(job: ManagerJob, status: string): boolean {
  if (!status) return true;
  if (job.native) {
    const native = job.native.status;
    if (status === "scheduled") return native === "scheduled";
    if (status === "active") return native === "in_progress";
    if (status === "completed") return !!job.submission;
    if (status === "pending") return native === "awaiting_qc";
    if (status === "changes_requested") return native === "corrections_required";
    if (status === "clocked_out") return !!job.attendance?.endedAt && !job.submission;
    return native === status;
  }
  if (status === "pending") return !!job.submission && (!job.review || job.review.status === "pending");
  if (status === "approved" || status === "changes_requested") return !!job.submission && job.review?.status === status;
  if (status === "cancelled") return job.cancelled;
  if (job.cancelled) return false;
  if (status === "completed") return !!job.submission;
  if (status === "active") return !!job.attendance && !job.attendance.endedAt;
  if (status === "clocked_out") return !!job.attendance?.endedAt && !job.submission;
  if (status === "scheduled") return !job.attendance && !job.submission;
  return true;
}
export function filterManagerJobs(snapshot: ManagerSnapshot, filters: ManagerFilters, dateBasis: "submission" | "schedule" = "submission"): ManagerJob[] {
  return snapshot.jobs.filter((job) => {
    if (filters.cleanerId && job.cleanerId !== filters.cleanerId) return false;
    if (filters.propertyId && job.propertyId !== filters.propertyId) return false;
    const instant = dateBasis === "submission" ? job.submission?.firstSubmittedAt : job.scheduledStartAt;
    if (filters.from || filters.to) {
      if (!instant) return false;
      const zone = snapshot.properties.find((home) => home.id === job.propertyId)?.timeZone || "UTC";
      let day: string;
      try { day = managerDateKey(instant, zone); } catch { day = managerDateKey(instant, "UTC"); }
      if ((filters.from && day < filters.from) || (filters.to && day > filters.to)) return false;
    }
    if (job.native) return managerStatusMatches(job, filters.status);
    switch (filters.status) {
      case "scheduled": return !job.cancelled && !job.attendance && !job.submission;
      case "active": return !job.cancelled && !!job.attendance && !job.attendance.endedAt && !job.submission;
      case "completed": return !!job.submission;
      case "pending": return !!job.submission && (!job.review || job.review.status === "pending");
      case "approved": return !!job.submission && job.review?.status === "approved";
      case "changes_requested": return !!job.submission && job.review?.status === "changes_requested";
      case "cancelled": return job.cancelled;
      default: return true;
    }
  }).sort((a, b) => {
    const first = dateBasis === "submission" ? a.submission?.firstSubmittedAt || "" : a.scheduledStartAt;
    const second = dateBasis === "submission" ? b.submission?.firstSubmittedAt || "" : b.scheduledStartAt;
    return second.localeCompare(first) || a.id.localeCompare(b.id);
  });
}
export function managerLocalInputToIso(value: string, timeZone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Choose a complete date and time.");
  const [year, month, day, hour, minute] = match.slice(1).map(Number);
  if (year < 2020 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59)
    throw new Error("Choose a valid date and time between 2020 and 2100.");
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  const validCalendar = new Date(naive);
  if (validCalendar.getUTCFullYear() !== year || validCalendar.getUTCMonth() !== month - 1 || validCalendar.getUTCDate() !== day)
    throw new Error("This calendar date does not exist.");
  const offsets = new Set<number>();
  for (let hours = -36; hours <= 36; hours += 6) {
    const probe = naive + hours * 3600000;
    const parts = dateParts(new Date(probe).toISOString(), timeZone);
    offsets.add(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second)) - probe);
  }
  const candidates = [...offsets].map((offset) => new Date(naive - offset).toISOString()).filter((candidate) => {
    const parts = dateParts(candidate, timeZone);
    return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}` === value;
  });
  if (candidates.length !== 1) throw new Error(candidates.length ? "This time occurs twice during a clock change. Choose an unambiguous time." : "This local time does not exist during a clock change. Choose another time.");
  return candidates[0];
}
