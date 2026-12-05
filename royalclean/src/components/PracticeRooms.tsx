import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRightIcon,
  CheckCircleIcon,
  ImageIcon,
  InfoIcon,
  SquaresFourIcon,
  XIcon,
} from "@phosphor-icons/react";
import { PracticePhotos } from "./PracticePhotos";
import { RoomIcon } from "./RoomIcon";
import { getPracticeRooms } from "../services/practiceRoomConfig";
import type { PracticeRoomConfig } from "../services/practiceRoomConfig";
import { PRACTICE_ROOM_NOTE_LIMIT } from "../services/practiceRooms";
import type {
  PracticeRoomsSnapshot,
  PracticeRoomState,
  RoomResult,
} from "../services/practiceRooms";

type RoomInput = { checkedItemIds: readonly string[]; notes: string };
type Props = {
  jobId: string;
  roomId: string | null;
  active: boolean;
  result: RoomResult<PracticeRoomsSnapshot>;
  navigate: (path: string) => void;
  onSave: (
    roomId: string,
    input: RoomInput,
    done?: boolean,
  ) =>
    | RoomResult<PracticeRoomsSnapshot>
    | Promise<RoomResult<PracticeRoomsSnapshot>>;
  onReset: () => RoomResult<PracticeRoomsSnapshot>;
  onReload: () => RoomResult<PracticeRoomsSnapshot>;
  onDirtyChange: (dirty: boolean) => void;
  onRestore: (previous: PracticeRoomState) => RoomResult<PracticeRoomsSnapshot>;
  onRegisterDiscard: (action: (() => boolean) | null) => void;
};

const statusLabels = {
  not_started: "Not Started",
  in_progress: "In Progress",
  done: "Done",
};

export function PracticeRooms(props: Props) {
  const rooms = getPracticeRooms(props.jobId);
  const [resetError, setResetError] = useState("");
  const [notice, setNotice] = useState("");
  const reset = () => {
    if (
      !window.confirm(
        "Clear all practice room checklists and notes for this fictional job? This cannot be undone. The practice clock and RoyalSTR records will not change.",
      )
    )
      return;
    const result = props.onReset();
    setResetError(result.ok ? "" : result.error);
    setNotice(
      result.ok ? "Practice room data cleared on this device only." : "",
    );
  };

  if (!props.result.ok) {
    return (
      <section className="section-preview room-workflow">
        <h2>Practice rooms need attention</h2>
        <p className="practice-error" role="alert">
          {props.result.error} No room save is confirmed. Existing data has not
          been silently cleared.
        </p>
        {resetError && <p role="alert">{resetError}</p>}
        <button className="secondary-button" onClick={props.onReload}>
          Retry reading practice rooms
        </button>
        <button
          className="text-button room-reset"
          disabled={!props.active}
          onClick={reset}
        >
          Reset practice rooms
        </button>
      </section>
    );
  }

  if (props.roomId !== null) {
    const room = rooms.find((item) => item.id === props.roomId);
    if (!room) {
      return (
        <section className="section-preview room-workflow">
          <h2>That practice room is not configured.</h2>
          <button
            className="secondary-button"
            onClick={() => props.navigate("/clean/job/rooms")}
          >
            Return to rooms
          </button>
        </section>
      );
    }
    return (
      <RoomEditor
        key={room.id}
        room={room}
        saved={props.result.value.rooms[room.id]}
        active={props.active}
        onSave={props.onSave}
        onDirtyChange={props.onDirtyChange}
        onRestore={props.onRestore}
        onRegisterDiscard={props.onRegisterDiscard}
        onDone={() => props.navigate("/clean/job/rooms")}
      />
    );
  }

  const done = rooms.filter(
    (room) =>
      props.result.ok && props.result.value.rooms[room.id].status === "done",
  ).length;
  return (
    <section className="section-preview room-workflow">
      <div className="section-preview-heading">
        <span className="tile-icon">
          <SquaresFourIcon size={32} weight="duotone" />
        </span>
        <div>
          <p className="eyebrow">LOCAL PRACTICE ONLY</p>
          <h2>Your rooms</h2>
        </div>
      </div>
      <p className="section-description">
        One room at a time. {done} of {rooms.length} rooms marked Done on this
        device. These are fictional property checklists, not submitted QC
        records.
      </p>
      {!props.active && (
        <p className="room-guidance">
          Explore the rooms here. Start a practice clock from Today before
          making changes. Saved room drafts are kept separately from the clock.
        </p>
      )}
      <div className="room-tiles">
        {rooms.map((room) => {
          const state = props.result.ok
            ? props.result.value.rooms[room.id]
            : undefined;
          if (!state) return null;
          return (
            <button
              key={room.id}
              className={`room-tile practice-room-tile ${state.status === "done" ? "sample-done" : ""}`}
              onClick={() => props.navigate(`/clean/job/rooms/${room.id}`)}
              aria-label={`${room.name}, ${statusLabels[state.status]}`}
            >
              <RoomIcon roomName={room.name} size={27} />
              <strong>{room.name}</strong>
              <span>{statusLabels[state.status]}</span>
              {state.status === "done" && (
                <CheckCircleIcon size={19} weight="fill" />
              )}
            </button>
          );
        })}
      </div>
      <p className="preview-note">
        <InfoIcon size={17} weight="duotone" />
        <span>
          Checklists, notes and actual photos are saved on this device.
          Reopening this same website resumes your clean unless browser data was
          removed. No RoyalSTR upload or work submission.
        </span>
      </p>
      {notice && (
        <p className="room-save-state" role="status">
          {notice}
        </p>
      )}
      {resetError && (
        <p className="practice-error" role="alert">
          {resetError}
        </p>
      )}
      <button
        className="text-button room-reset"
        disabled={!props.active}
        onClick={reset}
      >
        Reset practice rooms
      </button>
    </section>
  );
}

