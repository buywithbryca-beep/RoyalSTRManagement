import {
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
} from "react";
import type { ReactElement, ReactNode } from "react";
import { ArrowRightIcon, CheckCircleIcon } from "@phosphor-icons/react";
import { PracticePhotos } from "./PracticePhotos";
import { ClockOutPanel } from "./ClockOutPanel";
import { getPracticeRooms } from "../services/practiceRoomConfig";
import type {
  PracticeClockSession,
  PracticeLocation,
} from "../services/practiceClock";
import type { PracticeRoomsSnapshot } from "../services/practiceRooms";
import {
  getPracticeTurnoverConfig,
  PRACTICE_ISSUE_CATEGORIES,
  PRACTICE_URGENT_SAFETY_NOTICE,
} from "../services/practiceTurnoverConfig";
import {
  getPracticeTurnoverOutstandingRequirements,
  parsePracticeQuantity,
} from "../services/practiceTurnover";
import type {
  PracticeIssueDraft,
  PracticePurchaseDraft,
  PracticeTurnoverService,
  PracticeTurnoverState,
  TurnoverResult,
  PracticePhotoMetadata,
} from "../services/practiceTurnover";
import {
  hasPendingMedia,
  listPracticeMedia,
  waitForPendingMedia,
} from "../services/practiceMedia";

