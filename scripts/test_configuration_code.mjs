import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const data = JSON.parse(readFileSync(new URL("../data/polls.json", import.meta.url), "utf8"));
const node = {
  classList: { toggle() {} }, closest() { return node; }, querySelectorAll() { return []; },
  querySelector() { return node; }, selectedOptions: [], setAttribute() {}, replaceChildren() {},
  style: { setProperty() {} }, addEventListener() {}, append() {}
};
const fileFormat = { value: "pdf" };
const state = {
  data,
  regions: new Set([data.regions[0]]),
  parties: new Set(),
  otherParties: new Set(),
  selectedPollRanks: new Set([0]),
  pollTimeMode: "current",
  pollSourceMode: "institute", pollSourceValue: "", pollRankOverrides: [0, 1, 2],
  pollDateLabels: [null, null, null],
  a4Orientation: "auto",
  regionLabelMode: "auto",
  partyLabelMode: "auto",
  percentLabelMode: "without",
  sinceElectionMode: "color",
  barColorMode: "party",
  barNeon: true,
  barStyle: "neon",
  a4DiagramFormat: "auto",
  changeMode: "election",
  groupBy: "party",
  a4Mode: true,
  fullRegionNames: false,
  electionDates: true,
  showSinceElection: true,
  showBrackets: true,
  showLabels: true,
  barColors: true,
  showPercentValues: true,
  showLut: true,
  showBackground: true,
  export3d: false,
  averageMode: false,
  mobileView: false,
  hideEmptyClusters: false,
  stackUnselected: false,
  uiBrightness: 0,
  uiSaturation: 0,
  chartTheme: "navy",
  outputBarWidth: "standard"
};
const context = vm.createContext({
  state, startsMobile: false, yAxisMode: "dynamic", els: new Proxy({}, { get: () => node }),
  labelModeOptions: { rotation: [], percent: [], change: [], since: [] }, barStyleOptions: [["neon", "Neon"], ["matt", "Matt"], ["hell", "Hell"]],
  outputBarWidthOptions: [["standard", "Standard"], ["adapted", "Angepasst"]], TextEncoder, TextDecoder, btoa, atob,
  chartThemeOptions: [["navy", "Navy"], ["purple", "Purple"], ["bright", "Bright"], ["sunshine", "Sunshine"]],
  document: { body: { classList: { contains: () => false } }, querySelector: selector => selector === "#export-format" ? fileFormat : node, querySelectorAll: () => [], createElement: () => node },
  Option: class { constructor(text, value) { Object.assign(this, { text, value }); } },
  URL, URLSearchParams, window: { location: new URL("https://example.test/") },
  setBarStyle(value) { state.barStyle = value; state.barNeon = value === "neon"; },
  setCycleButton() {}, syncEmptyClusterControls() {}, syncUiColorControls() {}, updateA4Controls() {}, render() {},
  updateComparisonButtons() {}, updateElectionVisibility() {}
});
vm.runInContext(source.slice(source.indexOf("const PARTY_META"), source.indexOf("const startsMobile")), context);
vm.runInContext(source.slice(source.indexOf("function todayInBerlin"), source.indexOf("async function startAppIntro")), context);
vm.runInContext(source.slice(source.indexOf("function formatDate"), source.indexOf("function newestProjectsFirst")), context);
vm.runInContext(source.slice(source.indexOf("function setPollTimeMode"), source.indexOf("function selectedOtherPartyValues")), context);
vm.runInContext(source.slice(source.indexOf("function unselectedPartyValue"), source.indexOf("function stackedSegmentPath")), context);
vm.runInContext(source.slice(source.indexOf("function changeValueFor"), source.indexOf("function changeLegend")), context);
state.data = context.normalizeData(data);
vm.runInContext(source.slice(source.indexOf("const CODE_ALPHABET"), source.indexOf("function makeChoice")), context);
vm.runInContext(source.slice(source.indexOf("async function openProjectConfiguration"), source.indexOf("function cloneChartForFileOutput")), context);
vm.runInContext(source.slice(source.indexOf("function calculateBarLayout"), source.indexOf("function render(")), context);
vm.runInContext(source.slice(source.indexOf("function a4BarWidthForSlot"), source.indexOf("function buildA4Page")), context);
vm.runInContext(source.slice(source.indexOf("const UI_SETTING_KEYS"), source.indexOf("const notificationRegions")), context);
context.renderSettingsSlots = () => {};
vm.runInContext(source.slice(source.indexOf("function newestProjectsFirst"), source.indexOf("async function loadProjects")), context);

