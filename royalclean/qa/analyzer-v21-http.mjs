// Actual HTTP calls to the supplied local gateway/SQL sandbox. No production endpoint.
import { createClient } from '@supabase/supabase-js';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const BASE = 'http://127.0.0.1:54329';
const JOB = '30000000-5a4d-0000-0000-000000000002'; // corrections job: separate from official smoke/browser job
const HOME = '20000000-5a4d-0000-0000-000000000001';
const ROOM = '21000000-5a4d-0000-0000-000000000002';
const OTHER_ROOM = '21000000-5a4d-0000-0000-000000000003';
const out = resolve('qa/analyzer-v21');
await mkdir(out, { recursive: true });
const result = { at: new Date().toISOString(), scope: 'Actual local HTTP gateway and SQL; supplied auth/storage/AI stand-ins, not deployed Supabase or real AI', checks: [], receipts: [], expected_home_id: HOME, expected_final_room: ROOM };
function check(name, truth) { result.checks.push({ name, pass: Boolean(truth) }); console.log(`${truth ? 'PASS' : 'FAIL'} ${name}`); if (!truth) throw Error(name); }
async function client(email) { const sb = createClient(BASE, 'sandbox-anon', { auth: { persistSession: false, autoRefreshToken: false } }); const { error } = await sb.auth.signInWithPassword({ email, password: 'sandbox-pass' }); if (error) throw error; return sb; }
async function call(sb, body) { const { data, error } = await sb.functions.invoke('cleaner-analyzer', { body }); if (!error) return { status: 200, ...data }; const response = error.context; return { status: response?.status, ...await response?.json() }; }
async function state() { return (await fetch(BASE + '/sandbox/state')).json(); }
const counts = s => ({ issues: s.issues.length, assessments: s.assessments.length, captures: s.captures.length, evidence: s.issue_evidence.length, notifications: s.notifications.length });
try {
  const sb = await client('casey@sandbox.test');
  const dana = await client('dana@sandbox.test');
  const practice = await client('practice@sandbox.test');
  const me = (await sb.auth.getUser()).data.user.id;
  const initial = await state();
  const before = counts(initial);
  const ctx = await call(sb, { action: 'context', job_id: JOB });
  check('corrections job uses authoritative linked-home rooms and 50 MiB video limit', ctx.home?.locked && ctx.rooms.some(x => x.id === ROOM) && ctx.limits?.max_mb?.video === 50);
  const req = crypto.randomUUID(), capture = crypto.randomUUID();
  const start = await call(sb, { action: 'start', job_id: JOB, request_id: req });
  check('started request receipt is durable', start.receipt?.state === 'open');
  check('repeated start preserves receipt', JSON.stringify((await call(sb, { action: 'start', job_id: JOB, request_id: req })).receipt) === JSON.stringify(start.receipt));
  const bytes = await readFile('qa/analyzer-v21/fixtures/public-icon-fixture.jpg');
  const path = `cleaning/${JOB}/${me}/${req}/${capture}.jpg`;
  check('valid original JPEG uploads through caller storage policy', !(await sb.storage.from('rs-media').upload(path, bytes, { contentType: 'image/jpeg', upsert: false })).error);
  const addBody = { action: 'add_media', request_id: req, capture_id: capture, kind: 'photo', content_type: 'image/jpeg', device_time: new Date().toISOString() };
  check('actual V2.1 add_media needs no asserted file size', (await call(sb, addBody)).receipt?.media.some(x => x.capture_id === capture));
  const analyze = { action: 'analyze', request_id: req, room_id: OTHER_ROOM, note: 'Sandbox recovery test #slow' };
  const pending = call(sb, analyze);
  await new Promise(r => setTimeout(r, 500));
  check('concurrent analysis is refused with retryable receipt', (await call(sb, analyze)).error?.code === 'IN_PROGRESS');
  const during = await call(sb, { action: 'status', request_id: req });
  check('in-flight request is recoverable by the same ID', during.receipt?.state === 'analyzing' && during.receipt.request_id === req);
  const analyzed = await pending;
  const recovered = await call(sb, { action: 'status', request_id: req });
  check('same-ID status recovers completed current analysis', analyzed.status === 200 && recovered.receipt?.state === 'analyzed' && recovered.receipt.analysis_current === true);
  check('cleaner response excludes management fields', !/"(?:cost|trade|technical_name|next_step|causes)"/.test(JSON.stringify(recovered)));
  const final = { room_id: ROOM, title: 'Corrected bathroom observation', description: 'Fictional test observation, not cleaning evidence.', category: 'appliance', urgency: 'low' };
  const submitBody = { action: 'submit', request_id: req, final, cleaner_disagrees: true, cleaner_note: 'Corrected location and urgency.' };
  const [a, b] = await Promise.all([call(sb, submitBody), call(sb, submitBody)]);
  check('concurrent submissions return one identical receipt', a.receipt?.state === 'submitted' && JSON.stringify(a.receipt) === JSON.stringify(b.receipt));
  result.receipts.push(a.receipt);
  const after = await state();
  const c = counts(after);
  check('one submission creates one issue/assessment/evidence/notification', c.issues === before.issues + 1 && c.assessments === before.assessments + 1 && c.evidence === before.evidence + 1 && c.notifications === before.notifications + 1);
  const observation = after.assessments.find(x => x.id === a.receipt.assessment_id);
  const captured = after.captures.find(x => x.id === capture);
  check('assessment and original capture use corrected authoritative room', observation?.room_id === ROOM && captured?.room_id === ROOM);
  check('original engine urgency remains separate from cleaner corrections', observation?.engine_urgency === 'moderate' && observation.cleaner_report?.urgency === 'low' && observation.cleaner_report?.disagrees === true);
  check('submission retry preserves same receipt and counts', JSON.stringify((await call(sb, submitBody)).receipt) === JSON.stringify(a.receipt) && JSON.stringify(counts(await state())) === JSON.stringify(c));
  check('another cleaner cannot recover the request', (await call(dana, { action: 'status', request_id: req })).error?.code === 'REQUEST_NOT_FOUND');
  check('submitted request refuses further original upload', !!(await sb.storage.from('rs-media').upload(`cleaning/${JOB}/${me}/${req}/${crypto.randomUUID()}.jpg`, bytes, { contentType: 'image/jpeg' })).error);
  // Cross-source duplicate: attach a new actual sandbox assessment to the issue above.
  const attachReq = crypto.randomUUID();
  await call(sb, { action: 'start', job_id: JOB, request_id: attachReq });
  const noteOnly = await call(sb, { action: 'analyze', request_id: attachReq, room_id: ROOM, note: 'Additional fictional evidence.' });
  check('observed limitation: notes-only refused without consuming attempt', noteOnly.error?.code === 'MEDIA_NOT_READY' && noteOnly.error.receipt?.analysis_attempts === 0);
  const attachCapture = crypto.randomUUID();
  await sb.storage.from('rs-media').upload(`cleaning/${JOB}/${me}/${attachReq}/${attachCapture}.jpg`, bytes, { contentType: 'image/jpeg', upsert: false });
  await call(sb, { ...addBody, request_id: attachReq, capture_id: attachCapture });
  check('same request can continue after adding real visual media', (await call(sb, { action: 'analyze', request_id: attachReq, room_id: ROOM, note: 'Additional fictional evidence.' })).receipt?.state === 'analyzed');
  const attachment = await call(sb, { action: 'submit', request_id: attachReq, final, attach_to_issue_id: a.receipt.issue_id });
  result.receipts.push(attachment.receipt);
  check('existing issue attachment creates no second issue', attachment.receipt?.attached_to_existing === true && (await state()).issues.length === c.issues);
  // Fail-closed actual job change; restore only the local sandbox state we changed.
  await fetch(BASE + '/sandbox/job', { method: 'POST', body: JSON.stringify({ job_id: JOB, status: 'awaiting_qc' }) });
  try {
    check('ended clean rejects new request', (await call(sb, { action: 'start', job_id: JOB, request_id: crypto.randomUUID() })).error?.code === 'JOB_NOT_ACTIVE');
    check('ended clean permits historical receipts', (await call(sb, { action: 'receipts', job_id: JOB })).receipts?.some(x => x.request_id === req));
  } finally { await fetch(BASE + '/sandbox/job', { method: 'POST', body: JSON.stringify({ job_id: JOB, status: 'corrections_required' }) }); }
  const prePractice = counts(await state());
  const practiceJob = '30000000-5a4d-0000-0000-000000000004';
  const practiceContext = await call(practice, { action: 'context', job_id: practiceJob });
  check('actual practice account returns only practice context', practiceContext.practice === true && !practiceContext.home && !practiceContext.rooms);
  const practiceAnalysis = await call(practice, { action: 'analyze', job_id: practiceJob });
  check('practice returns sample without a request receipt', practiceAnalysis.practice === true && !practiceAnalysis.receipt && practiceAnalysis.analysis?.condition?.includes('Practice'));
  check('practice creates no rows or alerts', JSON.stringify(counts(await state())) === JSON.stringify(prePractice));
  await writeFile(out + '/http-state.json', JSON.stringify(await state(), null, 2) + '\n');
} catch (error) {
  result.error = String(error);
  process.exitCode = 1;
} finally {
  result.passed = result.checks.filter(x => x.pass).length;
  result.failed = result.checks.filter(x => !x.pass).length;
  await writeFile(out + '/http-results.json', JSON.stringify(result, null, 2) + '\n');
}
