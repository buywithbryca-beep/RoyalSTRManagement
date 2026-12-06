import type { SupabaseClient } from '@supabase/supabase-js';
import { PROTECTED_SERVICE_CLEANER } from './nativeManagement';
import { NativeManagementError } from './nativeManagementErrors';
import type { NativeCleanerEdit, NativeCleanerState, NativeEntityDeleteInput, NativeEntityDeletePreview, NativeManagementContext } from './nativeManagement';
import { OPS_UUID, OpsReadError } from './opsReadTypes';

const PROFILE_COLUMNS = 'id,full_name,email,phone,role,is_test,active,updated_at,pay_type,hourly_rate,minimum_hours';
type AccountContext = Pick<NativeManagementContext, 'signal' | 'run' | 'beforeWrite'>;
interface AccountRow {
  id: string; full_name: string; email: string | null; phone: string | null;
  role: 'cleaner' | 'admin'; is_test: boolean; active: boolean; updated_at: string;
  pay_type: string | null; hourly_rate: number | null; minimum_hours: number | null;
}
function target(id: unknown): asserts id is string {
  if (typeof id !== 'string' || !OPS_UUID.test(id)) throw new NativeManagementError('Choose a valid existing account UUID.');
  if (id.toLowerCase() === PROTECTED_SERVICE_CLEANER) throw new NativeManagementError('The hidden internal service cleaner is protected from account management.');
}
const timestamp = (value: unknown): value is string => typeof value === 'string' && value.length <= 64 && /^\d{4}-\d\d-\d\dT/.test(value) && Number.isFinite(Date.parse(value));
async function fresh(context: AccountContext) {
  try { await context.beforeWrite(); }
  catch { throw new OpsReadError('Shared account management requires a current active OPS admin session.', 'auth'); }
  if (context.signal.aborted) throw new OpsReadError('OPS authentication changed. Reopen account management.', 'auth');
}
function authError(error: unknown) {
  const value = error as { code?: unknown; status?: unknown; context?: { status?: unknown } } | null;
  return value?.code === '42501' || [401, 403].includes(Number(value?.status)) || [401, 403].includes(Number(value?.context?.status));
}
const safeErrors = new Set([
  'Person not found.', 'Please enter a name.', 'Please enter a valid email.', 'Someone else already uses that email.',
  'Could not change the sign in email.', 'Could not save these details.', 'RoyalSTR needs at least one active admin.',
  'You cannot remove your own admin role.', 'You cannot mark your own account as a test account.',
]);
async function accountAction(client: SupabaseClient, body: Record<string, unknown>, context: AccountContext): Promise<Record<string, unknown>> {
  await fresh(context);
  let response;
  try {
    // Keep the existing SDK's authenticated session; no replacement JWT, client, proxy or provider.
    response = await context.run(client.functions.invoke('manage-user', { body, signal: context.signal }), 'shared account management');
  } catch (cause) {
    if (context.signal.aborted || authError(cause) || cause instanceof OpsReadError && cause.code === 'auth') throw new OpsReadError('OPS authentication changed during account management.', 'auth');
    throw new NativeManagementError('Account operation could not be confirmed. Verify the same account UUID before another action. No automatic retry runs.', 'storage');
  }
  if (context.signal.aborted || authError(response.error)) throw new OpsReadError('Shared account management requires a current active OPS admin session.', 'auth');
  const data = response.data;
  if (response.error || !data || typeof data !== 'object' || Array.isArray(data) || data.error) {
    let message: unknown = data?.error;
    const http = response.error as { context?: { clone?: () => { json(): Promise<unknown> } } } | null;
    if (!message && http?.context?.clone) {
      try { message = ((await http.context.clone().json()) as { error?: unknown })?.error; } catch { /* Never expose a raw backend/HTTP error. */ }
    }
    if (typeof message === 'string' && safeErrors.has(message)) throw new NativeManagementError(message);
    throw new NativeManagementError('Shared account operation could not be confirmed. Refresh current account details before another action. No automatic retry runs.', 'storage');
  }
  return data as Record<string, unknown>;
}
async function accountRow(client: SupabaseClient, id: string, context: AccountContext): Promise<AccountRow> {
  target(id); await fresh(context);
  const response = await context.run(client.from('profiles').select(PROFILE_COLUMNS).eq('id', id).limit(1).abortSignal(context.signal).maybeSingle(), 'current shared account profile');
  if (context.signal.aborted || authError(response.error)) throw new OpsReadError('Account details require a current active OPS admin session.', 'auth');
  if (response.error) throw new OpsReadError('Current shared account details could not be verified.');
  const row = response.data as Record<string, unknown> | null;
  if (!row) throw new NativeManagementError('This account is no longer available. Refresh the same UUID before another action.', 'conflict');
  if (row.id !== id || typeof row.full_name !== 'string' || !row.full_name.trim() || row.full_name.length > 2000 ||
    (row.email !== null && typeof row.email !== 'string') || (row.phone !== null && typeof row.phone !== 'string') ||
    !['admin', 'cleaner'].includes(String(row.role)) || typeof row.is_test !== 'boolean' || typeof row.active !== 'boolean' || !timestamp(row.updated_at) ||
    (row.pay_type !== null && typeof row.pay_type !== 'string') ||
    [row.hourly_rate, row.minimum_hours].some((field) => field !== null && (typeof field !== 'number' || !Number.isFinite(field)))) throw new OpsReadError('Shared account identity and preserved profile fields could not be verified. No account operation is enabled.');
  return row as unknown as AccountRow;
}
function cleaner(row: AccountRow) {
  if (row.role !== 'cleaner' || row.is_test) throw new NativeManagementError('Select a normal cleaner account. Admin and internal test profiles are not details-edit targets.');
}
function changedFields(input: NativeCleanerEdit, current: AccountRow) {
  if (!input.changes || typeof input.changes !== 'object' || Array.isArray(input.changes) ||
    Object.keys(input.changes).some((key) => !['full_name', 'email', 'phone'].includes(key))) throw new NativeManagementError('Only explicitly changed name, email and phone fields may be saved here.');
  const patch: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(input.changes)) {
    if (value === undefined) continue;
    if (key === 'full_name') {
      if (typeof value !== 'string' || !value.trim() || value.trim().length > 200) throw new NativeManagementError('Enter a full name up to 200 characters.');
      if (value.trim() !== current.full_name) patch.full_name = value.trim();
    } else if (key === 'email') {
      if (typeof value !== 'string' || value.trim().length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) throw new NativeManagementError('Enter a valid sign-in email address.');
      if (value.trim().toLowerCase() !== current.email) patch.email = value.trim().toLowerCase();
    } else {
      if (value !== null && (typeof value !== 'string' || value.length > 100)) throw new NativeManagementError('Enter a phone number up to 100 characters or clear it explicitly.');
      const phone = typeof value === 'string' ? value.trim() || null : null;
      if (phone !== current.phone) patch.phone = phone;
    }
  }
  return patch;
}
/** manage-user v18 update: the same Auth UUID + profiles row; never edits role/test/pay or sends messages. */
export async function editNativeCleaner(client: SupabaseClient, input: NativeCleanerEdit, context: NativeManagementContext): Promise<string> {
  target(input.cleanerId);
  if (!timestamp(input.expectedUpdatedAt)) throw new NativeManagementError('Refresh the current cleaner details before saving.');
  const current = await accountRow(client, input.cleanerId, context); cleaner(current);
  if (current.updated_at !== input.expectedUpdatedAt) throw new NativeManagementError('This account changed after opening its details. Refresh before saving.', 'conflict');
  const patch = changedFields(input, current);
  if (!Object.keys(patch).length) return `Cleaner “${current.full_name}” details are unchanged. No account operation ran.`;
  const latest = await accountRow(client, current.id, context); cleaner(latest);
  if (Object.keys(current).some((key) => current[key as keyof AccountRow] !== latest[key as keyof AccountRow])) throw new NativeManagementError('This account changed before saving. Refresh its current details; no edit ran.', 'conflict');
  // v18 has no CAS parameter: do not claim the final read + function call is atomic.
  const receipt = await accountAction(client, { action: 'update', id: current.id, ...patch }, context);
  if (receipt.ok !== true) throw new NativeManagementError('The account details save was not confirmed. Verify the same UUID before another action.', 'storage');
  context.saved(current.id);
  const verified = await accountRow(client, current.id, context);
  const expected = { ...current, ...patch };
  if (Object.keys(expected).filter((key) => key !== 'updated_at').some((key) => verified[key as keyof AccountRow] !== expected[key as keyof AccountRow])) throw new NativeManagementError('The function acknowledged the save, but the same account’s current details or preserved fields differ. Refresh and review; do not retry automatically.', 'storage');
  return `Cleaner “${verified.full_name}” updated through shared account management. The same profile UUID and changed details were read back; role, test flag, access and pay fields were retained. ${patch.email !== undefined ? 'The existing function updates the actual Auth sign-in email before saving the profile; Auth is not independently read by this client. ' : ''}No invitation, reset, personal link or message was sent.`;
}

