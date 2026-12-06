# Environment Variables Reference

The December 6, 2026 Seton/company email release is documented in **DEPLOYMENT.md**, with the complete safe template at GitHub `property-site/.env.example`. It adds server-only `ROYALSTR_RESEND_API_KEY`, `ROYALSTR_CONTACT_HASH_SECRET` and `ROYALSTR_CONTACT_ALLOWED_ORIGINS`; preserves company `ROYAL_STR_PUBLIC_KEY` / `ROYAL_STR_HASH_SECRET`; and documents optional fixed sender/recipient overrides plus Supabase platform-provided keys. No new frontend variable is needed: Seton reuses the existing two public `VITE_SUPABASE_*` values. Never put email/service-role/HMAC secrets in browser variables. Automated SMS is not enabled.

The remaining reference describes the earlier listing-app baseline, including Arbour Lake, public Calgary Currie, the unlisted public Copperfield guide and owner editor, and the protected Currie guest guide. Its mailto-only contact wording does not describe the new Seton form. Existing Manus media remains externally dependent; the older “all photos” statement below is not a claim of media-independent hosting.

> **Architecture:** The Arbour Lake stay page is a static React page. Its Request a Stay form opens `mailto:` and stores no submission data. The Copperfield guide is an unlisted public React page; its owner editor uses Supabase Auth, database records, and public Storage. The Currie guide uses Supabase for protected guest access.

---

## Browser Build Variables (Vite `VITE_` prefix)

| Variable                        | Required                                                         | Description                                                                                                      | Default / Example                                           |
| ------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `VITE_APP_ID`                   | No                                                               | App identifier string                                                                                            | `555w7th-listing`                                           |
| `VITE_ANALYTICS_ENDPOINT`       | No                                                               | Umami analytics base URL                                                                                         | `https://your-umami.com`                                    |
| `VITE_ANALYTICS_WEBSITE_ID`     | No                                                               | Umami website ID                                                                                                 | _(UUID)_                                                    |
| `VITE_FRONTEND_FORGE_API_KEY`   | No                                                               | Browser map proxy credential used only if the currently unused `Map` component is enabled                        | _Leave empty unless the map feature is approved_            |
| `VITE_FRONTEND_FORGE_API_URL`   | No                                                               | Browser map proxy base URL used only if the currently unused `Map` component is enabled                          | _Leave empty unless the map feature is approved_            |
| `VITE_OAUTH_PORTAL_URL`         | No                                                               | Legacy OAuth portal value used by `client/src/const.ts`                                                          | _Leave empty because public listing pages do not use OAuth_ |
| `VITE_SUPABASE_URL`             | Yes for Currie protected access and the Copperfield owner editor | Public Supabase project URL used by the Currie Edge Function client and Copperfield Auth/database/Storage client | `https://your-project.supabase.co`                          |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes for Currie protected access and the Copperfield owner editor | Public Supabase publishable key used by browser code. Row Level Security protects the Copperfield owner editor.  | `sb_publishable_...`                                        |

## Production Server and Local Development Variables

| Variable                 | Required                         | Description                                                                   |
| ------------------------ | -------------------------------- | ----------------------------------------------------------------------------- | --------------------------------- |
| `PORT`                   | No                               | Port for the Express production server                                        | `3000`                            |
| `NODE_ENV`               | No                               | Node runtime mode. `production` makes the Express server serve `dist/public`. | `production`                      |
| `BUILT_IN_FORGE_API_KEY` | No, local Manus development only | Server credential for the Manus asset proxy in the Vite dev server            | _Do not set on independent hosts_ |
| `BUILT_IN_FORGE_API_URL` | No, local Manus development only | Server URL for the Manus asset proxy in the Vite dev server                   | _Do not set on independent hosts_ |

## Supabase Variables for the Currie Guest Guide

The Currie guest guide uses an independently owned Supabase project. The public project URL and publishable key are visible in the static client by design so it can invoke the protected Edge Function. They do not grant direct access to private tables or private Storage files.

| Variable                    | Required                  | Description                                                                           |
| --------------------------- | ------------------------- | ------------------------------------------------------------------------------------- |
| `SUPABASE_URL`              | Yes for the Edge Function | Automatically supplied by Supabase to deployed Edge Functions                         |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes for the Edge Function | Automatically supplied by Supabase; server-side only and never copied into the client |

---

## Portability Notes

### What works without any environment variables

- Full listing page with all photos
- Arbour Lake property page and Request a Stay email form
- Copperfield unlisted guest guide, including Check In, Wi Fi, parking, rules, Check Out, shopping, and fallback favourites
- Property details, gallery, lightbox
- Booking request form (opens `mailto:`)
- Contact form (opens `mailto:`)
- Mortgage calculator
- Unlocked owner report page (iframe embed)
- All animations and UI

### What requires environment variables

- Analytics tracking (`VITE_ANALYTICS_ENDPOINT` + `VITE_ANALYTICS_WEBSITE_ID`)
- Private Currie guest-guide access (`VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY` in the client, plus Supabase-managed function variables)
- Copperfield owner sign in, recommendation records, and uploaded recommendation images (`VITE_SUPABASE_URL` + `VITE_SUPABASE_PUBLISHABLE_KEY`, the owner-editor migration, an allowlisted owner email, and configured Supabase Auth redirect URLs)

### What STOPS WORKING if the Manus workspace is suspended

| Feature                       | Impact                                                                                                               | Fix                                                                                                                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/manus-storage/` image proxy | All public photos, including the Arbour Lake hero and gallery, become broken                                         | Re-upload to your own CDN or Supabase Storage and update URLs in `client/src/lib/listingData.ts`, `client/src/lib/calgaryData.ts`, and `client/src/pages/ArbourLake.tsx` |
| Manus analytics               | No visitor tracking                                                                                                  | Switch to self-hosted Umami or Plausible                                                                                                                                 |
| Manus OAuth                   | Login broken (not currently used)                                                                                    | Switch to Supabase Auth                                                                                                                                                  |
| Private Currie guide          | Guide cannot validate access or return private visuals                                                               | Keep the independently owned Supabase project, bucket, and Edge Function active                                                                                          |
| Copperfield public guide      | The guide itself still works after deployment, but its public images may fail while they remain on `/manus-storage/` | Re-host those images on Supabase Storage or another independently owned CDN                                                                                              |
| Copperfield owner editor      | The editor cannot sign in, load live recommendations, or upload new recommendation photos                            | Keep the independent RoyalSTR Supabase Auth, database, Storage bucket, and configured Redirect URLs active                                                               |

### Making images fully portable

1. Re-upload all images to Cloudflare R2, AWS S3, or Supabase Storage
2. Update all URLs in `client/src/lib/listingData.ts`, `client/src/lib/calgaryData.ts`, and `client/src/pages/ArbourLake.tsx`
3. Remove the `/manus-storage/` proxy block from `vite.config.ts`
4. The site will then be 100% independent of Manus infrastructure
