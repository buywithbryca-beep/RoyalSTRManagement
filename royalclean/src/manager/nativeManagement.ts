import type { SupabaseClient } from '@supabase/supabase-js';
import type { ManagerResult, ManagerSnapshot } from './model';
import { OPS_UUID, OpsReadError } from './opsReadTypes';
import { deleteNativeAccount, readNativeAccountDeletionPreview } from './nativeAccountManagement';
import { NativeManagementError } from './nativeManagementErrors';
export { NativeManagementError } from './nativeManagementErrors';
export { editNativeCleaner, readNativeCleanerDeletionTargets } from './nativeAccountManagement';

export const PINNED_SETON_PROPERTY = '21a2b118-e252-4e7d-9ab0-a016c06b8d94';
export const PROTECTED_SERVICE_CLEANER = 'c043746f-bde8-459b-b8b4-060c7d452a9d';
export const NATIVE_OPS_ADMIN = 'https://royalstr-ops.netlify.app/admin';
export const NATIVE_CLEANER_LIMIT = 'Add or edit existing cleaner accounts here; no invitation email is sent automatically. Deactivate access to retain history. Shared account deletion checks real-work/QC/pay blockers and previews test/practice data removal and any unworked cleans requiring explicit unassignment. Unconfirmed changes are never automatically retried.';
export const NATIVE_TIMEZONES = [
  { value: 'America/Edmonton', label: 'Mountain (Calgary, Radium)' },
  { value: 'America/Vancouver', label: 'Pacific (Vancouver)' },
  { value: 'America/Regina', label: 'Saskatchewan' },
  { value: 'America/Winnipeg', label: 'Central (Winnipeg)' },
  { value: 'America/Toronto', label: 'Eastern (Toronto)' },
] as const;
export interface NativePropertyState {
  id: string; name: string; address: string | null; timezone: string;
  archivedAt: string | null; updatedAt: string; masterHomeId: string | null;
}
export interface NativeMasterHome { id: string; name: string; address: string | null }
export interface NativeMasterHomeDetails extends NativeMasterHome {
  updatedAt: string; editable: boolean; reason: string | null;
}
export interface NativeMasterHomeCreate { masterHomeId: string; name: string; address: string }
export interface NativeMasterHomeEdit extends NativeMasterHomeCreate { expectedUpdatedAt: string }
export interface NativePropertyCreate {
  requestId: string; name: string; address: string; timezone: string;
  masterHomeId: string; existingPropertyId?: string;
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
  role?: 'cleaner' | 'admin'; isTest?: boolean;
}
export interface NativeCleanerEdit {
  cleanerId: string; expectedUpdatedAt: string;
  /** Deliberate partial update. Omitted fields, role, test flag and pay settings are retained. */
  changes: { full_name?: string; email?: string; phone?: string | null };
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
export type NativeEntityKind = 'property' | 'manual_property' | 'cleaner';
export interface NativeDeletionScope { table: string; count: number; ids: string[] }
export interface NativeEntityDeletePreview {
  kind: NativeEntityKind; id: string; name: string; updated_at: string; can_delete: boolean;
  dependencies: Array<{ table: string; column: string; count: number }>;
  warnings: string[];
  /** Mandatory for manual_property: covers canonical master + every selected setup row. */
  revision?: string; scope?: NativeDeletionScope[];
  /** Present only for the shared manage-user account deletion contract. */
  account?: {
    email: string | null; blockers: string[]; counts: Record<string, number>;
    requiresUnassign: boolean; revision: string;
  };
}
export interface NativeEntityDeleteInput {
  kind: NativeEntityKind; id: string; expectedUpdatedAt: string; confirmedName: string;
  expectedRevision?: string;
  confirmUnassign?: boolean;
}
export interface NativeManagementAdapter {
  getMasterHomes(): Promise<ManagerResult<NativeMasterHome[]>>;
  /** Optional until wired by the owning gateway through its existing fresh-admin context.
   * Missing support fails closed in the controls; never construct a separate client. */
  getMasterHomeDetails?(masterHomeId: string): Promise<ManagerResult<NativeMasterHomeDetails>>;
  createMasterHome?(input: NativeMasterHomeCreate): Promise<ManagerResult<ManagerSnapshot>>;
  editMasterHome?(input: NativeMasterHomeEdit): Promise<ManagerResult<ManagerSnapshot>>;
  getProperties(): Promise<ManagerResult<NativePropertyState[]>>;
  getPropertyDetails(propertyId: string): Promise<ManagerResult<NativePropertyDetails>>;
  createProperty(input: NativePropertyCreate): Promise<ManagerResult<ManagerSnapshot>>;
  editProperty(input: NativePropertyEdit): Promise<ManagerResult<ManagerSnapshot>>;
  archiveProperty(input: NativePropertyArchive): Promise<ManagerResult<ManagerSnapshot>>;
  getCleaners(): Promise<ManagerResult<NativeCleanerState[]>>;
  /** Cleaner-only normal/test targets; protected service identities remain hidden. */
  getCleanerDeletionTargets?(): Promise<ManagerResult<NativeCleanerState[]>>;
  createCleaner(input: NativeCleanerCreate, reveal: (credentials: NativeCleanerCredentials) => void): Promise<ManagerResult<ManagerSnapshot>>;
  editCleaner?(input: NativeCleanerEdit): Promise<ManagerResult<ManagerSnapshot>>;
  setCleanerActive(input: NativeCleanerActive): Promise<ManagerResult<ManagerSnapshot>>;
  previewDeletion(kind: NativeEntityKind, id: string): Promise<ManagerResult<NativeEntityDeletePreview>>;
  deleteEntity(input: NativeEntityDeleteInput): Promise<ManagerResult<ManagerSnapshot>>;
}
export interface NativeManagementContext {
  signal: AbortSignal;
  beforeWrite(): Promise<void>;
  saved(id: string): void;
  run<T>(work: PromiseLike<T>, context: string): Promise<T>;
}
const COLUMNS = 'id,name,address,timezone,archived_at,updated_at,rs_property_id';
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
      (row.rs_property_id !== null && (typeof row.rs_property_id !== 'string' || !OPS_UUID.test(row.rs_property_id))) ||
      typeof row.updated_at !== 'string' || !Number.isFinite(Date.parse(row.updated_at)) ||
      (row.archived_at !== null && (typeof row.archived_at !== 'string' || !Number.isFinite(Date.parse(row.archived_at))))) {
      throw new OpsReadError('Native property archive status is unavailable. No removal action is enabled.');
    }
    return { id: row.id, name: row.name, address: row.address as string | null, timezone: row.timezone,
      archivedAt: row.archived_at as string | null, updatedAt: row.updated_at, masterHomeId: row.rs_property_id as string | null };
  });
}
function verifyResponse(response: { error: unknown; status?: number }) {
  const error = response.error as { code?: unknown; status?: unknown } | null;
  if (response.status === 401 || response.status === 403 || error?.code === '42501' || error?.status === 401 || error?.status === 403) {
    throw new OpsReadError('Native management requires an active OPS admin session.', 'auth');
  }
  if (response.error) throw new OpsReadError('Native management operation could not be confirmed. Refresh before retrying; backend details are withheld.');
}
function deletionTarget(kind: unknown, id: unknown): asserts kind is NativeEntityKind {
  if ((kind !== 'property' && kind !== 'manual_property' && kind !== 'cleaner') || typeof id !== 'string' || !OPS_UUID.test(id)) {
    throw new NativeManagementError('Choose a valid property or cleaner before checking deletion.');
  }
  if (kind === 'cleaner' && id.toLowerCase() === PROTECTED_SERVICE_CLEANER) {
    throw new NativeManagementError('The hidden internal service cleaner is protected from account management.');
  }
}
const deletionTimestamp = (value: unknown): value is string => typeof value === 'string' && value.length <= 64 && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value));
type DeletionContext = Pick<NativeManagementContext, 'signal' | 'run' | 'beforeWrite'>;
async function deletionRpc(client: SupabaseClient, name: 'tenouttaten_management_delete_preview' | 'tenouttaten_management_delete', args: Record<string, string>, context: DeletionContext): Promise<unknown> {
  // Both preview and mutation require fresh active-admin authority, using the original SDK session.
  try { await context.beforeWrite(); }
  catch { throw new OpsReadError('Deletion checks require a current active OPS admin session.', 'auth'); }
  if (context.signal.aborted) throw new OpsReadError('OPS authentication changed. Reopen management before deleting.', 'auth');
  let response;
  try {
    response = await context.run(client.rpc(name, args).abortSignal(context.signal), name === 'tenouttaten_management_delete_preview' ? 'native deletion preview' : 'native entity deletion');
  } catch (cause) {
    if (context.signal.aborted || (cause instanceof OpsReadError && cause.code === 'auth')) throw new OpsReadError('OPS authentication changed. Check the current record before another action.', 'auth');
    throw new OpsReadError('Deletion could not be confirmed. Refresh the current records before another action. No automatic retry runs.');
  }
  verifyResponse(response);
  if (context.signal.aborted) throw new OpsReadError('OPS authentication changed. Check the current record before another action.', 'auth');
  return response.data;
}
export async function readNativeDeletionPreview(client: SupabaseClient, kind: NativeEntityKind, id: string, context: DeletionContext): Promise<NativeEntityDeletePreview> {
  deletionTarget(kind, id);
  if (kind === 'cleaner') return readNativeAccountDeletionPreview(client, id, context);
  const data = await deletionRpc(client, 'tenouttaten_management_delete_preview', { p_kind: kind, p_id: id }, context);
  const fail = (): never => { throw new OpsReadError('Deletion dependencies could not be verified. No deletion is enabled. Refresh before another action.'); };
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fail();
  const row = data as Record<string, unknown>;
  if (row.kind !== kind || row.id !== id || typeof row.name !== 'string' || !row.name.trim() || row.name.length > 2000 ||
    !deletionTimestamp(row.updated_at) || typeof row.can_delete !== 'boolean' || !Array.isArray(row.dependencies) || row.dependencies.length > 1024 ||
    !Array.isArray(row.warnings) || row.warnings.length > 100 || !Array.from(row.warnings).every((warning) => typeof warning === 'string' && warning.length > 0 && warning.length <= 2000)) return fail();
  const seen = new Set<string>();
  const dependencies = Array.from(row.dependencies, (entry: unknown) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return fail();
    const value = entry as Record<string, unknown>;
    const identifier = (field: unknown): field is string => typeof field === 'string' && field.length <= 128 && /^[a-z_][a-z0-9_.]*$/i.test(field);
    const columns = (field: unknown): field is string => typeof field === 'string' && field.length <= 1024 && /^[a-z_][a-z0-9_]*(,[a-z_][a-z0-9_]*)*$/i.test(field);
    if (!identifier(value.table) || !columns(value.column) || typeof value.count !== 'number' || !Number.isSafeInteger(value.count) || value.count < 0) return fail();
    const key = `${value.table}:${value.column}`;
    if (seen.has(key)) return fail();
    seen.add(key);
    return { table: value.table, column: value.column, count: value.count };
  });
  if (row.can_delete && dependencies.some((dependency) => dependency.count !== 0)) return fail();
  let scope: NativeDeletionScope[] | undefined;
  if (kind === 'manual_property') {
    const expectedTables = ['public.rs_properties', 'public.properties', 'public.templates', 'public.template_sections', 'public.template_items'];
    if (typeof row.revision !== 'string' || !/^[a-f0-9]{32}$/.test(row.revision) || !Array.isArray(row.scope) || row.scope.length !== expectedTables.length) return fail();
    const tables = new Set<string>(); let total = 0;
    scope = row.scope.map((entry: unknown) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return fail();
      const value = entry as Record<string, unknown>;
      if (typeof value.table !== 'string' || !expectedTables.includes(value.table) || tables.has(value.table) || !Array.isArray(value.ids) ||
        typeof value.count !== 'number' || !Number.isSafeInteger(value.count) || value.count < 0 || value.count !== value.ids.length ||
        !value.ids.every((target) => typeof target === 'string' && OPS_UUID.test(target)) || new Set(value.ids).size !== value.ids.length) return fail();
      tables.add(value.table); total += value.count;
      return { table: value.table, count: value.count, ids: [...value.ids] as string[] };
    });
    const master = scope.find((entry) => entry.table === 'public.rs_properties');
    if (total > 500 || master?.count !== 1 || master.ids[0] !== id || (row.can_delete && scope.some((entry) => entry.table === 'public.properties' && entry.count > 1))) return fail();
  }
  return { kind, id, name: row.name, updated_at: row.updated_at, can_delete: row.can_delete, dependencies, warnings: [...row.warnings] as string[],
    ...(kind === 'manual_property' ? { revision: row.revision as string, scope } : {}) };
}
export async function deleteNativeEntity(client: SupabaseClient, input: NativeEntityDeleteInput, context: NativeManagementContext): Promise<string> {
  deletionTarget(input.kind, input.id);
  if (input.kind === 'cleaner') return deleteNativeAccount(client, input, context);
  if (!deletionTimestamp(input.expectedUpdatedAt) || typeof input.confirmedName !== 'string' || !input.confirmedName.trim() || input.confirmedName.length > 2000) {
    throw new NativeManagementError('Refresh deletion checks and type the exact current name to confirm permanent deletion.');
  }
  if (input.kind === 'manual_property' && (typeof input.expectedRevision !== 'string' || !/^[a-f0-9]{32}$/.test(input.expectedRevision))) {
    throw new NativeManagementError('Refresh the exact manual-property deletion scope before confirming permanent deletion.');
  }
  // Re-read rather than trusting a browser preview; the final RPC also locks and rechecks dependencies/CAS.
  const preview = await readNativeDeletionPreview(client, input.kind, input.id, context);
  if (preview.updated_at !== input.expectedUpdatedAt) throw new NativeManagementError('This record changed after the deletion preview. Refresh the checks before confirming again.', 'conflict');
  if (input.kind === 'manual_property' && preview.revision !== input.expectedRevision) throw new NativeManagementError('The exact deletion scope changed. Refresh the preview and confirm it again.', 'conflict');
  if (input.confirmedName !== preview.name) throw new NativeManagementError('Type the exact current name, including spaces and capitalization, to confirm permanent deletion.');
  if (!preview.can_delete) throw new NativeManagementError(`This ${input.kind === 'manual_property' ? 'manual property' : input.kind} cannot be permanently deleted. Review its protected source and dependencies; retain linked history.`, 'conflict');
  const data = await deletionRpc(client, 'tenouttaten_management_delete', {
    p_kind: input.kind, p_id: input.id, p_expected: input.expectedUpdatedAt, p_confirmation: input.confirmedName,
    ...(input.kind === 'manual_property' ? { p_revision: input.expectedRevision! } : {}),
  }, context);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new OpsReadError('Permanent deletion was not confirmed. Refresh current records before another action. No automatic retry runs.');
  const result = data as Record<string, unknown>;
  if (result.ok !== true || result.deleted !== true || result.kind !== input.kind || result.id !== input.id) throw new OpsReadError('Permanent deletion was not confirmed for the selected record. Refresh current records before another action. No automatic retry runs.');
  if (input.kind === 'manual_property' && (result.revision !== preview.revision || !Array.isArray(result.scope) || result.scope.length !== preview.scope?.length ||
    !result.scope.every((entry: unknown, index: number) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
      const value = entry as Record<string, unknown>, expected = preview.scope![index];
      return value.table === expected.table && value.count === expected.count && JSON.stringify(value.ids) === JSON.stringify(expected.ids);
    }))) throw new OpsReadError('The exact manual-property deletion scope was not confirmed. Refresh current records before another action. No automatic retry runs.');
  context.saved(input.id);
  if (input.kind === 'manual_property') return `Manual property “${preview.name}” permanently deleted from the shared RoyalSTR master directory together with only the linked unused cleaning configuration and checklist definitions listed in the preview. No business history, audit history or stored media was deleted.`;
  return `Cleaning configuration for “${preview.name}” permanently deleted. The RoyalSTR master home was retained. Other records and retained audit history were not deleted.`;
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
export async function readNativeMasterHomes(client: SupabaseClient, context: Pick<NativeManagementContext, 'signal' | 'run' | 'beforeWrite'>): Promise<NativeMasterHome[]> {
  await context.beforeWrite();
  if (context.signal.aborted) throw new OpsReadError('A current active OPS administrator is required to select a RoyalSTR home.', 'auth');
  const homes: NativeMasterHome[] = [];
  let count: number | null = null;
  for (let offset = 0; ; offset += 200) {
    // RoyalSTR is the master directory. Never read contacts, access details or other private Home fields.
    const response = await context.run(client.from('rs_properties').select('id,name,address', { count: 'exact' }).order('id').range(offset, offset + 199).abortSignal(context.signal), 'RoyalSTR master homes');
    verifyResponse(response);
    if (!Number.isSafeInteger(response.count) || response.count === null || response.count < 0 || response.count > 10000 || (count !== null && count !== response.count) || !Array.isArray(response.data)) throw new OpsReadError('The RoyalSTR home directory could not be read completely. Refresh before activating cleaning.');
    count = response.count;
    if (response.data.length !== Math.min(200, Math.max(0, count - offset))) throw new OpsReadError('The RoyalSTR home directory was incomplete. No activation is enabled.');
    for (const row of response.data) {
      if (!row || typeof row.id !== 'string' || !OPS_UUID.test(row.id) || typeof row.name !== 'string' || !row.name.trim() || row.name.length > 2000 || (row.address !== null && (typeof row.address !== 'string' || row.address.length > 10000))) throw new OpsReadError('The RoyalSTR home directory could not be verified.');
      homes.push({ id: row.id, name: row.name, address: row.address });
    }
    if (homes.length >= count) break;
  }
  if (new Set(homes.map((home) => home.id)).size !== homes.length) throw new OpsReadError('The RoyalSTR home directory changed during reading. Refresh.');
  return homes;
}

