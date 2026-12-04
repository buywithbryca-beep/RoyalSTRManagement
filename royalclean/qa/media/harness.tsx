import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PracticePhotos } from '../../src/components/PracticePhotos';
import { InstallHelp } from '../../src/components/InstallHelp';
import * as media from '../../src/services/practiceMedia';
import * as pwa from '../../src/pwa';
import type { MediaScope } from '../../src/services/practiceMedia';
const testing = window as unknown as Record<string, any>;
testing.media = media;
testing.pwa = pwa;
testing.__manager = false;
testing.__locked = false;
media.setPracticeMediaAccessGuard({ isJobLocked: () => testing.__locked, isPracticeManager: () => testing.__manager });
function Harness() {
  const [context, setContext] = useState({ scope: 'room' as MediaScope, keyName: 'bedroom', editable: true });
  testing.changeContext = setContext;
  return <><InstallHelp /><PracticePhotos jobId="practice-willow" {...context} onChange={(status) => { testing.lastStatus = status; }} /></>;
}
createRoot(document.getElementById('root')!).render(<Harness />);