// Exact rs_person_preview fields observed live with manage-user v18 (0095/0096).
const ACCOUNT_COUNTS = ['test_cleans', 'test_photos', 'test_issues', 'test_checks', 'test_supply_runs', 'test_assessments', 'test_inspections', 'unassign', 'links', 'named_elsewhere'] as const;
const count = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
async function fingerprint(value: unknown): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
/** The live preview has no UUID or revision. Bind it to bounded same-UUID profile reads before/after. */
export async function readNativeAccountDeletionPreview(client: SupabaseClient, id: string, context: AccountContext): Promise<NativeEntityDeletePreview> {
  target(id);
  const before = await accountRow(client, id, context);
  if (before.role !== 'cleaner') throw new NativeManagementError('Only cleaner accounts can be selected in cleaner deletion controls.');
  const data = await accountAction(client, { action: 'preview_delete', id }, context);
  const after = await accountRow(client, id, context);
  if (Object.keys(before).some((key) => before[key as keyof AccountRow] !== after[key as keyof AccountRow])) throw new NativeManagementError('The selected account changed while checking deletion. Refresh its current details.', 'conflict');
  const fail = (): never => { throw new OpsReadError('Shared account deletion counts and blockers could not be verified. No deletion is enabled.'); };
  if (typeof data.name !== 'string' || !data.name.trim() || data.name.length > 2000 || data.name !== before.full_name || data.email !== before.email ||
    data.role !== before.role || data.active !== before.active || typeof data.is_test !== 'boolean' || (before.is_test && data.is_test !== true) ||
    !Array.isArray(data.blockers) || data.blockers.length > 100 || !data.blockers.every((entry) => typeof entry === 'string' && !!entry.trim() && entry.length <= 4000) ||
    Object.keys(data).some((key) => !['name', 'email', 'role', 'is_test', 'active', 'blockers', ...ACCOUNT_COUNTS].includes(key))) return fail();
  const counts: Record<string, number> = {};
  for (const key of ACCOUNT_COUNTS) { if (!count(data[key])) return fail(); counts[key] = data[key] as number; }
  const blockers = [...data.blockers] as string[];
  // Local fingerprint compares all *reported* scope and same-account fields; not an invented server CAS/ID list.
  const revision = await fingerprint({ id, profile: before, name: data.name, email: data.email, role: data.role, active: data.active, is_test: data.is_test, counts, blockers });
  return { kind: 'cleaner', id, name: data.name, updated_at: before.updated_at, can_delete: blockers.length === 0,
    dependencies: [], warnings: [
      'Real work, QC, pay and protected internal-link accounts block deletion. Deactivate instead to retain history.',
      'Previewed test/practice cleans and their related records/files may be removed. Real retained records have optional person references cleared, not their history erased.',
      'The preview reports counts, not individual row IDs or a storage-file total. It is refreshed before deletion; the server checks rules again, but this function has no atomic preview revision guard.',
    ], account: { email: before.email, blockers, counts, requiresUnassign: counts.unassign > 0, revision } };
}
export interface NativeAccountDeleteReceipt { ok: true; files: number; files_left: number; sign_in_removed: boolean }
/** A committed database operation may still leave storage or Auth work. The facade must return ok:false. */
export class NativeAccountDeletePartialError extends NativeManagementError {
  constructor(public readonly accountId: string, public readonly receipt: NativeAccountDeleteReceipt) {
    super(`Shared account deletion is PARTIAL for UUID ${accountId}: files=${receipt.files}; files_left=${receipt.files_left}; sign_in_removed=${receipt.sign_in_removed}. Database deletion steps ran, but ${receipt.files_left > 0 ? 'storage files remain' : 'storage cleanup was reported complete'}${!receipt.sign_in_removed ? '; the sign-in identity was NOT removed' : '; sign-in removal was reported complete'}. Keep this receipt for an administrator to reconcile storage/Auth manually. Do not retry deletion.`, 'storage');
  }
}
export async function deleteNativeAccount(client: SupabaseClient, input: NativeEntityDeleteInput, context: NativeManagementContext): Promise<string> {
  target(input.id);
  if (input.kind !== 'cleaner' || !timestamp(input.expectedUpdatedAt) || typeof input.expectedRevision !== 'string' || !/^[a-f0-9]{64}$/.test(input.expectedRevision) ||
    typeof input.confirmedName !== 'string' || !input.confirmedName.trim() || input.confirmedName.length > 2000 ||
    (input.confirmUnassign !== undefined && typeof input.confirmUnassign !== 'boolean')) throw new NativeManagementError('Refresh the shared account preview and type its exact current name or email before deleting.');
  const preview = await readNativeAccountDeletionPreview(client, input.id, context);
  if (preview.updated_at !== input.expectedUpdatedAt || preview.account!.revision !== input.expectedRevision) throw new NativeManagementError('The selected account or reported deletion scope changed. Refresh the preview and confirm it again; no delete ran.', 'conflict');
  if (input.confirmedName !== preview.name && (!preview.account!.email || input.confirmedName !== preview.account!.email)) throw new NativeManagementError('Type the selected account’s exact current name or email, including capitalization and spaces.');
  if (!preview.can_delete) throw new NativeManagementError(`Deletion blocked: ${preview.account!.blockers.join(' ')} Deactivate the account instead; no deletion ran.`, 'conflict');
  if (preview.account!.requiresUnassign && input.confirmUnassign !== true) throw new NativeManagementError('Explicitly confirm unassigning the previewed real, unworked cleans before deleting. Nothing was unassigned.');
  const receipt = await accountAction(client, { action: 'delete', id: input.id, ...(input.confirmUnassign === true ? { confirm_unassign: true } : {}) }, context);
  if (receipt.ok !== true) throw new NativeManagementError('Account deletion was not confirmed. Preserve the selected UUID for administrator follow-up. Do not retry deletion.', 'storage');
  // The v18 success envelope confirms DB steps even if Auth/storage cleanup is incomplete.
  context.saved(input.id);
  if (!count(receipt.files) || !count(receipt.files_left) || receipt.files_left > receipt.files || typeof receipt.sign_in_removed !== 'boolean') throw new NativeManagementError(`Account deletion steps were acknowledged for UUID ${input.id}, but files/files_left/sign_in_removed could not be verified. Administrator follow-up is required. Do not retry deletion.`, 'storage');
  const verified: NativeAccountDeleteReceipt = { ok: true, files: receipt.files, files_left: receipt.files_left, sign_in_removed: receipt.sign_in_removed };
  if (verified.files_left !== 0 || !verified.sign_in_removed) throw new NativeAccountDeletePartialError(input.id, verified);
  return `Cleaner “${preview.name}” permanently deleted through shared account management. The function reported files=${verified.files}; files_left=0; sign_in_removed=true. Previewed test/practice data was removed; ${preview.account!.counts.unassign} explicitly confirmed unworked real cleans were unassigned. Retained real history and audit records were not erased. Storage and Auth completion are function receipts, not independent client inspection.`;
}

