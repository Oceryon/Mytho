// Tout reste dans le téléphone : joueurs, réglages, mots ajoutés et partie en cours.
import { CATEGORIES, MES_MOTS } from "./mots.js";
import { JOUEURS_MAX } from "./moteur.js";

const CLE = "dolos.1";

const parDefaut = () => ({
  joueurs: [], // { nom, points }, dans l'ordre de la table
  mode: "proches", // "proches" ou "secret"
  auto: true, // suivre la répartition conseillée
  imposteurs: 1,
  blancs: 0,
  indice: { proches: false, secret: true },
  minuteur: 0, // en minutes, 0 pour aucun
  categories: CATEGORIES.map((c) => c.id),
  vues: [], // paires déjà jouées
  mesMots: [], // paires ajoutées : [mot, mot voisin]
  partie: null,
  ecran: null, // où reprendre la partie : { nom, joueur }
});

const texte = (x) => typeof x === "string" && x.trim() !== "";
const entier = (x) => Number.isInteger(x) && x >= 0;

/** Relit ce qui est enregistré en écartant tout ce qui ne tient pas debout. */
export function relire(brut) {
  const d = parDefaut();
  let lu;
  try { lu = JSON.parse(brut); } catch { return d; }
  if (!lu || typeof lu !== "object") return d;
  const ids = [...d.categories, MES_MOTS];
  const e = { ...d };
  if (Array.isArray(lu.joueurs))
    e.joueurs = lu.joueurs.filter((j) => texte(j?.nom)).slice(0, JOUEURS_MAX)
      .map((j) => ({ nom: j.nom, points: entier(j.points) ? j.points : 0 }));
  if (lu.mode === "secret") e.mode = "secret";
  if (typeof lu.auto === "boolean") e.auto = lu.auto;
  for (const c of ["imposteurs", "blancs", "minuteur"]) if (entier(lu[c])) e[c] = lu[c];
  for (const m of ["proches", "secret"])
    if (typeof lu.indice?.[m] === "boolean") e.indice[m] = lu.indice[m];
  if (Array.isArray(lu.categories)) e.categories = lu.categories.filter((c) => ids.includes(c));
  if (Array.isArray(lu.vues)) e.vues = lu.vues.filter(texte);
  if (Array.isArray(lu.mesMots))
    e.mesMots = lu.mesMots.filter((p) => Array.isArray(p) && p.length === 2 && p.every(texte));
  if (Array.isArray(lu.partie?.joueurs) && lu.partie.joueurs.length === e.joueurs.length && texte(lu.ecran?.nom)) {
    e.partie = lu.partie;
    e.ecran = lu.ecran;
  }
  return e;
}

export function charger() {
  try { return relire(localStorage.getItem(CLE)); } catch { return parDefaut(); }
}

export function enregistrer(etat) {
  // Navigation privée ou mémoire pleine : on joue quand même, sans rien garder.
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* sans gravité */ }
}
