import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const start = source.indexOf("const reportApiUrl =");
const end = source.indexOf("const passkeyAvailable =", start);
assert.ok(start >= 0 && end > start, "Sitzungslogik ist auffindbar");

const storage = new Map();
let now = 1_700_000_000_000;
let heartbeat;
let heartbeatInterval;
let touches = 0;
const context = vm.createContext({
  window: { REPORT_API_URL: "https://worker.example" },
  sessionStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  },
  Date: class extends Date { static now() { return now; } },
  setInterval(callback, interval) { heartbeat = callback; heartbeatInterval = interval; return 1; },
  clearInterval() { heartbeat = undefined; },
  async fetch(url, options) {
    assert.equal(url, "https://worker.example/session/touch");
    assert.equal(options.headers["X-Report-Session"], "A".repeat(43));
    touches++;
    return new Response(JSON.stringify({ ok: true, expiresAt: now + 15 * 60_000 }), { status: 200 });
  },
  Response
});
vm.runInContext(source.slice(start, end), context);
const evaluate = expression => vm.runInContext(expression, context);

evaluate(`setReportSession({ token: "${"A".repeat(43)}", expiresAt: ${now + 15 * 60_000}, authMethod: "pin" })`);
evaluate("currentReportRole = 'Admin'");
assert.equal(heartbeatInterval, 60_000, "offenes Fenster hält die Sitzung regelmäßig aufrecht");
const initialAction = evaluate("reportSessionLastActionAt");
for (let minute = 1; minute <= 16; minute++) {
  now += 60_000;
  await heartbeat();
}
assert.equal(touches, 16);
assert.equal(evaluate("reportSessionToken"), "A".repeat(43), "kein Logout im offenen Fenster");
assert.equal(evaluate("reportSessionLastActionAt"), initialAction, "Heartbeat zählt nicht als Aktion");
assert.equal(evaluate("mayRestoreReportSession(JSON.parse(sessionStorage.getItem(REPORT_SESSION_KEY)))"), false, "Reload nach 15 Minuten ohne Aktion verlangt Login");

evaluate("noteReportSessionClick()");
assert.equal(evaluate("reportSessionLastActionAt"), initialAction, "ein Klick reicht noch nicht zum Zurücksetzen");
evaluate("noteReportSessionClick()");
assert.equal(evaluate("reportSessionLastActionAt"), now, "zwei Klicks zählen als Aktion");
assert.equal(evaluate("mayRestoreReportSession(JSON.parse(sessionStorage.getItem(REPORT_SESSION_KEY)))"), true, "Reload nach neuer Aktion bleibt angemeldet");
assert.equal(evaluate("mayRestoreReportSession({ token: 'A'.repeat(43), expiresAt: Date.now() + 15 * 60_000 })"), false, "alte Sitzung ohne Aktivitätszeit darf die 15-Minuten-Prüfung nicht umgehen");

// Exercise the actual startup dialog handlers without displaying a browser.
const classes = (...initial) => {
  const active = new Set(initial);
  return {
    contains: key => active.has(key),
    remove: (...keys) => keys.forEach(key => active.delete(key)),
    add: (...keys) => keys.forEach(key => active.add(key))
  };
};
const reportDialog = new EventTarget();
reportDialog.classList = classes("startup-login-dialog");
const loginMessage = { textContent: "" };
context.reportDialog = reportDialog;
context.navigator = { sendBeacon() {} };
context.Blob = Blob;
context.document = {
  body: { classList: classes() },
  querySelector(selector) { assert.equal(selector, "#report-login-message"); return loginMessage; }
};
const restoreStart = source.indexOf("const restoreReportSession = async () =>");
const restoreEnd = source.indexOf('window.addEventListener("resize"', restoreStart);
assert(restoreStart >= 0 && restoreEnd > restoreStart);
evaluate(source.slice(restoreStart, restoreEnd));
const storageKey = evaluate("REPORT_SESSION_KEY");
for (const [stored, expected] of [
  [null, ""],
  [{ token: "A".repeat(43) }, ""],
  [{ token: "A".repeat(43), lastActionAt: now + 1 }, ""],
  [{ token: "A".repeat(43), lastActionAt: now - 15 * 60_000 }, "15 Minuten ohne Aktion. Bitte neu anmelden."]
]) {
  storage.clear();
  if (stored) storage.set(storageKey, JSON.stringify(stored));
  loginMessage.textContent = "";
  assert.equal(await evaluate("restoreReportSession()"), false);
  assert.equal(loginMessage.textContent, expected);
}
const cancelStart = source.indexOf('reportDialog.addEventListener("cancel"');
const cancelEnd = source.indexOf("pinFields.forEach(", cancelStart);
assert(cancelStart >= 0 && cancelEnd > cancelStart);
evaluate(source.slice(cancelStart, cancelEnd));
const escape = () => reportDialog.dispatchEvent(new Event("cancel", { cancelable: true }));
const escapeKey = () => reportDialog.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" }));
assert.equal(escapeKey(), false);
reportDialog.showModal = () => { reportDialog.open = true; };
reportDialog.dispatchEvent(new Event("close"));
assert(reportDialog.open, "Auch ein nicht abbrechbares Schließen lässt den Start bedienbar");
for (const message of ["", "PIN wird geprüft …", "Passkey wird angefragt …"]) {
  loginMessage.textContent = message;
  assert.equal(escape(), false, "Escape lässt die Startanmeldung offen");
}
reportDialog.classList.remove("startup-login-dialog");
reportDialog.classList.add("startup-project-dialog", "project-picker-dialog");
context.document.body.classList.add("startup-project-open");
reportDialog.open = true;
reportDialog.dispatchEvent(new Event("close"));
assert(context.document.body.classList.contains("startup-project-open"), "Ein verspätetes close beendet keinen neuen Dialog");
assert.equal(escape(), true, "Der Projektwähler darf geschlossen werden");
assert.equal(escapeKey(), true);
reportDialog.open = false;
reportDialog.dispatchEvent(new Event("close"));
assert(!context.document.body.classList.contains("startup-project-open"));
assert(!reportDialog.classList.contains("startup-project-dialog"));
assert(!reportDialog.classList.contains("project-picker-dialog"));
assert.equal(escape(), true, "Info darf geschlossen werden");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
assert.match(html, /id="report-close"[^>]+aria-labelledby="report-title report-close-label"/);
assert.match(html, /id="report-close-label"[^>]*>schließen</);

console.log("Browser-Sitzung: offen ohne Logout, 15-Minuten-Reload und Zwei-Klick-Aktivität erfolgreich.");
