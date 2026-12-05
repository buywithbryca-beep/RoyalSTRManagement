import type { PracticeClockSession, PracticeLocation } from "./practiceClock";
import { getPracticeRooms } from "./practiceRoomConfig";
import type { PracticeRoomsSnapshot } from "./practiceRooms";
import {
  getPracticeTurnoverConfig,
  PRACTICE_ISSUE_CATEGORIES,
} from "./practiceTurnoverConfig";

// Local practice only. The caller owns persistent storage and persisted media.
// No browser globals, provider calls, notifications, payments or authenticated review.
export const PRACTICE_TURNOVER_STORAGE_PREFIX =
  "royalclean.practice.turnover.v1.";
export const PRACTICE_TURNOVER_LIMITS = Object.freeze({
  note: 2000,
  location: 120,
  input: 64,
  draftId: 80,
  photoId: 120,
  photosPerRecord: 12,
  photos: 500,
  records: 100,
  reviews: 100,
  quantity: 1_000_000,
  moneyCents: 100_000_000,
});
export type PracticeIssueCategory =
  (typeof PRACTICE_ISSUE_CATEGORIES)[number]["id"];
export type PracticeIssueUrgency = "routine" | "urgent";
export type PracticePhotoScope = "room" | "inventory" | "issue" | "purchase";
export interface PracticePhotoMetadata {
  id: string;
  scope: PracticePhotoScope;
  key: string;
}
export interface PracticeInventoryInput {
  actualInput: string;
  note: string;
  photoIds: readonly string[];
}
export interface PracticeInventoryState {
  itemId: string;
  actualInput: string;
  note: string;
  photoIds: string[];
  updatedAt: string | null;
}
export interface PracticeIssueDraft {
  id: string;
  location: string;
  category: string;
  note: string;
  urgency: PracticeIssueUrgency | "";
  photoIds: readonly string[];
  safetyAcknowledged: boolean;
}
export interface PracticeIssue extends PracticeIssueDraft {
  category: PracticeIssueCategory;
  urgency: PracticeIssueUrgency;
  photoIds: string[];
  createdAt: string;
  safetyAcknowledgedAt: string | null;
  responsibility: "not_assessed";
  managerNotified: false;
}
export interface PracticePurchaseDraft {
  id: string;
  itemId: string;
  quantityInput: string;
  amountInput: string;
  actualInput: string;
  note: string;
  photoIds: readonly string[];
}
export interface PracticePurchase extends PracticePurchaseDraft {
  photoIds: string[];
  quantity: number;
  amountCents: number;
  actualQuantity: number;
  createdAt: string;
}
export interface PracticeDepartureState {
  checkedIds: string[];
  updatedAt: string | null;
}
export interface PracticeFinishedInventory extends PracticeInventoryState {
  name: string;
  expectedQuantity: number;
  unit: string;
  actualQuantity: number;
  lowStock: boolean;
}
export interface PracticeFinishedRecord {
  version: 1;
  mode: "practice";
  jobId: string;
  localOnly: true;
  timeSource: "device";
  clock: PracticeClockSession;
  startedAt: string;
  endedAt: string;
  endLocation: PracticeLocation;
  durationSeconds: number;
  inventory: Record<string, PracticeFinishedInventory>;
  issues: PracticeIssue[];
  purchases: PracticePurchase[];
  rooms: PracticeRoomsSnapshot;
  photos: PracticePhotoMetadata[];
  departure: PracticeDepartureState;
}
export type DeepReadonly<T> = T extends object
  ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
  : T;
export type PracticeReviewStatus = "pending" | "approved" | "changes_requested";
export interface PracticeReviewEvidence {
  status: PracticeReviewStatus;
  note: string;
  localPractice: true;
  reviewedAt: string;
}
export interface PracticeReviewState extends PracticeReviewEvidence {
  history: PracticeReviewEvidence[];
}
export interface PracticeTurnoverState {
  version: 1;
  mode: "practice";
  jobId: string;
  inventory: Record<string, PracticeInventoryState>;
  issueDraft: PracticeIssueDraft | null;
  issues: PracticeIssue[];
  purchaseDraft: PracticePurchaseDraft | null;
  purchases: PracticePurchase[];
  departure: PracticeDepartureState;
  finished: DeepReadonly<PracticeFinishedRecord> | null;
  review: PracticeReviewState | null;
}
export type PracticeTurnoverErrorCode =
  | "job_not_allowed"
  | "invalid_input"
  | "corrupt_state"
  | "storage_read"
  | "storage_write"
  | "storage_verify"
  | "recovery_required"
  | "recovery_conflict"
  | "finished_locked"
  | "incomplete"
  | "photo_linkage"
  | "invalid_clock";
export interface PracticeTurnoverRecovery {
  action: "retryPendingWrite";
  attemptedState: PracticeTurnoverState;
  // Keep these visible after an unverified commit rather than clearing the UI.
  visibleDrafts: {
    issueDraft: PracticeIssueDraft | null;
    purchaseDraft: PracticePurchaseDraft | null;
  };
}
export type TurnoverResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      code: PracticeTurnoverErrorCode;
      error: string;
      recovery?: PracticeTurnoverRecovery;
    };
export type PracticeTurnoverStorage = Pick<Storage, "getItem" | "setItem">;
export interface PracticeOutstandingRequirement {
  key: string;
  code: PracticeTurnoverErrorCode;
  message: string;
}
export interface PracticeFinishInput {
  clock: PracticeClockSession | null;
  rooms: PracticeRoomsSnapshot;
  photos: readonly PracticePhotoMetadata[];
  hasPendingOrFailedMedia: boolean;
  endLocation: PracticeLocation;
}
export interface PracticeTurnoverService {
  read(jobId: string): TurnoverResult<PracticeTurnoverState>;
  outstandingRequirements(
    jobId: string,
    input: PracticeFinishInput,
  ): TurnoverResult<PracticeOutstandingRequirement[]>;
  saveInventory(
    jobId: string,
    itemId: string,
    input: PracticeInventoryInput,
  ): TurnoverResult<PracticeTurnoverState>;
  // Passing null explicitly discards just that form, not saved records.
  saveIssueDraft(
    jobId: string,
    draft: PracticeIssueDraft | null,
  ): TurnoverResult<PracticeTurnoverState>;
  commitIssue(
    jobId: string,
    draftId: string,
    photos: readonly PracticePhotoMetadata[],
  ): TurnoverResult<PracticeTurnoverState>;
  acknowledgeIssueSafety(
    jobId: string,
    issueId: string,
    acknowledged: boolean,
  ): TurnoverResult<PracticeTurnoverState>;
  savePurchaseDraft(
    jobId: string,
    draft: PracticePurchaseDraft | null,
  ): TurnoverResult<PracticeTurnoverState>;
  commitPurchase(
    jobId: string,
    draftId: string,
    photos: readonly PracticePhotoMetadata[],
  ): TurnoverResult<PracticeTurnoverState>;
  reconcileMedia(
    jobId: string,
    photos: readonly PracticePhotoMetadata[],
  ): TurnoverResult<PracticeTurnoverState>;
  setDeparture(
    jobId: string,
    input: { checkedIds: readonly string[] },
  ): TurnoverResult<PracticeTurnoverState>;
  finish(
    jobId: string,
    input: PracticeFinishInput,
  ): TurnoverResult<PracticeTurnoverState>;
  saveReviewNote(
    jobId: string,
    note: string,
  ): TurnoverResult<PracticeTurnoverState>;
  review(
    jobId: string,
    input: { status: PracticeReviewStatus; note?: string; localPractice: true },
  ): TurnoverResult<PracticeTurnoverState>;
  // Explicit retry only: never erases or replaces altered/corrupt data, never rolls back.
  retryPendingWrite(jobId: string): TurnoverResult<PracticeTurnoverState>;
}

