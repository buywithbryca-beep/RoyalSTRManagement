import { useEffect, useRef, useState } from 'react';
import { ArchiveIcon, InfoIcon, PlusIcon, WarningCircleIcon } from '@phosphor-icons/react';
import type { ManagerResult, ManagerSnapshot } from './model';
import { NATIVE_CLEANER_LIMIT, NATIVE_TIMEZONES, PINNED_SETON_PROPERTY, PROTECTED_SERVICE_CLEANER } from './nativeManagement';
import type { NativeCleanerCreate, NativeCleanerCredentials, NativeCleanerState, NativeManagementAdapter, NativePropertyConfiguration, NativePropertyCreate, NativePropertyDetails, NativePropertyState } from './nativeManagement';
import './nativeManagement.css';

type Mutate = (operation: () => Promise<ManagerResult<ManagerSnapshot>>) => Promise<ManagerResult<ManagerSnapshot>>;
interface Props {
  /** Only the fresh active-admin facade. Never pass public capability adapters. */
  management: NativeManagementAdapter;
  snapshot: ManagerSnapshot;
  section: 'homes' | 'cleaners';
  busy: boolean;
  stale: boolean;
  mutate: Mutate;
  onDirtyChange?: (dirty: boolean) => void;
}
const emptyProperty = (): NativePropertyCreate => ({ requestId: crypto.randomUUID(), name: '', address: '', timezone: 'America/Edmonton' });
const emptyCleaner = (): NativeCleanerCreate => ({ full_name: '', email: '', phone: '', pay_type: 'flat', hourly_rate: null, minimum_hours: null });
function ErrorMessage({ message }: { message: string }) {
  return message ? <p className="manager-form-error" role="alert"><WarningCircleIcon size={17} />{message}</p> : null;
}
function useDirty(dirty: boolean, callback?: (dirty: boolean) => void) {
  useEffect(() => { callback?.(dirty); return () => callback?.(false); }, [dirty, callback]);
}
/** Mounted by the active-admin shell; existing manager cards and reports remain intact. */
export function NativeManagementControls(props: Props) {
  return props.section === 'cleaners' ? <CleanerControls {...props} /> : <PropertyControls {...props} />;
}

