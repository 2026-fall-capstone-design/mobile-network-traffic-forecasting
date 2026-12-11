# Hourly synthetic demo protocol

The `synthetic-hourly-v1` example checks the pipeline from hourly observations to forecasts, metrics, and the dashboard. The Milan research comparison follows a separate [ten-minute evaluation protocol](research-protocol.md).

## Data and forecasts

| Item | Demo setting |
| --- | --- |
| Data | Three cells, 96 hourly observations each, from January 1, 2026 at 00:00 through January 4 at 23:00 UTC |
| Input | Synthetic activity observed on the hour |
| Evaluation | The 24 hours of January 4 across three cells, for 72 samples |
| `last-value` | The actual observation one hour before the target |
| `seasonal-24h` | The actual observation 24 hours before the target |
| Forecast schedule | Use each new observation to predict the next hourly target |

`origin_time` marks the latest observation available to the model. The target `timestamp` is exactly one hour later. For every model, `(cell_id, origin_time, timestamp)` and the actual value must match. Each cell must cover every hour in the declared evaluation window.

## Metrics

| JSON field | Definition |
| --- | --- |
| `mae` | Mean absolute error over all samples |
| `rmse` | Square root of the mean squared error over all samples (pooled RMSE) |
| `macro_rmse` | Equal-weight mean of the individual cells' RMSEs |
| `n_points`, `n_cells` | Number of evaluated samples and cells |

The [evaluation module](../src/traffic_forecasting/evaluation/__init__.py) saves these scores to six decimal places. Selecting a cell or time window changes the chart. The full-run scores come from the saved metric file. The Milan research comparison uses original-scale micro MAPE as its primary score.

## Generate and verify the example

1. Use the sample data and `configs/demo.yaml` described in [Data preparation](../data/README.md).
2. Run `demo` to generate forecasts from both baselines.
3. The scorer computes metrics from the cell IDs, timestamps, observations, and predictions in each `Prediction`.
4. The exporter writes the predictions, metrics, and manifest using the [v1 dashboard format](web-data-contract.md#synthetic-demo-v1).
5. Run `check-data` and the reproducibility check to compare the saved outputs with a fresh run.

Research runs require the 900-cell aggregation, full-month scaler, common missing-data mask, MAPE calculations, and seed-level evaluation. A 24-hour lag on the ten-minute grid would require 144 past intervals, outside the standard eight-observation input window.
