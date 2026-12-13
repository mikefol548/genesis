# ART ASSET MANIFEST — Genesis 2.0

Statut : spécification de production. Les assets seront générés par un
générateur d'images externe, puis intégrés via `src/lib/art/`. Tant qu'un asset
est absent, le moteur conserve son rendu procédural de secours : l'ajout d'un
fichier ne casse jamais le jeu, et son absence ne le bloque jamais.

Référence : bible artistique Linear (`Genesis 2.0 — Bible artistique, UX et audio`).

---

## 1. Viewport et système de coordonnées

| Élément | Valeur |
| --- | --- |
| Résolution de conception | **1600 × 900** unités monde |
| Origin | coin **haut-gauche**, `+x` vers la droite, `+y` vers le bas |
| Écran | rendu plein viewport, mise à l'échelle `scale = viewportHeight / 900` |
| Caméra | horizontale uniquement, suit l'explorateur avec lissage, bornée `[0, worldWidth − viewportWidth/scale]` |
| Sol de référence | `y ≈ 640` (profil continu `groundY(x)` par région) |
| Largeur du monde | 4600 unités par région (extensible) |
| Profondeur | `z` par couches de parallaxe uniquement (pas de caméra verticale) |

Convention d'ancrage :

- personnages et objets posés : ancre **(0.5, 1.0)** (centre des pieds) ;
- icônes et vignettes UI : ancre **(0.5, 0.5)** ;
- végétation : ancre **(0.5, 1.0)** (pied à la racine) ;
- éléments d'interface : ancre **(0, 0)** sauf mention contraire.

Les assets sont dessinés en **1× unités design** puis exportés en **@2x**.
Pixi charge les textures @2x avec `texture.resolution = 2` (champ
`resolution` du manifeste) pour conserver les dimensions design.

## 2. Dimensions du personnage à l'écran

| Mesure | Valeur design |
| --- | --- |
| Taille écran | **120 px de haut** (≈ 1,80 m à 66,7 px/m) |
| Largeur visuelle | 52 px |
| Boîte de frame | **96 × 144 px** (padding 12 px) |
| Ancre du frame | (0.5, 1.0) aux pieds |
| Décalage du corps dans le frame | centré x = 48, pieds y = 138 |
| Lampe casque | point d'émission (55, 84) ; cône séparé |

## 3. Dimensions et formats des sprites

| Type d'asset | Format | Dimensions | Notes |
| --- | --- | --- | --- |
| Feuille du personnage | PNG-32 + JSON spritesheet (TexturePacker JSON Hash) | 768 × 864 (8 colonnes × 6 lignes de 96 × 144) | frames nommées, voir §4 |
| Organismes (parties) | PNG-32 | 256 × 256 (repère 128 × 128 @2x) | pivot documenté par partie |
| Organismes (silhouette complète, optionnel) | PNG-32 | 512 × 512 | fallback d'une seule pièce |
| POI / props | PNG-32 | 512 × 512 | ancre (0.5, 1.0) |
| Station | PNG-32 | 1024 × 512 | ancre (0.5, 1.0) |
| Instruments / icônes | PNG-32 | 128 × 128 | ancre (0.5, 0.5) |
| Tuiles de terrain | PNG-32, tileable horizontalement | **512 × 512** | bords supérieurs séparés |
| Bordures / rim | PNG-32, tileable horizontalement | 512 × 64 | suit la courbe du sol |
| Fonds de parallaxe | **WebP** pour le ciel opaque, **PNG-32** pour les couches transparentes | 3840 × 2160 | recadrage `slice`, 16:9 |
| Brume / fog | PNG-32 | 2048 × 512 | alpha seulement |
| Particules / poussières | PNG-32 | 64 × 64 | grayscale, teinté à l'exécution |
| Halo / glow | PNG-32 | 256 × 256 | additif, blanc pur |
| Décalques (mousse, fissures, flaques) | PNG-32 | 256 × 256 | tileables ou orientables |
| UI (cadres, onglets, glyphes) | PNG-32 ou SVG | variable, multiples de 8 | 9-slice si étirable |

