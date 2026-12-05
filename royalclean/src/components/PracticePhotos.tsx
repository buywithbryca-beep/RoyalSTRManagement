import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CameraIcon, ImageIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import {
  PRACTICE_MEDIA_CAPTION_LIMIT,
  PRACTICE_MEDIA_EVENT,
  PRACTICE_MEDIA_JOB,
  clearPracticeMediaFailure,
  deletePracticeMedia,
  getPracticeMediaStatus,
  isPracticeMediaManager,
  listPracticeMedia,
  mediaError,
  reorderPracticeMedia,
  replacePracticeMedia,
  savePracticeMedia,
  setPracticeMediaDraftState,
  updatePracticeMediaCaption,
} from "../services/practiceMedia";
import type {
  MediaChangeStatus,
  MediaRecord,
  MediaScope,
  MediaTarget,
} from "../services/practiceMedia";

export interface PracticePhotosProps {
  jobId: string;
  scope: MediaScope;
  keyName: string;
  editable: boolean;
  onChange?: (status: MediaChangeStatus) => void;
}
type Draft = {
  id: string;
  action: "add" | "replace" | "caption" | "delete" | "reorder";
  recordId?: string;
  orderIds?: string[];
  file?: File;
  caption: string;
  status: "editing" | "saving" | "failed";
  error: string;
};
// Memory-only recovery on a guarded SPA remount, NOT durable failed-draft storage.
// Confirmed originals are durable in IndexedDB; files that could not enter it are
// lost on a forced close/refresh. Never imply failed drafts survive a closed browser.
const draftBuffers = new Map<string, Draft[]>();

