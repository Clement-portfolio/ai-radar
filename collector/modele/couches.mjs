// Notes de couche : la tension affichée d'une couche de la chaîne (layers.json) reprend la note calculée de son composant principal.
// Entrée : public/data/tension.json (note calculée affichée, v1 ; à remplacer par tension-v2.json lors de la bascule) + layers.json.
// Sortie : layers.json, uniquement les champs tension, tension_label, tension_src et history des couches de la correspondance.
// Les couches sans composant calculé à la bonne maille (apps, modèles, centres de données, orbite) restent saisies à la main.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SOURCE_FILE = "tension.json";
/** Couche → composant principal (validé avec Clément le 18 déc. 2026). */
export const LAYER_COMPONENT = { puces: "dies", memoire: "hbm", fonderie: "tsmc", energie: "gas" };
export const HISTORY_MAX = 120;

/** Mêmes mots que ceux déjà affichés sur le site : 4–5 Modéré, 6–7 Élevé, 8–10 Critique. */
export const labelOf = (t) => (t >= 8 ? "Critique" : t >= 6 ? "Élevé" : "Modéré");

/** Une couche est écrite sur une ligne ; on ne retouche que les lignes à changer, le reste du fichier reste identique à l'octet. */
export function applyLayers({ text, tension, today }) {
  const lines = text.split("\n"), changed = [], skipped = [];
  const out = lines.map((line) => {
    const m = line.match(/^\{"id":"([a-z]+)"/);
    if (!m || !LAYER_COMPONENT[m[1]]) return line;
    const suffix = line.endsWith("]}") ? "]}" : line.endsWith(",") ? "," : "", body = line.slice(0, line.length - suffix.length);
    const layer = JSON.parse(body), comp = tension?.keys?.[LAYER_COMPONENT[m[1]]];
    if (!comp || comp.t == null || comp.stale) { skipped.push(m[1]); return line; } // pas de note fiable : on garde la note existante
    const t = comp.t, label = labelOf(t), fromHand = layer.tension_src !== "calculée";
    // la première fois, l'historique saisi à la main n'est pas comparable à la note calculée : on repart de zéro plutôt que d'afficher un faux mouvement de marché
    const hist = fromHand ? [] : [...(layer.history || [])].filter((p) => p.d !== today);
    hist.push({ d: today, t });
    const next = { ...layer, tension: t, tension_label: label, tension_src: "calculée", history: hist.slice(-HISTORY_MAX) };
    if (JSON.stringify(next) === body) return line;
    changed.push({ id: m[1], from: layer.tension, to: t });
    return JSON.stringify(next) + suffix;
  });
  return { text: out.join("\n"), changed, skipped };
}

export async function main({ dir, today = new Date().toISOString().slice(0, 10), log = console.log } = {}) {
  const file = path.join(dir, "layers.json");
  const text = await fs.readFile(file, "utf8");
  const tension = JSON.parse(await fs.readFile(path.join(dir, SOURCE_FILE), "utf8"));
  const r = applyLayers({ text, tension, today });
  JSON.parse(r.text); // jamais écrire un fichier cassé
  if (r.text !== text) await fs.writeFile(file, r.text);
  for (const c of r.changed) log(`couche ${c.id} : ${c.from ?? "—"} → ${c.to}/10 (note calculée)`);
  if (r.skipped.length) log(`couches sans note calculée fiable, conservées : ${r.skipped.join(", ")}`);
  return r;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "public", "data");
  await main({ dir });
}
