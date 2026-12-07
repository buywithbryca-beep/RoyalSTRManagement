import type { jsPDF } from 'jspdf'
import { supabase, mediaUrl, rangeText } from './support'
import type { Diagnosis } from './api'

// The approved RoyalSTR maintenance assessment layout (Dec 4, 2026): white, graphite and gold. One finding is a block:
// photos (only the ones that exist), the condition as the focal point with its urgency, a short summary, Do this now
// (only when there are precautions), the estimate, the recommended next step, and probability worded details.
// Used by the Analyzer PDF (one finding, full size) and the home report (two findings a page).

export type RGB = [number, number, number]
export const INK: RGB = [21, 23, 26]
export const BODY: RGB = [61, 65, 72]
export const MUTE: RGB = [110, 114, 122]
export const GOLD: RGB = [176, 141, 87]
export const GOLD_DEEP: RGB = [138, 107, 54]
export const LINE: RGB = [230, 230, 226]
const GRAPHITE: RGB = [23, 24, 27]
const PAPER: RGB = [246, 246, 244]
const CREAM: RGB = [252, 250, 245]
const CREAM_LINE: RGB = [220, 197, 154]

type Urg = Diagnosis['urgency'] | 'unknown'
export const urgOf = (u: unknown): Urg => (u === 'low' || u === 'moderate' || u === 'high' || u === 'immediate' ? u : 'unknown')
export const URG_LABEL: Record<Urg, string> = { low: 'Low urgency', moderate: 'Moderate urgency', high: 'High urgency', immediate: 'Critical urgency', unknown: 'Urgency undetermined' }
// Print friendly shades: title colour, badge fill, badge text, badge line.
const URG_INK: Record<Urg, { title: RGB; fill: RGB; text: RGB; line: RGB }> = {
  low: { title: [22, 122, 80], fill: [230, 244, 236], text: [31, 110, 72], line: [185, 222, 201] },
  moderate: { title: [154, 100, 0], fill: [251, 241, 221], text: [138, 90, 0], line: [235, 201, 133] },
  high: { title: [196, 72, 60], fill: [252, 236, 234], text: [180, 52, 40], line: [242, 196, 190] },
  immediate: { title: [184, 24, 20], fill: [250, 226, 224], text: [160, 16, 12], line: [236, 170, 166] },
  unknown: { title: INK, fill: [240, 240, 238], text: [90, 94, 102], line: [214, 216, 220] },
}

/** One line: who should handle it and what they should most likely do. Older assessments have none, so it is
 * built from what they do have, worded as a recommendation, never as a confirmed fix. */
export function nextStepOf(d: Partial<Diagnosis> & { next_step?: string }) {
  if (d.next_step?.trim()) return d.next_step.trim()
  const first = d.considerations?.find((x) => x?.trim())
  if (d.trade?.trim() && d.professional_required) return `Have a ${d.trade.trim().toLowerCase()} assess it and confirm the repair${first ? `. Likely option: ${lowerFirst(first.trim().replace(/\.$/, ''))}.` : '.'}`
  if (first) return first.trim()
  return d.trade?.trim() ? `Have a ${d.trade.trim().toLowerCase()} take a look.` : ''
}

export type Finding = {
  d: Diagnosis & { next_step?: string }
  photos: string[] // jpeg data URLs, only real photos, in order
  cost?: { low: number | null; high: number | null; label: string } // a linked task's current cost replaces KDABRA's
}

async function toDataUrl(src: string, maxW = 1400): Promise<{ data: string; w: number; h: number } | null> {
  try {
    const bmp = await createImageBitmap(await (await fetch(src)).blob())
    const s = Math.min(1, maxW / bmp.width)
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    return { data: c.toDataURL('image/jpeg', 0.82), w: c.width, h: c.height }
  } catch { return null }
}

/** The assessment's photos as data URLs (videos have no still in storage, so they are left out, never faked). */
export async function findingPhotos(captureIds: string[], max = 3): Promise<string[]> {
  if (!captureIds?.length) return []
  const { data } = await supabase.from('rs_captures').select('id, kind, storage_path').in('id', captureIds)
  const photos = captureIds.map((id) => (data ?? []).find((c) => c.id === id)).filter((c) => c?.kind === 'photo').slice(0, max)
  const out: string[] = []
  for (const p of photos) {
    const url = await mediaUrl(p!.storage_path)
    const img = url ? await toDataUrl(url) : null
    if (img) out.push(img.data)
  }
  return out
}

