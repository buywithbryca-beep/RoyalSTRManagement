import { useEffect, useRef, useState } from "react";
import { ArrowRightIcon, ClockIcon, MapPinIcon } from "@phosphor-icons/react";
import type { PracticeLocation } from "../services/practiceClock";

type Props = {
  propertyName: string;
  onStart: (location: PracticeLocation) => string | null;
  onCancel: () => void;
};

function locationMessage(location: PracticeLocation): string {
  switch (location.status) {
    case "captured":
      return `Location captured once. Reported accuracy is about ${Math.round(location.accuracy)} metres.`;
    case "denied":
      return "Location permission was denied. You can continue practice without it.";
    case "timeout":
      return "Location timed out. Retry or continue practice without it.";
    case "unavailable":
      return "Location is unavailable. Retry or continue practice without it.";
    default:
      return "No location requested. You can practice without sharing it.";
  }
}

export function PracticeClockDialog({ propertyName, onStart, onCancel }: Props) {
  const [location, setLocation] = useState<PracticeLocation>({ status: "skipped" });
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const submitting = useRef(false);

  useEffect(() => () => { requestId.current += 1; }, []);

  const requestLocation = () => {
    const id = ++requestId.current;
    setError("");
    if (!navigator.geolocation || !window.isSecureContext) {
      setLocation({ status: "unavailable" });
      return;
    }
    setLocating(true);
    const finish = (result: PracticeLocation) => {
      if (requestId.current !== id) return;
      setLocation(result);
      setLocating(false);
    };
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const { latitude, longitude, accuracy } = coords;
          if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
              !Number.isFinite(accuracy) || latitude < -90 || latitude > 90 ||
              longitude < -180 || longitude > 180 || accuracy < 0) {
            finish({ status: "unavailable" });
            return;
          }
          finish({ status: "captured", latitude, longitude, accuracy });
        },
        (failure) => finish({ status: failure.code === 1 ? "denied" : failure.code === 3 ? "timeout" : "unavailable" }),
        { enableHighAccuracy: false, maximumAge: 0, timeout: 10000 },
      );
    } catch {
      finish({ status: "unavailable" });
    }
  };

  const skipLocation = () => {
    requestId.current += 1;
    setLocating(false);
    setLocation({ status: "skipped" });
  };

  const start = () => {
    if (submitting.current || locating) return;
    submitting.current = true;
    const failure = onStart(location);
    if (failure) {
      setError(failure);
      submitting.current = false;
    }
  };

  return (
    <>
      <span className="dialog-symbol"><ClockIcon size={36} weight="duotone" /></span>
      <p className="eyebrow">LOCAL PRACTICE ONLY</p>
      <h2 id="dialog-title">Ready to try Clock In?</h2>
      <p>Start a practice timer for {propertyName}. Your device time is saved on this device, not in RoyalSTR attendance. Management will not be notified.</p>
      <div className="practice-location">
        <span className="time-label"><MapPinIcon size={18} weight="duotone" />Optional location</span>
        <p>Only use this to test device permission. Coordinates stay in this device’s practice data and are not sent to RoyalSTR. Reset clears them. They remain until practice reset or browser data removal.</p>
        <button className="secondary-button" onClick={requestLocation} disabled={locating}>
          {locating ? "Requesting location…" : location.status === "captured" ? "Update device location" : "Use device location"}
        </button>
        <p className="practice-location-status" role="status">{locating ? "Waiting for device permission. You can skip this step." : locationMessage(location)}</p>
        {(locating || location.status !== "skipped") && (
          <button className="text-button" onClick={skipLocation}>Continue without location</button>
        )}
      </div>
      {error && <p className="practice-error" role="alert">{error} No practice start was confirmed. Try again or cancel.</p>}
      <button className="primary-button" onClick={start} disabled={locating}>
        Start practice clock<ArrowRightIcon size={19} />
      </button>
      <button className="text-button dialog-return" onClick={onCancel}>Cancel and return</button>
      <p className="dialog-small">Reopening this same website resumes the saved device timer. Browser data removal can erase local data. This is not a RoyalSTR attendance record.</p>
    </>
  );
}
