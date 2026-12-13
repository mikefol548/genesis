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

## Intégration du lot artistique 01 (2026-12-13)

Captures : `title-v2.png`, `expedition-v2-a.png`, `expedition-v2-b.png`.

Corrections apportées pendant l'inspection :
- couches peintes répétées en miroir pour supprimer les coutures (images non raccordables) ;
- surface du terrain peinte réalignée sur la ligne de sol simulée ;
- joueur et POI replacés au-dessus du terrain peint (ordre de rendu) ;
- roseaux procéduraux supprimés là où le cadrage peint les remplace ;
- station peinte réduite à l'échelle du monde ;
- spritesheet vérifié : 16 frames 96×144, ancrage aux pieds.

Défauts connus : les tuiles de terrain ne sont pas raccordables (atténuées par miroir mais visibles sur de longues distances), les 4K consomment beaucoup de mémoire GPU, et l'étage `ground-body`/`rim` livré n'est pas encore posé.
