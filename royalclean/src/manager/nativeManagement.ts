import type { SupabaseClient } from '@supabase/supabase-js';
import type { ManagerResult, ManagerSnapshot } from './model';
import { OPS_UUID, OpsReadError } from './opsReadTypes';

export const PINNED_SETON_PROPERTY = '21a2b118-e252-4e7d-9ab0-a016c06b8d94';
export const PROTECTED_SERVICE_CLEANER = 'c043746f-bde8-459b-b8b4-060c7d452a9d';
export const NATIVE_OPS_ADMIN = 'https://royalstr-ops.netlify.app/admin';
// Verified against native PropertiesPage/CleanersPage and deployed manage-user v16.
// Parent must deploy the prepared origin-only CORS change; never bypass Edge Auth ban/audit.
export const NATIVE_CLEANER_LIMIT = 'Cleaner accounts use the existing RoyalSTR OPS manage-user function. No invitation email is sent. Deactivation removes access, not historical reports or payments. If the function cannot be reached, no direct profile-write fallback or automatic retry runs.';
export const NATIVE_TIMEZONES = [
  { value: 'America/Edmonton', label: 'Mountain (Calgary, Radium)' },
  { value: 'America/Vancouver', label: 'Pacific (Vancouver)' },
  { value: 'America/Regina', label: 'Saskatchewan' },
  { value: 'America/Winnipeg', label: 'Central (Winnipeg)' },
  { value: 'America/Toronto', label: 'Eastern (Toronto)' },
] as const;
export interface NativePropertyState {
  id: string; name: string; address: string | null; timezone: string;
  archivedAt: string | null; updatedAt: string;
}
export interface NativePropertyCreate {
  requestId: string; name: string; address: string; timezone: string;
}
export interface NativePropertyArchive {
  propertyId: string; expectedUpdatedAt: string; confirmedName: string;
}
export interface NativePropertyConfiguration {
  lat: number | null; lng: number | null; checkin_radius_m: number;
  bedrooms: number | null; bathrooms: number | null;
  parking_instructions: string | null; garbage_instructions: string | null;
  laundry_instructions: string | null; supply_closet_location: string | null;
  standard_duration_min: number | null; standard_fee: number | null; notes: string | null;
}
export interface NativePropertyDetails extends NativePropertyState { configuration: NativePropertyConfiguration }
export interface NativePropertyEdit {
  propertyId: string; expectedUpdatedAt: string; name: string; address: string; timezone: string;
  configuration?: NativePropertyConfiguration;
}
export interface NativeCleanerState {
  id: string; name: string; email: string | null; phone: string | null; active: boolean; updatedAt: string;
}
export interface NativeCleanerCreate {
  full_name: string; email: string; phone: string; pay_type: 'flat' | 'hourly' | 'hourly_minimum';
  hourly_rate: number | null; minimum_hours: number | null;
}
/** Ephemeral only: never place these credentials in snapshots, logs, storage or exports. */
export interface NativeCleanerCredentials { id: string; name: string; email: string; temp_password: string }
export interface NativeCleanerActive {
  cleanerId: string; expectedUpdatedAt: string; expectedActive: boolean; confirmedName: string; active: boolean;
}
export interface NativeManagementAdapter {
  getProperties(): Promise<ManagerResult<NativePropertyState[]>>;
  getPropertyDetails(propertyId: string): Promise<ManagerResult<NativePropertyDetails>>;
  createProperty(input: NativePropertyCreate): Promise<ManagerResult<ManagerSnapshot>>;
  editProperty(input: NativePropertyEdit): Promise<ManagerResult<ManagerSnapshot>>;
  archiveProperty(input: NativePropertyArchive): Promise<ManagerResult<ManagerSnapshot>>;
  getCleaners(): Promise<ManagerResult<NativeCleanerState[]>>;
  createCleaner(input: NativeCleanerCreate, reveal: (credentials: NativeCleanerCredentials) => void): Promise<ManagerResult<ManagerSnapshot>>;
  setCleanerActive(input: NativeCleanerActive): Promise<ManagerResult<ManagerSnapshot>>;
}
export class NativeManagementError extends Error {
  constructor(message: string, public readonly code: 'validation' | 'conflict' | 'storage' = 'validation') { super(message); }
}
export interface NativeManagementContext {
  signal: AbortSignal;
  beforeWrite(): Promise<void>;
  saved(id: string): void;
  run<T>(work: PromiseLike<T>, context: string): Promise<T>;
}
const COLUMNS = 'id,name,address,timezone,archived_at,updated_at';
function uuid(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !OPS_UUID.test(value)) throw new NativeManagementError('A valid native OPS property ID is required.');
}
function decode(data: unknown): NativePropertyState[] {
  if (!Array.isArray(data)) throw new OpsReadError('Native property archive status could not be read.');
  return data.map((value: unknown) => {
    if (!value || typeof value !== 'object') throw new OpsReadError('Native property state could not be verified.');
    const row = value as Record<string, unknown>;
    if (typeof row.id !== 'string' || !OPS_UUID.test(row.id) || typeof row.name !== 'string' ||
      (row.address !== null && typeof row.address !== 'string') || typeof row.timezone !== 'string' ||
      typeof row.updated_at !== 'string' || !Number.isFinite(Date.parse(row.updated_at)) ||
      (row.archived_at !== null && (typeof row.archived_at !== 'string' || !Number.isFinite(Date.parse(row.archived_at))))) {
      throw new OpsReadError('Native property archive status is unavailable. No removal action is enabled.');
    }
    return { id: row.id, name: row.name, address: row.address as string | null, timezone: row.timezone,
      archivedAt: row.archived_at as string | null, updatedAt: row.updated_at };
  });
}
function verifyResponse(response: { error: unknown; status?: number }) {
  const error = response.error as { code?: unknown; status?: unknown } | null;
  if (response.status === 401 || response.status === 403 || error?.code === '42501' || error?.status === 401 || error?.status === 403) {
    throw new OpsReadError('Native management requires an active OPS admin session.', 'auth');
  }
  if (response.error) throw new OpsReadError('Native management operation could not be confirmed. Refresh before retrying; backend details are withheld.');
}
export async function readNativeProperties(client: SupabaseClient, context: Pick<NativeManagementContext, 'signal' | 'run'>): Promise<NativePropertyState[]> {
  const rows: NativePropertyState[] = [];
  let count: number | null = null;
  for (let offset = 0; ; offset += 200) {
    const response = await context.run(client.from('properties').select(COLUMNS, { count: 'exact' }).order('id').range(offset, offset + 199).abortSignal(context.signal), 'native property archive status');
    verifyResponse(response);
    if (!Number.isSafeInteger(response.count) || response.count === null || response.count < 0 || response.count > 10000 || (count !== null && count !== response.count)) {
      throw new OpsReadError('Native property state changed or exceeded the read bound. Refresh before managing homes.');
    }
    count = response.count;
    const page = decode(response.data);
    if (page.length !== Math.min(200, Math.max(0, count - offset))) throw new OpsReadError('Native property state read was incomplete.');
    rows.push(...page);
    if (rows.length >= count) break;
  }
  if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new OpsReadError('Native property state pagination changed. Refresh.');
  return rows;
}
async function currentProperty(client: SupabaseClient, id: string, context: NativeManagementContext) {
  uuid(id);
  const response = await context.run(client.from('properties').select(COLUMNS).eq('id', id).limit(1).abortSignal(context.signal).maybeSingle(), 'current native property');
  verifyResponse(response);
  return response.data ? decode([response.data])[0] : null;
}
export async function createNativeProperty(client: SupabaseClient, input: NativePropertyCreate, context: NativeManagementContext): Promise<string> {
  uuid(input.requestId);
  if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 200 || typeof input.address !== 'string' || input.address.length > 1000 || !NATIVE_TIMEZONES.some((zone) => zone.value === input.timezone)) {
    throw new NativeManagementError('Enter a property name (up to 200 characters), an address up to 1000 characters and an existing OPS time zone.');
  }
  const row = { id: input.requestId, name: input.name.trim(), address: input.address.trim() || null, timezone: input.timezone, checkin_radius_m: 100 };
  const existing = await currentProperty(client, row.id, context);
  if (existing) {
    if (existing.name !== row.name || existing.address !== row.address || existing.timezone !== row.timezone || existing.archivedAt !== null) throw new NativeManagementError('This property request ID belongs to a different or changed record. No duplicate was created.', 'conflict');
    context.saved(existing.id);
    return 'Existing OPS property verified by its ID. No duplicate was created. Review property details here; existing entry, room checklist and booking configurations were preserved.';
  }
  await context.beforeWrite();
  // Same native properties INSERT as PropertiesPage; no rs_* bridge, reservation,
  // account, access code, default cleaner, template or payment is invented here.
  const response = await context.run(client.from('properties').insert(row).select('id').abortSignal(context.signal).maybeSingle(), 'native property creation');
  verifyResponse(response);
  if (!response.data || response.data.id !== row.id) throw new OpsReadError('Property creation could not be confirmed. Refresh and retain this request ID before retrying.');
  context.saved(row.id);
  return `Property “${row.name}” added in RoyalSTR OPS. Edit its native location and instructions here. Entry details, room checklist, supplies and booking integration still need their existing configurations before a clean. No reservation or payment was changed.`;
}
export async function archiveNativeProperty(client: SupabaseClient, input: NativePropertyArchive, context: NativeManagementContext): Promise<string> {
  uuid(input.propertyId);
  if (input.propertyId.toLowerCase() === PINNED_SETON_PROPERTY) throw new NativeManagementError('The internal Seton test property is protected from manager archival.');
  const current = await currentProperty(client, input.propertyId, context);
  if (!current) throw new NativeManagementError('This property is no longer available. Refresh before another action.', 'conflict');
  if (current.archivedAt !== null) return `Property “${current.name}” is already archived, not deleted. Historical records remain.`;
  if (typeof input.confirmedName !== 'string' || input.confirmedName.trim() !== current.name) throw new NativeManagementError('Type the exact current property name to confirm archival.');
  if (input.expectedUpdatedAt !== current.updatedAt) throw new NativeManagementError('This property changed after you opened the controls. Refresh and confirm its current name before archiving.', 'conflict');
  await context.beforeWrite();
  // Native removal is archived_at only. Never DELETE properties or linked jobs.
  const response = await context.run(client.from('properties').update({ archived_at: new Date().toISOString() }).eq('id', current.id).eq('updated_at', current.updatedAt).eq('name', current.name).is('archived_at', null).select('id').abortSignal(context.signal).maybeSingle(), 'native property archival');
  verifyResponse(response);
  if (!response.data || response.data.id !== current.id) throw new NativeManagementError('The property changed before archival. Refresh; no archival was confirmed.', 'conflict');
  context.saved(current.id);
  return `Property “${current.name}” archived in RoyalSTR OPS—not permanently deleted. Cleaning reports, evidence and payment history are retained. Existing jobs and reservations are not cancelled; booking integration is unchanged.`;
}

