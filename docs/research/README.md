# TabICL research archive

Use this archive to find earlier experiments, the conditions under which they ran, and the evidence behind each decision. New experiments follow [Milan-900-10min v1.2](../research-protocol.md). Historical scores retain their original definitions. Earlier studies used a 20/5/5-day split, scaling on the first 20 days, and macro MAPE. Version 1.2 uses all 30 days for scaling, overlapping validation and evaluation windows, and micro MAPE as the primary metric.

## Find a record

| What you want to find | Where to look |
| --- | --- |
| Earlier attempts at a similar question | [Prior attempts by problem](prior-attempts.md) |
| Titles and original numbers for records documented in detail | [Detailed record index](record-index.md) |
| Topics covered by the remaining records | [One-line descriptions of 519 records](remaining-records-summary.md) |
| Common experimental setup and revisions to cluster membership | [Records 643–773](gecos-0643-0773-summary.md) |
| Results with more clusters and subsequent residual models | [Records 774–829](gecos-0774-0829-summary.md) |
| Revised accuracy targets, conditional expert selection, and evaluation status | [Records 830–974](gecos-0830-0974-summary.md) |
| R30 evaluation, TabICLv2 corrections, and input comparisons | [Records 975–1439](gecos-0975-1439-summary.md) |
| Changes in research direction and subsequent corrections | [Research history](history.md) |
| Conditions to check before revisiting an experiment | [Open questions](open-questions.md) |
| Terminology and evaluation settings | [Glossary](glossary.md) |
| File provenance and the extent of the review | [Source catalog](catalog/README.md) and [reading notes by batch](reading-notes.md) |

## Archive coverage

The team finished organizing and publishing the index for original records 1–642 in [PR #157](https://github.com/2026-fall-capstone-design/mobile-network-traffic-forecasting/pull/157).

| Original record numbers | Coverage | Number of original records |
| --- | --- | ---: |
| 1–114, 633, 635–642 | Detailed records with links to sources and verification | 123 |
| 115–632, 634 | Original number and a one-line topic description | 519 |
| Total for records 1–642 | Each original number appears once across the two sets | 642 |

Four summaries cover the later research.

- [Records 643–773](gecos-0643-0773-summary.md) cover 131 entries in the October 17, 2026 report. The summary gives the main decisions, results, and outstanding questions. Verification of individual runs falls outside that summary.
- [Records 774–829](gecos-0774-0829-summary.md) cover 56 entries as of October 20, 2026. They include the completed cluster-count comparison, subsequent development, and comparisons still in progress at that date.
- [Records 830–974](gecos-0830-0974-summary.md) cover 145 entries as of October 23, 2026 at 09:47. They trace the change in accuracy targets and the validation gains from conditional expert selection. Final evaluation was pending at the time.
- [Records 975–1439](gecos-0975-1439-summary.md) cover 465 official entries. They document the final F01 evaluation, R30 forecast correction, verification of the accuracy targets, and the subsequent cluster and input comparisons.

The 155 detailed pages can each cover one or more original records, and some records span several pages. An `H` number identifies an archive review batch. Use the index to look up original record numbers. For the 519 entries listed by topic, the index establishes what each entry covers. It does not verify the full experiment.

## Planning an experiment

1. Look for the same question in the problem index, the 519 topic descriptions, and the later summaries for [643–773](gecos-0643-0773-summary.md), [774–829](gecos-0774-0829-summary.md), [830–974](gecos-0830-0974-summary.md), and [975–1439](gecos-0975-1439-summary.md).
2. Where a detailed record exists, read the input, training, selection, and evaluation conditions. Check for failed runs, corrections, and files that can be reused.
3. Document differences in cells, target boundaries, inputs, normalization, masks, aggregation, and seeds. Record the overlap between validation and evaluation and set `independent_test=false` for the common protocol.
4. Describe the new question and what will change in the [experiment log](../progress/README.md). Save results in the [team exchange format](../experiment-results.md).

A search can miss earlier work. Check whether each source reports a literature review, a recalculation from saved outputs, a new model run, or a result cited from another record.

## Evidence and archive history

The catalog links original paths, copies, hashes, and the material actually read. The inventory counted 48,149 entries and 16,326 distinct contents included in the archive. These are file inventory counts. [Inventory report](verification/inventory-2026-10-08.md)

The [original archive plan](../research-archive-plan.md) and [historical goal prompts](../research-archive-goal-prompt.md) explain how the archive was assembled. References to work in progress or planned follow-ups describe the status at the time. The 519 topic entries retain the level of detail listed above.
