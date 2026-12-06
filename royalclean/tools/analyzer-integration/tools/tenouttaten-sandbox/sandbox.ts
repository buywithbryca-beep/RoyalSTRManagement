// TenOuttaTen Analyzer sandbox (Dec 5, 2026). A local stand in for Supabase, only for the calls TenOuttaTen makes:
//   sign in (POST /auth/v1/token), the signed in user (GET /auth/v1/user), uploads (POST /storage/v1/object/rs-media/...)
//   the cleaner-analyzer function (POST /functions/v1/cleaner-analyzer), and for Report Issue: rpc report_issue and
//   register_photo, reads of issues, job_sections and photos (eq, neq and in filters, order), job-photos uploads.
// The real cleaner-analyzer code and the real migration 0087 rules run here, on a throwaway local Postgres (start.sh).
// The AI is faked with a fixed answer. Nothing here talks to RoyalSTR's real project.
//
// Point the app at it with Supabase URL http://localhost:54329 and anon key sandbox-anon.
// Sign in: casey@sandbox.test (cleaner), dana@sandbox.test (another cleaner), practice@sandbox.test (practice account),
// password sandbox-pass.
// Put these words in the analyze note to trigger cases: #ai-down (engine unavailable), #slow (takes 20 seconds).
// Sandbox controls (no sign in needed): GET /sandbox/jobs, GET /sandbox/state, POST /sandbox/job {job_id, status},
// POST /sandbox/switch {on}, POST /sandbox/cleanup.
import pg from 'npm:pg@8'

const PORT = Number(Deno.env.get('SANDBOX_PORT') ?? 54329)
const SELF = `http://localhost:${PORT}`
Deno.env.set('SUPABASE_URL', SELF)
Deno.env.set('SUPABASE_ANON_KEY', 'sandbox-anon')
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'sandbox-service')
Deno.env.set('ANTHROPIC_API_KEY', 'sandbox')
Deno.env.set('CLEANER_ANALYZER_ORIGINS', Deno.env.get('SANDBOX_ORIGINS') ?? 'http://localhost:5173,http://localhost:3000,http://localhost:8080,https://tenouttaten.ca,https://www.tenouttaten.ca')
const pool = new pg.Pool({ host: Deno.env.get('PGSOCK'), user: 'postgres', database: 'postgres', max: 8 })

async function sql(q: string, args: unknown[] = [], role = 'service_role', sub = '') {
  const c = await pool.connect()
  try {
    await c.query('begin')
    await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [sub])
    if (role !== 'postgres') await c.query(`set local role ${role}`)
    const r = await c.query(q, args)
    await c.query('commit')
    return r
  } catch (e) { await c.query('rollback'); throw e } finally { c.release() }
}

// ---------- fake sign in: unsigned JWT shaped tokens, only meaningful to this sandbox ----------
const b64u = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
const tokens = new Map<string, { id: string; email: string }>()
function issue(id: string, email: string) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const access = `${b64u({ alg: 'HS256', typ: 'JWT' })}.${b64u({ sub: id, email, role: 'authenticated', aud: 'authenticated', exp })}.sandbox`
  const refresh = crypto.randomUUID()
  tokens.set(access, { id, email }); tokens.set(`r:${refresh}`, { id, email })
  return { access_token: access, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: refresh, user: { id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} } }
}
const userOf = (req: Request) => tokens.get((req.headers.get('authorization') ?? '').replace(/^Bearer /i, ''))

