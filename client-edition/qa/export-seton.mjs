import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try {
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:3000/seton-investment-overview', {waitUntil:'domcontentloaded'});
  await page.locator('.si-comp-grid').waitFor();
  const source = await page.evaluate(() => ({
    investor: document.querySelector('.seton-investor').outerHTML,
    services: document.querySelector('.sv-section').outerHTML,
    media: [...new Set([...document.querySelector('.seton-investor').querySelectorAll('[src],[href],[poster]')].flatMap(el=>['src','href','poster'].map(a=>el.getAttribute(a)).filter(v=>v?.startsWith('/manus-storage/'))))]
  }));
  await writeFile(join(root,'source/investor.snapshot.html'),source.investor+'\n');
  await writeFile(join(root,'source/services.snapshot.html'),source.services+'\n');
  await writeFile(join(root,'source/media-urls.json'),JSON.stringify(source.media,null,2)+'\n');
  console.log('Exported approved read-only markup and',source.media.length,'existing media references.');
} finally {await browser.close();}
