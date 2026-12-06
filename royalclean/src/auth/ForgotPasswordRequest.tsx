import { useId, useRef, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

/** Existing shared password-reset Edge Function; no invitations, resets, or messages are automatic. */
export function ForgotPasswordRequest({ api }: { api: SupabaseClient }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const locked = useRef(false);
  const request = async () => {
    if (locked.current) return;
    const address = email.trim().toLowerCase();
    if (address.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setMessage('Enter a valid email address.');
      return;
    }
    locked.current = true;
    setBusy(true);
    setMessage('');
    try {
      const response = await api.functions.invoke('password-reset', { body: { email: address } });
      if (response.error || response.data?.ok !== true) throw new Error();
      setMessage('If this is an eligible active account, recovery instructions will be sent. Check your inbox and spam folder. Existing recovery emails may still open RoyalSTR while cleaner links are being migrated.');
      setEmail('');
    } catch {
      setMessage('Recovery could not be requested. Check your connection and try again. No email delivery is confirmed.');
    } finally {
      locked.current = false;
      setBusy(false);
    }
  };
  return <section aria-label="Existing account password recovery">
    <button type="button" className="text-button" aria-expanded={open} aria-controls={id} disabled={busy}
      onClick={() => { setOpen(!open); setMessage(''); }}>Forgot password?</button>
    {open && <div id={id} className="ops-session-notice">
      <label htmlFor={`${id}-email`}>Account email</label>
      <input id={`${id}-email`} type="email" autoComplete="email" value={email} disabled={busy}
        onChange={(event) => { setEmail(event.target.value); setMessage(''); }} />
      <button type="button" className="ops-submit" disabled={busy} onClick={() => void request()}>
        {busy ? 'Requesting recovery…' : 'Send recovery instructions'}
      </button>
      <p role="status" aria-live="polite">{message}</p>
    </div>}
  </section>;
}
