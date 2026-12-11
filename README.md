# Mobile Network Traffic Forecasting in Milan

**Team 9 · Capstone Design Project · Sungkyunkwan University · Fall 2026**

This project forecasts internet activity ten minutes ahead for 900 grid cells in central Milan. We retrained GECOS as a baseline and compared two approaches against it. Standalone TabICLv2 predicts each cell’s activity from recent internet activity, calendar features, local calls and texts, and neighboring cells’ traffic. The hybrid uses TabICLv2 to correct GECOS forecasts from four different groupings of the same cells.

## Where to find the project materials

- **GitHub repository.** Start here for the dashboard source, data export and validation scripts, published observations and forecasts, and research records. The links below lead to the files used by the live site.
- **GitHub Pages.** Traffic Lab reads the saved forecasts in the browser. Select a cell to compare actual and predicted activity over time, or select a timestamp to see how errors vary across the city. [Open the live dashboard](https://2026-fall-capstone-design.github.io/mobile-network-traffic-forecasting/#filters)
- **iCampus.** Team 9 will submit the source code for all three models directly to iCampus under *Term Project Source Code / PPT / Resources Files Submission*. The submission includes the **GECOS baseline**, **standalone TabICLv2**, and **GECOS–TabICLv2 hybrid**.

On the GECOS track, records **1–642** cover the team's work before it received the GECOS lab's internal code. Record **643** documents receipt of the lab's UPC clustering and RCTL forecasting code. From that point, the public archive summarizes the methods and results. The lab-based model source is reserved for the iCampus submission. [Record 642](docs/research/records/0642-research-direction.md) · [Records 643–773](docs/research/gecos-0643-0773-summary.md) · [Research archive](docs/research/README.md)

## Code and data

| What you need | Where to find it |
| --- | --- |
| Original Milan internet-activity data and preprocessing instructions | [Telecom Italia dataset](https://doi.org/10.7910/DVN/EGZHFV) · [Data preparation guide](data/README.md) |
| Observations, saved forecasts, and scores used by the dashboard | [Experiment catalog](web/data/catalog.json) · [Milan evaluation data](web/data/research/gecos-r30-1426/) · [File formats](docs/web-data-contract.md) |
| Effects of cell grouping, forecast calibration, and model inputs on accuracy | [Ablation results](docs/research/ablation/README.md) |
| Scripts that convert saved model outputs into dashboard files | [GECOS exporter](scripts/export_research_1009.py) · [Standalone TabICLv2 exporter](scripts/export_standalone_tabiclv2.py) · [Hybrid exporter](scripts/export_research_1426.py) |
| Python code for data validation and the synthetic forecasting example | [Python package](src/traffic_forecasting/) · [Sample CSV](data/sample/traffic.csv) · [Tests](tests/) |
| Static dashboard and deployment | [HTML entry point](web/index.html) · [JavaScript and CSS](web/assets/) · [GitHub Pages workflow](.github/workflows/ci.yml) |

**Reading the forecasts for one cell.** For cell 5341, the JSON file contains the observations (`actual`), hybrid forecasts (`predicted`), and scoring mask (`valid`). The GECOS and standalone files each contain one little-endian 64-bit floating-point forecast per timestamp. Use the same index in all three files and the UTC time axis to compare a single observation. [Cell 5341 JSON](web/data/research/gecos-r30-1426/series/5341.json) · [UTC time axis](web/data/research/gecos-r30-1426/time-axis.json) · [GECOS forecasts](web/data/research/gecos-r30-1426/baseline/series/5341.bin) · [Standalone forecasts](web/data/research/gecos-r30-1426/standalone/series/5341.bin)

## Results in the dashboard

The comparison uses Telecom Italia observations from November 2013. Training uses the first 20 days. The evaluation period falls within the last ten days used for validation. All three models share 1,427 forecast times and **1,283,738 valid cell–time pairs**. [Evaluation protocol](docs/research-protocol.md)

| Model and score file | Micro MAPE | Micro MAE | Macro MAPE | Macro MAE |
| --- | ---: | ---: | ---: | ---: |
| [GECOS baseline](web/data/research/gecos-r30-1426/baseline/comparison.json) | 11.0196% | 29.6401 | 11.0244% | 29.6336 |
| [Standalone TabICLv2](web/data/research/gecos-r30-1426/standalone/comparison.json) | 9.4004% | 28.2197 | 9.4039% | 28.2139 |
| [GECOS–TabICLv2 hybrid](web/data/research/gecos-r30-1426/metrics.json) | **8.9497%** | **27.8014** | **8.9540%** | **27.7958** |

MAPE measures absolute percentage error. MAE measures absolute error in the original activity units. Micro scores give each valid observation equal weight. Macro scores give each cell equal weight.

The GECOS and standalone rows score the average forecast from three runs. For GECOS, averaging the three runs' individual MAPE scores instead gives **11.0544%**, the baseline in the course report. [Model development and results](docs/research/gecos-0975-1439-summary.md) · [Compare models in Traffic Lab](https://2026-fall-capstone-design.github.io/mobile-network-traffic-forecasting/#metrics-section)

## Run locally

Use Git and uv to serve the dashboard with the data included in this repository.

```bash
git clone https://github.com/2026-fall-capstone-design/mobile-network-traffic-forecasting.git
cd mobile-network-traffic-forecasting
uv sync --locked
uv run --locked python -m http.server 8000 --bind 127.0.0.1 --directory web
```

Open the dashboard at [localhost:8000](http://localhost:8000). From a second terminal in the repository root, you can validate the published files and run the small synthetic example.

```bash
uv run --locked python -m traffic_forecasting check-data --site web
uv run --locked python -m traffic_forecasting demo --config configs/demo.yaml --output artifacts/demo-preview
```
