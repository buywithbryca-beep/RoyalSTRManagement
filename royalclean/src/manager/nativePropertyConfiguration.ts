import type { SupabaseClient } from '@supabase/supabase-js';
import { readOpsManagerIdentity } from './opsAuth';
import { OPS_UUID } from './opsReadTypes';

// Existing configuration contracts were inspected against native OPS RLS/FKs.
// Home recovery uses atomic activation, migration applied by the parent on
// 2026-12-06 (see the master-property handoff). No legacy-link fallback.
export interface PropertyConfigSection {
  id: string; template_id: string; position: number; title: string;
  instructions: string | null; mandatory: boolean; allow_na: boolean;
}
export interface PropertyConfigItem {
  id: string; section_id: string; position: number; kind: 'check' | 'photo';
  label: string; required: boolean; allow_gallery: boolean;
}
export interface PropertyConfigSupply { id: string; property_id: string; name: string; par: number; position: number }
export interface PropertyConfigReference {
  id: string; section_id: string; property_id: string | null; storage_path: string;
  caption: string | null; position: number; media_kind: 'photo' | 'video';
}
export interface PropertyConfigRoom { id: string; property_id: string; floor: string; name: string; sort: number }
export interface PropertyConfigHome { id: string; name: string; address: string | null }
export interface PropertyConfigMapping {
  property_id: string; template_section_id: string; rs_room_id: string; verified_by: string | null; verified_at: string;
}
interface Scope {
  id: string; name: string; address: string | null; default_template_id: string | null; archived_at: string | null;
  updated_at: string; rs_property_id: string | null; timezone: string;
}
export interface NativePropertyConfigState {
  property: Scope; templateEditable: boolean; templateNotice: string;
  sections: PropertyConfigSection[]; items: PropertyConfigItem[]; supplies: PropertyConfigSupply[];
  references: PropertyConfigReference[]; rooms: PropertyConfigRoom[]; mappings: PropertyConfigMapping[]; homes: PropertyConfigHome[];
}
const COLUMNS = {
  sections: 'id,template_id,position,title,instructions,mandatory,allow_na',
  items: 'id,section_id,position,kind,label,required,allow_gallery',
  supplies: 'id,property_id,name,par,position',
  references: 'id,section_id,property_id,storage_path,caption,position,media_kind',
  rooms: 'id,property_id,floor,name,sort',
  mappings: 'property_id,template_section_id,rs_room_id,verified_by,verified_at',
} as const;
const SCOPE_COLUMNS = 'id,name,address,default_template_id,archived_at,updated_at,rs_property_id,timezone';
const HOME_COLUMNS = 'id,name,address'; // Never read canonical contact or other private Home fields.
const CONFLICT = 'This configuration changed or is no longer accessible. Refresh before saving; no automatic retry runs.';
export class PropertyConfigurationError extends Error {}
function demand(ok: unknown, message = CONFLICT): asserts ok { if (!ok) throw new PropertyConfigurationError(message); }
function uuid(value: string) { demand(typeof value === 'string' && OPS_UUID.test(value), 'A valid native property/configuration ID is required.'); return value; }
function checked<T>(response: { data: T; error: { code?: string; message?: string } | null }): T {
  if (response.error?.code === '42501') throw new PropertyConfigurationError('A current active OPS administrator is required. Backend RLS denied this operation.');
  demand(!response.error, 'OPS could not confirm the operation. Refresh current configuration before retrying; backend details are withheld.');
  return response.data;
}
async function admin(client: SupabaseClient) {
  const identity = await readOpsManagerIdentity(client);
  demand(identity.ok, identity.ok ? undefined : identity.error);
}
async function scope(client: SupabaseClient, propertyId: string): Promise<Scope> {
  uuid(propertyId);
  const row = checked(await client.from('properties').select(SCOPE_COLUMNS).eq('id', propertyId).limit(1).maybeSingle());
  demand(row && row.id === propertyId && typeof row.name === 'string' && typeof row.updated_at === 'string' &&
    (row.address === null || typeof row.address === 'string') &&
    typeof row.timezone === 'string' && row.timezone.trim().length > 0 && row.timezone.length <= 100 &&
    (row.default_template_id === null || OPS_UUID.test(row.default_template_id)) &&
    (row.rs_property_id === null || OPS_UUID.test(row.rs_property_id)), 'The native property configuration could not be verified.');
  demand(row.archived_at === null, 'Archived property configuration is not editable. Historical records remain unchanged.');
  return row as Scope;
}
// Count-checked pages fail closed on server caps, unstable pages or excessive data.
async function rows<T>(client: SupabaseClient, table: string, columns: string, filter: (q: any) => any): Promise<T[]> {
  const all: T[] = []; let total: number | null = null;
  for (let offset = 0; ; offset += 200) {
    const response = await filter(client.from(table).select(columns, { count: 'exact' })).order('id').range(offset, offset + 199);
    const data = checked(response) as T[];
    demand(Array.isArray(data) && Number.isSafeInteger(response.count) && response.count >= 0 && response.count <= 2000 && (total === null || total === response.count), 'Native configuration read was incomplete or exceeded its limit.');
    total = response.count;
    demand(data.length === Math.min(200, Math.max(0, total! - offset)), 'Native configuration was truncated. No edit is enabled.');
    all.push(...data);
    demand(new Set(all.map(row => (row as { id: string }).id)).size === all.length, 'Native configuration pages repeated a row. Refresh before editing.');
    if (all.length >= total!) return all;
  }
}
async function templatePermission(client: SupabaseClient, property: Scope) {
  if (!property.default_template_id) return { editable: false, notice: 'No property checklist exists yet. Create a property-only checklist to add rooms.' };
  const template = checked(await client.from('templates').select('id,property_id,kind,archived_at').eq('id', property.default_template_id).limit(1).maybeSingle());
  demand(template, 'The default checklist template could not be verified.');
  const others = await client.from('properties').select('id', { count: 'exact', head: true }).eq('default_template_id', property.default_template_id).neq('id', property.id).limit(1);
  checked(others);
  demand(Number.isSafeInteger(others.count), 'Checklist ownership could not be verified.');
  const editable = template.property_id === property.id && template.kind === 'cleaning' && template.archived_at === null && others.count === 0;
  return { editable, notice: editable ? '' : 'This template is shared, global, archived or not owned by this property. It is read-only here; global team reminders are never edited or removed through a property.' };
}
export async function readNativePropertyConfiguration(client: SupabaseClient, propertyId: string): Promise<NativePropertyConfigState> {
  await admin(client);
  const property = await scope(client, propertyId);
  const permission = await templatePermission(client, property);
  const [sections, supplies, rooms, homes] = await Promise.all([
    property.default_template_id ? rows<PropertyConfigSection>(client, 'template_sections', COLUMNS.sections, q => q.eq('template_id', property.default_template_id)) : [],
    rows<PropertyConfigSupply>(client, 'supply_items', COLUMNS.supplies, q => q.eq('property_id', propertyId)),
    property.rs_property_id ? rows<PropertyConfigRoom>(client, 'rs_rooms', COLUMNS.rooms, q => q.eq('property_id', property.rs_property_id)) : [],
    rows<PropertyConfigHome>(client, 'rs_properties', HOME_COLUMNS, q => q),
  ]);
  demand(homes.every(home => OPS_UUID.test(home.id) && typeof home.name === 'string' && (home.address === null || typeof home.address === 'string')), 'The canonical Home list could not be verified.');
  const items: PropertyConfigItem[] = [], references: PropertyConfigReference[] = [];
  // Small scoped batches avoid an unbounded URL and never query unrelated templates.
  for (let offset = 0; offset < sections.length; offset += 100) {
    const ids = sections.slice(offset, offset + 100).map(s => uuid(s.id));
    const [i, r] = await Promise.all([
      rows<PropertyConfigItem>(client, 'template_items', COLUMNS.items, q => q.in('section_id', ids)),
      rows<PropertyConfigReference>(client, 'reference_photos', COLUMNS.references, q => q.in('section_id', ids).or(`property_id.is.null,property_id.eq.${propertyId}`)),
    ]);
    items.push(...i); references.push(...r);
  }
  // Mapping table has a compound key, not an invented id column.
  const response = await client.from('cleaning_section_rooms').select(COLUMNS.mappings, { count: 'exact' }).eq('property_id', propertyId).order('template_section_id').order('rs_room_id').limit(2000);
  const mappings = checked(response) as PropertyConfigMapping[];
  demand(Array.isArray(mappings) && Number.isSafeInteger(response.count) && response.count === mappings.length && mappings.length < 2000, 'Room mappings could not be read completely.');
  const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;
  return { property, templateEditable: permission.editable, templateNotice: permission.notice,
    sections: sections.sort(byPosition), items: items.sort(byPosition), supplies: supplies.sort(byPosition), references: references.sort(byPosition), rooms, mappings, homes };
}
export type PropertyConfigurationChange =
  | { kind: 'initialize'; id: string }
  | { kind: 'linkHome'; home: PropertyConfigHome; confirmed: boolean }
  | { kind: 'section'; id: string; expected?: PropertyConfigSection; title: string; instructions: string; mandatory: boolean; allow_na: boolean }
  | { kind: 'item'; id: string; sectionId: string; expected?: PropertyConfigItem; label: string; itemKind: 'check' | 'photo'; required: boolean; allow_gallery: boolean }
  | { kind: 'supply'; id: string; expected?: PropertyConfigSupply; name: string; par: number }
  | { kind: 'reference'; expected: PropertyConfigReference; caption: string }
  | { kind: 'upload'; id: string; sectionId: string; file: File; caption: string }
  | { kind: 'map'; sectionId: string; roomId: string; confirmed: boolean }
  | { kind: 'createRoom'; sectionId: string; roomId: string; name: string; floor: string; confirmed: boolean }
  | { kind: 'delete'; table: 'template_sections' | 'template_items' | 'supply_items' | 'reference_photos'; expected: PropertyConfigSection | PropertyConfigItem | PropertyConfigSupply | PropertyConfigReference; confirmedName: string };
