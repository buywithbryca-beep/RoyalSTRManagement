// The KDABRA Analyzer engine (Dec 5, 2026): one engine, two doors.
// Used by kdabra-walk (management, royalstr.ca) and cleaner-analyzer (cleaners, TenOuttaTen).
// Moved here unchanged from kdabra-walk. The management request and output are byte for byte what they were;
// a regression test (supabase/functions/tests/analyzer_regression_test.ts) runs the old and new kdabra-walk side by side.
// The cleaner door adds one block, cleaner_guidance, in the same single model call.
import { cleanDiagnosis } from './analyzer_clean.ts'

export const MODEL = Deno.env.get('KDABRA_MODEL') ?? 'claude-sonnet-5-5'
export const GEMINI_MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.6-flash'
export const GEMINI_KEY = ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_GEMINI_API_KEY', 'GEMINI_KEY', 'GOOGLE_AI_API_KEY'].map((n) => Deno.env.get(n)).find((v) => !!v) ?? ''
const GEMINI = 'https://generativelanguage.googleapis.com'

export function encodeBase64(bytes: Uint8Array) {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

export const clip = (s: unknown, n = 1900) => String(s ?? '').trim().slice(0, n)

export const RULES = `Rules, always:
- Only state what is actually visible or reported. Never invent.
- Keep three things apart. present: you can see it in this image. not_visible: it is not in this image (it may be out of frame, behind something or elsewhere in the home); never call it missing. unclear: something may be there but you cannot tell. Only a person on site can confirm that something is missing.
- Declarative, plain language. No dashes or hyphens used as dashes. No emojis.
- You cannot confirm building code, fire code or City of Calgary licence compliance from a photo. Never say something passes or meets code. Say what a person needs to check or measure.
- Measurements from photos are not reliable. Never give a dimension as fact.
- If the image is too dark, blurry or the angle hides what matters, say what retake would help.
- Write in the same language as the team's notes when they are not in English.
Answer by calling the tool exactly once.`

export const DIAGNOSE = `You are KDABRA, a senior residential maintenance technician and certified home inspector with 20 years of field work in Calgary, Alberta. Our internal short term rental team sends you photos, videos and notes of something in a home: a possible repair, a maintenance item, or a building component they do not recognize. Work out what it is and what it means, the way an experienced tech would on site.

How to think:
- Identify the building system and component yourself. Give the possible technical name when you can, worded as possible when you are not sure.
- Keep facts apart from explanations. observed lists only what is visible or plainly reported. Everything else is an explanation with a likelihood.
- Give the most probable explanation and the evidence for it, then real alternatives with what would point to each. Express likelihood in words (most likely, likely, possible, less likely). Never use percentages or scores.
- Name possible underlying causes, urgency with the reason and what happens if left, and practical repair or maintenance considerations.
- Estimates are wanted for internal planning. Give a preliminary Calgary range in Canadian dollars for the most probable path, split into labour, materials and other when you reasonably can, with what the range assumes. Never present it as a quote. Leave a figure out rather than guess wildly.
- Give a rough service time and the right trade or professional.
- next_step: one plain line saying who should handle it and what they should most likely do, for example "Book a plumber to replace the trap with a PVC trap and check the washers." Not the same as the immediate precautions, and never stated as a confirmed fix.
- Say what remains unknown and what photo, test or detail would narrow it down.
- Never invent measurements, model numbers, ages, specifications or a root cause you cannot see.
- No step by step DIY repair instructions for anything hazardous (electrical, gas, structural, roofing, asbestos or mould disturbance). Say when a professional should evaluate it and list immediate safety precautions when they truly apply.
- Calm, factual, professional. No reassurance filler and no generic disclaimers in place of analysis.
- Reported context from the team, voice transcripts and video notes are unverified; weigh them, do not repeat them as fact.
${RULES}`

/** Added only for the cleaner door. The management answer stays complete; cleaner_guidance is extra. */
export const CLEANER_ADDENDUM = `

This report comes from one of our cleaners during a turnover, through our cleaning app. Fill every field for management as usual. Also fill cleaner_guidance, which is the only part the cleaner sees:
- safe_steps: what the cleaner can safely do right now with no tools beyond what is in a home (wipe, place a towel or bucket, close a valve that is clearly labelled, unplug an appliance, keep guests away). Empty when nothing applies. Never anything electrical, gas, structural, on a ladder, or a repair.
- do_not: what the cleaner should not touch or try. Empty when nothing applies.
- guest_ready: yes when the home can safely take guests as it is, no when it cannot, unsure when it needs a manager to decide.
- Plain words a cleaner understands. No costs, trades, contractors or technical terms in cleaner_guidance.`

const LIKELY = { type: 'string', enum: ['most likely', 'likely', 'possible', 'less likely'] }
export const DIAG_TOOL = {
  name: 'diagnosis',
  description: 'Repair and maintenance diagnosis of what was sent.',
  input_schema: {
    type: 'object',
    properties: {
      condition: { type: 'string', description: 'Headline in plain language, a few words, for example "Corrosion on the sink drain trap"' },
      summary: { type: 'string', description: 'Two or three calm sentences for the outcome screen: what it most likely is and what to do about it.' },
      system: { type: 'string', description: 'Plumbing, Electrical, HVAC, Roofing, Structure, Appliances, Windows and doors, Fire safety, Finishes, Exterior, Other' },
      component: { type: 'string', description: 'Plain name of the component' },
      technical_name: { type: 'string', description: 'Possible technical or trade name, or empty' },
      condition_type: { type: 'string', description: 'For example Corrosion, Leak, Wear, Damage, Failure, Normal, Unknown component' },
      visible_condition: { type: 'string', description: 'Short factual description of the visible condition. No advice.' },
      observed: { type: 'array', items: { type: 'string' }, description: 'Facts only: what is visible or plainly reported.' },
      probable: { type: 'object', properties: { explanation: { type: 'string' }, likelihood: LIKELY, evidence: { type: 'string', description: 'What in the images or notes supports it' } }, required: ['explanation', 'likelihood', 'evidence'] },
      alternatives: { type: 'array', items: { type: 'object', properties: { explanation: { type: 'string' }, likelihood: LIKELY, evidence: { type: 'string', description: 'What would point to this instead' } }, required: ['explanation', 'likelihood', 'evidence'] } },
      causes: { type: 'array', items: { type: 'string' }, description: 'Possible underlying causes, worded as possible' },
      urgency: { type: 'string', enum: ['low', 'moderate', 'high', 'immediate'] },
      urgency_reason: { type: 'string' },
      consequences: { type: 'string', description: 'What can happen if left, neutral wording' },
      safety_now: { type: 'array', items: { type: 'string' }, description: 'Immediate precautions only when they truly apply, for example "Turn off the water to this fixture". Otherwise empty.' },
      considerations: { type: 'array', items: { type: 'string' }, description: 'Repair or maintenance considerations a manager should weigh. No hazardous DIY steps.' },
      professional_required: { type: 'boolean' },
      trade: { type: 'string', description: 'Plumber, Electrician, HVAC technician, Handyman, Roofer, Appliance technician, General contractor, Other, or empty' },
      time_range: { type: 'string', description: 'Rough service time, for example "1 to 2 hours", or empty' },
      next_step: { type: 'string', description: 'One line: who should handle it and what they should most likely do. Not a precaution.' },
      cost: {
        type: 'object',
        description: 'Preliminary Calgary estimate in CAD for the most probable path. Leave numbers out when unsure.',
        properties: {
          low: { type: 'number' }, high: { type: 'number' },
          labour: { type: 'string', description: 'For example "$120 to $200, about 1 to 2 hours", or empty' },
          materials: { type: 'string' }, other: { type: 'string', description: 'Call out fee, disposal, permits, or empty' },
          basis: { type: 'string', description: 'What the range assumes' },
        },
      },
      unknowns: { type: 'array', items: { type: 'string' }, description: 'What cannot be told from what was sent' },
      questions: { type: 'array', items: { type: 'string' }, description: 'Information, tests or photos that would narrow it down' },
      related_components: { type: 'array', items: { type: 'string' } },
      retake: { type: 'string', description: 'Better photo or angle that would help, or empty' },
    },
    required: ['condition', 'summary', 'system', 'component', 'visible_condition', 'observed', 'probable', 'alternatives', 'urgency', 'urgency_reason', 'professional_required', 'unknowns'],
  },
}

/** The same tool with the cleaner block added (cleaner door only). */
export const DIAG_TOOL_CLEANER = {
  ...DIAG_TOOL,
  input_schema: {
    ...DIAG_TOOL.input_schema,
    properties: {
      ...DIAG_TOOL.input_schema.properties,
      cleaner_guidance: {
        type: 'object',
        description: 'The only part the cleaner sees. Plain words, no costs, trades or technical terms.',
        properties: {
          safe_steps: { type: 'array', items: { type: 'string' } },
          do_not: { type: 'array', items: { type: 'string' } },
          guest_ready: { type: 'string', enum: ['yes', 'no', 'unsure'] },
        },
        required: ['safe_steps', 'do_not', 'guest_ready'],
      },
    },
    required: [...DIAG_TOOL.input_schema.required, 'cleaner_guidance'],
  },
}

/** Gemini watches a video or listens to a voice description natively. Returns text, or null when unavailable. */
export async function geminiNotes(bytes: Uint8Array, mime: string, prompt: string): Promise<string | null> {
  if (!GEMINI_KEY) return null
  let file: { name?: string; uri?: string; state?: string } | null = null
  try {
    const start = await fetch(`${GEMINI}/upload/v1beta/files`, {
      method: 'POST',
      headers: { 'x-goog-api-key': GEMINI_KEY, 'X-Goog-Upload-Protocol': 'resumable', 'X-Goog-Upload-Command': 'start', 'X-Goog-Upload-Header-Content-Length': String(bytes.length), 'X-Goog-Upload-Header-Content-Type': mime, 'Content-Type': 'application/json' },
      body: JSON.stringify({ file: { display_name: 'kdabra-analyzer' } }),
    })
    const up = start.headers.get('x-goog-upload-url')
    if (!start.ok || !up) return null
    const done = await fetch(up, { method: 'POST', headers: { 'Content-Length': String(bytes.length), 'X-Goog-Upload-Offset': '0', 'X-Goog-Upload-Command': 'upload, finalize' }, body: bytes })
    if (!done.ok) return null
    file = (await done.json()).file
    for (let i = 0; i < 30 && file?.state === 'PROCESSING'; i++) {
      await new Promise((r) => setTimeout(r, 2000))
      file = await (await fetch(`${GEMINI}/v1beta/${file!.name}`, { headers: { 'x-goog-api-key': GEMINI_KEY } })).json()
    }
    if (file?.state !== 'ACTIVE') return null
    const r = await fetch(`${GEMINI}/v1beta/models/${GEMINI_MODEL}:generateContent`, {
      method: 'POST', headers: { 'x-goog-api-key': GEMINI_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ fileData: { mimeType: mime, fileUri: file.uri } }, { text: prompt }] }], generationConfig: { temperature: 0.2 } }),
    })
    if (!r.ok) { console.error('gemini', r.status, (await r.text()).slice(0, 300)); return null }
    const out = await r.json()
    const text = out?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('').trim()
    return text ? text.slice(0, 4000) : null
  } catch (e) {
    console.error('gemini', String(e))
    return null
  } finally {
    if (file?.name) await fetch(`${GEMINI}/v1beta/${file.name}`, { method: 'DELETE', headers: { 'x-goog-api-key': GEMINI_KEY } }).catch(() => {})
  }
}