class Fault extends Error {
  constructor(
    public code: PracticeTurnoverErrorCode,
    message: string,
    public recovery?: PracticeTurnoverRecovery,
  ) {
    super(message);
  }
}
function fail(
  message: string,
  code: PracticeTurnoverErrorCode = "invalid_input",
): never {
  throw new Fault(code, message);
}
function requireValue(
  condition: unknown,
  message: string,
  code?: PracticeTurnoverErrorCode,
): asserts condition {
  if (!condition) fail(message, code);
}
function record(value: unknown, label: string): Record<string, unknown> {
  requireValue(
    typeof value === "object" && value !== null && !Array.isArray(value),
    `${label} must be an object.`,
  );
  return value as Record<string, unknown>;
}
function text(
  value: unknown,
  limit: number,
  label: string,
  required = false,
): string {
  requireValue(
    typeof value === "string" && value.length <= limit,
    `${label} must be text of ${limit} characters or fewer.`,
  );
  requireValue(!required || value.trim().length > 0, `${label} is required.`);
  return value;
}
function draftId(value: unknown): string {
  requireValue(
    typeof value === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(value),
    "A stable draft ID of 1 to 80 letters, digits or separators is required.",
  );
  return value;
}
function photoId(value: unknown): string {
  requireValue(
    typeof value === "string" &&
      /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(value),
    "Photo ID is invalid.",
  );
  return value;
}
function photoIds(value: unknown, required = false): string[] {
  requireValue(
    Array.isArray(value) &&
      value.length <= PRACTICE_TURNOVER_LIMITS.photosPerRecord,
    "Photo choices must be a list of at most 12 IDs.",
  );
  const ids = value.map(photoId);
  requireValue(
    new Set(ids).size === ids.length,
    "Photo choices contain duplicate IDs.",
  );
  requireValue(
    !required || ids.length > 0,
    "At least one persisted photo is required.",
    "photo_linkage",
  );
  return ids;
}
function timestamp(value: unknown): string {
  requireValue(typeof value === "string", "Device timestamp is invalid.");
  const date = new Date(value);
  requireValue(
    Number.isFinite(date.getTime()) && date.toISOString() === value,
    "Device timestamp is invalid.",
  );
  return value;
}
function nullableTimestamp(value: unknown): string | null {
  return value === null ? null : timestamp(value);
}
function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
function freezeDeep<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    Object.values(value).forEach(freezeDeep);
    Object.freeze(value);
  }
  return value;
}
function result<T>(action: () => T): TurnoverResult<T> {
  try {
    return { ok: true, value: action() };
  } catch (error) {
    const fault =
      error instanceof Fault
        ? error
        : new Fault(
            "invalid_input",
            "Practice turnover input could not be processed.",
          );
    return {
      ok: false,
      code: fault.code,
      error: fault.message,
      ...(fault.recovery ? { recovery: fault.recovery } : {}),
    };
  }
}
function quantity(value: unknown, positive = false): number {
  const input = text(
    value,
    PRACTICE_TURNOVER_LIMITS.input,
    "Quantity input",
  ).trim();
  requireValue(
    /^\d+$/.test(input),
    "Quantity must be a whole number written as digits.",
  );
  const parsed = Number(input);
  requireValue(
    Number.isSafeInteger(parsed) &&
      parsed >= (positive ? 1 : 0) &&
      parsed <= PRACTICE_TURNOVER_LIMITS.quantity,
    `Quantity must be ${positive ? "positive" : "nonnegative"} and no more than ${PRACTICE_TURNOVER_LIMITS.quantity}.`,
  );
  return parsed;
}
function money(value: unknown): number {
  const input = text(
    value,
    PRACTICE_TURNOVER_LIMITS.input,
    "Amount input",
  ).trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(input);
  requireValue(
    match,
    "Amount must be positive money with no more than two decimal places.",
  );
  // Integer decimal conversion avoids binary floating point rounding entirely.
  const cents =
    BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  requireValue(
    cents > 0n && cents <= BigInt(PRACTICE_TURNOVER_LIMITS.moneyCents),
    "Amount must be positive and no more than 1000000.00.",
  );
  return Number(cents);
}
export function parsePracticeQuantity(
  input: string,
  positive = false,
): TurnoverResult<number> {
  return result(() => {
    requireValue(
      typeof positive === "boolean",
      "Positive quantity choice must be boolean.",
    );
    return quantity(input, positive);
  });
}
export function parsePracticeMoneyCents(input: string): TurnoverResult<number> {
  return result(() => money(input));
}
function config(jobId: string) {
  const configured = getPracticeTurnoverConfig(jobId);
  requireValue(
    configured,
    "This job is not an allowed fictional practice job.",
    "job_not_allowed",
  );
  return configured;
}
function inventoryInput(value: unknown): PracticeInventoryInput {
  const input = record(value, "Inventory input");
  return {
    actualInput: text(input.actualInput, 64, "Actual input"),
    note: text(input.note, 2000, "Inventory note"),
    photoIds: photoIds(input.photoIds),
  };
}
function issueDraft(value: unknown): PracticeIssueDraft {
  const draft = record(value, "Issue draft");
  requireValue(
    draft.urgency === "" ||
      draft.urgency === "routine" ||
      draft.urgency === "urgent",
    "Issue urgency is invalid.",
  );
  requireValue(
    typeof draft.safetyAcknowledged === "boolean",
    "Safety acknowledgement must be explicit true or false.",
  );
  return {
    id: draftId(draft.id),
    location: text(draft.location, 120, "Issue location"),
    category: text(draft.category, 64, "Issue category"),
    note: text(draft.note, 2000, "Issue note"),
    urgency: draft.urgency,
    photoIds: photoIds(draft.photoIds),
    safetyAcknowledged: draft.safetyAcknowledged,
  };
}
function issue(value: unknown): PracticeIssue {
  const saved = record(value, "Saved issue");
  const draft = issueDraft(saved);
  requireValue(
    draft.location.trim() && draft.note.trim(),
    "Saved issues require location and note.",
  );
  requireValue(
    PRACTICE_ISSUE_CATEGORIES.some(
      (category) => category.id === draft.category,
    ),
    "Select a configured issue category.",
  );
  requireValue(
    draft.urgency === "routine" || draft.urgency === "urgent",
    "Select an issue urgency.",
  );
  requireValue(
    saved.responsibility === "not_assessed" && saved.managerNotified === false,
    "Practice issues cannot assign blame or claim manager notification.",
  );
  const safetyAcknowledgedAt = nullableTimestamp(saved.safetyAcknowledgedAt);
  requireValue(
    draft.safetyAcknowledged === (safetyAcknowledgedAt !== null),
    "Issue safety acknowledgement evidence is inconsistent.",
  );
  return {
    ...draft,
    category: draft.category as PracticeIssueCategory,
    urgency: draft.urgency,
    photoIds: photoIds(draft.photoIds, true),
    createdAt: timestamp(saved.createdAt),
    safetyAcknowledgedAt,
    responsibility: "not_assessed",
    managerNotified: false,
  };
}
function purchaseDraft(value: unknown): PracticePurchaseDraft {
  const draft = record(value, "Purchase draft");
  return {
    id: draftId(draft.id),
    itemId: text(draft.itemId, 80, "Purchase item"),
    quantityInput: text(draft.quantityInput, 64, "Purchase quantity input"),
    amountInput: text(draft.amountInput, 64, "Purchase amount input"),
    actualInput: text(draft.actualInput, 64, "Updated actual input"),
    note: text(draft.note, 2000, "Purchase note"),
    photoIds: photoIds(draft.photoIds),
  };
}
function purchase(value: unknown, jobId: string): PracticePurchase {
  const saved = record(value, "Saved purchase");
  const draft = purchaseDraft(saved);
  requireValue(
    config(jobId).inventory.some((item) => item.id === draft.itemId),
    "Purchase item must match the configured inventory.",
  );
  const parsedQuantity = quantity(draft.quantityInput, true);
  const amountCents = money(draft.amountInput);
  const actualQuantity = quantity(draft.actualInput);
  requireValue(
    saved.quantity === parsedQuantity &&
      saved.amountCents === amountCents &&
      saved.actualQuantity === actualQuantity,
    "Saved purchase quantities or exact amount do not match their input.",
  );
  return {
    ...draft,
    photoIds: photoIds(draft.photoIds, true),
    quantity: parsedQuantity,
    amountCents,
    actualQuantity,
    createdAt: timestamp(saved.createdAt),
  };
}
function list<T>(
  value: unknown,
  parse: (item: unknown) => T,
  label: string,
  limit = 100,
): T[] {
  requireValue(
    Array.isArray(value) && value.length <= limit,
    `${label} must be a list of no more than ${limit} records.`,
  );
  return value.map(parse);
}
function uniqueRecords<T extends { id: string }>(values: T[]): T[] {
  requireValue(
    new Set(values.map((item) => item.id)).size === values.length,
    "Saved record IDs must be unique.",
  );
  return values;
}
function departure(value: unknown, jobId: string): PracticeDepartureState {
  const input = record(value, "Departure checks");
  requireValue(
    Array.isArray(input.checkedIds),
    "Departure choices must be a list.",
  );
  const allowed = config(jobId).departureChecks;
  requireValue(
    input.checkedIds.every((id) => allowed.some((check) => check.id === id)),
    "Departure choice is not configured for Seton Social.",
  );
  requireValue(
    new Set(input.checkedIds).size === input.checkedIds.length,
    "Departure choices contain duplicates.",
  );
  return {
    checkedIds: allowed
      .filter((check) => (input.checkedIds as unknown[]).includes(check.id))
      .map((check) => check.id),
    updatedAt: nullableTimestamp(input.updatedAt),
  };
}
function inventory(
  value: unknown,
  jobId: string,
): Record<string, PracticeInventoryState> {
  const entries = record(value, "Inventory state");
  const allowed = config(jobId).inventory;
  requireValue(
    Object.keys(entries).length === allowed.length &&
      allowed.every((item) => Object.hasOwn(entries, item.id)),
    "Inventory must contain exactly the seven configured items.",
  );
  return Object.fromEntries(
    allowed.map((item) => {
      const saved = record(entries[item.id], "Inventory item");
      requireValue(
        saved.itemId === item.id,
        "Stored inventory item identity is invalid.",
      );
      const input = inventoryInput(saved);
      return [
        item.id,
        {
          itemId: item.id,
          ...input,
          photoIds: [...input.photoIds],
          updatedAt: nullableTimestamp(saved.updatedAt),
        },
      ];
    }),
  );
}
function location(value: unknown): PracticeLocation {
  const input = record(value, "Device location");
  if (
    input.status === "skipped" ||
    input.status === "denied" ||
    input.status === "unavailable" ||
    input.status === "timeout"
  )
    return { status: input.status };
  requireValue(
    input.status === "captured" &&
      typeof input.latitude === "number" &&
      Number.isFinite(input.latitude) &&
      Math.abs(input.latitude) <= 90 &&
      typeof input.longitude === "number" &&
      Number.isFinite(input.longitude) &&
      Math.abs(input.longitude) <= 180 &&
      typeof input.accuracy === "number" &&
      Number.isFinite(input.accuracy) &&
      input.accuracy >= 0,
    "Device location is invalid.",
    "invalid_clock",
  );
  return {
    status: "captured",
    latitude: input.latitude,
    longitude: input.longitude,
    accuracy: input.accuracy,
  };
}
function clock(value: unknown, jobId: string): PracticeClockSession {
  requireValue(
    value !== null,
    "Start this practice job clock before finishing.",
    "invalid_clock",
  );
  const input = record(value, "Practice clock");
  requireValue(
    input.version === 1 && input.mode === "practice" && input.jobId === jobId,
    "The actual practice clock must match this job.",
    "invalid_clock",
  );
  return {
    version: 1,
    mode: "practice",
    jobId,
    startedAt: timestamp(input.startedAt),
    location: location(input.location),
  };
}
function doneRooms(value: unknown, jobId: string): PracticeRoomsSnapshot {
  const input = record(value, "Room snapshot");
  requireValue(
    input.version === 1 && input.mode === "practice" && input.jobId === jobId,
    "Room snapshot must match this practice job.",
    "incomplete",
  );
  const entries = record(input.rooms, "Rooms");
  const allowed = getPracticeRooms(jobId);
  requireValue(
    Object.keys(entries).length === allowed.length &&
      allowed.every((room) => Object.hasOwn(entries, room.id)),
    "Room snapshot must contain every configured room.",
    "incomplete",
  );
  const rooms = Object.fromEntries(
    allowed.map((room) => {
      const saved = record(entries[room.id], "Room status");
      requireValue(
        saved.roomId === room.id && saved.status === "done",
        `Complete ${room.name} before finishing.`,
        "incomplete",
      );
      requireValue(
        Array.isArray(saved.checkedItemIds) &&
          saved.checkedItemIds.length === room.checklist.length &&
          new Set(saved.checkedItemIds).size === room.checklist.length &&
          room.checklist.every((item) =>
            (saved.checkedItemIds as unknown[]).includes(item.id),
          ),
        `Complete every ${room.name} checklist task before finishing.`,
        "incomplete",
      );
      return [
        room.id,
        {
          roomId: room.id,
          status: "done" as const,
          checkedItemIds: room.checklist.map((item) => item.id),
          notes: text(saved.notes, 2000, "Room note"),
          updatedAt: timestamp(saved.updatedAt),
        },
      ];
    }),
  );
  return { version: 1, mode: "practice", jobId, rooms };
}
function photos(value: unknown, jobId: string): PracticePhotoMetadata[] {
  const parsed = list(
    value,
    (entry): PracticePhotoMetadata => {
      const photo = record(entry, "Persisted photo metadata");
      requireValue(
        photo.scope === "room" ||
          photo.scope === "inventory" ||
          photo.scope === "issue" ||
          photo.scope === "purchase",
        "Persisted photo scope is invalid.",
        "photo_linkage",
      );
      const id = photoId(photo.id);
      const key = text(photo.key, 80, "Photo linkage key", true);
      if (photo.scope === "room")
        requireValue(
          getPracticeRooms(jobId).some((room) => room.id === key),
          "Room photo is linked to an unknown room.",
          "photo_linkage",
        );
      if (photo.scope === "inventory")
        requireValue(
          config(jobId).inventory.some((item) => item.id === key),
          "Inventory photo is linked to an unknown item.",
          "photo_linkage",
        );
      if (photo.scope === "issue" || photo.scope === "purchase") draftId(key);
      return { id, scope: photo.scope, key };
    },
    "Persisted photos",
    PRACTICE_TURNOVER_LIMITS.photos,
  );
  requireValue(
    new Set(parsed.map((photo) => photo.id)).size === parsed.length,
    "Persisted photo IDs must be unique.",
    "photo_linkage",
  );
  return parsed;
}
function linked(
  ids: readonly string[],
  metadata: PracticePhotoMetadata[],
  scope: PracticePhotoScope,
  key: string,
) {
  for (const id of ids)
    requireValue(
      metadata.some(
        (photo) =>
          photo.id === id && photo.scope === scope && photo.key === key,
      ),
      `Photo ${id} must be persisted and linked to the correct ${scope}.`,
      "photo_linkage",
    );
}
function evidence(
  state: Pick<
    PracticeTurnoverState,
    "inventory" | "issues" | "purchases" | "departure"
  >,
  metadata: PracticePhotoMetadata[],
  jobId: string,
) {
  for (const room of getPracticeRooms(jobId))
    requireValue(
      metadata.some((photo) => photo.scope === "room" && photo.key === room.id),
      `Save at least one photo for ${room.name} before finishing.`,
      "photo_linkage",
    );
  for (const item of config(jobId).inventory) {
    quantity(state.inventory[item.id].actualInput);
    linked(state.inventory[item.id].photoIds, metadata, "inventory", item.id);
  }
  for (const saved of state.issues) {
    linked(saved.photoIds, metadata, "issue", saved.id);
    requireValue(
      saved.urgency !== "urgent" || saved.safetyAcknowledgedAt !== null,
      "Explicitly acknowledge the safety instructions for every urgent issue before finishing. Practice mode does not notify anyone.",
      "incomplete",
    );
  }
  for (const saved of state.purchases)
    linked(saved.photoIds, metadata, "purchase", saved.id);
  for (const photo of metadata) {
    if (photo.scope === "issue")
      requireValue(
        state.issues.some(
          (saved) =>
            saved.id === photo.key && saved.photoIds.includes(photo.id),
        ),
        "An issue photo is not linked to a committed issue.",
        "photo_linkage",
      );
    if (photo.scope === "purchase")
      requireValue(
        state.purchases.some(
          (saved) =>
            saved.id === photo.key && saved.photoIds.includes(photo.id),
        ),
        "A receipt photo is not linked to a committed purchase.",
        "photo_linkage",
      );
    if (photo.scope === "inventory")
      requireValue(
        state.inventory[photo.key].photoIds.includes(photo.id),
        "An inventory photo is not linked to its saved inventory item.",
        "photo_linkage",
      );
  }
  requireValue(
    state.departure.checkedIds.length ===
      config(jobId).departureChecks.length &&
      state.departure.updatedAt !== null,
    "Complete every Seton Social departure check before finishing.",
    "incomplete",
  );
}
function reviewEvidence(value: unknown): PracticeReviewEvidence {
  const input = record(value, "Practice review");
  requireValue(
    input.localPractice === true,
    "Review must explicitly be a local practice action.",
  );
  requireValue(
    input.status === "pending" ||
      input.status === "approved" ||
      input.status === "changes_requested",
    "Practice review status is invalid.",
  );
  return {
    status: input.status,
    note: text(input.note, 2000, "Review note"),
    localPractice: true,
    reviewedAt: timestamp(input.reviewedAt),
  };
}
function defaults(jobId: string): PracticeTurnoverState {
  return {
    version: 1,
    mode: "practice",
    jobId,
    inventory: Object.fromEntries(
      config(jobId).inventory.map((item) => [
        item.id,
        {
          itemId: item.id,
          actualInput: "",
          note: "",
          photoIds: [],
          updatedAt: null,
        },
      ]),
    ),
    issueDraft: null,
    issues: [],
    purchaseDraft: null,
    purchases: [],
    departure: { checkedIds: [], updatedAt: null },
    finished: null,
    review: null,
  };
}
function finishedRecord(
  value: unknown,
  state: PracticeTurnoverState,
): PracticeFinishedRecord {
  const input = record(value, "Finished record");
  requireValue(
    input.version === 1 &&
      input.mode === "practice" &&
      input.jobId === state.jobId &&
      input.localOnly === true &&
      input.timeSource === "device",
    "Finished record must be local practice evidence.",
  );
  const savedClock = clock(input.clock, state.jobId);
  const startedAt = timestamp(input.startedAt);
  const endedAt = timestamp(input.endedAt);
  const elapsed = Date.parse(endedAt) - Date.parse(startedAt);
  requireValue(
    startedAt === savedClock.startedAt &&
      elapsed >= 0 &&
      input.durationSeconds === Math.floor(elapsed / 1000),
    "Finished device clock duration is inconsistent.",
  );
  const savedInventory = inventory(input.inventory, state.jobId);
  const savedIssues = uniqueRecords(list(input.issues, issue, "Saved issues"));
  const savedPurchases = uniqueRecords(
    list(
      input.purchases,
      (entry) => purchase(entry, state.jobId),
      "Saved purchases",
    ),
  );
  const savedDeparture = departure(input.departure, state.jobId);
  requireValue(
    JSON.stringify(savedInventory) === JSON.stringify(state.inventory) &&
      JSON.stringify(savedIssues) === JSON.stringify(state.issues) &&
      JSON.stringify(savedPurchases) === JSON.stringify(state.purchases) &&
      JSON.stringify(savedDeparture) === JSON.stringify(state.departure),
    "Finished snapshot must match the locked cleaner record.",
  );
  const metadata = photos(input.photos, state.jobId);
  evidence(
    {
      inventory: savedInventory,
      issues: savedIssues,
      purchases: savedPurchases,
      departure: savedDeparture,
    },
    metadata,
    state.jobId,
  );
  const rawInventory = record(input.inventory, "Finished inventory");
  const fullInventory = Object.fromEntries(
    config(state.jobId).inventory.map((item) => {
      const raw = record(rawInventory[item.id], "Finished inventory item");
      const actualQuantity = quantity(savedInventory[item.id].actualInput);
      requireValue(
        raw.actualQuantity === actualQuantity &&
          raw.name === item.name &&
          raw.expectedQuantity === item.expectedQuantity &&
          raw.unit === item.unit &&
          raw.lowStock === actualQuantity < item.expectedQuantity,
        "Finished inventory summary is inconsistent.",
      );
      return [
        item.id,
        {
          ...savedInventory[item.id],
          name: item.name,
          expectedQuantity: item.expectedQuantity,
          unit: item.unit,
          actualQuantity,
          lowStock: actualQuantity < item.expectedQuantity,
        },
      ];
    }),
  );
  return {
    version: 1,
    mode: "practice",
    jobId: state.jobId,
    localOnly: true,
    timeSource: "device",
    clock: savedClock,
    startedAt,
    endedAt,
    endLocation: location(input.endLocation),
    durationSeconds: Math.floor(elapsed / 1000),
    inventory: fullInventory,
    issues: savedIssues,
    purchases: savedPurchases,
    rooms: doneRooms(input.rooms, state.jobId),
    photos: metadata,
    departure: savedDeparture,
  };
}
function validateState(value: unknown, jobId: string): PracticeTurnoverState {
  const input = record(value, "Stored turnover state");
  requireValue(
    input.version === 1 && input.mode === "practice" && input.jobId === jobId,
    "Stored turnover version, mode or job identity is invalid.",
  );
  const state: PracticeTurnoverState = {
    version: 1,
    mode: "practice",
    jobId,
    inventory: inventory(input.inventory, jobId),
    issueDraft: input.issueDraft === null ? null : issueDraft(input.issueDraft),
    issues: uniqueRecords(list(input.issues, issue, "Saved issues")),
    purchaseDraft:
      input.purchaseDraft === null ? null : purchaseDraft(input.purchaseDraft),
    purchases: uniqueRecords(
      list(
        input.purchases,
        (entry) => purchase(entry, jobId),
        "Saved purchases",
      ),
    ),
    departure: departure(input.departure, jobId),
    finished: null,
    review: null,
  };
  requireValue(
    !state.issueDraft ||
      !state.issues.some((saved) => saved.id === state.issueDraft?.id),
    "An issue draft cannot reuse a committed ID.",
  );
  requireValue(
    !state.purchaseDraft ||
      !state.purchases.some((saved) => saved.id === state.purchaseDraft?.id),
    "A purchase draft cannot reuse a committed ID.",
  );
  if (input.finished !== null) {
    requireValue(
      state.issueDraft === null && state.purchaseDraft === null,
      "Finished record cannot contain uncommitted form drafts.",
    );
    state.finished = freezeDeep(finishedRecord(input.finished, state));
    const savedReview = record(input.review, "Finished practice review");
    state.review = {
      ...reviewEvidence(savedReview),
      history: list(
        savedReview.history,
        reviewEvidence,
        "Previous practice reviews",
        PRACTICE_TURNOVER_LIMITS.reviews,
      ),
    };
  } else
    requireValue(
      input.review === null,
      "Review is only available for a finished practice record.",
    );
  return state;
}

