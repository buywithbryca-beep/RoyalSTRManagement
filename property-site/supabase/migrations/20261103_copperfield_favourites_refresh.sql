-- Replace only the four owner-requested Copperfield recommendation cards.
-- These intentionally public photos are stored in the owner-owned Supabase bucket.
begin;

update public.copperfield_guide_places
set image_url = 'https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/golf-fanatics-20261103.jpg'
where name = 'Golf Fanatics';

update public.copperfield_guide_places
set image_url = 'https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/mega-courts-20261103.jpg'
where name = 'Mega Courts';

update public.copperfield_guide_places
set image_url = 'https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/speeders-chinook-20261103.jpeg'
where name = 'Speeders Calgary Chinook';

update public.copperfield_guide_places
set name = 'Splitsville Bowl Calgary Highfield',
    website = 'https://www.splitsvillebowl.ca/calgary-highfield',
    blurb = 'The Calgary Highfield location for bowling, food, and casual group time.',
    image_url = 'https://xmyipuurzelvuzymimlq.supabase.co/storage/v1/object/public/copperfield-guide-images/splitsville-highfield-20261103.webp'
where name in ('Splitsville Bowl Calgary Legacy', 'Splitsville Bowl Calgary Highfield');

commit;

select name, image_url, website from public.copperfield_guide_places
where name in ('Golf Fanatics', 'Mega Courts', 'Speeders Calgary Chinook', 'Splitsville Bowl Calgary Highfield');
