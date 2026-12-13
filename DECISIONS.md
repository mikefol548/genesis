# Decisions

Architecture decision records, in order. New decisions are appended.

## D-001 · SvelteKit with adapter-cloudflare, PixiJS for the world

Accept the approved stack: SvelteKit + TypeScript (strict) for the app and
server routes, PixiJS 8 for the interactive 2D Shallows, HTML/Svelte for UI
overlays. The Pixi application is created in `onMount` and destroyed with
`app.destroy(true, { children: true, texture: true })` on unmount.

## D-002 · Client-side deterministic engine, server-side AI

The game is single-player and runs the World Engine client-side for instant
interaction. Hidden truth never leaves the client except as measured
observations. Savant runs server-side. This keeps the simulation independent
from AI availability and lets the game work offline from the provider.

## D-003 · `$lib` alias with SvelteKit 3

SvelteKit 3 removed the implicit `$lib` alias in favour of `#lib` subpath
imports. `#lib/*` maps to extensionless paths that TypeScript cannot resolve for
`.ts`/`.svelte` files, so the project uses the officially supported
`alias: { '$lib': 'src/lib' }` option (a documented deprecation, not a removal)
plus a matching tsconfig path. Revisit when `#lib` import resolution is fixed
upstream.

## D-004 · D1 persistence through `cloudflare:workers`

In SvelteKit 3 the Cloudflare adapter exposes bindings on the
`cloudflare:workers` module instead of `event.platform`. `getDb()` dynamically
imports that module and returns `null` outside the Cloudflare runtime, so
`/api/expedition` returns a documented 503 and the game continues with
localStorage. Under `vite dev`/`vite preview` the Cloudflare Vite plugin
provides the binding; local state lives in `.cloudflare/state`.

## D-5 · Append-only dossier, not a chat log

The dossier is a sequence of typed, source-linked events. NOVA insights are
events of kind `nova-insight`; they carry no authority. Context assembly is a
pure function of the dossier and the archive, with three explicit modes
(`full`, `retrieval`, `reduced`) so the long-context claim can be evaluated
fairly.

## D-006 · Structured NOVA output with post-hoc citation resolution

Savant returns JSON validated by Zod. Free-form citation strings are mined for
id-shaped tokens and resolved against the dossier; anything unresolved is
removed and reported. This is stricter than trusting the model and more robust
than discarding an entire citation because it was wrapped in prose.

## D-007 · Guest sessions for the competition build

No account system. Expeditions persist in localStorage and optionally in D1
through an anonymous expedition id. The database schema is complete for the
backlog entities, but authentication is out of scope.

## D-008 · Original procedural artwork

No third-party game art. Organisms, environment and UI decoration are original
SVG and PixiJS Graphics. The only external assets are open-licensed fonts with
fallbacks. Provenance is tracked in `assets/manifest/ASSETS.md`.
