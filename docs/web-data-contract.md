# Dashboard data formats

The dashboard opens the default run in the [experiment catalog](../web/data/catalog.json). Resolve each catalog entry's `path` relative to the catalog file. Within a run, resolve data paths relative to its manifest.

## Hybrid forecasts from record 1426

The [run manifest](../web/data/research/gecos-r30-1426/manifest.json) describes ten-minute-ahead forecasts for 900 Milan cells. The two keys are the original cell ID and the target interval's start time in UTC milliseconds. The dashboard converts timestamps to `Europe/Rome` for display in Milan time.

| File | Contents and order |
| --- | --- |
| `time-axis.json` | The 1,427 target timestamps, loaded when the run opens. The axis runs from November 21, 2013 at 01:10 through November 30 at 22:50 UTC, in steps of 600,000 ms. |
| `metrics.json` | Micro MAPE and MAE across valid observations and macro MAPE and MAE with equal weight per cell. |
| `cells.json` | Cell ID, row, column, valid count, MAE, and MAPE. The order of this list defines the cell axis in the map files. |
| `series/<id>.json` | Observations, predictions, and validity for one cell. Use the same index in all three arrays for a given target timestamp. |
| `grid/<block>.bin` | Map blocks of six timestamps each. The last block holds the remaining timestamps. In time-major, then cell order, each pair contains the observation followed by the prediction as two little-endian float64 values. |

The time series and maps come from the same evaluation arrays. Missing values are `null` in JSON and NaN in the binary maps. Of the 562 invalid windows, 374 retain an observed target and can display the observation alone. The other 188 lack a target observation. The 68 negative forecasts retain their original sign.

### Evaluation and validation

