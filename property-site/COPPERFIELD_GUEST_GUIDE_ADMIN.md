# Copperfield Guest Guide Administration

## Publication Model

Copperfield is an **unlisted public guide**. The guide opens immediately at `/copperfield-guest-guide`; guests do not need a PIN, a one tap token, or a Supabase account.

The route sends `noindex, nofollow, noarchive` directives so search engines should not index it. Those directives are **not access control**. Anyone who receives, guesses, or discovers the route can view everything included in the guide. This is the selected product decision for Copperfield.

## Update Recommendations Without Code

Use the authenticated **Copperfield Owner Editor** at `/copperfield-owner` to manage **Our Favourites**. It supports a place name, category, guest blurb, website link, image upload, guest visibility, and display order.

The public guide loads published editor records from Supabase. If the editor backend is unavailable or has not been configured, it falls back safely to the versioned recommendations in:

```text
client/src/lib/copperfieldGuestGuideData.ts
```

For the first-time Supabase setup and the allowlisted owner email, follow [Copperfield Owner Editor](COPPERFIELD_OWNER_EDITOR.md).

## What Still Uses Source Content

The arrival instructions, Wi Fi, parking wording, house rules, shopping destinations, check out checklist, support wording, and image URLs remain in:

```text
client/src/lib/copperfieldGuestGuideData.ts
```

Edit those through the GitHub source workflow. The Copperfield owner editor manages only guest recommendations and their own uploaded photos.

## Supabase Model

Copperfield’s owner editor uses Supabase Auth, database records, and public Storage. It has no service-role key in the browser. Row Level Security restricts all editorial changes and uploads to explicitly allowlisted owner emails. The Currie guide remains a separate protected Supabase implementation; do not alter Currie authentication or private Storage settings when updating Copperfield.

## Deployment and Portability

Copperfield can deploy on Railway, Render, or Vercel as part of the website source. The owner editor needs the browser-safe `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` project configuration, the database migration, an allowed owner email, and authorized owner-editor redirect URLs.

If the current Manus workspace or builder account is suspended, the deployed app code continues on an independently hosted Railway, Render, or Vercel project. Existing `/manus-storage/` imagery may stop loading until it is copied to an independently owned CDN or Supabase Storage and the source URLs are updated. Photos uploaded from the owner editor are stored in RoyalSTR Supabase Storage and remain available as long as that project is active.
