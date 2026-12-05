import { useEffect, useRef, useState } from "react";
import type { MediaRecord } from "../services/practiceMedia";
import type { ManagerProperty, ManagerRoom } from "./model";

function useOriginalUrl(record?: MediaRecord | null) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!record) { setUrl(""); return; }
    const next = URL.createObjectURL(record.blob); setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [record?.blob]);
  return url;
}
export function ManagerPropertyImage({ property }: { property: ManagerProperty }) {
  const original = useOriginalUrl(property.heroMedia);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [property.heroMedia?.blob, property.image]);
  if (failed) return <div className="manager-image-placeholder" role="img" aria-label="Property photograph unavailable">Property photograph unavailable. Retry device storage.</div>;
  return <img src={(property.heroMedia ? original : property.image) || undefined} alt={property.heroMedia ? property.heroMedia.caption || "Property hero photograph saved on this device" : property.imageAlt} loading="lazy" onError={() => setFailed(true)} />;
}
function SavedReference({ record }: { record: MediaRecord }) {
  const url = useOriginalUrl(record);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (open) dialog.current?.showModal(); else dialog.current?.close(); }, [open]);
  return <figure>
    {failed ? <p>Saved reference photograph unavailable.</p> : <button type="button" style={{ border: 0, padding: 0, background: "transparent", width: "100%" }} aria-label={`Open saved reference ${record.name}`} onClick={() => setOpen(true)}><img src={url || undefined} alt={record.caption || record.name} loading="lazy" onError={() => setFailed(true)} /></button>}
    <figcaption>Reference saved on this device · {record.caption || record.name}. Not cleaning evidence.</figcaption>
    <dialog ref={dialog} className="rc-original-dialog" aria-label="Saved room reference original" onCancel={(event) => { event.preventDefault(); setOpen(false); }}><button type="button" className="rc-review-button" onClick={() => setOpen(false)}>Close reference</button><img src={url || undefined} alt={record.caption || record.name} /><p>{record.caption || record.name}</p><small>Original reference on this device, not an OPS upload.</small></dialog>
  </figure>;
}
export function ManagerRoomReferences({ room }: { room: ManagerRoom }) {
  if (room.referenceMedia?.length) return <div className="manager-reference-grid">{room.referenceMedia.map((record) => <SavedReference key={record.id} record={record} />)}</div>;
  return room.references.length ? <div className="manager-reference-grid">{room.references.map((reference, index) => <figure key={`${reference.src}/${index}`}><a href={reference.src} target="_blank" rel="noreferrer" aria-label={`Open illustrative reference photograph for ${room.name}`}><img src={reference.src} alt={reference.alt} loading="lazy" /></a><figcaption>Illustrative reference only · {reference.caption}</figcaption></figure>)}</div> : <p className="manager-muted">No reference photograph configured</p>;
}
