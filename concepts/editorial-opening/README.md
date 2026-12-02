# Royal STR — editorial opening

A new cover-like opening for Royal STR, kept separate in `concepts/editorial-opening/` for design review. The current root company page, production property website, guides, reports and live backend have not been replaced.

## The direction

One upright editorial serif, a restrained masthead, a dominant architectural photograph and a clear business point of view. The headline is **“A beautiful stay is only the beginning.”** Newsreader and Manrope replace the rejected Outfit/Bodoni-italic hero system completely. No mixed letter colours, decorative italics, earnings claims, invented testimonials or magazine issue history are introduced.

This is the opening only, not a redesign of the rest of the page. The **Our approach** control opens a short, working overview. **Your property, next** and **For property owners** open the real owner-enquiry form. The existing form markup and validated submission script are reused unchanged; their presentation is scoped to this concept. Submission uses only the already approved Royal STR Supabase project and `royal-str-lead` function. No new backend service, font CDN, analytics provider or API is introduced.

## Open and rebuild

Open `index.html` directly in a modern browser. The photo, fonts, styles, scripts and licence notices are embedded. Layout and overview interactions work offline; sending an enquiry requires an internet connection to the existing Supabase endpoint.

From this folder, run:

```bash
python3 build.py
```

The Python standard-library builder writes identical `index.html` and `dist/index.html` files. Deploy only `dist/`, which contains the finished HTML alone. The builder reads `config.public.json`; optional process-environment overrides are documented in `.env.example`. It does not automatically load a `.env` file. No private key belongs in the source or HTML.

Editable source is in `source/index.template.html`. Existing enquiry markup and submission logic are in `source/enquiry-form.html` and `source/enquiry-submit.js`. Original embedded assets are in `assets/`, font notices in `licenses/`, and source URLs/checksums in `asset-sources.json`. The photo is copied byte-for-byte from the approved company page; no original photo was reopened for visual inspection.

## Hosting and independence

[Vercel, Render and Railway instructions](DEPLOYMENT.md) cover this concept as a separate project. All three are supported. No live domain has been assigned, and review HTML remains `noindex,nofollow,noarchive` pending approval. These directives are indexing requests, not access controls.

If this workspace or builder account is suspended, an independently hosted or downloaded copy keeps its embedded photos, fonts, layout and interactions. The form continues only while the separately owned Supabase project and function are active. If Supabase is unavailable, it displays an honest retryable error rather than false success. Your chosen host/domain and outgoing contact website have their own availability requirements. Save downloads outside this task; a temporary download link is not a permanent backup.

The complete existing backend source and deployment documentation remain at `../../supabase/`, with private variable roles documented in `../../.env.example`. A repository snapshot is not a backup of enquiry records or private Supabase runtime secrets.

## Checks and review scope

`qa/verify.mjs` checks 320, 390, 768, 1024 and 1440 px widths; embedded image/font loading offline; horizontal overflow; headline and review metadata; dialog/Escape/focus/scroll cleanup; native invalid-form prevention; honest offline errors; mocked failure/success; UUID-preserving retries; and reduced-motion behaviour. It never creates live enquiries. See [QA instructions](qa/README.md).

The full-source repository is [RoyalSTRManagement](https://github.com/buywithbryca-beep/RoyalSTRManagement), branch `main`. This concept lives in its own folder so the earlier design remains available for comparison. Source backup does not publish the concept or alter the production property domains.
