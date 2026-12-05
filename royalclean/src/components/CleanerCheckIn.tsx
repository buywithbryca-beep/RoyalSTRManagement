import { useEffect, useRef, useState } from "react";
import { ArrowRightIcon, BellIcon, CheckCircleIcon, ClockIcon, MapPinIcon, ShieldCheckIcon, UserCircleIcon, WarningCircleIcon, XIcon } from "@phosphor-icons/react";
import { BrandWordmark } from "./BrandWordmark";
import { HoldToConfirm } from "./HoldToConfirm";
import { LOCATION_DISCLOSURE, requestFreshLocation, type FreshLocation } from "../services/attendanceLocation";
import type { PracticeJob } from "../services/practice";
import type { PracticeClockSession, PracticeLocation } from "../services/practiceClock";
import "./cleanerCheckIn.css";

type Permission = "prompt" | "granted" | "denied" | "unavailable";
interface Props {
  job: PracticeJob | null;
  session: PracticeClockSession | null;
  finished: boolean;
  elapsed: string;
  now: Date;
  heroUrl?: string;
  blocked?: boolean;
  onStart: (location: PracticeLocation) => string | null;
  onContinue: () => void;
  onProfile: () => void;
  onAbout: () => void;
  onSignIn?: () => void;
  compact?: boolean;
}