const projectOrder = context.newestProjectsFirst([
  { title: "Alt", slot: 1, updated_at: "2026-09-12T12:00:00Z" },
  { title: "Neu", slot: 2, updated_at: "2026-10-08T20:00:00Z" },
  { title: "Mitte", slot: 3, updated_at: "2026-10-01T12:00:00Z" }
]);
assert.deepEqual(Array.from(projectOrder, project => project.title), ["Neu", "Mitte", "Alt"], "Projekte stehen nach letzter Änderung, nicht nach Slot");

function roundTrip({ regions, parties, otherParties, style, dates, brightness = 0, saturation = 0, theme = "navy", width = "standard" }) {
  state.regions = new Set(regions);
  state.parties = new Set(parties);
  state.otherParties = new Set(otherParties);
  state.barStyle = style;
  state.barNeon = style === "neon";
  state.uiBrightness = brightness;
  state.uiSaturation = saturation;
  state.chartTheme = theme;
  state.outputBarWidth = width;
  state.pollTimeMode = dates ? "free" : "current";
  state.pollDateLabels = dates || [null, null, null];
  const code = context.configurationCode();
  assert.match(code, /^[0-9A-Za-z]{13,32}$/);
  state.regions.clear(); state.parties.clear(); state.otherParties.clear();
  context.applyConfigurationCode(code);
  assert.deepEqual([...state.regions], regions);
  assert.deepEqual([...state.parties], parties);
  assert.deepEqual([...state.otherParties], otherParties);
  assert.equal(state.barStyle, style);
  assert.equal(state.uiBrightness, brightness);
  assert.equal(state.uiSaturation, saturation);
  assert.equal(state.chartTheme, theme);
  assert.equal(state.outputBarWidth, width);
  assert.deepEqual([...state.pollDateLabels], dates || [null, null, null]);
  return code.length;
}

