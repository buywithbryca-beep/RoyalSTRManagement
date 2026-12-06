// Continue the retained real HTTP run; never reset sandbox or recreate committed requests.
import { createClient } from '@supabase/supabase-js';
import { readFile, writeFile } from 'node:fs/promises';
const base = 'http://127.0.0.1:54329', out = 'qa/analyzer-v21';
const original = JSON.parse(await readFile(out + '/http-initial-results.json', 'utf8'));
const result = { ...original, checks: original.checks.filter(x => x.pass), receipts: original.receipts.filter(Boolean), continued_at: new Date().toISOString(), initial_harness_failure: original.error, backend_limitation: 'Actual SQL requires registered photo/video; notes-only and voice-only return MEDIA_NOT_READY before attempts.' };
delete result.error;
const JOB = '30000000-5a4d-0000-0000-000000000002', ROOM = '21000000-5a4d-0000-0000-000000000002';
const state = async () => (await fetch(base + '/sandbox/state')).json();
function check(name, truth) { result.checks.push({ name, pass: Boolean(truth) }); console.log(`${truth ? 'PASS' : 'FAIL'} ${name}`); if (!truth) throw Error(name); }
const sb = createClient(base, 'sandbox-anon', { auth: { persistSession: false } });
const { data: auth, error } = await sb.auth.signInWithPassword({ email: 'casey@sandbox.test', password: 'sandbox-pass' }); if (error) throw error;
async function call(client, body) { const { data, error } = await client.functions.invoke('cleaner-analyzer', { body }); return error ? { status: error.context.status, ...await error.context.json() } : data; }
try {
  const initial = await state();
  const open = initial.requests.find(x => x.job_id === JOB && x.state === 'open' && x.analysis_attempts === 0);
  if (!open) throw Error('No matching preserved open request; refusing to allocate replacement.');
  const req = open.id;
  const rejected = await call(sb, { action: 'analyze', request_id: req, room_id: ROOM, note: 'Additional fictional evidence.' });
  check('notes-only restriction is observed with no analysis attempt', rejected.error?.code === 'MEDIA_NOT_READY' && rejected.error.receipt.analysis_attempts === 0);
  const capture = crypto.randomUUID();
  const bytes = await readFile(out + '/fixtures/public-icon-fixture.jpg');
  check('same request accepts real JPEG for supported attachment', !(await sb.storage.from('rs-media').upload(`cleaning/${JOB}/${auth.user.id}/${req}/${capture}.jpg`, bytes, { contentType: 'image/jpeg', upsert: false })).error);
  await call(sb, { action: 'add_media', request_id: req, capture_id: capture, kind: 'photo', content_type: 'image/jpeg' });
  const analyzed = await call(sb, { action: 'analyze', request_id: req, room_id: ROOM, note: 'Additional fictional evidence.' });
  check('same-ID analysis proceeds after genuine visual media', analyzed.receipt?.state === 'analyzed');
  const attachment = await call(sb, { action: 'submit', request_id: req, final: { room_id: ROOM, title: 'Additional observation', description: 'Fictional added evidence.', category: 'maintenance', urgency: 'low' }, attach_to_issue_id: result.receipts[0].issue_id });
  result.receipts.push(attachment.receipt);
  const after = await state();
  check('attachment returns actual existing issue receipt with no second issue', attachment.receipt?.attached_to_existing === true && attachment.receipt.issue_id === result.receipts[0].issue_id && after.issues.length === initial.issues.length);
  check('attachment adds one assessment/evidence/alert', after.assessments.length === initial.assessments.length + 1 && after.issue_evidence.length === initial.issue_evidence.length + 1 && after.notifications.length === initial.notifications.length + 1);
  await fetch(base + '/sandbox/job', { method: 'POST', body: JSON.stringify({ job_id: JOB, status: 'awaiting_qc' }) });
  try {
    check('ended job rejects new request', (await call(sb, { action: 'start', job_id: JOB, request_id: crypto.randomUUID() })).error?.code === 'JOB_NOT_ACTIVE');
    check('ended job permits historical receipts', (await call(sb, { action: 'receipts', job_id: JOB })).receipts?.some(x => x.request_id === req));
  } finally { await fetch(base + '/sandbox/job', { method: 'POST', body: JSON.stringify({ job_id: JOB, status: 'corrections_required' }) }); }
  const practice = createClient(base, 'sandbox-anon', { auth: { persistSession: false } });
  await practice.auth.signInWithPassword({ email: 'practice@sandbox.test', password: 'sandbox-pass' });
  const pj = '30000000-5a4d-0000-0000-000000000004', pre = await state();
  const ctx = await call(practice, { action: 'context', job_id: pj });
  check('practice context exposes no home or rooms', ctx.practice === true && !ctx.home && !ctx.rooms);
  const sample = await call(practice, { action: 'analyze', job_id: pj });
  check('practice returns clearly marked sample with no receipt', sample.practice === true && !sample.receipt && sample.analysis.condition.includes('Practice'));
  check('server practice creates no rows or alerts', JSON.stringify(await state()) === JSON.stringify(pre));
  await writeFile(out + '/http-state.json', JSON.stringify(await state(), null, 2) + '\n');
} catch (error) { result.error = String(error); process.exitCode = 1; }
finally { result.passed = result.checks.filter(x => x.pass).length; result.failed = result.checks.filter(x => !x.pass).length; await writeFile(out + '/http-results.json', JSON.stringify(result, null, 2) + '\n'); }