// ---------- fake AI ----------
const DIAG = {
  condition: 'Slow drip at the sink drain', summary: 'Most likely a loose connection on the drain under the sink.', system: 'Plumbing', component: 'Sink drain',
  technical_name: 'P trap slip joint', condition_type: 'leak', visible_condition: 'Water drops on the drain pipe under the sink', observed: ['Water drops on the pipe'],
  probable: { explanation: 'Loose slip nut', likelihood: 'most likely', evidence: 'Drops form at the nut' }, alternatives: [{ explanation: 'Worn washer', likelihood: 'possible', evidence: 'Would drip even when tight' }],
  causes: ['Vibration over time'], urgency: 'moderate', urgency_reason: 'A slow drip can damage the cabinet floor over time.', consequences: ['Swollen cabinet floor'],
  safety_now: 'Nothing unsafe. Keep the area dry.', considerations: ['Check the cabinet floor for swelling'], professional_required: false, trade: 'Handyman or plumber',
  time_range: 'Under an hour', next_step: 'Tighten the slip nut by hand', cost: { low: 0, high: 150, labour: 'Up to $150', materials: 'None', basis: 'Typical Calgary call out' },
  unknowns: ['Whether the cabinet floor is wet'], questions: ['Is the cabinet floor wet or soft?'], related_components: ['Sink cabinet'], retake: '',
  cleaner_guidance: { safe_steps: ['Put a towel or bowl under the drip', 'Wipe the cabinet floor dry'], do_not: ['Do not take the pipe apart'], guest_ready: 'unsure' },
}
async function fakeAnthropic(req: Request) {
  const body = await req.json()
  const text = JSON.stringify(body.messages ?? [])
  if (text.includes('#ai-down')) return Response.json({ error: { message: 'sandbox: engine unavailable' } }, { status: 529 })
  if (text.includes('#slow')) await new Promise((r) => setTimeout(r, 20_000))
  return Response.json({ model: 'sandbox-engine', content: [{ type: 'tool_use', name: body.tools[0].name, input: DIAG }] })
}

