      const publicConfig = @@PUBLIC_CONFIG@@;
      const form = document.getElementById('lead-form');
      const status = document.getElementById('form-status');
      const submit = form.querySelector('button[type="submit"]');
      const submitLabel = document.getElementById('submit-label');
      let pendingSubmission = null;
      function uuid() {
        if (crypto.randomUUID) return crypto.randomUUID();
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
        const text = [...bytes].map(value => value.toString(16).padStart(2,'0')).join('');
        return `${text.slice(0,8)}-${text.slice(8,12)}-${text.slice(12,16)}-${text.slice(16,20)}-${text.slice(20)}`;
      }
      function feedback(message, state) {
        status.textContent = message; status.dataset.state = state;
        status.focus({preventScroll:true});
        status.scrollIntoView({block:'nearest', behavior:reduced.matches ? 'instant' : 'smooth'});
      }
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (submit.disabled || !form.reportValidity()) return;
        const fields = new FormData(form);
        const payload = {name:String(fields.get('name')||'').trim(),email:String(fields.get('email')||'').trim().toLowerCase(),phone:String(fields.get('phone')||'').trim(),city:String(fields.get('city')||'').trim(),stage:String(fields.get('stage')||''),message:String(fields.get('message')||'').trim(),consent:fields.get('consent')==='on',website:String(fields.get('website')||'')};
        if (!payload.name || !payload.city) { feedback('Please enter your name and property city or area.','error'); return; }
        const fingerprint = JSON.stringify(payload);
        // Retry the same request ID after an uncertain network result; no duplicate lead.
        if (!pendingSubmission || pendingSubmission.fingerprint !== fingerprint) pendingSubmission = {fingerprint,requestId:uuid()};
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 20000);
        submit.disabled = true; form.setAttribute('aria-busy','true');
        submitLabel.textContent = 'Sending your details…';
        status.textContent = 'Sending securely…'; status.dataset.state = 'pending';
        try {
          const response = await fetch(publicConfig.supabaseUrl+'/functions/v1/'+publicConfig.functionName, {method:'POST',headers:{'Content-Type':'application/json','apikey':publicConfig.supabasePublishableKey},body:JSON.stringify({...payload,requestId:pendingSubmission.requestId}),signal:controller.signal,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
          const result = await response.json().catch(() => null);
          if (response.ok && result?.ok === true) {
            form.reset(); pendingSubmission = null;
            feedback('Thank you. Your property enquiry has been received by Royal STR. We look forward to connecting with you.','success');
          } else if (response.status === 429) {
            feedback('Too many enquiries right now. Please try again later or contact the team directly. Your details are still here.','error');
          } else if (response.status === 422 || response.status === 400) {
            feedback('Please check your details and consent, then try again. Your enquiry has not been accepted.','error');
          } else {
            feedback('We could not confirm receipt. Please try again or contact the team directly. Your details are still here.','error');
          }
        } catch {
          feedback('We could not confirm receipt. Please check your connection and try again. Your details are still here.','error');
        } finally {
          clearTimeout(timeout); submit.disabled = false; form.removeAttribute('aria-busy');
          submitLabel.textContent = 'Send my property details';
        }
      });