export async function confirmedEvidence(
  jobId: string,
): Promise<PracticePhotoMetadata[]> {
  const all = await listPracticeMedia(jobId); // Joins original blobs: metadata alone is not proof of evidence.
  return all
    .filter((item) =>
      ["room", "inventory", "issue", "purchase"].includes(item.scope),
    )
    .map((item) => ({
      id: item.id,
      scope: item.scope as PracticePhotoMetadata["scope"],
      key: item.key,
    }));
}
export function linkedEvidence(
  state: PracticeTurnoverState,
  photos: readonly PracticePhotoMetadata[],
): PracticePhotoMetadata[] {
  return photos.filter(
    (photo) =>
      photo.scope === "room" ||
      photo.scope === "inventory" ||
      (photo.scope === "issue" &&
        state.issues.some((issue) => issue.id === photo.key)) ||
      (photo.scope === "purchase" &&
        state.purchases.some((purchase) => purchase.id === photo.key)),
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flow-field">
      <span>{label}</span>
      {isValidElement(children)
        ? cloneElement(children as ReactElement<{ "aria-label"?: string }>, {
            "aria-label": label,
          })
        : children}
    </label>
  );
}
const newIssue = (): PracticeIssueDraft => ({
  id: crypto.randomUUID(),
  location: "",
  category: "",
  note: "",
  urgency: "",
  photoIds: [],
  safetyAcknowledged: false,
});
const newPurchase = (): PracticePurchaseDraft => ({
  id: crypto.randomUUID(),
  itemId: "",
  quantityInput: "",
  amountInput: "",
  actualInput: "",
  note: "",
  photoIds: [],
});
export interface WorkflowProps {
  jobId: string;
  section: string;
  state: PracticeTurnoverState;
  service: PracticeTurnoverService;
  active: boolean;
  rooms: PracticeRoomsSnapshot | null;
  clock: PracticeClockSession | null;
  onResult: (
    result: TurnoverResult<PracticeTurnoverState>,
    retry?: () => TurnoverResult<PracticeTurnoverState>,
  ) => boolean;
  recovering?: boolean;
  onBusyChange?: (busy: boolean) => void;
  readLatest?: () => {
    clock: PracticeClockSession | null;
    rooms: PracticeRoomsSnapshot | null;
  };
  navigate: (path: string) => void;
  manager?: boolean;
}
function apply(
  props: WorkflowProps,
  action: () => TurnoverResult<PracticeTurnoverState>,
) {
  return props.onResult(action(), action);
}
export function PracticeWorkflow(props: WorkflowProps) {
  const config = getPracticeTurnoverConfig(props.jobId);
  if (!config)
    return (
      <p className="practice-error" role="alert">
        This practice property is not configured.
      </p>
    );
  const { state, section } = props;
  if (section === "summary") return <Summary {...props} />;
  if (section === "inventory")
    return (
      <section className="section-preview flow-section">
        <div>
          <p className="eyebrow">PROPERTY SPECIFIC SUPPLIES</p>
          <h2>Inventory</h2>
        </div>
        <p>
          Count only the Seton Social supplies below. Zero is a valid count. A
          shortage is flagged automatically. Your observations stay on this
          device.
        </p>
        {config.inventory.map((item) => (
          <InventoryItem key={item.id} {...props} item={item} />
        ))}
        <button
          className="primary-button"
          onClick={() => props.navigate("/clean/job/before-you-leave")}
        >
          Continue to final checks
          <ArrowRightIcon size={20} />
        </button>
      </section>
    );
  if (section === "issues") return <IssueForm {...props} />;
  if (section === "purchases") return <PurchaseForm {...props} />;
  if (section === "before-you-leave") return <Departure {...props} />;
  return null;
}
function InventoryItem(
  props: WorkflowProps & {
    item: NonNullable<
      ReturnType<typeof getPracticeTurnoverConfig>
    >["inventory"][number];
  },
) {
  const saved = props.state.inventory[props.item.id];
  const [draft, setDraft] = useState(saved);
  const lastSaved = useRef(saved);
  useEffect(() => {
    if (saved !== lastSaved.current) {
      setDraft(saved);
      lastSaved.current = saved;
    }
  }, [saved]);
  const parsed = parsePracticeQuantity(draft.actualInput);
  const edit = (input: typeof draft) => {
    setDraft(input);
    apply(props, () =>
      props.service.saveInventory(props.jobId, props.item.id, input),
    );
  };
  return (
    <article className="inventory-card">
      <header>
        <div>
          <h3>{props.item.name}</h3>
          <p>
            Expected {props.item.expectedQuantity} {props.item.unit}
          </p>
        </div>
        {parsed.ok && parsed.value < props.item.expectedQuantity && (
          <span className="sample-pill">Low stock</span>
        )}
      </header>
      <Field label={`Actual ${props.item.name}`}>
        <input
          inputMode="numeric"
          maxLength={64}
          value={draft.actualInput}
          disabled={!props.active || props.recovering}
          placeholder="Enter a whole count"
          onChange={(e) => edit({ ...draft, actualInput: e.target.value })}
        />
      </Field>
      {draft.actualInput !== "" && !parsed.ok && (
        <p className="flow-status" role="alert">
          Use a whole count of 0 to 1000000. Your entry is retained so you can
          correct it.
        </p>
      )}
      <Field label={`Note for ${props.item.name}`}>
        <textarea
          maxLength={2000}
          value={draft.note}
          disabled={!props.active || props.recovering}
          placeholder="Optional fictional note"
          onChange={(e) => edit({ ...draft, note: e.target.value })}
        />
      </Field>
      <PracticePhotos
        jobId={props.jobId}
        scope="inventory"
        keyName={props.item.id}
        editable={props.active && !props.recovering}
      />
      <p className="flow-status">
        {saved.updatedAt
          ? "Observation saved on this device, not RoyalSTR."
          : "No count recorded yet."}
      </p>
    </article>
  );
}
function IssueForm(props: WorkflowProps) {
  const [draft, setDraft] = useState<PracticeIssueDraft>(
    () => props.state.issueDraft ?? newIssue(),
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const lastConfirmed = useRef(props.state.issueDraft);
  useEffect(() => {
    if (!props.recovering && props.state.issueDraft !== lastConfirmed.current) {
      setDraft(props.state.issueDraft ?? newIssue());
      lastConfirmed.current = props.state.issueDraft;
    }
  }, [props.state.issueDraft, props.recovering]);
  const edit = (next: PracticeIssueDraft) => {
    setDraft(next);
    setError("");
    apply(props, () => props.service.saveIssueDraft(props.jobId, next));
  };
  const commit = async () => {
    if (!props.active || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    props.onBusyChange?.(true);
    setError("");
    try {
      if (!(await waitForPendingMedia()))
        throw new Error("Retry or discard unfinished photo changes first.");
      const photos = await confirmedEvidence(props.jobId);
      const next = {
        ...draft,
        photoIds: photos
          .filter((p) => p.scope === "issue" && p.key === draft.id)
          .map((p) => p.id),
      };
      if (!apply(props, () => props.service.saveIssueDraft(props.jobId, next)))
        return;
      const result = props.service.commitIssue(props.jobId, draft.id, photos);
      if (
        props.onResult(result, () =>
          props.service.commitIssue(props.jobId, draft.id, photos),
        )
      )
        setDraft(newIssue());
      else setError(result.ok ? "" : result.error);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Report could not be saved. Your form is retained.",
      );
    } finally {
      submitting.current = false;
      setBusy(false);
      props.onBusyChange?.(false);
    }
  };
  const discard = () => {
    if (
      !window.confirm(
        "Discard this local report form? Saved reports and photos will remain. Unlinked photos do not count as a reported issue.",
      )
    )
      return;
    if (apply(props, () => props.service.saveIssueDraft(props.jobId, null))) {
      setDraft(newIssue());
      setError("");
    }
  };
  return (
    <section className="section-preview flow-section">
      <div>
        <p className="eyebrow">LET US KNOW WHAT NEEDS CARE</p>
        <h2>Report Issue</h2>
      </div>
      <p>
        Keep it factual. No guest or cleaner is automatically blamed. This is a
        local practice report, not a message to management.
      </p>
      {props.active && (
        <fieldset className="flow-form" disabled={busy || props.recovering}>
          <Field label="Room or location">
            <input
              list="practice-locations"
              maxLength={120}
              value={draft.location}
              onChange={(e) => edit({ ...draft, location: e.target.value })}
            />
            <datalist id="practice-locations">
              {getPracticeRooms(props.jobId).map((r) => (
                <option key={r.id} value={r.name} />
              ))}
            </datalist>
          </Field>
          <Field label="Issue category">
            <select
              value={draft.category}
              onChange={(e) => edit({ ...draft, category: e.target.value })}
            >
              <option value="">Choose a category</option>
              {PRACTICE_ISSUE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="What did you notice?">
            <textarea
              maxLength={2000}
              value={draft.note}
              onChange={(e) => edit({ ...draft, note: e.target.value })}
            />
          </Field>
          <Field label="Urgency">
            <select
              value={draft.urgency}
              onChange={(e) =>
                edit({
                  ...draft,
                  urgency: e.target.value as PracticeIssueDraft["urgency"],
                })
              }
            >
              <option value="">Choose urgency</option>
              <option value="routine">Routine</option>
              <option value="urgent">Urgent safety or readiness issue</option>
            </select>
          </Field>
          {draft.urgency === "urgent" && (
            <div className="flow-record flow-danger">
              <p>{PRACTICE_URGENT_SAFETY_NOTICE}</p>
              <label className="flow-check">
                <input
                  type="checkbox"
                  checked={draft.safetyAcknowledged}
                  onChange={(e) =>
                    edit({ ...draft, safetyAcknowledged: e.target.checked })
                  }
                />
                <span>
                  I have read the safety guidance. Any necessary contact must be
                  made outside Practice Mode.
                </span>
              </label>
            </div>
          )}
          <PracticePhotos
            jobId={props.jobId}
            scope="issue"
            keyName={draft.id}
            editable={!busy && !props.recovering}
          />
          <p>At least one saved issue photo is required.</p>
          {error && (
            <p className="practice-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="primary-button"
            disabled={busy || props.recovering}
            onClick={() => void commit()}
          >
            {busy ? "Verifying report…" : "Save practice report"}
            <ArrowRightIcon size={20} />
          </button>
          {props.state.issueDraft && (
            <button
              className="text-button"
              disabled={busy || props.recovering}
              onClick={discard}
            >
              Discard report form
            </button>
          )}
        </fieldset>
      )}
      {!props.active && (
        <p className="flow-status">
          Start practice Clock In to report an issue, or review the locked
          record below.
        </p>
      )}
      <h3>Saved practice reports · {props.state.issues.length}</h3>
      {props.state.issues.map((issue) => (
        <article
          className={`flow-record ${issue.urgency === "urgent" ? "flow-danger" : ""}`}
          key={issue.id}
        >
          <h3>
            {issue.location} ·{" "}
            {
              PRACTICE_ISSUE_CATEGORIES.find((c) => c.id === issue.category)
                ?.label
            }
          </h3>
          <p>{issue.note}</p>
          <p>
            {issue.urgency === "urgent" ? "Urgent" : "Routine"} · No manager
            notification sent
          </p>
          {issue.urgency === "urgent" && (
            <label className="flow-check">
              <input
                type="checkbox"
                disabled={!props.active || props.recovering}
                checked={issue.safetyAcknowledged}
                onChange={(e) =>
                  apply(props, () =>
                    props.service.acknowledgeIssueSafety(
                      props.jobId,
                      issue.id,
                      e.target.checked,
                    ),
                  )
                }
              />
              <span>Safety guidance acknowledged</span>
            </label>
          )}
          <PracticePhotos
            jobId={props.jobId}
            scope="issue"
            keyName={issue.id}
            editable={props.active && !props.recovering}
          />
        </article>
      ))}
      <button
        className="secondary-button"
        onClick={() => props.navigate("/clean/job")}
      >
        Return to your clean
      </button>
    </section>
  );
}
function PurchaseForm(props: WorkflowProps) {
  const [draft, setDraft] = useState<PracticePurchaseDraft>(
    () => props.state.purchaseDraft ?? newPurchase(),
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const config = getPracticeTurnoverConfig(props.jobId)!;
  const lastConfirmed = useRef(props.state.purchaseDraft);
  useEffect(() => {
    if (
      !props.recovering &&
      props.state.purchaseDraft !== lastConfirmed.current
    ) {
      setDraft(props.state.purchaseDraft ?? newPurchase());
      lastConfirmed.current = props.state.purchaseDraft;
    }
  }, [props.state.purchaseDraft, props.recovering]);
  const edit = (next: PracticePurchaseDraft) => {
    setDraft(next);
    setError("");
    apply(props, () => props.service.savePurchaseDraft(props.jobId, next));
  };
  const commit = async () => {
    if (!props.active || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    props.onBusyChange?.(true);
    setError("");
    try {
      if (!(await waitForPendingMedia()))
        throw new Error("Retry or discard unfinished receipt changes first.");
      const photos = await confirmedEvidence(props.jobId);
      const next = {
        ...draft,
        photoIds: photos
          .filter((p) => p.scope === "purchase" && p.key === draft.id)
          .map((p) => p.id),
      };
      if (
        !apply(props, () => props.service.savePurchaseDraft(props.jobId, next))
      )
        return;
      const result = props.service.commitPurchase(
        props.jobId,
        draft.id,
        photos,
      );
      if (
        props.onResult(result, () =>
          props.service.commitPurchase(props.jobId, draft.id, photos),
        )
      )
        setDraft(newPurchase());
      else setError(result.ok ? "" : result.error);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Purchase could not be saved. Your form is retained.",
      );
    } finally {
      submitting.current = false;
      setBusy(false);
      props.onBusyChange?.(false);
    }
  };
  const discard = () => {
    if (
      !window.confirm(
        "Discard this local purchase form? Saved purchases and receipts will remain.",
      )
    )
      return;
    if (
      apply(props, () => props.service.savePurchaseDraft(props.jobId, null))
    ) {
      setDraft(newPurchase());
      setError("");
    }
  };
  return (
    <section className="section-preview flow-section">
      <div>
        <p className="eyebrow">SUPPLIES AND RECEIPTS</p>
        <h2>Purchases</h2>
      </div>
      <p>
        Record a supply purchase and its receipt. This is not reimbursement
        approval or payment processing.
      </p>
      {props.active && (
        <fieldset className="flow-form" disabled={busy || props.recovering}>
          <Field label="Item purchased">
            <select
              value={draft.itemId}
              onChange={(e) => edit({ ...draft, itemId: e.target.value })}
            >
              <option value="">Choose a configured supply</option>
              {config.inventory.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.unit}
                </option>
              ))}
            </select>
          </Field>
          <div className="flow-row">
            <Field label="Quantity purchased">
              <input
                inputMode="numeric"
                maxLength={64}
                value={draft.quantityInput}
                onChange={(e) =>
                  edit({ ...draft, quantityInput: e.target.value })
                }
              />
            </Field>
            <Field label="Amount paid CAD">
              <input
                inputMode="decimal"
                maxLength={64}
                placeholder="0.00"
                value={draft.amountInput}
                onChange={(e) =>
                  edit({ ...draft, amountInput: e.target.value })
                }
              />
            </Field>
          </div>
          <Field label="New actual inventory count">
            <input
              inputMode="numeric"
              maxLength={64}
              value={draft.actualInput}
              onChange={(e) => edit({ ...draft, actualInput: e.target.value })}
            />
          </Field>
          <p>
            Enter the count observed after replenishing. Saving sets that count
            once; retry does not add the purchase twice.
          </p>
          <Field label="Purchase notes">
            <textarea
              maxLength={2000}
              value={draft.note}
              onChange={(e) => edit({ ...draft, note: e.target.value })}
            />
          </Field>
          <h3>Receipt photograph</h3>
          <PracticePhotos
            jobId={props.jobId}
            scope="purchase"
            keyName={draft.id}
            editable={!busy && !props.recovering}
          />
          <p>At least one saved receipt photograph is required.</p>
          {error && (
            <p className="practice-error" role="alert">
              {error}
            </p>
          )}
          <button
            className="primary-button"
            disabled={busy || props.recovering}
            onClick={() => void commit()}
          >
            {busy ? "Verifying purchase…" : "Save practice purchase"}
            <ArrowRightIcon size={20} />
          </button>
          {props.state.purchaseDraft && (
            <button
              className="text-button"
              disabled={busy || props.recovering}
              onClick={discard}
            >
              Discard purchase form
            </button>
          )}
        </fieldset>
      )}
      <h3>Saved practice purchases · {props.state.purchases.length}</h3>
      {props.state.purchases.map((purchase) => (
        <article className="flow-record" key={purchase.id}>
          <h3>
            {config.inventory.find((i) => i.id === purchase.itemId)?.name}
          </h3>
          <p>
            {purchase.quantity} purchased · CAD{" "}
            {(purchase.amountCents / 100).toFixed(2)} · New count{" "}
            {purchase.actualQuantity}
          </p>
          <p>{purchase.note}</p>
          <p>Recorded locally · not approved or paid</p>
          <PracticePhotos
            jobId={props.jobId}
            scope="purchase"
            keyName={purchase.id}
            editable={props.active && !props.recovering}
          />
        </article>
      ))}
      <button
        className="secondary-button"
        onClick={() => props.navigate("/clean/job")}
      >
        Return to your clean
      </button>
    </section>
  );
}
export function outstandingTasks(
  jobId: string,
  state: PracticeTurnoverState,
  rooms: PracticeRoomsSnapshot | null,
  photos: readonly PracticePhotoMetadata[],
  clock: PracticeClockSession | null,
): { label: string; path: string }[] {
  if (state.finished) return [];
  if (!rooms)
    return [{ label: "Recover the room record", path: "/clean/job/rooms" }];
  const report = getPracticeTurnoverOutstandingRequirements(jobId, state, {
    clock,
    rooms,
    photos: linkedEvidence(state, photos),
    hasPendingOrFailedMedia: hasPendingMedia(),
    endLocation: { status: "skipped" },
  });
  if (!report.ok) return [{ label: report.error, path: "/clean/job" }];
  return report.value
    .filter((task) => !task.key.startsWith("departure"))
    .map((task) => {
      const parts = task.key.split(":");
      const path =
        parts[0] === "room"
          ? `/clean/job/rooms/${parts[1]}`
          : parts[0] === "inventory"
            ? "/clean/job/inventory"
            : task.key.includes("issue")
              ? "/clean/job/issues"
              : task.key.includes("purchase")
                ? "/clean/job/purchases"
                : task.key === "clock"
                  ? "/clean/"
                  : task.key.startsWith("rooms")
                    ? "/clean/job/rooms"
                    : location.pathname;
      return { label: task.message, path };
    });
}
function Departure(props: WorkflowProps) {
  const [photos, setPhotos] = useState<PracticePhotoMetadata[]>([]);
  const [photoError, setPhotoError] = useState("");
  const config = getPracticeTurnoverConfig(props.jobId)!;
  useEffect(() => {
    let alive = true;
    const reload = () => {
      void confirmedEvidence(props.jobId)
        .then((all) => {
          if (alive) {
            setPhotos(all);
            setPhotoError("");
          }
        })
        .catch((e) => {
          if (alive)
            setPhotoError(
              e instanceof Error
                ? e.message
                : "Photo evidence could not be read.",
            );
        });
    };
    reload();
    window.addEventListener("royalclean:media-change", reload);
    return () => {
      alive = false;
      window.removeEventListener("royalclean:media-change", reload);
    };
  }, [props.jobId]);
  const missing = outstandingTasks(
    props.jobId,
    props.state,
    props.rooms,
    photos,
    props.clock,
  );
  const remainingFinalChecks = config.departureChecks.filter(
    (check) => !props.state.departure.checkedIds.includes(check.id),
  ).length;
  const finishBlocker = !props.active
    ? "Clock In to start this practice clean before finishing."
    : props.recovering
      ? "Use Retry local save to recover your current change before finishing."
      : photoError
        ? "Your saved photos could not be checked. Reopen this screen to retry before finishing."
        : missing.length > 0
          ? "Complete the items under Still to do, then tick the final checks above."
          : remainingFinalChecks > 0
            ? `Tick the ${remainingFinalChecks} remaining final ${remainingFinalChecks === 1 ? "check" : "checks"} above to finish this practice clean.`
            : null;
  const finish = async (endLocation: PracticeLocation) => {
    if (endLocation.status !== "captured")
      return "Capture a fresh departure location before self service clock out. Your saved work and running time are preserved.";
    props.onBusyChange?.(true);
    try {
      if (!(await waitForPendingMedia()))
        return "Resolve every pending or failed photo before finishing.";
      const original = await confirmedEvidence(props.jobId);
      const current = props.service.read(props.jobId);
      if (!current.ok) return current.error;
      if (
        !current.value.finished &&
        !apply(props, () => props.service.reconcileMedia(props.jobId, original))
      )
        return "Photo linkage could not be verified. Use Retry local save.";
      const latest = props.readLatest?.() ?? {
        clock: props.clock,
        rooms: props.rooms,
      };
      if (!latest.rooms || !latest.clock)
        return "The clock or room record changed during verification. Reopen your current clean before finishing.";
      if (
        latest.clock.startedAt !== props.clock?.startedAt ||
        JSON.stringify(latest.rooms) !== JSON.stringify(props.rooms)
      )
        return "The clock or room checklist changed in another view during verification. Check the current rooms before clock out.";
      const saved = props.service.read(props.jobId);
      if (!saved.ok) return saved.error;
      const evidence = linkedEvidence(saved.value, original);
      const input = {
        clock: latest.clock,
        rooms: latest.rooms,
        photos: evidence,
        hasPendingOrFailedMedia: hasPendingMedia(),
        endLocation,
      };
      const result = props.service.finish(props.jobId, input);
      if (
        !props.onResult(result, () => props.service.finish(props.jobId, input))
      )
        return result.ok ? null : result.error;
      props.onBusyChange?.(false);
      props.navigate("/clean/job/summary");
      return null;
    } finally {
      props.onBusyChange?.(false);
    }
  };
  return (
    <section className="section-preview flow-section">
      <div>
        <p className="eyebrow">THE FINISHING TOUCHES</p>
        <h2>Before You Leave</h2>
      </div>
      <p>
        A short final review for Seton Social. Complete any remaining work and
        tick the final checks, then hold to Clock Out below.
      </p>
      {photoError && (
        <p className="practice-error" role="alert">
          {photoError}
        </p>
      )}
      {missing.length ? (
        <div className="flow-record">
          <h3>Still to do</h3>
          {missing.map((task, i) => (
            <button
              key={`${task.label}-${i}`}
              className="text-button"
              onClick={() => props.navigate(task.path)}
            >
              {task.label}
              <ArrowRightIcon size={18} />
            </button>
          ))}
        </div>
      ) : (
        <p className="flow-status">
          <CheckCircleIcon size={20} weight="duotone" /> Rooms, photographs and
          counts are saved. Complete the final checks below to finish practice.
        </p>
      )}
      <fieldset
        className="flow-form"
        disabled={!props.active || props.recovering}
      >
        <legend>
          Seton Social final checks · {config.departureChecks.length - remainingFinalChecks} of {config.departureChecks.length} complete
        </legend>
        {config.departureChecks.map((check) => (
          <label className="flow-check" key={check.id}>
            <input
              type="checkbox"
              checked={props.state.departure.checkedIds.includes(check.id)}
              onChange={(e) =>
                apply(props, () =>
                  props.service.setDeparture(props.jobId, {
                    checkedIds: e.target.checked
                      ? [...props.state.departure.checkedIds, check.id]
                      : props.state.departure.checkedIds.filter(
                          (id) => id !== check.id,
                        ),
                  }),
                )
              }
            />
            <span>{check.label}</span>
          </label>
        ))}
      </fieldset>
      <ClockOutPanel
        disabled={finishBlocker !== null}
        disabledReason={finishBlocker ?? undefined}
        onFinish={finish}
      />
      <p className="flow-status">
        Practice completion is available here. Your saved summary can be reviewed
        in the practice manager dashboard on this same device. No live readiness
        update or notification is sent.
      </p>
    </section>
  );
}
function Summary(props: WorkflowProps) {
  const finished = props.state.finished;
  const [note, setNote] = useState(props.state.review?.note ?? "");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!props.recovering) setNote(props.state.review?.note ?? "");
  }, [props.state.review?.note, props.recovering]);
  if (!finished)
    return (
      <section className="section-preview flow-section">
        <h2>No finished practice clean yet</h2>
        <button
          className="primary-button"
          onClick={() => props.navigate("/clean/job/before-you-leave")}
        >
          Continue final checks
          <ArrowRightIcon size={20} />
        </button>
      </section>
    );
  const review = (status: "approved" | "changes_requested") => {
    if (!props.manager) return;
    const result = props.service.review(props.jobId, {
      status,
      note,
      localPractice: true,
    });
    if (
      !props.onResult(result, () =>
        props.service.review(props.jobId, {
          status,
          note,
          localPractice: true,
        }),
      )
    )
      setError(result.ok ? "" : result.error);
    else setError("");
  };
  return (
    <section className="section-preview flow-section">
      <div>
        <p className="eyebrow">LOCAL PRACTICE COMPLETE</p>
        <h2>Your cleaning summary</h2>
      </div>
      <p className="flow-status">
        Clock out and this summary are saved on this device. No RoyalSTR
        submission or management notification was sent. Local evidence is locked
        against changes.
      </p>
      <dl className="flow-summary">
        <div>
          <dt>Started</dt>
          <dd>
            {new Date(finished.startedAt).toLocaleString("en-CA", {
              dateStyle: "long",
              timeStyle: "medium",
            })}
          </dd>
        </div>
        <div>
          <dt>Finished</dt>
          <dd>
            {new Date(finished.endedAt).toLocaleString("en-CA", {
              dateStyle: "long",
              timeStyle: "medium",
            })}
          </dd>
        </div>
        <div>
          <dt>Cleaning duration</dt>
          <dd>
            {Math.floor(finished.durationSeconds / 3600)}h{" "}
            {Math.floor((finished.durationSeconds % 3600) / 60)}m{" "}
            {finished.durationSeconds % 60}s
          </dd>
        </div>
        <div>
          <dt>Rooms complete</dt>
          <dd>
            {
              Object.values(finished.rooms.rooms).filter(
                (r) => r.status === "done",
              ).length
            }
          </dd>
        </div>
        <div>
          <dt>Actual device photos</dt>
          <dd>{finished.photos.length}</dd>
        </div>
        <div>
          <dt>Issues recorded</dt>
          <dd>{finished.issues.length}</dd>
        </div>
        <div>
          <dt>Supply counts</dt>
          <dd>{Object.keys(finished.inventory).length}</dd>
        </div>
        <div>
          <dt>Purchases recorded</dt>
          <dd>{finished.purchases.length}</dd>
        </div>
        <div>
          <dt>Practice QC</dt>
          <dd>
            {props.state.review?.status === "approved"
              ? "Approved locally"
              : props.state.review?.status === "changes_requested"
                ? "Changes requested locally"
                : "Awaiting practice review"}
          </dd>
        </div>
      </dl>
      <section>
        <h3>Room notes and photographs</h3>
        {getPracticeRooms(props.jobId).map((room) => (
          <article className="flow-record" key={room.id}>
            <h3>{room.name}</h3>
            <p>{finished.rooms.rooms[room.id].notes || "No note added"}</p>
            <PracticePhotos
              jobId={props.jobId}
              scope="room"
              keyName={room.id}
              editable={false}
            />
          </article>
        ))}
      </section>
      <section>
        <h3>Supply observations</h3>
        {Object.values(finished.inventory).map((item) => (
          <p key={item.itemId}>
            {item.name}: {item.actualQuantity} {item.unit}
            {item.lowStock ? " · Low stock" : ""}
            {item.note ? ` · ${item.note}` : ""}
          </p>
        ))}
      </section>
      <section>
        <h3>Issues and maintenance</h3>
        {finished.issues.length ? (
          finished.issues.map((issue) => (
            <article className="flow-record" key={issue.id}>
              <h3>
                {issue.location} ·{" "}
                {
                  PRACTICE_ISSUE_CATEGORIES.find((c) => c.id === issue.category)
                    ?.label
                }
              </h3>
              <p>{issue.note}</p>
              <p>
                {issue.urgency === "urgent"
                  ? "Urgent · Safety guidance acknowledged"
                  : "Routine"}{" "}
                · Recorded{" "}
                {new Date(issue.createdAt).toLocaleString("en-CA", {
                  dateStyle: "long",
                  timeStyle: "medium",
                })}
              </p>
              <PracticePhotos
                jobId={props.jobId}
                scope="issue"
                keyName={issue.id}
                editable={false}
              />
            </article>
          ))
        ) : (
          <p>No issues recorded.</p>
        )}
      </section>
      <section>
        <h3>Purchases and receipts</h3>
        {finished.purchases.length ? (
          finished.purchases.map((purchase) => (
            <article className="flow-record" key={purchase.id}>
              <h3>
                {
                  getPracticeTurnoverConfig(props.jobId)!.inventory.find(
                    (i) => i.id === purchase.itemId,
                  )?.name
                }
              </h3>
              <p>
                {purchase.quantity} purchased · CAD{" "}
                {(purchase.amountCents / 100).toFixed(2)} · New count{" "}
                {purchase.actualQuantity}
              </p>
              <p>{purchase.note || "No note added"}</p>
              <PracticePhotos
                jobId={props.jobId}
                scope="purchase"
                keyName={purchase.id}
                editable={false}
              />
            </article>
          ))
        ) : (
          <p>No purchases recorded.</p>
        )}
      </section>
      {props.state.review?.note && (
        <p className="flow-status">
          Practice review note: {props.state.review.note}
        </p>
      )}
      {props.manager && (
        <section className="flow-form">
          <h3>Practice management QC</h3>
          <p>
            Local role demonstration only, not authenticated manager approval or
            RoyalSTR readiness. Notes save on this device as you type.
            Requesting changes does not reopen the locked practice evidence; the
            real correction cycle depends on the existing OPS workflow.
          </p>
          <Field label="Practice review note">
            <textarea
              maxLength={2000}
              value={note}
              disabled={props.recovering}
              onChange={(e) => {
                const value = e.target.value;
                setNote(value);
                apply(props, () =>
                  props.service.saveReviewNote(props.jobId, value),
                );
              }}
            />
          </Field>
          <div className="flow-controls">
            <button
              className="secondary-button"
              disabled={props.recovering}
              onClick={() => review("changes_requested")}
            >
              Request changes locally
            </button>
            <button
              className="primary-button"
              disabled={props.recovering}
              onClick={() => review("approved")}
            >
              Approve practice clean
            </button>
          </div>
          {error && (
            <p className="practice-error" role="alert">
              {error}
            </p>
          )}
        </section>
      )}
      <button
        className="secondary-button"
        onClick={() => props.navigate("/clean/")}
      >
        Return to Today
      </button>
    </section>
  );
}
