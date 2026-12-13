# The Veyra World Engine

Version 1.0.0. Fictional science for a game, but internally consistent and
deterministic. All values are computed from explicit inputs; nothing uses
`Math.random()` or wall-clock time.

## World parameters (hidden ground truth)

| Parameter | Value |
| --- | --- |
| Gravity | 0.91 g |
| Atmospheric pressure | 1.06 bar |
| Day length | 29 h |
| Basin temperature | 6–28 °C |
| Terrain | basaltic glass, Veyrite veins, shallow water |

Seed `1337` initializes the Shallows. Veyrite's natural frequency is
**7.83 Hz** with quality factor **Q = 6.5** at the Glass Vein. The planetary
resonance is modulated by the tide phase.

## Veyrite mechano-electric response

A driven damped oscillator:

```
r  = f / f0
M(f) = 1 / sqrt((1 - r²)² + (r/Q)²)      magnification
X    = A · M                              peak displacement [mm]
V    = g · X · L · E                      voltage [V]
I    = V / R · 1000                       current [µA], R in kΩ
Iₙ   = M / Q                              normalized intensity, 0…1
ΔT   = 0.0018 · V² · (t / 60)             heating [°C]
```

- `A` drive amplitude [mm], `f` drive frequency [Hz]
- `g` piezoelectric gain [V/mm] (hidden, ~0.92 at the Glass Vein)
- `L = 1 + 0.45 · biofilmCoverage` (Lithara coupling)
- `E` environmental factor: `(1 + 0.0035·(T−17.2)) · (1 − 0.05·(P−1.06)) · (1 + 0.1·waterSaturation)`
- `R` electrical resistance [kΩ] (47 at the Glass Vein)
- Half-power band: `|f − f0| ≤ f0/(2Q)` ≈ 0.60 Hz.

At resonance `M = Q`, so intensity is exactly 1.

## Organism response

```
Auralis luminescence [lux] = baseline + gain · Iⁿ · max(0.25, 1 − 0.55·ambientLux/8000)   n = 1.5
Koru activity [0…1]       = 0.15 + 0.85 · (1 − e^(−L/1.2)) · dependence − startle·I·0.6
```

`ambientLux` is an environmental input (0–8000). Hidden traits: `gain`,
`baseline`, `dependence`, `startle`.

## Experiments

| Code | Parameters | Purpose |
| --- | --- | --- |
| E001 | frequency 2–20 Hz, amplitude 0.5–5 mm, duration 5–60 s | locate the resonance peak and electrical response |
| E002 | frequency 2–20 Hz, amplitude 0.5–5 mm, ambient light 0–100% | Auralis response, latency, saturation |
| E003 | frequency 2–20 Hz, amplitude 0.5–5 mm, light 0–100% | four crossed conditions: baseline, vibration only, light only, both |

E003 reports `vibrationEffectLux`, `lightEffectLux` and `interactionLux`. At
resonance the vibration effect is >0.35 lux while the light effect is <65% of
it; off resonance the vibration effect is small. This is what makes the
discovery predicate falsifiable.

## Discovery predicate (deterministic)

A hypothesis in the `supported` state validates only if its linked evidence
contains:

1. an E002 run with `resonanceIntensity ≥ 0.45`, and
2. an E003 run with `vibrationEffectLux > 0.35` and
   `|lightEffectLux| < 0.65 · vibrationEffectLux`.

Validation creates discovery `DISC-001` and unlocks the Resonance Scanner.
No model output participates in this rule.

## Measurement uncertainty

Every observation is `true value + deterministic noise`, with the noise
derived from `hash(seed, key, sequence)` and bounded by a relative uncertainty
(0.4–12% depending on the instrument). Hidden values are never returned
directly; they are always transformed into a measured quantity.

## Determinism contract

`same seed + same world state + same parameters + same action sequence ⇒
identical output`. Observations include a monotonic sequence number and
provenance (`simVersion`, `worldSeed`, instrument, procedure). Tests cover
repeated scans, repeated experiments and different seeds.

## Units

mm, Hz, V, µA, kΩ, °C, bar, g, lux, nm, %, s, degrees, n.u. (normalized units).
