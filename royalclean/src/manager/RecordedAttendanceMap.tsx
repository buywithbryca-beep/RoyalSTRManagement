import { useEffect, useId, useMemo, useRef, useState } from "react";
import { MapPinIcon, XIcon } from "@phosphor-icons/react";
import type { ManagerJob, ManagerProperty, ManagerRecordedAttendanceEvent, OpsVerification } from "./model";
import type { CircleMarker, Map as LeafletMap } from "leaflet";
import { formatManagerTime } from "./helpers";
import { workActorLabel } from "./workActors";
import { RecordedLocationPreview } from "./RecordedLocationPreview";

export interface RecordedAttendanceMapProps {
  job: Pick<ManagerJob, "recordedAttendance"> & { native?: { isTest: boolean } };
  property?: Pick<ManagerProperty, "name" | "currentLocationConfiguration">;
  cleanerName: string; timeZone: string;
}
type PointKind = "property" | "checkin" | "checkout";
interface RecordedMapPoint { kind: PointKind; latitude: number; longitude: number }
interface RecordedMapCircle extends RecordedMapPoint { radiusMetres: number; currentConfiguration: boolean }
const COLORS = { property: "#1F242C", checkin: "#2F6BFF", checkout: "#1F4FD6" } as const;
const LABELS = { property: "Property · current coordinates", checkin: "Recorded check-in", checkout: "Recorded check-out" } as const;
const NOT_RECORDED = "Not recorded";
const MAX_TILE_LATITUDE = 85.0511287798;

function validCoordinates(latitude: unknown, longitude: unknown): latitude is number {
  return typeof latitude === "number" && Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && typeof longitude === "number" && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
}
function metric(value: number | null | undefined): string {
  if (value == null) return NOT_RECORDED;
  if (!Number.isFinite(value) || value < 0) return "Invalid recorded value";
  return `${new Intl.NumberFormat("en-CA", { maximumFractionDigits: 2 }).format(value)} m`;
}
function coordinates(latitude: number | null | undefined, longitude: number | null | undefined): string {
  if (latitude == null || longitude == null) return `${NOT_RECORDED} · no marker plotted`;
  if (!validCoordinates(latitude, longitude)) return "Invalid recorded coordinates · no marker plotted";
  return `${latitude}, ${longitude}${Math.abs(latitude) > MAX_TILE_LATITUDE ? " · outside OSM map coverage; no marker plotted" : ""}`;
}
function verificationLabel(value: OpsVerification | null | undefined): string {
  switch (value) {
    case "verified": return "Verified (native OPS result)";
    case "failed": return "Failed location verification";
    case "manual_pending": return "Manual check-in pending review · not GPS verified";
    case "manual_approved": return "Manual check-in approved · not GPS verified";
    case "manual_rejected": return "Manual check-in rejected · not GPS verified";
    case "not_checked": return "Not checked";
    default: return NOT_RECORDED;
  }
}
function serverTime(value: string | null | undefined, zone: string): string {
  return value ? `${formatManagerTime(value, zone, true)} (${value})` : NOT_RECORDED;
}

/** Pure projection: no GPS capture, geocoding, fallback coordinates or historical-policy inference. */
export function recordedAttendanceMapData(job: RecordedAttendanceMapProps["job"], property?: RecordedAttendanceMapProps["property"]): { points: RecordedMapPoint[]; circles: RecordedMapCircle[] } {
  const points: RecordedMapPoint[] = [], circles: RecordedMapCircle[] = [];
  const add = (kind: PointKind, latitude: number | null | undefined, longitude: number | null | undefined, radius: number | null | undefined, currentConfiguration: boolean) => {
    if (!validCoordinates(latitude, longitude) || Math.abs(latitude) > MAX_TILE_LATITUDE) return;
    const point = { kind, latitude, longitude: longitude as number };
    points.push(point);
    if (typeof radius === "number" && Number.isFinite(radius) && radius > 0) circles.push({ ...point, radiusMetres: radius, currentConfiguration });
  };
  const config = property?.currentLocationConfiguration;
  add("property", config?.latitude, config?.longitude, config?.checkinRadiusMetres, true);
  const saved = job.recordedAttendance;
  add("checkin", saved?.checkin.latitude, saved?.checkin.longitude, saved?.checkin.accuracyMetres, false);
  add("checkout", saved?.checkout.latitude, saved?.checkout.longitude, saved?.checkout.accuracyMetres, false);
  return { points, circles };
}

