# AGENTS.md

Instructions for AI coding agents working on Genesis.

## What this project is

A deterministic 2D scientific exploration game (SvelteKit + TypeScript +
PixiJS) with SubQ Savant 1.4 used as the in-game research assistant NOVA.
The competition goal is a complete playable vertical slice that demonstrates
why long-context reasoning matters.

## Non-negotiable boundaries

1. **The simulation owns truth.** Experiment results, discovery validation and
   technology unlocks are computed by deterministic TypeScript, never by an LLM.
2. **Hidden truth stays hidden.** `WorldTruth` may only flow through the
   observation service. Never serialize hidden fields (`piezoGain`,
   `naturalFrequencyHz`, `qualityFactor`, organism `traits`, `coupling`) into
   observations, dossier records or Savant context.
3. **Savant never mutates state.** NOVA output is recorded as a dossier insight
   only; it cannot change hypotheses, discoveries or inventory.
4. **Every citation resolves.** Evidence ids returned by the model are checked
   against the assembled dossier; unsupported citations are stripped and shown.
5. **Secrets stay server-side.** `SUBQ_API_KEY` is read through
   `$app/env/private` in `src/lib/server/savant.ts` only.

## Conventions

- Svelte 5 runes only (`.svelte.ts` for reactive modules).
- `$lib` imports are enabled through the documented SvelteKit `alias` config.
- Pure simulation code never imports Svelte, Pixi or provider code.
- IDs are human-readable and stable (`OBS-0001`, `RUN-E003-0007`, `ARC-S04K201`).
- All times are explicit inputs to the engine; tests must be reproducible with
  fixed timestamps.
- Keep `docs/implementation-plan.md`, `DECISIONS.md` and `AGENT_LOG.md` current.

## Before finishing any task

```bash
npm run check && npm test && npm run build
```

For UI changes also run `npm run e2e` and inspect a screenshot of the affected
screen. Compiling is not done.
