import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Exercise the actual master settings code with an isolated DOM and no network.
const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const element = () => ({
  children: [], dataset: {}, classList: { add() {}, toggle() {}, remove() {} },
  closest() { return this; }, setAttribute() {}, add() {},
  addEventListener(type, cb) { this[type] = cb; },
  append(...items) { this.children.push(...items); },
  replaceChildren() { this.children.length = 0; }
});
const nodes = new Map();
function node(id) {
  if (!nodes.has(id)) nodes.set(id, element());
  return nodes.get(id);
}
const writes = [];
const helper = element();
helper.dataset.helperFeature = "helperMacAccess";
helper.querySelector = node;
node(".helper-feature-toggle").querySelector = () => node("helper-toggle");
let scheduled, renders = 0;
const state = {
  data: {}, mobileView: false, electionDates: false, showLabels: true, showSinceElection: false,
  showLut: false, showBrackets: false, showBackground: false, export3d: true, tabMode: true, pollTimeMode: "from"
};
const local = structuredClone(state);
const context = vm.createContext({
  state, startsMobile: false, currentReportRole: "Admin", reportApiUrl: "", structuredClone,
  barStyleOptions: [["neon", "Neon"], ["matt", "Matt"]], labelModeOptions: { rotation: [], percent: [] },
  document: { querySelector: node, querySelectorAll: () => [helper], createElement: element, body: element() },
  els: new Proxy({}, { get: (_, id) => node(id) }), Option: class {}, yAxisMode: "static",
  localStorage: { getItem() { return null; }, setItem() {} },
  setCycleButton() {}, setChartZoomOpen() {}, applyViewMode() {}, updateSelectionTabMode() {},
  render() { renders++; },
  setPollTimeMode(mode) { state.pollTimeMode = mode; }, updatePollOptions() {},
  setTimeout(cb) { scheduled = cb; return 1; }, clearTimeout() { scheduled = null; },
  reportRequest(path, { body }) {
    assert.equal(path, "/settings/developer");
    return new Promise(resolve => writes.push({ body: JSON.parse(body), resolve }));
  }
});
const run = code => vm.runInContext(code, context);
run(source.slice(source.indexOf("const developerFeatures ="), source.indexOf("loadAppRelease();", source.indexOf("const helperFeatureEnabled"))));
run(source.slice(source.indexOf("function applyHelperFeatureAccess"), source.indexOf("async function loadAppRelease")));
run(source.slice(source.indexOf("async function fetchDeveloperSettings"), source.indexOf("function showEddaThanks")));
const refresh = context.refreshDeveloperSettings;
const remote = run("defaultDeveloperSettings()");
const response = settings => ({ ok: true, json: async () => ({ settings: structuredClone(settings) }) });
const rows = () => node("#report-developer-list").children;
const row = label => rows().find(item => item.children[0].textContent === label);
context.fetch = async () => { throw new Error("offline"); };
await refresh(true);
assert.equal(rows().length, 0);
assert.equal(node("helper-toggle").disabled, true);
assert.match(node("#report-developer-message").textContent, /nicht geladen/);

context.fetch = async () => response(remote);
remote.mobile.helperMacAccess.value = remote.desktop.helperMacAccess.value = true;
remote.mobile.lut.value = false;
remote.desktop.preview.value = remote.desktop.a4Output.value = remote.desktop.fullscreenDefault.value = false;
await refresh();
assert.equal(renders, 0);
assert.equal(node("helper-toggle").disabled, false);
assert.equal(node("helper-toggle").checked, true);
assert.deepEqual(state, local);
assert.deepEqual(rows()[0].children.map(el => el.textContent), ["Funktion", "Bis 900 px", "Über 900 px"]);
for (const label of ["Vollbild", "Vollbild standard", "A4-Ausgabe"]) assert.equal(row(label), undefined);
for (const label of ["Vorschau", "A4-Diagrammformat"]) {
  assert.equal(row(label).children[2].children[1].textContent, "Sichtbar");
}
remote.desktop.preview.visible = false;
remote.desktop.deviceForce.visible = false;
remote.desktop.dataUpdate = { visible: false, value: false };
await refresh();
assert.equal(node("#fullscreen-output-toggle").hidden, true);
for (const id of ["#fullscreen-report-tools .view-switch", "#chart-settings .view-switch", "#update-data", "#report-update-data"]) {
  assert.equal(node(id).hidden, true, id);
}
for (const id of ["updateData", "reportUpdateData"]) assert.equal(node(id).disabled, true, id);
assert.deepEqual(state, local);
context.fetch = async () => response({ desktop: { a4DiagramFormat: { visible: false, value: true } } });
await refresh();
assert.equal(node("#preview-a4-format").hidden, true);
assert.equal(node("#fullscreen-output-toggle").hidden, true);
assert.equal(renders, 2);
for (const bad of [{ ok: false }, response({}), response({ desktop: { lut: { value: "invalid" } } })]) {
  context.fetch = async () => bad;
  await refresh();
  assert.equal(run("developerReadFailed"), true);
  assert.equal(run("developerSettings.desktop.preview.visible"), false);
  assert.equal(renders, 2);
}
let delayed;
context.fetch = () => new Promise(resolve => { delayed = resolve; });
const stale = refresh();
context.fetch = async () => response(remote);
await refresh();
delayed(response(run("defaultDeveloperSettings()")));
await stale;
assert.equal(run("developerSettings.desktop.preview.visible"), false);
assert.deepEqual(state, local);

// Two quick edits must not be reverted by a slow first save or a foreground refresh.
function toggle(label, checked) {
  const control = row(label).children[2].children[0].children[0];
  control.checked = checked;
  control.change();
  scheduled();
  return run("developerSaveQueue");
}
const first = toggle("Vorschau", true);
await Promise.resolve();
const second = toggle("A4-Diagrammformat", false);
await refresh();
assert.equal(writes.length, 1);
writes[0].resolve(writes[0].body);
await first;
assert.equal(writes.length, 2);
const saved = writes[1].body.settings.desktop;
assert.equal(saved.preview.visible, true);
assert.equal(saved.a4DiagramFormat.visible, false);
writes[1].resolve(writes[1].body);
await second;
assert.equal(run("developerSaveTimer"), null);
assert.deepEqual(state, local);
context.renderDeveloperSettings(true);
assert.equal(row("Vorschau").children[2].children.length, 1);
assert.equal(row("A4-Diagrammformat").children[2].children[0].textContent, "Verborgen");
console.log("Mastereinstellungen, Ausfälle, konkurrierende Aktualisierungen und Speichern geprüft.");
