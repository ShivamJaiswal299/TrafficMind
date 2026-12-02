(() => {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const DEFAULTS = {
    startNs: 4,
    startEw: 2,
    reduction: 2,
    increase: 1,
    episodes: 100,
    stepsPerEpisode: 30
  };

  const CAR_PALETTE = ["#101014", "#2D81FF", "#4A4A50", "#D64545", "#64748B", "#2563EB"];

  let pyodide = null;
  let pyResetState = null;
  let pyChooseAction = null;
  let pyStep = null;
  let pyUpdateEstimate = null;
  let pySimulateRandomEpisode = null;
  let pyEstimates = null;

  const state = {
    theme: "light",
    ready: false,
    running: false,
    paused: false,
    finished: false,
    timerId: null,

    params: { ...DEFAULTS },
    currentEpisode: 1,
    currentStep: 0,
    nsWait: DEFAULTS.startNs,
    ewWait: DEFAULTS.startEw,
    currentPhase: "NS",
    estimates: { NS: 0.0, EW: 0.0 },
    lastExplanation: "Waiting for first decision.",
    lastArrivalRoad: null,

    episodeReward: 0,
    episodeWaitSum: 0,
    totalReward: 0,

    currentEpisodeSteps: [],
    currentEpisodeWaits: [],

    completedEpisodeLabels: [],
    completedEpisodeRewards: [],
    completedEpisodeMovingAvg: [],
    completedEpisodeRandomRewards: [],
    completedEpisodeAvgWaits: [],

    stepLog: []
  };

  const el = {
    themeToggleBtn: document.getElementById("themeToggleBtn"),

    loadingBanner: document.getElementById("loadingBanner"),
    loadingText: document.getElementById("loadingText"),
    filePickerBanner: document.getElementById("filePickerBanner"),
    policyFileInput: document.getElementById("policyFileInput"),
    selectPolicyBtn: document.getElementById("selectPolicyBtn"),
    errorBanner: document.getElementById("errorBanner"),
    errorText: document.getElementById("errorText"),

    statNsWait: document.getElementById("statNsWait"),
    statEwWait: document.getElementById("statEwWait"),
    statNsEst: document.getElementById("statNsEst"),
    statEwEst: document.getElementById("statEwEst"),
    statAvgWait: document.getElementById("statAvgWait"),
    statEpisodesDone: document.getElementById("statEpisodesDone"),
    statTotalReward: document.getElementById("statTotalReward"),
    statEpReward: document.getElementById("statEpReward"),

    episodeStepBadge: document.getElementById("episodeStepBadge"),
    liveNsLabel: document.getElementById("liveNsLabel"),
    liveEwLabel: document.getElementById("liveEwLabel"),
    liveRewardLabel: document.getElementById("liveRewardLabel"),

    intersectionStage: document.getElementById("intersectionStage"),
    sceneTooltip: document.getElementById("sceneTooltip"),
    layerEnvironment: document.getElementById("layerEnvironment"),
    layerRoads: document.getElementById("layerRoads"),
    layerCars: document.getElementById("layerCars"),
    layerDepartingCars: document.getElementById("layerDepartingCars"),
    layerLights: document.getElementById("layerLights"),
    layerTrees: document.getElementById("layerTrees"),
    layerCenterHub: document.getElementById("layerCenterHub"),

    explanationText: document.getElementById("explanationText"),
    estimateSummary: document.getElementById("estimateSummary"),

    runPauseBtn: document.getElementById("runPauseBtn"),
    stepBtn: document.getElementById("stepBtn"),
    resetBtn: document.getElementById("resetBtn"),
    speedSlider: document.getElementById("speedSlider"),
    speedLabel: document.getElementById("speedLabel"),

    addNorthBtn: document.getElementById("addNorthBtn"),
    addSouthBtn: document.getElementById("addSouthBtn"),
    addWestBtn: document.getElementById("addWestBtn"),
    addEastBtn: document.getElementById("addEastBtn"),

    paramStartNs: document.getElementById("paramStartNs"),
    paramStartEw: document.getElementById("paramStartEw"),
    paramReduction: document.getElementById("paramReduction"),
    paramIncrease: document.getElementById("paramIncrease"),
    paramEpisodes: document.getElementById("paramEpisodes"),
    paramSteps: document.getElementById("paramSteps"),
    restoreDefaultsBtn: document.getElementById("restoreDefaultsBtn"),
    applyParamsBtn: document.getElementById("applyParamsBtn"),

    stepLogBody: document.getElementById("stepLogBody"),
    logCountNote: document.getElementById("logCountNote"),
    exportCsvBtn: document.getElementById("exportCsvBtn"),
    pythonCodeViewer: document.getElementById("pythonCodeViewer")
  };

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      node.setAttribute(k, v);
    }
    return node;
  }

  // =========================================================================
  // THEME TOGGLE (Light / Dark Mode — in-memory only)
  // =========================================================================
  function applyTheme(theme) {
    state.theme = theme;
    if (theme === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
      el.themeToggleBtn.textContent = "Light Mode";
    } else {
      document.documentElement.removeAttribute("data-theme");
      el.themeToggleBtn.textContent = "Dark Mode";
    }
    updateChartTheme();
  }

  function updateChartTheme() {
    if (!waitChart || !rewardChart) return;
    const isDark = state.theme === "dark";
    const textColor = isDark ? "#F2F1EE" : "#101014";
    const tickColor = isDark ? "#A1A5B0" : "#4A4A50";
    const gridColor = isDark ? "#2A2D35" : "#C9C9CC";
    const subGridColor = isDark ? "#22252C" : "#E5E7EB";

    // Wait chart
    waitChart.data.datasets[0].borderColor = isDark ? "#4C94FF" : "#101014";
    waitChart.data.datasets[0].pointBackgroundColor = isDark ? "#4C94FF" : "#101014";
    waitChart.options.plugins.legend.labels.color = textColor;
    waitChart.options.scales.x.title.color = tickColor;
    waitChart.options.scales.x.ticks.color = tickColor;
    waitChart.options.scales.x.grid.color = subGridColor;
    waitChart.options.scales.y.title.color = tickColor;
    waitChart.options.scales.y.ticks.color = tickColor;
    waitChart.options.scales.y.grid.color = gridColor;
    waitChart.update("none");

    // Reward chart
    rewardChart.data.datasets[1].borderColor = isDark ? "#F2F1EE" : "#101014";
    rewardChart.options.plugins.legend.labels.color = textColor;
    rewardChart.options.scales.x.title.color = tickColor;
    rewardChart.options.scales.x.ticks.color = tickColor;
    rewardChart.options.scales.x.grid.color = subGridColor;
    rewardChart.options.scales.y.title.color = tickColor;
    rewardChart.options.scales.y.ticks.color = tickColor;
    rewardChart.options.scales.y.grid.color = gridColor;
    rewardChart.update("none");
  }

  // =========================================================================
  // TOOLTIP HELPERS (for Traffic Lights & Road Hover)
  // =========================================================================
  function showSceneTooltip(clientX, clientY, text) {
    const rect = el.intersectionStage.getBoundingClientRect();
    const x = Math.min(rect.width - 125, Math.max(125, clientX - rect.left));
    const y = Math.max(48, clientY - rect.top - 12);
    el.sceneTooltip.textContent = text;
    el.sceneTooltip.style.left = `${x}px`;
    el.sceneTooltip.style.top = `${y}px`;
    el.sceneTooltip.classList.add("visible");
  }

  function hideSceneTooltip() {
    el.sceneTooltip.classList.remove("visible");
  }

  // =========================================================================
  // 1. DRAWING FUNCTION: ROADS & ENVIRONMENT
  // =========================================================================
  function drawRoadsAndEnvironment() {
    el.layerEnvironment.appendChild(svgEl("rect", {
      x: 0, y: 0, width: 800, height: 640, fill: "url(#grassGrad)"
    }));

    const sidewalks = [
      { x: 0, y: 0, w: 326, h: 246 },
      { x: 474, y: 0, w: 326, h: 246 },
      { x: 0, y: 394, w: 326, h: 246 },
      { x: 474, y: 394, w: 326, h: 246 }
    ];
    sidewalks.forEach((b) => {
      el.layerEnvironment.appendChild(svgEl("rect", {
        x: b.x, y: b.y, width: b.w, height: b.h,
        rx: 12, fill: "#d9d7d0", stroke: "#b8b6ae", "stroke-width": 2
      }));
      const gx = b.x === 0 ? 0 : b.x + 14;
      const gy = b.y === 0 ? 0 : b.y + 14;
      el.layerEnvironment.appendChild(svgEl("rect", {
        x: gx, y: gy, width: b.w - 14, height: b.h - 14,
        rx: 8, fill: "url(#grassGrad)"
      }));
    });

    el.layerRoads.appendChild(svgEl("rect", {
      x: 326, y: 0, width: 148, height: 640, fill: "url(#asphaltV)"
    }));
    el.layerRoads.appendChild(svgEl("rect", {
      x: 0, y: 246, width: 800, height: 148, fill: "url(#asphaltH)"
    }));
    el.layerRoads.appendChild(svgEl("rect", {
      x: 326, y: 0, width: 148, height: 640, fill: "url(#asphaltGrain)"
    }));
    el.layerRoads.appendChild(svgEl("rect", {
      x: 0, y: 246, width: 800, height: 148, fill: "url(#asphaltGrain)"
    }));

    el.layerRoads.appendChild(svgEl("rect", {
      id: "greenPulseNS", class: "road-green-overlay active",
      x: 326, y: 0, width: 148, height: 640, fill: "#22c55e"
    }));
    el.layerRoads.appendChild(svgEl("rect", {
      id: "greenPulseEW", class: "road-green-overlay",
      x: 0, y: 246, width: 800, height: 148, fill: "#22c55e"
    }));

    const edgeLines = [
      [332, 0, 332, 246], [468, 0, 468, 246],
      [332, 394, 332, 640], [468, 394, 468, 640],
      [0, 252, 326, 252], [0, 388, 326, 388],
      [474, 252, 800, 252], [474, 388, 800, 388]
    ];
    edgeLines.forEach(([x1, y1, x2, y2]) => {
      el.layerRoads.appendChild(svgEl("line", {
        x1, y1, x2, y2, stroke: "#f2f1ee", "stroke-width": 2, "stroke-opacity": 0.75
      }));
    });

    const centerLines = [
      [400, 0, 400, 212], [400, 428, 400, 640],
      [0, 320, 292, 320], [508, 320, 800, 320]
    ];
    centerLines.forEach(([x1, y1, x2, y2]) => {
      el.layerRoads.appendChild(svgEl("line", {
        x1, y1, x2, y2,
        stroke: "#f2f1ee", "stroke-width": 2.5,
        "stroke-dasharray": "12 12", "stroke-opacity": 0.65
      }));
    });

    const stopLines = [
      [334, 212, 398, 212],
      [402, 428, 466, 428],
      [292, 322, 292, 386],
      [508, 254, 508, 318]
    ];
    stopLines.forEach(([x1, y1, x2, y2]) => {
      el.layerRoads.appendChild(svgEl("line", {
        x1, y1, x2, y2, stroke: "#ffffff", "stroke-width": 4.5, "stroke-opacity": 0.92
      }));
    });

    for (let i = 0; i < 6; i++) {
      const offset = i * 21;
      el.layerRoads.appendChild(svgEl("rect", {
        x: 342 + offset, y: 222, width: 11, height: 22, fill: "#f2f1ee", "fill-opacity": 0.82
      }));
      el.layerRoads.appendChild(svgEl("rect", {
        x: 342 + offset, y: 396, width: 11, height: 22, fill: "#f2f1ee", "fill-opacity": 0.82
      }));
      el.layerRoads.appendChild(svgEl("rect", {
        x: 302, y: 262 + offset, width: 22, height: 11, fill: "#f2f1ee", "fill-opacity": 0.82
      }));
      el.layerRoads.appendChild(svgEl("rect", {
        x: 476, y: 262 + offset, width: 22, height: 11, fill: "#f2f1ee", "fill-opacity": 0.82
      }));
    }

    const hoverZones = [
      { road: "NS", x: 326, y: 0, w: 148, h: 246 },
      { road: "NS", x: 326, y: 394, w: 148, h: 246 },
      { road: "EW", x: 0, y: 246, w: 326, h: 148 },
      { road: "EW", x: 474, y: 246, w: 326, h: 148 }
    ];
    hoverZones.forEach((z) => {
      const rect = svgEl("rect", {
        x: z.x, y: z.y, width: z.w, height: z.h, class: "road-hover-zone"
      });
      rect.addEventListener("mousemove", (e) => {
        const count = z.road === "NS" ? state.nsWait : state.ewWait;
        showSceneTooltip(e.clientX, e.clientY, `${z.road} queue: ${count} ${count === 1 ? "car" : "cars"}.`);
      });
      rect.addEventListener("mouseleave", hideSceneTooltip);
      el.layerRoads.appendChild(rect);
    });
  }

  // =========================================================================
  // 2. DRAWING FUNCTION: TREES
  // =========================================================================
  function drawTrees() {
    const trees = [
      { x: 190, y: 92, style: 0, sway: "" },
      { x: 255, y: 162, style: 1, sway: "sway-slow" },
      { x: 96, y: 158, style: 2, sway: "sway-alt" },
      { x: 560, y: 156, style: 0, sway: "sway-alt" },
      { x: 642, y: 88, style: 2, sway: "" },
      { x: 716, y: 168, style: 1, sway: "sway-slow" },
      { x: 112, y: 476, style: 1, sway: "" },
      { x: 242, y: 486, style: 2, sway: "sway-slow" },
      { x: 184, y: 568, style: 0, sway: "sway-alt" },
      { x: 556, y: 482, style: 1, sway: "sway-alt" },
      { x: 670, y: 472, style: 0, sway: "" },
      { x: 608, y: 566, style: 2, sway: "sway-slow" }
    ];

    trees.forEach((t) => {
      const g = svgEl("g", { transform: `translate(${t.x}, ${t.y})` });
      g.appendChild(svgEl("ellipse", {
        cx: 4, cy: 10, rx: 22, ry: 12, fill: "#101014", "fill-opacity": 0.14
      }));
      g.appendChild(svgEl("rect", {
        x: -3, y: 0, width: 6, height: 12, rx: 2, fill: "#6e5544"
      }));

      const canopy = svgEl("g", { class: `tree-canopy ${t.sway}` });
      if (t.style === 0) {
        canopy.appendChild(svgEl("circle", { cx: -9, cy: -6, r: 15, fill: "#5a8255" }));
        canopy.appendChild(svgEl("circle", { cx: 10, cy: -5, r: 14, fill: "#4e734a" }));
        canopy.appendChild(svgEl("circle", { cx: 0, cy: -14, r: 16, fill: "#6a9464" }));
      } else if (t.style === 1) {
        canopy.appendChild(svgEl("circle", { cx: 0, cy: -10, r: 19, fill: "#4c7252" }));
        canopy.appendChild(svgEl("circle", { cx: -5, cy: -15, r: 11, fill: "#638c69" }));
      } else {
        canopy.appendChild(svgEl("circle", { cx: 0, cy: -8, r: 17, fill: "#627f4e" }));
        canopy.appendChild(svgEl("circle", { cx: 7, cy: -13, r: 11, fill: "#75945e" }));
        canopy.appendChild(svgEl("circle", { cx: -7, cy: -4, r: 10, fill: "#516b40" }));
      }

      g.appendChild(canopy);
      el.layerTrees.appendChild(g);
    });
  }

  // =========================================================================
  // 3. DRAWING FUNCTION: TRAFFIC LIGHTS
  // =========================================================================
  function drawTrafficLights() {
    const fixtures = [
      { id: "lightN", road: "NS", x: 306, y: 204, armDir: 1 },
      { id: "lightS", road: "NS", x: 494, y: 436, armDir: -1 },
      { id: "lightW", road: "EW", x: 306, y: 436, armDir: 1 },
      { id: "lightE", road: "EW", x: 494, y: 204, armDir: -1 }
    ];

    fixtures.forEach((f) => {
      const g = svgEl("g", {
        id: f.id,
        class: "signal-fixture",
        transform: `translate(${f.x}, ${f.y})`,
        tabindex: "0"
      });

      g.appendChild(svgEl("circle", { cx: 0, cy: 18, r: 4.5, fill: "#4A4A50" }));
      g.appendChild(svgEl("rect", { x: -2, y: -22, width: 4, height: 40, fill: "#2c3037" }));

      const armX = f.armDir > 0 ? 0 : -14;
      g.appendChild(svgEl("rect", { x: armX, y: -14, width: 14, height: 3.5, fill: "#2c3037" }));

      const hx = f.armDir > 0 ? 8 : -26;
      g.appendChild(svgEl("rect", {
        x: hx, y: -26, width: 18, height: 44, rx: 5,
        fill: "#101014", stroke: "#4A4A50", "stroke-width": 1.2
      }));

      const cx = hx + 9;
      g.appendChild(svgEl("circle", {
        class: "lamp-halo halo-red", cx, cy: -16, r: 7.5,
        fill: "#D64545", opacity: 0, filter: "url(#lampGlow)"
      }));
      g.appendChild(svgEl("circle", {
        class: "lamp-halo halo-green", cx, cy: 8, r: 7.5,
        fill: "#22c55e", opacity: 0, filter: "url(#lampGlow)"
      }));

      g.appendChild(svgEl("circle", { class: "lamp lamp-red", cx, cy: -16, r: 4.4, fill: "#4a1d1d" }));
      g.appendChild(svgEl("circle", { class: "lamp lamp-yellow", cx, cy: -4, r: 4.4, fill: "#3f3618" }));
      g.appendChild(svgEl("circle", { class: "lamp lamp-green", cx, cy: 8, r: 4.4, fill: "#173d26" }));

      const showTip = (e) => {
        const cxClient = e.clientX || (g.getBoundingClientRect().left + 10);
        const cyClient = e.clientY || g.getBoundingClientRect().top;
        showSceneTooltip(cxClient, cyClient, `Why this action? ${state.lastExplanation}`);
      };
      g.addEventListener("mousemove", showTip);
      g.addEventListener("focus", showTip);
      g.addEventListener("mouseleave", hideSceneTooltip);
      g.addEventListener("blur", hideSceneTooltip);

      el.layerLights.appendChild(g);
    });
  }

  function updateTrafficLightsVisual() {
    const isNsGreen = state.currentPhase === "NS";
    const mapping = [
      { id: "lightN", green: isNsGreen },
      { id: "lightS", green: isNsGreen },
      { id: "lightW", green: !isNsGreen },
      { id: "lightE", green: !isNsGreen }
    ];

    mapping.forEach(({ id, green }) => {
      const g = document.getElementById(id);
      if (!g) return;
      g.querySelector(".lamp-red").setAttribute("fill", green ? "#4a1d1d" : "#D64545");
      g.querySelector(".lamp-green").setAttribute("fill", green ? "#22c55e" : "#173d26");
      g.querySelector(".halo-red").setAttribute("opacity", green ? "0" : "0.75");
      g.querySelector(".halo-green").setAttribute("opacity", green ? "0.75" : "0");
    });

    document.getElementById("greenPulseNS")?.classList.toggle("active", isNsGreen);
    document.getElementById("greenPulseEW")?.classList.toggle("active", !isNsGreen);
  }

  // =========================================================================
  // CENTER DECISION HUB
  // =========================================================================
  function drawCenterHub() {
    const g = svgEl("g", {
      id: "decisionHubSvg",
      class: "center-hub",
      transform: "translate(400, 320)"
    });

    g.appendChild(svgEl("rect", {
      class: "center-hub-bg",
      x: -40, y: -40, width: 80, height: 80, rx: 4,
      fill: "#101014", stroke: "#F2F1EE", "stroke-width": 2
    }));

    const title = svgEl("text", {
      x: 0, y: -12, "text-anchor": "middle",
      fill: "#F2F1EE", "fill-opacity": 0.78,
      "font-family": "Geist Mono, monospace", "font-size": 9, "font-weight": 700, "letter-spacing": "1.2"
    });
    title.textContent = "GREEN";
    g.appendChild(title);

    const phase = svgEl("text", {
      id: "centerPhaseTextSvg",
      x: 0, y: 16, "text-anchor": "middle",
      fill: "#F2F1EE",
      "font-family": "Archivo, sans-serif", "font-size": 24, "font-weight": 700
    });
    phase.textContent = "NS";
    g.appendChild(phase);

    el.layerCenterHub.appendChild(g);
  }

  // =========================================================================
  // 4. DRAWING FUNCTION: CARS & QUEUES
  // =========================================================================
  function buildCarSvgGroup(x, y, rotationDeg, color, enterOffset = null) {
    const outer = svgEl("g", { transform: `translate(${x}, ${y})` });
    const inner = svgEl("g", {
      class: enterOffset ? "car-entering" : "",
      style: enterOffset ? `--enter-x:${enterOffset.x}px; --enter-y:${enterOffset.y}px;` : ""
    });
    const car = svgEl("g", { transform: `rotate(${rotationDeg})` });

    car.appendChild(svgEl("rect", {
      x: -10, y: -15, width: 22, height: 32, rx: 5, fill: "#000000", "fill-opacity": 0.28
    }));
    car.appendChild(svgEl("rect", {
      x: -11, y: -16, width: 22, height: 32, rx: 5, fill: color, stroke: "#101014", "stroke-width": 1
    }));
    car.appendChild(svgEl("rect", {
      x: -8, y: -8, width: 16, height: 6.5, rx: 1.5, fill: "#dce9ff", "fill-opacity": 0.85
    }));
    car.appendChild(svgEl("rect", {
      x: -7.5, y: 5, width: 15, height: 4.5, rx: 1, fill: "#101014", "fill-opacity": 0.55
    }));
    car.appendChild(svgEl("rect", { x: -8.5, y: -15.5, width: 4, height: 2, rx: 0.8, fill: "#fef08a" }));
    car.appendChild(svgEl("rect", { x: 4.5, y: -15.5, width: 4, height: 2, rx: 0.8, fill: "#fef08a" }));
    car.appendChild(svgEl("rect", { x: -8.5, y: 13.5, width: 4, height: 2, rx: 0.8, fill: "#D64545" }));
    car.appendChild(svgEl("rect", { x: 4.5, y: 13.5, width: 4, height: 2, rx: 0.8, fill: "#D64545" }));

    inner.appendChild(car);
    outer.appendChild(inner);
    return outer;
  }

  function buildOverflowBadge(x, y, extraCount) {
    const g = svgEl("g", { transform: `translate(${x}, ${y})` });
    g.appendChild(svgEl("rect", {
      x: -32, y: -11, width: 64, height: 22, rx: 11,
      fill: "#101014", stroke: "#F2F1EE", "stroke-width": 1.2
    }));
    const txt = svgEl("text", {
      x: 0, y: 4, "text-anchor": "middle",
      fill: "#F2F1EE", "font-family": "Geist Mono, monospace", "font-size": 10, "font-weight": 700
    });
    txt.textContent = `+${extraCount} more`;
    g.appendChild(txt);
    return g;
  }

  function drawCarQueues() {
    el.layerCars.innerHTML = "";

    const northCount = Math.ceil(state.nsWait / 2);
    const southCount = Math.floor(state.nsWait / 2);
    const westCount = Math.ceil(state.ewWait / 2);
    const eastCount = Math.floor(state.ewWait / 2);

    const lanes = [
      {
        road: "NS", count: northCount, maxVisible: 5, rot: 180,
        pos: (i) => ({ x: 365, y: 188 - i * 38 }),
        enter: { x: 0, y: -32 },
        badge: { x: 365, y: 22 }
      },
      {
        road: "NS", count: southCount, maxVisible: 5, rot: 0,
        pos: (i) => ({ x: 435, y: 452 + i * 38 }),
        enter: { x: 0, y: 32 },
        badge: { x: 435, y: 618 }
      },
      {
        road: "EW", count: westCount, maxVisible: 6, rot: 90,
        pos: (i) => ({ x: 268 - i * 40, y: 355 }),
        enter: { x: -34, y: 0 },
        badge: { x: 42, y: 355 }
      },
      {
        road: "EW", count: eastCount, maxVisible: 6, rot: 270,
        pos: (i) => ({ x: 532 + i * 40, y: 285 }),
        enter: { x: 34, y: 0 },
        badge: { x: 758, y: 285 }
      }
    ];

    lanes.forEach((lane, laneIdx) => {
      const visible = Math.min(lane.count, lane.maxVisible);
      for (let i = 0; i < visible; i++) {
        const { x, y } = lane.pos(i);
        const color = CAR_PALETTE[(i + laneIdx * 2) % CAR_PALETTE.length];
        const isNewest = state.lastArrivalRoad === lane.road && i === visible - 1;
        el.layerCars.appendChild(
          buildCarSvgGroup(x, y, lane.rot, color, isNewest ? lane.enter : null)
        );
      }
      if (lane.count > lane.maxVisible) {
        el.layerCars.appendChild(
          buildOverflowBadge(lane.badge.x, lane.badge.y, lane.count - lane.maxVisible)
        );
      }
    });

    state.lastArrivalRoad = null;
  }

  function animateDepartingCars(action, clearedCount) {
    if (clearedCount <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (getSpeedSettings().batchSize > 1 && state.running) return;

    const maxAnim = Math.min(clearedCount, 3);
    const duration = Math.min(480, Math.max(200, getSpeedSettings().delayMs * 1.4));

    for (let i = 0; i < maxAnim; i++) {
      let startX, startY, endX, endY, rot;
      if (action === "NS") {
        const fromNorth = i % 2 === 0;
        startX = fromNorth ? 365 : 435;
        startY = fromNorth ? 190 : 450;
        endX = startX;
        endY = fromNorth ? 670 : -30;
        rot = fromNorth ? 180 : 0;
      } else {
        const fromWest = i % 2 === 0;
        startX = fromWest ? 270 : 530;
        startY = fromWest ? 355 : 285;
        endX = fromWest ? 830 : -30;
        endY = startY;
        rot = fromWest ? 90 : 270;
      }

      const color = CAR_PALETTE[i % CAR_PALETTE.length];
      const carNode = buildCarSvgGroup(startX, startY, rot, color);
      el.layerDepartingCars.appendChild(carNode);

      const startTime = performance.now() + i * 55;
      function frame(now) {
        const elapsed = now - startTime;
        if (elapsed < 0) {
          requestAnimationFrame(frame);
          return;
        }
        const t = Math.min(1, elapsed / duration);
        const ease = t * t * (3 - 2 * t);
        const cx = startX + (endX - startX) * ease;
        const cy = startY + (endY - startY) * ease;
        carNode.setAttribute("transform", `translate(${cx}, ${cy})`);
        if (t < 1) {
          requestAnimationFrame(frame);
        } else {
          carNode.remove();
        }
      }
      requestAnimationFrame(frame);
    }
  }

  // =========================================================================
  // CHARTS
  // =========================================================================
  let waitChart = null;
  let rewardChart = null;

  function initCharts() {
    const monoFont = { family: '"Geist Mono", monospace', size: 11 };

    const waitCtx = document.getElementById("episodeWaitChart").getContext("2d");
    waitChart = new Chart(waitCtx, {
      type: "line",
      data: {
        labels: [],
        datasets: [
          {
            label: "Total wait (NS + EW)",
            data: [],
            borderColor: "#101014",
            backgroundColor: "rgba(45, 129, 255, 0.12)",
            borderWidth: 2,
            pointRadius: 2.5,
            pointBackgroundColor: "#101014",
            tension: 0.1,
            fill: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: { labels: { color: "#101014", font: monoFont, boxWidth: 12 } }
        },
        scales: {
          x: {
            title: { display: true, text: "STEP", color: "#4A4A50", font: monoFont },
            grid: { color: "#E5E7EB" },
            ticks: { color: "#4A4A50", font: monoFont }
          },
          y: {
            beginAtZero: true,
            title: { display: true, text: "WAITING CARS", color: "#4A4A50", font: monoFont },
            grid: { color: "#C9C9CC" },
            ticks: { color: "#4A4A50", font: monoFont }
          }
        }
      }
    });

    const rewardCtx = document.getElementById("episodeRewardChart").getContext("2d");
    rewardChart = new Chart(rewardCtx, {
      type: "line",
      data: {
        labels: [],
        datasets: [
          {
            label: "Episode reward",
            data: [],
            borderColor: "#77A9FF",
            borderWidth: 1.5,
            pointRadius: 1.5,
            tension: 0.1
          },
          {
            label: "Moving avg (10 ep)",
            data: [],
            borderColor: "#101014",
            borderWidth: 2.2,
            pointRadius: 0,
            tension: 0.2
          },
          {
            label: "Random baseline",
            data: [],
            borderColor: "#D64545",
            borderDash: [4, 4],
            borderWidth: 1.6,
            pointRadius: 0,
            tension: 0.1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: { labels: { color: "#101014", font: monoFont, boxWidth: 14 } }
        },
        scales: {
          x: {
            title: { display: true, text: "EPISODE", color: "#4A4A50", font: monoFont },
            grid: { color: "#E5E7EB" },
            ticks: { color: "#4A4A50", font: monoFont }
          },
          y: {
            title: { display: true, text: "TOTAL REWARD", color: "#4A4A50", font: monoFont },
            grid: { color: "#C9C9CC" },
            ticks: { color: "#4A4A50", font: monoFont }
          }
        }
      }
    });
  }

  // =========================================================================
  // SIMULATION LOGIC
  // =========================================================================
  function getSpeedSettings() {
    const val = Number(el.speedSlider.value);
    if (val >= 92) return { delayMs: 12, batchSize: 15, label: "Fastest (batch)" };
    if (val >= 80) return { delayMs: 20, batchSize: 5, label: "Very fast" };
    const t = (val - 1) / 78;
    const delayMs = Math.round(750 * Math.pow(25 / 750, t));
    const label = delayMs > 300 ? `Slow (${delayMs} ms)`
                : delayMs > 90  ? `Medium (${delayMs} ms)`
                : `Fast (${delayMs} ms)`;
    return { delayMs, batchSize: 1, label };
  }

  function readParamsFromInputs() {
    const clamp = (val, min, max, fallback) => {
      const n = parseInt(val, 10);
      if (Number.isNaN(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    };

    state.params = {
      startNs: clamp(el.paramStartNs.value, 0, 50, DEFAULTS.startNs),
      startEw: clamp(el.paramStartEw.value, 0, 50, DEFAULTS.startEw),
      reduction: clamp(el.paramReduction.value, 0, 20, DEFAULTS.reduction),
      increase: clamp(el.paramIncrease.value, 0, 20, DEFAULTS.increase),
      episodes: clamp(el.paramEpisodes.value, 1, 500, DEFAULTS.episodes),
      stepsPerEpisode: clamp(el.paramSteps.value, 1, 200, DEFAULTS.stepsPerEpisode)
    };

    el.paramStartNs.value = state.params.startNs;
    el.paramStartEw.value = state.params.startEw;
    el.paramReduction.value = state.params.reduction;
    el.paramIncrease.value = state.params.increase;
    el.paramEpisodes.value = state.params.episodes;
    el.paramSteps.value = state.params.stepsPerEpisode;
  }

  function callPyResetState() {
    const proxy = pyResetState(state.params.startNs, state.params.startEw);
    const [ns, ew] = proxy.toJs();
    proxy.destroy();
    return [ns, ew];
  }

  function resetPyEstimates() {
    if (pyEstimates) pyEstimates.destroy();
    pyEstimates = pyodide.toPy({ NS: 0.0, EW: 0.0 });
    state.estimates = { NS: 0.0, EW: 0.0 };
  }

  function stopLoop() {
    if (state.timerId !== null) {
      clearTimeout(state.timerId);
      state.timerId = null;
    }
  }

  function resetSimulation() {
    stopLoop();
    readParamsFromInputs();

    state.running = false;
    state.paused = false;
    state.finished = false;
    state.currentEpisode = 1;
    state.currentStep = 0;

    if (state.ready) {
      const [ns, ew] = callPyResetState();
      state.nsWait = ns;
      state.ewWait = ew;
      resetPyEstimates();
    } else {
      state.nsWait = state.params.startNs;
      state.ewWait = state.params.startEw;
    }

    state.currentPhase = "NS";
    state.episodeReward = 0;
    state.episodeWaitSum = 0;
    state.totalReward = 0;

    state.currentEpisodeSteps = [];
    state.currentEpisodeWaits = [];

    state.completedEpisodeLabels = [];
    state.completedEpisodeRewards = [];
    state.completedEpisodeMovingAvg = [];
    state.completedEpisodeRandomRewards = [];
    state.completedEpisodeAvgWaits = [];

    state.stepLog = [];
    el.stepLogBody.innerHTML = "";
    el.layerDepartingCars.innerHTML = "";
    el.logCountNote.textContent = "0 steps recorded";
    el.exportCsvBtn.disabled = true;

    const initMsg = `Ready to start. Click Step or Run to let policy.py evaluate the current waits (NS: ${state.nsWait}, EW: ${state.ewWait}).`;
    state.lastExplanation = initMsg;
    el.explanationText.textContent = initMsg;

    updateControlButtons();
    renderAll();
    updateCharts();
  }

  function renderIntersection() {
    drawCarQueues();
    updateTrafficLightsVisual();

    const phaseText = document.getElementById("centerPhaseTextSvg");
    if (phaseText) phaseText.textContent = state.currentPhase;

    el.liveNsLabel.textContent = `${state.nsWait} ${state.nsWait === 1 ? "car" : "cars"}`;
    el.liveEwLabel.textContent = `${state.ewWait} ${state.ewWait === 1 ? "car" : "cars"}`;
    el.liveRewardLabel.textContent = `${state.totalReward}`;

    const displayEp = Math.min(state.currentEpisode, state.params.episodes);
    el.episodeStepBadge.textContent = `Episode ${displayEp} / ${state.params.episodes} · Step ${state.currentStep} / ${state.params.stepsPerEpisode}`;
  }

  function renderStats() {
    el.statNsWait.textContent = state.nsWait;
    el.statEwWait.textContent = state.ewWait;
    el.statNsEst.textContent = `est. cleared: ${state.estimates.NS.toFixed(2)}`;
    el.statEwEst.textContent = `est. cleared: ${state.estimates.EW.toFixed(2)}`;

    const completedCount = state.completedEpisodeAvgWaits.length;
    el.statEpisodesDone.textContent = `${completedCount} / ${state.params.episodes} episodes`;

    if (completedCount === 0) {
      el.statAvgWait.textContent = "—";
    } else {
      const recent = state.completedEpisodeAvgWaits.slice(-20);
      const avg = recent.reduce((acc, v) => acc + v, 0) / recent.length;
      el.statAvgWait.textContent = avg.toFixed(2);
    }

    el.statTotalReward.textContent = state.totalReward;
    el.statEpReward.textContent = `current episode: ${state.episodeReward}`;
    el.estimateSummary.textContent = `Estimate (α=0.2) · NS: ${state.estimates.NS.toFixed(2)} · EW: ${state.estimates.EW.toFixed(2)}`;
  }

  function renderAll() {
    renderIntersection();
    renderStats();
  }

  function updateCharts() {
    if (!waitChart || !rewardChart) return;

    waitChart.data.labels = state.currentEpisodeSteps;
    waitChart.data.datasets[0].data = state.currentEpisodeWaits;
    waitChart.update("none");

    rewardChart.data.labels = state.completedEpisodeLabels;
    rewardChart.data.datasets[0].data = state.completedEpisodeRewards;
    rewardChart.data.datasets[1].data = state.completedEpisodeMovingAvg;
    rewardChart.data.datasets[2].data = state.completedEpisodeRandomRewards;
    rewardChart.update("none");
  }

  function appendLogRow(entry) {
    state.stepLog.push(entry);

    const tr = document.createElement("tr");
    const pillClass = entry.action === "NS" ? "ns" : "ew";
    tr.innerHTML = `
      <td>${entry.episode}</td>
      <td>${entry.step}</td>
      <td><span class="phase-pill ${pillClass}">${entry.action}</span></td>
      <td>${entry.nsWait}</td>
      <td>${entry.ewWait}</td>
      <td>${entry.reward}</td>
    `;

    el.stepLogBody.prepend(tr);
    while (el.stepLogBody.children.length > 250) {
      el.stepLogBody.removeChild(el.stepLogBody.lastElementChild);
    }

    const total = state.stepLog.length;
    el.logCountNote.textContent = total > 250
      ? `Showing latest 250 of ${total} steps (CSV exports all)`
      : `${total} ${total === 1 ? "step" : "steps"} recorded`;
    el.exportCsvBtn.disabled = false;
  }

  function executeSingleStep() {
    if (!state.ready || state.finished) return false;

    if (state.currentStep >= state.params.stepsPerEpisode) {
      if (state.currentEpisode >= state.params.episodes) {
        state.finished = true;
        state.running = false;
        state.paused = false;
        updateControlButtons();
        return false;
      }
      state.currentEpisode += 1;
      state.currentStep = 0;
      state.episodeReward = 0;
      state.episodeWaitSum = 0;
      state.currentEpisodeSteps = [];
      state.currentEpisodeWaits = [];

      const [ns, ew] = callPyResetState();
      state.nsWait = ns;
      state.ewWait = ew;
    }

    const beforeNs = state.nsWait;
    const beforeEw = state.ewWait;
    const prevPhase = state.currentPhase;

    const action = pyChooseAction(beforeNs, beforeEw, prevPhase);

    const stepProxy = pyStep(
      beforeNs,
      beforeEw,
      action,
      state.params.reduction,
      state.params.increase
    );
    const [nextNs, nextEw, reward] = stepProxy.toJs();
    stepProxy.destroy();

    const reductionAchieved = action === "NS"
      ? beforeNs - nextNs
      : beforeEw - nextEw;
    const updatedEst = pyUpdateEstimate(pyEstimates, action, reductionAchieved, 0.2);

    state.estimates[action] = Number(updatedEst);
    state.currentPhase = action;
    state.nsWait = nextNs;
    state.ewWait = nextEw;
    state.currentStep += 1;
    state.episodeReward += reward;
    state.episodeWaitSum += (nextNs + nextEw);
    state.totalReward += reward;

    animateDepartingCars(action, reductionAchieved);

    let explanation = "";
    if (beforeNs > beforeEw) {
      explanation = `NS wait (${beforeNs}) is greater than EW wait (${beforeEw}), so NS gets green. Cleared ${reductionAchieved} car${reductionAchieved === 1 ? "" : "s"}; reward = ${reward}.`;
    } else if (beforeEw > beforeNs) {
      explanation = `EW wait (${beforeEw}) is greater than NS wait (${beforeNs}), so EW gets green. Cleared ${reductionAchieved} car${reductionAchieved === 1 ? "" : "s"}; reward = ${reward}.`;
    } else {
      explanation = `NS wait (${beforeNs}) equals EW wait (${beforeEw}), so the policy keeps ${action}. Cleared ${reductionAchieved} car${reductionAchieved === 1 ? "" : "s"}; reward = ${reward}.`;
    }

    state.lastExplanation = explanation;
    el.explanationText.textContent = explanation;

    const hub = document.getElementById("decisionHubSvg");
    if (hub) {
      hub.classList.add("pulse");
      setTimeout(() => hub.classList.remove("pulse"), 140);
    }

    state.currentEpisodeSteps.push(state.currentStep);
    state.currentEpisodeWaits.push(nextNs + nextEw);

    appendLogRow({
      episode: state.currentEpisode,
      step: state.currentStep,
      action,
      nsWait: nextNs,
      ewWait: nextEw,
      reward
    });

    if (state.currentStep >= state.params.stepsPerEpisode) {
      const epNum = state.currentEpisode;
      const avgWaitThisEp = state.episodeWaitSum / state.params.stepsPerEpisode;
      state.completedEpisodeAvgWaits.push(avgWaitThisEp);
      state.completedEpisodeLabels.push(epNum);
      state.completedEpisodeRewards.push(state.episodeReward);

      const windowSlice = state.completedEpisodeRewards.slice(-10);
      const ma = windowSlice.reduce((a, b) => a + b, 0) / windowSlice.length;
      state.completedEpisodeMovingAvg.push(Number(ma.toFixed(2)));

      const randomReward = pySimulateRandomEpisode(
        state.params.startNs,
        state.params.startEw,
        state.params.stepsPerEpisode,
        state.params.reduction,
        state.params.increase
      );
      state.completedEpisodeRandomRewards.push(Number(randomReward));

      if (state.currentEpisode >= state.params.episodes) {
        state.finished = true;
        state.running = false;
        state.paused = false;
        stopLoop();
        updateControlButtons();
      }
    }

    return true;
  }

  function scheduleNextTick() {
    if (!state.running || state.paused || state.finished) return;

    const { delayMs, batchSize } = getSpeedSettings();
    for (let i = 0; i < batchSize; i++) {
      const didStep = executeSingleStep();
      if (!didStep) break;
    }

    renderAll();
    updateCharts();

    if (state.running && !state.paused && !state.finished) {
      state.timerId = setTimeout(scheduleNextTick, delayMs);
    }
  }

  function updateControlButtons() {
    el.runPauseBtn.disabled = !state.ready || state.finished;
    el.stepBtn.disabled = !state.ready || (state.running && !state.paused) || state.finished;
    el.resetBtn.disabled = !state.ready;

    el.runPauseBtn.classList.toggle("is-running", state.running && !state.paused);

    if (state.finished) {
      el.runPauseBtn.textContent = "Completed";
    } else if (state.running && !state.paused) {
      el.runPauseBtn.textContent = "Pause";
    } else if (state.running && state.paused) {
      el.runPauseBtn.textContent = "Resume";
    } else {
      el.runPauseBtn.textContent = "Run";
    }
  }

  function toggleRunPause() {
    if (!state.ready || state.finished) return;

    if (!state.running) {
      state.running = true;
      state.paused = false;
      updateControlButtons();
      scheduleNextTick();
    } else if (!state.paused) {
      state.paused = true;
      stopLoop();
      updateControlButtons();
    } else {
      state.paused = false;
      updateControlButtons();
      scheduleNextTick();
    }
  }

  function addCar(road) {
    if (road === "NS") {
      state.nsWait += 1;
    } else {
      state.ewWait += 1;
    }
    state.lastArrivalRoad = road;
    renderAll();
  }

  function exportCsv() {
    if (state.stepLog.length === 0) return;

    const header = ["episode", "step", "chosen_phase", "ns_wait", "ew_wait", "reward"];
    const rows = state.stepLog.map((r) => [
      r.episode,
      r.step,
      r.action,
      r.nsWait,
      r.ewWait,
      r.reward
    ].join(","));

    const csvContent = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = "trafficmind_step_log.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function loadPolicySourceIntoPyodide(pythonSource) {
    el.pythonCodeViewer.textContent = pythonSource;
    pyodide.runPython(pythonSource);

    pyResetState = pyodide.globals.get("reset_state");
    pyChooseAction = pyodide.globals.get("choose_action");
    pyStep = pyodide.globals.get("step");
    pyUpdateEstimate = pyodide.globals.get("update_estimate");
    pySimulateRandomEpisode = pyodide.globals.get("simulate_random_episode");

    if (!pyResetState || !pyChooseAction || !pyStep || !pyUpdateEstimate) {
      throw new Error("Required functions (reset_state, choose_action, step, update_estimate) were not found in policy.py.");
    }

    state.ready = true;
    el.loadingBanner.classList.add("hidden");
    el.filePickerBanner.classList.add("hidden");
    el.errorBanner.classList.add("hidden");
    resetSimulation();
  }

  function bindEvents() {
    el.themeToggleBtn.addEventListener("click", () => {
      applyTheme(state.theme === "light" ? "dark" : "light");
    });

    el.runPauseBtn.addEventListener("click", toggleRunPause);

    const triggerManualStep = () => {
      if (!state.ready || state.finished || (state.running && !state.paused)) return;
      executeSingleStep();
      renderAll();
      updateCharts();
    };

    el.stepBtn.addEventListener("click", triggerManualStep);
    document.getElementById("decisionHubSvg")?.addEventListener("click", triggerManualStep);
    el.resetBtn.addEventListener("click", resetSimulation);

    el.speedSlider.addEventListener("input", () => {
      el.speedLabel.textContent = getSpeedSettings().label;
    });

    el.addNorthBtn.addEventListener("click", () => addCar("NS"));
    el.addSouthBtn.addEventListener("click", () => addCar("NS"));
    el.addWestBtn.addEventListener("click", () => addCar("EW"));
    el.addEastBtn.addEventListener("click", () => addCar("EW"));

    el.restoreDefaultsBtn.addEventListener("click", () => {
      el.paramStartNs.value = DEFAULTS.startNs;
      el.paramStartEw.value = DEFAULTS.startEw;
      el.paramReduction.value = DEFAULTS.reduction;
      el.paramIncrease.value = DEFAULTS.increase;
      el.paramEpisodes.value = DEFAULTS.episodes;
      el.paramSteps.value = DEFAULTS.stepsPerEpisode;
      resetSimulation();
    });

    el.applyParamsBtn.addEventListener("click", resetSimulation);
    el.exportCsvBtn.addEventListener("click", exportCsv);

    el.selectPolicyBtn.addEventListener("click", () => el.policyFileInput.click());
    el.policyFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        loadPolicySourceIntoPyodide(text);
      } catch (err) {
        el.errorBanner.classList.remove("hidden");
        el.errorText.textContent = `Could not run ${file.name}: ${err.message}`;
      }
    });

    [
      el.paramStartNs,
      el.paramStartEw,
      el.paramReduction,
      el.paramIncrease,
      el.paramEpisodes,
      el.paramSteps
    ].forEach((input) => {
      input.addEventListener("change", readParamsFromInputs);
    });

    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.code === "Space") {
        e.preventDefault();
        toggleRunPause();
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        triggerManualStep();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        if (state.ready) resetSimulation();
      }
    });
  }

  async function bootPyodide() {
    try {
      el.loadingText.textContent = "Loading Pyodide runtime (v0.26.4)...";
      if (typeof loadPyodide !== "function") {
        throw new Error("Pyodide script failed to load from jsDelivr CDN.");
      }

      pyodide = await loadPyodide();

      el.loadingText.textContent = "Fetching and executing policy.py...";
      try {
        const response = await fetch("policy.py");
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const pythonSource = await response.text();
        loadPolicySourceIntoPyodide(pythonSource);
      } catch (_fetchErr) {
        el.loadingBanner.classList.add("hidden");
        el.filePickerBanner.classList.remove("hidden");
        el.pythonCodeViewer.textContent = "Select policy.py using the button above to load and inspect its source code.";
      }
    } catch (err) {
      el.loadingBanner.classList.add("hidden");
      el.errorBanner.classList.remove("hidden");
      el.errorText.textContent = `Unable to start Python runtime: ${err.message}`;
      el.pythonCodeViewer.textContent = "Could not load Pyodide.";
    }
  }
 // =========================================================================
  // RIGHT-EDGE INTERACTIVE SCROLL RULER
  // =========================================================================
  function initScrollRuler() {
    const ruler = document.getElementById("scrollRuler");
    const ticksEl = document.getElementById("rulerTicks");
    const viewportEl = document.getElementById("rulerViewport");
    const links = Array.from(document.querySelectorAll(".ruler-link"));
    if (!ruler || !ticksEl || !viewportEl) return;

    // 1. Generate 0..100 ticks
    const frag = document.createDocumentFragment();
    for (let i = 0; i <= 100; i++) {
      const tick = document.createElement("div");
      const isMajor = i % 10 === 0;
      const isMedium = !isMajor && i % 5 === 0;
      tick.className = `ruler-tick ${isMajor ? "major labeled" : isMedium ? "medium labeled" : "minor"}${i === 50 ? " mid-mark" : ""}`;
      tick.style.top = `${i}%`;

      if (isMajor || isMedium) {
        const num = document.createElement("span");
        num.className = "ruler-tick-num";
        num.textContent = i;
        tick.appendChild(num);
      }

      const line = document.createElement("span");
      line.className = "ruler-tick-line";
      tick.appendChild(line);
      frag.appendChild(tick);
    }
    ticksEl.appendChild(frag);

// 2. Compute collapsed (bottom cluster) & expanded (non-overlapping page %) positions
    function updateSectionPositions() {
      const totalHeight = Math.max(1, document.documentElement.scrollHeight);
      const totalLinks = links.length;
      const minGapPct = 4.5; // minimum vertical spacing between labels

      const expandedPositions = links.map((link, idx) => {
        const target = document.getElementById(link.dataset.target);
        // Collapsed stack near bottom-right (74% to 96%)
        const collapsedPct = 74 + (idx * (22 / Math.max(1, totalLinks - 1)));
        link.style.setProperty("--collapsed-top", `${collapsedPct}%`);

        if (!target) return 2 + idx * minGapPct;
        const topPx = target.getBoundingClientRect().top + window.scrollY;
        return Math.min(97, Math.max(2, (topPx / totalHeight) * 100));
      });

      // Push down any label that is too close to the one above it
      for (let i = 1; i < expandedPositions.length; i++) {
        if (expandedPositions[i] < expandedPositions[i - 1] + minGapPct) {
          expandedPositions[i] = expandedPositions[i - 1] + minGapPct;
        }
      }

      // If the last label overflowed past 97%, shift labels upward cleanly
      if (expandedPositions[expandedPositions.length - 1] > 97) {
        expandedPositions[expandedPositions.length - 1] = 97;
        for (let i = expandedPositions.length - 2; i >= 0; i--) {
          if (expandedPositions[i] > expandedPositions[i + 1] - minGapPct) {
            expandedPositions[i] = expandedPositions[i + 1] - minGapPct;
          }
        }
      }

      links.forEach((link, idx) => {
        link.style.setProperty("--expanded-top", `${expandedPositions[idx]}%`);
      });
    }

    // 3. Sync viewport indicator band & active link on scroll
    function updateViewportIndicator() {
      const scrollHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;
      const maxScroll = Math.max(1, scrollHeight - winHeight);
      const scrollPct = (window.scrollY / maxScroll) * 100;
      const viewHeightPct = Math.min(100, Math.max(6, (winHeight / scrollHeight) * 100));
      const clampedTop = Math.min(100 - viewHeightPct, Math.max(0, (scrollPct / 100) * (100 - viewHeightPct)));

      viewportEl.style.top = `${clampedTop}%`;
      viewportEl.style.height = `${viewHeightPct}%`;

      // Highlight current section
      let currentId = links[0]?.dataset.target;
      for (const link of links) {
        const sec = document.getElementById(link.dataset.target);
        if (sec && sec.getBoundingClientRect().top <= 160) {
          currentId = link.dataset.target;
        }
      }
      links.forEach((link) => link.classList.toggle("active", link.dataset.target === currentId));
    }

    // 4. Smooth scroll on label click
    links.forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const target = document.getElementById(link.dataset.target);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    // 5. Click & drag scrubbing on the ruler
    let dragging = false;
    function scrubTo(clientY) {
      const rect = ruler.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: ratio * maxScroll, behavior: "auto" });
    }

    ruler.addEventListener("mousedown", (e) => {
      if (e.target.classList.contains("ruler-link")) return;
      dragging = true;
      scrubTo(e.clientY);
    });
    window.addEventListener("mousemove", (e) => {
      if (dragging) scrubTo(e.clientY);
    });
    window.addEventListener("mouseup", () => {
      dragging = false;
    });

    window.addEventListener("scroll", updateViewportIndicator, { passive: true });
    window.addEventListener("resize", () => {
      updateSectionPositions();
      updateViewportIndicator();
    });

    updateSectionPositions();
    updateViewportIndicator();
  }
  window.addEventListener("DOMContentLoaded", () => {
    initScrollRuler();
    el.speedLabel.textContent = getSpeedSettings().label;
    drawRoadsAndEnvironment();
    drawTrees();
    drawTrafficLights();
    drawCenterHub();
    initCharts();
    bindEvents();
    renderAll();
    bootPyodide();

  });
})();