function EventDetails({ kind, event, zone }: { kind: "checkin" | "checkout"; event?: ManagerRecordedAttendanceEvent; zone: string }) {
  return <section className={`rc-attendance-event rc-attendance-${kind}`} aria-label={LABELS[kind]}>
    <h3><span className={`rc-attendance-dot rc-attendance-dot-${kind}`} aria-hidden="true" />{LABELS[kind]}</h3>
    <dl className="rc-attendance-facts">
      <div><dt>Server event timestamp</dt><dd>{serverTime(event?.serverTimestamp, zone)}</dd></div>
      <div><dt>Actual clock actor</dt><dd>{workActorLabel(event?.actor)}</dd></div>
      <div><dt>Recorded actor ID</dt><dd>{event?.actor?.id || NOT_RECORDED}</dd></div>
      <div><dt>Recorded device coordinates</dt><dd>{coordinates(event?.latitude, event?.longitude)}</dd></div>
      <div><dt>Reported accuracy</dt><dd>{metric(event?.accuracyMetres)}</dd></div>
      <div><dt>Saved distance from property</dt><dd>{metric(event?.distanceMetres)}</dd></div>
      <div><dt>Native verification status</dt><dd>{verificationLabel(event?.verification)}</dd></div>
      <div><dt>Device location capture timestamp</dt><dd>{event?.deviceCapturedAt ? serverTime(event.deviceCapturedAt, zone) : NOT_RECORDED}</dd></div>
      <div><dt>Applicable geofence radius at this event</dt><dd>{NOT_RECORDED}</dd></div>
      <div><dt>Location consent record</dt><dd>{NOT_RECORDED}</dd></div>
    </dl>
  </section>;
}

