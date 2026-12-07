import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Camera, VideoCamera, ImageSquare, Microphone, Stop, X, CaretLeft, CaretRight, Scan, Wrench,
  CheckCircle, WarningCircle, ShieldWarning, PaperPlaneRight, Play, FilePdf, Trash, NotePencil,
} from '@phosphor-icons/react'
import { supabase, useMediaUrl, rangeText } from './support'
import { deleteAssessment, diagnose, followUp, saveNote, saveToRoom, upload, useAssessment, useRecords, type Assessment, type CleanContext, type Diagnosis, type Media } from './api'
import './os.css'
import './walk.css'
import { saveAssessmentPdf } from './pdf'
import { nextStepOf } from './findingPdf'
import './analyzer.css'

// The RoyalSTR KDABRA Analyzer in TenOuttaTen (Dec 6, 2026). Same screens, engine and report as royalstr.ca
// (src/royalstr/analyzer). TenOuttaTen differences only: no router (path and navigate come from the app), the
// cleaning session (home, room, clean) travels with the assessment instead of a RoyalSTR home, and the RoyalSTR only
// actions (attach to a RoyalSTR home, repair task, reminder, home report, Email me) are replaced by a note and Delete.

type Nav = (path: string) => void
const BASE = '/clean/analyzer'
function Link({ to, navigate, className, children, ...rest }: { to: string; navigate: Nav; className?: string; children: ReactNode; 'aria-label'?: string }) {
  return <a href={to} className={className} onClick={(e) => { e.preventDefault(); navigate(to) }} {...rest}>{children}</a>
}
function SectionHead({ title }: { title: string }) {
  return <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}><h2 className="h2">{title}</h2></div>
}
/** The cleaning session from the address (?job=&room=), with its home and room names. */
function useClean(): { clean: CleanContext | null; back: string | null } {
  const q = new URLSearchParams(window.location.search)
  const job = q.get('job'), room = q.get('room')
  const [clean, setClean] = useState<CleanContext | null>(null)
  useEffect(() => {
    if (!job) { setClean(null); return }
    void (async () => {
      const { data: j } = await supabase.from('jobs').select('id, property_id, properties(name)').eq('id', job).maybeSingle()
      if (!j) return
      const { data: s } = room ? await supabase.from('job_sections').select('id, title, job_id').eq('id', room).maybeSingle() : { data: null }
      setClean({ propertyId: j.property_id as string, propertyName: (j as unknown as { properties: { name: string } | null }).properties?.name, jobId: j.id as string, sectionId: s && s.job_id === j.id ? s.id as string : null, room: s && s.job_id === j.id ? s.title as string : null })
    })()
  }, [job, room])
  const back = job ? `/clean/worker/${job}${room ? `/rooms/${room}` : ''}` : null
  return { clean, back }
}
const keep = () => window.location.search

// KDABRA Analyzer: one place to photograph, film, upload or describe something in a home and get a repair and
// maintenance diagnosis. The scan animation runs only while real work happens (sending files, then the analysis).

export default function Analyzer({ path, navigate }: { path: string; navigate: Nav }) {
  const id = path.slice(BASE.length).split('/').filter(Boolean)[0]
  return <div className="os t-dark tot-analyzer"><div className="in">{id ? <Result key={id} id={id} navigate={navigate} /> : <Capture navigate={navigate} />}</div></div>
}

type Item = Media & { file: File }
const MAX = 6