const CONFIG_NUMBER_FIELDS = ['lat', 'lng', 'bedrooms', 'bathrooms', 'standard_duration_min', 'standard_fee'] as const;
const CONFIG_TEXT_FIELDS = ['parking_instructions', 'garbage_instructions', 'laundry_instructions', 'supply_closet_location', 'notes'] as const;
const CONFIG_COLUMNS = [...CONFIG_NUMBER_FIELDS, 'checkin_radius_m', ...CONFIG_TEXT_FIELDS].join(',');
function propertyInput(input: { name: string; address: string; timezone: string }) {
  if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 200 || typeof input.address !== 'string' || input.address.length > 1000 || !NATIVE_TIMEZONES.some((zone) => zone.value === input.timezone)) {
    throw new NativeManagementError('Enter a property name (up to 200 characters), an address up to 1000 characters and an existing OPS time zone.');
  }
  return { name: input.name.trim(), address: input.address.trim() || null, timezone: input.timezone };
}
function configuration(value: unknown, stored = false): NativePropertyConfiguration {
  const fail = () => { throw stored ? new OpsReadError('Native property details could not be verified.') : new NativeManagementError('Check the property coordinates, radius, room counts, default pay/time and instructions.'); };
  if (!value || typeof value !== 'object') return fail();
  const row = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of CONFIG_NUMBER_FIELDS) {
    const field = row[key];
    if (field !== null && (typeof field !== 'number' || !Number.isFinite(field))) return fail();
    if (typeof field === 'number' && ((key === 'lat' && Math.abs(field) > 90) || (key === 'lng' && Math.abs(field) > 180) || (!['lat', 'lng'].includes(key) && field < 0) || (['bedrooms', 'standard_duration_min'].includes(key) && !Number.isInteger(field)))) return fail();
    result[key] = field;
  }
  if (!stored && ((row.lat === null) !== (row.lng === null))) return fail();
  if (typeof row.checkin_radius_m !== 'number' || !Number.isInteger(row.checkin_radius_m) || row.checkin_radius_m < (stored ? 0 : 25)) return fail();
  result.checkin_radius_m = row.checkin_radius_m;
  for (const key of CONFIG_TEXT_FIELDS) {
    const field = row[key];
    if (field !== null && (typeof field !== 'string' || (!stored && field.length > 10000))) return fail();
    result[key] = typeof field === 'string' ? field.trim() || null : null;
  }
  return result as unknown as NativePropertyConfiguration;
}
export async function readNativePropertyDetails(client: SupabaseClient, propertyId: string, context: Pick<NativeManagementContext, 'signal' | 'run'>): Promise<NativePropertyDetails> {
  uuid(propertyId);
  const response = await context.run(client.from('properties').select(`${COLUMNS},${CONFIG_COLUMNS}`).eq('id', propertyId).limit(1).abortSignal(context.signal).maybeSingle(), 'native property details');
  verifyResponse(response);
  if (!response.data) throw new NativeManagementError('This property is no longer available. Refresh.', 'conflict');
  return { ...decode([response.data])[0], configuration: configuration(response.data, true) };
}
export async function editNativeProperty(client: SupabaseClient, input: NativePropertyEdit, context: NativeManagementContext): Promise<string> {
  uuid(input.propertyId);
  // Keep the pinned public test home stable; its protected configuration is not a management target.
  if (input.propertyId.toLowerCase() === PINNED_SETON_PROPERTY) throw new NativeManagementError('The internal Seton test property is protected from manager editing.');
  const patch = { ...propertyInput(input), ...(input.configuration ? configuration(input.configuration) : {}) };
  const current = await currentProperty(client, input.propertyId, context);
  if (!current || current.archivedAt !== null) throw new NativeManagementError('Choose a current, unarchived property.', 'conflict');
  if (input.expectedUpdatedAt !== current.updatedAt) throw new NativeManagementError('The property changed after you opened its details. Refresh before saving.', 'conflict');
  await context.beforeWrite();
  const response = await context.run(client.from('properties').update(patch).eq('id', current.id).eq('updated_at', current.updatedAt).is('archived_at', null).select('id').abortSignal(context.signal).maybeSingle(), 'native property detail save');
  verifyResponse(response);
  if (!response.data || response.data.id !== current.id) throw new NativeManagementError('The property changed before saving. Refresh; no edit was confirmed.', 'conflict');
  context.saved(current.id);
  return `Property “${patch.name}” updated in RoyalSTR OPS. Existing room checklists, supplies, entry details, cleaner assignments and booking integration were preserved. Default pay/time changes apply to new jobs; no existing reservation, job or payment was edited.`;
}

