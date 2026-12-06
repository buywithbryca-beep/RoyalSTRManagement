import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ArrowLeftIcon, ArrowRightIcon, ClockIcon, MapPinIcon, SignOutIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { BrandWordmark } from "../components/BrandWordmark";
import { HoldToConfirm } from "../components/HoldToConfirm";
import { getExplicitOpsClient } from "../manager/opsAuth";
import { CleaningApplications } from "../components/CleaningApplications";
import AnalyzerPreview from "../analyzer/AnalyzerPreview";
import { createProductionAnalyzerClient } from "../analyzer/productionApi";
import type { LocalAnalyzerClient } from "../analyzer/contract";
import { RecordedAttendanceMap, type RecordedAttendanceMapProps } from "../manager/RecordedAttendanceMap";
import type { OpsVerification } from "../manager/model";
import { privatePath, OPS_UUID } from "../manager/opsReadTypes";
import { LOCATION_DISCLOSURE, requestFreshLocation } from "../services/attendanceLocation";
import type { FreshLocation } from "../services/attendanceLocation";
import { acceptAssignedJob, checkInAssignedJob } from "./opsAttendance";
import NativeCleanerWorkflow from "./NativeCleanerWorkflow";
import "../components/cleanerCheckIn.css";
import "./opsCleanerPortal.css";

export interface Props { onBack: () => void; registerNavigationGuard?: (guard: (() => boolean) | null) => void }
type Identity = { id: string; name: string; isTest: boolean };
type Job = {
  id: string; cleaner_id: string; property_id: string; status: string; offer_status: string;
  scheduled_start: string; scheduled_end: string; checked_in_at: string | null;
  checked_out_at: string | null; checkin_verification: OpsVerification; checkout_verification: OpsVerification | null; checkin_accuracy_m: number | null;
  checkin_lat: number | null; checkin_lng: number | null; checkout_lat: number | null; checkout_lng: number | null; checkout_accuracy_m: number | null; checkout_distance_m: number | null;
  checkin_manual_reason: string | null; checkin_reviewed_by: string | null; checkin_reviewed_at: string | null;
  checkin_distance_m: number | null; external_source: string | null; special_instructions: string | null;
};
type Property = { id: string; name: string; address: string | null; timezone: string; photo_path: string | null; lat: number | null; lng: number | null; checkin_radius_m: number | null };
type Room = { id: string; job_id: string; title: string; instructions: string | null; status: string; mandatory: boolean };
type View = { revision: number; identity: Identity; job: Job | null; property: Property | null; rooms: Room[]; roomsError: string };
const JOB_FIELDS = "id,cleaner_id,property_id,status,offer_status,scheduled_start,scheduled_end,checked_in_at,checked_out_at,checkin_verification,checkin_accuracy_m,checkin_distance_m,external_source,special_instructions,checkin_lat,checkin_lng,checkout_lat,checkout_lng,checkout_accuracy_m,checkout_distance_m,checkout_verification,checkin_manual_reason,checkin_reviewed_by,checkin_reviewed_at";
const ACTIVE_STATUSES = ["in_progress", "corrections_required"];
const ATTENDANCE_NOTICE = "Check in records your actual foreground location through existing OPS. The server applies the assigned job window and property location policy and supplies the start timestamp. No guest, booking or payment action is called here.";

