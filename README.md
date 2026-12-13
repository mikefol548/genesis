# Genesis — Discover the Unknown

A 2D scientific exploration game set on **Veyra**, an alien world, built for the
Subquadratic Contextmaxxing Competition. You are an explorer-scientist:
traverse regions, observe organisms, sample, experiment freely, invent
instruments, and investigate the accumulated scientific archive with **NOVA**,
powered by **SubQ Savant 1.4**.

Knowledge is the progression. The planet's rules are deterministic and hidden;
the player discovers them through measurement.

> Genesis 2.0 is an active migration from the V1 prototype. The audit and the
> gap map live in [docs/v2-audit.md](docs/v2-audit.md); the V2 specification is
> the four Genesis 2.0 documents in the Linear project.

## What is playable now

- **Side-scrolling exploration** in PixiJS with a controllable explorer
  (walk, jump, camera follow, terrain collision, proximity interaction),
  layered parallax, animated flora and fauna, and in-world prompts.
- **Three persistent regions** (Shallows, Glass Terrace, Deep Gallery) on an
  interactive planetary map, with discovery, travel and preserved regional
  state and history.
- **A living ecology**: species populations, carrying capacity, predation,
  competition, mutualism, climate stress, resonance modulation and evolution
  into descendant species with recorded lineage.
- **Runtime world generation with Savant**: a separate generator proposes a
  species from niche constraints; the deterministic engine validates it with a
  control simulation, and only an accepted proposal is committed and persisted.
- **Free protocols**: compose your own experiment (subject, stimuli, steps,
  measurements, repetitions, control). Any valid composition runs, including
  negative results.
- **Invention workshop**: assemble a component graph with real ports, derive
  capabilities, test the prototype, and integrate it into the field equipment.
- **NOVA investigation** over the full dossier, with structured, evidence-linked
  answers and verified citations.
- **A 48-cycle Kestrel survey archive** (1,488 records) available in-game and to
  NOVA.

## Long-context evidence

Full-context NOVA investigations use the complete dossier: **391,004 provider
input tokens** in the measured runs. A four-question protocol compares full
context with a generous retrieval baseline (300 records, ~75–117k tokens), a
classic retrieval baseline (40 records) and a recent-context baseline.

Honest summary of the saved runs (`docs/evaluation/v2/`):

- Full context recalled 50% (Q1) and 75% (Q3) of the pre-declared key evidence;
  retrieval baselines recalled 0% on those questions.
- **Full context is not uniformly better**: Q2 failed twice on structured
  output, and Q2 retrieval found 25% of key evidence.
- One run per cell; no statistical significance is claimed. See
  [docs/evaluation/README.md](docs/evaluation/README.md) for the protocol,
  raw results and limitations.

## How SubQ Savant is used

- `subq-savant-1.4`, Responses API, `https://api.subq.ai/v1`, server-side only.
- **Two separated roles:** the world generator (proposes structured content,
  validated by the engine) and NOVA (reasons over player-authorized evidence
  only). They use distinct instructions, schemas and endpoints.
- The dossier is assembled explicitly by the application; Savant never sees the
  World Engine's hidden truth.
- Structured JSON output is validated with Zod; every cited evidence id is
  resolved against the dossier, and unsupported citations are removed and
  reported.

## Quick start

```bash
# Node 22+, npm 10+
npm install

# optional: NOVA and the generator need a key (the game is playable without it)
echo "SUBQ_API_KEY=your-key" > .env.local

npm run dev
```

### Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | development server |
| `npm run build` | production build (Cloudflare Workers) |
| `npm run preview` | run the built Worker locally in workerd |
| `npm run check` | TypeScript / Svelte diagnostics |
| `npm test` | Vitest unit + integration tests (71) |
| `npm run e2e` | Playwright first-expedition end-to-end test |
| `npm run db:generate` | generate a Drizzle migration |
| `npm run db:migrate:local` | apply migrations to local D1 |
| `node scripts/smoke-savant.mjs` | live SubQ connectivity test |
| `node scripts/run-evaluation.mjs` | reproducible long-context evaluation |

## Controls

`← →` or `A D` move · `Space` jump · `E` interact · `Tab` datapad ·
`Esc` close panels. The datapad integrates the mission, journal, codex,
archive, laboratory, free protocols and the invention workshop.

## Architecture

```
src/lib/
  domain/       V1 versioned contracts (world truth, observations, runs, hypotheses)
  v2/           Genesis 2.0 contracts, mechanism grammar, ecology, regions,
                generation validation, protocols, invention, session extension
  sim/          deterministic V1 World Engine (resonance, organisms, experiments)
  services/     observation + sampling services (truth → measured evidence)
  knowledge/    hypothesis state machine, discovery validation
  game/         expedition session, mission, Svelte 5 rune store
  dossier/      append-only dossier, Kestrel archive, context assembly
  ai/           NOVA + generator contracts (shared, no secrets)
  server/       SubQ adapter, Drizzle/D1 persistence (server only)
  pixi/         PixiJS 8 side-scrolling region scene
  audio/        generative Web Audio ambience and effects
  i18n/         FR (default) / EN dictionaries and content
src/routes/     title, expedition, map, lab, journal, codex, archive,
                evaluation, api/{health,nova,expedition,evaluation,generate}
```

Four boundaries are enforced by tests: **ground truth → observation layer →
scientific reasoning layer → player knowledge**. Hidden traits are never
serialized into observations or the dossier.

## Repository and deployment

- Repository: `https://github.com/mikefol548/genesis` (personal account only).
- Deployment: Cloudflare Workers + D1, `@sveltejs/adapter-cloudflare`.
  See [docs/deployment.md](docs/deployment.md). The public deployment is
  currently blocked by expired Cloudflare credentials in this environment.

## Assets

All artwork is original SVG and procedural PixiJS drawing. No third-party game
art. Fonts: Cormorant Garamond and JetBrains Mono (SIL OFL) with system
fallbacks. See [assets/manifest/ASSETS.md](assets/manifest/ASSETS.md).

## License

Source code: MIT (see [LICENSE](LICENSE)). Game content and original artwork:
© 2026 the Genesis authors.