const allParties = ["CDU/CSU", "SPD", "GRÜNE", "FDP", "LINKE", "AfD", "BSW", "FW", "Sonstige"];
const lengths = [
  roundTrip({ regions: [data.regions[0]], parties: allParties, otherParties: [], style: "neon" }),
  roundTrip({ regions: [data.regions[1]], parties: [], otherParties: [], style: "matt" }),
  roundTrip({ regions: [data.regions[0]], parties: allParties, otherParties: [], style: "neon", brightness: 50, saturation: -50 }),
  roundTrip({ regions: [data.regions[0]], parties: allParties, otherParties: [], style: "neon", theme: "bright", width: "adapted" }),
  roundTrip({ regions: data.regions, parties: ["Sonstige"], otherParties: ["Piraten", "NPD", "Die PARTEI", "Volt"], style: "hell", dates: ["2026-10-06", null, "2026-09-30"], brightness: -35, saturation: 45, theme: "sunshine", width: "adapted" })
];
const existingCode = "2Lx3Nt6efwf47CiSz";
context.applyConfigurationCode(existingCode);
assert.equal(context.configurationCode(), existingCode, "Ein bisheriger Code muss unverändert lesbar bleiben");
state.a4Mode = false;
context.applyConfigurationCode(context.configurationCode());
assert.equal(state.a4Mode, true, "Auch alte Schlauch-Einstellungen werden als A4 geöffnet");
assert.equal(context.sanitizeSettingsSnapshot({ output: { a4Mode: false } }).output.a4Mode, true, "Gespeicherte Einstellungen können Schlauch nicht wieder aktivieren");
state.outputBarWidth = "standard";
const standardWidth = context.a4BarWidthForSlot(120);
state.outputBarWidth = "adapted";
assert.ok(context.a4BarWidthForSlot(120) > standardWidth, "Freier Platz verbreitert A4-Balken");
assert.ok(Math.abs(context.a4BarWidthForSlot(30) - 20.4) < 1e-9, "Dichte Cluster behalten die Standardbreite");
const group = [{ bars: [{ party: "SPD", item: { region: "Bundestag" } }] }];
const tubeStandard = context.calculateBarLayout(group, 500, 1, false, 10, false).barWidth;
const tubeAdapted = context.calculateBarLayout(group, 500, 1, false, 10, true).barWidth;
assert.ok(tubeAdapted > tubeStandard, "Auch die Schlauchausgabe nutzt freien Platz");
const unchangedRegion = [...state.regions];
const settingsOnlyCode = context.settingsCode();
assert.match(settingsOnlyCode, /^S1\.[A-Za-z0-9_-]+$/);
const decodedSettings = context.decodeSettingsCode(settingsOnlyCode);
assert.equal(decodedSettings.output.outputBarWidth, "adapted");
assert.deepEqual([...state.regions], unchangedRegion, "Der Einstellungscode enthält keine neue Umfrageauswahl");
state.outputBarWidth = "standard";
context.applySettingsSnapshot(decodedSettings, { ui: false, output: true });
assert.equal(state.outputBarWidth, "adapted", "Nur die Ausgabeeinstellungen werden angewandt");
assert.deepEqual([...state.regions], unchangedRegion, "Das Anwenden verändert keine Umfrageauswahl");
state.chartTheme = "sunshine";
state.uiBrightness = -35;
state.uiSaturation = 45;
state.outputBarWidth = "adapted";
const projectCode = context.configurationCode();
const unchangedParties = [...state.parties];
const unchangedPolls = [...state.selectedPollRanks];
state.chartTheme = "navy";
state.uiBrightness = 0;
state.uiSaturation = 0;
state.outputBarWidth = "standard";
const projectSettings = context.decodeSettingsCode(projectCode);
assert.equal(projectSettings.ui.chartTheme, "sunshine", "Ein Projektcode liefert die UI-Einstellungen");
assert.equal(projectSettings.ui.uiBrightness, -35);
assert.equal(projectSettings.ui.uiSaturation, 45);
assert.equal(projectSettings.output.outputBarWidth, "adapted", "Ein Projektcode liefert auch Ausgabeeinstellungen");
assert.equal(projectSettings.output.exportFormat, undefined, "Nicht codierte Ausgabeoptionen werden nicht erfunden");
context.applySettingsSnapshot(projectSettings, { ui: true, output: false });
assert.equal(state.chartTheme, "sunshine");
assert.equal(state.outputBarWidth, "standard", "Ausgabe bleibt ohne Haken unverändert");
assert.deepEqual([...state.regions], unchangedRegion, "Projektcode-Einstellungen ändern keine Parlamente");
assert.deepEqual([...state.parties], unchangedParties, "Projektcode-Einstellungen ändern keine Parteien");
assert.deepEqual([...state.selectedPollRanks], unchangedPolls, "Projektcode-Einstellungen ändern keine Umfragen");
assert.equal(context.personalSettingsDiffer({ ui: { chartTheme: "sunshine" }, output: {} }), false, "Gleiche persönliche UI löst keine Rückfrage aus");
assert.equal(context.personalSettingsDiffer({ ui: { chartTheme: "navy" }, output: {} }), true, "Abweichende persönliche UI löst eine Rückfrage aus");
assert.equal(context.personalSettingsDiffer({ ui: {}, output: { outputBarWidth: "adapted" } }), true, "Abweichende Ausgabe löst eine Rückfrage aus");
assert.ok(context.decodeSettingsCode(existingCode).ui, "Auch bisherige Projektcodes werden akzeptiert");
assert.throws(() => context.decodeSettingsCode("S1.invalid"));
console.log(`Konfigurationscodes: ${lengths.length} Rundläufe erfolgreich (${lengths.join(", ")} Zeichen).`);

