(function createResearchGrid() {
  "use strict";

  const side = 30;
  const edge = 20;
  const activityPalette = palette([[52,68,47], [194,250,31], [235,99,36]]);
  const errorPalette = palette([[85,158,170], [240,240,229], [187,75,35]]);
  const number = new Intl.NumberFormat("en", { maximumFractionDigits: 6 });

  function palette(stops) {
    return Array.from({length: 257}, (_, i) => {
      const t = i / 128;
      const j = Math.min(1, Math.floor(t));
      const rgb = stops[j].map((v, k) => Math.round(v + (stops[j+1][k] - v) * (t - j)));
      return `rgb(${rgb.join(",")})`;
    });
  }

  function localTime(ms, formatter) {
    const p = Object.fromEntries(formatter.formatToParts(ms).map(part => [part.type, part.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  }

  function shown(value) {
    return Number.isFinite(value) ? number.format(value) : "—";
  }

  function mount(root, {manifest, cells, times, baseUrl, cellId, timeIndex, comparisons = [],
                        modelId = manifest.model_id, onSelectCell, onSelectTime}) {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: manifest.timezone, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    });
    const timeKeys = times.map(ms => localTime(ms, formatter));
    const cellIndex = new Map(cells.map((c, i) => [c.id, i]));
    let selected = cellIndex.get(Number(cellId)) ?? 0;
    let tick = Number.isInteger(timeIndex) && timeIndex >= 0 && timeIndex < times.length ? timeIndex : 0;
    let errorMode = false;
    let alive = true;
    let playing = false;
    let timer;
    let pending;
    let frame;
    let revision = 0;
    const cache = new Map();

    root.innerHTML = `
      <div class="wrap">
        <div class="section-head"><h2>Traffic across Milan</h2>
          <p class="chart-caption">Explore observed traffic, forecasts and errors across the 30 × 30 study grid.</p></div>
        <div class="panel grid-surface" id="grid-panel">
          <div class="grid-tools">
            <div class="grid-mode" role="group" aria-label="Map view">
              <button type="button" id="grid-compare" class="grid-btn" aria-pressed="true">Actual &amp; predicted</button>
              <button type="button" id="grid-errors" class="grid-btn" aria-pressed="false">Prediction error</button></div>
            <label class="grid-stamp">Milan time
              <input id="grid-time" type="datetime-local" step="600"></label>
          </div>
          <div class="grid-timeline">
            <button id="grid-prev" type="button" class="grid-btn" aria-label="Previous 10 minutes">←</button>
            <button id="grid-play" type="button" class="grid-btn" aria-label="Play map timeline">Play</button>
            <button id="grid-next" type="button" class="grid-btn" aria-label="Next 10 minutes">→</button>
            <input id="grid-range" type="range" min="0" step="1" aria-label="Map target time"></div>
          <p id="grid-status" class="grid-status" role="status"></p>
          <button id="grid-retry" type="button" class="grid-btn" hidden>Retry loading this time</button>
          <div class="grid-views" id="grid-views">
            <figure><figcaption><span id="grid-title-a">Actual activity</span><span class="grid-north" aria-label="North is up">N ↑</span></figcaption>
              <canvas id="grid-a" width="600" height="600" tabindex="0" role="group" aria-labelledby="grid-title-a" aria-describedby="grid-help grid-selection"></canvas></figure>
            <figure id="grid-figure-b"><figcaption><span id="grid-title-b">Predicted activity</span><span class="grid-north" aria-label="North is up">N ↑</span></figcaption>
              <canvas id="grid-b" width="600" height="600" tabindex="0" role="group" aria-labelledby="grid-title-b" aria-describedby="grid-help grid-selection"></canvas></figure>
          </div>
          <div id="grid-legend" class="grid-legend">
            <span id="grid-scale-low"></span><span id="grid-gradient" class="grid-gradient" aria-hidden="true"></span><span id="grid-scale-high"></span>
            <span id="grid-scale-note"></span><span><i class="grid-missing"></i> Missing</span></div>
          <div class="grid-readout" id="grid-selection" aria-live="polite" aria-atomic="true">
            <strong id="grid-cell"></strong><span>Actual <b id="grid-actual"></b></span>
            <span>Predicted <b id="grid-predicted"></b></span><span>Error <b id="grid-error"></b></span></div>
          <p class="muted grid-help" id="grid-help">Select a tile or use the arrow keys on a map to update the cell in the forecast chart.</p>
          <p class="muted grid-attribution">Telecom Italia, <a href="https://doi.org/10.7910/DVN/QJWLFU">Milano Grid</a>,
            <a href="https://theodi.fbk.eu/openbigdata/">from BigDataChallenge contest</a> ·
            <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>.</p>
        </div>
        <div class="grid-float" id="grid-float" hidden aria-hidden="true"></div>
      </div>`;
    root.hidden = false;
    const el = id => root.querySelector(`#grid-${id}`);
    const canvases = [el("a"), el("b")];
    const surface = el("views");
    // Keep selections and data synchronized even below the fold; paint pixels
    // only when the map is in or just about to enter the viewport.
    let surfaceVisible = !("IntersectionObserver" in window);
    const paintObserver = "IntersectionObserver" in window ? new IntersectionObserver(([entry]) => {
      surfaceVisible = entry.isIntersecting;
      if (surfaceVisible && alive) render();
    }, {rootMargin: "120px"}) : null;
    paintObserver?.observe(surface);
    const info = el("selection");
    const float = el("float");
    const actRange = Math.max(1, manifest.grid_activity_p95 ?? manifest.grid_scale_max);
    const errRange = Math.max(1e-12, manifest.grid_error_abs_p95 ?? manifest.grid_error_abs_max);
    const actMin = Math.min(0, manifest.grid_scale_min);
    const patterns = canvases.map(canvas => {
      const pattern = document.createElement("canvas");
      pattern.width = pattern.height = 8;
      const c = pattern.getContext("2d");
      c.fillStyle = "#303030";
      c.fillRect(0,0,8,8);
      c.strokeStyle = "#777";
      c.lineWidth = 2;
      c.beginPath();
      for (const x of [-8,0,8]) { c.moveTo(x,8); c.lineTo(x+8,0); }
      c.stroke();
      return canvas.getContext("2d").createPattern(pattern, "repeat");
    });
    const grad = el("gradient");
    const range = el("range");
    const stamp = el("time");
    range.max = String(times.length - 1);
    stamp.min = timeKeys[0];
    stamp.max = timeKeys.at(-1);

    function selectModel(id) {
      modelId = id;
      const label = comparisons.find(model => model.model_id === id)?.model_name ?? manifest.model_name;
      el("title-b").textContent = "Predicted activity · " + label;
      el("title-a").textContent = errorMode ? "Prediction error · " + label : "Actual activity";
      float.hidden = true;
      render();
    }
    function values(i) {
      if (!frame || frame.block !== Math.floor(tick / manifest.grid_block_steps)) return [NaN, NaN];
      const offset = ((tick % manifest.grid_block_steps) * cells.length + i) * 16;
      const {paired, forecasts} = frame.data;
      const selected = forecasts.get(modelId);
      return [paired.getFloat64(offset, true), selected ? selected.getFloat64(offset / 2, true)
        : paired.getFloat64(offset + 8, true)];
    }
    function render() {
      const [a, b] = values(selected);
      el("cell").textContent = `Cell ${cells[selected].id}`;
      el("actual").textContent = shown(a);
      el("predicted").textContent = shown(b);
      el("error").textContent = shown(b-a);
      if (!surfaceVisible) return;
      canvases.forEach((canvas, m) => {
        if (errorMode && m === 1) return;
        const ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (!frame) return;
        cells.forEach((cell,i) => {
          const [actual, predicted] = values(i);
          const value = errorMode ? predicted - actual : m === 0 ? actual : predicted;
          if (Number.isFinite(value)) {
            const fraction = errorMode ? (value/errRange + 1)/2 : (value-actMin)/(actRange-actMin);
            const color = Math.round(256 * Math.min(1, Math.max(0, fraction)));
            ctx.fillStyle = (errorMode ? errorPalette : activityPalette)[color];
          } else {
            ctx.fillStyle = patterns[m];
          }
          ctx.fillRect((cell.col-40)*edge, (69-cell.row)*edge, edge, edge);
        });
        const tile = cells[selected];
        const x = (tile.col-40)*edge, y = (69-tile.row)*edge;
        // The two rings remain visible against bright, dark and hatched cells.
        ctx.strokeStyle = "#141414"; ctx.lineWidth = 5; ctx.strokeRect(x+3,y+3,edge-6,edge-6);
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(x+3,y+3,edge-6,edge-6);
      });
    }
    function updateTime() {
      range.value = String(tick);
      range.setAttribute("aria-valuetext", `${timeKeys[tick].replace("T"," ")} Milan`);
      stamp.value = timeKeys[tick];
      stamp.setCustomValidity("");
      el("prev").disabled = tick === 0;
      el("next").disabled = tick === times.length-1;
      float.hidden = true;
    }
    function mode(error) {
      errorMode = error;
      el("compare").setAttribute("aria-pressed", String(!error));
      el("errors").setAttribute("aria-pressed", String(error));
      el("figure-b").hidden = error;
      surface.classList.toggle("single", error);
      selectModel(modelId);
      grad.classList.toggle("signed", error);
      el("scale-low").textContent = error ? `≤ ${shown(-errRange)}` : shown(actMin);
      el("scale-high").textContent = `≥ ${shown(error ? errRange : actRange)}`;
      el("scale-note").textContent = error
        ? "Blue: underprediction · Orange: overprediction"
        : "Same scale on both maps · Internet activity";
      float.hidden = true;
      render();
    }
    function stop() {
      clearTimeout(timer);
      playing = false;
      el("play").textContent = "Play";
      el("play").setAttribute("aria-label", "Play map timeline");
      info.setAttribute("aria-live", "polite");
    }
    async function readBlock(block) {
      if (cache.has(block)) return cache.get(block);
      if (pending?.block === block) return pending.request;
      pending?.controller.abort();
      const controller = new AbortController();
      const rows = Math.min(manifest.grid_block_steps, times.length - block * manifest.grid_block_steps);
      async function download(template, directory, channels) {
        const base = new URL(directory, document.baseURI);
        const url = new URL(template.replace("{block}", String(block)), base);
        if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) throw Error("Invalid grid path.");
        const response = await fetch(url, {signal:controller.signal});
        if (!response.ok) throw Error("Grid download failed.");
        const bytes = await response.arrayBuffer();
        if (bytes.byteLength !== rows * cells.length * 8 * channels) throw Error("Incomplete grid data.");
        return new DataView(bytes);
      }
      const request = (async () => {
        const [paired, ...buffers] = await Promise.all([
          download(manifest.grid_template, baseUrl, 2),
          ...comparisons.map(model => download(model.grid_template, model.root, 1)),
        ]);
        const forecasts = new Map(comparisons.map((model, i) => [model.model_id, buffers[i]]));
        const data = {paired, forecasts};
        if (cache.size >= 3) cache.delete(cache.keys().next().value);
        cache.set(block, data);
        return data;
      })();
      pending = {block, controller, request};
      try { return await request; }
      finally { if (pending?.request === request) pending = null; }
    }
    async function showFrame() {
      if (!alive) return false;
      const run = ++revision, block = Math.floor(tick / manifest.grid_block_steps);
      if (frame?.block === block) { render(); return true; }
      if (!cache.has(block)) {
        frame = null; render();
        el("status").textContent = "Loading traffic grid…";
      }
      el("retry").hidden = true;
      try {
        const data = await readBlock(block);
        if (run !== revision || !alive) return false;
        frame = {block,data};
        el("status").textContent = "";
        render();
        return true;
      } catch (e) {
        if (run !== revision || !alive || e.name === "AbortError") return false;
        frame = null;
        stop();
        el("status").textContent = "Could not load this time interval.";
        el("retry").hidden = false;
        render();
        return false;
      }
    }
    function selectCell(id, notify=false) {
      const i = cellIndex.get(Number(id));
      if (i === undefined || i === selected) return;
      selected = i;
      render();
      if (notify) onSelectCell(cells[i].id);
    }
    function selectTime(index, notify=false) {
      if (!Number.isInteger(index) || index < 0 || index >= times.length) return Promise.resolve(false);
      if (index === tick) return Promise.resolve(true);
      tick = index;
      updateTime();
      const loaded = showFrame();
      if (notify) onSelectTime(index);
      return loaded;
    }
    async function step() {
      if (!alive || !playing || tick === times.length-1) { stop(); return; }
      await selectTime(tick+1, true);
      if (alive && playing) timer = setTimeout(step, 550);
    }
    function tileAt(event) {
      const bounds = event.currentTarget.getBoundingClientRect();
      const col = Math.floor((event.clientX - bounds.left)*side/bounds.width);
      const row = Math.floor((event.clientY - bounds.top)*side/bounds.height);
      if (col<0 || col>=side || row<0 || row>=side) return undefined;
      return cellIndex.get(100*(69-row) + 40+col);
    }

    canvases.forEach(canvas => {
      canvas.addEventListener("click", event => {
        const i = tileAt(event);
        if (i !== undefined) selectCell(cells[i].id,true);
      });
      canvas.addEventListener("keydown", event => {
        const directions = {ArrowUp:[1,0],ArrowDown:[-1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]};
        if (!Object.hasOwn(directions,event.key)) return;
        event.preventDefault();
        const [dr,dc] = directions[event.key], {row,col} = cells[selected];
        selectCell(100*(row+dr) + col+dc,true);
      });
      canvas.addEventListener("pointermove", event => {
        const i = tileAt(event);
        if (!frame || i === undefined || event.pointerType === "touch") { float.hidden = true; return; }
        const [a,b] = values(i);
        float.textContent = `Cell ${cells[i].id} · Actual ${shown(a)} · Predicted ${shown(b)} · Error ${shown(b-a)}`;
        float.hidden = false;
        float.style.left = Math.max(4,Math.min(event.clientX+12,innerWidth-float.offsetWidth-4)) + "px";
        float.style.top = Math.max(4,Math.min(event.clientY+12,innerHeight-float.offsetHeight-4)) + "px";
      });
      canvas.addEventListener("pointerleave", () => { float.hidden = true; });
    });
    el("compare").onclick = () => mode(false);
    el("errors").onclick = () => mode(true);
    el("retry").onclick = () => void showFrame();
    el("prev").onclick = () => { stop(); void selectTime(tick-1,true); };
    el("next").onclick = () => { stop(); void selectTime(tick+1,true); };
    range.oninput = () => { stop(); void selectTime(Number(range.value),true); };
    stamp.onchange = () => {
      stop();
      const index = timeKeys.indexOf(stamp.value);
      if (index === -1) {
        stamp.setCustomValidity("Choose a ten-minute target inside the evaluation period.");
        stamp.reportValidity();
      } else { stamp.setCustomValidity(""); void selectTime(index,true); }
    };
    el("play").onclick = async () => {
      if (playing) { stop(); return; }
      playing = true;
      el("play").textContent = "Pause";
      el("play").setAttribute("aria-label", "Pause map timeline");
      info.setAttribute("aria-live","off");
      if (tick === times.length-1) await selectTime(0,true);
      if (alive && playing) timer = setTimeout(step,550);
    };
    mode(false);
    updateTime();
    void showFrame();
    return {
      selectModel,
      selectCell: id => selectCell(id),
      selectTime: index => selectTime(index),
      destroy() {
        alive = false; ++revision; clearTimeout(timer); pending?.controller.abort(); cache.clear();
        paintObserver?.disconnect();
        root.replaceChildren(); root.hidden = true;
      }
    };
  }
  window.ResearchGrid = {mount};
})();