/** Draws an image into a box, cropped to fill it (like object-fit: cover). */
function cover(doc: jsPDF, data: string, x: number, y: number, w: number, h: number) {
  const p = doc.getImageProperties(data)
  const s = Math.max(w / p.width, h / p.height)
  const iw = p.width * s, ih = p.height * s
  // jsPDF has no clip for images on every version, so crop on a canvas first.
  const c = document.createElement('canvas')
  const k = 2 // 2 px per point keeps photos sharp in print
  c.width = Math.round(w * k); c.height = Math.round(h * k)
  const img = IMGS.get(data)
  if (!img) { doc.addImage(data, 'JPEG', x, y, w, h); return }
  const ctx = c.getContext('2d')!
  ctx.drawImage(img, ((w - iw) / 2) * k, ((h - ih) / 2) * k, iw * k, ih * k)
  doc.addImage(c.toDataURL('image/jpeg', 0.85), 'JPEG', x, y, w, h, undefined, 'FAST')
}

const IMGS = new Map<string, HTMLImageElement>()
/** Decodes the photos once so the crop above can draw them synchronously. Call before drawing. */
export async function ready(photos: string[]) {
  await Promise.all(photos.filter((src) => !IMGS.has(src)).map((src) => new Promise<void>((res) => {
    const i = new Image(); i.onload = () => { IMGS.set(src, i); res() }; i.onerror = () => res(); i.src = src
  })))
}

const label = (doc: jsPDF, s: string, x: number, y: number, color: RGB = MUTE, size = 6.5) => {
  doc.setFont('helvetica', 'bold'); doc.setFontSize(size); doc.setTextColor(...color); doc.setCharSpace(1.2)
  doc.text(s.toUpperCase(), x, y); doc.setCharSpace(0)
}

function lines(doc: jsPDF, s: string, w: number, font: 'helvetica' | 'times', style: 'normal' | 'bold', size: number) {
  doc.setFont(font, style); doc.setFontSize(size)
  return (doc.splitTextToSize(s.trim(), w) as string[])
}

/** RoyalSTR black header band. Returns its height. */
export function brandHeader(doc: jsPDF, lion: string | null, title: string) {
  const W = doc.internal.pageSize.getWidth()
  const M = 33
  doc.setFillColor(17, 18, 20); doc.rect(0, 0, W, 72, 'F')
  // TENouttaTEN (Dec 6, 2026): same band, TENouttaTEN wordmark (graphite and white with the cobalt period), no lion.
  void lion
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setCharSpace(0); doc.setTextColor(255, 255, 255)
  doc.text('tenouttaten', M, 37)
  doc.setTextColor(47, 107, 255); doc.text('.', M + doc.getTextWidth('tenouttaten'), 37)
  doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setCharSpace(1.8); doc.setTextColor(169, 173, 181)
  doc.text('KDABRA ANALYZER', M, 48); doc.setCharSpace(0)
  doc.setFont('times', 'normal'); doc.setFontSize(19); doc.setTextColor(255, 255, 255)
  doc.text(title, W - M, 38, { align: 'right' })
  doc.setFillColor(...GOLD); doc.rect(W - M - 48, 47, 48, 1.5, 'F')
  return 72
}

/** Light band with the key facts. Empty values are left out. Returns its height. */
export function metaBand(doc: jsPDF, y: number, items: [string, string | null | undefined][]) {
  const W = doc.internal.pageSize.getWidth()
  const M = 33
  const list = items.filter(([, v]) => v && String(v).trim()) as [string, string][]
  const colW = (W - M * 2) / Math.max(list.length, 1)
  let h = 36
  for (const [, v] of list) h = Math.max(h, 22 + lines(doc, v, colW - 10, 'helvetica', 'normal', 9.5).length * 12)
  doc.setFillColor(...PAPER); doc.rect(0, y, W, h, 'F')
  doc.setDrawColor(...LINE); doc.setLineWidth(0.6); doc.line(0, y + h, W, y + h)
  list.forEach(([k, v], i) => {
    const x = M + i * colW
    label(doc, k, x, y + 14)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...INK)
    lines(doc, v, colW - 10, 'helvetica', 'bold', 9.5).forEach((l, j) => doc.text(l, x, y + 26 + j * 12))
  })
  return h
}

type Ctx = { doc: jsPDF; draw: boolean }

/** Photos laid out for however many there are: one fills the width, two sit side by side (2:1), three add a
 * stacked pair. No photos: no photo area at all. Returns the height used. */