// Exercise the actual startup path (including the poll controls) for both link types.
const startup = source.slice(source.indexOf("    const sharedConfiguration ="), source.indexOf('    document.querySelector("#code-input").addEventListener'));
assert.ok(startup.length);
const loadShare = url => {
  context.window.location = new URL(url);
  const error = vm.runInContext("(() => { " + startup + ";return sharedConfigurationError; })()", context);
  assert.equal(error, "");
};
const shape = () => JSON.stringify(context.selectedPollSeries().rawSeries.map(({ region, rank, poll }) =>
  [region, rank, poll.date, poll.institute, poll.client, poll.values]));
const initialData = state.data;
assert.equal(initialData.regions.length, 17);
for (const region of initialData.regions) {
  const polls = initialData.polls[region];
  assert.ok(polls.length, region);
  assert.equal(polls.length, data.polls[region].length, "Importer und UI stimmen überein in " + region);
  assert.ok(polls.every((p, i) => (!i || p.date <= polls[i - 1].date) && !/Wahlergebnis/i.test(p.institute)));
}
context.fetch = async () => ({ ok: true, json: async () => data });
const refreshed = await context.fetchLatestData();
assert.equal(refreshed.updatedAt, data.updatedAt);
assert.ok(refreshed.retrievedAt);
const bad = JSON.parse(JSON.stringify(data));
const first = bad.polls.Bundestag[0];
bad.polls.Bundestag = [
  bad.polls.Bundestag[1], first, first, ["2024-02-31", ...first.slice(1)],
  [first[0], "Wahlergebnis", "", first[3]], [first[0], "Fehler", "", first[3].map(() => 4045.13)]
];
bad.elections.Bundestag = [null, first[3], []];
const clean = context.normalizeData(bad);
assert.equal(clean.polls.Bundestag.length, 2);
assert.equal(clean.polls.Bundestag[0].date, first[0]);
assert.equal(clean.elections.Bundestag, undefined);

