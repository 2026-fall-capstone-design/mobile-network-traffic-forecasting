# GECOS research summary for records 774–829

[Research archive](README.md) · [Records 643–773](gecos-0643-0773-summary.md) · [Records 830–974](gecos-0830-0974-summary.md) · [Evaluation protocol](../research-protocol.md)

The team finished the **900-cell cluster-count experiment** prepared in record 773. The existing U20 baseline had lower validation error than all 18 new configurations. Combining per-cell autoregression with a shared residual model later improved on autoregression alone, but simple controls remained competitive. Choosing new memberships, compressing the training data, and sharing weights had yet to demonstrate an additional benefit. The D62 comparison stopped at its RAM limit.

This summary reflects the 56 entries in the team's report as of October 20, 2026 at 14:36. The scores use the original 20/5/5-day split and macro MAPE. Version 1.2 uses a full-month scaler, overlapping validation and evaluation windows, and micro MAPE as the primary score. [Current evaluation protocol](../research-protocol.md)

## Main results

| Records | Experiment and finding |
| --- | --- |
| 774–804 | **Confirmation data, statistics, and surrogate scores.** The team obtained candidate CESNET and Abilene data. An independent setup and confirmation of no prior exposure were still pending. Simple selection using stored predictions performed worse than U20. Gradients and short training runs also proved limited as proxies for full retraining. |
| 805 | **Cluster-count comparison.** At K = 2, 4, and 8, none of the 18 new configurations beat U20 K2's validation MAPE of 10.0458%. The best new configuration, T2 K4, scored 10.0631%. The team kept the existing method and treated the previously viewed evaluation period as development evidence. |
| 806–809 | **Gradient-based and dynamic assignment.** The gradient-based approach either selected the same memberships as a simple control or exceeded the preset cost limit. Input-dependent assignment had higher forecast error than the existing U14 grouping. |
| 810–813 | **Per-cell autoregression and a shared residual model.** Development MAPE fell from 12.0279% for autoregression alone to 10.8577% for combination C11. Size-matched random groups (C12) scored 10.4597%, leaving the contribution of the grouping rule unresolved. |
| 814–823 | **Membership and training-data changes.** The proposed memberships and compressed data performed worse than their controls. Separating training data from the cells receiving forecasts produced a 0.3041% relative improvement, below the 3% criterion. Better surrogate scores did not consistently predict better forecasts. |
| 824–825 | **Sharing the first three RCTL blocks.** Parameter count fell from 433,346 to 333,442, but MAPE increased by 10.32% relative to separate models. Error rose in 30 of 32 cells. An overall cost advantage remained unconfirmed. |
| 826–829 | **Approximating the full training response.** D62 considered weights, Adam optimizer state, per-cluster batch normalization, training order, and checkpoint selection. A RAM safeguard stopped the run after some paths completed. The team implemented and checked persistent records for resuming it. |

## Conditions and open questions

AR denotes per-cell autoregression. RCTL is a neural forecaster shared by cells within a cluster, K is the number of clusters, and BN denotes batch normalization. Macro MAPE averages absolute percentage errors on positive original-scale targets within each cell and gives each eligible cell equal weight. A relative percentage change and a percentage-point change measure different quantities.

The 900-cell K01 experiment trained on November 1–20, validated on November 21–25, and evaluated on the previously seen November 26–30 window with seeds 53, 54, and 55. Most subsequent development runs used 32 cells and seed 53, trained on November 1–14, and used November 15–20 for selection and checks. Compare scores within their respective setups. Repeated use of the same period limits independent confirmation.

At the end of the reporting period, the team planned to finish the remaining D62 paths and check the approximation against full training. It also planned to test whether changing group membership or the extent of residual sharing added value over strong controls, and to finalize independent confirmation data and statistical methods. Adoption depended on accuracy, MAE, performance across seeds, and total cost. The underlying question was how accurately the team could predict the error and cost of sharing or specializing model components after training and selection. [Experiment log](../progress/README.md) · [Next results, including D62](gecos-0830-0974-summary.md)

## Source and coverage

The Word report *GECOS research records 774–829* covers 56 official entries. Its SHA-256 is `389d3b5a39f89a46ffdb6ccd3a71adec60cc320a7d79e280c2e80786abdb9ac5`. The team reviewed the complete report and summarized its findings. It did not independently rerun each experiment or publish the internal executables. [Original source citation](https://github.com/2026-fall-capstone-design/mobile-network-traffic-forecasting/blob/03d438d3c18c90ae9961e9684aa5b82f5d4c49e4/docs/research/gecos-0774-0829-summary.md) · [Earlier archive coverage](README.md#archive-coverage)
