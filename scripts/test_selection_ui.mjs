import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const dates = ["2025-03-03", "2025-03-02", "2025-03-01"];
const polls = dates.map(date => ({ date, institute: "INSA", client: "" }));
const state = {
  data: { regions: ["Bundestag", "Bremen", "Berlin"], polls: { Bundestag: polls, Bremen: [], Berlin: polls.slice(1) } },
  regions: new Set(["Bundestag"]), otherParties: new Set(), selectedPollRanks: new Set([0, 1, 2]),
  pollTimeMode: "free", pollDateLabels: [...dates], pollRankOverrides: [0, 1, 2],
  averageMode: true, pollSourceMode: "institute", pollSourceValue: "insa"
};

// Exercise the real change/click handlers without loading the page or contacting the API.
function element() {
  const children = [], events = {}, selectors = new Map();
  return {
    children, dataset: {}, style: { setProperty() {} }, classList: { add() {} },
    append(child) { children.push(child); }, replaceChildren() { children.length = 0; },
    querySelectorAll() { return children; }, closest() { return this; }, setAttribute() {},
    querySelector(selector) {
      if (!selectors.has(selector)) selectors.set(selector, element());
      return selectors.get(selector);
    },
    addEventListener(type, handler) { events[type] = handler; },
    click() { events.click({ currentTarget: this }); },
    check(value) { this.checked = value; events.change({ currentTarget: this }); }
  };
}
const document = Object.assign(element(), { body: element(), createElement: element });
const els = { regions: element(), parties: element(), polls: element() };
const context = vm.createContext({
  state, document, els, window: element(),
  makeChoice(parent, group, value, checked) {
    const control = Object.assign(element(), { value, checked });
    parent.append(control);
    return control;
  },
  formatDate: date => date, todayInBerlin: () => dates[0], dataNotes: () => [],
  render() { context.updateComparisonButtons(); }
});
for (const [start, end] of [
  ["const PARTY_META", "const startsMobile"],
  ["function updateComparisonButtons", "function updateSelectionTabMode"],
  ["function buildControls", "function setPollTimeMode"],
  ["function pollSourceIdentity", "function updatePollSourceSelect"],
  ["function pollRankForSlot", "function savedPollSelection"]
]) vm.runInContext(source.slice(source.indexOf(start), source.indexOf(end)), context);
context.updatePollSourceSelect = () => {};
state.parties = new Set(vm.runInContext("Object.keys(PARTY_META)", context));
context.buildControls();
context.render();

const parties = document.querySelector("#party-toggle");
const regions = document.querySelector("#region-toggle");
const spd = els.parties.children.find(input => input.value === "SPD");
const bremen = els.regions.children.find(input => input.value === "Bremen");
assert.equal(parties.textContent, "Alle abwählen");
spd.check(false);
assert.equal(parties.textContent, "Alle auswählen");
parties.click();
assert.ok(spd.checked && state.parties.has("SPD"));
assert.equal(parties.textContent, "Alle abwählen");
parties.click();
assert.equal(state.parties.size, 0);
assert.ok(els.parties.children.every(input => !input.checked));
parties.click();

function checkSelection() {
  assert.deepEqual([...state.selectedPollRanks], [0, 1, 2]);
  assert.deepEqual([...state.pollDateLabels], dates);
  assert.equal(state.averageMode, true);
  assert.equal(state.pollSourceValue, "insa");
  assert.deepEqual(Array.from(context.selectedPollEntries("Bundestag"), entry => entry.rank), [0, 1, 2]);
  assert.equal(context.selectedPollEntries("Bremen").length, 0);
}
regions.click();
assert.equal(regions.textContent, "Nur Bundestag");
checkSelection();
bremen.check(false);
assert.equal(regions.textContent, "Alle auswählen");
checkSelection();
bremen.check(true);
assert.equal(regions.textContent, "Nur Bundestag");
checkSelection();
regions.click();
assert.deepEqual([...state.regions], ["Bundestag"]);
assert.equal(regions.textContent, "Alle auswählen");
checkSelection();
console.log("Sammelaktionen, Quellenfilter und Dreiervergleich beim Wechsel der Parlamente geprüft.");
