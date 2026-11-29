# 2026-11-29 — Legacy economy release candidate

- Created `legacy-economy` from stable master `6c682338e6b9e392a3a8ef9011c3910538b846ee`,
  verified against remote master before branching. Work is isolated from the new-economy preview.
- Added a visible Legacy economy banner, current-planner link and distinct browser title.
- Restricted the Pages job to `luckman/wl-build-order-planner-legacy` on `legacy-economy`
  for both push and manual runs. The original master workflow is unchanged.
- Documented explicit publication, compatible v2 saves/files/links, temporary shared-v2 storage,
  urgent fixes and manual retirement. Catalog, rules, defaults and persistence keys are unchanged.
- External publication and public-site acceptance remain separate queue tickets.

## Local verification

- `npm run build` and `npm run typecheck` passed. Build reported existing Node/Browserslist
  deprecation and age notices; no build failure.
- `npm run testAll -- --runInBand --silent`: 54 suites, 869 tests and 4 snapshots passed.
- Chromium checked the production build mounted at the legacy project path on loopback for
  Light and Dark: old-path v2 drafts and saved profiles restored at the legacy path, profile
  loading, edits and reload persistence, worker actions, relative image/script assets, copied
  legacy share links, path-replaced main-site links and v2 JSON export/import all passed.
  JSON export used the supported download fallback rather than an interactive OS save picker.
- Desktop (1440px) and mobile (390px) identity/layout checked, with screenshots in local
  `test-results/`; no browser exceptions, failed local asset responses or mobile overflow.
- Browser execution required the installed Chromium and loopback server outside the sandbox.
  The first sandbox server was unreachable from that browser; using a matching loopback server
  resolved it. No application workaround was required.
- Published-site checks, actual GitHub deployment isolation and same-origin v2/v3 coexistence
  remain for ticket 04 after human repository creation/publication in tickets 02 and 03.
