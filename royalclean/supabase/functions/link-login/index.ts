// link-login: signs a cleaner in from their personal link (https://royalstr-ops.netlify.app/?code=...).
// Only a SHA-256 hash of each code is stored. Revoked links and inactive people are refused.
import { createClient } from 'npm:@supabase/supabase-js@2'

const ALLOWED_ORIGINS = ['https://royalstr-ops.netlify.app', 'https://www.tenouttaten.ca', 'https://tenouttaten.ca', 'https://royalstr.ca', 'https://www.royalstr.ca', 'http://localhost:5173', 'http://localhost:4173', 'http://localhost:4174']

function cors(req: Request) {
  const origin = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  const headers = { ...cors(req), 'Content-Type': 'application/json' }
  const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers })
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405)

  let code = ''
  try {
    code = String((await req.json()).code ?? '').trim()
  } catch {
    return reply({ error: 'Invalid request.' }, 400)
  }
  if (code.length < 16 || code.length > 64) return reply({ error: 'This link is not valid.' }, 400)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const { data: link, error: lookupError } = await admin
    .from('login_links')
    .select('id, user_id, revoked_at, profiles!login_links_user_id_fkey(email, active)')
    .eq('token_hash', await sha256(code))
    .maybeSingle()
  if (lookupError) console.error('link lookup failed', lookupError.message)
  const person = link?.profiles as unknown as { email: string; active: boolean } | null
  if (!link || link.revoked_at || !person?.active) {
    return reply({ error: 'This link has expired. Please ask your manager for a new one.' }, 403)
  }

  const { data: magic, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email: person.email })
  if (error || !magic?.properties?.hashed_token) return reply({ error: 'Could not sign you in. Please try again.' }, 500)
  await admin.from('login_links').update({ last_used_at: new Date().toISOString() }).eq('id', link.id)
  return reply({ token_hash: magic.properties.hashed_token })
})
