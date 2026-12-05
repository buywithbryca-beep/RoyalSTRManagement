import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { FingerprintIcon } from '@phosphor-icons/react';
import './holdToConfirm.css';

export type HoldToConfirmProps = {
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  busy?: boolean;
  label: string;
  busyLabel?: string;
  className?: string;
  testId?: string;
  /** For attendance callers use “Confirm check in” or “Confirm clock out”. */
  confirmationLabel?: string;
};

type ActiveHold = {
  pointerId: number;
  startedAt: number;
  button: HTMLButtonElement;
  completed: boolean;
};

const HOLD_MS = 1000;

/** Gesture/confirmation UI only. onConfirm owns verification and error handling. */
export function HoldToConfirm({
  onConfirm,
  disabled = false,
  busy = false,
  label,
  busyLabel = 'Verifying…',
  className = '',
  testId,
  confirmationLabel = 'Confirm',
}: HoldToConfirmProps) {
  const id = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const activeHold = useRef<ActiveHold | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animation = useRef<number | null>(null);
  const locked = useRef(false);
  const mounted = useRef(true);
  const suppressClick = useRef(false);
  const latest = useRef({ onConfirm, disabled, busy });
  latest.current = { onConfirm, disabled, busy };
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [pending, setPending] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [status, setStatus] = useState('');
  const unavailable = disabled || busy || pending;

  const clearTimers = useCallback(() => {
    if (timeout.current !== null) clearTimeout(timeout.current);
    if (animation.current !== null) cancelAnimationFrame(animation.current);
    timeout.current = null;
    animation.current = null;
  }, []);

  const cancelHold = useCallback((blockClick = true) => {
    const hold = activeHold.current;
    if (!hold) return;
    activeHold.current = null;
    clearTimers();
    suppressClick.current = blockClick || hold.completed;
    // Clear the ref before release because release can emit lostpointercapture.
    try {
      if (hold.button.hasPointerCapture(hold.pointerId)) hold.button.releasePointerCapture(hold.pointerId);
    } catch { /* A detached or already-cancelled pointer needs no release. */ }
    if (mounted.current) {
      setHolding(false);
      setProgress(0);
      if (!hold.completed) setStatus('Hold cancelled. Hold for one second or tap to confirm.');
    }
  }, [clearTimers]);

  const confirm = useCallback(async () => {
    if (locked.current || latest.current.disabled || latest.current.busy || !mounted.current) return;
    // Ref lock is synchronous: even same-tick events cannot submit twice.
    locked.current = true;
    setPending(true);
    setDialogOpen(false);
    setStatus('Confirmation requested. Waiting for verification.');
    try {
      await latest.current.onConfirm();
      if (mounted.current) setStatus('Confirmation finished.');
    } catch {
      if (mounted.current) setStatus('Confirmation did not complete. Please try again or contact Management.');
    } finally {
      locked.current = false;
      if (mounted.current) {
        setPending(false);
        setProgress(0);
      }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    const blur = () => cancelHold();
    const visibility = () => {
      if (document.visibilityState === 'hidden') {
        cancelHold();
        setDialogOpen(false);
      }
    };
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      mounted.current = false;
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility);
      cancelHold();
      dialogRef.current?.close();
    };
  }, [cancelHold]);

  useEffect(() => {
    if (disabled || busy) {
      cancelHold();
      setDialogOpen(false);
    }
  }, [disabled, busy, cancelHold]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (dialogOpen && !dialog.open) dialog.showModal();
    if (!dialogOpen && dialog.open) {
      dialog.close();
      // Native modal focus restoration plus an explicit fallback for keyboard users.
      if (!latest.current.disabled && !latest.current.busy && !locked.current) buttonRef.current?.focus();
    }
  }, [dialogOpen]);

  const beginHold = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!event.isPrimary || event.button !== 0 || unavailable || locked.current || activeHold.current || dialogOpen) return;
    suppressClick.current = false;
    const button = event.currentTarget;
    const hold: ActiveHold = {
      pointerId: event.pointerId,
      startedAt: performance.now(),
      button,
      completed: false,
    };
    activeHold.current = hold;
    try {
      button.setPointerCapture(event.pointerId);
    } catch {
      // Do not begin a timed hold if continuous capture cannot be guaranteed.
      cancelHold(false);
      return;
    }
    setHolding(true);
    setProgress(0);
    setStatus('Keep holding for one second. Release to cancel.');
    const draw = () => {
      if (activeHold.current !== hold || hold.completed) return;
      setProgress(Math.min(100, (performance.now() - hold.startedAt) / HOLD_MS * 100));
      animation.current = requestAnimationFrame(draw);
    };
    animation.current = requestAnimationFrame(draw);
    const finish = () => {
      if (activeHold.current !== hold || hold.completed) return;
      if (latest.current.disabled || latest.current.busy || document.visibilityState === 'hidden') {
        cancelHold();
        return;
      }
      // Guard an early timer callback; the threshold is elapsed time, not frames.
      const remaining = HOLD_MS - (performance.now() - hold.startedAt);
      if (remaining > 0) {
        timeout.current = setTimeout(finish, remaining);
        return;
      }
      hold.completed = true;
      suppressClick.current = true;
      clearTimers();
      setHolding(false);
      setProgress(100);
      try {
        if (typeof navigator.vibrate === 'function') navigator.vibrate(20);
      } catch { /* Optional haptics; never a fingerprint/biometric operation. */ }
      void confirm();
    };
    timeout.current = setTimeout(finish, HOLD_MS);
  };

  const pointerMoved = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (activeHold.current?.pointerId !== event.pointerId) return;
    // Pointer capture retargets events, so use bounds rather than only pointerleave.
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) cancelHold();
  };

  const pointerEnded = (event: ReactPointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    if (activeHold.current?.pointerId === event.pointerId) cancelHold(cancelled);
  };

  const openConfirmation = () => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (unavailable || locked.current || activeHold.current) return;
    setStatus('Choose the confirmation button to continue, or cancel.');
    setDialogOpen(true);
  };

  return (
    <div className={`hold-to-confirm ${className}`.trim()}>
      <button
        ref={buttonRef}
        type="button"
        className={`hold-to-confirm__button${holding ? ' is-holding' : ''}`}
        data-testid={testId}
        disabled={unavailable}
        aria-label={unavailable && (busy || pending) ? busyLabel : label}
        aria-describedby={`${id}-help ${id}-status`}
        aria-busy={busy || pending}
        aria-haspopup="dialog"
        aria-controls={`${id}-dialog`}
        style={{ '--hold-progress': `${progress}%` } as CSSProperties}
        onPointerDown={beginHold}
        onPointerMove={pointerMoved}
        onPointerUp={(event) => pointerEnded(event, false)}
        onPointerCancel={(event) => pointerEnded(event, true)}
        onLostPointerCapture={(event) => pointerEnded(event, true)}
        onPointerLeave={(event) => pointerEnded(event, true)}
        onContextMenu={(event) => { event.preventDefault(); cancelHold(); }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (event.repeat) return;
            cancelHold();
            // Keyboard confirmation is independent of a cancelled pointer click.
            suppressClick.current = false;
            openConfirmation();
          }
        }}
        onKeyUp={(event) => {
          if (event.key === 'Enter' || event.key === ' ') event.preventDefault();
        }}
        onClick={openConfirmation}
      >
        <span className="hold-to-confirm__fill" aria-hidden="true" />
        <FingerprintIcon className="hold-to-confirm__icon" size={36} weight="duotone" aria-hidden="true" />
        <span className="hold-to-confirm__label">{busy || pending ? busyLabel : label}</span>
      </button>
      <p id={`${id}-help`} className="hold-to-confirm__help">Hold for 1 second, or tap and confirm. Keyboard: Enter or Space.</p>
      <span
        className="hold-to-confirm__sr-only"
        role="progressbar"
        aria-label="One second hold progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        aria-valuetext={holding ? `${Math.round(progress)} percent of one second hold` : 'Not holding'}
      />
      <p id={`${id}-status`} className="hold-to-confirm__status" role="status" aria-live="polite" aria-atomic="true">
        {busy || pending ? busyLabel : status}
      </p>
      <dialog
        id={`${id}-dialog`}
        ref={dialogRef}
        className="hold-to-confirm__dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-dialog-help`}
        onCancel={(event) => { event.preventDefault(); setDialogOpen(false); }}
        onClose={() => setDialogOpen(false)}
      >
        <h2 id={`${id}-title`}>{confirmationLabel}</h2>
        <p id={`${id}-dialog-help`}>This is the alternative to holding “{label}”. Choose {confirmationLabel} to continue, or cancel to go back.</p>
        <div className="hold-to-confirm__dialog-actions">
          <button type="button" className="hold-to-confirm__cancel" autoFocus onClick={() => setDialogOpen(false)}>Cancel</button>
          <button type="button" className="hold-to-confirm__confirm" disabled={unavailable} onClick={() => { void confirm(); }}>
            {confirmationLabel}
          </button>
        </div>
      </dialog>
    </div>
  );
}

export default HoldToConfirm;