function photoArea(c: Ctx, photos: string[], x: number, y: number, w: number, h: number) {
  const n = photos.length
  if (!n) return 0
  if (c.draw) {
    if (n === 1) cover(c.doc, photos[0], x, y, w, h)
    else {
      const gap = 6
      const big = (w - gap) * (2 / 3)
      cover(c.doc, photos[0], x, y, big, h)
      if (n === 2) cover(c.doc, photos[1], x + big + gap, y, w - big - gap, h)
      else {
        const sh = (h - gap) / 2
        cover(c.doc, photos[1], x + big + gap, y, w - big - gap, sh)
        cover(c.doc, photos[2], x + big + gap, y + sh + gap, w - big - gap, sh)
      }
    }
  }
  return h
}

function badge(c: Ctx, u: Urg, xRight: number, y: number) {
  const doc = c.doc
  const s = URG_LABEL[u].toUpperCase()
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7); doc.setCharSpace(1)
  const w = doc.getTextWidth(s) + 1 * s.length + 18
  if (c.draw) {
    const k = URG_INK[u]
    doc.setFillColor(...k.fill); doc.setDrawColor(...k.line); doc.setLineWidth(0.7)
    doc.roundedRect(xRight - w, y, w, 17, 8.5, 8.5, 'FD')
    doc.setTextColor(...k.text); doc.text(s, xRight - w + 9, y + 11.5)
  }
  doc.setCharSpace(0)
  return w
}

/** The estimate, or Not estimated. A linked task's cost takes over from KDABRA's, labelled as what it is. */
export function estimateOf(f: Finding) {
  const low = f.cost ? f.cost.low : f.d.cost?.low ?? null
  const high = f.cost ? f.cost.high : f.d.cost?.high ?? null
  const range = rangeText(low, high)
  return { range, label: f.cost?.label ?? 'Preliminary KDABRA estimate', low, high }
}

function estimateBox(c: Ctx, f: Finding, x: number, y: number, w: number, compact: boolean) {
  const doc = c.doc
  const e = estimateOf(f)
  const time = f.d.time_range?.trim() || 'Not estimated'
  const trade = f.d.trade?.trim() || (f.d.professional_required ? 'Professional' : 'Not stated')
  const h = compact ? 50 : 92
  if (c.draw) {
    doc.setFillColor(...CREAM); doc.setDrawColor(...CREAM_LINE); doc.setLineWidth(0.8); doc.roundedRect(x, y, w, h, 9, 9, 'FD')
    label(doc, compact && !f.cost ? 'Estimate, CAD' : `${e.label}, CAD`, x + 13, y + 15, GOLD_DEEP)
    doc.setFont('times', 'normal'); doc.setTextColor(...INK)
    if (compact) {
      const cw = w * 0.42
      doc.setFontSize(e.range ? 17 : 12); doc.text(e.range || 'Not estimated', x + 13, y + 37)
      label(doc, 'Service time', x + cw + 6, y + 24); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text(lines(doc, time, (w - cw) / 2 - 12, 'helvetica', 'bold', 9.5)[0], x + cw + 6, y + 37)
      const tx = x + cw + (w - cw) / 2
      label(doc, 'Trade', tx, y + 24); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text(lines(doc, trade, (w - cw) / 2 - 12, 'helvetica', 'bold', 9.5)[0], tx, y + 37)
    } else {
      doc.setFontSize(e.range ? 25 : 16); doc.text(e.range || 'Not estimated', x + 13, y + 45)
      doc.setDrawColor(234, 223, 200); doc.setLineWidth(0.6); doc.line(x + 13, y + 56, x + w - 13, y + 56)
      const half = (w - 26) / 2
      label(doc, 'Service time', x + 13, y + 69); label(doc, 'Trade', x + 13 + half, y + 69)
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(...INK)
      doc.text(lines(doc, time, half - 8, 'helvetica', 'bold', 10)[0], x + 13, y + 82)
      doc.text(lines(doc, trade, half - 8, 'helvetica', 'bold', 10)[0], x + 13 + half, y + 82)
    }
  }
  return h
}

