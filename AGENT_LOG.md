# Agent log

Chronological record of the build. Times are local (Pacific).

## 2026-12-13

- Audited the working directory: empty, not a git repository; SSD mounted.
- Retrieved the Genesis Linear project (P-ANA-3), 6 milestones and all 76
  issues (22 parents ANA-81…102 + 54 subtasks) with full descriptions and
  relations through the Linear MCP endpoint; documented the critical path in
  `docs/implementation-plan.md`.
- Initialized the repository and SvelteKit application (SvelteKit 3.2,
  Svelte 5.57, TypeScript 6, Vite 8, PixiJS 8.23, Drizzle, Vitest, Playwright,
  Wrangler, adapter-cloudflare 10).
- Implemented domain contracts, deterministic World Engine (Veyrite resonance,
  three organisms), observation/sampling services, experiment engine (E001,
  E002, E003), knowledge state machine and the Resonance Scanner unlock.
- Implemented the Svelte 5 game store, session save/resume and the dossier.
- Implemented the UI: title screen, PixiJS Shallows expedition, inspector,
  regional map, laboratory with charts, field journal, codex with knowledge
  graph, mission archive, NOVA panel and long-context evaluation page.
- Generated the Kestrel archive (48 cycles, 1,488 records) from the same world
  model, including documented gain-fault and light-leak records.
- Verified live SubQ connectivity (`subq-savant-1.4`, Responses API) and a full
  NOVA investigation over the complete dossier.
- Ran the reproducible evaluation: full context 391,004 input tokens with 100%
  key-evidence recall; retrieval and reduced baselines 0%.
- Implemented Drizzle/D1 persistence (17 entities), generated the migration and
  verified save/load against local D1.
- 41 unit/integration tests pass; the Playwright first-expedition E2E test
  passes against the production build.
- Final QA: `npm run check` 0 errors, 41 Vitest tests pass, Playwright E2E
  passes on the production build, Cloudflare build succeeds.
- Visual QA evidence saved in `docs/visual-qa/`; fixed POI z-order, negative
  chart bars, map projection, mobile header overlap.
- Published the public repository: https://github.com/mikefol548/genesis
  (MIT). Two commits pushed.
- Updated Linear: 74 of 76 issues Done; ANA-102 (delivery) and ANA-210
  (deployment) remain In Progress.
- Blocker: Cloudflare OAuth token expired 2026-10-14 and cannot be refreshed
  non-interactively. Deployment resumes after `wrangler login` or with
  `CLOUDFLARE_API_TOKEN`; commands are documented in `docs/deployment.md`.

## 2026-12-13 · Genesis 2.0 migration

- Read the four Genesis 2.0 documents and all 26 [V2] tickets from Linear.
- Audited the V1 repository and wrote `docs/v2-audit.md` (reusable vs to-replace).
- Added V2 contracts, an extensible mechanism grammar, dynamic ecology with
  evolution, persistent regions, Savant species generation with engine
  validation, free protocols and the invention workshop (30 new unit tests).
- Rewrote the expedition Pixi scene as a traversable side-scroller with a
  controllable explorer, camera, parallax, proximity interaction and
  region-dependent terrain/palette; added the DataPad, guided mission,
  tutorial, French-first i18n and generative audio.
- Ran a live Savant generation: proposal accepted by the control simulation,
  species persisted across reload.
- Ran the multi-question long-context evaluation (4 questions × 4 dossier
  configurations), saved every raw result, including failures, in
  `docs/evaluation/v2/`.
- Playwright first-expedition E2E passes on the production build.

## 2026-12-13 · Préparation des assets artistiques externes

- Rédigé `docs/ART_ASSET_MANIFEST.md` : viewport et coordonnées, taille du
  personnage, formats de sprites, animations, couches de parallaxe, besoins par
  région, textures de terrain, composants morphologiques, ancres/articulations
  des organismes, station, instruments, transparence, arborescence, intégration
  PixiJS, classification indispensable/réutilisable/procédural.
- Ajouté le registre d'assets (`src/lib/art/manifest.ts`) et le chargeur
  (`src/lib/art/loader.ts`) avec index de livraison optionnel
  (`static/art/manifest.json`) et repli procédural intégral.
- La scène Pixi charge désormais les fonds de parallaxe, le spritesheet du
  personnage, les POI et les parties d'organismes s'ils existent, sans jamais
  détruire les textures partagées ; la génération dynamique est conservée.
- Tests : 89 tests Vitest (dont l'intégrité du manifeste d'art).
- ANA-296 reste In Progress : les assets définitifs ne sont pas encore livrés.
