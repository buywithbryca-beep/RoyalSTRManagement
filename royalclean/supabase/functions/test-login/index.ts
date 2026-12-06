// Existing RoyalSTR test-login endpoint. TenOuttaTen's owner explicitly opened
// normal-site testing to everyone on 2026-12-06. No device enrollment or password
// is needed for action tenouttaten_open. Legacy RoyalSTR device mode is unchanged.
// Set server-only TENOUTTATEN_OPEN_TESTING=false and deactivate the dedicated
// test profile to restore the login boundary and revoke native database access.
import { createClient } from 'npm:@supabase/supabase-js@2'

const ALLOWED_ORIGINS = ['https://royalstr-ops.netlify.app', 'https://royalstr.ca', 'https://www.royalstr.ca', 'http://localhost:5173', 'http://localhost:4173', 'https://www.tenouttaten.ca', 'https://tenouttaten.ca', 'https://royalclean-dlhwvzcf.manus.space', 'http://localhost:3000']
const OPEN_ORIGINS = new Set(['https://www.tenouttaten.ca', 'https://tenouttaten.ca', 'https://royalclean-dlhwvzcf.manus.space', 'http://localhost:3000'])
const TEST_EMAIL = 'test-mode@royalstr-ops.app'

function cors(req: Request) {
  const origin = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

Deno.serve(async (req) => {
  const headers = { ...cors(req), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers })
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return reply({ error: 'Use POST.' }, 405)
  let body: Record<string, unknown> = {}
  try { body = await req.json() } catch { body = {} }
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })

  // This is deliberately public testing, not origin-based authentication. A
  // separate real Test Mode actor preserves native Auth/RLS and owner identity.
  if (body.action === 'tenouttaten_open') {
    if (!OPEN_ORIGINS.has(req.headers.get('Origin') ?? '') || Deno.env.get('TENOUTTATEN_OPEN_TESTING') === 'false') {
      return reply({ error: 'Open testing is not available.' }, 403)
    }
    let { data: profile, error: readError } = await admin.from('profiles')
      .select('id,role,active,must_change_password,is_test').eq('email', TEST_EMAIL).maybeSingle()
    if (readError) return reply({ error: 'Could not open the testing workspace. Please retry.' }, 503)
    if (!profile) {
      const { data: created, error } = await admin.auth.admin.createUser({
        email: TEST_EMAIL, password: crypto.randomUUID() + crypto.randomUUID(),
        email_confirm: true, user_metadata: { full_name: 'Open testing' },
      })
      if (!error && created.user) {
        const { error: setupError } = await admin.from('profiles').update({
          role: 'admin', full_name: 'Open testing', active: true, is_test: true, must_change_password: false,
        }).eq('id', created.user.id)
        if (setupError) return reply({ error: 'Could not prepare the testing workspace. Please retry.' }, 503)
      }
      // A concurrent clean-device request may have created this same account.
      const result = await admin.from('profiles').select('id,role,active,must_change_password,is_test').eq('email', TEST_EMAIL).maybeSingle()
      profile = result.data
      if (result.error || !profile) return reply({ error: 'Could not open the testing workspace. Please retry.' }, 503)
    }
    // Never re-enable an existing disabled account or edit an owner's profile.
    if (profile.role !== 'admin' || profile.active !== true || profile.must_change_password === true || profile.is_test !== true) {
      return reply({ error: 'Open testing is not available.' }, 403)
    }
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email: TEST_EMAIL })
    if (linkError || !link?.properties?.hashed_token) return reply({ error: 'Could not open the testing workspace. Please retry.' }, 503)
    return reply({ token_hash: link.properties.hashed_token, until: null, mode: 'tenouttaten_open' })
  }

  // Existing RoyalSTR enrollment/time-window path is retained, not opened globally.
  const { data: settings } = await admin.from('app_settings').select('test_mode_until').single()
  const until = settings?.test_mode_until ? new Date(settings.test_mode_until) : null
  if (!until || until.getTime() < Date.now()) return reply({ error: 'Test mode is off.' }, 403)
  const sha = async (v: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))).map((b) => b.toString(16).padStart(2, '0')).join('')

  if (body.action === 'enroll') {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: who } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } }
    if (!who?.user) return reply({ error: 'Sign in first.' }, 401)
    const { data: me } = await admin.from('profiles').select('id, role, active, is_test').eq('id', who.user.id).maybeSingle()
    if (!me || me.role !== 'admin' || !me.active || me.is_test) return reply({ error: 'Only a RoyalSTR admin can allow Test Mode on a device.' }, 403)
    const key = Array.from(crypto.getRandomValues(new Uint8Array(32))).map((b) => b.toString(16).padStart(2, '0')).join('')
    const { error } = await admin.from('build_mode_devices').insert({ key_hash: await sha(key), created_by: me.id, label: String(body.label ?? '').slice(0, 80) || null })
    if (error) return reply({ error: 'Could not allow this device.' }, 500)
    return reply({ device_key: key, until: until.toISOString() })
  }

  const deviceKey = typeof body.device_key === 'string' ? body.device_key : ''
  if (!/^[0-9a-f]{64}$/.test(deviceKey)) return reply({ error: 'Test mode is off.' }, 403)
  const { data: device } = await admin.from('build_mode_devices').select('id').eq('key_hash', await sha(deviceKey)).is('revoked_at', null).maybeSingle()
  if (!device) return reply({ error: 'Test mode is off.' }, 403)
  await admin.from('build_mode_devices').update({ last_used_at: new Date().toISOString() }).eq('id', device.id)

  let { data: profile } = await admin.from('profiles').select('id').eq('email', TEST_EMAIL).maybeSingle()
  if (!profile) {
    const { data: created, error } = await admin.auth.admin.createUser({
      email: TEST_EMAIL, password: crypto.randomUUID() + crypto.randomUUID(), email_confirm: true,
      user_metadata: { full_name: 'Test Mode' },
    })
    if (error || !created.user) return reply({ error: 'Could not start test mode.' }, 500)
    await admin.from('profiles').update({ role: 'admin', full_name: 'Test Mode', must_change_password: false }).eq('id', created.user.id)
    const { data: demo } = await admin.from('properties').select('id').eq('is_demo', true)
    if (demo?.length) {
      await admin.from('jobs').update({ cleaner_id: created.user.id, status: 'scheduled' })
        .in('property_id', demo.map((d) => d.id)).in('status', ['scheduled', 'unassigned'])
    }
    profile = { id: created.user.id }
  }
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email: TEST_EMAIL })
  if (linkError || !link?.properties?.hashed_token) return reply({ error: 'Could not start test mode.' }, 500)
  return reply({ token_hash: link.properties.hashed_token, until: until.toISOString() })
})
