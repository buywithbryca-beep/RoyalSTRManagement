import { useCallback, useEffect, useState } from 'react'
import { supabase, compressImage, videoExt, BUCKET, videoFrames, type Observation } from './support'
import { prepareVideo } from './video'
import { cleanDiagnosis } from './clean'
import { SAVED_ASSESSMENTS } from './saved'

// KDABRA Analyzer: repair and maintenance diagnostics on the existing walkthrough tables (rs_captures, rs_observations,
// rs_tasks). An assessment can stand alone (files under analyzer/<user id>/) and be attached to a home later.
// Diagnosis runs in the kdabra-walk edge function, mode "repair": Anthropic diagnoses, Gemini watches video and
// transcribes voice when switched on. The analysis needs signal, so uploads here go straight up rather than queue.

export type Likelihood = 'most likely' | 'likely' | 'possible' | 'less likely'
export type Diagnosis = {
  v: 2
  condition: string; summary: string; system: string; component: string; technical_name?: string; condition_type?: string
  visible_condition: string; observed: string[]
  probable: { explanation: string; likelihood: Likelihood; evidence: string }
  alternatives: { explanation: string; likelihood: Likelihood; evidence: string }[]
  causes?: string[]; urgency: 'low' | 'moderate' | 'high' | 'immediate'; urgency_reason: string; consequences?: string
  safety_now?: string[]; considerations?: string[]; professional_required: boolean; trade?: string; time_range?: string; next_step?: string
  cost: { low: number | null; high: number | null; labour?: string; materials?: string; other?: string; basis?: string; currency: 'CAD'; preliminary: true }
  unknowns: string[]; questions?: string[]; related_components?: string[]; retake?: string
  capture_ids: string[]
  reported: { text: string | null; voice_id: string | null; voice_transcript: string | null }
  video_notes: string | null
  engines: { diagnosis: string; media: string | null }
  followups?: { q: string; a: string; at: string }[]
  tot?: { property_id?: string; property_name?: string; job_id?: string | null; job_section_id?: string | null; room?: string | null; note?: string | null; saved_to_room?: boolean }
}
export type Assessment = Observation & { data: Diagnosis }
export type Media = { id: string; kind: 'photo' | 'video'; url: string; name: string }
export const isDiagnosis = (o: Observation): o is Assessment => o.kind === 'assessment' && (o.data as { v?: number } | null)?.v === 2
/** The assessment with its lists repaired (see clean.ts). */
export const tidy = <T extends Observation>(o: T): T => (o.kind === 'assessment' && o.data ? { ...o, data: cleanDiagnosis(o.data as Record<string, unknown>) } : o)

const errorOf = async (error: unknown, fallback: string) => {
  try { const r = await (error as { context?: Response })?.context?.json(); if (r?.error) return r.error as string } catch { /* keep fallback */ }
  return fallback
}

/** Uploads one photo, video or voice recording. Photos shrink to 2048 px; videos to under 48 MB. */
export async function upload(file: Blob, kind: 'photo' | 'video' | 'voice', propertyId: string | null, onShrink?: (p: number) => void, where?: { walkId: string | null; roomId: string | null }) {
  const { data: u } = await supabase.auth.getUser()
  if (!u.user) throw new Error('Please sign in again.')
  const id = crypto.randomUUID()
  let blob: Blob = file, type = file.type || 'application/octet-stream', ext = 'bin'
  if (kind === 'photo') { blob = await compressImage(file as File, 2048, 0.85); type = 'image/jpeg'; ext = 'jpg' }
  else if (kind === 'video') { const p = await prepareVideo(file as File, onShrink); blob = p.blob; type = p.type; ext = videoExt(p.type) }
  else ext = type.includes('mp4') || type.includes('m4a') || type.includes('aac') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'
  const path = propertyId ? `${propertyId}/${id}.${ext}` : `analyzer/${u.user.id}/${id}.${ext}`
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false })
  if (up.error) throw new Error('Could not upload. Check your signal and try again.')
  const { error } = await supabase.rpc('rs_add_capture', {
    p_id: id, p_property: propertyId, p_walk: propertyId ? where?.walkId ?? null : null, p_room: propertyId ? where?.roomId ?? null : null, p_kind: kind, p_path: path, p_type: type,
    p_lat: null, p_lng: null, p_accuracy: null, p_device_time: new Date().toISOString(),
  })
  if (error) throw new Error(error.message)
  return id
}

