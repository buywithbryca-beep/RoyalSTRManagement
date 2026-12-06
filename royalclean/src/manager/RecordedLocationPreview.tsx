import { MapPinIcon } from "@phosphor-icons/react";
import type { ManagerRecordedAttendanceEvent } from "./model";
import { formatManagerTime } from "./helpers";

/** Saved event only. Never capture GPS, infer from an address, or change attendance. */
export function recordedGoogleMapData(event?: ManagerRecordedAttendanceEvent) {
  const latitude = event?.latitude, longitude = event?.longitude;
  if (!event?.serverTimestamp || !Number.isFinite(Date.parse(event.serverTimestamp))
    || typeof latitude !== "number" || !Number.isFinite(latitude) || Math.abs(latitude) > 90
    || typeof longitude !== "number" || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;
  const point = `${latitude},${longitude}`;
  return {
    point,
    embedUrl: `https://www.google.com/maps?${new URLSearchParams({ q: point, z: "17", output: "embed" })}`,
    openUrl: `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: point })}`,
    serverTimestamp: event.serverTimestamp,
  };
}

export function RecordedLocationPreview({ event, timeZone, isTest = false }: {
  event?: ManagerRecordedAttendanceEvent; timeZone: string; isTest?: boolean;
}) {
  const saved = recordedGoogleMapData(event);
  if (!saved) return null;
  const accuracy = typeof event?.accuracyMetres === "number" && Number.isFinite(event.accuracyMetres) && event.accuracyMetres > 0
    ? `Reported accuracy ${event.accuracyMetres} m` : "Accuracy not recorded";
  const verification = isTest ? "Test attendance · not physical attendance proof"
    : event?.verification === "verified" ? "OPS reports verified"
      : event?.verification === "manual_pending" ? "Manual review pending · not GPS verified"
        : event?.verification === "manual_approved" ? "Manual review approved · not GPS verified"
          : event?.verification === "manual_rejected" ? "Manual review rejected · not GPS verified"
            : event?.verification === "failed" ? "Location verification failed" : "Location not verified";
  return <figure className="rc-location-preview" aria-label="Saved check in location on Google Maps">
    <figcaption className="rc-location-preview-heading">
      <span className="rc-location-preview-icon" aria-hidden="true"><MapPinIcon size={23} weight="fill" /></span>
      <div><span className="rc-location-preview-eyebrow">CHECK IN SAVED</span><h3>Recorded arrival location</h3></div>
    </figcaption>
    <iframe title="Google Maps showing the saved check in GPS location" src={saved.embedUrl}
      className="rc-location-preview-map" width="600" height="280" loading="lazy" referrerPolicy="no-referrer" />
    <div className="rc-location-preview-body">
      <time dateTime={saved.serverTimestamp}>{formatManagerTime(saved.serverTimestamp, timeZone, true)}</time>
      <p>{accuracy}<span aria-hidden="true"> · </span><span>{verification}</span></p>
      <p className="rc-location-preview-coordinates">Saved GPS: {saved.point}</p>
      <a href={saved.openUrl} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Open saved location in Google Maps</a>
      <small>This map visualizes the GPS and server time saved with this clean. It is not a stored screenshot or independent proof of attendance. Google receives the displayed coordinates, not account or job identifiers.</small>
    </div>
  </figure>;
}