function Capture({ navigate }: { navigate: Nav }) {
  const { clean, back } = useClean()
  const records = useRecords()
  const [items, setItems] = useState<Item[]>([])
  const [note, setNote] = useState('')
  const total = items.length
  const [voice, setVoice] = useState<{ blob: Blob; url: string; secs: number } | null>(null)
  const [rec, setRec] = useState<{ r: MediaRecorder; start: number } | null>(null)
  const [tick, setTick] = useState(0)
  const [phase, setPhase] = useState<'idle' | 'send' | 'analyze'>('idle')
  const [sent, setSent] = useState(0)
  const [prep, setPrep] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const busy = phase !== 'idle'

  useEffect(() => { if (!rec) return; const t = window.setInterval(() => setTick((x) => x + 1), 500); return () => window.clearInterval(t) }, [rec])
  useEffect(() => () => { items.forEach((i) => URL.revokeObjectURL(i.url)) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function add(files: FileList | null) {
    if (!files) return
    const next = [...items]
    for (const f of Array.from(files)) {
      if (next.length >= MAX) break
      const kind = f.type.startsWith('video') ? 'video' : f.type.startsWith('image') ? 'photo' : null
      if (kind) next.push({ id: crypto.randomUUID(), kind, url: URL.createObjectURL(f), name: f.name, file: f })
    }
    setItems(next); setErr('')
  }
  async function record() {
    if (rec) { rec.r.stop(); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(stream)
      const chunks: Blob[] = []
      const start = Date.now()
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunks, { type: r.mimeType || 'audio/webm' })
        setVoice({ blob, url: URL.createObjectURL(blob), secs: Math.round((Date.now() - start) / 1000) }); setRec(null)
      }
      r.start(); setRec({ r, start })
    } catch { setErr('The microphone is not available. Check the browser permission, or type the details instead.') }
  }
  async function start() {
    setErr(''); setPhase('send'); setSent(0)
    try {
      const ids: string[] = []
      for (const it of items) { ids.push(await upload(it.file, it.kind, null, (p) => setPrep(p))); setPrep(null); setSent((n) => n + 1) }
      const voiceId = voice ? await upload(voice.blob, 'voice', null) : null
      setPhase('analyze')
      const { assessment } = await diagnose(items, ids, { context: note.trim(), voiceId, propertyId: null, clean })
      navigate(`${BASE}/${assessment.id}${keep()}`)
    } catch (e) { setErr((e as Error).message); setPhase('idle') }
  }
  const first = items[0]
  const recSecs = rec ? Math.round((Date.now() - rec.start) / 1000) : 0
  void tick

  return (
    <>
      <section style={{ paddingTop: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link to={back ?? '/clean/worker'} navigate={navigate} className="ib press" aria-label={back ? 'Back to the clean' : 'Back to Today'}><CaretLeft size={22} /></Link>
        <div>
          <h1 className="serif" style={{ margin: 0, fontSize: 28, lineHeight: 1.1 }}>KDABRA Analyzer</h1>
          <p className="mut" style={{ fontSize: 13.5, margin: '4px 0 0' }}>{clean ? `For ${clean.room ? `${clean.room}, ` : ''}${clean.propertyName ?? 'this home'}. After the assessment you choose to save it to the room, retake it or discard it.` : 'Repairs, maintenance and anything you do not recognize.'}</p>
        </div>
      </section>

      <div className={`kz-frame${busy ? ' scanning' : ''}${first ? ' has' : ''}`} style={{ marginTop: 16 }}>
        {first ? (first.kind === 'photo' ? <img src={first.url} alt="" /> : <video src={first.url} muted playsInline preload="metadata" />) : (
          <div className="kz-empty"><Scan size={40} weight="thin" /><p>Photograph, film or upload what you see</p><span className="mut">Several angles help. Up to {MAX}.</span></div>
        )}
        <i className="kz-c tl" /><i className="kz-c tr" /><i className="kz-c bl" /><i className="kz-c br" />
        {busy && <><div className="kz-grid" /><div className="kz-light" /><div className="kz-line" /></>}
        {busy && <div className="kz-status" role="status">{phase === 'send' ? (prep != null ? `Preparing the video, ${Math.round(prep * 100)}%` : `Sending ${Math.min(sent + 1, items.length)} of ${items.length}`) : items.some((i) => i.kind === 'video') ? 'KDABRA is watching the video' : 'KDABRA is analyzing'}</div>}
      </div>

      {items.length > 0 && (
        <div className="kz-thumbs">
          {items.map((it) => (
            <div key={it.id} className="kz-thumb">
              {it.kind === 'photo' ? <img src={it.url} alt="" /> : <><video src={it.url} muted playsInline preload="metadata" /><Play size={16} weight="fill" className="kz-play" /></>}
              {!busy && <button className="kz-x press" aria-label="Remove" onClick={() => { URL.revokeObjectURL(it.url); setItems(items.filter((x) => x.id !== it.id)) }}><X size={12} weight="bold" /></button>}
            </div>
          ))}
        </div>
      )}

      {!busy && total < MAX && (
        <div className="kz-add">
          <label className="kz-btn press"><Camera size={22} /><span>Photo</span><input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = '' }} /></label>
          <label className="kz-btn press"><VideoCamera size={22} /><span>Video</span><input type="file" accept="video/*" capture="environment" hidden onChange={(e) => { add(e.target.files); e.target.value = '' }} /></label>
          <label className="kz-btn press"><ImageSquare size={22} /><span>Upload</span><input type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = '' }} /></label>
        </div>
      )}

      <p className="w-label" style={{ marginTop: 16 }}>Additional context (optional)</p>
      <textarea className="w-input" rows={3} value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} placeholder="What you noticed, when it started, sounds or smells." />
      {voice ? (
        <div className="kz-voice">
          <Microphone size={18} /><audio src={voice.url} controls style={{ flex: 1, height: 34 }} />
          {!busy && <button className="ib press" aria-label="Remove the voice description" onClick={() => setVoice(null)}><X size={16} /></button>}
        </div>
      ) : (
        <button className={`kz-rec press${rec ? ' on' : ''}`} disabled={busy} onClick={() => void record()}>
          {rec ? <><Stop size={18} weight="fill" />Stop recording, {recSecs}s</> : <><Microphone size={18} />Add a voice description</>}
        </button>
      )}

      {err && <p style={{ color: 'var(--os-bad)', fontSize: 13.5, marginTop: 10 }}>{err}</p>}
      <button className="kz-go press" disabled={!total || busy || !!rec} onClick={() => void start()}>
        {busy ? 'Working' : 'Start assessment'}
      </button>
      {!total && !busy && (note.trim() || voice) && <p style={{ fontSize: 13, marginTop: 8 }}>Add at least one photo or video above, then tap Start assessment. Your note and voice go with it.</p>}
      <p className="mut" style={{ fontSize: 11.5, marginTop: 8 }}>Based on what is visible and what you report. Estimates are preliminary and are not quotes.</p>

      {back && <Link to={back} navigate={navigate} className="kz-back press">Back to {clean?.room ?? 'the clean'}</Link>}
      {records.length > 0 && (
        <section style={{ marginTop: 26, marginBottom: 30 }}>
          <SectionHead title="Recent assessments" />
          <div className="rule" style={{ marginTop: 10 }} />
          {records.map((r, i) => (
            <div key={r.id}>{i > 0 && <div className="hair" />}
              <Link to={`${BASE}/${r.id}`} navigate={navigate} className="w-roomrow press">
                <span className={`kz-dot u-${r.data.urgency}`} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 15 }}>{r.data.condition}</span>
                  <span className="mut" style={{ display: 'block', fontSize: 12.5 }}>{r.data.system}{r.home ? `, ${r.home}` : ', no home'}, {new Date(r.created_at).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}</span>
                </span>
                <CaretRight size={16} className="mut" />
              </Link>
            </div>
          ))}
          <div className="rule" />
        </section>
      )}
    </>
  )
}

