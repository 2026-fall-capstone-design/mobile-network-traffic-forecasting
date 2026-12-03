"use strict";

const $ = (id) => document.getElementById(id);
const dataRoot = new URL("./data/", document.baseURI);
const utc = dateFormatter("UTC");
const milan = dateFormatter("Europe/Rome");
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 });
const detailNumber = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });
const four = new Intl.NumberFormat("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const PAGE_SIZE = 24;
const REFERENCE_TIME = Date.UTC(2013, 10, 28, 9, 50);
const state = {
  catalog: null, entry: null, manifest: null, root: dataRoot, metrics: null,
  times: [], localTimes: [], cells: [], points: [], cellId: "", demoRun: null,
  index: 0, start: 0, end: 0, page: 0, epoch: 0, controller: null,
  charts: [], metricChart: null, grid: null, timer: 0, retry: null, demoObserver: null,
};

function dateFormatter(zone) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
}
function isResearch() { return state.entry?.kind === "research"; }
function selectedModel() {
  return isResearch() ? state.manifest.model_name
    : state.demoRun.models.find((model) => model.id === $("model").value).label;
}
function cellNumber(value) { return Number.isFinite(value) ? detailNumber.format(value) : "—"; }
function errorOf(point) {
  return point.valid && Number.isFinite(point.actual) && Number.isFinite(point.predicted)
    ? point.predicted - point.actual : null;
}
function options(id, items) {
  $(id).replaceChildren(...items.map(([value, label]) => new Option(label, value)));
}
function status(message, failed = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", failed);
}
function safeUrl(path, base = dataRoot) {
  const url = new URL(path, base);
  if (url.origin !== dataRoot.origin || !url.pathname.startsWith(base.pathname)) {
    throw new Error("Invalid result file path.");
  }
  return url;
}
async function json(path, base = state.root) {
  const response = await fetch(safeUrl(path, base), { signal: state.controller.signal });
  if (!response.ok) throw new Error("Could not load the selected results. Try again.");
  return response.json();
}
function begin(retry, resetRun = false) {
  state.controller?.abort();
  state.controller = new AbortController();
  state.retry = retry;
  state.epoch++;
  stopPlayback();
  $("results").setAttribute("aria-busy", "true");
  if (resetRun) {
    state.grid?.destroy();
    state.grid = null;
    $("results").hidden = true;
    $("model").disabled = true;
    $("cell").disabled = true;
    $("period").disabled = true;
    $("target-controls").hidden = true;
  }
  $("retry").hidden = true;
  status("Loading results…");
  return state.epoch;
}
function fail(error, epoch) {
  if (error.name === "AbortError" || epoch !== state.epoch) return;
  $("results").hidden = true;
  $("results").setAttribute("aria-busy", "false");
  $("retry").hidden = false;
  status(error.message, true);
}
function finish() {
  $("results").hidden = false;
  $("results").setAttribute("aria-busy", "false");
  $("run").disabled = false;
  $("model").disabled = false;
  $("cell").disabled = false;
  $("period").disabled = false;
  $("target-controls").hidden = !isResearch();
  status(isResearch() ? "Milan evaluation · Select a cell or a target time."
    : "Synthetic demo · Select a model and cell.");
}
function setCells(entries, selected) {
  $("cell-options").replaceChildren(...entries.map((item) => new Option(String(item.id), String(item.id))));
  $("cell").value = String(selected);
  $("cell").setCustomValidity("");
}
async function boot() {
  const epoch = begin(boot, true);
  try {
    const catalog = await json("catalog.json", dataRoot);
    if (epoch !== state.epoch) return;
    if (catalog.schema_version !== "2.0" || !catalog.runs?.length) throw new Error("Unsupported experiment catalog.");
    state.catalog = catalog;
    options("run", catalog.runs.map((entry) => [entry.id, entry.name]));
    $("run").value = catalog.default_run;
    $("run").disabled = false;
    await loadRun();
  } catch (error) { fail(error, epoch); }
}
async function loadRun() {
  const epoch = begin(loadRun, true);
  try {
    const entry = state.catalog.runs.find((item) => item.id === $("run").value);
    const manifest = await json(entry.path, dataRoot);
    if (epoch !== state.epoch) return;
    state.entry = entry;
    state.manifest = manifest;
    state.root = new URL("./", safeUrl(entry.path));
    if (isResearch()) {
      if (manifest.schema_version !== "2.0" || manifest.run_id !== entry.id) throw new Error("Unexpected research manifest.");
      const [times, cells, metrics] = await Promise.all([
        json(manifest.time_axis_path), json(manifest.cells_path), json(manifest.metrics_path),
      ]);
      if (epoch !== state.epoch) return;
      state.times = times;
      state.localTimes = times.map((ms) => milan.format(ms));
      state.cells = cells;
      state.metrics = metrics;
      state.index = Math.max(0, times.indexOf(REFERENCE_TIME));
      options("model", [[manifest.model_id, manifest.model_name]]);
      setCells(cells, cells.find((cell) => cell.id === 5341)?.id ?? cells[0].id);
      options("period", [["144", "24 hours"], ["36", "6 hours"], ["all", "Full evaluation"]]);
      $("target-time").min = state.localTimes[0].replace(" ", "T");
      $("target-time").max = state.localTimes.at(-1).replace(" ", "T");
    } else {
      state.demoRun = manifest.runs?.find((run) => run.id === entry.id);
      if (manifest.schema_version !== "1.0" || !state.demoRun) throw new Error("Unexpected demo manifest.");
      const metrics = await json(state.demoRun.metrics_path);
      if (epoch !== state.epoch) return;
      if (metrics.run_id !== entry.id) throw new Error("The demo metrics do not match the selected run.");
      state.metrics = metrics;
      options("model", state.demoRun.models.map((model) => [model.id, model.label]));
      chooseDemoCells();
      options("period", [["all", "Full time range"], ["12", "Last 12 hours"], ["6", "Last 6 hours"]]);
    }
    $("dataset-notice").textContent = isResearch()
      ? "Milan · 900 cells · 10-minute forecasts" : "Synthetic demo · Hourly traffic from three example cells.";
    await loadCell(epoch);
  } catch (error) { fail(error, epoch); }
}
function chooseDemoCells() {
  const model = state.demoRun.models.find((m) => m.id === $("model").value);
  state.cells = model.series.map((series) => ({ id: series.cell_id, path: series.path }));
  const previous = state.cells.find((item) => String(item.id) === $("cell").value);
  setCells(state.cells, previous?.id ?? state.cells[0].id);
}
async function loadCell(epoch, desiredIndex) {
  const cellId = $("cell").value;
  const cell = state.cells.find((item) => String(item.id) === cellId);
  if (!cell) throw new Error("Choose one of the published cell IDs.");
  const path = isResearch() ? state.manifest.series_template.replace("{cell_id}", cellId) : cell.path;
  const series = await json(path);
  if (epoch !== state.epoch) return;
  if (String(series.cell_id) !== cellId) throw new Error("The series does not match the selected cell.");
  if (isResearch()) {
    if (![series.actual, series.predicted, series.valid].every((v) => v?.length === state.times.length)) {
      throw new Error("The cell series does not match the evaluation timeline.");
    }
    state.points = state.times.map((timestamp, i) => ({
      timestamp, actual: series.actual[i], predicted: series.predicted[i], valid: Boolean(series.valid[i]),
    }));
    if (desiredIndex !== undefined) state.index = desiredIndex;
  } else {
    if (series.run_id !== state.entry.id || series.model_id !== $("model").value || !series.points?.length) {
      throw new Error("Unexpected demo series.");
    }
    state.points = series.points.map((p) => ({ ...p, timestamp: Date.parse(p.timestamp), valid: true }));
    state.times = state.points.map((p) => p.timestamp);
    state.localTimes = state.times.map((t) => utc.format(t));
    state.index = state.times.length - 1;
  }
  state.cellId = cellId;
  finish();
  renderMetrics();
  renderRecord();
  renderWindow();
  if (isResearch()) {
    if (!state.grid) {
      state.grid = window.ResearchGrid.mount($("research-grid"), {
        manifest: state.manifest, cells: state.cells, times: state.times, baseUrl: state.root,
        cellId: Number(cellId), timeIndex: state.index,
        onSelectCell: (id) => selectCell(String(id)),
        onSelectTime: (index) => selectTime(index),
      });
    } else {
      state.grid.selectCell(Number(cellId));
      state.grid.selectTime(state.index);
    }
  }
}
async function selectCell(id, desiredIndex) {
  if (!state.cells.some((c) => String(c.id) === id)) {
    $("cell").setCustomValidity("Enter a cell ID from this experiment.");
    $("cell").reportValidity();
    return;
  }
  $("cell").value = id;
  $("cell").setCustomValidity("");
  const epoch = begin(() => selectCell(id, desiredIndex));
  try { await loadCell(epoch, desiredIndex); } catch (error) { fail(error, epoch); }
}