function text(value: string, max: number, optional = false) { demand(typeof value === 'string' && value.trim().length <= max && (optional || value.trim()), `Enter ${optional ? 'text' : 'a name or label'} up to ${max} characters.`); return value.trim(); }
function nextPosition(list: { position: number }[]) { return Math.max(0, ...list.map(row => row.position)) + 1; }
function matches(a: object, b: object) { return Object.entries(b).every(([key, value]) => (a as Record<string, unknown>)[key] === value); }
function cas(q: any, expected: object) { for (const [key, value] of Object.entries(expected)) q = value === null ? q.is(key, null) : q.eq(key, value); return q; }
export function nativeReferencePath(propertyId: string, referenceId: string, mime: string) {
  const extension: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
  demand(extension[mime], 'Choose a JPEG, PNG, WebP, MP4, MOV or WebM file. Arbitrary URLs and executable formats are not accepted.');
  return `${uuid(propertyId)}/${uuid(referenceId)}.${extension[mime]}`;
}
/** A single explicit user action. No invocation of this function happens during page load. */
export async function changeNativePropertyConfiguration(client: SupabaseClient, opened: NativePropertyConfigState, change: PropertyConfigurationChange): Promise<string> {
  demand(['initialize', 'linkHome', 'section', 'item', 'supply', 'reference', 'upload', 'map', 'createRoom', 'delete'].includes(change.kind),
    'Unsupported configuration action. Create master Homes in RoyalSTR or promote a completed walkthrough there; TenOuttaTen only selects existing master Homes.');
  const current = await readNativePropertyConfiguration(client, opened.property.id);
  demand(matches(current.property, opened.property));
  const isHome = change.kind === 'linkHome';
  const isSupply = change.kind === 'supply' || (change.kind === 'delete' && change.table === 'supply_items');
  if (!isHome && !isSupply && change.kind !== 'initialize') demand(current.templateEditable, current.templateNotice);
  const write = async <T,>(query: PromiseLike<{ data: T; error: { code?: string; message?: string } | null }> | (() => PromiseLike<{ data: T; error: { code?: string; message?: string } | null }>)) => {
    await admin(client); // Fresh getUser + active admin profile + is_admin before EVERY write.
    const latest = await scope(client, current.property.id);
    demand(matches(latest, current.property));
    if (!isHome && !isSupply && change.kind !== 'initialize') demand((await templatePermission(client, latest)).editable);
    return checked(await (typeof query === 'function' ? query() : query));
  };
  const savedRow = async (query: any, id: string) => {
    const result = await write(query.select('id').maybeSingle()) as { id: string } | null;
    demand(result?.id === id, CONFLICT);
  };
  const section = (id: string) => { const found = current.sections.find(s => s.id === uuid(id)); demand(found, 'Choose a section in this property checklist.'); return found; };
  const future = 'Saved property configuration. Checklist changes apply to future cleans when their native snapshot is first created. Existing job snapshots, original reports and evidence were not rewritten. Supply lists and reference media are current mutable configuration, not historical evidence.';
  if (change.kind === 'linkHome') {
    demand(!current.property.rs_property_id, 'This property already has a master Home link. Refresh; replacing an existing link is not supported here.');
    demand(change.confirmed === true, 'Review the existing master Homes and explicitly confirm the same physical Home before linking.');
    const homeId = uuid(change.home.id);
    const requested = change.home;
    const selected = current.homes.find(home => home.id === homeId);
    demand(selected && matches(selected, requested), 'The selected master Home changed or is no longer visible. Refresh and confirm it again.');
    const findHome = async () => checked(await client.from('rs_properties').select(HOME_COLUMNS).eq('id', homeId).limit(1).maybeSingle()) as PropertyConfigHome | null;
    try {
      const receipt = await write(async () => {
        const selected = await findHome();
        demand(selected && matches(selected, requested), 'The selected master Home changed. Refresh and confirm the physical Home again.');
        // Recovery ONLY: the server must retain this exact historical OPS ID.
        // No direct pointer UPDATE, master creation, name matching or fallback.
        return client.rpc('tenouttaten_activate_cleaning_home', {
          p_home: homeId, p_request_id: current.property.id, p_timezone: current.property.timezone,
          p_existing_property: current.property.id,
        });
      });
      demand(receipt && typeof receipt === 'object' && !Array.isArray(receipt) && receipt.ok === true &&
        receipt.property_id === current.property.id && receipt.home_id === homeId && typeof receipt.reused === 'boolean',
      'The activation receipt did not confirm this exact cleaning configuration and selected master Home.');
      const linked = await scope(client, current.property.id);
      demand(linked.rs_property_id === homeId, 'The native property link could not be read back.');
    } catch {
      throw new PropertyConfigurationError(`The Home link was not confirmed for cleaning configuration ${current.property.id} and master Home ${homeId}. Refresh current configuration to reconcile before another explicit action; retain request ID ${current.property.id}. No automatic retry runs. No master Home creation or fallback linking request was attempted.`);
    }
    return `Existing RoyalSTR master Home retained: ${requested.name} (${homeId}). This historical cleaning configuration was linked through tenouttaten_activate_cleaning_home and its pointer read back. Now map checklist sections to physical rooms below; a Home link alone does not make unmapped sections Analyzer-eligible. Existing mappings, snapshots, reports and evidence were not rewritten.`;
  }
  if (change.kind === 'initialize') {
    demand(!current.property.default_template_id, 'This property already has a checklist. Refresh.'); uuid(change.id);
    const existing = checked(await client.from('templates').select('id,property_id,kind,archived_at').eq('id', change.id).limit(1).maybeSingle());
    if (existing) demand(existing.property_id === current.property.id && existing.kind === 'cleaning' && existing.archived_at === null);
    else await savedRow(client.from('templates').insert({ id: change.id, property_id: current.property.id, kind: 'cleaning', name: `${current.property.name} turnover` }), change.id);
    await savedRow(client.from('properties').update({ default_template_id: change.id }).eq('id', current.property.id).eq('updated_at', current.property.updated_at).is('default_template_id', null).is('archived_at', null), current.property.id);
    return future;
  }
  if (change.kind === 'section') {
    uuid(change.id); const patch = { title: text(change.title, 200), instructions: text(change.instructions, 10000, true) || null, mandatory: change.mandatory === true, allow_na: change.allow_na === true };
    if (change.expected) {
      demand(change.expected.id === change.id && matches(section(change.id), change.expected));
      await savedRow(cas(client.from('template_sections').update(patch).eq('template_id', current.property.default_template_id), change.expected), change.id);
    } else {
      demand(!current.sections.some(s => s.id === change.id), 'This section ID is already present. Refresh; do not duplicate it.');
      await savedRow(client.from('template_sections').insert({ id: change.id, template_id: current.property.default_template_id, position: nextPosition(current.sections), ...patch }), change.id);
    }
  } else if (change.kind === 'item') {
    section(change.sectionId); uuid(change.id); demand(['check', 'photo'].includes(change.itemKind), 'Choose a checklist task or photo.');
    const patch = { label: text(change.label, 1000), kind: change.itemKind, required: change.required === true, allow_gallery: change.itemKind === 'photo' && change.allow_gallery === true };
    if (change.expected) {
      const found = current.items.find(i => i.id === change.id && i.section_id === change.sectionId);
      demand(found && change.expected.id === change.id && matches(found, change.expected));
      await savedRow(cas(client.from('template_items').update(patch).eq('section_id', change.sectionId), change.expected), change.id);
    } else await savedRow(client.from('template_items').insert({ id: change.id, section_id: change.sectionId, position: nextPosition(current.items.filter(i => i.section_id === change.sectionId)), ...patch }), change.id);
  } else if (change.kind === 'supply') {
    uuid(change.id); demand(Number.isSafeInteger(change.par) && change.par >= 0 && change.par <= 2147483647, 'Supply minimum must be a whole number, zero or greater.');
    const patch = { name: text(change.name, 200), par: change.par };
    if (change.expected) {
      const found = current.supplies.find(s => s.id === change.id); demand(found && change.expected.id === change.id && matches(found, change.expected));
      await savedRow(cas(client.from('supply_items').update(patch).eq('property_id', current.property.id), change.expected), change.id);
    } else await savedRow(client.from('supply_items').insert({ id: change.id, property_id: current.property.id, position: nextPosition(current.supplies), ...patch }), change.id);
  } else if (change.kind === 'reference') {
    const found = current.references.find(r => r.id === change.expected.id); demand(found && found.property_id === current.property.id && matches(found, change.expected)); section(found.section_id);
    await savedRow(cas(client.from('reference_photos').update({ caption: text(change.caption, 1000, true) || null }).eq('property_id', current.property.id), change.expected), found.id);
  } else if (change.kind === 'upload') {
    section(change.sectionId); uuid(change.id);
    const caption = text(change.caption, 1000, true) || null;
    const path = nativeReferencePath(current.property.id, change.id, change.file.type);
    demand(change.file.size > 0 && change.file.size <= (change.file.type.startsWith('video/') ? 50 : 10) * 1024 * 1024, 'Choose a non-empty photo up to 10 MB or a video up to 50 MB.');
    const known = checked(await client.from('reference_photos').select('id').eq('id', change.id).limit(1).maybeSingle());
    demand(!known, 'This upload request is already recorded. Refresh; do not upload a duplicate.');
    await write(() => client.storage.from('reference-photos').upload(path, change.file, { contentType: change.file.type, upsert: false }));
    // No automatic cleanup/delete after a partial or uncertain upload; retain the
    // request ID and refresh. Never delete an existing shared object to retry.
    try {
      await savedRow(client.from('reference_photos').insert({ id: change.id, section_id: change.sectionId, property_id: current.property.id, storage_path: path, caption, position: nextPosition(current.references.filter(r => r.section_id === change.sectionId)), media_kind: change.file.type.startsWith('video/') ? 'video' : 'photo' }), change.id);
    } catch { throw new PropertyConfigurationError(`The private file may have uploaded, but its reference row was not confirmed. Retain request ID ${change.id}; refresh before retrying. No existing file was overwritten or deleted.`); }
  } else if (change.kind === 'map' || change.kind === 'createRoom') {
    section(change.sectionId); uuid(change.roomId);
    demand(change.confirmed === true, 'An administrator must explicitly confirm the physical room mapping. No name-based matching is performed.');
    demand(current.property.rs_property_id, 'Analyzer needs a linked Home (HOME_LINK_MISSING), not an Other room. Use master Home link recovery above to select the correct existing RoyalSTR Home, then map physical rooms. New master Homes must be created in RoyalSTR or promoted from a completed walkthrough there. No competing Home or room record was created.');
    if (change.kind === 'createRoom') {
      demand(!current.rooms.some(r => r.id === change.roomId), 'This canonical room ID already exists. Refresh and select that room instead.');
      const name = text(change.name, 60), floor = text(change.floor, 40);
      const id = await write(client.rpc('rs_save_room', { p_id: change.roomId, p_property: current.property.rs_property_id, p_floor: floor, p_name: name, p_sort: Math.max(0, ...current.rooms.map(r => r.sort)) + 1 }));
      demand(id === change.roomId, 'Canonical room creation could not be confirmed. Refresh before trying again.');
    } else demand(current.rooms.some(r => r.id === change.roomId && r.property_id === current.property.rs_property_id), 'Choose an existing room of this linked RoyalSTR Home.');
    try { await write(client.rpc('rs_map_section_room', { p_property: current.property.id, p_section: change.sectionId, p_room: change.roomId, p_on: true })); }
    catch { throw new PropertyConfigurationError('The canonical room may exist, but mapping was not confirmed. Refresh and verify the Home link and recorded room mapping before retrying. Analyzer requires a linked Home; an unmapped section is Other only after the Home link is valid.'); }
    return 'Explicit administrator-confirmed room mapping saved through native RoyalSTR RPCs. No job snapshot or physical attendance verification was changed.';
  } else if (change.kind === 'delete') {
    const collection = change.table === 'template_sections' ? current.sections : change.table === 'template_items' ? current.items : change.table === 'supply_items' ? current.supplies : current.references;
    const found = collection.find(row => row.id === change.expected.id); demand(found && matches(found, change.expected));
    const record = found as unknown as Record<string, unknown>;
    const name = String(record.title ?? record.label ?? record.name ?? record.caption ?? 'Reference');
    demand(change.confirmedName === name, 'Type the exact current configuration name to confirm removal.');
    if (change.table === 'reference_photos') demand(record.property_id === current.property.id, 'Shared/global references cannot be removed through this property.');
    if (change.table === 'template_items' || change.table === 'reference_photos') section(String(record.section_id));
    if (change.table === 'template_sections' || change.table === 'supply_items') {
      const table = change.table === 'template_sections' ? 'job_sections' : 'supply_counts';
      const column = change.table === 'template_sections' ? 'source_section_id' : 'supply_item_id';
      const usage = await client.from(table).select('id', { count: 'exact', head: true }).eq(column, found.id).limit(1);
      checked(usage); demand(usage.count === 0, 'This configuration is linked to historical job records. Native deletion would detach those links (ON DELETE SET NULL), so removal is refused here. Edit future configuration instead; original history remains.');
      if (change.table === 'template_sections') demand(!current.references.some(r => r.section_id === found.id), 'Remove this section’s current reference rows explicitly before removing the section. Stored files are retained.');
    }
    await savedRow(cas(client.from(change.table).delete(), change.expected), found.id);
    return 'Only the confirmed configuration row was removed (a section also removes its child template items and mappings through native foreign keys). Stored files, canonical rooms, original job snapshots, reports and evidence were not deleted. Historical links were checked before removal; the native API has no atomic usage-check/delete transaction.';
  }
  return future;
}
