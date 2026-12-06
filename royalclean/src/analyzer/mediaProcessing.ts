import type { MediaKind } from './contract';
import { adapterError, MAX_FRAME_BASE64, V21_LIMITS, validateFramesV21 } from './wireV21';

const MIME: Record<MediaKind, Record<string, string>> = {
  photo: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'image/heif': 'heif' },
  video: { 'video/mp4': 'mp4', 'video/quicktime': 'mov' },
  voice: { 'audio/webm': 'webm', 'video/webm': 'webm', 'audio/mp4': 'm4a', 'audio/m4a': 'm4a' },
};
export function normalizeMediaMime(file: Blob & { name?: string }, kind: MediaKind): string {
  let type = file.type.toLowerCase().split(';')[0].trim();
  if (type === 'image/jpg' || type === 'image/pjpeg') type = 'image/jpeg';
  if (type === 'audio/x-m4a') type = 'audio/m4a';
  if (!type || type === 'application/octet-stream') {
    const extension = file.name?.split('.').pop()?.toLowerCase() ?? '';
    type = ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', mov: 'video/quicktime', mp4: kind === 'voice' ? 'audio/mp4' : 'video/mp4', webm: kind === 'voice' ? 'audio/webm' : 'video/webm', m4a: 'audio/m4a' } as Record<string, string>)[extension] ?? '';
  }
  if (!MIME[kind]?.[type]) throw adapterError('MEDIA_TYPE', 415, 'This file type is not supported. Keep the original and choose JPEG, PNG, WebP, MP4, MOV or a supported voice file.');
  return type;
}
export function mediaExtension(type: string): string {
  for (const types of Object.values(MIME)) if (types[type] && !type.includes('heic') && !type.includes('heif')) return types[type];
  throw adapterError('MEDIA_TYPE', 415, 'The upload must use a supported media format; HEIC needs real JPEG conversion.');
}
export function assertMediaSize(blob: Blob, kind: MediaKind): void {
  if (!blob.size) throw adapterError('INVALID_REQUEST', 400, 'The selected file is empty. Choose another original.');
  if (blob.size > V21_LIMITS[`${kind}_bytes`]) throw adapterError('MEDIA_TOO_LARGE', 413, `This ${kind} exceeds the ${V21_LIMITS[`${kind}_bytes`] / (1024 * 1024)} MiB limit. Keep the original and choose a smaller file.`);
}
export async function assertJpeg(blob: Blob): Promise<void> {
  const bytes = new Uint8Array(await blob.slice(0, 3).arrayBuffer());
  if (blob.type !== 'image/jpeg' || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) throw adapterError('MEDIA_TYPE', 415, 'The browser did not create an actual JPEG. Your original is unchanged.');
}
function decodeError(heic = false): Error {
  return adapterError('MEDIA_TYPE', 415, heic ? 'This browser cannot decode HEIC/HEIF into JPEG. The selected original is kept; choose JPEG, PNG or WebP instead.' : 'This browser could not decode the selected media. The original is kept; choose a supported, undamaged file.');
}
function canvas(): HTMLCanvasElement {
  if (typeof document === 'undefined') throw decodeError();
  return document.createElement('canvas');
}
function encodeJpeg(surface: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try { surface.toBlob(blob => blob ? resolve(blob) : reject(decodeError()), 'image/jpeg', quality); }
    catch { reject(decodeError()); }
  });
}
/** Native decode first; lazy bundled HEIC worker fallback. No media/provider network call. */
export async function convertPhotoToJpeg(original: Blob): Promise<Blob> {
  const heic = /image\/hei[cf]/.test(original.type);
  if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') throw decodeError(heic);
  const image = new Image();
  const url = URL.createObjectURL(original);
  let surface: HTMLCanvasElement | null = null;
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => { image.onload = null; image.onerror = null; reject(decodeError(heic)); }, 30_000);
      image.onload = () => { clearTimeout(timeout); resolve(); };
      image.onerror = () => { clearTimeout(timeout); reject(decodeError(heic)); };
      image.src = url;
    });
    if (!image.naturalWidth || !image.naturalHeight) throw decodeError(heic);
    surface = canvas();
    // Bound decoded canvas allocation while keeping every pixel region and the aspect ratio.
    const scale = Math.min(1, 2400 / Math.max(image.naturalWidth, image.naturalHeight));
    surface.width = Math.max(1, Math.round(image.naturalWidth * scale));
    surface.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = surface.getContext('2d');
    if (!context) throw decodeError(heic);
    context.fillStyle = '#ffffff'; context.fillRect(0, 0, surface.width, surface.height);
    context.drawImage(image, 0, 0, surface.width, surface.height);
    const converted = await encodeJpeg(surface, 0.85);
    await assertJpeg(converted);
    return converted;
  } catch (error) {
    if (heic) {
      try {
        const { default: decode } = await import('heic2any');
        const result = await decode({ blob: original, toType: 'image/jpeg', quality: 0.85 });
        const jpeg = Array.isArray(result) ? result[0] : result;
        if (!jpeg) throw decodeError(true);
        await assertJpeg(jpeg);
        // Reuse the native size bound. Only the upload copy loses metadata;
        // the selected original and its metadata remain in the atomic device store.
        return await convertPhotoToJpeg(jpeg);
      } catch { throw decodeError(true); }
    }
    throw error;
  } finally {
    image.onload = null; image.onerror = null; image.removeAttribute('src');
    URL.revokeObjectURL(url);
    if (surface) { surface.width = 0; surface.height = 0; }
  }
}
export async function prepareMediaUpload(file: Blob & { name?: string }, kind: MediaKind, photoConverter = convertPhotoToJpeg): Promise<{ original: Blob; upload: Blob; originalMime: string }> {
  if (!(file instanceof Blob)) throw adapterError('INVALID_REQUEST', 400, 'Choose an original file first.');
  const originalMime = normalizeMediaMime(file, kind);
  assertMediaSize(file, kind);
  const normalized = file.slice(0, file.size, originalMime);
  const upload = kind === 'photo' && originalMime !== 'image/jpeg' ? await photoConverter(normalized) : normalized;
  if (kind === 'photo') await assertJpeg(upload);
  assertMediaSize(upload, kind);
  mediaExtension(upload.type);
  return { original: file, upload, originalMime };
}
function waitForVideo(video: HTMLVideoElement, event: 'loadeddata' | 'seeked', begin: () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => { clearTimeout(timeout); video.removeEventListener(event, done); video.removeEventListener('error', failed); };
    const done = () => { cleanup(); resolve(); };
    const failed = () => { cleanup(); reject(decodeError()); };
    const timeout = setTimeout(failed, 30_000);
    video.addEventListener(event, done, { once: true }); video.addEventListener('error', failed, { once: true });
    try { begin(); } catch { failed(); }
  });
}
async function captureVideoFrame(video: HTMLVideoElement, surface: HTMLCanvasElement): Promise<string> {
  let longest = 1280;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const scale = Math.min(1, longest / Math.max(video.videoWidth, video.videoHeight));
    surface.width = Math.max(1, Math.round(video.videoWidth * scale)); surface.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = surface.getContext('2d');
    if (!context) throw decodeError();
    context.drawImage(video, 0, 0, surface.width, surface.height);
    const blob = await encodeJpeg(surface, 0.8);
    await assertJpeg(blob);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
    const base64 = btoa(binary);
    if (base64.length <= MAX_FRAME_BASE64) return base64;
    longest = Math.floor(longest * 0.7);
  }
  throw adapterError('MEDIA_TOO_LARGE', 413, 'A video JPEG frame cannot fit the 2,000,000-character limit. Choose a smaller video.');
}
/** Extract at most four ordered JPEGs from original local bytes, cleaning every decoder/URL on all paths. */
export async function extractVideoFrames(original: Blob, maxFrames = 4): Promise<string[]> {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') throw decodeError();
  const video = document.createElement('video');
  const surface = canvas();
  const url = URL.createObjectURL(original);
  video.muted = true; video.playsInline = true; video.preload = 'auto';
  try {
    await waitForVideo(video, 'loadeddata', () => { video.src = url; video.load(); });
    if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth || !video.videoHeight) throw decodeError();
    const count = Math.min(4, Math.max(1, Math.floor(maxFrames)));
    const frames: string[] = [];
    for (let index = 0; index < count; index += 1) {
      const target = video.duration * ((index + 0.5) / count);
      if (Math.abs(video.currentTime - target) > 0.001) await waitForVideo(video, 'seeked', () => { video.currentTime = target; });
      frames.push(await captureVideoFrame(video, surface));
    }
    validateFramesV21({ '00000000-0000-0000-0000-000000000000': frames });
    return frames;
  } finally {
    video.pause(); video.removeAttribute('src'); video.load();
    URL.revokeObjectURL(url); surface.width = 0; surface.height = 0;
  }
}
