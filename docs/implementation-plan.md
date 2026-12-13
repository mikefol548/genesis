# Genesis — Implementation Plan

> Derived from the mandatory Linear audit of project `P-ANA-3`
> ("Genesis — Discover the Unknown", team Anastasio), performed 2026-12-13
> via the Linear MCP server. This document is the contract between the
> backlog and the repository.

## 1. Backlog audit (source of truth: Linear)

- **Project:** P-ANA-3, priority High, target date 2026-12-16.
- **Backlog size:** 76 issues = 22 parent issues (ANA-81 … ANA-102) + 54 subtasks.
  All 76 were retrieved individually with full descriptions, acceptance
  criteria, milestones and relations. All are currently `Backlog`.
- **Milestones (6):**
  - **M0 Foundation & Contracts** — bootstrap, runtime config, CI/build, domain contracts, SubQ connectivity.
  - **M1 Veyra World Engine** — deterministic state, Veyrite/resonance, organisms, observation/sampling/experiment services.
  - **M2 Exploration & Visual Experience** — art direction/assets, shell, Shallows scene, map/scanner HUD.
  - **M3 Laboratory & Knowledge Progression** — workbench, hypotheses, journal/encyclopedia/graph, Resonance Scanner unlock.
  - **M4 NOVA & Long-Context Reasoning** — dossier, evidence-grounded investigation, NOVA UI, long-context corpus + evaluation.
  - **M5 QA, Deployment & Competition Demo** — E2E, visual QA, deployment, documentation.

No backlog item is duplicated or recreated. New issues are only created if
implementation reveals genuinely missing work.

## 2. Dependency-critical path (from Linear relations)

```
ANA-81 (bootstrap)
  └─ ANA-82 (contracts) ── ANA-83 (Savant connectivity)
       └─ ANA-84 (world state)
            └─ ANA-85 (Veyrite / resonance)
                 └─ ANA-86 (organisms)
                      └─ ANA-87 (observation / sampling / experiments)
                           ├─ ANA-90 (Shallows scene) ── ANA-91 (map / HUD)
                           ├─ ANA-92 (laboratory)
                           │    └─ ANA-93 (hypotheses)
                           │         └─ ANA-94 (journal / encyclopedia / graph)
                           │              └─ ANA-95 (Resonance Scanner unlock)
                           └─ ANA-96 (dossier) ── ANA-97 (Savant investigation)
                                └─ ANA-98 (NOVA UI)
                                     └─ ANA-99 (long-context evaluation)
                                          └─ ANA-100 (E2E loop)
                                               └─ ANA-101 (visual QA)
                                                    └─ ANA-102 (deployment & docs)
```

Parallelizable work (disjoint files, no shared interface changes):
- ANA-88 (art direction/assets) runs alongside ANA-89/ANA-90 UI shell work.
- ANA-197/ANA-198 (corpus + evaluation harness) can be developed against the
  dossier contract while ANA-97/ANA-98 are in progress.
- ANA-205 (visual captures) and ANA-201 (E2E) can start once the demo path exists.

## 3. Local alignment

The working directory was empty and not a git repository at audit time.
There is no local code to align with the backlog; the repository is created
from scratch and the backlog is implemented in milestone order.

## 4. Architecture (repository layout)

```
src/
  lib/
    domain/        versioned types, IDs, runtime validation
    world/         deterministic World Engine (ground truth)
    observation/   scanner, sampling, measurement provenance
    experiment/    experiment definitions + execution
    knowledge/     hypotheses, evidence, discovery states
    dossier/       append-only scientific record + context assembly
    ai/            Savant provider adapter + NOVA contract (server only)
    assets/        art manifest + generated SVG/procedural artwork
    components/    Svelte UI (game-first)
    pixi/          PixiJS scene lifecycle (browser only)
  routes/
    api/           server endpoints (SvelteKit)
    (game)/        exploration, map, lab, journal, encyclopedia, graph
tests/
  unit/            Vitest: determinism, resonance, organisms, experiments
  e2e/             Playwright: full first-expedition loop
docs/
  architecture/  decisions and boundaries
  game-design/   world, organisms, loop
  science/       simulation rules + units
  evaluation/    long-context experiment protocol and results
```

## 5. Execution order

1. **M0** scaffold (SvelteKit + TS strict + PixiJS + Drizzle/D1 + Vitest + Playwright),
   domain contracts, Savant adapter, health endpoint, quality gates.
2. **M1** World Engine with seeded determinism, Veyrite/resonance, 3 organisms,
   observation/sampling/experiment services + determinism tests.
3. **M2** art direction, SVG/procedural assets, title screen, PixiJS Shallows scene,
   map/scanner HUD.
4. **M3** laboratory, hypotheses, journal/encyclopedia/graph, Resonance Scanner unlock.
5. **M4** dossier, Savant investigation contract, NOVA UI, long-context corpus + evaluation.
6. **M5** E2E, visual QA, deployment, documentation, demo script.

## 6. Risks / known blockers

- **Cloudflare credentials:** local wrangler OAuth token is expired
  (2026-10-14) although a refresh token is present. Deployment may require
  `wrangler login`. Local deployment config and docs are delivered regardless.
- **SubQ API availability:** `SUBQ_API_KEY` is present in this environment;
  a live smoke test is part of M0. Gameplay must degrade gracefully when the
  provider is unavailable.
- **Time:** deadline 2026-12-15 23:59 PT. Vertical slice first; breadth later.

## 7. Definition of done (from the backlog)

All M0–M5 acceptance criteria: deterministic simulation with hidden-truth
isolation, playable exploration→experiment→hypothesis→NOVA→unlock loop,
genuine Savant integration with verified evidence citations, reproducible
long-context evaluation, automated tests, visual QA, deployment docs, and an
accurate Linear update at each step.
