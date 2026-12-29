import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const styles = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const start = source.indexOf("function configurationShareUrl()");
const end = source.indexOf("function makeChoice", start);
assert.ok(start >= 0 && end > start);
const context = vm.createContext({
  URL,
  window: { location: { protocol: "https:", origin: "https://charavision.github.io", pathname: "/SonntagsfrageView/" } },
  configurationCode: () => "TestCode123"
});
vm.runInContext(source.slice(start, end), context);
assert.equal(context.configurationShareUrl(), "https://charavision.github.io/SonntagsfrageView/?config=TestCode123");
assert.equal(context.previewOnlyShareUrl(), "https://charavision.github.io/SonntagsfrageView/?config=TestCode123&preview=1");
context.window.location.protocol = "file:";
assert.equal(context.previewOnlyShareUrl(), "https://charavision.github.io/SonntagsfrageView/?config=TestCode123&preview=1", "lokale Vorschau erstellt einen öffentlichen Link");
assert.match(html, /id="preview-copy-view-link"/);
assert.match(source, /if \(previewOnlyRequested\) \{\s*document\.body\.classList\.add\("preview-link-only"\);\s*document\.body\.classList\.remove\("intro-running"\);\s*document\.querySelector\("#app-intro"\)\?\.remove\(\);/);
assert.match(source, /if \(previewOnlyRequested\) \{[\s\S]*?showExportPreview\(\);[\s\S]*?return;\s*}\s*document\.querySelector\("#report-info"\)/);
assert.match(styles, /body\.preview-link-only \.preview-dialog #preview-download,[\s\S]*?#preview-copy-view-link,[\s\S]*?#close-preview \{ display: none !important;/);
assert.match(styles, /\.preview-dialog\.preview-collapsed \.preview-header \.preview-extra-options\.is-open \{ display: flex;/);
assert.match(html, /id="preview-page-status"/);
assert.match(html, /id="preview-action-message"[^>]+role="status"/);
assert.doesNotMatch(styles, /\.preview-status-line|\.preview-only-collapsed/);

function element() {
  const classes = new Set();
  const attributes = new Map();
  return {
    classList: {
      contains: key => classes.has(key),
      remove: key => classes.delete(key),
      toggle(key, active) { if (active) classes.add(key); else classes.delete(key); }
    },
    setAttribute: (key, value) => attributes.set(key, value),
    getAttribute: key => attributes.get(key),
    contains: () => false,
    focus() { context.document.activeElement = this; }
  };
}
const nodes = new Map();
const querySelector = key => {
  if (!nodes.has(key)) nodes.set(key, element());
  return nodes.get(key);
};
const header = { scrollWidth: 820, clientWidth: 1000, offsetHeight: 55 };
const style = { setProperty(key, value) { this[key] = value; } };
const dialog = Object.assign(element(), {
  open: true, style, querySelector: () => header,
  show() { this.open = true; this.modal = false; },
  showModal() { this.open = true; this.modal = true; },
  close() { this.open = false; }
});
const sheet = { style: {}, isConnected: true, getBoundingClientRect: () => ({ top: 24, bottom: 600 }) };
const pages = { clientWidth: 340, scrollLeft: 21, scrollTop: 16,
  querySelectorAll: () => [sheet], getBoundingClientRect: () => ({ top: 0 }) };
let renders = 0;
let expireMessage;
Object.assign(context, {
  document: { querySelector, body: element(), documentElement: { style } },
  els: { previewDialog: dialog, previewPages: pages, previewZoom: { min: 10, max: 500, value: '100' }, previewZoomValue: {} },
  state: { data: {}, mobileView: true },
  render: () => { renders++; },
  requestAnimationFrame: fn => { fn(); return 0; },
  getComputedStyle: () => ({ paddingLeft: '10px', paddingRight: '10px', paddingTop: '24px' }),
  setTimeout: fn => { expireMessage = fn; }, clearTimeout() {}
});
const layoutStart = source.indexOf("let previewFitted");
const layoutEnd = source.indexOf("function installPreviewGestures()", layoutStart);
assert.ok(layoutStart >= 0 && layoutEnd > layoutStart);
vm.runInContext(source.slice(layoutStart, layoutEnd), context);
const toggle = querySelector('#preview-options-toggle');
const folded = () => dialog.classList.contains('preview-collapsed');
for (const viewOnly of [true, false]) {
  context.previewOnlyRequested = viewOnly;
  header.clientWidth = 1000;
  header.scrollWidth = 820;
  context.syncPreviewLayout();
  assert.equal(folded(), false);
  header.clientWidth = 818;
  context.syncPreviewLayout();
  assert.equal(folded(), true, "Auch über 760 Pixeln darf die Leiste überlaufen und den Pfeil zeigen");
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  context.setPreviewOptions(true);
  context.syncPreviewLayout();
  assert.equal(toggle.getAttribute('aria-expanded'), 'true', 'Neuberechnung behält aufgeklappte Bedienelemente bei');
  header.scrollWidth = 818;
  context.syncPreviewLayout();
  assert.equal(folded(), false, 'Die Zeile passt genau');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  header.scrollWidth += 50;
  context.syncPreviewLayout();
  assert.equal(folded(), true, 'Eine längere Beschriftung benötigt mehr Platz');
  if (viewOnly) {
    context.window.innerWidth = 1440;
    context.setPreviewSplit(true);
    assert(!dialog.classList.contains('preview-split'));
  }
}

context.setPreviewSplit(true);
assert(!dialog.modal && dialog.open);
assert.equal(style['--preview-split-x'], '806px');
assert.equal(sheet.style.width, '320px', 'Breite berücksichtigt den Innenabstand der Vorschau');
const divider = querySelector('#preview-splitter');
context.setPreviewSplitPosition(-20);
assert.equal(divider.getAttribute('aria-valuenow'), '320');
context.setPreviewSplitPosition(1500);
assert.equal(divider.getAttribute('aria-valuenow'), '1100');
context.window.innerWidth = 1024;
context.handlePreviewResize();
assert.equal(divider.getAttribute('aria-valuenow'), '684');
context.window.innerWidth = 768;
context.handlePreviewResize();
assert(dialog.open && dialog.modal && divider.hidden);
assert(!context.document.body.classList.contains('preview-split-active'));
assert.equal(querySelector('#preview-split-toggle').getAttribute('aria-pressed'), 'false');
assert.equal(context.document.activeElement, querySelector('#close-preview'));
assert(renders > 0);
pages.clientWidth = 1170;
context.fitPreviewWidth();
assert.equal(sheet.style.width, '1150px');
assert.equal(pages.scrollLeft, 0);
pages.clientWidth = 390;
context.syncPreviewLayout();
assert.equal(sheet.style.width, '370px', 'Anzeige passt sich nach dem Verkleinern an');
context.setPreviewZoom(200);
assert.equal(sheet.style.width, '740px');

const message = querySelector('#preview-action-message');
context.navigator = { clipboard: { async writeText(link) { assert.match(link, /preview=1$/); } } };
await context.copyPreviewLink(true);
assert.equal(message.textContent, "Vorschau-Link kopiert.");
expireMessage();
assert.equal(message.textContent, "");
context.navigator.clipboard.writeText = async () => { throw new Error("Keine Berechtigung"); };
await context.copyPreviewLink(false);
assert(message.classList.contains('is-error'));
assert.match(message.textContent, /nicht kopiert/);
context.closeExportPreview();
assert.equal(message.textContent, "");
assert.equal(dialog.open, false);
console.log("Vorschauleiste, beide Linkarten, Größenwechsel, Breitenanpassung und Rückmeldung geprüft.");