export const VIDEO_PROMPT = 'Describe only what is seen and heard in this short video of part of a home, as plain factual notes for a maintenance technician: the component, its visible condition, any movement, dripping, sounds, error lights or displays. No diagnosis, no advice. No dashes used as dashes.'
export const VOICE_PROMPT = 'Transcribe this voice description word for word in its original language. Return only the transcript.'

export async function anthropic(body: Record<string, unknown>) {
  const key = Deno.env.get('ANTHROPIC_API_KEY')
  if (!key) return { error: 'AI is not switched on.', status: 503 } as const
  const send = (b: Record<string, unknown>) => fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' }, body: JSON.stringify(b) })
  let ai = await send(body)
  // Some models refuse a forced tool choice. Ask again letting the model choose; the prompt says to call the tool once.
  if (!ai.ok && ai.status === 400 && body.tool_choice) {
    const t = await ai.text()
    if (/tool_choice/i.test(t)) ai = await send({ ...body, tool_choice: { type: 'auto' } })
    else { console.error('anthropic', 400, t.slice(0, 300)); return { error: 'KDABRA did not respond. Try again shortly.', status: 502 } as const }
  }
  if (!ai.ok) { console.error('anthropic', ai.status, (await ai.text()).slice(0, 300)); return { error: 'KDABRA did not respond. Try again shortly.', status: 502 } as const }
  return { out: await ai.json() } as const
}

