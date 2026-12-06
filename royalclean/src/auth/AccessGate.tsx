import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { getExplicitOpsClient } from "../manager/opsAuth";
import { ensureAccess } from "./session";

/** Opens the workspace with the signed-in account, or TenOuttaTen open access when nobody is signed in.
 *  One check on open and again only when the account signs out or changes. */
export function AccessGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ ready: boolean; error: string; user: string | null }>({ ready: false, error: "", user: null });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const configured = getExplicitOpsClient();
    if (!configured.ok) { setState({ ready: false, error: configured.error, user: null }); return; }
    const api = configured.value;
    let alive = true;
    let user: string | null = null;
    const open = () => {
      ensureAccess(api)
        .then((who) => { if (alive) { user = who.id; setState({ ready: true, error: "", user: who.id }); } })
        .catch((e) => { if (alive) setState({ ready: false, error: e instanceof Error ? e.message : "TenOuttaTen could not be opened. Please retry.", user: null }); });
    };
    api.auth.startAutoRefresh();
    const sub = api.auth.onAuthStateChange((event, session) => {
      // Token refresh for the same account changes nothing on screen.
      if (event === "SIGNED_OUT" || (session && user && session.user.id !== user)) {
        setState({ ready: false, error: "", user: null });
        setTimeout(open, 0); // outside the SDK's auth lock
      }
    }).data.subscription;
    open();
    return () => { alive = false; sub.unsubscribe(); api.auth.stopAutoRefresh(); };
  }, [retry]);

  if (state.ready) return <>{children}</>;
  return <main className="ops-access-page">
    <section className="ops-access-card" aria-busy={!state.error}>
      {state.error ? <>
        <p role="alert">{state.error}</p>
        <button className="ops-signin" type="button" onClick={() => { setState({ ready: false, error: "", user: null }); setRetry((v) => v + 1); }}>Retry</button>
      </> : <p role="status">Opening TenOuttaTen…</p>}
    </section>
  </main>;
}

export default AccessGate;