// ---------- storage ----------
const files = new Map<string, Uint8Array>()
async function upload(req: Request, bucket: string, path: string) {
  const u = userOf(req)
  if (!u) return Response.json({ statusCode: '403', error: 'Unauthorized', message: 'Invalid JWT' }, { status: 400 })
  let bytes: Uint8Array, type = req.headers.get('content-type') ?? 'application/octet-stream'
  if (type.startsWith('multipart/form-data')) {
    // The Supabase client sends the file under an empty field name, which Deno's form parser drops: read the parts here.
    const boundary = /boundary=(?:"([^"]+)"|([^;]+))/.exec(type)
    const raw = new Uint8Array(await req.arrayBuffer())
    const text = Array.from(raw, (b) => String.fromCharCode(b)).join('')   // one character per byte, so offsets match
    const part = text.split(`--${boundary?.[1] ?? boundary?.[2]}`).map((p) => { const i = p.indexOf('\r\n\r\n'); return { head: p.slice(0, i), body: p.slice(i + 4, -2) } })
      .find((p) => /content-type:/i.test(p.head) && !/name="(cacheControl|metadata)"/.test(p.head))
    if (!part) return Response.json({ statusCode: '400', error: 'Bad request', message: 'No file' }, { status: 400 })
    bytes = Uint8Array.from(part.body, (c) => c.charCodeAt(0)); type = /content-type:\s*([^\r\n;]+)/i.exec(part.head)?.[1].trim() ?? 'application/octet-stream'
  } else bytes = new Uint8Array(await req.arrayBuffer())
  if (bytes.length > (bucket === 'job-photos' ? 100 : 50) * 1048576) return Response.json({ statusCode: '413', error: 'Payload too large', message: 'The object exceeded the maximum allowed size' }, { status: 413 })
  try {
    await sql(`insert into storage.objects (bucket_id, name, owner, metadata) values ($4, $1, $2, $3)`, [path, u.id, JSON.stringify({ size: bytes.length, mimetype: type.split(';')[0] }), bucket], 'authenticated', u.id)
  } catch (e) {
    const m = String(e)
    if (m.includes('duplicate key')) return Response.json({ statusCode: '409', error: 'Duplicate', message: 'The resource already exists' }, { status: 409 })
    if (m.includes('row-level security')) return Response.json({ statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' }, { status: 403 })
    throw e
  }
  files.set(bucket === 'rs-media' ? path : `${bucket}/${path}`, bytes)
  return Response.json({ Id: crypto.randomUUID(), Key: `${bucket}/${path}` })
}

// ---------- what cleaner-analyzer needs from "Supabase" (service role only) ----------
async function internal(req: Request): Promise<Response> {
  const u = new URL(req.url)
  if (u.pathname === '/auth/v1/user') {
    const me = userOf(req)
    return me ? Response.json({ id: me.id, email: me.email, aud: 'authenticated', role: 'authenticated' }) : Response.json({ message: 'invalid JWT' }, { status: 401 })
  }
  const service = req.headers.get('authorization') === 'Bearer sandbox-service'
  if (u.pathname.startsWith('/rest/v1/rpc/') && service) {
    const fn = u.pathname.slice(13).replace(/[^a-z_]/g, '')
    const args = await req.json() as Record<string, unknown>
    const keys = Object.keys(args).filter((k) => /^p_[a-z_]+$/.test(k))
    const vals = keys.map((k) => { const v = args[k]; return v !== null && typeof v === 'object' && !Array.isArray(v) ? JSON.stringify(v) : v })
    try { return Response.json((await sql(`select to_jsonb(public.${fn}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})) as v`, vals)).rows[0].v) }
    catch (e) { return Response.json({ message: String(e) }, { status: 400 }) }
  }
  if (u.pathname.startsWith('/storage/v1/object/rs-media/') && req.method === 'GET' && service) {
    const b = files.get(decodeURIComponent(u.pathname.slice(28)))
    return b ? new Response(b) : Response.json({ message: 'not found' }, { status: 404 })
  }
  if (u.pathname === '/storage/v1/object/rs-media' && req.method === 'DELETE' && service) {
    const { prefixes } = await req.json() as { prefixes: string[] }
    await sql(`delete from storage.objects where bucket_id = 'rs-media' and name = any($1)`, [prefixes], 'postgres')
    prefixes.forEach((p) => files.delete(p))
    return Response.json(prefixes.map((name) => ({ name })))
  }
  return Response.json({ message: 'not available in the sandbox' }, { status: 404 })
}
const realFetch = globalThis.fetch
globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
  const req = input instanceof Request ? input : new Request(String(input), init)
  const host = new URL(req.url).host
  if (host === 'api.anthropic.com') return fakeAnthropic(req)
  if (host === 'generativelanguage.googleapis.com') return Promise.resolve(Response.json({ error: 'sandbox' }, { status: 503 }))
  if (req.url.startsWith(SELF)) return internal(req)
  return realFetch(req)
}) as typeof fetch

// Load the real gateway without letting it start its own server.
let gateway: (r: Request) => Promise<Response> = () => Promise.resolve(new Response('not loaded', { status: 500 }))
{
  const real = Deno.serve
  // deno-lint-ignore no-explicit-any
  ;(Deno as any).serve = (fn: (r: Request) => Promise<Response>) => { gateway = fn; return {} }
  await import(new URL(Deno.env.get('GATEWAY') ?? '../../supabase/functions/cleaner-analyzer/index.ts', import.meta.url).href)
  ;(Deno as unknown as { serve: typeof real }).serve = real
}

const OPEN = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-upsert, cache-control, x-supabase-api-version', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS' }
const withCors = (r: Response) => { const h = new Headers(r.headers); for (const [k, v] of Object.entries(OPEN)) h.set(k, v); return new Response(r.body, { status: r.status, headers: h }) }

