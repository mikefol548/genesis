# Long-context evaluation

## Why

Genesis is built around a scientific dossier that spans an entire survey
history. The question is not whether a model can read a lot of text, but
whether the *complete* record changes the quality of a scientific conclusion
compared to a conventional short-context or retrieval pipeline.

## Protocol

- **Question (identical for every mode):**
  > What drives Auralis luminescence, and which archive records must be
  > discounted before answering? Propose the decisive experiment.
- **Model:** `subq-savant-1.4` (SubQ Savant 1.4), reasoning effort `high`,
  structured JSON output, same instructions for every mode.
- **Dossier:** the Kestrel Survey Archive (48 survey cycles × 6 stations,
  1,488 records) plus the expedition record (observations, two experiment runs,
  a specimen).
- **Modes:**
  - `full` — every player-accessible record.
  - `retrieval` — top 40 archive records by lexical relevance to the question
    (plus the expedition record). This is a reasonable keyword-retrieval
    baseline, not a strawman.
  - `reduced` — only the two most recent survey cycles.
- **Key evidence set, fixed before the runs:**
  - `ARC-M07K2F` — K2 seismometer gain fault (cycles 4–6)
  - `ARC-M11K4F` — K4 bio-enclosure light leak (cycles 9–10)
  - `ARC-L02K1` — bench test: vibration evokes luminescence, light does not
  - `ARC-S01K101` — nominal seismometer spectrum containing the 7.83 Hz line
- **Scoring:** recall of key evidence among cited record ids (citations are
  resolved and checked against the assembled dossier), heuristic presence of
  the two documented instrument faults, count of unsupported citations, and
  whether the proposed experiment isolates light from vibration near resonance.
- **Reproduce:** `node scripts/run-evaluation.mjs` against a running server
  (`npm run dev`) with `SUBQ_API_KEY` configured. Raw output:
  [`results.json`](./results.json).

## Results (one run per mode, saved verbatim)

| Metric | Full | Retrieval (40 records) | Reduced (2 cycles) |
| --- | --- | --- | --- |
| Provider input tokens | **391,004** | 16,945 | 17,837 |
| Dossier records | 1,493 | 45 | 67 |
| Archive coverage | 100% | 2.7% | 4.2% |
| Key evidence recall | **100%** | 0% | 0% |
| Gain fault recognized | yes | no | yes |
| Light leak recognized | yes | yes | yes |
| Unsupported citations | 1 | 4 | 0 |
| Latency | 74.9 s | 77.2 s | 98.9 s |

The full-context run cited all four key records, including both fault ledgers
and the nominal seismic line that makes the fault windows interpretable. Both
baselines produced plausible-sounding answers, but neither cited a single key
record: with 2.7–4.2% of the archive they could not connect distant records.

## Limitations (honest)

- **One run per mode, one question.** This is a demonstration, not a
  statistically significant study. No significance claim is made.
- Scoring of free text is partly heuristic (fault recognition is keyword
  based); citation recall is exact and not heuristic.
- The retrieval baseline is lexical (no embeddings, no reranking). A stronger
  retriever could close part of the gap.
- The reduced baseline still mentions the documented faults because mission
  reports summarize them; it simply cannot cite the underlying records.
- Token counts in the UI before a run are estimates (characters/4); the table
  above uses the provider's reported usage (`usage.input_tokens`), which is
  authoritative.
- The full run reported 390,912 cached input tokens. Latency was not worse
  for the full dossier than for the baselines (74.9 s vs 77.2 s and 98.9 s):
  with caching, time is dominated by reasoning rather than by context size.
  This is one observation, not a performance guarantee.

## What this demonstrates

The value of long context here is not "more text". It is that the answer
depends on *relationships between distant records*: a fault ledger from cycle
7 changes the interpretation of spectra from cycles 4–6; a gasket repair from
cycle 11 retracts bio records from cycles 9–10. A pipeline that retrieves
records by similarity to the question systematically misses records whose
relevance is only visible in relation to other records.
