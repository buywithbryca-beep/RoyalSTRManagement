// cleaner-analyzer (intelligence chat, Dec 5, 2026). The TenOuttaTen cleaner gateway to the RoyalSTR Analyzer.
// Contract: docs/specs/TENOUTTATEN_ANALYZER_CONTRACT.md. NOT DEPLOYED. Deploy only with Bryan's approval; the
// feature switch app_settings.cleaner_analyzer stays off until he turns it on.
//
// One engine: the diagnosis comes from supabase/functions/_shared/analyzer.ts, the same code kdabra-walk uses, with
// audience 'cleaner' (adds cleaner_guidance). Every rule (who, which clean, state, limits, practice, duplicates) is
// enforced in Postgres by the ca_* functions of migration 0087, which this gateway calls with the service role and
// the caller's own user id from their session. The gateway never decides authorization by itself.
// Cleaners receive only cleanerView(); costs, trades and the rest stay with management.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { assessmentData, clip, diagnose, encodeBase64 } from '../_shared/analyzer.ts'

const ORIGINS = (Deno.env.get('CLEANER_ANALYZER_ORIGINS') ?? 'https://tenouttaten.ca,https://www.tenouttaten.ca').split(',').map((s) => s.trim()).filter(Boolean)
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)

const HTTP: Record<string, number> = {
  INVALID_REQUEST: 400, SIGN_IN: 401, NOT_A_CLEANER: 403, NOT_YOUR_JOB: 403, JOB_NOT_ACTIVE: 403, UPLOAD_REFUSED: 403, PRACTICE_ONLY: 403,
  REQUEST_NOT_FOUND: 404, HOME_NOT_LINKED: 409, IN_PROGRESS: 409, WRONG_STATE: 409, ISSUE_NOT_OPEN: 409, MEDIA_TOO_LARGE: 413,
  MEDIA_TYPE: 415, MEDIA_NOT_READY: 422, LIMIT_REACHED: 429, AI_UNAVAILABLE: 502, ANALYZER_OFF: 503,
}
const MESSAGE: Record<string, string> = {
  INVALID_REQUEST: 'Something in the request was missing or not right.',
  SIGN_IN: 'Please sign in again.',
  NOT_A_CLEANER: 'The Analyzer is for active cleaners.',
  NOT_YOUR_JOB: 'This clean is not assigned to you.',
  JOB_NOT_ACTIVE: 'The Analyzer works only while your clean is in progress.',
  UPLOAD_REFUSED: 'The upload was not accepted. Check the clean is still in progress.',
  PRACTICE_ONLY: 'This is a practice clean, so nothing is saved.',
  REQUEST_NOT_FOUND: 'We could not find that report.',
  HOME_NOT_LINKED: 'The Analyzer is not set up for this home yet. Use Report Issue instead.',
  IN_PROGRESS: 'KDABRA is still looking at this. Check again in a moment.',
  WRONG_STATE: 'This report has moved on. Here is where it stands now.',
  ISSUE_NOT_OPEN: 'That issue is closed or belongs to another clean. Refresh the list.',
  MEDIA_TOO_LARGE: 'That file is too large, or there are too many files.',
  MEDIA_TYPE: 'That kind of file is not accepted. Use a photo, a video or a voice note.',
  MEDIA_NOT_READY: 'A file has not finished uploading. Upload it again.',
  LIMIT_REACHED: 'The Analyzer limit is reached for now. Use Report Issue instead.',
  AI_UNAVAILABLE: 'KDABRA could not look at this right now. Try again in a little while.',
  ANALYZER_OFF: 'The Analyzer is not available right now.',
}

// Photo, video and voice types the phone may send, and the file extension each is stored under.
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'audio/webm': 'webm', 'video/webm': 'webm', 'audio/mp4': 'm4a', 'audio/m4a': 'm4a', 'audio/x-m4a': 'm4a' }

