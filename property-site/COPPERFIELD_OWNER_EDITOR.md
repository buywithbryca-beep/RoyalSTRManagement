# Copperfield Owner Editor

## Purpose

The Copperfield Owner Editor lets approved owners manage the public **Our Favourites** and **Explore** collections without changing code. An owner can add, edit, reorder, hide, publish, or delete a place with a name, category, guest blurb, website link, main photo, and optional second image with a caption. A second image can be a map or alternate view and opens full size separately from the place website.

The editor is available at `/copperfield-owner`. It is `noindex, nofollow, noarchive` and protected by Supabase email sign in plus a database allowlist.

## Required Supabase Setup

1. Apply `supabase/migrations/20261027_copperfield_owner_editor.sql`, `supabase/migrations/20261027_copperfield_explore_editor.sql`, and `supabase/migrations/20261103_copperfield_explore_photos.sql` in that order in the RoyalSTR Supabase SQL Editor or with the Supabase CLI. The last migration adds the optional second image fields to both collections; the existing owner allowlist and Row Level Security policies remain unchanged.
2. In **Authentication → URL Configuration**, add these Redirect URLs:
   - `https://premiumstays.vip/copperfield-owner`
   - Your Railway, Render, Vercel, and local preview owner-editor URLs as applicable.
3. Add the email address that should manage Copperfield places to the allowlist. Use the approved owner email in the SQL below:

   ```sql
   insert into public.copperfield_guide_owner_emails (email)
   values ('OWNER_EMAIL@example.com')
   on conflict (email) do nothing;
   ```

   Replace `OWNER_EMAIL@example.com` with the owner’s actual email. Do not commit an owner email into source control.

4. The migration creates a public `copperfield-guide-images` Storage bucket. Uploaded recommendation images are intentionally public because guests must see them. Only allowlisted owners can upload, update, or delete its objects.

## Editor Sign In

The editor uses Supabase passwordless email sign in. Enter an allowlisted owner email and open the sign-in link Supabase sends. Once signed in, the editor verifies the allowlist through Row Level Security before it exposes any management actions.

## Editing Guest Recommendations

1. Visit `/copperfield-owner` and sign in with the approved owner email.
2. Choose **Our Favourites** or **Explore** at the top of the editor.
3. Select **Add a place**, add a name, category, blurb, website and optional photo, then publish when it is ready for guests. Use **Upload second photo** for a map or alternate view and add a caption if needed. Both photo slots have removal controls. For maps, include the date when relevant so guests do not mistake an old event layout for a current schedule.
4. Use the up and down arrows to set the guest-facing order. The eye control hides or publishes an existing card.

Changes appear in the corresponding collection in `/copperfield-guest-guide` after the guide refreshes. The editor can manage recommendations and links. Fixed operational sections such as Check In, Check Out, Parking, Wi Fi and House Rules remain intentionally maintained in the source because they contain stay-critical instructions.

## Data and Safety Model

- Published Favourites and Explore places are readable by public guests so they can appear in the unlisted Copperfield guide.
- Unpublished places remain hidden from guest reads.
- Insert, update, delete, photo upload, photo replacement, and photo deletion are allowed only for authenticated emails in `public.copperfield_guide_owner_emails`.
- The allowlist table has no public browser access. The owner test is encapsulated in a security-definer function with an explicit `public` search path.
- The owner editor has no service-role credential. It uses only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, with Row Level Security enforcing access.

## Guest Guide Fallback

Until a collection migration has been applied, the guest guide continues displaying versioned fallback recommendations in `client/src/lib/copperfieldGuestGuideData.ts`. Once Supabase is configured, published records in `public.copperfield_guide_places` and `public.copperfield_guide_explore_places` replace their matching fallback collections automatically.

## Portability

The migration and editor are part of this repository and can run with any independently owned Supabase project. Railway, Render, and Vercel can host the frontend. If the current workspace or its public image CDN is suspended, any existing `/manus-storage/` images may stop working; new photos uploaded through the owner editor are hosted in the RoyalSTR Supabase Storage bucket and remain available while that Supabase project remains active.
