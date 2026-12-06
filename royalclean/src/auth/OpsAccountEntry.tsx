import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BrandWordmark } from "../components/BrandWordmark";
import { createOpsAccountEntry, parseOpsAccountEntry } from "./opsAccountProtocol.ts";
import "../manager/opsPortal.css";

export interface OpsAccountEntryProps {
  /** The existing getExplicitOpsClient() instance; never create a second auth client. */
  api: SupabaseClient;
  onComplete: (path: string) => void;
  onCancel: () => void;
  /** Parent draft guard. Do NOT pass a dispatcher that calls this component's registered guard. */
  requestNavigation?: () => boolean;
  registerNavigationGuard?: (guard: (() => boolean) | null) => void;
  /** Normal signed-in password change, without a recovery email flow. */
  mode?: "auto" | "password";
}

type Controller = ReturnType<typeof createOpsAccountEntry>;
interface CachedEntry {
  path: string;
  signature: string;
  mode: "auto" | "password";
  controller: Controller;
  guard?: () => boolean;
}
// In-memory bookkeeping only, scoped to the existing SDK instance. A StrictMode
// replay or remount after URL scrubbing must not consume credentials twice.
// No tokens/passwords are written to browser storage by this module.
const pendingEntries = new WeakMap<SupabaseClient, CachedEntry>();

function captureEntry(api: SupabaseClient, mode: "auto" | "password"): CachedEntry {
  const url = new URL(window.location.href);
  let entry = parseOpsAccountEntry(url);
  if (mode === "password" && entry.kind === "none") entry = { kind: "password" };
  const signature = JSON.stringify(entry);
  const cached = pendingEntries.get(api);
  const cleanUrl = !url.search && !url.hash;
  if (cached && cached.path === url.pathname && cached.mode === mode &&
    (cached.signature === signature || (cleanUrl && (entry.kind === "none" || entry.kind === "password")))) return cached;
  const record: CachedEntry = { path: url.pathname, mode, signature, controller: null as unknown as Controller };
  record.controller = createOpsAccountEntry(api, entry, {
    requestNavigation: () => record.guard?.() !== false,
    scrubUrl: () => {
      // No request, router transition, or redirect. Parent retains captured intent.
      window.history.replaceState(window.history.state, "", record.path);
      record.signature = "consumed-or-pending";
    },
  });
  pendingEntries.set(api, record);
  return record;
}

/** Parent captures route intent BEFORE URL scrubbing. Fixed destinations are
 * active admin /clean/ops and active cleaner /. No invitation/email/admin writes.
 */
export function OpsAccountEntry({ api, onComplete, onCancel, requestNavigation, registerNavigationGuard, mode = "auto" }: OpsAccountEntryProps) {
  const [record] = useState(() => captureEntry(api, mode));
  const controller = record.controller;
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const mounted = useRef(false);
  const locked = state.busy || state.phase === "loading" || state.phase === "sync";
  const dirty = !!password || !!confirmation;
  const canLeave = useCallback(() => {
    const current = controller.getSnapshot();
    if (current.busy || current.phase === "loading" || current.phase === "sync") return false;
    return !dirty || window.confirm("Discard the password you have not saved?");
  }, [controller, dirty]);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { record.guard = requestNavigation; }, [record, requestNavigation]);
  useEffect(() => { void controller.start(); }, [controller]);
  useEffect(() => {
    registerNavigationGuard?.(canLeave);
    return () => registerNavigationGuard?.(null);
  }, [registerNavigationGuard, canLeave]);
  useEffect(() => {
    if (!locked && !dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [locked, dirty]);

  const cancel = () => {
    if (!canLeave() || requestNavigation?.() === false) return;
    if (pendingEntries.get(api) === record) pendingEntries.delete(api);
    setPassword(""); setConfirmation("");
    onCancel();
  };
  const complete = async () => {
    const path = await controller.complete();
    if (!path || !mounted.current) return;
    if (pendingEntries.get(api) === record) pendingEntries.delete(api);
    onComplete(path);
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    await controller.savePassword(password, confirmation);
    if (!mounted.current) return;
    const phase = controller.getSnapshot().phase;
    if (phase === "sync" || phase === "ready") { setPassword(""); setConfirmation(""); }
  };

  return <main className="ops-access-page">
    <button className="ops-back" type="button" disabled={locked} onClick={cancel}>Back to sign in</button>
    <section className="ops-access-card" aria-labelledby="ops-account-entry-title" aria-busy={state.busy}>
      <div className="ops-access-brand">
        <img className="ops-access-logo" src="/clean/assets/royalclean-app-icon.webp" alt="" width="64" height="64" />
        <BrandWordmark />
      </div>
      <p className="ops-eyebrow">ROYALSTR OPS ACCOUNT</p>
      <h1 id="ops-account-entry-title">{state.phase === "password" ? "Choose your password" : state.phase === "sync" ? "Finish account setup" : "Account access"}</h1>
      {state.message && <p className={state.phase === "confirm" ? "ops-access-note" : "ops-access-error"} role={state.phase === "confirm" ? "status" : "alert"}>{state.message}</p>}
      {state.phase === "loading" && <p role="status">Verifying account access…</p>}
      {state.phase === "confirm" && <button className="ops-signin" type="button" disabled={state.busy} onClick={() => void controller.confirmSwitch()}>{state.switchingAccount ? "Switch account and continue" : "Continue with this link"}</button>}
      {state.phase === "password" && <>
        <p>Use at least 8 characters. Your password belongs to your existing OPS account.</p>
        <form onSubmit={(event) => void save(event)}>
          <label htmlFor="ops-new-password">New password</label>
          <input id="ops-new-password" type="password" autoComplete="new-password" required minLength={8} disabled={state.busy} value={password} onChange={(event) => setPassword(event.target.value)} />
          <label htmlFor="ops-confirm-password">Type it again</label>
          <input id="ops-confirm-password" type="password" autoComplete="new-password" required minLength={8} disabled={state.busy} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
          <button className="ops-signin" type="submit" disabled={state.busy}>{state.busy ? "Saving and verifying…" : "Save password"}</button>
        </form>
      </>}
      {state.phase === "sync" && <>
        <p>Your password has already been saved. Only the existing OPS profile confirmation will be retried.</p>
        <button className="ops-signin" type="button" disabled={state.busy} onClick={() => void controller.retry()}>{state.busy ? "Confirming account setup…" : "Retry account synchronization"}</button>
      </>}
      {state.phase === "ready" && <>
        <p role="status">Your active OPS account is verified{mode === "password" ? " and your password is saved" : ""}. Continue to your workspace.</p>
        <button className="ops-signin" type="button" disabled={state.busy} onClick={() => void complete()}>{state.busy ? "Verifying account…" : "Continue"}</button>
      </>}
      {state.phase === "error" && <button className="ops-signin" type="button" disabled={state.busy} onClick={() => void controller.retry()}>{state.busy ? "Checking…" : "Retry account access"}</button>}
      {state.phase === "none" && <p>Open your personal sign-in link or use your existing OPS account credentials.</p>}
      <p className="ops-access-footnote">This uses your existing OPS account on this device. No new account, invitation, or password-reset email is created here.</p>
    </section>
  </main>;
}

export default OpsAccountEntry;