Deno.serve({ port: PORT, hostname: '127.0.0.1' }, async (req) => {
  const u = new URL(req.url)
  try {
    if (u.pathname === '/functions/v1/cleaner-analyzer') return await gateway(req)   // the real CORS rules apply here
    if (req.method === 'OPTIONS') return withCors(new Response('ok'))
    if (u.pathname === '/auth/v1/token') {
      const b = await req.json()
      if (u.searchParams.get('grant_type') === 'refresh_token') {
        const who = tokens.get(`r:${b.refresh_token}`)
        return withCors(who ? Response.json(issue(who.id, who.email)) : Response.json({ error: 'invalid_grant', error_description: 'Invalid Refresh Token' }, { status: 400 }))
      }
      const r = await sql('select user_id from public.sandbox_accounts where email = $1 and password = $2', [String(b.email ?? '').toLowerCase(), b.password], 'postgres')
      return withCors(r.rows[0] ? Response.json(issue(r.rows[0].user_id, b.email)) : Response.json({ error: 'invalid_grant', error_description: 'Invalid login credentials' }, { status: 400 }))
    }
    if (u.pathname === '/auth/v1/user') return withCors(await internal(req))
    if (u.pathname === '/auth/v1/logout') return withCors(new Response(null, { status: 204 }))
    const up = /^\/storage\/v1\/object\/(rs-media|job-photos)\/(.+)$/.exec(u.pathname)
    if (up && req.method === 'POST') return withCors(await upload(req, up[1], decodeURIComponent(up[2])))
    // ---- Report Issue: the existing functions and reads, run as the signed in cleaner (real RLS) ----
    const rpc = /^\/rest\/v1\/rpc\/(report_issue|register_photo)$/.exec(u.pathname)
    if (rpc && req.method === 'POST') {
      const me = userOf(req)
      if (!me) return withCors(Response.json({ message: 'JWT expired', code: 'PGRST301' }, { status: 401 }))
      const args = await req.json() as Record<string, unknown>
      const keys = Object.keys(args).filter((k) => /^p_[a-z_]+$/.test(k))
      try { return withCors(Response.json((await sql(`select to_jsonb(public.${rpc[1]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')})) as v`, keys.map((k) => args[k]), 'authenticated', me.id)).rows[0].v)) }
      catch (e) { return withCors(Response.json({ message: String((e as Error).message), code: 'P0001' }, { status: 400 })) }
    }
    const tbl = /^\/rest\/v1\/(issues|job_sections|photos)$/.exec(u.pathname)
    if (tbl && req.method === 'GET') {
      const me = userOf(req)
      if (!me) return withCors(Response.json({ message: 'JWT expired', code: 'PGRST301' }, { status: 401 }))
      const COL = /^[a-z_]+$/
      const cols = (u.searchParams.get('select') ?? '*').split(',').map((c) => c.trim())
      if (!cols.every((c) => c === '*' || COL.test(c))) return withCors(Response.json({ message: 'sandbox supports plain column lists only' }, { status: 400 }))
      const where: string[] = [], vals: unknown[] = []
      for (const [k, v] of u.searchParams) {
        if (['select', 'order', 'limit', 'offset'].includes(k)) continue
        if (!COL.test(k)) return withCors(Response.json({ message: `bad filter ${k}` }, { status: 400 }))
        const m = /^(eq|neq|in)\.(.*)$/.exec(v)
        if (!m) return withCors(Response.json({ message: `sandbox supports eq, neq and in filters (${k})` }, { status: 400 }))
        if (m[1] === 'in') { vals.push(m[2].replace(/^\(|\)$/g, '').split(',').map((x) => x.replace(/^"|"$/g, ''))); where.push(`${k}::text = any($${vals.length})`) }
        else { vals.push(m[2]); where.push(`${k}::text ${m[1] === 'eq' ? '=' : '<>'} $${vals.length}`) }
      }
      const ord = (u.searchParams.get('order') ?? '').split(',').filter(Boolean).map((o) => { const [c, d] = o.split('.'); return COL.test(c) ? `${c} ${d === 'desc' ? 'desc' : 'asc'}` : null }).filter(Boolean)
      const lim = Number(u.searchParams.get('limit') ?? 1000)
      const q = `select ${cols.join(', ')} from public.${tbl[1]}${where.length ? ' where ' + where.join(' and ') : ''}${ord.length ? ' order by ' + ord.join(', ') : ''} limit ${Math.min(Math.max(lim, 1), 1000)}`
      const rows = (await sql(q, vals, 'authenticated', me.id)).rows
      const single = (req.headers.get('accept') ?? '').includes('vnd.pgrst.object')
      return withCors(single ? (rows.length === 1 ? Response.json(rows[0]) : Response.json({ message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' }, { status: 406 })) : Response.json(rows))
    }
    // ---- sandbox controls, so you can play the manager's part ----
    if (u.pathname === '/sandbox/jobs') return withCors(Response.json((await sql(`select j.id, p.name home, pr.full_name cleaner, j.status, j.external_source, p.rs_property_id is not null linked from public.jobs j join public.properties p on p.id = j.property_id join public.profiles pr on pr.id = j.cleaner_id order by pr.full_name, j.status`, [], 'postgres')).rows))
    if (u.pathname === '/sandbox/state') {
      const q = async (s: string) => (await sql(s, [], 'postgres')).rows
      return withCors(Response.json({
        requests: await q(`select id, job_id, state, analysis_attempts, media_version, analyzed_version, final, jsonb_array_length(previous_analyses) previous_analyses, submitted_at from public.cleaner_analyzer_requests order by created_at`),
        issues: await q(`select id, job_id, job_section_id, section_label, category, urgency, status, notes from public.issues order by created_at`),
        issue_photos: await q(`select issue_id, job_section_id, storage_path, caption from public.photos where issue_id is not null order by uploaded_at`),
        sections: await q(`select id, job_id, title, status from public.job_sections order by job_id, position`),
        issue_evidence: await q(`select issue_id, observation_id from public.issue_evidence`),
        assessments: await q(`select id, room_id, data->>'condition' condition, data->>'urgency' engine_urgency, data->'cleaner_report' cleaner_report, data->'source'->>'app' source from public.rs_observations order by created_at`),
        captures: await q(`select id, kind, room_id, storage_path from public.rs_captures order by created_at`),
        notifications: await q(`select title, body from public.notifications order by created_at`),
        staged_files: await q(`select name, metadata from storage.objects order by created_at`),
      }))
    }
    if (u.pathname === '/sandbox/job' && req.method === 'POST') {
      const b = await req.json()
      await sql(`update public.jobs set status = $2::public.job_status where id = $1`, [b.job_id, b.status], 'postgres')
      return withCors(Response.json({ ok: true }))
    }
    if (u.pathname === '/sandbox/switch' && req.method === 'POST') {
      const b = await req.json()
      await sql(`update public.app_settings set cleaner_analyzer = $1`, [b.on === true], 'postgres')
      return withCors(Response.json({ cleaner_analyzer: b.on === true }))
    }
    if (u.pathname === '/sandbox/cleanup' && req.method === 'POST') {
      await sql(`update storage.objects set created_at = now() - interval '2 days'`, [], 'postgres')
      await sql(`update public.cleaner_analyzer_requests set updated_at = now() - interval '8 days' where state <> 'submitted'`, [], 'postgres')
      return withCors(await gateway(new Request(`${SELF}/functions/v1/cleaner-analyzer`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cron-key': 'sandbox-cron' }, body: '{"action":"cleanup"}' })))
    }
    if (u.pathname === '/health') return withCors(Response.json({ ok: true }))
    return withCors(Response.json({ message: 'not available in the sandbox' }, { status: 404 }))
  } catch (e) {
    console.error(e)
    return withCors(Response.json({ message: String(e) }, { status: 500 }))
  }
})
console.log(`TenOuttaTen Analyzer sandbox on ${SELF} (Supabase URL ${SELF}, anon key sandbox-anon)`)
