# Data preparation

The [data module](../src/traffic_forecasting/data/__init__.py) reads the hourly example. Its settings are in [configs/demo.yaml](../configs/demo.yaml). Run the commands below from the repository root.

## Milan research data

The research models use the **Milan-900-10min v1.2** evaluation protocol.

| Item | Specification |
| --- | --- |
| Cells and times | 900 cells with IDs `100*r+c`, with both coordinates from 40 to 69 inclusive. Use all 4,320 ten-minute intervals in November 2013 in Milan local time. |
| Observation | Internet activity in the units supplied with the dataset. |
| Raw aggregation | Read TSV columns 0, 1, 2, and 7. Resolve duplicate records, then sum finite internet activity over country codes for each cell and time. |
| Normalization | For each cell, compute `nanmin` and `nanmax` over finite observations in all 30 days. Save and freeze `lo`, `scale`, and the constant-cell flag. |
| Precision | Use float64 for raw arrays, scaling parameters, inverse transforms, and metrics. Model inputs and training may use float32. |
| Target indices | Training `8 <= t < 2872`, validation `2888 <= t < 4320`, evaluation `2893 <= t < 4320`. |
| Missing values | Keep the full time axis and leave missing values in place. Compute `valid_q8` from the eight inputs and the target. |
| Files to share | Original-scale activity array, cell IDs, UTC timestamps in milliseconds, scaling parameters, masks, `protocol_id`, version, and hashes. |

The protocol gives 1,284,300 candidate evaluation pairs and 1,283,738 valid pairs. Check the arrays, cell IDs, timestamps, and counts against these figures. Read the targets from the stored original-scale array. All 30 days contribute to normalization, and evaluation targets also appear in validation. Record `independent_test=false`. Earlier results using a 20-day scaler or a 20/5/5-day split keep their original protocol labels. [Evaluation protocol](../docs/research-protocol.md)

The hourly CSV loader and the `demo` command handle the synthetic example. Keep the research data at its original ten-minute resolution, including missing values, and submit predictions and metrics in the [research results exchange format](../docs/experiment-results.md).

## Storage locations

| Path | Contents | Tracked in Git |
| --- | --- | --- |
| `data/sample/` | Small example inputs that team members can run locally | Yes |
| `data/raw/` | Downloaded source data | No |
| `data/processed/` | Time-aligned, aggregated, and preprocessed data | No |
| `artifacts/<run_id>/` | Per-run predictions, metrics, and logs | No |
| `web/data/` | Published scores, series, and map files used by the dashboard | Yes |

Keep untracked data in the team's shared storage. Give the location and the download or generation steps in the experiment record.

## Export the hybrid forecasts from record 1426

Use the locally restored `final_forecast_and_actuals_E.npz`. It contains observations, final predictions, the validity mask, cell IDs, and UTC timestamps for the official evaluation window.

```bash
uv run --locked --group archive python scripts/export_research_1426.py /path/to/final_forecast_and_actuals_E.npz --output web/data/research/gecos-r30-1426
uv run --locked python -m traffic_forecasting check-data --site web
```

The exported time series and maps retain the original activity units. The research code, weights, full 30-day data, and recovery manifest containing local machine paths are held locally.

Telecom Italia published the Milan 2013 activity data on Harvard Dataverse. The published evaluation database carries the source database's ODbL 1.0 license. [Telecom Italia data](https://doi.org/10.7910/DVN/EGZHFV) · [Big Data Challenge](https://theodi.fbk.eu/openbigdata/) · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)

## Add the GECOS baseline from record 1009

After exporting record 1426, point the baseline exporter to the restored `source_snapshot` directory from record 1009. It checks the forecasts for seeds 53, 54, and 55, their mean at each timestamp, and the aggregate score record. It matches cell IDs, times, and validity against the published data before writing forecasts and metrics to `baseline/`.

```bash
uv run --locked --group archive python scripts/export_research_1009.py "/path/to/1009/source_snapshot"
uv run --locked python -m traffic_forecasting check-data --site web
```

## Hourly synthetic demo

