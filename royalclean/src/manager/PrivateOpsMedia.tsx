import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

// The already-inspected existing OPS reference bucket; no new client/provider.
const ORIGIN = "https://gshyqoxhlzlcscvpecah.supabase.co";
const PREFIX = `${ORIGIN}/storage/v1/object/sign/reference-photos/`;
export const PRIVATE_OPS_MEDIA_LIMITS = Object.freeze({ fileBytes: 100 * 1024 * 1024, totalBytes: 128 * 1024 * 1024, files: 200, concurrency: 4, timeoutMs: 60000 });
const READ_ERROR = "OPS stored media could not be read. Retry the file; if signed access has expired, refresh OPS records.";

/** Recognize the known private prefix even when no explicit live-mode prop exists. */
export function isOpsReferenceSource(source: string): boolean { return source.startsWith(PREFIX); }
/** Validate the exact existing HTTPS origin, reference bucket and canonical owner/path. */
export function validateOpsSignedReference(source: string): string {
  try {
    if (!source.startsWith(PREFIX) || source.length > 65536 || /[\s\u0000-\u001f\\]/.test(source)) throw new Error();
    const url = new URL(source);
    if (url.origin !== ORIGIN || url.protocol !== "https:" || url.username || url.password || url.hash) throw new Error();
    const rawPath = source.slice(PREFIX.length).split("?")[0];
    const path = decodeURI(rawPath);
    const parts = path.split("/");
    if (path.length > 1024 || parts.length < 2 || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(parts[0]) || parts.some((part) => !part || part === "." || part === "..") || /[\\%?#\s\u0000-\u001f]/.test(path) || path.includes("://")) throw new Error();
    if (url.pathname !== `/storage/v1/object/sign/reference-photos/${rawPath}` || url.searchParams.getAll("token").length !== 1 || !url.searchParams.get("token") || [...url.searchParams.keys()].some((key) => key !== "token")) throw new Error();
    return source;
  } catch { throw new Error(READ_ERROR); }
}

function abortable<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new Error(READ_ERROR));
    if (signal.aborted) { abort(); return; }
    signal.addEventListener("abort", abort, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", abort));
  });
}
/** Streaming bounds apply even without Content-Length; never use response.blob() unbounded. */
export async function fetchPrivateOpsBlob(source: string, signal: AbortSignal, byteLimit = PRIVATE_OPS_MEDIA_LIMITS.fileBytes): Promise<Blob> {
  try {
    validateOpsSignedReference(source);
    if (!Number.isSafeInteger(byteLimit) || byteLimit < 1 || byteLimit > PRIVATE_OPS_MEDIA_LIMITS.fileBytes || signal.aborted) throw new Error();
    const response = await abortable(fetch(source, { cache: "no-store", credentials: "omit", redirect: "error", signal }), signal);
    if (!response.ok || response.redirected || !response.body) throw new Error();
    const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!/^(image\/(jpeg|png|webp|gif|avif|heic|heif)|video\/(mp4|webm|quicktime|x-m4v))$/.test(type)) { void response.body.cancel().catch(() => {}); throw new Error(); }
    const length = response.headers.get("content-length");
    if (length !== null && (!/^\d+$/.test(length) || Number(length) > byteLimit)) { void response.body.cancel().catch(() => {}); throw new Error(); }
    const reader = response.body.getReader();
    const chunks: BlobPart[] = [];
    let bytes = 0;
    try {
      while (true) {
        if (signal.aborted) throw new Error();
        const next = await abortable(reader.read(), signal);
        if (next.done) break;
        bytes += next.value.byteLength;
        if (bytes > byteLimit) throw new Error();
        chunks.push(next.value.slice().buffer);
      }
      if (!bytes || signal.aborted) throw new Error();
      return new Blob(chunks, { type });
    } catch { void reader.cancel().catch(() => {}); throw new Error(); }
    finally { reader.releaseLock(); }
  } catch { throw new Error(READ_ERROR); }
}

type FileState = { url: string; type: string; error: string };
type Entry = { controller: AbortController; listeners: Set<(state: FileState) => void>; state: FileState; bytes: number; timer: ReturnType<typeof setTimeout>; queued?: () => void };
// Active-view leases only: no HTTP cache, service worker, storage or retained originals.
// Concurrent identical references share one fetch/object URL; last unmount aborts/revokes.
const entries = new Map<string, Entry>();
const queue: (() => void)[] = [];
let running = 0, heldBytes = 0;
function acquireFile(source: string, listener: (state: FileState) => void): () => void {
  try { validateOpsSignedReference(source); } catch { listener({ url: "", type: "", error: READ_ERROR }); return () => {}; }
  let entry = entries.get(source);
  // A retry can replace a failed lease even if another failed thumbnail is mounted.
  if (entry?.state.error) { entries.delete(source); entry = undefined; }
  if (!entry) {
    if (entries.size >= PRIVATE_OPS_MEDIA_LIMITS.files) { listener({ url: "", type: "", error: "OPS stored media view limit reached. Close other media views and retry." }); return () => {}; }
    const controller = new AbortController();
    entry = { controller, listeners: new Set(), state: { url: "", type: "", error: "" }, bytes: 0, timer: setTimeout(() => controller.abort(), PRIVATE_OPS_MEDIA_LIMITS.timeoutMs) };
    entries.set(source, entry);
    const current = entry;
    const start = () => {
      current.queued = undefined;
      if (controller.signal.aborted) return;
      running++;
      void fetchPrivateOpsBlob(source, controller.signal).then((blob) => {
        if (controller.signal.aborted || entries.get(source) !== current) return;
        if (heldBytes + blob.size > PRIVATE_OPS_MEDIA_LIMITS.totalBytes) throw new Error();
        const url = URL.createObjectURL(blob);
        current.bytes = blob.size; heldBytes += blob.size;
        current.state = { url, type: blob.type, error: "" };
      }).catch(() => {
        if (entries.get(source) === current) current.state = { url: "", type: "", error: READ_ERROR };
      }).finally(() => {
        clearTimeout(current.timer);
        if (entries.get(source) === current) current.listeners.forEach((notify) => notify(current.state));
        running--;
        while (running < PRIVATE_OPS_MEDIA_LIMITS.concurrency && queue.length) queue.shift()!();
      });
    };
    controller.signal.addEventListener("abort", () => {
      if (current.queued) { const index = queue.indexOf(current.queued); if (index >= 0) queue.splice(index, 1); current.queued = undefined; }
      if (entries.get(source) === current && !current.state.url) {
        current.state = { url: "", type: "", error: READ_ERROR };
        current.listeners.forEach((notify) => notify(current.state));
      }
    }, { once: true });
    if (running < PRIVATE_OPS_MEDIA_LIMITS.concurrency) start(); else { current.queued = start; queue.push(start); }
  }
  const current = entry;
  current.listeners.add(listener); listener(current.state);
  return () => {
    current.listeners.delete(listener);
    if (current.listeners.size) return;
    current.controller.abort(); clearTimeout(current.timer);
    if (current.state.url) URL.revokeObjectURL(current.state.url);
    heldBytes -= current.bytes;
    current.bytes = 0;
    if (entries.get(source) === current) entries.delete(source);
  };
}

