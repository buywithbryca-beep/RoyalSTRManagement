# TenOuttaTen Clean

The TenOuttaTen cleaning app at https://www.tenouttaten.ca/clean/ (Netlify project "tenouttaten", built from this
folder on branch royalclean-c1). It shares RoyalSTR's Supabase backend (project gshyqoxhlzlcscvpecah).

- Landing: Cleaner and Manager workspaces, optional email sign in.
- Access (Dec 6, 2026): sign in is optional while Bryan evaluates the app. With nobody signed in, the app opens
  TenOuttaTen open access (test-login action tenouttaten_open): a non-admin profile with profiles.tot_open = true that
  can use TenOuttaTen's cleaning tables, storage and functions only (migration 0103 in royalstr-ops). A signed in
  cleaner or admin keeps their own account. To require login later: set the Supabase secret
  TENOUTTATEN_OPEN_TESTING=false.
- Identity: src/auth/session.ts makes one tot_whoami call per session and caches it; screens never chain checks.
- Development: npm ci, then npm run dev. Build: npm run build (type check, Vite, PWA cache version).

Manus's practice mode, local sandbox, Analyzer demos, internal testing portal and QA evidence were removed on
Dec 6, 2026 (git history keeps them).