- Compute absolute errors in the original activity units over 1,283,738 valid cell–time pairs. MAPE uses positive observed targets and is displayed as a percentage. All valid targets in record 1426 are positive.
- Micro metrics give each eligible cell–time pair equal weight. Macro metrics average within a cell, then give each eligible cell equal weight. The validation and evaluation windows overlap, so `independent_test=false`.
- `check-data --site web` verifies the deployed files directly. To regenerate them from the original NPZ, use the [record 1426 export instructions](../data/README.md#export-the-hybrid-forecasts-from-record-1426).

## GECOS baseline from record 1009

The Milan catalog entry's `comparison_path` resolves relative to `catalog.json` and points to the [baseline comparison manifest](../web/data/research/gecos-r30-1426/baseline/comparison.json). It records the model ID, research record number, overall and per-cell metrics, per-seed scores, and provenance. The observations, timestamps, cell order, and validity mask come from record 1426.

| Path relative to the comparison manifest | Contents |
| --- | --- |
| `cells.json` | Ensemble MAE and MAPE and valid counts, in the common cell ID order |
| `series/{cell_id}.bin` | 1,427 predictions for one cell, in chronological order, as little-endian float64 values |
| `grid/{block}.bin` | The same predictions in time-major, then cell order, in blocks of six timestamps. The last block has five. |

The mean of the three individual seeds' micro MAPE scores is **11.0544%**. The maps and charts use the mean of the three *predictions* at each cell and time. Scoring that forecast gives **11.0196%**. Invalid windows have NaN forecasts in both binary layouts. Validation checks that the two layouts contain identical forecast bytes, verifies the original prediction array's SHA-256, and recalculates cell-level and overall metrics. The paper's own 900-cell result has a separate source. [GECOS paper, Table IV](https://eprints.gla.ac.uk/362429/1/362429.pdf#page=11)

## Standalone TabICLv2 comparison

The catalog entry's `additional_comparison_paths` lists other comparison manifests for the same experiment. Standalone TabICLv2 uses `standalone/comparison.json` and the same single-channel binary layout as the GECOS baseline. The observations, times, and validity mask come from record 1426.

The manifest identifies this model by its configuration and records SHA-256 hashes for each seed CSV, the ensemble NPZ, and the prediction array. It has no separate research record number. Metrics are calculated after averaging the three seeds' original-scale predictions at each cell and timestamp. A chart compares the selected model with the hybrid. Selecting the hybrid shows the GECOS baseline alongside it. Maps, errors, and score cards follow the selected model.

## Synthetic demo v1

The following files use `schema_version: "1.0"` for the [hourly synthetic demo](demo-protocol.md).

### File layout and read order

```text
web/data/
├── manifest.json
├── metrics/
│   └── <run_id>.json
└── predictions/
    └── <run_id>/
        └── <model_id>/
            └── <cell_id>.json
```

1. Read the dataset description and available runs from `manifest.json`.
2. Follow the selected run's `metrics_path` for model-level scores.
3. Follow the chosen model and cell's `series[].path` for observations and forecasts.

Paths such as `metrics/synthetic-demo-v1.json` are relative to the manifest directory. The validator rejects external URLs, absolute paths, and parent-directory references (`..`).

### Manifest fields

The top-level fields are `schema_version`, `dataset`, and `runs`. [Published demo manifest](../web/data/manifest.json)

| Dataset field | Meaning |
| --- | --- |
| `id` | Dataset identifier |
| `kind` | `synthetic` for generated data or `real` for observations |
| `unit` | Observation unit used for chart axes and dataset information |
| `timezone` | `UTC` |
| `description` | Explanation of the dataset and how to interpret its results |

Each manifest describes one dataset. The catalog can list several datasets by pointing to separate manifests.

| Run field in `runs[]` | Meaning |
| --- | --- |
| `id` | Run identifier matching `run_id` in the metric and prediction files |
| `label` | Display name for the run |
| `test_start`, `test_end` | First and last evaluation timestamps, both inclusive |
| `generated_at` | Time the output was generated |
| `provenance` | Source, input, and configuration metadata |
| `metrics_path` | Relative path to the scores |
| `models` | List of models compared in this run |

| Provenance field | Meaning |
| --- | --- |
| `commit` | Git commit SHA at generation time, or `null` if unavailable |
| `dirty` | Whether the working tree had uncommitted changes, or `null` if unavailable |
| `python` | Python version used for the run |
| `data_sha256` | SHA-256 of the input file |
| `config_sha256` | SHA-256 of the run configuration |

| Model field in `models[]` | Meaning |
| --- | --- |
| `id` | Identifier matching `model_id` in the metric and prediction files |
| `label` | Display name for the model |
| `series[].cell_id` | Cell identifier |
| `series[].path` | Relative path to that cell's forecast JSON |

All fields listed above are required. Dataset, run, model, and cell identifiers accept ASCII letters, digits, `_`, and `-`. The v1 schema rejects undeclared fields. Add new metadata to both the schema and its reader.

### Per-cell predictions

This two-timestamp example shows the forecast origin and its target.

```json
{
  "schema_version": "1.0",
  "run_id": "example-run",
  "model_id": "example-model",
  "cell_id": "1001",
  "points": [
    {
      "origin_time": "2026-01-03T23:00:00Z",
      "timestamp": "2026-01-04T00:00:00Z",
      "actual": 10,
      "predicted": 9
    },
    {
      "origin_time": "2026-01-04T00:00:00Z",
      "timestamp": "2026-01-04T01:00:00Z",
      "actual": 12,
      "predicted": 11
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `origin_time` | Latest time at which information for this forecast is available |
| `timestamp` | Target time, exactly one hour after the forecast origin |
| `actual` | Observed value, greater than or equal to zero |
| `predicted` | Model forecast |

Store times as UTC ISO 8601 strings and observations and predictions as finite JSON numbers. The `points` array must cover every hour of the declared evaluation interval, in ascending order, with one entry per timestamp.

### Per-model metrics

The following file gives the metrics for the two points above.

```json
{
  "schema_version": "1.0",
  "run_id": "example-run",
  "rows": [
    {
      "model_id": "example-model",
      "n_points": 2,
      "n_cells": 1,
      "mae": 1.0,
      "rmse": 1.0,
      "macro_rmse": 1.0
    }
  ]
}
```

Add one entry to `rows` for each model, using all its cells and the entire evaluation period. Chart filters do not trigger recalculation. The dashboard displays the saved scores. [Synthetic metric definitions](demo-protocol.md)

### Register and validate a demo run

1. Choose a unique `run_id` and write the per-cell predictions for each model.
2. Generate the metrics from those predictions.
3. Add the run, models, and series paths to the manifest.
4. Run the validator and check chart interactions and layout in a browser. [Dashboard checks](../web/README.md)

```bash
uv run --locked python -m traffic_forecasting check-data --site web
```

| Check | What the validator verifies |
| --- | --- |
| Structure | Required fields, data types, and schema version |
| References | Relative paths point to existing files |
| Identifiers | Unique run, model, and cell IDs in their respective lists and consistent IDs across files |
| Time | One-hour forecast horizon, ordered timestamps, and full coverage of the declared test period |
| Comparability | All models use the same cells, target times, and observations |
| Metrics | Recomputed metrics agree with the saved values within `1e-6` |
| Site resources | Local CSS and script files referenced by the HTML exist |

### Reproduce the example

```bash
uv run --locked python scripts/check_reproducibility.py
```

The check regenerates the default demo in a temporary directory and compares it with the committed files. It excludes `generated_at`, `provenance.commit`, `provenance.dirty`, and `provenance.python` because they depend on the execution environment. The research run uses a separate manifest, so the demo can be checked independently.
