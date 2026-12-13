# Audit V1 → V2

Date : 2026-12-13. Référentiel : les quatre documents Genesis 2.0 du projet
Linear et les 26 tickets [V2]. Les anciens tickets Done ne sont **pas** une
preuve de conformité V2.

## 1. État vérifié du repository

- `/Volumes/T7 Shield/Personal/genesis`, branche `main`, remote
  `https://github.com/mikefol548/genesis.git`, identité GitHub active
  `mikefol548`. Aucune infrastructure Lovelace.
- Stack : SvelteKit 3.2, Svelte 5.57 (runes), TypeScript strict, Vite 8,
  PixiJS 8.23, Drizzle ORM + D1, Vitest 5, Playwright, adapter-cloudflare 10.
- Baseline 2026-12-13 : `npm run check` 0 erreur, 41 tests unitaires OK,
  build Cloudflare OK, E2E premier parcours existant OK avant refonte.

## 2. Réutilisable tel quel

| Composant | Chemin | État |
| --- | --- | --- |
| Contrats de base | `src/lib/domain/types.ts` | à versionner V2 |
| Moteur de résonance Veyrite | `src/lib/sim/resonance.ts` | réutilisé comme mécanisme |
| Réponses organismes | `src/lib/sim/organisms.ts` | réutilisé comme mécanisme |
| Exécution d'expériences | `src/lib/sim/experiments.ts` | conservé, étendu par protocoles libres |
| Observations / prélèvements | `src/lib/services/observations.ts` | réutilisé |
| Machine à hypothèses | `src/lib/knowledge/hypotheses.ts` | réutilisé, à réviser |
| Session + dossier append-only | `src/lib/game/session.ts` | à versionner V2 |
| Archive Kestrel + assemblage contexte | `src/lib/dossier/*` | réutilisé |
| Adaptateur Savant | `src/lib/server/savant.ts` | réutilisé, rôles à séparer |
| Schéma D1 | `src/lib/server/db/*` | migrations V2 à ajouter |
| Scène latérale Pixi + avatar | `src/lib/pixi/ShallowsScene.ts` | réutilisé, rendu modulaire à ajouter |
| i18n FR/EN | `src/lib/i18n/*` | partiel, à compléter |

## 3. À remplacer ou dépasser

| V1 | Écart V2 | Ticket |
| --- | --- | --- |
| 6 POI fixes dans une seule région | régions multiples, géographie persistante | ANA-293, ANA-299 |
| 3 organismes statiques | individus/populations, cycle de vie, évolution, niches | ANA-291, ANA-294 |
| Pas de génération runtime | générateur Savant d'espèces validé et persistant | ANA-292 |
| 3 expériences figées | protocoles composables libres | ANA-92 |
| Pas d'invention | atelier blueprint + intégration équipement | ANA-95 |
| Rôle Savant unique | NOVA / générateur strictement séparés | ANA-289 |
| i18n partiel | FR/EN intégral, toggle persistant | ANA-301 |
| Pas d'audio | ambiance, signatures biologiques, réglages | ANA-88 |
| Rendu partiellement procédural | rendu modulaire d'entités générées | ANA-298 |
| Évaluation 1 question | questions multiples, holdout, cas non résolvables, RAG compétent | ANA-99 |

## 4. Ordre d'exécution retenu (dépendances)

1. **M0** contrats V2 versionnés, audit, séparation des rôles Savant, migration D1.
2. **M1** grammaire de mécanismes → écologie → régions → rendu modulaire →
   génération d'espèces Savant → évolution/niches → stations.
3. **M2** carte/transitions, HUD/onboarding, i18n, audio, rendu modulaire.
4. **M3** protocoles libres, journal/codex révisables, atelier d'invention.
5. **M4** dossier cumulatif, NOVA investigation/conception, évaluation comparative.
6. **M5** intégration E2E, QA visuelle/audio, démo, déploiement personnel.

## 5. Contraintes de migration

- Les sauvegardes V1 (clé `genesis.expedition.v1`) restent lisibles : la version
  de session est incrémentée et un désérialiseur V2 accepte les champs V2
  optionnels.
- Les migrations D1 sont additives (`ALTER TABLE` / nouvelles tables).
- Aucun secret dans le dépôt ; `SUBQ_API_KEY` reste côté serveur.
- Le World Engine reste la seule autorité ; ni NOVA ni le générateur ne
  produisent un résultat expérimental ou une loi du monde.