Object.assign(state, {
  regions: new Set(["Bundestag"]), parties: new Set(allParties), selectedPollRanks: new Set([0, 1, 2]),
  pollTimeMode: "free", pollDateLabels: ["2026-10-08", "2026-10-07", "2026-10-06"],
  pollRankOverrides: [0, 1, 2], averageMode: true, groupBy: "party", pollSourceValue: "", stackUnselected: false, mobileView: false
});
const averaged = context.selectedPollSeries();
assert.equal(averaged.rawSeries.length, 2, "Erhebung nicht doppelt zählen");
assert.equal(averaged.series[0].poll.values["CDU/CSU"], 20);
assert.equal(averaged.series[0].poll.sourcePolls.length, 2);
state.averageMode = false;
assert.equal(context.selectedPollSeries().rawSeries.length, 3, "Einzelvergleich behält alle Stichtage");
assert.match(context.pollSelectionLabel(1, 1), /Stichtag/);
state.changeMode = "development";
state.pollSourceValue = "forsa";
const forsa = context.selectedPollSeries().rawSeries[0];
assert.equal(forsa.poll.institute, "Forsa");
assert.equal(context.changeValueFor(forsa, "CDU/CSU").value, 0, "Forsa mit Forsa vergleichen");
assert.equal(context.changeValueFor(forsa, "CDU/CSU").available, true);
for (const mode of ["free", "from"]) {
  state.pollTimeMode = mode;
  state.pollDateLabels = Array(3).fill("1996-01-01");
  assert.equal(context.selectedPollEntries("Bundestag").length, 0, "Kein Ausweichen auf jüngere Erhebungen");
}
state.pollTimeMode = "free";
state.pollDateLabels = ["2026-10-07", "2026-09-30", "2026-09-22"];
fileFormat.value = "png";
const before = shape();
const forsaCode = context.configurationCode();
const urls = [context.configurationShareUrl(), context.previewOnlyShareUrl()];
assert.ok(forsaCode.includes("."));
for (const url of urls) {
  state.pollSourceValue = "insa";
  assert.notEqual(context.configurationCode(), forsaCode);
  state.selectedPollRanks = new Set([0]);
  state.pollDateLabels = [null, null, null];
  state.pollTimeMode = "current";
  fileFormat.value = "jpeg";
  loadShare(url);
  assert.equal(state.pollSourceValue, "forsa");
  assert.equal(fileFormat.value, "png");
  assert.equal(shape(), before);
  assert.equal(context.configurationCode(), forsaCode);
}
state.pollSourceMode = "client";
state.pollSourceValue = "schwäbische zeitung";
state.regions = new Set(data.regions);
state.pollTimeMode = "current";
state.pollDateLabels = [null, null, null];
state.chartTheme = "bright";
state.groupBy = "region";
fileFormat.value = "jpeg";
const clientCode = context.configurationCode();
const clientShape = shape();
assert.ok(context.selectedPollSeries().rawSeries.length);
context.applyConfigurationCode(forsaCode);
const beforeCancel = context.configurationCode();
const beforeSnapshot = vm.runInContext("projectSettingsSnapshot", context);
const clientSettings = context.decodeSettingsCode(clientCode);
assert.equal(clientSettings.output.exportFormat, "jpeg");
assert.equal(context.configurationCode(), beforeCancel, "Einstellungen auslesen ohne Datenänderung");
context.openProjectActionDialog = async options => {
  assert.notEqual(options.showCancel, false);
  assert.equal(context.configurationCode(), beforeCancel, "Kein Wechsel bei offener Abfrage");
  return "";
};
assert.equal(await context.openProjectConfiguration(clientCode), false);
assert.equal(context.configurationCode(), beforeCancel);
assert.equal(vm.runInContext("projectSettingsSnapshot", context), beforeSnapshot);
assert.equal(shape(), before);
const oldTheme = state.chartTheme;
context.openProjectActionDialog = async () => "data";
assert.equal(await context.openProjectConfiguration(clientCode), true);
assert.equal(state.chartTheme, oldTheme);
assert.equal(fileFormat.value, "png");
assert.equal(shape(), clientShape);
context.openProjectActionDialog = async () => "all";
await context.openProjectConfiguration(clientCode);
assert.equal(state.chartTheme, "bright");
assert.equal(state.pollSourceValue, "schwäbische zeitung");
assert.equal(fileFormat.value, "jpeg");
assert.equal(context.configurationCode(), clientCode);
const legacySelection = context.savedPollSelection();
await context.openProjectConfiguration(clientCode.split(".")[0], legacySelection, clientSettings);
assert.equal(shape(), clientShape, "Altprojekte mit separat gespeicherter Quelle");
context.applyConfigurationCode(existingCode);
assert.equal(state.pollSourceValue, "");
assert.equal(state.pollSourceMode, "institute");
state.pollSourceValue = "unbekanntes institut";
const missing = context.configurationCode();
context.applyConfigurationCode(missing);
assert.equal(state.pollSourceValue, "unbekanntes institut");
assert.equal(context.selectedPollSeries().rawSeries.length, 0);
for (const code of [existingCode + ".a", existingCode + ".e30", existingCode + "zzzzzzzz", existingCode + "." + "a".repeat(513)]) {
  assert.throws(() => context.applyConfigurationCode(code));
  assert.equal(context.configurationCode(), missing);
}
state.pollSourceValue = "";
state.pollTimeMode = "free";
state.pollRankOverrides = [0, 20, 2];
state.pollDateLabels = [null, null, null];
const ranked = context.configurationCode();
state.pollRankOverrides = [0, 1, 2];
context.applyConfigurationCode(ranked);
assert.equal(state.pollRankOverrides[1], 20);
console.log("Quellen, Stichtage, Datenimport, Projektabbruch und beide Links erfolgreich geprüft.");

