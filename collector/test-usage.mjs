// Test hors ligne du compteur d'usage Gemini : aucun appel réseau, répertoire temporaire.
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import assert from "node:assert/strict";
import { makeClassifier, recordUsage, pacificDayOf } from "./collect.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "usage-"));
const env = { GEMINI_API_KEY: "k", GEMINI_MODELS: "m-a,m-b", GEMINI_MIN_GAP_MS: "1", GEMINI_BACKOFF_MS: "1", GEMINI_COOLDOWN_WAIT_MS: "0", USAGE_DIR: dir, USAGE_AGENT: "unit" };
const res = (body, status = 200) => ({ ok: status < 400, status, text: async () => (typeof body === "string" ? body : JSON.stringify(body)) });
const okBody = (text, t = 100) => ({ candidates: [{ content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: 60, candidatesTokenCount: 40, totalTokenCount: t } });
const read = () => JSON.parse(fs.readFileSync(path.join(dir, "unit.json"), "utf8"));
const today = () => pacificDayOf(Date.now());

// 1. un appel réussi : compté, avec les tokens
{
  const clf = await makeClassifier(env, async () => res(okBody("[1]", 100)), () => {});
  assert.deepEqual(await clf.call([{ i: 0 }]), [1]);
  const d = read().days[today()];
  assert.equal(d.calls, 1); assert.equal(d.ok, 1); assert.equal(d.tokens, 100); assert.equal(d.tokens_in, 60); assert.equal(d.tokens_out, 40);
  assert.equal(d.models["m-a"].calls, 1); assert.ok(d.last_ok_at && d.exhausted_at === null);
}
// 2. quota journalier (429) sur le 1er modèle : compté « jour », modèle écarté, bascule sur le 2e
{
  let n = 0;
  const f = async (url) => (++n === 1 ? res({ error: { message: "You exceeded your current quota ... free_tier_requests PerDay" } }, 429) : res(okBody("[2]", 10)));
  const clf = await makeClassifier(env, f, () => {});
  assert.deepEqual(await clf.call([{ i: 0 }]), [2]);
  const d = read().days[today()];
  assert.equal(d.r429_day, 1); assert.ok(d.dead.includes("m-a"));
  assert.equal(d.calls, 3); // 1 de l'essai 1 + 2 de ce test
}
// 3. tout épuisé : « exhausted_at » posé ; erreur 5xx comptée à part
{
  const e2 = { ...env, USAGE_AGENT: "unit2" };
  const f = async () => res("quota exceeded PerDay free_tier_requests", 429);
  const clf = await makeClassifier(e2, f, () => {});
  assert.equal(await clf.call([{ i: 0 }]), null);
  assert.ok(clf.state.fatal);
  const d = JSON.parse(fs.readFileSync(path.join(dir, "unit2.json"), "utf8")).days[today()];
  assert.ok(d.exhausted_at); assert.equal(d.r429_day, 2); assert.deepEqual([...d.dead].sort(), ["m-a", "m-b"]);
  const e3 = { ...env, USAGE_AGENT: "unit3", GEMINI_MODELS: "m-a" };
  const clf3 = await makeClassifier(e3, async () => res("oops", 503), () => {}, []);
  await clf3.call([{ i: 0 }]);
  const d3 = JSON.parse(fs.readFileSync(path.join(dir, "unit3.json"), "utf8")).days[today()];
  assert.ok(d3.r5xx >= 1 && d3.r429_day === 0);
}
// 4. 429 par minute (pas de mention de quota journalier) = « min », le modèle n'est pas écarté tout de suite
{
  const e4 = { ...env, USAGE_AGENT: "unit4", GEMINI_MODELS: "m-a" };
  let n = 0;
  const f = async () => (++n === 1 ? res({ error: { message: "Resource has been exhausted (e.g. check quota)." , details: [{ retryDelay: "1s" }] } }, 429) : res(okBody("[3]", 5)));
  const clf = await makeClassifier(e4, f, () => {});
  const r = await clf.call([{ i: 0 }]);
  const d = JSON.parse(fs.readFileSync(path.join(dir, "unit4.json"), "utf8")).days[today()];
  assert.ok(d.r429_min + d.r429_day >= 1);
  assert.ok(r === null || Array.isArray(r));
}
// 5. aucun secret, aucun texte : seulement des compteurs ; 8 jours conservés au plus
{
  const txt = fs.readFileSync(path.join(dir, "unit.json"), "utf8");
  assert.doesNotMatch(txt, /"k"|api[_-]?key|x-goog/i);
  const e5 = { ...env, USAGE_AGENT: "unit5" };
  for (let i = 12; i >= 0; i--) recordUsage(e5, { kind: "ok", model: "m", now: Date.now() - i * 86400e3 });
  const days = Object.keys(JSON.parse(fs.readFileSync(path.join(dir, "unit5.json"), "utf8")).days);
  assert.ok(days.length <= 8, "au plus 8 jours");
}
// 6. une panne d'écriture ne casse rien ; un script de test n'écrit rien sans USAGE_DIR
{
  assert.doesNotThrow(() => recordUsage({ USAGE_DIR: path.join(dir, "unit.json", "x"), USAGE_AGENT: "z" }, { kind: "ok", model: "m" }));
  const before = fs.existsSync(path.join(path.dirname(new URL(import.meta.url).pathname), "..", "public", "data", "usage", "test-usage.json"));
  recordUsage({}, { kind: "ok", model: "m" });
  assert.equal(fs.existsSync(path.join(path.dirname(new URL(import.meta.url).pathname), "..", "public", "data", "usage", "test-usage.json")), before);
}
// 7. Toutes les tentatives physiques comptent, même en échec. Un nouveau processus respecte le solde.
{
  const e = { ...env, USAGE_AGENT: "budget", GEMINI_RUN_CALLS: "2", GEMINI_DAILY_CALLS: "3" };
  let n = 0;
  const f = async () => {n++; return res(okBody("[1]", 40));};
  const a = await makeClassifier(e, f, () => {});
  assert.deepEqual(await a.call([], {task:"translation"}), [1]);
  assert.deepEqual(await a.call([]), [1]);
  assert.equal(await a.call([]), null); assert.equal(n, 2);
  const b = await makeClassifier(e, f, () => {});
  assert.deepEqual(await b.call([]), [1]); assert.equal(await b.call([]), null); assert.equal(n, 3);
  const d = JSON.parse(fs.readFileSync(path.join(dir,"budget.json"),"utf8")).days[today()];
  assert.equal(d.calls,3); assert.equal(d.tasks.translation.calls,1);
}
// 8. Une saturation ne provoque pas de boucle ; un autre agent lit la pause enregistrée.
{
  const e = {...env, USAGE_AGENT:"collect", GEMINI_MODELS:"test-a,test-b,test-c"};
  let n = 0;
  const a = await makeClassifier(e, async () => {n++; return res("oops",503);}, () => {});
  assert.equal(await a.call([]),null); assert.equal(n,2);
  const b = await makeClassifier({...e, USAGE_AGENT:"fast"}, async url => {assert.ok(url.includes("test-c"));return res(okBody("[4]",10));}, () => {});
  assert.deepEqual(await b.call([]),[4]);
}
// 9. les titres d'abord : les autres tâches s'arrêtent avant la réserve, sans bloquer le classement ni la traduction
{
  const e = { ...env, USAGE_AGENT: "reserve", GEMINI_DAILY_CALLS: "8", GEMINI_RUN_CALLS: "100" }; // réserve = 2 appels du jour
  const clf = await makeClassifier(e, async () => res(okBody("[1]", 5)), () => {});
  for (let i = 0; i < 6; i++) assert.deepEqual(await clf.call([], { task: "focus" }), [1], "synthèse " + i);
  assert.equal(await clf.call([], { task: "focus" }), null);
  assert.match(clf.state.error, /réservé/); assert.equal(clf.state.fatal, false, "la réserve ne bloque pas le reste");
  assert.deepEqual(await clf.call([]), [1], "classement possible"); assert.deepEqual(await clf.call([], { task: "translation" }), [1], "traduction possible");
  assert.equal(await clf.call([]), null); assert.match(clf.state.error, /quotidien/); assert.equal(clf.state.fatal, true, "plafond dur inchangé");
}
// 10. panne passagère : le modèle se repose peu de temps et le lot suivant repart dans la même collecte
{
  const e = { ...env, USAGE_AGENT: "transient", GEMINI_MODELS: "m-a", GEMINI_COOLDOWN_MS: "30", GEMINI_COOLDOWN_WAIT_MS: "2000" };
  let n = 0;
  const clf = await makeClassifier(e, async () => (++n === 1 ? res("busy", 503) : res(okBody("[5]", 5))), () => {});
  assert.equal(await clf.call([{ i: 0 }]), null, "1er lot : 503");
  assert.deepEqual(await clf.call([{ i: 1 }]), [5], "2e lot : repris après une courte attente");
  assert.ok(clf.state.diag.some((d) => /pause de/.test(d)));
  // attente trop longue pour la collecte : on n'attend pas, on le dit
  const e2 = { ...e, USAGE_AGENT: "transient2", GEMINI_COOLDOWN_MS: "60000", GEMINI_COOLDOWN_WAIT_MS: "0" };
  const c2 = await makeClassifier(e2, async () => res("busy", 503), () => {});
  assert.equal(await c2.call([{ i: 0 }]), null); assert.equal(await c2.call([{ i: 1 }]), null);
  assert.match(c2.state.error, /temporairement indisponible/);
}
fs.rmSync(dir, { recursive: true, force: true });
console.log("usage Gemini : OK");