// Urgency drives the headline colour and the card accent; the label always says it in words too.
type Urg = Diagnosis['urgency'] | 'unknown'
const urgOf = (u: unknown): Urg => (u === 'low' || u === 'moderate' || u === 'high' || u === 'immediate' ? u : 'unknown')
const URG: Record<Urg, string> = { low: 'Low urgency', moderate: 'Moderate urgency', high: 'High urgency', immediate: 'Critical urgency', unknown: 'Urgency undetermined' }
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function Result({ id, navigate }: { id: string; navigate: Nav }) {
  const { a, media, reload, setA } = useAssessment(id)
  const { back } = useClean()
  const t = a?.data.tot
  const backTo = back ?? (t?.job_id ? `/clean/worker/${t.job_id}${t.job_section_id ? `/rooms/${t.job_section_id}` : ''}` : null)
  const [tab, setTab] = useState<'outcome' | 'report'>('outcome')
  if (a === undefined) return <p className="mut" style={{ padding: 30 }}>Opening the assessment</p>
  if (a === null) return <p style={{ padding: 30 }}>This assessment was not found. <Link to={BASE} navigate={navigate}>Back</Link></p>
  const d = a.data
  return (
    <>
      <section style={{ paddingTop: 18, display: 'flex', alignItems: 'center', gap: 10 }}>
        <Link to={`${BASE}${keep()}`} navigate={navigate} className="ib press" aria-label="Back to the Analyzer"><CaretLeft size={22} /></Link>
        <div style={{ flex: 1 }}><div className="mono mut" style={{ fontSize: 11 }}>KDABRA ANALYZER</div><div style={{ fontSize: 13 }} className="mut">{new Date(a.created_at).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' })}</div></div>
      </section>
      <div className="w-seg" style={{ gridTemplateColumns: '1fr 1fr', marginTop: 12 }}>
        <button className={tab === 'outcome' ? 'on' : ''} onClick={() => setTab('outcome')}>Outcome</button>
        <button className={tab === 'report' ? 'on' : ''} onClick={() => setTab('report')}>Full report</button>
      </div>
      {tab === 'outcome' ? <Outcome a={a} /> : <Report a={a} media={media} />}
      <SaveToRoom a={a} navigate={navigate} onSaved={reload} />
      {!(t?.job_id && !t.saved_to_room) && <Actions a={a} onChanged={reload} navigate={navigate} />}
      <FollowUp a={a} onAnswer={(q, ans) => setA({ ...a, data: { ...d, followups: [...(d.followups ?? []), { q, a: ans, at: new Date().toISOString() }] } })} />
      {backTo && !(t?.job_id && !t.saved_to_room) && <Link to={backTo} navigate={navigate} className="kz-back press">Back to the clean</Link>}
      {!(t?.job_id && !t.saved_to_room) && <NewAssessmentBar navigate={navigate} />}
    </>
  )
}

/** Full width New Assessment button in a sticky bar within thumb reach. It sits above the dock and the safe area,
 * leaves a spacer so the report never hides under it, and steps aside while the keyboard is open. */
function NewAssessmentBar({ navigate }: { navigate: Nav }) {
  const locked = true
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const on = (e: FocusEvent) => { const t = e.target as HTMLElement | null; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) setTyping(true) }
    const off = () => window.setTimeout(() => { const t = document.activeElement as HTMLElement | null; setTyping(!!t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) }, 60)
    document.addEventListener('focusin', on); document.addEventListener('focusout', off)
    return () => { document.removeEventListener('focusin', on); document.removeEventListener('focusout', off) }
  }, [])
  return (
    <>
      <div className={`kz-newspace${locked ? ' nodock' : ''}`} aria-hidden="true" />
      {!typing && (
        <div className={`kz-newbar${locked ? ' nodock' : ''}`}>
          <button className="kz-new press" onClick={() => { window.scrollTo(0, 0); navigate(`${BASE}${keep()}`) }}>
            <Scan size={20} weight="bold" />New Assessment
          </button>
        </div>
      )}
    </>
  )
}

