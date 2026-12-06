import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ArrowLeftIcon } from '@phosphor-icons/react';
import { BrandWordmark } from '../components/BrandWordmark';
import { CleaningApplications } from '../components/CleaningApplications';
import NativeCleanerWorkflow from '../cleaner/NativeCleanerWorkflow';
import AnalyzerPreview from '../analyzer/AnalyzerPreview';
import { createProductionAnalyzerClient } from '../analyzer/productionApi';
import type { LocalAnalyzerClient } from '../analyzer/contract';
import { ManagerWorkspace } from '../manager/ManagerWorkspace';
import { ManagerCleanDetail } from '../manager/ManagerCleanDetail';
import type { ManagerAdapter } from '../manager/model';
import { createInternalManagerAdapter } from './internalManagerAdapter';
import { requestFreshLocation, validateFreshLocation } from '../services/attendanceLocation';
import { bootstrapInternal, createInternalSdkFacade, createInternalTransport, INTERNAL_NAMESPACE, INTERNAL_SMS_BODY, InternalHttpError, internalShareUrl, persistInternalSession, readInternalInvite } from './internalClient';
import type { InternalBootstrap, InternalClock, InternalSession, InternalTransport } from './internalClient';
import '../workflow.css';
import '../cleaner/opsCleanerPortal.css';
import './internalTesting.css';

export interface InternalTestingPortalProps { registerNavigationGuard?: (guard: (() => boolean) | null) => void; navigate?: (path: string) => void }
type InternalGuard = (() => boolean) & { hasUnsavedChanges?: () => boolean };
type Runtime = { session: InternalSession; sdk: SupabaseClient; analyzer: LocalAnalyzerClient; manager: ManagerAdapter };
type SmsState = { to: string; status: 'sending' | 'queued' | 'sent' | 'uncertain' | 'refused'; detail: string };
const messageOf = (error: unknown) => error instanceof Error ? error.message : 'The internal test operation could not be confirmed.';
function smsStorageKey(id: string) { return `${INTERNAL_NAMESPACE}.sms:${id}`; }
function readSms(id: string): SmsState | null {
  const raw = localStorage.getItem(smsStorageKey(id));
  if (!raw) return null;
  const stored = JSON.parse(raw) as SmsState;
  if (!['sending', 'queued', 'sent', 'uncertain', 'refused'].includes(stored.status) || typeof stored.to !== 'string' || typeof stored.detail !== 'string') throw new Error('The preserved SMS outcome cannot be read. Do not send again until its actual delivery state is checked.');
  return stored.status === 'sending' ? { ...stored, status: 'uncertain', detail: 'A prior page closed while sending. Delivery is uncertain; this screen will not resend.' } : stored;
}
function smsOutcome(payload: unknown): { status: SmsState['status']; detail: string } {
  const outer = payload && typeof payload === 'object' ? payload as { data?: unknown; status?: unknown; error?: unknown } : {};
  if (outer.error) throw new Error(typeof outer.error === 'string' ? outer.error : 'The SMS response contained an error; delivery was not confirmed.');
  const data = (outer.data && typeof outer.data === 'object' ? outer.data : outer) as { status?: unknown };
  const status = typeof data.status === 'string' ? data.status.toLowerCase() : '';
  if (status === 'sent' || status === 'delivered') return { status: 'sent', detail: `The server reports ${status}. This screen does not independently verify the recipient's device.` };
  if (status === 'queued' || status === 'accepted') return { status: 'queued', detail: 'The server reports the test SMS queued/accepted. Delivery is not confirmed.' };
  return { status: 'uncertain', detail: 'The server acknowledged a request but did not confirm queued or sent status. Do not send it again blindly.' };
}