function stopPlayback() {
  state.demoObserver?.disconnect();
  state.demoObserver = null;
  clearInterval(state.timer);
  state.timer = 0;
  $("play").textContent = "Play";
}
function setWindow() {
  const max = state.times.length;
  const count = $("period").value === "all" ? max : Math.min(Number($("period").value), max);
  const anchor = isResearch() ? state.index : max - 1;
  state.end = Math.max(count, anchor + 1);
  state.start = state.end - count;
  state.index = Math.max(state.start, Math.min(state.index, state.end - 1));
}
function updateReadout() {
  const i = state.index;
  const point = state.points[i];
  const stamp = state.localTimes[i];
  const label = stamp + (isResearch() ? " Milan · " + utc.format(point.timestamp) + " UTC" : " UTC");
  $("playhead").textContent = label;
  $("scrub").value = i - state.start;
  $("scrub").setAttribute("aria-valuetext", label);
  $("target-time").value = stamp.replace(" ", "T");
  $("target-time").setCustomValidity("");
  $("target-actual").textContent = cellNumber(point.actual);
  $("target-predicted").textContent = cellNumber(point.predicted);
  $("target-error").textContent = cellNumber(errorOf(point));
}
function selectTime(index, duringPlayback = false) {
  if (!Number.isInteger(index) || index < 0 || index >= state.times.length) return;
  if (!duringPlayback) stopPlayback();
  state.index = index;
  if (index < state.start || index >= state.end) {
    renderWindow();
  } else {
    updateReadout();
    if (isResearch()) {
      for (const chart of state.charts) chart.draw();
    } else {
      const counts = state.points.slice(state.start, state.end);
      const visible = index - state.start;
      state.charts[0].data.datasets[0].data = counts.map((p, i) => i <= visible ? p.actual : null);
      state.charts[0].data.datasets[1].data = counts.map((p, i) => i <= visible ? p.predicted : null);
      state.charts[1].data.datasets[0].data = counts.map((p, i) => i <= visible ? errorOf(p) : null);
      for (const chart of state.charts) chart.update("none");
    }
    if ($("point-details").open) {
      state.page = Math.floor((index - state.start) / PAGE_SIZE);
      renderTable();
    }
  }
  state.grid?.selectTime(index);
}
function play() {
  if (state.timer) { stopPlayback(); return; }
  if (state.index >= state.end - 1) selectTime(state.start);
  $("play").textContent = "Pause";
  state.timer = setInterval(() => {
    if (state.index >= state.end - 1) { stopPlayback(); return; }
    selectTime(state.index + 1, true);
  }, 240);
}
function row(values, tag = "td") {
  const el = document.createElement("tr");
  for (const v of values) {
    const cell = document.createElement(tag);
    if (tag === "th") cell.scope = "col";
    cell.textContent = v;
    el.append(cell);
  }
  return el;
}
function renderTable() {
  const total = state.end - state.start;
  const pages = Math.ceil(total / PAGE_SIZE);
  state.page = Math.max(0, Math.min(state.page, pages - 1));
  const start = state.start + state.page * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, state.end);
  const rows = state.points.slice(start, end).map((p, j) => {
    const i = start + j;
    const r = row([state.localTimes[i], cellNumber(p.actual), cellNumber(p.predicted), cellNumber(errorOf(p))]);
    if (i === state.index) r.setAttribute("aria-current", "true");
    return r;
  });
  $("point-rows").replaceChildren(...rows);
  $("table-pagination").hidden = pages <= 1;
  $("page-range").textContent = `${start - state.start + 1}–${end - state.start} of ${total}`;
  $("prev-page").disabled = state.page === 0;
  $("next-page").disabled = state.page >= pages - 1;
}
function theme(canvas) {
  if (typeof Chart === "undefined") throw new Error("The chart library could not be loaded.");
  const style = getComputedStyle(canvas);
  const css = (key) => style.getPropertyValue(key).trim();
  Chart.defaults.color = css("--chart-tick");
  Chart.defaults.font.family = css("--font");
  return css;
}
const targetCursor = {
  id: "targetCursor",
  afterDatasetsDraw(chart) {
    const x = chart.scales.x.getPixelForValue(state.index - state.start);
    const { ctx, chartArea } = chart;
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = getComputedStyle(chart.canvas).getPropertyValue("--chart-tick");
    ctx.setLineDash([3, 4]);
    ctx.moveTo(x, chartArea.top); ctx.lineTo(x, chartArea.bottom); ctx.stroke();
    ctx.restore();
  },
};
function renderWindow() {
  stopPlayback();
  setWindow();
  for (const chart of state.charts) chart.destroy();
  state.charts = [];
  const points = state.points.slice(state.start, state.end);
  const labels = state.localTimes.slice(state.start, state.end);
  const axisZone = isResearch() ? "Milan" : "UTC";
  const unit = isResearch() ? state.manifest.unit : state.manifest.dataset.unit;
  $("chart-caption").textContent = `${selectedModel()} · Cell ${state.cellId} · ${unit}`;
  $("chart-range").textContent = `${labels[0]} – ${labels.at(-1)} ${axisZone} · ${points.length} targets`;
  $("time-heading").textContent = "Target time (" + axisZone + ")";
  $("scrub").min = 0;
  $("scrub").max = points.length - 1;
  const css = theme($("forecast"));
  const errors = points.map(errorOf);
  const configs = [
    {id: "forecast", type: "line", y: unit, datasets: [
      {label: "Actual", data: points.map((p) => p.actual), borderColor: css("--chart-actual"), backgroundColor: css("--chart-actual")},
      {label: "Predicted", data: points.map((p) => p.predicted), borderColor: css("--chart-predicted"), backgroundColor: css("--chart-predicted"), borderDash: [6, 4]},
    ]},
    {id: "error-chart", type: "bar", y: "Prediction error (" + unit + ")", datasets: [
      {label: "Predicted − Actual", data: errors, backgroundColor: errors.map((v) => v >= 0 ? css("--chart-over") : css("--chart-under"))},
    ]},
  ];
  for (const config of configs) {
    state.charts.push(new Chart($(config.id), {
      type: config.type, data: { labels, datasets: config.datasets }, plugins: [targetCursor],
      options: {
        responsive: true, maintainAspectRatio: false, animation: false, spanGaps: false,
        interaction: {mode: "index", intersect: false},
        onClick: (_, hits) => { if (hits.length) selectTime(state.start + hits[0].index); },
        elements: {line: {borderWidth: 2}, point: {radius: points.length > 150 ? 0 : 2, hoverRadius: 4}},
        plugins: {legend: {display: false}, tooltip: {callbacks: {
          title: (items) => {
            if (!items.length) return "";
            const i = state.start + items[0].dataIndex;
            return state.localTimes[i] + (isResearch() ? " Milan · " + utc.format(state.times[i]) + " UTC" : " UTC");
          },
        }}},
        scales: {
          x: {grid: {display: false}, ticks: {maxRotation: 0, maxTicksLimit: 6,
            callback(value) { const label = this.getLabelForValue(value); return labels[0].slice(0,10) === labels.at(-1).slice(0,10) ? label.slice(11) : label.slice(5); },
          }},
          y: {beginAtZero: true, title: {display: true, text: config.y}, grid: {color: css("--chart-grid")}},
        },
      },
    }));
  }
  state.page = Math.floor((state.index - state.start) / PAGE_SIZE);
  renderTable();
  updateReadout();
  if (!isResearch() && "IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    state.demoObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        state.demoObserver?.disconnect();
        state.demoObserver = null;
        play();
      }
    }, {threshold: 0.4});
    state.demoObserver.observe($("forecast"));
  }
}

