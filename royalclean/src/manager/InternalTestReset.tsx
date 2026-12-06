import { useEffect, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import './internalTestReset.css';

type ResetRow = { schema: string; table: string; key: Record<string, string>; name: string; row_hash: string };
type ResetObject = { bucket: string; path: string; id: string; row_hash: string; size_bytes?: number };
type ResetBlocker = { code: string; table: string; key?: Record<string, string>; message: string; path?: string; bucket?: string; constraint?: string };
type TextLog = { session_id: string; attempt_id: string; ordinal: number; at: string; state: string; row_hash: string };
export type InternalResetManifest = {
  version: 1; actor_id: string; generated_at: string; expires_at: string; hash: string;
  inventory: { rows: ResetRow[]; objects: ResetObject[]; text_test_logs: TextLog[]; blockers: ResetBlocker[] };
  counts: Record<string, number>; blockers: ResetBlocker[]; warnings: string[];
};
type Outcome = { ok: boolean; partial?: boolean; message?: string; freeze_id?: string; [key: string]: unknown };
type Props = { client: SupabaseClient; onReset: () => void; onDirtyChange?: (dirty: boolean) => void };
const CONFIRMATION = 'RESET INTERNAL TESTS';
const HASH = /^[0-9a-f]{64}$/;
const REQUIRED = ['jobs', 'photos', 'issues', 'supply_runs', 'cleaner_analyzer_requests', 'cleaner_analyzer_media', 'rs_captures', 'rs_observations', 'properties', 'rs_properties', 'templates', 'reference_photos', 'tenouttaten_internal_links', 'tenouttaten_internal_sessions', 'tenouttaten_internal_uploads'];
function object(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value); }
function manifest(value: unknown): InternalResetManifest {
  if (!object(value) || value.version !== 1 || typeof value.actor_id !== 'string' || typeof value.hash !== 'string' || !HASH.test(value.hash) || typeof value.generated_at !== 'string' || typeof value.expires_at !== 'string' || !Number.isFinite(Date.parse(value.expires_at)) || !object(value.inventory) || !object(value.counts) || !Array.isArray(value.blockers) || !Array.isArray(value.warnings) || !value.warnings.every(v => typeof v === 'string')) throw new Error('OPS returned an incomplete reset manifest. No reset is available.');
  const i = value.inventory;
  if (!Array.isArray(i.rows) || !Array.isArray(i.objects) || !Array.isArray(i.text_test_logs) || !Array.isArray(i.blockers)) throw new Error('OPS did not return the complete native reset inventory.');
  for (const r of i.rows) if (!object(r) || r.schema !== 'public' || typeof r.table !== 'string' || !object(r.key) || typeof r.name !== 'string' || typeof r.row_hash !== 'string' || !HASH.test(r.row_hash)) throw new Error('A native reset inventory row could not be verified.');
  for (const r of i.objects) if (!object(r) || typeof r.bucket !== 'string' || typeof r.path !== 'string' || typeof r.id !== 'string' || typeof r.row_hash !== 'string' || !HASH.test(r.row_hash)) throw new Error('An exact reset storage pointer could not be verified.');
  for (const r of [...value.blockers, ...i.blockers]) if (!object(r) || typeof r.code !== 'string' || typeof r.table !== 'string' || typeof r.message !== 'string') throw new Error('A reset dependency blocker could not be read.');
  for (const r of i.text_test_logs) if (!object(r) || typeof r.session_id !== 'string' || typeof r.attempt_id !== 'string' || typeof r.row_hash !== 'string') throw new Error('An internal text-test log could not be verified.');
  for (const [table, count] of Object.entries(value.counts)) {
    const actual = table === 'storage_objects' ? i.objects.length : table === 'text_test_logs' ? i.text_test_logs.length : i.rows.filter((r: ResetRow) => r.table === table).length;
    if (typeof count !== 'number' || count !== actual) throw new Error('Reset manifest counts do not match its exact inventory. Request a fresh preview.');
  }
  return value as InternalResetManifest;
}
async function invoke(client: SupabaseClient, body: Record<string, unknown>): Promise<unknown> {
  const result = await client.functions.invoke('tenouttaten-internal', { body });
  if (result.error) {
    let detail: unknown;
    try { detail = await result.error.context?.json?.(); } catch { /* Use the actual SDK error if no structured response exists. */ }
    if (object(detail) && detail.partial === true) return detail;
    if (object(detail) && object(detail.data) && detail.data.partial === true) return detail.data;
    const message = object(detail) && typeof detail.message === 'string' ? detail.message : object(detail) && object(detail.error) && typeof detail.error.message === 'string' ? detail.error.message : result.error.message;
    throw new Error(message || 'OPS did not confirm the reset request. No automatic retry was attempted.');
  }
  const response: unknown = result.data;
  if (object(response) && response.error) {
    if (object(response.data) && response.data.partial === true) return response.data;
    throw new Error(object(response.error) && typeof response.error.message === 'string' ? response.error.message : 'OPS refused the reset request.');
  }
  return object(response) && 'data' in response ? response.data : response;
}
async function assertAdmin(client: SupabaseClient): Promise<string> {
  const auth = await client.auth.getUser();
  if (auth.error || !auth.data.user) throw new Error('Sign in with your actual OPS administrator account.');
  const profile = await client.from('profiles').select('id,role,active').eq('id', auth.data.user.id).limit(1).maybeSingle();
  const admin = await client.rpc('is_admin');
  if (profile.error || profile.data?.role !== 'admin' || profile.data?.active !== true || admin.error || admin.data !== true) throw new Error('An active OPS administrator is required. An internal invitation does not grant reset access.');
  return auth.data.user.id;
}