/** Convenience matches only: never merges, relinks, or declares global uniqueness. */
export function findNativeMasterHomeMatches(homes: NativeMasterHome[], name: string, address: string, excludeId?: string): NativeMasterHome[] {
  const normalized = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();
  const normalizedName = normalized(name), normalizedAddress = normalized(address);
  return homes.filter((home) => home.id !== excludeId &&
    (!!normalizedName && normalized(home.name) === normalizedName || !!normalizedAddress && normalized(home.address || '') === normalizedAddress));
}
function masterHomeInput(input: NativeMasterHomeCreate) {
  uuid(input.masterHomeId);
  if (typeof input.name !== 'string' || !input.name.trim() || input.name.trim().length > 200 || typeof input.address !== 'string' || input.address.length > 1000) {
    throw new NativeManagementError('Enter a master property name up to 200 characters and an optional address up to 1000 characters.');
  }
  return { p_id: input.masterHomeId, p_name: input.name.trim(), p_address: input.address.trim() };
}
type MasterHomeRpc = 'tenouttaten_master_property_details' | 'tenouttaten_create_master_property' | 'tenouttaten_edit_master_property';
async function masterHomeRpc(client: SupabaseClient, name: MasterHomeRpc, args: Record<string, string>, context: DeletionContext): Promise<unknown> {
  await context.beforeWrite();
  if (context.signal.aborted) throw new OpsReadError('OPS authentication changed. Reopen master property management.', 'auth');
  let response;
  try {
    response = await context.run(client.rpc(name, args).abortSignal(context.signal), 'shared RoyalSTR master property management');
  } catch (cause) {
    if (context.signal.aborted || cause instanceof OpsReadError && cause.code === 'auth') throw new OpsReadError('OPS authentication changed. Check the current master before another action.', 'auth');
    throw new OpsReadError('Master property operation could not be confirmed. Refresh the directory and check the same master UUID before another action. No automatic retry runs.');
  }
  if (context.signal.aborted) throw new OpsReadError('OPS authentication changed. Check the current master before another action.', 'auth');
  const code = (response.error as { code?: string } | null)?.code;
  if (code === '23505') throw new NativeManagementError('A master with this normalized name or address already exists. Refresh the directory and explicitly select the existing home; nothing was merged.', 'conflict');
  if (code === '40001' || code === 'P0002' || code === '55000') throw new NativeManagementError('The master changed, already exists, is protected or is no longer available. Refresh its current details before another action.', 'conflict');
  if (code === '22023') throw new NativeManagementError('Check the master name, optional address and current revision before saving.');
  verifyResponse(response);
  return response.data;
}
export async function readNativeMasterHomeDetails(client: SupabaseClient, masterHomeId: string, context: DeletionContext): Promise<NativeMasterHomeDetails> {
  uuid(masterHomeId);
  const data = await masterHomeRpc(client, 'tenouttaten_master_property_details', { p_id: masterHomeId }, context);
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new OpsReadError('Master property details could not be verified. No edit is enabled.');
  const row = data as Record<string, unknown>;
  if (row.id !== masterHomeId || typeof row.name !== 'string' || !row.name.trim() || row.name.length > 2000 ||
    (row.address !== null && (typeof row.address !== 'string' || row.address.length > 10000)) ||
    !deletionTimestamp(row.updated_at) || typeof row.editable !== 'boolean' ||
    (row.reason !== null && (typeof row.reason !== 'string' || !row.reason.trim() || row.reason.length > 2000)) ||
    (!row.editable && !row.reason)) throw new OpsReadError('Master property source and revision could not be verified. No edit is enabled.');
  return { id: masterHomeId, name: row.name, address: row.address as string | null, updatedAt: row.updated_at,
    editable: row.editable, reason: row.reason as string | null };
}
function masterHomeReceipt(data: unknown, id: string, action: 'created' | 'edited', context: NativeManagementContext) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new OpsReadError('The master property save was not confirmed. Refresh the same master UUID before another action. No automatic retry runs.');
  const row = data as Record<string, unknown>;
  if (row.ok !== true || row.id !== id || row[action] !== true) throw new OpsReadError('The selected master property save was not confirmed. Refresh the same master UUID before another action. No automatic retry runs.');
  context.saved(id);
  if (!deletionTimestamp(row.updated_at)) throw new OpsReadError('The master save was acknowledged but its current revision could not be verified. Refresh; do not create a replacement.');
}
export async function createNativeMasterHome(client: SupabaseClient, input: NativeMasterHomeCreate, context: NativeManagementContext): Promise<string> {
  const args = masterHomeInput(input);
  const data = await masterHomeRpc(client, 'tenouttaten_create_master_property', args, context);
  masterHomeReceipt(data, input.masterHomeId, 'created', context);
  return `Manual master property “${args.p_name}” created in the shared RoyalSTR directory (${input.masterHomeId}). Cleaning is not activated. No provider connection or booking was created. Select this same home to activate cleaning when ready.`;
}
export async function editNativeMasterHome(client: SupabaseClient, input: NativeMasterHomeEdit, context: NativeManagementContext): Promise<string> {
  const args = masterHomeInput(input);
  if (!deletionTimestamp(input.expectedUpdatedAt)) throw new NativeManagementError('Refresh the current master revision before editing.');
  const current = await readNativeMasterHomeDetails(client, input.masterHomeId, context);
  if (!current.editable) throw new NativeManagementError(current.reason || 'This master source is protected.', 'conflict');
  if (current.updatedAt !== input.expectedUpdatedAt) throw new NativeManagementError('The master changed after you opened it. Refresh current details before saving.', 'conflict');
  // Final server check locks the source rows and performs a name/address-only CAS.
  const data = await masterHomeRpc(client, 'tenouttaten_edit_master_property', { ...args, p_expected: input.expectedUpdatedAt }, context);
  masterHomeReceipt(data, input.masterHomeId, 'edited', context);
  return `Manual RoyalSTR master “${args.p_name}” updated: name and address only. The same UUID, profile stage, contacts, cover, rooms, cleaning mappings and all other fields were retained. Connected source records are protected; cleaning configuration and booking history were not rewritten.`;
}
export async function createNativeProperty(client: SupabaseClient, input: NativePropertyCreate, context: NativeManagementContext): Promise<string> {
  uuid(input.requestId);
  uuid(input.masterHomeId);
  if (input.existingPropertyId !== undefined) uuid(input.existingPropertyId);
  if (!NATIVE_TIMEZONES.some((zone) => zone.value === input.timezone)) {
    throw new NativeManagementError('Choose an existing RoyalSTR home and a supported cleaning time zone.');
  }
  await context.beforeWrite();
  if (context.signal.aborted) throw new OpsReadError('OPS authentication changed before cleaning activation.', 'auth');
  let response;
  try {
    // The server derives name/address from RoyalSTR, reuses mappings, checks duplicates and links atomically.
    // Never fall back to a freestanding properties INSERT or name/address matching in the browser.
    response = await context.run(client.rpc('tenouttaten_activate_cleaning_home', {
      p_home: input.masterHomeId, p_request_id: input.requestId, p_timezone: input.timezone,
      p_existing_property: input.existingPropertyId ?? null,
    }).abortSignal(context.signal), 'cleaning service activation');
  } catch {
    if (context.signal.aborted) throw new OpsReadError('OPS authentication changed. Check current cleaning configurations before another activation.', 'auth');
    throw new OpsReadError('Cleaning activation could not be confirmed. Refresh and retain the same request ID before another attempt. No automatic retry runs.');
  }
  verifyResponse(response);
  if (context.signal.aborted) throw new OpsReadError('OPS authentication changed. Check current cleaning configurations before another activation.', 'auth');
  const data = response.data as Record<string, unknown> | null;
  if (!data || Array.isArray(data) || data.ok !== true || typeof data.property_id !== 'string' || !OPS_UUID.test(data.property_id) || data.home_id !== input.masterHomeId || typeof data.reused !== 'boolean') throw new OpsReadError('Cleaning activation was not confirmed for the selected RoyalSTR home. Refresh before another action; no automatic retry runs.');
  context.saved(data.property_id);
  return `Cleaning service ${data.reused ? 'already configured; the existing configuration was reused' : 'activated'} for the selected RoyalSTR home. RoyalSTR remains the master property directory. Existing mappings and history were preserved; no duplicate home, booking or payment was created. Review cleaning setup before scheduling work.`;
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
  // Archival is a separate history-preserving alternative, never a substitute for deletion.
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
  if (current.masterHomeId !== null && (patch.name !== current.name || patch.address !== current.address)) throw new NativeManagementError('Name and address belong to the RoyalSTR master profile. Edit them in RoyalSTR; cleaning configuration cannot replace that identity.');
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
    throw new NativeManagementError('Cleaner account operation could not be confirmed. Check current accounts before trying again. No automatic retry runs.', 'storage');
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
  return `Cleaner “${fullName}” added and ready to sign in immediately. No activation or forced password change is required. No invitation email or personal link was sent. Credentials are available only in this form for manual sharing.`;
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