const researchMetrics = [
  ["micro_mape_percent", "Micro MAPE", "Mean percentage error magnitude across valid targets", true],
  ["micro_mae", "Micro MAE", "Mean absolute error across valid targets", false],
  ["macro_mape_percent", "Macro MAPE", "Mean of cell-level percentage errors", true],
  ["macro_mae", "Macro MAE", "Mean of cell-level absolute errors", false],
];
const demoMetrics = [
  ["mae", "MAE", "Mean absolute error"],
  ["rmse", "RMSE", "Root mean squared error"],
  ["macro_rmse", "Macro RMSE", "Average RMSE across cells"],
];
function renderMetrics() {
  const research = isResearch();
  const fields = research ? researchMetrics : demoMetrics;
  const rows = research ? [state.metrics] : state.metrics.rows;
  const selected = research ? state.metrics : rows.find((item) => item.model_id === $("model").value);
  const format = (value, percent) => (research ? four : number).format(value) + (percent ? "%" : "");
  const cards = fields.map(([key, label, description, percent]) => {
    const article = document.createElement("article");
    article.className = "panel kpi";
    const title = document.createElement("h3");
    title.textContent = label;
    const subtitle = document.createElement("span");
    subtitle.textContent = description;
    const value = document.createElement("p");
    value.id = key.replaceAll("_", "-");
    value.textContent = format(selected[key], percent);
    title.append(subtitle); article.append(title, value);
    return article;
  });
  $("kpis").classList.toggle("research", research);
  $("kpis").replaceChildren(...cards);
  const cells = research ? selected.cell_count : selected.n_cells;
  const valid = research ? selected.valid_count : selected.n_points;
  $("metric-scope").textContent = `${selectedModel()} · ${number.format(cells)} cells · ${number.format(valid)} valid pairs`;
  state.metricChart?.destroy();
  state.metricChart = null;
  $("metric-chart-panel").hidden = research;
  $("metric-rows").closest(".bento").classList.toggle("research", research);
  if (research) {
    const cell = state.cells.find((c) => String(c.id) === state.cellId);
    $("metric-caption").textContent = "Selected cell · full evaluation period";
    $("metric-headings").replaceChildren(...row(["Cell ID", "Valid pairs", "MAPE", "MAE"], "th").children);
    $("metric-rows").replaceChildren(row([cell.id, number.format(cell.valid_count), format(cell.mape_percent, true), format(cell.mae)]));
    return;
  }
  const labelOf = (item) => state.demoRun.models.find((model) => model.id === item.model_id).label;
  $("metric-caption").textContent = "Model performance on the same evaluation samples";
  $("metric-headings").replaceChildren(...row(["Model", ...fields.map((f) => f[1])], "th").children);
  $("metric-rows").replaceChildren(...rows.map((item) => {
    const tr = row([labelOf(item), ...fields.map(([k]) => number.format(item[k]))]);
    tr.classList.toggle("selected", item === selected);
    return tr;
  }));
  const css = theme($("metric-chart"));
  state.metricChart = new Chart($("metric-chart"), {
    type: "bar",
    data: {labels: fields.map((f) => f[1]), datasets: rows.map((item, i) => ({
      label: labelOf(item), data: fields.map(([key]) => item[key]), backgroundColor: css("--series-" + (1 + i % 4)),
    }))},
    options: {responsive: true, maintainAspectRatio: false, animation: false,
      plugins: {legend: {position: "bottom"}}, scales: {y: {beginAtZero: true, title: {display: true, text: "Error (" + state.manifest.dataset.unit + ")"}}}},
  });
}
function link(text, href) {
  const a = document.createElement("a");
  a.textContent = text;
  a.href = href;
  return a;
}
function renderRecord() {
  const research = isResearch();
  const manifest = state.manifest;
  let entries;
  if (research) {
    $("dataset-description").textContent = "The hybrid model combines cell-cluster RCTL forecasts, applies TabICLv2 corrections, blends two forecasts, and applies a shared offset. Each point predicts the next ten-minute interval.";
    const from = state.localTimes[0], to = state.localTimes.at(-1);
    entries = [
      ["Experiment", "Research record " + manifest.record], ["Protocol", manifest.protocol_id],
      ["Evaluation window", from + " – " + to + " Milan"],
      ["Unit", manifest.unit], ["Evaluation", "The evaluation targets overlap the validation period (independent_test=false)."],
      ["Missing forecasts", "The eight preceding observations and the target must be available for evaluation. Observed activity is shown wherever recorded."],
    ];
    const source = manifest.source;
    $("attribution").replaceChildren("Source: ", link(source.title, source.url), " · " + source.owner + " · ",
      link(source.credit, source.credit_url), ". Adapted evaluation data: ", link(source.license, source.license_url), ".");
  } else {
    const run = state.demoRun;
    $("dataset-description").textContent = manifest.dataset.description;
    entries = [
      ["Dataset", manifest.dataset.id], ["Test window", utc.format(Date.parse(run.test_start)) + " – " + utc.format(Date.parse(run.test_end)) + " UTC"],
      ["Unit", manifest.dataset.unit], ["Generated", utc.format(Date.parse(run.generated_at)) + " UTC"],
      ["Code version", run.provenance.commit?.slice(0,10) ?? "Not recorded"],
    ];
  }
  $("attribution").hidden = !research;
  $("record").replaceChildren(...entries.flatMap(([key,value]) => {
    const dt = document.createElement("dt"), dd = document.createElement("dd");
    dt.textContent = key; dd.textContent = value;
    return [dt,dd];
  }));
}

