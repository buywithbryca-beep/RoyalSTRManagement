# Royal STR — framed editorial company page

The first design, condensed: a black perimeter frame; alternating ivory/white/black panels; high-contrast mixed-weight black-and-gold Outfit lettering with no final period; the supplied softer kitchen hero; three large image-led editorial tiles; compact services, longer-view panel and FAQs; and a working private owner enquiry form.

Open `index.html` in a modern browser. All photos, fonts, CSS and JavaScript are embedded. The design, navigation and story dialogs work offline; lead submission requires internet access to the existing RoyalSTR Supabase project. The form uses real loading, success and error feedback, retains input after failures and prevents duplicate storage on identical retries.

Edit `source/index.template.html`, then run `python3 build.py`. It generates `index.html` and identical `dist/index.html`. Static hosting settings for **Vercel, Render and Railway**, all environment-variable roles, private enquiry access and suspension behavior are documented in `DEPLOYMENT.md`. Full backend source and migration are included in `supabase/`, not hidden in a builder service. `config.public.json` contains only the existing public Supabase project configuration; private runtime keys are never included.

The Supabase connection has been deployed and tested with synthetic data, which was removed after verification. Owner enquiries are stored in `royal_str_private.leads` and can be viewed by signed-in project administrators in the Supabase Table Editor. No email notifications, autoresponders or newsletter signup are configured.

**Full-source repository:** [buywithbryca-beep/RoyalSTRManagement](https://github.com/buywithbryca-beep/RoyalSTRManagement), branch `main`. This public repository contains the complete standalone company page and backend source, but no private runtime keys, guest information or enquiry records. The HTML has not been published to a new company domain, and all existing property pages and guest guides remain unchanged. Source backup is separate from backing up live Supabase data and runtime secrets.

The source pack also includes original used photos, self-hostable font binaries, SIL Open Font License notices, provenance, optional container files and optional Playwright QA scripts. No runtime Manus asset URL, font CDN or remote JavaScript library is used. Story titles are editorial questions, not fabricated earnings or client testimonials.