function Outcome({ a }: { a: Assessment }) {
  const d = a.data
  const cost = rangeText(d.cost?.low, d.cost?.high)
  return (
    <div style={{ marginTop: 16 }}>
      <div className="kz-done"><CheckCircle size={22} weight="fill" /><span>Assessment complete</span></div>
      <div className="kz-tags"><span>{d.system}</span><span className={`u-${urgOf(d.urgency)}`}>{URG[urgOf(d.urgency)]}</span></div>
      <div className={`kz-card kz-urg u-${urgOf(d.urgency)}`}>
        <h2 className="serif">{d.condition}</h2>
        <p>{d.summary}</p>
      </div>
      <div className="kz-metrics">
        <div><span>Probability</span><b>{cap(d.probable?.likelihood ?? 'possible')}</b></div>
        <div><span>Service time</span><b>{d.time_range || 'Not estimated'}</b></div>
        <div><span>Preliminary cost</span><b className="mono">{cost || 'Not estimated'}</b></div>
      </div>
      {!!d.safety_now?.length && (
        <div className="kz-safety"><p><ShieldWarning size={16} weight="fill" />Right now</p><ul>{d.safety_now.map((s) => <li key={s}>{s}</li>)}</ul></div>
      )}
      {nextStepOf(d) && (
        <div className="kz-pro"><p><Wrench size={16} />Recommended next step</p><span>{nextStepOf(d)}</span></div>
      )}
      {d.professional_required && !nextStepOf(d) && (
        <div className="kz-pro"><p><Wrench size={16} />Professional evaluation recommended</p><span>{d.trade ? `${d.trade}. ` : ''}{d.urgency_reason}</span></div>
      )}
      {!d.professional_required && d.urgency_reason && <p className="mut" style={{ fontSize: 13.5, marginTop: 10 }}>{d.urgency_reason}</p>}
    </div>
  )
}

