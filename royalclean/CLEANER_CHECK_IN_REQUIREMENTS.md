# Mandatory Cleaner Check-In & Location Verification

This is a non-negotiable operational requirement for TenOuttaTen Clean. Use the attached screenshots as functional and visual references while retaining our approved Electric Cobalt and Pure White design system.

## 1. Check-in first

After authentication, the first screen a cleaner sees must be the dedicated check-in screen for their assigned job.

Do not make them navigate through menus or dashboards to find the clock-in function.

Display:

- Assigned property
- Property photograph
- Scheduled cleaning window
- Large clock
- Current location permission status
- Large Hold to Check In button

If there is an active cleaning session, resume that session instead of asking the cleaner to check in again.

If there is no assigned job, do not allow check-in.

## 2. Mandatory location permission

Location permission is mandatory for self-service clock-in and clock-out.

Before allowing the cleaner to start working through the application, display a clear location disclosure explaining:

"Location verification is required to confirm your arrival and departure at your assigned property. Your location is recorded when you check in and check out. We do not continuously track your location."

Provide an Enable Location button that triggers the actual device/browser location permission request.

If permission is denied, restricted, revoked or unavailable, do not allow self-service check-in or bypass the verification requirement.

Provide simple instructions for enabling location permissions and a Contact Management option.

A management-assisted exception must be separately authorized and audited. Never falsely mark an unverified check-in as location verified. Do not prevent legitimate working hours from being recorded if technical problems occur.

## 3. Hold to check in

The primary check-in control must require a continuous one-second hold.

Include:

- Large, thumb-friendly control.
- Animated progress indicator during the hold.
- Haptic feedback where supported.
- Cancel the action if released before one second.
- Clear verification/loading state.
- Accessible alternative confirmation for users unable to perform a sustained hold.

Prevent duplicate submissions and accidental check-ins.

The one-second hold initiates location verification; it does not guarantee that GPS verification completes within one second.

## 4. Actual location verification

When check-in is initiated:

1. Verify the authenticated cleaner has the assigned job.
2. Verify the permitted job start window.
3. Obtain a fresh, high-accuracy device location.
4. Compare the reported coordinates against the assigned property's configured coordinates.
5. Validate the location accuracy and permitted geofence.
6. Record the check-in using a server-generated timestamp.
7. Save the attendance record.
8. Start the cleaning timer.
9. Notify management immediately.
10. Unlock the assigned cleaning workflow.

Use the existing RoyalSTR property coordinates and geofence configuration.

Do not invent coordinates or use the property address as a substitute for the cleaner's actual location.

If the cleaner is outside the permitted area, display a friendly message explaining that they need to arrive at the assigned property before checking in.

If location accuracy is insufficient, allow Retry Location Verification.

Do not assume that moving further inside a building will improve GPS accuracy.

## 5. Location information to save

For each clock-in and clock-out event, securely record:

- Cleaner ID
- Job ID
- Property ID
- Server timestamp
- Device location capture timestamp
- Reported latitude
- Reported longitude
- Reported accuracy in metres
- Distance from assigned property
- Applicable geofence radius
- Verification result
- Location consent record
- Any authorized exception and reason

Enforce job assignment, verification requirements and timestamp integrity on the backend, not just in the frontend.

## 6. Show the map after check-in

Once check-in succeeds, display a real map containing:

- Assigned property marker
- Cleaner check-in location marker
- Permitted geofence boundary
- Location accuracy indicator, where practical
- Distance from the property
- Verification status
- Actual check-in time

Use clearly distinguishable markers for the property and the cleaner.

The map must show the actual recorded check-in position, not a simulated location or automatically centered property pin masquerading as the cleaner.

Management must also be able to view this map and the recorded attendance information from the cleaning job record.

Reuse the existing mapping technology where possible.

## 7. Management notification

As soon as a cleaner successfully checks in, notify management.

Example:

"Maria has checked in at Currie Condo at 10:58 AM. Location verified — 18 metres from property."

Allow management to open the notification and view the associated cleaning job and recorded location map.

Do not display "Management notified" unless the notification has actually been successfully created. Distinguish notification creation from confirmed delivery or acknowledgement.

## 8. Active cleaning session

After successful check-in, display:

- You're checked in.
- Location verified.
- Large running timer.
- Check-in time.
- Recorded check-in map.
- Start Cleaning / Continue Cleaning button.

The timer must remain accurate after refresh, closing the browser or reopening the installed PWA.

Use the authoritative server timestamp.

Do not repeatedly request location access throughout the cleaning workflow.

## 9. Clock-out

Use the same one-second hold interaction and fresh location verification when the cleaner clocks out.

Record departure location and time separately from arrival.

Management should be able to review both recorded positions and the total working duration.

If verification fails, provide retry and an audited management-assisted attendance exception. Never discard actual working time or trap the cleaner in an active session.

## 10. Privacy and security

This is attendance verification, not continuous employee surveillance.

Do not collect location in the background or outside clocking actions.

Restrict access to location records to authorized management and the relevant cleaner.

Keep location records private. Do not include them in public pages, owner reports or public analytics.

Support appropriate retention and deletion policies.

Browser-reported location can be inaccurate or manipulated. Do not claim it is tamper-proof.

## 11. Design

Follow TENOUTTATEN_DESIGN_RULES.md.

- Pure White primary background.
- Electric Cobalt primary actions.
- Ice Blue supporting elements.
- Large clock illustration.
- Geist Mono for timers.
- Phosphor icons.
- No emojis.
- Large touch-friendly controls.
- Native mobile application feel.
- Minimal text and obvious next steps.

Make the clock and check-in control the main visual focus.

## 12. Acceptance tests

Test:

- Location permission granted.
- Location permission denied.
- Location permission revoked.
- Cleaner outside the geofence.
- Poor GPS accuracy.
- Stale location.
- No assigned job.
- Unauthorized job access.
- Releasing the hold before one second.
- Successful one-second hold.
- Duplicate check-in prevention.
- Actual map marker accuracy.
- Management notification.
- Timer persistence.
- Interrupted connection.
- Clock-out and location recording.

Verify real phone behaviour separately from simulated browser tests.

Reuse the existing RoyalSTR-OPS attendance, authentication and property infrastructure. Do not create another database or parallel attendance system.

Integrate these requirements into the existing clock-in milestone. Do not restart the build, introduce unrelated features or delay the remaining cleaning workflow.