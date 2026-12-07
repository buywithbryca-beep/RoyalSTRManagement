import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { BrandWordmark } from "./components/BrandWordmark";
import { registerPwa, applyPwaUpdate, PWA_UPDATE_EVENT } from "./pwa";
import { hasOpsAccountEntryIntent } from "./auth/routeIntent";

// Dec 6, 2026: TENouttaTEN's real app only. Manus's practice mode, local sandbox, Analyzer demos and internal
// testing portal were removed; every screen uses the real backend. Each workspace loads only when opened.
const ManagerApp = lazy(() => import("./manage/ManagerApp"));
const Analyzer = lazy(() => import("./kdabra/Analyzer"));
const CleanerApp = lazy(() => import("./clean/CleanerApp"));
const OpsAccountRoute = lazy(() => import("./auth/OpsAccountRoute"));
const AccessGate = lazy(() => import("./auth/AccessGate"));
const SignIn = lazy(() => import("./auth/SignIn"));

// The route is the path only; screens read their own ?details (Dec 6, 2026: Analyzer ?job=&room=, New clean ?home=).
const normalize = (p: string) => new URL(p, window.location.origin).pathname.replace(/\/$/, "") || "/clean";

function useRoute(guard: { current: (() => boolean) | null }, onAccepted: () => void) {
  const [path, setPath] = useState(() => normalize(window.location.pathname));
  const current = useRef(path);
  const [, setTick] = useState(0);
  const canLeave = () => !guard.current || guard.current();
  useEffect(() => {
    const listener = () => {
      if (!canLeave()) { window.history.pushState(null, "", current.current); return; }
      onAccepted();
      current.current = normalize(window.location.pathname);
      setPath(current.current);
    };
    window.addEventListener("popstate", listener);
    return () => window.removeEventListener("popstate", listener);
  }, []);
  const navigate = useCallback((next: string) => {
    if (!canLeave()) return;
    window.history.pushState(null, "", next);
    onAccepted();
    current.current = normalize(next);
    setPath(current.current);
    setTick((t) => t + 1);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return { path, navigate };
}

function Mark() {
  return <div className="brand"><img src="/clean/assets/icons/icon-192.png" width="48" height="48" alt="" /><BrandWordmark /></div>;
}

function Loading({ children }: { children: ReactNode }) {
  return <main className="app-shell"><p role="status">{children}</p></main>;
}

export default function App() {
  const guard = useRef<(() => boolean) | null>(null);
  const registerGuard = useCallback((g: (() => boolean) | null) => { guard.current = g; }, []);
  const [accountEntry, setAccountEntry] = useState(() => hasOpsAccountEntryIntent(window.location));
  const { path, navigate } = useRoute(guard, () => setAccountEntry(hasOpsAccountEntryIntent(window.location)));
  const requirePasswordChange = useCallback(() => navigate("/reset-password"), [navigate]);
  const [now, setNow] = useState(() => Date.now());
  const [pwa, setPwa] = useState({ update: false, message: "" });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    const update = (event: Event) => { const d = (event as CustomEvent).detail; setPwa({ update: !!d.available, message: d.error || "" }); };
    window.addEventListener(PWA_UPDATE_EVENT, update);
    if (import.meta.env.PROD) void registerPwa({ hasUnsavedChanges: () => !!(guard.current && ((guard.current as (() => boolean) & { hasUnsavedChanges?: () => boolean }).hasUnsavedChanges?.() ?? false)) });
    return () => { window.clearInterval(timer); window.removeEventListener(PWA_UPDATE_EVENT, update); };
  }, []);

  const banner = (pwa.update || pwa.message) && <div className="flow-status" role="status">{pwa.message || "An update is ready."}{pwa.update && <button className="text-button" onClick={() => void applyPwaUpdate()}>Update and reload</button>}</div>;

  if (accountEntry || path === "/reset-password") {
    const leave = (next: string) => { registerGuard(null); setAccountEntry(false); navigate(next); };
    return <Suspense fallback={<Loading>Opening account…</Loading>}><OpsAccountRoute onComplete={leave} onCancel={() => leave("/")} registerNavigationGuard={registerGuard} /></Suspense>;
  }
  if (path === "/clean/ops" || path.startsWith("/clean/ops/")) {
    return <>{banner}<Suspense fallback={<Loading>Opening Manager…</Loading>}><AccessGate><ManagerApp path={path} navigate={navigate} /></AccessGate></Suspense></>;
  }
  if (path === "/clean/analyzer" || path.startsWith("/clean/analyzer/")) {
    return <>{banner}<Suspense fallback={<Loading>Opening KDABRA Analyzer…</Loading>}><AccessGate><Analyzer path={path} navigate={navigate} /></AccessGate></Suspense></>;
  }
  if (path === "/clean/worker" || path.startsWith("/clean/worker/")) {
    return <>{banner}<Suspense fallback={<Loading>Opening Cleaner…</Loading>}><AccessGate><CleanerApp path={path} navigate={navigate} /></AccessGate></Suspense></>;
  }
  // Landing ("/", "/clean", "/clean/profile" and any retired practice address). Design overhaul Dec 6, 2026.
  return <main className="os-landing">{banner}
    <header className="os-landing-top"><Mark /></header>
    <section className="os-landing-hero">
      <p className="eyebrow">THE PROPERTY SERVICES OPERATING SYSTEM</p>
      <h1>Every property,<br />ten out of ten.</h1>
      <p className="os-landing-lead">Cleaning, inspections, supplies and reports for your homes, in one place.</p>
    </section>
    <section className="os-landing-cards" aria-label="Workspaces">
      <button type="button" className="os-land-card tone-cobalt" onClick={() => navigate("/clean/worker")}>
        <span className="os-land-text"><small>For cleaners</small><strong>Cleaner</strong><span>Today's cleans, rooms, photos and Finish clean</span></span>
        <span className="os-land-art" aria-hidden="true" style={{ WebkitMaskImage: "url(/clean/assets/line/rooms.webp)", maskImage: "url(/clean/assets/line/rooms.webp)" }} />
      </button>
      <button type="button" className="os-land-card tone-navy" onClick={() => navigate("/clean/ops")}>
        <span className="os-land-text"><small>For managers</small><strong>Manager</strong><span>Operations, calendar, homes, team, quality and reports</span></span>
        <span className="os-land-art" aria-hidden="true" style={{ WebkitMaskImage: "url(/clean/assets/line/finish.webp)", maskImage: "url(/clean/assets/line/finish.webp)" }} />
      </button>
    </section>
    <section className="os-landing-signin"><Suspense fallback={null}><SignIn /></Suspense></section>
    <footer className="os-landing-foot">tenouttaten.ca</footer>
  </main>;
}