function CleanerControls({ management, snapshot, busy, stale, mutate, onDirtyChange }: Props) {
  const [mode, setMode] = useState<'add' | 'access' | null>(null);
  const [form, setForm] = useState<NativeCleanerCreate>(emptyCleaner);
  const [people, setPeople] = useState<NativeCleanerState[]>([]);
  const [selected, setSelected] = useState<NativeCleanerState | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [readError, setReadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [credentials, setCredentials] = useState<NativeCleanerCredentials | null>(null);
  const [revealed, setRevealed] = useState(false);
  const mounted = useRef(true);
  const locked = busy || saving || stale;
  const dirty = saving || !!mode || !!credentials;
  useDirty(dirty, onDirtyChange);
  useEffect(() => {
    mounted.current = true;
    const clear = () => { setCredentials(null); setRevealed(false); };
    const hidden = () => { if (document.visibilityState === 'hidden') clear(); };
    window.addEventListener('pagehide', clear); document.addEventListener('visibilitychange', hidden);
    return () => { mounted.current = false; window.removeEventListener('pagehide', clear); document.removeEventListener('visibilitychange', hidden); };
  }, []);
  useEffect(() => { if (stale) { setCredentials(null); setRevealed(false); } }, [stale]);
  useEffect(() => {
    if (mode !== 'access') return;
    let current = true;
    setLoading(true); setReadError(''); setPeople([]); setSelected(null); setConfirmation('');
    void management.getCleaners().then((result) => {
      if (!current) return;
      if (result.ok) setPeople(result.value.filter((person) => person.id.toLowerCase() !== PROTECTED_SERVICE_CLEANER));
      else setReadError(result.error);
    }).catch(() => { if (current) setReadError('Cleaner access states could not be verified. Refresh before any change.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [management, mode, attempt, snapshot.revision]);
  function open(next: 'add' | 'access' | null) {
    if (locked || (dirty && !window.confirm('Close this cleaner form and clear any temporary credentials? Check any uncertain account creation before trying again.'))) return;
    setMode(next); setForm(emptyCleaner()); setSelected(null); setConfirmation(''); setError(''); setNotice(''); setUncertain(false); setCredentials(null); setRevealed(false);
  }
  async function add() {
    if (locked || uncertain) return;
    if (!window.confirm(`Create a real cleaner account for “${form.full_name.trim()}” (${form.email.trim()})?\n\nNo invitation email or personal link will be sent. This is not required for the public Seton test.`)) return;
    setSaving(true); setError(''); setNotice(''); setCredentials(null); setRevealed(false);
    let created = false;
    try {
      const result = await mutate(() => management.createCleaner(form, (value) => {
        created = true;
        if (mounted.current) setCredentials(value);
      }));
      if (!mounted.current) return;
      if (!result.ok) {
        setUncertain(created || result.code !== 'validation');
        setError(`${result.error}${created ? ' The account was created; do not add a replacement.' : ' Check current accounts before another creation attempt.'}`);
        return;
      }
      setNotice(`Cleaner “${form.full_name.trim()}” created in the existing OPS backend. No email or link was sent. Temporary credentials are held only in this page; reveal them only if you want to share them manually.`);
      setMode(null); setForm(emptyCleaner());
    } catch { if (mounted.current) { setUncertain(true); setError('Cleaner creation could not be confirmed. Check current accounts before trying again; do not automatically retry or create a replacement.'); } }
    finally { if (mounted.current) setSaving(false); }
  }
  async function changeAccess() {
    if (locked || loading || readError || !selected || selected.id.toLowerCase() === PROTECTED_SERVICE_CLEANER || confirmation.trim() !== selected.name) return;
    const active = !selected.active;
    if (!window.confirm(`${active ? 'Reactivate' : 'Deactivate'} “${selected.name}”?\n\n${active ? 'This restores account access.' : 'This removes account access; it is NOT permanent deletion.'} Historical reports, evidence and payments remain. Existing jobs and reservations are NOT cancelled. The existing account function requests the Auth ban/restore and audit.`)) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const result = await mutate(() => management.setCleanerActive({ cleanerId: selected.id, expectedUpdatedAt: selected.updatedAt, expectedActive: selected.active, confirmedName: confirmation, active }));
      if (!mounted.current) return;
      if (!result.ok) { setError(result.error); setSelected(null); setConfirmation(''); setAttempt((value) => value + 1); return; }
      setNotice(`Cleaner “${selected.name}” ${active ? 'reactivated' : 'deactivated'} through existing account management—not deleted. Historical reports and payments remain. No job or reservation was cancelled.`);
      setMode(null); setSelected(null); setConfirmation('');
    } catch { if (mounted.current) setError('Access change could not be confirmed. Refresh the cleaner’s current state before another action; no automatic retry runs.'); }
    finally { if (mounted.current) setSaving(false); }
  }
  return <section className="manager-native-controls" aria-label="Native cleaner management">
    <div className="manager-native-actions">
      <button type="button" className="manager-button" disabled={locked} onClick={() => open('add')}><PlusIcon size={18} />Add cleaner</button>
      <button type="button" className="manager-button manager-button-quiet" disabled={locked} onClick={() => open('access')}>Deactivate or reactivate cleaner</button>
    </div>
    <p className="manager-context-note">{NATIVE_CLEANER_LIMIT} Cleaner creation is not a prerequisite for testing the public Seton apps. Internal service accounts are hidden and protected.</p>
    {notice && <p className="manager-form-success" role="status">{notice}</p>}
    {mode && <div className="manager-panel manager-native-editor">
      <div className="manager-panel-heading"><h2>{mode === 'add' ? 'Add a cleaner' : 'Manage cleaner access'}</h2><button type="button" className="manager-button manager-button-quiet" disabled={locked} onClick={() => open(null)}>Close</button></div>
      {mode === 'add' ? <form className="manager-manual-form" onSubmit={(event) => { event.preventDefault(); void add(); }}>
        <label>Full name<input required autoComplete="name" value={form.full_name} disabled={locked || uncertain} onChange={(event) => setForm({ ...form, full_name: event.target.value })} /></label>
        <label>Account email<input required type="email" autoComplete="email" value={form.email} disabled={locked || uncertain} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
        <label>Phone (optional)<input type="tel" autoComplete="tel" value={form.phone} disabled={locked || uncertain} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
        <label>Pay type<select value={form.pay_type} disabled={locked || uncertain} onChange={(event) => setForm({ ...form, pay_type: event.target.value as NativeCleanerCreate['pay_type'] })}><option value="flat">Flat per clean (property default)</option><option value="hourly">Hourly</option><option value="hourly_minimum">Hourly with a minimum</option></select></label>
        {form.pay_type !== 'flat' && <label>Hourly rate ($)<input required type="number" min="0" step="0.01" value={form.hourly_rate ?? ''} disabled={locked || uncertain} onChange={(event) => setForm({ ...form, hourly_rate: event.target.value === '' ? null : Number(event.target.value) })} /></label>}
        {form.pay_type === 'hourly_minimum' && <label>Minimum hours per clean<input required type="number" min="0" step="0.5" value={form.minimum_hours ?? ''} disabled={locked || uncertain} onChange={(event) => setForm({ ...form, minimum_hours: event.target.value === '' ? null : Number(event.target.value) })} /></label>}
        <p className="manager-context-note manager-form-wide">Creates only a cleaner account, never an admin. No invitation, link or message is automatically sent. After an uncertain save, check existing accounts before adding anyone again.</p>
        <div className="manager-native-actions manager-form-wide"><button className="manager-button" disabled={locked || uncertain}>{saving || busy ? 'Creating cleaner…' : uncertain ? 'Check current accounts before retrying' : 'Create cleaner account'}</button></div>
      </form> : <form className="manager-manual-form" onSubmit={(event) => { event.preventDefault(); void changeAccess(); }}>
        {loading ? <p role="status">Checking current cleaner access…</p> : <label className="manager-form-wide">Cleaner<select value={selected?.id || ''} disabled={locked || !!readError} onChange={(event) => { setSelected(people.find((person) => person.id === event.target.value) || null); setConfirmation(''); setError(''); }}><option value="">Choose a cleaner</option>{people.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.active ? 'active' : 'deactivated'}</option>)}</select></label>}
        {readError && <div className="manager-form-wide"><ErrorMessage message={readError} /><button type="button" className="manager-button manager-button-quiet" disabled={locked || loading} onClick={() => setAttempt((value) => value + 1)}>Retry status read</button></div>}
        {selected && <><div className="manager-notice manager-form-wide"><InfoIcon size={20} /><div><strong>{selected.active ? 'Deactivate' : 'Reactivate'} {selected.name}</strong><p>{selected.email || 'No email recorded'}{selected.phone ? ` · ${selected.phone}` : ''}</p><p>Access changes do not erase historical reports or payments and do not cancel assigned jobs. Review upcoming work before deactivating. The native function has no atomic revision guard; current state is checked immediately before the request.</p></div></div><label className="manager-form-wide">Type “{selected.name}” to confirm<input autoComplete="off" value={confirmation} disabled={locked} onChange={(event) => setConfirmation(event.target.value)} /></label></>}
        <div className="manager-native-actions manager-form-wide"><button className={`manager-button${selected?.active ? ' manager-button-danger' : ''}`} disabled={locked || loading || !!readError || !selected || confirmation.trim() !== selected.name}>{saving || busy ? 'Verifying access change…' : selected?.active ? 'Deactivate cleaner—not delete' : 'Reactivate cleaner'}</button></div>
      </form>}
    </div>}
    <ErrorMessage message={error} />
    {credentials && !stale && <div className="manager-panel manager-native-editor manager-native-credentials" aria-label="Temporary cleaner credentials">
      <h2>Temporary credentials for {credentials.name}</h2>
      <p className="manager-context-note">No invitation was sent. These details exist only in this page and are cleared when dismissed, when this page is hidden, or when management is closed. Reveal only if you choose to share them manually with the cleaner. Do not include them in screenshots or reports.</p>
      {revealed ? <><label>Account email<input readOnly autoComplete="off" value={credentials.email} /></label><label>Temporary password<input readOnly autoComplete="off" spellCheck={false} value={credentials.temp_password} /></label></> : <button type="button" className="manager-button manager-button-quiet" disabled={locked} onClick={() => setRevealed(true)}>Reveal for manual sharing</button>}
      <button type="button" className="manager-button manager-button-quiet" disabled={saving} onClick={() => { setCredentials(null); setRevealed(false); }}>Dismiss and clear credentials</button>
    </div>}
  </section>;
}

const numericFields: Array<{ key: keyof NativePropertyConfiguration; label: string; min?: number; max?: number; step?: number }> = [
  { key: 'lat', label: 'Latitude', min: -90, max: 90, step: 0.000001 }, { key: 'lng', label: 'Longitude', min: -180, max: 180, step: 0.000001 },
  { key: 'checkin_radius_m', label: 'Check-in radius (metres)', min: 25, step: 1 }, { key: 'bedrooms', label: 'Bedrooms', min: 0, step: 1 },
  { key: 'bathrooms', label: 'Bathrooms', min: 0, step: 0.5 }, { key: 'standard_duration_min', label: 'Standard cleaning time (minutes)', min: 0, step: 1 },
  { key: 'standard_fee', label: 'Standard fee ($, new jobs only)', min: 0, step: 0.01 },
];
const textFields: Array<{ key: keyof NativePropertyConfiguration; label: string }> = [
  { key: 'parking_instructions', label: 'Parking instructions' }, { key: 'garbage_instructions', label: 'Garbage instructions' },
  { key: 'laundry_instructions', label: 'Laundry instructions' }, { key: 'supply_closet_location', label: 'Supply closet location' }, { key: 'notes', label: 'Internal notes' },
];
function PropertyControls({ management, snapshot, busy, stale, mutate, onDirtyChange }: Props) {
  const [editing, setEditing] = useState<'add' | 'edit' | 'archive' | null>(null);
  const [form, setForm] = useState<NativePropertyCreate>(emptyProperty);
  const [retained, setRetained] = useState(false);
  const [states, setStates] = useState<NativePropertyState[]>([]);
  const [details, setDetails] = useState<NativePropertyDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [stateError, setStateError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<NativePropertyState | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const detailSequence = useRef(0);
  const locked = busy || saving || stale;
  const dirty = saving || !!editing;
  useDirty(dirty, onDirtyChange);
  useEffect(() => {
    if (!editing || editing === 'add') return;
    let current = true;
    ++detailSequence.current; setLoading(true); setStateError(''); setStates([]); setSelected(null); setDetails(null); setConfirmation(''); setDetailLoading(false);
    void management.getProperties().then((result) => {
      if (!current) return;
      if (result.ok) setStates(result.value); else setStateError(result.error);
    }).catch(() => { if (current) setStateError('Could not verify current property status. No property change is enabled.'); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; ++detailSequence.current; };
  }, [management, editing, attempt, snapshot.revision]);
  useEffect(() => () => { ++detailSequence.current; }, []);
  function open(kind: 'add' | 'edit' | 'archive' | null) {
    if (locked || (dirty && !window.confirm('Discard this property form? Check any uncertain save before trying again.'))) return;
    ++detailSequence.current; setEditing(kind); setForm(emptyProperty()); setRetained(false); setSelected(null); setDetails(null); setDetailLoading(false); setConfirmation(''); setError(''); setNotice('');
  }
  async function select(id: string) {
    const current = states.find((state) => state.id === id) || null;
    const request = ++detailSequence.current;
    setSelected(current); setDetails(null); setConfirmation(''); setError(''); setDetailLoading(false);
    if (editing !== 'edit' || !current || current.id.toLowerCase() === PINNED_SETON_PROPERTY || current.archivedAt !== null) return;
    setDetailLoading(true);
    try {
      const result = await management.getPropertyDetails(current.id);
      if (request !== detailSequence.current) return;
      if (!result.ok) { setError(result.error); return; }
      if (result.value.id !== current.id || result.value.archivedAt !== null) { setError('The property changed. Refresh before editing.'); return; }
      setDetails(result.value); setForm({ requestId: crypto.randomUUID(), name: result.value.name, address: result.value.address || '', timezone: result.value.timezone });
    } catch { if (request === detailSequence.current) setError('Property details could not be read. No edit is enabled.'); }
    finally { if (request === detailSequence.current) setDetailLoading(false); }
  }
  async function save() {
    if (locked || (editing !== 'add' && editing !== 'edit') || (editing === 'edit' && (!details || detailLoading))) return;
    setError(''); setNotice(''); setSaving(true);
    if (editing === 'add') setRetained(true);
    try {
      const result = await mutate(() => editing === 'add' ? management.createProperty(form) : management.editProperty({ propertyId: details!.id, expectedUpdatedAt: details!.updatedAt, name: form.name, address: form.address, timezone: form.timezone, configuration: details!.configuration }));
      if (!result.ok) {
        if (result.code === 'validation') setRetained(false);
        setError(`${result.error}${editing === 'add' ? ` Retain request ID ${form.requestId}; refresh before another creation attempt.` : ' Refresh current details before another edit.'}`);
        if (editing === 'edit') setDetails(null);
        return;
      }
      setNotice(editing === 'add' ? `Property “${form.name.trim()}” added to the existing OPS backend. Configure its details here before a clean. Existing room checklists, supplies and booking integration were not changed.` : `Property “${form.name.trim()}” updated. Existing room checklists, inventory, entry details and booking integration were preserved. No existing job, reservation or payment was changed.`);
      setEditing(null); setForm(emptyProperty()); setRetained(false); setDetails(null); setSelected(null);
    } catch { setError('Property save could not be confirmed. Refresh before another action; do not automatically retry or create a replacement property.'); }
    finally { setSaving(false); }
  }
  async function archive() {
    if (locked || loading || stateError || !selected || selected.id.toLowerCase() === PINNED_SETON_PROPERTY || selected.archivedAt !== null || confirmation.trim() !== selected.name) return;
    if (!window.confirm(`Archive “${selected.name}”?\n\nThis is NOT permanent deletion. Cleaning reports, evidence and payments remain. Existing jobs and reservations are NOT cancelled; booking integration is unchanged.`)) return;
    setError(''); setNotice(''); setSaving(true);
    try {
      const result = await mutate(() => management.archiveProperty({ propertyId: selected.id, expectedUpdatedAt: selected.updatedAt, confirmedName: confirmation }));
      if (!result.ok) { setError(result.error); return; }
      setNotice(`Property “${selected.name}” archived—not permanently deleted. Historical reports remain accessible. Jobs, reservations and booking integration were not cancelled or changed.`);
      setEditing(null); setSelected(null); setConfirmation('');
    } catch { setError('Archival could not be confirmed. Refresh the current record before another action; no automatic retry will run.'); }
    finally { setSaving(false); }
  }
  const jobs = selected ? snapshot.jobs.filter((job) => job.propertyId === selected.id) : [];
  const reservations = selected ? (snapshot.reservations || []).filter((reservation) => reservation.propertyId === selected.id) : [];
  return <section className="manager-native-controls" aria-label="Native home management">
    <div className="manager-native-actions">
      <button type="button" className="manager-button" disabled={locked} onClick={() => open('add')}><PlusIcon size={18} />Add property</button>
      <button type="button" className="manager-button manager-button-quiet" disabled={locked} onClick={() => open('edit')}>Edit property details</button>
      <button type="button" className="manager-button manager-button-quiet" disabled={locked} onClick={() => open('archive')}><ArchiveIcon size={18} />Archive property</button>
    </div>
    <p className="manager-context-note">Manage native property records here. Removal uses archival—not permanent deletion. Historical reports, evidence and payments stay linked. The internal Seton test property is protected. Existing room checklists and supply inventory are preserved; this form does not replace those editors.</p>
    {notice && <p className="manager-form-success" role="status">{notice}</p>}
    {editing && <div className="manager-panel manager-native-editor">
      <div className="manager-panel-heading"><h2>{editing === 'add' ? 'Add a property' : editing === 'edit' ? 'Edit property details' : 'Archive a property'}</h2><button type="button" className="manager-button manager-button-quiet" disabled={busy || saving} onClick={() => open(null)}>Close</button></div>
      <form className="manager-manual-form" onSubmit={(event) => { event.preventDefault(); void (editing === 'archive' ? archive() : save()); }}>
        {editing !== 'add' && <>{loading ? <p className="manager-form-wide" role="status">Checking native property status…</p> : <label className="manager-form-wide">Property<select value={selected?.id || ''} disabled={locked || !!stateError} onChange={(event) => { void select(event.target.value); }}><option value="">Choose a property</option>{states.map((state) => <option key={state.id} value={state.id} disabled={state.id.toLowerCase() === PINNED_SETON_PROPERTY || state.archivedAt !== null}>{state.name}{state.id.toLowerCase() === PINNED_SETON_PROPERTY ? ' · protected internal test' : state.archivedAt ? ' · archived' : ''}</option>)}</select></label>}
          {stateError && <div className="manager-form-wide"><ErrorMessage message={stateError} /><button type="button" className="manager-button manager-button-quiet" disabled={locked || loading} onClick={() => setAttempt((value) => value + 1)}>Retry property-status read</button></div>}
        </>}
        {detailLoading && <p role="status">Loading current property details…</p>}
        {(editing === 'add' || editing === 'edit' && details) && <>
          <label>Property name<input required maxLength={200} value={form.name} disabled={locked || retained} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label>Time zone<select value={form.timezone} disabled={locked || retained} onChange={(event) => setForm({ ...form, timezone: event.target.value })}>{!NATIVE_TIMEZONES.some((zone) => zone.value === form.timezone) && <option value={form.timezone} disabled>{form.timezone} · choose a supported zone</option>}{NATIVE_TIMEZONES.map((zone) => <option key={zone.value} value={zone.value}>{zone.label}</option>)}</select></label>
          <label className="manager-form-wide">Address (optional)<input maxLength={1000} value={form.address} disabled={locked || retained} onChange={(event) => setForm({ ...form, address: event.target.value })} /></label>
          {details && <><h3 className="manager-form-wide">Location, instructions and new-job defaults</h3>{numericFields.map((field) => <label key={field.key}>{field.label}<input type="number" min={field.min} max={field.max} step={field.step} required={field.key === 'checkin_radius_m'} value={details.configuration[field.key] ?? ''} disabled={locked} onChange={(event) => setDetails({ ...details, configuration: { ...details.configuration, [field.key]: event.target.value === '' ? null : Number(event.target.value) } })} /></label>)}{textFields.map((field) => <label className="manager-form-wide" key={field.key}>{field.label}<textarea rows={2} maxLength={10000} value={details.configuration[field.key] ?? ''} disabled={locked} onChange={(event) => setDetails({ ...details, configuration: { ...details.configuration, [field.key]: event.target.value || null } })} /></label>)}</>}
          <p className="manager-context-note manager-form-wide">This edits only the native property record. Entry codes, Wi-Fi, room checklists, supply inventory, cleaner assignments and booking links are not overwritten. New property setup is incomplete until those existing configurations are ready.</p>
          {retained && <p className="manager-context-note manager-form-wide">Creation request ID: {form.requestId}. Inputs are retained to verify this same record after an uncertain save. Do not create a replacement record.</p>}
          <div className="manager-native-actions manager-form-wide"><button className="manager-button" disabled={locked || detailLoading}>{saving || busy ? 'Verifying property save…' : editing === 'edit' ? 'Save property details' : retained ? 'Verify same property request' : 'Save property'}</button></div>
        </>}
        {editing === 'archive' && <>{selected && <><div className="manager-notice manager-form-wide"><InfoIcon size={20} /><div><strong>Archive {selected.name}—keep its history</strong><p>{jobs.length} linked jobs and {reservations.length} linked reservations in this read (not an exhaustive count). Archival does not cancel them, unlink bookings or erase reports. Review upcoming work and existing booking settings first.</p></div></div><label className="manager-form-wide">Type “{selected.name}” to confirm<input autoComplete="off" value={confirmation} disabled={locked} onChange={(event) => setConfirmation(event.target.value)} /></label></>}
          <div className="manager-native-actions manager-form-wide"><button className="manager-button manager-button-danger" disabled={locked || loading || !!stateError || !selected || selected.id.toLowerCase() === PINNED_SETON_PROPERTY || selected.archivedAt !== null || confirmation.trim() !== selected.name}>{saving || busy ? 'Verifying archival…' : 'Archive property—not delete'}</button></div>
        </>}
      </form>
      <ErrorMessage message={error} />
    </div>}
  </section>;
}
