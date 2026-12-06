// password-reset: "Forgot password?" on the RoyalSTR login. Emails a one time reset link through Resend
// (reports@mail.royalstr.ca). Always answers the same way, so it never reveals whether an email has an account.
// At most one email per address every 2 minutes and 5 a day (password_reset_log). Turned off people get nothing.
import { createClient } from 'npm:@supabase/supabase-js@2'

const APP = 'https://royalstr-ops.netlify.app'
const FROM = 'RoyalSTR <reports@mail.royalstr.ca>'
// Requests from royalstr.ca come back to royalstr.ca (team), everything else to the cleaner app.
const ROYAL = 'https://royalstr.ca'
const ALLOWED_ORIGINS = [APP, 'https://www.tenouttaten.ca', 'https://tenouttaten.ca', ROYAL, 'https://www.royalstr.ca', 'https://royalstr.netlify.app', 'http://localhost:5173', 'http://localhost:4173']

function cors(req: Request) {
  const origin = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : APP,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

Deno.serve(async (req) => {
  const headers = { ...cors(req), 'Content-Type': 'application/json' }
  const done = () => new Response(JSON.stringify({ ok: true }), { status: 200, headers })
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers })

  const from = req.headers.get('Origin') ?? ''
  const back = [ROYAL, 'https://www.royalstr.ca', 'https://royalstr.netlify.app'].includes(from) ? ROYAL : APP
  let email = ''
  try { email = String((await req.json()).email ?? '').trim().toLowerCase() } catch { /* empty */ }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200 || email.endsWith('@royalstr-ops.app')) return done()

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  try {
    const since = (ms: number) => new Date(Date.now() - ms).toISOString()
    const [{ count: recent }, { count: today }] = await Promise.all([
      admin.from('password_reset_log').select('email', { count: 'exact', head: true }).eq('email', email).gte('sent_at', since(2 * 60000)),
      admin.from('password_reset_log').select('email', { count: 'exact', head: true }).eq('email', email).gte('sent_at', since(86400000)),
    ])
    if ((recent ?? 0) > 0 || (today ?? 0) >= 5) return done()

    const { data: person } = await admin.from('profiles').select('full_name, active, is_test').eq('email', email).maybeSingle()
    if (!person || !person.active || person.is_test) return done()

    const { data: link, error } = await admin.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo: `${back}/reset-password` } })
    if (error || !link?.properties?.action_link) { console.error('reset link', error?.message); return done() }
    await admin.from('password_reset_log').insert({ email })

    const key = Deno.env.get('RESEND_API_KEY')
    if (!key) { console.error('reset: RESEND_API_KEY missing'); return done() }
    const first = (person.full_name ?? '').split(' ')[0]
    const url = link.properties.action_link
    const send = (from: string) => fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from, to: [email], subject: 'Reset your RoyalSTR password',
        text: `Hi${first ? ` ${first}` : ''},\n\nTap this link to choose a new password for RoyalSTR:\n${url}\n\nThe link works once and expires in about an hour. If you did not ask for this, ignore this email and nothing changes.`,
        html: `<div style="font-family:Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111111">
<div style="font-size:22px;font-weight:800">RoyalSTR</div><div style="font-size:13px;color:#6B6B6B">Short term rental management</div>
<p style="font-size:16px;line-height:1.5;margin-top:24px">Hi${first ? ` ${esc(first)}` : ''}, tap the button to choose a new password.</p>
<a href="${esc(url)}" style="display:inline-block;background:#111111;color:#FFFFFF;font-weight:700;font-size:16px;text-decoration:none;padding:14px 26px;border-radius:14px">Choose a new password</a>
<p style="font-size:13px;color:#6B6B6B;line-height:1.5;margin-top:24px">The link works once and expires in about an hour. If you did not ask for this, ignore this email and nothing changes.</p></div>`,
      }),
    })
    let r = await send(FROM)
    // While mail.royalstr.ca is not verified in Resend, fall back to Resend's own sender. Resend only delivers that
    // sender to the Resend account owner's address, so it helps the owner get back in and nobody else.
    if (r.status === 403) {
      const t = await r.text()
      console.error('reset resend', 403, t.slice(0, 200))
      if (/not verified/i.test(t)) r = await send('RoyalSTR <onboarding@resend.dev>')
    }
    if (!r.ok && !r.bodyUsed) console.error('reset resend', r.status, (await r.text()).slice(0, 200))
  } catch (e) { console.error('reset', String(e).slice(0, 200)) }
  return done()
})