// Pure readiness report. It lists independent missing tasks rather than stopping
// at the first failure. This is not an authorization or a storage/media verifier.
export function getPracticeTurnoverOutstandingRequirements(
  jobId: string,
  state: PracticeTurnoverState,
  input: PracticeFinishInput,
): TurnoverResult<PracticeOutstandingRequirement[]> {
  return result(() => {
    const configured = config(jobId);
    let valid: PracticeTurnoverState;
    try {
      valid = validateState(state, jobId);
    } catch {
      fail(
        "Practice turnover state is corrupt. Nothing was changed.",
        "corrupt_state",
      );
    }
    if (valid.finished) return [];
    const supplied = record(input, "Readiness input");
    const missing: PracticeOutstandingRequirement[] = [];
    function add(
      key: string,
      code: PracticeTurnoverErrorCode,
      message: string,
    ) {
      missing.push({ key, code, message });
    }
    function check(
      key: string,
      action: () => unknown,
      fallback: PracticeTurnoverErrorCode = "incomplete",
    ) {
      const checked = result(action);
      if (!checked.ok)
        add(
          key,
          checked.code === "invalid_input" ? fallback : checked.code,
          checked.error,
        );
    }
    check("clock", () => clock(supplied.clock, jobId), "invalid_clock");
    check(
      "end-location",
      () => location(supplied.endLocation),
      "invalid_clock",
    );
    if (supplied.hasPendingOrFailedMedia !== false)
      add(
        "media-unsaved",
        "incomplete",
        "Resolve every pending or failed local photo before finishing.",
      );
    if (valid.issueDraft)
      add(
        "issue-draft",
        "incomplete",
        "Commit or explicitly discard the open issue form.",
      );
    if (valid.purchaseDraft)
      add(
        "purchase-draft",
        "incomplete",
        "Commit or explicitly discard the open purchase form.",
      );
    const parsedPhotos = result(() => photos(supplied.photos, jobId));
    const metadata = parsedPhotos.ok ? parsedPhotos.value : [];
    if (!parsedPhotos.ok)
      add("photo-metadata", parsedPhotos.code, parsedPhotos.error);
    const parsedRooms = result(() => {
      const snapshot = record(supplied.rooms, "Room snapshot");
      requireValue(
        snapshot.version === 1 &&
          snapshot.mode === "practice" &&
          snapshot.jobId === jobId,
        "Use the room snapshot for this practice job.",
        "incomplete",
      );
      const entries = record(snapshot.rooms, "Rooms");
      const allowed = getPracticeRooms(jobId);
      requireValue(
        Object.keys(entries).length === allowed.length &&
          allowed.every((room) => Object.hasOwn(entries, room.id)),
        "Room snapshot must contain every configured room.",
        "incomplete",
      );
      return entries;
    });
    if (!parsedRooms.ok) add("rooms-snapshot", "incomplete", parsedRooms.error);
    for (const room of getPracticeRooms(jobId)) {
      check(`room:${room.id}:done`, () => {
        const saved = record(
          parsedRooms.ok ? parsedRooms.value[room.id] : undefined,
          room.name,
        );
        requireValue(
          saved.roomId === room.id &&
            saved.status === "done" &&
            Array.isArray(saved.checkedItemIds) &&
            saved.checkedItemIds.length === room.checklist.length &&
            new Set(saved.checkedItemIds).size === room.checklist.length &&
            room.checklist.every((task) =>
              (saved.checkedItemIds as unknown[]).includes(task.id),
            ),
          `Complete every ${room.name} task and mark the room Done.`,
          "incomplete",
        );
        timestamp(saved.updatedAt);
        text(saved.notes, 2000, "Room note");
      });
      if (
        !metadata.some(
          (photo) => photo.scope === "room" && photo.key === room.id,
        )
      )
        add(
          `room:${room.id}:photo`,
          "photo_linkage",
          `Save at least one photo for ${room.name}.`,
        );
    }
    for (const item of configured.inventory) {
      const saved = valid.inventory[item.id];
      const parsed = parsePracticeQuantity(saved.actualInput);
      if (!parsed.ok)
        add(
          `inventory:${item.id}:count`,
          "incomplete",
          `Record a valid actual count for ${item.name}. ${parsed.error}`,
        );
      check(
        `inventory:${item.id}:photos`,
        () => linked(saved.photoIds, metadata, "inventory", item.id),
        "photo_linkage",
      );
    }
    for (const saved of valid.issues) {
      check(
        `issue:${saved.id}:photos`,
        () => linked(saved.photoIds, metadata, "issue", saved.id),
        "photo_linkage",
      );
      if (saved.urgency === "urgent" && saved.safetyAcknowledgedAt === null)
        add(
          `issue:${saved.id}:safety`,
          "incomplete",
          `Explicitly acknowledge the safety instructions for the urgent issue at ${saved.location}. Practice mode does not notify anyone.`,
        );
    }
    for (const saved of valid.purchases)
      check(
        `purchase:${saved.id}:receipt`,
        () => linked(saved.photoIds, metadata, "purchase", saved.id),
        "photo_linkage",
      );
    for (const photo of metadata) {
      const committed =
        photo.scope === "room" ||
        (photo.scope === "inventory" &&
          valid.inventory[photo.key].photoIds.includes(photo.id)) ||
        (photo.scope === "issue" &&
          valid.issues.some(
            (saved) =>
              saved.id === photo.key && saved.photoIds.includes(photo.id),
          )) ||
        (photo.scope === "purchase" &&
          valid.purchases.some(
            (saved) =>
              saved.id === photo.key && saved.photoIds.includes(photo.id),
          ));
      if (!committed)
        add(
          `photo:${photo.id}:orphan`,
          "photo_linkage",
          `Link photo ${photo.id} to its saved ${photo.scope} record or explicitly remove the unused photo.`,
        );
    }
    for (const departureCheck of configured.departureChecks) {
      if (!valid.departure.checkedIds.includes(departureCheck.id))
        add(
          `departure:${departureCheck.id}`,
          "incomplete",
          departureCheck.label,
        );
    }
    if (
      valid.departure.checkedIds.length === configured.departureChecks.length &&
      valid.departure.updatedAt === null
    )
      add(
        "departure-save",
        "incomplete",
        "Save the completed departure checks.",
      );
    return missing;
  });
}

