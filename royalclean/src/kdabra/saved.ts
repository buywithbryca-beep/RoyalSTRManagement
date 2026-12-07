// KDABRA assessments made during a clean are drafts until someone taps Save to Room (Dec 6, 2026). Only saved ones,
// and standalone assessments made without a clean, are records. Use with .or(SAVED_ASSESSMENTS) on rs_observations.
export const SAVED_ASSESSMENTS = 'data->tot->>job_id.is.null,data->tot->>saved_to_room.eq.true'