/** Internal invitations are server capabilities, never a production login or fake admin role. */
export default function InternalTestingPortal({ registerNavigationGuard, navigate }: InternalTestingPortalProps) {
  const configuration = useMemo<{ transport: InternalTransport | null; error: string }>(() => {
    try { return { transport: createInternalTransport(), error: '' }; } catch (error) { return { transport: null, error: messageOf(error) }; }
  }, []);
  const transport = configuration.transport;
  const [runtime, setRuntime] = useState<Runtime | null>(null), [clock, setClock] = useState<InternalClock | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState(configuration.error), [notice, setNotice] = useState('');
  const [view, setView] = useState<'home' | 'workflow' | 'analyzer' | 'manager'>('home'), [workflowSection, setWorkflowSection] = useState<string | null>(null), [analyzerMounted, setAnalyzerMounted] = useState(false), [managerMounted, setManagerMounted] = useState(false), [managerVersion, setManagerVersion] = useState(0);
  const [managerPath, setManagerPath] = useState('/clean/manager'), [now, setNow] = useState(Date.now());
  const [workflowNavigation, setWorkflowNavigation] = useState(0);
  const [busy, setBusy] = useState(''), [smsTo, setSmsTo] = useState(''), [smsConsent, setSmsConsent] = useState(false), [sms, setSms] = useState<SmsState | null>(null), [newTestAvailable, setNewTestAvailable] = useState(false);
  const linkKeyRef = useRef(''), runtimeRef = useRef<Runtime | null>(null), busyRef = useRef(''), alive = useRef(true), bootPromise = useRef<Promise<InternalBootstrap> | null>(null);
  const workflowGuard = useRef<InternalGuard | null>(null), analyzerGuard = useRef<InternalGuard | null>(null), managerGuard = useRef<InternalGuard | null>(null), detailGuard = useRef<InternalGuard | null>(null);
  runtimeRef.current = runtime;
  const registerWorkflow = useCallback((guard: (() => boolean) | null) => { workflowGuard.current = guard; }, []);
  const registerAnalyzer = useCallback((guard: (() => boolean) | null) => { analyzerGuard.current = guard; }, []);
  const registerManager = useCallback((guard: (() => boolean) | null) => { managerGuard.current = guard; }, []);
  const registerDetail = useCallback((guard: (() => boolean) | null) => { detailGuard.current = guard; }, []);
  const probe = useCallback(() => !!busyRef.current || [workflowGuard, analyzerGuard, managerGuard, detailGuard].some(ref => !!ref.current && (ref.current.hasUnsavedChanges?.() ?? true)), []);
  const guard = useCallback(() => {
    if (busyRef.current) { setError('Wait for the current internal session, clock, or SMS action to finish before leaving. No automatic retry will run.'); return false; }
    return [workflowGuard, analyzerGuard, managerGuard, detailGuard].every(ref => ref.current?.() ?? true);
  }, []);
  useEffect(() => {
    registerNavigationGuard?.(Object.assign(guard, { hasUnsavedChanges: probe }));
    const beforeUnload = (event: BeforeUnloadEvent) => { if (probe()) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', beforeUnload);
    return () => { registerNavigationGuard?.(null); window.removeEventListener('beforeunload', beforeUnload); };
  }, [registerNavigationGuard, guard, probe]);
  function acceptBootstrap(result: InternalBootstrap) {
    persistInternalSession(linkKeyRef.current, result.session);
    const sdk = createInternalSdkFacade(transport!, result.session);
    const next = { session: result.session, sdk, analyzer: createProductionAnalyzerClient({ client: sdk, jobId: result.session.job_id, cleanerId: result.session.cleaner_id }), manager: createInternalManagerAdapter(transport!, result.session) };
    let savedSms: SmsState | null;
    try { savedSms = readSms(result.session.id); }
    catch (failure) { savedSms = { to: '', status: 'uncertain', detail: messageOf(failure) }; }
    runtimeRef.current = next; setRuntime(next); setClock(result.clock); setSms(savedSms); setSmsTo(savedSms?.to ?? ''); setSmsConsent(false);
  }
  useEffect(() => {
    if (view !== 'manager') return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [view]);
  useEffect(() => {
    if (!runtime) return;
    let current = true;
    void runtime.sdk.from('jobs').select('id,status,submitted_at').eq('id', runtime.session.job_id).limit(1).maybeSingle().then(result => {
      if (current && !result.error && result.data?.id === runtime.session.job_id) setNewTestAvailable(!!result.data.submitted_at);
    }, failure => { if (current) setError(`${messageOf(failure)} Submission status could not be read; the six applications remain available.`); });
    return () => { current = false; };
  }, [runtime]);
  useEffect(() => {
    alive.current = true;
    let current = true;
    if (!transport) { setLoading(false); return () => { current = false; alive.current = false; }; }
    try {
      const invite = readInternalInvite(); linkKeyRef.current = invite.linkKey;
      // Reuse one in-flight bootstrap in React StrictMode; never double-create a visit.
      bootPromise.current ??= bootstrapInternal(transport, invite.linkKey, invite.session);
      busyRef.current = 'bootstrap';
      void bootPromise.current.then(result => { if (current) acceptBootstrap(result); }).catch(failure => { if (current) setError(`${messageOf(failure)} No applications were redirected to substitute data.`); }).finally(() => { if (current) { busyRef.current = ''; setLoading(false); } });
    } catch (failure) { setError(messageOf(failure)); setLoading(false); }
    return () => { current = false; alive.current = false; };
    // The invitation initializes once. Changing child views must not reset this job or its stores.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transport]);
  async function bootstrapAgain(fresh = false) {
    if (!transport || busyRef.current || (fresh && !guard())) return;
    busyRef.current = fresh ? 'new test' : 'session refresh'; setBusy(busyRef.current); setError('');
    try {
      if (!linkKeyRef.current) linkKeyRef.current = readInternalInvite().linkKey;
      const previous = fresh ? null : runtimeRef.current?.session ?? readInternalInvite().session;
      const result = await bootstrapInternal(transport, linkKeyRef.current, previous);
      if (!alive.current) return;
      if (!fresh && runtimeRef.current && result.session.id === runtimeRef.current.session.id && result.session.token === runtimeRef.current.session.token) {
        persistInternalSession(linkKeyRef.current, result.session); setClock(result.clock); setNotice('The server verified this internal session and refreshed its test timer. No job submission or SMS was repeated.');
      } else {
        if (fresh && runtimeRef.current && result.session.job_id === runtimeRef.current.session.job_id) throw new Error('The server did not return a fresh test job. Existing drafts and reports were not cleared.');
        runtimeRef.current?.manager.dispose?.();
        acceptBootstrap(result); setWorkflowSection(null); setAnalyzerMounted(false); setManagerMounted(false); setManagerPath('/clean/manager'); setView('home'); setNewTestAvailable(false); setNotice(fresh ? 'New server test job ready. Previous reports, receipts and originals are preserved in the shared Manager dashboard, available on other devices with this invitation.' : 'Internal test session verified. All six applications are available.');
      }
      setManagerVersion(value => value + 1);
      setLoading(false);
    } catch (failure) { if (alive.current) setError(messageOf(failure)); }
    finally { busyRef.current = ''; if (alive.current) setBusy(''); }
  }
  function openSection(path: string) {
    if (!runtime || !guard()) return;
    setWorkflowSection(path); setWorkflowNavigation(value => value + 1); setView('workflow');
  }
  function openAnalyzer() {
    if (!runtime || !guard()) return;
    setAnalyzerMounted(true); setView('analyzer');
  }
  function openManager(jobId?: string) {
    if (!runtime || !guard()) return;
    setManagerPath(jobId ? `/clean/manager/jobs/${encodeURIComponent(jobId)}` : '/clean/manager');
    setNow(Date.now()); setManagerMounted(true); setManagerVersion(value => value + 1); setView('manager');
  }
  function navigateManager(path: string) {
    if (!guard()) return;
    if (path === '/clean/manager' || path.startsWith('/clean/manager/')) { setManagerPath(path); setManagerVersion(value => value + 1); }
    else setError('This internal invitation stays within its shared test workspace. Production administration is separate.');
  }
  async function clockAction(kind: 'in' | 'out') {
    if (!runtime || !transport || busyRef.current) return;
    busyRef.current = `clock ${kind}`; setBusy(busyRef.current); setError(''); setNotice('');
    try {
      const gps = await requestFreshLocation(), fresh = validateFreshLocation(gps);
      if (!fresh.ok) throw fresh.error;
      const result = await transport.request<{ clock: InternalClock }>('clock', { kind, lat: fresh.value.latitude, lng: fresh.value.longitude, accuracy_m: fresh.value.accuracy, captured_at: new Date(fresh.value.capturedAt).toISOString() }, runtime.session.token);
      if (!result.clock || !['checked_in_at', 'checked_out_at'].every(key => result.clock[key as keyof InternalClock] === null || typeof result.clock[key as keyof InternalClock] === 'string')) throw new Error('The server did not return actual test clock timestamps.');
      if (alive.current) { setClock(result.clock); setManagerVersion(value => value + 1); setNotice('Clock saved with its actual server time and device-reported GPS. This is not independent physical attendance or geofence verification and does not gate any application.'); }
    } catch (failure) { if (alive.current) setError(`${messageOf(failure)} This clock action is not confirmed recorded. All six applications remain accessible. Refresh the session/clock to read actual timestamps before another action. No action was retried.`); }
    finally { busyRef.current = ''; if (alive.current) setBusy(''); }
  }
  async function sendSms() {
    if (!runtime || !transport || busyRef.current || (sms && sms.status !== 'refused')) return;
    const to = smsTo.trim();
    if (!/^\+[1-9]\d{7,14}$/.test(to) || !smsConsent) { setError('Enter an E.164 recipient (for example +1 followed by the number) and confirm permission to send this exact test message.'); return; }
    const sending: SmsState = { to, status: 'sending', detail: 'Explicit send in progress. Do not repeat this request.' };
    try { localStorage.setItem(smsStorageKey(runtime.session.id), JSON.stringify(sending)); }
    catch { setError('The device cannot preserve the SMS outcome. No SMS was sent; enable storage before sending.'); return; }
    busyRef.current = 'SMS send'; setBusy('SMS send'); setSms(sending); setError(''); setNotice('');
    let final: SmsState;
    try { final = { to, ...smsOutcome(await transport.request('sms', { to, consent: true }, runtime.session.token)) }; }
    catch (failure) {
      // Only explicit pre-send/validation refusals permit another send. 5xx or transport loss are uncertain.
      const refused = failure instanceof InternalHttpError && [400, 401, 403, 422, 429].includes(failure.status);
      final = { to, status: refused ? 'refused' : 'uncertain', detail: `${messageOf(failure)} ${refused ? 'The server refused this send.' : 'Delivery is uncertain. This screen will not send it again.'}` };
    }
    try { localStorage.setItem(smsStorageKey(runtime.session.id), JSON.stringify(final)); }
    catch { final = { ...final, status: 'uncertain', detail: `${final.detail} The final device receipt could not be saved. The preserved in-flight marker prevents a reload from resending.` }; }
    if (alive.current) setSms(final);
    busyRef.current = ''; if (alive.current) setBusy('');
  }
  async function copyInvite() {
    try { await navigator.clipboard.writeText(internalShareUrl(linkKeyRef.current)); setNotice('Complete internal invite copied, including its fragment. Anyone given this link can enter; share only with your authorized testers.'); }
    catch { setError('Clipboard access is unavailable. Copy the complete invite from the address bar, including everything after #.'); }
  }
  function goHome() { if (guard()) setView('home'); }
  return <div className="internal-testing-portal">
    {(view === 'home' || !runtime) && <main className="ops-worker-shell"><section className="cleaner-time-clock ops-worker-clock">
      <header className="time-clock-header"><BrandWordmark />{navigate && <button type="button" className="time-clock-profile" aria-label="Leave internal testing" disabled={!!busy || loading} onClick={() => { if (guard()) navigate('/clean'); }}><ArrowLeftIcon size={22} /></button>}</header>
      <p className="time-clock-eyebrow">INTERNAL TESTING · THE SETON SOCIAL</p><h1 className="internal-heading">Cleaning applications</h1><p className="internal-intro">No accounts, credentials or schedules required. Your test uses a separate server job at The Seton Social. Real files, notes and reports are saved when you explicitly send them. This is internal testing, not the official launch.</p>
      {loading && <p role="status">Opening your server-authorized internal test session…</p>}{!runtime && error && <p className="time-clock-error" role="alert">{error}</p>}{!runtime && !loading && transport && <button type="button" className="secondary-button" disabled={!!busy} onClick={() => void bootstrapAgain()}>Retry internal session</button>}
      {runtime && view === 'home' && <><CleaningApplications navigate={() => {}} production={{ analyzerAvailable: true, onAnalyzer: openAnalyzer, onSection: openSection, message: 'All six applications are available now. KDABRA uses the real Analyzer service; availability and test scope are verified by the server.' }} /><button type="button" className="secondary-button" onClick={() => openSection('finish')}>Review &amp; submit test clean</button></>}
    </section></main>}
    {runtime && managerMounted && <div hidden={view !== 'manager'}><ManagerWorkspace key={`manager:${runtime.session.id}`} path={managerPath} sourceMode="ops" adapter={runtime.manager} now={now} navigate={navigateManager} onExit={goHome} registerNavigationGuard={registerManager} internalTesting stateOnlyNavigation active={view === 'manager'} refreshVersion={managerVersion} renderDetail={(job, snapshot, refresh) => <ManagerCleanDetail key={job.id} job={job} snapshot={snapshot} adapter={runtime.manager} navigate={navigateManager} refresh={refresh} registerNavigationGuard={registerDetail} />} /></div>}
    {runtime && workflowSection && <div hidden={view !== 'workflow'}><NativeCleanerWorkflow key={`native:${runtime.session.id}`} client={runtime.sdk} jobId={runtime.session.job_id} cleanerId={runtime.session.cleaner_id} propertyId={runtime.session.property_id} internalTesting initialSection={workflowSection} initialSectionVersion={workflowNavigation} registerNavigationGuard={registerWorkflow} onBack={goHome} onFinished={() => { setNewTestAvailable(true); openManager(runtime.session.job_id); }} onAnalyzer={openAnalyzer} analyzerAvailable /></div>}
    {runtime && analyzerMounted && <div hidden={view !== 'analyzer'}><AnalyzerPreview key={`analyzer:${runtime.session.id}`} apiClient={runtime.analyzer} registerNavigationGuard={registerAnalyzer} onReturn={() => { if (guard()) setView(workflowSection ? 'workflow' : 'home'); }} /></div>}
    {runtime && <aside className="internal-tools-wrap"><section className="cleaner-time-clock ops-worker-clock internal-tools" aria-label="Internal test tools">
      {error && <p className="time-clock-error" role="alert">{error}</p>}{notice && <p className="flow-status" role="status">{notice}</p>}{busy && <p role="status">Confirming {busy}…</p>}
      <div className="flow-controls"><button type="button" className="secondary-button" disabled={!!busy} onClick={() => openManager()}>Manager dashboard</button><button type="button" className="text-button" disabled={!!busy} onClick={() => void copyInvite()}>Copy test invite</button>{view !== 'home' && <button type="button" className="text-button" onClick={goHome}>Back to all six applications</button>}</div>
      <details className="flow-record"><summary>Optional test clock · recorded time and GPS</summary><p>Clock in/out explicitly requests your current location and saves device-reported coordinates and accuracy with server time. We do not continuously track location. No application requires clocking in; denying location leaves all six available. Recorded GPS is not independent physical attendance or geofence verification.</p><p>Test clock in: {clock?.checked_in_at ?? 'Not recorded'}<br />Test clock out: {clock?.checked_out_at ?? 'Not recorded'}</p><div className="flow-controls"><button type="button" className="secondary-button" disabled={!!busy || !!clock?.checked_in_at} onClick={() => void clockAction('in')}>Test clock in · save GPS</button><button type="button" className="secondary-button" disabled={!!busy || !clock?.checked_in_at || !!clock?.checked_out_at} onClick={() => void clockAction('out')}>Test clock out · save GPS</button><button type="button" className="text-button" disabled={!!busy} onClick={() => void bootstrapAgain()}>Refresh session / clock</button></div></details>
      <details className="flow-record"><summary>Explicit SMS test</summary><p>This sends a real SMS only after your permission and explicit Send. The backend applies test rate limits.</p><p className="internal-sms-payload">Exact message: <q>{INTERNAL_SMS_BODY}</q></p><label className="flow-field"><span>Recipient · E.164</span><input type="tel" inputMode="tel" autoComplete="off" placeholder="+1…" value={smsTo} disabled={!!busy || (!!sms && sms.status !== 'refused')} onChange={event => setSmsTo(event.target.value)} /></label><label className="flow-check"><input type="checkbox" checked={smsConsent} disabled={!!busy || (!!sms && sms.status !== 'refused')} onChange={event => setSmsConsent(event.target.checked)} /><span>I have this recipient’s permission to send the exact internal test message above.</span></label><button type="button" className="secondary-button" disabled={!!busy || !smsConsent || !/^\+[1-9]\d{7,14}$/.test(smsTo.trim()) || (!!sms && sms.status !== 'refused')} onClick={() => void sendSms()}>Send this test SMS</button>{sms && <p role="status">SMS to {sms.to} · {sms.status}: {sms.detail}</p>}</details>
      {newTestAvailable && <button type="button" className="primary-button" disabled={!!busy} onClick={() => void bootstrapAgain(true)}>New test · keep previous report</button>}
      <p>Previous tests are in the shared Manager dashboard. It reads all records authorized by this invitation directly from the server, including tests made on other devices.</p>
      <p className="internal-footnote">Internal capabilities are separate from production sign-in. Keep this invite private. Saved device originals are not an online backup. Server errors are shown directly; no substitute AI results, reports or receipts are used.</p>
    </section></aside>}
  </div>;
}