/** Dark box of numbered precautions. Height grows with the text. */
function nowBox(c: Ctx, items: string[], x: number, y: number, w: number, size: number) {
  const doc = c.doc
  const lh = size * 1.4
  const body = items.map((s) => lines(doc, s, w - 40, 'helvetica', 'normal', size))
  const h = 28 + body.reduce((n, l) => n + l.length * lh + 4, 0) + 6
  if (c.draw) {
    doc.setFillColor(...GRAPHITE); doc.roundedRect(x, y, w, h, 9, 9, 'F')
    label(doc, 'Do this now', x + 14, y + 16, GOLD)
    let yy = y + 32
    body.forEach((ls, i) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(size); doc.setTextColor(...GOLD); doc.text(String(i + 1), x + 14, yy)
      doc.setFont('helvetica', 'normal'); doc.setTextColor(255, 255, 255)
      ls.forEach((l, j) => doc.text(l, x + 26, yy + j * lh))
      yy += ls.length * lh + 4
    })
  }
  return h
}

function nextStrip(c: Ctx, text: string, x: number, y: number, w: number, size: number) {
  const doc = c.doc
  const lw = 92
  const ls = lines(doc, text, w - lw - 26, 'helvetica', 'normal', size)
  const h = Math.max(34, 18 + ls.length * size * 1.4)
  if (c.draw) {
    doc.setFillColor(243, 243, 241); doc.roundedRect(x, y, w, h, 9, 9, 'F')
    label(doc, 'Recommended', x + 13, y + 15); label(doc, 'next step', x + 13, y + 24)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(size); doc.setTextColor(...INK)
    ls.forEach((l, j) => doc.text(l, x + lw + 13, y + 15 + size * 0.35 + j * size * 1.4))
  }
  return h
}

