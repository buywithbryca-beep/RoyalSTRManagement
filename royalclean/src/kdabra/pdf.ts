import { supabase, shareOrDownload } from './support'
import type { Assessment } from './api'
import { BODY, INK, MUTE, brandHeader, estimateOf, findingBlock, findingPhotos, footer, metaBand, nextStepOf, ready, urgOf, URG_LABEL, type Finding } from './findingPdf'

// The KDABRA assessment PDF in the approved RoyalSTR design (white, graphite, gold). Page one is the finding at full
// size. The technical detail that is not already on page one (facts, other possibilities, considerations, the cost
// breakdown, what our team reported, follow up answers) continues on the next page only when there is some.
// Rebuilt from the saved record every time.

const TZ = 'America/Edmonton'

async function lionData() {
  try {
    const bmp = await createImageBitmap(await (await fetch('/brand/royalstr-lion-640.jpg')).blob())
    const c = document.createElement('canvas'); c.width = 160; c.height = 160
    c.getContext('2d')!.drawImage(bmp, 0, 0, 160, 160)
    return c.toDataURL('image/jpeg', 0.85)
  } catch { return null }
}

export type AssessmentContext = { home: { name: string; address: string | null } | null; room: { name: string; floor: string } | null; cost?: Finding['cost'] }

const COST_NAME: Record<string, string> = { kdabra: 'Preliminary KDABRA estimate', ours: 'Our estimate', quote: 'Contractor quote', actual: 'Actual cost' }

/** Home, room and a linked task's current cost for an assessment. */
export async function assessmentContext(a: Assessment): Promise<AssessmentContext> {
  const [h, r, t] = await Promise.all([
    a.property_id ? supabase.from('rs_properties').select('name, address').eq('id', a.property_id).maybeSingle() : Promise.resolve({ data: null }),
    a.room_id ? supabase.from('rs_rooms').select('name, floor').eq('id', a.room_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('rs_tasks').select('cost, cost_low, cost_high, cost_kind').eq('observation_id', a.id).limit(1),
  ])
  const task = ((t as { data: unknown[] | null }).data ?? [])[0] as { cost: number | null; cost_low: number | null; cost_high: number | null; cost_kind: string | null } | undefined
  const low = task ? task.cost_low ?? task.cost ?? task.cost_high : null
  const high = task ? task.cost_high ?? task.cost ?? task.cost_low : null
  // TenOuttaTen (Dec 6, 2026): a standalone assessment made in a clean names its TenOuttaTen home and room.
  const tc = a.data.tot
  return {
    home: (h.data as AssessmentContext['home']) ?? (tc?.property_name ? { name: tc.property_name, address: null } : null),
    room: (r.data as AssessmentContext['room']) ?? (tc?.room ? { name: tc.room, floor: '' } : null),
    cost: task && (low != null || high != null) ? { low, high, label: COST_NAME[task.cost_kind ?? 'ours'] ?? 'Our estimate' } : undefined,
  }
}

export const reference = (a: Assessment) => `KDA ${new Date(a.created_at).toLocaleDateString('en-CA', { timeZone: TZ }).replace(/-/g, '')} ${a.id.slice(0, 4).toUpperCase()}`
export const assessedOn = (a: Assessment) => new Date(a.created_at).toLocaleDateString('en-CA', { timeZone: TZ, year: 'numeric', month: 'long', day: 'numeric' })

export async function makeAssessmentPdf(a: Assessment, ctx?: AssessmentContext) {
  const d = a.data
  const c = ctx ?? await assessmentContext(a)
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'letter' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 33
  const TW = W - M * 2
  const BOTTOM = H - 56
  const [lion, photos] = await Promise.all([lionData(), findingPhotos(d.capture_ids ?? [], 3)])
  await ready(photos)
  const f: Finding = { d, photos, cost: c.cost }

  let y = brandHeader(doc, lion, 'Maintenance Assessment')
  y += metaBand(doc, y, [
    ['Property', c.home?.name ?? 'Not linked to a home'],
    ['Address', c.home?.address],
    ['Location', c.room ? `${c.room.name}, ${c.room.floor} floor` : null],
    ['Assessed', assessedOn(a)],
    ['Reference', reference(a)],
  ])
  y += 18
  findingBlock(doc, f, M, y, TW, 'full', true)

  // ---------- technical detail, only what page one does not already say ----------
  const next = nextStepOf(d)
  const sections = ([
    ['What we can see', [d.visible_condition, ...(d.observed ?? [])].filter((s) => s?.trim())],
    ['Other possibilities', (d.alternatives ?? []).map((x) => `${cap(x.likelihood)}: ${x.explanation.replace(/\.$/, '')}.${x.evidence ? ` ${x.evidence}` : ''}`)],
    ['Why it matters', [d.urgency_reason ? `${URG_LABEL[urgOf(d.urgency)]}. ${d.urgency_reason}` : '', d.consequences ?? ''].filter(Boolean)],
    ['Repair and maintenance considerations', (d.considerations ?? []).filter((x) => x.trim() && !next.includes(x.trim().replace(/\.$/, '')))],
    ['Estimate breakdown', [d.cost?.labour ? `Labour: ${d.cost.labour}` : '', d.cost?.materials ? `Materials: ${d.cost.materials}` : '', d.cost?.other ? `Other: ${d.cost.other}` : '', d.cost?.basis ? `Assumes ${lower(d.cost.basis)}` : '', c.cost && (d.cost?.low != null || d.cost?.high != null) ? `Original KDABRA estimate: ${estimateOf({ d, photos: [] }).range} CAD, kept unchanged` : ''].filter(Boolean)],
    ['Reported by our team, not verified', [d.reported?.text ?? '', d.reported?.voice_transcript ? `Voice: ${d.reported.voice_transcript}` : ''].filter(Boolean)],
  ] as [string, string[]][]).filter(([, v]) => v.length)
  const followups = d.followups ?? []
  if (sections.length || followups.length) {
    doc.addPage()
    y = brandHeader(doc, lion, 'Technical detail') + 28
    const need = (n: number) => { if (y + n > BOTTOM) { doc.addPage(); y = brandHeader(doc, lion, 'Technical detail') + 28 } }
    const para = (s: string, size: number, color = BODY, bullet = false, bold = false) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color)
      const ls = doc.splitTextToSize(s, TW - (bullet ? 12 : 0)) as string[]
      ls.forEach((l, i) => {
        need(size * 1.45)
        doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...color)
        if (bullet && i === 0) { doc.setFillColor(150, 155, 165); doc.circle(M + 2.5, y - size * 0.32, 1.6, 'F') }
        doc.text(l, M + (bullet ? 12 : 0), y); y += size * 1.45
      })
      y += 3
    }
    const head = (s: string) => {
      need(44); y += 8
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setTextColor(...MUTE); doc.setCharSpace(1.3)
      doc.text(s.toUpperCase(), M, y); doc.setCharSpace(0); y += 15
    }
    for (const [k, v] of sections) { head(k); v.forEach((s) => para(s, 10, BODY, v.length > 1)) }
    if (followups.length) {
      head('Follow up questions')
      for (const q of followups) { para(q.q, 10, INK, false, true); para(q.a, 9.5, BODY); y += 4 }
    }
    y += 6
    para(`Based on visible conditions and reported context; a professional inspection decides. Diagnosis by ${d.engines?.diagnosis ?? 'KDABRA'}${d.engines?.media ? `, video and voice by ${d.engines.media}` : ''}.`, 8.5, MUTE)
  }

  footer(doc, '')
  const title = `KDABRA ${d.condition}`.replace(/[^\w .,()-]/g, '').slice(0, 90)
  return { blob: doc.output('blob') as Blob, title, ctx: c }
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const lower = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s)

