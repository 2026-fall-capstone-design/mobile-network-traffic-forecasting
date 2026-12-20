# Mobile Network Traffic Forecasting in Milan

**Team 9 · Capstone Design Project · Sungkyunkwan University · Fall 2026**

We forecast internet activity ten minutes ahead for 900 grid cells in central Milan, using a retrained GECOS model as the baseline. Standalone TabICLv2 predicts from recent traffic, calendar features, local calls and texts, and neighboring cells’ activity, while the GECOS–TabICLv2 hybrid corrects GECOS forecasts from four groupings of the same cells.

**[Open the live dashboard](https://2026-fall-capstone-design.github.io/mobile-network-traffic-forecasting/#filters)**

## Where to find the project materials

- **GitHub Pages** hosts Traffic Lab. Select a cell to compare observations and saved forecasts over time, or select a timestamp to explore errors on the city map.
- **This GitHub repository** contains the dashboard source, data export and validation scripts, published observations and forecasts, and supporting research records. The [code and data guide](#code-and-data) links to each.
- **iCampus** is the course submission site. Team 9 will submit the final source code for the **GECOS baseline**, **standalone TabICLv2**, and **GECOS–TabICLv2 hybrid** directly to the *Term Project Source Code / PPT / Resources Files Submission* assignment.

GECOS research records **1–642** cover the work before the team received the lab’s UPC clustering and RCTL forecasting code in **record 643**. From that point, the public archive summarizes the methods and results, and the team reserves the lab-based model source for iCampus. [Record 642](docs/research/records/0642-research-direction.md) · [Records 643–773](docs/research/gecos-0643-0773-summary.md) · [Research archive](docs/research/README.md)

## Code and data

| What you need | Where to find it |
| --- | --- |
| Original Milan internet-activity data and preprocessing instructions | [Telecom Italia dataset](https://doi.org/10.7910/DVN/EGZHFV) · [Data preparation guide](data/README.md) |
| Observations, saved forecasts, and scores used by the dashboard | [Experiment catalog](web/data/catalog.json) · [Milan evaluation data](web/data/research/gecos-r30-1426/) · [File formats](docs/web-data-contract.md) |
| Effects of cell grouping, forecast calibration, and model inputs on accuracy | [Ablation results](docs/research/ablation/README.md) |
| Scripts that convert saved model outputs into dashboard files | [GECOS exporter](scripts/export_research_1009.py) · [Standalone TabICLv2 exporter](scripts/export_standalone_tabiclv2.py) · [Hybrid exporter](scripts/export_research_1426.py) |
| Python code for data validation and the synthetic forecasting example | [Python package](src/traffic_forecasting/) · [Sample CSV](data/sample/traffic.csv) · [Tests](tests/) |
| Static dashboard and deployment | [HTML entry point](web/index.html) · [JavaScript and CSS](web/assets/) · [GitHub Pages workflow](.github/workflows/ci.yml) |

<a name="results-in-the-dashboard"></a>

## Model comparison

All three models use Telecom Italia observations from November 2013. Training uses the first 20 days, and the evaluation window falls within the last ten days used for validation. The models are scored at the same **1,427 forecast times** on **1,283,738 valid cell–time pairs**. [Evaluation protocol](docs/research-protocol.md)

| Model and score file | Micro MAPE | Micro MAE | Macro MAPE | Macro MAE |
| --- | ---: | ---: | ---: | ---: |
| [GECOS baseline](web/data/research/gecos-r30-1426/baseline/comparison.json) | 11.0196% | 29.6401 | 11.0244% | 29.6336 |
| [Standalone TabICLv2](web/data/research/gecos-r30-1426/standalone/comparison.json) | 9.4004% | 28.2197 | 9.4039% | 28.2139 |
| [GECOS–TabICLv2 hybrid](web/data/research/gecos-r30-1426/metrics.json) | **8.9497%** | **27.8014** | **8.9540%** | **27.7958** |

**GECOS baseline in the course report.** The dashboard and Table XIII of the final report both show a micro MAPE of **11.0196%** for GECOS. They average the predictions from three seeds at each cell and time before scoring the resulting forecast. Table XIV separately reports **11.0544%**, the mean of the three individual micro MAPE scores. The standalone TabICLv2 row also scores the mean forecast from three runs. [Model development and results](docs/research/gecos-0975-1439-summary.md)

MAPE is mean absolute percentage error. MAE is mean absolute error in the original activity units. Micro scores give each valid observation equal weight, and macro scores give each cell equal weight. [Compare models in Traffic Lab](https://2026-fall-capstone-design.github.io/mobile-network-traffic-forecasting/#metrics-section)

<details>
<summary>Example forecast for one cell</summary>

For cell **5341**, the JSON file contains the observed traffic (`actual`), the hybrid forecast (`predicted`), and whether each observation counts toward the scores (`valid`). Use the same position on the UTC time axis to compare all three forecasts for a single observation.

- [Observations and hybrid forecasts](web/data/research/gecos-r30-1426/series/5341.json) · [UTC time axis](web/data/research/gecos-r30-1426/time-axis.json)
- [GECOS baseline forecasts](web/data/research/gecos-r30-1426/baseline/series/5341.bin) · [Standalone TabICLv2 forecasts](web/data/research/gecos-r30-1426/standalone/series/5341.bin) · [Binary layout and indexing](docs/web-data-contract.md#gecos-baseline-from-record-1009)

</details>
