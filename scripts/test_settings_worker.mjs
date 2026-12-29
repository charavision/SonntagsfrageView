import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../report-worker/src/index.js";

// Use the SQL actually executed by the Worker, including conditional writes.
const db = new DatabaseSync(":memory:");
db.exec(readFileSync(new URL("../report-worker/schema.sql", import.meta.url), "utf8"));
db.exec("DELETE FROM report_users");
const database = {
  prepare(sql) {
    let args = [];
    return {
      bind(...values) { args = values; return this; },
      run() { return { meta: { changes: db.prepare(sql).run(...args).changes } }; },
      first() { return db.prepare(sql).get(...args) || null; },
      all() { return { results: db.prepare(sql).all(...args) }; },
      batchResult() { return sql.startsWith("SELECT") ? this.all() : this.run(); }
    };
  },
  batch(statements) {
    db.exec("BEGIN");
    try {
      const results = statements.map(statement => statement.batchResult());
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
const guest = (path, expected = 200) => request(path, "GET", undefined, {}, expected);
async function fixtureUser(id, role, pin) {
  db.prepare("INSERT INTO report_users (id, person_name, work_name, role, pin_hash) VALUES (?, ?, ?, ?, ?)").run(
    id, id, id, role, createHash("sha256").update(pin).digest("hex")
  );
  const { token } = await request("/session", "POST", {}, { "X-Report-Pin": pin }, 200);
  assert.ok(token);
  return (path, method = "GET", body, expected = 200) => request(path, method, body, { "X-Report-Session": token }, expected);
}
const admin = await fixtureUser("builtin-admin", "Admin", "TEST1");
const other = await fixtureUser("other-admin", "Admin", "TEST2");
const helper = await fixtureUser("helper", "Helper", "TEST3");
const snapshot = { ui: { chartTheme: "purple", showLabels: false }, output: { outputBarWidth: "adapted" } };
const named = title => ({ title, settings: snapshot });

// An empty database uses defaults. A transient failure must be distinguishable
// from a deliberate reset to the built-in developer settings.
const defaults = await guest("/settings/developer");
assert.equal(defaults.settings.desktop.deviceForce.value, "desktop");
const storeDeveloper = db.prepare("INSERT OR REPLACE INTO app_settings(key, value) VALUES ('developer_settings', ?)");
for (const value of ["", "broken json", "null", "[]"]) {
  storeDeveloper.run(value);
  assert.equal((await guest("/settings/developer", 503)).settings, undefined);
}
storeDeveloper.run(JSON.stringify({ desktop: { brackets: { value: false } } }));
assert.equal((await guest("/settings/developer")).settings.desktop.brackets.value, false);
const prepare = database.prepare;
database.prepare = sql => {
  if (sql.includes("WHERE key = 'developer_settings'")) throw new Error("D1 read error");
  return prepare(sql);
};
assert.equal((await guest("/settings/developer", 503)).settings, undefined);
database.prepare = prepare;
assert.equal((await guest("/settings/developer")).settings.desktop.brackets.value, false);

assert.deepEqual((await guest("/settings/waves")).settings, { color: "purple", transparency: 0, blur: 0 });
const waves = await admin("/settings/waves", "PATCH", { settings: { color: "orange", transparency: 26, blur: 105 } });
assert.deepEqual(waves.settings, { color: "orange", transparency: 25, blur: 100 });
assert.deepEqual((await guest("/settings/waves")).settings, waves.settings);
await helper("/settings/waves", "PATCH", { settings: { color: "gray" } }, 403);

assert.equal((await guest("/settings/slots/public")).standard, null);
assert.equal((await helper("/settings/slots")).limit, 2);
await helper("/settings/slots/3", "PUT", named("Three"), 400);
await admin("/settings/slots/1", "PUT", named("One"));
await admin("/settings/slots/3", "PUT", named("Three"));
const first = await admin("/settings/slots");
assert.equal(first.limit, 10);
assert.equal(first.slots[0].settings.ui.chartTheme, "purple");
assert.equal(first.personalSlot, 0);
assert.equal(first.alwaysUse, false);
assert.equal(first.keepCurrentSettings, false);

// Existing personal choices survive the new optional preference column.
db.exec(`DROP TABLE user_settings_preferences;
  CREATE TABLE user_settings_preferences (user_id TEXT PRIMARY KEY, selected_slot INTEGER NOT NULL DEFAULT 0, always_use INTEGER NOT NULL DEFAULT 0);
  INSERT INTO user_settings_preferences VALUES ('builtin-admin', 1, 1);`);
const [restored] = await Promise.all([admin("/settings/slots"), helper("/settings/slots")]);
assert.equal(restored.personalSlot, 1);
assert.equal(restored.alwaysUse, true);
assert.equal(restored.keepCurrentSettings, false);

const preferences = (values, expected) => admin("/settings/preferences", "PUT", values, expected);
await preferences({ personalSlot: 2, alwaysUse: true }, 400);
await preferences({ personalSlot: 0, alwaysUse: false, keepCurrentSettings: "yes" }, 400);
await preferences({ personalSlot: 1, alwaysUse: true, keepCurrentSettings: true }, 400);
assert.deepEqual(await preferences({ personalSlot: 1, alwaysUse: false, keepCurrentSettings: true }),
  { ok: true, personalSlot: 1, alwaysUse: false, keepCurrentSettings: true });
assert.equal((await admin("/settings/slots")).keepCurrentSettings, true);
assert.equal((await helper("/settings/slots")).keepCurrentSettings, false);
assert.deepEqual(await preferences({ personalSlot: 0, alwaysUse: false }),
  { ok: true, personalSlot: 0, alwaysUse: false, keepCurrentSettings: true });
assert.deepEqual(await preferences({ personalSlot: 0, alwaysUse: true }),
  { ok: true, personalSlot: 0, alwaysUse: true, keepCurrentSettings: false });
assert.deepEqual(await preferences({ personalSlot: 1, alwaysUse: false, keepCurrentSettings: false }),
  { ok: true, personalSlot: 1, alwaysUse: false, keepCurrentSettings: false });

// A legacy numeric standard still refers to the built-in admin's slot.
db.exec("INSERT INTO app_settings(key, value) VALUES ('standard_settings_slot', '1')");
const standard = async () => (await guest("/settings/slots/public")).standard;
assert.equal((await standard()).settings.output.outputBarWidth, "adapted");
assert.equal((await admin("/settings/slots")).standardSlot, 1);
assert.equal((await admin("/settings/slots/1", "DELETE", undefined, 409)).code, "GLOBAL_REPLACEMENT_REQUIRED");
assert.equal((await admin("/settings/slots/1", "PUT", named("Blocked"), 409)).code, "GLOBAL_OVERWRITE_REQUIRED");
assert.equal((await admin("/settings/slots")).personalSlot, 1);
assert.equal((await standard()).title, "One");
await helper("/settings/slots/1", "PUT", named("Personal"));
await helper("/settings/slots/standard", "PUT", { slot: 1 }, 403);
await helper("/settings/slots/1", "DELETE");
assert.equal((await standard()).title, "One");

// Another window promotes a slot after this list was loaded.
const oldSelection = await admin("/settings/slots");
await admin("/settings/slots/standard", "PUT", { slot: 3 });
assert.equal(oldSelection.standardSlot, 1);
for (const flag of [undefined, false, "true"]) {
  const conflict = await admin("/settings/slots/3", "PUT", { ...named("Stale"), confirmGlobalOverwrite: flag }, 409);
  assert.equal(conflict.code, "GLOBAL_OVERWRITE_REQUIRED");
}
await admin("/settings/slots/3", "DELETE", undefined, 409);
assert.equal((await standard()).title, "Three");
await admin("/settings/slots/3", "PUT", { ...named("Confirmed"), confirmGlobalOverwrite: true });
assert.equal((await standard()).title, "Confirmed");
await admin("/settings/slots/1", "DELETE");
assert.equal((await admin("/settings/slots")).personalSlot, 0);
await admin("/settings/slots/standard", "PUT", { slot: 1 }, 400);
assert.equal((await standard()).title, "Confirmed");

// Removing the whole account also requires a replacement first.
await other("/settings/slots/3", "PUT", named("Other"));
await other("/settings/slots/standard", "PUT", { slot: 3 });
assert.equal((await admin("/settings/slots")).standardSlot, 0);
assert.equal((await admin("/accounts/other-admin", "DELETE", undefined, 409)).code, "GLOBAL_REPLACEMENT_REQUIRED");
assert.equal((await other("/settings/slots")).standardSlot, 3);
assert.equal((await standard()).title, "Other");
await admin("/settings/slots/standard", "PUT", { slot: 3 });
await admin("/accounts/other-admin", "DELETE");
assert.equal((await standard()).title, "Confirmed");
assert.equal(db.prepare("SELECT count(*) AS n FROM settings_slots WHERE user_id = 'other-admin'").get().n, 0);
db.close();
console.log("Einstellungsplätze, globale Vorgaben, persönliche Wahl, Altbestand und Lesefehler erfolgreich geprüft.");
