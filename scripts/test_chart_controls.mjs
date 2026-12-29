import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const source = read("app.js"), html = read("index.html"), css = read("styles.css");
const node = () => ({
  style: {}, events: {},
  addEventListener(type, handler) { this.events[type] = handler; },
  setAttribute(key, value) { this[key] = value; },
  focus() { this.focused = true; }
});
const elements = new Map();
const document = Object.assign(node(), {
  querySelector(selector) {
    if (selector === "dialog[open]") return this.modal;
    if (!elements.has(selector)) elements.set(selector, node());
    return elements.get(selector);
  },
  body: { append() {}, classList: { toggle() {} } },
  documentElement: { style: { setProperty(key, value) { this[key] = value; } } }
});
const get = id => document.querySelector("#" + id);
const zoom = get("view-zoom-toggle"), panel = get("view-zoom-controls");
panel.hidden = get("ui-scale-panel").hidden = true;
const els = {
  viewZoomControls: panel, scroll: node(), fullscreenEnabled: node(),
  viewSizeUp: node(), viewSizeDown: node(), viewWidthUp: node(), viewWidthDown: node()
};
const state = { viewSizeEnabled: true, viewZoomEnabled: true, viewScales: { desktop: { x: 1, y: 1 } } };
const context = vm.createContext({
  els, document, state, localStorage: { getItem() {}, setItem() {} },
  platformDeveloperSettings: () => ({ viewSize: { visible: true } }),
  render() {}, showViewGestureStatus() {}
});
function load(start, end) {
  const first = source.indexOf(start), last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first, start);
  vm.runInContext(source.slice(first, last), context);
}
load("function setChartZoomOpen(", "let viewGestureStatusTimer");
load('const zoomToggle = document.querySelector("#view-zoom-toggle")', "installViewScaleGestures();");
load('const uiScaleToggle = document.querySelector("#ui-scale-toggle");\n    const uiScalePanel', "els.reportMobileView.addEventListener");

assert.match(html, /id="view-zoom-controls"[^>]+ hidden>/);
assert.match(html, /id="view-zoom-toggle"[^>]+aria-controls="view-zoom-controls" aria-expanded="false"/);
zoom.events.click();
assert.equal(panel.hidden, false);
assert.equal(zoom["aria-expanded"], "true");
els.viewWidthUp.events.click();
els.viewSizeDown.events.click();
assert.deepEqual(state.viewScales.desktop, { x: 1.2, y: .9 });
get("ui-scale-toggle").events.click({ stopPropagation() {} });
get("ui-scale-range").events.input({ currentTarget: { value: "180" } });
assert.equal(document.documentElement.style["--ui-scale"], "1.8");
assert.deepEqual(state.viewScales.desktop, { x: 1.2, y: .9 }, "Bediengröße lässt Diagrammzoom unverändert");
const escape = () => document.events.keydown({ key: "Escape" });
escape();
assert.equal(get("ui-scale-panel").hidden, true);
assert.equal(panel.hidden, false);
document.modal = true;
escape();
assert.equal(panel.hidden, false, "Ein offener Dialog bekommt Escape zuerst");
document.modal = false;
escape();
assert.equal(zoom["aria-expanded"], "false");
assert.ok(panel.hidden && zoom.focused);
state.viewSizeEnabled = false;
context.setChartZoomOpen(true);
assert.ok(zoom.hidden && panel.hidden, "Deaktivierte Steuerung bleibt geschlossen");

// Verify the space budget independently of the current window or preview width.
assert.match(css, /container: chart-frame \/ size/);
assert.match(css, /\.chart-scroll \{ grid-area: 1 \/ 1/);
assert.match(css, /\.chart-tools \{[^}]*grid-area: 2 \/ 1/);
assert.match(css, /@container chart-frame \(min-width: 760px\) and \(min-height: 580px\)[^}]*grid-area: 1 \/ 2/);
assert.doesNotMatch(css, /\.(project-picker-toggle|fullscreen-\S+-toggle|view-zoom-controls) \{[^}]*top: calc\(50%/);
const actions = html.slice(html.indexOf('class="chart-tool-buttons"'), html.indexOf('id="view-zoom-controls"'));
const count = actions.match(/<button /g).length;
assert.equal(count, 7);
for (const [width, height] of [[320, 568], [390, 844], [430, 780], [620, 320], [667, 375], [844, 390], [760, 580], [1200, 900]]) {
  for (const scale of [.5, 1, 1.8, 3]) {
    const side = width >= 760 && height >= 580, single = width >= 620 && height <= 579;
    const limit = side ? (height - 128) / 11 : single ? Math.min(48, (width - 168) / 11) : Math.min(52, (width - 48) / 7);
    const size = Math.max(32, Math.min(38 * scale, limit));
    const actions = count * size + (count - 1) * 6;
    const zoom = 4 * size + 5 * 6 + (side ? 28 : 70);
    const occupied = side ? actions + zoom + 22 : single ? actions + zoom + 28 : Math.max(actions, zoom) + 12;
    assert.ok(occupied <= (side ? height : width), `${width} × ${height} bei ${scale}×`);
  }
}
console.log("Diagrammwerkzeuge, Größenregler und Platzbedarf bei 32 Größenkombinationen geprüft.");
