// TENouttaTEN OS onboarding (Dec 6, 2026). Six slides from the owner approved designs (assets/source/onboarding).
// Illustrations are cropped from those designs; text, dots and buttons are real, responsive elements.
// Shown once per person on each device (localStorage, keyed by the signed in account id) and reopened from Help.
import { useCallback, useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { whoami } from "../auth/session";
import "./onboarding.css";

const ART = "/clean/assets/onboarding";
const SLIDES = [
  { art: "clock-in", title: "Clock in with confidence", body: "When you arrive, start the clean once. If your manager turns on location for attendance, your phone shares it only as you start and finish. TENouttaTEN never tracks you in the background." },
  { art: "photos-notes", title: "Snap photos and leave notes", body: "After the clean, take a quick photo of each completed room and add notes so management can clearly see what was done." },
  { art: "inventory", title: "Update inventory as you go", body: "Mark items refilled, flag low stock, or request supplies before the next guest arrives." },
  { art: "issues", title: "Report general issues fast", body: "Spotted something off? Log missing items, damage, or guest related issues in just a few taps." },
  { art: "analyzer", title: "Use KDABRA Analyzer for repairs", body: "Take a photo or video and KDABRA helps identify possible repair concerns, giving your manager clearer preliminary assessment information faster." },
  { art: "tracked", title: "Everything is tracked for you", body: "Your cleans, working hours, photos, notes, inventory updates, purchases and issue reports stay organized in one place. When you are done, tap Finish clean to send everything to management." },
];
const KEY = "tot.onboarding.v1";
const OPEN_EVENT = "tot:onboarding";

/** Opens the onboarding from anywhere (Help buttons). */
export function openOnboarding() { window.dispatchEvent(new Event(OPEN_EVENT)); }

function seenKey(user: string) { return `${KEY}:${user}`; }
function hasSeen(user: string) { try { return localStorage.getItem(seenKey(user)) === "done"; } catch { return true; } }
function markSeen(user: string) { try { localStorage.setItem(seenKey(user), "done"); } catch { /* private mode: shows again next time */ } }

/** Shows the onboarding the first time a person opens the app on this device, and whenever openOnboarding() is called. */
export function OnboardingGate({ client, auto = true }: { client: SupabaseClient; auto?: boolean }) {
  const [user, setUser] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let live = true;
    void whoami(client).then((w) => { if (!live || !w) return; setUser(w.id); if (auto && !hasSeen(w.id)) setOpen(true); }).catch(() => undefined);
    return () => { live = false; };
  }, [client, auto]);
  useEffect(() => { const on = () => setOpen(true); window.addEventListener(OPEN_EVENT, on); return () => window.removeEventListener(OPEN_EVENT, on); }, []);
  if (!open) return null;
  return <Onboarding onDone={() => { if (user) markSeen(user); setOpen(false); }} />;
}

export function Onboarding({ onDone }: { onDone: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;
  const go = useCallback((i: number) => {
    const el = track.current; if (!el) return;
    const next = Math.max(0, Math.min(SLIDES.length - 1, i));
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: next * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
    setIndex(next);
  }, []);
  // Swiping moves the track natively (scroll snap); this keeps the dots in step.
  const onScroll = () => { const el = track.current; if (!el || !el.clientWidth) return; const i = Math.round(el.scrollLeft / el.clientWidth); if (i !== index) setIndex(i); };
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "ArrowRight") go(index + 1); else if (e.key === "ArrowLeft") go(index - 1); else if (e.key === "Escape") onDone(); };
    window.addEventListener("keydown", key); document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = ""; };
  }, [go, index, onDone]);
  useEffect(() => { const r = () => go(index); window.addEventListener("resize", r); return () => window.removeEventListener("resize", r); }, [go, index]);
  return (
    <div className="onb" role="dialog" aria-modal="true" aria-label="Welcome to TENouttaTEN OS">
      <div className="onb-card">
        <header className="onb-head">
          <img className="onb-icon" src={`${ART}/app-icon.png`} alt="" width={64} height={64} />
          <span className="onb-brand"><span className="onb-word">TENouttaTEN<span className="onb-dot">.</span></span><span className="onb-sub">OS</span></span>
          {!last && <button type="button" className="onb-skip" onClick={onDone}>Skip</button>}
        </header>
        <div className="onb-track" ref={track} onScroll={onScroll}>
          {SLIDES.map((s, i) => (
            <section key={s.art} className={`onb-slide${i === index ? " on" : ""}`} aria-hidden={i !== index} aria-roledescription="slide" aria-label={`${i + 1} of ${SLIDES.length}`}>
              <img className="onb-art" src={`${ART}/${s.art}.webp`} alt="" width={760} height={690} loading={i < 2 ? "eager" : "lazy"} decoding="async" />
              <h2 className="onb-title">{s.title}</h2>
              <p className="onb-body">{s.body}</p>
            </section>
          ))}
        </div>
        <div className="onb-progress">
          <div className="onb-dots" role="tablist" aria-label="Slides">
            {SLIDES.map((s, i) => <button key={s.art} type="button" role="tab" aria-selected={i === index} aria-label={`Slide ${i + 1}`} className={i === index ? "on" : ""} onClick={() => go(i)} />)}
          </div>
          <span className="onb-count">{index + 1} of {SLIDES.length}</span>
        </div>
        <div className="onb-actions">
          {index > 0 ? <button type="button" className="onb-back" onClick={() => go(index - 1)}>Back</button> : <span className="onb-back-space" />}
          <button type="button" className="onb-next" onClick={() => (last ? onDone() : go(index + 1))}>
            {last ? "Get started" : <>Next<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></>}
          </button>
        </div>
      </div>
    </div>
  );
}
