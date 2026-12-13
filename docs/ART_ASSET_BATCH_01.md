# ART ASSET BATCH 01

Premier lot exploitable pour un vertical slice visuel : **23 fichiers**.
Racine disque : `static/art/`, servie à `/art/`. L'index de livraison
`static/art/manifest.json` doit lister les clés livrées. Ordre de production
imposé ci-dessous.

## 1. Écran titre

| Nom exact | Chemin exact | Dimensions | Type | Transparence | Frames | Ancrage | Remarques d'intégration |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ui.title-hero` | `/art/ui/title-hero.webp` | 3840 × 2160 | background | non (WebP opaque) | 1 | (0, 0) | Plein écran 16:9, recadré en `slice`. Composition sombre à gauche pour le titre et le menu ; aucun texte incrusté. |

## 2. Personnage

| Nom exact | Chemin exact | Dimensions | Type | Transparence | Frames | Ancrage | Remarques d'intégration |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `character.explorer` | `/art/character/explorer/explorer.png` | 768 × 432 | spritesheet | oui | 16 (idle 4, walk 8, jump 4) | (0.5, 1) pieds | Grille 8 colonnes × 3 lignes de 96 × 144. Pivot identique sur toutes les frames. `walk`/`jump` remplacent les frames manquantes par `idle`. |
| `character.explorer` (index) | `/art/character/explorer/explorer.json` | n/a | spritesheet | n/a (JSON) | 16 | n/a | Format TexturePacker JSON Hash ; frames nommées `explorer/{animation}/{index sur 2 chiffres}.png`. |

## 3. Biome principal / parallaxe (Les Hauts-Fonds)

| Nom exact | Chemin exact | Dimensions | Type | Transparence | Frames | Ancrage | Remarques d'intégration |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `bg.SHALLOWS.sky` | `/art/backgrounds/shallows/sky.webp` | 3840 × 2160 | parallax | non (WebP opaque) | 1 | (0, 0) | Couche `sky`, facteur 0.02. Horizon à environ 70 % de la hauteur. |
| `bg.SHALLOWS.far` | `/art/backgrounds/shallows/far.png` | 3840 × 2160 | parallax | oui | 1 | (0, 0) | Couche `far`, facteur 0.08. Silhouettes lointaines, aucun premier plan. |
| `bg.SHALLOWS.mid` | `/art/backgrounds/shallows/mid.png` | 3840 × 2160 | parallax | oui | 1 | (0, 0) | Couche `mid`, facteur 0.16. Reliefs secondaires et brume. |
| `bg.SHALLOWS.ridge` | `/art/backgrounds/shallows/ridge.png` | 3840 × 2160 | parallax | oui | 1 | (0, 0) | Couche `ridge`, facteur 0.30. Crêtes proches et aiguilles ; eau à `y ≈ 612`. |

## 4. Terrain

| Nom exact | Chemin exact | Dimensions | Type | Transparence | Frames | Ancrage | Remarques d'intégration |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `terrain.SHALLOWS.ground-top` | `/art/terrain/shallows/ground-top.png` | 512 × 512 | tile | oui (bord supérieur) | 1 | (0, 0) | `TilingSprite` masqué par le polygone du sol ; raccord horizontal sans couture. |
| `terrain.SHALLOWS.ground-body` | `/art/terrain/shallows/ground-body.png` | 512 × 512 | tile | non | 1 | (0, 0) | Masse rocheuse sous la surface ; raccord horizontal et vertical. |
| `terrain.SHALLOWS.rim` | `/art/terrain/shallows/rim.png` | 512 × 64 | tile | oui | 1 | (0, 0) | Liseré humide répété le long de la courbe du terrain. |

## 5. Station scientifique

| Nom exact | Chemin exact | Dimensions | Type | Transparence | Frames | Ancrage | Remarques d'intégration |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `station.dome` | `/art/station/dome.png` | 1024 × 512 | prop | oui | 1 | (0.5, 1) | Dôme + baie éclairée intégrés. Posé sur le sol, sous-éléments séparés dans un lot ultérieur. |

## 6. POI majeurs

| Nom exact | Chemin exact | Dimensions | Type | Transparence | Frames | Ancrage | Remarques d'intégration |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `poi.SHALLOWS.veyrite` | `/art/poi/shallows/veyrite.png` | 512 × 512 | prop | oui | 1 | (0.5, 1) | Veine de verre ; halo ajouté à l'exécution, non cuit. |
| `poi.SHALLOWS.auralis` | `/art/poi/shallows/auralis.png` | 512 × 512 | prop | oui | 1 | (0.5, 1) | Organisme lumineux ; zone lumineuse suffisamment large pour être reconnue à l'échelle du jeu. |
| `poi.SHALLOWS.koru` | `/art/poi/shallows/koru.png` | 512 × 512 | prop | oui | 1 | (0.5, 1) | Faune mobile ; orientation vers la droite, le moteur retourne le sprite. |

## 7. Organismes modulaires prioritaires

| Nom exact | Chemin exact | Dimensions | Type | Transparence | Frames | Ancrage | Remarques d'intégration |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `organism.stalk.core-stalk-bulb` | `/art/organisms/stalk/core-stalk-bulb.png` | 256 × 256 | organism part | oui | 1 | (0.5, 1) | Cœur d'Auralis ; neutre en couleur, teinté par l'espèce. |
| `organism.radial.core-radial-center` | `/art/organisms/radial/core-radial-center.png` | 256 × 256 | organism part | oui | 1 | (0.5, 1) | Cœur de Lithara ; centre de symétrie radial. |
| `organism.crawler.core-crawler-head` | `/art/organisms/crawler/core-crawler-head.png` | 256 × 256 | organism part | oui | 1 | (0.5, 1) | Tête de Koru ; orientée à droite. |
| `organism.stalk.segment-01` | `/art/organisms/stalk/segment-01.png` | 256 × 256 | organism part | oui | 1 | (0.5, 0.5) | Segment répétable, pivot au centre. |
| `organism.appendage.frond` | `/art/organisms/appendage/frond.png` | 256 × 256 | organism part | oui | 1 | (0.5, 1) | Attache basse, oscillation appliquée par le moteur. |
| `organism.appendage.leg` | `/art/organisms/appendage/leg.png` | 256 × 256 | organism part | oui | 1 | (0.5, 1) | Hanche en haut, cycle de marche par rotation. |
| `organism.glow.organ-glow` | `/art/organisms/glow/organ-glow.png` | 256 × 256 | organism part | oui (additif) | 1 | (0.5, 0.5) | Masque de lueur blanc pur, utilisé en mode additif, opacité réglée par `glow`. |

## 8. UI artistique secondaire

| Nom exact | Chemin exact | Dimensions | Type | Transparence | Frames | Ancrage | Remarques d'intégration |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `ui.frame-panel` | `/art/ui/frame-panel.png` | 256 × 256 | UI | oui | 1 | (0, 0) | Cadre 9-slice : bordures de 24 px, centre étirable. |
| `ui.glyph-scan` | `/art/ui/glyph-scan.png` | 64 × 64 | UI | oui | 1 | (0.5, 0.5) | Glyphe d'instrument, teinté à l'exécution. |
