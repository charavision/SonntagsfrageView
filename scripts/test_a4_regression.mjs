import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Use the production selection, pagination and SVG renderer with deterministic polls.
const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const state = {
  a4Orientation: "auto", a4DiagramFormat: "auto", groupBy: "party", averageMode: true,
  selectedPollRanks: new Set([0, 1, 2]), pollTimeMode: "current", pollRankOverrides: [0, 1, 2],
  pollDateLabels: [null, null, null], otherParties: new Set(), fullRegionNames: false,
  barColors: true, showLut: true, showLabels: true, showPercentValues: true, showBrackets: true
};
const context = vm.createContext({
  state, document: { documentElement: {} }, yAxisMode: "static",
  svgEl(tag, attrs = {}) {
    const node = { tag, attrs, childNodes: [], append(...nodes) { this.childNodes.push(...nodes); } };
    if (tag === "svg") Object.assign(node, {
      style: {}, classList: { add() {} }, setAttribute(name, value) { attrs[name] = value; }
    });
    return node;
  },
  chartThemePalette: () => ({}), chartHeadingColor: () => "#fff", applySvgTheme: page => page,
  getComputedStyle: () => ({ getPropertyValue: () => "" }), nonNeonBarDefinition: () => "",
  appendThemeGradientStops() {}, barVisual: () => ({}), appendUnselectedSegment() {},
  changeValueFor: () => ({}), partyDisplayLabel: party => party, partyDisplayLabelForPolls: party => party,
  formatDate: date => date, formatTimestamp: () => "", dataImportStamp: () => "", outputDataNote: () => "",
  configurationCode: () => "A4", currentOutputPlatformLabel: () => "Test", footerCodeFit: () => ({})
});
function load(start, end) {
  const first = source.indexOf(start), last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first, start);
  vm.runInContext(source.slice(first, last), context);
}
load("const PARTY_META", "const MATTE_PARTY_COLORS");
load("const REGION_CODES", "const startsMobile");
load("function pollSourceIdentity(", "function pollSourceValues(");
load("function pollRankForSlot(", "function updatePollOptions(");
load("function selectedPollEntries(", "function savedPollSelection(");
load("function pollSelectionLabel(", "function selectedOtherPartyValues(");
load("function formatPercent(", "function stackedSegmentPath(");
load("function selectedPollSeries(", "function render(");
load("function a4ExportClusters(", "async function rasterizeA4Page(");
load("function createA4Pages(", "let previewFitted");

