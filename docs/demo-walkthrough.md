# Demo walkthrough (3–5 minutes)

For judges and reviewers. No developer intervention required beyond opening the
app.

## 1. Title (20 s)

Open the app. The Resonant Basin is visible behind the title. Note the world
parameters (`0.91 g · 1.06 bar · 29 h day`) and choose **New Expedition**.

## 2. Explore the Shallows (60 s)

The PixiJS scene shows the station, the Glass Vein, Amber Crust, Lumen Roots,
the Grazing Hollow and a sealed fault. Click the Glass Vein → inspect → scan
with the **seismometer** (a 7.83 Hz line appears) and the **spectrometer**.
Click Lumen Roots → scan → **collect a specimen**. Watch energy and sample
capacity change in the HUD.

## 3. Laboratory (60 s)

Open **Laboratory**. Run **E002** at 7.83 Hz: luminescence rises and latency
falls. Run **E003** at 7.83 Hz: the chart shows vibration effect ≫ light effect.
Change the frequency to 3 Hz and re-run to see the response collapse. Compare
two runs in the right column.

## 4. Hypothesis (60 s)

Open **Field Journal → Hypotheses**. Write your own question and hypothesis
("Veyrite resonance drives Auralis light, not ambient light"). Link the E002 and
E003 runs as supporting evidence. The state moves to **SUPPORTED**. Press
**Validate discovery** once the evidence predicate is satisfied: the
deterministic engine validates the discovery and unlocks the **Resonance
Scanner**.

## 5. NOVA (45 s)

Open **NOVA** in the expedition. The panel shows the assembled dossier: record
count, archive coverage and the estimated context size. Run the investigation.
NOVA returns an evidence-grounded insight: claims are labelled
observation/inference/hypothesis and cite resolvable record ids. Unsupported
citations, if any, are removed and reported. Try a follow-up on the same
dossier.

## 6. The payoff (30 s)

Return to the Shallows. The fault now accepts the **Resonance Scanner**: a
coherent 7.83 Hz signal and a new destination beyond the Shallows appear on the
regional map.

## 7. Why long context (60 s)

Open **Long-context Evaluation**. Run the three modes (or use the saved results
in `docs/evaluation/`). The full dossier is ~391k provider input tokens; the
retrieval and reduced baselines are ~17k. The full run cites all four key
records, both instrument faults and the bench experiment; the baselines cite
none. See `docs/evaluation/README.md` for the honest limitations.