// Saving and reopening a complete project must give the same result as a link.
vm.runInContext(source.slice(source.indexOf("async function saveCurrentProject"), source.indexOf("function openProjectActionDialog")), context);
vm.runInContext(source.slice(source.indexOf("async function askProjectName"), source.indexOf("async function openProjectConfiguration")), context);
context.currentReportRole = "Tester";
context.currentReportIdentity = {};
let stored;
context.reportRequest = async (path, params) => {
  assert.equal(path, "/projects");
  if (params) stored = JSON.parse(params.body);
  return { projects: [] };
};
context.applyConfigurationCode(forsaCode);
state.averageMode = true;
const averageBefore = shape();
const outputCode = await context.saveCurrentProject("Historische Umfragen", 2, []);
assert.equal(stored.configuration, outputCode);
assert.equal(stored.slot, 2);
assert.equal(stored.pollSelection.sourceValue, "forsa");
assert.equal(stored.settings.output.exportFormat, "png");
context.applyConfigurationCode(clientCode);
assert.equal(await context.openProjectConfiguration(stored.configuration, stored.pollSelection, stored.settings), true);
assert.equal(context.configurationCode(), outputCode);
assert.equal(shape(), averageBefore);
context.applyConfigurationCode(existingCode);
assert.equal(fileFormat.value, "pdf", "Vollständiges Projekt ohne Format verwendet PDF");
const storedBeforeCancel = stored;
context.openProjectActionDialog = async () => "";
assert.equal(await context.saveCurrentProject("Neu", 2, [{ slot: 2, id: "bestand" }]), null);
assert.equal(stored, storedBeforeCancel);
context.openProjectActionDialog = async () => { context.currentReportIdentity = {}; return "overwrite"; };
assert.equal(await context.saveCurrentProject("Konto gewechselt", 2, [{ slot: 2, id: "bestand" }]), null);
assert.equal(stored, storedBeforeCancel);

const slotButtons = [];
const slots = {
  replaceChildren() { slotButtons.length = 0; },
  append(button) { slotButtons.push(button); },
  querySelectorAll(selector) { assert.equal(selector, "button"); return slotButtons; },
  querySelector(selector) {
    assert.equal(selector, '[aria-pressed="true"]');
    const active = slotButtons.filter(button => button["aria-pressed"] === "true");
    assert.equal(active.length, 1);
    return active[0];
  }
};
const input = { focus() {} };
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const query = context.document.querySelector;
const create = context.document.createElement;
context.document.createElement = tag => {
  assert.equal(tag, "button");
  return {
    setAttribute(name, value) { this[name] = value; },
    addEventListener(event, callback) { assert.equal(event, "click"); this.click = callback; }
  };
};
assert.match(html, /<div id="project-save-slot"[^>]+role="group"[^>]+aria-labelledby="project-save-slot-label"/);
assert.equal(html.match(/<button data-cancel type="button">Abbrechen<\/button><button value="save" type="submit">/g).length, 2);
context.requestAnimationFrame = callback => callback();
const dialog = {
  returnValue: "save", showModal() { assert.equal(this.returnValue, ""); },
  addEventListener(event, callback) {
    assert.equal(event, "close");
    input.value = "Neues Projekt";
    if (this.pickSlot) slotButtons[this.pickSlot - 1].click();
    if (this.action) this.returnValue = this.action;
    callback();
  }
};
context.document.querySelector = selector => ({
  "#project-name-dialog": dialog, "#project-name-input": input, "#project-save-slot": slots,
  "#settings-name-dialog": dialog, "#settings-name-input": input, "#settings-save-slot": slots
})[selector] || query(selector);
context.reportRequest = async () => ({ projects: [{ slot: 1, title: "Berlin" }, { slot: 4, title: "Bremen" }] });
dialog.action = "save";
const namedProject = await context.askProjectName();
assert.equal(namedProject.name, "Neues Projekt");
assert.equal(namedProject.slot, 2, "Erster freier Platz vorausgewählt");
assert.deepEqual(slotButtons.map(button => button.textContent), ["Berlin", "Freier Platz 2", "Freier Platz 3", "Bremen", "Freier Platz 5"]);
assert(slotButtons.every(button => button.type === "button"));
dialog.pickSlot = 4;
assert.equal((await context.askProjectName()).slot, 4, "Auf einen belegten Platz wechseln");
dialog.action = null;
assert.equal(await context.askProjectName(), null, "Escape nach vorherigem Speichern");
dialog.pickSlot = 2;
dialog.action = "save";
assert.equal((await context.askSettingsName()).slot, 2, "Einstellungsplätze bleiben wählbar");
dialog.action = null;
assert.equal(await context.askSettingsName(), null);
// Both ways to save a project must clear the previous success after Escape.
const saveMessage = {}, exportMessage = {};
let saves = 0, reloads = 0;
const handleSave = vm.runInNewContext(
  source.slice(source.indexOf("const handleProjectSave ="), source.indexOf('document.querySelector("#project-save").addEventListener')) + "\nhandleProjectSave",
  {
    currentReportIdentity: context.currentReportIdentity, savedProjectConfiguration: "",
    document: { querySelector: () => saveMessage }, els: { exportMessage },
    askProjectName: context.askProjectName, saveCurrentProject: async () => { saves++; return outputCode; },
    loadProjects: async () => { reloads++; }
  }
);
for (const [id, message] of [["project-save", saveMessage], ["save-project", exportMessage]]) {
  const currentTarget = { id };
  dialog.action = "save";
  await handleSave({ currentTarget });
  assert.equal(message.textContent, "Projekt zentral gespeichert.");
  dialog.action = null;
  await handleSave({ currentTarget });
  assert.equal(message.textContent, "Speichern abgebrochen.");
  assert.equal(currentTarget.disabled, false);
}
assert.equal(saves, 2);
assert.equal(reloads, 1);
context.document.querySelector = query;
context.document.createElement = create;

