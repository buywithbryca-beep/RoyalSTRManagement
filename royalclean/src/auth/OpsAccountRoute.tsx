import { OpsAccountEntry } from './OpsAccountEntry.tsx';
import { getExplicitOpsClient } from '../manager/opsAuth';

export interface OpsAccountRouteProps {
  onComplete: (path: string) => void;
  onCancel: () => void;
  registerNavigationGuard?: (guard: (() => boolean) | null) => void;
}

/** Mounted only for genuine personal-link, recovery, or signed-in password-change entry. */
export default function OpsAccountRoute({ onComplete, onCancel, registerNavigationGuard }: OpsAccountRouteProps) {
  const configured = getExplicitOpsClient();
  if (!configured.ok) return <main className="ops-access-page"><section className="ops-access-card">
    <h1>Account access unavailable</h1><p role="alert">{configured.error}</p>
    <button type="button" className="ops-submit" onClick={onCancel}>Back to sign in</button>
  </section></main>;
  return <OpsAccountEntry api={configured.value} onComplete={onComplete} onCancel={onCancel}
    registerNavigationGuard={registerNavigationGuard} />;
}
