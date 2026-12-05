import { useEffect, useId, useRef, useState } from "react";
import { ClockIcon, MapPinIcon } from "@phosphor-icons/react";
import type { PracticeLocation } from "../services/practiceClock";

export function ClockOutPanel({
  onFinish,
  disabled,
  disabledReason,
}: {
  onFinish: (location: PracticeLocation) => Promise<string | null>;
  disabled: boolean;
  disabledReason?: string;
}) {
  const finishHintId = useId();
  const [location, setLocation] = useState<PracticeLocation>({
    status: "skipped",
  });
  const [locating, setLocating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const submitting = useRef(false);
  useEffect(
    () => () => {
      sequence.current += 1;
    },
    [],
  );
  const capture = () => {
    const id = ++sequence.current;
    if (!navigator.geolocation || !window.isSecureContext) {
      setLocation({ status: "unavailable" });
      return;
    }
    setLocating(true);
    const done = (value: PracticeLocation) => {
      if (sequence.current !== id) return;
      setLocation(value);
      setLocating(false);
    };
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) =>
          done({
            status: "captured",
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracy: coords.accuracy,
          }),
        (failure) =>
          done({
            status:
              failure.code === 1
                ? "denied"
                : failure.code === 3
                  ? "timeout"
                  : "unavailable",
          }),
        { timeout: 10000, maximumAge: 0, enableHighAccuracy: false },
      );
    } catch {
      done({ status: "unavailable" });
    }
  };
  const finish = async () => {
    if (submitting.current || disabled || locating) return;
    if (
      !window.confirm(
        "Finish this practice clean? This stops your practice timer and saves the cleaning summary on this device only. No live property readiness update or management notification will be sent.",
      )
    )
      return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const message = await onFinish(location);
      if (message) setError(message);
    } catch {
      setError(
        "The finish could not be confirmed. Your cleaning record is still on this device. Retry.",
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };
  return (
    <section className="practice-session-summary clock-out-panel">
      <h3>Finish your practice clean</h3>
      <p>
        This clocks you out of practice and saves your finish time and cleaning
        summary on this device. No OPS connection is needed.
      </p>
      <button
        className="secondary-button"
        onClick={capture}
        disabled={busy || locating || disabled}
      >
        <MapPinIcon size={20} />
        {locating ? "Requesting location…" : "Optional finish location"}
      </button>
      <p role="status">
        {locating
          ? "Waiting for permission. You can skip below."
          : location.status === "captured"
            ? "Location captured once. It stays on this device."
            : location.status === "skipped"
              ? "No location requested."
              : `Location ${location.status}. You may finish practice without it.`}
      </p>
      {(locating || location.status !== "skipped") && (
        <button
          className="text-button"
          onClick={() => {
            sequence.current += 1;
            setLocation({ status: "skipped" });
            setLocating(false);
          }}
        >
          Continue without location
        </button>
      )}
      {error && (
        <p className="practice-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="primary-button"
        disabled={disabled || busy || locating}
        aria-describedby={finishHintId}
        onClick={() => void finish()}
      >
        <ClockIcon size={23} weight="duotone" />
        {busy ? "Verifying local finish…" : "Finish practice clean"}
      </button>
      <p id={finishHintId} role="status">
        {busy
          ? "Checking and saving your practice clean. Keep this screen open."
          : locating
            ? "Finish the optional location request or continue without location."
            : disabled
              ? disabledReason || "Complete the required work and final checks above to finish practice."
              : "You can finish this practice clean now."}
      </p>
    </section>
  );
}
