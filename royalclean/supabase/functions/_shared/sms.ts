// Twilio text messages to RoyalSTR admins' own phone numbers and, since Dec 4, 2026, to cleaners about their own cleans
// (profiles.phone). Never to guests.
// Secrets: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER.

export function toE164(phone: string | null | undefined): string | null {
  const d = String(phone ?? '').replace(/[^\d+]/g, '')
  if (!d) return null
  if (d.startsWith('+')) return d.length >= 11 ? d : null
  if (d.length === 10) return `+1${d}`
  if (d.length === 11 && d.startsWith('1')) return `+${d}`
  return null
}

export function smsReady() {
  return !!(Deno.env.get('TWILIO_ACCOUNT_SID') && Deno.env.get('TWILIO_AUTH_TOKEN') && Deno.env.get('TWILIO_FROM_NUMBER'))
}

export async function sendSms(to: string, body: string): Promise<{ ok: boolean; error?: string }> {
  const sid = Deno.env.get('TWILIO_ACCOUNT_SID') ?? ''
  const token = Deno.env.get('TWILIO_AUTH_TOKEN') ?? ''
  const from = Deno.env.get('TWILIO_FROM_NUMBER') ?? ''
  if (!sid || !token || !from) return { ok: false, error: 'Texting is not set up yet.' }
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${btoa(`${sid}:${token}`)}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Body: body.replace(/\s+[—–]\s+/g, ', ').slice(0, 1500) }),
  })
  if (r.ok) return { ok: true }
  const t = await r.text()
  console.error('twilio', r.status, t.slice(0, 300))
  let msg = 'The text could not be sent right now.'
  try {
    const j = JSON.parse(t) as { code?: number; message?: string }
    if (j.code === 21608 || j.code === 21614 || /unverified/i.test(j.message ?? '')) msg = 'Twilio trial accounts can only text numbers verified in Twilio. Verify this number in Twilio, or upgrade the account.'
    else if (j.code === 20003) msg = 'Twilio did not accept the account details. Check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in Supabase Secrets.'
    else if (j.code === 21606 || j.code === 21659) msg = 'Twilio says the From number cannot send texts. Check TWILIO_FROM_NUMBER.'
    else if (j.message) msg = `Twilio: ${j.message}`
  } catch { /* default */ }
  return { ok: false, error: msg }
}