function Report({ a, media }: { a: Assessment; media: { id: string; kind: string; storage_path: string }[] }) {
  const d = a.data
  const sec = (t: string, body: React.ReactNode) => <section className="kz-sec"><p className="kz-h">{t}</p>{body}</section>
  const u = urgOf(d.urgency)
  return (
    <div style={{ marginTop: 16 }}>
      <div className={`kz-card kz-urg u-${u}`} style={{ marginBottom: 14 }}>
        <span className={`kz-urg-chip u-${u}`}>{URG[u]}</span>
        <h2 className="serif">{d.condition}</h2>
        <p>{d.system}, {d.component}</p>
      </div>
      {media.length > 0 && sec('Visual evidence', <div className="kz-evidence">{media.map((m) => <Evidence key={m.id} path={m.storage_path} kind={m.kind} />)}</div>)}
      {sec('Classification', (
        <div className="kz-class">
          <div><span>System</span><b>{d.system}</b></div>
          <div><span>Component</span><b>{d.component}</b></div>
          <div><span>Condition</span><b>{d.condition_type || 'Not stated'}</b></div>
          {d.technical_name && <div style={{ gridColumn: '1 / -1' }}><span>Possible technical name</span><b>{d.technical_name}</b></div>}
        </div>
      ))}
      {sec('Observed', <><p style={{ margin: '0 0 6px', fontSize: 14 }}>{d.visible_condition}</p><ul className="kz-list">{d.observed.map((x) => <li key={x}>{x}</li>)}</ul><p className="mut kz-note">Facts from the images and what was reported.</p></>)}
      {sec('Possible explanations', (
        <>
          <div className="kz-exp main"><span className="kz-like">{cap(d.probable.likelihood)}</span><b>{d.probable.explanation}</b><p>{d.probable.evidence}</p></div>
          {d.alternatives.map((x) => <div key={x.explanation} className="kz-exp"><span className="kz-like">{cap(x.likelihood)}</span><b>{x.explanation}</b><p>{x.evidence}</p></div>)}
        </>
      ))}
      {!!d.causes?.length && sec('Possible underlying causes', <ul className="kz-list">{d.causes.map((x) => <li key={x}>{x}</li>)}</ul>)}
      {sec('Urgency and risk', <><p style={{ margin: 0, fontSize: 14 }}><b className={`kz-urg-word u-${urgOf(d.urgency)}`}>{URG[urgOf(d.urgency)]}.</b> {d.urgency_reason}</p>{d.consequences && <p style={{ fontSize: 14, margin: '6px 0 0' }}>{d.consequences}</p>}</>)}
      {!!d.safety_now?.length && sec('Immediate precautions', <ul className="kz-list">{d.safety_now.map((x) => <li key={x}>{x}</li>)}</ul>)}
      {nextStepOf(d) && sec('Recommended next step', <p style={{ margin: 0, fontSize: 14 }}>{nextStepOf(d)}</p>)}
      {!!d.considerations?.length && sec('Repair and maintenance considerations', <ul className="kz-list">{d.considerations.map((x) => <li key={x}>{x}</li>)}</ul>)}
      {sec('Preliminary estimate', (
        <>
          <div className="kz-cost"><span>KDABRA estimate, CAD</span><b className="mono">{rangeText(d.cost?.low, d.cost?.high) || 'Not estimated'}</b></div>
          {[['Labour', d.cost?.labour], ['Materials', d.cost?.materials], ['Other', d.cost?.other], ['Service time', d.time_range], ['Trade', d.trade]].filter(([, v]) => v).map(([k, v]) => <div key={k} className="w-row"><span className="mut" style={{ width: 100, flex: 'none', fontSize: 13 }}>{k}</span><span style={{ fontSize: 13.5 }}>{v}</span></div>)}
          {d.cost?.basis && <p className="mut kz-note">Assumes: {d.cost.basis}</p>}
          <p className="mut kz-note">Preliminary, for internal planning. Not a contractor quote.</p>
        </>
      ))}
      {(d.unknowns.length > 0 || !!d.questions?.length) && sec('What is still unknown', <><ul className="kz-list">{d.unknowns.map((x) => <li key={x}>{x}</li>)}</ul>{!!d.questions?.length && <><p className="kz-sub">Would narrow it down</p><ul className="kz-list">{d.questions.map((x) => <li key={x}>{x}</li>)}</ul></>}{d.retake && <p className="kz-note" style={{ color: '#A15C07' }}>Better photo: {d.retake}</p>}</>)}
      {!!d.related_components?.length && sec('Possible related components', <p style={{ margin: 0, fontSize: 14 }}>{d.related_components.join(', ')}</p>)}
      {(d.reported?.text || d.reported?.voice_transcript || d.video_notes) && sec('Reported context', (
        <>
          {d.reported.text && <blockquote className="kz-quote"><span>Written</span>{d.reported.text}</blockquote>}
          {d.reported.voice_transcript && <blockquote className="kz-quote"><span>Voice, transcribed by Gemini</span>{d.reported.voice_transcript}</blockquote>}
          {d.video_notes && <blockquote className="kz-quote"><span>Gemini watched the video (unverified)</span>{d.video_notes}</blockquote>}
        </>
      ))}
      <p className="mut kz-note">Diagnosis by {d.engines?.diagnosis ?? 'KDABRA'}{d.engines?.media ? `, video and voice by ${d.engines.media}` : ''}. Based on visible conditions and reported context; a professional inspection decides.</p>
    </div>
  )
}

