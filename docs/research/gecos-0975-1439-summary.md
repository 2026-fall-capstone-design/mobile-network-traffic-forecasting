# GECOS research summary for records 975–1439

[Research archive](README.md) · [Previous summary, records 830–974](gecos-0830-0974-summary.md) · [Evaluation protocol](../research-protocol.md)

After completing the expert-selection experiment begun in records 830–974, the team combined RCTL forecasts from several groupings of the same cells and used TabICLv2 to correct the combined forecast. On the R30 evaluation, **micro MAPE fell from the retrained baseline of 11.0544% to 8.9497%, a 19.04% relative reduction**. The final check confirmed both numerical targets set for that stage.

## How the model developed

| Records | Experiment and result |
| --- | --- |
| 975 | **Final expert-selection evaluation.** The candidate used TabICLv2 quantiles to choose an RCTL expert. Macro MAPE fell from 22.9913% for the UPC baseline to 20.0679%, which was still above the absolute target for that stage. |
| 997–1037 | **R30 baseline and RCTL forecast combination.** The team switched to R30 and retrained the two-cluster RCTL baseline with three seeds. The mean of the three individual micro MAPE scores was 11.0544%. Combining RCTL forecasts from four cell groupings yielded 10.5438%. |
| 1137–1183 | **TabICLv2 corrections and more historical examples.** Correcting RCTL forecasts with TabICLv2 yielded 10.0159%. Increasing the number of historical correction examples from the same cell from 856 to 2,864 and blending that correction with the existing one reduced micro MAPE to 9.8335%. |
| 1356–1428 | **Further training, forecast blending, and a common offset.** The team refined how it selected corrections and blended forecasts from pretrained and further-trained TabICLv2. Subtracting a single validation-selected offset from all forecasts reduced micro MAPE from 9.6346% to 8.9497%. Record 1428 verified both numerical targets. |
| 1429–1439 | **Cluster and input comparisons after reaching the targets.** In the RCTL comparison, training on all cells together with calendar inputs (N12) gave the lowest two-seed mean MAPE. A separate comparison held the final RCTL backbone fixed and used a single seed configuration. TabICLv2 achieved 8.9497%, 8.9643%, and 9.4261% MAPE with 17, 12, and 8 inputs, respectively. |

## Interpreting the scores

Record 975 reports macro MAPE on a 20/5/5-day split. R30 reports micro MAPE with normalization fitted over all 30 days. Compare each result with the baseline for its own protocol.

A few low-activity cells accounted for much of the MAPE reduction from the common offset. MAE increased slightly after the offset. The R30 validation and evaluation windows overlap, so performance on a separate period remains an open question. [Evaluation protocol](../research-protocol.md)

This summary covers 465 entries in the official research log through November 5, 2026, using the main results and their verification records.
