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
const replayMotion = {
  preference: matchMedia("(prefers-reduced-motion: reduce)"),
  active: false, frame: 0, started: 0, duration: 0, position: 0,
  layers: new Map(), rolls: new Map(),
};
const replayCanvasVisibility = new WeakMap();
const replayObserver = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
  for (const entry of entries) replayCanvasVisibility.set(entry.target, entry.isIntersecting);
}, {rootMargin:"64px"}) : null;
// Continuous chart travel, with an eased typographic handoff on each real tick.
const replayTiming = {
  step: (count) => count <= 36 ? 470 : count <= 144 ? 350 : 270,
  cursor: (phase) => phase,
  digits: { duration: 155, offset: 4, easing: "cubic-bezier(.22,.72,.34,1)" },
};
const state = {
  catalog: null, entry: null, manifest: null, root: dataRoot, metrics: null,
  comparison: null, comparisons: [], displayedModel: "",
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
  return isResearch() ? (selectedComparison()?.model_name ?? state.manifest.model_name)
    : state.demoRun.models.find((model) => model.id === $("model").value).label;
}
function selectedComparison() {
  return isResearch() ? state.comparisons.find(c => c.model_id === $("model").value) : null;
}
function baselineSelected() { return Boolean(selectedComparison()); }
function activeComparison() { return selectedComparison() ?? state.comparison; }
function shortComparison(model) {
  return model?.model_id === "standalone-tabiclv2-ensemble" ? "Standalone TabICLv2" : "GECOS baseline";
}
function selectForecasts() {
  const model = activeComparison();
  const alternative = baselineSelected();
  for (const point of state.points) {
    point.predicted = alternative ? point.forecasts[model.model_id] : point.hybrid;
    point.other = alternative ? point.hybrid : point.forecasts[model?.model_id] ?? null;
  }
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
async function resultFile(path, base) {
  const response = await fetch(safeUrl(path, base), { signal: state.controller.signal });
  if (!response.ok) throw new Error("Could not load the selected results. Try again.");
  return response;
}
async function json(path, base = state.root) {
  return (await resultFile(path, base)).json();
}
async function loadComparison(path) {
  const root = new URL("./", safeUrl(path));
  const model = await json(path, dataRoot);
  return {...model, root, cells: await json(model.cells_path, root)};
}
async function comparisonSeries(model, id) {
  const path = model.series_template.replace("{cell_id}", id);
  const bytes = await (await resultFile(path, model.root)).arrayBuffer();
  if (bytes.byteLength !== state.times.length * 8) throw new Error("Incomplete comparison series.");
  return new DataView(bytes);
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
    state.comparison = null;
    state.comparisons = [];
    if (isResearch()) {
      if (manifest.schema_version !== "2.0" || manifest.run_id !== entry.id) throw new Error("Unexpected research manifest.");
      const paths = [entry.comparison_path, ...(entry.additional_comparison_paths ?? [])].filter(Boolean);
      const [times, cells, metrics, comparisons] = await Promise.all([
        json(manifest.time_axis_path), json(manifest.cells_path), json(manifest.metrics_path),
        Promise.all(paths.map(loadComparison)),
      ]);
      if (epoch !== state.epoch) return;
      state.times = times;
      state.localTimes = times.map((ms) => milan.format(ms));
      state.cells = cells;
      state.metrics = metrics;
      state.index = Math.max(0, times.indexOf(REFERENCE_TIME));
      const models = [[manifest.model_id, manifest.model_name]];
      for (const comparison of comparisons) {
        if (comparison.run_id !== entry.id || models.some(([id]) => id === comparison.model_id)) {
          throw new Error("Unexpected research comparison.");
        }
        models.push([comparison.model_id, comparison.model_name]);
      }
      state.comparisons = comparisons;
      state.comparison = comparisons[0] ?? null;
      options("model", models);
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
  const [series, comparisons] = await Promise.all([
    json(path), Promise.all(state.comparisons.map(model => comparisonSeries(model, cellId))),
  ]);
  if (epoch !== state.epoch) return;
  if (String(series.cell_id) !== cellId) throw new Error("The series does not match the selected cell.");
  if (isResearch()) {
    if (![series.actual, series.predicted, series.valid].every((v) => v?.length === state.times.length)) {
      throw new Error("The cell series does not match the evaluation timeline.");
    }
    state.points = state.times.map((timestamp, i) => {
      const forecasts = Object.fromEntries(state.comparisons.map((model, j) => {
        const value = comparisons[j].getFloat64(i * 8, true);
        if (Boolean(series.valid[i]) !== Number.isFinite(value)) {
          throw new Error("The comparison forecasts do not match the evaluation mask.");
        }
        return [model.model_id, Number.isFinite(value) ? value : null];
      }));
      return {timestamp, actual: series.actual[i], valid: Boolean(series.valid[i]),
        hybrid: series.predicted[i], forecasts};
    });
    selectForecasts();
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
  state.displayedModel = $("model").value;
  finish();
  renderMetrics();
  renderRecord();
  renderWindow();
  if (isResearch()) {
    if (!state.grid) {
      state.grid = window.ResearchGrid.mount($("research-grid"), {
        manifest: state.manifest, cells: state.cells, times: state.times, baseUrl: state.root,
        cellId: Number(cellId), timeIndex: state.index, comparisons: state.comparisons,
        modelId: $("model").value,
        onSelectCell: (id) => selectCell(String(id)),
        onSelectTime: (index) => selectTime(index),
      });
    } else {
      state.grid.selectModel($("model").value);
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

// Each page load gets an invitation, until someone explicitly starts Play.
let playHintObserver = null;
let playHintInView = false;
function updatePlayHintVisibility() {
  if ($("play").hasAttribute("data-play-hint")) {
    $("play").toggleAttribute("data-play-hint-visible", playHintInView && !document.hidden);
  }
}
function armPlayHint() {
  const button = $("play");
  button.setAttribute("data-play-hint", "");
  if ("IntersectionObserver" in window) {
    playHintObserver = new IntersectionObserver(([entry]) => {
      playHintInView = entry.isIntersecting && entry.intersectionRatio >= .7;
      updatePlayHintVisibility();
    }, {threshold:.7, rootMargin:"-90px 0px -8px"});
    playHintObserver.observe(button);
  }
}
function consumePlayHint() {
  const button = $("play");
  if (!button.hasAttribute("data-play-hint")) return;
  button.removeAttribute("data-play-hint");
  button.removeAttribute("data-play-hint-visible");
  playHintObserver?.disconnect();
  playHintObserver = null;
}

function showPlaybackState(playing) {
  const control = $("play");
  control.dataset.playing = String(playing);
  ($("play-label") || control).textContent = playing ? "Pause" : "Play";
}
function stopPlayback(finishRoll = false) {
  state.demoObserver?.disconnect();
  state.demoObserver = null;
  clearInterval(state.timer);
  state.timer = 0;
  cancelAnimationFrame(replayMotion.frame);
  replayMotion.frame = 0;
  const wasMoving = replayMotion.active;
  replayMotion.active = false;
  for (const overlay of replayMotion.layers.values()) overlay.canvas.hidden = true;
  const track = $("scrub").closest(".replay-track");
  if (track) {
    track.removeAttribute("data-moving");
    track.style.removeProperty("--replay-visual-progress");
  }
  if (!finishRoll) for (const roll of replayMotion.rolls.values()) {
    roll.incoming.getAnimations?.().forEach((animation) => animation.cancel());
    roll.outgoing.getAnimations?.().forEach((animation) => animation.cancel());
    roll.outgoing.removeAttribute("data-text");
  }
  if (wasMoving) for (const chart of state.charts) chart.draw();
  showPlaybackState(false);
}
function exactText(element, text, animate) {
  if (!element || element.textContent === text) return;
  if (!animate || !element.animate) {
    const cached = replayMotion.rolls.get(element);
    if (cached) cached.incoming.textContent = text;
    else element.textContent = text;
    return;
  }
  let roll = replayMotion.rolls.get(element);
  if (!roll) {
    const shell = document.createElement("span");
    const incoming = document.createElement("span");
    const outgoing = document.createElement("span");
    shell.className = "replay-roll-shell";
    incoming.className = "replay-roll-current";
    outgoing.className = "replay-roll-old";
    outgoing.setAttribute("aria-hidden", "true");
    incoming.textContent = element.textContent;
    shell.append(incoming, outgoing);
    element.replaceChildren(shell);
    roll = {incoming, outgoing};
    replayMotion.rolls.set(element, roll);
  }
  const {incoming, outgoing} = roll;
  const {duration, offset, easing} = replayTiming.digits;
  incoming.getAnimations().forEach((animation) => animation.cancel());
  outgoing.getAnimations().forEach((animation) => animation.cancel());
  outgoing.dataset.text = incoming.textContent;
  incoming.textContent = text;
  // Only the new, published value exists as document text. The old glyphs
  // are an aria-hidden visual afterimage, never interpolated numerically.
  incoming.animate([
    { transform: `translateY(${offset}px)`, opacity: .78 },
    { transform: "translateY(0)", opacity: 1 }
  ], {duration, easing});
  const fade = outgoing.animate([
    { transform: "translateY(0)", opacity: .16 },
    { transform: `translateY(-${offset + 2}px)`, opacity: 0 }
  ], {duration:duration * .60, easing, fill:"none"});
  fade.onfinish = () => outgoing.removeAttribute("data-text");
}
function setWindow() {
  const max = state.times.length;
  const count = $("period").value === "all" ? max : Math.min(Number($("period").value), max);
  const anchor = isResearch() ? state.index : max - 1;
  state.end = Math.max(count, anchor + 1);
  state.start = state.end - count;
  state.index = Math.max(state.start, Math.min(state.index, state.end - 1));
}
function updateReadout(animate = false) {
  const i = state.index;
  const point = state.points[i];
  const stamp = state.localTimes[i];
  const local = stamp + (isResearch() ? " Milan" : " UTC");
  const alternative = isResearch() ? utc.format(point.timestamp) + " UTC" : "";
  const label = alternative ? local + " · " + alternative : local;
  if ($("replay-local") && $("replay-utc")) {
    exactText($("replay-local"), local, animate);
    exactText($("replay-utc"), alternative, animate);
    $("replay-utc").hidden = !alternative;
  } else {
    exactText($("playhead"), label, animate);
  }
  const scrub = $("scrub");
  const offset = i - state.start;
  const count = state.end - state.start;
  scrub.value = offset;
  scrub.setAttribute("aria-valuetext", label);
  scrub.style.setProperty("--replay-progress", (count > 1 ? offset * 100 / (count - 1) : 0) + "%");
  exactText($("replay-position"), `${number.format(offset + 1)} of ${number.format(count)}`, animate);
  if ($("replay-prev")) $("replay-prev").disabled = offset === 0;
  if ($("replay-next")) $("replay-next").disabled = offset === count - 1;
  $("play").disabled = count <= 1;
  $("target-time").value = stamp.replace(" ", "T");
  $("target-time").setCustomValidity("");
  exactText($("target-actual"), cellNumber(point.actual), animate);
  exactText($("target-predicted"), cellNumber(point.predicted), animate);
  if (state.comparison) exactText($("target-other"), cellNumber(point.other), animate);
  const error = errorOf(point);
  exactText($("target-error"), cellNumber(error), animate);
  $("target-error").dataset.direction = error > 0 ? "over" : error < 0 ? "under" : "";
}
function selectTime(index, duringPlayback = false, keepTooltip = false) {
  if (!Number.isInteger(index) || index < 0 || index >= state.times.length) return;
  if (!duringPlayback) stopPlayback();
  state.index = index;
  if (index < state.start || index >= state.end) {
    renderWindow();
  } else {
    updateReadout(duringPlayback && replayMotion.active);
    for (const chart of state.charts) {
      // A tooltip pinned by a chart click belongs to its timestamp, not to
      // a later replay or scrub. Redraw the full chart only when necessary.
      const cleared = !keepTooltip && clearChartHover(chart);
      if (!replayMotion.active || cleared) chart.draw();
    }
    if ($("point-details").open) {
      state.page = Math.floor((index - state.start) / PAGE_SIZE);
      renderTable();
    }
  }
  state.grid?.selectTime(index);
}
function clearChartHover(chart) {
  let cleared = false;
  if (chart.getActiveElements().length) { chart.setActiveElements([]); cleared = true; }
  if (chart.tooltip?.getActiveElements().length) {
    chart.tooltip.setActiveElements([], {x:0, y:0});
    cleared = true;
  }
  return cleared;
}
function paintReplay(position) {
  replayMotion.position = position;
  const count = state.end - state.start;
  const progress = (position - state.start) / (count - 1);
  const track = $("scrub").closest(".replay-track");
  // Match the native range thumb's eight-pixel inset, including on pause.
  track?.style.setProperty("--replay-visual-progress",
    `calc(${progress * 100}% + ${8 * (1 - 2 * progress)}px)`);
  for (const chart of state.charts) {
    if (replayCanvasVisibility.get(chart.canvas) === false) continue;
    const layer = getReplayLayer(chart);
    // CSS pixels match Chart.js element positions; only pixel density differs.
    layer.ctx.setTransform(layer.dpr, 0, 0, layer.dpr, 0, 0);
    layer.ctx.clearRect(0, 0, chart.width, chart.height);
    drawTargetCursor(chart, layer.ctx, position - state.start, layer);
  }
}
function runReplay(now) {
  if (!replayMotion.active) return;
  let phase = Math.min(1, (now - replayMotion.started) / replayMotion.duration);
  if (phase >= 1) {
    selectTime(state.index + 1, true);
    if (state.index >= state.end - 1) { stopPlayback(true); return; }
    // Keep a single beat aligned with real timestamps without rushing to
    // catch up after a suspended frame or dropping any published point.
    replayMotion.started = now - Math.min(now - replayMotion.started - replayMotion.duration, 24);
    phase = (now - replayMotion.started) / replayMotion.duration;
  }
  paintReplay(state.index + replayTiming.cursor(Math.max(0, phase)));
  replayMotion.frame = requestAnimationFrame(runReplay);
}
function play(event) {
  if (state.timer || replayMotion.active) {
    const snap = replayMotion.active ? Math.round(replayMotion.position) : state.index;
    if (snap !== state.index) selectTime(snap);
    else stopPlayback();
    return;
  }
  const count = state.end - state.start;
  if (count <= 1 || $("play").disabled || $("results").hidden || $("results").getAttribute("aria-busy") === "true") return;
  if (event?.isTrusted) consumePlayHint();
  if (state.index >= state.end - 1) selectTime(state.start);
  showPlaybackState(true);
  if (replayMotion.preference.matches) {
    state.timer = setInterval(() => {
      if (state.index >= state.end - 1) { stopPlayback(); return; }
      selectTime(state.index + 1, true);
      if (state.index >= state.end - 1) stopPlayback();
    }, replayTiming.step(count));
    return;
  }
  replayMotion.active = true;
  replayMotion.started = performance.now();
  replayMotion.duration = replayTiming.step(count);
  for (const chart of state.charts) {
    clearChartHover(chart);
    chart.draw();
  }
  const track = $("scrub").closest(".replay-track");
  if (track) track.dataset.moving = "true";
  paintReplay(state.index);
  replayMotion.frame = requestAnimationFrame(runReplay);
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
    const values = [state.localTimes[i], cellNumber(p.actual), cellNumber(p.predicted)];
    if (state.comparison) values.push(cellNumber(p.other));
    values.push(cellNumber(errorOf(p)));
    const r = row(values);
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
function replayPalette(chart) {
  const style = getComputedStyle(chart.canvas);
  return {tick:style.getPropertyValue("--chart-tick").trim(), actual:style.getPropertyValue("--chart-actual").trim()};
}
function getReplayLayer(chart) {
  let layer = replayMotion.layers.get(chart);
  if (!layer) {
    const canvas = document.createElement("canvas");
    canvas.className = "replay-chart-cursor";
    canvas.setAttribute("aria-hidden", "true");
    chart.canvas.parentElement.append(canvas);
    layer = {canvas, ctx:canvas.getContext("2d"), dpr:1, ...replayPalette(chart)};
    replayMotion.layers.set(chart, layer);
  }
  const dpr = Math.min(chart.currentDevicePixelRatio || 1, 2);
  const width = Math.max(1, Math.round(chart.width * dpr));
  const height = Math.max(1, Math.round(chart.height * dpr));
  if (layer.canvas.width !== width || layer.canvas.height !== height) {
    layer.canvas.width = width;
    layer.canvas.height = height;
  }
  // Removing hidden on every frame would invalidate layout.
  if (layer.canvas.hidden) layer.canvas.hidden = false;
  layer.dpr = dpr;
  return layer;
}
function drawTargetCursor(chart, ctx, offset, palette) {
  const i = Math.floor(offset);
  const phase = offset - i;
  const xAt = (index) => chart.scales.x.getPixelForValue(index);
  const forecast = chart.canvas.id === "forecast";
  const {chartArea:area} = chart;
  const lerp = (left, right) => left + (right - left) * phase;
  const x = phase > 0 ? lerp(xAt(i), xAt(i + 1)) : xAt(i);
  if (!area || !Number.isFinite(x) || x < area.left - 1 || x > area.right + 1) return;
  const traces = chart.data.datasets.map((series, order) => {
    if (!chart.isDatasetVisible(order) || !Number.isFinite(series.data[i])) return null;
    const marks = chart.getDatasetMeta(order).data;
    if (!Number.isFinite(marks[i]?.y)) return null;
    if (forecast && phase > 0 &&
        (!Number.isFinite(series.data[i + 1]) || !Number.isFinite(marks[i + 1]?.y))) return null;
    // The line markers follow existing line segments. Error bars remain
    // discrete, with their marker fixed to the last published observation.
    return {
      x:forecast ? x : xAt(i),
      y:forecast && phase > 0 ? lerp(marks[i].y, marks[i + 1].y) : marks[i].y,
      color:Array.isArray(series.backgroundColor) ? series.backgroundColor[i] : series.borderColor,
      order,
    };
  }).filter(Boolean);
  ctx.save();
  ctx.beginPath();
  ctx.strokeStyle = palette.tick;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 4]);
  ctx.moveTo(x, area.top); ctx.lineTo(x, area.bottom); ctx.stroke();
  ctx.setLineDash([]);

  const gap = forecast && traces.length === 2 ? Math.abs(traces[0].y - traces[1].y) : Infinity;
  if (Number.isFinite(gap) && gap > 9) {
    // Connect the two markers at one horizontal position. Between ticks,
    // this follows only the pixels of the existing chart, not a new analysis.
    ctx.beginPath();
    ctx.strokeStyle = palette.tick;
    ctx.lineWidth = 1.5;
    ctx.moveTo(x, traces[0].y); ctx.lineTo(x, traces[1].y); ctx.stroke();
  }
  for (const {x:markerX, y, color, order} of traces) {
    const x = markerX;
    ctx.beginPath();
    const marker = color || palette.actual;
    if (forecast && order === 0 && gap < 3) {
      // Show the observed ring around the forecast diamond at coincidence.
      ctx.arc(x, y, 7, 0, 2 * Math.PI);
      ctx.strokeStyle = "#fffdfa";
      ctx.lineWidth = 4.1;
      ctx.stroke();
      ctx.strokeStyle = marker;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      if (forecast && order === 1) {
        const r = gap < 3 ? 4 : 5.5;
        ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
        ctx.closePath();
      } else {
        ctx.arc(x, y, forecast ? 4.5 : 3.4, 0, 2 * Math.PI);
      }
      ctx.fillStyle = marker;
      ctx.fill();
      ctx.strokeStyle = "#fffdfa";
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }
  }
  ctx.restore();
}
const targetCursor = {
  id: "targetCursor",
  afterInit(chart) { replayObserver?.observe(chart.canvas); },
  afterDatasetsDraw(chart) {
    if (!replayMotion.active) {
      drawTargetCursor(chart, chart.ctx, state.index - state.start, replayPalette(chart));
    }
  },
  beforeDestroy(chart) { replayObserver?.unobserve(chart.canvas); },
  afterDestroy(chart) {
    replayMotion.layers.get(chart)?.canvas.remove();
    replayMotion.layers.delete(chart);
  },
};
function renderWindow(keepWindow = false) {
  stopPlayback();
  if (keepWindow !== true) setWindow();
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
  const compare = Boolean(state.comparison), useBaseline = baselineSelected();
  const comparisonLabel = shortComparison(activeComparison());
  const selectedLabel = compare ? (useBaseline ? comparisonLabel : "Final hybrid") : "Predicted";
  const otherLabel = useBaseline ? "Final hybrid" : comparisonLabel;
  const selectedColor = css(useBaseline ? "--chart-baseline" : "--chart-predicted");
  const otherColor = css(useBaseline ? "--chart-predicted" : "--chart-baseline");
  $("point-readout").classList.toggle("baseline-selected", useBaseline);
  $("legend-predicted").textContent = compare ? "Final hybrid" : "Predicted";
  $("legend-baseline").textContent = comparisonLabel;
  $("legend-baseline").hidden = !compare;
  $("other-readout").hidden = !compare;
  $("predicted-label").textContent = $("predicted-heading").textContent = selectedLabel;
  $("other-label").textContent = $("other-heading").textContent = otherLabel;
  $("other-heading").hidden = !compare;
  $("error-model").textContent = compare ? " · " + selectedLabel : "";
  $("error-label").textContent = $("error-heading").textContent = compare ? selectedLabel + " error" : "Prediction error";
  const errors = points.map(errorOf);
  const configs = [
    {id: "forecast", type: "line", y: unit, datasets: [
      {label: "Actual", data: points.map((p) => p.actual), borderColor: css("--chart-actual"), backgroundColor: css("--chart-actual")},
      {label: selectedLabel, data: points.map((p) => p.predicted), borderColor: selectedColor,
        backgroundColor: selectedColor, borderDash: useBaseline ? [2, 3] : [6, 4]},
      ...(compare ? [{label: otherLabel, data: points.map((p) => p.other), borderColor: otherColor,
        backgroundColor: otherColor, borderDash: useBaseline ? [6, 4] : [2, 3]}] : []),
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
        onClick: (_, hits) => { if (hits.length) selectTime(state.start + hits[0].index, false, true); },
        elements: {line: {borderWidth: 2}, point: {radius: points.length > (compare ? 72 : 150) ? 0 : 2, hoverRadius: 4}},
        plugins: {legend: {display: false}, tooltip: {
          backgroundColor: "#18251c",
          titleColor: "#ffffff",
          bodyColor: "#e8f1e3",
          borderColor: "#4d6250",
          borderWidth: 1,
          cornerRadius: 4,
          padding: 12,
          callbacks: {
          title: (items) => {
            if (!items.length) return "";
            const i = state.start + items[0].dataIndex;
            return isResearch()
              ? [state.localTimes[i] + " Milan", utc.format(state.times[i]) + " UTC"]
              : state.localTimes[i] + " UTC";
          },
          label: (item) => item.dataset.label + ": " + cellNumber(item.raw),
        }}},
        scales: {
          x: {grid: {display: false}, ticks: {font: {size: 10}, maxRotation: 0, maxTicksLimit: 6,
            callback(value) {
              const label = this.getLabelForValue(value);
              return labels[0].slice(0,10) === labels.at(-1).slice(0,10)
                ? label.slice(11) : [label.slice(5,10), label.slice(11)];
            },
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
  const selected = research ? (selectedComparison()?.metrics ?? state.metrics)
    : rows.find((item) => item.model_id === $("model").value);
  $("research-comparison").hidden = !state.comparison;
  if (state.comparison) renderComparison();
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
    const scores = selectedComparison()?.cells ?? state.cells;
    const cell = scores.find((c) => String(c.id) === state.cellId);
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
function renderComparison() {
  const {metrics, seed_mean: mean, seeds, paper} = state.comparison;
  const scoreRow = (name, s) => row([name, four.format(s.micro_mape_percent) + "%", four.format(s.micro_mae)]);
  $("comparison-rows").replaceChildren(
    scoreRow("Final hybrid", state.metrics), scoreRow("GECOS · ensemble forecast", metrics),
    scoreRow("GECOS · mean of three run scores", mean),
    ...state.comparisons.slice(1).flatMap(model => [
      scoreRow("Standalone TabICLv2 · ensemble forecast", model.metrics),
      scoreRow("Standalone TabICLv2 · mean of three run scores", model.seed_mean),
    ]));
  $("seed-rows").replaceChildren(...seeds.map(s => scoreRow("GECOS · Seed " + s.seed, s)),
    ...state.comparisons.slice(1).flatMap(model => model.seeds.map(s => scoreRow("TabICLv2 · Seed " + s.seed, s))));
  const gain = mean.micro_mape_percent - state.metrics.micro_mape_percent;
  $("comparison-gain").textContent = "Micro MAPE falls from " + four.format(mean.micro_mape_percent)
    + "% for the average GECOS run to " + four.format(state.metrics.micro_mape_percent)
    + "% for the final hybrid, a difference of " + four.format(gain) + " percentage points.";
  $("paper-result").replaceChildren(link("Published GECOS · Table IV", paper.url),
    " reports MAPE " + four.format(paper.mape_percent) + "% and MAE " + four.format(paper.mae)
    + " for 900 cells with UPC.");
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
    $("dataset-description").textContent = "The evaluation uses the published Milan mobile activity dataset. The details below show the evaluation period, which observations were included, and how the results should be interpreted.";
    const from = state.localTimes[0], to = state.localTimes.at(-1);
    entries = [
      ["Model", selectedModel()], ["Experiment", selectedComparison()?.config_id
        ?? ("Research record " + (selectedComparison()?.record ?? manifest.record))], ["Protocol", manifest.protocol_id],
      ["Evaluation window", from + " – " + to + " Milan"],
      ["Unit", manifest.unit], ["Evaluation", "Every evaluated target is within the validation window, so this is not an independent test (independent_test=false)."],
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
  if (state.comparison && !$("results").hidden && $("results").getAttribute("aria-busy") === "false"
      && state.cellId === $("cell").value) {
    if (state.displayedModel === $("model").value) return;
    // All comparison traces are loaded for this cell. Keep the visible time window.
    selectForecasts();
    state.displayedModel = $("model").value;
    renderMetrics();
    renderRecord();
    renderWindow(true);
    state.grid?.selectModel($("model").value);
    return;
  }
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
$("replay-prev")?.addEventListener("click", () => {
  if (state.index > state.start) selectTime(state.index - 1);
});
$("replay-next")?.addEventListener("click", () => {
  if (state.index < state.end - 1) selectTime(state.index + 1);
});
document.addEventListener("visibilitychange", () => {
  updatePlayHintVisibility();
  if (document.hidden && (state.timer || replayMotion.active)) stopPlayback();
});
replayMotion.preference.addEventListener?.("change", () => {
  if (state.timer || replayMotion.active) stopPlayback();
});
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
armPlayHint();
boot();
