import { useEffect, useRef, useState } from 'react';
import type { ManagerResult, ManagerSnapshot } from './model';
import type { NativeCleanerEdit, NativeCleanerState, NativeManagementAdapter } from './nativeManagement';

type Mutate = (operation: () => Promise<ManagerResult<ManagerSnapshot>>) => Promise<ManagerResult<ManagerSnapshot>>;
interface Props {
  management: NativeManagementAdapter; people: NativeCleanerState[]; selected: NativeCleanerState | null;
  revision: ManagerSnapshot['revision']; loading: boolean; readError: string; locked: boolean; stale: boolean;
  mutate: Mutate; onSelect(id: string): void; onRefresh(): void; onSaving(value: boolean): void;
  onSaved(name: string): void;
}
/** Existing admin facade only; never constructs a client or writes a separate account/directory record. */
export function AccountDetailsControls({ management, people, selected, revision, loading, readError, locked, stale, mutate, onSelect, onRefresh, onSaving, onSaved }: Props) {
  const [form, setForm] = useState({ full_name: '', email: '', phone: '' });
  const [opened, setOpened] = useState<{ id: string; updatedAt: string; revision: ManagerSnapshot['revision'] } | null>(null);
  const [error, setError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const mounted = useRef(true), submitting = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    setOpened(null);
    if (!selected || stale || loading || readError) return;
    setForm({ full_name: selected.name, email: selected.email || '', phone: selected.phone || '' });
    setOpened({ id: selected.id, updatedAt: selected.updatedAt, revision });
  }, [selected, revision, stale, loading, readError]);
  const current = !!selected && opened?.id === selected.id && opened.updatedAt === selected.updatedAt && opened.revision === revision;
  const changes: NativeCleanerEdit['changes'] = {};
  if (selected) {
    if (form.full_name.trim() !== selected.name) changes.full_name = form.full_name.trim();
    if (form.email.trim().toLowerCase() !== (selected.email || '')) changes.email = form.email.trim().toLowerCase();
    if ((form.phone.trim() || null) !== selected.phone) changes.phone = form.phone.trim() || null;
  }
  const blocked = locked || stale || loading || !!readError || uncertain || !current || !management.editCleaner;
  async function save() {
    if (blocked || !selected || submitting.current || !Object.keys(changes).length) return;
    if (!window.confirm(`Save only the changed profile details for “${selected.name}”?\n\nAccount UUID: ${selected.id}\nChanged fields: ${Object.keys(changes).join(', ')}\n\n${changes.email !== undefined ? 'The account’s actual sign in email will change. No invitation or recovery email is sent automatically.\n\n' : ''}The same identity, role, test flag, access state, pay settings and linked history are retained. The backend does not offer an atomic profile revision guard; current state is checked immediately before saving.`)) return;
    submitting.current = true; onSaving(true); setError('');
    try {
      const result = await mutate(() => management.editCleaner!({ cleanerId: selected.id, expectedUpdatedAt: selected.updatedAt, changes }));
      if (!mounted.current) return;
      if (!result.ok) {
        setUncertain(result.code !== 'validation');
        setError(`${result.error} Refresh and verify this same account UUID before another save. No automatic retry runs.`);
        return;
      }
      onSaved(changes.full_name || selected.name);
    } catch {
      if (mounted.current) { setUncertain(true); setError('Account details save could not be confirmed. Verify this same account UUID before another action. No automatic retry runs.'); }
    } finally { submitting.current = false; if (mounted.current) onSaving(false); }
  }
  return <form className="manager-manual-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
    <p className="manager-context-note manager-form-wide">Edit the existing cleaner’s name, sign in email and phone. Only changed fields are sent through shared account management. No new account or directory table is created. The shared directory card reads these same profile details. No invitation, reset, personal link or message is sent automatically.</p>
    {!management.editCleaner && <p className="manager-context-note manager-form-wide" role="status">Details editing is unavailable until the existing active admin facade supports it.</p>}
    {loading ? <p role="status">Reading current cleaner details…</p> : <label className="manager-form-wide">Cleaner to edit<select value={selected?.id || ''} disabled={locked || !!readError || uncertain} onChange={(event) => { onSelect(event.target.value); setError(''); }}><option value="">Choose a cleaner</option>{people.map((person) => <option key={person.id} value={person.id}>{person.name} · {person.email || person.id}</option>)}</select></label>}
    {selected && current && <>
      <p className="manager-context-note manager-form-wide">Account UUID: {selected.id} · checked revision: {selected.updatedAt}. Role, test flag and pay fields are not editable here.</p>
      <label>Full name<input required maxLength={200} autoComplete="name" value={form.full_name} disabled={blocked} onChange={(event) => setForm({ ...form, full_name: event.target.value })} /></label>
      <label>Sign in email<input required maxLength={320} type="email" autoComplete="email" value={form.email} disabled={blocked} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label>
      <label>Phone (optional)<input maxLength={100} type="tel" autoComplete="tel" value={form.phone} disabled={blocked} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
    </>}
    {(readError || error) && <p className="manager-form-error manager-form-wide" role="alert">{readError || error}</p>}
    <div className="manager-native-actions manager-form-wide">
      <button className="manager-button" disabled={blocked || !Object.keys(changes).length}>{submitting.current ? 'Verifying account details…' : 'Save changed cleaner details'}</button>
      <button type="button" className="manager-button manager-button-quiet" disabled={locked || loading} onClick={() => { setOpened(null); setError(''); setUncertain(false); onRefresh(); }}>Refresh current account details</button>
    </div>
  </form>;
}
