import { hasPendingMedia, waitForPendingMedia } from './services/practiceMedia';

export const PWA_UPDATE_EVENT = 'royalclean:pwa-update';
export interface PwaUpdateDetail { available: boolean; error?: string }
export interface PwaOptions {
  // Parent should include unsaved checklist/clock/form state as well as media.
  hasUnsavedChanges?: () => boolean;
  onUpdateAvailable?: (registration: ServiceWorkerRegistration) => void;
  onError?: (message: string) => void;
}
let registration: ServiceWorkerRegistration | null = null;
let registering: Promise<ServiceWorkerRegistration | null> | null = null;
let options: PwaOptions = {};
let updateRequested = false;
function emit(detail: PwaUpdateDetail) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(PWA_UPDATE_EVENT, { detail }));
}
function notifyUpdate(reg: ServiceWorkerRegistration) {
  emit({ available: !!reg.waiting });
  if (reg.waiting) options.onUpdateAvailable?.(reg);
}
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
}
// Call from main only on the /clean/ app. No worker controls the public landing page.
// An installed update stays waiting: no skipWaiting or automatic active-draft reload.
export function registerPwa(nextOptions: PwaOptions = {}): Promise<ServiceWorkerRegistration | null> {
  options = nextOptions;
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !window.isSecureContext || !window.location.pathname.startsWith('/clean/')) return Promise.resolve(null);
  if (registering) return registering;
  registering = navigator.serviceWorker.register('/clean/sw.js', { scope: '/clean/', updateViaCache: 'none' }).then((reg) => {
    registration = reg;
    notifyUpdate(reg);
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => { if (worker.state === 'installed') notifyUpdate(reg); });
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!updateRequested) return;
      updateRequested = false;
      // A late edit made after the explicit update request must not be destroyed.
      if (hasPendingMedia() || options.hasUnsavedChanges?.()) {
        emit({ available: false, error: 'The update is active. Finish or discard your local drafts, then reload manually.' });
      } else window.location.reload();
    });
    return reg;
  }).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Offline installation is unavailable in this browser.';
    options.onError?.(message); emit({ available: false, error: message }); registering = null;
    return null;
  });
  return registering;
}
export function hasPwaUpdate(): boolean { return !!registration?.waiting; }
// Hook an explicit “Update and reload” button to this. False means blocked/not ready.
// Parent's hasUnsavedChanges guard must cover all non-media forms.
export async function applyPwaUpdate(): Promise<boolean> {
  if (typeof window === 'undefined' || !registration?.waiting) return false;
  await waitForPendingMedia();
  if (hasPendingMedia() || options.hasUnsavedChanges?.()) {
    emit({ available: true, error: 'Finish or discard unsaved local changes before updating.' });
    return false;
  }
  updateRequested = true;
  registration.waiting.postMessage({ type: 'ROYALCLEAN_ACTIVATE_UPDATE' });
  return true;
}
export async function checkForPwaUpdate(): Promise<void> { await registration?.update(); }
