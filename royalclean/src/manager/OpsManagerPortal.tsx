import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeftIcon, ShieldCheckIcon, SignOutIcon } from "@phosphor-icons/react";
import { BrandWordmark } from "../components/BrandWordmark";
import { ManagerWorkspace } from "./ManagerWorkspace";
import { ManagerCleanDetail } from "./ManagerCleanDetail";
import { createOpsManagerGateway } from "./opsGateway";
import { getExplicitOpsClient, readOpsManagerIdentity, type OpsManagerIdentity } from "./opsAuth";
import type { ManagerAdapter } from "./model";
import "./opsPortal.css";

interface Props {
  path: string; navigate: (path: string) => void; now: number;
  registerNavigationGuard: (guard: (() => boolean) | null) => void;
}
const PORTAL = "/clean/ops";
const INTERNAL = "/clean/manager";
export default function OpsManagerPortal({ path, navigate, now, registerNavigationGuard }: Props) {
  const configured = useMemo(getExplicitOpsClient, []);
  const api = configured.ok ? configured.value : null;
  const [identity, setIdentity] = useState<OpsManagerIdentity | null>(null);
  const [adapterRecord, setAdapterRecord] = useState<{ identity: OpsManagerIdentity; adapter: ManagerAdapter } | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [checkAttempt, setCheckAttempt] = useState(0);
  const sequence = useRef(0);
  const verifiedUid = useRef<string | null>(null);
  const childGuard = useRef<(() => boolean) | null>(null);
  const registerChildGuard = useCallback((guard: (() => boolean) | null) => {
    childGuard.current = guard;
    registerNavigationGuard(guard);
  }, [registerNavigationGuard]);
  const clearPrivateAccess = useCallback((message: string) => {
    ++sequence.current;
    verifiedUid.current = null;
    setIdentity(null); setChecking(false); setError(message);
  }, []);
  // Gateway construction subscribes to Auth. It must run in a committed effect,
  // not a memo calculation which StrictMode is allowed to discard.
  useEffect(() => {
    if (!api || !identity) { setAdapterRecord(null); return; }
    const adapter = createOpsManagerGateway(api, { onAuthFailure: clearPrivateAccess });
    setAdapterRecord({ identity, adapter });
    return () => adapter.dispose?.();
  }, [api, identity, clearPrivateAccess]);
  const adapter = adapterRecord?.identity === identity ? adapterRecord.adapter : null;
  const go = useCallback((next: string) => {
    navigate(next === INTERNAL || next.startsWith(`${INTERNAL}/`) ? `${PORTAL}${next.slice(INTERNAL.length)}` : next);
  }, [navigate]);

  useEffect(() => {
    if (!api) { setChecking(false); return; }
    api.auth.startAutoRefresh();
    const listener = api.auth.onAuthStateChange((event, session) => {
      // Synchronous callback only: awaiting another auth call here can deadlock.
      if (["TOKEN_REFRESHED", "SIGNED_IN"].includes(event) && session?.user.id === verifiedUid.current) return;
      ++sequence.current;
      verifiedUid.current = null;
      setIdentity(null); setChecking(true);
      setCheckAttempt((attempt) => attempt + 1);
    });
    return () => { listener.data.subscription.unsubscribe(); api.auth.stopAutoRefresh(); ++sequence.current; };
  }, [api]);
  useEffect(() => {
    if (!api) return;
    const request = ++sequence.current;
    let current = true;
    setChecking(true); setIdentity(null);
    void (async () => {
      const local = await api.auth.getSession();
      if (local.error) throw new Error("The saved session could not be read. Sign in again.");
      // A missing local session is only a negative check, never authorization.
      if (!local.data.session) return;
      const result = await readOpsManagerIdentity(api);
      if (!current || request !== sequence.current) return;
      if (result.ok) { verifiedUid.current = result.value.id; setIdentity(result.value); setError(""); }
      else setError(result.error);
    })().catch(() => { if (current && request === sequence.current) setError("Your OPS session could not be verified. Reconnect and retry."); })
      .finally(() => { if (current && request === sequence.current) setChecking(false); });
    return () => { current = false; };
  }, [api, checkAttempt]);

  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!api || busy || checking) return;
    setBusy(true); setError("");
    try {
      const result = await api.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) setError("OPS sign in failed. Check the existing account credentials and your connection. No account was created or reset.");
      else setCheckAttempt((attempt) => attempt + 1);
    } catch { setError("OPS sign in could not be confirmed. Check your connection and retry."); }
    finally { setPassword(""); setBusy(false); }
  };
  const signOut = async () => {
    if (!api || busy) return;
    if (childGuard.current && !childGuard.current()) return;
    setBusy(true); setIdentity(null); setError("");
    try {
      const result = await api.auth.signOut({ scope: "local" });
      if (result.error) setError("Sign out could not be confirmed. Keep this page open and retry signing out.");
    } catch { setError("Sign out could not be confirmed. Reconnect and retry."); }
    finally { setBusy(false); setChecking(false); }
  };

  if (identity && adapter) return <>
    <div className="ops-account-bar"><span>{identity.name}{identity.isTest ? " · OPS test account" : " · Existing OPS account"}</span><button type="button" onClick={() => void signOut()} disabled={busy}><SignOutIcon size={17} />Sign out this device</button></div>
    <ManagerWorkspace key={identity.id} sourceMode="ops" path={`${INTERNAL}${path.slice(PORTAL.length)}`} navigate={go} now={now} adapter={adapter}
      registerNavigationGuard={registerChildGuard} onExit={() => navigate("/clean/profile")}
      renderDetail={(job, snapshot, refresh) => <ManagerCleanDetail key={job.id} job={job} snapshot={snapshot} adapter={adapter} navigate={go} refresh={refresh} registerNavigationGuard={registerChildGuard} />} />
  </>;
  return <main className="ops-access-page">
    <button className="ops-back" type="button" disabled={busy} onClick={() => navigate("/clean/profile")}><ArrowLeftIcon size={19} />Back to Profile</button>
    <section className="ops-access-card">
      <div className="ops-access-brand">
        <img className="ops-access-logo" src="/clean/assets/royalclean-app-icon.webp" alt="" width="64" height="64" />
        <BrandWordmark />
      </div>
      <p className="ops-eyebrow">EXISTING ROYALSTR OPS</p><h1>Manager access</h1>
      <p>Use your existing OPS administrator account. This is separate from device Practice Mode and does not create a new account.</p>
      <div className="ops-access-note"><ShieldCheckIcon size={22} /><span>Live cleaning operations. Active administrators can create cleaning jobs, assign cleaners, reschedule or cancel unstarted jobs, and review submitted cleans. Property and cleaner management uses the same RoyalSTR records. Protected internal invitation schedules stay separate. Reservation records, payments and guest automations are not changed by these controls.</span></div>
      {!configured.ok && <p role="alert" className="ops-access-error">{configured.error}</p>}
      {error && <p role="alert" className="ops-access-error">{error}</p>}
      {checking || (identity && !adapter) ? <p role="status">Verifying your existing session…</p> : <form onSubmit={(event) => void signIn(event)}>
        <label htmlFor="ops-email">Existing OPS email</label><input id="ops-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} disabled={!api || busy} />
        <label htmlFor="ops-password">Password</label><input id="ops-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} disabled={!api || busy} />
        <button className="ops-signin" type="submit" disabled={!api || busy}>{busy ? "Verifying sign in…" : "Sign in to existing OPS"}</button>
      </form>}
      {api && !checking && <div className="ops-access-tools"><button type="button" disabled={busy} onClick={() => setCheckAttempt((attempt) => attempt + 1)}>Retry saved session</button><button type="button" disabled={busy} onClick={() => void signOut()}>Sign out this device</button></div>}
      <p className="ops-access-footnote">No credential reset, booking sync or payment is invoked. Private records are not saved in the offline shell. Confirmed operations write live RoyalSTR records and native cleaner notifications may run. Sign out on shared devices.</p>
    </section>
  </main>;
}
