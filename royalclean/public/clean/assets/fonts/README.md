# Bundled TenOuttaTen typography

RoyalClean bundles fonts locally. No runtime Google Fonts request or new font service is needed.

Google Sans Flex Variable is provided by the pinned `@fontsource-variable/google-sans-flex` 5.3.2 package. Its verified `wght.css` stylesheet is imported by `src/main.tsx`; Vite emits local font assets with the application build and unicode ranges select the needed subset. The complete package license is copied as GOOGLE-SANS-FLEX-OFL.txt. Copyright 2015 Google LLC. All Rights Reserved.

GeistSerif-Regular.woff2, GeistMono-Regular.woff2 and GeistMono-Medium.woff2 are unmodified copies from the existing supplied RoyalSTR OPS source at e5bc5b0cd7910464caae1c4c768f5e974ac2aa62. They are the exact assets imported by the shared Analyzer stylesheet. Binary family metadata identifies Geist Serif Regular 1.003 and Geist Mono 1.900. Serif is declared at 400 only; Mono is declared at 400 and 500. No artificial Serif bold is used.

Geist Serif copyright 2026 The Geist Project Authors. Geist Mono copyright 2024 The Geist Project Authors. The complete official SIL Open Font License is included as GEIST-OFL.txt, with its upstream notice. All supplied font binaries retain their embedded metadata. Commercial application embedding and redistribution are permitted under the OFL; the fonts may not be sold by themselves. No font binary is modified.

Official sources verified December 5, 2026:

- https://github.com/googlefonts/googlesans-flex
- https://fontsource.org/fonts/google-sans-flex
- https://vercel.com/blog/introducing-geist-serif
- https://github.com/vercel/geist-font
- https://github.com/vercel/geist-font/blob/main/LICENSE.txt

Exact source byte hashes are recorded in the visual milestone QA report. Original supplied artwork, app identity, URLs and backend behavior remain unchanged by typography.
