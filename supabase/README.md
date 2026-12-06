# Royal STR private property enquiries

This backend runs in the existing owner-controlled **RoyalSTR** Supabase project, reference `xmyipuurzelvuzymimlq`. It is separate from the Currie/Copperfield guest-guide tables, access functions, storage and policies. The original intake uses `royal_str_private.leads`, `public.royal_str_submit_lead` and `royal-str-lead`. The December 6, 2026 email release adds a private `lead_email_notifications` audit and shared Resend sender; company HTML/design and existing storage validation remain unchanged. Complete current setup, safe environment template and retry operations are documented in `../property-site/DEPLOYMENT.md` and `../property-site/.env.example`.

## Where to see enquiries

Open the Supabase dashboard for this project, then **Table Editor**. Choose schema **royal_str_private**, then **leads**. Supabase project administrators can read it there. Website visitors and ordinary authenticated guest/editor users have no table privileges or read policy. There is no public inbox or exposed lead-read endpoint.

If the Table Editor does not list the private schema, use the SQL Editor:

```sql
select created_at, name, email, phone, city, stage, message, status
from royal_str_private.leads
order by created_at desc;
```

The `status` field accepts `new`, `contacted`, `closed` or `spam`. The current function saves enquiries and sends an owner notification to **tenouttaten.ca@gmail.com** from **RoyalSTR <enquiries@mail.royalstr.ca>**, with visitor Reply-To. `ok:true` requires Resend acceptance or an already accepted identical request. Check Resend/inbox separately for actual delivery. It does not send autoresponders or automated SMS, subscribe visitors to marketing or create Supabase Auth accounts.

## Redeploy or migrate

Install the Supabase CLI using its official instructions and sign in to your own account. In this pack's root, run:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
```

For a **fresh project**, run `migrations/20261202_royal_str_leads.sql` in Supabase SQL Editor, or apply it through your established migration workflow. Do not run the create-table migration again against the current project, where the objects already exist. Do not run broad migrations from another project or change existing guest-guide grants.

Apply `migrations/20261206_royal_str_lead_email.sql` only if missing, after the base. Preserve `ROYAL_STR_PUBLIC_KEY` and `ROYAL_STR_HASH_SECRET`. Configure the approved domain-restricted `ROYALSTR_RESEND_API_KEY` and dedicated `ROYALSTR_CONTACT_HASH_SECRET` only through **Edge Functions > Secrets**, not public config or HTML. The Seton handler additionally uses the exact-origin allowlist `ROYALSTR_CONTACT_ALLOWED_ORIGINS`. See the current guide for all names, migration ordering and bounded identical-ID retry rules. No paid CAPTCHA or SMS provider is introduced.

```bash
supabase functions deploy royal-str-lead --project-ref YOUR_PROJECT_REF --no-verify-jwt
```

The platform automatically supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The latter stays exclusively in the deployed Edge runtime. Do not copy it into HTML, `.env.example`, GitHub or the public config file. The included `config.toml` applies only to the new function; it does not disable validation for existing guest functions.

Update `config.public.json` with the corresponding public project URL and publishable key, then run `python3 build.py` to regenerate the independently hostable HTML. There are no remote JavaScript dependencies or SDK/CDN scripts in the page.

## Intake contract and safeguards

The public endpoint accepts JSON POST with the project's public publishable key in `apikey`. This key is public, not visitor authentication. The gateway's JWT check is off because publishable keys are not user JWTs. The function validates its configured public key before accepting a body.

The streamed request body is capped at 24 KiB. Unknown properties, invalid field types/lengths, invalid stage, missing consent, invalid email and a nonempty honeypot are rejected. A hardened service-only SQL function repeats critical validation and atomically inserts a private lead. It runs with a fixed empty search path and fully qualified object names; its execution is revoked from PUBLIC, anon and authenticated, then granted only to service_role. The private table has RLS enabled with no client policies or grants.

A UUID v4 request ID and keyed canonical-payload fingerprint make identical retries idempotent. A changed payload reusing the same ID receives 409. The HTML retains the same ID after an uncertain network result and clears the form only after the backend confirms `ok: true`. No personal information or request ID is stored in browser storage or a URL.

Transaction locks enforce accepted-submission limits across function instances: up to three new enquiries per normalized email per rolling 24 hours and 60 globally per 15 minutes. Email/payload fingerprints are HMAC-SHA-256 with a private runtime secret. No IP addresses are collected. These are basic spam/volume controls, not protection against distributed flooding or a determined actor exhausting the global limit. No third-party anti-bot or Redis provider was selected. If stronger protection is needed, choose it with the owner first.

CORS is deliberately `Access-Control-Allow-Origin: *`, with no credentials, so the downloadable file and copies hosted on Vercel, Render or Railway can submit. This is a **public intake endpoint**, not an identity boundary. CORS does not protect against non-browser callers. Only generic success/error codes are returned, never stored enquiry rows, email-existence signals or guest data. Payloads are not written to application logs.

## Retention and privacy

Consent is recorded with text/version `2026-12-02-v1` and the server timestamp. Leads and HMAC fingerprints remain until an authorized project administrator removes them; no automatic retention/deletion job is configured. Choose a retention policy before public launch and review the final privacy notice. Deleting a lead also removes its idempotency record, so an old retry could create another submission after deletion. Do not treat the request ID as authority to read or modify a lead.

If the builder account/workspace is suspended, separately hosted HTML and this Supabase backend continue independently. If Supabase is paused, its function/secret is removed, or the database/API is unavailable, page design/navigation still work but new enquiries cannot be confirmed. The form preserves entered details and shows an error rather than pretending success.
