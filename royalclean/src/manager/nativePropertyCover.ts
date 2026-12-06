import type { SupabaseClient } from '@supabase/supabase-js';
import { readOpsManagerIdentity } from './opsAuth';
import { OPS_UUID } from './opsReadTypes';

export interface NativePropertyCoverState {
  id: string;
  name: string;
  updatedAt: string;
  photoPath: string | null;
}

/** Only application-owned, sanitized messages may be shown to the administrator. */
export class PropertyCoverError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PropertyCoverError';
  }
}

const COLUMNS = 'id,name,archived_at,updated_at,photo_path';
const CONFLICT = 'This property changed, was archived, or is no longer accessible. Refresh and review its current photograph before another explicit save.';
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
const MAX_BYTES = 10 * 1024 * 1024;

function demand(ok: unknown, message: string): asserts ok {
  if (!ok) throw new PropertyCoverError(message);
}
function uuid(value: unknown): string {
  demand(typeof value === 'string' && OPS_UUID.test(value), 'A valid native property UUID and retained upload request UUID are required.');
  return value;
}
function validState(value: NativePropertyCoverState) {
  demand(value && typeof value === 'object', CONFLICT);
  uuid(value.id);
  demand(typeof value.name === 'string' && typeof value.updatedAt === 'string' && value.updatedAt.length > 0 &&
    Number.isFinite(Date.parse(value.updatedAt)) && (value.photoPath === null || typeof value.photoPath === 'string'), CONFLICT);
}
function same(a: NativePropertyCoverState, b: NativePropertyCoverState) {
  return a.id === b.id && a.name === b.name && a.updatedAt === b.updatedAt && a.photoPath === b.photoPath;
}
function checked<T>(response: { data: T; error: unknown }): T {
  demand(response && !response.error, 'OPS could not confirm this operation. Check current administrator access and refresh; backend details are withheld.');
  return response.data;
}
async function admin(client: SupabaseClient) {
  const identity = await readOpsManagerIdentity(client);
  demand(identity.ok, 'A freshly verified, active OPS administrator is required. Sign in again or complete any required password change in OPS.');
}
async function current(client: SupabaseClient, propertyId: string): Promise<NativePropertyCoverState> {
  const row = checked(await client.from('properties').select(COLUMNS).eq('id', propertyId).is('archived_at', null).limit(1).maybeSingle());
  demand(row && row.id === propertyId && row.archived_at === null, CONFLICT);
  const state = { id: row.id, name: row.name, updatedAt: row.updated_at, photoPath: row.photo_path };
  validState(state);
  return state;
}

/** Read-only: exact native OPS property, no master Home lookup or template lock. */
export async function readNativePropertyCover(client: SupabaseClient, propertyId: string): Promise<NativePropertyCoverState> {
  try {
    uuid(propertyId);
    await admin(client);
    return await current(client, propertyId);
  } catch (error) {
    if (error instanceof PropertyCoverError) throw error;
    throw new PropertyCoverError('OPS could not read the current property photograph. Check your connection and current administrator access, then refresh; backend details are withheld.');
  }
}

async function inspectFile(file: File): Promise<keyof typeof EXTENSIONS> {
  demand(typeof File !== 'undefined' && file instanceof File, 'Choose a local JPEG, PNG or WebP file; URLs are not accepted.');
  demand(Object.hasOwn(EXTENSIONS, file.type), 'Choose a JPEG, PNG or WebP photograph. Other MIME types and arbitrary URLs are not accepted.');
  demand(Number.isSafeInteger(file.size) && file.size > 0 && file.size <= MAX_BYTES, 'Choose a non-empty photograph up to 10 MB.');
  // Inspect only the bounded header, not the complete (potentially 10 MB) file.
  // This verifies the declared format signature, not a full image decode or malware scan.
  let bytes: Uint8Array;
  try { bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer()); }
  catch { throw new PropertyCoverError('The selected file could not be inspected. Choose the local photograph again before saving.'); }
  const has = (offset: number, values: readonly number[]) => values.every((value, index) => bytes[offset + index] === value);
  const jpeg = has(0, [0xff, 0xd8, 0xff]);
  const png = has(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const webp = has(0, [0x52, 0x49, 0x46, 0x46]) && has(8, [0x57, 0x45, 0x42, 0x50]) &&
    (has(12, [0x56, 0x50, 0x38, 0x20]) || has(12, [0x56, 0x50, 0x38, 0x4c]) || has(12, [0x56, 0x50, 0x38, 0x58]));
  demand((file.type === 'image/jpeg' && jpeg) || (file.type === 'image/png' && png) || (file.type === 'image/webp' && webp),
    'The photograph bytes do not match its JPEG, PNG or WebP MIME type. Export a valid photograph and select it again.');
  return file.type as keyof typeof EXTENSIONS;
}

