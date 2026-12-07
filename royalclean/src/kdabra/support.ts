// The few RoyalSTR helpers the KDABRA Analyzer files use, copied unchanged where possible (Dec 6, 2026) so
// Analyzer.tsx, api.ts, pdf.ts, findingPdf.ts and clean.ts stay the RoyalSTR files with only their imports pointed here.
import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getExplicitOpsClient } from '../manager/opsAuth'

export const supabase: SupabaseClient = (() => { const r = getExplicitOpsClient(); if (!r.ok) throw new Error('TENouttaTEN could not connect.'); return r.value })()

export const BUCKET = 'rs-media' as const

// RoyalSTR src/royalstr/walk/api.ts (one field relaxed: property_id may be empty for a standalone assessment).
export interface Observation { id: string; property_id: string | null; capture_id: string | null; room_id: string | null; kind?: 'observation' | 'assessment' | 'question'; check_key?: string | null; text: string; data?: unknown; status: 'unverified' | 'confirmed' | 'corrected' | 'rejected'; correction: string | null; created_at: string; subject?: string | null; created_by?: string | null }

/** Short lived link to a private file. */
const urlCache = new Map<string, { url: string; at: number }>()
export async function mediaUrl(path: string) {
  const hit = urlCache.get(path)
  if (hit && Date.now() - hit.at < 50 * 60 * 1000) return hit.url
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)
  if (data?.signedUrl) urlCache.set(path, { url: data.signedUrl, at: Date.now() })
  return data?.signedUrl ?? null
}

export function useMediaUrl(path: string | null | undefined, local?: string) {
  const [url, setUrl] = useState<string | null | undefined>(local ?? undefined)
  useEffect(() => {
    if (local) { setUrl(local); return }
    if (!path) { setUrl(null); return }
    let live = true
    mediaUrl(path).then((u) => live && setUrl(u))
    return () => { live = false }
  }, [path, local])
  return url
}

/** Still frames spread through a video, taken on the phone so only small pictures go to KDABRA. */
export async function videoFrames(src: string, count = 4): Promise<string[]> {
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.preload = 'auto'
  v.crossOrigin = 'anonymous'
  v.src = src
  await new Promise<void>((ok, bad) => { v.onloadedmetadata = () => ok(); v.onerror = () => bad(new Error('Could not open the video.')); setTimeout(() => bad(new Error('The video took too long to open.')), 15000) })
  try { await v.play(); v.pause() } catch { /* seeking still works */ }
  const d = v.duration && Number.isFinite(v.duration) ? v.duration : 1
  const out: string[] = []
  for (let i = 0; i < count; i++) {
    await new Promise<void>((ok) => { v.onseeked = () => ok(); v.currentTime = d * (0.12 + (0.76 * i) / Math.max(1, count - 1)); setTimeout(ok, 3000) })
    const scale = Math.min(1, 1280 / Math.max(v.videoWidth || 1280, v.videoHeight || 720))
    const c = document.createElement('canvas')
    c.width = Math.round((v.videoWidth || 1280) * scale)
    c.height = Math.round((v.videoHeight || 720) * scale)
    c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
    const data = c.toDataURL('image/jpeg', 0.75).split(',')[1]
    if (data && data.length > 3000) out.push(data)
  }
  v.removeAttribute('src')
  if (!out.length) throw new Error('Could not read frames from that video. Try a photo instead.')
  return out
}

// RoyalSTR src/royalstr/walk/costs.ts
export const money = (n: number) => n.toLocaleString('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: n % 1 ? 2 : 0 })
export const rangeText = (low: number | null | undefined, high: number | null | undefined) =>
  low == null && high == null ? '' : low != null && high != null && low !== high ? `${money(low)} to ${money(high)}` : money(Number(low ?? high))

// RoyalSTR src/lib/photos.ts
export async function compressImage(file: File, maxSide = 1600, quality = 0.8): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const w = Math.round(bitmap.width * scale)
    const h = Math.round(bitmap.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality))
    return blob ?? file
  } catch {
    return file
  }
}

// RoyalSTR src/lib/outbox.ts
export function videoExt(type: string) {
  return type.startsWith('video/quicktime') ? 'mov' : type.startsWith('video/webm') ? 'webm' : 'mp4'
}

// RoyalSTR src/lib/reportPdf.ts
/** Opens the phone's share sheet with the PDF (Save to Files, Mail, Messages), or downloads it on a computer. */
export async function shareOrDownload(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: 'application/pdf' })
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean }
  if (nav.canShare?.({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: filename }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
