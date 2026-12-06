import AnalyzerPreview from './AnalyzerPreview';
import { getSandboxAnalyzerClient } from './sandboxApi';

type Props = { onReturn: () => void; registerNavigationGuard?: (guard: (() => boolean) | null) => void };

export default function SandboxAnalyzerPreview(props: Props) {
  if (!import.meta.env.DEV) {
    return <main className="app-shell"><h1>Analyzer integration sandbox</h1><p>The sandbox is available only in development. Production Analyzer remains disabled.</p><a href="/clean/analyzer-practice">Open independent local practice</a><button className="secondary-button" onClick={props.onReturn}>Return to cleaning</button></main>;
  }
  return <AnalyzerPreview {...props} apiClient={getSandboxAnalyzerClient()} />;
}
