// Phone videos are big (an iPhone records about 2 MB a second) and our storage takes 50 MB per file.
// prepareVideo shrinks a big clip on the phone before it is saved, keeping the sound.

export const MAX_UPLOAD = 48 * 1024 * 1024
const SHRINK_ABOVE = 18 * 1024 * 1024
const MAX_SECONDS = 90

function loadVideo(file: Blob): Promise<{ v: HTMLVideoElement; url: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    v.setAttribute('playsinline', '')
    v.preload = 'auto'
    const timer = setTimeout(() => { URL.revokeObjectURL(url); reject(new Error('Could not open that video.')) }, 15000)
    v.onloadedmetadata = () => { clearTimeout(timer); resolve({ v, url }) }
    v.onerror = () => { clearTimeout(timer); URL.revokeObjectURL(url); reject(new Error('Could not open that video.')) }
    v.src = url
    v.load()
  })
}

/** One still picture from a video. Works on iPhone, where a frame only appears after playback starts. */
export async function frameFromVideo(file: Blob, at = 0.6): Promise<Blob> {
  const { v, url } = await loadVideo(file)
  try {
    try { await v.play(); v.pause() } catch { /* some phones block play; seeking still works there */ }
    const target = Math.min(at, Math.max(0, (v.duration || 1) / 2))
    await new Promise<void>((resolve) => {
      const done = () => resolve()
      v.addEventListener('seeked', done, { once: true })
      v.currentTime = target
      setTimeout(done, 3000)
    })
    const w = v.videoWidth || 1280
    const h = v.videoHeight || 720
    const scale = Math.min(1, 1600 / Math.max(w, h))
    const c = document.createElement('canvas')
    c.width = Math.round(w * scale)
    c.height = Math.round(h * scale)
    c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height)
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.82))
    if (!blob || blob.size < 2000) throw new Error('empty frame')
    return blob
  } catch {
    throw new Error('Could not read that video. Try a photo instead.')
  } finally {
    URL.revokeObjectURL(url)
  }
}

function recorderType() {
  if (typeof MediaRecorder === 'undefined') return null
  for (const t of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']) {
    if (MediaRecorder.isTypeSupported(t)) return t
  }
  return null
}

/**
 * Returns a video small enough to send. Short clips pass straight through. Bigger ones are re-recorded
 * on the phone at a smaller size (this takes about as long as the clip). onProgress gets 0 to 1.
 */
export async function prepareVideo(file: File, onProgress?: (p: number) => void): Promise<{ blob: Blob; type: string }> {
  if (file.size <= SHRINK_ABOVE) return { blob: file, type: file.type || 'video/mp4' }
  const type = recorderType()
  if (!type) {
    if (file.size <= MAX_UPLOAD) return { blob: file, type: file.type || 'video/mp4' }
    throw new Error('That video is too big for this phone to send. Please record about 20 seconds.')
  }
  const { v, url } = await loadVideo(file)
  try {
    if ((v.duration || 0) > MAX_SECONDS) throw new Error('That video is longer than a minute and a half. Please record a shorter clip.')
    const w0 = v.videoWidth || 1280
    const h0 = v.videoHeight || 720
    const scale = Math.min(1, 960 / Math.max(w0, h0))
    const c = document.createElement('canvas')
    c.width = Math.round(w0 * scale / 2) * 2
    c.height = Math.round(h0 * scale / 2) * 2
    const ctx = c.getContext('2d')!
    const stream = c.captureStream(30)
    // Keep the sound (a drip or a rattle can matter).
    let audio: AudioContext | null = null
    try {
      audio = new AudioContext()
      const src = audio.createMediaElementSource(v)
      const dest = audio.createMediaStreamDestination()
      src.connect(dest)
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t))
      v.muted = false
      v.volume = 1
    } catch { audio = null; v.muted = true }
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2_000_000, audioBitsPerSecond: 96_000 })
    const parts: Blob[] = []
    rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
    const finished = new Promise<void>((resolve) => { rec.onstop = () => resolve() })
    let raf = 0
    const draw = () => {
      ctx.drawImage(v, 0, 0, c.width, c.height)
      onProgress?.(Math.min(1, v.currentTime / (v.duration || 1)))
      if (!v.ended) raf = requestAnimationFrame(draw)
    }
    rec.start(1000)
    try { await v.play() } catch { v.muted = true; await v.play() }
    draw()
    await new Promise<void>((resolve) => { v.onended = () => resolve() })
    cancelAnimationFrame(raf)
    rec.stop()
    await finished
    audio?.close().catch(() => {})
    const blob = new Blob(parts, { type: type.split(';')[0] })
    if (!blob.size) throw new Error('Could not shrink that video. Please record about 20 seconds.')
    if (blob.size > MAX_UPLOAD) throw new Error('That video is still too big. Please record about 20 seconds.')
    onProgress?.(1)
    return { blob, type: type.split(';')[0] }
  } finally {
    URL.revokeObjectURL(url)
  }
}