/** The cleaner safe part of a diagnosis (contract section 7). Nothing else ever reaches a cleaner. */
// deno-lint-ignore no-explicit-any
export function cleanerView(d: any) {
  const list = (v: unknown) => (Array.isArray(v) ? v.map((x) => clip(x, 400)).filter(Boolean).slice(0, 8) : [])
  const g = d?.cleaner_guidance ?? {}
  return {
    condition: clip(d?.condition, 160), summary: clip(d?.summary, 1200), component: clip(d?.component, 120),
    visible_condition: clip(d?.visible_condition, 800), urgency: ['low', 'moderate', 'high', 'immediate'].includes(d?.urgency) ? d.urgency : 'moderate',
    urgency_reason: clip(d?.urgency_reason, 600), safety_now: clip(d?.safety_now, 800), questions: list(d?.questions), retake: clip(d?.retake, 400),
    cleaner_guidance: { safe_steps: list(g.safe_steps), do_not: list(g.do_not), guest_ready: ['yes', 'no', 'unsure'].includes(g.guest_ready) ? g.guest_ready : 'unsure' },
    suggested_urgency: ({ low: 'low', moderate: 'needs_attention', high: 'before_next_guest', immediate: 'critical' } as Record<string, string>)[d?.urgency] ?? 'needs_attention',
  }
}

/** A fixed sample for practice cleans: no engine call, nothing written. */
export const PRACTICE_SAMPLE = {
  practice: true,
  analysis: cleanerView({
    condition: 'Practice: slow drip under the kitchen sink', summary: 'This is a practice result. In a real clean KDABRA would look at your photos and tell you what it sees.',
    component: 'Sink drain', visible_condition: 'Water drops on the pipe under the sink', urgency: 'moderate', urgency_reason: 'A slow drip can damage the cabinet over time.',
    safety_now: 'Nothing unsafe in this sample.', questions: ['Is the cabinet floor wet?'], retake: '',
    cleaner_guidance: { safe_steps: ['Put a towel or bowl under the drip', 'Tell your manager in the report'], do_not: ['Do not take the pipe apart'], guest_ready: 'unsure' },
  }),
}

function cors(req: Request) {
  const origin = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0] ?? 'null',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-key',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

