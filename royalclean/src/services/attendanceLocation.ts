/**
 * FRONTEND PRECHECK ONLY. Browser coordinates can be inaccurate or manipulated.
 * The existing attendance backend must independently enforce authentication,
 * assignment, permitted start window, property configuration and server time.
 * This module does not record attendance, consent or location, or notify anyone.
 */
export type FreshLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
  capturedAt: number;
};

export type LocationFailureCode =
  | 'denied'
  | 'timeout'
  | 'unavailable'
  | 'stale'
  | 'inaccurate'
  | 'outside'
  | 'configuration';

export class LocationFailure extends Error {
  readonly code: LocationFailureCode;

  constructor(code: LocationFailureCode, message: string) {
    super(message);
    this.name = 'LocationFailure';
    this.code = code;
  }
}

export const LOCATION_DISCLOSURE = 'Location verification is required to confirm your arrival and departure at your assigned property. Your location is recorded when you check in and check out. We do not continuously track your location.';

export type LocationValidationResult =
  | { ok: true; value: FreshLocation }
  | { ok: false; error: LocationFailure };

/** Supply existing property configuration. There are deliberately no defaults. */
export type GeofenceConfiguration = {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  maxAccuracyMeters: number;
};

export type GeofenceResult =
  | { ok: true; distanceMeters: number }
  | { ok: false; error: LocationFailure; distanceMeters?: number };

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function coordinates(latitude: unknown, longitude: unknown): boolean {
  return finite(latitude) && Math.abs(latitude) <= 90 &&
    finite(longitude) && Math.abs(longitude) <= 180;
}

function failure(code: LocationFailureCode, message: string): { ok: false; error: LocationFailure } {
  return { ok: false, error: new LocationFailure(code, message) };
}

/** A local freshness/accuracy check, not an authoritative attendance verdict. */
export function validateFreshLocation(
  location: FreshLocation,
  now = Date.now(),
  maxAgeMs = 30000,
  maxAccuracyMeters?: number,
): LocationValidationResult {
  if (!finite(now) || now <= 0 || !finite(maxAgeMs) || maxAgeMs <= 0 ||
      (maxAccuracyMeters !== undefined && (!finite(maxAccuracyMeters) || maxAccuracyMeters <= 0))) {
    return failure('configuration', 'Location verification settings are unavailable. Contact Management.');
  }
  if (!location || !coordinates(location.latitude, location.longitude) ||
      !finite(location.accuracy) || location.accuracy <= 0) {
    return failure('unavailable', 'A valid device location is unavailable. Retry Location Verification or contact Management.');
  }
  if (!finite(location.capturedAt) || location.capturedAt <= 0 ||
      now - location.capturedAt > maxAgeMs || location.capturedAt - now > 5000) {
    return failure('stale', 'This location is not fresh. Retry Location Verification.');
  }
  if (maxAccuracyMeters !== undefined && location.accuracy > maxAccuracyMeters) {
    return failure('inaccurate', 'Location accuracy is insufficient. Retry Location Verification or contact Management.');
  }
  // A copy keeps the result limited to the fields needed for the precheck.
  return { ok: true, value: {
    latitude: location.latitude,
    longitude: location.longitude,
    accuracy: location.accuracy,
    capturedAt: location.capturedAt,
  } };
}

/** One explicit foreground request; never watches, polls, persists or fabricates. */
export function requestFreshLocation(): Promise<FreshLocation> {
  return new Promise((resolve, reject) => {
    try {
      if (typeof navigator === 'undefined' || !navigator.geolocation ||
          (typeof window !== 'undefined' && window.isSecureContext === false)) {
        reject(new LocationFailure('unavailable', 'Device location is unavailable. Use a secure browser connection or contact Management.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (position) => {
          // Guard malformed browser/provider data rather than letting a callback throw.
          try {
            const location: FreshLocation = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
              capturedAt: position.timestamp,
            };
            const result = validateFreshLocation(location);
            if (result.ok) resolve(result.value);
            else reject(result.error);
          } catch {
            reject(new LocationFailure('unavailable', 'A valid device location is unavailable. Retry Location Verification.'));
          }
        },
        (error) => {
          const code = error?.code;
          reject(code === 1
            ? new LocationFailure('denied', 'Location permission is required. Enable location in your browser or device settings, then retry, or contact Management.')
            : code === 3
              ? new LocationFailure('timeout', 'Location verification timed out. Retry Location Verification or contact Management.')
              : new LocationFailure('unavailable', 'Device location is unavailable. Retry Location Verification or contact Management.'));
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
      );
    } catch (error) {
      reject(error instanceof Error && (error.name === 'SecurityError' || error.name === 'NotAllowedError')
        ? new LocationFailure('denied', 'Location permission is blocked. Review browser or device permissions, or contact Management.')
        : new LocationFailure('unavailable', 'Device location is unavailable. Retry Location Verification or contact Management.'));
    }
  });
}

/**
 * Haversine distance between reported coordinates and the configured property.
 * Passing this local center-point/accuracy check is NOT backend verification.
 * The backend remains responsible for its authoritative geofence policy.
 */
export function evaluateGeofence(
  location: FreshLocation,
  configuration: GeofenceConfiguration,
  now = Date.now(),
): GeofenceResult {
  if (!configuration || !coordinates(configuration.latitude, configuration.longitude) ||
      !finite(configuration.radiusMeters) || configuration.radiusMeters <= 0 ||
      !finite(configuration.maxAccuracyMeters) || configuration.maxAccuracyMeters <= 0) {
    return failure('configuration', 'The assigned property location settings are missing or invalid. Contact Management.');
  }
  const fresh = validateFreshLocation(location, now);
  if (!fresh.ok) return fresh;
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latitudeDifference = radians(location.latitude - configuration.latitude);
  const longitudeDifference = radians(location.longitude - configuration.longitude);
  const haversine = Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(radians(configuration.latitude)) * Math.cos(radians(location.latitude)) *
    Math.sin(longitudeDifference / 2) ** 2;
  // Clamp rounding at the poles/antipodes to keep asin in its real domain.
  const distanceMeters = 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, haversine))));
  if (location.accuracy > configuration.maxAccuracyMeters) {
    return { ...failure('inaccurate', 'Location accuracy is insufficient. Retry Location Verification or contact Management.'), distanceMeters };
  }
  if (distanceMeters > configuration.radiusMeters) {
    return { ...failure('outside', 'Your reported location is outside the assigned property area. Arrive at the property and retry, or contact Management.'), distanceMeters };
  }
  return { ok: true, distanceMeters };
}
