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

  // Keep the picker diagram compact while showing the actual order of the blends.
  const flowNode = (x, y, w, label, accent = false) =>
    `<rect class="apa-paper apa-edge" x="${x}" y="${y}" width="${w}" height="17" rx="2"/>
     <text class="apa-flow-label apa-flow-quiet" x="${x + w / 2}" y="${y + 11.7}" text-anchor="middle">${label}</text>${accent ? `<circle class="apa-target" cx="${x + w - 5}" cy="${y + 4}" r="1.4"/>` : ""}`;

  // The menu shows the forecasting concept; Fig. 5 gives the full blend.
  const hybrid = scene("hybrid", `
    <path class="apa-guide" d="M21 48h246M21 116h246"/>
    <rect class="apa-paper apa-edge" x="24" y="56" width="56" height="44" rx="3"/>
    <rect class="apa-paper apa-edge" x="116" y="56" width="56" height="44" rx="3"/>
    <rect class="apa-paper apa-edge" x="208" y="56" width="56" height="44" rx="3"/>
    <path class="apa-ink apa-hybrid-source" pathLength="1"
      d="M37 68h30M37 75h26M37 82h30M37 89h26"/>
    <path class="apa-rule" d="M87 78h22m-5-4 5 4-5 4M179 78h22m-5-4 5 4-5 4"/>
    <path class="apa-grid" d="M129 70h30m-30 8h30m-30 8h30"/>
    <path class="apa-echo apa-hybrid-route" pathLength="1"
      d="M129 85l8-6 7 1 8-10 7 2"/>
    <circle class="apa-target" cx="152" cy="70" r="2"/>
    <path class="apa-grid" d="M221 78h30m-15-12v24"/>
    <path class="apa-target apa-hybrid-final" d="${diamond(236,78,6,6)}"/>
    <text class="apa-flow-label" x="52" y="124" text-anchor="middle">4 RCTL</text>
    <text class="apa-flow-label apa-flow-quiet" x="52" y="136" text-anchor="middle">FORECASTS</text>
    <text class="apa-flow-label" x="144" y="124" text-anchor="middle">TABICLv2</text>
    <text class="apa-flow-label apa-flow-quiet" x="144" y="136" text-anchor="middle">CORRECTION</text>
    <text class="apa-flow-label" x="236" y="124" text-anchor="middle">FINAL</text>
    <text class="apa-flow-label apa-flow-quiet" x="236" y="136" text-anchor="middle">FORECAST</text>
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
    <text class="apa-flow-label" x="74" y="34" text-anchor="middle">TWO UPC GROUPS</text>
    <path class="apa-guide" d="M22 77h245M22 125h245"/>
    ${flowNode(27, 51, 94, "GROUP A · RCTL")}
    ${flowNode(27, 88, 94, "GROUP B · RCTL")}
    <path class="apa-ink" d="M121 59.5h30v17.5m-5-5 5 5 5-5"/>
    <path class="apa-grid" stroke-dasharray="3 2" d="M121 96.5h30V77"/>
    <text class="apa-flow-label apa-flow-quiet" x="151" y="111" text-anchor="middle">USE CELL’S</text>
    <text class="apa-flow-label apa-flow-quiet" x="151" y="122" text-anchor="middle">GROUP ONLY</text>
    <path class="apa-echo" d="M151 77h14l12-16h22m-34 16h34m-34 0 12 16h22"/>
    <path class="apa-ink" d="M199 61l15 16-15 16m0-16h15m0 0h13m-5-5 5 5-5 5"/>
    <circle class="apa-target" cx="232" cy="77" r="3"/>
    <text class="apa-flow-label apa-flow-quiet" x="224" y="49" text-anchor="middle">3-SEED MEAN</text>`);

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
        description: "The hybrid blends four RCTL forecasts with short- and long-context TabICLv2 corrections to predict traffic ten minutes ahead.",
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
