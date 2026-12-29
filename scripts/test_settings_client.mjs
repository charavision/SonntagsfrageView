import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const fields = new Map();
function field(id) {
  if (!fields.has(id)) fields.set(id, { replaceChildren() {}, textContent: "" });
  return fields.get(id);
}
const radios = [0, 1, 2].map(value => ({ value: String(value) }));
const writes = [];
const delayed = [];
const ctx = vm.createContext({
  currentReportIdentity: {}, currentReportRole: "Admin",
  document: {
    querySelector: field,
    querySelectorAll: selector => selector === ".settings-personal-check" ? radios : []
  },
  reportRequest(path, { method, body }) {
    assert.equal(path, "/settings/preferences");
    assert.equal(method, "PUT");
    writes.push(JSON.parse(body));
    return new Promise((resolve, reject) => delayed.push({ resolve, reject }));
  }
});
const evaluate = code => vm.runInContext(code, ctx);
function load(first, last) {
  const start = source.indexOf(first), end = source.indexOf(last, start);
  assert(start >= 0 && end > start);
  evaluate(source.slice(start, end));
}
load("function readPersonalPreferences(", "function renderSettingsSlots()");
load("let initialSettingsSnapshot =", "function captureSettingsSnapshot()");
load("async function saveSettingsSlot()", "const notificationRegions");
ctx.renderSettingsSlots = ctx.syncPersonalSettingsControls;
const save = ctx.savePersonalSettingsPreferences;
const checked = () => radios.findIndex(radio => radio.checked);
const always = field("#settings-always-use");
const tick = () => new Promise(resolve => setImmediate(resolve));

// Hold the first response until after the second change.
const first = save({ personalSlot: 2 });
await tick();
const second = save({ alwaysUse: true });
assert.equal(checked(), 2);
assert.equal(always.checked, true);
assert.equal(writes.length, 1);
delayed.shift().resolve(writes[0]);
assert(await first);
await tick();
assert.deepEqual(writes[1], { personalSlot: 2, alwaysUse: true, keepCurrentSettings: false });
assert.equal(always.checked, true);
delayed.shift().resolve(writes[1]);
assert(await second);
assert.equal(field("#settings-save-open").disabled, false);

// If a later write fails, retain the last successfully saved combination.
const third = save({ personalSlot: 1 });
const fourth = save({ alwaysUse: false });
await tick();
delayed.shift().resolve(writes[2]);
assert(await third);
await tick();
delayed.shift().reject(new Error("offline"));
assert.equal(await fourth, false);
assert.equal(checked(), 1);
assert(always.checked);
assert.match(field("#settings-message").textContent, /offline/);

// Signing out discards delayed completions, including queued writes.
const late = save({ personalSlot: 2 });
const queued = save({ alwaysUse: false });
await tick();
ctx.currentReportIdentity = null;
ctx.currentReportRole = "";
await ctx.refreshSettingsSlots();
ctx.currentReportIdentity = {};
ctx.currentReportRole = "Helper";
delayed.shift().resolve(writes[4]);
await Promise.all([late, queued]);
assert.equal(checked(), 0);
assert(!always.checked);
assert.equal(writes.length, 5);
assert.equal(field("#settings-message").textContent, "");

let applied = 0, prompts = 0;
const own = { ui: { chartTheme: "purple" } };
ctx.selectedPersonalSettings = () => own;
ctx.personalSettingsDiffer = () => true;
ctx.applySettingsSnapshot = value => { assert.equal(value, own); applied++; };
ctx.askPersonalSettingsOnLogin = async () => { prompts++; return { own: false, remember: true }; };
ctx.reportRequest = async (path, { body }) => { assert.equal(path, "/settings/preferences"); return JSON.parse(body); };
await ctx.applyLoginSettings(false);
assert.equal(field("#settings-ask-again").hidden, false);
await ctx.applyLoginSettings(false);
assert.equal(prompts, 1);
assert.equal(applied, 0);
await ctx.applyLoginSettings(true);
assert.equal(applied, 1, "Beim Start ohne laufendes Projekt gilt weiter Mein Start");
await save({ keepCurrentSettings: false });
ctx.askPersonalSettingsOnLogin = async () => { prompts++; return { own: true, remember: true }; };
await ctx.applyLoginSettings(false);
await ctx.applyLoginSettings(false);
assert.equal(prompts, 2);
assert.equal(applied, 3);
assert(always.checked && field("#settings-ask-again").hidden);

// The worker receives a global confirmation only after the special prompt.
ctx.currentReportRole = "Admin";
evaluate('standardSettingsSlot = 1; settingsSlots = [{slot:1,title:"Global"},{slot:2,title:"Privat"}]');
ctx.captureSettingsSnapshot = () => ({ ...own, output: {} });
field("#settings-save-ui").checked = true;
let slot = 1;
ctx.askSettingsName = async () => ({ title: "Lokal", slot });
ctx.confirmGlobalSettingsOverwrite = async () => false;
const submissions = [];
ctx.reportRequest = async (path, { body }) => { submissions.push({ path, payload: JSON.parse(body) }); };
ctx.updateSettingsSlot = fn => fn();
field("#settings-message").textContent = "Privat gespeichert.";
await ctx.saveSettingsSlot();
assert.equal(submissions.length, 0);
assert.equal(field("#settings-message").textContent, "Speichern abgebrochen.");
ctx.confirmGlobalSettingsOverwrite = async () => true;
await ctx.saveSettingsSlot();
assert.equal(submissions[0].payload.confirmGlobalOverwrite, true);
slot = 2;
ctx.openProjectActionDialog = async () => "overwrite";
await ctx.saveSettingsSlot();
assert.equal(submissions[1].payload.confirmGlobalOverwrite, undefined);
console.log("Startplatz, schnelle Änderungen, Kontowechsel, beide Login-Entscheidungen und globaler Schutz geprüft.");