Règles de format : PNG-32 pour tout alpha, WebP pour les fonds opaques,
pas de JPEG (artefacts sur les dégradés sombres), pas d'ICO ni de BMP.

## 4. Animations du personnage et conventions

Lignes du spritesheet (`explorer.json`, `frames` au format Hash) :

| Animation | Frames | FPS | Boucle | Description |
| --- | --- | --- | --- | --- |
| `idle` | 4 | 6 | oui | respiration, léger balancement |
| `walk` | 8 | 12 | oui | pas complet, bras opposés |
| `run` | 8 | 16 | oui | foulée ample, inclinaison avant |
| `jump` | 4 | 10 | non | impulsion, montée, retombée |
| `fall` | 2 | 8 | oui | jambes groupées |
| `interact` | 4 | 8 | non | bras tendu vers l'instrument |
| `scan` | 6 | 12 | non | instrument levé, balayage |
| `sample` | 4 | 8 | non | accroupi, prélèvement |

Conventions :

- frames ordonnées de gauche à droite, une animation par ligne, dans l'ordre
  ci-dessus ;
- nommage exact `explorer/{animation}/{index sur 2 chiffres}.png` dans le JSON ;
- pivot commun aux frames (pieds), pas de dérive entre frames ;
- la lampe casque est un asset séparé (`instruments/helmet-lamp.png`) pour
  pouvoir être allumée/éteinte et teintée ;
- les animations ne contiennent pas le halo ; il est ajouté en couche additive ;
- `walk` et `run` sont synchronisés sur la vitesse réelle (le moteur règle
  `animationSpeed`).

## 5. Couches de parallaxe

| Clé | Facteur | Contenu | Largeur minimale (monde 4600) |
| --- | --- | --- | --- |
| `sky` | 0.02 | ciel, étoiles, lune, dégradé d'horizon | 1 écran + marge (fixe) |
| `far` | 0.08 | montagnes lointaines, silhouette planétaire | 1600 + 3600×0.08 ≈ 1888 → asset 3840 |
| `mid` | 0.16 | reliefs secondaires, brume lente | 1600 + 3600×0.16 ≈ 2176 → asset 3840 |
| `ridge` | 0.30 | crêtes proches, aiguilles cristallines, eau | 1600 + 3600×0.30 ≈ 2680 → asset 3840 |
| `playfield` | 1.00 | sol, plantes, POI, explorateur, organismes | monde entier (4600) |
| `motes` | 1.05 | particules proches | tuile 2048 |
| `foreground` | 1.12 | roseaux sombres, cadrage | tuile 2048 + marge |

Chaque couche de fond est une image panoramique recadrée en `slice`, ou une
tuile répétée horizontalement si son bord est raccordable. Les couches doivent
respecter l'horizon à `y = 612` (niveau de l'eau) et la ligne de sol moyenne
`y = 640` pour rester alignées avec la simulation.

## 6. Besoins graphiques par région

| Région | Biome | Ciel | Spécificités |
| --- | --- | --- | --- |
| Les Hauts-Fonds | `SHALLOWS` | teal profond, brume basse | eau peu profonde, bassins de marée, flore dense, veine de verre |
| La Terrasse de Verre | `GLASS_TERRACE` | bleu ardoise, air sec | terrasses cristallines, corniches, vent, peu d'eau |
| La Galerie Profonde | `DEEP_GALLERY` | noir-vert, lumière minérale | cavité, eau profonde, chimiosynthèse, veines résonantes |

Pour chaque région : 1 ciel, 1 couche `far`, 1 `mid`, 1 `ridge`, 1 jeu de tuiles
de terrain, 1 couche de premier plan, 1 palette de particules, 1 brume.

Palette de base (à décliner) : Vide `#111D25`, Teal profond `#244A4B`,
Minéral `#77A99A`, Parchemin `#D5C9A9`, Ambre `#D68B53`.

## 7. Textures et éléments de terrain

Par biome, jeu de 512 × 512 tileable horizontalement :

