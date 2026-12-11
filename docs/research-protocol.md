# Milan-900-10min v1.2 evaluation protocol

Compare models on the same observations, input windows, and evaluation samples. This guide covers the eleven pages of the team's October 23, 2026 revision and gives the corresponding PDF page for each part of the procedure. [Protocol v1.2 PDF](standards/milan-900-10min-v1.2.pdf)

[Data preparation](../data/README.md) · [Results exchange format](experiment-results.md) · [Experiment log](progress/README.md) · [Research archive](research/README.md) · [Protocol versions](standards/README.md)

## Changes in v1.2

PDF page 1 defines the following changes. Scores from earlier experiments keep the version under which they were measured.

| Item | v1.0 | v1.2 |
| --- | --- | --- |
| Normalization | Per-cell minimum and maximum over the first 20 days | Per-cell minimum and maximum over finite observations in all 30 days |
| Validation and evaluation | Two disjoint five-day periods in the final ten days | Both use the last ten days. Evaluation is a subset of validation. |
| Target indices | Train `[8,2880)`, validate `[2880,3600)`, evaluate `[3600,4320)` | Train `[8,2872)`, validate `[2888,4320)`, evaluate `[2893,4320)` |
| Candidate / valid evaluation pairs | 648,000 / 647,438 | 1,284,300 / 1,283,738 |
| Main reported scores | Original-scale macro MAPE | Original-scale micro MAPE and micro MAE, with macro MAPE and macro MAE also required |
| Checkpoint selection | Equally weighted average of per-cell normalized validation MAE | Normalized MAE over all valid validation samples belonging to the model |

Version 1.2 retains the v1.1 rules for float64 scoring, reporting all four metrics, and reporting mean seed scores separately from scores on averaged predictions. The repository also holds the [v1.0 PDF](standards/milan-900-10min-v1.0.pdf). The original v1.1 PDF is unavailable here.

## Scope

| Setting | Conditions to report |
| --- | --- |
| Standard research comparison | 900 Milan cells, ten-minute intervals, eight inputs, one-step-ahead forecasts, and the target boundaries below |
| Additional model inputs or training | Report other cells' inputs, external variables, longer histories, pretraining, or online updates in a separate comparison, with the scope of their use |
| Synthetic example | Three hourly cell series with MAE and RMSE under the [demo protocol](demo-protocol.md) |
| Historical records | The configuration and scores recorded at the time |

**The evaluation period overlaps validation, and all 30 days contribute to the scaler.** Record `independent_test=false` in the run manifest. The protocol describes what the team found in the supplied files and reproduction code. The original authors' final inputs and run history remain unconfirmed.

The repository's hourly loader, example scoring function, and v1 web schema serve the synthetic demo. For research runs, first save results in the [team exchange format](experiment-results.md). The Milan dashboard uses a separate format for ten-minute forecasts, shared masks, four metrics, and model comparisons. [Dashboard data formats](web-data-contract.md)

## Data and time axis

PDF page 3 specifies the **Internet activity** field in the Telecom Italia Milan dataset. MAE uses the dataset's activity units. These values do not give a count of connections or a volume in bytes or megabytes.

| Item | Specification |
| --- | --- |
| Cell ID | `100*r + c` with `r = 40..69` and `c = 40..69`, inclusive |
| Cell count and order | 30 × 30 = 900 cells, sorted by original ID |
| Period | November 1, 2013 at 00:00 through November 30 at 23:50 in Milan local time |
| Interval and matrix shape | Ten minutes, 4,320 time rows × 900 cell columns |
| Stored timestamps | UTC Unix epoch milliseconds as 64-bit integers |
| Local time zone | `Europe/Rome`, UTC+01:00 that November |
| First timestamp | `1383260400000` ms = October 31, 2013 at 23:00 UTC |
| Last timestamp | `1385851800000` ms = November 30, 2013 at 22:50 UTC |
| Row index | `t = 0..4319`, `timestamp(t) = 1383260400000 + 600000*t` |

Select the blocks `4040–4069, 4140–4169, …, 6940–6969`. The gaps between blocks are outside the study grid. A 10,000-cell experiment is a separate scale. Timestamps mark interval starts, so local 00:00 denotes activity in `[00:00, 00:10)`. Apply the November date filter in Milan time to retain the correct month boundaries.

## Aggregation and normalization

PDF page 4 identifies the zero-based TSV columns for cell ID (0), timestamp (1), country code (2), and Internet activity (7).

1. Resolve duplicate `(cell_id, timestamp, country_code)` records before summing.
2. Select the 900 cells and the ten-minute grid for November in local time.
3. For each cell and time, sum finite Internet activity across country codes.
4. If some codes are missing, sum the remaining finite values. If there are no rows or no finite values, store NaN.

An observed zero is valid. Negative or infinite raw values are data errors. The procedure uses no country-code averaging, SMS or call counts, temporal averaging, or hourly resampling.

Fit and freeze each cell's scaling parameters on finite observations in **the entire 30-day series**. Each cell must have at least one finite observation. Preserve missing entries in the array.

