# Currie Guest Guide Administration

The plain `https://premiumstays.vip/currie-guest-guide` route remains behind the existing sign-in screen. The one-tap Hospitable link adds an opaque server-validated token as a `#guest=` fragment. Guests can tap the link without copying or typing a PIN. The fragment remains in the address bar so it continues working on mobile and in private browsing. The guide remains noindex, nofollow, and noarchive.

## Guest Message Template

Use the following copy in your Hospitable message template. Replace `CURRENTGUESTTOKEN` when you rotate the opaque server-side token. The fragment after `#guest=` is not sent to the website server as part of the page request. Guests who open the link go directly through private validation without copying or typing an access code.

> Welcome to Currie. Your private guest guide is ready here: https://premiumstays.vip/currie-guest-guide#guest=CURRENTGUESTTOKEN. It includes Check In, Wi Fi, parking, garbage, Check Out, and the Full Welcome Guide. Please keep this link within your reservation group.

## Rotate the Manual PIN

Open the **SQL Editor** in the RoyalSTR Supabase project and run the query below. Replace `NEW CODE` with a unique access code before running it. This changes only the manual PIN used on the plain guide route.

```sql
update guest_private.guest_access_codes
set
  code_hash = crypt('NEW CODE', gen_salt('bf')),
  is_active = true,
  rotated_at = now()
where property_slug = 'currie-guest-guide';
```

Use a 20 character or longer code containing letters and numbers. Never put the Wi Fi password, lockbox code, fob details, or the current guest-guide access code in a public page, public image, GitHub commit, or social-media post.

## Rotate the One Tap Guest Link

Create a new opaque token with at least 32 random bytes, retain it only in a secure password manager, and run the following query in the **SQL Editor** after replacing `NEW OPAQUE TOKEN`. Then replace `CURRENTGUESTTOKEN` in the Hospitable message template with the new token. The old link stops working immediately after this update.

```sql
update guest_private.guest_link_tokens
set
  token_hash = crypt('NEW OPAQUE TOKEN', gen_salt('bf')),
  is_active = true,
  rotated_at = now()
where property_slug = 'currie-guest-guide';
```

Do not retain the opaque token in source code, project files, GitHub, public notes, or guest-facing images. It is a private access key, not a booking confirmation identifier.

## What Is Secure and Portable

The website contains only the public Supabase project key that is required to contact the validation function. The current guest access code is stored in Supabase only as a bcrypt hash. Wi Fi credentials, guide content, building access instructions, and parking details are kept in private database tables without public table permissions. The site can be deployed to Vercel, Railway, Render, or Netlify because the access check occurs through the independently owned Supabase project.

The guide depends on the Supabase project remaining active. If the website is moved away from this workspace, the page will continue working when its static files are deployed to another host. If the Supabase project is paused, deleted, or its API key is revoked, the private guide will not unlock until its connection is restored.
