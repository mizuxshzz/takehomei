import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

function makeElement(id, attrs = {}) {
  const listeners = {};
  return {
    id, type: attrs.type || (attrs.tag === "select" ? "select-one" : "text"), value: attrs.value ?? "", checked: attrs.checked ?? false,
    textContent: "", innerHTML: "", className: "", style: {}, hidden: false, dataset: {}, rows: [],
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type, event = {}) { for (const fn of listeners[type] || []) fn(event); },
    click() { this.fire("click", { target: this }); },
    closest(selector) { return selector === "[data-remove]" ? this.removeTarget || null : null; }
  };
}

test("UI boot, kalkulasi live, toggle biaya, skenario, dan cetak slip", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const elements = new Map();
  for (const match of html.matchAll(/<([a-z0-9-]+)[^>]*\bid="([^"]+)"([^>]*)>/gi)) {
    const [, tag, id, tail] = match;
    const type = /\btype="([^"]+)"/.exec(tail)?.[1] || (tag === "select" ? "select-one" : "text");
    let value = /\bvalue="([^"]*)"/.exec(tail)?.[1] || "";
    if (tag === "select") {
      const selectMarkup = new RegExp(`<select[^>]*id="${id}"[^>]*>([\\s\\S]*?)</select>`, "i").exec(html)?.[1] || "";
      value = /<option[^>]*value="([^"]+)"/.exec(selectMarkup)?.[1] || "";
    }
    elements.set(id, makeElement(id, { tag, type, value, checked: /\bchecked\b/.test(tail) }));
  }
  const costPanel = makeElement("cost-panel");
  let downloadName = "", downloadCount = 0;
  globalThis.document = {
    getElementById: id => elements.get(id) || null,
    querySelector: selector => selector === ".cost-panel" ? costPanel : null,
    createElement: tag => ({ tag, click() { downloadCount += 1; }, set href(v) {}, set download(v) { downloadName = v; } }),
    documentElement: { dataset: {} }
  };
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: k => store.delete(k) };
  let printCount = 0, alertCount = 0;
  globalThis.alert = () => { alertCount += 1; };
  globalThis.window = { print: () => { printCount += 1; } };
  await import(`../js/main.js?ui-smoke=${Date.now()}`);

  elements.get("jkpParticipation").value = "no";
  elements.get("jkpParticipation").fire("change");
  elements.get("padatKaryaRelief").value = "no";
  elements.get("padatKaryaRelief").fire("change");
  assert.match(elements.get("netResult").textContent, /9\.700\.000/);
  assert.match(elements.get("regStatus").textContent, /Perlu verifikasi/);
  assert.match(elements.get("companyJkk").textContent, /24\.000/);
  assert.match(elements.get("slipGross").textContent, /10\.000\.000/);

  elements.get("minimumWage").value = "4000000";
  elements.get("minimumWage").fire("input");
  assert.doesNotMatch(elements.get("grossTarget").textContent, /isi UMK/);

  elements.get("salary").value = "12000000";
  elements.get("salary").fire("input");
  assert.match(elements.get("netResult").textContent, /11\.534\.526/);

  elements.get("companyPays").checked = false;
  elements.get("companyPays").fire("change");
  assert.equal(costPanel.hidden, true);

  elements.get("saveScenario").click();
  assert.match(elements.get("scenarioRows").innerHTML, /Tawaran saat ini/);
  for (let i = 0; i < 4; i++) elements.get("saveScenario").click();
  assert.equal((elements.get("scenarioRows").innerHTML.match(/<tr>/g) || []).length, 5);
  elements.get("saveScenario").click();
  assert.equal(alertCount, 0);
  assert.match(elements.get("scenarioNotice").textContent, /Maksimal lima skenario/);
  elements.get("scenarioRows").fire("click", { target: { closest: () => ({ dataset: { remove: "0" } }) } });
  assert.equal((elements.get("scenarioRows").innerHTML.match(/<tr>/g) || []).length, 4);

  elements.get("payslipMonth").value = "3";
  elements.get("payslipMonth").fire("change");
  assert.match(elements.get("slipPeriod").textContent, /Maret/);

  elements.get("annualDeductible").value = "8400000";
  elements.get("annualDeductible").fire("input");
  elements.get("payslipMonth").value = "12";
  elements.get("payslipMonth").fire("change");
  assert.notEqual(elements.get("slipPph21").textContent, "— · rekonsiliasi masa pajak terakhir belum tersedia");
  assert.match(elements.get("annualDeductionSummary").textContent, /biaya jabatan/);

  elements.get("csvBtn").click();
  assert.equal(downloadName, "takehome-proyeksi.csv");
  assert.equal(downloadCount, 1);
  elements.get("printSlip").click();
  assert.equal(printCount, 1);
  const css = await readFile(new URL("../css/components.css", import.meta.url), "utf8");
  assert.match(css, /\.section:not\(#payslip\)/);
  assert.match(css, /#payslip\{display:block/);
  assert.match(css, /@page \{ size: A4/);
  assert.ok(elements.has("minimumWage"));
  assert.ok(elements.has("startMonth"));
  assert.ok(elements.has("slipNet"));
  assert.ok(elements.has("slipTaxableGross"));
  assert.ok(elements.has("jkpParticipation"));
  assert.ok(elements.has("padatKaryaRelief"));
});
