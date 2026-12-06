-- Copperfield owner editor: favourites and public image uploads.
-- Apply this migration in the RoyalSTR Supabase project after confirming the owner email
-- that will be added to public.copperfield_guide_owner_emails.

begin;

create extension if not exists pgcrypto;

create table if not exists public.copperfield_guide_owner_emails (
  email text primary key check (email = lower(email)),
  created_at timestamptz not null default now()
);

alter table public.copperfield_guide_owner_emails enable row level security;
revoke all on table public.copperfield_guide_owner_emails from public, anon, authenticated;

create or replace function public.is_copperfield_guide_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.copperfield_guide_owner_emails
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_copperfield_guide_owner() from public;
grant execute on function public.is_copperfield_guide_owner() to authenticated;

create table if not exists public.copperfield_guide_places (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  category text not null default '' check (char_length(category) <= 80),
  blurb text not null default '' check (char_length(blurb) <= 600),
  website text not null default '' check (char_length(website) <= 500),
  image_url text not null default '' check (char_length(image_url) <= 1000),
  display_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists copperfield_guide_places_public_order_idx
  on public.copperfield_guide_places (is_published, display_order, created_at);

alter table public.copperfield_guide_places enable row level security;
revoke all on table public.copperfield_guide_places from public, anon, authenticated;
grant select on table public.copperfield_guide_places to anon, authenticated;
grant insert, update, delete on table public.copperfield_guide_places to authenticated;

drop policy if exists "Copperfield guests read published places" on public.copperfield_guide_places;
create policy "Copperfield guests read published places"
  on public.copperfield_guide_places
  for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "Copperfield owners manage guide places" on public.copperfield_guide_places;
create policy "Copperfield owners manage guide places"
  on public.copperfield_guide_places
  for all
  to authenticated
  using (public.is_copperfield_guide_owner())
  with check (public.is_copperfield_guide_owner());

create or replace function public.set_copperfield_guide_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_copperfield_guide_places_updated_at on public.copperfield_guide_places;
create trigger set_copperfield_guide_places_updated_at
  before update on public.copperfield_guide_places
  for each row execute procedure public.set_copperfield_guide_updated_at();

insert into public.copperfield_guide_places
  (name, category, blurb, website, image_url, display_order, is_published)
select * from (
  values
    ('LaunchPad Golf', 'Food, drinks and driving range', 'An entertaining driving range in Heritage Pointe with food, drinks, and a lively group friendly atmosphere.', 'https://www.launchpadgolf.com/', '/manus-storage/copperfield-favourite-launchpad_9d18d8ca.jpeg', 1, true),
    ('Chairman''s Steakhouse', 'A polished dinner out', 'A special occasion steakhouse choice when you are looking for a memorable evening nearby.', '', '/manus-storage/copperfield-favourite-chairmans_33931885.jpeg', 2, true),
    ('Mega Courts', 'Indoor pickleball', 'A dedicated indoor pickleball option for active groups and an easy way to fit in a game.', 'https://www.megacourts.ca/', '/manus-storage/copperfield-favourite-chairmans-dining_a99abd9a.jpeg', 3, true),
    ('Golf Fanatics', 'Heated driving range', 'Heated upper and lower deck stalls with snacks for a relaxed golf outing.', 'https://golffanatics.ca/', '/manus-storage/copperfield-favourite-launchpad_9d18d8ca.jpeg', 4, true),
    ('Speeders Calgary Chinook', 'Eat, play and race', 'An indoor karting option for groups looking for something different.', 'https://speeders.ca/', '/manus-storage/copperfield-favourite-chairmans-dining_a99abd9a.jpeg', 5, true),
    ('Splitsville Bowl Calgary Legacy', 'Bowling and games', 'A Legacy location for bowling, food, and casual group time.', 'https://www.splitsvillebowl.ca/calgary-legacy', '/manus-storage/copperfield-favourite-chairmans_33931885.jpeg', 6, true)
) as seed(name, category, blurb, website, image_url, display_order, is_published)
where not exists (select 1 from public.copperfield_guide_places);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'copperfield-guide-images',
  'copperfield-guide-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Copperfield public guide image reads" on storage.objects;
create policy "Copperfield public guide image reads"
  on storage.objects
  for select
  to public
  using (bucket_id = 'copperfield-guide-images');

drop policy if exists "Copperfield owners upload guide images" on storage.objects;
create policy "Copperfield owners upload guide images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'copperfield-guide-images'
    and public.is_copperfield_guide_owner()
  );

drop policy if exists "Copperfield owners update guide images" on storage.objects;
create policy "Copperfield owners update guide images"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'copperfield-guide-images'
    and public.is_copperfield_guide_owner()
  )
  with check (
    bucket_id = 'copperfield-guide-images'
    and public.is_copperfield_guide_owner()
  );

drop policy if exists "Copperfield owners delete guide images" on storage.objects;
create policy "Copperfield owners delete guide images"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'copperfield-guide-images'
    and public.is_copperfield_guide_owner()
  );

commit;
