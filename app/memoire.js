// Tout reste dans le téléphone : joueurs, réglages, mots ajoutés et partie en cours.
import { CATEGORIES, MES_MOTS } from "./mots.js";
import { connaitre, JOUEURS_MAX, memeNom, palmaresVide } from "./moteur.js";

const CLE = "dolos.1"; // premier nom du jeu, gardé pour ne pas perdre ce qui est déjà enregistré
/** Les catégories de la version 1.0.0, qui n'enregistrait pas encore leur liste. */
const PREMIERES = ["table", "animaux", "maison", "lieux", "metiers", "loisirs", "culture", "nature", "quotidien", "objets", "enfants"];

/** Les scores depuis la dernière remise à zéro : un palmarès, avec les dates de sa première et de sa dernière partie. */
export const soireeVide = () => ({ ...palmaresVide(), depuis: 0, derniere: 0 });

/** Ce qu'une table gardée retient en plus de ses joueurs. */
const REGLAGES = ["mode", "auto", "imposteurs", "blancs", "indice", "averti", "juge", "vengeur", "minuteur", "parole", "tours", "noter", "vote", "courte", "categories", "connues"];
export const reglagesDe = (etat) => structuredClone(Object.fromEntries(REGLAGES.map((c) => [c, etat[c]])));

export const PARTIES_GARDEES = 100;

const parDefaut = () => ({
  joueurs: [], // { nom, points }, dans l'ordre de la table
  mode: "proches", // "proches" ou "secret"
  auto: true, // suivre la répartition conseillée
  imposteurs: 1,
  blancs: 0,
  indice: { proches: false, secret: true },
  minuteur: 0, // en minutes, 0 pour aucun
  parole: 0, // temps de parole de chaque joueur, en secondes, 0 pour aucun
  averti: false, // les imposteurs savent qu'ils le sont
  juge: false, // rôles spéciaux
  vengeur: false,
  courte: false, // un seul vote, et la partie s'arrête
  vote: "main", // "main" (levée) ou "secret" (le téléphone passe)
  tours: 1, // tours de parole avant chaque vote
  noter: true, // proposer d'écrire les indices de chacun
  son: true,
  vibrations: true,
  apparence: "auto", // "auto", "clair" ou "sombre"
  categories: CATEGORIES.map((c) => c.id),
  connues: CATEGORIES.map((c) => c.id), // catégories qui existaient au dernier enregistrement
  vues: [], // paires déjà jouées
  ecartees: [], // paires dont les joueurs ne veulent plus
  mesMots: [], // paires ajoutées : [mot, mot voisin]
  remplacements: {}, // paire écartée -> la paire proposée à sa place, qui est aussi dans mesMots
  carnet: [], // parties finies, la dernière d'abord : { le, mode, mots: [citoyens, imposteurs], gagnants, seul, menteurs, manches }
  tables: [], // tablées gardées : { nom, joueurs: [prénoms], reglages }
  palmares: palmaresVide(),
  soiree: soireeVide(),
  ouvreur: null, // prénom de celui qui a parlé le premier à la dernière partie
  majAuto: true, // application Android : chercher les nouvelles versions et les installer sans le demander
  guide: false, // la partie d'essai a été faite
  nouveautes: null, // dernière version dont on a vu les nouveautés
  partie: null,
  ecran: null, // où reprendre la partie : { nom, joueur }
});

const texte = (x) => typeof x === "string" && x.trim() !== "";
const entier = (x) => Number.isInteger(x) && x >= 0;