/** Runs the diagnosis. Video frames are taken on the phone so Anthropic sees the video too. */
/** TenOuttaTen (Dec 6, 2026): the cleaning session an assessment belongs to, checked again by kdabra-walk. */
export type CleanContext = { propertyId: string; propertyName?: string; jobId: string | null; sectionId: string | null; room?: string | null }
export type TotData = { property_id?: string; property_name?: string; job_id?: string | null; job_section_id?: string | null; room?: string | null; note?: string | null }
export async function diagnose(media: Media[], ids: string[], opts: { context: string; voiceId: string | null; propertyId: string | null; clean?: CleanContext | null }) {
  const captures = await Promise.all(media.map(async (m, i) => ({ id: ids[i], frames: m.kind === 'video' ? await videoFrames(m.url) : undefined })))
  const tenouttaten = opts.clean ? { property_id: opts.clean.propertyId, job_id: opts.clean.jobId, job_section_id: opts.clean.sectionId } : undefined
  const { data, error } = await supabase.functions.invoke('kdabra-walk', { body: { mode: 'repair', captures, context: opts.context, voice_id: opts.voiceId, property_id: opts.propertyId, tenouttaten } })
  if (error) throw new Error(await errorOf(error, 'KDABRA could not finish the assessment. Try again in a moment.'))
  if (data?.error) throw new Error(data.error)
  if (!data?.assessment) throw new Error('KDABRA did not return an assessment.')
  return { assessment: tidy(data.assessment as Assessment), retake: (data.retake ?? null) as string | null }
}

export async function followUp(observationId: string, question: string) {
  const { data, error } = await supabase.functions.invoke('kdabra-walk', { body: { mode: 'followup', observation_id: observationId, question } })
  if (error) throw new Error(await errorOf(error, 'KDABRA could not answer right now.'))
  if (data?.error) throw new Error(data.error)
  return String(data?.answer ?? '')
}

/** Deletes a TenOuttaTen assessment with its photos, videos and voice recording. */
export async function deleteAssessment(id: string) {
  const { data, error } = await supabase.rpc('tot_delete_assessment', { p_id: id })
  if (error) throw new Error(error.message)
  const paths = ((data as { paths?: string[] } | null)?.paths ?? []).filter(Boolean)
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths)
}

/** Saves the assessment into a room of a clean (TenOuttaTen). */
export async function saveToRoom(id: string, jobId: string, sectionId: string) {
  const { error } = await supabase.rpc('tot_assessment_room', { p_id: id, p_job: jobId, p_section: sectionId })
  if (error) throw new Error(error.message)
}

/** The note on a TenOuttaTen assessment (the assessment itself stays as KDABRA wrote it). */
export async function saveNote(id: string, note: string) {
  const { error } = await supabase.rpc('tot_assessment_note', { p_id: id, p_note: note })
  if (error) throw new Error(error.message)
}

/** One saved assessment with its photos and videos. */
export function useAssessment(id: string | undefined) {
  const [a, setA] = useState<Assessment | null | undefined>(undefined)
  const [media, setMedia] = useState<{ id: string; kind: string; storage_path: string }[]>([])
  const load = useCallback(async () => {
    if (!id) return
    const { data } = await supabase.from('rs_observations').select('*').eq('id', id).maybeSingle()
    if (!data || !isDiagnosis(data as Observation)) { setA(null); return }
    const clean = tidy(data as Assessment)
    setA(clean)
    const ids = clean.data.capture_ids ?? []
    if (ids.length) {
      const { data: caps } = await supabase.from('rs_captures').select('id, kind, storage_path').in('id', ids)
      setMedia(ids.map((x) => (caps ?? []).find((c) => c.id === x)).filter(Boolean) as { id: string; kind: string; storage_path: string }[])
    }
  }, [id])
  useEffect(() => { void load() }, [load])
  return { a, media, reload: load, setA }
}

/** Recent Analyzer assessments, newest first (TenOuttaTen: the ones made here, labelled with home and room). */
export function useRecords(filter?: { jobId?: string | null }) {
  const [list, setList] = useState<(Assessment & { home?: string | null })[]>([])
  const jobId = filter?.jobId ?? null
  useEffect(() => {
    void (async () => {
      let q = supabase.from('rs_observations').select('*').eq('kind', 'assessment').is('property_id', null).not('data->tot', 'is', null).or(SAVED_ASSESSMENTS)
      if (jobId) q = q.eq('data->tot->>job_id', jobId)
      const { data } = await q.order('created_at', { ascending: false }).limit(60)
      const mine = ((data ?? []) as Observation[]).filter(isDiagnosis).slice(0, 25).map(tidy)
      setList(mine.map((m) => { const t = (m.data as Diagnosis & { tot?: TotData }).tot; return { ...m, home: t?.property_name ? `${t.property_name}${t.room ? `, ${t.room}` : ''}` : null } }))
    })()
  }, [jobId])
  return list
}
