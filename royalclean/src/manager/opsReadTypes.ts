// Read projection of inspected OPS main e5bc5b0, not generated/deployed schema parity.
// Deliberately excludes access codes, tokens, unrelated rs_* data and payroll rates.
export const OPS_READ_SCHEMA = {
  profiles: { id: 'id', role: 'text', full_name: 'text', email: 'text?', active: 'bool', is_test: 'bool' },
  properties: { id: 'id', name: 'text', address: 'text?', timezone: 'text', default_template_id: 'id?', photo_path: 'text?', lat: 'number?', lng: 'number?', checkin_radius_m: 'int' },
  templates: { id: 'id', kind: 'text', property_id: 'id?', name: 'text' },
  template_sections: { id: 'id', template_id: 'id', position: 'int', title: 'text', instructions: 'text?', mandatory: 'bool', allow_na: 'bool' },
  template_items: { id: 'id', section_id: 'id', position: 'int', kind: 'text', label: 'text', required: 'bool', allow_gallery: 'bool' },
  reference_photos: { id: 'id', section_id: 'id', property_id: 'id?', storage_path: 'text', caption: 'text?', position: 'int', created_at: 'time', media_kind: 'text' },
  jobs: { id: 'id', property_id: 'id', cleaner_id: 'id?', status: 'text', scheduled_start: 'time', scheduled_end: 'time', next_guest_checkin_at: 'time?', external_source: 'text?', external_id: 'text?', special_instructions: 'text?', updated_at: 'time', checked_in_at: 'time?', checked_out_at: 'time?', checkin_lat: 'number?', checkin_lng: 'number?', checkin_accuracy_m: 'number?', checkin_distance_m: 'number?', checkout_lat: 'number?', checkout_lng: 'number?', checkout_accuracy_m: 'number?', checkout_distance_m: 'number?', checkin_verification: 'text', checkout_verification: 'text', checkin_manual_reason: 'text?', checkin_reviewed_by: 'id?', checkin_reviewed_at: 'time?', arrival_confirmed_at: 'time?', submitted_at: 'time?', readiness: 'text?', readiness_note: 'text?', incomplete_checkout: 'bool', incomplete_reason: 'text?', incomplete_open_rooms: 'text[]?', fee: 'money?', pay_type: 'text', additional_charges: 'money', payment_status: 'text', paid_at: 'time?', offer_status: 'text' },
  job_sections: { id: 'id', job_id: 'id', source_section_id: 'id?', position: 'int', title: 'text', instructions: 'text?', mandatory: 'bool', allow_na: 'bool', status: 'text', not_applicable: 'bool', notes: 'text?', completed_at: 'time?', reopened_at: 'time?' },
  job_items: { id: 'id', job_id: 'id', job_section_id: 'id', position: 'int', kind: 'text', label: 'text', required: 'bool', allow_gallery: 'bool', checked: 'bool', checked_at: 'time?' },
  photos: { id: 'id', property_id: 'id', job_id: 'id?', job_section_id: 'id?', job_item_id: 'id?', issue_id: 'id?', photo_type: 'text', storage_path: 'text', caption: 'text?', uploaded_at: 'time' },
  issues: { id: 'id', property_id: 'id', job_id: 'id?', job_section_id: 'id?', section_label: 'text?', category: 'text', urgency: 'text', notes: 'text?', status: 'text', created_at: 'time' },
  supply_items: { id: 'id', property_id: 'id', name: 'text', par: 'int', position: 'int' },
  supply_counts: { id: 'id', job_id: 'id', supply_item_id: 'id?', name: 'text', count: 'int', par: 'int', counted_at: 'time' },
  supply_runs: { id: 'id', cleaner_id: 'id', property_id: 'id?', job_id: 'id?', amount: 'money', store: 'text?', note: 'text?', item_photo_path: 'text', receipt_photo_path: 'text', status: 'text', created_at: 'time', paid_at: 'time?' },
  notifications: { id: 'id', recipient_id: 'id', type: 'text', title: 'text', body: 'text?', job_id: 'id?', read_at: 'time?', created_at: 'time' },
  reservations: { id: 'id', property_id: 'id', external_source: 'text', external_id: 'text', check_in: 'date', check_out: 'date', active: 'bool' },
  app_settings: { id: 'int', late_grace_min: 'int', max_gps_accuracy_m: 'int' },
} as const;

type FieldValue<K extends string> = K extends `${infer V}?` ? FieldValue<V> | null : K extends 'text[]' ? string[] : K extends 'bool' ? boolean : K extends 'int' | 'number' ? number : K extends 'money' ? string | number : string;
export type OpsTable = keyof typeof OPS_READ_SCHEMA;
export type OpsRow<T extends OpsTable> = { [K in keyof typeof OPS_READ_SCHEMA[T]]: FieldValue<(typeof OPS_READ_SCHEMA)[T][K] & string> };
export type OpsRows = { [T in OpsTable]: OpsRow<T>[] };
export const OPS_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class OpsReadError extends Error {
  constructor(message: string, public readonly code: 'storage' | 'auth' | 'validation' = 'storage') { super(message); }
}
export function readFailure(context: string): never {
  // Never interpolate a backend error, object key, signed URL, JWT or session.
  throw new OpsReadError(`OPS ${context} could not be read completely. No successful empty result or full-evidence claim was returned.`);
}
export function decodeOpsRows<T extends OpsTable>(table: T, data: unknown): OpsRow<T>[] {
  if (!Array.isArray(data)) readFailure(`${table} response`);
  for (const row of data) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) readFailure(`${table} shape`);
    for (const [field, kind] of Object.entries(OPS_READ_SCHEMA[table])) {
      const value: unknown = row[field];
      const nullable = kind.endsWith('?');
      if (value === null && nullable) continue;
      const base = nullable ? kind.slice(0, -1) : kind;
      let valid = false;
      if (base === 'bool') valid = typeof value === 'boolean';
      else if (base === 'text[]') valid = Array.isArray(value) && value.length <= 32768 && Array.from(value).every((entry) => typeof entry === 'string' && entry.length <= 32768);
      else if (base === 'int') valid = typeof value === 'number' && Number.isSafeInteger(value);
      else if (base === 'number') valid = typeof value === 'number' && Number.isFinite(value);
      else if (base === 'money') valid = (typeof value === 'string' || typeof value === 'number') && /^-?\d+(\.\d{1,2})?$/.test(String(value));
      else if (typeof value === 'string' && value.length <= 32768) {
        valid = base === 'id' ? OPS_UUID.test(value) : base === 'time' ? /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value)) : base === 'date' ? /^\d{4}-\d\d-\d\d$/.test(value) && new Date(value).toISOString().slice(0, 10) === value : true;
      }
      if (!valid) readFailure(`${table} contract`);
    }
  }
  return data as OpsRow<T>[];
}

export type OpsBucket = 'job-photos' | 'receipts' | 'reference-photos';
export interface OpsMediaPointer {
  id: string; jobId: string; scope: import('../services/practiceMedia').MediaScope; key: string;
  bucket: OpsBucket; path: string; caption: string; createdAt: string; order?: number;
}
export function privatePath(path: string, owner: string): string {
  const parts = path.split('/');
  if (path.length > 1024 || parts.length < 2 || parts[0] !== owner || parts.some((p) => !p || p === '.' || p === '..') || /[\\%?#\s\u0000-\u001f]/.test(path) || path.includes('://')) readFailure('private media association');
  return path;
}
