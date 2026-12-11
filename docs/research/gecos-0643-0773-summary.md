# GECOS research summary for records 643–773

[Research archive](README.md) · [Next summary, records 774–829](gecos-0774-0829-summary.md) · [Detailed record index](record-index.md) · [Prior attempts by problem](prior-attempts.md) · [Evaluation protocol](../research-protocol.md)

The team's October 17, 2026 report introduced a common experiment for 900 cells and compared several ways to revise UPC cluster membership using TabICL. Some methods improved forecasts on small subsets. **At 900 cells, none had met the team's criterion for a meaningful gain over a strong baseline.** By record 773, training had started on a wider range of cluster counts. Final scores were pending.

The results below are those reported across 131 entries at the time. The original experiments used a 20/5/5-day split and reported macro MAPE. The later v1.2 protocol uses scaling over 30 days, overlapping validation and evaluation windows, and micro MAPE as its primary score. [Current evaluation protocol](../research-protocol.md)

## Main results

| Records | Experiment and finding |
| --- | --- |
| 644–654 | **Reference selection and transfer with Chronos2.** Selecting reference series with UPC did not consistently meet the predefined criteria, so the team dropped this approach as its main accuracy claim. |
| 683 and 691–707 | **Data recovery and common setup.** The team recovered 34,104 source files and verified their hashes. It fixed the 900-cell, ten-minute setup with 20 days for training, five for validation, and five for evaluation. Differences remained between the paper, the supplied code, and the team's reconstruction. |
| 708 and 737 | **900-cell comparison.** Mean evaluation MAPE across three seeds was 22.99% for U20, 34.24% for U14, 25.83% for T1, and 27.44% for T2. Revising U14 membership with TabICL improved on U14. U20 had the lowest error among the four, including on a separate validation interval. Scores varied substantially by seed. |
| 712, 723–730, 745, and 757 | **32-cell comparisons.** Joint membership learning, reassignment, and swaps produced gains. A single pooled model and random groups matched by size explained much of the improvement. The incremental gain over strong controls fell below the adoption threshold. |
| 714, 720, 736, 742, and 750–766 | **Membership scores versus performance after retraining.** A surrogate with lower forecast error often ranked candidate groupings differently from the final RCTL. Some gains estimated from frozen predictions became losses after retraining. Both the grouping and the model's training history affected the outcome. |
| 767, 770, and 772 | **C9 reassignment at 900 cells.** Development validation MAPE for one seed was 10.0551% for C9, 10.0537% for U20, and 10.0214% for size-matched random groups. Both controls had lower error than C9. Selecting among saved predictions after the fact does not establish an upper bound for retraining with new memberships. |
| 731, 738, and 773 | **Increasing the cluster count.** The team specified 54 configurations and 288 new training runs to compare the existing method, normalized relation scores, and size-matched random groups at K = 2, 4, and 8. It checked the setup and started training. Final comparisons appear in the [next summary](gecos-0774-0829-summary.md), alongside the autoregressive and shared-residual follow-ups and the status of the unfinished D62 comparison. |

UPC assigns cells to initial clusters using temporal patterns. RCTL is the forecaster trained on data pooled within each cluster. U20 and U14 use UPC assignments derived from the first 20 and 14 days, respectively. T1 and T2 revise U14 using TabICL relation scores. K denotes the number of clusters.

The MAPE reported here averages percentage errors over positive targets in the original units within each cell, then weights cells equally. Record 708 evaluated days 26–30 using seeds 53, 54, and 55. The C9 results use seed 53 on development validation days 21–25. The windows and seed counts differ. An exposure audit found overlap between the Milan data and earlier training or predictions, so days 21–30 had already been seen during development.

## Questions at the end of this period

The team wanted to know whether more clusters improve forecasting and whether TabICL selects better groups than simple controls at the same cluster count and sizes.

- Complete the cluster-count experiment and compare each method with controls matched for K and group size.
- Choose confirmation data separate from the previously used Milan window. Abilene was a candidate, and its evaluation setup still needed verification.
- Validate statistical procedures that account for dependence across time and cells. Adoption required at least a 3% relative MAPE improvement over U20 and strong controls, plus checks across seeds, confirmation on separate data, and the MAE and cost criteria.

These were the source report's criteria and next steps. New team experiments document their conditions in the [evaluation protocol](../research-protocol.md) and [experiment log](../progress/README.md).

## Source and coverage

The source is the team's Word report *GECOS research records 643–773*, dated October 17, 2026. Most of the work took place October 11–16. The document ID is `1e284871d99c4ae481dfc694a6e00821` and its SHA-256 is `955a51e71c1a525dfffe17caf9c10b507cdf04727ca44dfe884fa663480564e6`. The [original source citation](https://github.com/2026-fall-capstone-design/mobile-network-traffic-forecasting/blob/03d438d3c18c90ae9961e9684aa5b82f5d4c49e4/docs/research/gecos-0643-0773-summary.md#L47-L54) preserves the exact filename.

The archive review covered the source narrative and all 131 numbered summaries. It reports the key findings without publishing the original Word file, individual internal records, or executables. The review did not independently rerun the experiments. [Coverage of the earlier archive, records 1–642](README.md#archive-coverage)