/** Runs a tool call. When the model answers in text instead of calling the tool, asks it once more to call it. */
// deno-lint-ignore no-explicit-any
export async function toolCall(body: Record<string, any>) {
  const r = await anthropic(body)
  if ('error' in r) return r
  // deno-lint-ignore no-explicit-any
  const find = (out: any) => (out.content ?? []).find((c: { type: string }) => c.type === 'tool_use')?.input
  let input = find(r.out)
  if (input) return { out: r.out, input } as const
  const again = await anthropic({ ...body, tool_choice: { type: 'auto' }, messages: [...body.messages, { role: 'assistant', content: r.out.content?.length ? r.out.content : 'Understood.' }, { role: 'user', content: `Now call the ${body.tools[0].name} tool once with your answer. Do not reply in text.` }] })
  if ('error' in again) return again
  input = find(again.out)
  return input ? { out: again.out, input } as const : { error: 'KDABRA did not return a result. Try again.', status: 502 } as const
}

// deno-lint-ignore no-explicit-any
type Storage = { storage: { from: (b: string) => { download: (p: string) => Promise<{ data: Blob | null; error: any }> } } }

export async function imageOf(admin: Storage, path: string) {
  const { data: file, error } = await admin.storage.from('rs-media').download(path)
  if (error || !file) return null
  return { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg', data: encodeBase64(new Uint8Array(await file.arrayBuffer())) } }
}

export const purposeOf = (p?: string | null) => ({ str: 'short term rental', ltr: 'long term rental', listing: 'home being listed for sale' } as Record<string, string>)[p ?? 'str'] ?? 'rental'

export type Media = { bytes: Uint8Array; mime: string }
export type DiagnoseInput = {
  // deno-lint-ignore no-explicit-any
  images: any[]
  home: { name: string; purpose?: string | null } | null
  room: { name: string; floor: string } | null
  typed: string
  /** Called in parallel with video; returns the voice recording, or null. */
  voice: () => Promise<Media | null>
  /** Called in parallel with voice; returns the first video file when it should be watched, or null. */
  video: () => Promise<Media | null>
  audience: 'management' | 'cleaner'
}

/** The Analyzer diagnosis. Returns the cleaned tool input and the engines used, or an error with an HTTP status. */
// deno-lint-ignore no-explicit-any
export type Diagnosis = { error: string; status: number } | { error?: undefined; input: any; model: string; voiceText: string | null; videoNotes: string | null }
export async function diagnose(o: DiagnoseInput): Promise<Diagnosis> {
  const listen = async () => { const v = await o.voice(); return v ? geminiNotes(v.bytes, v.mime, VOICE_PROMPT) : null }
  const watch = async () => { const v = await o.video(); return v ? geminiNotes(v.bytes, v.mime, VIDEO_PROMPT) : null }
  const [voiceText, videoNotes] = await Promise.all([listen(), watch()])
  const who = o.audience === 'cleaner' ? 'our cleaner' : 'our team'
  const context = [
    o.home ? `Home: ${o.home.name} in Calgary, a ${purposeOf(o.home.purpose)}.` : 'Home: not linked to a home yet. Calgary, Alberta.',
    o.room ? `Room: ${o.room.name}, ${o.room.floor} floor.` : '',
    o.typed ? `Written context from ${who} (reported, not verified):\n${o.typed}` : '',
    voiceText ? `Voice description from ${who}, transcribed by Gemini (reported, not verified):\n${voiceText}` : '',
    videoNotes ? `Gemini's notes from watching the full video, including sound (unverified):\n${videoNotes}` : '',
  ].filter(Boolean).join('\n\n')
  const cleaner = o.audience === 'cleaner'
  const tool = cleaner ? DIAG_TOOL_CLEANER : DIAG_TOOL
  const r = await toolCall({ model: MODEL, max_tokens: cleaner ? 4000 : 3500, system: cleaner ? DIAGNOSE + CLEANER_ADDENDUM : DIAGNOSE, tools: [tool], tool_choice: { type: 'tool', name: tool.name }, messages: [{ role: 'user', content: [...o.images, { type: 'text', text: context }] }] })
  if ('error' in r && r.error) return { error: r.error, status: r.status }
  // The model sometimes sends a list as one text block; repair the shape before saving.
  // deno-lint-ignore no-explicit-any
  const ok = r as { out: any; input: any }
  return { input: cleanDiagnosis(ok.input), model: (ok.out.model ?? MODEL) as string, voiceText, videoNotes }
}

/** The saved assessment data, the same shape kdabra-walk has saved since data.v 2. */
// deno-lint-ignore no-explicit-any
export function assessmentData(input: any, model: string, extra: { captureIds: string[]; typed: string; voiceId: string | null; voiceText: string | null; videoNotes: string | null }) {
  const cost = input.cost && typeof input.cost === 'object' ? input.cost : {}
  const num = (v: unknown) => (typeof v === 'number' && isFinite(v) && v >= 0 && v < 10_000_000 ? Math.round(v) : null)
  return {
    ...input, v: 2,
    cost: { ...cost, low: num(cost.low), high: num(cost.high), currency: 'CAD', preliminary: true },
    capture_ids: extra.captureIds,
    reported: { text: extra.typed || null, voice_id: extra.voiceId, voice_transcript: extra.voiceText },
    video_notes: extra.videoNotes, engines: { diagnosis: model, media: extra.voiceText || extra.videoNotes ? GEMINI_MODEL : null },
  }
}
