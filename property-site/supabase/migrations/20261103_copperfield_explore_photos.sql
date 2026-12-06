-- Optional second photos/maps, editable in the existing authenticated owner editor.
-- Existing row-level security policies and owner allowlist are unchanged.
begin;
alter table public.copperfield_guide_places
  add column if not exists secondary_image_url text not null default '' check (char_length(secondary_image_url) <= 1000),
  add column if not exists secondary_image_caption text not null default '' check (char_length(secondary_image_caption) <= 300);
alter table public.copperfield_guide_explore_places
  add column if not exists secondary_image_url text not null default '' check (char_length(secondary_image_url) <= 1000),
  add column if not exists secondary_image_caption text not null default '' check (char_length(secondary_image_caption) <= 300);

update public.copperfield_guide_explore_places
set image_url = 'https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/fish-creek-park-20261103.jpg',
    secondary_image_url = 'https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/fish-creek-event-map-20261103.webp',
    secondary_image_caption = 'Fish Creek event map from June 7, 2025. Supplied for orientation, not a current event schedule.'
where name = 'Fish Creek Park';

update public.copperfield_guide_explore_places
set image_url = 'https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/seton-ymca-20261103.webp'
where name = 'Seton YMCA';
commit;

select name, image_url, secondary_image_url, secondary_image_caption
from public.copperfield_guide_explore_places where name in ('Fish Creek Park', 'Seton YMCA');
