import type { ManagerCheck, ManagerJob, ManagerJournalEntry, ManagerRoom, ManagerSnapshot, OpsVerification } from './model';
import { OpsReadError, privatePath, readFailure } from './opsReadTypes';
import type { OpsMediaPointer, OpsRow, OpsRows } from './opsReadTypes';

export const OPS_MAPPING_WARNINGS = [
  'Read projection of inspected OPS main e5bc5b0; deployed parity has not been verified. Reads are paginated but are not one atomic database snapshot; revision values are freshness labels, not write conflict tokens.',
  'Read only: assignment, manual creation, scheduling, cancellation and QC decisions are unsupported. No sync, notification, payment or Google Sheets writes are performed.',
  'Readiness is declared by the cleaner, not certified by a manager. Verified check in on seed/test work is not GPS attendance; manual approval is also not GPS verification.',
  'submitted_at is the CURRENT submission timestamp, exposed in firstSubmittedAt for interface compatibility. submission.id is the job identity, not a native submission row. There is no immutable history of the first submission, submission revision or full QC note history; review is a projection of current native status without a QC note, review timestamps are unknown and reviewHistory is empty.',
  'OPS stores/compresses media, not immutable camera originals. Evidence counts count associated metadata, not verified downloaded files. Hero and reference URLs are expiring private access to CURRENT mutable configuration, never permanent URLs.',
  'Fees and receipt totals use the OPS CAD display convention; no currency column is recorded. feeMinor is the raw job fee, not historical hourly wages, additional charges or total pay. No historical wages are calculated from current profile rates.',
  'Supply counts retain their recorded name/par and may have been replaced in OPS. Inventory unit, notes and evidence links for each item are not native; purchase quantities and quantities after purchase are unknown (null). Unlinked issues/supply runs cannot be represented as job records here.',
  'Section progress counts completed sections (including native not applicable). needs_attention is displayed as in_progress; mandatory/gallery/photo requirements and completion/reopen timestamps exceed this room interface. Only native check items become checks. Before you leave checks remain real job sections; there is no invented final check configuration.',
  'Issue urgency is normalized: low/needs_attention to routine, before_next_guest/critical to urgent. Safety acknowledgement is unknown. Notifications are caller only recorded rows, not delivery receipts. Unsectioned evidence uses the job key; inventory photos have no foreign key to a supply item.',
] as const;

export function majorToMinor(value: string | number | null): number | null {
  if (value === null) return null;
  const text = String(value);
  if (!/^-?\d+(\.\d{1,2})?$/.test(text)) readFailure('money contract');
  const negative = text.startsWith('-');
  const [whole, fraction = ''] = (negative ? text.slice(1) : text).split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  const result = Number(negative ? -cents : cents);
  if (!Number.isSafeInteger(result)) readFailure('money bound');
  return result;
}
function oneOf(value: string, choices: readonly string[], context: string): string {
  if (!choices.includes(value)) readFailure(`${context} enum`);
  return value;
}
function index<T extends { id: string | number }>(rows: T[]): Map<T['id'], T> {
  const result = new Map<T['id'], T>();
  for (const row of rows) { if (result.has(row.id)) readFailure('duplicate native identity'); result.set(row.id, row); }
  return result;
}
function group<T>(rows: T[], key: (row: T) => string | null): Map<string, T[]> {
  const result = new Map<string, T[]>();
  for (const row of rows) { const k = key(row); if (k !== null) { const list = result.get(k) ?? []; list.push(row); result.set(k, list); } }
  return result;
}
function ordered<T extends { position: number; id: string }>(rows: T[]): T[] { return [...rows].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)); }
const verification = ['not_checked', 'verified', 'failed', 'manual_pending', 'manual_approved', 'manual_rejected'];