/** A finding at full size (one a page) or half size (two a page). Draws when draw is true, and always returns the height. */
export function findingBlock(doc: jsPDF, f: Finding, x: number, y: number, w: number, mode: 'full' | 'half', draw: boolean, heading?: string) {
  const c: Ctx = { doc, draw }
  const d = f.d
  const u = urgOf(d.urgency)
  const safety = (d.safety_now ?? []).filter((s) => s?.trim()).slice(0, 3)
  const next = nextStepOf(d)
  let yy = y

  if (heading) {
    if (draw) { label(doc, heading, x, yy + 7, GOLD_DEEP, 7); doc.setDrawColor(236, 230, 216); doc.setLineWidth(0.6); doc.line(x + doc.getTextWidth(heading.toUpperCase()) + 1.2 * heading.length + 10, yy + 4.5, x + w, yy + 4.5) }
    yy += 16
  }

  if (mode === 'full') {
    yy += photoArea(c, f.photos, x, yy, w, 225)
    if (f.photos.length) yy += 14
    const bw = badge({ doc, draw: false }, u, 0, 0)
    const tl = lines(doc, d.condition, w - bw - 14, 'times', 'normal', 22)
    if (draw) { doc.setFont('times', 'normal'); doc.setFontSize(22); doc.setTextColor(...URG_INK[u].title); tl.forEach((l, i) => doc.text(l, x, yy + 18 + i * 25)) }
    badge(c, u, x + w, yy + 4)
    yy += tl.length * 25 + 4
    const sl = lines(doc, d.summary ?? '', w, 'helvetica', 'normal', 10)
    if (draw) { doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...BODY); sl.forEach((l, i) => doc.text(l, x, yy + 10 + i * 14)) }
    yy += sl.length * 14 + 12
    if (safety.length) {
      const bw2 = (w - 9) / 2
      const hn = nowBox({ doc, draw: false }, safety, x, yy, bw2, 10)
      const he = 92
      const h = Math.max(hn, he)
      nowBox(c, safety, x, yy, bw2, 10)
      estimateBox(c, f, x + bw2 + 9, yy, bw2, false)
      yy += h + 10
    } else {
      yy += estimateBox(c, f, x, yy, w, false) + 10
    }
    if (next) yy += nextStrip(c, next, x, yy, w, 10) + 12
    // Details, worded as probabilities. Only what is not said above.
    const cols: [string, string[]][] = [
      [cap(d.probable?.likelihood || 'Most likely'), d.probable?.explanation ? [`${d.probable.explanation.replace(/\.$/, '')}.`] : []],
      ['Possible causes', (d.causes ?? []).slice(0, 3).map((s) => s.replace(/\.$/, ''))],
      ['Still to confirm', [...(d.questions ?? []), ...(d.unknowns ?? [])].slice(0, 2)],
    ].filter(([, v]) => (v as string[]).length) as [string, string[]][]
    if (cols.length) {
      const cw = (w - (cols.length - 1) * 14) / cols.length
      const colLines = cols.map(([, v]) => v.flatMap((s) => lines(doc, v.length > 1 ? `• ${s}` : s, cw, 'helvetica', 'normal', 9)))
      const ch = 30 + Math.max(...colLines.map((l) => l.length)) * 12.6
      if (draw) {
        doc.setDrawColor(236, 236, 234); doc.setLineWidth(0.6); doc.line(x, yy, x + w, yy)
        cols.forEach(([k], i) => {
          const cx = x + i * (cw + 14)
          label(doc, k, cx, yy + 16)
          doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...BODY)
          colLines[i].forEach((l, j) => doc.text(l, cx, yy + 30 + j * 12.6))
        })
      }
      yy += ch
    }
    return yy - y
  }

  // half: photo column on the left (only when there are photos), the essentials on the right.
  const pw = f.photos.length ? 214 : 0
  let left = 0
  if (f.photos.length) {
    if (f.photos.length === 1) { if (draw) cover(doc, f.photos[0], x, yy, pw, 190); left = 190 }
    else { if (draw) { cover(doc, f.photos[0], x, yy, pw, 128); cover(doc, f.photos[1], x, yy + 134, pw, 62) } left = 196 }
  }
  const rx = x + (pw ? pw + 16 : 0)
  const rw = w - (pw ? pw + 16 : 0)
  let ry = yy
  badge({ doc, draw }, u, rx + badge({ doc, draw: false }, u, 0, 0), ry)
  ry += 24
  const tl = lines(doc, d.condition, rw, 'times', 'normal', 17)
  if (draw) { doc.setFont('times', 'normal'); doc.setFontSize(17); doc.setTextColor(...URG_INK[u].title); tl.forEach((l, i) => doc.text(l, rx, ry + 13 + i * 20)) }
  ry += tl.length * 20 + 2
  const sl = lines(doc, d.summary ?? '', rw, 'helvetica', 'normal', 9.5)
  if (draw) { doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...BODY); sl.forEach((l, i) => doc.text(l, rx, ry + 10 + i * 13.3)) }
  ry += sl.length * 13.3 + 8
  ry += estimateBox(c, f, rx, ry, rw, true) + 7
  if (safety.length && next) {
    const bw2 = (rw - 7) / 2
    const hn = nowBox({ doc, draw: false }, safety.slice(0, 2), rx, ry, bw2, 9)
    const nl = lines(doc, next, bw2 - 26, 'helvetica', 'normal', 9)
    const hx = 28 + nl.length * 12.6 + 6
    const h = Math.max(hn, hx)
    nowBox(c, safety.slice(0, 2), rx, ry, bw2, 9)
    if (draw) {
      doc.setFillColor(243, 243, 241); doc.roundedRect(rx + bw2 + 7, ry, bw2, h, 9, 9, 'F')
      label(doc, 'Next step', rx + bw2 + 21, ry + 16)
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...INK)
      nl.forEach((l, j) => doc.text(l, rx + bw2 + 21, ry + 32 + j * 12.6))
    }
    ry += h
  } else if (safety.length) ry += nowBox(c, safety.slice(0, 2), rx, ry, rw, 9)
  else if (next) ry += nextStrip(c, next, rx, ry, rw, 9)
  return Math.max(left, ry - yy) + (yy - y)
}

const lowerFirst = (s: string) => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s)
const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

/** The thin footer on every page. */
export function footer(doc: jsPDF, left: string) {
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const M = 33
  const pages = doc.getNumberOfPages()
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setDrawColor(...LINE); doc.setLineWidth(0.6); doc.line(M, H - 42, W - M, H - 42)
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...BODY)
    doc.setFont('helvetica', 'normal'); doc.text('Prepared with', M, H - 27)
    let fx = M + doc.getTextWidth('Prepared with') + 3
    doc.setFont('helvetica', 'bold'); doc.text('KDABRA', fx, H - 27); fx += doc.getTextWidth('KDABRA') + 3
    doc.setFont('helvetica', 'normal'); doc.text('intelligence', fx, H - 27)
    doc.setFontSize(6.8); doc.setTextColor(...MUTE)
    doc.text(doc.splitTextToSize(`${left}Estimates are preliminary and for planning only. Final costs depend on confirmed scope, site conditions and contractor pricing.`, 300) as string[], W - M - 300, H - 31)
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...GOLD)
    doc.text(`${i} / ${pages}`, W - M, H - 14, { align: 'right' })
  }
}