/** Mount only with the real authenticated OPS SDK, never the internal invitation facade. */
export function InternalTestReset({ client, onReset, onDirtyChange }: Props) {
  const [preview, setPreview] = useState<InternalResetManifest | null>(null);
  const [reviewed, setReviewed] = useState<Record<string, boolean>>({});
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const dirty = busy || !!preview && !outcome;
  useEffect(() => {
    onDirtyChange?.(dirty);
    const unload = (event: BeforeUnloadEvent) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', unload);
    return () => { onDirtyChange?.(false); window.removeEventListener('beforeunload', unload); };
  }, [dirty, onDirtyChange]);
  const rows = preview?.inventory.rows ?? [];
  const tables = [...new Set([...REQUIRED, ...rows.map(r => r.table)])].sort();
  const categories = [...tables, 'storage_objects', 'text_test_logs'];
  const blockers = preview ? [...preview.blockers, ...preview.inventory.blockers].filter((b, index, all) => all.findIndex(x => JSON.stringify(x) === JSON.stringify(b)) === index) : [];
  const expired = !!preview && Date.parse(preview.expires_at) <= Date.now();
  const canConfirm = !!preview && !busy && !outcome && !expired && blockers.length === 0 && typed === CONFIRMATION && reviewed.consequences && categories.every(c => reviewed[c]);
  async function loadPreview() {
    if (busy) return;
    setBusy(true); setError(''); setPreview(null); setReviewed({}); setTyped(''); setOutcome(null);
    try {
      const actor = await assertAdmin(client);
      const next = manifest(await invoke(client, { action: 'admin_reset_preview' }));
      if (next.actor_id !== actor) throw new Error('Reset preview belongs to a different administrator. Sign in again.');
      setPreview(next);
    } catch (e) { setError(e instanceof Error ? e.message : 'Actual reset preview failed. No successful empty inventory is assumed.'); }
    finally { setBusy(false); }
  }
  async function confirmReset() {
    if (!canConfirm || !preview) return;
    setBusy(true); setError('');
    try {
      const actor = await assertAdmin(client);
      if (actor !== preview.actor_id || Date.parse(preview.expires_at) <= Date.now()) throw new Error('Administrator or preview expiry changed. Request a new preview.');
      const result = await invoke(client, { action: 'admin_reset_confirm', manifest: preview, confirmation: typed });
      if (!object(result) || typeof result.ok !== 'boolean') throw new Error('Reset outcome is uncertain. Do not retry automatically. Inspect OPS before requesting another preview.');
      const actual = result as Outcome;
      setOutcome(actual); setTyped('');
      if (actual.ok && actual.partial !== true) onReset();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Reset outcome could not be confirmed.';
      setError(`${message} No automatic retry was attempted. If freeze or storage deletion started, links may remain frozen; inspect the actual server state before any new approval.`);
      setOutcome({ ok: false, partial: true, message: 'Request outcome is unconfirmed. This is not a claim that deletion occurred or that nothing changed.' });
    } finally { setBusy(false); }
  }
  function ack(category: string, label: string) { return <label className="internal-reset-ack"><input type="checkbox" checked={!!reviewed[category]} disabled={busy || !!outcome} onChange={e => setReviewed(old => ({ ...old, [category]: e.target.checked }))} />{label}</label>; }
  return <section className="internal-reset" aria-labelledby="internal-reset-heading">
    <h3 id="internal-reset-heading">Internal test cleanup</h3>
    <p>Only positively mapped shared OPS internal tests are eligible. Preview does not delete anything. Real properties, Hospitable bookings, business history, shared templates and the service account are protected.</p>
    {!preview && <button type="button" disabled={busy} onClick={() => void loadPreview()}>{busy ? 'Reading actual inventory…' : 'Reset internal tests'}</button>}
    {error && <p role="alert" className="internal-reset-error">{error}</p>}
    {preview && <>
      <p><strong>Actual shared OPS inventory</strong> · Generated {new Date(preview.generated_at).toLocaleString()} · Expires {new Date(preview.expires_at).toLocaleString()}</p>
      <p className="internal-reset-hash">Manifest SHA-256: <code>{preview.hash}</code></p>
      <div className="internal-reset-warning"><h4>Consequences</h4><ul>{preview.warnings.map(w => <li key={w}>{w}</li>)}</ul></div>
      {blockers.length > 0 && <div role="alert" className="internal-reset-warning"><h4>Reset blocked — nothing may be deleted</h4>{blockers.map((b, index) => <p key={index}><strong>{b.code} · {b.table}</strong><br />{JSON.stringify(b.key ?? {})} {b.path ?? ''}<br />{b.message}{b.constraint && <><br />Constraint: {b.constraint}</>}</p>)}</div>}
      <div className="internal-reset-inventory">{tables.map(table => {
        const actualRows = rows.filter(r => r.table === table);
        return <details key={table} open><summary>{table} · {actualRows.length} actual row(s)</summary>
          {actualRows.length === 0 ? <p>No rows in this manifest.</p> : <ul>{actualRows.map(r => <li key={JSON.stringify(r.key)}><strong>{r.name}</strong><br /><code>{JSON.stringify(r.key)}</code><br /><small>Fingerprint: {r.row_hash}</small></li>)}</ul>}
          {ack(table, `I reviewed every listed ${table} row (${actualRows.length}).`)}
        </details>;
      })}
      <details open><summary>Private storage objects · {preview.inventory.objects.length} actual object(s)</summary>{preview.inventory.objects.length ? <ul>{preview.inventory.objects.map(o => <li key={o.id}><code>{o.bucket}/{o.path}</code><br />Object ID: {o.id}<br /><small>Fingerprint: {o.row_hash}</small></li>)}</ul> : <p>No stored objects in this manifest. Missing files are not counted as deleted files.</p>}{ack('storage_objects', 'I reviewed every exact bucket, path and storage object ID.')}</details>
      <details open><summary>Internal text-test logs · {preview.inventory.text_test_logs.length} actual attempt(s)</summary>{preview.inventory.text_test_logs.length ? <ul>{preview.inventory.text_test_logs.map(l => <li key={`${l.session_id}:${l.ordinal}`}><code>{l.session_id} / {l.attempt_id}</code><br />{l.at} · {l.state ?? 'claimed'}<br /><small>Fingerprint: {l.row_hash}</small></li>)}</ul> : <p>No internal text-test attempts in this manifest. Provider delivery history is not deleted.</p>}{ack('text_test_logs', 'I reviewed the actual session text-test log inventory.')}</details></div>
      {ack('consequences', 'I reviewed every category and the consequences. Old invitations will stop working; the removed Seton test setup will not be automatically restored.')}
      {expired && <p role="alert">This preview expired. Request a fresh inventory and review it again.</p>}
      {!outcome && <><label className="internal-reset-confirm">Type <strong>{CONFIRMATION}</strong><input autoComplete="off" spellCheck={false} value={typed} disabled={busy || blockers.length > 0} onChange={e => setTyped(e.target.value)} /></label><div className="internal-reset-actions"><button type="button" disabled={!canConfirm} onClick={() => void confirmReset()}>{busy ? 'Waiting for actual OPS outcome…' : 'Reset internal tests'}</button><button type="button" disabled={busy} onClick={() => { setPreview(null); setTyped(''); setReviewed({}); }}>Close without resetting</button></div></>}
      {!outcome && <button type="button" disabled={busy} onClick={() => void loadPreview()}>Request a fresh preview</button>}
    </>}
    {outcome && <div role="status" className="internal-reset-warning"><h4>{outcome.ok && !outcome.partial ? 'Exact reset confirmed by OPS' : 'Partial or unconfirmed outcome — inspect before further action'}</h4><p>{outcome.message}</p><pre>{JSON.stringify(outcome, null, 2)}</pre><p>No automatic retry is performed. This development component is not proof of a published deployment.</p></div>}
  </section>;
}
export default InternalTestReset;
