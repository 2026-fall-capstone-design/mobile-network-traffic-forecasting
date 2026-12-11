# Milan 900-cell ablation results

These experiments tested three design choices in the GECOS–TabICLv2 hybrid. Each CSV contains the recorded scores for every configuration in that study. All three studies use the same 1,283,738 valid observations to evaluate ten-minute-ahead forecasts of internet activity in Milan. The evaluation window (`E`) falls within the validation window (`V`). [Evaluation protocol](../../research-protocol.md)

| Study | What the experiment compared | Evaluation micro MAPE |
| --- | --- | --- |
| [RCTL inputs and cell grouping](rctl-inputs.csv) · records 1429–1433 | Trained the GECOS forecaster (RCTL) on all 900 cells together (`N`) or separately on two UPC groups (`G`). Each configuration used seeds 53 and 54. | Adding calendar inputs reduced error for both groupings at both seeds. The pooled model with calendar inputs (`N12`) had the lowest two-seed mean, **10.3270%**, before any offset. |
| [RCTL backbone and output offset](backbone-and-offset.csv) · records 1434–1436 | Compared a single pooled RCTL (`N8`) with four groupings of the same cells (`F8`). F8 combines four forecasts per cell from ten fitted RCTL models. The main hybrid comparison used RCTL seed 53 and TabICLv2 seed 54. | With the same fixed blending rule and an offset selected for each hybrid, error was **9.0590%** for `N8_Tab_fixed` and **8.9497%** for `F8_Tab_fixed`. |
| [TabICLv2 input features](tabicl-inputs.csv) · records 1437–1439 | Kept the F8 backbone and the two seeds fixed, then varied the inputs to the TabICLv2 correction. | With fixed blending and an offset, error fell from **9.4261%** with traffic history alone (`T8`) to **8.9643%** with calendar features (`T12`) and **8.9497%** with forecast-derived features added (`T17`). |

## Reading the CSV columns

- **Input counts.** `8` denotes eight recent traffic observations. `12` adds four features for time of day and day of week. `17` adds five features derived from the four RCTL forecasts.
- **Blending and calibration.** `fixed` uses the original final blend weight. `Vlambda` selects that weight on validation data. `before` and `after` give evaluation scores before and after adding `offset_raw`, one constant in the original traffic units selected on validation data for that configuration.
- **Metrics.** MAPE is reported as a percentage and MAE in the original traffic units. Micro scores pool valid cell–time pairs. Macro scores average the per-cell scores equally. `valid_E` counts the valid pairs on the evaluation window.