/** Separate deletion selector: test cleaners are permitted, never administrators or the protected service UUID. */
export async function readNativeCleanerDeletionTargets(client: SupabaseClient, context: AccountContext): Promise<NativeCleanerState[]> {
  const rows: NativeCleanerState[] = [];
  let total: number | null = null;
  for (let offset = 0; ; offset += 200) {
    await fresh(context);
    const response = await context.run(client.from('profiles').select('id,full_name,email,phone,role,is_test,active,updated_at', { count: 'exact' }).eq('role', 'cleaner').order('id').range(offset, offset + 199).abortSignal(context.signal), 'shared cleaner deletion targets');
    if (context.signal.aborted || authError(response.error)) throw new OpsReadError('Cleaner deletion selection requires a current active OPS admin session.', 'auth');
    if (response.error || !count(response.count) || response.count > 10000 || (total !== null && response.count !== total) || !Array.isArray(response.data) || response.data.length !== Math.min(200, Math.max(0, response.count - offset))) throw new OpsReadError('Cleaner deletion targets could not be read completely. Refresh before selecting an account.');
    total = response.count;
    for (const entry of response.data) {
      const row = entry as Record<string, unknown>;
      if (!row || typeof row.id !== 'string' || !OPS_UUID.test(row.id) || row.role !== 'cleaner' || typeof row.full_name !== 'string' || !row.full_name.trim() ||
        (row.email !== null && typeof row.email !== 'string') || (row.phone !== null && typeof row.phone !== 'string') ||
        typeof row.is_test !== 'boolean' || typeof row.active !== 'boolean' || !timestamp(row.updated_at)) throw new OpsReadError('Cleaner deletion target identity could not be verified.');
      rows.push({ id: row.id, name: row.full_name, email: row.email as string | null, phone: row.phone as string | null, active: row.active, updatedAt: row.updated_at, role: 'cleaner', isTest: row.is_test });
    }
    if (rows.length >= total) break;
  }
  if (new Set(rows.map((row) => row.id)).size !== rows.length) throw new OpsReadError('Cleaner deletion pagination changed. Refresh the account selector.');
  return rows.filter((row) => row.id.toLowerCase() !== PROTECTED_SERVICE_CLEANER);
}