function Evidence({ path, kind }: { path: string; kind: string }) {
  const url = useMediaUrl(path)
  if (!url) return <div className="kz-ev" />
  return kind === 'video' ? <video className="kz-ev" src={url} controls playsInline preload="metadata" /> : <a href={url} target="_blank" rel="noreferrer"><img className="kz-ev" src={url} alt="" /></a>
}

// TenOuttaTen actions: Save PDF, a note, Delete. (RoyalSTR's attach, repair task, reminder, home report and Email me
// belong to RoyalSTR homes and admins.)
function Actions({ a, onChanged, navigate }: { a: Assessment; onChanged: () => void; navigate: Nav }) {
  const t = a.data.tot
  const [msg, setMsg] = useState('')
  const [working, setWorking] = useState<'' | 'pdf' | 'note' | 'delete'>('')
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState(t?.note ?? '')
  const [armed, setArmed] = useState(false)
  useEffect(() => { if (!armed) return; const x = window.setTimeout(() => setArmed(false), 4000); return () => window.clearTimeout(x) }, [armed])
  async function pdf() {
    setWorking('pdf'); setMsg('')
    try { await saveAssessmentPdf(a) } catch { setMsg('Could not make the PDF. Try again.') } finally { setWorking('') }
  }
  async function keepNote() {
    setWorking('note'); setMsg('')
    try { await saveNote(a.id, note); setEditing(false); setMsg('Note saved.'); onChanged() } catch (e) { setMsg((e as Error).message) } finally { setWorking('') }
  }
  async function remove() {
    if (!armed) { setArmed(true); return }
    setWorking('delete'); setMsg('')
    try { await deleteAssessment(a.id); navigate(`${BASE}${keep()}`) } catch (e) { setMsg((e as Error).message); setWorking('') }
  }
  return (
    <section className="kz-actions">
      <p className="kz-saved"><CheckCircle size={15} weight="fill" />Saved{t?.property_name ? `, ${t.property_name}${t.room ? `, ${t.room}` : ''}` : ''}</p>
      <div className="kz-grid2">
        <button className="kz-act press" disabled={!!working} onClick={() => void pdf()}><FilePdf size={20} />{working === 'pdf' ? 'Making PDF' : 'Save PDF'}</button>
        <button className="kz-act press" disabled={!!working} onClick={() => setEditing(!editing)}><NotePencil size={20} />{t?.note ? 'Edit note' : 'Add a note'}</button>
        <button className="kz-act press" disabled={!!working} onClick={() => void remove()} style={armed ? { borderColor: 'var(--os-bad)', color: 'var(--os-bad)' } : undefined}><Trash size={20} />{working === 'delete' ? 'Deleting' : armed ? 'Tap again to delete' : 'Delete'}</button>
      </div>
      {t?.note && !editing && <p style={{ fontSize: 14, margin: '10px 0 0' }}><span className="mut">Note: </span>{t.note}</p>}
      {editing && <>
        <textarea className="w-input" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything to add, for example what you did about it" style={{ marginTop: 10 }} />
        <button className="w-primary press" style={{ marginTop: 8 }} disabled={!!working} onClick={() => void keepNote()}>{working === 'note' ? 'Saving' : 'Save note'}</button>
      </>}
      {msg && <p className="mut" style={{ fontSize: 13 }}>{msg}</p>}
    </section>
  )
}