- `ground-top` : surface humide, bord supérieur 128 px, raccord horizontal ;
- `ground-body` : masse rocheuse, strates ;
- `rim` : liseré de 512 × 64 suivant la courbe (tileable) ;
- `pool` : flaque/vase, 256 × 128, tileable ;
- `moss` : mousse minérale, décalque 256 × 256 ;
- `crack-01…04` : fissures orientables ;
- `rock-01…06` : blocs posés (ancre 0.5,1), 128 × 128 ;
- `water-shimmer` : 512 × 64, alpha, animable par défilement.

Contraintes : raccord sans couture sur les bords gauche/droit, pas de
transparence sur `ground-body`, contraste suffisant pour rester lisible en
`y ≈ 640`.

## 8. Composants morphologiques des organismes génératifs

Le rendu assemble des parties selon `SpeciesMorphology` :

```
bodyPlan ∈ { radial, stalk, crawler, filament, drift }
segments  1–14
symmetry  1–9
hue       0–1  (teinte appliquée par tint)
glow      0–1  (opacité de la couche additive)
appendages[] : { type, count, lengthCm }
```

Parties attendues :

- `core/` : `radial-center`, `stalk-bulb`, `crawler-head`, `drift-bell`, `filament-node` ;
- `segment/` : `segment-01…04` (segments répétés, de tailles décroissantes) ;
- `appendage/` : `tendril`, `fin`, `spore`, `leg`, `frond` (chacun 2 variantes) ;
- `glow/` : `organ-glow` (masque additif), `eye-glow`.

Chaque partie est blanche/neutre (grayscale) afin d'être teintée par la teinte
de l'espèce ; seules les parties `glow/` sont utilisées en mode additif.

## 9. Ancres et articulations des organismes

| Partie | Ancre | Pivot / articulation |
| --- | --- | --- |
| Racine | (0.5, 1.0) | base posée sur le sol |
| Segment | (0.5, 0.5) | connexion au segment précédent, rotation cumulée |
| Appendice tendril | (0.0, 1.0) | attache au corps, oscillation sinusoïdale |
| Appendice leg | (0.5, 0.0) | hanche en haut, cycle de marche |
| Appendice frond | (0.5, 1.0) | base sur le segment, balancement |
| Tête / bulbe | (0.5, 0.5) | rotation lente |
| Halo | (0.5, 0.5) | couche additive non pivotée |

Convention de pivot : chaque JSON de partie déclare `anchor {x,y}` et
`pivot {x,y}` normalisés (0–1). Le moteur compose : `position = parent + offset`,
`rotation = parentRotation + localRotation`.

## 10. Assets de la station scientifique

- `station/dome.png` (1024 × 512), `station/antenna.png`, `station/window-lit.png`,
  `station/landing-pad.png`, `station/instrument-rack.png`,
  `station/sample-locker.png`, `station/beacon.png` (clignotante, 2 frames),
  `station/airlock.png`.
- La station est posée à l'ancre (0.5, 1.0) ; les sous-éléments sont des
  enfants avec offsets documentés dans `station.json`.
- Variantes : état jour/nuit (fenêtres allumées), état endommagé (optionnel).

## 11. Équipements et instruments

`instruments/` : `scanner.png`, `seismometer.png`, `spectrometer.png`,
`luminometer.png`, `bioassay.png`, `resonance-scanner.png`,
`helmet-lamp.png`, `datapad.png`, `backpack.png`, `sample-vial.png`.

Chacun 128 × 128, ancre (0.5, 0.5), fond transparent, sans ombre. Les états
(actif/inactif) sont des variantes `-on` / `-off` ou obtenus par tint.

## 12. Conventions de transparence

- PNG-32 bits, alpha droit (straight alpha), fond **transparent**, pas de matte.
- Padding transparent de **8 px** minimum autour du sujet, 1 px de bleed.
- Pas d'ombre portée cuite dans le sprite : ombre séparée (`shadow`).
- Halos et lueurs dans une couche séparée (`glow`), utilisée en mode additif.
- Couleur en sRGB, pas d'interlacing, pas de profil ICC exotique.
- Pas de texte incrusté dans les images (texte = i18n).
- Export @2x, dimensions paires, aucun pixel semi-transparent parasite en bordure.