The [synthetic demo](../docs/demo-protocol.md) combines a daily cycle, a trend, and a small random component. It exercises two simple baseline models, scoring, and web export.

### Sample data

| Item | Value |
| --- | --- |
| Input | `data/sample/traffic.csv` |
| Generator | `scripts/make_sample.py` with random seed 17 |
| Cells | `1001`, `1002`, `1003` |
| Period | January 1, 2026 at 00:00 through January 4 at 23:00 UTC |
| Interval and count | Hourly, 96 observations per cell, 288 in total |
| Evaluation window | January 4, 2026 from 00:00 through 23:00 UTC, 24 targets per cell |
| Unit | Synthetic activity |

### Input CSV

The loader expects the following columns in this order.

```csv
cell_id,timestamp,value
1001,2026-01-01T00:00:00Z,42.5
1001,2026-01-01T01:00:00Z,45.0
```

| Column | Format |
| --- | --- |
| `cell_id` | Cell identifier. Web export accepts ASCII letters, digits, `_`, and `-`. |
| `timestamp` | ISO 8601 timestamp with a time zone. It must fall on an exact hour after conversion to UTC. |
| `value` | Finite, nonnegative observation. An observed zero and a missing value have different meanings. |

The loader sorts by cell and time and checks for duplicate timestamps and missing hours within each cell. The hourly example has complete coverage. Research data follow the ten-minute rules above. All models in a comparison must cover the same cells and evaluation period.

### Run configuration

| Key | Example value | Meaning |
| --- | --- | --- |
| `run_id` | `synthetic-demo-v1` | Identifier shared by the run and its output files |
| `label` | Synthetic baseline demo | Name in the experiment selector |
| `dataset_id` | `synthetic-hourly-v1` | Input dataset identifier |
| `input` | `data/sample/traffic.csv` | Input path from the repository root |
| `output` | `web/data` | Default output path from the repository root |
| `test_start` | `2026-01-04T00:00:00Z` | First evaluation timestamp. The last input timestamp ends the evaluation. |
| `unit` | Synthetic activity | Unit used in charts and dataset descriptions |
| `timezone` | `UTC` | Time zone of the published data |

Use a configuration file in `configs/`. The `demo` command runs the last-observation and 24-hour seasonal baselines and records the dataset kind as `synthetic`. Research runs follow the [Milan evaluation protocol](../docs/research-protocol.md).

### Generate and validate the outputs

To preview a run in a separate directory, override the configured output with `--output`. The generated `manifest.json` gives the paths to the score file and each cell's forecasts.

```bash
uv run --locked python -m traffic_forecasting demo --config configs/demo.yaml --output artifacts/demo-preview
uv run --locked python -m traffic_forecasting check-data --directory artifacts/demo-preview
```

To refresh the demo published under `web/data/`, run the following commands. The generator writes a manifest for that demo. Other experiments use their own manifests in the top-level `catalog.json`.

```bash
uv run --locked python -m traffic_forecasting demo --config configs/demo.yaml
uv run --locked python -m traffic_forecasting check-data --site web
uv run --locked python scripts/check_reproducibility.py
```

To regenerate the synthetic input CSV itself, run the sample generator first.

```bash
uv run --locked python scripts/make_sample.py
```

Refresh the example outputs whenever the input or configuration changes. The reproducibility check compares input and configuration hashes, predictions, and scores. Generation time and working-tree state can differ between runs.

## Information for a data handoff

| Item | What to record |
| --- | --- |
| Source and version | Dataset name, download URL, release version or collection date, and file hash |
| Coverage | Region, cell list, and start and end timestamps |
| Time convention | Source time zone, aggregation interval, and whether the timestamp marks the start or end of the interval |
| Observations | Original units and any transformations |
| Preprocessing | Treatment of missing values, duplicates, and outliers, plus aggregation and exclusion rules |
| Reproduction | Input location, preprocessing command, configuration, and output location |

Use the [experiment log guide](../docs/progress/README.md) to record a run and the [web data contract](../docs/web-data-contract.md) to look up published fields.