export async function handle(req: Request): Promise<Response> {
  const h = cors(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: h })
  const send = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...h, 'Content-Type': 'application/json' } })
  // deno-lint-ignore no-explicit-any
  const fail = (code: string, extra: { receipt?: any; retry_after_seconds?: number | null } = {}) =>
    send({ error: { code, message: MESSAGE[code] ?? MESSAGE.INVALID_REQUEST, retry_after_seconds: extra.retry_after_seconds ?? null, receipt: extra.receipt ?? null } }, HTTP[code] ?? 400)
  if (req.method !== 'POST') return fail('INVALID_REQUEST')

  // deno-lint-ignore no-explicit-any
  let body: any
  try { body = await req.json() } catch { return fail('INVALID_REQUEST') }
  const action = String(body?.action ?? '')
  const url = Deno.env.get('SUPABASE_URL')!
  const svc = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const remove = async (paths: unknown) => {
    const list = (Array.isArray(paths) ? paths : paths ? [paths] : []).filter((p): p is string => typeof p === 'string' && p.startsWith('cleaning/'))
    for (let i = 0; i < list.length; i += 100) await svc.storage.from('rs-media').remove(list.slice(i, i + 100))
  }

  // Daily cleanup of staged files nobody will submit (pg_cron with the cron key; never a cleaner).
  if (action === 'cleanup') {
    const key = req.headers.get('x-cron-key')
    if (!key) return fail('SIGN_IN')
    const { data: ok } = await svc.rpc('check_cron_key', { p_key: key })
    if (ok !== true) return fail('SIGN_IN')
    const { data: paths, error } = await svc.rpc('ca_cleanup_list')
    if (error) return send({ error: { code: 'CLEANUP_FAILED', message: error.message } }, 500)
    await remove(paths)
    const { data: n } = await svc.rpc('ca_cleanup_done', { p_paths: paths ?? [] })
    return send({ deleted_files: (paths ?? []).length, released: n ?? 0 })
  }

  // Everyone else: the caller's own session decides who they are. The id is never taken from the body.
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } })
  const { data: u } = await caller.auth.getUser()
  if (!u?.user) return fail('SIGN_IN')
  const me = u.user.id

  // deno-lint-ignore no-explicit-any
  const call = async (fn: string, args: Record<string, unknown>): Promise<any> => {
    const { data, error } = await svc.rpc(fn, args)
    if (error) throw new Error(`${fn}: ${error.message}`)
    return data
  }
  // deno-lint-ignore no-explicit-any
  const out = (r: any, extra: Record<string, unknown> = {}) =>
    r?.error ? fail(r.error === 'MEDIA_CHANGED' || r.error === 'STALE' ? 'WRONG_STATE' : r.error, { receipt: r.receipt, retry_after_seconds: r.retry_after_seconds }) : send({ ...r, ...extra })

  try {
    switch (action) {
      case 'context': {
        if (!isId(body.job_id)) return fail('INVALID_REQUEST')
        return out(await call('ca_context', { p_job: body.job_id, p_cleaner: me }))
      }
      case 'open_issues': {
        if (!isId(body.job_id)) return fail('INVALID_REQUEST')
        return out(await call('ca_open_issues', { p_job: body.job_id, p_cleaner: me }))
      }
      case 'start': {
        if (!isId(body.job_id) || !isId(body.request_id)) return fail('INVALID_REQUEST')
        return out(await call('ca_start', { p_request: body.request_id, p_job: body.job_id, p_cleaner: me }))
      }
      case 'add_media': {
        const kind = String(body.kind ?? '')
        const ext = EXT[String(body.content_type ?? '').toLowerCase()]
        if (!isId(body.request_id) || !isId(body.capture_id) || !['photo', 'video', 'voice'].includes(kind)) return fail('INVALID_REQUEST')
        if (!ext) return fail('MEDIA_TYPE')
        const t = Date.parse(String(body.device_time ?? ''))
        const r = await call('ca_add_media', { p_request: body.request_id, p_cleaner: me, p_capture: body.capture_id, p_kind: kind, p_ext: ext, p_device_time: isFinite(t) ? new Date(t).toISOString() : null })
        if (r?.delete) await remove(r.delete)   // refused files never stay in storage
        delete r?.delete
        return out(r)
      }
      case 'remove_media': {
        if (!isId(body.request_id) || !isId(body.capture_id)) return fail('INVALID_REQUEST')
        const r = await call('ca_remove_media', { p_request: body.request_id, p_cleaner: me, p_capture: body.capture_id })
        if (r?.delete) await remove(r.delete)
        delete r?.delete
        return out(r)
      }
      case 'status': {
        if (!isId(body.request_id)) return fail('INVALID_REQUEST')
        return out(await call('ca_status', { p_request: body.request_id, p_cleaner: me }))
      }
      case 'receipts': {
        if (!isId(body.job_id)) return fail('INVALID_REQUEST')
        return out(await call('ca_receipts', { p_job: body.job_id, p_cleaner: me }))
      }
      case 'discard': {
        if (!isId(body.request_id)) return fail('INVALID_REQUEST')
        const r = await call('ca_discard', { p_request: body.request_id, p_cleaner: me })
        if (r?.delete) await remove(r.delete)
        delete r?.delete
        return out(r)
      }
      case 'submit': {
        if (!isId(body.request_id) || (body.attach_to_issue_id != null && !isId(body.attach_to_issue_id))) return fail('INVALID_REQUEST')
        const f = body.final && typeof body.final === 'object' ? body.final : {}
        const final = {
          title: clip(f.title, 120), description: clip(f.description, 3000), category: f.category ?? 'maintenance', urgency: f.urgency ?? null,
          job_section_id: isId(f.job_section_id) ? f.job_section_id : null,
          room_id: isId(f.room_id) ? f.room_id : null, room_label: f.room_id ? null : clip(f.room_label, 80) || null,
          cleaner_disagrees: body.cleaner_disagrees === true, cleaner_note: clip(body.cleaner_note, 1000),
        }
        return out(await call('ca_submit', { p_request: body.request_id, p_cleaner: me, p_final: final, p_attach_issue: body.attach_to_issue_id ?? null }))
      }
      case 'analyze':
        return await analyze(body, me, call, svc, out, fail, send)
      default:
        return fail('INVALID_REQUEST')
    }
  } catch (e) {
    console.error('cleaner-analyzer', action, (e as Error).message)
    return send({ error: { code: 'SERVER', message: 'Something went wrong on our side. Try again with the same report.', retry_after_seconds: 10, receipt: null } }, 500)
  }
}

