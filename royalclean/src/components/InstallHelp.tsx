import { useEffect, useState } from 'react';
import { DeviceMobileIcon, DownloadSimpleIcon } from '@phosphor-icons/react';
import { isStandalone } from '../pwa';
const DISMISSED_KEY = 'royalclean.install-help.dismissed.v1';

export function InstallHelp() {
  const [visible, setVisible] = useState(false);
  const [storageNotice, setStorageNotice] = useState('');
  useEffect(() => {
    if (isStandalone()) return;
    try { setVisible(localStorage.getItem(DISMISSED_KEY) !== 'yes'); }
    catch { setVisible(true); }
    const media = window.matchMedia('(display-mode: standalone)');
    const detect = () => { if (isStandalone()) setVisible(false); };
    media.addEventListener('change', detect);
    return () => media.removeEventListener('change', detect);
  }, []);
  const dismiss = () => {
    try { localStorage.setItem(DISMISSED_KEY, 'yes'); setVisible(false); }
    catch { setStorageNotice('This browser could not remember your choice. The help may return next time.'); setVisible(false); }
  };
  if (!visible) return storageNotice ? <p className="install-storage-notice" role="status">{storageNotice}</p> : null;
  return <aside className="install-help" aria-labelledby="install-help-title">
    <div className="install-heading"><span className="tile-icon"><DeviceMobileIcon size={27} weight="duotone" /></span><div><p className="eyebrow">KEEP TENOUTTATEN CLEAN HANDY</p><h2 id="install-help-title">Add to your home screen</h2></div></div>
    <p>Open the cleaner app at <strong>/clean/</strong> in your phone browser. Installation does not upload photos or enable production work.</p>
    <div className="install-instructions"><h3>iPhone or iPad · Safari</h3><p>Tap Share (the square with an upward arrow), then <strong>Add to Home Screen</strong>. If needed, scroll down the Share menu. Tap <strong>Add</strong> to confirm.</p><h3>Android · Chrome</h3><p>Open the three-dot menu, choose <strong>Install app</strong> or <strong>Add to Home screen</strong>, then confirm. Wording varies by browser.</p></div>
    <p className="install-offline-note">After the app shell is cached online, the cleaner app can reopen offline. Production sign-in, job sync, upload and server verification still need a connection and are not enabled in this local practice app.</p>
    <button className="secondary-button" onClick={dismiss}><DownloadSimpleIcon size={19} />Got it · hide these instructions</button>
  </aside>;
}
