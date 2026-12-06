// Smoke test of the sandbox with the official Supabase client, the way TenOuttaTen calls it.
// Run while the sandbox is up: deno run -A smoke.ts   (exits non zero on any failure)
import { createClient } from 'npm:@supabase/supabase-js@2'
const URL_ = Deno.env.get('SANDBOX_URL') ?? 'http://localhost:54329'
const JOB = '30000000-5a4d-0000-0000-000000000001', PRACTICE_JOB = '30000000-5a4d-0000-0000-000000000004'
let n = 0
const ok = (c: unknown, m: string) => { if (!c) { console.error('FAILED:', m); Deno.exit(1) } n++; console.log('ok', m) }
const client = (email: string) => { const sb = createClient(URL_, 'sandbox-anon', { auth: { persistSession: false } }); return sb.auth.signInWithPassword({ email, password: 'sandbox-pass' }).then(({ error }) => { if (error) throw error; return sb }) }
// deno-lint-ignore no-explicit-any
async function call(sb: any, body: Record<string, unknown>) {
  const { data, error } = await sb.functions.invoke('cleaner-analyzer', { body })
  if (error) { const b = await error.context?.json?.().catch(() => null); return { status: error.context?.status, ...b } }
  return { status: 200, ...data }
}
const casey = await client('casey@sandbox.test'), practice = await client('practice@sandbox.test'), dana = await client('dana@sandbox.test')
const ctx = await call(casey, { action: 'context', job_id: JOB })
ok(ctx.home?.name === 'Sandbox Condo' && ctx.rooms.length === 4, 'context: locked home and rooms')
const KITCHEN = '72000000-5a4d-0001-0000-000000000002', BATHS = '72000000-5a4d-0001-0000-000000000003', ENSUITE = '21000000-5a4d-0000-0000-000000000004'
ok(ctx.sections?.length === 5 && ctx.sections[1].rooms[0].name === 'Kitchen' && ctx.sections[2].rooms.length === 2 && ctx.sections[0].rooms.length === 0, 'context: checklist sections with their verified rooms')
ok((await call(practice, { action: 'context', job_id: PRACTICE_JOB })).practice === true, 'practice context')
ok((await call(practice, { action: 'analyze', job_id: PRACTICE_JOB })).analysis?.summary?.includes('practice'), 'practice analyze: sample')
const req = crypto.randomUUID(), p1 = crypto.randomUUID(), p2 = crypto.randomUUID()
ok((await call(casey, { action: 'start', job_id: JOB, request_id: req })).receipt?.state === 'open', 'start')
const me = (await casey.auth.getUser()).data.user!.id
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
ok(!(await casey.storage.from('rs-media').upload(`cleaning/${JOB}/${me}/${req}/${p1}.jpg`, new Blob([jpg], { type: 'image/jpeg' }))).error, 'upload as Blob (multipart)')
ok(!(await casey.storage.from('rs-media').upload(`cleaning/${JOB}/${me}/${req}/${p2}.jpg`, jpg, { contentType: 'image/jpeg' })).error, 'upload as bytes')
const danaId = (await dana.auth.getUser()).data.user!.id
ok(!!(await dana.storage.from('rs-media').upload(`cleaning/${JOB}/${danaId}/${req}/${crypto.randomUUID()}.jpg`, jpg, { contentType: 'image/jpeg' })).error, 'another cleaner cannot upload to this clean')
ok(!!(await casey.storage.from('rs-media').upload(`cleaning/${JOB}/${me}/${req}/${crypto.randomUUID()}.heic`, jpg, { contentType: 'image/heic' })).error, 'HEIC refused')
ok((await call(casey, { action: 'add_media', request_id: req, capture_id: p1, kind: 'photo', content_type: 'image/jpeg' })).receipt?.media.length === 1, 'add_media')
const a = await call(casey, { action: 'analyze', request_id: req, job_section_id: KITCHEN, note: 'Drip under the sink' })
ok(a.status === 200 && a.analysis?.cleaner_guidance?.safe_steps?.length === 2, 'analyze')
ok(!/cost|trade|technical_name|next_step|plumber/i.test(JSON.stringify(a)), 'no management fields in the cleaner response')
ok(a.open_issues?.some((i: { title: string }) => i.title.includes('Bathroom fan')), 'open issues listed')
ok((await call(casey, { action: 'add_media', request_id: req, capture_id: p2, kind: 'photo', content_type: 'image/jpeg' })).receipt?.analysis_current === false, 'new photo makes the analysis out of date')
ok((await call(casey, { action: 'submit', request_id: req, final: { title: 'x' } })).error?.code === 'WRONG_STATE', 'submit refused until analyzed again')
ok((await call(casey, { action: 'analyze', request_id: req, job_section_id: BATHS, room_id: '21000000-5a4d-0000-0000-000000000001' })).error?.code === 'INVALID_REQUEST', 'a room outside the section is refused')
ok((await call(casey, { action: 'analyze', request_id: req, job_section_id: BATHS })).status === 200, 'analyze again, Bathrooms section')
const s = await call(casey, { action: 'submit', request_id: req, final: { title: 'Sink drain dripping', description: 'Towel under it', urgency: 'before_next_guest', room_id: ENSUITE }, cleaner_disagrees: true })
ok(s.receipt?.state === 'submitted' && s.receipt.issue_id && s.receipt.assessment_id, 'submit')
ok(JSON.stringify((await call(casey, { action: 'submit', request_id: req, final: { title: 'again' } })).receipt) === JSON.stringify(s.receipt), 'repeat submit: same receipt')
ok((await call(dana, { action: 'status', request_id: req })).error?.code === 'REQUEST_NOT_FOUND', 'another cleaner cannot see it')
// Report Issue on the same register: read open issues, report, add a photo to the Analyzer's issue
const open = await casey.from('issues').select('id,notes,job_section_id,section_label,status').eq('job_id', JOB).in('status', ['open', 'in_progress']).order('created_at', { ascending: false })
ok(!open.error && open.data?.length === 2 && open.data.some((i: { id: string }) => i.id === s.receipt.issue_id), 'Report Issue reads open issues on the clean, including the Analyzer one')
ok(open.data?.find((i: { id: string }) => i.id === s.receipt.issue_id)?.job_section_id === BATHS, 'the Analyzer issue is filed on the checklist section')
const sections = await casey.from('job_sections').select('id,title,status').eq('job_id', JOB).order('position')
ok(sections.data?.length === 5, 'Report Issue reads the checklist sections')
const ri = await casey.rpc('report_issue', { p_job_id: JOB, p_section_id: KITCHEN, p_category: 'maintenance', p_urgency: 'low', p_notes: 'Tap is loose' })
ok(!ri.error && typeof ri.data === 'string', 'report_issue creates an issue')
const photoPath = `${JOB}/${crypto.randomUUID()}.jpg`
ok(!(await casey.storage.from('job-photos').upload(photoPath, jpg, { contentType: 'image/jpeg' })).error, 'Report Issue photo upload')
ok(!(await casey.rpc('register_photo', { p_job_id: JOB, p_section_id: BATHS, p_item_id: null, p_issue_id: s.receipt.issue_id, p_type: 'damage', p_path: photoPath, p_caption: 'Closer look' })).error, 'register_photo adds the photo to the Analyzer issue')
ok(!!(await dana.rpc('report_issue', { p_job_id: JOB, p_section_id: null, p_category: 'maintenance', p_urgency: 'low', p_notes: 'x' })).error, 'another cleaner cannot report on this clean')
// AI down twice, then the cleaner's own report
const r2 = crypto.randomUUID(), p3 = crypto.randomUUID()
await call(casey, { action: 'start', job_id: JOB, request_id: r2 })
await casey.storage.from('rs-media').upload(`cleaning/${JOB}/${me}/${r2}/${p3}.png`, new Uint8Array([0x89, 0x50, 0x4e, 0x47]), { contentType: 'image/png' })
await call(casey, { action: 'add_media', request_id: r2, capture_id: p3, kind: 'photo', content_type: 'image/png' })
ok((await call(casey, { action: 'analyze', request_id: r2, note: '#ai-down' })).error?.code === 'AI_UNAVAILABLE', 'AI down')
ok((await call(casey, { action: 'analyze', request_id: r2, note: '#ai-down' })).error?.receipt?.state === 'failed', 'second failure: failed')
ok((await call(casey, { action: 'submit', request_id: r2, final: { title: 'Fan', description: 'Bathroom fan rattles', category: 'appliance' }, attach_to_issue_id: '60000000-5a4d-0000-0000-000000000001' })).receipt?.attached_to_existing === true, 'failed request added to the existing Report Issue item')
// manager ends the clean
await fetch(`${URL_}/sandbox/job`, { method: 'POST', body: JSON.stringify({ job_id: JOB, status: 'awaiting_qc' }) })
ok((await call(casey, { action: 'start', job_id: JOB, request_id: crypto.randomUUID() })).error?.code === 'JOB_NOT_ACTIVE', 'clean ended: refused')
ok((await call(casey, { action: 'receipts', job_id: JOB })).receipts?.length === 2, 'receipts still readable')
await fetch(`${URL_}/sandbox/job`, { method: 'POST', body: JSON.stringify({ job_id: JOB, status: 'in_progress' }) })
ok((await call(casey, { action: 'context', job_id: '30000000-5a4d-0000-0000-000000000005' })).error?.code === 'HOME_NOT_LINKED', 'unlinked home')
const st = await (await fetch(`${URL_}/sandbox/state`)).json()
ok(st.issues.length === 3 && st.notifications.length === 2 && st.assessments.length === 1 && st.issue_photos.length === 1, 'manager view: 3 issues, 1 assessment, 2 alerts, 1 issue photo')
console.log(`${n} smoke checks passed`)
