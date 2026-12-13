# Game design

## Fantasy

You are the first scientist on Veyra. Nothing is explained by a narrator. The
world has rules, and your instruments are imperfect windows onto them.

## Core loop (10–15 minutes for the first expedition)

1. **Arrival** at Field Station Meridian.
2. **Explore** the Shallows: six points of interest, each a PixiJS-interactive
   site (station, Veyrite vein, Lithara crust, Auralis grove, Koru hollow, sealed fault).
3. **Observe** with instruments: multispectral scanner, seismometer,
   spectrometer, luminometer, bioassay. Each scan costs energy and produces an
   immutable observation with uncertainty and provenance.
4. **Sample** specimens: limited capacity, energy cost.
5. **Experiment** in the laboratory: choose parameters, run, inspect charts,
   compare runs.
6. **Hypothesize** in your own words; attach supporting or contradicting evidence.
7. **Consult NOVA** (optional) for a critique grounded in the dossier.
8. **Validate** when the evidence predicate is met: discovery + Resonance
   Scanner unlock.
9. **Continue**: the scanner reveals a coherent 7.83 Hz signal and a new
   destination beyond the Shallows.

## Progression

Knowledge states are explicit and visible: `open → supported → validated`
(or `invalidated`). The codex reveals organism fields only as evidence is
acquired. The knowledge graph shows only discovered links, distinguishing
observed, suspected, hypothesized, validated and weakened relationships.

## Constraints

- Equipment energy (scans, samples, experiments) recharges at the station.
- Sample capacity (6).
- No hunger, thirst, combat or death loop. Always a safe return to the station.

## NOVA

NOVA is a contextual research layer, not the navigation surface. She provides
insight cards, competing explanations, missing information, suggested
experiments and clickable evidence. She cannot run experiments or change state.
The player can accept, ignore or investigate suggestions.

## Art direction

"Science-fiction natural history": void `#111D25`, deep teal `#244A4B`,
mineral `#77A99A`, parchment `#D5C9A9`, amber `#D68B53`. Serif display type for
the naturalist voice, monospace for instrument data, hairline rules and corner
ticks instead of glassy cards. Original SVG organisms and procedurally drawn
PixiJS environment layers.

## MVP world

- Planet: Veyra.
- Biome: The Shallows.
- Secondary destination: The Deep Resonance Gallery (revealed by the scanner).
- Organisms: Lithara (BIO-001), Auralis (BIO-002), Koru (BIO-003).
- Phenomena: the Resonance Cycle / Veyrite piezoelectric coupling.
- Experiments: E001, E002, E003.
- Technology: Resonance Scanner.
