# Research results exchange format

Use CSV or an equivalent table to share and compare team runs under **Milan-900-10min v1.2**. Page 9 of the protocol specifies the exchange files. The dashboard has a separate format for publishing forecasts. [Evaluation protocol](research-protocol.md) · [Reference PDF](standards/milan-900-10min-v1.2.pdf) · [Dashboard data formats](web-data-contract.md)

## Prediction table for each run

Retain all **1,284,300 candidate evaluation rows** where possible. Every one of the **1,283,738 rows with `valid_q8=True`** must have a finite prediction. Invalid windows remain invalid. Within a single split, use `(protocol_id, run_id, cell_id, timestamp_utc_ms)` as the row key.

| Field | Meaning |
| --- | --- |
| `protocol_id` | Version of the data, split, and aggregation rules. Use `Milan-900-10min-v1.2` for this protocol. |
| `run_id` | Unique identifier for the model, configuration, and seed, or for an ensemble |
| `model_id`, `config_id` | Model and configuration identifiers. Record the architecture and version in the run manifest. |
| `seed` | A single stochastic run uses 53, 54, or 55. Identify an ensemble by its members. |
| `ensemble_id` | Separate ID for an ensemble. List its models, runs, seeds, and weights in the manifest. |
| `split` | Interval such as `train`, `validation`, or `evaluation` |
| `cell_id` | Original cell ID, independent of the array column index |
| `timestamp_utc_ms` | Start of the target interval, in integer UTC milliseconds |
| `y_true_raw` | Aggregated observation in the original units, before normalization. For missing targets use an empty field and the mask. |
| `y_pred_raw` | Original-scale forecast. Every valid row requires a finite value. |
| `valid_q8` | Common mask indicating that the eight inputs and the target are all finite |
| `mape_eligible` | `valid_q8=True` and `y_true_raw > 0` |

Align samples by original cell ID and target timestamp. Keep the common mask and the complete set of cells when assessing failed predictions or small positive targets. Read targets from the stored original-scale array. Use float64 for targets, coefficients, inverse transforms, and scoring.

**Add `split` to the row key when combining validation and evaluation in one table.** Evaluation is a subset of validation, so the same cell and time can legitimately occur in both. Preserve each split and its denominator. Duplicate keys within a split are errors.

## Per-seed and per-cell scores

| Output | Definition |
| --- | --- |
| Original-scale micro MAPE, ratio and percent | Primary score. Mean absolute relative error across valid positive targets, also reported × 100. |
| Original-scale micro MAE | Mean absolute error across all valid samples, in activity units |
| Original-scale macro MAPE, ratio and percent | Equal-weight mean of per-cell MAPEs for cells with positive targets |
| Original-scale macro MAE | Equal-weight mean of the per-cell MAEs, in activity units |
| Valid rows | Count with `valid_q8=True` |
| Positive targets for MAPE | Count with `mape_eligible=True`, the denominator for micro MAPE |
| Cells included in or excluded from MAPE | Counts of cells with and without a positive target |
| Zero targets | Count of valid observations equal to zero. Include them in MAE. |
| Per-cell results | Cell ID, valid and positive target counts, MAE, MAPE, and whether MAPE is defined |

Exclude cells without positive targets from macro MAPE. If no target is positive anywhere, both MAPEs are undefined. Preserve undefined values. Use the observed positive target as the denominator without adding an epsilon. Retain negative predictions and round only for display.

Report each of seeds 53, 54, and 55, the mean of their scores, and the sample standard deviation (`ddof=1`). An ensemble averages forecasts per sample and then computes a new score. Give it a separate `run_id` and table row. Fix the members and weights on validation data and include a simple-average baseline using the same set and number of component forecasts. Report the gain over individual seeds separately from any additional gain over simple averaging.

Pair the model and baseline by seed and experimental conditions. Use **percentage points** for an absolute difference in MAPE percentages and **percent** for relative improvement. Compute relative improvement as `(baseline error - proposed error) / baseline error * 100`. It is undefined when the baseline error is zero. Comparisons require the same data, scaling, targets, mask, and aggregation.

## Run manifest

| Category | Information to record |
| --- | --- |
| Identifiers | `protocol_id`, `run_id`, model, configuration, seed or ensemble ID and members |
| Data | Locations and hashes of raw and processed files, order and hashes of the 900 cell IDs and 4,320 timestamps |
| Preprocessing | Aggregation, full-month scaler fit on `[0,4320)`, saved `lo`, `scale`, constant-cell flags, scaler and mask hashes |
| Targets | Training `[8,2872)`, validation `[2888,4320)`, evaluation `[2893,4320)`, and q8 input |
| Interpretation | Overlapping validation and evaluation windows, full-month statistics, and `independent_test=false` |
| Precision | Float64 original arrays, coefficients, inverse transforms, and scores. Record the model input and training dtypes and the float32 `val_loss` calculation. |
| Model | Code commit, model and weight versions, architecture, added inputs, pretraining, online updates, and the data used to fit them |
| Selection | Normalized MAE on all valid validation samples assigned to each model, chosen configuration, checkpoint and epoch, tie handling, and weight restoration before evaluation |
| Training | Loss, learning rate, batch size, budget, stopping rule, search count, seeds, and whether initial weights were shared |
| Execution | Command, configuration, environment, hardware, failed attempts, retries, reuse, and actual run count |
| Results | Locations of predictions, per-cell metrics, summaries, and logs. Identify standard and additional-condition experiments. |

Different serializations of the same arrays can have different file hashes. Check the actual values, IDs, and times as well as the hashes. Keep raw data and large outputs in the team's shared storage and record their locations. [Storage locations](../data/README.md#storage-locations)

## Time and memory

Report total cost and separate timings for preprocessing, model preparation and training, forecasting, and file I/O. Use the same hardware and measurement boundaries across comparisons. Synchronize GPU work before stopping the timer. Distinguish the first run from cached repeats. Report dedicated GPU memory and system RAM separately and exclude shared memory from dedicated VRAM. Timing comparisons with the paper require equivalent hardware.

## Adding results to the dashboard

Record 1426 exports observations and forecasts into per-cell files with UTC millisecond timestamps and the common mask. Before registering another model, match its cells, target times, mask, and metric denominators to the published run. Register models evaluated under different conditions as separate experiments. [Dashboard data formats](web-data-contract.md)