/** Relit un palmarès dans `p`. Avant la 1.4.0, les points n'étaient gardés que pour la table : `defaut` les retrouve. */
function relirePalmares(p, lu, defaut = () => 0) {
  if (!Array.isArray(lu?.joueurs)) return;
  for (const c of ["citoyens", "imposteurs", "blanc", "depuis", "derniere"]) if (c in p && entier(lu[c])) p[c] = lu[c];
  const comptes = ["parties", "gagnees", "mytho", "reussites", "demasque"];
  p.joueurs = lu.joueurs.filter((j) => texte(j?.nom))
    .map((j) => ({ nom: j.nom, ...Object.fromEntries(comptes.map((c) => [c, entier(j[c]) ? j[c] : 0])),
      points: entier(j.points) ? j.points : defaut(j.nom) }));
}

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
  if (lu.vote === "secret") e.vote = "secret";
  if ([1, 2, 3].includes(lu.tours)) e.tours = lu.tours;
  if (Array.isArray(lu.tables))
    e.tables = lu.tables.filter((t) => texte(t?.nom) && Array.isArray(t.joueurs))
      .map((t) => ({ nom: t.nom, joueurs: t.joueurs.filter(texte).slice(0, JOUEURS_MAX),
        // Les réglages d'une table se relisent comme ceux du jeu
        ...(t.reglages && typeof t.reglages === "object" && { reglages: reglagesDe(relire(JSON.stringify({ ...t.reglages, tables: [] }))) }) }));
  if (Array.isArray(lu.carnet))
    e.carnet = lu.carnet.filter((p) => entier(p?.le) && entier(p.manches) && ["citoyens", "imposteurs", "blanc"].includes(p.gagnants) && (p.gagnants !== "blanc" || texte(p.seul))
      && [p.mots, p.menteurs].every((l) => Array.isArray(l) && l.every(texte)) && p.mots.length === 2).slice(0, PARTIES_GARDEES);
  if (lu.remplacements && typeof lu.remplacements === "object")
    e.remplacements = Object.fromEntries(Object.entries(lu.remplacements).filter(([, p]) => Array.isArray(p) && p.length === 2 && p.every(texte)));
  relirePalmares(e.palmares, lu.palmares, (nom) => e.joueurs.find((k) => memeNom(k.nom, nom))?.points ?? 0);
  relirePalmares(e.soiree, lu.soiree);
  // Avant la 1.6.0, la soirée n'existait pas : elle part des points de ceux qui sont assis
  if (!lu.soiree) e.soiree.joueurs = connaitre(palmaresVide(), e.joueurs.filter((j) => j.points).map((j) => j.nom)).joueurs
    .map((j) => ({ ...j, points: e.joueurs.find((k) => k.nom === j.nom).points }));
  if (texte(lu.ouvreur)) e.ouvreur = lu.ouvreur;
  for (const c of ["auto", "son", "vibrations", "guide", "majAuto", "noter", "juge", "vengeur", "courte", "averti"]) if (typeof lu[c] === "boolean") e[c] = lu[c];
  if ([15, 30, 45, 60].includes(lu.parole)) e.parole = lu.parole;
  if (texte(lu.nouveautes)) e.nouveautes = lu.nouveautes;
  if (["clair", "sombre"].includes(lu.apparence)) e.apparence = lu.apparence;
  for (const c of ["imposteurs", "blancs", "minuteur"]) if (entier(lu[c])) e[c] = lu[c];
  for (const m of ["proches", "secret"])
    if (typeof lu.indice?.[m] === "boolean") e.indice[m] = lu.indice[m];
  if (Array.isArray(lu.categories)) {
    e.categories = lu.categories.filter((c) => ids.includes(c));
    // Une nouvelle catégorie arrive cochée chez qui les avait toutes, et décochée chez qui avait choisi
    const connues = Array.isArray(lu.connues) ? lu.connues : PREMIERES;
    if (connues.every((c) => e.categories.includes(c) || !d.categories.includes(c)))
      e.categories.push(...d.categories.filter((c) => !connues.includes(c)));
  }
  for (const c of ["vues", "ecartees"]) if (Array.isArray(lu[c])) e[c] = lu[c].filter(texte);
  if (Array.isArray(lu.mesMots))
    e.mesMots = lu.mesMots.filter((p) => Array.isArray(p) && p.length === 2 && p.every(texte));
  if (Array.isArray(lu.partie?.joueurs) && lu.partie.joueurs.filter((j) => !j?.parti).length === e.joueurs.length && texte(lu.ecran?.nom)) {
    e.partie = lu.partie;
    e.ecran = lu.ecran;
  }
  return e;
}

/** Repart d'un téléphone neuf, sans changer d'objet : les écrans gardent leur référence. */
export const toutEffacer = (etat) => Object.assign(etat, parDefaut());

export function charger() {
  try { return relire(localStorage.getItem(CLE)); } catch { return parDefaut(); }
}

export function enregistrer(etat) {
  etat.connues = CATEGORIES.map((c) => c.id);
  // Navigation privée ou mémoire pleine : on joue quand même, sans rien garder.
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* sans gravité */ }
}