function RoomEditor({
  room,
  saved,
  active,
  onSave,
  onDirtyChange,
  onRestore,
  onRegisterDiscard,
  onDone,
}: {
  room: PracticeRoomConfig;
  saved: PracticeRoomState;
  active: boolean;
  onSave: Props["onSave"];
  onDirtyChange: Props["onDirtyChange"];
  onRestore: Props["onRestore"];
  onRegisterDiscard: Props["onRegisterDiscard"];
  onDone: () => void;
}) {
  const [draft, setDraft] = useState<RoomInput>(() => ({
    checkedItemIds: [...saved.checkedItemIds],
    notes: saved.notes,
  }));
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);
  const [validation, setValidation] = useState("");
  const [savingDone, setSavingDone] = useState(false);
  const completing = useRef(false);
  const [reference, setReference] = useState<
    PracticeRoomConfig["references"][number] | null
  >(null);
  const referenceDialog = useRef<HTMLDialogElement>(null);

  const discardToSaved = useCallback(() => {
    const result = onRestore(saved);
    if (!result.ok) {
      setError(
        `Discard could not be confirmed. Your edit is still visible. ${result.error}`,
      );
      return false;
    }
    const restored = result.value.rooms[room.id];
    setDraft({
      checkedItemIds: [...restored.checkedItemIds],
      notes: restored.notes,
    });
    setError("");
    setValidation("");
    setDirty(false);
    onDirtyChange(false);
    return true;
  }, [onRestore, saved, room.id, onDirtyChange]);
  useEffect(() => {
    onRegisterDiscard(discardToSaved);
    return () => onRegisterDiscard(null);
  }, [discardToSaved, onRegisterDiscard]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  useEffect(() => {
    if (!dirty)
      setDraft({
        checkedItemIds: [...saved.checkedItemIds],
        notes: saved.notes,
      });
  }, [saved, dirty]);
  useEffect(() => {
    const dialog = referenceDialog.current;
    if (reference && dialog && !dialog.open) dialog.showModal();
    if (!reference && dialog?.open) dialog.close();
  }, [reference]);

  const persist = async (input: RoomInput, complete = false) => {
    if (!active || completing.current) return;
    if (complete) {
      completing.current = true;
      setSavingDone(true);
    }
    const result = await onSave(room.id, input, complete);
    if (complete) {
      completing.current = false;
      setSavingDone(false);
    }
    if (!result.ok) {
      if (
        complete &&
        !dirty &&
        (input.checkedItemIds.length !== room.checklist.length ||
          ("validation" in result && result.validation))
      ) {
        setValidation(result.error);
      } else {
        setError(result.error);
        setDirty(true);
        onDirtyChange(true);
      }
      return;
    }
    setDraft({
      checkedItemIds: [...result.value.rooms[room.id].checkedItemIds],
      notes: result.value.rooms[room.id].notes,
    });
    setError("");
    setValidation("");
    setDirty(false);
    onDirtyChange(false);
    if (complete) onDone();
  };
  const edit = (input: RoomInput) => {
    setDraft(input);
    setValidation("");
    persist(input);
  };
  const discard = () => {
    if (
      !window.confirm(
        "Restore the last confirmed state of this practice room and discard these edits? Other rooms and the practice clock will not change.",
      )
    )
      return;
    discardToSaved();
  };

  return (
    <section className="section-preview room-workflow room-editor">
      <div className="room-editor-heading">
        <div>
          <p className="eyebrow">LOCAL PRACTICE ROOM</p>
          <h2>{room.name}</h2>
        </div>
        <span className="sample-pill">
          {dirty ? "Unsaved edits" : statusLabels[saved.status]}
        </span>
      </div>
      <p className="section-description">{room.instructions}</p>
      {!active && (
        <p className="room-guidance">
          Read only exploration. Start a practice clock from Today to edit this
          room.
        </p>
      )}
      <div className="room-reference-section">
        <h3>Expected setup</h3>
        {room.references.length ? (
          room.references.map((photo) => (
            <figure className="room-reference" key={photo.src}>
              <button
                onClick={() => setReference(photo)}
                aria-label={`View ${room.name} reference photograph`}
              >
                <img src={photo.src} alt={photo.alt} />
                <span>
                  <ImageIcon size={18} weight="duotone" />
                  View reference photo
                </span>
              </button>
              <figcaption>
                {photo.caption} Reference only, not cleaner evidence.
              </figcaption>
            </figure>
          ))
        ) : (
          <p className="room-guidance">
            No reference photo is configured for this practice room yet.
          </p>
        )}
      </div>
      <fieldset className="room-checklist" disabled={!active || savingDone}>
        <legend>Practice checklist</legend>
        {room.checklist.map((item) => (
          <label className="room-check" key={item.id}>
            <input
              type="checkbox"
              checked={draft.checkedItemIds.includes(item.id)}
              onChange={(event) =>
                edit({
                  ...draft,
                  checkedItemIds: event.target.checked
                    ? [...draft.checkedItemIds, item.id]
                    : draft.checkedItemIds.filter((id) => id !== item.id),
                })
              }
            />
            <span>{item.label}</span>
          </label>
        ))}
      </fieldset>
      <div className="room-notes">
        <label htmlFor={`notes-${room.id}`}>
          Notes <span>optional</span>
        </label>
        <p id={`notes-help-${room.id}`}>
          Use fictional practice notes only. Do not enter guest details or
          access codes. Dictation is not enabled.
        </p>
        <textarea
          id={`notes-${room.id}`}
          aria-describedby={`notes-help-${room.id} notes-count-${room.id}`}
          value={draft.notes}
          maxLength={PRACTICE_ROOM_NOTE_LIMIT}
          disabled={!active || savingDone}
          placeholder="Anything to remember for this practice room?"
          onChange={(event) => edit({ ...draft, notes: event.target.value })}
        />
        <span id={`notes-count-${room.id}`} className="room-note-count">
          {draft.notes.length} / {PRACTICE_ROOM_NOTE_LIMIT}
        </span>
      </div>
      <section>
        <h3>Your cleaning photographs</h3>
        <p className="section-description">
          Save at least one actual photo for this room before Done. Reference
          photos above do not count. Use fictional practice evidence only.
        </p>
        <PracticePhotos
          jobId="practice-willow"
          scope="room"
          keyName={room.id}
          editable={active && !savingDone}
        />
      </section>
      <section>
        <h3>Management references</h3>
        <PracticePhotos
          jobId="practice-willow"
          scope="reference"
          keyName={room.id}
          editable={false}
        />
      </section>
      {error && (
        <div className="practice-error" role="alert">
          <p>
            {error} Your latest edit is still visible but is not confirmed
            saved. Retry before leaving, or explicitly discard it.
          </p>
          <button className="secondary-button" onClick={() => persist(draft)}>
            Retry room save
          </button>
          <button className="text-button room-reset" onClick={discard}>
            Discard unsaved edits
          </button>
        </div>
      )}
      {validation && (
        <p className="practice-error" role="alert">
          {validation}
        </p>
      )}
      <p className="room-save-state" role="status">
        {dirty
          ? "Unsaved edits in this view only."
          : saved.updatedAt
            ? "Checklist and notes saved on this device only."
            : "No changes saved yet."}
      </p>
      <button
        className="primary-button"
        disabled={!active || savingDone}
        onClick={() => void persist(draft, true)}
      >
        {savingDone ? "Verifying room…" : "Done"}
        <ArrowRightIcon size={20} />
      </button>
      <p className="room-done-caption">
        Done verifies your checklist and at least one local photo, then returns
        to rooms. Reopen to correct before clock out. It does not submit to
        RoyalSTR.
      </p>
      <dialog
        ref={referenceDialog}
        className="preview-dialog room-reference-dialog"
        aria-label="Reference photo preview"
        onCancel={() => setReference(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setReference(null);
        }}
      >
        {reference && (
          <div className="dialog-content">
            <button
              className="dialog-close circle-button"
              aria-label="Close reference photo"
              onClick={() => setReference(null)}
            >
              <XIcon size={21} />
            </button>
            <h2>{room.name} reference</h2>
            <img src={reference.src} alt={reference.alt} />
            <p>
              {reference.caption} Read only reference, not cleaner evidence.
            </p>
          </div>
        )}
      </dialog>
    </section>
  );
}
