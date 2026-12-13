# Asset manifest

All visual assets are original work created for Genesis. No third-party game
art is used.

| Asset | Location | Origin | License |
| --- | --- | --- | --- |
| Shallows hero illustration | `src/lib/components/ShallowsHero.svelte` | Original vector SVG, hand-authored | MIT (project code) |
| Lithara / Auralis / Koru / Veyrite specimen art | `src/lib/components/OrganismArt.svelte` | Original vector SVG, hand-authored | MIT (project code) |
| Shallows environment (sky, ridges, water, POIs, motes) | `src/lib/pixi/ShallowsScene.ts` | Original procedural PixiJS Graphics | MIT (project code) |
| Regional map | `src/routes/map/+page.svelte` | Original vector SVG | MIT (project code) |
| Knowledge graph | `src/routes/encyclopedia/+page.svelte` | Original vector SVG | MIT (project code) |
| Charts | `src/lib/components/MeasurementChart.svelte` | Original vector SVG | MIT (project code) |
| Favicon | `src/lib/assets/favicon.svg` | Original | MIT (project code) |
| Cormorant Garamond | Google Fonts CDN | Open font by Christian Thalmann | SIL Open Font License 1.1 |
| JetBrains Mono | Google Fonts CDN | Open font by JetBrains | SIL Open Font License 1.1 |

Fonts are loaded from Google Fonts and degrade to system serif/monospace
stacks when offline. Images are inline SVG or drawn at runtime, so there are no
binary asset dependencies.

Provenance rule: any future asset must be added to this table with its source,
license and generation method before being committed.
