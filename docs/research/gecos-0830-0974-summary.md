# GECOS research summary for records 830–974

[Research archive](README.md) · [Records 774–829](gecos-0774-0829-summary.md) · [Records 975–1439](gecos-0975-1439-summary.md) · [Evaluation protocol](../research-protocol.md)

**Using TabICLv2 quantiles to select an RCTL expert improved validation forecasts across 900 cells.** Relative to averaging three UPC seed forecasts, MAPE fell from **10.0246% to 9.7675%** and MAE from **31.4593 to 30.8084**. At the source report's cutoff, October 23, 2026 at 09:47, the candidate was fixed and final evaluation was in progress. [Completed evaluation in record 975](gecos-0975-1439-summary.md)

The source covers 145 official records. Its scores use the historical 20/5/5-day split and macro MAPE. The later v1.2 protocol uses a full-month scaler, overlapping validation and evaluation windows, and micro MAPE as the primary score. [Current protocol](../research-protocol.md)

## Main results

| Records | Experiment and finding |
| --- | --- |
| 830–859 | **Estimating performance after retraining.** D62 failed its fidelity check for extrapolating the full training state. Residual sharing, surrogate membership selection, and synthetic support all produced cases where a better surrogate objective did not improve the final RCTL. |
| 860–936 | **Representations, conditioning, training changes, and repeatability.** The autoregressive and residual combination improved on autoregression alone, but did not consistently outperform a strong plain RCTL. Some small improvements reversed in a fresh run with the same seed and specification. |
| 937–955 | **Subset selection and training exposure.** Restricting evaluation to 32 cells reversed some rankings. Giving small clusters more training reduced a large error gap in a diagnostic run. Under common training conditions at 900 cells, C42 improved MAPE over UPC by only 0.2532% in relative terms. |
| 956 | **Revised research objective.** The team made 900-cell forecast accuracy the objective and dropped the previous novelty and overall cost requirements. It kept the fixed RCTL architecture, common training conditions, and use of clustering. The exact roles of UPC and TabICLv2 could change. The earlier novelty, 3% improvement, and twofold cost criteria belong to the previous stage. |
| 957–966 | **Ensembles and more TabICLv2 inference members.** The team ensembled saved models, increased TabICLv2 inference members from 1 to 8, and trained 18 downstream RCTL models. The UPC baseline with the same forecast averaging still had lower validation error. |
| 967–971 and 973 | **Conditional expert selection.** Quantile-based selection reached 9.7675% validation MAPE, a reported 2.5646% relative improvement over averaging the UPC forecasts. It improved on the baseline in 887 of 900 cells and on all five validation days. |
| 972 and 974 | **Freezing the candidate for final evaluation.** The team locked the best validation candidate and started F01 evaluation. Changing the order of averaging quantiles and risk changed expert choices. The effect on forecast accuracy was still untested at this point. |

The candidate used two experts from UPC K2 and four from Tab K4. Each expert averaged predictions from three seeds, for 18 fitted RCTL models. TabICLv2 used historical q16 features to select an expert for each cell and timestamp. RCTL produced the final forecast using its fixed architecture and q8 input.

## Evaluation and remaining work

All runs used Milan900, with November 1–20 for training, November 21–25 for validation, and November 26–30 for the previously seen evaluation window. Macro MAPE averages percentage errors on positive original-scale targets per cell and weights eligible cells equally.

- **Validation and evaluation.** The 9.7675% figure applies to November 21–25. The baseline of 22.9913% applies to November 26–30. Use a baseline from the same window when calculating improvement.
- **Accuracy targets.** The revised objective required at least a 5% relative reduction in evaluation MAPE from the reimplemented baseline and a separate absolute target of 9.5%.
- **Averaging and expert selection.** Report the mean of the individual seed errors as well as the score obtained by averaging the UPC forecasts before evaluation. The source report's separate read-only check gave 21.3329% for the latter.

At the reporting cutoff, the team still needed to check both targets on the completed F01 evaluation and test the risk-aggregation variants in record 974. Gains reported here are relative to the common reimplementation. They do not establish exact reproduction of the original paper. [Subsequent results](gecos-0975-1439-summary.md) · [Experiment log](../progress/README.md)

## Source and coverage

The team reviewed the full Word report *GECOS research records 830–974* and its 145 numbered summaries. Its SHA-256 is `53529a1dc66e9d0ea4e399bb749ef6d8dbad821f1ff047335f3bcf0c9a4bc474`. This page reports the source's findings without publishing the individual internal records or executables. [Download page for the source report](https://chatgpt.com/space/page_6acd8cd2639081919d26fd43ad286533) · [Earlier archive coverage](README.md#archive-coverage)