export function usePrivateOpsMedia(source: string, eager = false) {
  const anchor = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(eager);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<FileState & { source: string; attempt: number }>({ source: "", attempt: -1, url: "", type: "", error: "" });
  useEffect(() => {
    if (eager || typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const observer = new IntersectionObserver((observed) => { if (observed.some((item) => item.isIntersecting)) { setVisible(true); observer.disconnect(); } }, { rootMargin: "240px" });
    if (anchor.current) observer.observe(anchor.current);
    return () => observer.disconnect();
  }, [eager]);
  useEffect(() => {
    if (!visible && !eager) return;
    return acquireFile(source, (next) => setState({ ...next, source, attempt }));
  }, [source, attempt, visible, eager]);
  // Never render a revoked URL from the previous source/retry while effects catch up.
  const current = state.source === source && state.attempt === attempt ? state : { url: "", type: "", error: "" };
  return { ...current, anchor, retry: () => setAttempt((value) => value + 1) };
}

interface Props {
  source: string; alt: string; video?: boolean; hero?: boolean; eager?: boolean;
  onLoaded?: () => void; onFailure?: () => void;
}
export function PrivateOpsMedia({ source, alt, video = false, hero = false, eager = false, onLoaded, onFailure }: Props) {
  const file = usePrivateOpsMedia(source, eager);
  const [displayFailed, setDisplayFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { setDisplayFailed(false); setOpen(false); }, [source, file.url]);
  useEffect(() => { if (file.error) onFailure?.(); }, [file.error, onFailure]);
  useEffect(() => { if (open) dialog.current?.showModal(); else dialog.current?.close(); }, [open]);
  const fail = () => { setDisplayFailed(true); onFailure?.(); };
  const isVideo = video || file.type.startsWith("video/");
  const style: CSSProperties = { width: "100%", ...(hero ? { height: 200, objectFit: "cover" } : { maxHeight: 260 }) };
  const label = hero ? `OPS stored property media${alt ? ` · ${alt}` : ""}` : alt || "Current OPS stored reference";
  const failed = file.error || displayFailed;
  const markAnchor = (node: HTMLElement | null) => { file.anchor.current = node; };
  const retryControl = <button type="button" className="rc-review-button" onClick={() => { setDisplayFailed(false); file.retry(); }}>Retry OPS stored file</button>;
  const media = isVideo ? <video ref={hero ? markAnchor : undefined} src={file.url || undefined} controls preload="metadata" aria-label={label} aria-busy={!file.url} style={style} onLoadedData={() => { if (file.url) onLoaded?.(); }} onError={fail} /> : <img ref={hero ? markAnchor : undefined} src={file.url || undefined} alt={label} aria-busy={!file.url} loading={eager ? "eager" : "lazy"} onLoad={() => { if (file.url) onLoaded?.(); }} onError={fail} />;
  // Keep hero img as the card/grid's direct child so its existing desktop/mobile CSS applies.
  if (hero) return failed ? <div ref={markAnchor} className="manager-image-placeholder" role="alert">{file.error || "OPS stored property media could not be displayed."}{retryControl}</div> : media;
  return <span ref={markAnchor} style={{ display: "block" }}>
    {failed ? <span className="manager-image-placeholder" role="alert">{file.error || "OPS stored media could not be displayed."} {retryControl}</span> : <>
      {media}
      {!file.url && <small role="status">Reading OPS stored media…</small>}
      {!hero && <button type="button" className="rc-review-button" disabled={!file.url} onClick={() => setOpen(true)}>Open OPS stored reference</button>}
    </>}
    {open && file.url && <dialog ref={dialog} className="rc-original-dialog" aria-label="Current OPS stored reference" onCancel={(event) => { event.preventDefault(); setOpen(false); }}>
      <button type="button" className="rc-review-button" onClick={() => setOpen(false)}>Close OPS stored reference</button>
      {isVideo ? <video src={file.url} controls aria-label={label} style={{ width: "100%" }} onError={fail} /> : <img src={file.url} alt={label} onError={fail} />}
      <p>Current mutable OPS configuration · may be compressed or replaced. Not immutable cleaning evidence.</p>
    </dialog>}
  </span>;
}
