# Vite development-tool security update

The December 5 pinned clean install reported one high-severity dependency finding for the original Vite 7.2.2. The underlying advisories include an arbitrary dev-server WebSocket file read for network-exposed Vite servers. That is relevant to development/Preview, which uses an explicit host binding; a static `dist` deployment with `serve.mjs` does not run the Vite dev server. No exploitation test or credential inspection was performed. [1]

The audit also includes newer launch-editor advisories affecting the old version, including a Windows-specific existence-check/command-injection chain. The Linux sandbox does not make those Windows-specific conditions applicable, but a portable development tool should not retain the affected pin. [2]

Vite was updated directly and exactly to **7.3.8**, retaining the same major version and the pinned lockfile, with `npx --yes npm@10.8.2 install --save-dev --save-exact vite@7.3.8`. No `audit fix --force`, unrelated runtime dependency upgrade or backend change was used. A fresh npm audit then reported **zero known vulnerabilities**. `npm-audit.json` preserves the original finding; `npm-audit-after.json` preserves the post-update result. This is a registry advisory check, not a security audit of the app. The selected release is recorded by the official Vite repository. [3]

The initial 168/129/40 verification predates this dev-tool update and is preserved. The patched build and local journey/recovery are rechecked separately; their output must be cited for the final updated source. A changed build content hash is expected after upgrading the bundler and must not be labeled byte-identical to the earlier build.

## References

[1]: https://github.com/advisories/GHSA-p9ff-h696-f583 "Vite Dev Server WebSocket File Read Advisory"
[2]: https://github.com/advisories/GHSA-587h-7wmj-h5pm "Launch Editor Windows Existence Check Advisory"
[3]: https://github.com/vitejs/vite/releases/tag/v7.3.8 "Vite 7.3.8 Release"
