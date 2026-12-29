import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import vm from "node:vm";
import worker from "../report-worker/src/index.js";

const schema = readFileSync(new URL("../report-worker/schema.sql", import.meta.url), "utf8");
const db = new DatabaseSync(":memory:");
db.exec(schema);

// D1 prepares statements lazily and runs a batch as a single transaction.
const database = {
  prepare(sql) {
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      run() { return { meta: { changes: db.prepare(sql).run(...args).changes } }; },
      first() { return db.prepare(sql).get(...args) || null; },
      all() { return { results: db.prepare(sql).all(...args) }; }
    };
  },
  batch(statements) {
    db.exec("BEGIN");
    try {
      const results = statements.map(statement => statement.run());
      db.exec("COMMIT");
      return results;
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
};

const env = { REPORTS: database, ALLOWED_ORIGIN: "https://example.test" };
async function request(path, method, body, headers, expected) {
  const response = await worker.fetch(new Request("https://worker.example" + path, {
    method, headers: { Origin: env.ALLOWED_ORIGIN, "Content-Type": "application/json", ...headers },
    body: body && JSON.stringify(body)
  }), env);
  const result = await response.json();
  assert.equal(response.status, expected, `${method} ${path}: ${result.error || response.status}`);
  return result;
}

async function fixtureUser(id, role, pin) {
  db.prepare("INSERT INTO report_users (id, person_name, work_name, role, pin_hash) VALUES (?, ?, ?, ?, ?)").run(
    id, id, id, role, createHash("sha256").update(pin).digest("hex")
  );
  const { token } = await request("/session", "POST", {}, { "X-Report-Pin": pin }, 200);
  return (path, method = "GET", body, expected = 200) => request(path, method, body, { "X-Report-Session": token }, expected);
}

const admin = await fixtureUser("test-admin", "Admin", "TEST1");
const user = await fixtureUser("test-user", "Helper", "TEST2");
const configuration = "AbC1234567890";
const longCode = "Z".repeat(32) + "." + "aZ_-".repeat(128);
const pollSelection = {
  mode: "free", dateMode: true, dateLabels: ["2024-02-29", "2020-03-19", null], rankOverrides: [4, 6, 2],
  sourceMode: "client", sourceValue: "Auftraggeber für Umfragen ".repeat(6).trim()
};
const settings = { ui: { chartTheme: "purple" }, output: { exportFormat: "png" } };
const sample = { configuration, title: "Test", detail: "Details", settings, pollSelection };
const readProjects = async () => (await user("/projects")).projects;

// Slot is the identity within a user, including when codes match exactly.
const first = await user("/projects", "POST", { ...sample, slot: 1 }, 201);
const second = await user("/projects", "POST", { ...sample, slot: 2, pollSelection: { ...pollSelection, sourceMode: "institute", sourceValue: "insa" } }, 201);
assert.notEqual(first.id, second.id);
const sameCodeProjects = await readProjects();
assert.equal(sameCodeProjects.find(row => row.id === second.id).poll_selection.sourceValue, "insa");
await admin("/projects", "POST", { ...sample, slot: 1 }, 201);
await user("/projects", "POST", { ...sample, slot: 2 }, 409);
await user("/projects", "POST", { ...sample, slot: 6 }, 400);
await user("/projects/" + second.id, "PATCH", { ...sample, settings: { output: { exportFormat: "pdf" } } });
const rows = (await readProjects()).sort((a, b) => a.slot - b.slot);
assert.equal(rows.length, 2);
assert.deepEqual(rows[0].poll_selection, pollSelection);
assert.deepEqual(rows[0].settings, settings);
assert.equal(rows[1].settings.output.exportFormat, "pdf");
const legacy = await user("/projects", "POST", { ...sample, title: "Without slot" }, 201);
assert.equal((await readProjects()).find(row => row.id === legacy.id).slot, 3);
const extended = await user("/projects", "POST", { ...sample, slot: 4, configuration: longCode }, 201);
assert.equal((await readProjects()).find(row => row.id === extended.id).configuration, longCode);
await user("/projects/" + legacy.id, "PATCH", { ...sample, configuration: longCode });
assert.equal((await admin("/accounts/test-user/projects")).projects.filter(row => row.configuration === longCode).length, 2);
await user("/projects", "POST", { configuration: configuration + ".a" }, 201);
await user("/projects", "POST", sample, 409);

// The same syntax applies to reports, including the longest possible code.
for (const code of [configuration, "9".repeat(30), longCode, null]) {
  const { id } = await user("/reports", "POST", { body: "Testmeldung", configuration: code }, 201);
  assert.equal((await user("/reports")).reports.find(row => row.id === id).configuration, code);
}
for (const code of [configuration.slice(1), "Z".repeat(33), configuration + ".", configuration + ".a.b", configuration + ".a+", longCode + "X"]) {
  await user("/projects", "POST", { configuration: code }, 400);
  await user("/projects/" + first.id, "PATCH", { configuration: code }, 400);
  await user("/reports", "POST", { body: "Testmeldung", configuration: code }, 400);
}
for (const options of [
  { pollSelection: { dateLabels: ["2023-02-29"] } },
  { pollSelection: { rankOverrides: [1, -2, 0] } },
  { pollSelection: { mode: "invalid" } },
  { pollSelection: { sourceMode: "unknown" } },
  { pollSelection: { sourceValue: "x".repeat(513) } },
  { settings: { output: { exportFormat: "invalid" } } }
]) await user("/projects/" + first.id, "PATCH", { ...sample, ...options }, 400);
assert.deepEqual((await readProjects()).find(row => row.id === first.id), rows[0]);

// Current clients use mode plus dateMode. Older saved projects can have
// dateMode only. A cleared HTML date field still arrives as an empty string.
for (const [selection, expectedMode, expectedDates] of [
  [{ dateMode: false }, "current", [null, null, null]],
  [{ dateMode: true, dateLabels: ["2001-01-02", "", null] }, "free", ["2001-01-02", null, null]],
  [{ mode: "current", dateMode: false, dateLabels: ["2023-02-28", null, null] }, "current", ["2023-02-28", null, null]],
  [{ mode: "from", dateMode: true, dateLabels: ["1996-01-01", null, null] }, "from", ["1996-01-01", null, null]],
  [{ mode: "free", dateMode: true, dateLabels: ["2024-02-29", "2022-11-30", "2020-06-30"] }, "free", ["2024-02-29", "2022-11-30", "2020-06-30"]]
]) {
  const rankOverrides = [9, 10, 11];
  await user("/projects/" + second.id, "PATCH", { configuration, pollSelection: { ...selection, rankOverrides } });
  const saved = (await readProjects()).find(row => row.id === second.id).poll_selection;
  assert.equal(saved.mode, expectedMode);
  assert.equal(saved.dateMode, expectedMode !== "current");
  assert.deepEqual(saved.dateLabels, expectedDates);
  assert.deepEqual(saved.rankOverrides, rankOverrides);
}

// The pre-slot schema can still be passed through schema.sql before first use.
db.exec(`DROP TABLE projects;
  CREATE TABLE projects (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, configuration TEXT NOT NULL,
    title TEXT NOT NULL, detail TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
    UNIQUE (user_id, configuration))`);
for (let i = 1; i <= 6; i++) {
  db.prepare("INSERT INTO projects VALUES (?, 'test-user', ?, 'Altes Projekt', 'D', ?, ?)").run(
    "old-" + i, configuration + i, "2024-01-0" + i, "2024-03-0" + i
  );
}
db.exec(schema);
const [migrated, concurrent] = await Promise.all([readProjects(), readProjects()]);
assert.deepEqual(migrated, concurrent);
assert.deepEqual(migrated.map(item => item.slot), [5, 4, 3, 2, 1]);
assert(migrated.every(item => item.poll_selection === null && item.settings === null));
assert.equal(db.prepare("SELECT COUNT(*) AS n FROM projects").get().n, 6);
await user("/projects/old-3", "DELETE");
assert.equal((await readProjects()).find(item => item.id === "old-6").slot, 3);

// Full legacy rows, timestamps, indexes and project IDs survive the rebuild.
db.exec(`DROP TABLE projects;
  CREATE TABLE projects (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, configuration TEXT NOT NULL,
    title TEXT NOT NULL, detail TEXT NOT NULL, poll_selection TEXT, settings TEXT, slot INTEGER,
    created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(user_id, configuration));
  CREATE UNIQUE INDEX projects_user_slot ON projects(user_id, slot);
  CREATE INDEX projects_user_updated_at ON projects(user_id, updated_at DESC);`);
const insert = db.prepare("INSERT INTO projects VALUES (?, ?, ?, 'Titel', 'Details', ?, ?, ?, '2024-02-10', '2025-03-01')");
for (const [id, owner, slot] of [["p1", "test-user", 4], ["p2", "test-admin", 4], ["p3", "test-user", null]]) {
  insert.run(id, owner, configuration + id, JSON.stringify(pollSelection), JSON.stringify(settings), slot);
}
db.prepare("UPDATE projects SET poll_selection = ? WHERE id = 'p3'").run(
  JSON.stringify({ dateMode: true, dateLabels: ["2019-12-24", null, null], rankOverrides: [82, 1, 2] })
);
const original = db.prepare("SELECT * FROM projects WHERE slot IS NOT NULL ORDER BY id").all();
const normalBatch = database.batch;
database.batch = statements => normalBatch([...statements, database.prepare("SELECT * FROM forced_migration_failure")]);
await assert.rejects(readProjects, /forced_migration_failure/);
database.batch = normalBatch;
assert.deepEqual(db.prepare("SELECT * FROM projects WHERE slot IS NOT NULL ORDER BY id").all(), original);
assert.equal(db.prepare("SELECT COUNT(*) AS n FROM projects").get().n, 3);
const migratedLegacy = (await readProjects()).find(row => row.id === "p3");
assert.equal(migratedLegacy.slot, 1);
assert.equal(migratedLegacy.poll_selection.mode, "free");
assert.deepEqual(migratedLegacy.poll_selection.dateLabels, ["2019-12-24", null, null]);
assert.deepEqual(migratedLegacy.poll_selection.rankOverrides, [82, 1, 2]);
assert.deepEqual(db.prepare("SELECT * FROM projects WHERE slot = 4 ORDER BY id").all(), original);
assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
assert(db.prepare("PRAGMA index_list(projects)").all().some(index => index.name === "projects_user_updated_at"));
await user("/projects", "POST", { ...sample, slot: 2, configuration: configuration + "p1" }, 201);
assert.equal((await readProjects()).length, 3);
assert.equal((await admin("/projects")).projects.length, 1);

// Exercise the real client codec and save/open paths against the migrated
// in-memory Worker. A maximum-length syntax sample alone cannot be reopened.
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const format = { value: "png" };
const control = { classList: { toggle() {}, contains: () => false }, setAttribute() {}, querySelectorAll: () => [] };
const client = vm.createContext({
  window: { matchMedia: () => ({ matches: false }) }, document: {
    body: control, querySelector: key => key === "#export-format" ? format : control, querySelectorAll: () => []
  },
  els: new Proxy({}, { get: () => control }), labelModeOptions: {}, yAxisMode: "off",
  TextEncoder, TextDecoder, btoa, atob, currentReportRole: "Helper", currentReportIdentity: {},
  updatePollOptions() {}, updatePollSourceSelect() {}, updateA4Controls() {}, render() {},
  setCycleButton() {}, syncEmptyClusterControls() {},
  reportRequest: (path, { method, body } = {}) => user(path, method, body && JSON.parse(body), method === "POST" ? 201 : 200),
  openProjectActionDialog: async () => "overwrite"
});
function load(start, end) {
  const first = app.indexOf(start), last = app.indexOf(end, first);
  assert.ok(first >= 0 && last > first, start);
  vm.runInContext(app.slice(first, last), client);
}
load("const PARTY_META", "let savedProjectConfiguration");
load("const CODE_ALPHABET", "function updateConfigurationCode(");
load("function setPollTimeMode(", "function pollSourceIdentity(");
load("function savedPollSelection(", "function pollSelectionLabel(");
load("async function saveCurrentProject(", "function openProjectActionDialog(");
load("async function openProjectConfiguration(", "function cloneChartForFileOutput(");
load("const UI_SETTING_KEYS", "const notificationRegions");
load("function validPollDate(", "function normalizeData(");
client.syncUiColorControls = () => {};
client.renderSettingsSlots = () => {};
const state = vm.runInContext("state.data = { regions: Object.keys(REGION_CODES) }; state", client);
Object.assign(state, {
  chartTheme: "purple", a4Orientation: "portrait", a4DiagramFormat: "1x3", outputBarWidth: "adapted", hideEmptyClusters: true,
  pollTimeMode: "free", pollDateMode: true, pollDateLabels: ["2024-02-29", null, null], pollRankOverrides: [0, 9, 2],
  selectedPollRanks: new Set([0, 1]), pollSourceMode: "client", pollSourceValue: pollSelection.sourceValue
});
const projectBefore = (await readProjects()).find(row => row.slot === 2);
const realCode = await client.saveCurrentProject("Geändert", 4);
assert.ok(realCode.length > 32);
assert.equal(await client.saveCurrentProject("Kopie", 3), realCode);
const saved = await readProjects();
assert.deepEqual(saved.find(row => row.slot === 2), projectBefore);
assert.deepEqual(saved.filter(row => row.configuration === realCode).map(row => row.slot).sort(), [3, 4]);
const edited = saved.find(row => row.slot === 4);
assert.equal(edited.id, "p1");
assert.equal(edited.title, "Geändert");
assert.deepEqual(edited.settings, structuredClone(client.captureSettingsSnapshot()));
assert.deepEqual(edited.poll_selection, structuredClone(client.savedPollSelection()));
const report = await user("/reports", "POST", { body: "Erweiterter Projektcode", configuration: realCode }, 201);
const attachment = (await user("/reports")).reports.find(row => row.id === report.id).configuration;
assert.equal(attachment, realCode);
Object.assign(state, { chartTheme: "bright", outputBarWidth: "standard", pollSourceValue: "", pollTimeMode: "current" });
format.value = "pdf";
client.openProjectActionDialog = async () => "data";
assert.ok(await client.openProjectConfiguration(edited.configuration, edited.poll_selection, edited.settings));
assert.deepEqual(structuredClone(client.savedPollSelection()), edited.poll_selection);
assert.deepEqual([state.chartTheme, state.outputBarWidth, format.value], ["bright", "standard", "pdf"]);
Object.assign(state, { pollSourceValue: "", pollTimeMode: "current", pollDateLabels: [null, null, null] });
client.openProjectActionDialog = async () => "all";
assert.ok(await client.openProjectConfiguration(attachment));
assert.equal(client.configurationCode(), realCode);
assert.deepEqual(structuredClone(client.captureSettingsSnapshot()), edited.settings);
// Old projects stored their source separately. Both must open with their own
// filter even though the entire saved code is identical.
for (const project of sameCodeProjects) {
  assert.equal(project.configuration, configuration);
  assert.ok(await client.openProjectConfiguration(project.configuration, project.poll_selection, project.settings));
  assert.deepEqual(structuredClone(client.savedPollSelection()), project.poll_selection);
}
await user("/projects/p1", "DELETE");
await user("/projects/p1", "PATCH", sample, 404);
assert.deepEqual((await readProjects()).find(row => row.slot === 3), saved.find(row => row.slot === 3));
assert.deepEqual(db.prepare("SELECT * FROM projects WHERE id = 'p2'").get(), original.find(row => row.id === "p2"));

// A partially upgraded database may have missed the old unique slot index.
db.exec(`DROP TABLE projects;
  CREATE TABLE projects (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, configuration TEXT NOT NULL,
    title TEXT NOT NULL, detail TEXT NOT NULL, slot INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`);
for (const [id, slot] of [["a", 3], ["b", 3], ["c", 99]]) {
  db.prepare("INSERT INTO projects VALUES (?, 'test-user', ?, 'Alt', 'D', ?, '2024-01-01', ?)").run(id, configuration + id, slot, id);
}
assert.deepEqual(Object.fromEntries((await readProjects()).map(row => [row.id, row.slot])), { a: 1, b: 3, c: 2 });
assert.equal((await admin("/accounts")).accounts.find(account => account.id === "test-user").projects.length, 3);

// Existing databases without a projects table initialize on first access.
db.exec("DROP TABLE projects");
assert.deepEqual(await readProjects(), []);
await user("/projects", "POST", { ...sample, slot: 3 }, 201);
assert.equal((await readProjects())[0].slot, 3);
db.close();
console.log(`Projektslots, Migration, Quellen, Zeitpunkte, Ausgabeformat und Wiederöffnung eines Meldungscodes mit ${realCode.length} Zeichen geprüft.`);
