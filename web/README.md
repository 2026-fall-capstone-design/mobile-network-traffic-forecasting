# Dashboard development guide

Traffic Lab is a static dashboard that reads saved forecasts and displays cell-level time series, evaluation metrics, and maps. [Live dashboard](https://2026-fall-capstone-design.github.io/mobile-network-traffic-forecasting/) · [Dashboard data formats](../docs/web-data-contract.md)

## Finding a forecast

The default Milan experiment includes the final hybrid from record 1426, the GECOS baseline from record 1009, and standalone TabICLv2. For a quick check, select cell 5341 at 10:50 Milan time on November 28. The observation is 10.728588, the hybrid forecast is 23.610369, and the GECOS forecast is 24.506834. Switch models to compare the errors, map, and scores for the same cell and time. The experiment selector also offers an hourly synthetic demo with last-observation and 24-hour seasonal baselines.

| Files | Purpose |
| --- | --- |
| `index.html`, `assets/` | Experiment selection, time series, errors, full-run scores, and the grid map |
| `data/catalog.json` | Available experiments and the default run |
| `data/research/gecos-r30-1426/` | Published evaluation series, map files, and metrics |
| `data/manifest.json`, `data/metrics/`, `data/predictions/` | Synthetic demo metadata and outputs |

## Run locally

From the repository root, use uv to start the server with the project's [pinned Python version](../.python-version).

```bash
uv run --locked python -m http.server 8000 --bind 127.0.0.1 --directory web
```

Open the [local dashboard](http://localhost:8000) and refresh the page after editing. Serve the files over HTTP so the browser can fetch the JSON. The dashboard loads files for the selected cell and time window. To update the forecasts, follow the [data preparation guide](../data/README.md).

## Reading the display

- **Observations and forecasts.** The time series shows activity for the selected cell. Error is the forecast minus the observation. In the Milan data, six hours contain 36 targets and 24 hours contain 144.
- **Overall performance.** Micro MAPE pools eligible observations across all 900 cells. Macro MAPE weights eligible cells equally. The comparison also includes per-seed GECOS scores and the paper's 900-cell reference value. The overall scores cover the full evaluation window regardless of the current cell or chart interval.
- **Grid map.** The map displays all 900 cells at one time. Observations and forecasts share a color scale. Selecting a cell opens its time series.
- **Time zone.** The Milan run displays local time and uses UTC milliseconds as stored keys. The synthetic demo displays UTC.

![Milan observation and forecast maps at 10:50 local time on November 28, 2013. Cell 5341 has observed activity of 10.728588 and a hybrid forecast of 23.610369.](../docs/images/milan-900-evaluation-grid.png)

## Checking changes

Run the data and resource-path validator.

```bash
uv run --locked python -m traffic_forecasting check-data --site web
```

Check the affected interactions in a browser.

- Switch the experiment, model, and cell and check that the chart and numerical table update together.
- Verify that the chart covers the selected time range and that full-run scores still cover the complete evaluation period.
- Try the filters, charts, and tables at a narrow viewport width.
- Use the keyboard to operate the selectors, numerical table, and retry control.
- Verify that a load failure displays a message and that retry works after the resource becomes available.

Use page-relative asset paths such as `./assets/...`. GitHub Pages serves this project under `/mobile-network-traffic-forecasting/`. A path beginning with `/assets/` resolves at the domain root.

## GitHub Pages deployment

The [Checks and Pages workflow](../.github/workflows/ci.yml) runs `python-check`, `web-check`, and `archive-check` on pull requests and after a merge into `main`. On `main`, `deploy-pages` publishes the contents of `web/` once `python-check` and `web-check` pass.

Find the run for the merge commit in [GitHub Actions](https://github.com/2026-fall-capstone-design/mobile-network-traffic-forecasting/actions). After deployment, check the record 1426 metrics, the example values for cell 5341, and switching to the synthetic demo on the live dashboard.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No data locally | Open the site through the HTTP server and verify that `web/data/catalog.json` and the selected manifest exist. |
| Only one model or cell fails to load | Check manifest paths and the run, model, and cell IDs in the referenced JSON. |
| Charts do not appear | Look at the browser console and check whether Chart.js and `app.js` loaded. |
| A file loads locally but fails on Pages | Check the path's letter case and whether it begins at the domain root. |
| The deployed site still shows an older version | Check the workflow and deployment for the merge commit, then refresh the browser. |