function FollowUp({ a, onAnswer }: { a: Assessment; onAnswer: (q: string, ans: string) => void }) {
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const list = a.data.followups ?? []
  useEffect(() => { if (list.length) end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [list.length])
  async function ask() {
    const question = q.trim()
    if (!question) return
    setBusy(true); setErr('')
    try { const ans = await followUp(a.id, question); onAnswer(question, ans); setQ('') } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <section className="kz-sec" style={{ marginTop: 22 }}>
      <p className="kz-h">Ask KDABRA</p>
      {list.map((f, i) => (
        <div key={i} className="kz-qa"><p className="kz-q">{f.q}</p><p className="kz-a">{f.a}</p></div>
      ))}
      <div ref={end} />
      <div className="kz-ask">
        <input className="w-input" value={q} placeholder="For example, could this be the shut off valve instead?" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void ask() }} disabled={busy} />
        <button className="kz-send press" aria-label="Ask" disabled={busy || !q.trim()} onClick={() => void ask()}><PaperPlaneRight size={18} weight="fill" /></button>
      </div>
      {busy && <p className="mut" style={{ fontSize: 13 }}>KDABRA is thinking</p>}
      {err && <p style={{ color: 'var(--os-bad)', fontSize: 13 }}><WarningCircle size={14} /> {err}</p>}
    </section>
  )
}

/** An assessment made during a clean is a draft until someone decides (Dec 6, 2026): Save to Room makes it part of the
 * room and the cleaning record; Retake or reassess and Discard remove the draft, its photos and videos. */
