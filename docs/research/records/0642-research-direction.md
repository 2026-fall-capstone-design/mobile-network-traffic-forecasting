# Record 642 — proposed research direction and planned experiments

Record 642 brought together the results of records 634–641 and recommended **using a relation score based on observed targets to revise UPC cluster membership**. The team completed the research proposal, implementation specification, report, and Word document. It ran no new models, generated no new forecasts, and performed no new traffic calculations in record 642. Validation in another period or city was still ahead. [Completion record](../evidence/0642/originals/SRC-0024216.json) · [Resource ledger](../evidence/0642/originals/SRC-0024221.json)

This entry covers the final report and the seven-page Word version whose filenames are dated October 4, 2026. The files were saved on October 3 between 17:20 and 17:23 UTC. The initial ten-page rendering, subsequent revisions, and the full set of cited records and papers have separate review histories. The archived completion statement refers to this proposal. New research uses the [common evaluation protocol](../../research-protocol.md). The figures below retain their historical settings. [Source and version guide](../sources/pilot-005.md)

## Research question and decision

Direct forecast accuracy and the choice of cells that should share training data are different questions. The team asked whether a distribution estimated from a cell's own fixed context could help decide which other cells to group with it. In this proposal, TabICLv2 estimates the distributions and RCTL produces the final forecasts. Record 633 motivated the question when direct accuracy and the value of a grouping diverged. Its saved forecasts document both development groups and the scope of that negative result. [Record 633](0633-joint-selection-negative.md) · [Original report](../evidence/0642/originals/SRC-0000099.md.txt)

The small experiment supported starting the proposed study. It did not establish a new calibration formula, priority for conditional clustering, a capability unique to TabICLv2, or a general reduction in MAE. Record 640 discusses related work, the equivalence of reweighted scores, and the assumptions needed for this approach. [Record 640](0640-contribution-boundary.md)

| Question | Evidence used in record 642 | Scope of the finding |
| --- | --- | --- |
| Did the implementation run? | Failures, recovery steps, and saved distributions in [635–637](0635-0637-execution-recovery.md) | The first attempt included partial runs and errors. |
| Did membership change? | After the precision correction in [638](0638-numeric-precision.md), three cells moved with TabICLv2 and one with HGB | This establishes changes for the cells and period studied. |
| Did the changes affect forecasts? | [639](0639-rctl-bridge.md) evaluated RCTL after memberships were fixed | The comparison covers one development setting. |
| Would alternative decisions on the same outputs change membership? | All four controls in [641](0641-cached-score-controls.md) retained the UPC assignments | These retrospective controls cannot isolate the causal effect of using observed targets. |
| What was complete? | The report, a page-by-page check of the Word file, and the evidence register | The main experiment and broader validation remained proposals. |

## Experimental conditions and computational cost

The underlying experiment used development set A with 16 cells, K = 4, and seed 20260925. TabICLv2 and HGB used the same 504 rows of within-cell context, 16 input columns, nine quantiles, and 64 queries. The subsequent RCTL evaluation covered 480 timestamps. Later periods examined during this work also counted as development data. Records 635–639 document memberships, splits, normalization, original cell IDs, and RCTL training and reuse rules.

The scoring procedure required jointly valid TabICLv2 and HGB quantiles. The 197.086 seconds reported for the relation stage include both estimators and the supporting calculations.

| Records | Work and reuse | Recorded cost |
| --- | --- | ---: |
| 635–638 | Failed runs and partial recovery, both estimators, support checks, scores, and memberships | 197.086 s total |
| 639 | New RCTL training for 3 groups across 165 epochs, with 13 earlier evaluation slots reused | 158.336 s for RCTL plus 2.737 s for other work |
| 641 | Compared saved outputs and reused the existing RCTL evaluations | 0.330 s |
| 642 | Cited results, wrote the documents, and reviewed the rendered pages | Zero new model or traffic calculations. The model ledger excludes document preparation time. |

The reviewers traced these costs through the [execution audit](../verification/pilot-001.md), [RCTL audit](../verification/pilot-002.md), and [record 641 audit](../verification/pilot-004.md). They matched the cumulative ledger's `used` field to the copy in record 642. It lists 466 TabICLv2 contexts, 260,842 query rows, and 2,427.164 seconds for TabICLv2, plus 173 RCTL optimizer fits, 9,249 epochs, and 12,707.395 seconds for RCTL. It also records nine statistical adaptations. Statistical adaptation, frozen inference, gradient work, and low-cost operations have separate ledger entries. These are resource counts across the development history. [Ledger comparison](../verification/pilot-005-document-check.json)

