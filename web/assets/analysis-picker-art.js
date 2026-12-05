/* Editorial schematics for the native picker. No observations or forecasts are rendered here. */
(() => {
  "use strict";

  const scene = (name, inner) =>
    '<svg class="apa-scene apa-' + name + '" viewBox="16 9 256 144" width="256" height="144" aria-hidden="true" focusable="false">' + inner + '</svg>';
  const diamond = (x, y, width, height) =>
    'M' + x + ' ' + (y - height) + 'l' + width + ' ' + height + '-' + width + ' ' + height + '-' + width + '-' + height + 'z';

  // A schematic grid, deliberately not a trace or a map of Milan.
  const milan = (() => {
    const corners = (i,j) => [144 + 11 * (i - j), 43 + 4.8 * (i + j)];
    let grid = "";
    for (let i = 0; i <= 9; i += 1) {
      grid += "M" + corners(i,0).join(",") + "L" + corners(i,9).join(",") +
              "M" + corners(0,i).join(",") + "L" + corners(9,i).join(",");
    }
    const territories = [[2,3,1],[3,3,1],[3,4,2],[4,4,3],[4,5,2],[5,4,2],[6,4,1],[6,3,1],[5,6,1],[4,6,1]]
      .map(([i,j,tone]) => {
        const [x,y] = corners(i,j);
        return '<path class="apa-tile apa-tile-' + tone + '" d="' + diamond(x,y+4.8,11,4.8) + '"/>';
      }).join("");
    return scene("milan", `
      <path class="apa-guide" d="M24 81h240m-120-58v116M45 123h198"/>
      <path class="apa-deck-shadow" d="M45 92l99-43 99 43-99 43z"/>
      <g class="apa-milan-lift">
        <path class="apa-deck" d="M45 86l99-43 99 43v7l-99 43-99-43z"/>
        <path class="apa-paper apa-edge" d="M45 86l99-43 99 43-99 43z"/>
        <path class="apa-grid" d="${grid}"/>
        ${territories}
      </g>
      <g class="apa-register">
        <path class="apa-echo" d="M144 86V47l23-13h36"/>
        <circle class="apa-target" cx="144" cy="86" r="3.3"/>
        <path class="apa-rule" d="M204 31v6m-3-3h6"/>
      </g>`);
  })();

  // Matched synthetic signal stencils make the demo feel like a controlled experiment.
  const synthetic = scene("synthetic", `
    <path class="apa-guide" d="M25 117h238M25 56h238"/>
    <path class="apa-paper apa-edge apa-stencil" d="M36 50h88v64H36zM164 50h88v64h-88z"/>
    <path class="apa-grid" d="M47 65h66m-66 17h66m-66 17h66m62-34h66m-66 17h66m-66 17h66"/>
    <path class="apa-ink apa-demo-base" d="M47 87q8 12 16 0l9-14q8-12 16 0l8 14q8 12 17 0"/>
    <path class="apa-echo apa-demo-base" d="M175 87q8 12 16 0l9-14q8-12 16 0l8 14q8 12 17 0"/>
    <path class="apa-rule" d="M130 82h27m-6-5 6 5-6 5"/>
    <path class="apa-ink apa-demo-play" pathLength="1" d="M47 87q8 12 16 0l9-14q8-12 16 0l8 14q8 12 17 0"/>
    <path class="apa-echo apa-demo-play apa-demo-answer" pathLength="1" d="M175 87q8 12 16 0l9-14q8-12 16 0l8 14q8 12 17 0"/>
    <path class="apa-grid" d="M32 46l8 8m-8 0 8-8m208 64 8 8m-8 0 8-8"/>`);

  // Four cluster configurations feed a mean correction and a separate weighted RCTL path.
  // The two correction paths use different TabICLv2 context sizes; these are not measured values.
  const hybrid = scene("hybrid", `
    <path class="apa-guide" d="M20 41h248M20 78h248M20 118h248"/>
    <text class="apa-flow-label" x="24" y="27">4 RCTL</text>
    <text class="apa-flow-label" x="130" y="27">TABICLv2</text>
    <text class="apa-flow-label" x="222" y="27">FINAL</text>
    <path class="apa-grid" d="M46 49h18l22 29m-40-12h18l22 12m-40 5h18l22-5m-40 22h18l22-22"/>
    <path class="apa-ink apa-hybrid-source" pathLength="1" d="M46 49h18l22 29m-40-12h18l22 12m-40 5h18l22-5m-40 22h18l22-22"/>
    <path class="apa-ink" d="M23 49h19m-19 17h19m-19 17h19m-19 17h19"/>
    <circle class="apa-paper apa-edge" cx="88" cy="78" r="4"/>
    <path class="apa-grid" d="M92 78h12q8 0 8-10v-6q0-8 8-8h76l23 24
      M92 78h12q8 0 8 8v5q0 8 8 8h76l23-21
      M41 49v58q0 15 15 15h137q13 0 17-14l9-30"/>
    <path class="apa-echo apa-hybrid-route" pathLength="1" d="M92 78h12q8 0 8-10v-6q0-8 8-8h76l23 24"/>
    <path class="apa-echo apa-hybrid-route apa-hybrid-route-alt" pathLength="1" d="M92 78h12q8 0 8 8v5q0 8 8 8h76l23-21"/>
    <path class="apa-ink apa-hybrid-weighted" pathLength="1" d="M41 49v58q0 15 15 15h137q13 0 17-14l9-30"/>
    <text class="apa-flow-label apa-flow-quiet" x="121" y="143">WEIGHTED RCTL</text>
    <path class="apa-paper apa-edge" d="M219 61h43v34h-43z"/>
    <path class="apa-target apa-hybrid-final" d="M229 78l8-8 8 8-8 8z"/>
    <path class="apa-rule" d="M251 75h7m-7 6h7"/>
    `);

  // Persistence copies the immediately previous observation without rescaling it.
  const last = scene("last", `
    <path class="apa-guide" d="M28 112h231M28 58h231M152 38v92"/>
    <path class="apa-grid" d="M34 111h20V94h26V81h26v5h26v-15h20v41"/>
    <path class="apa-ink" d="M34 111h20V94h26V81h26v5h26v-15h20"/>
    <path class="apa-paper apa-edge" d="M164 62h69v49h-69z"/>
    <path class="apa-echo apa-predicted-tile" d="M190 64h41v45h-41z" stroke-dasharray="3 2"/>
    <path class="apa-echo" d="M153 71h48m-6-5 6 5-6 5"/>
    <rect class="apa-mark" x="141" y="67" width="8" height="8"/>
    <rect class="apa-last-transfer" x="141" y="67" width="8" height="8"/>
    <path class="apa-rule" d="M145 118v8m66-8v8"/>`);

  // The same phase on adjacent day cycles is linked, unlike the last-value baseline.
  const seasonal = scene("seasonal", `
    <path class="apa-guide" d="M34 81h219M81 32v98m126-98v98"/>
    <circle class="apa-paper apa-edge" cx="81" cy="81" r="43"/>
    <circle class="apa-paper apa-edge" cx="207" cy="81" r="43"/>
    <path class="apa-grid" d="M81 42v7m39 32h-7m-32 39v-7m-39-32h7m158-39v7m39 32h-7m-32 39v-7m-39-32h7"/>
    <path class="apa-ink" d="M81 81l21-19"/>
    <path class="apa-echo" d="M207 81l21-19"/>
    <path class="apa-rule" d="M125 81h37m-6-5 6 5-6 5"/>
    <path class="apa-accent-muted apa-seasonal-ring" d="M81 38a43 43 0 0 1 43 43m83-43a43 43 0 0 1 43 43" stroke-dasharray="4 3"/>
    <circle class="apa-mark" cx="102" cy="62" r="3.6"/>
    <circle class="apa-target apa-seasonal-match" cx="228" cy="62" r="3.6"/>`);

  const baseline = scene("baseline", `
    <text class="apa-flow-label" x="35" y="37">UPC GROUPS</text>
    <path class="apa-ink" d="M44 64h42l23 21h29M44 106h42l23-21"/>
    <circle class="apa-mark" cx="44" cy="64" r="6"/><circle class="apa-mark" cx="44" cy="106" r="6"/>
    <path class="apa-echo" d="M140 85h15l16-20h30M140 85h61M140 85h15l16 20h30"/>
    <path class="apa-ink" d="M201 65l30 20-30 20m0-20h30"/>
    <text class="apa-flow-label" x="151" y="133">3 RUNS · MEAN</text>`);

  const standalone = scene("standalone", `
    <text class="apa-flow-label" x="28" y="36">25 FEATURES</text>
    <text class="apa-flow-label" x="112" y="36">TABICLv2</text>
    <path class="apa-paper apa-edge" d="M34 53h52v65H34zM112 59h70v53h-70z"/>
    <path class="apa-grid" d="M47 53v65m13-65v65m13-65v65M34 66h52m-52 13h52m-52 13h52m-52 13h52"/>
    <path class="apa-ink" d="M86 85h26m-6-5 6 5-6 5M182 85h14"/>
    <path class="apa-echo" d="M196 85l15-19h18m-33 19h33m-33 0 15 19h18"/>
    <path class="apa-ink" d="M229 66l20 19-20 19m0-19h20"/>
    <text class="apa-flow-label" x="158" y="133">3 SEEDS · MEAN</text>`);

  const records = Object.freeze({
    run: Object.freeze({
      "gecos-r30-1426": Object.freeze({
        eyebrow: "Research experiment",
        description: "Compare 10-minute forecasts with observed internet activity in 900 Milan grid cells.",
        svg: milan,
      }),
      "synthetic-demo-v1": Object.freeze({
        eyebrow: "Synthetic experiment",
        description: "Compare two baselines on synthetic hourly data, not Milan research results.",
        svg: synthetic,
      }),
    }),
    model: Object.freeze({
      "gecos-rctl-tabicl-hybrid": Object.freeze({
        eyebrow: "Research model",
        description: "TabICLv2 uses past observed-to-forecast ratios to correct the mean of four RCTL forecasts in two ways. The final model blends both corrections with a separate weighted average of the four forecasts, then subtracts a fixed amount.",
        svg: hybrid,
      }),
      "gecos-rctl-baseline-ensemble": Object.freeze({
        eyebrow: "Research baseline",
        description: "UPC assigns cells to two groups. Each group has its own RCTL forecaster. The displayed forecast averages three runs with different training seeds.",
        svg: baseline,
      }),
      "standalone-tabiclv2-ensemble": Object.freeze({
        eyebrow: "Research model",
        description: "Direct cell-wise TabICLv2 regression with relative log scaling and 25 input features (traffic lags, time, communication activity and neighbors). Forecasts average seeds 53, 54 and 55.",
        svg: standalone,
      }),
      "last-value": Object.freeze({
        eyebrow: "Synthetic baseline",
        description: "Uses the previous hour’s observation as the next forecast.",
        svg: last,
      }),
      "seasonal-24h": Object.freeze({
        eyebrow: "Synthetic baseline",
        description: "Uses the same hour’s observation from one day earlier.",
        svg: seasonal,
      }),
    }),
  });

  window.AnalysisPickerArt = Object.freeze({
    get(kind, value) {
      if (kind !== "run" && kind !== "model") return null;
      return Object.prototype.hasOwnProperty.call(records[kind], value) ? records[kind][value] : null;
    },
  });
})();
