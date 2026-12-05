import type { MediaRecord } from "../services/practiceMedia";

// Frontend read models only. These names are not actual OPS tables or RPCs.
export type ManagerSection = "home" | "calendar" | "cleaners" | "homes" | "quality" | "reports";
export type ManagerResult<T> = { ok: true; value: T } | { ok: false; error: string; code: "storage" | "validation" | "conflict" | "unsupported" };
export interface ManagerCleaner { id: string; name: string; initials: string; active: boolean; note: string }
export interface ManagerCheck { id: string; label: string; checked: boolean }
export interface ManagerRoom {
  id: string; name: string; instructions: string; status: "not_started" | "in_progress" | "done";
  notes: string; checks: ManagerCheck[]; references: { src: string; caption: string; alt: string }[]; photoIds: string[];
  referenceMedia?: MediaRecord[];
}
export interface ManagerInventory {
  id: string; name: string; unit: string; expected: number; actual: number | null; low: boolean | null;
  note: string; photoIds: string[];
}
export interface ManagerIssue {
  id: string; location: string; category: string; urgency: "routine" | "urgent"; note: string;
  createdAt: string; photoIds: string[]; safetyAcknowledged: boolean;
}
export interface ManagerPurchase {
  id: string; description: string; quantity: number; amountMinor: number; currency: string;
  actualQuantity: number; note: string; createdAt: string; photoIds: string[];
}
export interface ManagerProperty {
  id: string; name: string; address: string; image: string; imageAlt: string; timeZone: string;
  rooms: ManagerRoom[]; inventory: ManagerInventory[]; finalChecks: ManagerCheck[];
  configurationAvailable: boolean;
  heroMedia?: MediaRecord | null;
}
export interface ManagerReview { status: "pending" | "approved" | "changes_requested"; note: string; at: string; localOnly: true }
export interface ManagerJob {
  id: string; propertyId: string; cleanerId: string | null; scheduledStartAt: string; scheduledEndAt: string | null;
  guestArrivalAt: string | null; source: "practice_turnover" | "manual"; reservationLabel: string | null;
  cancelled: boolean; revision: string; note: string;
  attendance: { startedAt: string; endedAt: string | null; durationSeconds: number | null; verified: false } | null;
  submission: { id: string; firstSubmittedAt: string; revision: number; localOnly: true } | null;
  review: ManagerReview | null; reviewHistory: ManagerReview[]; readiness: "unknown";
  progress: { completed: number; total: number } | null; evidenceCount: number | null;
  rooms: ManagerRoom[]; inventory: ManagerInventory[]; issues: ManagerIssue[]; purchases: ManagerPurchase[];
  finalChecks: ManagerCheck[]; feeMinor: number | null; currency: string; paymentStatus: "unknown";
  canReview: boolean; canEditSchedule: boolean;
}
export interface ManagerNotification {
  id: string; jobId: string; kind: "attendance" | "completion"; at: string; message: string;
  delivery: "local_only";
}
export interface ManagerSnapshot {
  mode: "practice"; connected: false; fetchedAt: string; revision: string;
  cleaners: ManagerCleaner[]; properties: ManagerProperty[]; jobs: ManagerJob[];
  notifications: ManagerNotification[]; warnings: string[];
  capabilities: { assignments: "practice_only"; manualJobs: "practice_only"; qc: "practice_only";
    hospitable: false; notifications: false; sharedHistory: false; googleSheets: false; fees: false };
}
export interface ManagerFilters { cleanerId: string; propertyId: string; from: string; to: string; status: string }
export interface ManagerAssignmentInput { jobId: string; cleanerId: string; expectedRevision: string }
export interface ManagerManualInput {
  propertyId: string; cleanerId: string; scheduledStartAt: string; scheduledEndAt?: string | null; note: string;
  requestId: string;
}
export interface ManagerReviewInput {
  jobId: string; status: "approved" | "changes_requested"; note: string; expectedRevision: string;
}
export interface ManagerAdapter {
  getSnapshot(): Promise<ManagerResult<ManagerSnapshot>>;
  assign(input: ManagerAssignmentInput): Promise<ManagerResult<ManagerSnapshot>>;
  createManual(input: ManagerManualInput): Promise<ManagerResult<ManagerSnapshot>>;
  reschedule(input: { jobId: string; scheduledStartAt: string; expectedRevision: string }): Promise<ManagerResult<ManagerSnapshot>>;
  cancel(input: { jobId: string; expectedRevision: string }): Promise<ManagerResult<ManagerSnapshot>>;
  review(input: ManagerReviewInput): Promise<ManagerResult<ManagerSnapshot>>;
  /** Explicitly verify/retry the retained Willow review; never creates a new decision. */
  retryReview(): Promise<ManagerResult<ManagerSnapshot>>;
  /** Retained unverified write or post-save outcome; survives detail-view re-entry. */
  hasPendingReview(): boolean;
  getMedia(jobId: string): Promise<ManagerResult<MediaRecord[]>>;
}