function SaveToRoom({ a, navigate, onSaved }: { a: Assessment; navigate: Nav; onSaved: () => void }) {
  const { clean } = useClean()
  const t = a.data.tot
  const job = clean?.jobId ?? t?.job_id ?? null
  const [rooms, setRooms] = useState<{ id: string; title: string }[]>([])
  const [room, setRoom] = useState<string>(clean?.sectionId ?? t?.job_section_id ?? '')
  const [busy, setBusy] = useState<'' | 'save' | 'retake' | 'discard'>('')
  const [armed, setArmed] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { setRoom(clean?.sectionId ?? t?.job_section_id ?? '') }, [clean?.sectionId, t?.job_section_id])
  useEffect(() => { if (!armed) return; const x = window.setTimeout(() => setArmed(false), 4000); return () => window.clearTimeout(x) }, [armed])
  useEffect(() => {
    if (!job) return
    void supabase.from('job_sections').select('id, title').eq('job_id', job).order('position').then(({ data }) => setRooms((data ?? []) as { id: string; title: string }[]))
  }, [job])
  if (!job) return null
  const name = rooms.find((r) => r.id === room)?.title ?? 'the room'
  const saved = !!t?.saved_to_room
  const roomPath = (id: string | null | undefined) => `/clean/worker/${job}${id ? `/rooms/${id}` : ''}`
  async function save() {
    setBusy('save'); setErr('')
    try { await saveToRoom(a.id, job!, room); onSaved(); navigate(roomPath(room)) }
    catch (e) { setErr((e as Error).message); setBusy('') }
  }
  async function drop(then: 'retake' | 'discard') {
    if (then === 'discard' && !armed) { setArmed(true); return }
    setBusy(then); setErr('')
    try {
      await deleteAssessment(a.id)
      const from = clean?.sectionId ?? t?.job_section_id ?? null
      navigate(then === 'retake' ? `${BASE}?job=${job}${from ? `&room=${from}` : ''}` : roomPath(from))
    } catch (e) { setErr((e as Error).message); setBusy('') }
  }
  if (saved) return (
    <section className="kz-actions" style={{ marginTop: 18 }}>
      <button className="w-primary press" onClick={() => navigate(roomPath(t?.job_section_id))}>Saved to {t?.room ?? name}. Back to {t?.room ?? name}</button>
    </section>
  )
  return (
    <section className="kz-actions" style={{ marginTop: 18 }}>
      <p className="kz-saved" style={{ color: '#A15C07' }}><WarningCircle size={15} weight="fill" />Not saved yet. Only a saved assessment goes into the cleaning record.</p>
      {!clean?.sectionId && rooms.length > 0 && <>
        <p className="w-label">Room</p>
        <select className="w-input" value={room} onChange={(e) => setRoom(e.target.value)}>
          <option value="">Pick a room</option>
          {rooms.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
        </select>
      </>}
      <button className="w-primary press" style={{ marginTop: 10 }} disabled={!!busy || !room} onClick={() => void save()}>{busy === 'save' ? 'Saving' : `Save to ${name}`}</button>
      <div className="kz-grid2" style={{ marginTop: 10, gridTemplateColumns: '1fr 1fr' }}>
        <button className="kz-act press" disabled={!!busy} onClick={() => void drop('retake')}><Camera size={20} />{busy === 'retake' ? 'Clearing' : 'Retake or reassess'}</button>
        <button className="kz-act press" disabled={!!busy} onClick={() => void drop('discard')} style={armed ? { borderColor: 'var(--os-bad)', color: 'var(--os-bad)' } : undefined}><Trash size={20} />{busy === 'discard' ? 'Discarding' : armed ? 'Tap again to discard' : 'Discard assessment'}</button>
      </div>
      {err && <p style={{ color: 'var(--os-bad)', fontSize: 13 }}>{err}</p>}
    </section>
  )
}
