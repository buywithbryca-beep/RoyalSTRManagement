(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dialogs = [...document.querySelectorAll('dialog')];
  const origins = new WeakMap();
  function openDialog(dialog, trigger) {
    if (!dialog || dialog.open) return;
    origins.set(dialog, trigger || document.activeElement);
    dialog.showModal(); document.body.classList.add('modal-open');
    dialog.querySelector('[data-close]')?.focus({preventScroll:true});
  }
  document.querySelectorAll('[data-open]').forEach(button => button.addEventListener('click', () => openDialog(document.getElementById(button.dataset.open), button)));
  dialogs.forEach(dialog => {
    dialog.querySelector('[data-close]')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      if (!dialogs.some(item => item.open)) {
        document.body.classList.remove('modal-open');
        origins.get(dialog)?.focus({preventScroll:true});
      }
      if (dialog.id === 'enquiry-dialog' && location.hash === '#enquire') history.replaceState(null, '', location.pathname + location.search);
    });
    dialog.addEventListener('click', event => { const r = dialog.getBoundingClientRect(); if (event.target === dialog && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) dialog.close(); });
  });
  function openEnquiryHash() {
    if (location.hash !== '#enquire') return;
    document.getElementById('navigation-dialog')?.close();
    openDialog(document.getElementById('enquiry-dialog'), document.querySelector('.enquire'));
  }
  window.addEventListener('hashchange', openEnquiryHash);
  openEnquiryHash();
  document.querySelectorAll('.menu-list a').forEach(a => a.addEventListener('click', () => document.getElementById('navigation-dialog').close()));

  const growthRange = document.getElementById('si-growth');
  if (growthRange) {
    const money = value => value.toLocaleString('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:0});
    function updateGrowth(value) {
      const growth = Number(value);
      if (!Number.isFinite(growth) || growth < 0 || growth > 7) return;
      growthRange.value = String(growth);
      document.querySelector('output[for="si-growth"]').textContent = growth + '%';
      const annual = Array.from({length:5},(_,index)=>45606*(1+growth/100)**index);
      document.querySelectorAll('.si-year strong').forEach((strong,index)=>strong.textContent=money(annual[index]));
      const totals = document.querySelectorAll('.si-growth-summary strong');
      totals[0].textContent = money(annual.reduce((sum,value)=>sum+value,0));
      totals[1].textContent = (((1+growth/100)**4-1)*100).toFixed(2)+'%';
      document.querySelectorAll('[data-growth]').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.growth)===growth)));
    }
    growthRange.addEventListener('input',()=>updateGrowth(growthRange.value));
    document.querySelectorAll('[data-growth]').forEach(button=>button.addEventListener('click',()=>updateGrowth(button.dataset.growth)));
    updateGrowth(growthRange.value || 5);
  }
  document.querySelectorAll('button[data-download]').forEach(button => button.addEventListener('click', async () => {
    if (button.disabled) return;
    const original = button.innerHTML;
    const card = button.closest('.si-report,.portfolio-card');
    const status = card?.querySelector('.si-download-status,.download-state');
    button.disabled = true; button.textContent = 'Downloading…';
    if (status) {status.textContent='Preparing original PDF…';status.dataset.state='pending';}
    try {
      const response = await fetch(button.dataset.download);
      if (!response.ok) throw new Error('Document unavailable');
      const blob = await response.blob();
      if (!blob.size || await blob.slice(0,5).text() !== '%PDF-') throw new Error('Invalid PDF response');
      const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
      anchor.href=url;anchor.download=button.dataset.filename;document.body.appendChild(anchor);anchor.click();anchor.remove();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
      if (status) {status.textContent='Download started.';status.dataset.state='success';}
    } catch {
      if (status) {status.textContent='Download could not complete. Open the PDF and use your browser’s save option.';status.dataset.state='error';}
    } finally {button.disabled=false;button.innerHTML=original;}
  }));
  const video = document.querySelector('[data-opportunity-video]');
  if (video) {
    video.muted=true;video.playsInline=true;
    function motion() {video.autoplay=!reduced.matches;video.loop=!reduced.matches;if(reduced.matches)video.pause();}
    motion();reduced.addEventListener('change',motion);
    video.addEventListener('error',()=>{
      const fallback=document.createElement('div');fallback.className='si-video-fallback';fallback.setAttribute('role','status');
      const poster=document.createElement('img');poster.src=video.poster;poster.alt='Poster from the supplied Seton concept video';
      const p=document.createElement('p');p.append('The video could not load. ');
      const a=document.createElement('a');a.href=video.getAttribute('src');a.textContent='Open the supplied video';a.target='_blank';a.rel='noopener noreferrer';p.append(a);
      fallback.append(poster,p);video.replaceWith(fallback);
    },{once:true});
  }
})();
