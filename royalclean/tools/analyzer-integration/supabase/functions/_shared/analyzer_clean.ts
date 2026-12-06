// KDABRA sometimes returns a list as one text block with <parameter name="..."> markers instead of a real list.
// cleanDiagnosis turns those back into lists and objects, so every screen, the PDF and the email read the same shape.
// The server does the same before saving; this also repairs records saved before that fix.

const TAG = /<\/?parameter[^>]*>/g
const strip = (s: string) => s.replace(TAG, '').trim()

/** Splits a block on numbered <parameter name="0"> markers. */
function blocks(s: string): string[] {
  const parts = s.split(/<parameter name="\d+">/).map((p) => p.trim()).filter(Boolean)
  return parts.length ? parts : [s]
}

export function toList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? strip(x) : x && typeof x === 'object' ? Object.values(x).map(String).join(' ') : String(x ?? ''))).filter(Boolean)
  if (typeof v !== 'string' || !v.trim()) return []
  const items = /<parameter name="\d+">/.test(v) ? blocks(v) : v.split(/\n+/)
  return items.map(strip).map((x) => x.replace(/^[-•*]\s*/, '')).filter(Boolean)
}

function field(s: string, name: string) {
  const m = s.match(new RegExp(`<parameter name="${name}">([\\s\\S]*?)(?=<parameter name=|<\\/parameter>|$)`))
  return m ? strip(m[1]) : ''
}

type Expl = { explanation: string; likelihood: string; evidence: string }
function toExpl(v: unknown): Expl | null {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Record<string, unknown>
    return { explanation: strip(String(o.explanation ?? '')), likelihood: strip(String(o.likelihood ?? 'possible')), evidence: strip(String(o.evidence ?? '')) }
  }
  if (typeof v === 'string' && v.trim()) {
    const e = { explanation: field(v, 'explanation'), likelihood: field(v, 'likelihood') || 'possible', evidence: field(v, 'evidence') }
    return e.explanation ? e : { explanation: strip(v), likelihood: 'possible', evidence: '' }
  }
  return null
}
function toExpls(v: unknown): Expl[] {
  if (Array.isArray(v)) return v.map(toExpl).filter(Boolean) as Expl[]
  if (typeof v === 'string' && v.trim()) return blocks(v).map(toExpl).filter((e): e is Expl => !!e && !!e.explanation)
  return []
}

const LISTS = ['observed', 'causes', 'safety_now', 'considerations', 'unknowns', 'questions', 'related_components', 'capture_ids'] as const

// deno-lint-ignore no-explicit-any
export function cleanDiagnosis<T extends Record<string, any>>(d: T): T {
  if (!d || typeof d !== 'object') return d
  // deno-lint-ignore no-explicit-any
  const out: Record<string, any> = { ...d }
  for (const k of LISTS) if (k in out || k === 'observed' || k === 'unknowns') out[k] = toList(out[k])
  out.alternatives = toExpls(out.alternatives)
  out.probable = toExpl(out.probable) ?? { explanation: '', likelihood: 'possible', evidence: '' }
  for (const k of ['condition', 'summary', 'system', 'component', 'technical_name', 'visible_condition', 'urgency_reason', 'consequences', 'trade', 'time_range', 'retake', 'next_step'])
    if (typeof out[k] === 'string') out[k] = strip(out[k])
  if (!['low', 'moderate', 'high', 'immediate'].includes(out.urgency)) out.urgency = 'moderate'
  if (!out.cost || typeof out.cost !== 'object') out.cost = { low: null, high: null, currency: 'CAD', preliminary: true }
  if (!Array.isArray(out.followups)) out.followups = []
  return out as T
}
