import assert from "node:assert/strict";
import { collectFx, toUsd, fxCode } from "./fx.mjs";

assert.equal(fxCode("NT$"), "TWD"); assert.equal(fxCode("usd"), "USD");
const fx = { rates: { "2026-06-30": { KRW: 1500 }, "2026-09-30": { KRW: 1355.17, TWD: 31.8884, EUR: 0.8824 } } };
// au taux du jour de clôture ; à défaut, du dernier jour connu avant
assert.equal(Math.round(toUsd(1355.17e9, "KRW", "2026-09-30", fx).usd), 1e9);
assert.equal(toUsd(1500e9, "KRW", "2026-07-15", fx).date, "2026-06-30");
assert.equal(toUsd(1e9, "USD", "2026-09-30", fx), null);
assert.equal(toUsd(1e9, "CHF", "2026-09-30", fx), null);

// lecture des taux : une seule fois par date, un échec n'efface rien
const calls = [];
const http = async (url) => { calls.push(url); if (url.includes("2026-01-01")) throw new Error("HTTP 404"); return { usd: { eur: 0.9, cny: 7, krw: 1400, twd: 32 } }; };
const a = await collectFx({ http, dates: ["2026-09-30", "2026-09-30", "2026-01-01", null] });
assert.equal(a.doc.rates["2026-09-30"].TWD, 32); assert.ok(!a.doc.rates["2026-01-01"]);
const n = calls.length;
await collectFx({ http, dates: ["2026-09-30"], prev: a.doc });
assert.equal(calls.length, n, "date déjà connue : aucune requête");

// fiches publiées : tout revenu en devise locale est converti en dollars, avec son taux daté
import fs from "node:fs";
const doc = JSON.parse(fs.readFileSync(new URL("../public/data/acteurs.json", import.meta.url), "utf8"));
const rates = JSON.parse(fs.readFileSync(new URL("../public/data/fx.json", import.meta.url), "utf8"));
for (const a of doc.actors) {
  const sg = a.fin && a.fin.segment; if (!sg || !sg.cur || fxCode(sg.cur) === "USD") continue;
  assert.ok(sg.fx && (sg.usd > 0 || sg.annUsd > 0), a.id + " : revenu converti en dollars");
  assert.ok(rates.rates[sg.fx.date] && rates.rates[sg.fx.date][sg.fx.cur] === sg.fx.rate, a.id + " : taux présent dans fx.json");
}
console.log("test-fx OK");
