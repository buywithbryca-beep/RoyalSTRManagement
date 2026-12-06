import { useEffect, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PlusIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { changeNativePropertyConfiguration, readNativePropertyConfiguration } from './nativePropertyConfiguration.ts';
import type { NativePropertyConfigState, PropertyConfigurationChange, PropertyConfigItem, PropertyConfigReference, PropertyConfigSection, PropertyConfigSupply } from './nativePropertyConfiguration';
import { readNativePropertyCover, saveNativePropertyCover } from './nativePropertyCover';
import type { NativePropertyCoverState } from './nativePropertyCover';
import './nativePropertyConfiguration.css';

export interface NativePropertyConfigurationProps {
  /** Real SDK client, mounted ONLY after active-admin authorization. Never an invitation/capability client. */
  client: SupabaseClient;
  propertyId: string;
  onSaved: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}
type ConfigurationRow = PropertyConfigSection | PropertyConfigItem | PropertyConfigSupply | PropertyConfigReference;
type Editor = {
  mode: 'home' | 'initialize' | 'section' | 'item' | 'supply' | 'reference' | 'upload' | 'map' | 'delete' | 'cover';
  id: string; sectionId: string; name: string; instructions: string; required: boolean; allow: boolean;
  itemKind: 'check' | 'photo'; par: string; floor: string; roomId: string; confirmed: boolean;
  expected?: ConfigurationRow; table?: 'template_sections' | 'template_items' | 'supply_items' | 'reference_photos';
  confirmation: string; file: File | null; homeId: string; cover?: NativePropertyCoverState;
};
function rowName(row: ConfigurationRow) {
  return 'title' in row ? row.title : 'label' in row ? row.label : 'name' in row ? row.name : row.caption ?? 'Reference';
}
function newEditor(mode: Editor['mode'], sectionId = ''): Editor {
  return { mode, id: crypto.randomUUID(), sectionId, name: '', instructions: '', required: true, allow: false,
    itemKind: 'check', par: '1', floor: 'Main', roomId: '', confirmed: false, confirmation: '', file: null, homeId: '' };
}
function coverFileError(file: File | null) {
  if (!file) return 'Choose a JPEG, PNG or WebP property photo.';
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024) return 'Choose a JPEG, PNG or WebP photo up to 10 MB. Videos, SVG and arbitrary URLs are not accepted.';
  return '';
}
/** Native property-only configuration. Never writes jobs, reports, global templates or public invitation data. */
export function NativePropertyConfiguration({ client, propertyId, onSaved, onDirtyChange }: NativePropertyConfigurationProps) {
  const [state, setState] = useState<NativePropertyConfigState | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [coverPreview, setCoverPreview] = useState<{ file: File; editorId: string; url: string } | null>(null);
  const sequence = useRef(0);
  const inFlight = useRef(false);
  const editorRef = useRef(editor);
  const scopeRef = useRef({ client, propertyId });
  editorRef.current = editor;
  scopeRef.current = { client, propertyId };
  const heading = useRef<HTMLHeadingElement>(null);
  const callbacks = useRef({ onSaved, onDirtyChange });
  callbacks.current = { onSaved, onDirtyChange };
  const dirty = busy || editor !== null;
  useEffect(() => { callbacks.current.onDirtyChange?.(dirty); return () => callbacks.current.onDirtyChange?.(false); }, [dirty]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(() => {
    const request = ++sequence.current;
    editorRef.current = null;
    setLoading(true); setState(null); setEditor(null); setError(''); setUncertain(false); setNotice('');
    void readNativePropertyConfiguration(client, propertyId).then(value => {
      if (sequence.current !== request) return;
      setState(value);
    })
      .catch(cause => { if (sequence.current === request) setError(cause instanceof Error ? cause.message : 'Native property configuration could not be read.'); })
      .finally(() => { if (sequence.current === request) setLoading(false); });
    return () => { ++sequence.current; };
  }, [client, propertyId, attempt]);
  useEffect(() => { if (editor) heading.current?.focus(); }, [editor?.id, editor?.mode]);
  useEffect(() => {
    if (editor?.mode !== 'cover' || !editor.file || editor.cover?.id !== propertyId) { setCoverPreview(null); return; }
    const url = URL.createObjectURL(editor.file);
    setCoverPreview({ file: editor.file, editorId: editor.id, url });
    return () => URL.revokeObjectURL(url);
  }, [editor?.id, editor?.mode, editor?.file, editor?.cover?.id, propertyId]);
  const patch = (value: Partial<Editor>) => setEditor(form => form ? { ...form, ...value } : null);
  function open(form: Editor | null) {
    if (uncertain) { setError('Refresh current configuration before another action. Home recovery always retains this cleaning configuration ID as its request ID.'); return false; }
    if (busy || inFlight.current || (editor && !window.confirm('Close this configuration form and discard its inputs? If a save was uncertain, refresh before retrying.'))) return false;
    editorRef.current = form;
    setEditor(form); setError(''); setUncertain(false);
    return true;
  }
  function openCover() {
    if (!state || state.property.id !== propertyId || loading) return;
    const form = newEditor('cover');
    if (!open(form)) return; // A refused discard must not start a read or replace another draft.
    const request = sequence.current;
    const current = () => sequence.current === request && scopeRef.current.client === client && scopeRef.current.propertyId === propertyId && editorRef.current?.id === form.id && editorRef.current.mode === 'cover';
    void readNativePropertyCover(client, propertyId).then(cover => {
      if (!current()) return;
      if (cover.id !== propertyId) throw new Error('The property photo read did not match this property. Close this form and open it again.');
      setEditor(value => value?.id === form.id && value.mode === 'cover' ? { ...value, cover } : value);
    }).catch(cause => {
      if (current()) setError(cause instanceof Error ? cause.message : 'The property photo could not be read. Close this form and open it again.');
    });
  }
  function chooseCoverFile(file: File | null) {
    if (editor?.mode !== 'cover' || editor.cover?.id !== propertyId || busy || uncertain) return;
    const message = coverFileError(file);
    patch({ file: message ? null : file }); // Keep the freshly opened cover metadata and request ID.
    setError(message);
  }
  function openHome() {
    if (!state || state.property.rs_property_id) return;
    // Recovery cannot create a master Home or a replacement cleaning identity.
    open({ ...newEditor('home'), id: state.property.id });
  }
  function editSection(section: PropertyConfigSection) {
    open({ ...newEditor('section'), id: section.id, expected: section, name: section.title, instructions: section.instructions ?? '', required: section.mandatory, allow: section.allow_na });
  }
  function editItem(item: PropertyConfigItem) {
    open({ ...newEditor('item', item.section_id), id: item.id, expected: item, name: item.label, itemKind: item.kind, required: item.required, allow: item.allow_gallery });
  }
  function editSupply(supply: PropertyConfigSupply) {
    open({ ...newEditor('supply'), id: supply.id, expected: supply, name: supply.name, par: String(supply.par) });
  }
  function remove(table: NonNullable<Editor['table']>, expected: ConfigurationRow) {
    open({ ...newEditor('delete'), id: expected.id, table, expected, name: rowName(expected) });
  }
  async function save() {
    if (!editor || !state || loading || busy || inFlight.current || uncertain) return;
    if (state.property.id !== propertyId) return;
    const form = editor; const request = sequence.current;
    let change: PropertyConfigurationChange | undefined;
    if (form.mode === 'cover') {
      if (!form.cover || form.cover.id !== propertyId) { setError('Open the property photo form again to verify this property before saving.'); return; }
      const message = coverFileError(form.file);
      if (message) { setError(message); return; }
    } else if (form.mode === 'home') {
      if (!form.homeId || !form.confirmed) { setError('Select the correct existing master Home and explicitly confirm your review before saving.'); return; }
      const selected = state.homes.find(home => home.id === form.homeId);
      if (!selected) { setError('Refresh and choose a visible RoyalSTR master Home.'); return; }
      change = { kind: 'linkHome', home: { ...selected }, confirmed: form.confirmed };
    } else if (form.mode === 'initialize') change = { kind: 'initialize', id: form.id };
    else if (form.mode === 'section') change = { kind: 'section', id: form.id, expected: form.expected as PropertyConfigSection | undefined, title: form.name, instructions: form.instructions, mandatory: form.required, allow_na: form.allow };
    else if (form.mode === 'item') change = { kind: 'item', id: form.id, sectionId: form.sectionId, expected: form.expected as PropertyConfigItem | undefined, label: form.name, itemKind: form.itemKind, required: form.required, allow_gallery: form.allow };
    else if (form.mode === 'supply') {
      if (!form.par.trim() || !/^\d+$/.test(form.par)) { setError('Supply minimum must be a whole number, zero or greater.'); return; }
      change = { kind: 'supply', id: form.id, expected: form.expected as PropertyConfigSupply | undefined, name: form.name, par: Number(form.par) };
    } else if (form.mode === 'reference') change = { kind: 'reference', expected: form.expected as PropertyConfigReference, caption: form.name };
    else if (form.mode === 'upload') {
      if (!form.file) { setError('Choose a reference photo or video.'); return; }
      change = { kind: 'upload', id: form.id, sectionId: form.sectionId, file: form.file, caption: form.name };
    } else if (form.mode === 'map') {
      if (!form.confirmed || !form.roomId) { setError('Choose a canonical room and explicitly confirm its physical mapping.'); return; }
      change = form.roomId === 'new' ? { kind: 'createRoom', sectionId: form.sectionId, roomId: form.id, name: form.name, floor: form.floor, confirmed: form.confirmed } : { kind: 'map', sectionId: form.sectionId, roomId: form.roomId, confirmed: form.confirmed };
    } else {
      if (!form.expected || !form.table || form.confirmation !== form.name) return;
      if (!window.confirm(`Remove only the configuration “${form.name}”?\n\nNo jobs, original reports, evidence or stored files will be deleted. A section also removes its child template items and room mappings. Historical linked sections/supplies cannot be removed here.`)) return;
      change = { kind: 'delete', table: form.table, expected: form.expected, confirmedName: form.confirmation };
    }
    inFlight.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const message = form.mode === 'cover'
        ? await saveNativePropertyCover(client, form.cover!, form.id, form.file!)
        : await changeNativePropertyConfiguration(client, state, change!);
      if (sequence.current !== request) return;
      editorRef.current = null;
      setNotice(message); setEditor(null);
      // A confirmed write remains confirmed even if the following read fails.
      callbacks.current.onSaved();
      const latest = await readNativePropertyConfiguration(client, propertyId);
      if (sequence.current === request) setState(latest);
    } catch (cause) {
      if (sequence.current === request) {
        setError(cause instanceof Error ? cause.message : 'The operation could not be confirmed. Refresh before trying again.');
        setUncertain(true); // Prevent duplicate inserts/uploads after ANY uncertain result.
      }
    } finally { inFlight.current = false; if (sequence.current === request) setBusy(false); }
  }
  function refresh() {
    if (busy || inFlight.current || (editor && !window.confirm('Refresh current configuration and discard this form? Home recovery keeps this cleaning configuration ID as its request ID. Retain other uncertain request IDs first.'))) return;
    editorRef.current = null;
    ++sequence.current; // Invalidate any outstanding cover read before the refresh effect runs.
    setAttempt(value => value + 1);
  }
  const propertyMatches = state?.property.id === propertyId;
  const locked = loading || busy || uncertain || !propertyMatches;
  const templateLocked = locked || !state?.templateEditable;
  return <section className="manager-property-configuration manager-panel" aria-label="Native property checklist and supplies">
    <div className="manager-panel-heading"><div><h2>Rooms, checklist & supplies</h2><p>Property-only configuration · existing RoyalSTR OPS records</p></div><button type="button" className="manager-button manager-button-quiet" disabled={busy || loading} onClick={refresh}>Refresh configuration</button></div>
    <p className="manager-context-note">Checklist edits apply to future cleans when their native snapshot is first created; existing job snapshots, original reports and evidence are never rewritten. Supplies and references are current mutable configuration. The global team “Before you leave” checklist is separate and is never changed here.</p>
    {loading && <p role="status">Verifying active administrator and loading native configuration…</p>}
    {notice && <p className="manager-form-success" role="status">{notice}</p>}
    {error && <p className="manager-form-error" role="alert"><WarningCircleIcon size={18} />{error}</p>}
    {!loading && !state && <button type="button" className="manager-button" onClick={refresh}>Retry configuration read</button>}
    {state && <div id="native-property-photo" className="manager-panel-heading"><div><h3>Property photo</h3><p>The Homes cover belongs to this OPS property, not its room references or shared checklist. Choose a photo, review the preview, then save explicitly.</p></div><button type="button" className="manager-button" disabled={locked} onClick={openCover}>Add or change property photo</button></div>}
    {editor && <form className="manager-config-editor" onSubmit={event => { event.preventDefault(); void save(); }}>
      <div className="manager-panel-heading"><h3 tabIndex={-1} ref={heading}>{editor.mode === 'cover' ? 'Add or change property photo' : editor.mode === 'home' ? 'Recover the existing master Home link' : editor.mode === 'delete' ? 'Remove configuration only' : editor.mode === 'map' ? 'Confirm canonical room mapping' : editor.mode === 'initialize' ? 'Create property-only checklist' : `${editor.expected ? 'Edit' : 'Add'} ${editor.mode === 'section' ? 'room / checklist section' : editor.mode === 'item' ? 'checklist item' : editor.mode === 'upload' ? 'private reference' : editor.mode === 'reference' ? 'reference caption' : 'supply'}`}</h3><button type="button" className="manager-button manager-button-quiet" disabled={busy || uncertain} onClick={() => open(null)}>Close form</button></div>
      <fieldset disabled={locked || editor.mode === 'cover' && editor.cover?.id !== propertyId}>
        {editor.mode === 'cover' ? <>
          <p>Property: <strong>{editor.cover?.name ?? state?.property.name}</strong> · {propertyId}</p>
          {!editor.cover ? <p role="status">Verifying active administrator and reading this property’s current photo…</p> : <>
            <p>{editor.cover.photoPath ? 'A stored property photo is currently set. It is replaced only after a confirmed save.' : 'No stored OPS property photograph is currently set. Add one below.'}</p>
            <label>Choose property photo (JPEG, PNG or WebP, up to 10 MB)<input key={editor.id} type="file" required accept="image/jpeg,image/png,image/webp" onChange={event => chooseCoverFile(event.target.files?.[0] ?? null)} /></label>
            {editor.file && <div><p>Selected: <strong>{editor.file.name}</strong> · Not uploaded yet.</p>{coverPreview?.file === editor.file && coverPreview.editorId === editor.id && <img src={coverPreview.url} alt="Selected property photo preview" width={160} height={120} style={{ objectFit: 'cover', borderRadius: 8 }} />}</div>}
            <p>Only Save property photo uploads the selected file to private property storage and updates this property’s Homes cover. No arbitrary URL, video or SVG is accepted. Room references, master Home records, jobs, original reports and evidence are unchanged.</p>
          </>}
        </> : editor.mode === 'home' ? <>
          <p>Cleaning property: <strong>{state?.property.name}</strong> · {state?.property.address || 'No address recorded'} · {propertyId}. No canonical Home is currently linked.</p>
          <label>Existing RoyalSTR master Home — verify name, address and ID<select required value={editor.homeId} onChange={event => patch({ homeId: event.target.value, confirmed: false })}><option value="">Choose the same physical Home</option>{state?.homes.map(home => <option key={home.id} value={home.id}>{home.name} · {home.address || 'No address recorded'} · {home.id}</option>)}</select></label>
          <p>{state?.homes.length ?? 0} existing Homes in the current count-checked, bounded RLS read. Only Home IDs, names and addresses are requested. No automatic name/address matching or relinking occurs.</p>
          <p>Recovery only for a historical unlinked cleaning configuration. This uses atomic cleaning activation with the existing cleaning ID and time zone; it cannot create a master Home or replace an existing link. If the Home is missing, create it in RoyalSTR or promote a completed walkthrough there, then refresh. Hospitable is not required.</p>
          <label className="manager-config-check"><input type="checkbox" required checked={editor.confirmed} onChange={event => patch({ confirmed: event.target.checked })} />I confirm the selected existing master Home is this same physical property and authorize linking this historical cleaning configuration.</label>
          <p>A Home link alone is not an Analyzer room mapping. After linking, use Map physical room below to select or explicitly create the correct room.</p>
        </> : editor.mode === 'initialize' ? <p>This creates one cleaning template owned only by this property and sets its native default checklist. No global template is copied or changed. Rooms can then be added below.</p> : editor.mode === 'delete' ? <><p>Only “{editor.name}” configuration will be removed. Historical linked rooms/supplies are protected from detaching their source links. Current reference files are retained. A room section also removes its child template items and mappings, not canonical rooms.</p><label>Type “{editor.name}” to confirm<input autoComplete="off" value={editor.confirmation} onChange={event => patch({ confirmation: event.target.value })} required /></label></> : <>
          {editor.mode === 'map' && <><label>Canonical room of the linked RoyalSTR Home<select value={editor.roomId} required onChange={event => patch({ roomId: event.target.value, confirmed: false })}><option value="">Choose an existing room or create one</option>{state?.rooms.map(room => <option key={room.id} value={room.id}>{room.floor} · {room.name}</option>)}<option value="new">Create a new canonical physical room</option></select></label><p>No title-based auto-matching occurs. This does not verify attendance, a clean or an Analyzer result. A section may cover more than one physical room.</p></>}
          {(editor.mode !== 'map' || editor.roomId === 'new') && <label>{editor.mode === 'reference' || editor.mode === 'upload' ? 'Caption (optional)' : editor.mode === 'item' ? 'Task / photo label' : editor.mode === 'map' ? 'Physical room name' : 'Name'}<input required={!['reference', 'upload'].includes(editor.mode)} maxLength={editor.mode === 'map' ? 60 : editor.mode === 'item' || editor.mode === 'reference' || editor.mode === 'upload' ? 1000 : 200} value={editor.name} onChange={event => patch({ name: event.target.value })} /></label>}
          {editor.mode === 'section' && <><label>Room instructions<textarea rows={3} maxLength={10000} value={editor.instructions} onChange={event => patch({ instructions: event.target.value })} /></label><label className="manager-config-check"><input type="checkbox" checked={editor.required} onChange={event => patch({ required: event.target.checked })} />Must be completed</label><label className="manager-config-check"><input type="checkbox" checked={editor.allow} onChange={event => patch({ allow: event.target.checked })} />Cleaner may mark Not applicable</label>{!editor.expected && <p>The section becomes part of future job snapshots. {state?.property.rs_property_id ? 'Without a verified physical room mapping, this section is Analyzer “Other”.' : 'Analyzer needs a linked master Home first (HOME_LINK_MISSING); a missing Home is not an Other room.'} Use the mapping action below after the Home is linked. No competing room system is created.</p>}</>}
          {editor.mode === 'item' && <><label>Item type<select value={editor.itemKind} onChange={event => patch({ itemKind: event.target.value as 'check' | 'photo', allow: false })}><option value="check">Checklist task</option><option value="photo">Photo</option></select></label><label className="manager-config-check"><input type="checkbox" checked={editor.required} onChange={event => patch({ required: event.target.checked })} />Required</label>{editor.itemKind === 'photo' && <label className="manager-config-check"><input type="checkbox" checked={editor.allow} onChange={event => patch({ allow: event.target.checked })} />Allow gallery photos</label>}</>}
          {editor.mode === 'supply' && <label>Minimum / par<input required type="number" min="0" max="2147483647" step="1" value={editor.par} onChange={event => patch({ par: event.target.value })} /></label>}
          {editor.mode === 'upload' && <><label>Private reference photo or video<input type="file" required accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" onChange={event => patch({ file: event.target.files?.[0] ?? null })} /></label><p>Photos up to 10 MB; videos up to 50 MB. Uploaded only to the existing private reference-photos bucket at this property’s UUID path. No public URL or arbitrary web source is accepted. Do not upload cleaning evidence here.</p></>}
          {editor.mode === 'map' && <>{editor.roomId === 'new' && <label>Floor<input required maxLength={40} value={editor.floor} onChange={event => patch({ floor: event.target.value })} /></label>}<label className="manager-config-check"><input type="checkbox" checked={editor.confirmed} onChange={event => patch({ confirmed: event.target.checked })} />I confirm this checklist section covers the selected physical room at this linked property.</label>{editor.roomId === 'new' && <p>Uses existing rs_save_room, then rs_map_section_room. These are two native requests, not a transaction. If mapping fails, refresh and map the existing room; never create a replacement.</p>}</>}
        </>}
      </fieldset>
      <p className="manager-context-note">Request ID: {editor.id}. Keep this ID after an uncertain save. No automatic retry runs.</p>
      <div className="manager-config-actions"><button className={`manager-button${editor.mode === 'delete' ? ' manager-button-danger' : ''}`} disabled={locked || editor.mode === 'cover' && (editor.cover?.id !== propertyId || !editor.file) || editor.mode === 'delete' && editor.confirmation !== editor.name || (editor.mode === 'map' || editor.mode === 'home') && !editor.confirmed || editor.mode === 'home' && !editor.homeId}>{busy ? 'Verifying native save…' : editor.mode === 'cover' ? 'Save property photo' : editor.mode === 'home' ? 'Link selected existing Home' : editor.mode === 'delete' ? 'Remove configuration only' : 'Save configuration'}</button>{uncertain && <button type="button" className="manager-button manager-button-quiet" disabled={busy} onClick={refresh}>Refresh before another action</button>}</div>
    </form>}
    {state && <>
      <div className="manager-panel-heading"><div><h3>Master Home link recovery</h3>{state.property.rs_property_id ? <p>Linked Home: {state.homes.find(home => home.id === state.property.rs_property_id)?.name || 'Name unavailable'} · {state.property.rs_property_id}. Existing link is preserved; room mappings are managed below.</p> : <p>This historical cleaning configuration has no RoyalSTR master Home link. Select the same existing physical Home to recover it. Analyzer needs Home (HOME_LINK_MISSING), not an Other room. New cleaning services start with Activate cleaning service; master Home creation belongs in RoyalSTR or completed-walkthrough promotion.</p>}</div>{!state.property.rs_property_id && <button type="button" className="manager-button" disabled={locked} onClick={openHome}>Select existing master Home</button>}</div>
      {state.templateNotice && <p className="manager-context-note">{state.templateNotice}</p>}
      <div className="manager-config-actions">{!state.property.default_template_id ? <button type="button" className="manager-button" disabled={locked} onClick={() => open(newEditor('initialize'))}>Create property checklist</button> : <button type="button" className="manager-button" disabled={templateLocked} onClick={() => open(newEditor('section'))}><PlusIcon size={17} />Add room / section</button>}</div>
      <div className="manager-config-sections">{state.sections.map(section => {
        const items = state.items.filter(item => item.section_id === section.id);
        const references = state.references.filter(reference => reference.section_id === section.id);
        const mappings = state.mappings.filter(mapping => mapping.template_section_id === section.id && mapping.verified_by && state.rooms.some(room => room.id === mapping.rs_room_id));
        return <details className="manager-config-section" key={section.id}><summary><strong>{section.title}</strong><span>{items.length} checklist items · {references.length} references</span></summary><div className="manager-config-section-body">
          <p>{section.instructions || 'No room instructions yet.'}</p><p className="manager-muted">{section.mandatory ? 'Mandatory' : 'Optional'} · {section.allow_na ? 'Not applicable allowed' : 'Not applicable not allowed'}</p>
          <p className="manager-context-note">Analyzer room: {!state.property.rs_property_id ? 'Needs Home · HOME_LINK_MISSING' : mappings.length ? mappings.map(mapping => { const room = state.rooms.find(value => value.id === mapping.rs_room_id)!; return `${room.floor} · ${room.name}`; }).join(', ') : 'Other · no verified canonical room mapping'}. Cleaning screens continue to use native job_sections snapshots.</p>
          <div className="manager-config-actions"><button type="button" className="manager-button manager-button-quiet" disabled={templateLocked} onClick={() => editSection(section)}>Edit room & instructions</button><button type="button" className="manager-button manager-button-quiet" disabled={templateLocked || !state.property.rs_property_id} onClick={() => open(newEditor('map', section.id))}>Map physical room</button><button type="button" className="manager-button manager-button-quiet" disabled={templateLocked} onClick={() => remove('template_sections', section)}>Remove section</button></div>
          {!state.property.rs_property_id && <p className="manager-context-note">Use master Home link recovery above to select the correct existing physical Home. Then map this section to a physical room here. Analyzer needs Home (HOME_LINK_MISSING) until the Home link is verified; Other only describes an unmapped section after a valid Home link.</p>}
          <h4>Checklist & photos</h4><ul className="manager-config-list">{items.map(item => <li key={item.id}><div><strong>{item.label}</strong><small>{item.kind === 'photo' ? 'Photo' : 'Task'} · {item.required ? 'Required' : 'Optional'}{item.kind === 'photo' ? item.allow_gallery ? ' · Gallery allowed' : ' · Camera only' : ''}</small></div><button type="button" className="manager-button manager-button-quiet" disabled={templateLocked} onClick={() => editItem(item)}>Edit</button><button type="button" className="manager-button manager-button-quiet" disabled={templateLocked} onClick={() => remove('template_items', item)}>Remove</button></li>)}</ul>{!items.length && <p className="manager-muted">No checklist items yet.</p>}
          <div className="manager-config-actions"><button type="button" className="manager-button manager-button-quiet" disabled={templateLocked} onClick={() => open(newEditor('item', section.id))}>Add task</button><button type="button" className="manager-button manager-button-quiet" disabled={templateLocked} onClick={() => open({ ...newEditor('item', section.id), itemKind: 'photo' })}>Add photo requirement</button></div>
          <h4>Current private references</h4><ul className="manager-config-list">{references.map(reference => <li key={reference.id}><div><strong>{reference.caption || 'Reference'}</strong><small>{reference.media_kind === 'video' ? 'Video' : 'Photo'} · Current configuration, not original evidence</small></div><button type="button" className="manager-button manager-button-quiet" disabled={templateLocked || reference.property_id !== propertyId} onClick={() => open({ ...newEditor('reference', section.id), id: reference.id, expected: reference, name: reference.caption ?? '' })}>Edit caption</button><button type="button" className="manager-button manager-button-quiet" disabled={templateLocked || reference.property_id !== propertyId} onClick={() => remove('reference_photos', reference)}>Remove reference</button></li>)}</ul><button type="button" className="manager-button manager-button-quiet" disabled={templateLocked} onClick={() => open(newEditor('upload', section.id))}>Upload private reference</button><p className="manager-context-note">Removing a reference removes only its current configuration row; the stored file is retained to avoid deleting a shared historical asset. View references in the existing property media cards.</p>
        </div></details>;
      })}</div>
      {state.property.default_template_id && !state.sections.length && <p className="manager-muted">No property rooms / checklist sections yet.</p>}
      <div className="manager-panel-heading"><div><h3>Supplies to count</h3><p>Property supply names and minimum / par · not live stock</p></div><button type="button" className="manager-button manager-button-quiet" disabled={locked} onClick={() => open(newEditor('supply'))}><PlusIcon size={17} />Add supply</button></div>
      <ul className="manager-config-list">{state.supplies.map(supply => <li key={supply.id}><div><strong>{supply.name}</strong><small>Minimum / par: {supply.par}</small></div><button type="button" className="manager-button manager-button-quiet" disabled={locked} onClick={() => editSupply(supply)}>Edit</button><button type="button" className="manager-button manager-button-quiet" disabled={locked} onClick={() => remove('supply_items', supply)}>Remove</button></li>)}</ul>{!state.supplies.length && <p className="manager-muted">No property supply items yet.</p>}
    </>}
  </section>;
}
