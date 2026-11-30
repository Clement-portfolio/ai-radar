// What's Going On? — rattrapage des Insiders sur X : GitHub saute parfois un créneau « schedule » (08 h / 20 h Riyad = 05 h / 17 h UTC).
// Cette vérification tourne avec la collecte rapide (déclenchée toutes les 5 min par cron-job.org) et relance x-daily si le créneau a été manqué.
// Aucune dépendance. Les lectures X restent plafonnées par jour et par mois dans x.mjs : un rattrapage ne peut pas dépasser le budget.
import { execFileSync } from "node:child_process";

const H = 3600e3, SLOTS = [5, 17], GRACE = 90 * 60e3; // GitHub retarde déjà ces runs d'environ 50 min : on laisse 90 min avant de relancer

/** Dernier créneau (ms, UTC) dont l'heure est passée. */
export function lastSlot(now) {
  const d = new Date(now), day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const c = [-1, 0].flatMap((o) => SLOTS.map((h) => day + o * 24 * H + h * H)).filter((t) => t <= now);
  return Math.max(...c);
}

/** Faut-il relancer ? `lastRun` = dernier run x-daily ({createdAt, status}) ou null. */
export function needsCatchUp(now, lastRun) {
  const slot = lastSlot(now);
  if (now - slot < GRACE) return false; // créneau récent : GitHub peut encore le lancer
  if (!lastRun) return true;
  if (lastRun.status !== "completed") return false; // en cours ou en file
  return Date.parse(lastRun.createdAt) < slot;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const gh = (...a) => execFileSync("gh", a, { encoding: "utf8" });
  const runs = JSON.parse(gh("run", "list", "--workflow", "x-daily.yml", "--limit", "1", "--json", "createdAt,status"));
  const now = Date.now();
  if (needsCatchUp(now, runs[0] || null)) {
    console.log("Créneau X manqué : relance de x-daily");
    gh("workflow", "run", "x-daily.yml", "--ref", "main");
  } else console.log("Insiders X : rien à rattraper");
}
