# Currie Guest Guide Supabase Setup

This folder contains the complete **non-secret** backend source for the private Currie guest guide. It uses an independently owned Supabase project for private guide data, guest-code validation, and short-lived signed links to guest-only visuals.

## Deployment Order

| Step | Action | Sensitive data handled |
|---|---|---|
| 1 | Install the Supabase CLI and run `supabase login`. | Browser authorization only. |
| 2 | Link your project with `supabase link --project-ref YOUR_PROJECT_REF`. | Project association only. |
| 3 | Run the SQL in `migrations/20260902_currie_guest_guide.sql` from the SQL Editor. | No guest secrets are included. |
| 4 | Create a **private** Storage bucket named `currie-guest-guide-private`. | None. |
| 5 | Upload the guest-guide visuals into that bucket. | Private visual files. |
| 6 | Run `supabase functions deploy currie-guide-access`. | Function source only. |
| 7 | Add the current access-code hash and private guide JSON directly in Supabase. | Wi Fi, building access, and guest code stay out of Git. |

## Required Function Configuration

Supabase automatically supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to deployed Edge Functions. Do not copy the service-role key into the website, a GitHub repository, or a client-side environment variable. The public website invokes the function using the Supabase project’s publishable key; that key may be visible in a browser by design but cannot read the private tables or Storage bucket by itself.

## Private Data Model

The `guest_private.guest_access_codes` table stores only the bcrypt hash of the rotating guest code. The `guest_private.guest_guides` table stores the private guide JSON, including Wi Fi and building-access information. The Edge Function uses the service-role key to validate the submitted code, then supplies guide data and 15-minute signed image URLs only after authorization succeeds.

## Rotating a Guest Code

Run the following query in Supabase SQL Editor. Replace `NEW CODE` before execution.

```sql
update guest_private.guest_access_codes
set code_hash = crypt('NEW CODE', gen_salt('bf')),
    is_active = true,
    rotated_at = now()
where property_slug = 'currie-guest-guide';
```

The public Currie listing link does not change when the guest code changes. Update only the `#access=` fragment in the Hospitable template.

## Portability

The website remains a static React build and can deploy to **Vercel**, **Railway**, **Render**, or **Netlify**. Its guest-guide backend runs in the separately owned Supabase project, not in the builder workspace. If the workspace is suspended, deploy the repository elsewhere and retain the same Supabase project. The private guide will continue to work; it stops only if the Supabase project, its Edge Function, its private bucket, or its project keys are disabled or removed.