export function createOpsGraph(rows: OpsRows, verifiedInternalJobIds: ReadonlySet<string> = new Set(), verifiedDelegatedJobIds: ReadonlySet<string> = new Set()) {
  // TenOuttaTen open access cannot read admins' profiles (private contact details). People it cannot see are shown
  // as "Team member" instead of failing the whole read (Dec 6, 2026).
  const visible = new Set(rows.profiles.map((p) => p.id));
  const hidden = [...new Set([...rows.jobs.map((j) => j.cleaner_id), ...rows.supply_runs.map((r) => r.cleaner_id)].filter((id): id is string => !!id && !visible.has(id)))];
  if (hidden.length) rows = { ...rows, profiles: [...rows.profiles, ...hidden.map((id) => ({ id, role: 'admin', full_name: 'Team member', email: null, active: true, is_test: false }) as OpsRows['profiles'][number])] };
  const properties = index(rows.properties), profiles = index(rows.profiles), jobs = index(rows.jobs), templates = index(rows.templates);
  const sections = index(rows.job_sections), items = index(rows.job_items), issues = index(rows.issues), supplies = index(rows.supply_items), sourceSections = index(rows.template_sections);
  // Explicit relationship checks also reject known native RPC cross-section gaps.
  for (const p of rows.properties) {
    try { new Intl.DateTimeFormat('en', { timeZone: p.timezone }); } catch { readFailure('property timezone'); }
    if (p.default_template_id) { const t = templates.get(p.default_template_id); if (!t || t.kind !== 'cleaning' || t.property_id !== p.id) readFailure('property template association'); }
  }
  for (const p of rows.profiles) oneOf(p.role, ['admin', 'cleaner'], 'profile role');
  for (const s of rows.template_sections) if (!templates.has(s.template_id)) readFailure('template section association');
  for (const i of rows.template_items) { if (!sourceSections.has(i.section_id)) readFailure('template item association'); oneOf(i.kind, ['check', 'photo'], 'item'); }
  for (const r of rows.reference_photos) { if (!sourceSections.has(r.section_id)) readFailure('reference section association'); oneOf(r.media_kind, ['photo', 'video'], 'reference media'); }
  for (const j of rows.jobs) {
    if (!properties.has(j.property_id) || (j.cleaner_id && !profiles.has(j.cleaner_id))) readFailure('job identity association');
    oneOf(j.status, ['unassigned', 'scheduled', 'in_progress', 'awaiting_qc', 'corrections_required', 'approved', 'not_guest_ready', 'cancelled'], 'job status');
    oneOf(j.checkin_verification, verification, 'check in verification'); oneOf(j.checkout_verification, verification, 'checkout verification');
    oneOf(j.offer_status, ['offered', 'accepted', 'declined', 'expired'], 'offer status');
    oneOf(j.pay_type, ['flat', 'hourly', 'hourly_minimum'], 'pay type'); oneOf(j.payment_status, ['unpaid', 'paid'], 'payment status');
    if (j.readiness !== null) oneOf(j.readiness, ['guest_ready', 'guest_ready_minor', 'not_guest_ready'], 'readiness');
    const internalNoCheckin = verifiedInternalJobIds.has(j.id) && j.external_source === 'seed' && (verifiedDelegatedJobIds.has(j.id) || !!j.cleaner_id && profiles.get(j.cleaner_id)?.is_test === false && profiles.get(j.cleaner_id)?.active === true && profiles.get(j.cleaner_id)?.role === 'cleaner');
    if (Date.parse(j.scheduled_end) <= Date.parse(j.scheduled_start) || (j.checked_out_at && ((!j.checked_in_at && !internalNoCheckin) || (j.checked_in_at && Date.parse(j.checked_out_at) < Date.parse(j.checked_in_at))))) readFailure('job timestamp relationship');
  }
  for (const s of rows.job_sections) {
    if (!jobs.has(s.job_id) || (s.source_section_id && !sourceSections.has(s.source_section_id))) readFailure('job section association');
    oneOf(s.status, ['not_started', 'in_progress', 'completed', 'needs_attention'], 'section status');
  }
  for (const i of rows.job_items) { if (sections.get(i.job_section_id)?.job_id !== i.job_id) readFailure('job item association'); oneOf(i.kind, ['check', 'photo'], 'item'); }
  for (const i of rows.issues) {
    if (!properties.has(i.property_id) || (i.job_id && jobs.get(i.job_id)?.property_id !== i.property_id) || (i.job_section_id && (!i.job_id || sections.get(i.job_section_id)?.job_id !== i.job_id))) readFailure('issue job/section association');
    oneOf(i.status, ['open', 'in_progress', 'resolved'], 'issue status'); oneOf(i.urgency, ['low', 'needs_attention', 'before_next_guest', 'critical'], 'issue urgency');
  }
  for (const p of rows.photos) {
    if (!properties.has(p.property_id) || (p.job_id && jobs.get(p.job_id)?.property_id !== p.property_id)) readFailure('photo job/property association');
    const section = p.job_section_id ? sections.get(p.job_section_id) : null;
    const item = p.job_item_id ? items.get(p.job_item_id) : null;
    const issue = p.issue_id ? issues.get(p.issue_id) : null;
    const associatedSection = section?.id ?? item?.job_section_id;
    if ((p.job_section_id && (!section || section.job_id !== p.job_id)) || (p.job_item_id && (!item || item.kind !== 'photo' || item.job_id !== p.job_id || (section && item.job_section_id !== section.id))) || (p.issue_id && (!issue || issue.job_id !== p.job_id || issue.property_id !== p.property_id || (associatedSection && issue.job_section_id && issue.job_section_id !== associatedSection)))) readFailure('photo section/item/issue association');
    oneOf(p.photo_type, ['reference', 'arrival', 'completed', 'damage', 'inventory', 'inspection'], 'photo type');
  }
  for (const s of rows.supply_items) if (!properties.has(s.property_id) || s.par < 0) readFailure('supply configuration association');
  for (const c of rows.supply_counts) {
    const j = jobs.get(c.job_id), supply = c.supply_item_id ? supplies.get(c.supply_item_id) : null;
    if (!j || c.count < 0 || c.par < 0 || (c.supply_item_id && (!supply || supply.property_id !== j.property_id))) readFailure('supply count association');
  }
  for (const r of rows.supply_runs) {
    if (!profiles.has(r.cleaner_id) || (r.property_id && !properties.has(r.property_id)) || (r.job_id && (!jobs.has(r.job_id) || jobs.get(r.job_id)?.property_id !== r.property_id))) readFailure('supply run job/property association');
    oneOf(r.status, ['submitted', 'approved', 'rejected', 'paid'], 'supply run status');
    if ((majorToMinor(r.amount) ?? 0) <= 0) readFailure('supply run amount');
  }
  for (const r of rows.reservations) if (!properties.has(r.property_id) || r.external_source !== 'hospitable' || r.check_out < r.check_in) readFailure('reservation association');
  if (rows.app_settings.length !== 1 || rows.app_settings[0].id !== 1 || rows.app_settings[0].late_grace_min < 0) readFailure('late grace settings');
  return { rows, properties, profiles, jobs, sections, items, issues,
    sectionsByJob: group(rows.job_sections, (s) => s.job_id), itemsBySection: group(rows.job_items, (i) => i.job_section_id),
    templateSections: group(rows.template_sections, (s) => s.template_id), templateItems: group(rows.template_items, (i) => i.section_id),
    references: group(rows.reference_photos, (r) => r.section_id), photos: group(rows.photos, (p) => p.job_id),
    issuesByJob: group(rows.issues, (i) => i.job_id), counts: group(rows.supply_counts, (c) => c.job_id),
    runs: group(rows.supply_runs, (r) => r.job_id), supplies: group(rows.supply_items, (s) => s.property_id),
  };
}
export type OpsGraph = ReturnType<typeof createOpsGraph>;
function referencePath(ref: OpsRow<'reference_photos'>, propertyId: string): string {
  if (ref.property_id !== null && ref.property_id !== propertyId) readFailure('reference property association');
  return privatePath(ref.storage_path, propertyId);
}
export function opsMediaForJob(graph: OpsGraph, jobId: string): OpsMediaPointer[] {
  const job = graph.jobs.get(jobId);
  if (!job) throw new OpsReadError('This job is not present in the current authorized OPS read.', 'validation');
  const result: OpsMediaPointer[] = [];
  for (const photo of graph.photos.get(jobId) ?? []) {
    const sectionId = photo.job_section_id ?? (photo.job_item_id ? graph.items.get(photo.job_item_id)?.job_section_id : null);
    result.push({ id: photo.id, jobId, scope: photo.issue_id ? 'issue' : photo.photo_type === 'inventory' ? 'inventory' : photo.photo_type === 'reference' ? 'reference' : 'room',
      key: photo.issue_id ?? sectionId ?? jobId, bucket: 'job-photos', path: privatePath(photo.storage_path, jobId), caption: photo.caption ?? '', createdAt: photo.uploaded_at });
  }
  for (const run of graph.runs.get(jobId) ?? []) for (const [label, path] of [['item', run.item_photo_path], ['receipt', run.receipt_photo_path]]) {
    result.push({ id: `${run.id}:${label}`, jobId, scope: 'purchase', key: run.id, bucket: 'receipts', path: privatePath(path, run.cleaner_id), caption: `${label === 'item' ? 'Purchased items' : 'Receipt'} · OPS stored media`, createdAt: run.created_at });
  }
  const property = graph.properties.get(job.property_id)!;
  if (property.photo_path) result.push({ id: `${property.id}:hero`, jobId, scope: 'hero', key: property.id, bucket: 'reference-photos', path: privatePath(property.photo_path, property.id), caption: 'Current OPS property hero (mutable configuration)', createdAt: '' });
  for (const section of ordered(graph.sectionsByJob.get(jobId) ?? [])) if (section.source_section_id) for (const ref of ordered(graph.references.get(section.source_section_id) ?? [])) {
    result.push({ id: `${ref.id}:${section.id}`, jobId, scope: 'reference', key: section.id, bucket: 'reference-photos', path: referencePath(ref, property.id), caption: ref.caption ?? 'Current OPS reference (mutable configuration)', createdAt: ref.created_at, order: ref.position });
  }
  return result;
}

