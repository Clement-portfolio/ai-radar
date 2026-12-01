// Tests : revenus par activité IA lus dans les communiqués de résultats (phrases réelles, copiées des communiqués du T3 2026).
import assert from "node:assert/strict";
import { PARSERS, quarterEnd, collectSegments, WHOLE } from "./segments.mjs";

const NV = "NVIDIA (NASDAQ: NVDA) today reported revenue for the third quarter ended October 25, 2026. Highlights Data Center • Third-quarter revenue was $107.6 billion, up 21% from the previous quarter and up 110% from a year ago.";
assert.deepEqual(PARSERS.Nvidia(NV), { value: 107.6e9, qoq: 21, yoy: 110 });
assert.deepEqual(PARSERS.Nvidia("• Data Center revenue of $107.6 billion, up 110% from a year ago"), { value: 107.6e9, qoq: null, yoy: 110 });
assert.equal(quarterEnd(NV), "2026-10-25");
assert.equal(PARSERS.Nvidia("revenue was strong"), null);

assert.deepEqual(PARSERS.AMD("Segment Summary • Data Center segment revenue was a record $8.5 billion, up 97% year-over-year, driven by"), { value: 8.5e9, qoq: null, yoy: 97 });
assert.deepEqual(PARSERS.Alphabet("• Google Cloud delivered record growth as revenues increased 103% to $30.7 billion, led by"), { value: 30.7e9, qoq: null, yoy: 103 });
assert.deepEqual(PARSERS.Amazon("• AWS segment sales increased 39% year-over-year to $46.0 billion."), { value: 46e9, qoq: null, yoy: 39 });
assert.deepEqual(PARSERS.Amazon("• AWS segment sales decreased 5% year-over-year to $10.0 billion."), { value: 10e9, qoq: null, yoy: -5 });
assert.deepEqual(PARSERS.Broadcom("Q3 AI semiconductor revenue of $16.7 billion grew 221% year-over-year, and 54% quarter-over-quarter,"), { value: 16.7e9, qoq: 54, yoy: 221 });
const mu = PARSERS.Micron("Cloud Memory Business Unit Revenue $ 16,283 $ 13,769 $ 4,543 Gross margin 83 % Core Data Center Business Unit Revenue $ 18,002 $ 11,524 $ 1,577 Gross margin 90 %");
assert.equal(mu.value, 34285e6); assert.equal(mu.yoy, 460.2); assert.equal(mu.qoq, 35.6);
assert.equal(PARSERS.Micron("Cloud Memory Business Unit Revenue $ 1 $ 2 $ 3"), null);
assert.ok(WHOLE.includes("Arista") && !WHOLE.includes("Nvidia"));

// collecte : un communiqué déjà lu n'est pas relu ; un échec garde la valeur précédente
const NOW = Date.parse("2026-12-01T10:00:00Z");
const calls = [];
const http = async (url, o = {}) => {
  calls.push(url);
  if (url.includes("submissions")) return { filings: { recent: { form: ["8-K"], items: ["2.02,9.01"], filingDate: ["2026-11-17"], accessionNumber: ["0001045810-26-000088"], primaryDocument: ["8k.htm"] } } };
  if (url.endsWith("8k.htm")) return '<a href="/Archives/edgar/data/1045810/000104581026000088/pr.htm">Press release 99.1</a>';
  return `<html><body>${NV}</body></html>`;
};
const co = [{ name: "Nvidia", cik: "1045810", label: "Data Center" }];
let r = await collectSegments({ http, ua: "test", now: NOW, companies: co, pause: 0 });
assert.equal(r.changed, 1); assert.equal(r.doc.items.Nvidia.value, 107.6e9); assert.equal(r.doc.items.Nvidia.end, "2026-10-25"); assert.equal(r.doc.items.Nvidia.filed, "2026-11-17");
const n1 = calls.length;
r = await collectSegments({ http, ua: "test", now: NOW + 25 * 3600000, prev: r.doc, companies: co, pause: 0 });
assert.equal(r.changed, 0); assert.equal(calls.length, n1 + 1, "seul le dépôt des communiqués est interrogé, pas le communiqué");
assert.equal(r.doc.items.Nvidia.value, 107.6e9);
const bad = async () => { throw new Error("HTTP 503"); };
r = await collectSegments({ http: bad, ua: "test", now: NOW + 50 * 3600000, prev: r.doc, companies: co, pause: 0 });
assert.equal(r.failed, 1); assert.equal(r.doc.items.Nvidia.value, 107.6e9, "la valeur précédente est gardée");
r = await collectSegments({ http, ua: "", now: NOW, companies: co, pause: 0 });
assert.match(r.reason, /SEC_USER_AGENT/);
console.log("test-segments : OK");