const regions = vm.runInContext("Object.keys(REGION_CODES)", context);
const parties = vm.runInContext("Object.keys(PARTY_META)", context);
const polls = Object.fromEntries(regions.map(region => [region, [8, 6, 4].map((day, i) => ({
  date: `2026-10-0${day}`, institute: ["Forschungsgruppe Wahlen", "INSA", "Forsa"][i],
  values: Object.fromEntries(parties.map(party => [party, 10 + i * 10]))
}))]));
state.data = { regions, parties, polls };
state.regions = new Set(regions);
state.parties = new Set(parties);
const bars = page => page.childNodes.filter(node => /^url\(#matte-export-\d+\)$/.test(node.attrs.fill));
const notes = page => page.childNodes.filter(node => node.attrs.fill === "#9bb0c9");
const labels = page => page.childNodes.map(node => node.textContent);

const dense = context.createA4Pages();
assert.ok(dense.layout.sharedPollLegend);
assert.equal(dense.pages.flatMap(bars).length, 17 * 9);
for (const page of dense.pages) {
  assert.equal(notes(page).length, 51, "Eine gemeinsame Liste aller tatsächlich gemittelten Umfragen");
  assert.equal(new Set(notes(page).map(node => node.textContent)).size, 51);
}

for (const format of ["auto", "1x1", "1x2", "1x3", "2x2", "2x3"]) {
  for (const orientation of ["auto", "portrait", "landscape"]) {
    for (const averageMode of [true, false]) for (const fullRegionNames of [true, false]) {
      Object.assign(state, { a4DiagramFormat: format, a4Orientation: orientation, averageMode, fullRegionNames });
      const { pages, layout } = context.createA4Pages();
      const name = [format, orientation, averageMode, fullRegionNames].join("/");
      assert.equal(pages.flatMap(bars).length, 17 * 9 * (averageMode ? 1 : 3), name);
      for (const page of pages) {
        assert.ok(bars(page).every(node => node.attrs.height > 0), name);
        const axes = page.childNodes.filter(node => node.tag === "line" && node.attrs.x1 === node.attrs.x2);
        assert.ok(axes.length && axes.every(node => node.attrs.y2 - node.attrs.y1 >= 100), name);
        assert.ok(notes(page).every(node => node.attrs.y < layout.height - 80), name);
      }
    }
  }
}

state.regions = new Set(["Bundestag"]);
state.parties = new Set(["SPD", "FDP"]);
state.fullRegionNames = false;
state.pollTimeMode = "free";
state.pollDateLabels = ["2026-10-08", "2026-10-07", "2026-10-06"];
state.averageMode = true;
const average = context.createA4Pages().pages[0];
assert.equal(notes(average).length, 2, "Zwei Stichtage für dieselbe Erhebung zählen nur einmal");
assert.ok(labels(average).includes("Ø 15"));
state.averageMode = false;
state.pollSourceValue = "insa";
state.pollTimeMode = "current";
state.regionLabelMode = "off";
context.yAxisMode = "off";
const filtered = context.createA4Pages().pages[0];
assert.equal(notes(filtered).length, 1, "Bei fehlenden Rängen keine ungefilterten Quellen ergänzen");
assert.equal(notes(filtered)[0].textContent, "BUND · INSA · 2026-10-06");
for (const label of ["BUND", "0", "25", "50", "Werte in %"]) assert.ok(!labels(filtered).includes(label), label);
state.groupBy = "region";
state.partyLabelMode = "off";
state.a4DiagramFormat = "1x1";
const byRegion = context.createA4Pages().pages[0];
assert.equal(labels(byRegion).filter(label => label === "SPD").length, 1, "Partei nur in der Kopfzeile");
assert.equal(notes(byRegion).length, 1, "Eine Umfrage für mehrere Parteibalken nur einmal aufführen");
state.pollSourceValue = "ohne-treffer";
const empty = context.createA4Pages().pages[0];
assert.ok(labels(empty).includes("Keine Daten vorhanden"));
assert.equal(notes(empty).length, 0);

// A filter with no matching polls and "hide empty" must not lock users out.
load("function buildExportPreview(", "let previewRefreshTimer");
const download = {};
context.document.querySelector = selector => selector === "#preview-download" ? download : null;
context.document.createElement = () => ({
  setAttribute() {}, append(node) { this.action = node; },
  addEventListener(type, fn) { this[type] = fn; }
});
const shown = [];
context.els = {
  previewPages: { replaceChildren() { shown.length = 0; }, append(node) { shown.push(node); } },
  previewPageStatus: {}, previewDialog: { open: true }
};
context.syncUiColorControls = context.syncPreviewLayout = context.syncPreviewToolbarMode = () => {};
state.hideEmptyClusters = true;
context.setHideEmptyClusters = hidden => { state.hideEmptyClusters = hidden; };
context.buildExportPreview();
assert.equal(download.disabled, true);
const [hint] = shown;
assert.match(hint.textContent, /ausgeblendet/);
assert.match(hint.action.textContent, /wieder anzeigen/);
hint.action.click();
context.buildExportPreview();
assert.equal(download.disabled, false);
assert.equal(context.els.previewPageStatus.textContent, "1 Seite");
assert.ok(labels(shown[0]).includes("Keine Daten vorhanden"));

// Changing a project while the preview is open must replace the old pages,
// keep the selected output options, and yield the same bars on download.
polls.Bundestag[1].values.FDP = 0;
Object.assign(state, {
  pollSourceValue: "insa", groupBy: "party", selectedPollRanks: new Set([0]),
  outputBarWidth: "standard", a4Orientation: "portrait"
});
context.buildExportPreview(true);
assert.equal(context.els.previewPageStatus.textContent, "2 Seiten");
assert.equal(shown.length, 2);
assert.ok(labels(shown[1]).includes("Keine Daten vorhanden"));
assert.ok(shown[0].attrs.width < shown[0].attrs.height);
Object.assign(state, { hideEmptyClusters: true, a4Orientation: "landscape" });
context.buildExportPreview(true);
assert.equal(context.els.previewPageStatus.textContent, "1 Seite");
assert.equal(shown.length, 1);
assert.ok(shown[0].attrs.width > shown[0].attrs.height);
const standardWidth = bars(shown[0])[0].attrs.width;
state.outputBarWidth = "adapted";
context.buildExportPreview(true);
assert.ok(bars(shown[0])[0].attrs.width > standardWidth);
const exported = context.createA4Pages();
assert.equal(exported.pages.length, shown.length);
assert.deepEqual([...exported.pages].flatMap(bars).map(bar => bar.attrs), shown.flatMap(bars).map(bar => bar.attrs));
console.log("A4-Geometrie, Quellen, Mittelwerte, Beschriftungen und Wechsel der Vorschauoptionen geprüft.");