```text
lo_i = nanmin(y[0:4320, i])
hi_i = nanmax(y[0:4320, i])
scale_i = hi_i - lo_i
if scale_i <= 1e-12: scale_i = 1
z[t,i] = (y[t,i] - lo_i) / scale_i
y_pred_raw[t,i] = z_pred[t,i] * scale_i + lo_i
```

Extrema in the final ten days affect the scale of the training data. Finite observations in the 30-day series fall within 0–1 after scaling. Keep forecasts unclipped, including negative values. Save `lo`, `scale`, and the constant-cell flag per cell. A training-only 20-day scaler, additional log transforms, outlier removal, and smoothing are separate conditions.

Use float64 for the stored original-scale array, coefficients, inverse transforms, and final scores. Model inputs and training may use float32. For scoring, read the targets from the original-scale array to avoid a float32 round trip.

## Target windows and forecast inputs

PDF page 5 defines splits by the **target timestamp**. Use the supplied window boundaries within the 20-day training and ten-day validation periods.

| Use | Local target times | Zero-based target index | Candidates per cell |
| --- | --- | --- | ---: |
| Training | Nov 1 01:20–Nov 20 22:30 | `8 <= t < 2872` | 2,864 |
| Validation | Nov 21 01:20–Nov 30 23:50 | `2888 <= t < 4320` | 1,432 |
| Evaluation | Nov 21 02:10–Nov 30 23:50 | `2893 <= t < 4320` | 1,427 |

```text
X[t,i] = [z[t-8,i], ..., z[t-1,i]]
target[t,i] = z[t,i]
```

The final eight candidate targets of the training period are omitted. Validation starts on November 21 at 01:20. Evaluation starts five intervals (50 minutes) later. Keep these boundary exclusions.

| First target | Start times of its eight input intervals |
| --- | --- |
| Nov 1 01:20 | Nov 1 00:00, 00:10, …, 01:10 |
| Nov 21 01:20 | Nov 21 00:00, 00:10, …, 01:10 |
| Nov 21 02:10 | Nov 21 00:50, 01:00, …, 02:00 |

Just before the target interval starts, predict one ten-minute value from the preceding eight observations. At the next forecast origin, use the newly observed activity. The task is rolling one-step forecasting. Training minibatches may be shuffled within the chronological split.

Use training targets for gradient updates, full-month statistics for normalization, and validation targets from the last ten days for model and checkpoint selection. Specify candidates, seeds, search budget, and selection rules before running the comparison. Log all trials and selections, including unsuccessful ones.

The standard input is the target cell's eight most recent Internet activity values. Training may pool data from the training periods of the same 900 cells. Hidden state and feature caches must respect the eight-observation window and exclude the target observation. For other-cell inputs, exogenous variables, longer histories, pretraining, online updates, additional learned transforms, or features, report what data were used to fit and apply each addition.

## Missing data and common scoring mask

PDF page 6 defines one mask computed from the observations for all models.

```text
valid_q8[t,i] = all(isfinite(y[t-8:t+1, i]))
mape_eligible[t,i] = valid_q8[t,i] and (y[t,i] > 0)
```

Retain the 4,320-row time axis. Exclude invalid windows without replacing NaNs with zero, interpolating, or filling forward or backward.

| Window | Candidate pairs | Valid pairs | Excluded pairs |
| --- | ---: | ---: | ---: |
| Training | 2,577,600 | 2,577,600 | 0 |
| Validation | 1,288,800 | 1,288,238 | 562 |
| Evaluation | 1,284,300 | 1,283,738 | 562 |

These are the reference counts in the protocol PDF. The validation and evaluation counts overlap. The PDF reports 188 missing cell–time observations across two cells, with 92 on November 29 and 96 on November 30. No finite observation was exactly zero. One missing observation can invalidate several windows, giving 562 excluded windows.

For 898 cells, all 1,432 validation targets and 1,427 evaluation targets are valid. For each of the other two cells, 1,151 validation targets and 1,146 evaluation targets are valid. These unequal counts can make micro and macro scores differ. A missing, NaN, or infinite prediction for a valid target fails the run. Score every valid target, including those with large errors. For a longer input history, report the new window length, mask, and counts as a separate experiment.

## Metrics

PDF page 7 specifies scoring in **float64**, in the original activity units after inverse scaling. Let `V_i` be the valid timestamps for cell `i` and `V_i+` the subset with positive targets.

```text
MAE_i = mean(abs(y - pred))                 # t in V_i
MAPE_i_ratio = mean(abs(y-pred) / y)         # t in V_i+
macro_MAE = mean(MAE_i)                     # equal cells
macro_MAPE_ratio = mean(MAPE_i_ratio)       # eligible cells
micro_MAE = sum(abs(y-pred)) / total_valid_rows
micro_MAPE_ratio = sum(abs(y-pred)/y) / total_positive_rows
macro_MAPE_percent = 100 * macro_MAPE_ratio
micro_MAPE_percent = 100 * micro_MAPE_ratio
```

