# RoyalClean C1 asset sources

## December 5 supplied Seton Social photos and RoyalClean branding

The user supplied eight property sample images and two RoyalClean logos. Seton Social at 12345 45 St SE, Calgary replaces the Willow sample display name/address. Its kitchen image is the main cover; the exterior, kitchen/fridge/welcome tray, living room, two bedrooms and bathroom are mapped to matching sample reference sections. These are not actual cleaner evidence or approved new checklist/inventory requirements. Supplied virtual staging labels are retained in the exterior, living room and primary bedroom images and captions.

Byte-exact originals and SHA256 provenance are retained in `assets/source/seton-social/` and `assets/source/royalclean-brand/`. Full-frame WebP copies are bundled in `public/clean/assets/seton-social/` and `public/clean/assets/`; no image-generation service, cropping or remote runtime image host is used. The user-supplied square icon replaces cleaner/manager header marks, the browser favicon and install icons. The full supplied wordmark appears in the About panel. Maskable artwork is safely padded without removing content. Only builder project metadata references the existing CDN copy; app branding and sample photos remain locally hosted and independently deployable.

The historical stock photographs below remain credited source assets. They are not verified RoyalSTR property photographs. Original C1 images were collected with image search and copied into the project after resizing without generative alteration.

## Willow Loft illustration

Spacejoy, “Living room with white sofa and glass window,” published March 19, 2021. Original photo page verified December 4, 2026: https://unsplash.com/photos/living-room-with-white-sofa-and-glass-window-4YGsYQf7DNQ . The page marks it free under the Unsplash License: https://unsplash.com/license . Local `willow-loft.webp`, 1600 × 900. Original location is San Francisco, not the fictional Calgary address.

## Parkview Suite illustration

Infinite Views, “White sofa near glass window,” published August 17, 2021. Original photo page verified December 4, 2026: https://unsplash.com/photos/white-sofa-near-glass-window-79NjpXDOJU8 . Photographer requests credit to infiniteviewsllc.com. The page marks it free under the Unsplash License: https://unsplash.com/license . Local `parkview-suite.webp`, 1600 × 1069.

## Cedar House illustration

Zac Gudakov, “White couch near glass window” (modern living room), published February 17, 2021. Original photo page verified December 4, 2026: https://unsplash.com/photos/white-couch-near-glass-window-95UK5aVgx54 . The page marks it free under the Unsplash License: https://unsplash.com/license . Local `cedar-house.webp`, 1600 × 1067. The original is in Mercer Island, Washington, not the fictional Calgary address. The previously unattributed search-result photo was replaced and is not shipped.

## Typography and icons

DM Sans Variable is bundled through `@fontsource-variable/dm-sans`; package license files remain available in dependencies. Phosphor duotone icons are bundled through `@phosphor-icons/react`; no external icon runtime. RoyalClean’s minimal vector mark is project-owned editable source at `public/clean/assets/royalclean-mark.svg`. PWA icon export and installation are deferred to C3.

## Visual reference

https://premiumstays.vip/sample-guest-guide was opened and visually inspected December 4, 2026. Adopted only its photography-led property presentation, spacious rounded cards, coherent application-icon tiles and simple bottom navigation. RoyalClean uses its own exact five-color palette; no reference-site backend or media dependency is introduced.
