# Visual QA evidence

Captured with Playwright (Chromium, 1440×900 desktop; 390×844 mobile) on the
running application, 2026-12-13.

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Title | `title.png` | — |
| Expedition (PixiJS) | `expedition.png` | `mobile-expedition.png` |
| Interaction / observation panel | `observation-panel.png` | — |
| Regional map | `map.png` | — |
| Laboratory | `laboratory.png` | `mobile-laboratory.png` |
| Field journal | `journal.png` | — |
| Codex + knowledge graph | `codex.png` | — |
| Mission archive | `mission-archive.png` | — |

Review notes (2026-12-13):
- Fixed: PixiJS POI layer was rendered beneath the background layers.
- Fixed: negative bar heights in the E003 chart.
- Fixed: map "current position" used raw world coordinates instead of the map projection.
- Fixed: page titles collided with the right-hand context label below 720 px.
- Known minor: on very small phones the HUD hides meter labels to preserve space.
No blocking visual defects remain on the demo path.
