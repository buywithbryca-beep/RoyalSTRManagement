import { useEffect, useId, useRef, useState } from "react";
import { MapPinIcon } from "@phosphor-icons/react";
import type { PracticeLocation } from "../services/practiceClock";
import { LOCATION_DISCLOSURE, requestFreshLocation } from "../services/attendanceLocation";
import { HoldToConfirm } from "./HoldToConfirm";

export function ClockOutPanel({ onFinish, disabled, disabledReason }: {
  onFinish: (location: PracticeLocation) => Promise<string | null>;
  disabled: boolean;
  disabledReason?: string;
}) {
  const finishHintId = useId();
  const [permission, setPermission] = useState<PermissionState>("prompt");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [contact, setContact] = useState(false);
  const sequence = useRef(0);
  const pending = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    let status: PermissionStatus | null = null;
    const change = () => {
      if (!alive.current || !status) return;
      setPermission(status.state);
      if (status.state !== "granted") {
        const wasPending = pending.current;
        ++sequence.current;
        pending.current = false;
        setBusy(false);
        if (wasPending) setError("Location permission changed during departure capture. Your clock is still running. Enable location and retry, or contact Management.");
      }
    };
    if (navigator.permissions?.query) void navigator.permissions.query({ name: "geolocation" }).then((value) => {
      if (!alive.current) return;
      status = value; change(); status.addEventListener("change", change);
    }).catch(() => {});
    return () => { alive.current = false; ++sequence.current; status?.removeEventListener("change", change); };
  }, []);

  const capture = async (finish: boolean) => {
    if (pending.current || disabled) return;
    pending.current = true;
    const id = ++sequence.current;
    setBusy(true); setError("");
    try {
      const fresh = await requestFreshLocation();
      if (!alive.current || id !== sequence.current) return;
      setPermission("granted");
      if (finish) {
        const message = await onFinish({ status: "captured", latitude: fresh.latitude, longitude: fresh.longitude, accuracy: fresh.accuracy });
        if (alive.current && id === sequence.current && message) setError(message);
      }
    } catch (failure) {
      if (!alive.current || id !== sequence.current) return;
      if (failure && typeof failure === "object" && "code" in failure && failure.code === "denied") setPermission("denied");
      setError(failure instanceof Error ? failure.message : "Departure capture or local finish could not be confirmed. Retry.");
    } finally {
      if (alive.current && id === sequence.current) { pending.current = false; setBusy(false); }
    }
  };
  return <section className="practice-session-summary clock-out-panel">
    <h3>Finish your practice clean</h3>
    <p>This stops the practice timer and saves the finish time, separate departure location and cleaning summary on this device. It does not record OPS attendance, property readiness or a management notification.</p>
    <p className="time-clock-permission-help">{LOCATION_DISCLOSURE}</p>
    <p role="status">{busy ? "Capturing a fresh departure location and checking your saved work…" : permission === "granted" ? "Location permission granted. A fresh capture is required at clock out." : permission === "denied" ? "Location permission denied. Enable it in your website and phone settings, then retry." : "Enable location before self service clock out."}</p>
    {(permission !== "granted" || error) && <button type="button" className="secondary-button" onClick={() => void capture(false)} disabled={busy || disabled}><MapPinIcon size={20} />{error ? "Retry Location Verification" : "Enable Location"}</button>}
    {error && <p className="practice-error" role="alert">{error} Your clock and saved cleaning work are preserved.</p>}
    <HoldToConfirm label="Hold to Clock Out" confirmationLabel="Confirm clock out" busyLabel="Verifying departure and local finish…" testId="hold-clock-out" disabled={disabled || permission !== "granted"} busy={busy} onConfirm={() => capture(true)} />
    <p id={finishHintId} role="status">{busy ? "Keep this screen open while capture and save are checked." : disabled ? disabledReason || "Complete the required work and final checks above." : "Hold for one second. Departure GPS may take longer. Only a verified local save stops the practice timer."}</p>
    <button type="button" className="text-button" onClick={() => setContact((value) => !value)}>Contact Management</button>
    {contact && <p className="time-clock-permission-help">Use your usual work phone or messaging channel to tell your manager the property, departure time and location error. An attendance exception needs separate management authorization and audit. This screen does not send a message or grant an exception. No working time or saved evidence is discarded.</p>}
  </section>;
}