## Forecast gains and counterexamples

The reviewers checked all 12 normalized MAE values in section 6 of the report and the third table of the Word document against the saved scalars from record 639. Both documents agreed to six decimal places. This check reused the existing scores.

| Reference grouping | Overall change in normalized MAE with TabICLv2 membership | Where the average needs context |
| --- | ---: | --- |
| Small UPC experiment with θ = 0 | −3.97% | 9 cells improved, 4 worsened, and 3 tied. |
| HGB using the same relation score | −4.69% | Both methods had the same information in one development setting. |
| Strong existing HGB grouping | −1.93% | MAE increased 2.71% in the first half. Six cells worsened overall. |

The relative change is `(Tab / reference − 1) × 100`. A negative value means lower error. The scale matters. Against `HGB_free`, TabICLv2 membership **increased MAE in the original units by 6.58% overall, 8.04% in the first half, and 5.54% in the second**. [Original-scale results in record 639](0639-rctl-bridge.md)

## UPC in the paper and the released implementation

On PDF page 4 (printed page 6263) and in Algorithm 1 on PDF page 5, the UPC paper forms a representative only when the number of cells in a peak group **exceeds** `θ`. Otherwise it assigns `None`. The paper uses `θ=10` and counts cells in the group. [Original paper](https://doi.org/10.1109/TNSM.2025.3599168)

Initializing K = 4 from four distinct peak groups with defined Pearson correlations requires at least 11 cells per group, or `4 × 11 = 44` cells. That minimum alone cannot guarantee suitable groups or defined correlations. The 16-cell pilot used θ = 0.

The archived `main.py` matched the official GECOS commit `a7519dd…` byte for byte. The code takes a prepared correlation matrix, initializes membership using the remainder of each index, and iteratively moves cells. It omits the full peak-group construction and threshold check from the paper. The denominator in `np.triu(..., k=1).mean()` also introduces a group-size effect. The reviewers inspected the code without executing it. [Official code at the reviewed commit](https://github.com/Superint-Lab/GECOS/blob/a7519dde9d6f5deb3006689df047d99ea0dac7b7/main.py)

Sections 3 and 4.2 and appendices I.1–I.3 of the TabICLv2 paper describe column embeddings, row interactions, in-context learning, regression quantiles, distribution construction, and inference optimizations. Calibration of the traffic score, invariance to noise, and gains for RCTL remain empirical questions. The literature review identifies which related claims were checked in record 640. [Reviewed literature](../references/conditional-clustering.md) · [TabICLv2 paper, v2](https://arxiv.org/html/2602.11139v2)

## Experiments proposed in record 642

| Open question | Proposed design | Decision rule |
| --- | --- | --- |
| Does the method add value to the original UPC setup? | Fix an unused period and enough cells, then establish whether θ = 10 is feasible. | Record infeasibility and keep θ and K fixed after inspecting performance. |
| Is TabICLv2 needed alongside HGB or TabPFN? | Compare methods first with equal information and separately under the same wall-clock budget. | Narrow the claim for TabICLv2 if a cheaper alternative provides the same benefit. |
| Does the relation score help RCTL? | Fix the score, search, support, and three passes, then freeze membership before training. | Revisit the proposed link if forecasts worsen on a new period. |
| Could group sizes or singletons account for the effect? | Design controls for group sizes and sizes after moves. | Narrow the claim for the relation score if group structure explains the gain. |
| Does the approach transfer across cities and scales? | Test generalization and measure the cost in another city and at full-city scale. | Measure the 10,000-cell cost directly before using it in a comparison. |

These experiments were pending when record 642 closed. For a repeat of the original development setting, the report points to the saved memberships in 638, results in 639, and controls in 641. Any new test needs an explicit change in conditions.

## Source material and review scope

The [preserved report](../evidence/0642/originals/SRC-0000099.md.txt) and [Word file](../evidence/0642/originals/SRC-0000011.docx) retain their original bytes and claims, including historical instructions and personal file paths. The [source guide](../sources/pilot-005.md) gives repository paths for these materials.

The review covered the full report, all seven pages and five tables of the final Word file, and the completion records. It also checked for hidden text, comments, tracked changes, and image or equation objects. For the document-generation code, reviewers read the specified sections and matched the remaining report-string sections to text extracted from the syntax tree. Line breaks differed, so the text match did not establish byte identity. [Verification scope and remaining materials](../verification/pilot-005.md)