| Reporting role | Metric | Weighting and units |
| --- | --- | --- |
| Primary | Original-scale micro MAPE | Equal weight per valid positive target. Save the ratio and percentage. |
| Report alongside primary | Original-scale micro MAE | Equal weight per valid observation, in activity units |
| Also required | Original-scale macro MAPE | Equal weight per cell with positive targets. Save the ratio and percentage. |
| Also required | Original-scale macro MAE | Equal weight per cell, in activity units |

Pool all eligible terms directly for micro scores. For macro scores compute each cell's score first. Observed zeros contribute to MAE only. Keep all positive targets, including small values, and use their actual values as MAPE denominators, without an epsilon. Report how many cells have no positive target and exclude them from macro MAPE. Both MAPEs are undefined if the whole dataset has no positive targets.

Negative targets are data errors. Score negative predictions as recorded. Round only for display. The supplied code uses a float32 inverse transform and sequential accumulation, so two implementations of the same metric may differ in the last digits.

For example, let cell A have observed → predicted pairs `1→0, 2→3` and cell B have `0→1, 4→2, 6→9`. Each cell has two positive targets, so macro and micro MAPE both equal **62.5%** (ratio **0.625**). Macro MAE is **1.5** and micro MAE is **1.6**. A MAPE ratio of 0.10 represents 10%. Express an absolute MAPE difference in percentage points and a relative improvement as `(baseline error - proposed error) / baseline error * 100` percent. Relative improvement is undefined for a baseline error of zero.

## Model selection and repeated runs

PDF page 8 requires each model's architecture, learning rate, batch size, loss, training budget, stopping rule, and number of configurations searched.

| Item | Rule |
| --- | --- |
| Selection score | Normalized validation MAE (`val_loss`) pooled over all valid validation samples assigned to the model |
| Configuration and checkpoint | Select the lowest validation score and explicitly restore the chosen weights before evaluation |
| Exact tie between epochs of one configuration | Use the earlier epoch |
| Retraining after validation | Report training on the combined training and validation periods, or further search, as a separate condition |
| Seeds | `53`, `54`, and `55`. Reset the random generator, model, and optimizer for each run. |
| Reporting | Each seed's score, the three-run mean, sample standard deviation (`ddof=1`), and model differences paired by seed |

Training uses float32 `val_loss`. Report the training loss, validation selection score, and final original-scale float64 metric separately, together with the overlap between validation and evaluation. Report all seeds. Prespecify any additional seeds and apply them to all models in the comparison. For identical architectures, share initial weights across models with the same seed when possible and record whether this was done. A common seed alone cannot guarantee identical initialization across architectures or bitwise GPU reproducibility.

**Report the mean of per-seed scores and the score of an ensemble of averaged forecasts separately.** Give the ensemble its own `run_id` and fix its members, seeds, and weights on validation data. Compare a proposed ensemble with a simple average using the same component forecasts and component count. Three seeds measure training variability on one evaluation period. They do not provide three independent periods or a 99% confidence interval. For deterministic models, record the number of actual runs and the number of reuses.

## Delivering and verifying results

PDF page 9 specifies predictions, per-cell metrics, per-seed summaries, and a run manifest in the [team exchange format](experiment-results.md).

1. Check the 900 IDs, the 4,320-row time axis, aggregation, and the full-month scaler.
2. Verify the inputs, targets, and `valid_q8` for training `[8,2872)`, validation `[2888,4320)`, and evaluation `[2893,4320)`.
3. Confirm 1,284,300 candidate and 1,283,738 valid evaluation pairs. Retain predictions for every valid target.
4. Verify the float64 inverse transform, original-scale targets, treatment of zeros, denominators, and four metrics against the worked example on PDF page 7.
5. Record the selected weights and epoch, overlap of validation and evaluation, seeds, ensemble composition, and the operations included in the cost measurement.
6. For web export, follow the [Milan research data format](web-data-contract.md#hybrid-forecasts-from-record-1426) and validate the published series and maps against the source forecasts.

The NumPy reference on PDF page 10 uses a raw array of shape `(4320, 900)` and evaluation predictions of shape `(1427, 900)`. A vectorized or batched implementation must agree on IDs, timestamps, input windows, masks, and all four metrics. The hourly demo's `evaluation.summarize()` checks a different task. The site's `check-data` command validates the published files. Verification of training, scaling, and protocol compliance also requires the run's source records.

## Relationship to the paper and earlier experiments

PDF page 11 distinguishes the paper's description, the procedure observed in the supplied files and reproduction code, and the team's explicit conventions. The R30 comparison uses full-month min–max scaling, reuses the final ten days for validation and evaluation, skips the last eight training targets, starts evaluation five steps after validation, and reports micro scores as primary.

The authors' final input CSV, exact target list, missing-data handling, mapping of checkpoints to paper scores, repetition and selection rules, and confidence interval method remain unconfirmed. The team's zero-handling, float64, and seed rules are documented here so its own results can be reproduced.

Earlier 20/5/5-day comparisons retain their training-only 20-day scaler and macro scores. Calculate improvements between runs with the same data, scaling, targets, mask, and aggregation. An independent evaluation on future data requires its own protocol and held-out period.

SHA-256 of the v1.2 PDF

```text
d6e175dd3fc06a522518aedfc7ffe1f7f75c763d1a848f1aabde89de7c0b1b06
```