vm.runInContext(source.slice(source.indexOf("const developerFeatures ="), source.indexOf("const helperFeatureEnabled")), context);
vm.runInContext(source.slice(source.indexOf("async function fetchDeveloperSettings"), source.indexOf("function renderDeveloperSettings")), context);
Object.assign(context, { reportApiUrl: "", currentReportRole: null, updateSelectionTabMode() {}, applyViewMode() {}, setChartZoomOpen() {} });
context.applyConfigurationCode(forsaCode);
const previousSettings = context.configurationCode();
const remote = vm.runInContext("defaultDeveloperSettings()", context);
remote.mobile.helperMacAccess.value = true;
context.fetch = async () => ({ ok: true, json: async () => ({ settings: structuredClone(remote) }) });
await context.refreshDeveloperSettings();
assert.equal(context.configurationCode(), previousSettings, "Änderungen an Mobil lassen die laufende Desktop-Auswahl bestehen");
remote.desktop.helperMacAccess.value = true;
await context.refreshDeveloperSettings();
assert.equal(context.configurationCode(), previousSettings, "Unabhängige Freigaben ändern weder UI noch Stichtage");
assert.equal(context.platformDeveloperSettings().helperMacAccess.value, true);
context.fetch = async () => { throw new Error("offline"); };
await context.refreshDeveloperSettings();
assert.equal(context.platformDeveloperSettings().helperMacAccess.value, true);
assert.equal(context.configurationCode(), previousSettings);
console.log("Speichern, Wiederöffnen, Abbruch nach Speichern und Abgleich mit den globalen Vorgaben geprüft.");

let sources = 0;
for (const mode of ["client", "institute"]) {
  state.pollSourceMode = mode;
  for (const { value } of context.pollSourceValues()) {
    state.pollSourceValue = value;
    const project = context.decodeProjectCode(context.configurationCode());
    assert.equal(project.selection.sourceMode, mode);
    assert.equal(project.selection.sourceValue, value);
    assert.deepEqual([...project.selection.dateLabels], [...state.pollDateLabels]);
    sources++;
  }
}
assert.ok(sources > 0);
console.log(sources + " Quellen mit historischen Stichtagen geprüft.");