// deno-lint-ignore no-explicit-any
type Fn = (...a: any[]) => any
// deno-lint-ignore no-explicit-any
async function analyze(body: any, me: string, call: Fn, svc: any, out: Fn, fail: Fn, send: Fn): Promise<Response> {
  // Practice cleans get the fixed sample: no engine, nothing written.
  if (isId(body.job_id)) {
    const ctx = await call('ca_context', { p_job: body.job_id, p_cleaner: me })
    if (ctx?.practice === true) return send(PRACTICE_SAMPLE)
  }
  if (!isId(body.request_id)) return fail('INVALID_REQUEST')
  if ((body.room_id != null && !isId(body.room_id)) || (body.job_section_id != null && !isId(body.job_section_id))) return fail('INVALID_REQUEST')

  // Video frames from the phone: {capture_id: [up to 4 base64 jpeg]}. Checked before the attempt is counted.
  const frames: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(body.frames && typeof body.frames === 'object' ? body.frames : {})) {
    if (!isId(k) || !Array.isArray(v)) return fail('INVALID_REQUEST')
    const list = v.slice(0, 4).map(String)
    if (list.some((f) => f.length > 2_000_000 || !/^[A-Za-z0-9+/=]+$/.test(f))) return fail('MEDIA_TOO_LARGE')
    frames[k] = list
  }
  // Total still frame data per call: 12 MB of base64 (about 9 MB of JPEG).
  if (Object.values(frames).flat().reduce((n, f) => n + f.length, 0) > 12_000_000) return fail('MEDIA_TOO_LARGE')
  const st = await call('ca_status', { p_request: body.request_id, p_cleaner: me })
  if (st?.error) return out(st)
  // deno-lint-ignore no-explicit-any
  const videos = (st.receipt?.media ?? []).filter((m: any) => m.kind === 'video')
  // deno-lint-ignore no-explicit-any
  if (videos.some((m: any) => !frames[m.capture_id]?.length)) return fail('INVALID_REQUEST')

  const b = await call('ca_analysis_begin', { p_request: body.request_id, p_cleaner: me, p_room: body.room_id ?? null, p_room_label: clip(body.room_label, 80) || null, p_note: clip(body.note, 3000) || null, p_section: body.job_section_id ?? null })
  if (b?.error) return out(b)

  try {
    const media = (b.media ?? []) as { capture_id: string; kind: string; path: string; content_type: string; size: number }[]
    const download = async (path: string) => {
      const { data, error } = await svc.storage.from('rs-media').download(path)
      return error || !data ? null : new Uint8Array(await data.arrayBuffer())
    }
    // deno-lint-ignore no-explicit-any
    const images: any[] = []
    let n = 0
    for (const m of media.filter((x) => x.kind !== 'voice')) {
      n++
      if (m.kind === 'photo') {
        const bytes = await download(m.path)
        if (!bytes) throw new Error('missing photo')
        images.push({ type: 'text', text: `Photo ${n}:` }, { type: 'image', source: { type: 'base64', media_type: m.content_type, data: encodeBase64(bytes) } })
      } else {
        const fr = frames[m.capture_id] ?? []
        images.push({ type: 'text', text: `Video ${n}, ${fr.length} still frames in order:` }, ...fr.map((f) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: f } })))
      }
    }
    const voice = media.find((x) => x.kind === 'voice') ?? null
    const video = media.find((x) => x.kind === 'video') ?? null
    const typed = clip(b.note, 3000)
    const r = await diagnose({
      images, home: b.home, room: b.room ?? null, typed, audience: 'cleaner',
      voice: async () => { if (!voice) return null; const bytes = await download(voice.path); return bytes ? { bytes, mime: voice.content_type } : null },
      video: async () => { if (!video || video.size >= 50 * 1048576) return null; const bytes = await download(video.path); return bytes ? { bytes, mime: video.content_type } : null },
    })
    if (r.error !== undefined) throw new Error(`engine ${r.status}`)
    const data = assessmentData(r.input, r.model, { captureIds: media.filter((x) => x.kind !== 'voice').map((x) => x.capture_id), typed, voiceId: voice?.capture_id ?? null, voiceText: r.voiceText, videoNotes: r.videoNotes })
    const view = cleanerView(r.input)
    const fin = await call('ca_analysis_finish', { p_request: body.request_id, p_cleaner: me, p_media_version: b.media_version, p_analysis: data, p_view: view, p_model: r.model, p_attempt: b.attempt })
    if (fin?.error) return out(fin)
    const issues = await call('ca_open_issues', { p_job: fin.receipt.job_id, p_cleaner: me })
    return send({ receipt: fin.receipt, analysis: view, open_issues: issues?.issues ?? [] })
  } catch (e) {
    console.error('cleaner-analyzer analyze', (e as Error).message)
    const f = await call('ca_analysis_failed', { p_request: body.request_id, p_cleaner: me, p_attempt: b.attempt })
    return fail('AI_UNAVAILABLE', { receipt: f?.receipt })
  }
}

Deno.serve(handle)