export function CleanerCheckIn({ job, session, finished, elapsed, now, heroUrl, blocked, onStart, onContinue, onProfile, onAbout, onSignIn, compact }: Props) {
  const [permission, setPermission] = useState<Permission>("prompt");
  const [location, setLocation] = useState<FreshLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const [assistance, setAssistance] = useState(false);
  const sequence = useRef(0);
  const pending = useRef(false);
  const alive = useRef(true);
  const assistanceRef = useRef<HTMLDialogElement>(null);
  const assigned = !!job && job.assignedCleanerId === "practice-maya" && job.assignment === "Confirmed";
  const active = !!session && session.jobId === job?.id;
  useEffect(() => {
    alive.current = true;
    let status: PermissionStatus | null = null;
    const change = () => {
      if (!alive.current || !status) return;
      setPermission(status.state);
      if (status.state !== "granted") { ++sequence.current; pending.current = false; setLocation(null); setLocating(false); }
    };
    if (!window.isSecureContext || !navigator.geolocation) setPermission("unavailable");
    else if (navigator.permissions?.query) {
      void navigator.permissions.query({ name: "geolocation" }).then((value) => {
        if (!alive.current) return;
        status = value; change(); status.addEventListener("change", change);
      }).catch(() => { /* Unsupported permission inspection leaves explicit Enable Location available. */ });
    }
    return () => { alive.current = false; ++sequence.current; status?.removeEventListener("change", change); };
  }, []);
  useEffect(() => {
    if (assistance && !assistanceRef.current?.open) assistanceRef.current?.showModal();
    else if (!assistance && assistanceRef.current?.open) assistanceRef.current.close();
  }, [assistance]);

  const capture = async (start: boolean) => {
    if (pending.current || active || finished || blocked || !assigned) return;
    pending.current = true;
    const id = ++sequence.current;
    setLocating(true); setLocation(null); setError("");
    try {
      const fresh = await requestFreshLocation();
      if (!alive.current || id !== sequence.current) return;
      // This precheck is device practice, never an authoritative OPS/geofence decision.
      if (!assigned || !job) throw new Error("No confirmed assigned job is available.");
      setPermission("granted"); setLocation(fresh);
      if (start) {
        const failure = onStart({ status: "captured", latitude: fresh.latitude, longitude: fresh.longitude, accuracy: fresh.accuracy });
        if (failure) setError(failure);
      }
    } catch (failure) {
      if (!alive.current || id !== sequence.current) return;
      const code = failure && typeof failure === "object" && "code" in failure ? failure.code : "unavailable";
      if (code === "denied") setPermission("denied");
      else if (code === "unavailable") setPermission("unavailable");
      setError(failure instanceof Error ? failure.message : "Location could not be captured. Retry or contact management.");
    } finally {
      if (alive.current && id === sequence.current) { pending.current = false; setLocating(false); }
    }
  };
  const started = session ? new Date(session.startedAt).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", hour12: true }) : "";
  const permissionTitle = permission === "granted" ? "Location ready" : permission === "denied" ? "Location permission denied" : permission === "unavailable" ? "Location unavailable" : "Enable location to begin";
  return <section className={`cleaner-time-clock${compact ? " compact" : ""}`} aria-label="Cleaner check in" data-testid="cleaner-check-in">
    {!compact && <header className="time-clock-header"><BrandWordmark /><button type="button" className="time-clock-profile" aria-label="Open profile" onClick={onProfile}><UserCircleIcon size={26} /></button></header>}
    <button className="time-clock-practice" type="button" onClick={onAbout}>Practice on this device <ShieldCheckIcon size={14} /></button>
    {onSignIn && <button className="time-clock-signin" type="button" onClick={onSignIn}>Cleaner sign in <ArrowRightIcon size={15} /></button>}
    <div className="time-clock-assignment">
      <p className={`time-clock-eyebrow${active ? " active" : ""}`}>{active ? <><CheckCircleIcon size={19} weight="fill" />{finished ? "Practice clean complete" : "Practice clock running"}</> : "YOUR NEXT JOB"}</p>
      <h1>{assigned ? job!.name : "No assigned job"}</h1>
      {assigned ? <><p className="time-clock-schedule">Scheduled · {job!.scheduled} <span>Next guest · {job!.checkin || "Not scheduled"}</span></p><div className="time-clock-property"><img src={heroUrl || job!.image} alt={job!.imageAlt} fetchPriority="high" /><span><MapPinIcon size={15} />{job!.address}</span></div></> : <p className="time-clock-empty">Check in is unavailable until management assigns a job to you.</p>}
    </div>
    {active ? <>
      <div className="time-clock-running"><p>{finished ? "TOTAL PRACTICE TIME" : "TIME ON THE JOB"}</p><strong data-testid="today-elapsed">{elapsed}</strong><span>Started at {started}</span><small>Saved device timestamp · not server verified</small></div>
      <div className="time-clock-recorded" role="status"><MapPinIcon size={24} /><div><strong>{session.location.status === "captured" ? "Arrival location captured" : "Arrival location not captured"}</strong><p>{session.location.status === "captured" ? `Reported accuracy ${Math.round(session.location.accuracy)} m. Not geofence verified.` : "This earlier practice session remains saved. It is not verified attendance."}</p></div></div>
      <div className="time-clock-map-unavailable"><ShieldCheckIcon size={22} /><p>No verified attendance map is available in device practice. No property coordinates or cleaner position are fabricated.</p></div>
      <div className="time-clock-notification"><BellIcon size={20} /><span>Management not notified <small>No OPS attendance was recorded</small></span></div>
      <button type="button" className="time-clock-continue" onClick={onContinue}>{finished ? "View cleaning summary" : "Continue Cleaning"}<ArrowRightIcon size={21} /></button>
    </> : <>
      <div className="time-clock-face" aria-hidden="true"><ClockIcon size={218} weight="duotone" /></div>
      <time className="time-clock-now" dateTime={now.toISOString()}>{now.toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", hour12: true })}</time>
      <p className="time-clock-ready">Ready to get started?</p>
      <div className={`time-clock-location${permission === "denied" || permission === "unavailable" ? " warning" : ""}`} role="status"><MapPinIcon size={23} /><div><strong>{locating ? "Capturing fresh location…" : permissionTitle}</strong><p>{locating ? "GPS may take longer than one second" : location ? `Reported accuracy ${Math.round(location.accuracy)} m · not geofence verified` : permission === "granted" ? "Permission granted · fresh capture required at check in" : "Your arrival and departure only"}</p></div></div>
      <details className="time-clock-disclosure" open><summary>Why location is required</summary><p>{LOCATION_DISCLOSURE}</p><p>Device practice keeps captured coordinates on this device with the saved clock. It does not record RoyalSTR attendance or notify management. Browser location is not tamper proof.</p></details>
      {(permission !== "granted" || error) && <button type="button" className="time-clock-enable" disabled={locating || blocked || !assigned} onClick={() => void capture(false)}><MapPinIcon size={18} />{error ? "Retry Location Verification" : "Enable Location"}</button>}
      {permission !== "granted" && <p className="time-clock-permission-help">Allow Location in this website’s browser permissions and your phone’s Location Services. Then retry. There is no self service location bypass.</p>}
      {error && <p className="time-clock-error" role="alert"><WarningCircleIcon size={19} />{error}</p>}
      <HoldToConfirm label="Hold to Check In" confirmationLabel="Confirm check in" busyLabel="Capturing fresh location…" testId="hold-check-in" busy={locating} disabled={blocked || !assigned || permission !== "granted"} onConfirm={() => capture(true)} />
      <p className="time-clock-footnote">Your location is recorded at check in. No continuous tracking.</p>
    </>}
    <button type="button" className="time-clock-contact" onClick={() => setAssistance(true)}>Contact Management</button>
    <dialog ref={assistanceRef} className="time-clock-assistance" aria-labelledby="attendance-assistance-title" onCancel={() => setAssistance(false)}><button type="button" className="time-clock-profile assistance-close" aria-label="Close management assistance" onClick={() => setAssistance(false)}><XIcon size={22} /></button><h2 id="attendance-assistance-title">Need help checking {active ? "out" : "in"}?</h2><p>Contact your manager through your usual work phone or messaging channel. Give them the assigned property, your arrival or departure time, and the location error.</p><p>Your saved session and cleaning work are not cleared. Management must separately authorize and audit an attendance exception. This screen cannot grant an exception or send a message.</p><button type="button" className="time-clock-enable" onClick={() => setAssistance(false)}>Return to my clean</button></dialog>
  </section>;
}