export async function saveAssessmentPdf(a: Assessment) {
  const { blob, title } = await makeAssessmentPdf(a)
  await shareOrDownload(blob, `${title}.pdf`)
}

/** Emails the approved assessment email with the PDF attached, to the signed in admin. Resolves with the masked
 * address only after Resend accepted it. */
export async function emailAssessment(a: Assessment) {
  const { blob, title, ctx } = await makeAssessmentPdf(a)
  const buf = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  const d = a.data
  // The hero photo for the email: a signed link that lasts 30 days. The PDF keeps the photos for good.
  let image: string | null = null
  const ids = d.capture_ids ?? []
  if (ids.length) {
    const { data: caps } = await supabase.from('rs_captures').select('id, kind, storage_path').in('id', ids)
    const first = ids.map((id) => (caps ?? []).find((c) => c.id === id)).find((c) => c?.kind === 'photo')
    if (first) image = (await supabase.storage.from('rs-media').createSignedUrl(first.storage_path, 60 * 60 * 24 * 30)).data?.signedUrl ?? null
  }
  const e = estimateOf({ d, photos: [], cost: ctx.cost })
  const meta = [ctx.home?.name ?? 'Not linked to a home', ctx.home?.address, ctx.room?.name, assessedOn(a)].filter(Boolean).join('  ·  ')
  const next = nextStepOf(d)
  const time = d.time_range?.trim() || 'Not estimated'
  const body = {
    layout: 'assessment',
    subject: `KDABRA assessment: ${d.condition}`,
    filename: `${title}.pdf`,
    pdf_base64: btoa(bin),
    assessment: {
      title: d.condition, urgency: urgOf(d.urgency), urgency_label: URG_LABEL[urgOf(d.urgency)], meta, summary: d.summary ?? '',
      estimate: e.range || 'Not estimated', estimate_label: e.label, time,
      trade: d.trade?.trim() || (d.professional_required ? 'Professional' : 'Not stated'),
      now: (d.safety_now ?? []).filter((s) => s.trim()).slice(0, 3), next,
      image_url: image, open_url: `${window.location.origin}/analyzer/${a.id}`,
    },
    text: [`KDABRA assessment: ${d.condition}`, meta, URG_LABEL[urgOf(d.urgency)], '', d.summary ?? '', '', `${e.label}: ${e.range || 'Not estimated'}`, `Service time: ${time}`, next ? `Next step: ${next}` : '', '', 'The full assessment is attached as a PDF.'].join('\n'),
  }
  const { data, error } = await supabase.functions.invoke('email-report', { body })
  if (error || !data?.ok) {
    let msg = 'The email did not send. Try again.'
    try { const r = await (error as { context?: Response })?.context?.json(); if (r?.error) msg = r.error } catch { /* keep default */ }
    throw new Error(msg)
  }
  return String(data.to ?? 'your email')
}
