import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { getExplicitOpsClient } from "../manager/opsAuth";
import { signInWithPassword, signOut, whoami, type Who } from "./session";

/** Optional sign in. Not required while Bryan evaluates the app; Cleaner and Manager open without it. */
export default function SignIn({ onChange, startOpen = false, note }: { onChange?: () => void; startOpen?: boolean; note?: string } = {}) {
  const configured = useState(() => getExplicitOpsClient())[0];
  const api = configured.ok ? configured.value : null;
  const [who, setWho] = useState<Who | null>(null);
  const [open, setOpen] = useState(startOpen);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (api) void whoami(api).then(setWho).catch(() => setWho(null)); }, [api]);
  if (!api) return null;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError("");
    try { setWho(await signInWithPassword(api, email, password)); setPassword(""); setOpen(false); onChange?.(); }
    catch (e) { setError(e instanceof Error ? e.message : "Sign in failed."); }
    finally { setBusy(false); }
  };
  const signedIn = who && !who.open;
  return <section className="profile-navigation-group signin-panel" aria-label="Account">
    <h2>Account</h2>
    {signedIn ? <p className="page-description">Signed in as <strong>{who.name}</strong>. <button type="button" className="text-button" onClick={() => void signOut(api).then(() => { setWho(null); onChange?.(); })}>Sign out</button></p>
      : open ? <form className="signin-form" onSubmit={submit}>
        <label>Email<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error && <p role="alert" className="time-clock-error">{error}</p>}
        <div className="signin-actions"><button type="submit" className="ops-signin" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button><button type="button" className="text-button" onClick={() => setOpen(false)}>Cancel</button></div>
      </form>
      : <p className="page-description">{note ?? "You can use TenOuttaTen without an account for now."} <button type="button" className="text-button" onClick={() => setOpen(true)}>Sign in with email</button></p>}
  </section>;
}