$("run").addEventListener("change", loadRun);
$("model").addEventListener("change", () => {
  if (!isResearch()) chooseDemoCells();
  selectCell($("cell").value);
});
$("cell").addEventListener("input", () => {
  $("cell").setCustomValidity("");
  if (state.cells.some((c) => String(c.id) === $("cell").value)) selectCell($("cell").value);
});
$("cell").addEventListener("change", () => {
  if (!state.cells.some((c) => String(c.id) === $("cell").value)) {
    $("cell").setCustomValidity("Select a published cell ID."); $("cell").reportValidity();
  }
});
$("target-time").addEventListener("change", () => {
  const value = $("target-time").value.slice(0,16).replace("T", " ");
  const i = state.localTimes.indexOf(value);
  if (i < 0 || !$("target-time").validity.valid) {
    $("target-time").setCustomValidity("Choose a ten-minute target in the evaluation window.");
    $("target-time").reportValidity();
    return;
  }
  selectTime(i);
});
$("target-time").addEventListener("input", () => $("target-time").setCustomValidity(""));
$("reference").addEventListener("click", () => {
  const i = state.times.indexOf(REFERENCE_TIME);
  if (state.cellId === "5341" && $("results").getAttribute("aria-busy") !== "true") selectTime(i);
  else selectCell("5341", i);
});
$("period").addEventListener("change", renderWindow);
$("play").addEventListener("click", play);
$("scrub").addEventListener("input", () => selectTime(state.start + Number($("scrub").value)));
$("point-details").addEventListener("toggle", () => {
  if ($("point-details").open && state.points.length) {
    state.page = Math.floor((state.index - state.start) / PAGE_SIZE);
    renderTable();
  }
});
$("prev-page").addEventListener("click", () => { state.page--; renderTable(); });
$("next-page").addEventListener("click", () => { state.page++; renderTable(); });
$("retry").addEventListener("click", () => state.retry?.());
boot();
