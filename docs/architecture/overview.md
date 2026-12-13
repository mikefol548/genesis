# Architecture overview

## Four layers

```
┌──────────────────────────────────────────────────────────────┐
│ Player knowledge   hypotheses · evidence · discoveries        │  src/lib/knowledge
├──────────────────────────────────────────────────────────────┤
│ Scientific reasoning   NOVA / SubQ Savant (server-side)       │  src/routes/api/nova
├──────────────────────────────────────────────────────────────┤
│ Observation layer   scanner · sampling · experiment results   │  src/lib/services, src/lib/sim
├──────────────────────────────────────────────────────────────┤
│ Ground truth   WorldTruth (hidden) · deterministic engine      │  src/lib/sim
└──────────────────────────────────────────────────────────────┘
```

Data flows upward only. The reasoning layer receives an explicit dossier of
player-accessible records; it has no access to `WorldTruth`. Model output flows
back as a non-authoritative `nova-insight` dossier event.

## Runtime

- **Browser:** Svelte 5 UI + PixiJS Shallows + the deterministic engine.
  Expedition state persists in localStorage (`genesis.expedition.v1`).
- **Server (Cloudflare Worker):** `/api/nova` (Savant proxy), `/api/health`,
  `/api/expedition` (D1 persistence), `/api/evaluation` (long-context benchmark).
- **D1:** Drizzle schema with 17 entities; append-only records keyed by stable ids.

## Key modules

| Path | Responsibility |
| --- | --- |
| `src/lib/domain/types.ts` | all versioned contracts and `SIM_VERSION` |
| `src/lib/sim/world.ts` | seeded world, POIs, hidden parameters |
| `src/lib/sim/resonance.ts` | Veyrite oscillator + environmental modifiers |
| `src/lib/sim/organisms.ts` | Auralis/Koru response rules |
| `src/lib/sim/experiments.ts` | E001–E003 definitions, validation, execution |
| `src/lib/services/observations.ts` | truth → measurements with uncertainty; sampling |
| `src/lib/knowledge/hypotheses.ts` | state machine, validation predicate, unlock |
| `src/lib/game/session.ts` | expedition actions and dossier append |
| `src/lib/dossier/archive.ts` | Kestrel survey corpus generator |
| `src/lib/dossier/context.ts` | dossier assembly modes + citation verification |
| `src/lib/ai/nova.ts` | NOVA instructions, schema, response finalization |
| `src/lib/server/savant.ts` | SubQ Responses API adapter (server only) |
| `src/lib/server/db/*` | Drizzle schema, D1 client, repository |
| `src/lib/pixi/ShallowsScene.ts` | PixiJS scene lifecycle and interaction |

## Error handling

- Savant missing key → 503 with a clear message; the game keeps working.
- Provider failure/timeout → retry with backoff, then a 502/504; the NOVA panel
  offers retry and states that the game is unaffected.
- D1 unavailable → 503 documented fallback to local saves.
- Invalid model structure → rejected by Zod, never displayed as an investigation.

## Testing

- Vitest: determinism, resonance, organisms, experiments, boundaries,
  knowledge transitions, session persistence, archive integrity (41 tests).
- Playwright: the full first-expedition loop on the production build.
- `npm run check`: strict TypeScript/Svelte diagnostics.
