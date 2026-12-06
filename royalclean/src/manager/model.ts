import type { MediaRecord } from "../services/practiceMedia";

// Frontend read models, not invented OPS tables or RPCs. Native OPS mappings are
// isolated in opsMapping.ts. Optional native fields never confer authorization.
export type ManagerSection = "home" | "calendar" | "cleaners" | "homes" | "quality" | "reports";
export type ManagerResult<T> = { ok: true; value: T } | { ok: false; error: string; code: "storage" | "validation" | "conflict" | "unsupported" | "auth" };
export interface ManagerCleaner { id: string; name: string; initials: string; active: boolean; note: string; isTest?: boolean }
export interface ManagerCheck { id: string; label: string; checked: boolean }
export interface ManagerRoom {
  id: string; name: string; instructions: string; status: "not_started" | "in_progress" | "done";
  notes: string; checks: ManagerCheck[]; references: { src: string; caption: string; alt: string }[]; photoIds: string[];
  referenceMedia?: MediaRecord[];
  notApplicable?: boolean;
}
export interface ManagerInventory {
  id: string; name: string; unit: string; expected: number; actual: number | null; low: boolean | null;
  note: string; photoIds: string[];
}
export interface ManagerIssue {
  id: string; location: string; category: string; urgency: "routine" | "urgent"; note: string;
  createdAt: string; photoIds: string[]; safetyAcknowledged: boolean | null; nativeStatus?: string;
}
export interface ManagerPurchase {
  id: string; description: string; quantity: number | null; amountMinor: number; currency: string;
  actualQuantity: number | null; note: string; createdAt: string; photoIds: string[];
  nativeStatus?: string; paidAt?: string | null;
}
export interface ManagerProperty {
  id: string; name: string; address: string; image: string; imageAlt: string; timeZone: string;
  rooms: ManagerRoom[]; inventory: ManagerInventory[]; finalChecks: ManagerCheck[];
  configurationAvailable: boolean;
  heroMedia?: MediaRecord | null;
  opsConfiguration?: boolean;
  /** Current mutable OPS configuration, NOT the policy/location captured at attendance time. */
  currentLocationConfiguration?: {
    latitude: number | null; longitude: number | null;
    checkinRadiusMetres: number | null; maxGpsAccuracyMetres: number | null;
  } | null;
}
export interface ManagerReview { status: "pending" | "approved" | "changes_requested"; note: string; at: string | null; localOnly: boolean }
export type OpsVerification = "not_checked" | "verified" | "failed" | "manual_pending" | "manual_approved" | "manual_rejected";
export interface ManagerWorkActor {
  id: string; fullName: string | null; currentRole: "admin" | "cleaner" | null;
  at: string; provenance: "native_audit";
}
/** Existing jobs columns only; no location-capture/consent/policy snapshots exist in this source. */
export interface ManagerRecordedAttendanceEvent {
  serverTimestamp: string | null;
  latitude: number | null; longitude: number | null;
  accuracyMetres: number | null; distanceMetres: number | null;
  verification: OpsVerification | null;
  deviceCapturedAt?: string | null;
  /** Null/absent is unknown; assignment is never substituted for this actor. */
  actor?: ManagerWorkActor | null;
}
/** Actual Analyzer request fields and linked server observations; never synthetic issue-photo links. */
export interface ManagerAnalyzerReport {
  id: string; jobId: string; jobSectionId: string | null; roomLabel: string | null; note: string | null; state: string;
  analysis: unknown; cleanerAnalysis: unknown; final: unknown; model: string | null;
  analyzedAt: string | null; submittedAt: string | null; createdAt: string; updatedAt: string;
  analysisAttempts: number; assessmentId: string | null; issueId: string | null;
  receipt?: unknown;
  mediaIds: string[]; assessments: Record<string, unknown>[]; captures: Record<string, unknown>[];
}
export interface ManagerJob {
  id: string; propertyId: string; cleanerId: string | null; scheduledStartAt: string; scheduledEndAt: string | null;
  guestArrivalAt: string | null; source: "practice_turnover" | "manual" | "hospitable" | "ops"; reservationLabel: string | null;
  cancelled: boolean; revision: string; note: string;
  attendance: { startedAt: string; endedAt: string | null; durationSeconds: number | null; verified: boolean; provenance?: string } | null;
  /** Set only from positively verified internal-session metadata returned by the gateway. */
  internalTesting?: true;
  actualAnalyzerReports?: ManagerAnalyzerReport[];
  /** Private, session-only OPS detail projection. Never include in practice/report/export caches. */
  recordedAttendance?: {
    checkin: ManagerRecordedAttendanceEvent; checkout: ManagerRecordedAttendanceEvent;
    externalSource: string | null;
    checkinManualReason: string | null; checkinReviewedBy: string | null; checkinReviewedAt: string | null;
  } | null;
  // OPS submitted_at is the CURRENT submission timestamp, not immutable first-submit history.
  submission: { id: string; firstSubmittedAt: string; revision: number | null; localOnly: boolean } | null;
  review: ManagerReview | null; reviewHistory: ManagerReview[]; readiness: "unknown" | "guest_ready" | "guest_ready_minor" | "not_guest_ready";
  progress: { completed: number; total: number } | null; evidenceCount: number | null;
  rooms: ManagerRoom[]; inventory: ManagerInventory[]; issues: ManagerIssue[]; purchases: ManagerPurchase[];
  finalChecks: ManagerCheck[]; feeMinor: number | null; currency: string; paymentStatus: string;
  canReview: boolean; canEditSchedule: boolean;
  native?: {
    status: string; offerStatus: string | null; arrivalConfirmedAt: string | null;
    checkinVerification: OpsVerification | null; checkoutVerification: OpsVerification | null;
    isTest: boolean; lateGraceMinutes: number | null; paidAt: string | null;
    submissionHistoryAvailable: false; evidenceIsImmutableOriginal: false;
    incompleteCheckout?: boolean; incompleteReason?: string | null;
    incompleteOpenRooms?: string[] | null; readinessNote?: string | null;
  };
}
export interface ManagerNotification {
  id: string; jobId: string | null; kind: string; at: string; message: string;
  delivery: "local_only" | "recorded"; readAt?: string | null;
}
export interface ManagerJournalEntry { at: string; kind: string; title: string; body: string; link: string }
export interface ManagerReservation {
  id: string; propertyId: string; externalSource: string; externalId: string;
  checkinDate: string; checkoutDate: string; active: boolean; jobId: string | null;
}
export interface ManagerSnapshot {
  mode: "practice" | "ops"; connected: boolean; fetchedAt: string; revision: string;
  cleaners: ManagerCleaner[]; properties: ManagerProperty[]; jobs: ManagerJob[];
  notifications: ManagerNotification[]; warnings: string[];
  /** Entire embedded invitation scope, not an admin identity or a flag for all seed jobs. */
  internalTesting?: true;
  journal?: ManagerJournalEntry[]; reservations?: ManagerReservation[];
  capabilities: { assignments: "practice_only" | "native" | "unsupported"; manualJobs: "practice_only" | "native" | "unsupported"; qc: "practice_only" | "native" | "unsupported";
    hospitable: boolean; notifications: boolean; sharedHistory: boolean; googleSheets: boolean; fees: boolean };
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
  /** Present only on the existing freshly authenticated active-admin OPS gateway. */
  management?: import('./nativeManagement').NativeManagementAdapter;
  /** Never exposed by invitation capability adapters. Host must retain live admin authorization. */
  nativeClient?: import('@supabase/supabase-js').SupabaseClient;
  /** Same live gateway instance only; cleared on identity invalidation/disposal. */
  getCachedSnapshot?(): ManagerSnapshot | null;
  getSnapshot(): Promise<ManagerResult<ManagerSnapshot>>;
  assign(input: ManagerAssignmentInput): Promise<ManagerResult<ManagerSnapshot>>;
  createManual(input: ManagerManualInput): Promise<ManagerResult<ManagerSnapshot>>;
  reschedule(input: { jobId: string; scheduledStartAt: string; expectedRevision: string }): Promise<ManagerResult<ManagerSnapshot>>;
  cancel(input: { jobId: string; expectedRevision: string }): Promise<ManagerResult<ManagerSnapshot>>;
  review(input: ManagerReviewInput): Promise<ManagerResult<ManagerSnapshot>>;
  /** Explicitly verify/retry a retained practice review; never creates a new decision. */
  retryReview(): Promise<ManagerResult<ManagerSnapshot>>;
  hasPendingReview(): boolean;
  getMedia(jobId: string): Promise<ManagerResult<MediaRecord[]>>;
  /** Live adapter cleanup: invalidate pending reads and release auth listeners. */
  dispose?(): void;
}