function useBlobUrl(blob?: Blob) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) {
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}
function PhotoImage({
  blob,
  alt,
  className,
}: {
  blob?: Blob;
  alt: string;
  className?: string;
}) {
  const url = useBlobUrl(blob);
  return url ? (
    <img src={url} alt={alt} className={className} />
  ) : (
    <span className="media-image-loading">Loading photo…</span>
  );
}
export function PracticePhotos(props: PracticePhotosProps) {
  if (props.jobId !== PRACTICE_MEDIA_JOB)
    return (
      <p className="practice-error" role="alert">
        Photos are available only for the fictional Seton Social practice job.
      </p>
    );
  const identity = JSON.stringify([props.jobId, props.scope, props.keyName]);
  return <PhotoPanel key={identity} {...props} identity={identity} />;
}
function PhotoPanel({
  jobId,
  scope,
  keyName,
  editable,
  onChange,
  identity,
}: PracticePhotosProps & { identity: string }) {
  const target: MediaTarget = { jobId, scope, key: keyName };
  const canEdit =
    editable &&
    (!["reference", "hero"].includes(scope) || isPracticeMediaManager(jobId));
  const [records, setRecords] = useState<MediaRecord[]>([]);
  const [draftList, setDraftList] = useState<Draft[]>(
    () => draftBuffers.get(identity) ?? [],
  );
  const [loadError, setLoadError] = useState("");
  const [selectionError, setSelectionError] = useState("");
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<{
    blob: Blob;
    name: string;
    caption: string;
  } | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const replacement = useRef<HTMLInputElement>(null);
  const replaceId = useRef<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const mounted = useRef(true);
  const readSequence = useRef(0);
  const callback = useRef(onChange);
  callback.current = onChange;
  const inputId = useId();

  const notify = useCallback(
    (next: Draft[]) => {
      if (next.length) draftBuffers.set(identity, next);
      else draftBuffers.delete(identity);
      if (mounted.current) setDraftList(next);
      setPracticeMediaDraftState(
        identity,
        jobId,
        next.length,
        next.filter((item) => item.status === "failed").length,
      );
    },
    [identity, jobId],
  );
  const changeDrafts = useCallback(
    (change: (current: Draft[]) => Draft[]) => {
      notify(change(draftBuffers.get(identity) ?? []));
    },
    [identity, notify],
  );
  const reload = useCallback(async () => {
    const version = ++readSequence.current;
    try {
      const all = await listPracticeMedia(jobId);
      if (!mounted.current || version !== readSequence.current) return;
      setRecords(
        all.filter((item) => item.scope === scope && item.key === keyName),
      );
      setLoadError("");
    } catch (error) {
      if (mounted.current && version === readSequence.current)
        setLoadError(mediaError(error));
    } finally {
      if (mounted.current && version === readSequence.current)
        setLoading(false);
    }
  }, [jobId, scope, keyName]);
  useEffect(() => {
    mounted.current = true;
    void reload();
    const listener = (event: Event) => {
      const detail = (event as CustomEvent<{ jobId: string }>).detail;
      if (detail?.jobId !== jobId) return;
      const status = getPracticeMediaStatus(jobId);
      callback.current?.(status);
      if (!status.pending) void reload();
    };
    window.addEventListener(PRACTICE_MEDIA_EVENT, listener);
    callback.current?.(getPracticeMediaStatus(jobId));
    return () => {
      mounted.current = false;
      window.removeEventListener(PRACTICE_MEDIA_EVENT, listener);
    };
  }, [jobId, reload]);
  useEffect(() => {
    if (preview && dialog.current && !dialog.current.open)
      dialog.current.showModal();
    if (!preview && dialog.current?.open) dialog.current.close();
  }, [preview]);

  const attempt = async (draft: Draft) => {
    if (
      !canEdit ||
      draft.status === "saving" ||
      (draftBuffers.get(identity) ?? []).find((item) => item.id === draft.id)
        ?.status === "saving"
    )
      return;
    changeDrafts((current) =>
      current.map((item) =>
        item.id === draft.id ? { ...item, status: "saving", error: "" } : item,
      ),
    );
    try {
      if (draft.action === "add" && draft.file) {
        const saved = await savePracticeMedia(
          target,
          draft.file,
          draft.caption,
        );
        if (mounted.current)
          setRecords((current) => [
            ...current.filter((item) => item.id !== saved.id),
            saved,
          ]);
      } else if (draft.action === "replace" && draft.recordId && draft.file) {
        const saved = await replacePracticeMedia(
          target,
          draft.recordId,
          draft.file,
        );
        if (mounted.current)
          setRecords((current) =>
            current.map((item) =>
              item.id === saved.id ? { ...saved, blob: draft.file! } : item,
            ),
          );
      } else if (draft.action === "caption" && draft.recordId) {
        const saved = await updatePracticeMediaCaption(
          target,
          draft.recordId,
          draft.caption,
        );
        if (mounted.current)
          setRecords((current) =>
            current.map((item) =>
              item.id === saved.id ? { ...item, ...saved } : item,
            ),
          );
      } else if (draft.action === "delete" && draft.recordId) {
        await deletePracticeMedia(target, draft.recordId);
        if (mounted.current)
          setRecords((current) =>
            current.filter((item) => item.id !== draft.recordId),
          );
      } else if (draft.action === "reorder" && draft.orderIds) {
        await reorderPracticeMedia(target, draft.orderIds);
        if (mounted.current)
          setRecords((current) =>
            [...current].sort(
              (a, b) =>
                draft.orderIds!.indexOf(a.id) - draft.orderIds!.indexOf(b.id),
            ),
          );
      } else
        throw new Error(
          "The selected photo draft is incomplete. Discard it and select again.",
        );
      changeDrafts((current) => current.filter((item) => item.id !== draft.id));
      if (
        !(draftBuffers.get(identity) ?? []).some(
          (item) => item.status === "failed",
        )
      )
        clearPracticeMediaFailure(target);
      void reload();
    } catch (error) {
      changeDrafts((current) =>
        current.map((item) =>
          item.id === draft.id
            ? { ...item, status: "failed", error: mediaError(error) }
            : item,
        ),
      );
    }
  };
  const addDraft = (draft: Draft, autoSave = true) => {
    changeDrafts((current) => [...current, draft]);
    if (autoSave) void attempt(draft);
  };
  const select = (files: FileList | null, recordId?: string) => {
    if (!canEdit || !files?.length) return;
    setSelectionError("");
    if (!recordId && files.length > 40) {
      setSelectionError(
        "Choose at most 40 images at a time. Nothing from this selection was saved.",
      );
      return;
    }
    for (const file of Array.from(files))
      addDraft({
        id: window.crypto.randomUUID(),
        action: recordId ? "replace" : "add",
        recordId,
        file,
        caption: "",
        status: "editing",
        error: "",
      });
  };
  const discard = (draft: Draft) => {
    if (draft.status === "saving") return;
    if (
      !window.confirm(
        "Discard this unsaved local photo change? The last confirmed original will not change.",
      )
    )
      return;
    changeDrafts((current) => current.filter((item) => item.id !== draft.id));
    if (
      !(draftBuffers.get(identity) ?? []).some(
        (item) => item.status === "failed",
      )
    )
      clearPracticeMediaFailure(target);
  };
  const editCaption = (record: MediaRecord, value: string) => {
    if (!canEdit) return;
    const existing = (draftBuffers.get(identity) ?? []).find(
      (item) => item.recordId === record.id && item.action === "caption",
    );
    if (existing?.status === "saving") return;
    if (value === record.caption) {
      changeDrafts((current) =>
        current.filter((item) => item.id !== existing?.id),
      );
      if (
        !(draftBuffers.get(identity) ?? []).some(
          (item) => item.status === "failed",
        )
      )
        clearPracticeMediaFailure(target);
    } else if (existing) {
      changeDrafts((current) =>
        current.map((item) =>
          item.id === existing.id
            ? { ...item, caption: value, status: "editing", error: "" }
            : item,
        ),
      );
    } else
      addDraft(
        {
          id: window.crypto.randomUUID(),
          action: "caption",
          recordId: record.id,
          caption: value,
          status: "editing",
          error: "",
        },
        false,
      );
  };
  const remove = (record: MediaRecord) => {
    if (
      !canEdit ||
      !window.confirm(
        `Delete “${record.name}” from this device? This cannot be undone. No remote copy exists.`,
      )
    )
      return;
    addDraft({
      id: window.crypto.randomUUID(),
      action: "delete",
      recordId: record.id,
      caption: "",
      status: "editing",
      error: "",
    });
  };
  const moveReference = (id: string, direction: -1 | 1) => {
    if (!canEdit || scope !== "reference" || draftList.length) return;
    const ids = records.map((record) => record.id);
    const from = ids.indexOf(id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    addDraft({
      id: window.crypto.randomUUID(),
      action: "reorder",
      orderIds: ids,
      caption: "",
      status: "editing",
      error: "",
    });
  };
  const openPreview = (record: { blob: Blob; name: string; caption: string }) =>
    setPreview(record);
  const unsaved = draftList.length > 0;
  return (
    <section
      className="practice-photos"
      aria-label={
        scope === "reference" ? "Read only reference photos" : "Practice photos"
      }
    >
      <div className="media-heading">
        <h3>
          {scope === "reference" ? "Reference photos" : "Practice photos"}
        </h3>
        <span className="sample-pill">{records.length} saved here</span>
      </div>
      <p className="media-device-note">
        Fictional practice only. Use no guest details, access codes or
        confidential photos.
      </p>
      {!canEdit && (
        <p className="room-guidance">
          {scope === "reference"
            ? "Reference photos are read only for cleaners, not cleaner evidence."
            : "Read only. This job is locked or not active; photo changes are disabled."}
        </p>
      )}
      {canEdit && (
        <>
          <div className="media-input-actions">
            <button
              className="secondary-button"
              onClick={() => camera.current?.click()}
            >
              <CameraIcon size={21} />
              Take photo
            </button>
            <button
              className="secondary-button"
              onClick={() => library.current?.click()}
            >
              <ImageIcon size={21} />
              Choose from library
            </button>
          </div>
          <input
            ref={camera}
            className="media-file-input"
            style={{ display: "none" }}
            aria-label="Take practice photo"
            type="file"
            accept="image/*"
            capture="environment"
            disabled={!canEdit}
            onChange={(event) => {
              select(event.target.files);
              event.target.value = "";
            }}
          />
          <input
            ref={library}
            className="media-file-input"
            style={{ display: "none" }}
            aria-label="Choose practice photos from library"
            type="file"
            accept="image/*"
            multiple
            disabled={!canEdit}
            onChange={(event) => {
              select(event.target.files);
              event.target.value = "";
            }}
          />
          <input
            ref={replacement}
            className="media-file-input"
            style={{ display: "none" }}
            aria-label="Choose replacement photo"
            type="file"
            accept="image/*"
            disabled={!canEdit}
            onChange={(event) => {
              if (replaceId.current)
                select(event.target.files, replaceId.current);
              replaceId.current = null;
              event.target.value = "";
            }}
          />
          <p className="media-format-help">
            JPEG, PNG, WebP or GIF readable by this browser. Maximum 15 MiB
            each, 40 per practice job. HEIC is not converted; select a JPEG
            instead. Camera availability depends on your device.
          </p>
        </>
      )}
      {selectionError && (
        <p className="practice-error" role="alert">
          {selectionError}
        </p>
      )}
      {loading && <p role="status">Reading saved device photos…</p>}
      {loadError && (
        <div className="practice-error" role="alert">
          <p>
            Saved photos could not be read. {loadError} Existing photos were not
            cleared.
          </p>
          <button className="secondary-button" onClick={() => void reload()}>
            Retry reading photos
          </button>
        </div>
      )}
      {!loading && !loadError && !records.length && (
        <p className="media-empty">
          {scope === "reference"
            ? "No local reference photo is configured here."
            : "No saved practice photos in this section yet."}
        </p>
      )}
      <div className="media-grid">
        {records.map((record, index) => {
          const captionDraft = draftList.find(
            (item) => item.recordId === record.id && item.action === "caption",
          );
          const locked = draftList.some(
            (item) =>
              item.action === "reorder" ||
              (item.recordId === record.id &&
                (item.action !== "caption" || item.status === "saving")),
          );
          return (
            <figure className="media-card" key={record.id}>
              <button
                className="media-thumbnail"
                onClick={() => openPreview(record)}
                aria-label={`View photo ${record.name}`}
              >
                <PhotoImage
                  blob={record.blob}
                  alt={record.caption || record.name}
                />
                <span>
                  <ImageIcon size={17} />
                  View full photo
                </span>
              </button>
              <figcaption>
                <strong>{record.name}</strong>
                <p>
                  {(record.size / 1024 / 1024).toFixed(2)} MiB ·{" "}
                  {new Date(record.createdAt).toLocaleString("en-CA", {
                    dateStyle: "long",
                    timeStyle: "medium",
                  })}
                </p>
                <span className="media-saved">
                  Saved on this device · not uploaded
                </span>
              </figcaption>
              {canEdit ? (
                <div className="media-caption-editor">
                  <label htmlFor={`${inputId}-${record.id}`}>
                    Caption <span>optional</span>
                  </label>
                  <textarea
                    id={`${inputId}-${record.id}`}
                    maxLength={PRACTICE_MEDIA_CAPTION_LIMIT}
                    value={captionDraft?.caption ?? record.caption}
                    disabled={locked}
                    placeholder="Describe this practice photo"
                    onChange={(event) =>
                      editCaption(record, event.target.value)
                    }
                  />
                  {captionDraft && (
                    <button
                      className="secondary-button"
                      disabled={captionDraft.status === "saving" || locked}
                      onClick={() => void attempt(captionDraft)}
                    >
                      Save caption on device
                    </button>
                  )}
                  <div className="media-card-actions">
                    <button
                      className="text-button"
                      disabled={locked || !!captionDraft}
                      onClick={() => {
                        replaceId.current = record.id;
                        replacement.current?.click();
                      }}
                    >
                      Replace photo
                    </button>
                    <button
                      className="text-button"
                      disabled={locked || !!captionDraft}
                      onClick={() => remove(record)}
                    >
                      <TrashIcon size={17} />
                      Delete
                    </button>
                  </div>
                  {scope === "reference" && (
                    <div
                      className="media-order-actions"
                      aria-label="Practice manager reference ordering"
                    >
                      <button
                        className="text-button"
                        disabled={index === 0 || !!draftList.length}
                        onClick={() => moveReference(record.id, -1)}
                      >
                        Move up
                      </button>
                      <button
                        className="text-button"
                        disabled={
                          index === records.length - 1 || !!draftList.length
                        }
                        onClick={() => moveReference(record.id, 1)}
                      >
                        Move down
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                record.caption && (
                  <p className="media-caption">{record.caption}</p>
                )
              )}
            </figure>
          );
        })}
      </div>
      {unsaved && (
        <div className="media-drafts" aria-label="Unsaved local photo changes">
          <h4>Local changes need attention</h4>
          <p className="media-draft-warning">
            Keep this view open until saved, or explicitly discard. Unsaved
            files and captions are held in memory only: a forced close or
            refresh can lose them. Failed files that could not enter IndexedDB
            cannot survive a forced close.
          </p>
          {draftList.map((draft) => (
            <div
              className={`media-draft media-draft-${draft.status}`}
              key={draft.id}
            >
              {draft.file && (
                <button
                  className="media-draft-thumbnail"
                  onClick={() =>
                    openPreview({
                      blob: draft.file!,
                      name: draft.file!.name,
                      caption: draft.caption,
                    })
                  }
                  aria-label={`Preview unsaved ${draft.file.name}`}
                >
                  <PhotoImage
                    blob={draft.file}
                    alt={`Unsaved selection ${draft.file.name}`}
                  />
                </button>
              )}
              <strong>
                {draft.file?.name ??
                  (draft.action === "caption"
                    ? "Caption change"
                    : draft.action === "reorder"
                      ? "Reference photo order"
                      : "Delete photo")}
              </strong>
              <p role={draft.status === "failed" ? "alert" : "status"}>
                {draft.status === "saving"
                  ? "Saving on this device… not yet confirmed."
                  : draft.status === "failed"
                    ? `Local save failed. ${draft.error}`
                    : "Unsaved local change. Select Save local change to keep it on this device."}
              </p>
              {draft.action === "replace" && (
                <p>
                  The last confirmed original stays unchanged until the
                  replacement transaction completes.
                </p>
              )}
              {draft.status !== "saving" && (
                <div className="media-draft-actions">
                  <button
                    className="secondary-button"
                    disabled={!canEdit}
                    onClick={() => void attempt(draft)}
                  >
                    {draft.status === "failed"
                      ? "Retry local save"
                      : "Save local change"}
                  </button>
                  <button
                    className="text-button"
                    onClick={() => discard(draft)}
                  >
                    Discard unsaved change
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="media-save-state" role="status">
        {unsaved
          ? "Pending or failed local changes · not uploaded"
          : records.length
            ? "Saved on this device · not uploaded"
            : "Device-only photos · nothing uploaded"}
      </p>
      <p className="media-storage-note">
        Confirmed photos remain in this browser on this device across normal
        reloads. Clearing site data, browser eviction or private browsing can
        remove them. No remote backup exists.
      </p>
      <dialog
        ref={dialog}
        className="preview-dialog media-preview-dialog"
        aria-label="Full photo preview"
        onCancel={() => setPreview(null)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setPreview(null);
        }}
      >
        {preview && (
          <div className="dialog-content">
            <button
              className="dialog-close circle-button"
              aria-label="Close photo preview"
              onClick={() => setPreview(null)}
            >
              <XIcon size={23} />
            </button>
            <h2>{preview.name}</h2>
            <PhotoImage
              blob={preview.blob}
              alt={preview.caption || preview.name}
              className="media-full-image"
            />
            <p>{preview.caption}</p>
            <p>Device-only practice photo · not uploaded</p>
          </div>
        )}
      </dialog>
    </section>
  );
}
