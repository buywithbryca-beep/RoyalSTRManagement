-- Copperfield Explore editor extension.
-- Apply after 20261027_copperfield_owner_editor.sql.
-- Reuses the existing owner allowlist and public image bucket.

begin;

create table if not exists public.copperfield_guide_explore_places (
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

create index if not exists copperfield_guide_explore_places_public_order_idx
  on public.copperfield_guide_explore_places (is_published, display_order, created_at);

alter table public.copperfield_guide_explore_places enable row level security;
revoke all on table public.copperfield_guide_explore_places from public, anon, authenticated;
grant select on table public.copperfield_guide_explore_places to anon, authenticated;
grant insert, update, delete on table public.copperfield_guide_explore_places to authenticated;

drop policy if exists "Copperfield guests read published Explore places" on public.copperfield_guide_explore_places;
create policy "Copperfield guests read published Explore places"
  on public.copperfield_guide_explore_places
  for select
  to anon, authenticated
  using (is_published = true);

drop policy if exists "Copperfield owners manage Explore places" on public.copperfield_guide_explore_places;
create policy "Copperfield owners manage Explore places"
  on public.copperfield_guide_explore_places
  for all
  to authenticated
  using (public.is_copperfield_guide_owner())
  with check (public.is_copperfield_guide_owner());

drop trigger if exists set_copperfield_guide_explore_places_updated_at on public.copperfield_guide_explore_places;
create trigger set_copperfield_guide_explore_places_updated_at
  before update on public.copperfield_guide_explore_places
  for each row execute procedure public.set_copperfield_guide_updated_at();

insert into public.copperfield_guide_explore_places
  (name, category, blurb, website, image_url, display_order, is_published)
select * from (
  values
    ('Fish Creek Park', 'Walk, bike, and reset', 'A favourite Calgary green space for riverside paths, easy walks, and a relaxed afternoon outdoors.', 'https://www.alberta.ca/fish-creek-provincial-park', '/manus-storage/copperfield-favourite-launchpad_9d18d8ca.jpeg', 1, true),
    ('Seton YMCA', 'Fitness and family time', 'A full facility option nearby when the day calls for a swim, workout, or indoor activity.', 'https://www.ymcacalgary.org/locations/seton', '/manus-storage/copperfield-favourite-chairmans-dining_a99abd9a.jpeg', 2, true)
) as seed(name, category, blurb, website, image_url, display_order, is_published)
where not exists (select 1 from public.copperfield_guide_explore_places);

commit;
