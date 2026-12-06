import type { Action, AnalyzerDraft, ApiBody, LocalMedia, Receipt } from './contract';

type DraftPosition = Pick<AnalyzerDraft, 'step' | 'home_confirmed' | 'receipt'>;
type MediaPosition = { media?: Pick<LocalMedia, 'capture_id' | 'status'>; working: boolean; error: string };

export function analyzerStepAfterReceipt(current: DraftPosition, receipt: Receipt, action?: Action): AnalyzerDraft['step'] {
  if (receipt.state === 'submitted') return 'receipt';
  if (receipt.state === 'failed') return 'review';
  if (receipt.state === 'analyzed') {
    // Status/media acknowledgments must not interrupt an intentional evidence edit.
    if (current.step === 'capture' && current.receipt?.state === 'analyzed' && action !== 'analyze') return 'capture';
    return 'review';
  }
  // The actual gateway clears analysis and reopens a finding when media change.
  // Never strand Review with an obsolete assessment and no analyze control.
  if (receipt.state === 'open' && current.step === 'review') return 'capture';
  if (current.step === 'home' && current.home_confirmed) return 'capture';
  return current.step;
}

export function hasUnsubmittedAnalyzerDraft(draft: Pick<AnalyzerDraft, 'request_id' | 'receipt'>): boolean {
  return Boolean(draft.request_id && draft.receipt?.state !== 'submitted');
}

export function reconcileRemovedAnalyzerMedia<T extends { media?: Pick<LocalMedia, 'capture_id'> }>(items: T[], action: ApiBody | null, receipt: Receipt): T[] {
  if (action?.action !== 'remove_media' || action.request_id !== receipt.request_id || receipt.media.some(item => item.capture_id === action.capture_id)) return items;
  // Remove only the confirmed deleted capture, never unrelated memory-only originals.
  return items.filter(item => item.media?.capture_id !== action.capture_id);
}

export function hasBlockingAnalyzerMedia(items: MediaPosition[], receipt: Receipt | null): boolean {
  return items.some(item => {
    const submittedEvidence = receipt?.state === 'submitted' && item.media && receipt.media.some(value => value.capture_id === item.media!.capture_id);
    // A failed preview read of immutable submitted evidence is not unsaved work.
    return item.working || (!submittedEvidence && Boolean(item.error || !item.media || item.media.status !== 'registered'));
  });
}