export function createPracticeTurnover(
  storage: PracticeTurnoverStorage,
  options?: { now?: () => Date },
): PracticeTurnoverService {
  const now = options?.now ?? (() => new Date());
  type Pending = {
    beforeRaw: string | null;
    serialized: string;
    state: PracticeTurnoverState;
    recovery: PracticeTurnoverRecovery;
  };
  const pending = new Map<string, Pending>();
  function deviceTime(): string {
    try {
      return timestamp(now().toISOString());
    } catch {
      fail("Device clock time could not be read.", "invalid_clock");
    }
  }
  function raw(jobId: string): string | null {
    config(jobId);
    let stored: string | null;
    try {
      stored = storage.getItem(PRACTICE_TURNOVER_STORAGE_PREFIX + jobId);
    } catch {
      fail(
        "Practice turnover storage could not be read. Nothing was changed.",
        "storage_read",
      );
    }
    requireValue(
      stored === null || typeof stored === "string",
      "Stored practice turnover data is invalid.",
      "corrupt_state",
    );
    return stored;
  }
  function readBase(jobId: string): {
    raw: string | null;
    state: PracticeTurnoverState;
  } {
    const stored = raw(jobId);
    if (stored === null) return { raw: stored, state: defaults(jobId) };
    try {
      return { raw: stored, state: validateState(JSON.parse(stored), jobId) };
    } catch (error) {
      fail(
        `Stored practice turnover data is corrupt. Nothing was erased. ${error instanceof Error ? error.message : ""}`,
        "corrupt_state",
      );
    }
  }
  function mutableBase(jobId: string) {
    config(jobId);
    const attempt = pending.get(jobId);
    if (attempt)
      throw new Fault(
        "recovery_required",
        "Resolve the unverified save with an explicit retry. Keep the visible drafts.",
        clone(attempt.recovery),
      );
    const base = readBase(jobId);
    requireValue(
      base.state.finished === null,
      "This finished practice record is locked against cleaner edits.",
      "finished_locked",
    );
    return base;
  }
  function persist(
    jobId: string,
    base: { raw: string | null; state: PracticeTurnoverState },
    candidate: PracticeTurnoverState,
  ): PracticeTurnoverState {
    const state = validateState(candidate, jobId);
    const serialized = JSON.stringify(state);
    if (JSON.stringify(base.state) === serialized) return base.state;
    const attempt: Pending = {
      beforeRaw: base.raw,
      serialized,
      state,
      recovery: {
        action: "retryPendingWrite",
        attemptedState: clone(state),
        visibleDrafts: {
          issueDraft: clone(state.issueDraft ?? base.state.issueDraft),
          purchaseDraft: clone(state.purchaseDraft ?? base.state.purchaseDraft),
        },
      },
    };
    function unverified(
      code: "storage_write" | "storage_verify",
      message: string,
    ): never {
      pending.set(jobId, attempt);
      throw new Fault(code, message, clone(attempt.recovery));
    }
    try {
      storage.setItem(PRACTICE_TURNOVER_STORAGE_PREFIX + jobId, serialized);
    } catch {
      unverified(
        "storage_write",
        "Practice turnover could not be saved. Keep the visible drafts and explicitly retry.",
      );
    }
    let saved: string | null;
    try {
      saved = storage.getItem(PRACTICE_TURNOVER_STORAGE_PREFIX + jobId);
    } catch {
      unverified(
        "storage_verify",
        "Practice turnover save could not be verified because storage could not be read. Keep the visible drafts.",
      );
    }
    if (saved !== serialized)
      unverified(
        "storage_verify",
        "Practice turnover save could not be verified because stored data did not match. Nothing was rolled back.",
      );
    pending.delete(jobId);
    return state;
  }
  function read(jobId: string) {
    return result(() => readBase(jobId).state);
  }
  function outstandingRequirements(jobId: string, input: PracticeFinishInput) {
    return result(() => {
      const base = readBase(jobId);
      const requirements = getPracticeTurnoverOutstandingRequirements(
        jobId,
        base.state,
        input,
      );
      if (!requirements.ok)
        throw new Fault(requirements.code, requirements.error);
      const attempt = pending.get(jobId);
      return attempt
        ? [
            {
              key: "save-unverified",
              code: "recovery_required" as const,
              message:
                "Explicitly retry the unverified local save and keep the visible drafts.",
            },
            ...requirements.value,
          ]
        : requirements.value;
    });
  }
  function saveInventory(
    jobId: string,
    itemId: string,
    input: PracticeInventoryInput,
  ) {
    return result(() => {
      const base = mutableBase(jobId);
      requireValue(
        config(jobId).inventory.some((item) => item.id === itemId),
        "This inventory item is not configured for Seton Social.",
      );
      const saved = inventoryInput(input);
      const previous = base.state.inventory[itemId];
      if (
        previous.actualInput === saved.actualInput &&
        previous.note === saved.note &&
        JSON.stringify(previous.photoIds) === JSON.stringify(saved.photoIds)
      )
        return base.state;
      const candidate = clone(base.state);
      candidate.inventory[itemId] = {
        itemId,
        ...saved,
        photoIds: [...saved.photoIds],
        updatedAt: deviceTime(),
      };
      return persist(jobId, base, candidate);
    });
  }
  function saveIssueDraft(jobId: string, draft: PracticeIssueDraft | null) {
    return result(() => {
      const base = mutableBase(jobId);
      const parsed = draft === null ? null : issueDraft(draft);
      requireValue(
        !parsed || !base.state.issues.some((saved) => saved.id === parsed.id),
        "Use a new draft ID for a new issue.",
      );
      const candidate = clone(base.state);
      candidate.issueDraft = parsed;
      return persist(jobId, base, candidate);
    });
  }
  function commitIssue(
    jobId: string,
    id: string,
    metadata: readonly PracticePhotoMetadata[],
  ) {
    return result(() => {
      const base = mutableBase(jobId);
      draftId(id);
      if (base.state.issues.some((saved) => saved.id === id)) return base.state;
      const draft = base.state.issueDraft;
      requireValue(
        draft && draft.id === id,
        "Save this issue draft before committing it.",
      );
      requireValue(
        base.state.issues.length < PRACTICE_TURNOVER_LIMITS.records,
        "The practice issue record limit has been reached.",
      );
      const createdAt = deviceTime();
      const saved = issue({
        ...draft,
        createdAt,
        safetyAcknowledgedAt: draft.safetyAcknowledged ? createdAt : null,
        responsibility: "not_assessed",
        managerNotified: false,
      });
      linked(saved.photoIds, photos(metadata, jobId), "issue", id);
      const candidate = clone(base.state);
      candidate.issues.push(saved);
      candidate.issueDraft = null;
      return persist(jobId, base, candidate);
    });
  }
  function acknowledgeIssueSafety(
    jobId: string,
    id: string,
    acknowledged: boolean,
  ) {
    return result(() => {
      const base = mutableBase(jobId);
      draftId(id);
      requireValue(
        typeof acknowledged === "boolean",
        "Safety acknowledgement must be explicit true or false.",
      );
      const index = base.state.issues.findIndex((saved) => saved.id === id);
      requireValue(index >= 0, "This saved issue does not exist.");
      if (base.state.issues[index].safetyAcknowledged === acknowledged)
        return base.state;
      const candidate = clone(base.state);
      candidate.issues[index].safetyAcknowledged = acknowledged;
      candidate.issues[index].safetyAcknowledgedAt = acknowledged
        ? deviceTime()
        : null;
      return persist(jobId, base, candidate);
    });
  }
  function savePurchaseDraft(
    jobId: string,
    draft: PracticePurchaseDraft | null,
  ) {
    return result(() => {
      const base = mutableBase(jobId);
      const parsed = draft === null ? null : purchaseDraft(draft);
      requireValue(
        !parsed ||
          !base.state.purchases.some((saved) => saved.id === parsed.id),
        "Use a new draft ID for a new purchase.",
      );
      const candidate = clone(base.state);
      candidate.purchaseDraft = parsed;
      return persist(jobId, base, candidate);
    });
  }
  function commitPurchase(
    jobId: string,
    id: string,
    metadata: readonly PracticePhotoMetadata[],
  ) {
    return result(() => {
      const base = mutableBase(jobId);
      draftId(id);
      if (base.state.purchases.some((saved) => saved.id === id))
        return base.state;
      const draft = base.state.purchaseDraft;
      requireValue(
        draft && draft.id === id,
        "Save this purchase draft before committing it.",
      );
      requireValue(
        base.state.purchases.length < PRACTICE_TURNOVER_LIMITS.records,
        "The practice purchase record limit has been reached.",
      );
      const saved = purchase(
        {
          ...draft,
          quantity: quantity(draft.quantityInput, true),
          amountCents: money(draft.amountInput),
          actualQuantity: quantity(draft.actualInput),
          createdAt: deviceTime(),
        },
        jobId,
      );
      linked(saved.photoIds, photos(metadata, jobId), "purchase", id);
      const candidate = clone(base.state);
      candidate.purchases.push(saved);
      candidate.purchaseDraft = null;
      // This is an absolute observed count, never previous count plus quantity.
      candidate.inventory[saved.itemId].actualInput = String(
        saved.actualQuantity,
      );
      candidate.inventory[saved.itemId].updatedAt = saved.createdAt;
      return persist(jobId, base, candidate);
    });
  }
  function reconcileMedia(
    jobId: string,
    input: readonly PracticePhotoMetadata[],
  ) {
    return result(() => {
      const base = mutableBase(jobId);
      const metadata = photos(input, jobId);
      const idsFor = (scope: PracticePhotoScope, key: string) =>
        metadata
          .filter((photo) => photo.scope === scope && photo.key === key)
          .map((photo) => photo.id);
      const candidate = clone(base.state);
      for (const item of config(jobId).inventory)
        candidate.inventory[item.id].photoIds = idsFor("inventory", item.id);
      // A deleted last required photo leaves an incomplete record with the last
      // linkage retained until a replacement is saved. Never invent new evidence.
      for (const saved of candidate.issues) {
        const ids = idsFor("issue", saved.id);
        if (ids.length) saved.photoIds = ids;
      }
      for (const saved of candidate.purchases) {
        const ids = idsFor("purchase", saved.id);
        if (ids.length) saved.photoIds = ids;
      }
      return persist(jobId, base, candidate);
    });
  }
  function setDeparture(
    jobId: string,
    input: { checkedIds: readonly string[] },
  ) {
    return result(() => {
      const base = mutableBase(jobId);
      const parsed = departure(
        {
          ...record(input, "Departure input"),
          updatedAt: base.state.departure.updatedAt,
        },
        jobId,
      );
      if (
        JSON.stringify(parsed.checkedIds) ===
        JSON.stringify(base.state.departure.checkedIds)
      )
        return base.state;
      const candidate = clone(base.state);
      candidate.departure = { ...parsed, updatedAt: deviceTime() };
      return persist(jobId, base, candidate);
    });
  }
  function finish(jobId: string, input: PracticeFinishInput) {
    return result(() => {
      config(jobId);
      const attempt = pending.get(jobId);
      if (attempt)
        throw new Fault(
          "recovery_required",
          "Explicitly retry the unverified save before finishing.",
          clone(attempt.recovery),
        );
      const base = readBase(jobId);
      // A repeat completion neither reads the device clock nor fabricates a new snapshot.
      if (base.state.finished) return base.state;
      const supplied = record(input, "Finish input");
      requireValue(
        supplied.hasPendingOrFailedMedia === false,
        "Resolve every pending or failed local photo before finishing.",
        "incomplete",
      );
      requireValue(
        base.state.issueDraft === null && base.state.purchaseDraft === null,
        "Commit or explicitly discard the open issue and purchase forms before finishing.",
        "incomplete",
      );
      const session = clock(supplied.clock, jobId);
      const rooms = doneRooms(supplied.rooms, jobId);
      const metadata = photos(supplied.photos, jobId);
      evidence(base.state, metadata, jobId);
      const endLocation = location(supplied.endLocation);
      const endedAt = deviceTime();
      requireValue(
        Date.parse(endedAt) >= Date.parse(session.startedAt),
        "Device finish time cannot precede the actual clock start.",
        "invalid_clock",
      );
      const candidate = clone(base.state);
      candidate.finished = {
        version: 1,
        mode: "practice",
        jobId,
        localOnly: true,
        timeSource: "device",
        clock: session,
        startedAt: session.startedAt,
        endedAt,
        endLocation,
        durationSeconds: Math.floor(
          (Date.parse(endedAt) - Date.parse(session.startedAt)) / 1000,
        ),
        inventory: Object.fromEntries(
          config(jobId).inventory.map((item) => {
            const saved = candidate.inventory[item.id];
            const actualQuantity = quantity(saved.actualInput);
            return [
              item.id,
              {
                ...saved,
                name: item.name,
                expectedQuantity: item.expectedQuantity,
                unit: item.unit,
                actualQuantity,
                lowStock: actualQuantity < item.expectedQuantity,
              },
            ];
          }),
        ),
        issues: clone(candidate.issues),
        purchases: clone(candidate.purchases),
        rooms,
        photos: metadata,
        departure: clone(candidate.departure),
      };
      candidate.review = {
        status: "pending",
        note: "",
        localPractice: true,
        reviewedAt: endedAt,
        history: [],
      };
      return persist(jobId, base, candidate);
    });
  }
  function saveReviewNote(jobId: string, note: string) {
    return result(() => {
      config(jobId);
      const attempt = pending.get(jobId);
      if (attempt)
        throw new Fault(
          "recovery_required",
          "Explicitly retry the unverified local note save.",
          clone(attempt.recovery),
        );
      const base = readBase(jobId);
      requireValue(
        base.state.finished && base.state.review,
        "Finish the local practice record before adding a review note.",
        "incomplete",
      );
      const parsed = text(note, 2000, "Review note");
      if (parsed === base.state.review.note) return base.state;
      const candidate = clone(base.state);
      candidate.review!.note = parsed;
      // Typing a local note is not a new QC outcome or approval. It leaves the
      // last explicit decision timestamp/history unchanged, without a per-key limit.
      return persist(jobId, base, candidate);
    });
  }
  function review(
    jobId: string,
    input: { status: PracticeReviewStatus; note?: string; localPractice: true },
  ) {
    return result(() => {
      config(jobId);
      const attempt = pending.get(jobId);
      if (attempt)
        throw new Fault(
          "recovery_required",
          "Explicitly retry the unverified save before reviewing.",
          clone(attempt.recovery),
        );
      const base = readBase(jobId);
      requireValue(
        base.state.finished && base.state.review,
        "Finish this local practice record before reviewing it.",
        "incomplete",
      );
      const supplied = record(input, "Review input");
      const current = base.state.review;
      const parsed = reviewEvidence({
        ...supplied,
        note: supplied.note === undefined ? "" : supplied.note,
        reviewedAt: current.reviewedAt,
      });
      if (parsed.status === current.status && parsed.note === current.note)
        return base.state;
      requireValue(
        current.history.length < PRACTICE_TURNOVER_LIMITS.reviews,
        "The local practice review history limit has been reached.",
      );
      const candidate = clone(base.state);
      candidate.review = {
        ...parsed,
        reviewedAt: deviceTime(),
        history: [
          ...current.history,
          {
            status: current.status,
            note: current.note,
            localPractice: true,
            reviewedAt: current.reviewedAt,
          },
        ],
      };
      return persist(jobId, base, candidate);
    });
  }
  function retryPendingWrite(jobId: string) {
    return result(() => {
      config(jobId);
      const attempt = pending.get(jobId);
      if (!attempt) return readBase(jobId).state;
      const stored = raw(jobId);
      if (stored === attempt.serialized) {
        const saved = readBase(jobId).state;
        pending.delete(jobId);
        return saved;
      }
      if (stored !== attempt.beforeRaw)
        throw new Fault(
          "recovery_conflict",
          "Stored data changed after the failed save. Nothing was overwritten. Keep the visible drafts and inspect the saved data.",
          clone(attempt.recovery),
        );
      const base = readBase(jobId);
      return persist(jobId, base, attempt.state);
    });
  }
  return {
    read,
    outstandingRequirements,
    saveInventory,
    saveIssueDraft,
    commitIssue,
    acknowledgeIssueSafety,
    savePurchaseDraft,
    commitPurchase,
    reconcileMedia,
    setDeparture,
    finish,
    review,
    saveReviewNote,
    retryPendingWrite,
  };
}