/** Caller owns authorized private native reads and revokes this view on sign-out/auth failure. */
export function RecordedAttendanceMap({ job, property, cleanerName, timeZone }: RecordedAttendanceMapProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [tileError, setTileError] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const mapInstance = useRef<LeafletMap | null>(null);
  const id = useId();
  const data = useMemo(() => recordedAttendanceMapData(job, property), [job, property]);
  const saved = job.recordedAttendance;
  const config = property?.currentLocationConfiguration;
  const isTest = job.native?.isTest === true || saved?.externalSource === "seed";

  useEffect(() => {
    // Local bundled styles only: no third-party CSS/CDN request or private payload.
    void import("./recordedAttendance.css");
    const beforePrint = () => { mapInstance.current?.remove(); mapInstance.current = null; setOpen(false); };
    window.addEventListener("beforeprint", beforePrint);
    return () => { window.removeEventListener("beforeprint", beforePrint); };
  }, []);

  useEffect(() => {
    if (!open || !container.current || !data.points.length) return;
    let current = true;
    let map: LeafletMap | null = null;
    let resize: ResizeObserver | null = null;
    setLoading(true); setError(""); setTileError(false);
    void Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css"), import("./recordedAttendance.css")]).then(([L]) => {
      if (!current || !container.current) return;
      map = L.map(container.current, { scrollWheelZoom: false, attributionControl: true });
      mapInstance.current = map;
      // Leaflet must have a real view before circle bounds or SVG marker elements exist.
      // This initial center is an actual projected point, never a fabricated cleaner position.
      const initial = data.points[0];
      map.setView([initial.latitude, initial.longitude], 18);
      // Existing OPS Leaflet/OSM provider. URLs contain tile indices only, no job/cleaner identifiers.
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18, referrerPolicy: "no-referrer",
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }).on("tileerror", () => { if (current) setTileError(true); }).addTo(map);
      const bounds = L.latLngBounds([]);
      for (const circle of data.circles) {
        const layer = L.circle([circle.latitude, circle.longitude], {
          radius: circle.radiusMetres, color: COLORS[circle.kind], weight: 2,
          dashArray: circle.currentConfiguration ? "7 5" : undefined,
          fillColor: COLORS[circle.kind], fillOpacity: circle.currentConfiguration ? 0.025 : 0.09,
          interactive: false,
        }).addTo(map);
        bounds.extend(layer.getBounds());
      }
      for (const point of data.points) {
        const label = LABELS[point.kind];
        const tooltip = document.createElement("span"); tooltip.textContent = label;
        const popup = document.createElement("div");
        const heading = document.createElement("strong"); heading.textContent = label; popup.append(heading);
        const lines: string[] = point.kind === "property" ? [
          property?.name || "Assigned property", "Current property coordinates · historical coordinates not recorded",
          `Current configured radius: ${metric(config?.checkinRadiusMetres)} (not captured event radius)`,
        ] : (() => {
          const event = saved?.[point.kind];
          return [`Assigned cleaner: ${cleanerName}`, `Actual clock actor: ${workActorLabel(event?.actor)}`, `Server timestamp: ${serverTime(event?.serverTimestamp, timeZone)}`,
            `Saved distance: ${metric(event?.distanceMetres)}`, `Reported accuracy: ${metric(event?.accuracyMetres)}`,
            verificationLabel(event?.verification), ...(isTest ? ["Seed/test verification may be forced; not physical attendance proof."] : [])];
        })();
        for (const text of lines) { const line = document.createElement("p"); line.textContent = text; popup.append(line); }
        const marker: CircleMarker = L.circleMarker([point.latitude, point.longitude], {
          radius: point.kind === "property" ? 14 : point.kind === "checkin" ? 10 : 6,
          color: "#FFFFFF", weight: 2, fillColor: COLORS[point.kind], fillOpacity: 1,
        }).bindTooltip(tooltip, { permanent: true, direction: point.kind === "property" ? "left" : point.kind === "checkin" ? "right" : "bottom", className: "rc-attendance-map-label" })
          .bindPopup(popup).addTo(map);
        const element = marker.getElement();
        if (element) {
          element.setAttribute("tabindex", "0"); element.setAttribute("role", "button");
          element.setAttribute("aria-label", `${label}. Press Enter for recorded details.`);
          marker.on("keydown", (event) => {
            const keyboard = event.originalEvent as KeyboardEvent;
            if (keyboard.key === "Enter" || keyboard.key === " ") { keyboard.preventDefault(); marker.openPopup(); }
          });
        }
        bounds.extend([point.latitude, point.longitude]);
      }
      // Fit actual points/circles, never clamp offsets or fabricate a cleaner position.
      map.fitBounds(bounds, { padding: [48, 48], maxZoom: 18 });
      if (typeof ResizeObserver !== "undefined") {
        resize = new ResizeObserver(() => { if (current && mapInstance.current === map) map?.invalidateSize(); });
        resize.observe(container.current);
      }
      if (current) setLoading(false);
    }).catch(() => {
      if (!current) return;
      if (map && mapInstance.current === map) { map.remove(); mapInstance.current = null; }
      setError("The recorded map could not load. Saved attendance details remain available below. Close and reopen the map to retry.");
      setLoading(false);
    });
    return () => {
      current = false; resize?.disconnect();
      if (map && mapInstance.current === map) { map.remove(); mapInstance.current = null; }
      container.current?.replaceChildren();
    };
  }, [open, data, property?.name, config, saved, cleanerName, timeZone, isTest]);

  const close = () => { setOpen(false); openButton.current?.focus(); };
  return <section className="rc-review-card rc-recorded-attendance" aria-labelledby={`${id}-title`}>
    {/* Immediate print exclusion also applies before the lazy local stylesheet resolves. */}
    <style>{"@media print { .rc-recorded-attendance { display: none !important; } }"}</style>
    <div className="rc-review-heading"><h2 id={`${id}-title`}><MapPinIcon size={22} />Private recorded attendance</h2>
      {open ? <button type="button" className="rc-review-button" onClick={close}><XIcon size={18} />Close recorded map</button>
        : <button ref={openButton} type="button" className="rc-review-button rc-review-primary" onClick={() => setOpen(true)} disabled={!data.points.length} aria-expanded={open} aria-controls={`${id}-map`}>View recorded map</button>}
    </div>
    <RecordedLocationPreview event={saved?.checkin} timeZone={timeZone} isTest={isTest} />
    <p className="rc-review-muted">Read-only saved arrival and departure positions, not live tracking. The Google preview displays saved arrival coordinates when visible. The separate detailed OpenStreetMap view loads tiles only when opened; its tile host can infer the viewed area. Neither view sends account or job identifiers, requests device location, or changes the saved attendance.</p>
    <p className="rc-review-muted">Assigned cleaner: {cleanerName}. Actual clock actors are matched to saved native clock changes in the audit log. Missing audit actors stay unknown; current profile names and roles are not historical role snapshots.</p>
    {isTest && <p className="rc-review-warning">Seed/test attendance warning: native check-in can force “verified” for seed jobs or test cleaners, even with missing or remote GPS. The saved native result below is not physical attendance proof.</p>}
    {open && <div id={`${id}-map`} className="rc-attendance-map-region">
      <p className="rc-review-muted">Dashed boundary: current configured property radius, not the captured applicable radius. Shaded arrival/departure circles: reported accuracy, not an assurance of the cleaner's true position.</p>
      {loading && <p role="status">Loading recorded map…</p>}
      {error && <p className="rc-review-warning" role="alert">{error}</p>}
      {tileError && <p className="rc-review-warning" role="status">Some OpenStreetMap tiles are unavailable. Saved markers and attendance details do not establish tile availability or device GPS accuracy.</p>}
      <div ref={container} className="rc-attendance-map" role="region" aria-label="Recorded attendance map. Property, check-in and check-out markers have separate text labels; full details follow." />
      <ul className="rc-attendance-legend" aria-label="Map marker legend">{(["property", "checkin", "checkout"] as const).map((kind) => <li key={kind}><span className={`rc-attendance-dot rc-attendance-dot-${kind}`} aria-hidden="true" />{LABELS[kind]}</li>)}</ul>
    </div>}
    {!data.points.length && <p className="rc-review-muted">No usable recorded or configured coordinates are available. No map tiles will load. A property address is never substituted for GPS.</p>}
    <div className="rc-attendance-events">
      <EventDetails kind="checkin" event={saved?.checkin} zone={timeZone} />
      <EventDetails kind="checkout" event={saved?.checkout} zone={timeZone} />
    </div>
    <section className="rc-attendance-configuration"><h3>Current property configuration · not event-time evidence</h3>
      <dl className="rc-attendance-facts">
        <div><dt>Current property coordinates</dt><dd>{coordinates(config?.latitude, config?.longitude)}</dd></div>
        <div><dt>Current configured geofence radius</dt><dd>{metric(config?.checkinRadiusMetres)}</dd></div>
        <div><dt>Current maximum GPS accuracy setting</dt><dd>{metric(config?.maxGpsAccuracyMetres)}</dd></div>
        <div><dt>Historical property coordinates / accuracy policy</dt><dd>{NOT_RECORDED}</dd></div>
      </dl>
      <p className="rc-review-muted">Current coordinates and settings can change. Saved distances and native statuses are not recomputed from today's configuration. Browser-reported GPS can be inaccurate or manipulated; it is not tamper-proof.</p>
    </section>
    <section className="rc-attendance-configuration"><h3>Native manual check-in review · not prior exception authorization</h3>
      <dl className="rc-attendance-facts">
        <div><dt>Recorded manual check-in reason</dt><dd>{saved?.checkinManualReason || NOT_RECORDED}</dd></div>
        <div><dt>Recorded reviewer ID</dt><dd>{saved?.checkinReviewedBy || NOT_RECORDED}</dd></div>
        <div><dt>Server review timestamp</dt><dd>{serverTime(saved?.checkinReviewedAt, timeZone)}</dd></div>
        <div><dt>Separately authorized departure exception</dt><dd>{NOT_RECORDED}</dd></div>
      </dl>
      <p className="rc-review-muted">Native manual review happens after check-in; approval is not GPS verification. An incomplete-clean reason/consent is not location consent or an authorized GPS exception. This private map and its GPS details are excluded from printing, reports and CSV exports; nothing here is saved to an offline attendance cache.</p>
    </section>
  </section>;
}