export function formatOpsScheduledTime(timestamp: string, timezone?: string): string {
  if (!Number.isFinite(Date.parse(timestamp))) return "Recorded time unavailable";
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(timestamp));
  } catch { return `${timestamp} · property timezone unavailable`; }
}
export function opsElapsedEstimate(start: string | null, now: number): string {
  if (!start || !Number.isFinite(Date.parse(start))) return "Unavailable";
  const milliseconds = now - Date.parse(start);
  if (!Number.isFinite(milliseconds) || milliseconds < 0) return "Check device clock";
  const seconds = Math.floor(milliseconds / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((value) => String(value).padStart(2, "0")).join(":");
}
function assertJobs(data: unknown, owner: string): Job[] {
  if (!Array.isArray(data)) throw new Error("OPS assigned jobs could not be read. Reconnect and retry.");
  for (const row of data) {
    if (!row || row.cleaner_id !== owner || !OPS_UUID.test(row.id) || !OPS_UUID.test(row.property_id) || row.status === "cancelled" || !Number.isFinite(Date.parse(row.scheduled_start)) || !Number.isFinite(Date.parse(row.scheduled_end))) {
      throw new Error("OPS did not return a valid assigned job. No job was opened.");
    }
  }
  return data as Job[];
}

/** Existing authenticated storage download only. This lease never retains a signed URL or browser cache. */
function PrivatePropertyHero({ api, property }: { api: SupabaseClient; property: Property }) {
  const [attempt, setAttempt] = useState(0);
  const [file, setFile] = useState({ attempt: -1, url: "", error: "" });
  const [displayFailed, setDisplayFailed] = useState(false);
  useEffect(() => {
    let committed = true;
    let objectUrl = "";
    setDisplayFailed(false);
    setFile({ attempt, url: "", error: "" });
    void (async () => {
      try {
        let path = property.photo_path;
        if (!path) {
          const references = await api.from("reference_photos").select("property_id,storage_path,media_kind").eq("property_id", property.id).order("position", { ascending: true }).limit(8);
          if (!committed) return;
          if (references.error || !Array.isArray(references.data)) throw new Error();
          path = references.data.find((row) => row.property_id === property.id && row.media_kind !== "video")?.storage_path ?? null;
        }
        if (!committed) return;
        if (!path) { setFile({ attempt, url: "", error: "No property photograph is recorded in OPS." }); return; }
        privatePath(path, property.id);
        const downloaded = await api.storage.from("reference-photos").download(path);
        if (!committed) return;
        if (downloaded.error || !downloaded.data || downloaded.data.size === 0 || downloaded.data.size > 20 * 1024 * 1024 || !/^image\/(jpeg|png|webp|gif|avif|heic|heif)$/.test(downloaded.data.type)) throw new Error();
        objectUrl = URL.createObjectURL(downloaded.data);
        setFile({ attempt, url: objectUrl, error: "" });
      } catch {
        if (committed) setFile({ attempt, url: "", error: "OPS stored property photograph could not be read. Retry the file." });
      }
    })();
    return () => { committed = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [api, property.id, property.photo_path, attempt]);
  const current = file.attempt === attempt ? file : { url: "", error: "" };
  return <div className="time-clock-property ops-worker-property">
    {current.url && !displayFailed ? <img src={current.url} alt={`OPS property photograph · ${property.name}`} referrerPolicy="no-referrer" onError={() => setDisplayFailed(true)} /> : <div className="ops-worker-photo-status" role={current.error || displayFailed ? "alert" : "status"}>{current.error || (displayFailed ? "OPS stored photograph could not be displayed." : "Reading private OPS property photograph…")}{(current.error || displayFailed) && <button type="button" onClick={() => setAttempt((value) => value + 1)}>Retry photograph</button>}</div>}
    <span><MapPinIcon size={16} />{property.address || "Address not recorded in OPS"}</span>
  </div>;
}

/** Native attendance remains read-only; the released Analyzer uses the existing authenticated gateway. */
export default function OpsCleanerPortal({ onBack, registerNavigationGuard }: Props) {
  const configured = useMemo(() => getExplicitOpsClient(), []);
  const api = configured.ok ? configured.value : null;
  const revisionRef = useRef(0);
  const [revision, setRevision] = useState(0);
  const [view, setView] = useState<View | null>(null);
  const [checking, setChecking] = useState(true);
  const [accountPresent, setAccountPresent] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const authPending = useRef(false);
  const [now, setNow] = useState(Date.now());
  const [assistance, setAssistance] = useState(false);
  const [permission, setPermission] = useState("not requested");
  const [location, setLocation] = useState<FreshLocation | null>(null);
  const [arrivalConsent, setArrivalConsent] = useState(false);
  const [attendanceMessage, setAttendanceMessage] = useState("");
  const [locationError, setLocationError] = useState("");
  const [locating, setLocating] = useState(false);
  const locationSequence = useRef(0);
  const locationPending = useRef(false);
  const verifiedUid = useRef<string | null>(null);
  const [analyzerOpen, setAnalyzerOpen] = useState(false);
  const [workflowSection, setWorkflowSection] = useState<string | null>(null);
  const [analyzerGate, setAnalyzerGate] = useState<{ scope: string; client: LocalAnalyzerClient | null; message: string }>({ scope: "", client: null, message: "Checking RoyalSTR Analyzer authorization…" });
  const analyzerGuard = useRef<(() => boolean) | null>(null);
  const registerAnalyzerGuard = useCallback((guard: (() => boolean) | null) => {
    analyzerGuard.current = guard;
  }, []);
  useEffect(() => {
    const guard = Object.assign(() => {
      if (authPending.current) { window.alert("Wait for the current RoyalSTR account or attendance action to finish before leaving."); return false; }
      return analyzerGuard.current?.() ?? true;
    }, { hasUnsavedChanges: () => authPending.current || !!(analyzerGuard.current && ((analyzerGuard.current as (() => boolean) & { hasUnsavedChanges?: () => boolean }).hasUnsavedChanges?.() ?? true)) });
    registerNavigationGuard?.(guard);
    return () => registerNavigationGuard?.(null);
  }, [registerNavigationGuard]);
  const current = view?.revision === revision ? view : null;
  // A prior checkout must not exclude a reopened corrections job from Analyzer.
  const active = !!current?.job && ACTIVE_STATUSES.includes(current.job.status);
  const analyzerScope = current?.job ? `production:${revision}:${current.identity.id}:${current.job.id}` : "";
  const currentAnalyzer = analyzerGate.scope === analyzerScope ? analyzerGate.client : null;
  const recordedMap = useMemo<RecordedAttendanceMapProps | null>(() => {
    if (!current?.job || !current.property) return null;
    const j = current.job, p = current.property;
    return {
      job: { native: { isTest: current.identity.isTest }, recordedAttendance: {
        checkin: { serverTimestamp: j.checked_in_at, latitude: j.checkin_lat ?? null, longitude: j.checkin_lng ?? null, accuracyMetres: j.checkin_accuracy_m ?? null, distanceMetres: j.checkin_distance_m ?? null, verification: j.checkin_verification ?? null },
        checkout: { serverTimestamp: j.checked_out_at, latitude: j.checkout_lat ?? null, longitude: j.checkout_lng ?? null, accuracyMetres: j.checkout_accuracy_m ?? null, distanceMetres: j.checkout_distance_m ?? null, verification: j.checkout_verification ?? null },
        externalSource: j.external_source, checkinManualReason: j.checkin_manual_reason ?? null, checkinReviewedBy: j.checkin_reviewed_by ?? null, checkinReviewedAt: j.checkin_reviewed_at ?? null,
      } },
      property: { name: p.name, currentLocationConfiguration: { latitude: p.lat ?? null, longitude: p.lng ?? null, checkinRadiusMetres: p.checkin_radius_m ?? null, maxGpsAccuracyMetres: null } },
      cleanerName: current.identity.name, timeZone: p.timezone,
    };
  }, [current]);

  // Callback is deliberately synchronous: never await auth or query OPS while Supabase holds its auth lock.
  useEffect(() => {
    if (!api) return;
    api.auth.startAutoRefresh();
    const subscription = api.auth.onAuthStateChange((_event, session) => {
      // Same-account token refresh must not unmount a draft or discard unsaved originals.
      if (["TOKEN_REFRESHED", "SIGNED_IN"].includes(_event) && session?.user.id === verifiedUid.current) return;
      ++revisionRef.current; ++locationSequence.current;
      locationPending.current = false;
      verifiedUid.current = null; setAnalyzerOpen(false); setWorkflowSection(null);
      setView(null); setLocation(null); setArrivalConsent(false); setLocating(false); setLocationError(""); setAssistance(false);
      setAccountPresent(!!session?.user); setChecking(true); setRevision(revisionRef.current);
    });
    return () => { subscription.data.subscription.unsubscribe(); api.auth.stopAutoRefresh(); ++revisionRef.current; ++locationSequence.current; };
  }, [api]);

  useEffect(() => {
    let committed = true;
    const stamp = revisionRef.current;
    const valid = () => committed && stamp === revisionRef.current;
    setView(null); setError(""); setChecking(true);
    if (!api) { setChecking(false); return; }
    void (async () => {
      try {
        const user = await api.auth.getUser();
        if (!valid()) return;
        if (user.error || !user.data.user) { setAccountPresent(false); setError("Sign in with your existing OPS cleaner account. The current session could not be verified."); return; }
        setAccountPresent(true);
        const uid = user.data.user.id;
        const profile = await api.from("profiles").select("id,full_name,role,active,must_change_password,is_test").eq("id", uid).limit(1).maybeSingle();
        if (!valid()) return;
        if (profile.error || !profile.data || profile.data.id !== uid) throw new Error("Your own OPS profile could not be verified. Reconnect and retry.");
        if (profile.data.role !== "cleaner" || profile.data.active !== true) throw new Error("This timeclock requires an active OPS cleaner account. Administrator and inactive accounts cannot use cleaner access. Your account is still signed in; sign out this device only if you want to switch accounts.");
        if (profile.data.must_change_password) throw new Error("Your OPS account requires a password change. Complete it in the existing OPS application, then retry here. No password reset was requested.");
        const identity: Identity = { id: uid, name: profile.data.full_name || "OPS cleaner", isTest: profile.data.is_test === true };
        verifiedUid.current = uid;
        const activeRead = await api.from("jobs").select(JOB_FIELDS).eq("cleaner_id", uid).neq("status", "cancelled").in("status", ACTIVE_STATUSES).order("checked_in_at", { ascending: true }).limit(2);
        if (!valid()) return;
        if (activeRead.error) throw new Error("OPS active assignments could not be read. Reconnect and retry.");
        const activeJobs = assertJobs(activeRead.data, uid);
        if (activeJobs.length > 1) throw new Error("OPS has more than one active assigned job. Contact Management to reconcile your attendance; no session was selected automatically.");
        let job = activeJobs[0] ?? null;
        if (!job) {
          // Earliest current/upcoming assignment. Only explicit acceptance enables check-in.
          const nextRead = await api.from("jobs").select(JOB_FIELDS).eq("cleaner_id", uid).neq("status", "cancelled").eq("status", "scheduled").in("offer_status", ["accepted", "offered"]).gte("scheduled_end", new Date().toISOString()).order("scheduled_start", { ascending: true }).limit(1);
          if (!valid()) return;
          if (nextRead.error) throw new Error("OPS next assignment could not be read. Reconnect and retry.");
          job = assertJobs(nextRead.data, uid)[0] ?? null;
          if (job && (job.status !== "scheduled" || !["accepted", "offered"].includes(job.offer_status))) throw new Error("OPS did not confirm an available scheduled assignment.");
        }
        let property: Property | null = null;
        let rooms: Room[] = [];
        let roomsError = "";
        if (job) {
          const propertyRead = await api.from("properties").select("id,name,address,timezone,photo_path,lat,lng,checkin_radius_m").eq("id", job.property_id).limit(1).maybeSingle();
          if (!valid()) return;
          if (propertyRead.error || !propertyRead.data || propertyRead.data.id !== job.property_id || typeof propertyRead.data.name !== "string") throw new Error("OPS assigned property could not be read. No substitute property was loaded.");
          property = propertyRead.data as Property;
          if (ACTIVE_STATUSES.includes(job.status)) {
            const roomRead = await api.from("job_sections").select("id,job_id,title,instructions,status,mandatory").eq("job_id", job.id).order("position", { ascending: true }).limit(101);
            if (!valid()) return;
            if (roomRead.error || !Array.isArray(roomRead.data) || roomRead.data.length > 100 || roomRead.data.some((row) => row.job_id !== job!.id || !OPS_UUID.test(row.id) || typeof row.title !== "string")) roomsError = "OPS room information could not be read completely. No complete-workflow claim is made.";
            else rooms = roomRead.data as Room[];
          }
        }
        if (valid()) setView({ revision, identity, job, property, rooms, roomsError });
      } catch (failure) { if (valid()) setError(failure instanceof Error ? failure.message : "OPS assigned records could not be verified. Reconnect and retry."); }
      finally { if (valid()) setChecking(false); }
    })();
    return () => { committed = false; };
  }, [api, revision]);

  useEffect(() => {
    let committed = true;
    setAnalyzerGate({ scope: analyzerScope, client: null, message: active ? "Checking RoyalSTR Analyzer authorization…" : "Analyzer requires your assigned job to be in progress or reopened for corrections." });
    if (!api || !current?.job || !active) return;
    const jobId = current.job.id, cleanerId = current.identity.id, scope = analyzerScope;
    void (async () => {
      try {
        const client = createProductionAnalyzerClient({ client: api, jobId, cleanerId });
        const context = await client.call<"context">({ action: "context", job_id: jobId });
        if (context.practice || context.job.id !== jobId || !ACTIVE_STATUSES.includes(context.job.status)) throw new Error("RoyalSTR did not authorize a real active cleaning job for this Analyzer. Practice stays separate.");
        if (committed) setAnalyzerGate({ scope, client, message: "RoyalSTR authorized this assigned job. Analyzer uses real media storage and KDABRA analysis. Cleaning applications use the same existing OPS records." });
      } catch (failure) {
        if (committed) setAnalyzerGate({ scope, client: null, message: failure instanceof Error ? failure.message : "RoyalSTR Analyzer access could not be confirmed. Refresh the assigned record to retry." });
      }
    })();
    return () => { committed = false; };
  }, [api, analyzerScope, active]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let committed = true;
    let status: PermissionStatus | null = null;
    ++locationSequence.current; locationPending.current = false;
    setLocation(null); setArrivalConsent(false); setLocating(false); setLocationError(""); setPermission("not requested");
    const change = () => {
      if (!committed || !status) return;
      setPermission(status.state);
      if (status.state !== "granted") { ++locationSequence.current; locationPending.current = false; setLocation(null); setLocating(false); }
    };
    if (current && !active) {
      if (!window.isSecureContext || !navigator.geolocation) setPermission("unavailable");
      else if (navigator.permissions?.query) void navigator.permissions.query({ name: "geolocation" }).then((value) => {
        if (!committed) return;
        status = value; change(); status.addEventListener("change", change);
      }).catch(() => { /* Permission query unsupported: the explicit request remains available. */ });
    }
    return () => { committed = false; ++locationSequence.current; status?.removeEventListener("change", change); };
  }, [current?.identity.id, current?.job?.id, revision, active]);

  const refresh = () => {
    ++revisionRef.current; ++locationSequence.current;
    setView(null); setLocation(null); setAssistance(false); setChecking(true); setRevision(revisionRef.current);
  };
  const signIn = async (event: FormEvent) => {
    event.preventDefault();
    if (!api || authPending.current) return;
    authPending.current = true; setBusy(true); setError("");
    try {
      const result = await api.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) setError("OPS sign in failed. Check your existing account details and retry. No account was created or reset.");
      else refresh();
    } catch { setError("OPS sign in could not be confirmed. Check your connection and retry."); }
    finally { authPending.current = false; setBusy(false); setPassword(""); }
  };
  const signOut = async () => {
    if (!api || authPending.current) return;
    authPending.current = true; setBusy(true); refresh();
    try {
      const result = await api.auth.signOut({ scope: "local" });
      if (result.error) setError("Sign out could not be confirmed. Reconnect and retry signing out this device.");
      else { setAccountPresent(false); setEmail(""); }
    } catch { setError("Sign out could not be confirmed. Reconnect and retry."); }
    finally { authPending.current = false; setBusy(false); setPassword(""); }
  };
  const enableLocation = async () => {
    if (!current?.job || active || locationPending.current) return;
    locationPending.current = true;
    const sequence = ++locationSequence.current;
    const stamp = revisionRef.current;
    setLocating(true); setLocation(null); setLocationError("");
    try {
      const fresh = await requestFreshLocation();
      if (sequence !== locationSequence.current || stamp !== revisionRef.current) return;
      setPermission("granted"); setLocation(fresh);
      // In memory only until explicit consent and confirmation; never background tracked.
    } catch (failure) {
      if (sequence !== locationSequence.current || stamp !== revisionRef.current) return;
      const code = failure && typeof failure === "object" && "code" in failure ? failure.code : "unavailable";
      if (code === "denied" || code === "unavailable") setPermission(code);
      setLocationError(failure instanceof Error ? failure.message : "Device location could not be captured. Retry or contact Management.");
    } finally {
      if (sequence === locationSequence.current && stamp === revisionRef.current) { locationPending.current = false; setLocating(false); }
    }
  };

  const acceptOffer = async () => {
    if (!api || !current?.job || authPending.current) return;
    authPending.current = true; setBusy(true); setError("");
    try { await acceptAssignedJob(api, { cleanerId: current.identity.id, jobId: current.job.id }); setAttendanceMessage("OPS confirmed this assignment is accepted."); refresh(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "OPS acceptance could not be confirmed. Refresh this same assignment."); }
    finally { authPending.current = false; setBusy(false); }
  };
  const recordArrival = async () => {
    if (!api || !current?.job || !location || !arrivalConsent || authPending.current || active) return;
    const stamp = revisionRef.current;
    authPending.current = true; setBusy(true); setError("");
    try {
      const result = await checkInAssignedJob(api, { cleanerId: current.identity.id, jobId: current.job.id }, location);
      if (stamp !== revisionRef.current) return;
      setAttendanceMessage(`OPS confirmed the recorded start${result.recovered ? " from the existing server record" : ""}. Management notification delivery is not claimed by this screen.`);
      refresh();
    } catch (failure) { if (stamp === revisionRef.current) setError(failure instanceof Error ? failure.message : "OPS check in could not be confirmed. Refresh this same job before retrying."); }
    finally { authPending.current = false; setBusy(false); }
  };

  if (analyzerOpen && current && active && currentAnalyzer) {
    return <AnalyzerPreview key={`production:${current.identity.id}:${current.job!.id}`} apiClient={currentAnalyzer} registerNavigationGuard={registerAnalyzerGuard} onReturn={() => setAnalyzerOpen(false)} />;
  }
  if (workflowSection && current?.job && active && api) {
    return <NativeCleanerWorkflow key={`production:${current.identity.id}:${current.job.id}`} client={api} jobId={current.job.id} cleanerId={current.identity.id} propertyId={current.job.property_id} initialSection={workflowSection}
      registerNavigationGuard={registerAnalyzerGuard} onBack={() => setWorkflowSection(null)} onFinished={() => { setWorkflowSection(null); refresh(); }} onAnalyzer={() => setAnalyzerOpen(true)} analyzerAvailable={!!currentAnalyzer} />;
  }

  return <main className="ops-worker-shell"><section className="cleaner-time-clock ops-worker-clock" aria-label="Existing OPS cleaner timeclock">
    <header className="time-clock-header"><BrandWordmark /><button type="button" className="time-clock-profile" aria-label="Back to Profile" onClick={onBack}><ArrowLeftIcon size={22} /></button></header>
    {current ? <>
      <div className="ops-worker-account"><span>{current.identity.name} · {current.identity.isTest || current.job?.external_source === "seed" ? "OPS test / practice records" : "Existing OPS cleaner"}</span><button type="button" disabled={busy} onClick={() => void signOut()}><SignOutIcon size={16} />Sign out this device</button></div>
      {error && <p className="time-clock-error" role="alert">{error}</p>}
      {attendanceMessage && <p className="time-clock-permission-help" role="status">{attendanceMessage}</p>}
      <div className="time-clock-assignment"><p className="time-clock-eyebrow">{active ? "YOUR ACTIVE JOB" : "YOUR NEXT ASSIGNED JOB"}</p><h1>{current.property?.name || "No assigned job"}</h1>
        {current.job && current.property ? <><p className="time-clock-schedule">Scheduled cleaning window<span>{formatOpsScheduledTime(current.job.scheduled_start, current.property.timezone)} — {formatOpsScheduledTime(current.job.scheduled_end, current.property.timezone)}</span></p><PrivatePropertyHero key={`${revision}:${current.identity.id}:${current.property.id}`} api={api!} property={current.property} /></> : <p className="time-clock-empty">No current or upcoming accepted assignment was returned by OPS. Check in is unavailable. Contact Management if a job is missing.</p>}
      </div>
      {active ? <>
        <div className="time-clock-running"><p>{current.job!.checked_out_at ? "RECORDED PREVIOUS SESSION · CORRECTIONS OPEN" : "RECORDED ACTIVE SESSION"}</p><strong>{opsElapsedEstimate(current.job!.checked_in_at, current.job!.checked_out_at ? Date.parse(current.job!.checked_out_at) : now)}</strong><span>Check-in: {current.job!.checked_in_at ? formatOpsScheduledTime(current.job!.checked_in_at, current.property?.timezone) : "No recorded start timestamp"}</span><small>Recorded OPS server start · elapsed time is a device-clock estimate, not authoritative server current time</small></div>
        <div className="time-clock-recorded"><MapPinIcon size={24} /><div><strong>Recorded arrival: {current.identity.isTest || current.job!.external_source === "seed" ? "Test / practice — not verified real attendance" : current.job!.checkin_verification === "verified" ? "OPS reports verified" : current.job!.checkin_verification.replaceAll("_", " ")}</strong><p>Existing status only; this screen has not newly verified location, consent or server enforcement.</p>{typeof current.job!.checkin_accuracy_m === "number" && <p>Recorded accuracy: {current.job!.checkin_accuracy_m} m</p>}{typeof current.job!.checkin_distance_m === "number" && <p>Recorded distance: {current.job!.checkin_distance_m} m</p>}</div></div>
        {recordedMap && <RecordedAttendanceMap key={`${current.revision}:${current.job!.id}`} {...recordedMap} />}
        <p className="time-clock-permission-help">The maximum GPS accuracy setting is not loaded by this cleaner read. Current property settings are not historical verification evidence. Management notification creation, delivery and acknowledgement are not confirmed here.</p>
        <button type="button" className="time-clock-continue" onClick={() => setWorkflowSection("home")}>Continue Cleaning<ArrowRightIcon size={21} /></button>
        <p className="time-clock-permission-help">Actual job sections, photos, inventory, issues, purchase receipts and final submission use the existing OPS backend. Native completion submits the clean and clocks out together for Management review.</p>
        <CleaningApplications navigate={() => { /* Real sections never enter Practice. */ }} production={{ analyzerAvailable: !!currentAnalyzer, onAnalyzer: () => { if (currentAnalyzer && active) setAnalyzerOpen(true); }, onSection: setWorkflowSection, message: analyzerGate.scope === analyzerScope ? analyzerGate.message : "Checking RoyalSTR Analyzer authorization…" }} />
        <details className="ops-worker-rooms"><summary>Recorded job and room information · read only</summary>{current.job!.special_instructions && <p>{current.job!.special_instructions}</p>}{current.roomsError ? <p role="alert">{current.roomsError}</p> : current.rooms.length ? <ul>{current.rooms.map((room) => <li key={room.id}><strong>{room.title}</strong><span>{room.status.replaceAll("_", " ")}{room.mandatory ? " · mandatory" : ""}</span>{room.instructions && <p>{room.instructions}</p>}</li>)}</ul> : <p>No room records were returned for this job.</p>}</details>
      </> : <>
        <p className="time-clock-permission-help">Analyzer requires your assigned job to be in progress or reopened for corrections. A scheduled job or a testing account alone does not grant access.</p>
        <div className="time-clock-face" aria-hidden="true"><ClockIcon size={218} weight="duotone" /></div>
        <time className="time-clock-now" dateTime={new Date(now).toISOString()}>{new Date(now).toLocaleTimeString("en-CA", { hour: "numeric", minute: "2-digit", hour12: true })}</time><p className="time-clock-ready">Device time · OPS records your actual start</p>
        <div className="time-clock-location" role="status"><MapPinIcon size={23} /><div><strong>{locating ? "Capturing device location…" : `Location permission: ${permission}`}</strong><p>{location ? `Captured at ${new Date(location.capturedAt).toLocaleTimeString()} · reported accuracy ${Math.round(location.accuracy)} m. Not backend verified or recorded.` : "No location is requested automatically or in the background."}</p></div></div>
        <details className="time-clock-disclosure" open><summary>Why location is required</summary><p>{LOCATION_DISCLOSURE}</p><p>Enable Location requests one foreground capture. Only your explicit check-in confirmation sends it to OPS. Browser location is not tamper proof.</p></details>
        {current.job?.offer_status === "offered" && <button type="button" className="time-clock-enable" disabled={busy} onClick={() => void acceptOffer()}>Accept this assigned job</button>}
        <button type="button" className="time-clock-enable" disabled={!current.job || locating || busy || !window.isSecureContext || !navigator.geolocation} onClick={() => void enableLocation()}><MapPinIcon size={18} />{locating ? "Capturing…" : locationError ? "Retry Location Verification" : "Enable Location"}</button>
        <p className="time-clock-permission-help">Allow Location in this website’s browser permissions and your phone’s Location Services, then retry. Denied, restricted, revoked or unavailable location cannot be bypassed for self service.</p>
        {locationError && <p className="time-clock-error" role="alert"><WarningCircleIcon size={19} />{locationError}</p>}
        <label className="time-clock-permission-help"><input type="checkbox" checked={arrivalConsent} onChange={event => setArrivalConsent(event.target.checked)} disabled={busy} /> I agree to record this actual arrival and foreground location in RoyalSTR OPS.</label>
        <HoldToConfirm label={busy ? "Confirming with OPS…" : "Hold to Check In"} confirmationLabel="Confirm actual OPS check in" disabled={busy || locating || !arrivalConsent || !location || !current.job || current.job.offer_status !== "accepted"} onConfirm={() => void recordArrival()} />
        <p className="ops-worker-server-block" role="status">{ATTENDANCE_NOTICE}</p>
      </>}
      <button type="button" className="time-clock-contact" onClick={() => setAssistance((value) => !value)}>Contact Management</button>
      {assistance && <section className="ops-worker-assistance" aria-label="Management assistance"><h2>Attendance assistance</h2><p>Contact your manager through your usual work phone or messaging channel. Give the assigned property, your actual arrival/departure time and any location error. This button does not send a message.</p><p>Management must separately authorize and audit an exception, preserve legitimate working hours and never call missing or failed GPS verified. This entry cannot grant an exception or alter your recorded time.</p><button type="button" onClick={() => setAssistance(false)}>Close assistance</button></section>}
      <button type="button" className="ops-worker-refresh" disabled={busy} onClick={refresh}>Refresh assigned OPS record</button>
    </> : <div className="ops-worker-access"><p className="time-clock-eyebrow">EXISTING ROYALSTR OPS</p><h1>Cleaner check in</h1><p>Use your existing OPS cleaner account. Your assigned job opens directly after verification. No account signup or password reset is provided here.</p>{!configured.ok && <p className="time-clock-error" role="alert">{configured.error}</p>}{error && <p className="time-clock-error" role="alert">{error}</p>}{checking ? <p role="status">Verifying your existing OPS account and assigned job…</p> : <>{!accountPresent && <form onSubmit={(event) => void signIn(event)}><label htmlFor="ops-cleaner-email">Existing OPS email</label><input id="ops-cleaner-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} disabled={!api || busy} /><label htmlFor="ops-cleaner-password">Password</label><input id="ops-cleaner-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} disabled={!api || busy} /><button type="submit" disabled={!api || busy}>{busy ? "Verifying sign in…" : "Sign in to my assigned job"}</button></form>}<div className="ops-worker-access-tools"><button type="button" onClick={refresh} disabled={!api || busy}>Retry saved session</button>{accountPresent && <button type="button" onClick={() => void signOut()} disabled={!api || busy}><SignOutIcon size={17} />Sign out this device</button>}</div></>}</div>}
  </section></main>;
}
