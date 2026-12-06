// manage-user: admin only. Adds people, edits their details and role, resets passwords, activates or deactivates
// accounts, makes and revokes personal login links, emails a sign in invite, and removes a person after a preview.
// Only the invite sends an email (through password-reset); otherwise the admin shares the password or link.
// Owner testing policy (2026-12-06): created/reset credentials work immediately.
// No activation, confirmation email or mandatory first password change. Restore onboarding only on owner instruction.
import { createClient } from 'npm:@supabase/supabase-js@2'

const ALLOWED_ORIGINS = ['https://royalstr-ops.netlify.app', 'http://localhost:5173', 'http://localhost:4173', 'https://www.tenouttaten.ca', 'https://tenouttaten.ca', 'https://royalstr.ca', 'https://www.royalstr.ca', 'https://royalstr.netlify.app']
// Admins sign in on royalstr.ca. Cleaners' links stay on the cleaner app until TenOuttaTen takes them (see DEVELOPMENT_STATUS.md).
const ADMIN_APP = 'https://royalstr.ca'
const CLEANER_APP = 'https://royalstr-ops.netlify.app'

function cors(req: Request) {
  const origin = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

const WORDS = ['Sky', 'Maple', 'River', 'Cedar', 'Breeze', 'Harbor', 'Willow', 'Summit', 'Meadow', 'Aspen', 'Coral', 'Pine']

function tempPassword() {
  const r = new Uint32Array(3)
  crypto.getRandomValues(r)
  const a = WORDS[r[0] % WORDS.length]
  const b = WORDS[r[1] % WORDS.length]
  const n = String(r[2] % 1000000).padStart(6, '0')
  return `${a}${n}${b}`
}

Deno.serve(async (req) => {
  const headers = { ...cors(req), 'Content-Type': 'application/json' }
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers })

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

  // Check the caller is a signed in, active admin, using their own token.
  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  })
  const { data: userData } = await caller.auth.getUser()
  const { data: isAdmin } = await caller.rpc('is_admin')
  if (!userData?.user || isAdmin !== true) return reply({ error: 'Only admins can manage people.' }, 403)
  const actorId = userData.user.id
  // Test Mode is open to anyone while it is on, so it may not lock out or change the real admins.
  const isTestMode = userData.user.email === 'test-mode@royalstr-ops.app'

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } })
  const audit = (action: string, entityId: string, values: Record<string, unknown>) =>
    admin.from('audit_log').insert({ actor_id: actorId, entity: 'profiles', entity_id: entityId, action, new_values: values })

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return reply({ error: 'Invalid request.' }, 400)
  }

  const action = body.action

  if (action === 'create') {
    const email = String(body.email ?? '').trim().toLowerCase()
    const fullName = String(body.full_name ?? '').trim()
    const role = body.role === 'admin' ? 'admin' : 'cleaner'
    const payType = ['flat', 'hourly', 'hourly_minimum'].includes(String(body.pay_type)) ? String(body.pay_type) : 'flat'
    const hourlyRate = body.hourly_rate === null || body.hourly_rate === '' || body.hourly_rate === undefined ? null : Number(body.hourly_rate)
    const minimumHours = body.minimum_hours === null || body.minimum_hours === '' || body.minimum_hours === undefined ? null : Number(body.minimum_hours)
    const phone = body.phone ? String(body.phone).trim() : null

    if (!email.includes('@') || !fullName) return reply({ error: 'Please enter a name and a valid email.' }, 400)

    const password = tempPassword()
    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    })
    if (error || !created.user) {
      const msg = /already/i.test(error?.message ?? '') ? 'Someone with that email already has an account.' : 'Could not add this person. Please try again.'
      return reply({ error: msg }, 400)
    }

    const { error: profileError } = await admin
      .from('profiles')
      .update({ role, full_name: fullName, phone, pay_type: payType, hourly_rate: hourlyRate, minimum_hours: minimumHours, active: true, must_change_password: false })
      .eq('id', created.user.id)
    if (profileError) return reply({ error: 'Account created but profile details failed to save. Please edit the person.' }, 500)

    await audit('person_added', created.user.id, { email, role, pay_type: payType })
    return reply({ id: created.user.id, email, temp_password: password })
  }

  const protectedAdmin = async (id: string) => {
    if (!isTestMode) return false
    const { data } = await admin.from('profiles').select('role, email').eq('id', id).maybeSingle()
    return data?.role === 'admin' && data.email !== 'test-mode@royalstr-ops.app'
  }

  if (action === 'reset_password') {
    const id = String(body.id ?? '')
    if (await protectedAdmin(id)) return reply({ error: 'Test Mode cannot change a real admin\'s password.' }, 403)
    const password = tempPassword()
    const { error } = await admin.auth.admin.updateUserById(id, { password })
    if (error) return reply({ error: 'Could not reset the password.' }, 400)
    await admin.from('profiles').update({ must_change_password: false }).eq('id', id)
    await audit('password_reset', id, {})
    return reply({ temp_password: password })
  }

  if (action === 'set_active') {
    const id = String(body.id ?? '')
    const active = body.active === true
    if (id === actorId && !active) return reply({ error: 'You cannot deactivate your own account.' }, 400)
    if (await protectedAdmin(id)) return reply({ error: 'Test Mode cannot turn off a real admin.' }, 403)
    const { error: pErr } = await admin.from('profiles').update({ active }).eq('id', id)
    if (pErr) return reply({ error: pErr.message.includes('at least one active admin') ? 'RoyalSTR needs at least one active admin.' : 'Could not update this person.' }, 400)
    // Block or restore sign in at the auth level too.
    await admin.auth.admin.updateUserById(id, { ban_duration: active ? 'none' : '876000h' })
    await audit(active ? 'person_reactivated' : 'person_deactivated', id, { active })
    return reply({ ok: true })
  }

  // Personal login link: a random code, only its hash is stored. Older links keep working, so a link
  // you already copied or texted never stops working. Turning a person off blocks all their links.
  if (action === 'make_link') {
    const id = String(body.id ?? '')
    const bytes = new Uint8Array(18)
    crypto.getRandomValues(bytes)
    const code = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code))))
      .map((b) => b.toString(16).padStart(2, '0')).join('')
    const { error } = await admin.from('login_links').insert({ user_id: id, token_hash: hash, created_by: actorId })
    if (error) return reply({ error: 'Could not make a link.' }, 400)
    await admin.from('profiles').update({ must_change_password: false }).eq('id', id)
    await audit('login_link_made', id, {})
    const { data: who } = await admin.from('profiles').select('role').eq('id', id).maybeSingle()
    return reply({ url: `${who?.role === 'admin' ? ADMIN_APP : CLEANER_APP}/?code=${code}` })
  }

  if (action === 'revoke_links') {
    const id = String(body.id ?? '')
    await admin.from('login_links').update({ revoked_at: new Date().toISOString() }).eq('user_id', id).is('revoked_at', null)
    await audit('login_links_revoked', id, {})
    return reply({ ok: true })
  }

  // Edit a person: name, email, phone, role, test account. Email changes the sign in email too.
  if (action === 'update') {
    const id = String(body.id ?? '')
    const { data: before } = await admin.from('profiles').select('id, role, full_name, email, phone, is_test, active').eq('id', id).maybeSingle()
    if (!before) return reply({ error: 'Person not found.' }, 404)
    if (await protectedAdmin(id)) return reply({ error: 'Test Mode cannot change a real admin.' }, 403)
    const fullName = body.full_name === undefined ? before.full_name : String(body.full_name).trim()
    const email = body.email === undefined ? before.email : String(body.email).trim().toLowerCase()
    const phone = body.phone === undefined ? before.phone : (String(body.phone ?? '').trim() || null)
    const role = body.role === undefined ? before.role : body.role === 'admin' ? 'admin' : 'cleaner'
    const isTest = body.is_test === undefined ? before.is_test : body.is_test === true
    if (!fullName) return reply({ error: 'Please enter a name.' }, 400)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '')) return reply({ error: 'Please enter a valid email.' }, 400)
    if (id === actorId && role !== 'admin') return reply({ error: 'You cannot remove your own admin role.' }, 400)
    if (id === actorId && isTest) return reply({ error: 'You cannot mark your own account as a test account.' }, 400)
    if (before.role === 'admin' && role !== 'admin' && before.active) {
      const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin').eq('active', true).eq('is_test', false).neq('id', id)
      if (!count) return reply({ error: 'RoyalSTR needs at least one active admin.' }, 400)
    }
    if (email !== before.email) {
      const { error } = await admin.auth.admin.updateUserById(id, { email: email!, email_confirm: true })
      if (error) return reply({ error: /already|registered|exists/i.test(error.message) ? 'Someone else already uses that email.' : 'Could not change the sign in email.' }, 400)
    }
    const { error: pErr } = await admin.from('profiles').update({ full_name: fullName, email, phone, role, is_test: isTest }).eq('id', id)
    if (pErr) {
      if (email !== before.email) await admin.auth.admin.updateUserById(id, { email: before.email!, email_confirm: true })
      return reply({ error: pErr.message.includes('at least one active admin') ? 'RoyalSTR needs at least one active admin.' : 'Could not save these details.' }, 400)
    }
    if (fullName !== before.full_name) await admin.auth.admin.updateUserById(id, { user_metadata: { full_name: fullName } })
    const changed: Record<string, unknown> = {}
    for (const [k, v] of Object.entries({ full_name: fullName, email, phone, role, is_test: isTest })) if ((before as Record<string, unknown>)[k] !== v) changed[k] = v
    await audit('person_updated', id, changed)
    return reply({ ok: true })
  }

  // Invite: emails the person a one time link to choose their own password (the Forgot password email).
  if (action === 'invite') {
    const id = String(body.id ?? '')
    const { data: p } = await admin.from('profiles').select('email, role, active, is_test').eq('id', id).maybeSingle()
    if (!p?.email) return reply({ error: 'Person not found.' }, 404)
    if (!p.active) return reply({ error: 'Turn this person on first.' }, 400)
    if (p.is_test || p.email.endsWith('@royalstr-ops.app')) return reply({ error: 'This account has no real email to send to.' }, 400)
    const r = await fetch(`${url}/functions/v1/password-reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: anonKey, Origin: p.role === 'admin' ? ADMIN_APP : CLEANER_APP },
      body: JSON.stringify({ email: p.email }),
    }).catch(() => null)
    if (!r?.ok) return reply({ error: 'Could not send the email. Make a temporary password instead.' }, 502)
    await audit('invite_sent', id, {})
    return reply({ ok: true, email: p.email, note: 'At most one email every 2 minutes and 5 a day per address.' })
  }

  // Removing a person: preview first, then delete with the same rules (checked again in the database).
  if (action === 'preview_delete' || action === 'delete') {
    const id = String(body.id ?? '')
    if (await protectedAdmin(id)) return reply({ error: 'Test Mode cannot remove a real admin.' }, 403)
    if (action === 'preview_delete') {
      const { data, error } = await admin.rpc('rs_person_preview', { p_actor: actorId, p_user: id })
      if (error) return reply({ error: error.message }, 400)
      return reply(data)
    }
    const { data, error } = await admin.rpc('rs_person_delete', { p_actor: actorId, p_user: id, p_confirm_unassign: body.confirm_unassign === true })
    if (error) return reply({ error: error.message }, 400)
    const files = ((data as { files: { bucket: string; path: string }[] }).files ?? [])
    const byBucket = new Map<string, string[]>()
    for (const f of files) byBucket.set(f.bucket, [...(byBucket.get(f.bucket) ?? []), f.path])
    let filesLeft = 0
    for (const [bucket, paths] of byBucket) {
      for (let i = 0; i < paths.length; i += 100) {
        const { error: sErr } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100))
        if (sErr) filesLeft += Math.min(100, paths.length - i)
      }
    }
    const { error: uErr } = await admin.auth.admin.deleteUser(id)
    await audit('person_deleted', id, { ...(data as { preview: Record<string, unknown> }).preview, files: files.length, files_left: filesLeft, sign_in_removed: !uErr })
    return reply({ ok: true, files: files.length, files_left: filesLeft, sign_in_removed: !uErr })
  }

  return reply({ error: 'Unknown action.' }, 400)
})
