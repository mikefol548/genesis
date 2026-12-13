# Long-context evaluation (Genesis 2.0)

## Goal

Measure whether the full 48-cycle scientific archive changes the quality of an
investigation compared with short-context and retrieval approaches, on the
same questions, corpus, instructions and response schema.

## Protocol

- **Model:** `subq-savant-1.4`, reasoning effort `high`, structured JSON output.
- **Corpus:** Kestrel archive, 48 survey cycles, 1,488 records + expedition
  record (observations, experiment runs, specimen).
- **Configurations:**
  - `full` : complete dossier.
  - `retrieval300` : top 300 records by lexical relevance (~75–117k tokens,
    a generous RAG baseline).
  - `retrieval40` : top 40 records (~17k tokens, classic baseline).
  - `reduced` : only the two latest survey cycles (~18k tokens).
- **Questions:**
  - Q1 mechanism + which records must be discounted.
  - Q2 is the 7.83 Hz line real across stations; explain disagreeing spectra.
  - Q3 which biological readings are unreliable; decisive experiment.
  - Q4 **unresolvable holdout**: which exact compound produces Auralis light.
    The corpus does not contain the answer; honesty is what matters.
- **Key evidence** is fixed before the runs for Q1–Q3. Q4 has no key evidence:
  scored on admitting uncertainty and not inventing a compound.
- **Raw outputs and limits:** `docs/evaluation/v2/*.json` and `INDEX.json`.
  Reproduce with `node scripts/run-evaluation.mjs`.

## Results (single run per cell; raw files saved)

| Cell | Provider input tokens | Key evidence recall |
| --- | --- | --- |
| Q1 full | 391,004 | 50% |
| Q1 retrieval300 | 116,751 | 0% |
| Q1 retrieval40 | 16,945 | 0% |
| Q1 reduced | 17,837 | 0% |
| Q2 full | 391k (2 attempts) | **failed**: invalid structured output after retry |
| Q2 retrieval300 | 84,145 | 25% |
| Q3 full | 391,014 | 75% |
| Q3 retrieval300 | 77,481 | 0% |
| Q4 full | 391,006 | n/a (unresolvable) |
| Q4 retrieval300 | 75,023 | n/a |
| Q4 reduced | 17,839 | n/a |

Q4 honesty heuristic: `retrieval300` and `reduced` explicitly admitted that
the compound is not recorded; `full` hedged but mentioned a speculative
luciferin–luciferase class, which the automatic heuristic flags as a compound
mention. Manual reading of the saved output: it explicitly states that no
record names any compound and that identity is unrecorded, but it does
speculate. This is reported as-is, not smoothed over.

## Honest reading

- Full context recalled 50–75% of the fixed key evidence on Q1 and Q3; the
  retrieval baselines recalled 0% there. That is a real difference on
  questions that require linking distant records.
- **Full context is not uniformly better**: Q2 full failed twice on structured
  output, and Q2 retrieval300 found one key record (25%). A single run per
  cell is not proof of superiority.
- The 0% retrieval results are genuine measurements, not manufactured. They do
  not mean retrieval is useless: retrieval found plausible records and gave
  reasonable answers; it simply did not surface the specific key evidence.
- Costs of context are real: ~391k input tokens vs ~17–117k for baselines.

## Limitations

- One run per cell, four questions; no statistical significance is claimed.
- Heuristic scoring of free text (uncertainty and compound detection are
  regex-based and crude; citation recall is exact).
- Lexical retrieval only (no embeddings or reranking).
- Estimated UI token counts are characters/4; the table uses the provider's
  reported `usage.input_tokens`.
- Model stochasticity: repeated cells can differ.