## 13. Arborescence et noms de fichiers attendus

```
static/art/
  manifest.json              ← index de livraison (clés ou chemins des fichiers fournis)
  character/explorer/explorer.png
  character/explorer/explorer.json
  backgrounds/shallows/sky.webp
  backgrounds/shallows/far.png
  backgrounds/shallows/mid.png
  backgrounds/shallows/ridge.png
  backgrounds/shallows/fog.png
  backgrounds/glass-terrace/sky.webp
  backgrounds/glass-terrace/{far,mid,ridge}.png
  backgrounds/deep-gallery/sky.webp
  backgrounds/deep-gallery/{far,mid,ridge}.png
  terrain/shallows/{ground-top,ground-body,rim,pool,moss}.png
  terrain/shallows/crack-01.png
  foreground/shallows/reeds.png
  organisms/radial/core-radial-center.png
  organisms/radial/segment-01.png
  organisms/appendage/tendril-01.png
  organisms/glow/organ-glow.png
  poi/shallows/{station,veyrite,lithara,auralis,koru,fault}.png
  station/dome.png
  instruments/scanner.png
  ui/{title-hero.webp,frame-panel,tab-active,glyph-scan}.png
```

Règles : minuscules, `kebab-case`, pas d'espaces ni d'accents, extension
explicite, suffixe `@2x` réservé aux variantes de densité (le manifeste
déclare la résolution), un dossier par catégorie.

## 14. Premier lot de production

Le sous-lot immédiatement exploitable pour un premier vertical slice visuel
(23 fichiers, ordre de production imposé) est spécifié dans
[`ART_ASSET_BATCH_01.md`](./ART_ASSET_BATCH_01.md).

## 15. Classification

**Indispensables (bloquants pour l'acceptation artistique)**
personnage + spritesheet ; fonds de parallaxe des 3 régions ; tuiles de terrain ;
POI des 6 sites ; station ; instruments principaux.

**Réutilisables**
halos, ombres, particules, décalques, glyphes UI, cadres 9-slice, parties
d'organismes, tuiles communes entre régions.

**Variations procédurales (jamais des assets fixes)**
morphologies d'espèces générées (assemblage + teinte + lueur), palettes
régionales, positions/taille des organismes, population, animations de
croissance, particules et brume, états de découverte.

## 16. Intégration PixiJS

- Registre typé : `src/lib/art/manifest.ts` (clé → chemin, type, dimensions,
  ancre, résolution, essentiel).
- Index de livraison : `static/art/manifest.json` liste les clés (ou chemins)
  fournis. Sans cet index, aucun asset n'est sondé (une seule requête, pas de
  bruit de 404). Avec l'index, seuls les fichiers livrés sont chargés.
- Chargeur : `src/lib/art/loader.ts` → `loadArt()` essaie chaque asset avec
  `Assets.load`, ne jette jamais, retourne `{ textures, animations, loaded,
  missing, essentialMissing }`.
- Utilisation :
  - fonds : `Sprite`/`TilingSprite` par couche, sinon rendu procédural ;
  - personnage : `AnimatedSprite` depuis `explorer.json`, sinon dessin procédural ;
  - organismes : assemblage de `Sprite` (ancres/pivots du §9) teintés, sinon
    morphologie procédurale ;
  - terrain : `TilingSprite` masqué par le polygone du sol + `rim` répété ;
  - POI/station : `Sprite` à l'ancre (0.5, 1), sinon art procédural.
- Règle de secours : `const tex = art.textures.get(key); if (tex) { … } else { procedural }`.
- Cycle de vie : les textures sont possédées par le cache global `Assets`.
  La scène ne détruit **jamais** les textures partagées (`app.destroy(true,
  { children: true, texture: false })`).
- Le statut des assets est exposé dans `data-art-loaded` / `data-art-missing`
  sur le conteneur de la scène pour la QA.
- Aucun asset ne doit être requis pour que la simulation, la génération ou les
  tests fonctionnent.