/**
 * One explicit save, using the caller-retained request UUID. Storage and Postgres
 * are not atomic: never retry automatically, upsert, or delete either stored file.
 * Only properties.photo_path is patched; native/master identities stay untouched.
 */
export async function saveNativePropertyCover(
  client: SupabaseClient,
  openedState: NativePropertyCoverState,
  requestId: string,
  file: File,
): Promise<string> {
  // Snapshot caller input before any await so UI changes cannot redirect a save.
  const request = uuid(requestId);
  let uploadAttempted = false;
  let uploadConfirmed = false;
  let updateAttempted = false;
  try {
    validState(openedState);
    const opened: NativePropertyCoverState = { id: openedState.id, name: openedState.name, updatedAt: openedState.updatedAt, photoPath: openedState.photoPath };
    const mime = await inspectFile(file);
    const path = `${opened.id}/${request}.${EXTENSIONS[mime]}`;
    demand(path !== opened.photoPath, 'This upload request is already the current property photograph. Refresh to reconcile it; do not upload it again.');

    await admin(client);
    demand(same(await current(client, opened.id), opened), CONFLICT);
    uploadAttempted = true;
    const uploaded = checked(await client.storage.from('reference-photos').upload(path, file, { contentType: mime, upsert: false }));
    demand(uploaded && uploaded.path === path, 'The private upload receipt did not confirm the exact requested object.');
    uploadConfirmed = true;

    // Reauthorize and re-read AFTER upload; revoked access or a concurrent edit
    // must leave this action's property pointer unchanged, retaining the new file.
    await admin(client);
    demand(same(await current(client, opened.id), opened), CONFLICT);
    let query = client.from('properties').update({ photo_path: path })
      .eq('id', opened.id).eq('updated_at', opened.updatedAt).is('archived_at', null);
    query = opened.photoPath === null ? query.is('photo_path', null) : query.eq('photo_path', opened.photoPath);
    updateAttempted = true;
    const receipt = checked(await query.select('id').maybeSingle());
    demand(receipt && receipt.id === opened.id, CONFLICT);

    // An update receipt alone is not a success claim. Read the same live property
    // back with fresh authorization and verify the exact private object pointer.
    const saved = await readNativePropertyCover(client, opened.id);
    demand(saved.id === opened.id && saved.photoPath === path, 'The saved property photograph could not be read back.');
    return 'Property photograph saved and read back from OPS. Previous stored photographs were retained. Master Home identity, jobs, room references and historical files were not changed.';
  } catch (error) {
    if (!uploadAttempted) {
      if (error instanceof PropertyCoverError) throw error;
      throw new PropertyCoverError(`The property photograph could not be prepared or verified. No upload or property update was attempted. Retain request ID ${request}; check your connection and refresh before another explicit save. Backend details are withheld.`);
    }
    const outcome = !uploadConfirmed
      ? 'The private cover upload was not confirmed. A file may exist, but this action did not send a property update.'
      : !updateAttempted
        ? 'The private cover file uploaded, but current administrator access or property state could not be confirmed. This action did not send a property update.'
        : 'The private cover file uploaded, but the property photograph save was not confirmed. The database update may have completed.';
    throw new PropertyCoverError(`${outcome} Storage and database changes are not atomic. Retain request ID ${request}; refresh and reconcile the current property photograph before another explicit action. No automatic retry runs. No existing stored file was overwritten or deleted, and no uploaded file was automatically deleted. Backend details are withheld.`);
  }
}
