const PARTY_META = {
  "CDU/CSU": { color: "var(--cdu)", glow: "#aab1ba", label: "CDU/CSU" },
  "SPD": { color: "var(--spd)", glow: "#ff4c56", label: "SPD" },
  "GRÜNE": { color: "var(--gruene)", glow: "#55e878", label: "GRÜNE" },
  "FDP": { color: "var(--fdp)", glow: "#ffe66a", label: "FDP" },
  "LINKE": { color: "var(--linke)", glow: "#c96bff", label: "LINKE" },
  "AfD": { color: "var(--afd)", glow: "#58b5ff", label: "AfD" },
  "BSW": { color: "var(--bsw)", glow: "#e05282", label: "BSW" },
  "FW": { color: "var(--fw)", glow: "#ffb25e", label: "FW" },
  "Sonstige": { color: "var(--sonstige)", glow: "#d9e0e8", label: "Sonstige" }
};
const OTHER_PARTIES = {
  "Piraten": { color: "#e76f00", label: "Piraten" },
  "NPD": { color: "#7a3e2e", label: "NPD" },
  "Die PARTEI": { color: "#e30613", label: "Die PARTEI" },
  "Volt": { color: "#502379", label: "Volt" }
};
const MATTE_PARTY_COLORS = {
  "CDU/CSU": { dark: "#20252b", base: "#353c44", light: "#626c76" },
  "SPD": { dark: "#5d2026", base: "#873139", light: "#bd5c63" },
  "GRÜNE": { dark: "#214b31", base: "#346a45", light: "#67a777" },
  "FDP": { dark: "#695d28", base: "#93843d", light: "#c6b968" },
  "LINKE": { dark: "#492c59", base: "#68417b", light: "#9870a8" },
  "AfD": { dark: "#244b6c", base: "#376b91", light: "#72a1c2" },
  "BSW": { dark: "#4f2634", base: "#71384b", light: "#9f6979" },
  "FW": { dark: "#674326", base: "#91613a", light: "#c18e61" },
  "Sonstige": { dark: "#3f464e", base: "#59636d", light: "#89939d" }
};

const REGION_CODES = {
  "Bundestag": "BUND", "Baden-Württemberg": "BW", "Bayern": "BY", "Berlin": "BE",
  "Brandenburg": "BB", "Bremen": "HB", "Hamburg": "HH", "Hessen": "HE",
  "Mecklenburg-Vorpommern": "MV", "Niedersachsen": "NI", "Nordrhein-Westfalen": "NW",
  "Rheinland-Pfalz": "RP", "Saarland": "SL", "Sachsen": "SN", "Sachsen-Anhalt": "ST",
  "Schleswig-Holstein": "SH", "Thüringen": "TH"
};

const startsMobile = window.matchMedia("(max-width: 900px)").matches;
let storedViewScales = { mobile: { x: 1, y: 1 }, desktop: { x: 1, y: 1 } };
try {
  const saved = JSON.parse(localStorage.getItem("view-scales") || "{}");
  ["mobile", "desktop"].forEach(platform => {
    const value = saved[platform];
    if (typeof value === "number") storedViewScales[platform] = { x: value, y: value };
    else if (value && typeof value === "object") storedViewScales[platform] = { x: Number(value.x) || 1, y: Number(value.y) || 1 };
  });
} catch (error) { /* Ungültigen lokalen Wert ignorieren. */ }
const state = { data: null, regions: new Set(["Bundestag"]), parties: new Set(Object.keys(PARTY_META)), otherParties: new Set(), selectedPollRanks: new Set([0]), pollTimeMode: "current", pollDateMode: false, pollRankOverrides: [0, 1, 2], pollDateLabels: [null, null, null], pollSourceMode: "institute", pollSourceValue: "", averageMode: false, mobileView: startsMobile, electionDates: !startsMobile, fullRegionNames: false, showSinceElection: true, changeMode: "election", sinceElectionMode: "color", showBrackets: true, showLabels: true, regionLabelMode: "auto", partyLabelMode: "auto", barColors: true, barColorMode: "party", barNeon: true, showPercentValues: true, percentLabelMode: "without", showLut: true, showBackground: true, hideEmptyClusters: false, viewSizeEnabled: true, viewZoomEnabled: true, fullscreenEnabled: true, fullscreenDefault: true, viewScales: storedViewScales, export3d: false, tabMode: false, selectionTab: "regions", groupBy: "party", a4Mode: true, a4Orientation: "auto", a4DiagramFormat: "auto", chartLayout: new Map(), perspective: null };
state.stackUnselected = false;
state.barStyle = "neon";
state.uiBrightness = 0;
state.uiSaturation = 0;
state.chartTheme = "navy";
state.outputBarWidth = "standard";
const outputBarWidthOptions = [["standard", "Standard"], ["adapted", "Angepasst"]];
const chartThemeOptions = [["navy", "Navy"], ["purple", "Purple"], ["bright", "Bright"], ["sunshine", "Sunshine"]];
const CHART_THEME_PALETTES = {
  navy: { base: "#172744", middle: "#081326", dark: "#050d1b", glow: "#2a67a4", glowMiddle: "#17385e" },
  purple: { base: "#172744", preMiddle: "#0d1c34", middle: "#211e31", dark: "#090d18", glow: "#2a67a4", glowMiddle: "#17385e" },
  bright: { base: "#f1f2f3", middle: "#bfc1c3", dark: "#85888c", glow: "#ffffff", glowMiddle: "#e1e2e3" },
  sunshine: { base: "#f1f2f0", preMiddle: "#c0c1bf", middle: "#b9afa5", dark: "#777471", glow: "#ffffff", glowMiddle: "#e4e1dc" }
};
function chartThemePalette() { return CHART_THEME_PALETTES[state.chartTheme] || CHART_THEME_PALETTES.navy; }
function appendThemeGradientStops(gradient, theme) {
  const stops = theme.preMiddle
    ? [["0", theme.base], [".55", theme.preMiddle], [".78", theme.middle], ["1", theme.dark]]
    : [["0", theme.base], [".7", theme.middle], ["1", theme.dark]];
  gradient.append(...stops.map(([offset, color]) => svgEl("stop", { offset, "stop-color": color })));
}
function isLightChartTheme() { return state.chartTheme === "bright" || state.chartTheme === "sunshine"; }
function chartHeadingColor() { return isLightChartTheme() ? "#20466a" : "#59d9ff"; }
function applySvgTheme(svg) {
  if (!isLightChartTheme()) return svg;
  const muted = new Set(["#7f95b2", "#8fa6c1", "#91a4ba", "#9bb0c9", "#9bb4d0", "#a8bfd9", "#b9cbe0"]);
  svg.querySelectorAll("text, tspan").forEach(node => {
    const fill = node.getAttribute("fill")?.toLowerCase();
    if (node.closest(".positive, .negative, .new-label")) return;
    if (fill === "#63e6a6") { node.style.fill = "#176b4b"; return; }
    if (fill === "#ff8b9b") { node.style.fill = "#a64052"; return; }
    if (!fill || muted.has(fill) || ["#fff", "#ffffff", "#f4f8ff", "#dce8f7", "#e8f0fa", "#b9dff1", "#b8c8dc"].includes(fill)) node.style.fill = muted.has(fill) ? "#373b3e" : "#17191b";
  });
  svg.querySelectorAll("line, path").forEach(node => {
    const stroke = node.getAttribute("stroke")?.toLowerCase();
    if (stroke === "#9bb4d0") node.style.stroke = "#62676b";
    if (stroke === "#7693b4") node.style.stroke = "#555a5e";
    if (stroke === "#65b6ff") node.style.stroke = "#a8acb0";
  });
  svg.querySelectorAll('[id="floor-line-fade"] stop').forEach(node => node.setAttribute("stop-color", "#a8acb0"));
  svg.querySelectorAll(".bar-delta.positive").forEach(node => { node.style.fill = "#176b4b"; });
  svg.querySelectorAll(".bar-delta.negative").forEach(node => { node.style.fill = "#a64052"; });
  svg.querySelectorAll("rect").forEach(node => {
    if (node.getAttribute("fill") === "#071225") node.style.fill = "#e8e9ea";
    if (node.getAttribute("fill") === "#dce8f7") node.style.fill = "#393d40";
  });
  return svg;
}
function displayColorFilter() {
  return `brightness(${(100 + state.uiBrightness) / 100}) saturate(${(100 + state.uiSaturation) / 100})`;
}
function syncUiColorControls() {
  for (const [name, value] of [["brightness", state.uiBrightness], ["saturation", state.uiSaturation]]) {
    document.querySelector(`#ui-${name}`).value = String(value);
    document.querySelector(`#ui-${name}-value`).textContent = `${value > 0 ? "+" : ""}${value} %`;
  }
  const filter = displayColorFilter();
  document.documentElement.style.setProperty("--chart-color-filter", filter);
  document.querySelectorAll(".preview-sheet").forEach(sheet => { sheet.style.filter = filter; });
}
const barStyleOptions = [["neon", "Neon"], ["matt", "Matt"], ["hell", "Hell"]];
function setBarStyle(value) {
  state.barStyle = value === false || value === "off" ? "matt" : ["neon", "matt", "hell"].includes(value) ? value : "neon";
  state.barNeon = state.barStyle === "neon";
}
let savedProjectConfiguration = null;
function currentPlatformLabel() {
  if (window.AndroidApp) return "Android";
  if (window.MacApp) return "macOS";
  return state.mobileView ? "Web (Mobil)" : "Web (Desktop)";
}
function currentOutputPlatformLabel() {
  const target = document.querySelector("#report-current-version");
  const version = window.MacApp ? target?.dataset.macVersion : target?.dataset.androidVersion;
  return version ? `Version ${version} · ${currentPlatformLabel()}` : currentPlatformLabel();
}
function updateReportVersionLabel() {
  const target = document.querySelector("#report-current-version");
  if (!target?.dataset.androidVersion) return;
  const version = window.MacApp ? target.dataset.macVersion : target.dataset.androidVersion;
  target.textContent = `${version} · ${currentPlatformLabel()}`;
}
let fullscreenPreviousTabMode = null;
function setFullscreenView(active) {
  const wasActive = document.body.classList.contains("view-fullscreen-active");
  document.body.classList.toggle("view-fullscreen-active", active);
  const panel = document.querySelector("#chart-view-settings");
  if (panel) panel.hidden = active || state.mobileView;
  if (els?.fullscreenSettings) els.fullscreenSettings.setAttribute("aria-expanded", "false");
  if (active) {
    if (!wasActive) fullscreenPreviousTabMode = state.tabMode;
    state.tabMode = true;
  } else if (!active && wasActive && fullscreenPreviousTabMode !== null) {
    state.tabMode = fullscreenPreviousTabMode;
    fullscreenPreviousTabMode = null;
    document.body.classList.remove("fullscreen-selection-open", "fullscreen-output-open");
    els?.fullscreenSelection?.setAttribute("aria-expanded", "false");
    els?.fullscreenOutput?.setAttribute("aria-expanded", "false");
  }
  updateSelectionTabMode();
  if (state.data) requestAnimationFrame(() => render(false));
}
const els = {
  updated: document.querySelector("#updated"), regions: document.querySelector("#region-options"),
  parties: document.querySelector("#party-options"), polls: document.querySelector("#poll-options"), chart: document.querySelector("#chart"),
  scroll: document.querySelector("#chart-scroll"), title: document.querySelector("#chart-title"),
  meta: document.querySelector("#chart-meta"),
  description: document.querySelector("#chart-description"), empty: document.querySelector("#empty-state"),
  chartSection: document.querySelector(".chart-section"), mobileView: document.querySelector("#mobile-view"), fullRegionNames: document.querySelector("#full-region-names"), abbreviationMode: document.querySelector("#abbreviation-mode"), showSinceElection: document.querySelector("#show-since-election"), changeMode: document.querySelector("#change-mode"), sinceElectionMode: document.querySelector("#since-election-mode"), showBrackets: document.querySelector("#show-brackets"), showLabels: document.querySelector("#show-labels"), labelsMenuToggle: document.querySelector("#labels-menu-toggle"), regionLabelMode: document.querySelector("#region-label-mode"), partyLabelMode: document.querySelector("#party-label-mode"), showBarColors: document.querySelector("#show-bar-colors"), barMenuToggle: document.querySelector("#bar-menu-toggle"), barColorMode: document.querySelector("#bar-color-mode"), barNeonMode: document.querySelector("#bar-neon-mode"), showPercentValues: document.querySelector("#show-percent-values"), percentLabelMode: document.querySelector("#percent-label-mode"), showLut: document.querySelector("#show-lut"), showBackground: document.querySelector("#show-background"), viewZoomEnabled: document.querySelector("#view-zoom-enabled"), viewZoomControls: document.querySelector("#view-zoom-controls"), fullscreenEnabled: document.querySelector("#fullscreen-enabled"), fullscreenEnter: document.querySelector("#view-fullscreen-enter"), fullscreenExit: document.querySelector("#view-fullscreen-exit"), fullscreenSettings: document.querySelector("#fullscreen-view-settings-toggle"), fullscreenSelection: document.querySelector("#fullscreen-selection-toggle"), fullscreenOutput: document.querySelector("#fullscreen-output-toggle"), fullscreenHelp: document.querySelector("#fullscreen-help"), reportMobileView: document.querySelector("#report-mobile-view"), reportUpdateData: document.querySelector("#report-update-data"), reportDataStand: document.querySelector("#report-data-stand"), viewSizeDown: document.querySelector("#view-size-down"), viewSizeUp: document.querySelector("#view-size-up"), viewWidthDown: document.querySelector("#view-width-down"), viewWidthUp: document.querySelector("#view-width-up"),
  electionDates: document.querySelector("#election-dates"),
  tooltip: document.querySelector("#tooltip"), inputCode: document.querySelector("#input-code"),
  outputCode: document.querySelector("#output-code"), codeMessage: document.querySelector("#code-message"),
  exportMessage: document.querySelector("#export-message"), exportSummary: document.querySelector("#export-summary"), updatedTime: document.querySelector("#updated-time"), updateMessage: document.querySelector("#update-message"), updateData: document.querySelector("#update-data"), previewDialog: document.querySelector("#export-preview-dialog"), previewPages: document.querySelector("#preview-pages"), previewPageStatus: document.querySelector("#preview-page-status"), previewZoom: document.querySelector("#preview-zoom"), previewZoomValue: document.querySelector("#preview-zoom-value")
};

const previewOnlyRequested = new URLSearchParams(window.location.search).get("preview") === "1";
if (previewOnlyRequested) {
  document.body.classList.add("preview-link-only");
  document.body.classList.remove("intro-running");
  document.querySelector("#app-intro")?.remove();
}
document.body.classList.toggle("physical-mobile", startsMobile);
function applyViewMode() {
  document.body.classList.toggle("mobile-mode", state.mobileView);
  const viewport = document.querySelector('meta[name="viewport"]');
  const content = previewOnlyRequested || state.mobileView ? "width=device-width, initial-scale=1" : "width=1200";
  if (viewport.getAttribute("content") !== content) viewport.setAttribute("content", content);
  if (state.mobileView) {
    state.electionDates = false;
    els.electionDates.checked = false;
  }
  els.electionDates.disabled = state.mobileView;
  updateReportVersionLabel();
}

function updateComparisonButtons() {
  document.querySelector("#party-toggle").textContent = state.parties.size === Object.keys(PARTY_META).length ? "Alle abwählen" : "Alle auswählen";
  document.querySelector("#region-toggle").textContent = state.regions.size === state.data?.regions.length ? "Nur Bundestag" : "Alle auswählen";
  document.querySelectorAll(".cluster-mode-button").forEach(button => {
    const active = button.dataset.group === state.groupBy;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll("#selection-tabs button").forEach(button => {
    const grouped = (button.dataset.panel === "regions" && state.groupBy === "party") || (button.dataset.panel === "parties" && state.groupBy === "region");
    button.classList.toggle("grouped", grouped);
  });
  const groupingSwitch = document.querySelector("#tab-grouping-switch");
  if (groupingSwitch) groupingSwitch.checked = state.groupBy === "party";
}

function updateSelectionTabMode() {
  document.body.classList.toggle("selection-tab-mode", state.tabMode);
  document.querySelector("#selection-tabs").hidden = !state.tabMode;
  document.querySelector("#tab-grouping").hidden = !state.tabMode;
  document.querySelectorAll("[data-selection-panel]").forEach(panel => { panel.hidden = state.tabMode && panel.dataset.selectionPanel !== state.selectionTab; });
  document.querySelectorAll("#selection-tabs button").forEach(button => button.classList.toggle("active", button.dataset.panel === state.selectionTab));
  const headerToggle = document.querySelector("#header-tab-mode");
  if (headerToggle) headerToggle.checked = state.tabMode;
  const averageToggle = document.querySelector("#tab-average-switch");
  if (averageToggle) averageToggle.checked = state.averageMode;
  updateComparisonButtons();
}

function updateElectionVisibility() {
  document.body.classList.toggle("hide-election-dates", !state.electionDates);
}

function barVisual(party) {
  if (state.barStyle === "hell") {
    const palette = { "CDU/CSU": "#919aa3", SPD: "#ff3034", "GRÜNE": "#14da42", FDP: "#ffd219", LINKE: "#ba42f2", AfD: "#00aff0", BSW: "#cf356c", FW: "#ff9827", Sonstige: "#a8bfd2" };
    const base = !state.barColors || state.barColorMode === "gray" ? "#919aa3" : state.barColorMode === "lightblue" ? "#65b9ef" : palette[party] || palette.Sonstige;
    return { base, light: mixHexColors(base, "#ffffff", .06), dark: mixHexColors(base, "#000000", .8), fill: base, stroke: "none" };
  }
  if (!state.barNeon && (!state.barColors || state.barColorMode === "gray")) return { dark: "#343a42", base: "#555e68", light: "#8b949e", fill: "#555e68", stroke: "none" };
  if (!state.barNeon && state.barColorMode === "lightblue") return { dark: "#31536a", base: "#527b96", light: "#91b3c8", fill: "#527b96", stroke: "none" };
  if (!state.barNeon) {
    const matte = MATTE_PARTY_COLORS[party] || MATTE_PARTY_COLORS.Sonstige;
    return { ...matte, fill: matte.base, stroke: "none" };
  }
  if (!state.barColors || state.barColorMode === "gray") return { fill: "#7d8794", stroke: "#b8c2cf" };
  if (state.barColorMode === "lightblue") return { fill: "#77bce8", stroke: "#bce8ff" };
  return { fill: PARTY_META[party].color, stroke: PARTY_META[party].glow };
}

function mixHexColors(first, second, amount = .5) {
  const channels = color => [1, 3, 5].map(index => Number.parseInt(color.slice(index, index + 2), 16));
  const a = channels(first), b = channels(second);
  return `#${a.map((value, index) => Math.round(value + (b[index] - value) * amount).toString(16).padStart(2, "0")).join("")}`;
}

function nonNeonBarDefinition(party, id) {
  const visual = barVisual(party);
  if (state.barStyle === "hell") return `<linearGradient id="${id}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0" stop-color="${visual.light}"/><stop offset=".18" stop-color="${visual.base}"/><stop offset="1" stop-color="${visual.dark}"/></linearGradient>`;
  const softLight = mixHexColors(visual.base, visual.light, .34);
  return `<radialGradient id="${id}" cx="15%" cy="-8%" r="190%" fx="15%" fy="-8%"><stop offset="0" stop-color="${softLight}"/><stop offset=".58" stop-color="${visual.base}"/><stop offset=".82" stop-color="${visual.base}"/><stop offset="1" stop-color="${visual.dark}"/></radialGradient>`;
}

// One glass-like finish for the live chart and standalone file output.
function neonBarDefinitions(party, gradientId, glowId) {
  const visual = barVisual(party);
  const cssVariable = visual.fill.match(/var\((--[\w-]+)\)/)?.[1];
  const base = cssVariable ? getComputedStyle(document.documentElement).getPropertyValue(cssVariable).trim() || visual.stroke : visual.fill;
  const highlight = mixHexColors(base, visual.stroke, .48);
  // Darken within the party hue rather than washing it out with blue-gray.
  const dark = mixHexColors(base, "#000000", .38);
  return `<linearGradient id="${gradientId}" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0" stop-color="${highlight}" stop-opacity="1"/>
    <stop offset=".45" stop-color="${base}" stop-opacity=".88"/>
    <stop offset="1" stop-color="${dark}" stop-opacity=".62"/>
  </linearGradient>
  <linearGradient id="${gradientId}-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
    <stop offset="0" stop-color="${visual.stroke}" stop-opacity=".38"/>
    <stop offset=".12" stop-color="${visual.stroke}" stop-opacity=".12"/>
    <stop offset=".38" stop-color="${visual.stroke}" stop-opacity="0"/>
    <stop offset=".78" stop-color="${visual.stroke}" stop-opacity="0"/>
    <stop offset="1" stop-color="${visual.stroke}" stop-opacity=".18"/>
  </linearGradient>
  <linearGradient id="${gradientId}-rim" x1="0%" y1="0%" x2="0%" y2="100%">
    <stop offset="0" stop-color="${visual.stroke}"/>
    <stop offset=".3" stop-color="${visual.stroke}"/>
    <stop offset=".46" stop-color="${mixHexColors(visual.stroke, "#ffffff", .8)}"/>
    <stop offset=".5" stop-color="#ffffff"/>
    <stop offset=".54" stop-color="${mixHexColors(visual.stroke, "#ffffff", .8)}"/>
    <stop offset=".7" stop-color="${visual.stroke}"/>
    <stop offset="1" stop-color="${visual.stroke}"/>
  </linearGradient>
  <linearGradient id="${gradientId}-core" href="#${gradientId}-rim">
    <stop offset="0" stop-color="${mixHexColors(visual.stroke, "#ffffff", .65)}"/>
    <stop offset=".3" stop-color="${mixHexColors(visual.stroke, "#ffffff", .65)}"/>
    <stop offset=".5" stop-color="#ffffff"/>
    <stop offset=".7" stop-color="${mixHexColors(visual.stroke, "#ffffff", .65)}"/>
    <stop offset="1" stop-color="${mixHexColors(visual.stroke, "#ffffff", .65)}"/>
  </linearGradient>
  <filter id="${glowId}" x="-100%" y="-45%" width="300%" height="210%">
    <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="wide-blur"/>
    <feComponentTransfer in="wide-blur" result="wide"><feFuncA type="linear" slope=".55"/></feComponentTransfer>
    <feGaussianBlur in="SourceGraphic" stdDeviation="1.5" result="close"/>
    <feMerge><feMergeNode in="wide"/><feMergeNode in="close"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;
}

const CODE_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
function permutations(n, k) { let result = 1n; for (let i = 0; i < k; i += 1) result *= BigInt(n - i); return result; }
function orderedChoiceCount(n) { let total = 0n; for (let k = 1; k <= n; k += 1) total += permutations(n, k); return total; }
function rankOrdered(items, universe) {
  let rank = 0n;
  for (let k = 1; k < items.length; k += 1) rank += permutations(universe.length, k);
  const remaining = [...universe];
  items.forEach((item, index) => {
    const choice = remaining.indexOf(item);
    rank += BigInt(choice) * permutations(remaining.length - 1, items.length - index - 1);
    remaining.splice(choice, 1);
  });
  return rank;
}
function unrankOrdered(rank, universe) {
  let length = 1;
  while (length <= universe.length && rank >= permutations(universe.length, length)) rank -= permutations(universe.length, length++);
  if (length > universe.length) throw new Error("Ungültiger Code");
  const remaining = [...universe], result = [];
  for (let index = 0; index < length; index += 1) {
    const block = permutations(remaining.length - 1, length - index - 1);
    const choice = Number(rank / block);
    rank %= block;
    if (choice >= remaining.length) throw new Error("Ungültiger Code");
    result.push(remaining.splice(choice, 1)[0]);
  }
  return result;
}
function base62Encode(value) { let text = ""; do { text = CODE_ALPHABET[Number(value % 62n)] + text; value /= 62n; } while (value); return text.padStart(13, "0"); }
function base62Decode(text) { return [...text].reduce((value, char) => { const digit = CODE_ALPHABET.indexOf(char); if (digit < 0) throw new Error("Ungültiger Code"); return value * 62n + BigInt(digit); }, 0n); }
const CONFIG_DATE_EPOCH = Date.UTC(1996, 0, 1);
const CONFIG_DATE_RADIX = 16384n;
const CONFIG_LAST_DAY = new Date(CONFIG_DATE_EPOCH + (Number(CONFIG_DATE_RADIX) - 2) * 86400000).toISOString().slice(0, 10);
function encodeCalendarConfiguration(force = false) {
  if (!force && state.pollTimeMode === "current" && !state.pollDateLabels.some(Boolean)) return "";
  let payload = BigInt({ current: 0, free: 1, from: 2 }[state.pollTimeMode] ?? 0);
  state.pollDateLabels.forEach(date => {
    const timestamp = date ? Date.parse(`${date}T00:00:00Z`) : NaN;
    const days = Number.isFinite(timestamp) ? Math.max(0, Math.round((timestamp - CONFIG_DATE_EPOCH) / 86400000) + 1) : 0;
    payload = payload * CONFIG_DATE_RADIX + BigInt(Math.min(16383, days));
  });
  let encoded = "";
  do { encoded = CODE_ALPHABET[Number(payload % 62n)] + encoded; payload /= 62n; } while (payload);
  return encoded.padStart(8, "0");
}
function decodeCalendarConfiguration(encoded) {
  let payload = base62Decode(encoded);
  const dates = Array(3).fill(null);
  for (let index = 2; index >= 0; index -= 1) {
    const days = Number(payload % CONFIG_DATE_RADIX);
    payload /= CONFIG_DATE_RADIX;
    if (days > 0) dates[index] = new Date(CONFIG_DATE_EPOCH + (days - 1) * 86400000).toISOString().slice(0, 10);
  }
  const mode = ["current", "free", "from"][Number(payload)];
  if (!mode) throw new Error("Ungültige Kalenderauswahl.");
  return { enabled: mode !== "current", mode, dates };
}
// Keep legacy codes unchanged unless extra fields are needed. A dot cannot
// occur in base62, so the calendar suffix stays unambiguous.
const PROJECT_CODE_PATTERN = /^[0-9A-Za-z]{13,32}(?:\.[0-9A-Za-z_-]{1,512})?$/;
function encodeProjectExtras(selection = savedPollSelection(), format = document.querySelector("#export-format").value || "pdf") {
  const client = selection.sourceMode === "client";
  const source = selection.sourceValue || "";
  const ranks = [0, 1, 2].map(slot => selection.mode === "free" && !selection.dateLabels?.[slot]
    ? (selection.rankOverrides?.[slot] ?? slot) : slot);
  const overrides = ranks.some((rank, slot) => rank !== slot) ? ranks : null;
  if (!client && !source && format === "pdf" && !overrides) return "";
  const bytes = new TextEncoder().encode(JSON.stringify([1, Number(client), source, format, overrides]));
  if (bytes.length > 384) throw new Error("Die Quellenangabe ist für einen Projektcode zu lang.");
  return "." + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeProjectExtras(encoded) {
  if (!encoded) return { sourceMode: "institute", sourceValue: "", rankOverrides: [0, 1, 2] };
  try {
    const bytes = Uint8Array.from(atob(encoded.replace(/-/g, "+").replace(/_/g, "/")), char => char.charCodeAt(0));
    const fields = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    const [version, client, source, format, ranks] = fields;
    if (!Array.isArray(fields) || fields.length !== 5 || version !== 1 || ![0, 1].includes(client)
      || typeof source !== "string" || !SETTINGS_ENUMS.exportFormat.includes(format)
      || !(ranks === null || (Array.isArray(ranks) && ranks.length === 3 && ranks.every(rank => Number.isSafeInteger(rank) && rank >= 0)))) throw new Error();
    return { sourceMode: client ? "client" : "institute", sourceValue: source, exportFormat: format, rankOverrides: ranks || [0, 1, 2] };
  } catch {
    throw new Error("Der Zusatz im Projektcode ist ungültig.");
  }
}

function configurationCode() {
  const partyUniverse = Object.keys(PARTY_META);
  const partyCount = orderedChoiceCount(partyUniverse.length);
  const pollMask = [...state.selectedPollRanks].reduce((mask, rank) => mask | (1 << rank), 0);
  let value = rankOrdered([...state.regions], state.data.regions);
  value = value * partyCount + rankOrdered([...state.parties], partyUniverse);
  value = value * 7n + BigInt(pollMask - 1);
  const orientationBits = state.a4Orientation === "portrait" ? 64n : state.a4Orientation === "landscape" ? 128n : 0n;
  const regionLabelBits = BigInt({ auto: 0, 0: 1, 90: 2, off: 3 }[state.regionLabelMode] || 0) << 16n;
  const partyLabelBits = BigInt({ auto: 0, 0: 1, 90: 2, off: 3 }[state.partyLabelMode] || 0) << 18n;
  const percentLabelBits = BigInt({ without: 0, with: 1, off: 2 }[state.percentLabelMode] || 0) << 20n;
  const sinceElectionBits = BigInt({ color: 0, gray: 1, off: 2 }[state.sinceElectionMode] || 0) << 22n;
  const yAxisBits = BigInt({ dynamic: 0, static: 1, off: 2 }[yAxisMode] || 0) << 24n;
  const barColorBits = BigInt({ party: 0, lightblue: 1, gray: 2 }[state.barColorMode] || 0) << 26n;
  const barNeonBits = (state.barNeon ? 0n : 1n) << 28n;
  const diagramFormatBits = BigInt({ auto: 0, "1x1": 1, "1x2": 2, "1x3": 3, "2x2": 4, "2x3": 5 }[state.a4DiagramFormat] || 0) << 29n;
  const changeModeBits = (state.changeMode === "development" ? 1n : 0n) << 32n;
  const emptyClusterBits = (state.hideEmptyClusters ? 1n : 0n) << 33n;
  const mode = (state.averageMode ? 1n : 0n) + (state.mobileView ? 2n : 0n) + (state.groupBy === "region" ? 4n : 0n) + 8n + (state.fullRegionNames ? 16n : 0n) + (!state.electionDates ? 32n : 0n) + orientationBits + (!state.showSinceElection ? 256n : 0n) + (!state.showBrackets ? 512n : 0n) + (!state.showLabels ? 1024n : 0n) + (!state.barColors ? 2048n : 0n) + (!state.showPercentValues ? 4096n : 0n) + (!state.showLut ? 8192n : 0n) + (!state.showBackground ? 16384n : 0n) + (!state.export3d ? 32768n : 0n) + regionLabelBits + partyLabelBits + percentLabelBits + sinceElectionBits + yAxisBits + barColorBits + barNeonBits + diagramFormatBits + changeModeBits + emptyClusterBits;
  const remainingPartyBits = (state.stackUnselected ? 1n : 0n) << 34n;
  const brightStyleBits = (state.barStyle === "hell" ? 1n : 0n) << 35n;
  const noPartiesBits = (state.parties.size ? 0n : 1n) << 36n;
  const otherPartyBits = Object.keys(OTHER_PARTIES).reduce((bits, party, index) => bits | (state.otherParties.has(party) ? 1n << BigInt(37 + index) : 0n), 0n);
  const encodeTone = amount => {
    const steps = Math.max(-10, Math.min(10, Math.round((Number(amount) || 0) / 5)));
    return BigInt(steps < 0 ? 32 + steps : steps);
  };
  const toneBits = (encodeTone(state.uiBrightness) << 41n) + (encodeTone(state.uiSaturation) << 46n);
  const themeBits = BigInt(Math.max(0, chartThemeOptions.findIndex(([name]) => name === state.chartTheme))) << 51n;
  const outputWidthBits = (state.outputBarWidth === "adapted" ? 1n : 0n) << 53n;
  value += (mode + remainingPartyBits + brightStyleBits + noPartiesBits + otherPartyBits + toneBits + themeBits + outputWidthBits) * orderedChoiceCount(state.data.regions.length) * partyCount * 7n;
  // The eight-character calendar suffix also disambiguates longer color-adjustment codes.
  return base62Encode(value) + encodeCalendarConfiguration(toneBits !== 0n || themeBits !== 0n || outputWidthBits !== 0n) + encodeProjectExtras();
}

function updateConfigurationCode() {
  const code = configurationCode();
  els.outputCode.textContent = code;
  const projectOutput = document.querySelector("#project-output-code");
  if (projectOutput) projectOutput.textContent = code;
  if (savedProjectConfiguration && code !== savedProjectConfiguration && els.exportMessage.textContent === "Projekt zentral gespeichert.") {
    els.exportMessage.textContent = "";
    savedProjectConfiguration = null;
  }
  return code;
}

function configurationShareUrl() {
  const url = window.location.protocol === "http:" || window.location.protocol === "https:"
    ? new URL(window.location.origin + window.location.pathname)
    : new URL("https://charavision.github.io/SonntagsfrageView/");
  url.searchParams.set("config", configurationCode());
  return url.toString();
}

function previewOnlyShareUrl() {
  const url = new URL(configurationShareUrl());
  url.searchParams.set("preview", "1");
  return url.toString();
}

function makeChoice(container, group, value, checked, color, code, nextElection, displayLabel) {
  const wrap = document.createElement("div");
  wrap.className = `choice ${group.includes("party") ? "party-choice" : ""} ${group === "region" ? "region-choice" : ""}`;
  if (color) wrap.style.setProperty("--party-color", color);
  const id = `${group}-${value.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const label = code ? `<span class="region-name"><span class="region-title">${value}</span><strong class="region-code">${code}</strong></span><small class="next-election"><span aria-hidden="true">📅</span> ${nextElection || "noch offen"}</small>` : (displayLabel || value);
  const orderBadge = group === "region" || group === "party" ? '<span class="selection-order-badge" aria-hidden="true" hidden></span>' : "";
  wrap.innerHTML = `<input id="${id}" type="checkbox" name="${group}" value="${value}" ${checked ? "checked" : ""}><label for="${id}">${label}</label>${orderBadge}`;
  container.append(wrap);
  return wrap.querySelector("input");
}

function updateSelectionOrderBadges() {
  [[els.regions, state.regions], [els.parties, state.parties]].forEach(([container, selected]) => {
    const positions = new Map([...selected].map((value, index) => [value, index + 1]));
    container.querySelectorAll(":scope > .choice").forEach(choice => {
      const input = choice.querySelector(":scope > input");
      const badge = choice.querySelector(":scope > .selection-order-badge");
      if (!input || !badge) return;
      const position = positions.get(input.value);
      badge.hidden = !position;
      badge.textContent = position ? String(position) : "";
    });
  });
}

function buildControls() {
  state.data.regions.forEach(region => {
    const input = makeChoice(els.regions, "region", region, state.regions.has(region), null, REGION_CODES[region], state.data.nextElections?.[region]);
    input.addEventListener("change", () => {
      if (input.checked) state.regions.add(region); else state.regions.delete(region);
      if (!state.regions.size) {
        state.regions.add(region);
        input.checked = true;
      }
      updatePollOptions();
      render();
    });
  });
  Object.entries(PARTY_META).forEach(([party, meta]) => {
    const input = makeChoice(els.parties, "party", party, true, meta.color, null, null, meta.label);
    input.addEventListener("change", () => {
      input.checked ? state.parties.add(party) : state.parties.delete(party);
      if (party === "Sonstige") document.querySelector("#other-party-popover")?.removeAttribute("hidden");
      render();
    });
    if (party === "Sonstige") {
      const choice = input.closest(".choice");
      choice.classList.add("other-party-trigger");
      const panel = document.createElement("div");
      panel.id = "other-party-popover";
      panel.className = "other-party-popover";
      panel.hidden = true;
      Object.entries(OTHER_PARTIES).forEach(([extraParty, extraMeta]) => {
        const extraInput = makeChoice(panel, "other-party", extraParty, state.otherParties.has(extraParty), extraMeta.color, null, null, extraMeta.label);
        extraInput.addEventListener("change", () => {
          extraInput.checked ? state.otherParties.add(extraParty) : state.otherParties.delete(extraParty);
          render();
        });
      });
      const remainingInput = makeChoice(panel, "other-party", "unselected", Boolean(state.stackUnselected), meta.color, null, null, "Nicht ausgewählte");
      remainingInput.dataset.stackUnselected = "";
      remainingInput.addEventListener("change", () => {
        state.stackUnselected = remainingInput.checked;
        if (state.stackUnselected) {
          state.parties.add("Sonstige");
          input.checked = true;
        }
        render();
      });
      document.body.append(panel);
      choice.querySelector("label").setAttribute("aria-haspopup", "true");
      choice.querySelector("label").setAttribute("aria-controls", panel.id);
    }
  });
  const otherPartyPanel = document.querySelector("#other-party-popover");
  const positionOtherPartyPanel = () => {
    if (otherPartyPanel.hidden) return;
    const trigger = document.querySelector(".other-party-trigger");
    const bounds = trigger.getBoundingClientRect();
    const panelWidth = otherPartyPanel.offsetWidth;
    const panelHeight = otherPartyPanel.offsetHeight;
    otherPartyPanel.style.left = `${Math.max(10, Math.min(bounds.right - panelWidth, window.innerWidth - panelWidth - 10))}px`;
    otherPartyPanel.style.top = `${Math.max(10, Math.min(bounds.bottom + 7, window.innerHeight - panelHeight - 10))}px`;
  };
  document.querySelector(".other-party-trigger input").addEventListener("change", () => requestAnimationFrame(positionOtherPartyPanel));
  window.addEventListener("resize", positionOtherPartyPanel);
  document.querySelector("main > .controls")?.addEventListener("scroll", positionOtherPartyPanel, { passive: true });
  document.addEventListener("click", event => {
    if (!event.target.closest(".other-party-trigger") && !otherPartyPanel.contains(event.target)) otherPartyPanel.hidden = true;
  });
  document.querySelector("#party-toggle").addEventListener("click", event => {
    const select = state.parties.size !== Object.keys(PARTY_META).length;
    state.parties = new Set(select ? Object.keys(PARTY_META) : []);
    els.parties.querySelectorAll('input[name="party"]').forEach(input => input.checked = select);
    render();
  });
  document.querySelector("#region-toggle").addEventListener("click", event => {
    const inputs = [...els.regions.querySelectorAll("input")];
    const selectAll = state.regions.size !== state.data.regions.length;
    state.regions = new Set(selectAll ? state.data.regions : ["Bundestag"]);
    inputs.forEach(input => input.checked = state.regions.has(input.value));
    updatePollOptions();
    render();
  });
  document.querySelectorAll("[data-poll-source-mode]").forEach(button => {
    button.addEventListener("click", () => {
      state.pollSourceMode = button.dataset.pollSourceMode === "client" ? "client" : "institute";
      state.pollSourceValue = "";
      document.querySelectorAll("[data-poll-source-mode]").forEach(item => {
        const active = item.dataset.pollSourceMode === state.pollSourceMode;
        item.classList.toggle("active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      updatePollSourceSelect();
      updatePollOptions();
      render();
    });
  });
  document.querySelector("#poll-source-select")?.addEventListener("change", event => {
    state.pollSourceValue = event.currentTarget.value;
    updatePollOptions();
    render();
  });
  updatePollSourceSelect();
}

function setPollTimeMode(mode) {
  state.pollTimeMode = ["current", "from", "free"].includes(mode) ? mode : "current";
  state.pollDateMode = state.pollTimeMode !== "current";
  const picker = document.querySelector(".poll-picker");
  picker?.classList.toggle("date-mode", state.pollDateMode);
  picker?.setAttribute("data-poll-time-mode", state.pollTimeMode);
  document.querySelectorAll("button[data-poll-time-mode]").forEach(button => {
    if (button.tagName !== "BUTTON") return;
    const active = button.dataset.pollTimeMode === state.pollTimeMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function pollSourceIdentity(value, mode = state.pollSourceMode) {
  const original = String(value || "").trim();
  const normalized = original
    .replace(/[\s*]+$/g, "")
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("de-DE");
  if (mode === "institute") {
    const aliases = [
      [/^allensbach(?: \(institut für demoskopie\))?$/, "allensbach", "Allensbach"],
      [/^aproxima$/, "aproxima", "aproxima"],
      [/^(?:forsch'?gr\. wahlen|forschungsgruppe wahlen)$/, "forschungsgruppe wahlen", "Forschungsgruppe Wahlen"],
      [/^gess(?: phone & field)?$/, "gess", "GESS"],
      [/^gms(?: \(gesellschaft für markt- und sozialforschung\))?$/, "gms", "GMS"],
      [/^(?:ifm|ifm leipzig)$/, "ifm leipzig", "IfM Leipzig"],
      [/^info gmbh$/, "info gmbh", "INFO GmbH"],
      [/^infratest(?: (?:politik- ?forschung|politikforschung|sozialforschung))?$/, "infratest", "Infratest"],
      [/^polis$/, "polis", "Polis"]
    ];
    const match = aliases.find(([pattern]) => pattern.test(normalized));
    if (match) return { key: match[1], label: match[2] };
  }
  const labels = new Map([
    ["bild", "BILD"], ["der spiegel", "DER SPIEGEL"], ["focus", "FOCUS"],
    ["stern", "stern"], ["rtl, n-tv", "RTL, n-tv"], ["rtl/ntv", "RTL/n-tv"]
  ]);
  return { key: normalized, label: labels.get(normalized) || original.replace(/\s*\*+\s*$/g, "") };
}

// Poll arrays are replaced on a data refresh. Keep only the current filter
// for each array, including the mapping to the original row numbers.
const pollFilterCache = new WeakMap();
function selectablePollEntries(region) {
  const polls = state.data?.polls?.[region];
  if (!polls) return [];
  const key = state.pollSourceMode === "client" ? "client" : "institute";
  const source = state.pollSourceValue;
  const cached = pollFilterCache.get(polls);
  if (cached?.key === key && cached.source === source) return cached.entries;
  const entries = [];
  polls.forEach((poll, sourceRank) => {
    if (!source || pollSourceIdentity(poll[key]).key === source) entries.push({ poll, sourceRank });
  });
  pollFilterCache.set(polls, { key, source, entries });
  return entries;
}

function pollSourceValues() {
  const key = state.pollSourceMode === "client" ? "client" : "institute";
  const grouped = new Map();
  Object.values(state.data?.polls || {}).flat().forEach(poll => {
    const source = pollSourceIdentity(poll[key]);
    if (source.key && !grouped.has(source.key)) grouped.set(source.key, source.label);
  });
  return [...grouped].map(([value, label]) => ({ value, label }))
    .sort((left, right) => left.label.localeCompare(right.label, "de", { sensitivity: "base" }));
}

function updatePollSourceSelect() {
  const select = document.querySelector("#poll-source-select");
  const values = pollSourceValues();
  if (state.pollSourceValue && !values.some(item => item.value === state.pollSourceValue)) {
    const migrated = pollSourceIdentity(state.pollSourceValue).key;
    if (values.some(item => item.value === migrated)) state.pollSourceValue = migrated;
    else values.push({ value: state.pollSourceValue, label: state.pollSourceValue + " (nicht verfügbar)" });
  }
  select.replaceChildren(new Option("Alle", ""), ...values.map(item => new Option(item.label, item.value)));
  select.value = state.pollSourceValue;
  const noun = state.pollSourceMode === "client" ? "Auftraggeber" : "Institute";
  select.setAttribute("aria-label", select.selectedOptions[0]?.textContent || `Alle ${noun}`);
}

function pollRankForSlot(entries, slot) {
  if (state.pollTimeMode === "current") return slot;
  const from = state.pollTimeMode === "from";
  const date = state.pollDateLabels[from ? 0 : slot];
  if (!date) return from ? slot : (state.pollRankOverrides[slot] ?? slot);
  const base = entries.findIndex(({ poll }) => poll.date <= date);
  return base < 0 ? -1 : base + (from ? slot : 0);
}

function updatePollOptions() {
  if (!state.selectedPollRanks.size) state.selectedPollRanks = new Set([0]);
  els.polls.replaceChildren();
  const singleRegion = state.regions.size === 1 ? [...state.regions][0] : null;
  const note = document.querySelector("#poll-data-note");
  note.textContent = dataNotes(state.regions).join(" · ");
  note.hidden = !note.textContent;
  const today = todayInBerlin();
  const regions = [...state.regions].map(selectablePollEntries);
  [0, 1, 2].forEach(index => {
    const matches = regions.map(entries => entries[pollRankForSlot(entries, index)]?.poll).filter(Boolean);
    const poll = matches.sort((a, b) => b.date.localeCompare(a.date))[0];
    const wrap = document.createElement("div");
    wrap.className = "poll-option-row";
    wrap.style.setProperty("--poll-opacity", [1, .62, .34][index]);
    const id = `poll-${index}`;
    const date = state.pollTimeMode === "from" ? state.pollDateLabels[0] : state.pollTimeMode === "free" ? state.pollDateLabels[index] : null;
    const detail = !poll ? (date ? "Keine Umfrage bis zu diesem Datum" : "Keine passende Umfrage")
      : singleRegion ? [poll.institute, formatDate(poll.date)].join(" · ") : matches.length + " von " + regions.length + " Parlamenten";
    const expandedDetail = singleRegion && poll ? [poll.client, poll.institute, formatDate(poll.date)].filter(Boolean).join(" · ") : detail;
    const heading = state.pollTimeMode === "free" && date ? "Stichtag " + formatDate(date)
      : state.pollTimeMode === "from" && date ? (index === 0 ? "Bis " + formatDate(date) : (index + 1) + ". jüngste bis Stichtag")
      : index === 0 ? "Neueste" : (index + 1) + ". jüngste";
    const calendarValue = date || poll?.date || "";
    const calendarEnabled = state.pollTimeMode === "free" || (state.pollTimeMode === "from" && index === 0);
    wrap.innerHTML = `<div class="poll-calendar-wrap"><button class="poll-calendar-button" type="button" aria-label="Datum für ${index === 0 ? "neueste" : `${index + 1}. jüngste`} Umfrage wählen" ${calendarEnabled ? "" : "disabled"}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v3M17 3v3M4.5 9h15M6 5h12a2 2 0 0 1 2 2v12H4V7a2 2 0 0 1 2-2Z"/></svg></button><div class="poll-calendar-popover" hidden><input class="poll-date-input" type="date" min="1996-01-01" max="${today}" value="${calendarValue}"></div></div><div class="choice poll-choice"><input id="${id}" type="checkbox" value="${index}" ${state.selectedPollRanks.has(index) ? "checked" : ""}><label for="${id}"><span><strong>${heading}</strong><small class="poll-basic-detail"></small><small class="poll-tab-detail"></small></span></label></div>`;
    wrap.querySelector(".poll-basic-detail").textContent = detail;
    wrap.querySelector(".poll-tab-detail").textContent = expandedDetail;
    const input = wrap.querySelector(".poll-choice > input");
    input.addEventListener("change", () => {
      if (input.checked) state.selectedPollRanks.add(index); else state.selectedPollRanks.delete(index);
      if (!state.selectedPollRanks.size) {
        state.selectedPollRanks.add(index);
        input.checked = true;
      }
      render();
    });
    const calendarButton = wrap.querySelector(".poll-calendar-button");
    const popover = wrap.querySelector(".poll-calendar-popover");
    calendarButton.addEventListener("click", event => {
      event.stopPropagation();
      document.querySelectorAll(".poll-calendar-popover").forEach(panel => { if (panel !== popover) panel.hidden = true; });
      popover.hidden = !popover.hidden;
      calendarButton.setAttribute("aria-expanded", String(!popover.hidden));
    });
    popover.addEventListener("click", event => event.stopPropagation());
    const dateInput = wrap.querySelector(".poll-date-input");
    dateInput.addEventListener("change", event => {
      const chosen = event.currentTarget.value;
      if (chosen && !event.currentTarget.validity.valid) {
        event.currentTarget.reportValidity();
        return;
      }
      if (state.pollTimeMode === "from") {
        state.pollRankOverrides = [0, 1, 2];
        state.pollDateLabels = [chosen || null, null, null];
      } else {
        state.pollRankOverrides[index] = index;
        state.pollDateLabels[index] = chosen || null;
      }
      updatePollOptions();
      render();
      if (state.pollTimeMode === "free" && index === 0) {
        const firstPopover = els.polls.querySelector(".poll-calendar-popover");
        const firstButton = els.polls.querySelector(".poll-calendar-button");
        if (firstPopover) firstPopover.hidden = false;
        firstButton?.setAttribute("aria-expanded", "true");
      }
    });
    els.polls.append(wrap);
  });
}

function selectedPollEntries(region) {
  const entries = selectablePollEntries(region);
  const counted = new Set();
  const result = [];
  for (const slot of [...state.selectedPollRanks].sort()) {
    const entry = entries[pollRankForSlot(entries, slot)];
    if (!entry || (state.averageMode && counted.has(entry.sourceRank))) continue;
    counted.add(entry.sourceRank);
    result.push({ slot, rank: entry.sourceRank });
  }
  return result;
}

function savedPollSelection() {
  return {
    mode: state.pollTimeMode,
    dateMode: state.pollDateMode,
    rankOverrides: state.pollRankOverrides.slice(0, 3),
    dateLabels: state.pollDateLabels.slice(0, 3),
    sourceMode: state.pollSourceMode,
    sourceValue: state.pollSourceValue
  };
}

function restoreSavedPollSelection(selection) {
  if (!selection || typeof selection !== "object") return;
  setPollTimeMode(selection.mode || (selection.dateMode ? "free" : "current"));
  state.pollRankOverrides = [0, 1, 2].map((fallback, index) => {
    const rank = Number(selection.rankOverrides?.[index] ?? fallback);
    return Number.isSafeInteger(rank) && rank >= 0 ? rank : fallback;
  });
  state.pollDateLabels = [0, 1, 2].map(index => selection.dateLabels?.[index] || null);
  state.pollSourceMode = selection.sourceMode === "client" ? "client" : "institute";
  state.pollSourceValue = typeof selection.sourceValue === "string" ? selection.sourceValue : "";
  document.querySelectorAll("[data-poll-source-mode]").forEach(button => {
    const active = button.dataset.pollSourceMode === state.pollSourceMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  updatePollSourceSelect();
  updatePollOptions();
}

function pollSelectionLabel(slot, rank, plural = false) {
  if (state.pollTimeMode === "free") {
    const date = state.pollDateLabels[slot];
    if (date) return "Stichtag " + formatDate(date);
    slot = state.pollRankOverrides[slot] ?? slot;
  }
  const position = slot === 0 ? "Neueste" : (slot + 1) + ". jüngste";
  const label = position + (plural ? " Umfragen" : "");
  return state.pollTimeMode === "from" && state.pollDateLabels[0]
    ? label + " bis " + formatDate(state.pollDateLabels[0]) : label;
}

function pollValueKeys() {
  return [...new Set([...(state.data?.parties || []), ...state.otherParties])];
}

function selectedOtherPartyValues(poll) {
  return [...state.otherParties]
    .map(party => ({ party, value: Number(poll?.values?.[party] || 0) }))
    .filter(entry => entry.value > 0)
    .sort((a, b) => b.value - a.value || a.party.localeCompare(b.party, "de"));
}

document.addEventListener("click", () => {
  document.querySelectorAll(".poll-calendar-popover").forEach(panel => { panel.hidden = true; });
});

document.querySelectorAll("button[data-poll-time-mode]").forEach(button => button.addEventListener("click", event => {
  setPollTimeMode(event.currentTarget.dataset.pollTimeMode);
  if (state.data) {
    updatePollOptions();
    render();
  }
}));

function svgEl(name, attrs = {}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
  return el;
}

function updatePerspective() {
  const scene = state.perspective;
  if (!scene) return;
  const center = els.scroll.scrollLeft + els.scroll.clientWidth / 2;
  const visibleLeft = els.scroll.scrollLeft + 1;
  const visibleRight = els.scroll.scrollLeft + els.scroll.clientWidth - 12;
  scene.floorLines.forEach(({ line, axisX, ratio }) => {
    if (scene.staticFloor) axisX = visibleLeft + ratio * (visibleRight - visibleLeft);
    line.setAttribute("x1", center + (axisX - center) * scene.backScale);
    line.setAttribute("x2", center + (axisX - center) * scene.frontScale);
  });
  scene.floorRows.forEach(({ line, scale }) => {
    const left = scene.staticFloor ? visibleLeft : scene.floorLeft;
    const right = scene.staticFloor ? visibleRight : scene.floorRight;
    line.setAttribute("x1", center + (left - center) * scale);
    line.setAttribute("x2", center + (right - center) * scale);
  });
  scene.bars.forEach(({ top, side, shadow, x, y, width, baseline, maxDepth, value }) => {
    const barCenter = x + width / 2;
    const distance = Math.min(1, Math.abs(center - barCenter) / Math.max(1, els.scroll.clientWidth / 2));
    const dx = Math.sign(center - barCenter || 1) * maxDepth * (.35 + distance * .65);
    const dy = Math.min(6, Math.max(2.5, width * .11));
    const topDepthY = !scene.desktopVanishingPoint
      ? -dy
      : value <= 10
        ? -dy
        : value < 18
          ? 0
          : value < 25
            ? dy
            : dy * 1.45;
    const baselineDepthY = scene.desktopVanishingPoint ? Math.sign(scene.vanishY - baseline) * dy : -dy;
    if (shadow) {
      shadow.setAttribute("cx", x + width / 2 + dx * 1.25);
      shadow.setAttribute("cy", baseline + Math.max(2, Math.abs(baselineDepthY) * .8));
    }
    top.setAttribute("points", `${x},${y} ${x + dx},${y + topDepthY} ${x + width + dx},${y + topDepthY} ${x + width},${y}`);
    const edgeX = dx >= 0 ? x + width : x;
    side.setAttribute("points", `${edgeX},${y} ${edgeX + dx},${y + topDepthY} ${edgeX + dx},${baseline + baselineDepthY} ${edgeX},${baseline}`);
  });
}

function exportDepthY(value, depth) {
  if (value <= 10) return -depth;
  if (value < 18) return 0;
  if (value < 25) return depth;
  return depth * 1.45;
}

function prepareChartExport3d(chart) {
  const tops = [...chart.querySelectorAll(".bar-top")];
  const sides = [...chart.querySelectorAll(".bar-side")];
  if (!state.export3d) {
    [...tops, ...sides].forEach(face => face.remove());
    return chart;
  }
  tops.forEach((top, index) => {
    const side = sides[index];
    if (!side) return;
    const x = Number(top.dataset.barX), y = Number(top.dataset.barY), width = Number(top.dataset.barWidth);
    const baseline = Number(top.dataset.baseline), value = Number(top.dataset.value), clusterCenter = Number(top.dataset.clusterCenter);
    const depthX = Math.min(8, Math.max(4, width * .16));
    const dx = Math.max(-depthX, Math.min(depthX, (clusterCenter - (x + width / 2)) * .12));
    const depth = Math.min(6, Math.max(2.5, width * .11));
    const topDepthY = exportDepthY(value, depth);
    const baselineDepthY = -depth;
    top.setAttribute("points", `${x},${y} ${x + dx},${y + topDepthY} ${x + width + dx},${y + topDepthY} ${x + width},${y}`);
    const edgeX = dx >= 0 ? x + width : x;
    side.setAttribute("points", `${edgeX},${y} ${edgeX + dx},${y + topDepthY} ${edgeX + dx},${baseline + baselineDepthY} ${edgeX},${baseline}`);
  });
  return chart;
}

function formatPercent(value, signed = false, omitZeroDecimal = false) {
  const numeric = Math.abs(Number(value));
  const absolute = (omitZeroDecimal && Number.isInteger(numeric) ? numeric.toFixed(0) : numeric.toFixed(1)).replace(".", ",");
  if (!signed) return `${absolute} %`;
  if (Math.abs(value) < .05) return "±0,0";
  return `${value > 0 ? "+" : "−"}${absolute}`;
}

function unselectedPartyValue(values = {}) {
  if (!state.stackUnselected) return 0;
  return Object.keys(PARTY_META).filter(party => party !== "Sonstige" && !state.parties.has(party))
    .reduce((sum, party) => sum + Math.max(0, Number(values[party]) || 0), 0);
}

function displayedPartyValue(party, values = {}) {
  return (Number(values[party]) || 0) + (party === "Sonstige" ? unselectedPartyValue(values) : 0);
}

function stackedSegmentPath(x, y, width, height, radius, upper) {
  const r = Math.min(radius, width / 2, height / 2);
  // Open at the joint: no horizontal outline between the two sections.
  return upper
    ? `M ${x} ${y + height} V ${y + r} Q ${x} ${y} ${x + r} ${y} H ${x + width - r} Q ${x + width} ${y} ${x + width} ${y + r} V ${y + height}`
    : `M ${x} ${y} V ${y + height - r} Q ${x} ${y + height} ${x + r} ${y + height} H ${x + width - r} Q ${x + width} ${y + height} ${x + width} ${y + height - r} V ${y}`;
}

function appendUnselectedSegment(parent, options, animate = false) {
  const { x, baseY, width, height, fill, rim, core, sheen, glow, fillOpacity, strokeOpacity, edgeWidth, glowWidth, radius = 3 } = options;
  if (!(height > 0)) return;
  const group = svgEl("g", { class: "bar-stack", opacity: .8 });
  // Extend behind the rounded cap of Sonstige to avoid a transparent notch.
  const overlap = options.overlap ?? 0;
  const bounds = { d: stackedSegmentPath(x, baseY - height, width, height + overlap, radius, true) };
  if (state.barNeon) group.append(svgEl("path", { ...bounds, fill: "none", stroke: rim, "stroke-opacity": strokeOpacity, "stroke-width": glowWidth, filter: `url(#${glow})` }));
  group.append(svgEl("path", { ...bounds, fill, "fill-opacity": fillOpacity, stroke: core, "stroke-opacity": strokeOpacity, "stroke-width": edgeWidth }));
  if (state.barNeon) group.append(svgEl("path", { ...bounds, fill: sheen, "fill-opacity": strokeOpacity, "pointer-events": "none" }));
  const tooltip = svgEl("title"); tooltip.textContent = "Nicht ausgewählte Parteien"; group.append(tooltip);
  if (options.before) parent.insertBefore(group, options.before);
  else parent.append(group);
  growBar(group, x + width / 2, baseY, .8, animate, options.delay ?? 80);
  return group;
}

function changeValueFor(item, party) {
  const value = displayedPartyValue(party, item.poll.values);
  if (state.changeMode === "development") {
    const entries = selectablePollEntries(item.region);
    const polls = item.poll.sourcePolls || [item.poll];
    let previous = 0;
    for (const poll of polls) {
      const index = entries.findIndex(entry => entry.poll === poll);
      const predecessor = index >= 0 ? entries[index + 1]?.poll : null;
      if (!predecessor) return { available: false, value: 0 };
      previous += displayedPartyValue(party, predecessor.values);
    }
    return { available: true, value: value - previous / polls.length };
  }
  if (state.pollTimeMode !== "current") return { available: false, value: 0 };
  const election = state.data.elections?.[item.region];
  return election?.date ? { available: true, value: value - displayedPartyValue(party, election.values) } : { available: false, value: 0 };
}

function changeLegend() {
  return state.changeMode === "development" ? "Entwicklung*" : "Seit Wahl*";
}

const labelModeOptions = {
  rotation: [["0", "0°"], ["90", "90°"], ["auto", "Auto"], ["off", "Aus"]],
  percent: [["with", "Mit %"], ["without", "Ohne %"], ["off", "Aus"]],
  change: [["election", "Seit Wahl"], ["development", "Entwicklung"], ["off", "Aus"]],
  since: [["color", "Farbig"], ["gray", "Grau"]]
};
const a4OrientationOptions = [["auto", "Auto"], ["portrait", "Hochkant"], ["landscape", "Horizontal"]];
const a4DiagramFormatOptions = [["auto", "Auto"], ["1x1", "1×1"], ["1x2", "1×2"], ["1x3", "1×3"], ["2x2", "2×2"], ["2x3", "2×3"]];
let yAxisMode = "dynamic";
function updateYAxisPosition() {
  const layer = els.chart.querySelector(".y-axis-layer");
  const overlay = document.querySelector("#static-y-axis");
  if (!layer || !overlay) return;
  const staticMode = yAxisMode === "static";
  layer.style.visibility = staticMode ? "hidden" : "visible";
  overlay.hidden = !staticMode;
  if (!staticMode) {
    overlay.replaceChildren();
    return;
  }
  const chartHeight = Number(layer.dataset.chartHeight);
  const visibleWidth = Math.max(1, els.scroll.clientWidth);
  overlay.style.width = `${visibleWidth}px`;
  overlay.style.height = `${chartHeight}px`;
  const frameRect = overlay.parentElement.getBoundingClientRect();
  const scrollRect = els.scroll.getBoundingClientRect();
  overlay.style.left = `${scrollRect.left - frameRect.left}px`;
  overlay.style.top = `${scrollRect.top - frameRect.top}px`;
  overlay.style.transform = `translateY(${-els.scroll.scrollTop}px)`;
  const axisX = Number(layer.dataset.axisX);
  const axisTop = Number(layer.dataset.axisTop);
  const axisBottom = Number(layer.dataset.axisBottom);
  const innerHeight = Number(layer.dataset.innerHeight);
  const yMax = Number(layer.dataset.yMax);
  const compact = layer.dataset.compact === "true";
  overlay.classList.toggle("is-compact", compact);
  overlay.style.setProperty("--axis-x", `${axisX}px`);
  overlay.style.setProperty("--axis-label-x", `${compact ? axisX + 7 : axisX - 10}px`);
  overlay.style.setProperty("--axis-top", `${axisTop}px`);
  overlay.style.setProperty("--axis-bottom", `${Math.max(0, chartHeight - axisBottom)}px`);
  overlay.style.setProperty("--axis-font-size", compact ? "10px" : "12px");
  const line = document.createElement("span");
  line.className = "static-y-axis-line";
  const labels = [];
  for (let tick = 0; tick <= yMax; tick += 10) {
    const label = document.createElement("span");
    label.className = "static-y-axis-label";
    label.style.top = `${axisTop + innerHeight - (tick / yMax) * innerHeight}px`;
    label.textContent = `${tick} %`;
    labels.push(label);
  }
  const legends = [...layer.querySelectorAll(".chart-legend")].map(source => {
    const legend = document.createElement("span");
    legend.className = "static-y-axis-legend";
    legend.style.left = `${Number(source.getAttribute("x"))}px`;
    legend.style.top = `${Number(source.getAttribute("y"))}px`;
    legend.style.transform = compact ? "translate(-50%, -50%)" : "translate(-100%, -50%)";
    legend.textContent = source.textContent;
    return legend;
  });
  overlay.replaceChildren(line, ...labels, ...legends);
}
function setCycleButton(button, value, options) {
  const option = options.find(([key]) => key === value) || options[0];
  button.dataset.value = option[0];
  const valueNode = button.querySelector(".label-option-value");
  if (valueNode) valueNode.textContent = option[1];
  else button.textContent = option[1];
}

function setLabelsEnabled(enabled) {
  state.showLabels = Boolean(enabled);
  if (els?.showLabels) els.showLabels.checked = state.showLabels;
  state.showSinceElection = state.showLabels && state.changeMode !== "off";
  if (els?.showSinceElection) els.showSinceElection.checked = state.showSinceElection;
}
function advanceCycleButton(button, options) {
  const index = options.findIndex(([key]) => key === button.dataset.value);
  const option = options[(index + 1 + options.length) % options.length];
  setCycleButton(button, option[0], options);
  return option[0];
}

function updateA4Controls() {
  const orientationButton = document.querySelector("#a4-orientation-cycle");
  const formatButton = document.querySelector("#a4-diagram-format-cycle");
  const previewOrientation = document.querySelector("#preview-a4-orientation");
  const previewFormat = document.querySelector("#preview-a4-format");
  const previewWidth = document.querySelector("#preview-bar-width");
  setCycleButton(orientationButton, state.a4Orientation, a4OrientationOptions);
  setCycleButton(formatButton, state.a4DiagramFormat, a4DiagramFormatOptions);
  if (previewOrientation) {
    const value = a4OrientationOptions.find(([key]) => key === state.a4Orientation)?.[1] || "Auto";
    previewOrientation.dataset.value = state.a4Orientation;
    previewOrientation.querySelector(".preview-control-value").textContent = value;
    previewOrientation.setAttribute("aria-label", `A4-Ausrichtung: ${value}`);
  }
  if (previewFormat) {
    const value = a4DiagramFormatOptions.find(([key]) => key === state.a4DiagramFormat)?.[1] || "Auto";
    previewFormat.dataset.value = state.a4DiagramFormat;
    previewFormat.querySelector(".preview-control-value").textContent = value;
    previewFormat.setAttribute("aria-label", `A4-Diagrammformat: ${value}`);
  }
  setCycleButton(document.querySelector("#output-bar-width-cycle"), state.outputBarWidth, outputBarWidthOptions);
  if (previewWidth) {
    const value = state.outputBarWidth === "adapted" ? "Angepasst" : "Standard";
    previewWidth.dataset.value = state.outputBarWidth;
    previewWidth.querySelector(".preview-control-value").textContent = value;
    previewWidth.setAttribute("aria-label", `Balkenbreite: ${value}`);
  }
  const previewFileFormat = document.querySelector("#preview-export-format");
  if (previewFileFormat) previewFileFormat.value = document.querySelector("#export-format").value;
}

function cycleOutputBarWidth() {
  state.outputBarWidth = state.outputBarWidth === "standard" ? "adapted" : "standard";
  updateA4Controls();
  render(false);
}

function cycleA4Orientation() {
  const current = a4OrientationOptions.findIndex(([value]) => value === state.a4Orientation);
  state.a4Orientation = a4OrientationOptions[(current + 1) % a4OrientationOptions.length][0];
  if (state.a4Orientation === "landscape" && state.a4DiagramFormat === "1x3") state.a4DiagramFormat = "1x2";
  updateA4Controls();
  render(false);
}

function cycleA4DiagramFormat() {
  const available = state.a4Orientation === "landscape" ? a4DiagramFormatOptions.filter(([value]) => value !== "1x3") : a4DiagramFormatOptions;
  const current = available.findIndex(([value]) => value === state.a4DiagramFormat);
  state.a4DiagramFormat = available[(current + 1 + available.length) % available.length][0];
  updateA4Controls();
  render(false);
}

function syncEmptyClusterControls() {
  ["#hide-empty-clusters", "#preview-hide-empty-clusters"].forEach(selector => {
    const input = document.querySelector(selector);
    if (input) input.checked = state.hideEmptyClusters;
  });
}

function setHideEmptyClusters(hidden) {
  state.hideEmptyClusters = Boolean(hidden);
  syncEmptyClusterControls();
  render(false);
}

function partyDisplayLabel(party, region, poll = null) {
  if (party === "Sonstige" && state.stackUnselected) return "Sonstige / Übrige";
  if (party === "LINKE") {
    const pollDate = typeof poll === "string" ? poll : poll?.date;
    return pollDate && pollDate < "2007-06-16" ? "PDS (LINKE)" : "LINKE";
  }
  if (party !== "CDU/CSU") return party;
  if (region === "Bundestag") return "CDU/CSU";
  return region === "Bayern" ? "CSU" : "CDU";
}

function partyDisplayLabelForPolls(party, polls) {
  if (party === "Sonstige" && state.stackUnselected) return "Sonstige / Übrige";
  return party === "LINKE" && polls.length && polls.every(poll => poll?.date && poll.date < "2007-06-16")
    ? "PDS (LINKE)"
    : party;
}

function animateX(element, from, to, enabled) {
  if (!enabled || from == null || Math.abs(from - to) < .5 || !element.animate) return;
  element.animate(
    [{ transform: `translateX(${from - to}px)` }, { transform: "translateX(0)" }],
    { duration: 780, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "both" }
  );
}

function fadeIn(element, enabled, delay = 180) {
  if (!enabled || !element.animate) return;
  element.animate(
    [{ opacity: 0, transform: "translateY(7px)" }, { opacity: 1, transform: "translateY(0)" }],
    { duration: 460, delay, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "both" }
  );
}

function growBar(element, center, baseline, opacity, enabled, delay) {
  if (!enabled || !element.animate) return;
  element.style.transformBox = "view-box";
  element.style.transformOrigin = `${center}px ${baseline}px`;
  element.animate(
    [{ transform: "scaleY(0)", opacity: 0 }, { transform: "scaleY(1)", opacity }],
    { duration: 820, delay, easing: "cubic-bezier(.16, 1, .3, 1)", fill: "both" }
  );
}

let barVisibilityAnimation = 0;
function setBarsEnabled(enabled) {
  if (state.barColors === enabled) return;
  const animation = ++barVisibilityAnimation;
  state.barColors = enabled;
  els.showBarColors.checked = enabled;
  if (enabled) {
    state.chartLayout = new Map();
    render(true);
    return;
  }
  const shapes = [...els.chart.querySelectorAll(".bar, .bar-glow, .bar-sheen, .bar-stack, .bar-side, .bar-top")];
  if (!shapes.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    render(false);
    return;
  }
  shapes.forEach(shape => {
    shape.style.transformBox = "fill-box";
    shape.style.transformOrigin = "center bottom";
    shape.animate(
      [{ transform: "scaleY(1)", opacity: 1 }, { transform: "scaleY(0)", opacity: 0 }],
      { duration: 620, easing: "cubic-bezier(.55, 0, .84, .18)", fill: "forwards" }
    );
  });
  window.setTimeout(() => { if (animation === barVisibilityAnimation && !state.barColors) render(false); }, 640);
}

function setChartZoomOpen(open, visible = platformDeveloperSettings().viewSize.visible) {
  const toggle = document.querySelector("#view-zoom-toggle");
  toggle.hidden = !visible || !state.viewSizeEnabled || !state.viewZoomEnabled;
  els.viewZoomControls.hidden = toggle.hidden || !open;
  toggle.setAttribute("aria-expanded", String(!els.viewZoomControls.hidden));
}

function currentViewScale(axis = "y") {
  const value = Number(state.viewScales[state.mobileView ? "mobile" : "desktop"]?.[axis]);
  const minimum = axis === "x" ? .4 : .6;
  const maximum = axis === "x" ? 3 : 1.8;
  return state.viewSizeEnabled && state.viewZoomEnabled && Number.isFinite(value) ? Math.max(minimum, Math.min(maximum, value)) : 1;
}

function setViewScale(axis, next) {
  const platform = state.mobileView ? "mobile" : "desktop";
  const minimum = axis === "x" ? .4 : .6;
  const maximum = axis === "x" ? 3 : 1.8;
  state.viewScales[platform][axis] = Math.max(minimum, Math.min(maximum, Math.round(next * 10) / 10));
  localStorage.setItem("view-scales", JSON.stringify(state.viewScales));
  render(false);
  showViewGestureStatus(axis);
}

let viewGestureStatusTimer;
function showViewGestureStatus(axis = "both") {
  let status = document.querySelector("#view-gesture-status");
  if (!status) {
    status = document.createElement("div");
    status.id = "view-gesture-status";
    status.className = "view-gesture-status";
    document.querySelector(".chart-view-frame")?.append(status);
  }
  const width = Math.round(currentViewScale("x") * 100);
  const height = Math.round(currentViewScale("y") * 100);
  status.textContent = axis === "x" ? `Breite ${width} %` : axis === "y" ? `Höhe ${height} %` : `Breite ${width} % · Höhe ${height} %`;
  status.classList.add("visible");
  clearTimeout(viewGestureStatusTimer);
  viewGestureStatusTimer = setTimeout(() => status.classList.remove("visible"), 900);
}

function setGestureViewScales(nextX, nextY, axis = "both") {
  const platform = state.mobileView ? "mobile" : "desktop";
  state.viewScales[platform].x = Math.max(.4, Math.min(3, Math.round(nextX * 10) / 10));
  state.viewScales[platform].y = Math.max(.6, Math.min(1.8, Math.round(nextY * 10) / 10));
  localStorage.setItem("view-scales", JSON.stringify(state.viewScales));
  render(false);
  showViewGestureStatus(axis);
}

function installViewScaleGestures() {
  const surface = els.scroll;
  if (!surface) return;
  let touchGesture = null;
  const touchDistances = touches => ({
    x: Math.max(1, Math.abs(touches[0].clientX - touches[1].clientX)),
    y: Math.max(1, Math.abs(touches[0].clientY - touches[1].clientY))
  });
  surface.addEventListener("touchstart", event => {
    if (!state.viewSizeEnabled || !state.viewZoomEnabled || event.touches.length !== 2) return;
    const distance = touchDistances(event.touches);
    touchGesture = { ...distance, scaleX: currentViewScale("x"), scaleY: currentViewScale("y") };
    event.preventDefault();
  }, { passive: false });
  surface.addEventListener("touchmove", event => {
    if (!touchGesture || event.touches.length !== 2) return;
    event.preventDefault();
    const distance = touchDistances(event.touches);
    const ratioX = distance.x / touchGesture.x;
    const ratioY = distance.y / touchGesture.y;
    const changeX = Math.abs(Math.log(ratioX));
    const changeY = Math.abs(Math.log(ratioY));
    if (Math.max(changeX, changeY) < .035) return;
    if (changeX >= changeY) setGestureViewScales(touchGesture.scaleX * ratioX, currentViewScale("y"), "x");
    else setGestureViewScales(currentViewScale("x"), touchGesture.scaleY * ratioY, "y");
  }, { passive: false });
  const endTouchGesture = event => { if (event.touches.length < 2) touchGesture = null; };
  surface.addEventListener("touchend", endTouchGesture, { passive: true });
  surface.addEventListener("touchcancel", () => { touchGesture = null; }, { passive: true });
  surface.addEventListener("wheel", event => {
    if (!event.ctrlKey || !state.viewSizeEnabled || !state.viewZoomEnabled) return;
    event.preventDefault();
    const factor = Math.exp(-event.deltaY * .012);
    if (event.shiftKey) setGestureViewScales(currentViewScale("x") * factor, currentViewScale("y"), "x");
    else if (event.altKey) setGestureViewScales(currentViewScale("x"), currentViewScale("y") * factor, "y");
    else setGestureViewScales(currentViewScale("x") * factor, currentViewScale("y") * factor, "both");
  }, { passive: false });
  let trackpadGesture = null;
  surface.addEventListener("gesturestart", event => {
    if (!state.viewSizeEnabled || !state.viewZoomEnabled) return;
    event.preventDefault();
    trackpadGesture = { scaleX: currentViewScale("x"), scaleY: currentViewScale("y") };
  }, { passive: false });
  surface.addEventListener("gesturechange", event => {
    if (!trackpadGesture || !Number.isFinite(event.scale)) return;
    event.preventDefault();
    if (event.shiftKey) setGestureViewScales(trackpadGesture.scaleX * event.scale, currentViewScale("y"), "x");
    else if (event.altKey) setGestureViewScales(currentViewScale("x"), trackpadGesture.scaleY * event.scale, "y");
    else setGestureViewScales(trackpadGesture.scaleX * event.scale, trackpadGesture.scaleY * event.scale, "both");
  }, { passive: false });
  surface.addEventListener("gestureend", () => { trackpadGesture = null; }, { passive: true });
}

const waveDefaults = Object.freeze({ color: "purple", transparency: 0, blur: 0 });
let waveSettings = { ...waveDefaults };
const wavePalettes = {
  purple: ["#326dff", "#b34cec", "#5650f5", "#dc4ba7", "#3977ff", "#3977ff"],
  orange: ["#3f9d69", "#f59b36", "#e77729", "#73a94b", "#f5a247", "#e8822d"],
  gray: ["#343a44", "#737b87", "#c5c9cf", "#626a75", "#d6d9dc", "#414852"]
};
function appendBackgroundWave(parent, { left, right, top, bottom }, id) {
  const width = right - left, height = bottom - top;
  if (!(width > 0 && height > 0)) return;
  const group = svgEl("g", { class: "background-wave", opacity: .8 * (1 - waveSettings.transparency / 100), "aria-hidden": "true", "pointer-events": "none", ...(waveSettings.blur ? { filter: `url(#${id}-admin-blur)` } : {}) });
  const defs = svgEl("defs");
  const colors = wavePalettes[waveSettings.color] || wavePalettes.purple;
  defs.innerHTML = `<linearGradient id="${id}-color" x1="0%" y1="0%" x2="100%" y2="0%">
    <stop offset="0" stop-color="${colors[0]}" stop-opacity=".15"/>
    <stop offset=".22" stop-color="${colors[1]}"/>
    <stop offset=".48" stop-color="${colors[2]}"/>
    <stop offset=".7" stop-color="${colors[3]}"/>
    <stop offset=".9" stop-color="${colors[4]}"/>
    <stop offset="1" stop-color="${colors[5]}" stop-opacity=".15"/>
  </linearGradient><filter id="${id}-soft" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="3"/></filter><filter id="${id}-admin-blur" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="${(waveSettings.blur * .08).toFixed(1)}"/></filter>`;
  group.append(defs);
  const steps = Math.max(80, Math.min(1200, Math.ceil(width / 10)));
  const cycles = Math.max(1.5, width / 460);
  const pointsFor = layer => Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    const envelope = .65 + .35 * Math.sin(Math.PI * t);
    const wave = Math.sin(t * Math.PI * 2 * cycles + layer * .1) * .085
      + Math.sin(t * Math.PI * 2 * cycles * .57 + .8 + layer * .16) * .045;
    return [left + t * width, top + height * (.47 + wave * envelope + layer * .008)];
  });
  const pathFor = points => points.map(([x, y], index) => `${index ? "L" : "M"} ${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
  const upper = pointsFor(-4), lower = pointsFor(4);
  const ribbon = pathFor(upper) + " " + pathFor([...lower].reverse()).replace(/^M/, "L") + " Z";
  group.append(svgEl("path", { d: ribbon, fill: `url(#${id}-color)`, "fill-opacity": .055 }));
  group.append(svgEl("path", { d: pathFor(pointsFor(0)), fill: "none", stroke: `url(#${id}-color)`, "stroke-width": 3, "stroke-opacity": .18, filter: `url(#${id}-soft)` }));
  for (let layer = -4; layer <= 4; layer += 1) group.append(svgEl("path", {
    d: pathFor(pointsFor(layer)), fill: "none", stroke: `url(#${id}-color)`,
    "stroke-width": layer === 0 ? 1 : .65, "stroke-opacity": layer === 0 ? .34 : .15
  }));
  parent.append(group);
  return group;
}

function calculateBarLayout(groups, requestedPlotWidth, horizontalScale, compact, minimumSlotWidth, adaptedOutput = false) {
  const counts = groups.map(group => Math.max(1, group.bars.length));
  const secondaryKey = ({ party, item }) => groupByParty ? item.region : party;
  const groupByParty = state.groupBy === "party";
  const breaks = groups.map(group => group.bars.slice(1).reduce((count, bar, index) => count + (secondaryKey(bar) !== secondaryKey(group.bars[index]) ? 1 : 0), 0));
  const total = counts.reduce((sum, count) => sum + count, 0);
  const blockGap = breaks.some(Boolean) ? Math.max(3, Math.min(14, 8 * horizontalScale)) : 0;
  const groupPadding = Math.max(compact ? 12 : 16, 24 * horizontalScale);
  const barGap = Math.max(3, Math.min(20, 23 - total * 1.35) * horizontalScale);
  const reserved = groups.length * groupPadding + breaks.reduce((sum, count) => sum + count, 0) * blockGap;
  const naturalSlot = Math.max(0, (requestedPlotWidth - reserved) / total);
  const minBarWidth = total <= 10 ? 10 : 4;
  const cap = total === 1 ? 280 : total <= 3 ? 150 : total <= 6 ? 92 : total <= 10 ? 58 : 38;
  // Use the available width for the bars as well as the spacing. A scale below
  // 100% can still fill the viewport, so it must not cap bars independently of it.
  const standardBarWidth = Math.max(minBarWidth, Math.min(cap * Math.max(1, horizontalScale), requestedPlotWidth / total * .65));
  const slotWidth = Math.max(naturalSlot, minimumSlotWidth, standardBarWidth + barGap);
  const barWidth = adaptedOutput && slotWidth - standardBarWidth > 24
    ? Math.max(standardBarWidth, Math.min(cap * 2, slotWidth * .78))
    : standardBarWidth;
  const finalBarGap = (slotWidth - barWidth) * .85;
  let offset = 0;
  const layouts = counts.map((count, index) => {
    const width = count * (barWidth + finalBarGap) + breaks[index] * blockGap + groupPadding;
    const layout = { center: offset + width / 2, width };
    offset += width;
    return layout;
  });
  return { plotWidth: offset, layouts, barWidth, barGap: finalBarGap, blockGap };
}

function selectedPollSeries() {
  const selectedRegions = [...state.regions];
  const rawSeries = selectedRegions.flatMap(region => selectedPollEntries(region).map(({ slot, rank }) => {
    const poll = (state.data.polls[region] || [])[rank];
    return poll ? { region, rank: slot, sourceRank: rank, poll } : null;
  }).filter(Boolean));
  const series = state.averageMode ? selectedRegions.map(region => {
    const items = rawSeries.filter(item => item.region === region);
    if (!items.length) return null;
    const values = Object.fromEntries(pollValueKeys().map(party => [party, items.reduce((sum, item) => sum + Number(item.poll.values[party] || 0), 0) / items.length]));
    const newest = items.reduce((a, b) => a.poll.date >= b.poll.date ? a : b);
    return {
      region, rank: 0, sourceRank: newest.sourceRank, average: true,
      poll: { institute: items.length === 1 ? "Ø 1 Umfrage" : "Ø " + items.length + " Umfragen",
        date: newest.poll.date, client: "", values, sourcePolls: items.map(item => item.poll) }
    };
  }).filter(Boolean) : rawSeries;
  return { rawSeries, series };
}

function render(animate = true, outputMode = false, suppressPreviewRefresh = false) {
  if (!outputMode && !suppressPreviewRefresh) scheduleOpenPreviewRefresh();
  applyViewMode();
  document.body.dataset.chartTheme = state.chartTheme;
  document.body.classList.toggle("light-chart-theme", isLightChartTheme());
  setCycleButton(document.querySelector("#ui-color-mode"), state.chartTheme, chartThemeOptions);
  syncUiColorControls();
  setCycleButton(els.changeMode, state.showSinceElection ? state.changeMode : "off", labelModeOptions.change);
  setCycleButton(els.sinceElectionMode, state.sinceElectionMode, labelModeOptions.since);
  els.changeMode.closest(".change-options-group")?.classList.toggle("is-off", !state.showSinceElection);
  updateSelectionOrderBadges();
  const backgroundVisible = state.showLut && state.showBackground;
  setCycleButton(els.barNeonMode, state.barStyle, barStyleOptions);
  // Narrow panes can use compact chart margins without changing a saved project.
  const split = document.body.classList.contains("preview-split-active");
  const paneWidth = els.scroll.clientWidth || els.chartSection.clientWidth || window.innerWidth;
  const compact = state.mobileView || (!outputMode && (split || !startsMobile) && paneWidth < 700);
  els.chartSection.classList.toggle("mobile-view", compact);
  els.chartSection.classList.toggle("hide-chart-background", !backgroundVisible);
  els.chartSection.classList.toggle("view-3d-active", state.export3d);
  updateComparisonButtons();
  updateElectionVisibility();
  const selectedRegions = [...state.regions];
  const { rawSeries, series } = selectedPollSeries();
  const parties = [...state.parties];
  const motionEnabled = animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const oldLayout = state.chartLayout;
  const nextLayout = new Map();
  const hasExistingBars = [...oldLayout.keys()].some(key => !key.startsWith("party:"));
  const newBarDelay = hasExistingBars ? 820 : 80;
  const newLabelDelay = hasExistingBars ? 1220 : 430;
  const oneRegion = selectedRegions.length === 1;
  els.title.textContent = oneRegion ? selectedRegions[0] : `${selectedRegions.length} Parlamente im Vergleich`;
  const count = rawSeries.length + (rawSeries.length === 1 ? " Umfrage" : " Umfragen");
  const covered = new Set(rawSeries.map(item => item.region)).size;
  const coverage = oneRegion ? "" : covered === selectedRegions.length
    ? " · " + covered + " Parlamente" : " · " + covered + " von " + selectedRegions.length + " Parlamenten";
  els.meta.textContent = state.averageMode ? "Durchschnitt aus " + count + coverage
    : series.length === 1 && oneRegion ? series[0].poll.institute + " · " + formatDate(series[0].poll.date) : count + coverage;
  const grouping = state.groupBy === "region" ? "Parlamenten" : "Parteien";
  els.description.textContent = "Nach " + grouping + " gruppiertes Balkendiagramm. " + els.meta.textContent + ".";
  els.chart.replaceChildren();
  els.empty.textContent = !parties.length ? "Bitte mindestens eine Partei auswählen."
    : !series.length && state.pollTimeMode !== "current" && state.pollDateLabels.some(Boolean)
      ? "Keine Umfrage bis zu diesem Datum." : "Für diese Auswahl sind keine Daten verfügbar.";
  els.empty.hidden = outputMode ? Boolean(parties.length) : Boolean(series.length && parties.length);
  els.scroll.hidden = outputMode ? !parties.length : !series.length || !parties.length;
  if (!parties.length || (!outputMode && !series.length)) {
    state.chartLayout = new Map();
    updateConfigurationCode();
    updateA4Controls();
    updateExportSummary();
    return;
  }

  const regionRunCounts = selectedRegions.map(region => series.filter(item => item.region === region).length);
  const needsVerticalRegionNames = state.fullRegionNames && selectedRegions.length > 1 && state.groupBy === "party" && regionRunCounts.some(count => compact ? count < 3 : count === 1);
  // On phones the scale sits on the actual edge while the bars retain a small
  // inset, so the first bar never collides with the tick labels.
  const axisX = compact ? 1 : 160;
  const longestRegion = Math.max(0, ...selectedRegions.map(region => (state.fullRegionNames ? region : REGION_CODES[region]).replace("-", "").length));
  const regionSpace = needsVerticalRegionNames ? Math.max(58, Math.min(126, longestRegion * (compact ? 4.1 : 5.2))) : 24;
  const partySpace = compact ? 54 : 38;
  // Keep the upper grid line below the heading, including wrapped poll details.
  const fullscreenHeight = document.body.classList.contains("view-fullscreen-active") ? els.scroll.clientHeight : 0;
  const top = fullscreenHeight && !outputMode ? Math.max(62, Math.ceil(els.meta.getBoundingClientRect().bottom) + 10) : 62;
  const margin = { top, right: compact ? 12 : 34, bottom: 58 + regionSpace + partySpace, left: compact ? 48 : 160 };
  const clusterContainsData = group => group.bars.some(({ party, item }) => displayedPartyValue(party, item.poll.values) > 0);
  const allGroupedBars = state.groupBy === "region"
    ? selectedRegions.map(region => ({ key: `region:${region}`, bars: parties.flatMap(party => series.filter(item => item.region === region).map(item => ({ party, item }))) }))
    : parties.map(party => ({ key: `party:${party}`, bars: series.map(item => ({ party, item })) }));
  allGroupedBars.forEach(group => { group.empty = !clusterContainsData(group); });
  const groupedBars = outputMode && state.hideEmptyClusters ? allGroupedBars.filter(group => !group.empty) : allGroupedBars;
  if (!groupedBars.length) {
    els.empty.hidden = false;
    els.scroll.hidden = true;
    state.chartLayout = new Map();
    updateConfigurationCode();
    updateA4Controls();
    updateExportSummary();
    return;
  }
  const totalBarCount = Math.max(1, groupedBars.reduce((count, group) => count + Math.max(1, group.bars.length), 0));
  const desktopModeOnMobileDevice = startsMobile && !state.mobileView && !split;
  const availableWidth = Math.max(desktopModeOnMobileDevice ? 1500 : 320, els.scroll.clientWidth - 2);
  const visibleBarLimit = compact ? 9 : 20;
  const visiblePlotWidth = availableWidth - margin.left - margin.right;
  const baseWidth = totalBarCount <= visibleBarLimit
    ? availableWidth
    : Math.max(availableWidth, margin.left + margin.right + visiblePlotWidth * (totalBarCount / visibleBarLimit));
  const horizontalScale = currentViewScale("x");
  const requestedWidth = Math.max(availableWidth, margin.left + margin.right + (baseWidth - margin.left - margin.right) * horizontalScale);
  let minimumSlotWidth = compact ? 20 : 24;
  if (state.showSinceElection) {
    groupedBars.forEach(group => group.bars.forEach(({ party, item }) => {
      const change = changeValueFor(item, party);
      if (change.available && Math.abs(change.value) >= .05) minimumSlotWidth = Math.max(minimumSlotWidth, formatPercent(change.value, true).length * 6.4 + 6);
    }));
  }
  if (state.showPercentValues) {
    groupedBars.forEach(group => group.bars.forEach(({ party, item }) => {
      const label = formatPercent(displayedPartyValue(party, item.poll.values), false, compact);
      const text = `${item.average ? "Ø " : ""}${state.percentLabelMode === "with" ? label : label.replace(" %", "")}`;
      minimumSlotWidth = Math.max(minimumSlotWidth, text.length * (compact ? 5.2 : 6.7) + 6);
    }));
  }
  const barLayout = calculateBarLayout(groupedBars, requestedWidth - margin.left - margin.right, horizontalScale, compact, minimumSlotWidth, outputMode && state.outputBarWidth === "adapted");
  const width = margin.left + margin.right + barLayout.plotWidth;
  const height = fullscreenHeight && !outputMode
    ? Math.max(margin.top + margin.bottom + 96, fullscreenHeight)
    : Math.max(compact ? 520 : 590, fullscreenHeight);
  const innerH = height - margin.top - margin.bottom;
  const baselineY = margin.top + innerH;
  const floorBackY = baselineY - (compact ? 18 : 44);
  const floorFrontY = Math.min(height - 2, baselineY + (compact ? 72 : 142));
  if (compact) els.scroll.style.setProperty("--mobile-floor-y", `${baselineY - 55}px`);
  else els.scroll.style.removeProperty("--mobile-floor-y");
  const chartW = width - margin.left - margin.right;
  const maxValue = Math.max(50, ...series.flatMap(item => parties.map(party => displayedPartyValue(party, item.poll.values))));
  const verticalScale = currentViewScale("y");
  const yMax = Math.ceil(maxValue / 10) * 10 / verticalScale;
  els.chart.setAttribute("viewBox", `0 0 ${width} ${height}`);
  els.chart.setAttribute("width", Math.round(width));
  els.chart.setAttribute("height", height);

  const defs = svgEl("defs");
  defs.innerHTML = `<linearGradient id="floor-line-fade" x1="0" y1="${floorBackY}" x2="0" y2="${floorFrontY}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#65b6ff" stop-opacity=".08"/>
      <stop offset=".22" stop-color="#65b6ff" stop-opacity=".34"/>
      <stop offset=".68" stop-color="#65b6ff" stop-opacity=".2"/>
      <stop offset="1" stop-color="#65b6ff" stop-opacity=".04"/>
    </linearGradient>
    <filter id="floor-soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.25"/></filter>
    <filter id="star-soft" x="-300%" y="-300%" width="700%" height="700%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="star-wide" x="-300%" y="-300%" width="700%" height="700%"><feGaussianBlur stdDeviation="4.8"/></filter>
    <filter id="bar-floor-shadow" x="-80%" y="-500%" width="260%" height="1100%"><feGaussianBlur stdDeviation="4.5"/></filter>` + parties.map((party, index) => {
    return state.barNeon ? neonBarDefinitions(party, `glass-bar-${index}`, `bar-glow-${index}`) : "";
  }).join("");
  if (!state.barNeon) defs.innerHTML += parties.map((party, index) => nonNeonBarDefinition(party, `matte-bar-${index}`)).join("");
  els.chart.append(defs);

  const stars = svgEl("g", { class: "depth-stars", "aria-hidden": "true" });
  const starPalette = ["#89cfff", "#d8efff", "#65b6ff"];
  const starCount = compact ? 24 : 42;
  for (let index = 0; index < starCount; index += 1) {
    const x = axisX + ((index * 83 + 29) % 997) / 997 * (width - margin.right - axisX);
    const y = 14 + ((index * 137 + 47) % 991) / 991 * Math.max(30, baselineY - 34);
    const depth = (index * 41 % 100) / 100;
    const radius = .45 + depth * 1.75;
    stars.append(svgEl("circle", {
      cx: x, cy: y, r: radius,
      fill: starPalette[index % starPalette.length],
      "fill-opacity": .08 + depth * .22,
      ...(depth > .76 ? { filter: "url(#star-wide)" } : depth > .38 ? { filter: "url(#star-soft)" } : {})
    }));
  }
  if (backgroundVisible) els.chart.append(stars);
  if (backgroundVisible) appendBackgroundWave(els.chart, {
    left: margin.left, right: width - margin.right, top: margin.top, bottom: baselineY
  }, "chart-wave");

  const use3dGrid = state.export3d && backgroundVisible;
  const floor = svgEl("g", { class: "perspective-floor", "aria-hidden": "true" });
  const floorLeft = axisX;
  const floorRight = width - margin.right;
  const floorCenter = (floorLeft + floorRight) / 2;
  const floorBackScale = use3dGrid ? .82 : compact ? .86 : .82;
  const floorFrontScale = use3dGrid ? 1.4 : compact ? 1.62 : 1.4;
  const perspectiveFloorLines = [];
  const perspectiveFloorRows = [];
  for (let index = 0; index <= 18; index += 1) {
    const axisPointX = floorLeft + ((floorRight - floorLeft) * index) / 18;
    const backgroundX = floorCenter + (axisPointX - floorCenter) * floorBackScale;
    const foregroundX = floorCenter + (axisPointX - floorCenter) * floorFrontScale;
    const line = svgEl("line", {
      x1: backgroundX, y1: floorBackY, x2: foregroundX, y2: floorFrontY,
      stroke: "url(#floor-line-fade)", "stroke-width": use3dGrid ? 1 : compact ? .8 : 1
    });
    floor.append(line);
    perspectiveFloorLines.push({ line, axisX: axisPointX, ratio: index / 18 });
  }
  const floorRows = [
    [floorBackY, floorBackScale],
    [baselineY - (use3dGrid ? 29 : compact ? 12 : 29), use3dGrid ? .88 : compact ? .91 : .88],
    [baselineY - (use3dGrid ? 14 : compact ? 6 : 14), use3dGrid ? .94 : compact ? .955 : .94],
    [baselineY, 1],
    [baselineY + (use3dGrid ? 50 : compact ? 36 : 50), use3dGrid ? 1.14 : compact ? 1.31 : 1.14],
    [floorFrontY, floorFrontScale]
  ];
  floorRows.forEach(([y, scale], index) => {
    const rowLeft = floorCenter + (floorLeft - floorCenter) * scale;
    const rowRight = floorCenter + (floorRight - floorCenter) * scale;
    const line = svgEl("line", {
      x1: rowLeft, y1: y, x2: rowRight, y2: y,
      stroke: "url(#floor-line-fade)", "stroke-width": use3dGrid ? 1 : compact ? .8 : 1,
      ...(index === 0 || index === floorRows.length - 1 ? { filter: "url(#floor-soft)" } : {})
    });
    floor.append(line);
    perspectiveFloorRows.push({ line, scale });
  });
  if (!use3dGrid) {
    perspectiveFloorLines.length = 0;
    perspectiveFloorRows.length = 0;
  }
  if (backgroundVisible && (!compact || use3dGrid)) els.chart.append(floor);

  let yAxisLayer = null;
  if (state.showLut) {
    yAxisLayer = svgEl("g", { class: "y-axis-layer", "data-axis-x": axisX, "data-axis-top": margin.top, "data-axis-bottom": height - 18, "data-inner-height": innerH, "data-y-max": yMax, "data-chart-height": height, "data-compact": compact });
    for (let tick = 0; tick <= yMax; tick += 10) {
      const y = margin.top + innerH - (tick / yMax) * innerH;
      els.chart.append(svgEl("line", { x1: axisX, x2: width - margin.right, y1: y, y2: y, class: "grid-line" }));
      const label = svgEl("text", { x: compact ? axisX + 7 : axisX - 10, y: y + 4, "text-anchor": compact ? "start" : "end", class: "axis-label" });
      label.textContent = `${tick} %`;
      if (yAxisMode !== "off") yAxisLayer.append(label);
    }
    if (yAxisMode !== "off") {
      yAxisLayer.append(svgEl("line", { x1: axisX, x2: axisX, y1: margin.top, y2: height - 18, class: "axis-line" }));
      els.chart.append(yAxisLayer);
    }
  }

  const secondaryBlockKey = ({ party, item }) => state.groupBy === "party" ? item.region : party;
  const blockBreakCount = bars => bars.slice(1).reduce((count, bar, index) => count + (secondaryBlockKey(bar) !== secondaryBlockKey(bars[index]) ? 1 : 0), 0);
  const { barWidth, barGap, blockGap } = barLayout;
  const displayedBars = [];
  const emptyGroups = [];
  const perspectiveBars = [];
  groupedBars.forEach((group, groupIndex) => {
    const center = margin.left + barLayout.layouts[groupIndex].center;
    if (outputMode && group.empty) {
      const emptyLabel = svgEl("text", { x: center, y: margin.top + innerH * .52, "text-anchor": "middle", class: "empty-cluster-label" });
      emptyLabel.textContent = "Keine Daten vorhanden";
      els.chart.append(emptyLabel);
      emptyGroups.push({ group, center });
      nextLayout.set(group.key, { center });
      return;
    }
    const groupBlockBreaks = blockBreakCount(group.bars);
    const totalBars = group.bars.length * barWidth + (group.bars.length - 1) * barGap + groupBlockBreaks * blockGap;
    const startX = center - totalBars / 2;
    const sonstigeBars = group.bars.filter(entry => entry.party === "Sonstige");
    const sonstigeTop = sonstigeBars.length ? Math.min(...sonstigeBars.map(entry => margin.top + innerH - (displayedPartyValue("Sonstige", entry.item.poll.values) / yMax) * innerH)) : 0;
    let passedBlockBreaks = 0;
    group.bars.forEach(({ party, item }, barIndex) => {
      const partyIndex = parties.indexOf(party);
      const key = `${party}|${item.region}|${item.average ? "average" : item.rank}`;
      const old = oldLayout.get(key);
      const value = Number(item.poll.values[party] || 0);
      const extraValue = party === "Sonstige" ? unselectedPartyValue(item.poll.values) : 0;
      const totalValue = value + extraValue;
      const pollIdentity = JSON.stringify([item.poll.date, item.poll.institute, item.poll.values]);
      const stackAppearing = extraValue > 0 && (!old || !(old.extraValue > 0) || old.pollIdentity !== pollIdentity);
      const baseDelay = old ? 80 : newBarDelay;
      const election = state.data.elections?.[item.region];
      const change = changeValueFor(item, party);
      const delta = change.value;
      const isNew = Boolean(election?.date) && !election.represented.includes(party) && value >= 5 && party !== "Sonstige";
      const h = state.barColors ? (value / yMax) * innerH : 0;
      if (barIndex > 0 && secondaryBlockKey(group.bars[barIndex]) !== secondaryBlockKey(group.bars[barIndex - 1])) passedBlockBreaks += 1;
      const x = startX + barIndex * (barWidth + barGap) + passedBlockBreaks * blockGap;
      const y = margin.top + innerH - h;
      const fillOpacity = item.average ? (state.barNeon ? .68 : 1) : (state.barNeon ? [.68, .34, .16][item.rank] : [1, .46, .24][item.rank]);
      const strokeOpacity = item.average ? 1 : [1, .78, .56][item.rank];
      const visual = barVisual(party);
      const frontFill = state.barNeon ? `url(#glass-bar-${partyIndex})` : `url(#matte-bar-${partyIndex})`;
      const glowOutline = svgEl("rect", {
        x, y, width: barWidth, height: h,
        fill: "none",
        stroke: state.barNeon ? `url(#glass-bar-${partyIndex}-rim)` : "none",
        "stroke-opacity": state.barNeon ? strokeOpacity : 0,
        ...(state.barNeon ? { filter: `url(#bar-glow-${partyIndex})` } : {}),
        class: "bar-glow", rx: 3
      });
      const depthX = Math.min(8, Math.max(4, barWidth * .16));
      const depthY = Math.min(6, Math.max(2.5, barWidth * .11));
      const shadow = h > 0 && state.export3d ? svgEl("ellipse", {
        cx: x + barWidth / 2 + depthX, cy: margin.top + innerH + depthY * .8,
        rx: Math.max(7, barWidth * .82), ry: Math.max(2.2, barWidth * .13),
        fill: "#010611", "fill-opacity": state.barNeon ? Math.max(.18, fillOpacity * .48) : .34,
        filter: "url(#bar-floor-shadow)", class: "bar-floor-shadow"
      }) : null;
      const faces = h <= 0 || !state.export3d ? [] : [
        svgEl("polygon", {
          points: `${x + barWidth},${y} ${x + barWidth + depthX},${y - depthY} ${x + barWidth + depthX},${margin.top + innerH - depthY} ${x + barWidth},${margin.top + innerH}`,
          fill: state.barNeon ? visual.fill : visual.dark, stroke: state.barNeon ? visual.stroke : "#f4f7fb",
          "fill-opacity": state.barNeon ? fillOpacity * .42 : 1, "stroke-opacity": state.barNeon ? strokeOpacity * .72 : .16,
          "stroke-width": state.barNeon ? .88 : .008, class: "bar-side"
        }),
        svgEl("polygon", {
          points: `${x},${y} ${x + depthX},${y - depthY} ${x + barWidth + depthX},${y - depthY} ${x + barWidth},${y}`,
          fill: state.barNeon ? visual.stroke : visual.light, stroke: state.barNeon ? visual.stroke : "#f4f7fb",
          "fill-opacity": state.barNeon ? fillOpacity * .62 : 1, "stroke-opacity": state.barNeon ? strokeOpacity * .86 : .16,
          "stroke-width": state.barNeon ? .88 : .008, class: "bar-top",
          "data-bar-x": x, "data-bar-y": y, "data-bar-width": barWidth,
          "data-baseline": margin.top + innerH, "data-value": value, "data-cluster-center": center
        })
      ];
      if (faces.length) {
        ["barX", "barY", "barWidth", "baseline", "value", "clusterCenter"].forEach(key => { faces[0].dataset[key] = faces[1].dataset[key]; });
      }
      if (faces.length) perspectiveBars.push({ top: faces[1], side: faces[0], shadow, x, y, width: barWidth, baseline: margin.top + innerH, maxDepth: depthX, value });
      const bar = svgEl("rect", {
        x, y, width: barWidth, height: h,
        fill: frontFill,
        stroke: state.barNeon ? `url(#glass-bar-${partyIndex}-core)` : "#f4f7fb",
        "fill-opacity": fillOpacity,
        "stroke-opacity": state.barNeon ? strokeOpacity : .16,
        "stroke-width": state.barNeon ? .56 : .02,
        class: `bar${state.barNeon ? "" : " matte-bar"}`, rx: state.barNeon ? 3 : 0
      });
      bar.addEventListener("pointermove", event => showTooltip(event, item.region, item.poll, partyDisplayLabel(party, item.region, item.poll), value));
      bar.addEventListener("pointerleave", hideTooltip);
      const sheen = state.barNeon ? svgEl("rect", {
        x, y, width: barWidth, height: h, rx: 3,
        fill: `url(#glass-bar-${partyIndex}-sheen)`, "fill-opacity": strokeOpacity,
        class: "bar-sheen", "pointer-events": "none"
      }) : null;
      els.chart.append(...(shadow ? [shadow] : []), glowOutline, ...faces, bar, ...(sheen ? [sheen] : []));
      const stack = appendUnselectedSegment(els.chart, {
        x, baseY: y, width: barWidth, height: state.barColors ? extraValue / yMax * innerH : 0,
        fill: frontFill, rim: `url(#glass-bar-${partyIndex}-rim)`, core: state.barNeon ? `url(#glass-bar-${partyIndex}-core)` : "#f4f7fb",
        sheen: `url(#glass-bar-${partyIndex}-sheen)`, glow: `bar-glow-${partyIndex}`,
        fillOpacity, strokeOpacity: state.barNeon ? strokeOpacity : .16, edgeWidth: state.barNeon ? .56 : .008, glowWidth: 1.28,
        radius: state.barNeon ? 3 : 0, overlap: state.barNeon ? Math.min(3, barWidth / 2, h / 2) : 0,
        before: glowOutline, delay: baseDelay + 820 + 90
      }, motionEnabled && stackAppearing);
      if (stack) {
        stack.addEventListener("pointermove", event => showTooltip(event, item.region, item.poll, "Nicht ausgewählte", extraValue));
        stack.addEventListener("pointerleave", hideTooltip);
        if (old && !stackAppearing) animateX(stack, old.x, x, motionEnabled);
      }
      if (old && !stackAppearing) {
        if (shadow) animateX(shadow, old.x, x, motionEnabled);
        animateX(glowOutline, old.x, x, motionEnabled);
        faces.forEach(face => animateX(face, old.x, x, motionEnabled));
        animateX(bar, old.x, x, motionEnabled);
        if (sheen) animateX(sheen, old.x, x, motionEnabled);
      } else {
        if (shadow) fadeIn(shadow, motionEnabled, baseDelay);
        growBar(glowOutline, x + barWidth / 2, margin.top + innerH, 1, motionEnabled, baseDelay);
        faces.forEach(face => growBar(face, x + barWidth / 2, margin.top + innerH, 1, motionEnabled, baseDelay));
        growBar(bar, x + barWidth / 2, margin.top + innerH, 1, motionEnabled, baseDelay);
        if (sheen) growBar(sheen, x + barWidth / 2, margin.top + innerH, 1, motionEnabled, baseDelay);
      }
      if (party === "Sonstige" && state.otherParties.size) {
        const extraValues = selectedOtherPartyValues(item.poll);
        if (extraValues.length) {
          const lineHeight = compact ? 11 : 13;
          const boxWidth = compact ? 92 : 112;
          const boxHeight = 8 + extraValues.length * lineHeight;
          const annotationIndex = group.bars.slice(0, barIndex).filter(entry => entry.party === "Sonstige").length;
          const slotHeight = 8 + state.otherParties.size * lineHeight + 5;
          const stackHeight = sonstigeBars.length * slotHeight;
          const staggerX = (annotationIndex - (sonstigeBars.length - 1) / 2) * (compact ? 9 : 14);
          const boxX = Math.max(axisX + 3, Math.min(width - margin.right - boxWidth - 3, center - boxWidth / 2 + staggerX));
          const boxY = Math.max(5, sonstigeTop - stackHeight - (state.showPercentValues ? 24 : 10) + annotationIndex * slotHeight);
          const detailGroup = svgEl("g", { class: "other-party-values" });
          detailGroup.append(svgEl("path", {
            d: `M ${boxX + boxWidth / 2} ${boxY + boxHeight} L ${x + barWidth / 2} ${Math.max(boxY + boxHeight + 2, y - 3)}`,
            class: "other-party-value-link"
          }));
          detailGroup.append(svgEl("rect", { x: boxX, y: boxY, width: boxWidth, height: boxHeight, rx: 5, class: "other-party-values-bg" }));
          extraValues.forEach((entry, extraIndex) => {
            const lineY = boxY + 7 + extraIndex * lineHeight + lineHeight / 2;
            detailGroup.append(svgEl("circle", { cx: boxX + 8, cy: lineY - 1, r: compact ? 2 : 2.4, fill: OTHER_PARTIES[entry.party].color }));
            const text = svgEl("text", { x: boxX + 14, y: lineY + 2, class: "other-party-value-text" });
            text.textContent = `${OTHER_PARTIES[entry.party].label} ${formatPercent(entry.value, false, compact)}`;
            detailGroup.append(text);
          });
          els.chart.append(detailGroup);
          old ? animateX(detailGroup, old.center, x + barWidth / 2, motionEnabled) : fadeIn(detailGroup, motionEnabled, newLabelDelay);
        }
      }
      const valueLabelY = Math.max(margin.top - 9, y - (state.barColors ? extraValue / yMax * innerH : 0) - 10);
      if (state.showSinceElection && state.pollTimeMode === "current" && isNew) {
        const newLabel = svgEl("text", { x: x + barWidth / 2, y: state.showPercentValues ? valueLabelY - 13 : valueLabelY, "text-anchor": "middle", class: "new-label" });
        newLabel.textContent = "NEW";
        els.chart.append(newLabel);
        old ? animateX(newLabel, old.center, x + barWidth / 2, motionEnabled) : fadeIn(newLabel, motionEnabled, newLabelDelay);
      }
      if (state.showPercentValues) {
        const valueLabel = svgEl("text", { x: x + barWidth / 2, y: valueLabelY, "text-anchor": "middle", class: "bar-value" });
        const percentText = formatPercent(totalValue, false, compact);
        valueLabel.textContent = `${item.average ? "Ø " : ""}${state.percentLabelMode === "with" ? percentText : percentText.replace(" %", "")}`;
        els.chart.append(valueLabel);
        old ? animateX(valueLabel, old.center, x + barWidth / 2, motionEnabled) : fadeIn(valueLabel, motionEnabled, newLabelDelay);
      }
      if (state.showSinceElection) {
        const showChangeValue = change.available && Math.abs(delta) + 1e-9 >= .05;
        const deltaLabel = svgEl("text", { x: x + barWidth / 2, y: margin.top + innerH + 20, "text-anchor": "middle", class: `bar-delta ${!change.available || state.sinceElectionMode === "gray" ? "gray" : delta >= 0 ? "positive" : "negative"}` });
        const deltaLine = svgEl("tspan", { x: x + barWidth / 2 });
        deltaLine.textContent = showChangeValue ? formatPercent(delta, true) : "";
        deltaLabel.append(deltaLine);
        els.chart.append(deltaLabel);
        old ? animateX(deltaLabel, old.center, x + barWidth / 2, motionEnabled) : fadeIn(deltaLabel, motionEnabled, newLabelDelay);
      }
      displayedBars.push({ region: item.region, party, item, center: x + barWidth / 2 });
      nextLayout.set(key, { x, center: x + barWidth / 2, extraValue, pollIdentity });
    });
    nextLayout.set(group.key, { center });
  });

  if (state.showBrackets) {
    let start = 0;
    while (start < displayedBars.length) {
      let end = start + 1;
      while (end < displayedBars.length && displayedBars[end].party === displayedBars[start].party && displayedBars[end].region === displayedBars[start].region) end += 1;
      if (end - start > 1) {
        const y = baselineY + (state.showSinceElection ? 32 : 12);
        els.chart.append(svgEl("path", { d: `M ${displayedBars[start].center - barWidth * .62} ${y - 5} V ${y} H ${displayedBars[end - 1].center + barWidth * .62} V ${y - 5}`, fill: "none", stroke: "#7693b4", "stroke-opacity": .72, "stroke-width": 1.15, class: "bar-bracket" }));
      }
      start = end;
    }
  }

  const appendGroupedLabels = (labelFor, y, className, labelKind = "party") => {
    const labelMode = labelKind === "region" ? state.regionLabelMode : state.partyLabelMode;
    if (labelMode === "off") return;
    let start = 0;
    while (start < displayedBars.length) {
      const text = labelFor(displayedBars[start]);
      let end = start + 1;
      while (end < displayedBars.length && labelFor(displayedBars[end]) === text) end += 1;
      const count = end - start;
      const x = (displayedBars[start].center + displayedBars[end - 1].center) / 2;
      const stackedUnion = labelKind === "party" && !compact && text === "CDU/CSU" && count === 1 && parties.length > 1;
      const rotateParty = labelKind === "party" && compact && count === 1 && !stackedUnion;
      const rotateRegion = labelKind === "region" && state.fullRegionNames && (compact ? count < 3 : count === 1 && selectedRegions.length > 1);
      const rotate = labelMode === "90" || (labelMode === "auto" && (rotateParty || rotateRegion));
      const wrapRegion = labelKind === "region" && state.fullRegionNames && count < 4 && text.includes("-");
      const label = svgEl("text", {
        x, y: stackedUnion ? y - 5 : y, "text-anchor": "middle",
        class: `${className}${compact ? ` mobile-${className}` : ""}`,
        ...(rotate ? { transform: `rotate(-90 ${x} ${y})` } : {})
      });
      if (stackedUnion) {
        const firstLine = svgEl("tspan", { x }); firstLine.textContent = "CDU/";
        const secondLine = svgEl("tspan", { x, dy: 11 }); secondLine.textContent = "CSU";
        label.append(firstLine, secondLine);
      } else if (wrapRegion) {
        const split = text.indexOf("-") + 1;
        const firstLine = svgEl("tspan", { x }); firstLine.textContent = text.slice(0, split);
        const secondLine = svgEl("tspan", { x, dy: compact ? 9 : 12 }); secondLine.textContent = text.slice(split);
        label.append(firstLine, secondLine);
      } else label.textContent = text;
      const labelGroup = svgEl("g");
      labelGroup.append(label);
      els.chart.append(labelGroup);
      fadeIn(labelGroup, motionEnabled, newLabelDelay);
      start = end;
    }
  };
  const sinceElectionOffset = state.showSinceElection ? 0 : -20;
  const bracketOffset = state.showBrackets ? 0 : -4;
  const regionFirst = state.groupBy === "party";
  const hasSinglePartyRun = displayedBars.some((bar, index) =>
    displayedBars[index - 1]?.party !== bar.party && displayedBars[index + 1]?.party !== bar.party
  );
  const partyLabelsVertical = state.partyLabelMode === "90" ||
    (state.partyLabelMode === "auto" && compact && hasSinglePartyRun);
  const nestedPartyOffset = needsVerticalRegionNames && regionFirst ? (partyLabelsVertical ? 24 : 10) : 0;
  const regionLabelY = margin.top + innerH + (needsVerticalRegionNames
    ? (compact ? regionSpace * .55 + 26 : regionSpace + 26)
    : 48) + sinceElectionOffset + bracketOffset;
  const regionNameY = regionLabelY - (!compact && regionFirst && (needsVerticalRegionNames || state.regionLabelMode === "90") ? 46 : 0);
  const partyLabelY = compact && needsVerticalRegionNames
    ? margin.top + innerH + regionSpace + 28 + nestedPartyOffset + sinceElectionOffset + bracketOffset
    : margin.top + innerH + 48 + regionSpace + (compact ? 22 : 18) + nestedPartyOffset + sinceElectionOffset + bracketOffset;
  const regionLabel = bar => state.fullRegionNames ? bar.region : REGION_CODES[bar.region] || bar.region;
  const partyLabel = bar => bar.party === "CDU/CSU" && selectedRegions.length > 1 ? "CDU/CSU" : partyDisplayLabel(bar.party, bar.region, bar.item.poll);
  if (state.showLabels) {
    appendGroupedLabels(regionFirst ? regionLabel : partyLabel, regionFirst ? regionNameY : regionLabelY, regionFirst ? "region-label" : "party-label", regionFirst ? "region" : "party");
    appendGroupedLabels(regionFirst ? partyLabel : regionLabel, partyLabelY, regionFirst ? "party-label" : "region-label", regionFirst ? "party" : "region");
    emptyGroups.forEach(({ group, center }) => {
      const rawKey = group.key.slice(group.key.indexOf(":") + 1);
      const textValue = state.groupBy === "party"
        ? (rawKey === "CDU/CSU" && selectedRegions.length === 1 ? partyDisplayLabel(rawKey, selectedRegions[0]) : rawKey)
        : (state.fullRegionNames ? rawKey : REGION_CODES[rawKey] || rawKey);
      const emptyLabelMode = state.groupBy === "party" ? state.partyLabelMode : state.regionLabelMode;
      if (emptyLabelMode === "off") return;
      const autoRotateEmpty = state.groupBy === "party"
        ? compact
        : state.fullRegionNames && selectedRegions.length > 1;
      const rotateEmpty = emptyLabelMode === "90" || (emptyLabelMode === "auto" && autoRotateEmpty);
      const emptyLabelClass = state.groupBy === "party" ? "party-label" : "region-label";
      const label = svgEl("text", {
        x: center, y: partyLabelY, "text-anchor": "middle",
        class: `${emptyLabelClass}${compact ? ` mobile-${emptyLabelClass}` : ""}`,
        ...(rotateEmpty ? { transform: `rotate(-90 ${center} ${partyLabelY})` } : {})
      });
      label.textContent = rawKey === "Sonstige" ? partyDisplayLabelForPolls(rawKey, []) : textValue;
      els.chart.append(label);
    });
  }
  const legendX = compact ? margin.left / 2 : margin.left - 10;
  [
    ...(state.showSinceElection ? [[changeLegend(), margin.top + innerH + 20]] : []),
    ...(state.showLabels ? [[regionFirst ? "Parlament" : "Partei", regionLabelY], [regionFirst ? "Partei" : "Parlament", partyLabelY]] : [])
  ].forEach(([text, y]) => {
    if (!yAxisLayer || yAxisMode === "off") return;
    const legend = svgEl("text", { x: legendX, y, "text-anchor": compact ? "middle" : "end", class: "chart-legend" });
    legend.textContent = text;
    yAxisLayer.append(legend);
  });
  if (state.showLut) {
    const unitLabel = svgEl("text", { x: (axisX + width - margin.right) / 2, y: height - 6, "text-anchor": "middle", class: "chart-unit-label" });
    unitLabel.textContent = "Werte in %";
    els.chart.append(unitLabel);
  }
  state.chartLayout = nextLayout;
  state.perspective = {
    floorLines: perspectiveFloorLines, floorRows: perspectiveFloorRows, bars: perspectiveBars,
    floorLeft, floorRight, backScale: floorBackScale, frontScale: floorFrontScale, staticFloor: false,
    desktopVanishingPoint: state.export3d,
    vanishY: baselineY - (18 / yMax) * innerH
  };
  updatePerspective();
  updateYAxisPosition();
  updateConfigurationCode();
  updateA4Controls();
  updateExportSummary();
}

function showTooltip(event, region, poll, party, value) {
  const pollDetail = poll.sourcePolls
    ? `Durchschnitt aus ${poll.sourcePolls.length} Umfragen<br>${poll.sourcePolls.map(item => `${item.institute} · ${formatDate(item.date)}`).join("<br>")}`
    : `${poll.institute} · ${formatDate(poll.date)}${poll.client ? `<br>${poll.client}` : ""}`;
  els.tooltip.innerHTML = `<strong>${region}</strong><br>${party}: ${String(Math.round(value * 10) / 10).replace(".", ",")} %<br>${pollDetail}`;
  els.tooltip.hidden = false;
  const left = Math.min(window.innerWidth - 280, event.clientX + 14);
  els.tooltip.style.left = `${Math.max(8, left)}px`;
  els.tooltip.style.top = `${Math.max(8, event.clientY - 70)}px`;
}
function hideTooltip() { els.tooltip.hidden = true; }
function formatDate(value) { return new Intl.DateTimeFormat("de-DE").format(new Date(`${value}T12:00:00`)); }
function formatTimestamp(value) {
  return new Intl.DateTimeFormat("de-DE", {
    weekday: "long", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short"
  }).format(value instanceof Date ? value : new Date(value));
}
function dataImportStamp() {
  return state.data?.updatedAt ? formatTimestamp(state.data.updatedAt) : `${formatDate(state.data.updated)} · Uhrzeit nicht verfügbar`;
}

function outputDataNote() {
  const notes = dataNotes(state.regions);
  if (!notes.length) return "";
  return " · " + (notes.length === 1 ? notes[0] : "Abweichender Datenstand in " + notes.length + " Bereichen");
}
function exportFileKey() {
  const code = configurationCode();
  return code.length <= 170 ? code : state.data.updated + "-" + code.split(".")[0];
}
function footerCodeFit(width) {
  return (configurationCode().length + 60) * 7 > width ? { textLength: width, lengthAdjust: "spacingAndGlyphs" } : {};
}

function newestProjectsFirst(projects) {
  const timestamp = project => Date.parse(project.updated_at || project.created_at || "") || 0;
  return [...projects].sort((left, right) => timestamp(right) - timestamp(left) || (left.slot || 0) - (right.slot || 0));
}

async function loadProjects() {
  const list = document.querySelector("#report-project-list");
  if (!list) return;
  const owner = currentReportIdentity;
  list.replaceChildren();
  const result = await reportRequest("/projects");
  if (owner !== currentReportIdentity) return;
  const projects = newestProjectsFirst(result.projects || []);
  if (!projects.length) {
    const empty = document.createElement("p");
    empty.className = "report-empty";
    empty.textContent = "Noch keine gespeicherten Projekte.";
    list.append(empty);
    return projects;
  }
  projects.forEach(project => {
    const row = document.createElement("div");
    row.className = "report-project-row";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "report-project-button";
    const title = document.createElement("strong");
    title.textContent = project.title;
    const detail = document.createElement("span");
    detail.textContent = project.detail;
    const meta = document.createElement("small");
    meta.textContent = formatTimestamp(project.updated_at);
    meta.title = project.configuration;
    button.append(title, detail, meta);
    button.addEventListener("click", async () => {
      try {
        if (!await openProjectConfiguration(project.configuration, project.poll_selection, project.settings)) return;
        els.inputCode.value = project.configuration;
        document.querySelector("#report-dialog").classList.remove("project-picker-dialog", "startup-project-dialog");
        document.querySelector("#report-dialog").close();
      } catch (error) { document.querySelector("#project-code-message").textContent = error.message; }
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "report-project-delete";
    remove.setAttribute("aria-label", `Projekt ${project.title} löschen`);
    remove.setAttribute("title", "Projekt löschen");
    remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5"/></svg>';
    remove.addEventListener("click", async () => {
      if (!await confirmProjectDeletion()) return;
      remove.disabled = true;
      try {
        await reportRequest(`/projects/${encodeURIComponent(project.id)}`, { method: "DELETE" });
        await loadProjects();
      } catch (error) {
        remove.disabled = false;
        document.querySelector("#project-code-message").textContent = error.message;
      }
    });
    row.append(button, remove);
    list.append(row);
  });
  return projects;
}

async function saveCurrentProject(projectName = "", selectedSlot = 0, projects = null) {
  if (!currentReportRole || !state.data) throw new Error("Bitte zuerst anmelden.");
  const owner = currentReportIdentity;
  const payload = {
    configuration: configurationCode(),
    pollSelection: savedPollSelection(),
    settings: captureSettingsSnapshot(),
    slot: selectedSlot,
    title: projectName.trim().slice(0, 100) || "Unbenannt",
    detail: document.querySelector("#chart-meta")?.textContent?.trim() || "Aktuelle Konfiguration"
  };
  if (!projects) ({ projects } = await reportRequest("/projects"));
  if (owner !== currentReportIdentity) return null;
  const target = projects.find(project => project.slot === selectedSlot);
  if (target) {
    if (await openProjectActionDialog({ title: "Projekt überschreiben?", choices: [{ value: "overwrite", label: "Überschreiben", danger: true }] }) !== "overwrite") return null;
    if (owner !== currentReportIdentity) return null;
    await reportRequest(`/projects/${encodeURIComponent(target.id)}`, { method: "PATCH", body: JSON.stringify(payload) });
  } else if (projects.length < 5) {
    await reportRequest("/projects", { method: "POST", body: JSON.stringify(payload) });
  } else throw new Error("Bitte einen vorhandenen Projektslot auswählen.");
  return payload.configuration;
}

function openProjectActionDialog({ title, message, choices = [], danger = false, showCancel = true }) {
  const dialog = document.createElement("dialog");
  dialog.className = "project-action-dialog";
  const form = document.createElement("form");
  form.method = "dialog";
  const heading = document.createElement("strong");
  heading.textContent = title;
  form.append(heading);
  if (message) {
    const copy = document.createElement("p");
    copy.textContent = message;
    form.append(copy);
  }
  const options = document.createElement("div");
  options.className = "project-action-options";
  choices.forEach(choice => {
    const button = document.createElement("button");
    button.type = "submit";
    button.value = choice.value;
    button.textContent = choice.label;
    if (choice.danger || danger) button.classList.add("danger");
    options.append(button);
  });
  if (showCancel) {
    const cancel = document.createElement("button");
    cancel.type = "submit";
    cancel.value = "";
    cancel.textContent = "Abbrechen";
    cancel.className = "project-action-cancel";
    cancel.autofocus = danger || choices.some(choice => choice.danger);
    options.append(cancel);
  }
  form.append(options);
  dialog.append(form);
  document.body.append(dialog);
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener("close", () => {
    const result = dialog.returnValue;
    dialog.remove();
    resolve(result);
  }, { once: true }));
}

function confirmGlobalSettingsOverwrite(title) {
  const dialog = document.createElement("dialog");
  dialog.className = "project-action-dialog";
  const form = document.createElement("form");
  form.method = "dialog";
  const heading = document.createElement("strong");
  heading.textContent = "Globales UI wirklich überschreiben?";
  const notice = document.createElement("p");
  notice.textContent = "„" + title + "“ ist der globale Standard für alle. Klicke zur Bestätigung nacheinander auf 1, 2 und 3.";
  const exit = document.createElement("button");
  exit.type = "button";
  exit.className = "panel-close";
  exit.setAttribute("aria-label", "Abbrechen");
  exit.textContent = "×";
  exit.addEventListener("click", () => dialog.close(""));
  const steps = document.createElement("div");
  steps.className = "settings-confirm-steps";
  const options = document.createElement("div");
  options.className = "project-action-options";
  const overwrite = document.createElement("button");
  overwrite.type = "submit"; overwrite.value = "overwrite"; overwrite.className = "danger";
  const cancel = document.createElement("button");
  cancel.type = "submit"; cancel.value = ""; cancel.textContent = "Abbrechen";
  let step = 0;
  let timer = null;
  let deadline = 0;
  const reset = () => {
    step = 0;
    deadline = 0;
    exit.hidden = false;
    clearInterval(timer);
    options.replaceChildren();
    steps.replaceChildren();
    for (let digit = 1; digit <= 3; digit += 1) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(digit);
      button.disabled = digit !== 1;
      button.addEventListener("click", () => {
        if (digit !== step + 1) return;
        step = digit;
        if (digit < 3) {
          button.disabled = true;
          steps.children[digit].disabled = false;
          steps.children[digit].focus();
          return;
        }
        steps.replaceChildren();
        exit.hidden = true;
        deadline = Date.now() + 10000;
        options.append(overwrite, cancel);
        const tick = () => {
          const remaining = Math.ceil((deadline - Date.now()) / 1000);
          if (remaining <= 0) { reset(); return; }
          overwrite.textContent = `Global überschreiben (${remaining})`;
        };
        tick();
        cancel.focus();
        timer = setInterval(tick, 200);
      });
      steps.append(button);
    }
  };
  const header = document.createElement("div");
  header.className = "settings-confirm-heading";
  header.append(heading, exit);
  form.append(header, notice, steps, options);
  dialog.append(form);
  document.body.append(dialog);
  reset();
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener("close", () => {
    clearInterval(timer);
    const result = dialog.returnValue === "overwrite" && Date.now() < deadline;
    dialog.remove();
    resolve(result);
  }, { once: true }));
}

function askPersonalSettingsOnLogin() {
  const dialog = document.createElement("dialog");
  dialog.className = "project-action-dialog";
  const form = document.createElement("form");
  form.method = "dialog";
  const heading = document.createElement("strong");
  heading.textContent = "Eigene Einstellungen verwenden?";
  const options = document.createElement("div");
  options.className = "project-action-options";
  const own = document.createElement("button"); own.type = "submit"; own.value = "own"; own.textContent = "Eigene verwenden";
  const current = document.createElement("button"); current.type = "submit"; current.value = "current"; current.textContent = "Aktuelle belassen";
  const remember = document.createElement("label");
  const checkbox = document.createElement("input"); checkbox.type = "checkbox";
  remember.append(checkbox, " Nicht erneut fragen");
  options.append(own, current);
  form.append(heading, options, remember);
  dialog.append(form);
  document.body.append(dialog);
  dialog.showModal();
  return new Promise(resolve => dialog.addEventListener("close", () => {
    const result = { own: dialog.returnValue === "own", remember: checkbox.checked && ["own", "current"].includes(dialog.returnValue) };
    dialog.remove();
    resolve(result);
  }, { once: true }));
}

function chooseProjectToOverwrite(projects) {
  return openProjectActionDialog({
    title: "Projekt überschreiben",
    message: "Es bestehen bereits fünf Projekte. Welches bestehende Projekt soll überschrieben werden?",
    choices: projects.map(project => ({ value: project.id, label: project.title }))
  });
}

function confirmProjectDeletion() {
  return openProjectActionDialog({
    title: "Dieses Projekt Löschen?",
    choices: [{ value: "delete", label: "Löschen", danger: true }]
  }).then(result => result === "delete");
}

async function askProjectName() {
  const dialog = document.querySelector("#project-name-dialog");
  const input = document.querySelector("#project-name-input");
  const owner = currentReportIdentity;
  const { projects } = await reportRequest("/projects");
  if (owner !== currentReportIdentity) return null;
  const slots = document.querySelector("#project-save-slot");
  renderSaveSlots(slots, projects, 5, (slot, saved) => saved?.title || `Freier Platz ${slot}`);
  input.value = "";
  dialog.returnValue = "";
  dialog.showModal();
  requestAnimationFrame(() => input.focus());
  return new Promise(resolve => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "save" ? { name: input.value, slot: Number(slots.querySelector('[aria-pressed="true"]').value), projects } : null), { once: true });
  });
}

function renderSaveSlots(slots, entries, limit, label) {
  slots.replaceChildren();
  const firstFree = Array.from({ length: limit }, (_, index) => index + 1).find(slot => !entries.some(item => item.slot === slot)) || 1;
  for (let slot = 1; slot <= limit; slot += 1) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "settings-save-slot-button";
    button.value = String(slot);
    button.textContent = label(slot, entries.find(item => item.slot === slot));
    button.setAttribute("aria-pressed", String(slot === firstFree));
    button.addEventListener("click", () => {
      slots.querySelectorAll("button").forEach(item => item.setAttribute("aria-pressed", String(item === button)));
    });
    slots.append(button);
  }
}

async function openProjectConfiguration(configuration, pollSelection = null, projectSettings = null) {
  const decoded = decodeProjectCode(configuration);
  const imported = projectSettings ? sanitizeSettingsSnapshot(projectSettings) : decoded.settings;
  const changed = personalSettingsDiffer(imported);
  let choice = "all";
  if (changed) {
    choice = await openProjectActionDialog({ title: "Was soll geöffnet werden?", choices: [{ value: "data", label: "Daten" }, { value: "all", label: "Daten + UI" }] });
    if (choice !== "data" && choice !== "all") return false;
  }
  applyDecodedProject(decoded, { nativeLayout: true, settings: choice === "all" ? imported : null, pollSelection });
  projectSettingsSnapshot = !projectSettings || changed ? imported : null;
  renderSettingsSlots();
  return true;
}

function applyConfigurationCode(text, options) {
  const decoded = decodeProjectCode(text);
  applyDecodedProject(decoded, options);
  return decoded.settings;
}

// Decoding is deliberately side-effect free. The same reader is used for
// settings-only imports, share URLs and the project confirmation dialog.
function decodeProjectCode(text, { settingsOnly = false } = {}) {
  if (!PROJECT_CODE_PATTERN.test(text)) throw new Error("Bitte einen gültigen Code eingeben.");
  const [legacy, suffix] = text.split(".");
  const { exportFormat, ...source } = decodeProjectExtras(suffix);
  const calendar = legacy.length >= 21 ? decodeCalendarConfiguration(legacy.slice(-8)) : { mode: "current", dates: [null, null, null] };
  const baseCode = legacy.length >= 21 ? legacy.slice(0, -8) : legacy;
  const partyUniverse = Object.keys(PARTY_META);
  const partyCount = orderedChoiceCount(partyUniverse.length);
  const regionCount = orderedChoiceCount(state.data.regions.length);
  let value = base62Decode(baseCode);
  const legacySpace = regionCount * partyCount * 7n;
  const modeValue = value / legacySpace;
  const mode = Number(modeValue & 0xffffffffn);
  if (modeValue >= (1n << 54n)) throw new Error("Dieser Code gehört nicht zu einer gültigen Konfiguration.");
  value %= legacySpace;
  const pollMask = Number(value % 7n) + 1;
  value /= 7n;
  const partyRank = value % partyCount;
  const regionRank = value / partyCount;
  if (regionRank >= regionCount) throw new Error("Dieser Code gehört nicht zu einer gültigen Konfiguration.");
  return {
    // An unextended code has the project's default file format. Settings-only
    // imports leave unspecified fields alone, as they did for legacy codes.
    settings: settingsFromMode(modeValue, exportFormat ?? (settingsOnly ? undefined : "pdf")),
    selection: { ...source, mode: calendar.mode, dateLabels: calendar.dates },
    mobileView: Boolean(mode & 2), electionDates: !(mode & 32),
    data: {
      averageMode: Boolean(mode & 1), groupBy: mode & 4 ? "region" : "party",
      stackUnselected: Boolean(modeValue & (1n << 34n)),
      regions: new Set(unrankOrdered(regionRank, state.data.regions)),
      parties: modeValue & (1n << 36n) ? new Set() : new Set(unrankOrdered(partyRank, partyUniverse)),
      otherParties: new Set(Object.keys(OTHER_PARTIES).filter((party, index) => Boolean(modeValue & (1n << BigInt(37 + index))))),
      selectedPollRanks: new Set([0, 1, 2].filter(rank => pollMask & (1 << rank)))
    }
  };
}

function applyDecodedProject(decoded, { nativeLayout = false, settings = decoded.settings, pollSelection = null } = {}) {
  const selection = pollSelection || decoded.selection;
  if (selection.dateLabels?.some(date => date && !validPollDate(date, CONFIG_LAST_DAY))) {
    throw new Error("Ungültiges Datum im Projekt.");
  }
  // Check whether the project can still be shared before changing the view.
  encodeProjectExtras(selection, settings?.output?.exportFormat);
  Object.assign(state, decoded.data);
  if (settings) {
    state.mobileView = nativeLayout ? startsMobile : decoded.mobileView;
    state.electionDates = !state.mobileView && decoded.electionDates;
    document.querySelector("#chart-view-settings").hidden = state.mobileView || document.body.classList.contains("view-fullscreen-active");
  }
  document.querySelector("#average-mode").checked = state.averageMode;
  document.querySelector("#tab-average-switch").checked = state.averageMode;
  els.mobileView.checked = state.mobileView;
  els.electionDates.checked = state.electionDates;
  const remainingInput = document.querySelector("[data-stack-unselected]");
  if (remainingInput) remainingInput.checked = state.stackUnselected;
  els.regions.querySelectorAll("input").forEach(input => input.checked = state.regions.has(input.value));
  els.parties.querySelectorAll('input[name="party"]').forEach(input => input.checked = state.parties.has(input.value));
  document.querySelectorAll('input[name="other-party"]:not([data-stack-unselected])').forEach(input => input.checked = state.otherParties.has(input.value));
  restoreSavedPollSelection(selection);
  if (settings) applySettingsSnapshot(settings);
  else render(false);
}

function cloneChartForFileOutput() {
  render(false, true);
  try {
    const clone = els.chart.cloneNode(true);
    const theme = chartThemePalette();
    const themeGradient = svgEl("linearGradient", { id: "chart-theme-base", x1: "0", y1: "0", x2: "1", y2: "1" });
    appendThemeGradientStops(themeGradient, theme);
    clone.querySelector("defs")?.append(themeGradient);
    clone.insertBefore(svgEl("rect", { width: "100%", height: "100%", fill: "url(#chart-theme-base)" }), clone.children[1] || null);
    const sourceBarEdges = [...els.chart.querySelectorAll(".bar, .bar-glow, .bar-side, .bar-top, .bar-stack path")];
    [...clone.querySelectorAll(".bar, .bar-glow, .bar-side, .bar-top, .bar-stack path")].forEach((edge, index) => {
      const width = Number.parseFloat(getComputedStyle(sourceBarEdges[index]).strokeWidth);
      // Keep file edges at their existing 70% baseline, independent of the
      // live chart's new 80% baseline.
      if (Number.isFinite(width)) edge.style.strokeWidth = `${width * (.7 / .8)}px`;
    });
    const sourceTexts = [...els.chart.querySelectorAll("text")];
    [...clone.querySelectorAll("text")].forEach((text, index) => {
      const computed = getComputedStyle(sourceTexts[index]);
      text.style.fontFamily = computed.fontFamily;
      text.style.fontSize = computed.fontSize;
      text.style.fontWeight = computed.fontWeight;
      text.style.fontStyle = computed.fontStyle;
      text.style.letterSpacing = computed.letterSpacing;
    });
    return applySvgTheme(clone);
  }
  finally { render(false, false, true); }
}

async function exportChartImage(format = "jpeg") {
  const isPng = format === "png";
  const formatLabel = isPng ? "PNG" : "JPEG";
  els.exportMessage.textContent = `${formatLabel} wird erstellt …`;
  const clone = prepareChartExport3d(cloneChartForFileOutput());
  const viewBox = els.chart.viewBox.baseVal;
  const selectedRegions = [...state.regions];
  const selectedParties = [...state.parties];
  const selectedPollRecords = selectedRegions.flatMap(region => selectedPollEntries(region).map(({ rank }) => (state.data.polls[region] || [])[rank]).filter(Boolean));
  const selectedPolls = selectedRegions.flatMap(region => selectedPollEntries(region).map(({ slot, rank }) => {
    const poll = (state.data.polls[region] || [])[rank];
    return poll ? `${state.fullRegionNames ? region : REGION_CODES[region]} · ${pollSelectionLabel(slot, rank)} · ${poll.institute} · ${formatDate(poll.date)}${poll.client ? ` · ${poll.client}` : ""}` : null;
  }).filter(Boolean));
  const partyColumns = selectedParties.length > 5 ? 2 : 1;
  const regionColumns = selectedRegions.length > 8 ? 2 : 1;
  const pollColumns = selectedPolls.length > 10 ? 2 : 1;
  const legendRows = Math.max(
    Math.ceil(selectedParties.length / partyColumns),
    Math.ceil(selectedRegions.length / regionColumns),
    Math.ceil(selectedPolls.length / pollColumns)
  );
  const exportBarCount = selectedParties.length * (state.averageMode ? selectedRegions.length : selectedPolls.length);
  const headerScale = Math.min(2.2, Math.max(1, exportBarCount / 22));
  const headerOffsetY = 50;
  const headerHeight = Math.max(150, 100 + legendRows * 10) * headerScale;
  const footerHeight = 66;
  const documentWidth = Math.max(1600, viewBox.width);
  const documentHeight = headerHeight + viewBox.height + footerHeight;
  const exportHeight = 2160;
  const exportWidth = Math.min(16000, Math.max(1728, Math.round(exportHeight * documentWidth / documentHeight)));
  const documentSvg = svgEl("svg", {
    xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${documentWidth} ${documentHeight}`,
    width: exportWidth, height: exportHeight
  });
  const css = [...document.styleSheets].flatMap(sheet => { try { return [...sheet.cssRules].map(rule => rule.cssText); } catch { return []; } }).join("\n");
  const style = svgEl("style");
  style.textContent = `svg, text { font-family: ${getComputedStyle(document.body).fontFamily}; }\n${css}`;
  const theme = chartThemePalette();
  const documentBackground = svgEl("linearGradient", { id: "document-theme-base", x1: "0", y1: "0", x2: "1", y2: "1" });
  appendThemeGradientStops(documentBackground, theme);
  const documentDefs = svgEl("defs"); documentDefs.append(documentBackground);
  documentSvg.append(style, documentDefs, svgEl("rect", { x: 0, y: 0, width: documentWidth, height: documentHeight, fill: "url(#document-theme-base)" }));

  const addText = (text, attrs = {}) => {
    const node = svgEl("text", { fill: "#f4f8ff", ...attrs });
    node.textContent = text;
    documentSvg.append(node);
    return node;
  };
  const headerGroup = svgEl("g", { transform: `scale(${headerScale})` });
  documentSvg.append(headerGroup);
  const addHeaderText = (text, attrs = {}) => {
    const node = svgEl("text", { fill: "#f4f8ff", ...attrs });
    node.textContent = text;
    headerGroup.append(node);
    return node;
  };
  const now = new Date();
  const secondStamp = new Intl.DateTimeFormat("de-DE", {
    weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short"
  }).format(now);
  const headerX = 18;
  addHeaderText("Sonntagsfragen", { x: headerX, y: 66 + headerOffsetY, style: "font-family: Georgia, serif", "font-size": 64, "font-weight": 500, "letter-spacing": "-.06em" });
  const creator = addHeaderText("", { x: headerX + 108, y: 84 + headerOffsetY, "text-anchor": "middle", fill: "#7f95b2", "font-size": 6.5, "font-weight": 400, "letter-spacing": ".04em", style: 'font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' });
  const creatorPrefix = svgEl("tspan");
  creatorPrefix.textContent = "visualizer by ";
  const creatorName = svgEl("tspan", { fill: "#b9dff1", "font-weight": 800 });
  creatorName.textContent = "charavision";
  creator.append(creatorPrefix, creatorName);
  clone.setAttribute("x", (documentWidth - viewBox.width) / 2);
  clone.setAttribute("y", headerHeight);
  clone.setAttribute("width", viewBox.width);
  clone.setAttribute("height", viewBox.height);
  documentSvg.append(clone);

  const addLegendSection = (x, width, title, items, columns = 1, swatches = false) => {
    addHeaderText(title, { x, y: 27 + headerOffsetY, fill: chartHeadingColor(), "font-size": 11, "font-weight": 800, "letter-spacing": ".08em" });
    const rows = Math.ceil(items.length / columns);
    const columnWidth = width / columns;
    items.forEach((item, index) => {
      const column = Math.floor(index / rows);
      const row = index % rows;
      const itemX = x + column * columnWidth;
      const y = 43 + headerOffsetY + row * 10;
      if (swatches) headerGroup.append(svgEl("rect", { x: itemX, y: y - 6, width: 3, height: 7, fill: state.barColors ? PARTY_META[item].color : "#7d8794" }));
      addHeaderText(swatches ? partyDisplayLabelForPolls(item, selectedPollRecords) : item, { x: itemX + (swatches ? 7 : 0), y, fill: "#dce8f7", "font-size": 7 });
    });
  };
  if (state.showLabels) {
    addLegendSection(700, 145, "PARTEIEN", selectedParties, partyColumns, true);
    addLegendSection(865, 235, "PARLAMENTE", selectedRegions.map(region => state.fullRegionNames ? region : REGION_CODES[region]), regionColumns);
  }
  addLegendSection(1120, 460, "UMFRAGEDATEN", selectedPolls, pollColumns);

  const footerCenter = documentWidth / 2;
  const footerY = headerHeight + viewBox.height + 8;
  addText(`${configurationCode()} · ${currentOutputPlatformLabel()} · ${secondStamp}`, { ...footerCodeFit(footerCenter * 2 - 100), x: footerCenter, y: footerY, "text-anchor": "middle", fill: "#a8bfd9", "font-size": 9 });
  addText(`Quelle: Wahlrecht.de · Datenimport: ${dataImportStamp()}${outputDataNote()}`, { x: footerCenter, y: footerY + 15, "text-anchor": "middle", fill: "#8fa6c1", "font-size": 8 });
  addText("© 2026 charavision", { x: footerCenter, y: footerY + 30, "text-anchor": "middle", fill: "#dce8f7", "font-size": 8, "font-weight": 700 });

  applySvgTheme(documentSvg);
  const rootStyle = getComputedStyle(document.documentElement);
  let source = new XMLSerializer().serializeToString(documentSvg).replace(/var\((--[\w-]+)\)/g, (_, name) => rootStyle.getPropertyValue(name).trim());
  const blobUrl = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image();
    image.src = blobUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = exportWidth;
    canvas.height = exportHeight;
    const context = canvas.getContext("2d");
    context.fillStyle = theme.dark;
    context.fillRect(0, 0, exportWidth, exportHeight);
    context.filter = displayColorFilter();
    context.drawImage(image, 0, 0, exportWidth, exportHeight);
    const imageBlob = await new Promise((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("Die Bildgröße konnte nicht verarbeitet werden.")),
      isPng ? "image/png" : "image/jpeg", isPng ? undefined : .94
    ));
    await downloadBlob(imageBlob, `sonntagsfragen-${exportFileKey()}.${isPng ? "png" : "jpg"}`);
    els.exportMessage.textContent = `${exportWidth} × ${exportHeight} Pixel`;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

function a4ExportClusters() {
  const regions = [...state.regions];
  const parties = [...state.parties];
  if (!parties.length || !regions.length) return [];
  const { series } = selectedPollSeries();
  const clusters = state.groupBy === "region" ? regions.map(region => ({
    title: `${region} (${REGION_CODES[region]})`,
    bars: parties.flatMap(party => series.filter(item => item.region === region).map(item => ({ party, item })))
  })) : parties.map(party => ({
    title: party === "CDU/CSU" && regions.length === 1
      ? partyDisplayLabel(party, regions[0])
      : partyDisplayLabelForPolls(party, series.map(item => item.poll)),
    bars: series.map(item => ({ party, item }))
  }));
  clusters.forEach(cluster => { cluster.empty = !cluster.bars.some(({ party, item }) => displayedPartyValue(party, item.poll.values) > 0); });
  return state.hideEmptyClusters ? clusters.filter(cluster => !cluster.empty) : clusters;
}

function a4LayoutFor(clusters) {
  const layout = a4GridFor(clusters);
  if (layout.sharedPollLegend || layout.capacity === 1 || state.groupBy !== "party") return layout;
  // Budget the tallest inline legend before slicing pages, including the last, partial page.
  const { tileWidth, tileHeight } = a4GridGeometry(layout);
  const labelSpace = state.fullRegionNames ? Math.max(38, ...[...state.regions].flatMap(region => region.split(/(?<=-)/).map(part => part.length * 5.3))) : 38;
  const minPlotHeight = 100;
  const needsLegendTile = clusters.some(cluster => {
    const groups = a4PollLegendGroups(cluster.bars);
    const noteRows = a4LegendRows(groups, tileWidth - 52);
    return tileHeight - 62 - a4LegendSpace(59 + labelSpace, noteRows, false) < minPlotHeight;
  });
  return needsLegendTile ? { ...layout, capacity: layout.capacity - 1, sharedPollLegend: true } : layout;
}

function a4GridFor(clusters) {
  const largestCluster = Math.max(0, ...clusters.map(cluster => cluster.bars.length));
  const forcedLandscape = state.a4Orientation === "landscape";
  const forcedPortrait = state.a4Orientation === "portrait" || (state.a4Orientation === "auto" && state.a4DiagramFormat === "1x3");
  const landscape = forcedLandscape || (!forcedPortrait && largestCluster > 34);
  const selectedFormat = state.a4DiagramFormat === "1x3" && landscape ? "1x2" : state.a4DiagramFormat;
  if (selectedFormat !== "auto") {
    const dimensions = landscape ? { width: 1754, height: 1240 } : { width: 1240, height: 1754 };
    const formats = {
      "1x1": { columns: 1, rows: 1, capacity: 1, maxBars: 51 },
      "1x2": { columns: 1, rows: 2, capacity: 2, maxBars: 34 },
      "1x3": { columns: 1, rows: 3, capacity: 3, maxBars: 34 },
      "2x2": { columns: 2, rows: 2, capacity: 4, maxBars: 17 },
      "2x3": { columns: landscape ? 3 : 2, rows: landscape ? 2 : 3, capacity: 5, maxBars: 17, sharedPollLegend: true }
    };
    return { ...dimensions, ...formats[selectedFormat], landscape, diagramFormat: selectedFormat };
  }
  if (landscape) {
    if (largestCluster > 34) return { width: 1754, height: 1240, columns: 1, rows: 2, capacity: 2, landscape: true };
    return { width: 1754, height: 1240, columns: 3, rows: 2, capacity: 5, landscape: true, sharedPollLegend: true };
  }
  if (largestCluster > 34) return { width: 1240, height: 1754, columns: 1, rows: 2, capacity: 1, landscape: false, splitLargeCluster: true };
  if (largestCluster > 17) return { width: 1240, height: 1754, columns: 1, rows: state.fullRegionNames ? 3 : 4, capacity: state.fullRegionNames ? 3 : 4, landscape: false };
  return { width: 1240, height: 1754, columns: 2, rows: state.fullRegionNames ? 3 : 4, capacity: state.fullRegionNames ? 6 : 8, landscape: false };
}

function a4GridGeometry(layout, rows = layout.rows) {
  const gapX = 18, gapY = 18, left = 42;
  const standardTop = Math.max(layout.landscape ? 265 : 300, 186 + Math.ceil(state.regions.size / 3) * 12);
  const top = layout.splitLargeCluster ? Math.max(245, standardTop - 42) : standardTop;
  const tileWidth = (layout.width - left * 2 - gapX * (layout.columns - 1)) / layout.columns;
  const naturalTileHeight = (layout.height - top - 100 - gapY * (rows - 1)) / rows;
  const tileHeight = layout.splitLargeCluster ? naturalTileHeight * .92 : naturalTileHeight;
  return { gapX, gapY, left, top, tileWidth, tileHeight };
}

function a4PollLegendGroups(bars) {
  // Party bars on the same page can refer to the same poll or average.
  const items = [...new Set(bars.map(bar => bar.item))];
  if (state.averageMode) {
    const sources = items.flatMap(item => item.poll.sourcePolls.map(poll => ({ region: item.region, poll })));
    return sources.length ? [{ label: "Verwendete Umfragen", noSwatch: true, items: sources }] : [];
  }
  return [...state.selectedPollRanks].sort().map(slot => ({
    label: pollSelectionLabel(slot, state.pollRankOverrides[slot] ?? slot, true),
    fill: [.68, .34, .14][slot], stroke: [1, .7, .4][slot],
    items: items.filter(item => item.rank === slot)
  })).filter(group => group.items.length);
}

function a4LegendColumns(width, count) {
  return Math.max(1, Math.min(count, Math.floor(width / 165)));
}

function a4LegendRows(groups, width) {
  // Groups sit side by side, so only the tallest one determines the vertical space.
  return Math.max(0, ...groups.map(group => Math.ceil(group.items.length / a4LegendColumns(width / groups.length, group.items.length))));
}

function a4LegendSpace(offset, rows, shared) {
  return shared ? offset + 28 : Math.max(160, offset + 46 + rows * 11);
}

function fitA4ClustersToLayout(clusters, layout) {
  if (!layout.maxBars) return clusters;
  return clusters.flatMap(cluster => {
    if (cluster.bars.length <= layout.maxBars) return [cluster];
    const parts = Math.ceil(cluster.bars.length / layout.maxBars);
    return Array.from({ length: parts }, (_, index) => ({
      ...cluster,
      title: index ? `${cluster.title} · ${index + 1}/${parts}` : cluster.title,
      bars: cluster.bars.slice(index * layout.maxBars, (index + 1) * layout.maxBars),
      legendBars: cluster.bars
    }));
  });
}

function updateExportSummary() {
  if (!state.data || !els.exportSummary) return;
  const clusters = a4ExportClusters();
  const layout = a4LayoutFor(clusters);
  const fittedClusters = fitA4ClustersToLayout(clusters, layout);
  const pages = Math.ceil(fittedClusters.length / layout.capacity);
  els.exportSummary.textContent = `${fittedClusters.length} ${fittedClusters.length === 1 ? "Diagramm" : "Diagramme"} auf ${pages} ${pages === 1 ? "Seite" : "Seiten"}`;
}

function a4BarWidthForSlot(slot) {
  const standard = Math.max(2, Math.min(34, slot * .68));
  return state.outputBarWidth === "adapted" && slot > 50
    ? Math.max(standard, Math.min(96, slot * .8))
    : standard;
}

function buildA4Page(clusters, pageNumber, pageCount, layout) {
  const { width, height, columns } = layout;
  const rows = layout.sharedPollLegend
    ? layout.rows
    : pageCount > 1
      ? layout.rows
      : Math.max(1, Math.min(layout.rows, Math.ceil(clusters.length / columns)));
  const page = svgEl("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${width} ${height}`, width, height });
  const theme = chartThemePalette();
  const defs = svgEl("defs");
  const pageBase = svgEl("linearGradient", { id: "page-base", x1: "0", y1: "0", x2: "1", y2: "1" });
  appendThemeGradientStops(pageBase, theme);
  const pageGlow = svgEl("radialGradient", { id: "page-glow", cx: "50%", cy: "28%", r: "68%" });
  pageGlow.append(svgEl("stop", { offset: "0", "stop-color": theme.glow, "stop-opacity": ".28" }), svgEl("stop", { offset: ".58", "stop-color": theme.glowMiddle, "stop-opacity": ".12" }), svgEl("stop", { offset: "1", "stop-color": theme.dark, "stop-opacity": "0" }));
  const pageBarShadow = svgEl("filter", { id: "page-bar-shadow", x: "-80%", y: "-500%", width: "260%", height: "1100%" });
  pageBarShadow.append(svgEl("feGaussianBlur", { stdDeviation: 3.2 }));
  defs.append(pageBase, pageGlow, pageBarShadow);
  if (!state.barNeon) defs.innerHTML += Object.keys(PARTY_META).map((party, index) => nonNeonBarDefinition(party, `matte-export-${index}`)).join("");
  if (state.barNeon) defs.innerHTML += Object.keys(PARTY_META).map((party, index) => neonBarDefinitions(party, `glass-export-${index}`, `glow-export-${index}`)).join("");
  page.append(defs);
  page.append(svgEl("rect", { width, height, fill: "url(#page-base)" }));
  page.append(svgEl("rect", { width, height, fill: "url(#page-glow)" }));
  const text = (value, attrs = {}) => { const node = svgEl("text", { fill: "#f4f8ff", style: 'font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', ...attrs }); node.textContent = value; page.append(node); return node; };
  const now = new Date();
  const minuteStamp = new Intl.DateTimeFormat("de-DE", {
    weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
  }).format(now);
  const landscapeHeader = width > 1400;
  const brandSize = landscapeHeader ? 118 : 84;
  const brandY = landscapeHeader ? 128 : 102;
  text("Sonntagsfragen", { x: 42, y: brandY, style: "font-family: Georgia, serif", "font-size": brandSize, "font-weight": 500, "letter-spacing": "-.06em" });
  const creator = text("", { x: 42 + brandSize * 1.55, y: brandY + brandSize * .2, "text-anchor": "middle", fill: "#7f95b2", "font-size": brandSize * .096, "font-weight": 400, "letter-spacing": ".04em" });
  const creatorPrefix = svgEl("tspan"); creatorPrefix.textContent = "visualizer by ";
  const creatorName = svgEl("tspan", { fill: "#b9dff1", "font-weight": 800 }); creatorName.textContent = "charavision";
  creator.append(creatorPrefix, creatorName);
  const introY = brandY + brandSize * .48;
  text("Die aktuellen Sonntagsfragen von Bund & Ländern im Vergleich.", { x: 42, y: introY, fill: "#8fa6c1", "font-size": landscapeHeader ? 20 : 15, "font-weight": 400 });
  const selectedRegions = [...state.regions], selectedParties = [...state.parties];
  const headerLegend = (x, y, title, items, columns, columnWidth, colorItems = false) => {
    text(title, { x, y, fill: chartHeadingColor(), "font-size": 12, "font-weight": 800, "letter-spacing": ".06em" });
    const rows = Math.ceil(items.length / columns);
    items.forEach((item, index) => {
      const column = Math.floor(index / rows), row = index % rows, itemX = x + column * columnWidth, itemY = y + 19 + row * 12;
      if (colorItems) page.append(svgEl("rect", { x: itemX, y: itemY - 6, width: 4, height: 7, fill: getComputedStyle(document.documentElement).getPropertyValue(PARTY_META[item].color.match(/--[\w-]+/)?.[0] || "").trim() || PARTY_META[item].glow }));
      text(item, { x: itemX + (colorItems ? 8 : 0), y: itemY, fill: "#dce8f7", "font-size": 10.7 });
    });
  };
  const partyX = landscapeHeader ? 900 : 650;
  const rightLegendWidth = width - partyX - 42;
  const partyY = 54;
  text("PARTEIEN", { x: partyX, y: partyY, fill: chartHeadingColor(), "font-size": 12, "font-weight": 800, "letter-spacing": ".06em" });
  const partySlot = rightLegendWidth / Math.max(1, selectedParties.length);
  selectedParties.forEach((party, index) => {
    const itemX = partyX + index * partySlot;
    page.append(svgEl("rect", { x: itemX, y: partyY + 11, width: 4, height: 9, fill: getComputedStyle(document.documentElement).getPropertyValue(PARTY_META[party].color.match(/--[\w-]+/)?.[0] || "").trim() || PARTY_META[party].glow }));
    const partyPolls = clusters.flatMap(cluster => cluster.bars.filter(bar => bar.party === party).map(bar => bar.item.poll));
    text(partyDisplayLabelForPolls(party, partyPolls), { x: itemX + 8, y: partyY + 20, fill: "#dce8f7", "font-size": 10.7 });
  });
  const regionsY = partyY + 70;
  headerLegend(partyX, regionsY, "PARLAMENTE", selectedRegions.map(region => `${region} (${REGION_CODES[region]})`), 3, rightLegendWidth / 3);
  const regionLegendRows = Math.ceil(selectedRegions.length / 3);
  if (state.showSinceElection) text(state.changeMode === "development" ? (state.averageMode ? "* = Ø Änderung zur jeweiligen Vorgängerumfrage" : "* = Änderung zur vorherigen passenden Umfrage") : "* = Differenz seit der letzten Wahl", { x: partyX, y: regionsY + 31 + regionLegendRows * 12, fill: "#8fa6c1", "font-size": 8 });
  const { gapX, gapY, left, top, tileWidth, tileHeight } = a4GridGeometry(layout, rows);
  text(`Gruppiert nach ${state.groupBy === "party" ? "Partei" : "Parlament"}${state.averageMode ? " · Durchschnitt" : ""}`, { x: 42, y: top - 24, fill: chartHeadingColor(), "font-size": 18, "font-weight": 800 });
  const drawLegend = (groups, x, y, width, showSources = true) => {
    const groupWidth = width / Math.max(1, groups.length);
    groups.forEach((group, index) => {
      const groupX = x + index * groupWidth;
      const indent = group.noSwatch ? 0 : 24;
      if (!group.noSwatch) page.append(svgEl("rect", { x: groupX, y: y - 8, width: 18, height: 9, rx: 1, fill: "#dce8f7", "fill-opacity": group.fill, stroke: "#dce8f7", "stroke-opacity": group.stroke, "stroke-width": 1 }));
      const headingSize = Math.min(9.33, (groupWidth - indent - 6) / (group.label.length * .6));
      text(group.label, { x: groupX + indent, y, fill: "#8fa6c1", "font-size": headingSize, "font-weight": 700 });
      if (!showSources) return;
      const columns = a4LegendColumns(groupWidth, group.items.length);
      const rows = Math.ceil(group.items.length / columns);
      const columnWidth = groupWidth / columns;
      group.items.forEach(({ region, poll }, noteIndex) => {
        const note = `${REGION_CODES[region]} · ${poll.institute} · ${formatDate(poll.date)}`;
        const noteX = groupX + Math.floor(noteIndex / rows) * columnWidth;
        const noteY = y + 15 + (noteIndex % rows) * 11;
        const noteSize = Math.min(9.33, (columnWidth - 8) / (note.length * .56));
        text(note, { x: noteX, y: noteY, fill: "#9bb0c9", "font-size": noteSize });
      });
    });
  };
  const allValues = clusters.flatMap(cluster => cluster.bars.map(({ party, item }) => displayedPartyValue(party, item.poll.values)));
  const yMax = Math.max(50, Math.ceil(Math.max(0, ...allValues) / 10) * 10);
  const rootStyle = getComputedStyle(document.documentElement);
  clusters.forEach((cluster, index) => {
    const column = index % columns, row = Math.floor(index / columns);
    const x = left + column * (tileWidth + gapX), y = top + row * (tileHeight + gapY);
    text(cluster.title, { x: x + 16, y: y + 27, fill: "#dce8f7", "font-size": 18, "font-weight": 800 });
    const newestClusterPoll = cluster.bars.map(bar => bar.item.poll).filter(Boolean).sort((left, right) => String(right.date).localeCompare(String(left.date)))[0];
    const clusterStamp = state.pollTimeMode === "current"
      ? minuteStamp
      : `${newestClusterPoll ? formatDate(newestClusterPoll.date) : "–"} · (historisch)`;
    text(clusterStamp, { x: x + 16, y: y + 43, fill: "#8fa6c1", "font-size": 10.7 });
    const splitClusterRow = Boolean(layout.splitLargeCluster);
    const fullRowPlotWidth = tileWidth - 52;
    const legendBars = cluster.legendBars || cluster.bars;
    const pollLegendGroups = a4PollLegendGroups(cluster.bars);
    const noteRows = a4LegendRows(pollLegendGroups, fullRowPlotWidth);
    const labelRuns = [];
    let labelRunStart = 0;
    while (labelRunStart < cluster.bars.length) {
      const key = state.groupBy === "party" ? cluster.bars[labelRunStart].item.region : cluster.bars[labelRunStart].party;
      let labelRunEnd = labelRunStart;
      while (labelRunEnd + 1 < cluster.bars.length) {
        const nextKey = state.groupBy === "party" ? cluster.bars[labelRunEnd + 1].item.region : cluster.bars[labelRunEnd + 1].party;
        if (nextKey !== key) break;
        labelRunEnd += 1;
      }
      labelRuns.push({ key, count: labelRunEnd - labelRunStart + 1 });
      labelRunStart = labelRunEnd + 1;
    }
    const sparseHorizontalLabels = layout.splitLargeCluster || cluster.bars.length <= 2;
    const labelSlotCount = splitClusterRow ? 30 : Math.max(1, cluster.bars.length);
    const estimatedLabelSlot = fullRowPlotWidth / labelSlotCount;
    const labelFontSize = 9.33;
    const horizontalLabelFits = run => {
      if (sparseHorizontalLabels) return true;
      if (run.count < 3) return false;
      const parts = String(run.key).split(/(?<=-)/);
      const estimatedTextWidth = Math.max(...parts.map(part => part.length)) * labelFontSize * .58;
      const safetyGap = labelFontSize * .58 * 2.5;
      return estimatedLabelSlot * run.count >= estimatedTextWidth + safetyGap;
    };
    const maxVerticalLabelLength = state.groupBy === "party" && state.fullRegionNames && !sparseHorizontalLabels
      ? Math.max(0, ...labelRuns.filter(run => !horizontalLabelFits(run)).map(run => Math.max(...String(run.key).split(/(?<=-)/).map(part => part.length))))
      : 0;
    const regionLabelSpace = maxVerticalLabelLength ? maxVerticalLabelLength * 5.3 : 38;
    const pollLegendOffset = 59 + regionLabelSpace;
    const lowerLegendSpace = a4LegendSpace(pollLegendOffset, noteRows, layout.sharedPollLegend);
    const splitRowFraction = splitClusterRow && cluster.continuation ? Math.max(1, cluster.bars.length) / 30 : 1;
    const plot = { left: x + 40, right: splitClusterRow ? x + 40 + fullRowPlotWidth * splitRowFraction : x + tileWidth - 12, top: y + 62, bottom: y + tileHeight - lowerLegendSpace };
    if (state.showLut && state.showBackground) appendBackgroundWave(page, plot, `page-wave-${index}`);
    if (cluster.empty) {
      text("Keine Daten vorhanden", {
        x: (plot.left + plot.right) / 2,
        y: plot.top + (plot.bottom - plot.top) * .52,
        "text-anchor": "middle",
        fill: "#b9cbe0",
        "fill-opacity": .62,
        "font-size": 14,
        "font-weight": 700
      });
    }
    if (state.export3d && state.showLut && state.showBackground) {
      // One grid cell of Z depth, projected towards the same central
      // vanishing point that determines the direction of the bar faces.
      const gridCenter = (plot.left + plot.right) / 2;
      const gridDepth = Math.max(12, Math.min(22, (plot.bottom - plot.top) * .055));
      const backScale = .93;
      const backY = plot.bottom - gridDepth;
      const projectedX = gridX => gridCenter + (gridX - gridCenter) * backScale;
      const backLeft = projectedX(plot.left);
      const backRight = projectedX(plot.right);
      page.append(svgEl("path", {
        d: `M ${plot.left} ${plot.bottom} H ${plot.right} L ${backRight} ${backY} H ${backLeft} Z`,
        fill: "#16375b", "fill-opacity": .13, stroke: "none"
      }));
      const gridColumns = Math.max(4, Math.min(18, Math.round((plot.right - plot.left) / 55)));
      for (let gridIndex = 0; gridIndex <= gridColumns; gridIndex += 1) {
        const frontX = plot.left + (plot.right - plot.left) * gridIndex / gridColumns;
        page.append(svgEl("line", {
          x1: frontX, y1: plot.bottom, x2: projectedX(frontX), y2: backY,
          stroke: "#65b6ff", "stroke-opacity": .2, "stroke-width": .7
        }));
      }
      page.append(svgEl("line", {
        x1: backLeft, y1: backY, x2: backRight, y2: backY,
        stroke: "#65b6ff", "stroke-opacity": .28, "stroke-width": .8
      }));
    }
    if (state.showLut && yAxisMode !== "off") {
      page.append(svgEl("line", { x1: plot.left, x2: plot.left, y1: plot.top, y2: plot.bottom, stroke: "#9bb4d0", "stroke-opacity": .58, "stroke-width": 1.2 }));
      page.append(svgEl("line", { x1: plot.left, x2: plot.right, y1: plot.bottom, y2: plot.bottom, stroke: "#9bb4d0", "stroke-opacity": .58, "stroke-width": 1.2 }));
      [0, .5, 1].forEach(fraction => {
        const lineY = plot.bottom - fraction * (plot.bottom - plot.top);
        page.append(svgEl("line", { x1: plot.left, x2: plot.right, y1: lineY, y2: lineY, stroke: "#9bb4d0", "stroke-opacity": .2 }));
        text(`${Math.round(yMax * fraction)}`, { x: plot.left - 6, y: lineY + 4, "text-anchor": "end", fill: "#8fa6c1", "font-size": 10.7 });
      });
      const fiftyY = plot.bottom - Math.min(1, 50 / yMax) * (plot.bottom - plot.top) + 14;
      text("Werte in %", { x: (plot.left + plot.right) / 2, y: fiftyY, "text-anchor": "middle", fill: "#8fa6c1", "font-size": 10.7 });
    }
    if (cluster.empty) return;
    const exportBlockKey = ({ party, item }) => state.groupBy === "party" ? item.region : party;
    const exportBreaks = cluster.bars.slice(1).reduce((count, bar, barIndex) => count + (exportBlockKey(bar) !== exportBlockKey(cluster.bars[barIndex]) ? 1 : 0), 0);
    const slotCount = splitClusterRow ? 30 : Math.max(1, cluster.bars.length);
    const countExportBreaks = bars => bars.slice(1).reduce((count, bar, barIndex) => count + (exportBlockKey(bar) !== exportBlockKey(bars[barIndex]) ? 1 : 0), 0);
    const sharedExportBreaks = splitClusterRow
      ? Math.max(countExportBreaks(legendBars.slice(0, 30)), countExportBreaks(legendBars.slice(30)))
      : exportBreaks;
    const exportBlockGap = sharedExportBreaks ? Math.max(4, Math.min(10, fullRowPlotWidth * .008)) : 0;
    const slot = (fullRowPlotWidth - sharedExportBreaks * exportBlockGap) / slotCount;
    const barWidth = a4BarWidthForSlot(slot);
    const exportBarCenters = [];
    const otherPartyLinks = [];
    const otherPartyCards = [];
    const sonstigeBars = cluster.bars.filter(entry => entry.party === "Sonstige");
    const sonstigeTop = sonstigeBars.length ? Math.min(...sonstigeBars.map(entry => {
      const value = displayedPartyValue("Sonstige", entry.item.poll.values);
      return plot.bottom - value / yMax * (plot.bottom - plot.top);
    })) : 0;
    let passedExportBreaks = 0;
    cluster.bars.forEach(({ party, item }, barIndex) => {
      const value = Number(item.poll.values[party] || 0);
      const extraValue = party === "Sonstige" ? unselectedPartyValue(item.poll.values) : 0;
      const totalValue = value + extraValue;
      const barHeight = state.barColors ? value / yMax * (plot.bottom - plot.top) : 0;
      if (barIndex > 0 && exportBlockKey(cluster.bars[barIndex]) !== exportBlockKey(cluster.bars[barIndex - 1])) passedExportBreaks += 1;
      const barX = plot.left + slot * barIndex + passedExportBreaks * exportBlockGap + (slot - barWidth) / 2;
      exportBarCenters.push(barX + barWidth / 2);
      const barY = plot.bottom - barHeight;
      const visual = barVisual(party);
      const matteExportIndex = Object.keys(PARTY_META).indexOf(party);
      const color = state.barColorMode === "party" && state.barColors
        ? (rootStyle.getPropertyValue(PARTY_META[party].color.match(/--[\w-]+/)?.[0] || "").trim() || visual.stroke)
        : visual.fill;
      const frontColor = state.barNeon ? `url(#glass-export-${Math.max(0, matteExportIndex)})` : `url(#matte-export-${Math.max(0, matteExportIndex)})`;
      const fillOpacity = state.barNeon
        ? (item.average ? .68 : [.68, .34, .16][item.rank] ?? .16)
        : (item.average ? .72 : [.68, .34, .14][item.rank] ?? .14);
      const strokeOpacity = item.average ? 1 : [1, .7, .4][item.rank] ?? .4;
      if (state.export3d && barHeight > 0) {
        const clusterCenter = (plot.left + plot.right) / 2;
        const depthX = Math.min(6, Math.max(2.5, barWidth * .16));
        const dx = Math.max(-depthX, Math.min(depthX, (clusterCenter - (barX + barWidth / 2)) * .12));
        const depth = Math.min(4.5, Math.max(1.8, barWidth * .11));
        const topDepthY = exportDepthY(value, depth);
        const rearBaselineY = plot.bottom - depth;
        const edgeX = dx >= 0 ? barX + barWidth : barX;
        page.append(svgEl("ellipse", {
          cx: barX + barWidth / 2 + dx * 1.25, cy: plot.bottom + Math.max(1.5, depth * .7),
          rx: Math.max(4, barWidth * .8), ry: Math.max(1.4, barWidth * .12),
          fill: "#010611", "fill-opacity": state.barNeon ? Math.max(.18, fillOpacity * .48) : .34,
          filter: "url(#page-bar-shadow)"
        }));
        page.append(svgEl("polygon", {
          points: `${edgeX},${barY} ${edgeX + dx},${barY + topDepthY} ${edgeX + dx},${rearBaselineY} ${edgeX},${plot.bottom}`,
          fill: state.barNeon ? color : visual.dark, "fill-opacity": state.barNeon ? fillOpacity * .42 : 1,
          stroke: state.barNeon ? visual.stroke : "#f4f7fb", "stroke-opacity": state.barNeon ? strokeOpacity * .72 : .12, "stroke-width": state.barNeon ? .7 : .007
        }));
        page.append(svgEl("polygon", {
          points: `${barX},${barY} ${barX + dx},${barY + topDepthY} ${barX + barWidth + dx},${barY + topDepthY} ${barX + barWidth},${barY}`,
          fill: state.barNeon ? visual.stroke : visual.light, "fill-opacity": state.barNeon ? fillOpacity * .62 : 1,
          stroke: state.barNeon ? visual.stroke : "#f4f7fb", "stroke-opacity": state.barNeon ? strokeOpacity * .86 : .12, "stroke-width": state.barNeon ? .7 : .007
        }));
      }
      const exportBaseShape = "rect";
      const exportBaseBounds = { x: barX, y: barY, width: barWidth, height: barHeight, rx: state.barNeon ? 2 : 0 };
      const exportBaseStart = page.childNodes.length;
      if (state.barNeon) page.append(svgEl(exportBaseShape, { ...exportBaseBounds, fill: "none", stroke: `url(#glass-export-${Math.max(0, matteExportIndex)}-rim)`, "stroke-opacity": strokeOpacity, "stroke-width": 1.12, filter: `url(#glow-export-${Math.max(0, matteExportIndex)})` }));
      page.append(svgEl(exportBaseShape, { ...exportBaseBounds, fill: frontColor, "fill-opacity": state.barNeon ? fillOpacity : (item.average || item.rank === 0 ? 1 : fillOpacity), stroke: state.barNeon ? `url(#glass-export-${Math.max(0, matteExportIndex)}-core)` : "#f4f7fb", "stroke-opacity": state.barNeon ? strokeOpacity : .12, "stroke-width": state.barNeon ? .49 : .007 }));
      if (state.barNeon) page.append(svgEl(exportBaseShape, { ...exportBaseBounds, fill: `url(#glass-export-${Math.max(0, matteExportIndex)}-sheen)`, "fill-opacity": strokeOpacity }));
      const exportStack = appendUnselectedSegment(page, {
        x: barX, baseY: barY, width: barWidth, height: state.barColors ? extraValue / yMax * (plot.bottom - plot.top) : 0,
        fill: frontColor, rim: `url(#glass-export-${Math.max(0, matteExportIndex)}-rim)`,
        core: state.barNeon ? `url(#glass-export-${Math.max(0, matteExportIndex)}-core)` : "#f4f7fb",
        sheen: `url(#glass-export-${Math.max(0, matteExportIndex)}-sheen)`, glow: `glow-export-${Math.max(0, matteExportIndex)}`,
        fillOpacity: state.barNeon ? fillOpacity : (item.average || item.rank === 0 ? 1 : fillOpacity),
        strokeOpacity: state.barNeon ? strokeOpacity : .12, edgeWidth: state.barNeon ? .49 : .007, glowWidth: 1.12, radius: state.barNeon ? 2 : 0,
        overlap: state.barNeon ? Math.min(2, barWidth / 2, barHeight / 2) : 0
      });
      if (exportStack) page.insertBefore(exportStack, page.childNodes[exportBaseStart]);
      const election = state.data.elections?.[item.region];
      const isNew = Boolean(election?.date) && !election.represented.includes(party) && value >= 5 && party !== "Sonstige";
      const percentLabelY = Math.max(plot.top + 8, barY - (state.barColors ? extraValue / yMax * (plot.bottom - plot.top) : 0) - 5);
      if (state.showSinceElection && state.pollTimeMode === "current" && isNew) {
        text("NEW", { x: barX + barWidth / 2, y: state.showPercentValues ? percentLabelY - 10 : percentLabelY, "text-anchor": "middle", fill: "#63e6a6", "font-size": cluster.bars.length > 18 ? 6 : 8, "font-weight": 800, "letter-spacing": ".08em" });
      }
      if (state.showPercentValues) {
        const percentText = formatPercent(totalValue, false, true);
        text(`${item.average ? "Ø " : ""}${state.percentLabelMode === "with" ? percentText : percentText.replace(" %", "")}`, { x: barX + barWidth / 2, y: percentLabelY, "text-anchor": "middle", fill: "#f4f8ff", "font-size": cluster.bars.length > 18 ? 6 : 8, "font-weight": 700 });
      }
      if (party === "Sonstige" && state.otherParties.size) {
        const extraValues = selectedOtherPartyValues(item.poll);
        if (extraValues.length) {
          const lineHeight = 10;
          const boxWidth = 92;
          const boxHeight = 7 + extraValues.length * lineHeight;
          const annotationIndex = cluster.bars.slice(0, barIndex).filter(entry => entry.party === "Sonstige").length;
          const slotHeight = 7 + state.otherParties.size * lineHeight + 4;
          const stackHeight = sonstigeBars.length * slotHeight;
          const barCenterX = barX + barWidth / 2;
          const boxX = barCenterX - boxWidth / 2;
          const boxY = Math.max(plot.top + 2, sonstigeTop - stackHeight - (state.showPercentValues ? 18 : 7) + annotationIndex * slotHeight);
          const lineEndY = Math.max(boxY + boxHeight + 2, percentLabelY - 9);
          otherPartyLinks.push(svgEl("path", {
            d: `M ${barCenterX} ${boxY + boxHeight} L ${barCenterX} ${lineEndY}`,
            fill: "none", stroke: "#d2e1f2", "stroke-opacity": .68, "stroke-width": .65
          }));
          const card = svgEl("g");
          card.append(svgEl("rect", { x: boxX, y: boxY, width: boxWidth, height: boxHeight, rx: 4, fill: "#071225", "fill-opacity": .94, stroke: "#a9c1dc", "stroke-opacity": .58, "stroke-width": .6 }));
          extraValues.forEach((entry, extraIndex) => {
            const lineY = boxY + 6 + extraIndex * lineHeight + lineHeight / 2;
            card.append(svgEl("circle", { cx: boxX + 7, cy: lineY - 1, r: 2, fill: OTHER_PARTIES[entry.party].color }));
            const label = svgEl("text", { x: boxX + 12, y: lineY + 2, fill: "#e8f0fa", "font-size": 7, "font-weight": 700, style: 'font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' });
            label.textContent = `${OTHER_PARTIES[entry.party].label} ${formatPercent(entry.value, false, true)}`;
            card.append(label);
          });
          otherPartyCards.push(card);
        }
      }
      const change = changeValueFor(item, party);
      const delta = change.value;
      if (state.showSinceElection) {
        const showChangeValue = change.available && Math.abs(delta) + 1e-9 >= .05;
        text(showChangeValue ? formatPercent(delta, true) : "", { x: barX + barWidth / 2, y: plot.bottom + 19, "text-anchor": "middle", fill: !change.available || state.sinceElectionMode === "gray" ? "#91a4ba" : delta >= 0 ? "#63e6a6" : "#ff8b9b", "font-size": 9.33, "font-weight": 700 });
      }
    });
    page.append(...otherPartyLinks, ...otherPartyCards);
    if (state.showSinceElection) text(changeLegend(), { x: plot.left - 5, y: plot.bottom + 19, "text-anchor": "end", fill: "#8fa6c1", "font-size": 8, "font-weight": 700 });
    let runStart = 0;
    while (runStart < cluster.bars.length) {
      const runKey = state.groupBy === "party" ? cluster.bars[runStart].item.region : cluster.bars[runStart].party;
      let runEnd = runStart;
      while (runEnd + 1 < cluster.bars.length) {
        const nextKey = state.groupBy === "party" ? cluster.bars[runEnd + 1].item.region : cluster.bars[runEnd + 1].party;
        if (nextKey !== runKey) break;
        runEnd += 1;
      }
      const runCenter = (exportBarCenters[runStart] + exportBarCenters[runEnd]) / 2;
      const runCount = runEnd - runStart + 1;
      if (runCount > 1 && state.showBrackets) {
        const bracketLeft = exportBarCenters[runStart] - barWidth * .62;
        const bracketRight = exportBarCenters[runEnd] + barWidth * .62;
        const bracketY = plot.bottom + (state.showSinceElection ? 31 : 12);
        page.append(svgEl("path", {
          d: `M ${bracketLeft} ${bracketY - 5} V ${bracketY} H ${bracketRight} V ${bracketY - 5}`,
          fill: "none", stroke: "#7693b4", "stroke-opacity": .72, "stroke-width": 1.15
        }));
      }
      const runLabel = state.groupBy === "party" ? (state.fullRegionNames ? runKey : REGION_CODES[runKey]) : partyDisplayLabel(runKey, cluster.bars[runStart].item.region, cluster.bars[runStart].item.poll);
      const hyphenIndex = runLabel.indexOf("-");
      const wrapRegion = state.groupBy === "party" && state.fullRegionNames && runCount < 4 && hyphenIndex >= 0;
      const rotateRegion = state.groupBy === "party" && state.fullRegionNames && !horizontalLabelFits({ key: runKey, count: runCount });
      const labelY = plot.bottom + (runCount > 1 && state.showBrackets
        ? (state.showSinceElection ? 47 : 28)
        : (state.showSinceElection ? 39 : 20));
      const showRunLabel = state.showLabels && (state.groupBy === "party" ? state.regionLabelMode : state.partyLabelMode) !== "off";
      const labelNode = showRunLabel ? text("", { x: runCenter, y: labelY, "text-anchor": rotateRegion ? "end" : "middle", fill: "#a8bfd9", "font-size": 9.33, "font-weight": 700, ...(rotateRegion ? { transform: `rotate(-90 ${runCenter} ${labelY})` } : {}) }) : null;
      if (showRunLabel && wrapRegion) {
        const split = hyphenIndex + 1;
        const firstLine = svgEl("tspan", { x: runCenter }); firstLine.textContent = runLabel.slice(0, split);
        const secondLine = svgEl("tspan", { x: runCenter, dy: 10.5 }); secondLine.textContent = runLabel.slice(split);
        labelNode.append(firstLine, secondLine);
      } else if (showRunLabel) labelNode.textContent = runLabel;
      runStart = runEnd + 1;
    }
    if (layout.sharedPollLegend && !state.averageMode) {
      drawLegend(pollLegendGroups, plot.left, plot.bottom + pollLegendOffset, fullRowPlotWidth, false);
    } else if (!layout.sharedPollLegend) {
      drawLegend(pollLegendGroups, plot.left, plot.bottom + pollLegendOffset, fullRowPlotWidth);
    }
  });
  if (layout.sharedPollLegend) {
    const legendX = left + (columns - 1) * (tileWidth + gapX) + 16;
    const legendY = top + (rows - 1) * (tileHeight + gapY) + 28;
    const sharedGroups = a4PollLegendGroups(clusters.flatMap(cluster => cluster.bars));
    text("UMFRAGEDATEN", { x: legendX, y: legendY, fill: chartHeadingColor(), "font-size": 14, "font-weight": 800, "letter-spacing": ".06em" });
    drawLegend(sharedGroups, legendX, legendY + 24, tileWidth - 32);
  }
  const footerStamp = formatTimestamp(now);
  text(`${configurationCode()} · ${currentOutputPlatformLabel()} · ${footerStamp}`, { ...footerCodeFit(width - 120), x: width / 2, y: height - 62, "text-anchor": "middle", fill: "#a8bfd9", "font-size": 10 });
  text(`Quelle: Wahlrecht.de · Datenimport: ${dataImportStamp()}${outputDataNote()}`, { x: width / 2, y: height - 46, "text-anchor": "middle", fill: "#8fa6c1", "font-size": 9 });
  text("© 2026 charavision", { x: width / 2, y: height - 30, "text-anchor": "middle", fill: "#dce8f7", "font-size": 9, "font-weight": 700 });
  text(`Seite ${pageNumber} / ${pageCount}`, { x: width - 42, y: height - 30, "text-anchor": "end", fill: "#dce8f7", "font-size": 12, "font-weight": 700 });
  return applySvgTheme(page);
}

async function rasterizeA4Page(svg, mimeType, quality, layout) {
  const source = new XMLSerializer().serializeToString(svg);
  const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = new Image(); image.src = url; await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = layout.width * 2; canvas.height = layout.height * 2;
    const context = canvas.getContext("2d"); context.fillStyle = chartThemePalette().dark; context.fillRect(0, 0, canvas.width, canvas.height); context.filter = displayColorFilter(); context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("A4-Seite konnte nicht erstellt werden.")), mimeType, quality));
  } finally { URL.revokeObjectURL(url); }
}

function pdfFromJpegs(images, layout) {
  const encoder = new TextEncoder(), chunks = [], offsets = [0]; let length = 0;
  const push = value => { const bytes = typeof value === "string" ? encoder.encode(value) : value; chunks.push(bytes); length += bytes.length; };
  push("%PDF-1.4\n");
  const objectCount = 2 + images.length * 3;
  const object = (number, body, binary) => { offsets[number] = length; push(`${number} 0 obj\n${body}`); if (binary) { push("\nstream\n"); push(binary); push("\nendstream"); } push("\nendobj\n"); };
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const pageRefs = images.map((_, index) => `${3 + index * 3} 0 R`).join(" ");
  object(2, `<< /Type /Pages /Count ${images.length} /Kids [${pageRefs}] >>`);
  images.forEach((image, index) => {
    const pageObject = 3 + index * 3, contentObject = pageObject + 1, imageObject = pageObject + 2;
    const pageWidth = layout.landscape ? 841.89 : 595.28, pageHeight = layout.landscape ? 595.28 : 841.89;
    object(pageObject, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im0 ${imageObject} 0 R >> >> /Contents ${contentObject} 0 R >>`);
    const drawing = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im0 Do Q`;
    object(contentObject, `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`);
    object(imageObject, `<< /Type /XObject /Subtype /Image /Width ${layout.width * 2} /Height ${layout.height * 2} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>`, image);
  });
  const xref = length; push(`xref\n0 ${objectCount + 1}\n0000000000 65535 f \n`);
  for (let index = 1; index <= objectCount; index += 1) push(`${String(offsets[index]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, { type: "application/pdf" });
}

function createA4Pages() {
  let clusters = a4ExportClusters();
  if (!state.parties.size || !state.regions.size) throw new Error("Bitte mindestens eine Partei und ein Parlament auswählen.");
  if (!clusters.length) throw new Error("Alle Gruppen ohne Daten sind ausgeblendet.");
  const layout = a4LayoutFor(clusters);
  clusters = fitA4ClustersToLayout(clusters, layout);
  const pageGroups = layout.splitLargeCluster
    ? clusters.map(cluster => {
      const splitAt = 30;
      return [
        { ...cluster, bars: cluster.bars.slice(0, splitAt), legendBars: cluster.bars },
        { ...cluster, title: `${cluster.title} · Fortsetzung`, bars: cluster.bars.slice(splitAt), legendBars: cluster.bars, continuation: true }
      ];
    })
    : Array.from({ length: Math.ceil(clusters.length / layout.capacity) }, (_, index) => clusters.slice(index * layout.capacity, index * layout.capacity + layout.capacity));
  return { layout, pages: pageGroups.map((pageClusters, index) => buildA4Page(pageClusters, index + 1, pageGroups.length, layout)) };
}

let previewFitted = false;
function previewAvailableWidth() {
  const surface = els.previewPages;
  const style = getComputedStyle(surface);
  return Math.max(1, surface.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
}

function applyPreviewZoom() {
  const available = previewAvailableWidth();
  const baseWidth = Math.min(920, available);
  if (previewFitted) els.previewZoom.value = String(Math.min(Number(els.previewZoom.max), Math.floor(available / baseWidth * 100)));
  const percent = Number(els.previewZoom.value);
  els.previewZoomValue.textContent = percent + " %";
  els.previewPages.querySelectorAll(".preview-sheet").forEach(sheet => {
    sheet.style.width = (baseWidth * percent / 100) + "px";
    sheet.style.maxWidth = "none";
  });
}

function setPreviewZoom(percent) {
  previewFitted = false;
  els.previewZoom.value = String(Math.max(Number(els.previewZoom.min), Math.min(Number(els.previewZoom.max), Math.round(percent))));
  applyPreviewZoom();
}

function fitPreviewWidth() {
  const surface = els.previewPages;
  const pages = [...surface.querySelectorAll(".preview-sheet")];
  const current = pages.find(page => page.getBoundingClientRect().bottom > surface.getBoundingClientRect().top + 12) || pages[0];
  if (!current) return;
  previewFitted = true;
  applyPreviewZoom();
  requestAnimationFrame(() => {
    if (!els.previewDialog.open || !current.isConnected) return;
    surface.scrollLeft = 0;
    surface.scrollTop += current.getBoundingClientRect().top - surface.getBoundingClientRect().top - parseFloat(getComputedStyle(surface).paddingTop);
  });
}

function setPreviewOptions(open) {
  document.querySelector("#preview-extra-options").classList.toggle("is-open", open);
  document.querySelector("#preview-options-toggle").setAttribute("aria-expanded", String(open));
}

function syncPreviewToolbarMode() {
  const dialog = els.previewDialog;
  if (!dialog.open) return;
  const header = dialog.querySelector(".preview-header");
  // Measure the real single row, including long labels, page count, platform
  // controls and the currently visible actions. Never measure the folded row.
  const focused = document.activeElement;
  const expanded = document.querySelector("#preview-extra-options").classList.contains("is-open");
  dialog.classList.remove("preview-collapsed");
  const collapsed = header.scrollWidth > header.clientWidth;
  dialog.classList.toggle("preview-collapsed", collapsed);
  const options = document.querySelector("#preview-extra-options");
  setPreviewOptions(collapsed && (expanded || options.contains(focused)));
  if (focused === document.querySelector("#preview-options-toggle")) {
    (collapsed ? focused : document.querySelector("#preview-fit-width")).focus({ preventScroll: true });
  }
}

function syncPreviewLayout() {
  if (!els.previewDialog.open) return;
  syncPreviewToolbarMode();
  applyPreviewZoom();
}

let previewMessageTimer;
function previewMessage(text, error = false) {
  const message = document.querySelector("#preview-action-message");
  clearTimeout(previewMessageTimer);
  const height = els.previewDialog.querySelector(".preview-header").offsetHeight;
  els.previewDialog.style.setProperty("--preview-header-height", height + "px");
  message.classList.toggle("is-error", error);
  message.textContent = text;
  if (text) previewMessageTimer = setTimeout(() => { message.textContent = ""; }, error ? 5000 : 2400);
}

async function copyPreviewLink(viewOnly) {
  try {
    await navigator.clipboard.writeText(viewOnly ? previewOnlyShareUrl() : configurationShareUrl());
    previewMessage(viewOnly ? "Vorschau-Link kopiert." : "Projektlink kopiert.");
  } catch {
    previewMessage("Link konnte nicht kopiert werden.", true);
  }
}

let previewSplitRatio = .56;
let splitRenderFrame = 0;
function redrawSplitChart() {
  if (splitRenderFrame) return;
  splitRenderFrame = requestAnimationFrame(() => {
    splitRenderFrame = 0;
    // A splitter drag changes the chart viewport, not the A4 content.
    if (state.data) render(false, false, true);
  });
}

function setPreviewSplitPosition(clientX, remember = true) {
  const width = window.innerWidth;
  const minimum = 320;
  const maximum = width - 340;
  const position = Math.round(Math.max(minimum, Math.min(maximum, clientX)));
  if (remember) previewSplitRatio = position / width;
  document.documentElement.style.setProperty("--preview-split-x", position + "px");
  const splitter = document.querySelector("#preview-splitter");
  splitter.setAttribute("aria-valuemin", String(minimum));
  splitter.setAttribute("aria-valuemax", String(maximum));
  splitter.setAttribute("aria-valuenow", String(position));
  splitter.setAttribute("aria-valuetext", Math.round(position / width * 100) + " % Diagramm");
  redrawSplitChart();
}

function setPreviewSplitState(active) {
  document.body.classList.toggle("preview-split-active", active);
  els.previewDialog.classList.toggle("preview-split", active);
  const toggle = document.querySelector("#preview-split-toggle");
  toggle.setAttribute("aria-pressed", String(active));
  toggle.title = active ? "Zur großen Vorschau" : "Geteilte Ansicht";
  toggle.setAttribute("aria-label", toggle.title);
  const output = document.querySelector("#fullscreen-output-toggle");
  output.title = active ? "Vorschau schließen" : "Vorschau öffnen";
  output.setAttribute("aria-label", output.title);
  const splitter = document.querySelector("#preview-splitter");
  splitter.hidden = !active;
  if (active) setPreviewSplitPosition(window.innerWidth * previewSplitRatio, false);
  else redrawSplitChart();
}

function setPreviewSplit(active) {
  if (previewOnlyRequested || (active && window.innerWidth <= 900)) return;
  const dialog = els.previewDialog;
  const scrollTop = els.previewPages.scrollTop;
  const scrollLeft = els.previewPages.scrollLeft;
  if (dialog.open) dialog.close();
  setPreviewSplitState(active);
  if (active) dialog.show();
  else dialog.showModal();
  syncPreviewLayout();
  els.previewPages.scrollTop = scrollTop;
  els.previewPages.scrollLeft = previewFitted ? 0 : scrollLeft;
  document.querySelector(window.innerWidth <= 900 ? "#close-preview" : "#preview-split-toggle").focus({ preventScroll: true });
}

function handlePreviewResize() {
  if (!els.previewDialog.open) return;
  if (document.body.classList.contains("preview-split-active")) {
    if (window.innerWidth <= 900) {
      setPreviewSplit(false);
      return;
    }
    setPreviewSplitPosition(window.innerWidth * previewSplitRatio, false);
  }
  syncPreviewLayout();
}

function closeExportPreview() {
  setPreviewOptions(false);
  previewMessage("");
  if (els.previewDialog.open) els.previewDialog.close();
  if (document.body.classList.contains("preview-split-active")) {
    setPreviewSplitState(false);
    document.querySelector("#fullscreen-output-toggle").focus({ preventScroll: true });
  }
}

function installPreviewSplitter() {
  const splitter = document.querySelector("#preview-splitter");
  let dragging = false;
  splitter.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    dragging = true;
    splitter.setPointerCapture(event.pointerId);
    splitter.classList.add("dragging");
  });
  splitter.addEventListener("pointermove", event => {
    if (dragging && !splitter.hidden) setPreviewSplitPosition(event.clientX);
  });
  const stop = event => {
    dragging = false;
    splitter.classList.remove("dragging");
    if (splitter.hasPointerCapture(event.pointerId)) splitter.releasePointerCapture(event.pointerId);
  };
  splitter.addEventListener("pointerup", stop);
  splitter.addEventListener("pointercancel", stop);
  splitter.addEventListener("lostpointercapture", stop);
  splitter.addEventListener("keydown", event => {
    const current = Number(splitter.getAttribute("aria-valuenow"));
    const next = { ArrowLeft: current - 24, ArrowRight: current + 24, Home: 0, End: window.innerWidth }[event.key];
    if (!Number.isFinite(next)) return;
    event.preventDefault();
    setPreviewSplitPosition(next);
  });
}

function installPreviewGestures() {
  const surface = els.previewPages;
  const pointers = new Map();
  let startDistance = 0;
  let startZoom = 100;
  let lastTap = 0;
  let pinchActive = false;
  const distance = () => {
    const [first, second] = [...pointers.values()];
    return first && second ? Math.hypot(second.x - first.x, second.y - first.y) : 0;
  };
  surface.addEventListener("pointerdown", event => {
    if (event.pointerType === "mouse" || event.target.closest("button")) return;
    surface.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      startDistance = distance();
      startZoom = Number(els.previewZoom.value);
      pinchActive = true;
      lastTap = 0;
    }
  });
  surface.addEventListener("pointermove", event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    event.preventDefault();
    if (pointers.size === 1) {
      surface.scrollLeft -= event.clientX - previous.x;
      surface.scrollTop -= event.clientY - previous.y;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size >= 2 && startDistance) {
      const next = Math.max(Number(els.previewZoom.min), Math.min(Number(els.previewZoom.max), startZoom * distance() / startDistance));
      setPreviewZoom(next);
    }
  }, { passive: false });
  const release = event => {
    if (!pointers.has(event.pointerId)) return;
    const endedPinch = pinchActive;
    pointers.delete(event.pointerId);
    if (pointers.size < 2) startDistance = 0;
    if (!pointers.size) pinchActive = false;
    if (!endedPinch && event.type === "pointerup" && event.pointerType !== "mouse") {
      const now = Date.now();
      if (now - lastTap < 320) {
        setPreviewZoom(Number(els.previewZoom.value) === 100 ? 200 : 100);
        lastTap = 0;
      } else lastTap = now;
    }
  };
  surface.addEventListener("pointerup", release);
  surface.addEventListener("pointercancel", release);
}

function applyHelperFeatureAccess() {
  document.querySelectorAll("#report-app [data-helper-feature]").forEach(row => {
    const key = row.dataset.helperFeature;
    const toggle = row.querySelector(".helper-feature-toggle");
    const input = toggle?.querySelector("input");
    const locked = row.querySelector(".helper-feature-locked");
    const button = row.querySelector("button");
    const isAdmin = currentReportRole === "Admin";
    const enabled = helperFeatureEnabled(key);
    if (toggle) toggle.hidden = !isAdmin;
    if (input) {
      input.checked = enabled;
      // These switches send the full master settings. Never publish fallback defaults.
      input.disabled = !developerSettingsLoaded;
      input.title = developerSettingsLoaded ? "" : "Mastereinstellungen noch nicht geladen.";
    }
    if (locked) locked.hidden = isAdmin || enabled;
    row.classList.toggle("is-helper-locked", !isAdmin && !enabled);
    if (button) button.disabled = !isAdmin && !enabled;
  });
}

async function loadAppRelease() {
  const version = document.querySelector("#android-app-version");
  const reportVersion = document.querySelector("#report-current-version");
  const message = document.querySelector("#android-app-message");
  const appButton = document.querySelector("#android-app-download");
  const macButton = document.querySelector("#mac-app-download");
  const macVersion = document.querySelector("#mac-app-version");
  const introUpdateRow = document.querySelector("#android-intro-update-row");
  const introUpdateButton = document.querySelector("#android-intro-update");
  const runsInAndroidApp = Boolean(window.AndroidApp?.installUpdate);
  const runsInMacApp = Boolean(window.MacApp?.installUpdate);
  const introUpdater = window.AndroidApp?.refreshIntro ? window.AndroidApp : window.MacApp?.refreshIntro ? window.MacApp : null;
  appButton.textContent = runsInAndroidApp ? "Update App" : "Android";
  macButton.textContent = runsInMacApp ? "Update-App" : "macOS";
  introUpdateRow.hidden = !introUpdater;
  applyHelperFeatureAccess();
  if (!introUpdateRow.hidden) {
    introUpdateButton.onclick = () => {
      message.textContent = "Intro und Weboberfläche werden aktualisiert …";
      introUpdater.refreshIntro();
    };
  }
  try {
    const response = await fetch(`app-version.json?update=${Date.now()}`, { cache: "no-store" });
    const release = await response.json();
    if (!response.ok || !release.version || !release.downloadUrl || !release.macVersion || !release.macDownloadUrl) throw new Error("Versionsinformation nicht verfügbar.");
    version.textContent = release.version;
    macVersion.textContent = release.macVersion;
    reportVersion.dataset.androidVersion = release.version;
    reportVersion.dataset.macVersion = release.macVersion;
    updateReportVersionLabel();
    appButton.onclick = () => {
      message.textContent = window.AndroidApp ? "Update wird geöffnet …" : "Download wird gestartet …";
      if (window.AndroidApp?.installUpdate) window.AndroidApp.installUpdate(release.downloadUrl);
      else {
        const link = document.createElement("a");
        link.href = release.downloadUrl;
        link.download = `Sonntagsfragen-Android-v${release.version}.apk`;
        link.click();
      }
    };
    macButton.onclick = () => {
      message.textContent = runsInMacApp ? "Mac-App-Update wird geladen …" : "Download wird gestartet …";
      if (runsInMacApp) window.MacApp.installUpdate(release.macDownloadUrl);
      else if (window.AndroidApp?.downloadFile) window.AndroidApp.downloadFile(release.macDownloadUrl, `Sonntagsfragen-macOS-v${release.macVersion}.zip`);
      else {
        const link = document.createElement("a");
        link.href = release.macDownloadUrl;
        link.download = `Sonntagsfragen-macOS-v${release.macVersion}.zip`;
        link.click();
      }
    };
  } catch (error) {
    version.textContent = "nicht verfügbar";
    macVersion.textContent = "nicht verfügbar";
    reportVersion.textContent = `nicht verfügbar · ${currentPlatformLabel()}`;
    message.textContent = error.message;
  }
  applyHelperFeatureAccess();
}

function buildExportPreview(preservePosition = false) {
  const scrollLeft = preservePosition ? els.previewPages.scrollLeft : 0;
  const scrollTop = preservePosition ? els.previewPages.scrollTop : 0;
  els.previewPages.replaceChildren();
  const download = document.querySelector("#preview-download");
  let result;
  try {
    result = createA4Pages();
  } catch (error) {
    download.disabled = true;
    els.previewPageStatus.textContent = "0 Seiten";
    const hint = document.createElement("div");
    hint.className = "preview-data-hint";
    hint.setAttribute("role", "status");
    hint.textContent = error.message;
    if (state.hideEmptyClusters && state.parties.size && state.regions.size) {
      const reset = document.createElement("button");
      reset.type = "button";
      reset.textContent = "Leere Gruppen wieder anzeigen";
      reset.addEventListener("click", () => setHideEmptyClusters(false));
      hint.append(reset);
    }
    els.previewPages.append(hint);
    if (els.previewDialog?.open) syncPreviewToolbarMode();
    return;
  }
  download.disabled = false;
  const { layout, pages } = result;
  pages.forEach((page, index) => {
    page.classList.add("preview-sheet");
    page.style.aspectRatio = `${layout.width} / ${layout.height}`;
    page.setAttribute("aria-label", `Vorschauseite ${index + 1}`);
    els.previewPages.append(page);
  });
  els.previewPageStatus.textContent = `${pages.length} ${pages.length === 1 ? "Seite" : "Seiten"}`;
  syncUiColorControls();
  if (els.previewDialog.open) syncPreviewLayout();
  if (preservePosition) {
    els.previewPages.scrollLeft = scrollLeft;
    els.previewPages.scrollTop = scrollTop;
  }
}

let previewRefreshTimer;
function scheduleOpenPreviewRefresh() {
  if (!els.previewDialog?.open) return;
  clearTimeout(previewRefreshTimer);
  previewRefreshTimer = setTimeout(() => {
    if (!els.previewDialog.open) return;
    try { buildExportPreview(true); }
    catch (error) { previewMessage(error.message, true); }
  }, 200);
}

function showExportPreview() {
  if (els.previewDialog.open) {
    if (document.body.classList.contains("preview-split-active")) closeExportPreview();
    return;
  }
  setPreviewOptions(false);
  buildExportPreview(false);
  els.previewDialog.showModal();
  syncPreviewLayout();
}

async function exportA4(format) {
  const fileKey = exportFileKey();
  const { layout, pages } = createA4Pages();
  els.exportMessage.textContent = `${format === "pdf" ? "PDF" : "A4-" + format.toUpperCase()} mit ${pages.length} ${pages.length === 1 ? "Seite" : "Seiten"} wird erstellt …`;
  if (format === "pdf") {
    const jpegs = [];
    for (const page of pages) jpegs.push(new Uint8Array(await (await rasterizeA4Page(page, "image/jpeg", .94, layout)).arrayBuffer()));
    await downloadBlob(pdfFromJpegs(jpegs, layout), `sonntagsfragen-${fileKey}.pdf`);
  } else {
    for (let index = 0; index < pages.length; index += 1) {
      const mime = format === "jpeg" ? "image/jpeg" : "image/png";
      const extension = format === "jpeg" ? "jpg" : "png";
      await downloadBlob(await rasterizeA4Page(pages[index], mime, format === "jpeg" ? .94 : undefined, layout), `sonntagsfragen-${fileKey}-seite-${index + 1}.${extension}`);
      await new Promise(resolve => setTimeout(resolve, 180));
    }
  }
  els.exportMessage.textContent = `${pages.length} ${pages.length === 1 ? "Seite" : "Seiten"} erstellt`;
}

async function downloadBlob(blob, filename) {
  if (window.MacApp?.saveFileStart && window.MacApp?.saveFileChunk && window.MacApp?.saveFileFinish) {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error("Die Datei konnte nicht vorbereitet werden."));
      reader.readAsDataURL(blob);
    });
    const transferId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const base64 = String(dataUrl).slice(String(dataUrl).indexOf(",") + 1);
    const chunkSize = 256 * 1024;
    window.MacApp.saveFileStart(transferId, filename);
    for (let offset = 0; offset < base64.length; offset += chunkSize) {
      window.MacApp.saveFileChunk(transferId, base64.slice(offset, offset + chunkSize));
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    window.MacApp.saveFileFinish(transferId);
    return;
  }
  if (window.MacApp?.saveFile) {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error || new Error("Die Datei konnte nicht vorbereitet werden."));
      reader.readAsDataURL(blob);
    });
    window.MacApp.saveFile(filename, dataUrl);
    return;
  }
  const url = URL.createObjectURL(blob), link = document.createElement("a");
  link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1200);
}

const reportApiUrl = String(window.REPORT_API_URL || "").replace(/\/$/, "");
const waveColorOptions = [["purple", "Lila"], ["orange", "Orange"], ["gray", "Grau"]];
let waveSaveTimer = 0;
let waveSaveChain = Promise.resolve();
function syncWaveControls() {
  const controls = document.querySelector("#admin-wave-controls");
  if (!controls) return;
  controls.hidden = currentReportRole !== "Admin";
  setCycleButton(document.querySelector("#wave-color-mode"), waveSettings.color, waveColorOptions);
  for (const key of ["transparency", "blur"]) {
    document.querySelector(`#wave-${key}`).value = waveSettings[key];
    document.querySelector(`#wave-${key}-value`).textContent = `${waveSettings[key]} %`;
  }
}
async function fetchWaveSettings() {
  if (!reportApiUrl) return;
  try {
    const response = await fetch(`${reportApiUrl}/settings/waves?update=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) return;
    const payload = await response.json();
    if (payload.settings && wavePalettes[payload.settings.color]) waveSettings = { ...waveDefaults, ...payload.settings };
  } catch (error) { /* Die zuletzt verfügbaren Standardwerte bleiben nutzbar. */ }
  syncWaveControls();
}
function saveWaveSettings() {
  clearTimeout(waveSaveTimer);
  waveSaveTimer = setTimeout(() => {
    const settings = { ...waveSettings };
    const message = document.querySelector("#wave-settings-message");
    waveSaveChain = waveSaveChain.catch(() => {}).then(async () => {
      if (currentReportRole !== "Admin") return;
      try {
        await reportRequest("/settings/waves", { method: "PATCH", body: JSON.stringify({ settings }) });
        message.textContent = "Global gespeichert.";
      } catch (error) { message.textContent = `Nicht gespeichert: ${error.message}`; }
    });
  }, 350);
}
const REPORT_SESSION_KEY = "sonntagsfragen.reportSession.v1";
const REPORT_SESSION_IDLE_MS = 15 * 60_000;
const REPORT_SESSION_HEARTBEAT_MS = 60_000;
let reportPin = "";
let reportSessionToken = "";
let reportSessionExpiresAt = 0;
let reportSessionLastActionAt = 0;
let reportSessionHeartbeatTimer = 0;
let reportSessionClickCount = 0;
let reportSessionTouchPending = false;
let reportSessionExpiredHandler = null;
let reportAuthMethod = "";
let currentReportRole = "";
let reportsNewestFirst = true;
const reportIdentities = {
  Admin: { person: "Sebastian", work: "Admin" },
  Helper2: { person: "Theresa", work: "Helper2" },
  Helper3: { person: "Felix", work: "Helper3" }
};
let currentReportIdentity = null;
async function reportRequest(path, options = {}) {
  if (!reportApiUrl) throw new Error("Die Reportfunktion ist noch nicht mit dem Speicherdienst verbunden.");
  const tokenAtRequest = reportSessionToken;
  const response = await fetch(`${reportApiUrl}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(reportSessionToken ? { "X-Report-Session": reportSessionToken } : reportPin ? { "X-Report-Pin": reportPin } : {}), ...(options.headers || {}) }
  });
  const payload = await response.json().catch(() => ({}));
  if (response.status === 401 && tokenAtRequest && tokenAtRequest === reportSessionToken) reportSessionExpiredHandler?.();
  if (!response.ok) throw Object.assign(new Error(payload.error || "Die Reportfunktion ist momentan nicht erreichbar."), { code: payload.code });
  return payload;
}
const runsInNativeReportApp = () => Boolean(window.MacApp || window.AndroidApp);
const reportAppInstanceId = () => {
  try { return window.MacApp?.getSessionInstanceId?.() || window.AndroidApp?.getSessionInstanceId?.() || ""; }
  catch (error) { return ""; }
};
function clearReportSession() {
  try { window.MacApp?.setReportSessionToken?.(""); window.AndroidApp?.setReportSessionToken?.(""); }
  catch (error) { /* Der Web-Logout bleibt wirksam. */ }
  reportSessionToken = "";
  reportSessionExpiresAt = 0;
  reportSessionLastActionAt = 0;
  reportSessionClickCount = 0;
  reportSessionTouchPending = false;
  clearInterval(reportSessionHeartbeatTimer);
  reportSessionHeartbeatTimer = 0;
  try { sessionStorage.removeItem(REPORT_SESSION_KEY); } catch (error) { /* Sitzung bleibt im Speicher begrenzt. */ }
}
function storeReportSession() {
  try {
    const instanceId = reportAppInstanceId();
    if (runsInNativeReportApp() && !instanceId) sessionStorage.removeItem(REPORT_SESSION_KEY);
    else sessionStorage.setItem(REPORT_SESSION_KEY, JSON.stringify({ token: reportSessionToken, expiresAt: reportSessionExpiresAt, lastActionAt: reportSessionLastActionAt, authMethod: reportAuthMethod, instanceId }));
  } catch (error) { /* Ohne Sitzungsspeicher gilt die Anmeldung nur bis zum Reload. */ }
}
function keepReportSessionAlive() {
  if (!reportSessionToken || reportSessionTouchPending) return;
  reportSessionTouchPending = true;
  const token = reportSessionToken;
  return reportRequest("/session/touch", { method: "POST", body: "{}" })
    .then(session => { if (reportSessionToken === token) setReportSession({ ...session, token }, reportAuthMethod); })
    .catch(() => {})
    .finally(() => { reportSessionTouchPending = false; });
}
function noteReportSessionClick() {
  if (!reportSessionToken || !currentReportRole || ++reportSessionClickCount < 2) return;
  reportSessionClickCount = 0;
  reportSessionLastActionAt = Date.now();
  storeReportSession();
  keepReportSessionAlive();
}
function storedReportSessionLastAction(stored) {
  return Number(stored?.lastActionAt || 0);
}
function storedReportSessionIdleMs(stored, now = Date.now()) {
  const lastActionAt = storedReportSessionLastAction(stored);
  if (!/^[A-Za-z0-9_-]{43}$/.test(stored?.token || "") || !Number.isFinite(lastActionAt) || lastActionAt <= 0 || lastActionAt > now) return null;
  return now - lastActionAt;
}
function mayRestoreReportSession(stored, now = Date.now()) {
  const idle = storedReportSessionIdleMs(stored, now);
  return idle !== null && idle < REPORT_SESSION_IDLE_MS;
}
function setReportSession(session, method = session.authMethod) {
  const newToken = Boolean(session.token && session.token !== reportSessionToken);
  reportSessionToken = session.token || reportSessionToken;
  reportSessionExpiresAt = Number(session.expiresAt) || 0;
  if (newToken || !reportSessionLastActionAt) reportSessionLastActionAt = Date.now();
  try { window.MacApp?.setReportSessionToken?.(reportSessionToken); window.AndroidApp?.setReportSessionToken?.(reportSessionToken); }
  catch (error) { /* Die Sitzung im Web bleibt unabhängig von der App-Brücke aktiv. */ }
  reportAuthMethod = method || "pin";
  reportPin = "";
  if (newToken) reportSessionClickCount = 0;
  if (!reportSessionHeartbeatTimer) reportSessionHeartbeatTimer = setInterval(keepReportSessionAlive, REPORT_SESSION_HEARTBEAT_MS);
  storeReportSession();
}

const passkeyAvailable = () => window.location.origin === "https://charavision.github.io" && window.isSecureContext && !!window.PublicKeyCredential && !!navigator.credentials;
function passkeyBytes(value) {
  const base64 = String(value).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "=")), character => character.charCodeAt(0));
}
function passkeyBase64(bytes) {
  if (!bytes) return null;
  const data = new Uint8Array(bytes);
  let result = "";
  for (const byte of data) result += String.fromCharCode(byte);
  return btoa(result).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function passkeyResponse(credential, registration) {
  const response = credential.response;
  return {
    id: credential.id, rawId: passkeyBase64(credential.rawId), type: credential.type,
    response: registration
      ? { clientDataJSON: passkeyBase64(response.clientDataJSON), attestationObject: passkeyBase64(response.attestationObject), transports: response.getTransports?.() || [] }
      : { clientDataJSON: passkeyBase64(response.clientDataJSON), authenticatorData: passkeyBase64(response.authenticatorData), signature: passkeyBase64(response.signature), userHandle: passkeyBase64(response.userHandle) },
    clientExtensionResults: credential.getClientExtensionResults?.() || {},
    authenticatorAttachment: credential.authenticatorAttachment || undefined
  };
}
async function registerAdminPasskey(button, message) {
  button.disabled = true;
  message.textContent = "Passkey wird eingerichtet …";
  try {
    if (!passkeyAvailable()) throw new Error("Passkeys können nur auf der veröffentlichten HTTPS-Seite eingerichtet werden.");
    if (reportAuthMethod !== "pin" || currentReportRole !== "Admin" || currentReportIdentity?.person !== "Sebastian") throw new Error("Bitte zuerst mit Sebastians Admin-PIN anmelden.");
    const { flowId, options } = await reportRequest("/passkey/register/options", { method: "POST", body: "{}" });
    const publicKey = { ...options, challenge: passkeyBytes(options.challenge), user: { ...options.user, id: passkeyBytes(options.user.id) }, excludeCredentials: (options.excludeCredentials || []).map(item => ({ ...item, id: passkeyBytes(item.id) })) };
    const credential = await navigator.credentials.create({ publicKey });
    if (!credential) throw new Error("Passkey-Einrichtung abgebrochen.");
    await reportRequest("/passkey/register/verify", { method: "POST", body: JSON.stringify({ flowId, response: passkeyResponse(credential, true) }) });
    message.textContent = "Passkey eingerichtet. Du kannst dich beim nächsten Mal damit anmelden.";
  } catch (error) { message.textContent = error.name === "NotAllowedError" ? "Passkey-Einrichtung abgebrochen oder nicht erlaubt." : error.message; }
  finally { button.disabled = false; }
}

const UI_SETTING_KEYS = ["fullRegionNames", "showSinceElection", "changeMode", "sinceElectionMode", "showBrackets", "showLabels", "regionLabelMode", "partyLabelMode", "barColors", "barColorMode", "barStyle", "showPercentValues", "percentLabelMode", "showLut", "showBackground", "export3d", "chartTheme", "uiBrightness", "uiSaturation", "yAxisMode"];
const OUTPUT_SETTING_KEYS = ["exportFormat", "a4Mode", "a4Orientation", "a4DiagramFormat", "outputBarWidth", "hideEmptyClusters"];
const SETTINGS_ENUMS = {
  changeMode: ["election", "development"], sinceElectionMode: ["color", "gray", "off"],
  regionLabelMode: ["auto", "0", "90", "off"], partyLabelMode: ["auto", "0", "90", "off"],
  barColorMode: ["party", "lightblue", "gray"], percentLabelMode: ["without", "with", "off"],
  yAxisMode: ["dynamic", "static", "off"], a4Orientation: ["auto", "portrait", "landscape"],
  a4DiagramFormat: ["auto", "1x1", "1x2", "1x3", "2x2", "2x3"], exportFormat: ["jpeg", "png", "pdf"]
};
let initialSettingsSnapshot = null;
let standardSettingsSnapshot = null;
let projectSettingsSnapshot = null;
let settingsSlots = [];
let settingsSlotLimit = 2;
let standardSettingsSlot = 0;
let personalPreferences = readPersonalPreferences({});
let savedPreferences = personalPreferences;
let preferenceSave = null;
let settingsLoadId = 0;
let settingsMutation = false;
function captureSettingsSnapshot() {
  const ui = Object.fromEntries(UI_SETTING_KEYS.map(key => [key, key === "yAxisMode" ? yAxisMode : state[key]]));
  const output = Object.fromEntries(OUTPUT_SETTING_KEYS.map(key => [key, key === "exportFormat" ? (document.querySelector("#export-format").value || "pdf") : state[key]]));
  return { ui, output };
}
function sanitizeSettingsSnapshot(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Ungültiger Einstellungscode.");
  const current = captureSettingsSnapshot();
  const result = { ui: {}, output: {} };
  for (const [section, keys] of [["ui", UI_SETTING_KEYS], ["output", OUTPUT_SETTING_KEYS]]) {
    for (const key of keys) {
      const candidate = value[section]?.[key];
      if (candidate === undefined) continue;
      if (typeof candidate !== typeof current[section][key]) throw new Error("Ungültiger Einstellungscode.");
      if (SETTINGS_ENUMS[key] && !SETTINGS_ENUMS[key].includes(candidate)) throw new Error("Ungültiger Einstellungscode.");
      result[section][key] = candidate;
    }
  }
  if (!Object.keys(result.ui).length && !Object.keys(result.output).length) throw new Error("Der Code enthält keine Einstellungen.");
  if (result.ui.chartTheme && !chartThemeOptions.some(([key]) => key === result.ui.chartTheme)) throw new Error("Ungültige Hintergrundfarbe im Code.");
  if (result.ui.barStyle && !barStyleOptions.some(([key]) => key === result.ui.barStyle)) throw new Error("Ungültiger Balkenstil im Code.");
  for (const key of ["uiBrightness", "uiSaturation"]) if (key in result.ui && (!Number.isInteger(result.ui[key]) || result.ui[key] < -50 || result.ui[key] > 50 || result.ui[key] % 5)) throw new Error("Ungültiger Farbwert im Code.");
  if (result.output.outputBarWidth && !outputBarWidthOptions.some(([key]) => key === result.output.outputBarWidth)) throw new Error("Ungültige Balkenbreite im Code.");
  if ("a4Mode" in result.output) result.output.a4Mode = true;
  return result;
}
function settingsCode(snapshot = captureSettingsSnapshot()) {
  const bytes = new TextEncoder().encode(JSON.stringify(sanitizeSettingsSnapshot(snapshot)));
  return `S1.${btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}
function decodeSettingsCode(code) {
  if (PROJECT_CODE_PATTERN.test(code)) return decodeProjectCode(code, { settingsOnly: true }).settings;
  if (!/^S1\.[A-Za-z0-9_-]{8,2048}$/.test(code)) throw new Error("Bitte einen gültigen Einstellungs- oder Projektcode eingeben.");
  const encoded = code.slice(3).replace(/-/g, "+").replace(/_/g, "/");
  try {
    const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    return sanitizeSettingsSnapshot(JSON.parse(new TextDecoder().decode(bytes)));
  } catch (error) { throw new Error("Der Einstellungscode ist beschädigt."); }
}
function settingsFromMode(modeValue, exportFormat) {
  const mode = Number(modeValue & 0xffffffffn);
  const decodeTone = shift => {
    const encoded = Number((modeValue >> shift) & 31n);
    return (encoded >= 22 ? encoded - 32 : encoded <= 10 ? encoded : 0) * 5;
  };
  return sanitizeSettingsSnapshot({
    ui: {
      fullRegionNames: Boolean(mode & 16), showSinceElection: !(mode & 256),
      changeMode: modeValue & (1n << 32n) ? "development" : "election",
      sinceElectionMode: ["color", "gray", "off", "color"][(mode >> 22) & 3],
      showBrackets: !(mode & 512), showLabels: !(mode & 1024),
      regionLabelMode: ["auto", "0", "90", "off"][(mode >> 16) & 3],
      partyLabelMode: ["auto", "0", "90", "off"][(mode >> 18) & 3],
      barColors: !(mode & 2048),
      barColorMode: ["party", "lightblue", "gray", "party"][(mode >> 26) & 3],
      barStyle: modeValue & (1n << 35n) ? "hell" : mode & 268435456 ? "matt" : "neon",
      showPercentValues: !(mode & 4096),
      percentLabelMode: ["without", "with", "off", "without"][(mode >> 20) & 3],
      showLut: !(mode & 8192), showBackground: !(mode & 16384), export3d: !(mode & 32768),
      chartTheme: chartThemeOptions[Number((modeValue >> 51n) & 3n)][0],
      uiBrightness: decodeTone(41n), uiSaturation: decodeTone(46n),
      yAxisMode: ["dynamic", "static", "off", "dynamic"][(mode >> 24) & 3]
    },
    output: {
      ...(exportFormat ? { exportFormat } : {}),
      a4Mode: true,
      a4Orientation: mode & 128 ? "landscape" : mode & 64 ? "portrait" : "auto",
      a4DiagramFormat: ["auto", "1x1", "1x2", "1x3", "2x2", "2x3", "auto", "auto"][(mode >>> 29) & 7],
      outputBarWidth: modeValue & (1n << 53n) ? "adapted" : "standard",
      hideEmptyClusters: Boolean(modeValue & (1n << 33n))
    }
  });
}
function applySettingsSnapshot(snapshot, { ui = true, output = true } = {}) {
  const clean = sanitizeSettingsSnapshot(snapshot);
  if (ui) for (const [key, value] of Object.entries(clean.ui)) {
    if (key === "yAxisMode") yAxisMode = value;
    else if (key === "barStyle") setBarStyle(value);
    else state[key] = value;
  }
  if (output) for (const [key, value] of Object.entries(clean.output)) {
    if (key === "exportFormat") document.querySelector("#export-format").value = value;
    else state[key] = value;
  }
  state.a4Mode = true;
  if (state.a4Orientation === "landscape" && state.a4DiagramFormat === "1x3") state.a4DiagramFormat = "1x2";
  if (!state.showLabels) state.showSinceElection = false;
  setCycleButton(els.changeMode, state.showSinceElection ? state.changeMode : "off", labelModeOptions.change);
  setCycleButton(els.sinceElectionMode, state.sinceElectionMode, labelModeOptions.since);
  setCycleButton(els.barNeonMode, state.barStyle, barStyleOptions);
  setCycleButton(document.querySelector("#ui-color-mode"), state.chartTheme, chartThemeOptions);
  syncUiColorControls();
  els.fullRegionNames.checked = !state.fullRegionNames;
  els.showSinceElection.checked = state.showSinceElection;
  els.showBrackets.checked = state.showBrackets;
  els.showLabels.checked = state.showLabels;
  els.showBarColors.checked = state.barColors;
  els.showPercentValues.checked = state.showPercentValues;
  els.showLut.checked = state.showLut;
  els.showBackground.checked = state.showBackground;
  document.querySelector("#export-3d").checked = state.export3d;
  document.querySelector("#a4-mode").checked = state.a4Mode;
  setCycleButton(els.abbreviationMode, state.fullRegionNames ? "off" : "on", [["on", "An"], ["off", "Aus"]]);
  setCycleButton(els.regionLabelMode, state.regionLabelMode, labelModeOptions.rotation);
  setCycleButton(els.partyLabelMode, state.partyLabelMode, labelModeOptions.rotation);
  setCycleButton(els.percentLabelMode, state.showPercentValues ? state.percentLabelMode : "off", labelModeOptions.percent);
  setCycleButton(els.barColorMode, state.barColorMode, [["party", "Parteifarben"], ["lightblue", "Hellblau"], ["gray", "Grau"]]);
  setCycleButton(document.querySelector("#y-axis-mode"), yAxisMode, [["static", "Statisch"], ["dynamic", "Dynamisch"], ["off", "Aus"]]);
  setCycleButton(document.querySelector("#background-mode"), state.showBackground ? "on" : "off", [["on", "An"], ["off", "Aus"]]);
  setCycleButton(document.querySelector("#brackets-mode"), state.showBrackets ? "on" : "off", [["on", "An"], ["off", "Aus"]]);
  syncEmptyClusterControls();
  updateA4Controls();
  render(false);
}
function readPersonalPreferences(result) {
  return {
    personalSlot: Number(result.personalSlot) || 0,
    alwaysUse: Boolean(result.alwaysUse),
    keepCurrentSettings: !result.alwaysUse && Boolean(result.keepCurrentSettings)
  };
}
function selectedPersonalSettings() {
  const { personalSlot } = personalPreferences;
  return personalSlot ? settingsSlots.find(item => item.slot === personalSlot)?.settings || null : standardSettingsSnapshot;
}
function personalSettingsDiffer(snapshot) {
  if (!snapshot) return false;
  const normalized = sanitizeSettingsSnapshot(snapshot);
  const current = captureSettingsSnapshot();
  return ["ui", "output"].some(section => Object.entries(normalized[section] || {}).some(([key, value]) => current[section][key] !== value));
}
function syncPersonalSettingsControls() {
  const { personalSlot, alwaysUse, keepCurrentSettings } = personalPreferences;
  document.querySelectorAll(".settings-personal-check").forEach(choice => {
    choice.checked = Number(choice.value) === personalSlot;
  });
  document.querySelector("#settings-always-use").checked = alwaysUse;
  document.querySelector("#settings-ask-again").hidden = !keepCurrentSettings;
  document.querySelector("#settings-login-hint").textContent = alwaysUse
    ? "Mein Start gilt auch beim Anmelden in einem laufenden Projekt."
    : keepCurrentSettings ? "Beim Anmelden bleiben die Einstellungen des laufenden Projekts erhalten."
    : "Bei abweichenden Projekteinstellungen erscheint beim Anmelden eine Rückfrage.";
}
function syncSettingsBusy() {
  const busy = Boolean(settingsMutation || preferenceSave);
  document.querySelector("#settings-save-open").disabled = busy;
  document.querySelectorAll(".settings-slot-delete, .settings-global-check").forEach(control => {
    control.disabled = busy || control.dataset.empty === "true";
  });
  document.querySelector("#settings-slot-list").inert = settingsMutation;
  document.querySelector(".settings-login-choice").inert = settingsMutation;
}

// Keep the latest choice visible while writing complete snapshots in click order.
// A response from a previous login must never change the next account's UI.
function savePersonalSettingsPreferences(changes) {
  const owner = currentReportIdentity;
  if (!owner || settingsMutation) return Promise.resolve(false);
  const next = readPersonalPreferences({ ...personalPreferences, ...changes });
  personalPreferences = next;
  syncPersonalSettingsControls();
  const message = document.querySelector("#settings-message");
  message.textContent = "Starteinstellung wird gespeichert …";
  const write = async () => {
    if (owner !== currentReportIdentity) return false;
    try {
      let result = await reportRequest("/settings/preferences", { method: "PUT", body: JSON.stringify(next) });
      if (owner !== currentReportIdentity) return false;
      // Previous workers acknowledged the write without returning the values.
      if (result.personalSlot === undefined) result = await reportRequest("/settings/slots", { cache: "no-store" });
      if (owner !== currentReportIdentity) return false;
      const saved = readPersonalPreferences(result);
      if (Object.keys(next).some(key => saved[key] !== next[key])) throw new Error("Die Starteinstellung wurde nicht übernommen.");
      savedPreferences = saved;
      if (personalPreferences === next) {
        personalPreferences = saved;
        message.textContent = "Starteinstellung gespeichert.";
      }
      return true;
    } catch (error) {
      if (owner === currentReportIdentity && personalPreferences === next) {
        personalPreferences = savedPreferences;
        syncPersonalSettingsControls();
        message.textContent = "Speichern fehlgeschlagen. " + error.message;
      }
      return false;
    }
  };
  const pending = (preferenceSave || Promise.resolve()).then(write).finally(() => {
    if (preferenceSave !== pending) return;
    preferenceSave = null;
    syncSettingsBusy();
  });
  preferenceSave = pending;
  syncSettingsBusy();
  return pending;
}
async function applyLoginSettings(freshStart) {
  const own = selectedPersonalSettings();
  if (!own) return;
  if (freshStart || personalPreferences.alwaysUse) {
    applySettingsSnapshot(own);
    return;
  }
  if (personalPreferences.keepCurrentSettings || !personalSettingsDiffer(own)) return;
  const owner = currentReportIdentity;
  const decision = await askPersonalSettingsOnLogin();
  if (owner !== currentReportIdentity) return;
  if (decision.own) applySettingsSnapshot(own);
  if (!decision.remember) return;
  const saved = await savePersonalSettingsPreferences({ alwaysUse: decision.own, keepCurrentSettings: !decision.own });
  if (!saved && owner === currentReportIdentity) {
    await openProjectActionDialog({
      title: "Auswahl nicht gespeichert",
      message: "Die Auswahl gilt für diese Anmeldung. Beim nächsten Mal wird erneut gefragt.",
      choices: [{ value: "continue", label: "Weiter" }], showCancel: false
    });
  }
}
async function loadStandardSettings() {
  if (!reportApiUrl) return;
  const response = await fetch(`${reportApiUrl}/settings/slots/public`, { cache: "no-store" });
  if (!response.ok) throw new Error("Standard konnte nicht geladen werden.");
  const { standard } = await response.json();
  standardSettingsSnapshot = standard?.settings ? sanitizeSettingsSnapshot(standard.settings) : initialSettingsSnapshot;
}
function resetAccountSettings() {
  settingsLoadId++;
  settingsSlots = [];
  settingsSlotLimit = 0;
  standardSettingsSlot = 0;
  personalPreferences = savedPreferences = readPersonalPreferences({});
  preferenceSave = null;
  settingsMutation = false;
  document.querySelector("#settings-slot-list").replaceChildren();
  document.querySelector("#settings-save-slot").replaceChildren();
  document.querySelector("#settings-input-code").value = "";
  document.querySelector("#settings-name-input").value = "";
  document.querySelector("#settings-message").textContent = "";
  document.querySelector('input[name="settings-source"][value="current"]').checked = true;
  document.querySelector("#settings-save-ui").checked = true;
  document.querySelector("#settings-save-output").checked = true;
}
async function refreshSettingsSlots() {
  if (!currentReportRole) {
    resetAccountSettings();
    renderSettingsSlots();
    return;
  }
  const owner = currentReportIdentity;
  const before = personalPreferences;
  const loadId = ++settingsLoadId;
  const result = await reportRequest("/settings/slots", { cache: "no-store" });
  if (owner !== currentReportIdentity || loadId !== settingsLoadId) return;
  settingsSlots = result.slots || [];
  settingsSlotLimit = result.limit;
  standardSettingsSlot = Number(result.standardSlot) || 0;
  if (!preferenceSave && before === personalPreferences) {
    personalPreferences = savedPreferences = readPersonalPreferences(result);
  }
  renderSettingsSlots();
}
async function updateSettingsSlot(action, successMessage) {
  const owner = currentReportIdentity;
  if (!owner || settingsMutation || preferenceSave) return;
  const message = document.querySelector("#settings-message");
  settingsMutation = true;
  syncSettingsBusy();
  let changed = false;
  try {
    await action();
    changed = true;
    if (owner !== currentReportIdentity) return;
    await refreshSettingsSlots();
    if (owner !== currentReportIdentity) return;
    await loadStandardSettings();
    if (owner === currentReportIdentity) {
      renderSettingsSlots();
      message.textContent = successMessage;
    }
  } catch (error) {
    if (owner !== currentReportIdentity) return;
    if (["GLOBAL_OVERWRITE_REQUIRED", "GLOBAL_REPLACEMENT_REQUIRED"].includes(error.code)) {
      // The global selection changed in another window. Never silently retry a write.
      try { await refreshSettingsSlots(); } catch { /* Keep the original warning. */ }
    }
    if (owner !== currentReportIdentity) return;
    renderSettingsSlots();
    message.textContent = changed ? successMessage + " Aktualisierung fehlgeschlagen. " + error.message : error.message;
  } finally {
    if (owner === currentReportIdentity) {
      settingsMutation = false;
      syncSettingsBusy();
    }
  }
}
function renderSettingsSlots() {
  const guest = !currentReportRole;
  const list = document.querySelector(guest ? "#guest-settings-slot-list" : "#settings-slot-list");
  list.replaceChildren();
  document.querySelector("#settings-global-legend").hidden = currentReportRole !== "Admin";
  list.classList.toggle("is-admin", currentReportRole === "Admin");
  const addRow = (label, snapshot, { slot = 0, removable = false, global = false, personal = false } = {}) => {
    const row = document.createElement("div"); row.className = "settings-slot-row";
    const use = document.createElement("button"); use.type = "button"; use.textContent = label; use.title = snapshot ? label : `${label} (überschreibbar)`;
    use.disabled = !snapshot;
    use.addEventListener("click", () => { applySettingsSnapshot(snapshot); document.querySelector("#settings-message").textContent = `${label} übernommen.`; });
    row.append(use);
    if (personal) {
      const choice = document.createElement("input"); choice.type = "radio"; choice.name = "settings-personal-slot"; choice.className = "settings-personal-check";
      choice.value = String(slot);
      choice.disabled = !snapshot;
      choice.title = "Als persönliche Starteinstellung wählen";
      choice.setAttribute("aria-label", label + " als persönliche Starteinstellung wählen");
      choice.addEventListener("change", () => {
        if (choice.checked && slot !== personalPreferences.personalSlot) savePersonalSettingsPreferences({ personalSlot: slot });
      });
      row.append(choice);
    }
    if (global) {
      const mark = document.createElement("input");
      mark.type = "radio";
      mark.name = "settings-global-slot";
      mark.className = "settings-global-check";
      mark.checked = slot === standardSettingsSlot;
      mark.dataset.empty = String(!snapshot);
      mark.title = "Als globalen Standard festlegen";
      mark.setAttribute("aria-label", label + " als globalen Standard festlegen");
      mark.addEventListener("change", async () => {
        if (!mark.checked || slot === standardSettingsSlot) return;
        const owner = currentReportIdentity;
        const confirmed = await openProjectActionDialog({
          title: "UI global ändern?",
          message: "„" + label + "“ wird der Standard für alle, die ohne persönliche Vorgabe starten.",
          choices: [{ value: "change", label: "Global ändern", danger: true }]
        });
        if (owner !== currentReportIdentity) return;
        if (confirmed !== "change") { renderSettingsSlots(); return; }
        await updateSettingsSlot(() => reportRequest("/settings/slots/standard", {
          method: "PUT", body: JSON.stringify({ slot })
        }), "Globaler Standard geändert.");
      });
      row.append(mark);
    }
    if (removable) {
      const locked = global && slot === standardSettingsSlot;
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "settings-slot-delete";
      remove.dataset.empty = String(!snapshot);
      remove.classList.toggle("is-locked", locked);
      remove.innerHTML = locked
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m-9 0 1 13h10l1-13M10 11v5m4-5v5"/></svg>';
      remove.title = locked ? "Globaler Standard geschützt" : label + " löschen";
      remove.setAttribute("aria-label", remove.title);
      remove.addEventListener("click", async () => {
        if (locked) {
          await openProjectActionDialog({
            title: "Globaler Standard geschützt",
            message: "Wähle zuerst bei einem anderen belegten Platz den roten Kreis für „Global“. Danach kannst du „" + label + "“ löschen.",
            choices: [{ value: "back", label: "Zurück" }], showCancel: false
          });
          return;
        }
        const owner = currentReportIdentity;
        const message = "„" + label + "“ wird gelöscht." + (slot === personalPreferences.personalSlot ? " Für „Mein Start“ gilt danach der Standard." : "");
        const answer = await openProjectActionDialog({ title: "Einstellungen löschen?", message, choices: [{ value: "delete", label: "Löschen", danger: true }] });
        if (answer !== "delete" || owner !== currentReportIdentity) return;
        await updateSettingsSlot(() => reportRequest("/settings/slots/" + slot, { method: "DELETE" }), "Einstellungen gelöscht.");
      });
      row.append(remove);
    }
    list.append(row);
  };
  if (!guest) for (let slot = 1; slot <= settingsSlotLimit; slot += 1) {
    const saved = settingsSlots.find(item => item.slot === slot);
    addRow(saved ? `${slot}. ${saved.title}` : `${slot}. Leer`, saved?.settings, { slot, removable: true, personal: true, global: currentReportRole === "Admin" });
  }
  if (projectSettingsSnapshot) addRow("Projektsettings", projectSettingsSnapshot);
  addRow("Standard", standardSettingsSnapshot || initialSettingsSnapshot, { personal: !guest });
  document.querySelector("#settings-editor").hidden = guest;
  syncPersonalSettingsControls();
  syncSettingsBusy();
}
function askSettingsName() {
  const dialog = document.querySelector("#settings-name-dialog");
  const name = document.querySelector("#settings-name-input");
  const slots = document.querySelector("#settings-save-slot");
  name.value = "";
  renderSaveSlots(slots, settingsSlots, settingsSlotLimit, (slot, saved) => {
    const global = slot === standardSettingsSlot ? " · Global" : "";
    return slot + ". " + (saved?.title || "Leer") + global;
  });
  dialog.returnValue = "";
  dialog.showModal(); requestAnimationFrame(() => name.focus());
  return new Promise(resolve => dialog.addEventListener("close", () => resolve(dialog.returnValue === "save" ? { title: name.value.trim(), slot: Number(slots.querySelector('[aria-pressed="true"]').value) } : null), { once: true }));
}
async function saveSettingsSlot() {
  const message = document.querySelector("#settings-message");
  message.textContent = "";
  const source = document.querySelector('input[name="settings-source"]:checked')?.value;
  const snapshot = source === "code" ? decodeSettingsCode(document.querySelector("#settings-input-code").value.trim()) : captureSettingsSnapshot();
  const ui = document.querySelector("#settings-save-ui").checked;
  const output = document.querySelector("#settings-save-output").checked;
  if (!ui && !output) throw new Error("Bitte UI und/oder Ausgabe auswählen.");
  const selected = { ui: ui ? snapshot.ui : {}, output: output ? snapshot.output : {} };
  if (!Object.keys(selected.ui).length && !Object.keys(selected.output).length) throw new Error("Der Code enthält für diese Auswahl keine Einstellungen.");
  const owner = currentReportIdentity;
  if (!owner || settingsMutation || preferenceSave) return;
  const cancelled = () => {
    if (owner === currentReportIdentity) message.textContent = "Speichern abgebrochen.";
  };
  const choice = await askSettingsName();
  if (!choice || owner !== currentReportIdentity) return cancelled();
  if (!choice.title) throw new Error("Bitte eine Bezeichnung eingeben.");
  const existing = settingsSlots.find(item => item.slot === choice.slot);
  const payload = { title: choice.title, settings: selected };
  if (currentReportRole === "Admin" && choice.slot === standardSettingsSlot) {
    if (!await confirmGlobalSettingsOverwrite(existing?.title || choice.title)) return cancelled();
    payload.confirmGlobalOverwrite = true;
  } else if (existing) {
    const confirmed = await openProjectActionDialog({
      title: "Einstellungen überschreiben?",
      message: "„" + existing.title + "“ wird durch „" + choice.title + "“ ersetzt.",
      choices: [{ value: "overwrite", label: "Überschreiben", danger: true }]
    });
    if (confirmed !== "overwrite") return cancelled();
  }
  if (owner !== currentReportIdentity) return;
  await updateSettingsSlot(() => reportRequest("/settings/slots/" + choice.slot, {
    method: "PUT", body: JSON.stringify(payload)
  }), choice.title + " gespeichert.");
}

const notificationRegions = Object.keys(REGION_CODES);
const defaultNotificationSettings = () => ({ enabled: false, polls: true, system: true, regions: [...notificationRegions] });
function readNativeNotificationSettings() {
  if (!window.AndroidApp?.getNotificationSettings) return defaultNotificationSettings();
  try {
    const value = JSON.parse(window.AndroidApp.getNotificationSettings() || "{}");
    return {
      enabled: Boolean(value.enabled),
      polls: value.polls !== false,
      system: value.system !== false,
      regions: Array.isArray(value.regions) ? value.regions.filter(region => notificationRegions.includes(region)) : [...notificationRegions]
    };
  } catch (error) { return defaultNotificationSettings(); }
}
function notificationSettingsFromForm() {
  return {
    enabled: document.querySelector("#notifications-enabled").checked,
    polls: document.querySelector("#notifications-polls").checked,
    system: document.querySelector("#notifications-system").checked,
    regions: [...document.querySelectorAll("#notification-region-list input:checked")].map(input => input.value)
  };
}
function updateNotificationFormState() {
  const enabled = document.querySelector("#notifications-enabled").checked;
  const polls = document.querySelector("#notifications-polls").checked;
  document.querySelector("#notification-options").classList.toggle("is-disabled", !enabled);
  document.querySelectorAll("#notification-region-list input").forEach(input => { input.disabled = !enabled || !polls; });
}
function saveNativeNotificationSettings() {
  if (!window.AndroidApp?.saveNotificationSettings) return;
  const settings = notificationSettingsFromForm();
  window.AndroidApp.saveNotificationSettings(JSON.stringify(settings));
  updateNotificationFormState();
  document.querySelector("#notification-settings-message").textContent = settings.enabled
    ? "Einstellungen gespeichert. Android fragt gegebenenfalls noch nach der Benachrichtigungsberechtigung."
    : "Benachrichtigungen sind deaktiviert.";
}
function renderNotificationSettings() {
  const isAndroid = Boolean(window.AndroidApp?.getNotificationSettings);
  document.querySelector("#notification-device-settings").hidden = !isAndroid;
  document.querySelector("#notification-admin-form").hidden = currentReportRole !== "Admin";
  if (!isAndroid) return;
  const list = document.querySelector("#notification-region-list");
  if (!list.childElementCount) notificationRegions.forEach(region => {
    const label = document.createElement("label");
    label.className = "notification-setting";
    label.innerHTML = `<span><strong>${region}</strong></span><span class="switch"><input type="checkbox" value="${region}"><span></span></span>`;
    label.querySelector("input").addEventListener("change", saveNativeNotificationSettings);
    list.append(label);
  });
  const settings = readNativeNotificationSettings();
  document.querySelector("#notifications-enabled").checked = settings.enabled;
  document.querySelector("#notifications-polls").checked = settings.polls;
  document.querySelector("#notifications-system").checked = settings.system;
  list.querySelectorAll("input").forEach(input => { input.checked = settings.regions.includes(input.value); });
  document.querySelector("#notification-settings-message").textContent = "";
  updateNotificationFormState();
}
async function loadNotificationInterval() {
  const control = document.querySelector("#notification-interval-fast");
  const message = document.querySelector("#notification-interval-message");
  if (currentReportRole !== "Admin") return;
  message.textContent = "Prüfintervall wird geladen …";
  try {
    const result = await reportRequest("/settings/notification-interval");
    control.checked = result.intervalMinutes === 1;
    message.textContent = `Aktuell: ${control.checked ? "1 Minute" : "30 Minuten"}.`;
  } catch (error) { message.textContent = error.message; }
}
async function saveNotificationInterval() {
  const control = document.querySelector("#notification-interval-fast");
  const message = document.querySelector("#notification-interval-message");
  const intervalMinutes = control.checked ? 1 : 30;
  control.disabled = true;
  message.textContent = "Prüfintervall wird gespeichert …";
  try {
    await reportRequest("/settings/notification-interval", { method: "PATCH", body: JSON.stringify({ intervalMinutes }) });
    message.textContent = `Für alle Apps und Benutzer auf ${intervalMinutes === 1 ? "1 Minute" : "30 Minuten"} gestellt.`;
  } catch (error) {
    control.checked = !control.checked;
    message.textContent = error.message;
  } finally { control.disabled = false; }
}
async function loadNotificationHistory() {
  const list = document.querySelector("#notification-history-list");
  const message = document.querySelector("#notification-history-message");
  const limit = currentReportRole === "Admin" ? 20 : 3;
  list.replaceChildren();
  message.textContent = "Benachrichtigungen werden geladen …";
  try {
    const result = await reportRequest("/notifications/system");
    const messages = Array.isArray(result.messages) ? result.messages.slice(0, limit) : [];
    if (!messages.length) {
      message.textContent = "Noch keine Benachrichtigungen vorhanden.";
      return;
    }
    messages.forEach(item => {
      const article = document.createElement("article");
      article.className = "notification-history-item";
      const title = document.createElement("strong");
      title.textContent = item.title || "Sonntagsfragen";
      const body = document.createElement("p");
      body.textContent = item.body || "";
      const time = document.createElement("time");
      const created = new Date(item.created_at);
      time.textContent = Number.isNaN(created.getTime()) ? "" : created.toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" });
      article.append(title, body, time);
      list.append(article);
    });
    message.textContent = currentReportRole === "Admin" ? "Die letzten 20 Benachrichtigungen." : "Die letzten drei Benachrichtigungen.";
  } catch (error) { message.textContent = error.message; }
}

const developerFeatures = [
  ["intro", "Intro"], ["deviceForce", "Startansicht"], ["tabMode", "Reitermodus"], ["dataUpdate", "Datenupdate"],
  ["pollDateSelection", "Umfragen: Zeitmodi"],
  ["abbreviations", "Abkürzungen"], ["sinceElection", "Veränderung"],
  ["labels", "Beschriftungen"], ["regionLabelMode", "Beschriftung: Parlamente"], ["partyLabelMode", "Beschriftung: Parteien"], ["percentLabelMode", "Beschriftung: Prozentwerte"], ["sinceElectionMode", "Beschriftung: Veränderungsfarbe"],
  ["barColors", "Balken"], ["barColorMode", "Balken: Farbe"], ["barNeon", "Balken: Stil"], ["percentValues", "Prozentwerte"],
  ["lut", "LUT"], ["yAxisMode", "LUT: Y-Achse"], ["background", "LUT: Hintergrund"], ["brackets", "LUT: Klammern"], ["viewSize", "Diagrammzoom"], ["uiScale", "Größe der Bedienelemente"],
  ["preview", "Vorschau"], ["a4DiagramFormat", "A4-Diagrammformat"], ["export3d", "3D (für Grafikausgabe)"]
];
const developerWidths = { mobile: "Bis 900 px", desktop: "Über 900 px" };
const developerVisibilityOnly = new Set(["preview", "a4DiagramFormat"]);
const developerFeatureOptions = {
  deviceForce: [["desktop", "Desktop"], ["mobile", "Mobil"]],
  regionLabelMode: [["auto", "Auto"], ["0", "0°"], ["90", "90°"], ["off", "Aus"]],
  partyLabelMode: [["auto", "Auto"], ["0", "0°"], ["90", "90°"], ["off", "Aus"]],
  percentLabelMode: [["with", "Mit %"], ["without", "Ohne %"], ["off", "Aus"]],
  sinceElectionMode: [["color", "Farbig"], ["gray", "Grau"]],
  barColorMode: [["party", "Parteifarben"], ["lightblue", "Hellblau"], ["gray", "Grau"]],
  barNeon: barStyleOptions,
  yAxisMode: [["static", "Statisch"], ["dynamic", "Dynamisch"], ["off", "Aus"]]
};
const developerDefaultValue = (key, platform) => ({
  deviceForce: platform === "mobile" ? "mobile" : "desktop", regionLabelMode: "auto", partyLabelMode: "auto",
  percentLabelMode: "without", sinceElectionMode: "color", barColorMode: "party", barNeon: "neon", yAxisMode: "static"
}[key] ?? !["export3d", "tabMode", "pollDateSelection"].includes(key));
const defaultDeveloperSettings = () => {
  const defaults = {
    mobile: Object.fromEntries(developerFeatures.map(([key]) => [key, { visible: true, value: developerDefaultValue(key, "mobile") }])),
    desktop: Object.fromEntries(developerFeatures.map(([key]) => [key, { visible: true, value: developerDefaultValue(key, "desktop") }]))
  };
  ["mobile", "desktop"].forEach(platform => {
    // Older clients still expect these fields. This UI always uses full screen and A4.
    for (const key of ["fullscreen", "fullscreenDefault", "a4Output"]) defaults[platform][key] = { visible: true, value: true };
    defaults[platform].helperAppAccess = { visible: false, value: false };
    ["helperAndroidAccess", "helperMacAccess", "helperIntroAccess"].forEach(key => { defaults[platform][key] = { visible: false, value: false }; });
  });
  return defaults;
};
let developerSettings = defaultDeveloperSettings();
let publicDeveloperSettingsPromise;
let developerSaveTimer = null;
let developerSaveQueue = Promise.resolve();
let developerRevision = 0;
let developerSettingsLoaded = false;
let developerReadFailed = false;
const completeDeveloperSettings = input => {
  const defaults = defaultDeveloperSettings();
  // Only migrate local settings on the first successful load. Later partial
  // responses must preserve the last valid value for each missing field.
  const legacy = key => {
    if (developerSettingsLoaded) return null;
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  };
  const tabMode = legacy("developer-tab-mode");
  const helperApp = legacy("helper-app-access");
  const helperFeatures = legacy("helper-feature-access");
  let received = false;
  for (const platform of Object.keys(defaults)) {
    for (const key of Object.keys(defaults[platform])) {
      const current = developerSettings[platform][key];
      const incoming = input?.[platform]?.[key];
      if (incoming === undefined) {
        const old = key === "tabMode" ? tabMode?.[platform] : key === "helperAppAccess" ? helperApp
          : key.startsWith("helper") ? helperFeatures?.[key] : null;
        defaults[platform][key] = { ...current, value: typeof old === "boolean" ? old : current.value };
        continue;
      }
      let value = incoming?.value;
      if (key === "barNeon" && typeof value === "boolean") value = value ? "neon" : "matt";
      const options = developerFeatureOptions[key];
      const valid = options ? options.some(([id]) => id === value) || (key === "sinceElectionMode" && value === "off")
        : typeof value === "boolean";
      if (!valid || typeof incoming?.visible !== "boolean") throw new Error("Ungültige Mastereinstellungen.");
      defaults[platform][key] = { visible: incoming.visible, value };
      received = true;
    }
  }
  if (!received) throw new Error("Mastereinstellungen fehlen.");
  return defaults;
};

const helperFeatureEnabled = key => Boolean(developerSettings.mobile[key]?.value || developerSettings.desktop[key]?.value);
loadAppRelease();

async function fetchDeveloperSettings(force = false) {
  if (developerSaveTimer !== null) return developerSettings;
  if (force) publicDeveloperSettingsPromise = null;
  if (!publicDeveloperSettingsPromise) {
    const request = fetch(`${reportApiUrl}/settings/developer?update=${Date.now()}`, { cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Mastereinstellungen sind nicht erreichbar.");
        const payload = await response.json();
        if (request === publicDeveloperSettingsPromise) {
          developerSettings = completeDeveloperSettings(payload.settings);
          developerSettingsLoaded = true;
          developerReadFailed = false;
        }
        return developerSettings;
      })
      .catch(() => {
        if (request === publicDeveloperSettingsPromise) developerReadFailed = true;
        return developerSettings;
      });
    publicDeveloperSettingsPromise = request;
  }
  return publicDeveloperSettingsPromise;
}

async function refreshDeveloperSettings(opening = false) {
  if (developerSaveTimer !== null) return;
  const previous = platformDeveloperSettings();
  const previousAll = developerSettings;
  const wasLoaded = developerSettingsLoaded;
  const failedBefore = developerReadFailed;
  const pending = fetchDeveloperSettings(true);
  const request = publicDeveloperSettingsPromise;
  await pending;
  if (request !== publicDeveloperSettingsPromise) return;
  const different = wasLoaded !== developerSettingsLoaded || JSON.stringify(developerSettings) !== JSON.stringify(previousAll);
  if (!different && !opening && failedBefore === developerReadFailed) return;
  const current = platformDeveloperSettings();
  if (developerFeatures.some(([key]) => current[key].visible !== previous[key].visible
    || (!developerVisibilityOnly.has(key) && current[key].value !== previous[key].value))) {
    applyDeveloperSettings(previous);
    if (state.data) render(false);
  }
  if ((different || failedBefore !== developerReadFailed) && currentReportRole) applyHelperFeatureAccess();
  const panel = document.querySelector("#report-developer");
  if (panel && !panel.hidden && currentReportRole) {
    const message = document.querySelector("#report-developer-message");
    if (developerReadFailed) message.textContent = developerSettingsLoaded
      ? "Abruf fehlgeschlagen. Die zuletzt geladenen Vorgaben bleiben sichtbar."
      : "Die Mastereinstellungen konnten nicht geladen werden.";
    else if (opening || failedBefore) message.textContent = "";
    if (!developerSettingsLoaded) document.querySelector("#report-developer-list").replaceChildren();
    else if (opening || different || failedBefore) renderDeveloperSettings(currentReportRole !== "Admin");
  }
}

function platformDeveloperSettings() {
  return developerSettings[startsMobile ? "mobile" : "desktop"];
}

let dataUpdatePending = false;
function syncDataUpdateButtons() {
  const disabled = dataUpdatePending || !platformDeveloperSettings().dataUpdate.value;
  els.updateData.disabled = disabled;
  els.reportUpdateData.disabled = disabled;
}

function applyDeveloperSettings(previous = null) {
  const settings = platformDeveloperSettings();
  const setVisible = (selector, visible) => {
    const node = document.querySelector(selector);
    if (node) node.hidden = !visible;
  };
  const changed = key => !previous || previous[key]?.value !== settings[key]?.value;
  if (changed("deviceForce")) {
    state.mobileView = settings.deviceForce.value === "mobile";
    state.electionDates = !state.mobileView;
  }
  if (changed("abbreviations")) state.fullRegionNames = !settings.abbreviations.value;
  if (changed("brackets")) state.showBrackets = Boolean(settings.brackets.value);
  if (changed("labels")) setLabelsEnabled(settings.labels.value);
  if (changed("sinceElection")) state.showSinceElection = state.showLabels && Boolean(settings.sinceElection.value);
  if (changed("regionLabelMode")) state.regionLabelMode = settings.regionLabelMode.value;
  if (changed("partyLabelMode")) state.partyLabelMode = settings.partyLabelMode.value;
  if (changed("percentLabelMode")) state.percentLabelMode = settings.percentLabelMode.value;
  if (changed("sinceElectionMode")) state.sinceElectionMode = settings.sinceElectionMode.value === "gray" ? "gray" : "color";
  if (changed("barColors")) state.barColors = Boolean(settings.barColors.value);
  if (changed("barColorMode")) state.barColorMode = settings.barColorMode.value;
  if (changed("barNeon")) setBarStyle(settings.barNeon.value);
  if (changed("percentValues") || changed("percentLabelMode")) {
    state.showPercentValues = Boolean(settings.percentValues.value) && state.percentLabelMode !== "off";
  }
  if (changed("pollDateSelection")) {
    setPollTimeMode(settings.pollDateSelection.value ? "free" : "current");
    if (previous && state.data) updatePollOptions();
  }
  if (changed("lut")) state.showLut = Boolean(settings.lut.value);
  if (changed("yAxisMode")) yAxisMode = settings.yAxisMode.value;
  setCycleButton(document.querySelector("#y-axis-mode"), yAxisMode, [["static", "Statisch"], ["dynamic", "Dynamisch"], ["off", "Aus"]]);
  if (changed("background")) state.showBackground = Boolean(settings.background.value);
  if (changed("viewSize")) {
    state.viewSizeEnabled = Boolean(settings.viewSize.value);
    state.viewZoomEnabled = state.viewSizeEnabled;
  }
  els.viewZoomEnabled.checked = state.viewZoomEnabled;
  if (!previous) {
    state.fullscreenEnabled = true;
    els.fullscreenEnabled.checked = true;
    state.fullscreenDefault = true;
    state.a4Mode = true;
  }
  if (changed("export3d")) state.export3d = Boolean(settings.export3d.value);
  if (changed("tabMode")) state.tabMode = Boolean(settings.tabMode?.value);
  if (previous) {
    // A live update must leave the switches in sync with what the chart shows.
    els.mobileView.checked = state.mobileView;
    els.electionDates.checked = state.electionDates;
    els.fullRegionNames.checked = !state.fullRegionNames;
    els.showSinceElection.checked = state.showSinceElection;
    els.showBrackets.checked = state.showBrackets;
    els.showBarColors.checked = state.barColors;
    els.showLut.checked = state.showLut;
    els.showBackground.checked = state.showBackground;
    els.showPercentValues.checked = state.showPercentValues;
    document.querySelector("#export-3d").checked = state.export3d;
    setCycleButton(els.abbreviationMode, state.fullRegionNames ? "off" : "on", [["on", "An"], ["off", "Aus"]]);
    setCycleButton(els.regionLabelMode, state.regionLabelMode, labelModeOptions.rotation);
    setCycleButton(els.partyLabelMode, state.partyLabelMode, labelModeOptions.rotation);
    setCycleButton(els.percentLabelMode, state.showPercentValues ? state.percentLabelMode : "off", labelModeOptions.percent);
    setCycleButton(document.querySelector("#background-mode"), state.showBackground ? "on" : "off", [["on", "An"], ["off", "Aus"]]);
    setCycleButton(document.querySelector("#brackets-mode"), state.showBrackets ? "on" : "off", [["on", "An"], ["off", "Aus"]]);
  }
  document.querySelector("#header-tab-mode-setting").hidden = !settings.tabMode?.visible;
  updateSelectionTabMode();
  setVisible("#chart-settings .view-switch", settings.deviceForce.visible);
  setVisible("#fullscreen-report-tools .view-switch", settings.deviceForce.visible);
  setVisible("#update-data", settings.dataUpdate.visible);
  setVisible("#report-update-data", settings.dataUpdate.visible);
  setVisible(".poll-time-switch", settings.pollDateSelection.visible);
  setVisible("#abbreviation-mode", settings.abbreviations.visible);
  setVisible("#brackets-mode", settings.brackets.visible);
  setVisible(".labels-choice", settings.labels.visible);
  setVisible("#region-label-mode", settings.regionLabelMode.visible);
  setVisible("#party-label-mode", settings.partyLabelMode.visible);
  setVisible("#percent-label-mode", settings.percentLabelMode.visible && settings.percentValues.visible);
  setVisible(".change-options-group", settings.sinceElection.visible);
  setVisible("#change-mode", settings.sinceElectionMode.visible && settings.sinceElection.visible);
  setVisible("#since-election-mode", settings.sinceElectionMode.visible && settings.sinceElection.visible);
  setVisible(".bar-colors-choice", settings.barColors.visible);
  setVisible("#bar-color-mode", settings.barColorMode.visible);
  setVisible("#bar-neon-mode", settings.barNeon.visible);
  setVisible(".lut-choice", settings.lut.visible);
  setVisible("#background-mode", settings.background.visible);
  setVisible("#y-axis-mode", settings.yAxisMode.visible);
  setVisible("#ui-scale-toggle", settings.uiScale.visible);
  const uiScaleToggle = document.querySelector("#ui-scale-toggle");
  if (uiScaleToggle) uiScaleToggle.disabled = !settings.uiScale.value;
  if (!settings.uiScale.visible || !settings.uiScale.value) {
    const uiScalePanel = document.querySelector("#ui-scale-panel");
    if (uiScalePanel) uiScalePanel.hidden = true;
    uiScaleToggle?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("ui-scale-open");
  }
  setChartZoomOpen(!els.viewZoomControls.hidden, settings.viewSize.visible);
  setVisible(".fullscreen-choice", false);
  els.fullscreenEnter.hidden = true;
  setVisible("#preview-export", settings.preview.visible);
  setVisible("#fullscreen-output-toggle", settings.preview.visible);
  document.querySelector("#a4-diagram-format-settings").hidden = !settings.a4DiagramFormat.visible;
  document.querySelector("#preview-a4-format").hidden = !settings.a4DiagramFormat.visible;
  const export3dChoice = document.querySelector("#export-3d")?.closest(".ui-3d-option");
  if (export3dChoice) export3dChoice.hidden = !settings.export3d.visible;
  syncDataUpdateButtons();
  els.viewSizeDown.disabled = !state.viewSizeEnabled;
  els.viewSizeUp.disabled = !state.viewSizeEnabled;
  els.viewWidthDown.disabled = !state.viewSizeEnabled;
  els.viewWidthUp.disabled = !state.viewSizeEnabled;
  els.fullscreenEnter.disabled = !state.fullscreenEnabled;
  setCycleButton(els.barColorMode, state.barColorMode, [["party", "Parteifarben"], ["lightblue", "Hellblau"], ["gray", "Grau"]]);
  setCycleButton(els.barNeonMode, state.barStyle, barStyleOptions);
  if (!previous) setFullscreenView(true);
  applyViewMode();
}

function renderDeveloperSettings(readOnly) {
  const list = document.querySelector("#report-developer-list");
  list.replaceChildren();
  const head = document.createElement("div");
  head.className = "developer-head";
  for (const text of ["Funktion", ...Object.values(developerWidths)]) {
    const heading = document.createElement("span");
    heading.textContent = text;
    head.append(heading);
  }
  list.append(head);
  developerFeatures.forEach(([key, label]) => {
    const row = document.createElement("div");
    row.className = "developer-row";
    const title = document.createElement("strong");
    title.textContent = label;
    row.append(title);
    Object.entries(developerWidths).forEach(([platform, width]) => {
      const cell = document.createElement("div");
      const setting = developerSettings[platform][key];
      const options = developerFeatureOptions[key];
      const visibilityOnly = developerVisibilityOnly.has(key);
      cell.className = "developer-platform";
      cell.classList.toggle("is-hidden", !setting.visible);
      cell.dataset.label = width;
      if (readOnly) {
        cell.classList.add("developer-platform-readonly");
        const visibility = document.createElement("span");
        visibility.className = `developer-readonly-state ${setting.visible ? "is-on" : "is-off"}`;
        visibility.textContent = setting.visible ? "Sichtbar" : "Verborgen";
        cell.append(visibility);
        if (!visibilityOnly) {
          const value = document.createElement("span");
          value.className = `developer-readonly-state ${setting.value ? "is-on" : "is-off"}`;
          value.textContent = options ? (options.find(([id]) => id === setting.value)?.[1] || "Aus")
            : (setting.value ? "Aktiv" : "Inaktiv");
          cell.append(value);
        }
        row.append(cell);
        return;
      }
      const change = (field, next) => {
        if (currentReportRole !== "Admin" || !developerSettingsLoaded) return;
        const previous = structuredClone(developerSettings[platform]);
        developerSettings[platform][key][field] = next;
        saveDeveloperSettings();
        if (platform === (startsMobile ? "mobile" : "desktop")) {
          applyDeveloperSettings(previous);
          if (state.data) render(false);
        }
      };
      const visibleLabel = document.createElement("label");
      visibleLabel.className = "developer-onoff";
      visibleLabel.title = "Funktion anzeigen";
      const visible = document.createElement("input");
      visible.type = "checkbox";
      visible.checked = setting.visible;
      visible.id = "master-visible-" + platform + "-" + key;
      visible.setAttribute("aria-label", label + " anzeigen · " + width);
      visible.addEventListener("change", () => {
        cell.classList.toggle("is-hidden", !visible.checked);
        change("visible", visible.checked);
      });
      const track = document.createElement("span");
      visibleLabel.append(visible, track);
      cell.append(visibleLabel);
      if (visibilityOnly) {
        const caption = document.createElement("label");
        caption.htmlFor = visible.id;
        caption.textContent = "Sichtbar";
        cell.append(caption);
      } else if (options) {
        const value = document.createElement("select");
        options.forEach(([optionValue, optionLabel]) => value.add(new Option(optionLabel, optionValue)));
        value.value = setting.value;
        value.setAttribute("aria-label", label + " · " + width);
        value.addEventListener("change", () => change("value", value.value));
        cell.append(value);
      } else {
        const valueLabel = document.createElement("label");
        const value = document.createElement("input");
        value.type = "checkbox";
        value.checked = Boolean(setting.value);
        value.setAttribute("aria-label", label + " aktiv · " + width);
        value.addEventListener("change", () => change("value", value.checked));
        valueLabel.append(value, " Aktiv");
        cell.append(valueLabel);
      }
      row.append(cell);
    });
    list.append(row);
  });
}

function saveDeveloperSettings() {
  clearTimeout(developerSaveTimer);
  const revision = ++developerRevision;
  // Invalidate reads started before this edit. Polling resumes after the
  // latest save, even when another edit arrives during a slow request.
  publicDeveloperSettingsPromise = null;
  const message = document.querySelector("#report-developer-message");
  message.textContent = "Änderungen werden gespeichert …";
  developerSaveTimer = setTimeout(() => {
    developerSaveQueue = developerSaveQueue.then(async () => {
      if (revision !== developerRevision) return;
      try {
        const payload = await reportRequest("/settings/developer", { method: "PATCH", body: JSON.stringify({ settings: developerSettings }) });
        if (revision !== developerRevision) return;
        const saved = completeDeveloperSettings(payload.settings);
        developerSettings = saved;
        developerSettingsLoaded = true;
        developerReadFailed = false;
        publicDeveloperSettingsPromise = Promise.resolve(saved);
        try {
          localStorage.setItem("developer-tab-mode", JSON.stringify({ mobile: saved.mobile.tabMode.value, desktop: saved.desktop.tabMode.value }));
          localStorage.setItem("helper-feature-access", JSON.stringify(Object.fromEntries(["helperAndroidAccess", "helperMacAccess", "helperIntroAccess"].map(key => [key, Boolean(saved.mobile[key]?.value || saved.desktop[key]?.value)]))));
        } catch { /* Die globalen Vorgaben sind bereits gespeichert. */ }
        message.textContent = "Einstellungen gespeichert.";
      } catch (error) {
        if (revision === developerRevision) message.textContent = error.message;
      } finally {
        if (revision === developerRevision) developerSaveTimer = null;
      }
    });
  }, 250);
}

function showEddaThanks() {
  const overlay = document.querySelector("#edda-thanks");
  const fireworks = document.querySelector("#edda-fireworks");
  if (!overlay || !fireworks) return;
  fireworks.replaceChildren();
  const colors = ["#59d9ff", "#c252ff", "#ffe04f", "#42e878", "#ff7391"];
  [[37, 42], [63, 39], [50, 62]].forEach(([originX, originY], burst) => {
    for (let index = 0; index < 12; index += 1) {
      const angle = Math.PI * 2 * index / 12 + burst * .18;
      const distance = 55 + (index % 3) * 18;
      const spark = document.createElement("span");
      spark.style.setProperty("--x", `${originX}%`);
      spark.style.setProperty("--y", `${originY}%`);
      spark.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
      spark.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
      spark.style.setProperty("--delay", `${.18 + burst * .2 + index * .012}s`);
      spark.style.setProperty("--color", colors[(index + burst) % colors.length]);
      fireworks.append(spark);
    }
  });
  if (overlay.open) overlay.close();
  overlay.classList.remove("is-playing");
  requestAnimationFrame(() => {
    overlay.classList.add("is-playing");
    overlay.showModal();
    setTimeout(() => { if (overlay.open) overlay.close(); overlay.classList.remove("is-playing"); }, 3300);
  });
}

async function loadReports() {
  const list = document.querySelector("#report-list");
  list.innerHTML = '<p class="report-empty">Einträge werden geladen …</p>';
  const { reports } = await reportRequest("/reports");
  list.replaceChildren();
  if (!reports.length) { list.innerHTML = '<p class="report-empty">Noch keine Einträge vorhanden.</p>'; return; }
  [...reports].sort((left, right) => {
    const difference = new Date(right.created_at) - new Date(left.created_at);
    return reportsNewestFirst ? difference : -difference;
  }).forEach(report => {
    const article = document.createElement("article");
    article.className = "report-entry";
    const head = document.createElement("div"); head.className = "report-entry-head";
    const workName = document.createElement("strong"); workName.textContent = report.reporter || "Reporter";
    head.append(workName);
    if (report.subject && report.subject !== "Meldung") { const title = document.createElement("span"); title.className = "report-entry-title"; title.textContent = report.subject; head.append(title); }
    if (report.configuration) { const code = document.createElement("code"); code.textContent = report.configuration; head.append(code); }
    if (currentReportRole === "Admin") {
      const remove = document.createElement("button");
      remove.className = "report-delete"; remove.type = "button"; remove.textContent = "Löschen";
      remove.addEventListener("click", async () => {
        if (!window.confirm("Diesen Eintrag wirklich löschen?")) return;
        remove.disabled = true;
        try { await reportRequest(`/reports/${encodeURIComponent(report.id)}`, { method: "DELETE" }); await loadReports(); }
        catch (error) { remove.disabled = false; window.alert(error.message); }
      });
      head.append(remove);
    }
    const body = document.createElement("p"); body.textContent = report.body;
    const meta = document.createElement("time");
    meta.dateTime = report.created_at;
    meta.textContent = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(report.created_at));
    article.append(head, body, meta);
    list.append(article);
  });
}

async function loadReportAccounts() {
  const list = document.querySelector("#report-account-list");
  list.innerHTML = '<p class="report-empty">Accounts werden geladen …</p>';
  const { accounts } = await reportRequest(`/accounts?update=${Date.now()}`, { cache: "no-store" });
  list.replaceChildren();
  accounts.forEach(account => {
    const row = document.createElement("div"); row.className = "report-account-row";
    const main = document.createElement("div"); main.className = "report-account-main";
    const name = document.createElement("strong"); name.textContent = `${account.personName} (${account.workName})`;
    const role = document.createElement("span"); role.textContent = account.role;
    const projectsButton = document.createElement("button"); projectsButton.type = "button"; projectsButton.className = "report-account-projects-button"; projectsButton.textContent = "P"; projectsButton.setAttribute("aria-label", `Projekte von ${account.personName} anzeigen`);
    const reset = document.createElement("button"); reset.type = "button"; reset.textContent = "Reset PIN";
    reset.setAttribute("aria-expanded", "false");
    const trash = document.createElement("button"); trash.type = "button"; trash.className = "report-account-trash"; trash.textContent = "🗑"; trash.setAttribute("aria-label", `Account ${account.personName} löschen`);
    main.append(name, role, projectsButton, reset, trash); row.append(main);

    projectsButton.addEventListener("click", async () => {
      row.querySelector(".report-account-reset")?.remove();
      reset.setAttribute("aria-expanded", "false");
      row.querySelector(".report-account-confirm")?.remove();
      const existing = row.querySelector(".report-account-projects");
      if (existing) { existing.remove(); projectsButton.classList.remove("active"); return; }
      document.querySelectorAll(".report-account-projects").forEach(panel => panel.remove());
      document.querySelectorAll(".report-account-projects-button.active").forEach(button => button.classList.remove("active"));
      projectsButton.classList.add("active");
      const panel = document.createElement("div"); panel.className = "report-account-projects";
      row.append(panel);
      try {
        let projects = [];
        try {
          const accountProjects = await reportRequest(`/accounts/${encodeURIComponent(account.id)}/projects?update=${Date.now()}`, { cache: "no-store" });
          projects = accountProjects.projects || [];
        } catch (error) {
          if (!Array.isArray(account.projects)) throw error;
        }
        if (!projects.length) projects = account.projects || [];
        if (!projects.length && account.workName === currentReportIdentity?.work) {
          const ownProjects = await reportRequest(`/projects?update=${Date.now()}`, { cache: "no-store" });
          projects = ownProjects.projects || [];
        }
        panel.replaceChildren();
        if (!projects.length) {
          const empty = document.createElement("p"); empty.className = "report-empty"; empty.textContent = "Keine gespeicherten Projekte."; panel.append(empty);
        } else newestProjectsFirst(projects).forEach(project => {
          const projectButton = document.createElement("button"); projectButton.type = "button"; projectButton.className = "report-account-project-button";
          const title = document.createElement("strong"); title.textContent = project.title;
          const detail = document.createElement("span"); detail.textContent = project.detail;
          projectButton.append(title, detail);
          projectButton.addEventListener("click", async () => {
            if (!await openProjectConfiguration(project.configuration, project.poll_selection, project.settings)) return;
            els.inputCode.value = project.configuration;
            const dialog = document.querySelector("#report-dialog");
            dialog.classList.remove("project-picker-dialog", "startup-project-dialog", "guest-project-dialog");
            dialog.close();
          });
          panel.append(projectButton);
        });
      } catch (error) {
        panel.replaceChildren();
        const notice = document.createElement("p"); notice.className = "report-empty"; notice.textContent = error.message; panel.append(notice);
      }
    });

    reset.addEventListener("click", () => {
      row.querySelector(".report-account-projects")?.remove();
      projectsButton.classList.remove("active");
      row.querySelector(".report-account-confirm")?.remove();
      const existing = row.querySelector(".report-account-reset");
      if (existing) { existing.remove(); reset.setAttribute("aria-expanded", "false"); return; }
      const panel = document.createElement("form"); panel.className = "report-account-reset";
      const label = document.createElement("label"); label.textContent = "Wie lautet der neue PIN?";
      const input = document.createElement("input"); input.maxLength = 5; input.minLength = 5; input.required = true; input.autocomplete = "new-password";
      input.id = `report-account-new-pin-${account.id}`; label.htmlFor = input.id;
      const inputRow = document.createElement("div"); inputRow.className = "report-account-pin-row";
      inputRow.append(input);
      let passkeyMessage = null;
      if (account.id === "builtin-admin" && currentReportIdentity?.person === "Sebastian" && reportAuthMethod === "pin") {
        const key = document.createElement("button"); key.type = "button"; key.className = "report-account-passkey";
        key.setAttribute("aria-label", "Passkey für Sebastian einrichten"); key.title = "Passkey für Sebastian einrichten";
        key.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="9" r="4"/><path d="M11 12 21 22m-4-4 2-2m-5-1 2-2"/></svg>';
        inputRow.append(key);
        passkeyMessage = document.createElement("small"); passkeyMessage.className = "report-account-passkey-message"; passkeyMessage.setAttribute("aria-live", "polite");
        key.addEventListener("click", () => registerAdminPasskey(key, passkeyMessage));
      }
      const submit = document.createElement("button"); submit.type = "submit"; submit.textContent = "PIN speichern";
      const cancel = document.createElement("button"); cancel.type = "button"; cancel.textContent = "Abbrechen";
      const actions = document.createElement("div"); actions.className = "report-account-confirm-actions"; actions.append(submit, cancel);
      panel.append(label, inputRow);
      if (passkeyMessage) panel.append(passkeyMessage);
      panel.append(actions); row.append(panel); reset.setAttribute("aria-expanded", "true"); input.focus();
      input.addEventListener("input", () => { input.value = input.value.slice(0, 5).toUpperCase(); });
      cancel.addEventListener("click", () => { panel.remove(); reset.setAttribute("aria-expanded", "false"); });
      panel.addEventListener("submit", async event => {
        event.preventDefault(); submit.disabled = true;
        try { await reportRequest(`/accounts/${encodeURIComponent(account.id)}/pin`, { method: "PATCH", body: JSON.stringify({ pin: input.value.trim().toUpperCase() }) }); panel.remove(); reset.setAttribute("aria-expanded", "false"); window.alert("PIN wurde geändert."); }
        catch (error) { submit.disabled = false; window.alert(error.message); }
      });
    });

    trash.addEventListener("click", () => {
      row.querySelector(".report-account-projects")?.remove();
      projectsButton.classList.remove("active");
      row.querySelector(".report-account-reset")?.remove();
      reset.setAttribute("aria-expanded", "false");
      const confirm = document.createElement("div"); confirm.className = "report-account-confirm";
      const question = document.createElement("p"); question.textContent = "Account wirklich löschen?";
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "danger"; remove.textContent = "Ja, löschen";
      const cancel = document.createElement("button"); cancel.type = "button"; cancel.textContent = "Abbrechen";
      const actions = document.createElement("div"); actions.className = "report-account-confirm-actions"; actions.append(remove, cancel);
      confirm.append(question, actions); row.append(confirm);
      cancel.addEventListener("click", () => confirm.remove());
      remove.addEventListener("click", async () => {
        remove.disabled = true;
        try { await reportRequest(`/accounts/${encodeURIComponent(account.id)}`, { method: "DELETE" }); await loadReportAccounts(); }
        catch (error) { remove.disabled = false; window.alert(error.message); }
      });
    });
    list.append(row);
  });
}

function todayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const byType = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return [byType.year, byType.month, byType.day].join("-");
}

function validPollDate(day, today) {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day < "1996-01-01" || day > today) return false;
  const time = Date.parse(day + "T00:00:00Z");
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === day;
}

function normalizeData(data) {
  // Keep the order used by project codes stable even if a file is incomplete.
  const regions = Object.keys(REGION_CODES);
  const parties = [...Object.keys(PARTY_META), ...Object.keys(OTHER_PARTIES)];
  if (!Array.isArray(data?.parties) || parties.some((party, index) => data.parties[index] !== party)
      || data.parties.length !== parties.length || !data.polls) throw new Error("Unbekanntes Datenformat.");
  const today = todayInBerlin();
  const valuesFor = (day, values) => {
    if (!validPollDate(day, today) || !Array.isArray(values) || values.length !== parties.length
      || values.some(value => !Number.isFinite(value) || value < 0 || value > 100)) return null;
    // The four smaller parties are already included in Sonstige.
    const main = values.slice(0, Object.keys(PARTY_META).length).filter(value => value > 0);
    const dateAsNumber = Number(day.slice(8) + "." + day.slice(5, 7));
    if (main.length < 2 || main.reduce((a, b) => a + b, 0) > 100 + main.length * .5
      || main.filter(value => value === dateAsNumber).length >= 4) return null;
    return Object.fromEntries(parties.map((party, index) => [party, values[index]]));
  };
  const polls = {}, elections = {}, dataStatus = {};
  for (const region of regions) {
    const status = { ...data.dataStatus?.[region] };
    const seen = new Set();
    polls[region] = [];
    for (const row of Array.isArray(data.polls[region]) ? data.polls[region] : []) {
      if (!Array.isArray(row) || row.length !== 4) continue;
      const [date, institute, client, numbers] = row;
      if (typeof institute !== "string" || !institute.trim() || institute.trim() === region || typeof client !== "string"
        || /Wahlergebnis|(?:Bundestags|Landtags|Abgeordnetenhaus|Bürgerschafts)wahl/i.test(institute)) continue;
      const values = valuesFor(date, numbers);
      const key = JSON.stringify([date, institute.trim(), client.trim(), numbers]);
      if (!values || seen.has(key)) continue;
      seen.add(key);
      polls[region].push({ date, institute, client, values });
    }
    polls[region].sort((a, b) => b.date.localeCompare(a.date));
    if (!polls[region].length) status.polls = "missing";
    const election = data.elections?.[region];
    const values = Array.isArray(election) && valuesFor(election[0], election[1]);
    if (values && Array.isArray(election[2]) && election[2].every(name => parties.includes(name))) {
      elections[region] = { date: election[0], values, represented: election[2] };
    } else status.elections = "missing";
    if (Object.keys(status).length) dataStatus[region] = status;
  }
  if (!regions.some(region => polls[region].length)) throw new Error("Keine gültigen Umfragen in der Datendatei.");
  return { ...data, regions, polls, elections, dataStatus };
}

async function fetchLatestData() {
  const response = await fetch("data/polls.json?update=" + Date.now(), { cache: "no-store" });
  if (!response.ok) throw new Error("Daten konnten nicht geladen werden.");
  const data = normalizeData(await response.json());
  data.retrievedAt = new Date().toISOString();
  return data;
}

function dataNotes(regions) {
  return [...regions].flatMap(region => {
    const status = state.data.dataStatus?.[region];
    if (!status) return [];
    return ["polls", "elections"].flatMap(key => {
      if (!status[key]) return [];
      const label = region + (key === "polls" ? " · Umfragen" : " · Wahl");
      if (status[key] === "missing") return [label + " nicht verfügbar"];
      const asOf = status[key + "AsOf"]?.slice(0, 10);
      return [label + (status[key] === "archive" ? " aus Archiv" : " aus früherem Stand") + (asOf ? " vom " + formatDate(asOf) : "")];
    });
  });
}

function updateHeaderTimestamp(data) {
  els.updated.textContent = formatDate(data.updated);
  els.updatedTime.textContent = data.updatedAt ? new Intl.DateTimeFormat("de-DE", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "short", timeZone: "Europe/Berlin"
  }).format(new Date(data.updatedAt)) : "";
  els.reportDataStand.textContent = ["Daten importiert am " + dataImportStamp(), "Zuletzt abgerufen am " + formatTimestamp(data.retrievedAt), ...dataNotes(data.regions)].join("\n");
}

async function startAppIntro() {
  const intro = document.querySelector("#app-intro");
  const canvas = document.querySelector("#intro-canvas");
  const brand = document.querySelector("#intro-brand");
  const target = document.querySelector(".title-lockup");
  if (!intro || !canvas || !brand || !target) return;
  try {
    const settings = await fetchDeveloperSettings();
    const introSetting = settings[startsMobile ? "mobile" : "desktop"].intro;
    if (!introSetting.visible || !introSetting.value) {
      intro.remove();
      document.body.classList.remove("intro-running");
      return;
    }
  } catch (error) {
    // Falls die Einstellung kurzzeitig nicht erreichbar ist, bleibt das Intro aktiv.
  }
  const context = canvas.getContext("2d");
  const startTime = performance.now();
  let frameId = 0;
  let viewportWidth = 0;
  let viewportHeight = 0;
  const clamp = value => Math.max(0, Math.min(1, value));
  const smooth = value => {
    const amount = clamp(value);
    return amount * amount * (3 - 2 * amount);
  };
  const mix = (from, to, amount) => from + (to - from) * amount;
  const bars = [
    { x: -2.8, z: 8, width: 2.6, depth: 2.5, height: 7.2, start: .85, color: [54, 184, 255] },
    { x: 2.5, z: 18, width: 2.7, depth: 2.6, height: 5.4, start: 1.55, color: [255, 224, 79] },
    { x: -2.2, z: 29, width: 3, depth: 2.8, height: 9.6, start: 2.25, color: [66, 232, 120] },
    { x: 1.2, z: 43, width: 3.4, depth: 3.2, height: 16.5, start: 3.05, color: [194, 82, 255] }
  ];
  const resizeCanvas = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    canvas.width = Math.round(viewportWidth * ratio);
    canvas.height = Math.round(viewportHeight * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  const vector = (x, y, z) => ({ x, y, z });
  const subtract = (left, right) => vector(left.x - right.x, left.y - right.y, left.z - right.z);
  const dot = (left, right) => left.x * right.x + left.y * right.y + left.z * right.z;
  const cross = (left, right) => vector(left.y * right.z - left.z * right.y, left.z * right.x - left.x * right.z, left.x * right.y - left.y * right.x);
  const normalize = value => {
    const length = Math.hypot(value.x, value.y, value.z) || 1;
    return vector(value.x / length, value.y / length, value.z / length);
  };
  const cameraAt = seconds => {
    const travel = smooth(seconds / 4.85);
    const climb = smooth((seconds - 4.15) / 1.55);
    return {
      position: vector(mix(0, .8, climb), mix(2.25, 5.7, climb), mix(-8, 38.5, travel)),
      target: vector(mix(0, 1.2, climb), mix(1.25, 13.8, climb), mix(15, 43.7, climb))
    };
  };
  const projectorFor = camera => {
    const forward = normalize(subtract(camera.target, camera.position));
    const right = normalize(cross(forward, vector(0, 1, 0)));
    const up = normalize(cross(right, forward));
    const focal = Math.min(viewportWidth, viewportHeight) * .9;
    return point => {
      const relative = subtract(point, camera.position);
      const depth = dot(relative, forward);
      if (depth < .3) return null;
      return {
        x: viewportWidth * .5 + dot(relative, right) * focal / depth,
        y: viewportHeight * .53 - dot(relative, up) * focal / depth,
        depth
      };
    };
  };
  const strokeWorldLine = (project, from, to, alpha, width = 1) => {
    const first = project(from);
    const second = project(to);
    if (!first || !second) return;
    context.beginPath();
    context.moveTo(first.x, first.y);
    context.lineTo(second.x, second.y);
    context.strokeStyle = `rgba(72, 169, 255, ${alpha})`;
    context.lineWidth = width;
    context.stroke();
  };
  const polygon = (points, fill, stroke, glow = 0) => {
    if (points.some(point => !point)) return;
    context.save();
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach(point => context.lineTo(point.x, point.y));
    context.closePath();
    context.fillStyle = fill;
    context.shadowColor = stroke;
    context.shadowBlur = glow;
    context.fill();
    context.strokeStyle = stroke;
    context.lineWidth = 1.5;
    context.stroke();
    context.restore();
  };
  const drawBar = (project, bar, seconds, sceneAlpha) => {
    const growth = smooth((seconds - bar.start) / .48);
    if (growth <= 0) return;
    const height = Math.max(.03, bar.height * growth);
    const x0 = bar.x - bar.width / 2;
    const x1 = bar.x + bar.width / 2;
    const z0 = bar.z - bar.depth / 2;
    const z1 = bar.z + bar.depth / 2;
    const vertices = [
      vector(x0, 0, z0), vector(x1, 0, z0), vector(x1, 0, z1), vector(x0, 0, z1),
      vector(x0, height, z0), vector(x1, height, z0), vector(x1, height, z1), vector(x0, height, z1)
    ].map(project);
    const [red, green, blue] = bar.color;
    const edge = `rgba(${red}, ${green}, ${blue}, ${.94 * sceneAlpha})`;
    polygon([vertices[0], vertices[1], vertices[5], vertices[4]], `rgba(${red}, ${green}, ${blue}, ${.39 * sceneAlpha})`, edge, 14);
    polygon([vertices[1], vertices[2], vertices[6], vertices[5]], `rgba(${red}, ${green}, ${blue}, ${.25 * sceneAlpha})`, edge, 10);
    polygon([vertices[4], vertices[5], vertices[6], vertices[7]], `rgba(${Math.min(255, red + 30)}, ${Math.min(255, green + 30)}, ${Math.min(255, blue + 30)}, ${.58 * sceneAlpha})`, edge, 17);
  };
  const drawScene = now => {
    const seconds = (now - startTime) / 1000;
    const sceneAlpha = smooth(seconds / .7) * (1 - smooth((seconds - 5.85) / 1.05));
    context.clearRect(0, 0, viewportWidth, viewportHeight);
    const camera = cameraAt(seconds);
    const project = projectorFor(camera);
    context.save();
    context.globalAlpha = sceneAlpha;
    const gridStart = Math.floor((camera.position.z + 1) / 2) * 2;
    for (let x = -22; x <= 22; x += 2) strokeWorldLine(project, vector(x, 0, gridStart), vector(x, 0, camera.position.z + 72), .28, x === 0 ? 1.4 : 1);
    for (let z = gridStart; z <= camera.position.z + 72; z += 2) {
      const distance = z - camera.position.z;
      strokeWorldLine(project, vector(-22, 0, z), vector(22, 0, z), .16 + .28 * (1 - clamp(distance / 72)));
    }
    bars.slice().sort((left, right) => right.z - left.z).forEach(bar => drawBar(project, bar, seconds, sceneAlpha));
    context.restore();
    if (seconds < 7.5 && intro.isConnected) frameId = requestAnimationFrame(drawScene);
  };
  const placeBrand = () => {
    const box = target.getBoundingClientRect();
    const titleStyle = getComputedStyle(target.querySelector("h1"));
    brand.style.left = `${box.left}px`;
    brand.style.top = `${box.top}px`;
    brand.style.width = `${box.width}px`;
    brand.style.height = `${box.height}px`;
    brand.querySelector("strong").style.fontSize = titleStyle.fontSize;
  };
  resizeCanvas();
  placeBrand();
  frameId = requestAnimationFrame(drawScene);
  window.addEventListener("resize", resizeCanvas, { passive: true });
  window.addEventListener("resize", placeBrand, { passive: true });
  let revealTimer;
  let finishTimer;
  const finish = () => {
    clearTimeout(revealTimer);
    clearTimeout(finishTimer);
    cancelAnimationFrame(frameId);
    window.removeEventListener("resize", resizeCanvas);
    window.removeEventListener("resize", placeBrand);
    document.body.classList.add("intro-reveal");
    intro.remove();
    document.body.classList.remove("intro-running", "intro-reveal");
  };
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    finish();
    return;
  }
  revealTimer = setTimeout(() => document.body.classList.add("intro-reveal"), 6350);
  finishTimer = setTimeout(finish, 7450);
  intro.addEventListener("click", finish, { once: true });
  document.addEventListener("keydown", event => { if (event.key === "Escape" || event.key === "Enter" || event.key === " ") finish(); }, { once: true });
}

async function waitForVisibleAppSurface() {
  const nativeApp = window.AndroidApp?.isSurfaceReady ? window.AndroidApp : window.MacApp?.isSurfaceReady ? window.MacApp : null;
  if (!nativeApp) return;
  const timeoutAt = Date.now() + 5000;
  while (!nativeApp.isSurfaceReady() && Date.now() < timeoutAt) {
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  await new Promise(resolve => setTimeout(resolve, 400));
}

async function startSimpleAppIntro() {
  const intro = document.querySelector("#app-intro");
  const brand = document.querySelector("#intro-brand");
  const targetBrand = document.querySelector("#intro-brand-target");
  if (!intro || !brand || !targetBrand) return;
  try {
    const settings = await fetchDeveloperSettings();
    const introSetting = settings[startsMobile ? "mobile" : "desktop"].intro;
    if (!introSetting.visible || !introSetting.value) {
      intro.remove();
      document.body.classList.remove("intro-running");
      return;
    }
  } catch (error) {
    // Bei einem kurzen Netzausfall darf das lokale Intro weiterhin starten.
  }
  await waitForVisibleAppSurface();
  intro.classList.remove("intro-waiting");
  intro.classList.add("simple-intro");
  brand.style.left = "50%";
  brand.style.top = "55%";
  brand.style.width = "max-content";
  brand.style.height = "auto";
  brand.style.transform = "translate(-50%, -50%)";
  targetBrand.style.left = "50%";
  targetBrand.style.top = "18px";
  targetBrand.style.width = "max-content";
  targetBrand.style.height = "auto";
  targetBrand.style.transform = "translateX(-50%)";
  targetBrand.style.opacity = "1";
  const makeLetters = (container, fontSize) => {
    const word = container.querySelector("strong");
    word.style.fontSize = fontSize;
    const letters = [...word.textContent];
    word.replaceChildren(...letters.map(character => {
      const span = document.createElement("span");
      span.textContent = character;
      return span;
    }));
    return [...word.children];
  };
  const centerLetters = makeLetters(brand, "clamp(48px, 8vw, 104px)");
  const destinationLetters = makeLetters(targetBrand, "clamp(30.5px, 5.25vw, 61px)");
  const irregularDelays = [170, 20, 310, 95, 250, 5, 205, 355, 65, 280, 125, 335, 45, 225, 145];
  const letterAnimations = centerLetters.flatMap((letter, index) => {
    const retreats = [true, false, true, true, false, true, false, false, true, false, true, false, false, true, false][index];
    const outScale = retreats ? .48 : 1.72;
    const inScale = retreats ? 1.45 : .62;
    const driftX = [-9, 7, 3, -6, 10, -3, 6, -8, 4, 9, -5, 2, -10, 5, -2][index];
    const driftY = [5, -7, 8, -3, 4, -8, 2, 7, -5, 6, -2, 9, -6, 3, -4][index];
    const delay = irregularDelays[index] || 0;
    const centerAnimation = letter.animate([
      { opacity: 0, filter: "blur(24px)", transform: "scale(1.35)", offset: 0 },
      { opacity: 1, filter: "blur(0)", transform: "scale(1)", textShadow: "0 0 38px rgba(89,217,255,.72)", offset: .2 },
      { opacity: 1, filter: "blur(0)", transform: "scale(1)", offset: .45 },
      { opacity: .52, filter: "blur(8px)", transform: `translate(${driftX * .45}px, ${driftY * .45}px) scale(${(1 + outScale) / 2})`, offset: .54 },
      { opacity: 0, filter: "blur(24px)", transform: `translate(${driftX}px, ${driftY}px) scale(${outScale})`, offset: .65 },
      { opacity: 0, filter: "blur(24px)", transform: `translate(${driftX}px, ${driftY}px) scale(${outScale})`, offset: 1 }
    ], { duration: 7200, delay, easing: "cubic-bezier(.4,0,.18,1)", fill: "both" });
    const destinationAnimation = destinationLetters[index].animate([
      { opacity: 0, filter: "blur(24px)", transform: `translate(${-driftX}px, ${-driftY}px) scale(${inScale})`, offset: 0 },
      { opacity: 0, filter: "blur(24px)", transform: `translate(${-driftX}px, ${-driftY}px) scale(${inScale})`, offset: .66 },
      { opacity: .48, filter: "blur(9px)", transform: `translate(${-driftX * .35}px, ${-driftY * .35}px) scale(${(1 + inScale) / 2})`, offset: .82 },
      { opacity: 1, filter: "blur(0)", transform: "scale(1)", textShadow: "0 0 20px rgba(89,217,255,.25)", offset: .93 },
      { opacity: 1, filter: "blur(0)", transform: "scale(1)", offset: 1 }
    ], { duration: 7200, delay, easing: "cubic-bezier(.4,0,.18,1)", fill: "both" });
    return [centerAnimation, destinationAnimation];
  });
  await new Promise(resolve => {
    let revealTimer = setTimeout(() => document.body.classList.add("intro-reveal"), 6550);
    let finishTimer;
    const finish = () => {
      clearTimeout(revealTimer);
      clearTimeout(finishTimer);
      letterAnimations.forEach(animation => animation.cancel());
      document.body.classList.add("intro-reveal");
      intro.remove();
      document.body.classList.remove("intro-running", "intro-reveal");
      resolve();
    };
    finishTimer = setTimeout(finish, 7700);
    intro.addEventListener("click", finish, { once: true });
    document.addEventListener("keydown", event => { if (["Escape", "Enter", " "].includes(event.key)) finish(); }, { once: true });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
  });
}

Promise.all([fetchLatestData(), fetchDeveloperSettings(), fetchWaveSettings()])
  .then(async ([data]) => {
    state.data = data;
    applyDeveloperSettings();
    els.mobileView.checked = state.mobileView;
    els.electionDates.checked = state.electionDates;
    els.showSinceElection.checked = state.showSinceElection;
    els.showBrackets.checked = state.showBrackets;
    els.fullRegionNames.checked = !state.fullRegionNames;
    setCycleButton(els.abbreviationMode, state.fullRegionNames ? "off" : "on", [["on", "An"], ["off", "Aus"]]);
    els.showLabels.checked = state.showLabels;
    els.showBarColors.checked = state.barColors;
    els.showPercentValues.checked = state.showPercentValues;
    els.showLut.checked = state.showLut;
    els.showBackground.checked = state.showBackground;
    document.querySelector("#export-3d").checked = state.export3d;
    document.querySelector("#a4-mode").checked = state.a4Mode;
    updateA4Controls();
    if (startsMobile) document.querySelector("#chart-view-settings").hidden = true;
    updateHeaderTimestamp(data);
    buildControls();
    initialSettingsSnapshot = captureSettingsSnapshot();
    standardSettingsSnapshot = initialSettingsSnapshot;
    try { await loadStandardSettings(); if (standardSettingsSnapshot) applySettingsSnapshot(standardSettingsSnapshot); }
    catch (error) { /* Offline mit den eingebauten Standardeinstellungen weiterarbeiten. */ }
    renderSettingsSlots();
    const sharedConfiguration = new URLSearchParams(window.location.search).get("config");
    let sharedConfigurationError = "";
    if (sharedConfiguration) {
      try {
        projectSettingsSnapshot = applyConfigurationCode(sharedConfiguration, { nativeLayout: true });
        renderSettingsSlots();
        els.codeMessage.textContent = "Geteilte Konfiguration übernommen.";
      } catch (error) {
        sharedConfigurationError = `Geteilter Link ungültig: ${error.message}`;
        els.codeMessage.textContent = sharedConfigurationError;
      }
    }
    updateComparisonButtons();
    updateElectionVisibility();
    updatePollOptions();
    render();
    document.querySelector("#code-input").addEventListener("submit", async event => {
      event.preventDefault();
      try { if (!await openProjectConfiguration(els.inputCode.value.trim())) return; els.codeMessage.textContent = "Konfiguration übernommen."; }
      catch (error) { els.codeMessage.textContent = error.message; }
    });
    const copyOutputCode = async () => {
      await navigator.clipboard.writeText(els.outputCode.textContent);
      els.codeMessage.textContent = "";
      els.exportMessage.textContent = "Code kopiert.";
    };
    document.querySelector("#copy-code").addEventListener("click", copyOutputCode);
    els.updateData.addEventListener("click", async () => {
      dataUpdatePending = true;
      syncDataUpdateButtons();
      els.updateMessage.textContent = "";
      els.updateMessage.className = "";
      try {
        const freshData = await fetchLatestData();
        state.data = freshData;
        updateHeaderTimestamp(freshData);
        updatePollSourceSelect();
        updatePollOptions();
        render(false);
        els.updateMessage.textContent = "Daten neu geladen.";
        els.updateMessage.className = "success";
        setTimeout(() => { if (els.updateMessage.classList.contains("success")) { els.updateMessage.textContent = ""; els.updateMessage.className = ""; } }, 2600);
      } catch (error) {
        els.updateMessage.textContent = "Daten konnten nicht aktualisiert werden.";
        els.updateMessage.className = "error";
      } finally {
        dataUpdatePending = false;
        syncDataUpdateButtons();
      }
    });
    document.querySelector("#average-mode").addEventListener("change", event => {
      state.averageMode = event.currentTarget.checked;
      document.querySelector("#tab-average-switch").checked = state.averageMode;
      render();
    });
    els.mobileView.addEventListener("change", event => {
      state.mobileView = event.currentTarget.checked;
      document.querySelector("#chart-view-settings").hidden = state.mobileView;
      render(false);
    });
    els.electionDates.addEventListener("change", event => {
      state.electionDates = event.currentTarget.checked;
      render(false);
    });
    document.querySelector("#header-tab-mode").addEventListener("change", event => {
      state.tabMode = event.currentTarget.checked;
      updateSelectionTabMode();
    });
    els.fullRegionNames.addEventListener("change", event => {
      state.fullRegionNames = !event.currentTarget.checked;
      render(false);
    });
    els.abbreviationMode.addEventListener("click", event => {
      if (!state.showLabels) return;
      const value = advanceCycleButton(event.currentTarget, [["on", "An"], ["off", "Aus"]]);
      state.fullRegionNames = value === "off";
      els.fullRegionNames.checked = !state.fullRegionNames;
      render(false);
    });
    els.showSinceElection.addEventListener("change", event => {
      state.showSinceElection = event.currentTarget.checked;
      render(false);
    });
    els.showBrackets.addEventListener("change", event => {
      state.showBrackets = event.currentTarget.checked;
      render(false);
    });
    els.showLabels.addEventListener("change", event => {
      setLabelsEnabled(event.currentTarget.checked);
      render(false);
    });
    els.labelsMenuToggle.addEventListener("click", event => {
      const choice = event.currentTarget.closest(".labels-choice");
      if (!choice.classList.contains("is-open")) {
        document.querySelector(".lut-choice")?.classList.remove("is-open");
        choice.classList.add("is-open");
        event.currentTarget.setAttribute("aria-expanded", "true");
        return;
      }
      if (event.target.closest(".labels-check")) {
        setLabelsEnabled(!state.showLabels);
        render(false);
      }
    });
    els.regionLabelMode.addEventListener("click", event => {
      if (!state.showLabels) return;
      state.regionLabelMode = advanceCycleButton(event.currentTarget, labelModeOptions.rotation);
      render(false);
    });
    els.partyLabelMode.addEventListener("click", event => {
      if (!state.showLabels) return;
      state.partyLabelMode = advanceCycleButton(event.currentTarget, labelModeOptions.rotation);
      render(false);
    });
    els.percentLabelMode.addEventListener("click", event => {
      if (!state.showLabels) return;
      state.percentLabelMode = advanceCycleButton(event.currentTarget, labelModeOptions.percent);
      state.showPercentValues = state.percentLabelMode !== "off";
      els.showPercentValues.checked = state.showPercentValues;
      render(false);
    });
    els.changeMode.addEventListener("click", event => {
      if (!state.showLabels) return;
      const nextMode = advanceCycleButton(event.currentTarget, labelModeOptions.change);
      state.showSinceElection = nextMode !== "off";
      if (state.showSinceElection) state.changeMode = nextMode;
      els.showSinceElection.checked = state.showSinceElection;
      render(false);
    });
    els.sinceElectionMode.addEventListener("click", event => {
      if (!state.showLabels) return;
      state.sinceElectionMode = advanceCycleButton(event.currentTarget, labelModeOptions.since);
      state.showSinceElection = true;
      els.showSinceElection.checked = state.showSinceElection;
      render(false);
    });
    els.showBarColors.addEventListener("change", event => {
      setBarsEnabled(event.currentTarget.checked);
    });
    els.barMenuToggle.addEventListener("click", event => {
      const choice = event.currentTarget.closest(".bar-colors-choice");
      if (!choice.classList.contains("is-open")) {
        document.querySelector(".labels-choice")?.classList.remove("is-open");
        document.querySelector(".lut-choice")?.classList.remove("is-open");
        choice.classList.add("is-open");
        event.currentTarget.setAttribute("aria-expanded", "true");
        return;
      }
      if (event.target.closest(".bar-check")) {
        setBarsEnabled(!state.barColors);
      }
    });
    els.barColorMode.addEventListener("click", event => {
      if (!state.barColors) return;
      state.barColorMode = advanceCycleButton(event.currentTarget, [["party", "Parteifarben"], ["lightblue", "Hellblau"], ["gray", "Grau"]]);
      render(false);
    });
    els.barNeonMode.addEventListener("click", event => {
      if (!state.barColors) return;
      setBarStyle(advanceCycleButton(event.currentTarget, barStyleOptions));
      render(false);
    });
    els.showPercentValues.addEventListener("change", event => {
      state.showPercentValues = event.currentTarget.checked;
      render(false);
    });
    els.showLut.addEventListener("change", event => {
      state.showLut = event.currentTarget.checked;
      render(false);
    });
    const lutMenuToggle = document.querySelector("#lut-menu-toggle");
    const yAxisButton = document.querySelector("#y-axis-mode");
    const backgroundButton = document.querySelector("#background-mode");
    const bracketsButton = document.querySelector("#brackets-mode");
    document.querySelector("#wave-color-mode").addEventListener("click", event => {
      if (currentReportRole !== "Admin") return;
      waveSettings.color = advanceCycleButton(event.currentTarget, waveColorOptions);
      render(false);
      saveWaveSettings();
    });
    for (const key of ["transparency", "blur"]) document.querySelector(`#wave-${key}`).addEventListener("input", event => {
      if (currentReportRole !== "Admin") return;
      waveSettings[key] = Number(event.currentTarget.value);
      document.querySelector(`#wave-${key}-value`).textContent = `${waveSettings[key]} %`;
      render(false);
      saveWaveSettings();
    });
    lutMenuToggle.addEventListener("click", event => {
      const choice = event.currentTarget.closest(".lut-choice");
      if (!choice.classList.contains("is-open")) {
        document.querySelector(".labels-choice")?.classList.remove("is-open");
        choice.classList.add("is-open");
        event.currentTarget.setAttribute("aria-expanded", "true");
        return;
      }
      if (event.target.closest(".lut-check")) {
        state.showLut = !state.showLut;
        els.showLut.checked = state.showLut;
        render(false);
      }
    });
    yAxisButton.addEventListener("click", event => {
      if (!state.showLut) return;
      yAxisMode = advanceCycleButton(event.currentTarget, [["static", "Statisch"], ["dynamic", "Dynamisch"], ["off", "Aus"]]);
      render(false);
    });
    backgroundButton.addEventListener("click", event => {
      if (!state.showLut) return;
      state.showBackground = advanceCycleButton(event.currentTarget, [["on", "An"], ["off", "Aus"]]) === "on";
      els.showBackground.checked = state.showBackground;
      render(false);
    });
    bracketsButton.addEventListener("click", event => {
      if (!state.showLut) return;
      state.showBrackets = advanceCycleButton(event.currentTarget, [["on", "An"], ["off", "Aus"]]) === "on";
      els.showBrackets.checked = state.showBrackets;
      render(false);
    });
    els.showBackground.addEventListener("change", event => {
      state.showBackground = event.currentTarget.checked;
      render(false);
    });
    els.viewZoomEnabled.addEventListener("change", event => {
      state.viewZoomEnabled = event.currentTarget.checked;
      setChartZoomOpen(false);
      render(false);
    });
    const zoomToggle = document.querySelector("#view-zoom-toggle");
    const staticAxis = document.querySelector("#static-y-axis");
    els.scroll.addEventListener("scroll", () => {
      if (!staticAxis.hidden) staticAxis.style.transform = `translateY(${-els.scroll.scrollTop}px)`;
    }, { passive: true });
    zoomToggle.addEventListener("click", () => {
      setChartZoomOpen(els.viewZoomControls.hidden);
      render(false);
    });
    els.fullscreenEnabled.addEventListener("change", async event => {
      state.fullscreenEnabled = event.currentTarget.checked;
      els.fullscreenEnter.hidden = !state.fullscreenEnabled;
      if (!state.fullscreenEnabled && document.fullscreenElement) await document.exitFullscreen();
      else if (!state.fullscreenEnabled) setFullscreenView(false);
    });
    els.viewSizeDown.addEventListener("click", () => setViewScale("y", currentViewScale("y") - .1));
    els.viewSizeUp.addEventListener("click", () => setViewScale("y", currentViewScale("y") + .1));
    els.viewWidthDown.addEventListener("click", () => setViewScale("x", currentViewScale("x") - .2));
    els.viewWidthUp.addEventListener("click", () => setViewScale("x", currentViewScale("x") + .2));
    installViewScaleGestures();
    document.querySelectorAll(".cluster-mode-button").forEach(button => button.addEventListener("click", event => {
      state.groupBy = event.currentTarget.dataset.group;
      render();
    }));
    document.querySelectorAll("#selection-tabs button").forEach(button => button.addEventListener("click", event => {
      const selectedPanel = event.currentTarget.dataset.panel;
      state.selectionTab = state.selectionTab === selectedPanel ? "" : selectedPanel;
      document.querySelectorAll("[data-selection-panel]").forEach(panel => { panel.hidden = panel.dataset.selectionPanel !== state.selectionTab; });
      document.querySelectorAll("#selection-tabs button").forEach(tab => tab.classList.toggle("active", tab.dataset.panel === state.selectionTab));
    }));
    document.querySelector("#tab-grouping-switch").addEventListener("change", event => {
      state.groupBy = event.currentTarget.checked ? "party" : "region";
      render();
    });
    document.querySelector("#tab-average-switch").addEventListener("change", event => {
      state.averageMode = event.currentTarget.checked;
      document.querySelector("#average-mode").checked = state.averageMode;
      render();
    });
    const togglePanel = (button, panel) => button.addEventListener("click", () => {
      panel.hidden = !panel.hidden;
      if (!panel.hidden) panel.scrollTop = 0;
      button.setAttribute("aria-expanded", String(!panel.hidden));
    });
    togglePanel(document.querySelector("#settings-toggle"), document.querySelector("#chart-settings"));
    const viewPanel = document.querySelector("#chart-view-settings");
    // Reserve the actual bottom row, including expanded zoom and device insets.
    const toolbar = document.querySelector("#chart-tools");
    new ResizeObserver(() => {
      const bottom = getComputedStyle(toolbar).gridRowStart === "2" ? toolbar.offsetHeight : 0;
      document.body.style.setProperty("--chart-tools-bottom", bottom + "px");
    }).observe(toolbar);
    const viewDismiss = document.querySelector("#view-menu-dismiss");
    const desktopViewButton = document.querySelector("#chart-view-settings-toggle");
    const setViewMenuOpen = open => {
      viewPanel.hidden = !open;
      viewDismiss.hidden = !open;
      desktopViewButton.setAttribute("aria-expanded", String(open));
      els.fullscreenSettings.setAttribute("aria-expanded", String(open));
      if (open) viewPanel.scrollTop = 0;
      else {
        document.querySelectorAll(".labels-choice, .lut-choice, .bar-colors-choice, .ui-choice").forEach(choice => choice.classList.remove("is-open"));
        els.labelsMenuToggle.setAttribute("aria-expanded", "false");
        document.querySelector("#lut-menu-toggle").setAttribute("aria-expanded", "false");
        els.barMenuToggle.setAttribute("aria-expanded", "false");
        document.querySelector("#ui-menu-toggle").setAttribute("aria-expanded", "false");
      }
    };
    desktopViewButton.addEventListener("click", () => setViewMenuOpen(viewPanel.hidden));
    els.fullscreenSettings.addEventListener("click", () => setViewMenuOpen(viewPanel.hidden));
    viewDismiss.addEventListener("pointerdown", () => setViewMenuOpen(false));
    els.fullscreenEnter.addEventListener("click", async () => {
      if (!state.fullscreenEnabled) return;
      setFullscreenView(true);
      if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen().catch(() => {});
    });
    els.fullscreenExit.addEventListener("click", async () => {
      if (document.fullscreenElement) await document.exitFullscreen();
      else setFullscreenView(false);
    });
    const closeFullscreenOverlays = () => {
      document.body.classList.remove("fullscreen-selection-open", "fullscreen-output-open");
      els.fullscreenSelection.setAttribute("aria-expanded", "false");
      els.fullscreenOutput.setAttribute("aria-expanded", "false");
    };
    els.fullscreenSelection.addEventListener("click", () => {
      const open = !document.body.classList.contains("fullscreen-selection-open");
      closeFullscreenOverlays();
      document.body.classList.toggle("fullscreen-selection-open", open);
      els.fullscreenSelection.setAttribute("aria-expanded", String(open));
    });
    els.fullscreenOutput.addEventListener("click", () => {
      closeFullscreenOverlays();
      try { showExportPreview(); }
      catch (error) { els.exportMessage.textContent = `Vorschau fehlgeschlagen: ${error.message}`; }
    });
    els.fullscreenHelp.addEventListener("click", () => {
      els.reportMobileView.checked = state.mobileView;
      document.querySelector("#report-open").click();
    });
    const uiScaleToggle = document.querySelector("#ui-scale-toggle");
    const uiScalePanel = document.querySelector("#ui-scale-panel");
    const uiScaleRange = document.querySelector("#ui-scale-range");
    const uiScaleValue = document.querySelector("#ui-scale-value");
    const setUiScaleOpen = open => {
      uiScalePanel.hidden = !open;
      document.body.classList.toggle("ui-scale-open", open);
      uiScaleToggle.setAttribute("aria-expanded", String(open));
    };
    // Keep the glass panel outside the chart's stacking context so headings can
    // never be painted over its border or contents.
    document.body.append(uiScalePanel);
    const applyUiScale = rawValue => {
      const percent = Math.max(50, Math.min(300, Math.round(Number(rawValue) / 10) * 10));
      document.documentElement.style.setProperty("--ui-scale", String(percent / 100));
      uiScaleRange.value = String(percent);
      uiScaleValue.textContent = `${percent} %`;
      localStorage.setItem("ui-control-scale", String(percent));
    };
    const storedUiScale = localStorage.getItem("ui-control-scale") || "100";
    applyUiScale(storedUiScale);
    if (Number(storedUiScale) !== 100) render(false);
    uiScaleToggle.addEventListener("click", event => {
      event.stopPropagation();
      setUiScaleOpen(uiScalePanel.hidden);
    });
    uiScalePanel.addEventListener("pointerdown", event => event.stopPropagation());
    uiScaleRange.addEventListener("input", event => {
      applyUiScale(event.currentTarget.value);
      render(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || document.querySelector("dialog[open]")) return;
      if (!uiScalePanel.hidden) {
        setUiScaleOpen(false);
        uiScaleToggle.focus();
      } else if (!els.viewZoomControls.hidden) {
        setChartZoomOpen(false);
        render(false);
        zoomToggle.focus();
      }
    });
    els.reportMobileView.addEventListener("change", event => {
      els.mobileView.checked = event.currentTarget.checked;
      els.mobileView.dispatchEvent(new Event("change", { bubbles: true }));
    });
    els.reportUpdateData.addEventListener("click", () => els.updateData.click());
    document.addEventListener("fullscreenchange", () => {
      setFullscreenView(true);
    });
    document.addEventListener("pointerdown", event => {
      const panel = document.querySelector("#chart-view-settings");
      if (panel.hidden) return;
      const path = event.composedPath();
      const desktopButton = document.querySelector("#chart-view-settings-toggle");
      const visibleControl = event.target.closest?.("#chart-view-settings .choice, #chart-view-settings button, #chart-view-settings input, #chart-view-settings label");
      if (visibleControl || path.includes(desktopButton) || path.includes(els.fullscreenSettings)) return;
      setViewMenuOpen(false);
    }, { capture: true });
    document.addEventListener("pointerdown", event => {
      if (!uiScalePanel.hidden && !uiScaleToggle.contains(event.target)) setUiScaleOpen(false);
      const labelsChoice = document.querySelector(".labels-choice");
      const closedLabelsSubmenu = labelsChoice.classList.contains("is-open") && !labelsChoice.contains(event.target);
      if (closedLabelsSubmenu) {
        labelsChoice.classList.remove("is-open");
        els.labelsMenuToggle.setAttribute("aria-expanded", "false");
      }
      const lutChoice = document.querySelector(".lut-choice");
      const closedLutSubmenu = lutChoice.classList.contains("is-open") && !lutChoice.contains(event.target);
      if (closedLutSubmenu) {
        lutChoice.classList.remove("is-open");
        document.querySelector("#lut-menu-toggle").setAttribute("aria-expanded", "false");
      }
      const barChoice = document.querySelector(".bar-colors-choice");
      if (barChoice.classList.contains("is-open") && !barChoice.contains(event.target)) {
        barChoice.classList.remove("is-open");
        els.barMenuToggle.setAttribute("aria-expanded", "false");
      }
      const uiChoice = document.querySelector(".ui-choice");
      if (uiChoice.classList.contains("is-open") && !uiChoice.contains(event.target)) {
        uiChoice.classList.remove("is-open");
        document.querySelector("#ui-menu-toggle").setAttribute("aria-expanded", "false");
      }
      const mainPanel = document.querySelector("#chart-settings");
      const mainButton = document.querySelector("#settings-toggle");
      if (!mainPanel.hidden && !mainPanel.contains(event.target) && !mainButton.contains(event.target)) {
        mainPanel.hidden = true;
        mainButton.setAttribute("aria-expanded", "false");
      }
      const menu = document.querySelector(".chart-view-menu");
      const panel = document.querySelector("#chart-view-settings");
      const button = document.querySelector("#chart-view-settings-toggle");
      if (!panel.hidden && !menu.contains(event.target) && !els.fullscreenSettings.contains(event.target)) {
        panel.hidden = true;
        button.setAttribute("aria-expanded", "false");
        els.fullscreenSettings.setAttribute("aria-expanded", "false");
      }
      if (document.body.classList.contains("fullscreen-selection-open")) {
        const selectionPanel = document.querySelector("main > .controls");
        if (!selectionPanel.contains(event.target) && !document.querySelector("#other-party-popover")?.contains(event.target) && !els.fullscreenSelection.contains(event.target)) closeFullscreenOverlays();
      }
      if (document.body.classList.contains("fullscreen-output-open")) {
        const outputPanel = document.querySelector("main > .outputs");
        if (!outputPanel.contains(event.target) && !els.fullscreenOutput.contains(event.target)) closeFullscreenOverlays();
      }
    });
    document.querySelector("#preview-export").addEventListener("click", () => {
      try { showExportPreview(); }
      catch (error) { els.exportMessage.textContent = `Vorschau fehlgeschlagen: ${error.message}`; }
    });
    document.querySelector("#close-preview").addEventListener("click", closeExportPreview);
    document.querySelector("#preview-options-toggle").addEventListener("click", event => {
      setPreviewOptions(event.currentTarget.getAttribute("aria-expanded") !== "true");
    });
    els.previewDialog.addEventListener("click", event => {
      if (!event.target.closest("#preview-extra-options, #preview-options-toggle")) setPreviewOptions(false);
      if (!previewOnlyRequested && event.target === els.previewDialog && !document.body.classList.contains("preview-split-active")) closeExportPreview();
    });
    window.addEventListener("resize", handlePreviewResize);
    new ResizeObserver(syncPreviewLayout).observe(els.previewDialog);
    document.fonts?.ready.then(syncPreviewToolbarMode);
    document.querySelector("#preview-split-toggle").addEventListener("click", () => setPreviewSplit(!document.body.classList.contains("preview-split-active")));
    const dismissPreview = () => {
      const toggle = document.querySelector("#preview-options-toggle");
      if (toggle.getAttribute("aria-expanded") === "true") {
        setPreviewOptions(false);
        toggle.focus({ preventScroll: true });
      } else if (!previewOnlyRequested) closeExportPreview();
    };
    els.previewDialog.addEventListener("cancel", event => { event.preventDefault(); dismissPreview(); });
    els.previewDialog.addEventListener("close", () => {
      // Some browser back gestures dispatch a non-cancelable close request.
      if (previewOnlyRequested && !els.previewDialog.open) els.previewDialog.showModal();
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || event.defaultPrevented || !els.previewDialog.open) return;
      if (!event.target.closest("#export-preview-dialog, #preview-splitter")) return;
      event.preventDefault();
      dismissPreview();
    });
    els.previewZoom.addEventListener("input", () => setPreviewZoom(els.previewZoom.value));
    installPreviewGestures();
    installPreviewSplitter();
    const changePreviewZoom = direction => setPreviewZoom(Number(els.previewZoom.value) + direction * Number(els.previewZoom.step));
    document.querySelector("#preview-zoom-out").addEventListener("click", () => changePreviewZoom(-1));
    document.querySelector("#preview-zoom-in").addEventListener("click", () => changePreviewZoom(1));
    document.querySelector("#preview-fit-width").addEventListener("click", fitPreviewWidth);
    const reportDialog = document.querySelector("#report-dialog");
    let startupPending = true;
    const reportTabs = {
      "report-book-open": "report-book",
      "report-info-open": "report-info",
      "report-settings-open": "report-settings",
      "report-notifications-open": "report-notifications",
      "report-projects-open": "report-projects",
      "report-accounts-open": "report-accounts",
      "report-developer-open": "report-developer",
      "report-app-open": "report-app"
    };
    const toggleReportTab = button => {
      reportDialog.classList.remove("settings-panel-open");
      const targetId = reportTabs[button.id];
      const target = document.querySelector(`#${targetId}`);
      const willOpen = target.hidden;
      Object.entries(reportTabs).forEach(([buttonId, panelId]) => {
        document.querySelector(`#${panelId}`).hidden = true;
        document.querySelector(`#${buttonId}`).classList.remove("active");
      });
      if (willOpen) { target.hidden = false; button.classList.add("active"); document.querySelector("#report-title").textContent = { "report-book": "Meldebuch", "report-info": "Info", "report-projects": "Projekte", "report-accounts": "Accounts", "report-developer": "Mastereinstellungen", "report-app": "App", "report-notifications": "Benachrichtigungen" }[targetId] || "Info"; }
      return willOpen;
    };
    const openSettingsPanel = async () => {
      if (!currentReportRole) return;
      const owner = currentReportIdentity;
      reportDialog.classList.remove("project-picker-dialog", "startup-project-dialog", "guest-project-dialog", "startup-login-dialog");
      document.body.classList.remove("startup-project-open");
      reportDialog.classList.add("settings-panel-open");
      Object.entries(reportTabs).forEach(([buttonId, panelId]) => {
        document.querySelector(`#${panelId}`).hidden = true;
        document.querySelector(`#${buttonId}`).classList.remove("active");
      });
      document.querySelector("#report-settings").hidden = false;
      document.querySelector("#report-settings-open").classList.add("active");
      document.querySelector("#report-title").textContent = "Grundeinstellungen";
      if (!reportDialog.open) reportDialog.showModal();
      const results = await Promise.allSettled([loadStandardSettings(), refreshSettingsSlots()]);
      if (owner !== currentReportIdentity) return;
      const failure = results.find(item => item.status === "rejected");
      if (failure) document.querySelector("#settings-message").textContent = failure.reason.message;
      renderSettingsSlots();
    };
    const pinFields = [...document.querySelectorAll("#report-pin input")];
    const focusFirstReportPin = () => {
      const login = document.querySelector("#report-login");
      if (!reportDialog.open || login.hidden) return;
      const target = pinFields.find(field => !field.value) || pinFields[0];
      const applyFocus = () => {
        if (!reportDialog.open || login.hidden) return;
        target.focus({ preventScroll: true });
        target.select();
      };
      applyFocus();
      requestAnimationFrame(applyFocus);
      window.setTimeout(applyFocus, 80);
    };
    new MutationObserver(focusFirstReportPin).observe(reportDialog, { attributes: true, attributeFilter: ["open"] });
    new MutationObserver(focusFirstReportPin).observe(document.querySelector("#report-login"), { attributes: true, attributeFilter: ["hidden"] });
    const readReportPin = () => pinFields.map(input => input.value).join("").toUpperCase();
    const openProjectPicker = async fromView => {
      const guest = !currentReportRole;
      reportDialog.classList.remove("settings-panel-open");
      reportDialog.classList.add("project-picker-dialog");
      reportDialog.classList.toggle("guest-project-dialog", guest);
      reportDialog.classList.toggle("startup-project-dialog", !fromView);
      document.body.classList.toggle("startup-project-open", !fromView);
      const greeting = document.querySelector("#startup-project-greeting");
      const showGreeting = !fromView && !guest && currentReportIdentity;
      greeting.hidden = !showGreeting;
      if (showGreeting) {
        const person = currentReportIdentity.person;
        const greetings = [
          `Hi ${person}`,
          `Howdy ${person}`,
          `Willkommen ${person}`,
          `Moin ${person}`,
          `Servus ${person}`,
          `Was geht, ${person}?`,
          `Alles fit, ${person}?`,
          `Buenos Dias ${person}`
        ];
        document.querySelector("#startup-project-person").textContent = greetings[Math.floor(Math.random() * greetings.length)];
        document.querySelector("#startup-project-work").textContent = `(${currentReportIdentity.work})`;
      }
      document.querySelector("#report-title").textContent = "Projekte";
      Object.values(reportTabs).forEach(panelId => { document.querySelector(`#${panelId}`).hidden = true; });
      document.querySelector("#report-projects").hidden = false;
      document.querySelector("#project-picker-output").hidden = !fromView && !guest;
      document.querySelector("#project-new").textContent = fromView ? "Weiter" : "Neu";
      document.querySelector("#project-output-code").textContent = configurationCode();
      document.querySelector("#project-code-message").textContent = "";
      document.querySelector("#project-save-message").textContent = "";
      if (!reportDialog.open) reportDialog.showModal();
      if (!guest) try { await loadProjects(); }
      catch (error) { document.querySelector("#project-code-message").textContent = error.message; }
    };
    reportDialog.addEventListener("cancel", event => {
      // The intro waits for a successful login or an explicit guest start.
      if (reportDialog.classList.contains("startup-login-dialog")) event.preventDefault();
    });
    reportDialog.addEventListener("keydown", event => {
      if (event.key === "Escape" && reportDialog.classList.contains("startup-login-dialog")) event.preventDefault();
    });
    reportDialog.addEventListener("close", () => {
      if (reportDialog.open) return;
      // Successful login and guest start both remove this class before closing.
      if (reportDialog.classList.contains("startup-login-dialog")) {
        reportDialog.showModal();
        return;
      }
      document.body.classList.remove("startup-project-open");
      reportDialog.classList.remove("project-picker-dialog", "startup-project-dialog", "guest-project-dialog");
    });
    pinFields.forEach((input, index) => {
      input.addEventListener("input", event => {
        event.currentTarget.value = event.currentTarget.value.slice(-1).toUpperCase();
        if (event.currentTarget.value && pinFields[index + 1]) pinFields[index + 1].focus();
      });
      input.addEventListener("keydown", event => {
        if (event.key === "Backspace" && !event.currentTarget.value && pinFields[index - 1]) pinFields[index - 1].focus();
      });
      input.addEventListener("paste", event => {
        const pasted = event.clipboardData.getData("text").replace(/\s/g, "").slice(0, 5).toUpperCase();
        if (pasted.length < 2) return;
        event.preventDefault();
        pinFields.forEach((field, fieldIndex) => { field.value = pasted[fieldIndex] || ""; });
        pinFields[Math.min(pasted.length, 5) - 1].focus();
      });
    });
    document.querySelector("#report-open").addEventListener("click", () => {
      reportDialog.classList.remove("settings-panel-open");
      reportDialog.classList.remove("project-picker-dialog", "startup-project-dialog", "guest-project-dialog");
      document.querySelector("#report-title").textContent = "Info";
      document.querySelector("#project-picker-output").hidden = true;
      reportDialog.showModal();
      loadAppRelease();
      Object.entries(reportTabs).forEach(([buttonId, panelId]) => {
        document.querySelector(`#${panelId}`).hidden = true;
        document.querySelector(`#${buttonId}`).classList.remove("active");
      });
      if (currentReportRole) {
        document.querySelector("#report-info").hidden = false;
        document.querySelector("#report-info-open").classList.add("active");
      } else {
        document.querySelector("#report-info").hidden = false;
        focusFirstReportPin();
      }
    });
    document.querySelector("#report-close").addEventListener("click", () => { reportDialog.classList.remove("project-picker-dialog", "startup-project-dialog", "guest-project-dialog"); reportDialog.close(); });
    document.querySelector("#report-settings-open").addEventListener("click", openSettingsPanel);
    document.querySelector("#settings-always-use").addEventListener("change", event => {
      savePersonalSettingsPreferences({ alwaysUse: event.currentTarget.checked, keepCurrentSettings: false });
    });
    document.querySelector("#settings-ask-again").addEventListener("click", () => {
      savePersonalSettingsPreferences({ alwaysUse: false, keepCurrentSettings: false });
    });
    document.querySelector("#settings-input-code").addEventListener("input", event => {
      if (event.currentTarget.value.trim()) document.querySelector('input[name="settings-source"][value="code"]').checked = true;
    });
    document.querySelector("#settings-save-open").addEventListener("click", () => saveSettingsSlot().catch(error => { document.querySelector("#settings-message").textContent = error.message; }));
    document.querySelector("#settings-copy-code").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(settingsCode()); document.querySelector("#settings-message").textContent = "Einstellungscode kopiert."; }
      catch (error) { document.querySelector("#settings-message").textContent = "Einstellungscode konnte nicht kopiert werden."; }
    });
    const finishReportLogin = async (session, method) => {
        reportAuthMethod = method;
        currentReportRole = session.role || (session.reporter === "Admin" ? "Admin" : "Helper");
        syncWaveControls();
        const fallbackIdentity = reportIdentities[session.reporter] || { person: session.reporter || "Reporter", work: session.reporter || "Reporter" };
        const identity = { person: session.personName || fallbackIdentity.person, work: session.workName || fallbackIdentity.work };
        currentReportIdentity = identity;
        resetAccountSettings();
        try { await loadStandardSettings(); }
        catch (error) { /* Die Anmeldung bleibt auch bei gestörtem öffentlichen Standard erreichbar. */ }
        await refreshSettingsSlots();
        if (currentReportIdentity !== identity) return;
        await applyLoginSettings(startupPending && !projectSettingsSnapshot);
        if (currentReportIdentity !== identity) return;
        document.querySelector("#report-session-person").textContent = identity.person;
        document.querySelector("#report-session-work").textContent = `(${identity.work})`;
        document.querySelector("#report-subject-field").hidden = currentReportRole !== "Admin";
        document.querySelector("#report-login").hidden = true;
        document.querySelector("#report-info").hidden = true;
        document.querySelector("#report-session").hidden = false;
        document.querySelector("#guest-default-settings").hidden = true;
        document.querySelector("#report-accounts-open").hidden = currentReportRole !== "Admin";
        document.querySelector("#report-notifications-open").hidden = currentReportRole !== "Admin" && !window.AndroidApp?.getNotificationSettings;
        document.querySelector("#report-app-open").hidden = false;
        applyHelperFeatureAccess();
        const developerTab = document.querySelector("#report-developer-open");
        developerTab.setAttribute("aria-label", currentReportRole === "Admin" ? "Mastereinstellungen" : "Mastereinstellungen ansehen");
        document.querySelector("#report-logout").hidden = false;
        document.querySelector("#save-project").hidden = true;
        document.querySelector("#project-picker-toggle").hidden = false;
        const identityHeader = document.querySelector(".report-session-user");
        identityHeader.classList.remove("is-revealed");
        requestAnimationFrame(() => identityHeader.classList.add("is-revealed"));
        document.querySelector("#report-login-message").textContent = "";
        if (startupPending) {
          reportDialog.classList.remove("startup-login-dialog");
          reportDialog.close();
          await startSimpleAppIntro();
          startupPending = false;
          if (!projectSettingsSnapshot) await openProjectPicker(false);
        } else {
          document.querySelector("#report-title").textContent = "Meldebuch";
          document.querySelector("#report-book").hidden = false;
          document.querySelector("#report-book-open").classList.add("active");
          try { await loadReports(); }
          catch (error) { document.querySelector("#report-form-message").textContent = error.message; }
        }
    };
    document.querySelector("#report-login").addEventListener("submit", async event => {
      event.preventDefault();
      const message = document.querySelector("#report-login-message");
      clearReportSession();
      reportPin = readReportPin();
      message.textContent = "PIN wird geprüft …";
      try {
        const session = await reportRequest("/session", { method: "POST", body: "{}" });
        setReportSession(session, "pin");
        await finishReportLogin(session, "pin");
      } catch (error) { clearReportSession(); reportPin = ""; currentReportRole = ""; currentReportIdentity = null; pinFields.forEach(field => { field.value = ""; }); renderSettingsSlots(); pinFields[0].focus(); message.textContent = error.message; }
    });
    document.querySelector("#report-passkey-login").hidden = !passkeyAvailable();
    document.querySelector("#report-passkey-login").addEventListener("click", async event => {
      const button = event.currentTarget;
      const message = document.querySelector("#report-login-message");
      button.disabled = true;
      message.textContent = "Passkey wird angefragt …";
      try {
        reportPin = "";
        const { flowId, options } = await reportRequest("/passkey/login/options", { method: "POST", body: "{}" });
        const publicKey = { ...options, challenge: passkeyBytes(options.challenge), allowCredentials: (options.allowCredentials || []).map(item => ({ ...item, id: passkeyBytes(item.id) })) };
        const credential = await navigator.credentials.get({ publicKey });
        if (!credential) throw new Error("Passkey-Anmeldung abgebrochen.");
        const session = await reportRequest("/passkey/login/verify", { method: "POST", body: JSON.stringify({ flowId, response: passkeyResponse(credential, false) }) });
        setReportSession(session, "passkey");
        await finishReportLogin(session, "passkey");
      } catch (error) {
        clearReportSession(); currentReportRole = ""; currentReportIdentity = null;
        message.textContent = error.name === "NotAllowedError" ? "Passkey-Anmeldung abgebrochen oder nicht erlaubt." : error.message;
      } finally { button.disabled = false; }
    });
    const leaveReportSession = (expired = false) => {
      const token = reportSessionToken;
      clearReportSession();
      reportPin = ""; reportAuthMethod = ""; currentReportRole = ""; currentReportIdentity = null;
      document.querySelectorAll(".project-name-dialog[open], .project-action-dialog[open]").forEach(dialog => dialog.close(""));
      clearTimeout(waveSaveTimer);
      syncWaveControls();
      if (token && !expired) fetch(`${reportApiUrl}/session/logout`, { method: "POST", headers: { "Content-Type": "application/json", "X-Report-Session": token }, body: "{}", keepalive: true }).catch(() => {});
      pinFields.forEach(field => { field.value = ""; });
      document.querySelector("#report-session").hidden = true;
      document.querySelector("#report-accounts").hidden = true;
      document.querySelector("#report-developer").hidden = true;
      document.querySelector("#report-app").hidden = true;
      document.querySelector("#report-notifications").hidden = true;
      document.querySelector("#report-projects").hidden = true;
      document.querySelector("#report-book").hidden = true;
      document.querySelector("#report-settings").hidden = true;
      document.querySelector("#report-info").hidden = false;
      document.querySelector("#report-title").textContent = "Info";
      document.querySelector("#report-logout").hidden = true;
      document.querySelector("#save-project").hidden = true;
      document.querySelector("#project-picker-toggle").hidden = startupPending;
      document.querySelector("#report-project-list").replaceChildren();
      document.querySelector("#project-input-code").value = "";
      document.querySelector("#report-login").hidden = false;
      document.querySelector("#guest-default-settings").hidden = false;
      reportDialog.classList.remove("settings-panel-open", "project-picker-dialog", "startup-project-dialog", "guest-project-dialog");
      document.querySelectorAll(".report-tab.active").forEach(tab => tab.classList.remove("active"));
      refreshSettingsSlots().catch(error => { document.querySelector("#settings-message").textContent = error.message; });
      document.querySelector("#report-login-message").textContent = expired ? "Sitzung nicht mehr gültig. Bitte neu anmelden." : "";
      if (expired) {
        document.querySelector("#report-title").textContent = "Log in";
        if (!reportDialog.open) reportDialog.showModal();
      }
      focusFirstReportPin();
    };
    reportSessionExpiredHandler = () => leaveReportSession(true);
    document.querySelector("#report-logout").addEventListener("click", () => leaveReportSession());
    document.addEventListener("click", event => {
      if (event.isTrusted) noteReportSessionClick();
    }, true);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) keepReportSessionAlive(); });
    window.addEventListener("focus", keepReportSessionAlive);
    document.querySelector("#report-accounts-open").addEventListener("click", async () => {
      if (!toggleReportTab(document.querySelector("#report-accounts-open"))) return;
      try { await loadReportAccounts(); }
      catch (error) { const list = document.querySelector("#report-account-list"); list.replaceChildren(); const notice = document.createElement("p"); notice.className = "report-empty"; notice.textContent = error.message; list.append(notice); }
    });
    document.querySelector("#report-developer-open").addEventListener("click", async () => {
      if (!toggleReportTab(document.querySelector("#report-developer-open"))) return;
      document.querySelector("#report-developer-note").textContent =
        "Die Fensterbreite beim Seitenstart bestimmt die Spalte, auch in Apps. " +
        (currentReportRole === "Admin" ? "Der rote Schalter bestimmt die Sichtbarkeit. Änderungen gelten für alle."
          : "Nur Admins können diese Vorgaben ändern.");
      const message = document.querySelector("#report-developer-message");
      try {
        if (developerSettingsLoaded) renderDeveloperSettings(currentReportRole !== "Admin");
        else document.querySelector("#report-developer-list").replaceChildren();
        if (developerSaveTimer === null) await refreshDeveloperSettings(true);
      } catch (error) { message.textContent = error.message; }
    });
    document.querySelector("#report-app-open").addEventListener("click", () => {
      if (!toggleReportTab(document.querySelector("#report-app-open"))) return;
      loadAppRelease();
    });
    document.querySelector("#report-notifications-open").addEventListener("click", () => {
      if (!toggleReportTab(document.querySelector("#report-notifications-open"))) return;
      renderNotificationSettings();
      loadNotificationHistory();
      loadNotificationInterval();
    });
    ["#notifications-enabled", "#notifications-polls", "#notifications-system"].forEach(selector => {
      document.querySelector(selector).addEventListener("change", saveNativeNotificationSettings);
    });
    document.querySelector("#notification-admin-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const message = document.querySelector("#notification-admin-message");
      message.textContent = "Nachricht wird versendet …";
      try {
        await reportRequest("/notifications/system", { method: "POST", body: JSON.stringify({
          title: document.querySelector("#notification-admin-title").value.trim(),
          body: document.querySelector("#notification-admin-body").value.trim()
        }) });
        form.reset();
        message.textContent = "Adminnachricht wurde an die Apps übermittelt.";
      } catch (error) { message.textContent = error.message; }
    });
    document.querySelector("#notification-interval-fast").addEventListener("change", saveNotificationInterval);
    document.querySelectorAll("#report-app [data-helper-feature] .helper-feature-toggle input").forEach(input => input.addEventListener("change", event => {
      if (currentReportRole !== "Admin" || !developerSettingsLoaded) return;
      const key = event.currentTarget.closest("[data-helper-feature]").dataset.helperFeature;
      const enabled = event.currentTarget.checked;
      ["mobile", "desktop"].forEach(platform => { developerSettings[platform][key] = { visible: false, value: enabled }; });
      applyHelperFeatureAccess();
      saveDeveloperSettings();
    }));
    document.querySelector("#report-book-open").addEventListener("click", () => toggleReportTab(document.querySelector("#report-book-open")));
    document.querySelector("#report-info-open").addEventListener("click", () => toggleReportTab(document.querySelector("#report-info-open")));
    document.querySelector("#report-projects-open").addEventListener("click", () => {
      if (!toggleReportTab(document.querySelector("#report-projects-open"))) return;
      loadProjects().catch(error => {
        const list = document.querySelector("#report-project-list");
        list.replaceChildren();
        const message = document.createElement("p"); message.className = "report-empty"; message.textContent = error.message; list.append(message);
      });
    });
    document.querySelector("#project-picker-toggle").addEventListener("click", () => openProjectPicker(true).catch(error => { document.querySelector("#project-code-message").textContent = error.message; }));
    document.querySelector("#project-code-input").addEventListener("submit", async event => {
      event.preventDefault();
      const input = document.querySelector("#project-input-code");
      const message = document.querySelector("#project-code-message");
      try {
        if (!await openProjectConfiguration(input.value.trim())) return;
        els.inputCode.value = input.value.trim();
        reportDialog.classList.remove("project-picker-dialog", "startup-project-dialog", "guest-project-dialog");
        reportDialog.close();
      } catch (error) { message.textContent = error.message; }
    });
    document.querySelectorAll(".project-name-dialog [data-cancel]").forEach(button => {
      button.addEventListener("click", () => button.closest("dialog").close(""));
    });
    document.querySelector("#project-new").addEventListener("click", () => { reportDialog.classList.remove("project-picker-dialog", "startup-project-dialog", "guest-project-dialog"); reportDialog.close(); });
    document.querySelector("#project-copy").addEventListener("click", async () => {
      await navigator.clipboard.writeText(document.querySelector("#project-output-code").textContent);
      document.querySelector("#project-save-message").textContent = "Code kopiert.";
    });
    const handleProjectSave = async event => {
      const owner = currentReportIdentity;
      const button = event.currentTarget;
      const inPicker = button.id === "project-save";
      const message = inPicker ? document.querySelector("#project-save-message") : els.exportMessage;
      message.textContent = "";
      button.disabled = true;
      try {
        const selection = await askProjectName();
        if (owner !== currentReportIdentity) return;
        const saved = selection && await saveCurrentProject(selection.name, selection.slot, selection.projects);
        if (owner !== currentReportIdentity) return;
        if (!saved) {
          message.textContent = "Speichern abgebrochen.";
          return;
        }
        savedProjectConfiguration = saved;
        message.textContent = "Projekt zentral gespeichert.";
        if (inPicker) await loadProjects();
      }
      catch (error) { if (owner === currentReportIdentity) message.textContent = error.message; }
      finally { button.disabled = false; }
    };
    document.querySelector("#project-save").addEventListener("click", handleProjectSave);
    document.querySelector("#save-project").addEventListener("click", handleProjectSave);
    document.querySelector("#start-without-login").addEventListener("click", async () => {
      reportDialog.classList.remove("startup-login-dialog");
      reportDialog.close();
      startupPending = false;
      await startSimpleAppIntro();
      document.querySelector("#project-picker-toggle").hidden = false;
    });
    document.querySelector("#report-account-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const message = document.querySelector("#report-account-message");
      const newPin = document.querySelector("#report-account-pin").value.trim().toUpperCase();
      message.textContent = "Account wird angelegt …";
      try {
        await reportRequest("/accounts", { method: "POST", body: JSON.stringify({
          personName: document.querySelector("#report-account-person").value.trim(),
          workName: document.querySelector("#report-account-work").value.trim(),
          role: document.querySelector("#report-account-role").value,
          pin: newPin
        }) });
        form.reset(); document.querySelector("#report-account-role").value = "Helper";
        message.innerHTML = `Account angelegt. PIN einmalig notieren: <span class="report-pin-once">${newPin}</span>`;
        await loadReportAccounts();
      } catch (error) { message.textContent = error.message; }
    });
    document.querySelector("#report-refresh").addEventListener("click", () => loadReports().catch(error => {
      const list = document.querySelector("#report-list");
      list.replaceChildren();
      const message = document.createElement("p"); message.className = "report-empty"; message.textContent = error.message; list.append(message);
    }));
    document.querySelector("#report-sort").addEventListener("click", event => {
      reportsNewestFirst = !reportsNewestFirst;
      event.currentTarget.textContent = reportsNewestFirst ? "↓" : "↑";
      event.currentTarget.title = reportsNewestFirst ? "Neu nach alt" : "Alt nach neu";
      event.currentTarget.setAttribute("aria-label", `Einträge ${event.currentTarget.title} sortieren`);
      loadReports().catch(() => {});
    });
    document.querySelector("#report-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const message = document.querySelector("#report-form-message");
      message.textContent = "Eintrag wird gespeichert …";
      try {
        await reportRequest("/reports", { method: "POST", body: JSON.stringify({
          subject: currentReportRole === "Admin" ? (document.querySelector("#report-subject").value.trim() || "Meldung") : "Meldung",
          body: document.querySelector("#report-body").value.trim(),
          configuration: document.querySelector("#report-include-config").checked ? configurationCode() : null
        }) });
        form.reset();
        document.querySelector("#report-include-config").checked = true;
        message.textContent = "Eintrag gespeichert.";
        showEddaThanks();
        await loadReports();
      } catch (error) { message.textContent = error.message; }
    });
    const exportFormat = document.querySelector("#export-format");
    const export3d = document.querySelector("#export-3d");
    document.querySelector("#ui-menu-toggle").addEventListener("click", event => {
      const choice = event.currentTarget.closest(".ui-choice");
      const open = choice.classList.toggle("is-open");
      event.currentTarget.setAttribute("aria-expanded", String(open));
    });
    for (const [name, key] of [["brightness", "uiBrightness"], ["saturation", "uiSaturation"]]) {
      document.querySelector(`#ui-${name}`).addEventListener("input", event => {
        state[key] = Number(event.currentTarget.value);
        syncUiColorControls();
        if (state.data) updateConfigurationCode();
      });
    }
    document.querySelector("#ui-color-mode").addEventListener("click", event => {
      state.chartTheme = advanceCycleButton(event.currentTarget, chartThemeOptions);
      render(false);
    });
    export3d.addEventListener("change", event => {
      state.export3d = event.currentTarget.checked;
      render(false);
    });
    document.querySelector("#hide-empty-clusters").addEventListener("change", event => setHideEmptyClusters(event.currentTarget.checked));
    document.querySelector("#preview-hide-empty-clusters").addEventListener("change", event => setHideEmptyClusters(event.currentTarget.checked));
    exportFormat.addEventListener("change", event => {
      updateConfigurationCode();
      scheduleOpenPreviewRefresh();
      updateA4Controls();
      updateExportSummary();
    });
    document.querySelector("#preview-export-format").addEventListener("change", event => {
      exportFormat.value = event.currentTarget.value;
      exportFormat.dispatchEvent(new Event("change"));
    });
    document.querySelector("#a4-orientation-cycle").addEventListener("click", cycleA4Orientation);
    document.querySelector("#a4-diagram-format-cycle").addEventListener("click", cycleA4DiagramFormat);
    document.querySelector("#output-bar-width-cycle").addEventListener("click", cycleOutputBarWidth);
    document.querySelector("#preview-a4-orientation").addEventListener("click", cycleA4Orientation);
    document.querySelector("#preview-a4-format").addEventListener("click", cycleA4DiagramFormat);
    document.querySelector("#preview-bar-width").addEventListener("click", cycleOutputBarWidth);
    document.querySelector("#preview-download").addEventListener("click", () => document.querySelector("#export-file").click());
    document.querySelector("#preview-copy-link").addEventListener("click", () => copyPreviewLink(false));
    document.querySelector("#preview-copy-view-link").addEventListener("click", () => copyPreviewLink(true));
    document.querySelector("#copy-config-link").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(configurationShareUrl());
        els.exportMessage.textContent = "Link kopiert.";
      } catch (error) {
        els.exportMessage.textContent = "Link konnte nicht kopiert werden.";
      }
    });
    document.querySelector("#export-file").addEventListener("click", () => {
      const format = exportFormat.value;
      const operation = exportA4(format);
      operation.then(() => {
        if (els.previewDialog.open) previewMessage(els.exportMessage.textContent);
      }).catch(error => {
        els.exportMessage.textContent = "Export fehlgeschlagen. " + error.message;
        if (els.previewDialog.open) previewMessage(els.exportMessage.textContent, true);
      });
    });
    const restoreReportSession = async () => {
      let stored;
      try { stored = JSON.parse(sessionStorage.getItem(REPORT_SESSION_KEY) || "null"); }
      catch (error) { clearReportSession(); return false; }
      const instanceId = reportAppInstanceId();
      if (runsInNativeReportApp() && (!instanceId || stored?.instanceId !== instanceId)) {
        if (stored?.token && reportApiUrl) navigator.sendBeacon?.(`${reportApiUrl}/session/logout`, new Blob([JSON.stringify({ token: stored.token })], { type: "text/plain" }));
        clearReportSession();
        return false;
      }
      if (!mayRestoreReportSession(stored)) {
        if (stored?.token && reportApiUrl) navigator.sendBeacon?.(`${reportApiUrl}/session/logout`, new Blob([JSON.stringify({ token: stored.token })], { type: "text/plain" }));
        clearReportSession();
        if (storedReportSessionIdleMs(stored) >= REPORT_SESSION_IDLE_MS) {
          document.querySelector("#report-login-message").textContent = "15 Minuten ohne Aktion. Bitte neu anmelden.";
        }
        return false;
      }
      reportSessionToken = stored.token;
      reportSessionExpiresAt = Number(stored.expiresAt);
      reportSessionLastActionAt = storedReportSessionLastAction(stored);
      try {
        const session = await reportRequest("/session", { cache: "no-store" });
        setReportSession(session, session.authMethod || stored.authMethod);
        await finishReportLogin(session, reportAuthMethod);
        return true;
      } catch (error) {
        clearReportSession();
        document.querySelector("#report-login-message").textContent = "Die Sitzung konnte nicht wiederhergestellt werden. Bitte neu anmelden.";
        return false;
      }
    };
    window.addEventListener("resize", () => {
      if (!document.body.classList.contains("preview-split-active")) render(false, false, true);
    });
    let perspectiveFrame = 0;
    els.scroll.addEventListener("scroll", () => {
      if (!state.perspective?.floorLines.length && !state.perspective?.bars.length) return;
      cancelAnimationFrame(perspectiveFrame);
      perspectiveFrame = requestAnimationFrame(updatePerspective);
    }, { passive: true });
    if (previewOnlyRequested) {
      try {
        if (sharedConfigurationError) {
          els.previewPages.textContent = sharedConfigurationError;
          els.previewDialog.showModal();
        } else {
          showExportPreview();
          requestAnimationFrame(fitPreviewWidth);
        }
      } catch (error) {
        els.previewPages.textContent = `Vorschau konnte nicht geladen werden: ${error.message}`;
        if (!els.previewDialog.open) els.previewDialog.showModal();
      }
      return;
    }
    document.querySelector("#report-info").hidden = true;
    document.querySelector("#report-title").textContent = "Log in";
    reportDialog.classList.add("startup-login-dialog");
    reportDialog.showModal();
    restoreReportSession().then(restored => { if (!restored) focusFirstReportPin(); });
  })
  .catch(error => {
    if (previewOnlyRequested) {
      els.previewPages.textContent = `Vorschau konnte nicht geladen werden: ${error.message}`;
      if (!els.previewDialog.open) els.previewDialog.showModal();
      return;
    }
    els.updated.textContent = "nicht verfügbar"; els.empty.hidden = false; els.empty.textContent = error.message; els.scroll.hidden = true;
  });

let developerRefreshRunning = false;
const syncDeveloperSettings = async () => {
  if (developerRefreshRunning || document.hidden) return;
  developerRefreshRunning = true;
  try { await refreshDeveloperSettings(); }
  catch (error) { /* Die zuletzt geladenen Einstellungen bleiben bei einem kurzen Netzausfall aktiv. */ }
  finally { developerRefreshRunning = false; }
};
document.addEventListener("visibilitychange", () => { if (!document.hidden) syncDeveloperSettings(); });
window.addEventListener("focus", syncDeveloperSettings);
window.setInterval(syncDeveloperSettings, 15000);