const CLEANER_COLUMNS = 'id,full_name,email,phone,role,active,updated_at,is_test';
function cleanerRows(data: unknown): NativeCleanerState[] {
  if (!Array.isArray(data)) throw new OpsReadError('Native cleaner status could not be verified.');
  return data.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object') throw new OpsReadError('Native cleaner status could not be verified.');
    const row = entry as Record<string, unknown>;
    if (typeof row.id !== 'string' || !OPS_UUID.test(row.id) || typeof row.full_name !== 'string' || !row.full_name.trim() || row.role !== 'cleaner' || typeof row.active !== 'boolean' || row.is_test !== false || (row.email !== null && typeof row.email !== 'string') || (row.phone !== null && typeof row.phone !== 'string') || typeof row.updated_at !== 'string' || !Number.isFinite(Date.parse(row.updated_at))) throw new OpsReadError('Native cleaner status or scope could not be verified.');
    return { id: row.id, name: row.full_name, email: row.email as string | null, phone: row.phone as string | null, active: row.active, updatedAt: row.updated_at };
  });
}
export async function readNativeCleaners(client: SupabaseClient, context: Pick<NativeManagementContext, 'signal' | 'run'>): Promise<NativeCleanerState[]> {
  const rows: NativeCleanerState[] = [];
  let count: number | null = null;
  for (let offset = 0; ; offset += 200) {
    const response = await context.run(client.from('profiles').select(CLEANER_COLUMNS, { count: 'exact' }).eq('role', 'cleaner').eq('is_test', false).order('id').range(offset, offset + 199).abortSignal(context.signal), 'native cleaner management status');
    verifyResponse(response);
    if (!Number.isSafeInteger(response.count) || response.count === null || response.count < 0 || response.count > 10000 || (count !== null && count !== response.count)) throw new OpsReadError('Native cleaner status changed or exceeded its read bound. Refresh.');
    count = response.count;
    const page = cleanerRows(response.data);
    if (page.length !== Math.min(200, Math.max(0, count - offset))) throw new OpsReadError('Native cleaner status read was incomplete.');
    rows.push(...page);
    if (rows.length >= count) break;
  }
  if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new OpsReadError('Native cleaner pagination changed. Refresh.');
  return rows.filter((row) => row.id.toLowerCase() !== PROTECTED_SERVICE_CLEANER);
}
async function currentCleaner(client: SupabaseClient, id: string, context: NativeManagementContext): Promise<NativeCleanerState> {
  uuid(id);
  if (id.toLowerCase() === PROTECTED_SERVICE_CLEANER) throw new NativeManagementError('The hidden internal service cleaner is protected from account management.');
  const response = await context.run(client.from('profiles').select(CLEANER_COLUMNS).eq('id', id).limit(1).abortSignal(context.signal).maybeSingle(), 'current native cleaner');
  verifyResponse(response);
  if (!response.data) throw new NativeManagementError('This cleaner is no longer available. Refresh.', 'conflict');
  const row = response.data as Record<string, unknown>;
  if (row.role !== 'cleaner' || row.is_test !== false) throw new NativeManagementError('Admin and internal test accounts are not cleaner management targets.');
  return cleanerRows([row])[0];
}
async function invokeManageUser(client: SupabaseClient, body: Record<string, unknown>, context: NativeManagementContext): Promise<Record<string, unknown>> {
  await context.beforeWrite();
  if (context.signal.aborted) throw new OpsReadError('OPS authentication changed before account management.', 'auth');
  // Existing SDK supplies the real admin JWT. No custom token, proxy or direct profile writes.
  const response = await context.run(client.functions.invoke('manage-user', { body, signal: context.signal }), 'native cleaner account operation');
  const error = response.error as { context?: { status?: number }; status?: number } | null;
  if (error?.context?.status === 401 || error?.context?.status === 403 || error?.status === 401 || error?.status === 403) throw new OpsReadError('Cleaner account management requires a current active OPS admin session.', 'auth');
  if (response.error || !response.data || typeof response.data !== 'object' || Array.isArray(response.data) || response.data.error) {
    throw new NativeManagementError('Cleaner account operation could not be confirmed. Check the current account before retrying; the existing function must allow this site origin. No automatic retry or profile-write fallback runs.', 'storage');
  }
  return response.data as Record<string, unknown>;
}
export async function createNativeCleaner(client: SupabaseClient, input: NativeCleanerCreate, context: NativeManagementContext, reveal: (credentials: NativeCleanerCredentials) => void): Promise<string> {
  if (typeof input.full_name !== 'string' || !input.full_name.trim() || typeof input.email !== 'string' || !input.email.trim().includes('@') || typeof input.phone !== 'string' || !['flat', 'hourly', 'hourly_minimum'].includes(input.pay_type)) throw new NativeManagementError('Enter the cleaner’s full name, valid account email, optional phone and existing pay type.');
  const rate = input.pay_type === 'flat' ? null : input.hourly_rate;
  const minimum = input.pay_type === 'hourly_minimum' ? input.minimum_hours : null;
  if ((input.pay_type !== 'flat' && (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0)) || (input.pay_type === 'hourly_minimum' && (typeof minimum !== 'number' || !Number.isFinite(minimum) || minimum < 0))) throw new NativeManagementError('Enter a non-negative hourly rate and, where selected, minimum hours.');
  if (typeof reveal !== 'function') throw new NativeManagementError('A transient credential recipient is required before adding a real account.');
  const fullName = input.full_name.trim(), email = input.email.trim().toLowerCase();
  const response = await invokeManageUser(client, { action: 'create', full_name: fullName, email, phone: input.phone.trim() || null, role: 'cleaner', pay_type: input.pay_type, hourly_rate: rate, minimum_hours: minimum }, context);
  if (typeof response.id !== 'string' || !OPS_UUID.test(response.id) || response.id.toLowerCase() === PROTECTED_SERVICE_CLEANER) throw new NativeManagementError('Account creation returned an unverified identity. Check current accounts before any retry.', 'storage');
  context.saved(response.id);
  if (response.email !== email || typeof response.temp_password !== 'string' || !response.temp_password || response.temp_password.length > 256) throw new NativeManagementError('Account was created but its temporary credentials could not be verified. Do not create a replacement account.', 'storage');
  // Recheck authorization after the native write before releasing sensitive transient data.
  await context.beforeWrite();
  if (context.signal.aborted) throw new OpsReadError('OPS authentication changed before temporary credentials could be released.', 'auth');
  reveal({ id: response.id, name: fullName, email, temp_password: response.temp_password });
  return `Cleaner “${fullName}” added through the existing RoyalSTR OPS account function. No invitation email or personal link was sent. Temporary credentials are available only in this form for optional manual sharing. Cleaner creation is not required for the public Seton test.`;
}
export async function setNativeCleanerActive(client: SupabaseClient, input: NativeCleanerActive, context: NativeManagementContext): Promise<string> {
  uuid(input.cleanerId);
  if (typeof input.active !== 'boolean' || typeof input.expectedActive !== 'boolean') throw new NativeManagementError('Choose an explicit cleaner access state.');
  const current = await currentCleaner(client, input.cleanerId, context);
  if (typeof input.confirmedName !== 'string' || input.confirmedName.trim() !== current.name) throw new NativeManagementError('Type the exact current cleaner name to confirm the access change.');
  if (input.expectedUpdatedAt !== current.updatedAt || input.expectedActive !== current.active) throw new NativeManagementError('This cleaner changed after you opened the controls. Refresh and confirm the current name and state.', 'conflict');
  if (current.active === input.active) return `Cleaner “${current.name}” is already ${input.active ? 'active' : 'deactivated'}. No account operation ran.`;
  await context.beforeWrite();
  const latest = await currentCleaner(client, current.id, context);
  if (latest.updatedAt !== current.updatedAt || latest.active !== current.active || latest.name !== current.name) throw new NativeManagementError('The cleaner changed before the account operation. Refresh; no access change ran.', 'conflict');
  // Native set_active has NO CAS parameter: the final read/Edge request cannot be atomic.
  // Preserve Auth ban + audit through the existing Edge contract; never profiles.update({active}).
  const response = await invokeManageUser(client, { action: 'set_active', id: current.id, active: input.active }, context);
  if (response.ok !== true) throw new NativeManagementError('Cleaner access change returned no success confirmation. Refresh before another action.', 'storage');
  context.saved(current.id);
  const verified = await currentCleaner(client, current.id, context);
  if (verified.active !== input.active) throw new NativeManagementError('The function responded, but the current cleaner state differs. Refresh before another access change.', 'conflict');
  return `Cleaner “${current.name}” ${input.active ? 'reactivated' : 'deactivated'} through existing RoyalSTR OPS account management. Historical cleaning reports, evidence and payments are not deleted. Existing jobs and reservations are not cancelled. The native function requests the Auth ban/restore and audit; those internal steps are not independently verified here.`;
}