export async function mapOpsSnapshot(graph: OpsGraph, caller: string, fetchedAt: string, journal: ManagerJournalEntry[] | null, sign: (path: string) => Promise<string>): Promise<ManagerSnapshot> {
  const { rows } = graph;
  const warnings: string[] = [...OPS_MAPPING_WARNINGS, journal === null ? 'Caller my_journal is unavailable; no successful shared history result is claimed.' : 'Caller my_journal is a bounded latest 100 aggregation, not an exhaustive audit/QC ledger or shared chat history.'];
  const refs = async (sectionId: string, propertyId: string) => Promise.all(ordered(graph.references.get(sectionId) ?? []).map(async (ref) => ({ src: await sign(referencePath(ref, propertyId)), caption: ref.caption ?? '', alt: ref.media_kind === 'video' ? 'Current OPS reference video' : 'Current OPS reference photo' })));
  const properties = await Promise.all(rows.properties.map(async (p) => ({ id: p.id, name: p.name, address: p.address ?? '', timeZone: p.timezone,
    image: p.photo_path ? await sign(privatePath(p.photo_path, p.id)) : '', imageAlt: p.photo_path ? 'Current OPS property hero (not immutable original)' : '',
    currentLocationConfiguration: { latitude: p.lat, longitude: p.lng, checkinRadiusMetres: p.checkin_radius_m, maxGpsAccuracyMetres: rows.app_settings[0].max_gps_accuracy_m },
    rooms: await Promise.all(ordered(p.default_template_id ? graph.templateSections.get(p.default_template_id) ?? [] : []).map(async (s): Promise<ManagerRoom> => ({ id: s.id, name: s.title, instructions: s.instructions ?? '', status: 'not_started', notes: '', checks: ordered(graph.templateItems.get(s.id) ?? []).filter((i) => i.kind === 'check').map((i) => ({ id: i.id, label: i.label, checked: false })), references: await refs(s.id, p.id), photoIds: [] }))),
    inventory: ordered(graph.supplies.get(p.id) ?? []).map((s) => ({ id: s.id, name: s.name, unit: '', expected: s.par, actual: null, low: null, note: '', photoIds: [] })), finalChecks: [] as ManagerCheck[], configurationAvailable: p.default_template_id !== null, opsConfiguration: true, heroMedia: null,
  })));
  const pair = (source: string | null, external: string | null, property: string) => JSON.stringify([source, external, property]);
  const reservationPairs = new Map(rows.reservations.map((r) => [pair(r.external_source, r.external_id, r.property_id), r]));
  const jobPairs = new Map<string, string>();
  for (const j of rows.jobs) if (j.external_source && j.external_id) { const k = pair(j.external_source, j.external_id, j.property_id); if (jobPairs.has(k)) readFailure('duplicate external job pair'); jobPairs.set(k, j.id); }
  const jobs = await Promise.all(rows.jobs.map(async (j): Promise<ManagerJob> => {
    const sections = ordered(graph.sectionsByJob.get(j.id) ?? []), media = opsMediaForJob(graph, j.id);
    const isTest = j.external_source === 'seed' || (j.cleaner_id !== null && graph.profiles.get(j.cleaner_id)?.is_test === true);
    const reservation = j.external_source && j.external_id ? reservationPairs.get(pair(j.external_source, j.external_id, j.property_id)) : undefined;
    const nativeReview = j.status === 'approved' ? 'approved' : j.status === 'corrections_required' ? 'changes_requested' : j.submitted_at ? 'pending' : null;
    return { id: j.id, propertyId: j.property_id, cleanerId: j.cleaner_id, scheduledStartAt: j.scheduled_start, scheduledEndAt: j.scheduled_end, guestArrivalAt: j.next_guest_checkin_at,
      source: j.external_source === 'hospitable' ? 'hospitable' : j.external_source === null ? 'manual' : 'ops', reservationLabel: reservation ? `Hospitable reservation ${reservation.check_in} – ${reservation.check_out}${reservation.active ? '' : ' (inactive)'}` : null,
      cancelled: j.status === 'cancelled', revision: `ops-current:${j.updated_at}`, note: j.special_instructions ?? '',
      attendance: j.checked_in_at ? { startedAt: j.checked_in_at, endedAt: j.checked_out_at, durationSeconds: j.checked_out_at ? Math.floor((Date.parse(j.checked_out_at) - Date.parse(j.checked_in_at)) / 1000) : null, verified: !isTest && j.checkin_verification === 'verified' } : null,
      recordedAttendance: {
        checkin: { serverTimestamp: j.checked_in_at, latitude: j.checkin_lat, longitude: j.checkin_lng, accuracyMetres: j.checkin_accuracy_m, distanceMetres: j.checkin_distance_m, verification: j.checkin_verification as OpsVerification },
        checkout: { serverTimestamp: j.checked_out_at, latitude: j.checkout_lat, longitude: j.checkout_lng, accuracyMetres: j.checkout_accuracy_m, distanceMetres: j.checkout_distance_m, verification: j.checkout_verification as OpsVerification },
        externalSource: j.external_source, checkinManualReason: j.checkin_manual_reason, checkinReviewedBy: j.checkin_reviewed_by, checkinReviewedAt: j.checkin_reviewed_at,
      },
      submission: j.submitted_at ? { id: j.id, firstSubmittedAt: j.submitted_at, revision: null, localOnly: false } : null,
      review: nativeReview ? { status: nativeReview, note: '', at: null, localOnly: false } : null, reviewHistory: [], readiness: (j.readiness ?? 'unknown') as ManagerJob['readiness'],
      progress: sections.length ? { completed: sections.filter((s) => s.status === 'completed').length, total: sections.length } : null,
      evidenceCount: media.filter((m) => m.scope !== 'hero' && m.scope !== 'reference').length,
      rooms: await Promise.all(sections.map(async (s): Promise<ManagerRoom> => ({ id: s.id, name: s.title, instructions: s.instructions ?? '', status: s.status === 'completed' ? 'done' : s.status === 'not_started' ? 'not_started' : 'in_progress', notes: s.notes ?? '', notApplicable: s.not_applicable,
        checks: ordered(graph.itemsBySection.get(s.id) ?? []).filter((i) => i.kind === 'check').map((i) => ({ id: i.id, label: i.label, checked: i.checked })), references: s.source_section_id ? await refs(s.source_section_id, j.property_id) : [], photoIds: media.filter((m) => m.scope === 'room' && m.key === s.id).map((m) => m.id) }))),
      inventory: (graph.counts.get(j.id) ?? []).map((c) => ({ id: c.id, name: c.name, unit: '', expected: c.par, actual: c.count, low: c.count < c.par, note: '', photoIds: [] })),
      issues: (graph.issuesByJob.get(j.id) ?? []).map((i) => ({ id: i.id, location: i.section_label ?? (i.job_section_id ? graph.sections.get(i.job_section_id)?.title ?? '' : ''), category: i.category, urgency: i.urgency === 'critical' || i.urgency === 'before_next_guest' ? 'urgent' : 'routine', note: i.notes ?? '', createdAt: i.created_at, photoIds: media.filter((m) => m.scope === 'issue' && m.key === i.id).map((m) => m.id), safetyAcknowledged: null, nativeStatus: i.status })),
      purchases: (graph.runs.get(j.id) ?? []).map((r) => ({ id: r.id, description: r.store ?? '', quantity: null, amountMinor: majorToMinor(r.amount)!, currency: 'CAD', actualQuantity: null, note: r.note ?? '', createdAt: r.created_at, photoIds: media.filter((m) => m.scope === 'purchase' && m.key === r.id).map((m) => m.id), nativeStatus: r.status, paidAt: r.paid_at })),
      finalChecks: [], feeMinor: majorToMinor(j.fee), currency: 'CAD', paymentStatus: j.payment_status, canReview: false, canEditSchedule: false,
      native: { status: j.status, offerStatus: j.offer_status, arrivalConfirmedAt: j.arrival_confirmed_at, checkinVerification: j.checkin_verification as OpsVerification, checkoutVerification: j.checkout_verification as OpsVerification, isTest, lateGraceMinutes: rows.app_settings[0].late_grace_min, paidAt: j.paid_at, submissionHistoryAvailable: false, evidenceIsImmutableOriginal: false,
        incompleteCheckout: j.incomplete_checkout, incompleteReason: j.incomplete_reason, incompleteOpenRooms: j.incomplete_open_rooms === null ? null : [...j.incomplete_open_rooms], readinessNote: j.readiness_note },
    };
  }));
  if (rows.notifications.some((n) => n.recipient_id !== caller)) readFailure('caller notification scope');
  return { mode: 'ops', connected: true, fetchedAt, revision: `ops-read:${fetchedAt}`, properties, jobs,
    cleaners: rows.profiles.map((p) => { const name = p.full_name || p.email || 'Unnamed OPS profile'; return { id: p.id, name, initials: name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase(), active: p.active, isTest: p.is_test, note: `${p.role === 'admin' ? 'OPS admin profile (not cleaner role)' : 'OPS cleaner profile'}${p.is_test ? '; test account, not real GPS proof' : ''}${p.active ? '' : '; inactive historical profile'}` }; }),
    notifications: rows.notifications.map((n) => ({ id: n.id, jobId: n.job_id, kind: n.type, at: n.created_at, message: [n.title, n.body].filter(Boolean).join(' — '), delivery: 'recorded', readAt: n.read_at })), warnings,
    ...(journal === null ? {} : { journal }), reservations: rows.reservations.map((r) => ({ id: r.id, propertyId: r.property_id, externalSource: r.external_source, externalId: r.external_id, checkinDate: r.check_in, checkoutDate: r.check_out, active: r.active, jobId: jobPairs.get(pair(r.external_source, r.external_id, r.property_id)) ?? null })),
    capabilities: { assignments: 'unsupported', manualJobs: 'unsupported', qc: 'unsupported', hospitable: true, notifications: true, sharedHistory: journal !== null, googleSheets: false, fees: true },
  };
}
