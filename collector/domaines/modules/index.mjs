// Registre des modules de domaine (code propre à une source de chiffres d'un secteur). Un domaine déclare ses modules dans domaine.json > modules.
import * as launches from "./launches.mjs";
export const MODULES = { launches };
export const modulesOf = (pack) => (pack.domaine.modules || []).map((n) => { if (!MODULES[n]) throw new Error(`${pack.slug} : module inconnu « ${n} »`); return MODULES[n]; });
